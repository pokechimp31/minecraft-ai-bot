const { goals } = require('mineflayer-pathfinder')

const LOG_TYPES = [
  'oak_log', 'birch_log', 'spruce_log', 'jungle_log',
  'acacia_log', 'dark_oak_log', 'mangrove_log', 'cherry_log',
]

let bot = null
let isChopping = false
let stopRequested = false

function init(botInstance) {
  bot = botInstance
}

function stop() {
  stopRequested = true
  isChopping = false
}

function isActive() {
  return isChopping
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function equipAxe() {
  const axe = bot.inventory.items().find(item => item.name.includes('_axe'))
  if (axe) await bot.equip(axe, 'hand')
}

// Chop logs directly above the given position, staying grounded.
// Only chops what's within reach, no pathfinding/climbing involved.
async function chopColumnAbove(position, maxCount) {
  let count = 0
  let checkPos = position.offset(0, 1, 0)
  while (count < maxCount) {
    if (stopRequested) break
    const block = bot.blockAt(checkPos)
    if (!block || !LOG_TYPES.includes(block.name)) break

    // Reach check only — no movement. If it's out of reach, stop here
    // rather than pathfinding/climbing toward it.
    if (!bot.canDigBlock(block)) break

    try {
      await equipAxe()
      await bot.lookAt(block.position.offset(0.5, 0.5, 0.5))
      await bot.dig(block)
      count++
      await sleep(200)
    } catch { break }
    checkPos = checkPos.offset(0, 1, 0)
  }
  return count
}

// Resolves once a condition has been met
function waitForCollects(expectedCount, timeoutMs) {
  return new Promise(resolve => {
    let collected = 0

    const onCollect = (collector) => {
      if (collector === bot.entity) {
        collected++
        if (collected >= expectedCount) {
          bot.removeListener('playerCollect', onCollect)
          clearTimeout(timer)
          resolve(collected)
        }
      }
    }

    const timer = setTimeout(() => {
      bot.removeListener('playerCollect', onCollect)
      resolve(collected) // return however many we actually got before giving up
    }, timeoutMs)

    bot.on('playerCollect', onCollect)
  })
}

// Walks to where logs were dropped and waits for confirmed pickup.
// Returns the number actually confirmed collected (may be less than expectedCount).
async function collectDrops(position, expectedCount) {
  try {
    await bot.pathfinder.goto(new goals.GoalNear(
      Math.floor(position.x),
      Math.floor(position.y),
      Math.floor(position.z),
      1
    ))
  } catch { /* ignore */ }

  // Give items time to fall and settle before confirming, scaled by count
  const timeoutMs = 1500 + expectedCount * 500
  return await waitForCollects(expectedCount, timeoutMs)
}

async function dropLogsToPlayer(username, amountToDrop) {
  const player = bot.players[username]?.entity
  if (!player) return false

  const logs = bot.inventory.items().filter(item => item.name.includes('_log'))
  if (logs.length === 0) return false

  try {
    await bot.pathfinder.goto(new goals.GoalNear(
      player.position.x,
      player.position.y,
      player.position.z,
      2
    ))
  } catch { /* get as close as possible */ }

  let remaining = amountToDrop
  for (const log of logs) {
    if (remaining <= 0) break
    const tossCount = Math.min(log.count, remaining)
    try {
      await bot.toss(log.type, null, tossCount)
      remaining -= tossCount
      await sleep(100)
    } catch { /* skip */ }
  }

  return true
}

async function chopLogs(targetCount, username, onProgress) {
  isChopping = true
  stopRequested = false
  let collected = 0

  const actions = require('./actions')
  actions.stopFollowing()

  await equipAxe()

  while (collected < targetCount && !stopRequested) {
    const candidates = bot.findBlocks({
      matching: b => LOG_TYPES.includes(b.name),
      maxDistance: 64,
      count: 20,
    })

    if (candidates.length === 0) {
      onProgress(`Can't find any more trees nearby! Only got ${collected} logs.`)
      break
    }

    // Pick the best candidate — prefer logs at or below eye level (trunks)
    // over logs above (canopy/treetops), then sort by horizontal distance
    const botPos = bot.entity.position
    candidates.sort((a, b) => {
      const aAbove = a.y > botPos.y + 1 ? 1 : 0
      const bAbove = b.y > botPos.y + 1 ? 1 : 0
      if (aAbove !== bAbove) return aAbove - bAbove // non-canopy first

      const aDist = Math.hypot(a.x - botPos.x, a.z - botPos.z)
      const bDist = Math.hypot(b.x - botPos.x, b.z - botPos.z)
      return aDist - bDist
    })
    const logPos = candidates[0]

    try {
      await bot.pathfinder.goto(new goals.GoalNear(logPos.x, logPos.y, logPos.z, 0.4))
    } catch {
      await sleep(500)
      continue
    }

    if (stopRequested) break

    const blockStillThere = bot.blockAt(logPos)
    if (!blockStillThere || !LOG_TYPES.includes(blockStillThere.name)) continue

    await equipAxe()

    try {
      const digPos = blockStillThere.position.clone()
      await bot.dig(blockStillThere)
      let attempted = 1 // base log — dug successfully, not yet confirmed collected

      // Only chop the column if we still need more, based on what's confirmed so far
      if (collected + attempted < targetCount) {
        const remaining = targetCount - collected - attempted
        attempted += await chopColumnAbove(digPos, remaining)
      }

      // Nothing gets added to `collected` until collectDrops confirms it
      const actuallyCollected = await collectDrops(digPos, attempted)
      collected += actuallyCollected

      if (actuallyCollected < attempted) {
        onProgress(`Missed ${attempted - actuallyCollected} log(s) that fell somewhere.`)
      }

      if (collected % 8 === 0 && collected < targetCount) {
        onProgress(`Got ${collected}/${targetCount} logs, keep going...`)
      }
    } catch {
      await sleep(300)
    }
  }

  isChopping = false

  if (stopRequested) {
    onProgress(`Stopped! Collected ${collected} logs.`)
    return
  }

  if (collected >= targetCount) {
    onProgress(`Got all ${targetCount} logs! Coming to drop them off...`)
    await sleep(800)
    const dropped = await dropLogsToPlayer(username, collected)
    onProgress(dropped ? `Dropped the logs for you!` : `Done! Couldn't find you to drop them though.`)
  }
}

module.exports = { init, chopLogs, stop, isActive }
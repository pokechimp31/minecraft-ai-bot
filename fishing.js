const { goals } = require('mineflayer-pathfinder')

let bot = null
let isFishing = false
let stopRequested = false

function init(botInstance) {
  bot = botInstance
}

function stop() {
  stopRequested = true
  isFishing = false
}

function isActive() {
  return isFishing
}

async function equipRod() {
  const rod = bot.inventory.items().find(item => item.name === 'fishing_rod')
  if (rod) await bot.equip(rod, 'hand')
}

// Race bot.fish() against a timeout, so a bad cast (no water, etc.) doesn't hang the whole loop forever.
async function fishWithTimeout(timeoutMs) {
  let timeoutId
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('timeout')), timeoutMs)
  })

  try {
    await Promise.race([bot.fish(), timeout])
  } finally {
    clearTimeout(timeoutId)
  }
}

// Find the nearest water block and get the bot standing next to it, facing it.
async function goToWater() {
  const candidates = bot.findBlocks({
    matching: b => b.name === 'water',
    maxDistance: 48,
    count: 5,
  })

  if (candidates.length === 0) return false

  const waterPos = candidates[0]
  try {
    await bot.pathfinder.goto(new goals.GoalNear(waterPos.x, waterPos.y, waterPos.z, 2))
    await bot.lookAt(waterPos.offset(0.5, 0.5, 0.5))
    return true
  } catch {
    return false
  }
}

async function fish(targetCount, username, onProgress) {
  isFishing = true
  stopRequested = false
  let caught = 0
  let failed = false //tracks whether the loop broke due to an error

  const actions = require('./actions')
  actions.stopFollowing()

  await equipRod()

  const foundWater = await goToWater()
  if (!foundWater) {
    isFishing = false
    onProgress(`Can't find any water nearby to fish from!`)
    return
  }

  while (caught < targetCount && !stopRequested) {
    try {
      await fishWithTimeout(31000) // 30s
      caught++
      if (caught % 3 === 0 && caught < targetCount) {
        onProgress(`Caught ${caught}/${targetCount} fish, still going...`)
      }
    } catch (err) {
      failed = true
      onProgress(`Something went wrong fishing (${err.message}) — got ${caught} so far.`)
      break
    }
  }

  isFishing = false

  if (stopRequested) {
    onProgress(`Stopped! Caught ${caught} fish.`)
  } else if (failed) {
    return
  } else if (caught >= targetCount) {
    onProgress(`Got all ${targetCount} fish!`)
  }
}

module.exports = { init, fish, stop, isActive }
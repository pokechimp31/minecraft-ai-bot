const { goals } = require('mineflayer-pathfinder')

let bot = null
let followInterval = null

function init(botInstance) {
  bot = botInstance
}

function stopFollowing() {
  if (followInterval) {
    clearInterval(followInterval)
    followInterval = null
  }
  if (bot) {
    bot.pathfinder.stop()
  }
}

function followPlayer(username) {
  stopFollowing()
  followInterval = setInterval(() => {
    const target = bot.players[username]?.entity
    if (!target) return
    const dist = bot.entity.position.distanceTo(target.position)
    if (dist > 3) {
      const goal = new goals.GoalFollow(target, 2)
      bot.pathfinder.setGoal(goal, true)
    }
  }, 1000)
}

function goToCoords(x, y, z) {
  stopFollowing()
  const goal = new goals.GoalBlock(Math.floor(x), Math.floor(y), Math.floor(z))
  bot.pathfinder.setGoal(goal)
}

function stop() {
  stopFollowing()
}

async function dropItem(itemName) {
  const items = bot.inventory.items()

  if (itemName === 'all') {
    for (const item of items) {
      try {
        await bot.toss(item.type, null, item.count)
      } catch { /* skip */ }
    }
    return
  }

  // Fuzzy match — "logs", "log", "oak" all find "oak_log"
  const needle = itemName.toLowerCase().replace(' ', '_')
  const match = items.find(i =>
    i.name.includes(needle) ||
    needle.includes(i.name.replace(/_/g, ' ')) ||
    needle.includes(i.name)
  )

  if (match) {
    try {
      await bot.toss(match.type, null, match.count)
    } catch { /* ignore */ }
  }
}

function getGameState(targetPlayerName) {
  try {
    const pos = bot.entity.position
    const playerPos = bot.players[targetPlayerName]?.entity?.position ?? null
    const timeRaw = bot.time.timeOfDay
    const time = timeRaw < 6000 ? 'morning' : timeRaw < 12000 ? 'afternoon' : timeRaw < 13000 ? 'dusk' : 'night'

    return {
      pos: `${Math.floor(pos.x)},${Math.floor(pos.y)},${Math.floor(pos.z)}`,
      player: playerPos ? `${Math.floor(playerPos.x)},${Math.floor(playerPos.y)},${Math.floor(playerPos.z)}` : null,
      dist: playerPos ? Math.floor(pos.distanceTo(playerPos)) : null,
      time,
      weather: bot.isRaining ? 'rain' : 'clear',
      hp: Math.floor(bot.health ?? 20),
      dim: bot.game?.dimension ?? 'overworld',
      inv: bot.inventory.items().map(i => `${i.name} x${i.count}`),
    }
  } catch {
    return { pos: null, player: null, dist: null, time: 'unknown', weather: 'unknown', hp: 20, dim: 'overworld', inv: [] }
  }
}

async function dispatch(action, bot_) {
  if (bot_) bot = bot_

  switch (action.action) {
    case 'follow':
      followPlayer(action.target)
      break
    case 'goto':
      stopFollowing()
      goToCoords(action.x, action.y, action.z)
      break
    case 'stop':
      stop()
      break
    case 'drop':
      await dropItem(action.item ?? 'all')
      break
    case 'chat_only':
    default:
      break
  }
}

module.exports = { init, dispatch, getGameState, stopFollowing }
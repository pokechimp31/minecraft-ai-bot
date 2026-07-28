require('dotenv').config()
const mineflayer = require('mineflayer')
const { pathfinder, Movements } = require('mineflayer-pathfinder')
const { askGroq } = require('./groq')
const memory = require('./memory')
const actions = require('./actions')
const chopping = require('./chopping')
const config = require('./config.json')

const COOLDOWN_MS = 2000
let lastResponseTime = 0

// Conversational state — used when Johan asks a follow-up question
let pendingAction = null  // { type: 'chop_count', username }

const bot = mineflayer.createBot({
  host: config.host,
  port: config.port,
  username: config.username,
  version: config.version || false,
})

bot.loadPlugin(pathfinder)

bot.once('spawn', () => {
  const defaultMove = new Movements(bot)
  defaultMove.canDig = true
  bot.pathfinder.setMovements(defaultMove)
  chopping.init(bot)
  actions.init(bot)
  console.log(`✅ ${config.username} connected to ${config.host}:${config.port}`)
})

bot.on('chat', async (username, message) => {
  if (username === bot.username) return
  if (message.startsWith('.')) return

  const lower = message.toLowerCase()

  // ── Handle pending follow-up questions ──────────────────────────────
  if (pendingAction) {
    const action = pendingAction
    pendingAction = null

    if (action.type === 'chop_count') {
      // Allow "stop" to cancel mid-question
      if (lower === 'stop' || lower === 'cancel') {
        bot.chat("Alright, never mind!")
        return
      }

      const count = parseInt(message.trim())
      if (isNaN(count) || count < 1) {
        bot.chat("Hmm, that doesn't look like a number. How many logs do you want?")
        pendingAction = action // re-ask
        return
      }
      if (count > 256) {
        bot.chat("That's a lot... capping at 256 so I don't disappear forever lol")
      }

      const target = Math.min(count, 256)
      bot.chat(`On it, going for ${target} logs!`)

      chopping.chopLogs(target, username, (msg) => {
        bot.chat(msg)
      })
      return
    }
  }

  // ── Stop command ─────────────────────────────────────────────────────
  if (lower === 'stop' || lower === 'johan stop') {
    chopping.stop()
    actions.stopFollowing()
    bot.chat("Stopping!")
    return
  }

  // ── Chop trigger ─────────────────────────────────────────────────────
  const chopTriggers = ['chop', 'chop wood', 'get wood', 'get logs', 'chop some wood', 'chop trees', 'gather wood', 'gather logs']
  if (chopTriggers.some(t => lower.includes(t))) {
    if (chopping.isActive()) {
      bot.chat("I'm already chopping! Say 'stop' if you want me to quit.")
      return
    }
    bot.chat("Sure! How many logs do you want?")
    pendingAction = { type: 'chop_count', username }
    return
  }

  // ── Normal Groq chat ───────────────────────────────────────────────
  memory.addMessage(username, message)

  const now = Date.now()
  if (now - lastResponseTime < COOLDOWN_MS) return
  lastResponseTime = now

  console.log(`💬 [${username}]: ${message}`)

  try {
    const gameState = actions.getGameState(username)
    const chatHistory = memory.getHistory()
    const { chatText, action } = await askGroq(username, message, gameState, chatHistory)

    if (chatText) {
      bot.chat(chatText)
      memory.addMessage(bot.username, chatText)
      console.log(`🤖 [${bot.username}]: ${chatText}`)
    }

    await actions.dispatch(action, bot)

    if (action.action !== 'chat_only') {
      console.log(`🎮 Action: ${JSON.stringify(action)}`)
    }
  } catch (err) {
    console.error('❌ Error:', err)
    bot.chat("Sorry, my brain glitched for a sec. Try again?")
  }
})

bot.on('kicked', reason => console.log('⚠️  Bot was kicked:', reason))
bot.on('error', err => console.error('❌ Bot error:', err.message))
bot.on('end', () => {
  console.log('🔌 Bot disconnected. Reconnecting in 5s...')
  setTimeout(() => {
    require('child_process').spawn(process.argv[0], process.argv.slice(1), { stdio: 'inherit' })
    process.exit()
  }, 5000)
})
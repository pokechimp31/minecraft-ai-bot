const MAX_MESSAGES = 3

const history = []

function addMessage(username, message) {
  history.push({ username, message, timestamp: Date.now() })
  if (history.length > MAX_MESSAGES) {
    history.shift()
  }
}

function getHistory() {
  return history
    .map(e => `[${e.username}]: ${e.message}`)
    .join('\n')
}

function clear() {
  history.length = 0
}

module.exports = { addMessage, getHistory, clear }

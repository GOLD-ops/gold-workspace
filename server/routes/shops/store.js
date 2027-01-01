const db = require('../../db')
const { resident } = require('../../auth')

const initialize = require('./schema')

initialize(db)

// Statistics use local calendar days in China. No path, device, or exact visit time.
const day = 86400000
function today() {
  return Math.floor((Date.now() + 8 * 3600000) / day) * day - 8 * 3600000
}
function monday() {
  const start = today()
  const weekday = new Date(start + 8 * 3600000).getUTCDay()
  return start - ((weekday + 6) % 7) * day
}

const identity = db.prepare('SELECT id, is_admin, town_name FROM users WHERE id = ?')
function nameOf(id) {
  return resident(identity.get(id)).townName
}

module.exports = { db, day, today, monday, nameOf }

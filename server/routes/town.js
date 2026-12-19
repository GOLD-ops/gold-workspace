const express = require('express')
const db = require('../db')
const auth = require('../auth')
const router = express.Router()

// One active position per account. Trails are transient map cells, never GPS.
const active = new Map()
const count = db.prepare('SELECT COUNT(*) AS n FROM users')
function prune(now) {
  for (const [id, record] of active) {
    if (now - record.at > 9500) active.delete(id)
  }
}
setInterval(() => prune(Date.now()), 5000).unref()
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/count', (req, res) => {
  prune(Date.now())
  res.json({ total: count.get().n, online: active.size })
})
router.use(auth.requireAuth)
router.post('/profile', (req, res) => {
  const { avatar, townName } = req.body || {}
  if (!auth.validResident(avatar, townName)) {
    return res.status(400).json({ error: '请选择普通居民形象，昵称限 12 个汉字、字母、数字或下划线' })
  }
  db.prepare('UPDATE users SET town_name = ?, town_avatar = ? WHERE id = ?')
    .run(townName, avatar, req.userId)
  res.json({ user: auth.publicUser(auth.userById(req.userId)) })
})
router.post('/leave', (req, res) => {
  if (active.get(req.userId)?.tab === req.body?.tab) active.delete(req.userId)
  res.sendStatus(204)
})
router.post('/presence', (req, res) => {
  const { tab, cells } = req.body || {}
  if (typeof tab !== 'string' || !tab || tab.length > 64 || !Array.isArray(cells) ||
      !cells.length || cells.length > 36 || cells.some(k =>
        !Number.isInteger(k) || k < 6304 || k > 9796 || k%100 < 4 || k%100 > 96)) {
    return res.status(400).json({ error: '无效的地图位置' })
  }
  const now = Date.now()
  prune(now)
  const last = active.get(req.userId)
  const trail = last?.tab === tab ? last.trail.filter(p => now - p.at < 10000) : []
  for (const k of cells) {
    if (trail.at(-1)?.k !== k) trail.push({ k, at: now })
  }
  active.set(req.userId, { ...auth.resident(req.user), trail: trail.slice(-36), tab, at: now })
  const others = []
  for (const [id, record] of active) {
    if (id === req.userId) continue
    others.push({ id, name: record.townName, avatar: record.avatar, cells: record.trail.map(p => p.k) })
  }
  res.json({ total: count.get().n, online: active.size, self: auth.resident(req.user), others })
})
module.exports = router

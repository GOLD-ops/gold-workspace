const express = require('express')
const db = require('../db')
const auth = require('../auth')
const router = express.Router()

// One location per account, even across tabs or when moving between scenes.
const active = new Map()
const areas = new Set(['town', 'plaza', 'street', 'market', 'world'])
function validCell(area, cell) {
  // One half-metre grid spans all 3D neighbourhoods, including the bridge.
  if (area === 'world') return Number.isInteger(cell) && cell >= 0 && cell < 153 * 95
  if (!Number.isInteger(cell) || cell < 0 || cell > 9999) return false
  // The original town only has walkable ground below the buildings.
  return area !== 'town' || (cell >= 6304 && cell <= 9796 && cell%100 >= 4 && cell%100 <= 96)
}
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
router.use('/games', require('./games'))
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
  const { tab, cells, area = 'town' } = req.body || {}
  if (!areas.has(area) || typeof tab !== 'string' || !tab || tab.length > 64 ||
      !Array.isArray(cells) || !cells.length || cells.length > 36 ||
      cells.some(k => !validCell(area, k))) {
    return res.status(400).json({ error: '无效的地图位置' })
  }
  const now = Date.now()
  prune(now)
  const self = auth.resident(req.user)
  active.set(req.userId, { ...self, area, cell: cells.at(-1), tab, at: now })
  const others = [], away = []
  for (const [id, record] of active) {
    if (id === req.userId) continue
    const resident = { id, name: record.townName }
    if (record.area === area) others.push({ ...resident, avatar: record.avatar, cells: [record.cell] })
    else away.push(resident)
  }
  res.json({ total: count.get().n, online: active.size, self, others, away })
})
module.exports = router

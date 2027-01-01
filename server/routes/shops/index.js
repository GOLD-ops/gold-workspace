const express = require('express')
const db = require('../../db')
const auth = require('../../auth')
const { ShopError } = require('./check')
const state = require('./state')
const act = require('./actions')
const router = express.Router()

router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  // An expired session must never fall through to the guest view.
  if (req.method === 'GET' && req.headers.authorization === undefined) return next()
  auth.requireAuth(req, res, next)
})

const snapshot = db.transaction(state)
const change = db.transaction((user, body) => {
  const createdShopId = act(user, body)
  const result = state(user)
  if (body.action === 'create') result.createdShopId = createdShopId
  return result
})

router.get('/', (req, res) => res.json(snapshot(req.user)))
router.post('/', (req, res) => {
  if (!req.body || typeof req.body.action !== 'string') {
    return res.status(400).json({ error: '请选择要执行的店铺操作' })
  }
  res.json(change.immediate(req.user, req.body))
})
router.use((error, req, res, next) => {
  if (!(error instanceof ShopError)) return next(error)
  res.status(error.status).json({ error: error.message })
})

module.exports = router

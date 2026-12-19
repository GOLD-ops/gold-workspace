const { randomUUID, randomInt } = require('node:crypto')
const express = require('express')
const db = require('../db')
const auth = require('../auth')
const router = express.Router()

// 每位居民每款游戏仅保留一条纪录。昵称和形象始终读取当前资料。
db.exec(`CREATE TABLE IF NOT EXISTS town_best (
  game TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (game, user_id)
)`)
const timed = new Set(['fire','tea'])
const games = new Set(['bells','flowers','boat','windows', ...timed])
const runs = new Map()
setInterval(() => {
  for (const [key, run] of runs) if (run.until < Date.now()) runs.delete(key)
}, 60000).unref()

router.param('game', (req,res,next,id) => {
  if (!games.has(id)) return res.status(404).json({ error:'没有这项挑战' })
  next()
})

router.get('/:game', (req,res) => {
  const { game } = req.params
  const header = req.headers.authorization || ''
  const user = header.startsWith('Bearer ') ? auth.userByToken(header.slice(7)) : null
  const direction = timed.has(game) ? 'ASC' : 'DESC'
  const rows = db.prepare(`WITH ranks AS (
    SELECT user_id, score, earned_at, RANK() OVER (ORDER BY score ${direction}) AS place,
           ROW_NUMBER() OVER (ORDER BY score ${direction}, earned_at, user_id) AS row_num
    FROM town_best WHERE game = ?
  )
  SELECT u.id, u.town_name, u.is_admin, u.town_avatar, ranks.* FROM ranks
  JOIN users u ON u.id = ranks.user_id
  WHERE row_num <= 10 OR u.id = ? ORDER BY row_num`).all(game, user?.id ?? null)
  const records = rows.map(row => ({
    name:auth.resident(row).townName, rank:row.place, score:row.score, mine:row.id === user?.id
  }))
  res.json({ top:records.slice(0,10), me:records.find(r => r.mine) || null })
})

// 记忆类由服务端出题并逐轮核对。计时类由浏览器测量三次，服务端校验对局并计算平均值。
function deal(run) {
  const { game, round } = run
  const draw = (size,limit) => Array.from({ length:size }, () => randomInt(limit))
  if (game === 'bells') {
    run.cards = round ? [...run.cards, randomInt(5)] : draw(3,5)
    run.answer = run.cards
  } else if (game === 'flowers') {
    const cells = Array.from({ length:16 }, (_,i) => i)
    run.cards = Array.from({ length:Math.min(12,round+3) }, () => cells.splice(randomInt(cells.length),1)[0])
    run.answer = [...run.cards].sort((a,b) => a-b)
  } else if (game === 'boat') {
    run.cards = draw(4+round,10)
    run.answer = [...run.cards].reverse()
  } else if (game === 'windows') {
    const size = Math.min(5,3+Math.floor(round/3))
    run.cards = draw(size*size,4)
    run.answer = [randomInt(run.cards.length)]
  }
  run.started = Date.now()
  run.until = run.started + 15*60000
  return { session:run.session, round, cards:run.cards, changed:game === 'windows' ? run.answer[0] : undefined }
}

router.use(auth.requireAuth)
router.get('/', (req,res) => {
  const rows = db.prepare('SELECT game,score FROM town_best WHERE user_id = ?').all(req.userId)
  res.json(Object.fromEntries(rows.map(row => [row.game,row.score])))
})
router.post('/:game/start', (req,res) => {
  const game = req.params.game
  const run = { session:randomUUID(), game, round:0 }
  runs.set(req.userId + ':' + game,run)
  res.json(deal(run))
})

router.post('/:game/turn', (req,res) => {
  const game = req.params.game
  const key = req.userId + ':' + game
  const run = runs.get(key)
  const { session, round, answer } = req.body || {}
  if (!run || run.session !== session || run.round !== round || run.until < Date.now()) {
    return res.status(409).json({ error:'本局已失效，请重新开始' })
  }
  const elapsed = Date.now()-run.started
  const lower = timed.has(game)
  let score
  if (lower) {
    if (Array.isArray(answer) && answer.length === 3 &&
        answer.every(n => Number.isInteger(n) && n >= 0 && n <= 120000) &&
        elapsed + 10 >= answer.reduce((sum,n) => sum+n,0) + (game === 'fire' ? 3900 : 0)) {
      score = Math.round(answer.reduce((sum,n) => sum + (game === 'tea' ? Math.abs(n-3000) : n), 0) / 3)
    }
  } else if (Array.isArray(answer) && answer.length === run.answer.length &&
             run.answer.every((n,i) => n === answer[i]) && elapsed >= 500) {
    score = round + (game === 'boat' ? 4 : 1)
  }
  if (score === undefined) {
    runs.delete(key)
    return res.status(400).json({ error:'本轮数据有误，成绩未上榜' })
  }
  db.prepare(`INSERT INTO town_best (game,user_id,score,earned_at) VALUES (?,?,?,?)
    ON CONFLICT(game,user_id) DO UPDATE SET score=excluded.score, earned_at=excluded.earned_at
    WHERE excluded.score ${lower ? '<' : '>'} town_best.score`).run(game,req.userId,score,Date.now())
  let next = null
  if (lower || round >= 99) runs.delete(key)
  else {
    run.round++
    next = deal(run)
  }
  res.json({ score, next })
})

module.exports = router

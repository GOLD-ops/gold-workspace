const { db, today, nameOf } = require('./store')
const { check, text } = require('./check')

function naming(shop, live) {
  check(live.activity === 'name', 409, '本期没有征名活动')
  check(!db.prepare('SELECT id FROM shop_cards WHERE shop_id = ? AND edition = ?').get(shop.id, shop.edition),
    409, '本期已经选好名字了')
}

function answer(shop, body) {
  check(Number.isSafeInteger(body.id) && body.id > 0, 400, '请选择一封来信')
  const post = db.prepare('SELECT * FROM shop_posts WHERE id = ? AND shop_id = ?').get(body.id, shop.id)
  check(post, 404, '找不到这封来信')
  if (body.action === 'reply') {
    check(!post.reply, 409, '已经回过这封信了')
    db.prepare('UPDATE shop_posts SET reply = ? WHERE id = ?').run(text(body.text, '回信', 300, true), post.id)
    return
  }
  check(shop.open && post.kind === 'name' && post.edition === shop.edition, 409, '只能采纳营业中本期的取名投稿')
  const live = JSON.parse(shop.published)
  naming(shop, live)
  // Use the server's immutable submission and both account identities. The card
  // remains a keepsake for the contributor even after the window changes.
  db.prepare(`INSERT INTO shop_cards (id, shop_id, edition, shop_name, owner, author, title, art)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(post.id, shop.id, shop.edition, live.name, nameOf(shop.owner_id), nameOf(post.user_id), post.body, live.art)
}

function send(shop, userId, body) {
  const { kind } = body
  check(['message', 'name', 'inquiry'].includes(kind), 400, '来信类型无效')
  if (kind === 'name') {
    check(body.consent === true, 400, '请先同意采纳后展示作品名与署名')
    naming(shop, JSON.parse(shop.published))
  }
  const value = text(body.text, kind === 'name' ? '作品名' : '来信', kind === 'name' ? 24 : 300, true)
  if (kind === 'inquiry') {
    const pending = db.prepare(`SELECT COUNT(*) AS n FROM shop_posts WHERE shop_id = ? AND kind = 'inquiry' AND reply = ''`)
      .get(shop.id).n
    check(pending < shop.capacity, 409, '当前咨询名额已满，请稍后再来')
  }
  const duplicate = db.prepare(`SELECT id FROM shop_posts WHERE shop_id = ? AND edition = ? AND user_id = ?
    AND kind = ? AND (kind = 'name' OR (body = ? AND created_at > ?))`)
    .get(shop.id, shop.edition, userId, kind, value, Date.now() - 60000)
  check(!duplicate, 409, kind === 'name' ? '你已经为这件作品投过稿了' : '这封信已送达，无需重复提交')
  db.prepare('INSERT INTO shop_posts(shop_id, edition, user_id, kind, body, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(shop.id, shop.edition, userId, kind, value, Date.now())
}

function interact(shop, userId, body, owner, team) {
  const { action } = body
  if (action === 'reply' || action === 'accept') {
    check(owner, 403, '仅店主可以处理来信')
    return answer(shop, body)
  }
  check(shop.open, 404, '小店暂未营业')
  if (action === 'visit') {
    if (!team) db.prepare('INSERT OR IGNORE INTO shop_visits(shop_id, user_id, day) VALUES (?, ?, ?)')
      .run(shop.id, userId, today())
    return
  }
  check(!team, 403, '店主和合伙人不能参与自家店铺的访客互动')
  if (action === 'favorite') {
    check(typeof body.value === 'boolean', 400, '请选择收藏或取消收藏')
    if (body.value) {
      db.prepare(`INSERT INTO shop_favorites(shop_id, user_id, active, first_at) VALUES (?, ?, 1, ?)
        ON CONFLICT(shop_id, user_id) DO UPDATE SET active = 1`).run(shop.id, userId, Date.now())
    } else {
      db.prepare('UPDATE shop_favorites SET active = 0 WHERE shop_id = ? AND user_id = ?').run(shop.id, userId)
    }
    return
  }
  check(body.edition === undefined || body.edition === shop.edition, 409, '橱窗作品已更新，请重新进店后参与')
  if (action === 'send') return send(shop, userId, body)
  if (action === 'vote') {
    check(JSON.parse(shop.published).activity === 'vote', 409, '本期没有投票活动')
    check([0, 1].includes(body.option), 400, '请选择一项投票')
    const vote = db.prepare(`INSERT INTO shop_votes(shop_id, edition, user_id, choice, created_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(shop_id, edition, user_id) DO NOTHING`)
      .run(shop.id, shop.edition, userId, body.option, Date.now())
    check(vote.changes, 409, '这轮投票你已经参与过了')
    return
  }
  check(false, 400, '未知的店铺操作')
}

module.exports = interact

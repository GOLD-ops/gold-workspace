const { randomBytes } = require('node:crypto')
const { db, day } = require('./store')
const { check, text, design } = require('./check')
const interact = require('./interact')

function address(shop) {
  // A temporary closure keeps the address. Drafts and approved but unpublished
  // products take no space. Moderation frees the door for another resident.
  if (shop.slot) return shop.slot
  const busy = new Set(db.prepare('SELECT slot FROM shops WHERE slot IS NOT NULL').pluck().all())
  for (let slot = 1; slot <= 8; slot++) if (!busy.has(slot)) return slot
  check(false, 409, '八间门面已满，已保留你的店铺，请有空位时再来')
}

function activity(version) {
  if (!version) return null
  const { art, title, activity, prompt, options, url } = JSON.parse(version)
  return JSON.stringify([art, title, activity, prompt, options, url])
}

function publish(shop) {
  check(shop.review === 'approved', 409, '需要先通过审核才能发布')
  // Cosmetic updates preserve the activity, votes and the co-author's credit.
  const edition = shop.edition + Number(activity(shop.published) !== activity(shop.snapshot))
  db.prepare(`UPDATE shops SET slot = ?, open = 1, hidden = 0, previous = published,
    published = snapshot, published_revision = review_revision, edition = ?,
    review = NULL, review_revision = NULL, snapshot = NULL, reason = '' WHERE id = ?`)
    .run(address(shop), edition, shop.id)
}

function review(shop, body) {
  check(shop.review === 'pending' && body.revision === shop.review_revision, 409, '送审版本已变化，请刷新后查看')
  check(typeof body.approve === 'boolean', 400, '请确认审核结果')
  const reason = body.approve ? '' : text(body.reason, '退回原因', 200, true)
  db.prepare(`UPDATE shops SET review = ?, reason = ?, snapshot = CASE WHEN ? THEN snapshot END WHERE id = ?`)
    .run(body.approve ? 'approved' : 'rejected', reason, Number(body.approve), shop.id)
}

function manage(shop, body) {
  switch (body.action) {
    case 'submit': {
      check(body.revision === shop.revision, 409, '草稿已变化，请刷新后查看')
      check(shop.review !== 'pending' && shop.review !== 'approved', 409, '上一版仍在审核或等待发布')
      check(shop.revision !== shop.published_revision && shop.revision !== shop.review_revision,
        409, '请修改草稿后再送审')
      const snapshot = design(JSON.parse(shop.draft), true)
      // Unused questions and poll choices belong to the draft only.
      if (snapshot.activity === 'none') snapshot.prompt = ''
      if (snapshot.activity !== 'vote') snapshot.options = ['', '']
      db.prepare(`UPDATE shops SET snapshot = ?, review_revision = revision, review = 'pending',
        reason = '' WHERE id = ?`).run(JSON.stringify(snapshot), shop.id)
      break
    }
    case 'publish':
      publish(shop)
      break
    case 'close':
      check(shop.open, 409, '店铺未营业')
      db.prepare('UPDATE shops SET open = 0 WHERE id = ?').run(shop.id)
      break
    case 'reopen':
      check(!shop.hidden, 403, '店铺已下架，请修改并重新送审')
      check(shop.published && !shop.open, 409, '只能重新开张已打烊的店铺')
      db.prepare('UPDATE shops SET open = 1, slot = ? WHERE id = ?').run(address(shop), shop.id)
      break
    case 'capacity':
      check(Number.isInteger(body.value) && body.value >= 0 && body.value <= 20, 400, '咨询名额为 0 至 20 的整数')
      db.prepare('UPDATE shops SET capacity = ? WHERE id = ?').run(body.value, shop.id)
      break
    case 'invite':
      check(!shop.partner_id, 409, '已有合伙人')
      db.prepare('UPDATE shops SET invite = ?, invite_until = ? WHERE id = ?')
        .run(randomBytes(8).toString('hex').toUpperCase(), Date.now() + day, shop.id)
      break
    case 'revoke':
      db.prepare('UPDATE shops SET invite = NULL, invite_until = NULL, partner_id = NULL WHERE id = ?').run(shop.id)
      break
  }
}

const ownerActions = new Set(['submit', 'publish', 'close', 'reopen', 'capacity', 'invite', 'revoke'])

// Called inside one immediate transaction, including eligibility checks and slot allocation.
function act(user, body) {
  const { action, shopId } = body
  if (action === 'create') {
    const draft = JSON.stringify(design(body.design))
    const created = db.prepare('INSERT INTO shops(owner_id, draft) VALUES (?, ?)').run(user.id, draft)
    return created.lastInsertRowid
  }
  check(Number.isSafeInteger(shopId) && shopId > 0, 400, '请选择一家小店')
  const shop = db.prepare(`SELECT shops.*, o.kind AS official FROM shops
    LEFT JOIN shop_official o ON o.shop_id = shops.id WHERE shops.id = ?`).get(shopId)
  check(shop, 404, '找不到这家小店')
  const owner = shop.owner_id === user.id
  const team = owner || shop.partner_id === user.id
  if (shop.official) {
    // Built-in products can receive private feedback, participate in the
    // ordinary visit/collection flow and be paused by the operator.
    check(['visit','favorite','send','reply','close','reopen'].includes(action),
      403, '自营店的门面与产品随小镇版本更新')
    if (action === 'send') check(body.kind === 'message', 400, '自营店仅接受产品反馈')
  }
  if (action === 'save') {
    check(team, 403, '仅店主和合伙人能修改草稿')
    check(body.revision === shop.revision, 409, '草稿已更新，请刷新后重新编辑')
    db.prepare('UPDATE shops SET draft = ?, revision = revision + 1 WHERE id = ?')
      .run(JSON.stringify(design(body.design)), shop.id)
  } else if (ownerActions.has(action)) {
    check(owner, 403, '仅店主可以执行此操作')
    manage(shop, body)
  } else if (action === 'join') {
    const code = text(body.code, '合伙码', 16, true).toUpperCase()
    check(!team && !shop.partner_id && shop.invite_until > Date.now() && shop.invite === code,
      403, '合伙码无效或已过期')
    db.prepare('UPDATE shops SET partner_id = ?, invite = NULL, invite_until = NULL WHERE id = ?')
      .run(user.id, shop.id)
  } else if (action === 'review' || action === 'hide') {
    check(user.is_admin, 403, '需要管理员权限')
    if (action === 'review') return review(shop, body)
    check(shop.open, 409, '店铺未营业')
    // Withdraw even an already approved snapshot, so neither reopen nor publish bypasses review.
    db.prepare(`UPDATE shops SET hidden = 1, open = 0, slot = NULL, reason = ?, review = 'rejected',
      revision = revision + 1, snapshot = NULL, review_revision = NULL WHERE id = ?`)
      .run(text(body.reason, '下架原因', 200, true), shop.id)
  } else {
    interact(shop, user.id, body, owner, team)
  }
}

module.exports = act

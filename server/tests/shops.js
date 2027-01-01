const assert = require('node:assert/strict')

// Uses the isolated database and loopback HTTP fixture from town.test.js.
module.exports = async function shops({ t, db, auth, request, token, second }) {
  await require('./shopUpgrade')(t)
  const account = (name, admin = false) => auth.createSession(
    auth.createUser(name, 'test-only', admin, name + '@example.test', 'girl', name))
  const admin = account('reviewer', true)
  const partner = account('partner')
  const neighbor = account('neighbor')
  const read = who => request('/shops', undefined, who)
  let shopId
  const act = (who, action, fields = {}, status = 200) =>
    request('/shops', { action, shopId, ...fields }, who, 'POST', status)
  const studio = async () => (await read(token)).studios[0]
  const visit = async () => (await read(null)).shops.find(s => s.id === shopId)
  const design = {
    name: '风铃小铺', template: 'garden', sign: 'wood', awning: 'rose', pattern: 'stripe',
    plant: 'tulip', curtain: 'sage', art: 'bouquet',
    furniture: { display: 0, board: 1, bell: 2, guestbook: 3, shelf: 4, plant: 5 },
    title: '夏日小花', description: '清晨的花束', activity: 'name', prompt: '给花束取个名字',
    options: ['', ''],
  }
  const save = async (next, who = token) => act(who, 'save', { revision: (await studio()).revision, design: next })
  const approve = async () => {
    const { revision } = await studio()
    await act(token, 'submit', { revision })
    await act(admin, 'review', { revision, approve: true })
  }
  const update = async next => {
    await save(next)
    await approve()
    await act(token, 'publish')
  }
  const send = (who, kind, text, status = 200) => act(who, 'send', { kind, text, consent: true }, status)

  await t.test('风铃街草稿按账号隔离，越权与过期版本不可写，审批和发布锁定送审快照', async () => {
    assert.deepEqual(await read(null), { me: null, shops: [], studios: [], inbox: [], cards: [], reviews: [] })
    await request('/shops', undefined, 'expired', 'GET', 401)
    await act(null, 'create', { design }, 401)
    const badSlots = { ...design.furniture, shelf: 0 }
    await act(token, 'create', { design: { ...design, furniture: badSlots } }, 400)
    await act(token, 'create', { design: { ...design, name: '字'.repeat(13) } }, 400)
    await act(token, 'create', { design: { ...design, art: 'outside' } }, 400)
    const draft = (await act(token, 'create', { design: { ...design, private: '不可公开' } })).studios[0]
    shopId = draft.id
    assert.deepEqual(draft.draft, design)
    assert.equal(draft.door, null)
    assert.equal((await read(second)).studios.length, 0)
    assert.equal((await read(token)).studios.length, 1)
    await act(second, 'save', { revision: 1, design }, 403)
    await act(token, 'submit', { revision: 1 })
    await act(token, 'publish', {}, 409)
    await save({ ...design, name: '从未送审' })
    await act(token, 'save', { revision: 1, design }, 409)
    await act(second, 'review', { revision: 1, approve: true }, 403)
    await act(admin, 'review', { revision: 2, approve: true }, 409)
    const review = await read(admin)
    assert.equal(review.reviews.length, 1)
    assert.deepEqual(review.reviews[0].design, design)
    assert.ok(!JSON.stringify(review).includes('从未送审'))
    assert.equal((await read(second)).reviews.length, 0)
    await act(admin, 'review', { revision: 1, approve: true })
    assert.equal(await visit(), undefined)
    await act(second, 'publish', {}, 403)
    await act(token, 'publish')
    const live = await visit()
    assert.deepEqual(live.design, design)
    assert.equal(live.role, null)
    assert.equal(live.door, 1)
    assert.equal(live.edition, 1)
    assert.equal((await studio()).draft.name, '从未送审')
    assert.doesNotMatch(JSON.stringify(await read(null)), /从未送审|@example.test|不可公开/)
  })

  await t.test('合伙码仅能使用一次，合伙人只能改草稿，撤销后立即失权', async () => {
    const code = (await act(token, 'invite')).studios[0].invite
    assert.ok(code)
    assert.ok(!JSON.stringify(await read(partner)).includes(code))
    await act(partner, 'join', { code: 'wrong' }, 403)
    const joined = (await act(partner, 'join', { code })).studios[0]
    assert.equal(joined.role, 'partner')
    assert.equal(joined.invite, null)
    assert.equal(joined.stats, null)
    assert.equal(joined.lastWeek, null)
    await act(second, 'join', { code }, 403)
    const shared = (await save(design, partner)).studios[0]
    assert.equal(shared.stats, null)
    await act(partner, 'submit', { revision: shared.revision }, 403)
    await act(partner, 'publish', {}, 403)
    await act(partner, 'revoke', {}, 403)
    await act(token, 'revoke')
    assert.equal((await read(partner)).studios.length, 0)
    await act(partner, 'save', { revision: shared.revision, design }, 403)
    await act(partner, 'join', { code }, 403)
  })

  await t.test('征名按作品限一次，署名与明信片只来自真实投稿，装修不重置活动', async () => {
    await act(second, 'send', { kind: 'name', text: '未同意' }, 400)
    await act(second, 'send', { kind: 'name', text: '字'.repeat(25), consent: true }, 400)
    const incoming = await send(second, 'name', '山涧的清风')
    const post = incoming.inbox[0]
    assert.ok(post.mine)
    await send(second, 'name', '第二份', 409)
    const other = (await send(neighbor, 'name', '一朵云')).inbox[0]
    assert.equal((await read(neighbor)).inbox.length, 1)
    assert.equal((await read(admin)).inbox.length, 0)
    assert.doesNotMatch(JSON.stringify(await read(null)), /山涧的清风|一朵云/)
    await act(second, 'accept', { id: post.id }, 403)
    await act(token, 'accept', { id: post.id, title: '冒名', author: '伪造' })
    await act(token, 'accept', { id: other.id }, 409)
    const card = (await read(second)).cards[0]
    assert.equal(card.owner, (await read(token)).me.name)
    assert.equal(card.author, incoming.me.name)
    assert.equal(card.title, post.text)
    assert.equal(card.art, design.art)
    assert.equal((await read(neighbor)).cards.length, 0)
    assert.ok((await read(neighbor)).inbox[0].stale)
    assert.ok((await read(token)).inbox.find(m => m.id === post.id).accepted)
    await update({ ...design, name: '改名后的小店', awning: 'sage', description: '新介绍' })
    assert.equal((await visit()).edition, 1)
    assert.deepEqual((await visit()).credit, { title: post.text, author: post.author })
    assert.equal((await studio()).previous.name, design.name)
    await update({ ...design, art: 'cat' })
    assert.equal((await visit()).credit, null)
    assert.deepEqual((await read(second)).cards[0], card)
    await act(token, 'accept', { id: other.id }, 409)
    await act(second, 'send', { kind: 'name', text: '过期输入', consent: true, edition: 1 }, 409)
    const old = (await send(second, 'name', '小猫')).inbox[0]
    await update({ ...design, art: 'cat', prompt: '还能取什么名字？' })
    assert.ok((await read(second)).inbox[0].stale)
    await act(token, 'accept', { id: old.id }, 409)
  })

  await t.test('咨询额度与回信原子更新，私信不进入合伙人、管理员或其他店铺', async () => {
    const code = (await act(token, 'invite')).studios[0].invite
    await act(partner, 'join', { code })
    await act(token, 'capacity', { value: 21 }, 400)
    await act(token, 'capacity', { value: 1 })
    const inquirer = await send(second, 'inquiry', '私人咨询')
    const question = inquirer.inbox[0]
    assert.equal((await visit()).remaining, 0)
    await send(neighbor, 'inquiry', '名额不足', 409)
    const msg = (await send(neighbor, 'message', '私人留言')).inbox[0]
    assert.equal((await read(partner)).inbox.length, 0)
    assert.equal((await read(partner)).studios[0].stats, null)
    assert.equal((await read(admin)).inbox.length, 0)
    await act(partner, 'reply', { id: question.id, text: '合伙人回信' }, 403)
    await act(token, 'accept', { id: msg.id }, 409)
    await act(token, 'reply', { id: question.id, text: '保密回复' })
    await act(token, 'reply', { id: question.id, text: '覆盖' }, 409)
    assert.equal((await read(second)).inbox[0].reply, '保密回复')
    assert.equal((await visit()).remaining, 1)
    assert.doesNotMatch(JSON.stringify(await read(neighbor)), /保密回复|私人咨询/)
    assert.doesNotMatch(JSON.stringify(await read(second)), /私人留言/)
    const otherShop = (await act(neighbor, 'create', { design })).studios[0].id
    await act(neighbor, 'reply', { shopId: otherShop, id: msg.id, text: '跨店回复' }, 404)
    await act(token, 'revoke')
  })

  await t.test('投票每人一票，访客和收藏按自然周统计，重开保留活动', async () => {
    const poll = { ...design, activity: 'vote', options: ['湖畔', '桥头'] }
    await update(poll)
    await act(token, 'vote', { option: 0 }, 403)
    await act(second, 'vote', { option: 2 }, 400)
    await act(second, 'vote', { option: 0 })
    await act(second, 'vote', { option: 1 }, 409)
    await act(neighbor, 'vote', { option: 1 })
    await update({ ...poll, curtain: 'blue' })
    assert.deepEqual((await visit()).votes, [1, 1])
    assert.equal((await read(second)).shops[0].myVote, 0)
    assert.equal((await visit()).myVote, null)
    await act(second, 'favorite', { value: true })
    await act(second, 'favorite', { value: false })
    await act(second, 'favorite', { value: true })
    await act(token, 'close')
    assert.equal(await visit(), undefined)
    assert.equal((await read(second)).shops.length, 0)
    await send(second, 'message', '打烊中', 404)
    await act(token, 'reopen')
    assert.ok((await read(second)).shops[0].favorite)
    assert.deepEqual((await visit()).votes, [1, 1])
    await act(token, 'visit')
    await act(second, 'visit')
    await act(second, 'visit')
    const stats = (await studio()).stats
    assert.deepEqual(stats, { visitors: 1, returning: 0, participants: 2, favorites: 1, inquiries: 1 })
    // A Monday at midnight in Beijing is still Sunday afternoon in UTC.
    const clock = Date.now
    const start = new Date(clock() + 8 * 3600000)
    start.setUTCHours(0, 0, 0, 0)
    const monday = start.getTime() + (8 - start.getUTCDay()) * 86400000 - 8 * 3600000
    try {
      Date.now = () => monday
      assert.deepEqual((await studio()).lastWeek, stats)
      await act(second, 'visit')
      await act(second, 'favorite', { value: true })
      assert.deepEqual((await studio()).stats, { visitors: 1, returning: 0, participants: 0, favorites: 0, inquiries: 0 })
      Date.now = () => monday + 86400000
      await act(second, 'visit')
      assert.equal((await studio()).stats.returning, 1)
      Date.now = () => monday + 7 * 86400000
      assert.equal((await studio()).stats.visitors, 0)
      assert.equal((await studio()).lastWeek.returning, 1)
    } finally { Date.now = clock }
    await update({ ...poll, options: ['水边', '驿站'] })
    assert.deepEqual((await visit()).votes, [0, 0])
  })

  await t.test('参与共创按取名和投票的居民去重，留言与咨询单独计算', async () => {
    const visitor = account('visitor')
    const before = (await studio()).stats
    await send(visitor, 'message', '刚刚路过这里')
    await send(visitor, 'inquiry', '还有别的花束吗')
    const after = (await studio()).stats
    assert.equal(after.participants, before.participants)
    assert.equal(after.inquiries, before.inquiries + 1)
    await act(visitor, 'vote', { option: 1 })
    assert.equal((await studio()).stats.participants, before.participants + 1)
    await update(design)
    await send(visitor, 'name', '露珠')
    assert.equal((await studio()).stats.participants, before.participants + 1)
    await send(account('artist'), 'name', '星空')
    assert.equal((await studio()).stats.participants, before.participants + 2)
  })

  await t.test('像素画校验透明格与色号，送审快照、装修、采纳明信片保留完整作品', async () => {
    const art = 'px:' + '0'.repeat(255) + 'f'
    const other = 'px:' + '0123456789abcdef'.repeat(16)
    const original = await studio()
    for (const invalid of ['px:' + '0'.repeat(256), art.slice(0, -1), art + '1', art + '\n',
      art.slice(0, -1) + 'g', art.toUpperCase(), [art], null]) {
      await act(token, 'save', { revision: original.revision, design: { ...design, art: invalid } }, 400)
    }
    assert.deepEqual((await studio()).draft, original.draft)
    const draft = (await save({ ...design, art })).studios[0]
    assert.equal(draft.draft.art, art)
    await act(token, 'submit', { revision: draft.revision })
    await save({ ...design, art: other })
    assert.equal((await read(admin)).reviews[0].design.art, art)
    await act(admin, 'review', { revision: draft.revision, approve: true })
    assert.equal((await studio()).snapshot.art, art)
    await act(token, 'publish')
    const live = await visit()
    assert.equal(live.design.art, art)
    assert.equal((await studio()).draft.art, other)
    const post = (await send(second, 'name', '夜空一星')).inbox[0]
    await act(token, 'accept', { id: post.id, art: other })
    await update({ ...design, art, awning: 'blue', curtain: 'honey' })
    assert.equal((await visit()).edition, live.edition)
    assert.equal((await visit()).credit.title, post.text)
    assert.equal((await visit()).design.art, art)
    await update({ ...design, art: other })
    assert.equal((await visit()).edition, live.edition + 1)
    assert.equal((await visit()).credit, null)
    assert.equal((await studio()).previous.art, art)
    assert.equal((await read(second)).cards.find(card => card.id === post.id).art, art)
  })

  await t.test('只展示时，未使用的活动问题和选项不进入送审快照或营业版', async () => {
    const hidden = { ...design, activity: 'none', prompt: '未公开问题', options: ['未公开甲', '未公开乙'] }
    const { revision } = (await save(hidden)).studios[0]
    await act(token, 'submit', { revision })
    assert.doesNotMatch(JSON.stringify((await read(admin)).reviews), /未公开/)
    await act(admin, 'review', { revision, approve: true })
    await act(token, 'publish')
    assert.doesNotMatch(JSON.stringify(await visit()), /未公开/)
    assert.deepEqual((await studio()).draft, hidden)
  })

  await t.test('管理员下架同时作废旧审批，打烊重开不能绕过复审', async () => {
    await save(design)
    await approve()
    await act(second, 'hide', { reason: '擅自操作' }, 403)
    await act(admin, 'hide', { reason: '请调整简介' })
    assert.equal(await visit(), undefined)
    assert.equal((await studio()).reason, '请调整简介')
    await act(token, 'reopen', {}, 403)
    await act(token, 'publish', {}, 409)
    const revision = (await studio()).revision
    await act(token, 'submit', { revision })
    await act(admin, 'review', { revision, approve: false, reason: '请重写' })
    await act(token, 'submit', { revision }, 409)
    await update({ ...design, description: '新说明' })
    assert.equal((await visit()).design.description, '新说明')
    assert.equal((await studio()).hidden, false)
  })

  await t.test('产品链接只在通过审核并发布后公开，不接受非 HTTPS、内网地址或账号凭据', async () => {
    const product = { ...design, category:'学习效率', pricing:'部分收费', activity:'none' }
    const revision = (await studio()).revision
    for (const fields of [{ category:'未知' }, { pricing:'收费' }, { url:[] }, { url:'a'.repeat(2049) }]) {
      await act(token, 'save', { revision, design: { ...product, ...fields } }, 400)
    }
    const before = await visit()
    for (const url of ['https://', 'ftp://example.com', 'http://example.com', '//example.com',
      'javascript:alert(1)', 'https://user:pw@example.com', 'https://@example.com', 'https://127.1/',
      'https://[::1]', 'https://10.0.0.1', 'https://0x7f000001', 'https://localhost',
      'https://studio.local', 'https://a.internal', 'https://printer.lan', 'https://studio.localhost',
      'https://bad label.example.com', 'https://a.example.com\\test', 'https://a.example.com/\u202eexe']) {
      const draft = (await save({ ...product, url })).studios[0]
      await act(token, 'submit', { revision: draft.revision }, 400)
    }
    assert.deepEqual(await visit(), before)
    const invalid = (await save({ ...product, url:'https://example.org', description:'' })).studios[0]
    await act(token, 'submit', { revision:invalid.revision }, 400)
    const approved = 'https://example.org/read?lang=zh#home'
    const next = 'https://example.net/draft'
    const submitted = (await save({ ...product, url:' HTTPS://EXAMPLE.ORG:443/read?lang=zh#home ' })).studios[0]
    await act(token, 'submit', { revision:submitted.revision })
    await save({ ...product, url:next })
    assert.equal((await read(admin)).reviews[0].design.url, approved)
    assert.deepEqual(await visit(), before)
    await act(admin, 'review', { revision:submitted.revision, approve:true, design:{ url:next } })
    await act(token, 'publish', { design:{ url:next } })
    const first = await visit()
    assert.equal(first.design.url, approved)
    assert.equal(first.design.category, product.category)
    assert.equal(first.design.pricing, product.pricing)
    assert.equal((await studio()).draft.url, next)
    await act(token, 'publish', {}, 409)
    await act(token, 'close')
    await act(token, 'reopen')
    assert.equal((await visit()).design.url, approved)
    const newer = (await studio()).revision
    await act(token, 'submit', { revision:newer })
    await act(admin, 'review', { revision:submitted.revision, approve:true }, 409)
    await act(admin, 'review', { revision:newer, approve:false, reason:'确认新链接' })
    await act(token, 'publish', {}, 409)
    assert.equal((await visit()).design.url, approved)
    await update({ ...product, url:'' })
    assert.equal((await visit()).design.url, undefined)
    assert.doesNotMatch(JSON.stringify(await read(null)), /example\.(net|org)/)
  })

  await t.test('一人多店使用独立门牌，按店铺校验合伙人和私信权限', async () => {
    const first = shopId
    const other = await act(token, 'create', { design:{ ...design, name:'第二间店' } })
    const next = other.createdShopId
    assert.notEqual(first, next)
    assert.equal(other.studios.find(s => s.id === next).draft.name, '第二间店')
    assert.equal(other.studios.find(s => s.id === next).door, null)
    assert.equal(other.studios.filter(s => s.role === 'owner').length, 2)
    const code = (await act(token, 'invite')).studios.find(s => s.id === first).invite
    await act(partner, 'join', { code })
    await act(partner, 'save', { shopId:next, revision:1, design }, 403)
    assert.equal((await read(partner)).studios.length, 1)
    await act(token, 'submit', { shopId:next, revision:1 })
    await act(admin, 'review', { shopId:next, revision:1, approve:true })
    await act(token, 'close')
    await act(token, 'publish', { shopId:next })
    await act(token, 'reopen')
    assert.deepEqual((await read(null)).shops.map(s=>[s.id,s.door]), [[first,1],[next,2]])
    const message = await act(second, 'send', { shopId:next, kind:'message', text:'第二家店的问题' })
    const id = message.inbox[0].id
    await act(token, 'reply', { id, text:'在第一家店回信' }, 404)
    await act(token, 'reply', { shopId:next, id, text:'第二家店的回复' })
    assert.doesNotMatch(JSON.stringify(await read(partner)), /第二家店的/)
    assert.equal((await read(second)).inbox[0].reply, '第二家店的回复')
    await act(token, 'revoke')
  })

  await t.test('八个门牌不重复，打烊保留原址，已通过审核的候选店在下架释放空位后方可营业', async () => {
    const first = shopId
    const owners = [account('ownerA'),account('ownerB')]
    for (let i = 0; i < 7; i++) {
      const who = owners[i % owners.length]
      shopId = (await act(who, 'create', { design })).createdShopId
      await act(who, 'submit', { revision: 1 })
      await act(admin, 'review', { revision: 1, approve: true })
      if (i < 6) await act(who, 'publish')
      else {
        await act(who, 'publish', {}, 409)
        assert.equal((await read(who)).studios.find(s => s.id === shopId).review, 'approved')
        await act(token, 'close', { shopId: first })
        await act(who, 'publish', {}, 409)
        await act(token, 'reopen', { shopId: first })
        await act(admin, 'hide', { shopId:first, reason:'下架释放位置' })
        await act(who, 'publish')
        await act(token, 'reopen', { shopId: first }, 403)
      }
    }
    assert.deepEqual((await read(null)).shops.map(s => s.door), [1, 2, 3, 4, 5, 6, 7, 8])
  })

  await t.test('自营店仅占空地，保留旧址和居民数据，重启不重复开店', async () => {
    const install = require('../routes/shops/official')
    const operator = (await read(admin)).me.id
    const resident = (await read(token)).me.id
    const before = (await read(null)).shops
    assert.equal(install(db,operator),0) // All eight addresses are taken.
    for (const s of before.filter(s=>[2,5,8].includes(s.door))) {
      await act(admin, 'hide', {shopId:s.id,reason:'测试空地'})
    }
    const remaining = (await read(null)).shops
    assert.equal(install(db,resident),0)
    assert.equal(install(db,operator),3)
    assert.equal(install(db,operator),0)
    const live = (await read(null)).shops
    assert.deepEqual(live.filter(s=>!s.official),remaining)
    assert.deepEqual(live.filter(s=>s.official).map(s=>[s.door,s.official]),
      [[2,'photo'],[5,'print'],[8,'star']])
    assert.equal(new Set(live.map(s=>s.door)).size,8)
    const photo = live.find(s=>s.official==='photo')
    shopId = photo.id
    assert.equal(photo.owner,'楠栖镇自营')
    assert.equal(photo.role,null)
    await act(second,'close',{},403)
    await act(admin,'save',{revision:1,design},403)
    await act(admin,'invite',{},403)
    await act(admin,'close')
    assert.equal(install(db,operator),0)
    assert.equal(await visit(),undefined)
    await act(admin,'reopen')
    assert.deepEqual(await visit(),photo)
    const imitation = await act(token,'create',{official:'photo',design:{...design,name:photo.design.name,official:'photo'}})
    const copy = imitation.studios.find(s=>s.id===imitation.createdShopId)
    assert.ok(!copy.official && !copy.draft.official)
    assert.deepEqual(db.pragma('foreign_key_check'),[])
  })

  await t.test('自营店支持真实收藏、到访与私密产品反馈，仅运营者可回复', async () => {
    await act(second,'visit')
    const favorite = await act(second,'favorite',{value:true})
    assert.ok(favorite.shops.find(s=>s.id===shopId).favorite)
    assert.equal((await visit()).favorite,false)
    await act(second,'send',{kind:'inquiry',text:'不接单'},400)
    const receipt = await send(second,'message','能保留透明背景吗？')
    const id = receipt.inbox[0].id
    const ledger = await read(admin)
    const stats = ledger.studios.find(s=>s.id===shopId).stats
    assert.equal(stats.visitors,1)
    assert.equal(stats.favorites,1)
    assert.equal(ledger.inbox.find(m=>m.id===id).shopId,shopId)
    assert.doesNotMatch(JSON.stringify(await read(token)),/能保留透明背景/)
    await act(token,'reply',{id,text:'越权'},403)
    await act(admin,'reply',{id,text:'请选 WebP'})
    assert.equal((await read(second)).inbox.find(m=>m.id===id).reply,'请选 WebP')
    assert.doesNotMatch(JSON.stringify(await read(null)),/请选 WebP/)
  })
}

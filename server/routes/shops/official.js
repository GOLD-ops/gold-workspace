const { design } = require('./check')

// Shipped with the application. Only these reviewed, built-in tools can have
// an official entry. No installation request or resident-supplied URL is accepted.
const venues = [
  { kind:'photo', door:2, name:'松果照相馆', title:'图片压缩与缩放', category:'实用工具',
    description:'把大图缩小，调整清晰度，保存为 JPEG 或 WebP。照片只在你的设备上处理。',
    template:'studio', sign:'cream', awning:'honey', plant:'daisy', art:'sunset' },
  { kind:'print', door:6, name:'风铃印画社', title:'像素明信片', category:'创意设计',
    description:'挑一幅小镇风景，写下想说的话，贴上邮票。带走一张属于你的像素明信片。',
    template:'garden', sign:'wood', awning:'rose', plant:'tulip', art:'bouquet' },
  { kind:'star', door:8, name:'星夜萤火屋', title:'萤火翻牌', category:'游戏娱乐',
    description:'每次翻开两盏灯，找到藏在灯下的相同图案。点亮整片星夜，挑战自己的最佳步数。',
    template:'library', sign:'dark', awning:'blue', plant:'fern', art:'cat' }
]

function install(db, operator) {
  return db.transaction(() => {
    // Reuse the configured town operator. Never create a user, grant a role,
    // adopt a similarly named shop, overwrite a door, or re-open a closed shop.
    const admins = db.prepare('SELECT id FROM users WHERE is_admin = 1').pluck().all()
    if (!operator && admins.length === 1) operator = admins[0]
    if (!admins.includes(operator)) return 0
    const existing = new Set(db.prepare('SELECT kind FROM shop_official').pluck().all())
    const missing = venues.filter(v => !existing.has(v.kind))
    const used = new Set(db.prepare('SELECT slot FROM shops WHERE slot IS NOT NULL').pluck().all())
    const free = [1,2,3,4,5,6,7,8].filter(n => !used.has(n))
    const create = db.prepare(`INSERT INTO shops
      (owner_id,slot,draft,published,published_revision,edition,open,capacity)
      VALUES (@operator,@slot,@payload,@payload,1,1,1,0)`)
    const register = db.prepare('INSERT INTO shop_official(kind,shop_id) VALUES (?,?)')
    let added = 0
    // Keep the other venues' preferred addresses available if one is occupied.
    missing.sort((a,b) => Number(used.has(a.door)) - Number(used.has(b.door)))
    for (const { kind, door, ...details } of missing) {
      if (!free.length) break
      const slot = free.includes(door) ? door : free[0]
      free.splice(free.indexOf(slot),1)
      const payload = JSON.stringify(design({
        ...details, pattern:'stripe', curtain:details.awning, pricing:'免费',
        activity:'none', prompt:'', options:['',''],
        furniture:{ display:0, board:1, bell:2, guestbook:3, shelf:4, plant:5 }
      },true))
      register.run(kind, create.run({operator,slot,payload}).lastInsertRowid)
      added++
    }
    return added
  }).immediate()
}

module.exports = install

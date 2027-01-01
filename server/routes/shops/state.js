const { resident } = require('../../auth')
const { db, day, monday, nameOf } = require('./store')

const catalog = db.prepare(`
  SELECT shops.*, o.kind AS official FROM shops LEFT JOIN shop_official o ON o.shop_id = shops.id
  WHERE open = 1 OR owner_id = @id OR partner_id = @id OR (@admin AND review = 'pending')
  ORDER BY slot, id`)
const credit = db.prepare('SELECT title, author FROM shop_cards WHERE shop_id = ? AND edition = ?')
const voting = db.prepare(`
  SELECT choice, COUNT(*) AS n, MAX(user_id = ?) AS mine FROM shop_votes
  WHERE shop_id = ? AND edition = ? GROUP BY choice`)
const favorite = db.prepare('SELECT active FROM shop_favorites WHERE shop_id = ? AND user_id = ?')
const pending = db.prepare(`
  SELECT COUNT(*) AS n FROM shop_posts WHERE shop_id = ? AND kind = 'inquiry' AND reply = ''`)

// Only senders and store owners have access to mail, including after closing.
const letters = db.prepare(`
  SELECT p.id, p.shop_id AS shopId, p.kind, p.body AS text, p.reply, p.created_at AS createdAt,
    p.user_id AS sender, u.town_name, u.is_admin, c.id = p.id AS accepted,
    p.kind = 'name' AND (p.edition != s.edition OR (c.id IS NOT NULL AND c.id != p.id)) AS stale
  FROM shop_posts p JOIN shops s ON p.shop_id = s.id JOIN users u ON u.id = p.user_id
  LEFT JOIN shop_cards c ON c.shop_id = p.shop_id AND c.edition = p.edition
  WHERE p.user_id = ? OR s.owner_id = ? ORDER BY p.id DESC`)
const postcards = db.prepare(`
  SELECT c.id, c.shop_id AS shopId, c.shop_name AS shopName, c.owner, c.author, c.title, c.art
  FROM shop_cards c JOIN shop_posts p ON c.id = p.id WHERE p.user_id = ? ORDER BY c.id DESC`)
const statistics = db.prepare(`
  WITH visits AS (
    SELECT user_id, COUNT(*) AS days FROM shop_visits
    WHERE shop_id = @shop AND day >= @start AND day < @end GROUP BY user_id
  ), participants AS (
    SELECT user_id FROM shop_posts WHERE shop_id = @shop AND kind = 'name' AND created_at >= @start AND created_at < @end
    UNION SELECT user_id FROM shop_votes WHERE shop_id = @shop AND created_at >= @start AND created_at < @end
  )
  SELECT (SELECT COUNT(*) FROM visits) AS visitors, (SELECT COUNT(*) FROM visits WHERE days > 1) AS "returning",
    (SELECT COUNT(*) FROM participants) AS participants,
    (SELECT COUNT(*) FROM shop_favorites WHERE shop_id = @shop AND first_at >= @start AND first_at < @end) AS favorites,
    (SELECT COUNT(*) FROM shop_posts WHERE shop_id = @shop AND kind = 'inquiry'
      AND created_at >= @start AND created_at < @end) AS inquiries`)

function state(user) {
  const me = user ? { id: user.id, name: resident(user).townName, admin: !!user.is_admin } : null
  const shops = [], studios = [], reviews = []
  const id = me?.id ?? null
  const start = monday()
  for (const row of catalog.all({ id, admin: Number(!!me?.admin) })) {
    const owner = row.official ? '楠栖镇自营' : nameOf(row.owner_id)
    const role = row.owner_id === id ? 'owner' : me && row.partner_id === id ? 'partner' : null
    const shared = {
      ...(row.official ? { official:row.official } : {}),
      id: row.id, owner, role, door: row.slot, edition: row.edition,
      capacity: row.capacity, remaining: Math.max(0, row.capacity - pending.get(row.id).n),
    }
    const published = JSON.parse(row.published)
    if (row.open) {
      const votes = [0, 0]
      let myVote = null
      for (const { choice, n, mine } of voting.all(id, row.id, row.edition)) {
        votes[choice] = n
        if (mine) myVote = choice
      }
      shops.push({
        ...shared, design: published, credit: credit.get(row.id, row.edition) ?? null,
        favorite: !!favorite.get(row.id, id)?.active, votes, myVote,
      })
    }
    if (role) {
      studios.push({
        ...shared, draft: JSON.parse(row.draft), revision: row.revision, published,
        previous: JSON.parse(row.previous), open: !!row.open, hidden: !!row.hidden,
        review: row.review, reason: row.reason, reviewRevision: row.review_revision,
        snapshot: JSON.parse(row.snapshot),
        stats: role === 'owner' ? statistics.get({ shop: row.id, start, end: start + 7 * day }) : null,
        lastWeek: role === 'owner' ? statistics.get({ shop: row.id, start: start - 7 * day, end: start }) : null,
        partner: row.partner_id ? nameOf(row.partner_id) : null,
        invite: role === 'owner' && row.invite_until > Date.now() ? row.invite : null,
      })
    }
    if (me?.admin && row.review === 'pending') {
      reviews.push({ shopId: row.id, owner, design: JSON.parse(row.snapshot), revision: row.review_revision })
    }
  }
  const inbox = me ? letters.all(id, id).map(({sender, town_name, is_admin, accepted, stale, ...letter}) => ({
    ...letter, createdAt: new Date(letter.createdAt).toISOString(),
    author: resident({ id: sender, town_name, is_admin }).townName,
    accepted: !!accepted, stale: !!stale, mine: id === sender,
  })) : []
  const cards = me ? postcards.all(id) : []
  return { me, shops, studios, inbox, cards, reviews }
}

module.exports = state

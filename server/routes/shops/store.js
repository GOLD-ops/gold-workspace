const db = require('../../db')
const { resident } = require('../../auth')

// Private edits, the version under review and the live window are separate.
// A physical address is reserved only while open. Two slots share each door.
db.exec(`
  CREATE TABLE IF NOT EXISTS shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    partner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    invite TEXT UNIQUE,
    invite_until INTEGER,
    draft TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    snapshot TEXT,
    review TEXT CHECK(review IN ('pending','approved','rejected')),
    review_revision INTEGER,
    reason TEXT NOT NULL DEFAULT '',
    published TEXT,
    published_revision INTEGER,
    previous TEXT,
    edition INTEGER NOT NULL DEFAULT 0,
    slot INTEGER CHECK(slot BETWEEN 1 AND 8),
    open INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    capacity INTEGER NOT NULL DEFAULT 3 CHECK(capacity BETWEEN 0 AND 20),
    CHECK(open = 0 OR (slot IS NOT NULL AND published IS NOT NULL AND hidden = 0))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_slot ON shops(slot) WHERE open = 1;
  CREATE INDEX IF NOT EXISTS idx_shop_partner ON shops(partner_id);
  CREATE TABLE IF NOT EXISTS shop_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    edition INTEGER NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('name','message','inquiry')),
    body TEXT NOT NULL,
    reply TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_shop_posts_author ON shop_posts(user_id);
  CREATE INDEX IF NOT EXISTS idx_shop_posts_shop ON shop_posts(shop_id, created_at);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_names ON shop_posts(shop_id, edition, user_id) WHERE kind = 'name';
  CREATE TABLE IF NOT EXISTS shop_cards (
    id INTEGER PRIMARY KEY REFERENCES shop_posts(id) ON DELETE CASCADE,
    shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    edition INTEGER NOT NULL,
    shop_name TEXT NOT NULL,
    owner TEXT NOT NULL,
    author TEXT NOT NULL,
    title TEXT NOT NULL,
    art TEXT NOT NULL,
    UNIQUE(shop_id, edition)
  );
  CREATE TABLE IF NOT EXISTS shop_votes (
    shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    edition INTEGER NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    choice INTEGER NOT NULL CHECK(choice IN (0,1)),
    created_at INTEGER NOT NULL,
    PRIMARY KEY (shop_id, edition, user_id)
  );
  CREATE TABLE IF NOT EXISTS shop_favorites (
    shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    active INTEGER NOT NULL,
    first_at INTEGER NOT NULL,
    PRIMARY KEY (shop_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS shop_visits (
    shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day INTEGER NOT NULL,
    PRIMARY KEY (shop_id, day, user_id)
  );
`)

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

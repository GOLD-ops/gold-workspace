// Keep drafts, immutable review snapshots and published windows distinct.
const shopColumns = `(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
  )`

const indexesAndTables = `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_slot ON shops(slot);
  CREATE INDEX IF NOT EXISTS idx_shop_owner ON shops(owner_id);
  CREATE INDEX IF NOT EXISTS idx_shop_partner ON shops(partner_id);
  CREATE TABLE IF NOT EXISTS shop_official (
    kind TEXT PRIMARY KEY NOT NULL CHECK(kind IN ('photo','print','star')),
    shop_id INTEGER NOT NULL UNIQUE REFERENCES shops(id) ON DELETE CASCADE
  );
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
`

function singleShopOwners(db) {
  return db.prepare(`SELECT 1 FROM pragma_index_list('shops') i
    WHERE i.origin = 'u' AND (SELECT group_concat(name) FROM pragma_index_info(i.name)) = 'owner_id'`).get()
}

// v1 made owner_id UNIQUE. SQLite requires rebuilding the parent table to
// change this constraint. Keep all related tables, IDs and saved JSON intact.
function migrateOwners(db) {
  const extras = db.prepare(`SELECT sql FROM sqlite_master WHERE tbl_name = 'shops'
    AND type IN ('trigger','index') AND sql IS NOT NULL
    AND name NOT IN ('idx_shop_slot','idx_shop_partner')`).all()
  db.exec(`
    CREATE TABLE shops_v11 ${shopColumns};
    INSERT INTO shops_v11 SELECT * FROM shops;
    -- A previously closed shop could refer to an occupied slot. Preserve its
    -- address only when available. An open shop always has first claim.
    UPDATE shops_v11 SET slot = NULL
      WHERE hidden = 1 OR (open = 0 AND slot IS NOT NULL AND EXISTS (
        SELECT 1 FROM shops s WHERE s.slot = shops_v11.slot AND s.hidden = 0
        AND (s.open = 1 OR s.id < shops_v11.id)
      ));
    -- Never reuse a deleted ID that may still be present in shared links.
    UPDATE sqlite_sequence
      SET seq = max(seq,coalesce((SELECT seq FROM sqlite_sequence WHERE name = 'shops'),0))
      WHERE name = 'shops_v11';
    DROP TABLE shops;
    ALTER TABLE shops_v11 RENAME TO shops;
  `)
  for (const { sql } of extras) db.exec(sql)
}

module.exports = function initialize(db) {
  // Foreign key enforcement must be disabled outside the transaction, or
  // DROP TABLE cascades to the posts, votes, cards, visits and favorites.
  const migrate = !!singleShopOwners(db)
  const enforce = migrate && db.pragma('foreign_keys', { simple: true })
  if (enforce && db.inTransaction) throw Error('店铺升级需要独立事务')
  if (enforce) db.pragma('foreign_keys = OFF')
  try {
    db.transaction(() => {
      if (migrate && singleShopOwners(db)) {
        if (db.pragma('foreign_keys', { simple: true })) throw Error('店铺升级前未暂停外键约束')
        migrateOwners(db)
      }
      db.exec(`CREATE TABLE IF NOT EXISTS shops ${shopColumns};`)
      db.exec(indexesAndTables)
      if (migrate && db.pragma('foreign_key_check').length) throw Error('店铺升级未通过外键检查')
    }).immediate()
  } finally {
    if (enforce) db.pragma('foreign_keys = ON')
  }
}

const assert = require('node:assert/strict')
const Database = require('better-sqlite3')
const initialize = require('../routes/shops/schema')

// A v1 fixture with child records in all five tables. No application DB or network.
function previous() {
  const db = new Database(':memory:')
  db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users VALUES (1),(2),(3),(4),(5),(6);')
  initialize(db)
  db.exec(`
    DROP TABLE shops;
    CREATE TABLE shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      partner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      invite TEXT UNIQUE, invite_until INTEGER, draft TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1, snapshot TEXT,
      review TEXT CHECK(review IN ('pending','approved','rejected')),
      review_revision INTEGER, reason TEXT NOT NULL DEFAULT '',
      published TEXT, published_revision INTEGER, previous TEXT,
      edition INTEGER NOT NULL DEFAULT 0, slot INTEGER CHECK(slot BETWEEN 1 AND 8),
      open INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
      capacity INTEGER NOT NULL DEFAULT 3 CHECK(capacity BETWEEN 0 AND 20),
      CHECK(open = 0 OR (slot IS NOT NULL AND published IS NOT NULL AND hidden = 0))
    );
    CREATE UNIQUE INDEX idx_shop_slot ON shops(slot) WHERE open = 1;
    CREATE INDEX idx_shop_partner ON shops(partner_id);
    INSERT INTO shops (id,owner_id,draft,published,edition,slot,open,hidden) VALUES
      (10,1,'{"name":"old"}','{"name":"old"}',1,5,0,0),
      (11,2,'{"name":"draft"}','{"name":"live"}',2,5,1,0),
      (12,3,'{}','{}',1,8,0,0),
      (13,4,'{}','{}',1,4,0,1),
      (98,5,'{}',NULL,0,NULL,0,0);
    DELETE FROM shops WHERE id = 98;
    UPDATE shops SET partner_id=5, snapshot='{"name":"pending"}', review='pending',
      revision=4, review_revision=3, published_revision=2, previous='{"name":"previous"}' WHERE id=11;
    INSERT INTO shop_posts VALUES (3,11,2,6,'name','夏天','好',100);
    INSERT INTO shop_cards VALUES (3,11,2,'风铃','小禾','阿梨','夏天','book');
    INSERT INTO shop_votes VALUES (11,1,6,1,100);
    INSERT INTO shop_visits VALUES (11,6,100);
    INSERT INTO shop_favorites VALUES (11,6,1,100);
  `)
  return db
}

module.exports = async function shopUpgrade(t) {
  await t.test('旧库升级保留店铺、外键、门牌、私信、双署名、自增序号，再次启动幂等', t => {
    const db = previous()
    t.after(() => db.close())
    const related = () => ['shop_posts','shop_cards','shop_votes','shop_visits','shop_favorites']
      .map(table => db.prepare('SELECT * FROM ' + table).all())
    const record = () => db.prepare('SELECT * FROM shops WHERE id=11').get()
    const saved = record(), children = related()
    assert.throws(() => db.exec("INSERT INTO shops (owner_id,draft) VALUES (2,'{}')"), /UNIQUE/)
    initialize(db)
    initialize(db)
    assert.equal(db.pragma('foreign_keys', { simple:true }), 1)
    assert.deepEqual(record(), saved)
    assert.deepEqual(related(), children)
    assert.deepEqual(db.prepare('SELECT slot FROM shops ORDER BY id').pluck().all(), [null,5,8,null])
    const id = db.prepare("INSERT INTO shops (owner_id,draft) VALUES (2,'{}')").run().lastInsertRowid
    assert.equal(id, 99)
    assert.throws(() => db.exec('UPDATE shops SET slot=8 WHERE id=99'), /UNIQUE/)
    assert.deepEqual(db.pragma('foreign_key_check'), [])
    assert.equal(db.pragma('integrity_check', { simple:true }), 'ok')
    db.exec('DELETE FROM users WHERE id=2')
    assert.deepEqual(related(), [[],[],[],[],[]])
  })

  await t.test('升级遇到异常回滚至原表和原索引，恢复外键约束', t => {
    const db = previous()
    t.after(() => db.close())
    // Simulate a failure after copying the parent and rebuilding its indexes.
    db.pragma('foreign_keys = OFF')
    db.exec('INSERT INTO shop_visits VALUES (500,2,100)')
    db.pragma('foreign_keys = ON')
    const before = db.prepare("SELECT name,sql FROM sqlite_master WHERE tbl_name='shops' ORDER BY name").all()
    assert.throws(() => initialize(db), /外键检查/)
    assert.deepEqual(db.prepare("SELECT name,sql FROM sqlite_master WHERE tbl_name='shops' ORDER BY name").all(), before)
    assert.equal(db.pragma('foreign_keys', { simple:true }), 1)
    assert.equal(db.prepare('SELECT title FROM shop_cards').get().title, '夏天')
    assert.equal(db.prepare('SELECT slot FROM shops WHERE id=10').get().slot, 5)
    assert.throws(() => db.exec("INSERT INTO shops (owner_id,draft) VALUES (2,'{}')"), /UNIQUE/)
    db.exec('DELETE FROM shop_visits WHERE shop_id=500')
    initialize(db)
    assert.deepEqual(db.pragma('foreign_key_check'), [])
  })
}

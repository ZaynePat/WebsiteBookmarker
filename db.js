const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'app.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('[DB] Connection error:', err.message);
  } else {
    console.log('[DB] Connected to SQLite database at:', dbPath);
  }
});

// Initialize tables
db.serialize(() => {
  // Ensure foreign key constraints are enforced
  db.run('PRAGMA foreign_keys = ON');
  console.log('[DB] Initializing tables...');
  
  db.run(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) console.error('[DB] Error creating items table:', err.message);
    else console.log('[DB] Items table ready');
  });

  // New: table to store multiple URLs per item
  db.run(`
    CREATE TABLE IF NOT EXISTS item_urls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) console.error('[DB] Error creating item_urls table:', err.message);
    else console.log('[DB] Item_urls table ready');
  });
  db.run(`
    CREATE TABLE IF NOT EXISTS monitored_sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) console.error('[DB] Error creating monitored_sites table:', err.message);
    else console.log('[DB] Monitored_sites table ready');
  });
});

// Simple, direct database functions
function listItems(callback) {
  console.log('[DB] listItems called');
  db.all('SELECT id, name, url FROM items ORDER BY id DESC', (err, rows) => {
    if (err) {
      console.error('[DB] Error listing items:', err.message);
      callback(err, []);
    } else {
      console.log('[DB] Listed items:', rows ? rows.length : 0, 'records');
      callback(null, rows || []);
    }
  });
}

function findItem(id, callback) {
  console.log('[DB] findItem called with id:', id);
  db.get('SELECT id, name, url FROM items WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('[DB] Error finding item:', err.message);
      callback(err, null);
    } else {
      console.log('[DB] Found item:', row);
      callback(null, row);
    }
  });
}

function createItem(name, url, callback) {
  console.log('[DB] createItem called:', { name, url });
  db.run(
    'INSERT INTO items (name, url) VALUES (?, ?)',
    [name, url || null],
    function(err) {
      if (err) {
        console.error('[DB] Error creating item:', err.message);
        callback(err, null);
      } else {
        console.log('[DB] Item created with ID:', this.lastID);
        callback(null, { id: this.lastID, name, url });
      }
    }
  );
}

function updateItem(id, name, url, callback) {
  console.log('[DB] updateItem called:', { id, name, url });
  db.run(
    'UPDATE items SET name = ?, url = ? WHERE id = ?',
    [name, url || null, id],
    function(err) {
      if (err) {
        console.error('[DB] Error updating item:', err.message);
        callback(err);
      } else {
        console.log('[DB] Item updated, changes:', this.changes);
        callback(null);
      }
    }
  );
}

// URLs helpers
function addItemUrls(itemId, urls, callback) {
  if (!urls || urls.length === 0) return callback(null);
  const stmt = db.prepare('INSERT INTO item_urls (item_id, url) VALUES (?, ?)');
  for (const u of urls) {
    stmt.run(itemId, u);
  }
  stmt.finalize(callback);
}

function listItemUrls(itemId, callback) {
  db.all('SELECT id, url FROM item_urls WHERE item_id = ? ORDER BY id ASC', [itemId], (err, rows) => {
    callback(err, rows || []);
  });
}

function deleteItemUrl(urlId, callback) {
  db.run('DELETE FROM item_urls WHERE id = ?', [urlId], callback);
}

function deleteAllItemUrls(itemId, callback) {
  db.run('DELETE FROM item_urls WHERE item_id = ?', [itemId], callback);
}

function deleteItem(id, callback) {
  console.log('[DB] deleteItem called with id:', id);
  db.run('DELETE FROM items WHERE id = ?', [id], function(err) {
    if (err) {
      console.error('[DB] Error deleting item:', err.message);
      callback(err);
    } else {
      console.log('[DB] Item deleted, changes:', this.changes);
      callback(null);
    }
  });
}

function listMonitored(callback) {
  db.all('SELECT id, url, note, created_at FROM monitored_sites ORDER BY created_at DESC', (err, rows) => {
    callback(err, rows || []);
  });
}

function addMonitored(url, note, callback) {
  db.run(
    'INSERT OR IGNORE INTO monitored_sites (url, note) VALUES (?, ?)',
    [url, note || null],
    function(err) {
      callback(err, this.lastID);
    }
  );
}

function removeMonitored(id, callback) {
  db.run('DELETE FROM monitored_sites WHERE id = ?', [id], callback);
}

function findMonitored(id, callback) {
  db.get('SELECT id, url, note, created_at FROM monitored_sites WHERE id = ?', [id], callback);
}

module.exports = {
  listItems,
  findItem,
  createItem,
  updateItem,
  deleteItem,
  addItemUrls,
  listItemUrls,
  deleteItemUrl,
  deleteAllItemUrls,
  listMonitored,
  addMonitored,
  removeMonitored,
  findMonitored,
  db // Export db for graceful shutdown
};

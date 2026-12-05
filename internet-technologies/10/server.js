
const Database = require('better-sqlite3');
const path = require('node:path');
const { createApp } = require('./app');

const PORT = 3000;

const db = new Database(path.join(__dirname, 'data.db'));

db.pragma('foreign_keys = ON');

db.prepare(
    'CREATE TABLE IF NOT EXISTS books (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'title TEXT NOT NULL, ' +
    'author TEXT NOT NULL, ' +
    'year INTEGER NOT NULL, ' +
    'genre TEXT NOT NULL' +
    ')'
).run();

const bookColumns = db.prepare('PRAGMA table_info(books)').all();

if (!bookColumns.some(column => column.name === 'quantity')) {
    db.exec(
        'ALTER TABLE books ADD COLUMN quantity INTEGER NOT NULL DEFAULT 10 CHECK(quantity >= 0)'
    );
}

db.prepare(
    'CREATE TABLE IF NOT EXISTS reservations (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'book_id INTEGER NOT NULL, ' +
    'quantity INTEGER NOT NULL CHECK(quantity > 0), ' +
    'created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, ' +
    'FOREIGN KEY (book_id) REFERENCES books(id)' +
    ')'
).run();

const app = createApp(db);

app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});

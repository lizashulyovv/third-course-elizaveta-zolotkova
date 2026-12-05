
const Database = require('better-sqlite3');

function createTestDb() {
    const db = new Database(':memory:');

    db.pragma('foreign_keys = ON');

    db.exec(`
        CREATE TABLE books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            year INTEGER NOT NULL,
            genre TEXT NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 10 CHECK(quantity >= 0)
        );

        CREATE TABLE reservations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL CHECK(quantity > 0),
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (book_id) REFERENCES books(id)
        );
    `);

    return db;
}

function addTestBooks(db) {
    const insert = db.prepare(
        'INSERT INTO books (title, author, year, genre, quantity) VALUES (?, ?, ?, ?, ?)'
    );

    insert.run('Война и мир', 'Лев Толстой', 1869, 'Роман', 10);
    insert.run('Преступление и наказание', 'Фёдор Достоевский', 1866, 'Роман', 5);
    insert.run('Мастер и Маргарита', 'Михаил Булгаков', 1967, 'Фантастика', 8);
}

module.exports = {
    createTestDb,
    addTestBooks
};

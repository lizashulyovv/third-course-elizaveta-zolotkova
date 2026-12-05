
const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database('data.db');
db.prepare(
    'CREATE TABLE IF NOT EXISTS books (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'title TEXT NOT NULL, ' +
    'author TEXT NOT NULL, ' +
    'year INTEGER NOT NULL, ' +
    'genre TEXT NOT NULL' +
    ')'
).run();


app.get('/api/books', (req, res) => {
    const author = req.query.author;
    const genre = req.query.genre;

    let sql = 'SELECT id, title, author, year, genre FROM books WHERE 1 = 1';
    const params = [];

    if (author) {
        sql += ' AND author = ?';
        params.push(author);
    }

    if (genre) {
        sql += ' AND genre = ?';
        params.push(genre);
    }

    sql += ' ORDER BY id';

    const rows = db.prepare(sql).all(...params);

    res.json(rows);
});

app.get('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);

    const book = db.prepare(
        'SELECT id, title, author, year, genre FROM books WHERE id = ?'
    ).get(id);

    if (!book) {
        return res.status(404).json({
            error: 'Book not found'
        });
    }

    res.json(book);
});

app.post('/api/books', (req, res) => {
    const title = String(req.body.title ?? '').trim();
    const author = String(req.body.author ?? '').trim();
    const year = Number(req.body.year);
    const genre = String(req.body.genre ?? '').trim();

    if (!title || !author || !year || !genre) {
        return res.status(400).json({
            error: 'Required fields are missing'
        });
    }

    const result = db.prepare(
        'INSERT INTO books (title, author, year, genre) VALUES (?, ?, ?, ?)'
    ).run(title, author, year, genre);

    const book = db.prepare(
        'SELECT * FROM books WHERE id = ?'
    ).get(result.lastInsertRowid);

    res.status(201).json(book);
});

app.patch('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);

    const current = db.prepare(
        'SELECT * FROM books WHERE id = ?'
    ).get(id);

    if (!current) {
        return res.status(404).json({
            error: 'Book not found'
        });
    }

    const title =
        req.body.title === undefined
            ? current.title
            : String(req.body.title).trim();

    const author =
        req.body.author === undefined
            ? current.author
            : String(req.body.author).trim();

    const year =
        req.body.year === undefined
            ? current.year
            : Number(req.body.year);

    const genre =
        req.body.genre === undefined
            ? current.genre
            : String(req.body.genre).trim();

    if (!title || !author || !year || !genre) {
        return res.status(400).json({
            error: 'Invalid book data'
        });
    }

    db.prepare(
        'UPDATE books SET title = ?, author = ?, year = ?, genre = ? WHERE id = ?'
    ).run(title, author, year, genre, id);

    const updated = db.prepare(
        'SELECT * FROM books WHERE id = ?'
    ).get(id);

    res.json(updated);
});

app.delete('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);

    const result = db.prepare(
        'DELETE FROM books WHERE id = ?'
    ).run(id);

    if (result.changes === 0) {
        return res.status(404).json({
            error: 'Book not found'
        });
    }

    res.status(204).end();
});

app.use((req, res) => {
    res.status(404).json({
        error: 'Route not found'
    });
});

app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        error: 'Internal server error'
    });
});

app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});

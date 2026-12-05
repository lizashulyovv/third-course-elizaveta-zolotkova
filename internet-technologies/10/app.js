
const express = require('express');
const path = require('node:path');

function parsePositiveInt(raw, defaultValue, maxValue) {
    if (raw === undefined) return defaultValue;

    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
        return null;
    }

    const value = Number(raw);

    if (!Number.isSafeInteger(value) || value > maxValue) {
        return null;
    }

    return value;
}

function isPositiveInteger(value) {
    return Number.isSafeInteger(value) && value > 0;
}

function createReservationTransaction(db) {
    const decreaseQuantity = db.prepare(
        'UPDATE books SET quantity = quantity - ? ' +
        'WHERE id = ? AND quantity >= ?'
    );

    const saveReservation = db.prepare(
        'INSERT INTO reservations (book_id, quantity) VALUES (?, ?)'
    );

    return db.transaction((bookId, quantity, failAfterDecrease = false) => {
        const book = db.prepare(
            'SELECT id FROM books WHERE id = ?'
        ).get(bookId);

        if (!book) {
            throw new Error('BOOK_NOT_FOUND');
        }

        const result = decreaseQuantity.run(quantity, bookId, quantity);

        if (result.changes !== 1) {
            throw new Error('INSUFFICIENT_QUANTITY');
        }

        if (failAfterDecrease) {
            throw new Error('TEST_ROLLBACK');
        }

        const reservation = saveReservation.run(bookId, quantity);

        return {
            id: Number(reservation.lastInsertRowid),
            bookId,
            quantity
        };
    });
}

function createApp(db) {
    const app = express();
    const reservationTransaction = createReservationTransaction(db);

    app.use(express.json());
    app.use(express.static(path.join(__dirname, 'public')));

    app.get('/api/books', (req, res) => {
        const search = req.query.search || '';
        const genre = req.query.genre || '';

        const sortColumns = {
            title: 'title',
            year: 'year'
        };

        const sort = req.query.sort ?? 'title';
        const order = req.query.order ?? 'asc';

        const page = parsePositiveInt(req.query.page, 1, 1000000);
        const limit = parsePositiveInt(req.query.limit, 10, 100);

        if (
            page === null ||
            limit === null ||
            !Object.hasOwn(sortColumns, sort) ||
            !['asc', 'desc'].includes(order)
        ) {
            return res.status(400).json({
                error: 'Invalid query parameters'
            });
        }

        const sortSql = sortColumns[sort];
        const orderSql = order.toUpperCase();

        let sql = ' FROM books WHERE 1 = 1';
        const params = [];

        if (search) {
            sql += ' AND title LIKE ?';
            params.push(`%${search}%`);
        }

        if (genre) {
            sql += ' AND genre = ?';
            params.push(genre);
        }

        const total = db.prepare(
            'SELECT COUNT(*) AS total' + sql
        ).get(...params).total;

        const offset = (page - 1) * limit;

        const items = db.prepare(
            'SELECT id, title, author, year, genre, quantity' +
            sql +
            ' ORDER BY ' + sortSql + ' ' + orderSql +
            ', id ASC LIMIT ? OFFSET ?'
        ).all(...params, limit, offset);

        res.json({
            items,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    });

    app.get('/api/books/:id', (req, res) => {
        const id = Number(req.params.id);

        const book = db.prepare(
            'SELECT id, title, author, year, genre, quantity FROM books WHERE id = ?'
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

    app.post('/api/reservations', (req, res) => {
        const { bookId, quantity } = req.body ?? {};

        if (!isPositiveInteger(bookId) || !isPositiveInteger(quantity)) {
            return res.status(400).json({
                error: 'Некорректные параметры'
            });
        }

        try {
            const result = reservationTransaction(bookId, quantity);

            return res.status(201).json(result);
        } catch (error) {
            if (error.message === 'BOOK_NOT_FOUND') {
                return res.status(404).json({
                    error: 'Книга не найдена'
                });
            }

            if (error.message === 'INSUFFICIENT_QUANTITY') {
                return res.status(409).json({
                    error: 'Недостаточно доступных экземпляров'
                });
            }

            console.error(error);

            return res.status(500).json({
                error: 'Ошибка сервера'
            });
        }
    });

    app.get('/api/reservations', (req, res) => {
        const rows = db.prepare(
            'SELECT reservations.id, reservations.book_id, books.title, ' +
            'reservations.quantity, reservations.created_at ' +
            'FROM reservations ' +
            'JOIN books ON books.id = reservations.book_id ' +
            'ORDER BY reservations.id DESC LIMIT 50'
        ).all();

        res.json(rows);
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

    return app;
}

module.exports = {
    createApp,
    createReservationTransaction
};

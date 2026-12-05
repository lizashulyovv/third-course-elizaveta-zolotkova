const test = require('node:test');
const assert = require('node:assert/strict');
const { createReservationTransaction } = require('../app');
const { createTestDb, addTestBooks } = require('../database-test-helper');

test('Reservation transaction decreases quantity and saves reservation', () => {
    const db = createTestDb();
    addTestBooks(db);

    try {
        const reservationTransaction = createReservationTransaction(db);

        const result = reservationTransaction(1, 2);

        const book = db.prepare(
            'SELECT quantity FROM books WHERE id = ?'
        ).get(1);

        const reservation = db.prepare(
            'SELECT * FROM reservations WHERE id = ?'
        ).get(result.id);

        assert.equal(book.quantity, 8);
        assert.equal(reservation.book_id, 1);
        assert.equal(reservation.quantity, 2);
    } finally {
        db.close();
    }
});

test('Reservation transaction rolls back all changes after failure', () => {
    const db = createTestDb();
    addTestBooks(db);

    try {
        const reservationTransaction = createReservationTransaction(db);

        const quantityBefore = db.prepare(
            'SELECT quantity FROM books WHERE id = ?'
        ).get(1).quantity;

        const reservationsBefore = db.prepare(
            'SELECT COUNT(*) AS total FROM reservations'
        ).get().total;

        assert.throws(
            () => reservationTransaction(1, 2, true),
            { message: 'TEST_ROLLBACK' }
        );

        const quantityAfter = db.prepare(
            'SELECT quantity FROM books WHERE id = ?'
        ).get(1).quantity;

        const reservationsAfter = db.prepare(
            'SELECT COUNT(*) AS total FROM reservations'
        ).get().total;

        assert.equal(quantityAfter, quantityBefore);
        assert.equal(reservationsAfter, reservationsBefore);
    } finally {
        db.close();
    }
});

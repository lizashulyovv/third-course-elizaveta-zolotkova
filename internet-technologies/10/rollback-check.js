const { db, reservationTransaction } = require('./server');

const book = db.prepare(
    'SELECT id, title, quantity FROM books ORDER BY id LIMIT 1'
).get();

if (!book) {
    console.log('В базе нет книг для проверки.');
    process.exit(0);
}

const reservationsBefore = db.prepare(
    'SELECT COUNT(*) AS total FROM reservations'
).get().total;

console.log('До проверки:');
console.log('Книга:', book.title);
console.log('Доступно:', book.quantity);
console.log('Количество бронирований:', reservationsBefore);

try {
    reservationTransaction(book.id, 1, true);
} catch (error) {
    if (error.message !== 'TEST_ROLLBACK') {
        throw error;
    }

    console.log('Получено тестовое исключение:', error.message);
}

const bookAfter = db.prepare(
    'SELECT id, title, quantity FROM books WHERE id = ?'
).get(book.id);

const reservationsAfter = db.prepare(
    'SELECT COUNT(*) AS total FROM reservations'
).get().total;

console.log('После проверки:');
console.log('Доступно:', bookAfter.quantity);
console.log('Количество бронирований:', reservationsAfter);

if (
    bookAfter.quantity === book.quantity &&
    reservationsAfter === reservationsBefore
) {
    console.log('ROLLBACK выполнен: изменения отменены.');
} else {
    console.log('Ошибка: состояние базы изменилось.');
    process.exitCode = 1;
}

db.close();
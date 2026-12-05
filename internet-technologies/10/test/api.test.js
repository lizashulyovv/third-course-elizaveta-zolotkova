const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../app');
const { createTestDb, addTestBooks } = require('../database-test-helper');

async function withServer(callback) {
    const db = createTestDb();
    addTestBooks(db);

    const app = createApp(db);
    const server = app.listen(0);

    await new Promise(resolve => server.once('listening', resolve));

    const address = server.address();
    const url = `http://127.0.0.1:${address.port}`;

    try {
        await callback(url, db);
    } finally {
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });

        db.close();
    }
}

test('GET /api/books returns the list of books', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books`);
        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.items.length, 3);
        assert.equal(data.pagination.total, 3);
    });
});

test('GET /api/books/:id returns 404 for a missing book', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books/99999`);

        assert.equal(response.status, 404);
    });
});

test('POST /api/books creates a book', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: 'Новая книга',
                author: 'Новый автор',
                year: 2020,
                genre: 'Роман'
            })
        });

        const data = await response.json();

        assert.equal(response.status, 201);
        assert.equal(data.title, 'Новая книга');
    });
});

test('POST /api/books rejects invalid data', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: '',
                author: 'Автор',
                year: 2020,
                genre: 'Роман'
            })
        });

        assert.equal(response.status, 400);
    });
});

test('PATCH /api/books/:id updates a book', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books/1`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Изменённое название' })
        });

        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.title, 'Изменённое название');
    });
});

test('DELETE /api/books/:id deletes a book', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books/1`, {
            method: 'DELETE'
        });

        assert.equal(response.status, 204);

        const check = await fetch(`${url}/api/books/1`);

        assert.equal(check.status, 404);
    });
});

test('GET /api/books filters books by genre', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books?genre=Роман`);
        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.pagination.total, 2);
        assert.ok(data.items.every(book => book.genre === 'Роман'));
    });
});

test('GET /api/books sorts books by title', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books?sort=title&order=asc`);
        const data = await response.json();

        assert.equal(response.status, 200);
        assert.deepEqual(
            data.items.map(book => book.title),
            ['Война и мир', 'Мастер и Маргарита', 'Преступление и наказание']
        );
    });
});

test('GET /api/books paginates results correctly', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books?page=2&limit=1`);
        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.items.length, 1);
        assert.equal(data.pagination.page, 2);
        assert.equal(data.pagination.limit, 1);
        assert.equal(data.pagination.total, 3);
        assert.equal(data.pagination.pages, 3);
    });
});

test('GET /api/books rejects invalid query parameters', async () => {
    await withServer(async url => {
        const response = await fetch(`${url}/api/books?page=0`);

        assert.equal(response.status, 400);
    });
});

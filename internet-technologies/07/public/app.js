
const bookList = document.getElementById('book-list');
const message = document.getElementById('message');
const refreshButton = document.getElementById('refresh-button');

let books = [];

async function request(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        let message = 'HTTP ' + response.status;

        try {
            const data = await response.json();
            message = data.error || message;
        } catch {
        }

        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

function showMessage(messageText) {
    message.textContent = messageText;
}

function render() {
    bookList.replaceChildren();

    if (books.length === 0) {
        bookList.textContent = 'Список пуст';
        return;
    }

    for (const book of books) {
        const li = document.createElement('li');
        li.textContent = book.title + ' — ' + book.author + ', ' + book.year + ', ' + book.genre;

        const editButton = document.createElement('button');
        editButton.textContent = 'Изменить';

        editButton.addEventListener('click', async () => {
            const title = prompt('Введите новое название книги:', book.title);

            if (title === null) {
                return;
            }

            if (!title.trim()) {
                showMessage('Название не может быть пустым');
                return;
            }

            try {
                await updateBook(book.id, title.trim());
                await refreshBooks();
                showMessage('Название изменено');
            } catch (error) {
                showMessage(error.message);
            }
        });

        const deleteButton = document.createElement('button');
        deleteButton.textContent = 'Удалить';

        deleteButton.addEventListener('click', async () => {
            if (!confirm('Удалить книгу?')) {
                return;
            }

            try {
                await deleteBook(book.id);
                await refreshBooks();
                showMessage('Книга удалена');
            } catch (error) {
                showMessage(error.message);
            }
        });

        li.append(editButton);
        li.append(deleteButton);
        bookList.append(li);
    }
}

async function refreshBooks() {
    showMessage('Загрузка');

    try {
        books = await request('/api/books');
        render();
        showMessage('');
    } catch (error) {
        showMessage(error.message);
    }
}

async function createBook(title, author, year, genre) {
    return request('/api/books', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            title,
            author,
            year,
            genre
        })
    });
}

async function updateBook(id, title) {
    await request('/api/books/' + id, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ title })
    });
}

async function deleteBook(id) {
    await request('/api/books/' + id, {
        method: 'DELETE'
    });
}

const bookForm = document.getElementById('book-form');

bookForm.addEventListener('submit', async event => {
    event.preventDefault();

    const title = document.getElementById('title').value.trim();
    const author = document.getElementById('author').value.trim();
    const year = document.getElementById('year').value;
    const genre = document.getElementById('genre').value.trim();

    if (!title || !author || !year || !genre) {
        showMessage('Заполните все поля');
        return;
    }

    try {
        await createBook(title, author, Number(year), genre);
        bookForm.reset();
        await refreshBooks();
        showMessage('Книга добавлена');
    } catch (error) {
        showMessage(error.message);
    }
});

refreshButton.addEventListener('click', refreshBooks);

refreshBooks();

const bookList = document.getElementById('book-list');
const message = document.getElementById('message');
const refreshButton = document.getElementById('refresh-button');
const bookForm = document.getElementById('book-form');
const filterForm = document.getElementById('filter-form');
const prevButton = document.getElementById('prev-button');
const nextButton = document.getElementById('next-button');
const pageInfo = document.getElementById('page-info');

const searchInput = document.getElementById('search');
const genreFilter = document.getElementById('genre-filter');
const sortSelect = document.getElementById('sort');
const orderSelect = document.getElementById('order');
const limitSelect = document.getElementById('limit');

const reservationForm = document.getElementById('reservation-form');
const reservationBook = document.getElementById('reservation-book');
const reservationQuantity = document.getElementById('reservation-quantity');
const reservationList = document.getElementById('reservation-list');

let books = [];
let page = 1;
let pages = 0;

async function request(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        let errorMessage = 'HTTP ' + response.status;

        try {
            const data = await response.json();
            errorMessage = data.error || errorMessage;
        } catch {
        }

        throw new Error(errorMessage);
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
    }

    for (const book of books) {
        const li = document.createElement('li');

        li.textContent = book.title + ' — ' + book.author +
            ', ' + book.year + ', ' + book.genre +
            ', доступно: ' + book.quantity;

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
                await refreshBookOptions();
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
                await refreshBookOptions();
                showMessage('Книга удалена');
            } catch (error) {
                showMessage(error.message);
            }
        });

        li.append(editButton);
        li.append(deleteButton);
        bookList.append(li);
    }

    pageInfo.textContent = 'Страница ' + page + ' из ' + pages;

    prevButton.disabled = page <= 1;
    nextButton.disabled = pages === 0 || page >= pages;
}

async function refreshBooks() {
    showMessage('Загрузка');

    const params = new URLSearchParams();

    if (searchInput.value.trim()) {
        params.set('search', searchInput.value.trim());
    }

    if (genreFilter.value.trim()) {
        params.set('genre', genreFilter.value.trim());
    }

    params.set('sort', sortSelect.value);
    params.set('order', orderSelect.value);
    params.set('page', page);
    params.set('limit', limitSelect.value);

    try {
        const data = await request('/api/books?' + params.toString());

        books = data.items;
        pages = data.pagination.pages;

        if (pages > 0 && page > pages) {
            page = pages;
            await refreshBooks();
            return;
        }

        if (pages === 0) {
            page = 1;
        }

        render();
        showMessage('');
    } catch (error) {
        showMessage(error.message);
    }
}

async function refreshBookOptions() {
    const data = await request('/api/books?limit=100&sort=title&order=asc');
    const selectedValue = reservationBook.value;

    reservationBook.replaceChildren();

    for (const book of data.items) {
        const option = document.createElement('option');
        option.value = book.id;
        option.textContent = book.title + ' (доступно: ' + book.quantity + ')';
        reservationBook.append(option);
    }

    if (data.items.some(book => String(book.id) === selectedValue)) {
        reservationBook.value = selectedValue;
    }
}

async function refreshReservations() {
    const reservations = await request('/api/reservations');

    reservationList.replaceChildren();

    if (reservations.length === 0) {
        reservationList.textContent = 'Бронирований пока нет';
        return;
    }

    for (const reservation of reservations) {
        const li = document.createElement('li');

        li.textContent = reservation.title +
            ' — количество: ' + reservation.quantity +
            ', дата: ' + reservation.created_at;

        reservationList.append(li);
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
    return request('/api/books/' + id, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ title })
    });
}

async function deleteBook(id) {
    return request('/api/books/' + id, {
        method: 'DELETE'
    });
}

async function createReservation(bookId, quantity) {
    return request('/api/reservations', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            bookId,
            quantity
        })
    });
}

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
        page = 1;
        await refreshBooks();
        await refreshBookOptions();
        showMessage('Книга добавлена');
    } catch (error) {
        showMessage(error.message);
    }
});

filterForm.addEventListener('submit', event => {
    event.preventDefault();
    page = 1;
    refreshBooks();
});

reservationForm.addEventListener('submit', async event => {
    event.preventDefault();

    const bookId = Number(reservationBook.value);
    const quantity = Number(reservationQuantity.value);

    if (!Number.isSafeInteger(bookId) || bookId <= 0 ||
        !Number.isSafeInteger(quantity) || quantity <= 0) {
        showMessage('Введите корректные данные бронирования');
        return;
    }

    try {
        await createReservation(bookId, quantity);
        reservationForm.reset();
        await refreshBooks();
        await refreshBookOptions();
        await refreshReservations();
        showMessage('Бронирование выполнено');
    } catch (error) {
        await refreshBooks();
        await refreshBookOptions();
        await refreshReservations();
        showMessage(error.message);
    }
});

refreshButton.addEventListener('click', refreshBooks);

prevButton.addEventListener('click', () => {
    if (page > 1) {
        page--;
        refreshBooks();
    }
});

nextButton.addEventListener('click', () => {
    if (page < pages) {
        page++;
        refreshBooks();
    }
});

async function start() {
    try {
        await refreshBooks();
        await refreshBookOptions();
        await refreshReservations();
    } catch (error) {
        showMessage(error.message);
    }
}

start();
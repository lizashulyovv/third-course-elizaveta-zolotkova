const express = require('express');

const app = express();
const PORT = 3000;

app.use(express.json());

const books = [
    {
        id: 1,
        title: 'Преступление и наказание',
        author: 'Фёдор Достоевский',
        year: 1866,
        genre: 'Роман'
    },
    {
        id: 2,
        title: 'Горе от ума',
        author: 'Александр Грибоедов',
        year: 1825,
        genre: 'Комедия в стихах'
    },
    {
        id: 3,
        title: 'Евгений Онегин',
        author: 'Александр Пушкин',
        year: 1833,
        genre: 'Роман в стихах'
    },
    {
        id: 4,
        title: 'Капитанская дочка',
        author: 'Александр Пушкин',
        year: 1836,
        genre: 'Роман'
    },
    {
        id: 5,
        title: 'Война и мир',
        author: 'Лев Толстой',
        year: 1869,
        genre: 'Роман-эпопея'
    },
    {
        id: 6,
        title: 'Анна Каренина',
        author: 'Лев Толстой',
        year: 1877,
        genre: 'Роман'
    }
];

app.get('/api/books', (req, res) => {
    const author = req.query.author;
    const genre = req.query.genre;

    let result = books;

    if (author) {
        result = books.filter(book => book.author === author);
    }

    if (genre) {
        result = result.filter(book => book.genre === genre);
    }

    res.json(result);
});

app.get('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const book = books.find(book => book.id === id);

    if (!book) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.json(book);
});

app.post('/api/books', (req, res) => {
    const newBook = req.body;

    if (!newBook.title || !newBook.author || !newBook.year || !newBook.genre) {
        return res.status(400).json({ message: 'Заполните все нужные поля' });
    }

    const book = {
        id: books.length + 1,
        title: newBook.title,
        author: newBook.author,
        year: newBook.year,
        genre: newBook.genre
    };

    books.push(book);

    res.status(201).json(book);
});

app.get('/api/info', (req, res) => {
    res.json({
        name: 'Books API',
        version: '1.0.0',
        totalBooks: books.length
    });
});

app.get('/', (req, res) => {
    res.send('Сервер работает');
});

app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});

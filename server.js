const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const dataStore = require('./dataStore');
const requestQueue = require('./queue');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.set('trust proxy', 1)
const limiter = rateLimit({
    windowMs: 1000,
    max: 200   
});
app.use(limiter);

// Генерация стабильного ключа
const generateKey = (endpoint, params = {}) => {
    const sorted = Object.keys(params).sort().map(k => `${k}=${params[k]}`);
    return `${endpoint}?${sorted.join('&')}`;
};

// Получение доступных элементов
app.get('/api/items', async (req, res) => {
    const { page = 1, limit = 20, search = '' } = req.query;
    const key = generateKey('get_items', { page, limit, search });

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.getItems(Number(page), Number(limit), search)// функция которая возвращает доступные элементы
        , 'get');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Получение выбранных элементов
app.get('/api/selected', async (req, res) => {
    const { page = 1, limit = 20, search = '' } = req.query;
    const key = generateKey('get_selected', { page, limit, search });

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.getSelectedItems(Number(page), Number(limit), search)// функция которая возвращает выбранные элементы
        , 'get');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Добавление нового элемента
app.post('/api/items', async (req, res) => {
    const { id, name } = req.body;
    if (id === undefined || id === null) {
        return res.status(400).json({ error: 'ID обязателен' });
    }
    const key = generateKey('add_item', { id });

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.addItem(Number(id), name)// функция которая добавляет элемент в невыбранный список
        , 'add');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Выбор элемента
app.post('/api/items/:id/select', async (req, res) => {
    const id = Number(req.params.id);
    const key = generateKey('select_item', { id });

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.selectItem(id)// функция которая выбирает элемент
        , 'update');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Удаление из выбранных
app.delete('/api/selected/:id', async (req, res) => {
    const id = Number(req.params.id);
    const key = generateKey('remove_selected', { id });

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.removeSelected(id)// функция которая удаляет элемент из выбранных и добавляет в невыбранные
        , 'update');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Обновление порядка выбранных
app.put('/api/selected/order', async (req, res) => {
    const { order } = req.body;
    if (!Array.isArray(order)) {
        return res.status(400).json({ error: 'order должен быть массивом' });
    }
    const key = generateKey('update_order');

    try {
        const result = await requestQueue.addToQueue(key, () =>// вызов функции взаимодействия с очередью
            dataStore.updateOrder(order.map(Number))
        , 'update');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Получение текущее состояния 
app.get('/api/state', async (req, res) => {
    try {
        const state = dataStore.getState();
        res.json(state);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
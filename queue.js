class RequestQueue {
    constructor() {
        // Очереди для добавления чтения и обновления
        this.addQueue = new Map();        // key → { operation, resolve, reject }
        this.readQueue = new Map();       // key → { operation, resolve, reject }
        this.updateQueue = new Map();
        // Таймеры для добавления чтония и обновления
        this.addTimer = null;
        this.readTimer = null;
        this.updateTimer = null;
        // Флаги чтобы понять что эти действия сделаны
        this.processingAdd = false;
        this.processingRead = false;
        this.processingUpdate = false;
    }
    // функция взаимодействия с очередью с вариантами: 'add' | 'get' | 'update'
    addToQueue(key, operation, type) {
        return new Promise((resolve, reject) => {
            const queue = this._getQueue(type); // возвращаем нужную нам очередь
            if (queue.has(key)) { // проверяем есть ли уже такой запрос, если есть то просто подписываемся на его результат но не создаем новый
                const existing = queue.get(key);
                existing.resolve = resolve;
                return;
            }
            queue.set(key, { operation, resolve, reject });
            this._scheduleBatch(type);// запуск таймера
        });
    }
    //возвращаем очередь по типу
    _getQueue(type) { 
        switch (type) {
            case 'add': return this.addQueue;
            case 'get': return this.readQueue;
            case 'update': return this.updateQueue;
            default: throw new Error('Unknown queue type');
        }
    }
    //функция запуска таймера
    _scheduleBatch(type) {
        const delay = type === 'add' ? 10000 : 1000;   // в задании сказано что добавление происходит раз в 10 секунд а другие раз в секунду
        if (type === 'add' && !this.addTimer) { // смотрим на тип запроса и на то не существует ли сейчас такой запрос
            this.addTimer = setTimeout(
                () => this._processBatch('add'), 
                delay
            );
        } else if (type === 'get' && !this.readTimer) {
            this.readTimer = setTimeout(
                () => this._processBatch('get'), 
                delay
            );
        } else if (type === 'update' && !this.updateTimer) {
            this.updateTimer = setTimeout(
                () => this._processBatch('update'), 
                delay
            );
        }
    }
    //
    async _processBatch(type) {
        const queue = this._getQueue(type);
        if (queue.size === 0) return; //смотрим есть ли в очереди запросы

        if (type === 'add' && this.processingAdd) return; //блокируем повторы
        if (type === 'get' && this.processingRead) return;
        if (type === 'update' && this.processingUpdate) return;

        if (type === 'add') this.processingAdd = true;
        else if (type === 'get') this.processingRead = true;
        else this.processingUpdate = true;

        if (type === 'add') this.addTimer = null; //убераем таймер
        else if (type === 'get') this.readTimer = null;
        else this.updateTimer = null;

        const entries = Array.from(queue.entries());//переносим очередь и очищаем
        queue.clear();

        for (const [key, { operation, resolve, reject }] of entries) {
            try {
                const result = await operation();// запускаем все в очереди
                resolve(result);
            } catch (error) {
                reject(error);
            }
        }

        if (type === 'add') this.processingAdd = false;
        else if (type === 'get') this.processingRead = false;
        else this.processingUpdate = false;

        if (queue.size > 0) {//если появились новые запросы запускаем все по новой
            this._scheduleBatch(type);
        }
    }
}

module.exports = new RequestQueue();
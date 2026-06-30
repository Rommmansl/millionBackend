class DataStore {
    constructor() {
        this.allItems = new Map();// массив элементов
        this.selectedItems = new Map(); // массив выбранных элементов
        this.selectedOrder = []; // в каком порядке выбраны элементы
        this.availableIds = [];// отсортированный массив элементов которые не выбраны

        this._init();// генерация элементов при запуске сервера
    }

    _init() {
        for (let i = 1; i <= 1_000_000; i++) {
            this.allItems.set(i, { id: i, name: `Item ${i}` });// создаем элементы со стандартным именем
        }
        this.availableIds = Array.from({ length: 1_000_000 }, (_, i) => i + 1);// изначально все элементы в категории доступно
    }

    //функция доступных элементов для страницы
    getItems(page = 1, limit = 20, search = '') {
        // Если поиск пуст — работаем с availableIds напрямую
        const source = search //смотрим есть ли поиск какой-то
            ? this.availableIds.filter(id => String(id).startsWith(search))
            : this.availableIds;

        const total = source.length;
        const start = (page - 1) * limit;//индекс стартового элемента
        const items = source.slice(start, start + limit).map(id => this.allItems.get(id));

        return {
            items,
            total,
            hasMore: start + limit < total
        };
    }

    // функция выбранных элементов для страницы
    getSelectedItems(page = 1, limit = 20, search = '') {

        const orderedIds = search //смотрим есть ли поиск какой-то
            ? orderedIds.filter(id => String(id).startsWith(search))
            : this.selectedOrder;

        const total = orderedIds.length;
        const start = (page - 1) * limit;
        const items = orderedIds.slice(start, start + limit).map(id => this.selectedItems.get(id)).filter(Boolean);

        return {
            items,
            total,
            order: this.selectedOrder,   // полный порядок для синхронизации
            hasMore: start + limit < total
        };
    }

    //функция добавить новый элемент
    addItem(id, name) {
        if (this.allItems.has(id)) { // проверяем есть ли уже такой элемент
            return { success: false, error: 'Элемент с таким ID уже существует' };
        }

        const newItem = { id, name: name || `Item ${id}` };
        this.allItems.set(id, newItem);

        const pos = this._binarySearchInsertPos(this.availableIds, id); // добавляем в невыбранный массив
        this.availableIds.splice(pos, 0, id);

        return { success: true, item: newItem };
    }

    //функция выбора элемента
    selectItem(id) {
        if (!this.allItems.has(id) || this.selectedItems.has(id)) {
            return { success: false };
        }

        const item = this.allItems.get(id);
        this.selectedItems.set(id, item);

        const idx = this._binarySearch(this.availableIds, id);
        if (idx !== -1) {
            this.availableIds.splice(idx, 1);// удаляем выбранный элемент из списка потенциально возможных
        }

        this.selectedOrder.push(id);// добавляем в конец списка порядка выбранных

        return { success: true };
    }

    //функция удалить элемент из выбранных и перенести в доступные
    removeSelected(id) {
        if (!this.selectedItems.has(id)) {
            return { success: false };
        }

        this.selectedItems.delete(id);

        const orderIdx = this.selectedOrder.indexOf(id);
        if (orderIdx !== -1) {
            this.selectedOrder.splice(orderIdx, 1); // удаляем из списка порядка выбранных
        }

        const pos = this._binarySearchInsertPos(this.availableIds, id);
        this.availableIds.splice(pos, 0, id);// возвращаем выбранный элемент в список потенциально возможных

        return { success: true };
    }

    //функция обновить порядок элементов в категории выбранные
    updateOrder(newOrder) {
        const validOrder = newOrder.filter(id => this.selectedItems.has(id));
        for (const id of this.selectedItems.keys()) {
            if (!validOrder.includes(id)) {
                validOrder.push(id);
            }
        }
        this.selectedOrder = validOrder;
        return { success: true, order: this.selectedOrder };
    }

    //вернуть текущеее состоянее
    getState() {
        return {
            selectedOrder: this.selectedOrder,
            selectedCount: this.selectedItems.size
        };
    }

    //поиск элемента в массиве бинарным методом
    _binarySearch(arr, target) {
        let left = 0, right = arr.length - 1;
        while (left <= right) {
            const mid = (left + right) >> 1;
            if (arr[mid] === target) return mid;
            if (arr[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
    //поиск куда вставить элемент
    _binarySearchInsertPos(arr, target) {
        let left = 0, right = arr.length;
        while (left < right) {
            const mid = (left + right) >> 1;
            if (arr[mid] < target) left = mid + 1;
            else right = mid;
        }
        return left;
    }
}

module.exports = new DataStore();
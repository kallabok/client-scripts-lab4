// Список для чтения: записи, фильтры и хранение данных в браузере.
// В localStorage лежат список и выбранный фильтр, в sessionStorage - черновик названия.

// ---------- Ключи хранилищ, статусы и тексты ----------

const LIST_KEY = 'readingList';     // localStorage: массив записей в формате JSON
const FILTER_KEY = 'readingFilter'; // localStorage: выбранный фильтр
const DRAFT_KEY = 'readingDraft';   // sessionStorage: недописанное название

const STATUS_TO_READ = 'toRead';
const STATUS_READ = 'read';
const FILTER_ALL = 'all';
const FILTERS = [FILTER_ALL, STATUS_TO_READ, STATUS_READ];

const STATUS_LABELS = {
  [STATUS_TO_READ]: 'К прочтению',
  [STATUS_READ]: 'Прочитано'
};

// Что показывать, если в текущем режиме нет записей
const EMPTY_MESSAGES = {
  [FILTER_ALL]: 'Список пуст. Добавьте первую запись.',
  [STATUS_TO_READ]: 'В режиме «К прочтению» записей нет.',
  [STATUS_READ]: 'В режиме «Прочитано» записей нет.'
};

const WARNING_BROKEN = 'Сохранённый список повреждён, поэтому открыт пустой список. ' +
  'Новые записи будут сохраняться заново.';
const WARNING_READ_FAILED = 'Не удалось прочитать сохранённые данные: хранилище браузера недоступно. ' +
  'Открыт пустой список.';
const WARNING_WRITE_FAILED = 'Не удалось сохранить данные в хранилище браузера. ' +
  'Записи работают в памяти страницы, после обновления изменения пропадут.';

// ---------- Данные и элементы страницы ----------

let items = [];                 // все записи; фильтр только меняет показ, но не сам массив
let currentFilter = FILTER_ALL; // выбранный режим показа

const form = document.getElementById('add-form');
const titleInput = document.getElementById('title-input');
const titleError = document.getElementById('title-error');
const filterButtons = document.querySelectorAll('.filter');
const itemList = document.getElementById('item-list');
const emptyMessage = document.getElementById('empty-message');
const warningBox = document.getElementById('warning');
const warningText = document.getElementById('warning-text');
const warningClose = document.getElementById('warning-close');

// ---------- Предупреждения ----------

function showWarning(text) {
  warningText.textContent = text;
  warningBox.hidden = false;
}

function hideWarning() {
  warningBox.hidden = true;
}

// ---------- Чтение из хранилища ----------

// Одна запись: объект с целым id, непустым названием и допустимым статусом
function isValidItem(item) {
  return typeof item === 'object' && item !== null && !Array.isArray(item) &&
    Number.isInteger(item.id) &&
    typeof item.title === 'string' && item.title.trim() !== '' &&
    (item.status === STATUS_TO_READ || item.status === STATUS_READ);
}

// Весь список: массив, у каждой записи корректные поля, id не повторяются
function isValidList(data) {
  if (!Array.isArray(data) || !data.every(isValidItem)) {
    return false;
  }
  return new Set(data.map((item) => item.id)).size === data.length;
}

// Читает список из localStorage. Возвращает записи и текст предупреждения (пустой, если всё в порядке)
function loadItems() {
  let raw;
  try {
    raw = localStorage.getItem(LIST_KEY);
  } catch (error) {
    // хранилище недоступно (например, запрещено в настройках браузера)
    return { items: [], warning: WARNING_READ_FAILED };
  }

  // ключа ещё нет: обычный первый запуск, предупреждение не нужно
  if (raw === null) {
    return { items: [], warning: '' };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    // строка не разбирается как JSON (например, "broken")
    return { items: [], warning: WARNING_BROKEN };
  }

  // JSON разобран, но это должен быть массив нормальных записей
  if (!isValidList(data)) {
    return { items: [], warning: WARNING_BROKEN };
  }
  return { items: data, warning: '' };
}

// Выбранный фильтр. Если значения нет или оно неизвестное - режим «Все»
function loadFilter() {
  try {
    const saved = localStorage.getItem(FILTER_KEY);
    return FILTERS.includes(saved) ? saved : FILTER_ALL;
  } catch (error) {
    return FILTER_ALL;
  }
}

// Черновик названия из sessionStorage. Если его нет - пустая строка
function loadDraft() {
  try {
    return sessionStorage.getItem(DRAFT_KEY) || '';
  } catch (error) {
    return '';
  }
}

// ---------- Запись в хранилище ----------

// Выполняет запись. При ошибке (хранилище переполнено или запрещено) предупреждает пользователя,
// а приложение продолжает работать с данными в памяти
function tryWrite(action) {
  try {
    action();
  } catch (error) {
    showWarning(WARNING_WRITE_FAILED);
  }
}

function saveItems() {
  tryWrite(() => localStorage.setItem(LIST_KEY, JSON.stringify(items)));
}

function saveFilter() {
  tryWrite(() => localStorage.setItem(FILTER_KEY, currentFilter));
}

function clearDraft() {
  tryWrite(() => sessionStorage.removeItem(DRAFT_KEY));
}

// Черновик пишется при каждом вводе. Пустое поле - черновика нет, поэтому ключ удаляется
function saveDraft(text) {
  if (text.trim() === '') {
    clearDraft();
    return;
  }
  tryWrite(() => sessionStorage.setItem(DRAFT_KEY, text));
}

// ---------- Операции со списком ----------

// Новый id больше любого из существующих, поэтому не повторяется
function getNextId() {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function addItem(title) {
  items.push({ id: getNextId(), title: title, status: STATUS_TO_READ });
  saveItems();

  // новая запись имеет статус «К прочтению» и не видна в режиме «Прочитано»,
  // поэтому возвращаем режим «Все»
  if (currentFilter === STATUS_READ) {
    currentFilter = FILTER_ALL;
    saveFilter();
  }
  render();
}

function toggleStatus(id) {
  const item = items.find((entry) => entry.id === id);
  item.status = item.status === STATUS_READ ? STATUS_TO_READ : STATUS_READ;
  saveItems();
  render();
}

function deleteItem(id) {
  items = items.filter((entry) => entry.id !== id);
  saveItems();
  render();
}

function setFilter(filter) {
  currentFilter = filter;
  saveFilter();
  render();
}

// ---------- Вывод на страницу ----------

// Записи для показа в текущем режиме. Исходный массив не меняется
function getVisibleItems() {
  if (currentFilter === FILTER_ALL) {
    return items;
  }
  return items.filter((item) => item.status === currentFilter);
}

function createButton(text, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

// Собирает элемент списка для одной записи. Название выводится только через textContent
function createItemElement(item) {
  const element = document.createElement('li');
  element.className = item.status === STATUS_READ ? 'item item-read' : 'item';

  const info = document.createElement('div');
  info.className = 'item-info';

  const title = document.createElement('p');
  title.className = 'item-title';
  title.textContent = item.title;

  const status = document.createElement('span');
  status.className = 'item-status';
  status.textContent = STATUS_LABELS[item.status];

  info.append(title, status);

  const toggleText = item.status === STATUS_READ ? 'Вернуть в «К прочтению»' : 'Отметить прочитанной';
  const toggleButton = createButton(toggleText, 'btn btn-small btn-toggle', () => toggleStatus(item.id));

  const deleteButton = createButton('Удалить', 'btn btn-small btn-delete', () => deleteItem(item.id));
  deleteButton.setAttribute('aria-label', `Удалить запись: ${item.title}`);

  const actions = document.createElement('div');
  actions.className = 'item-actions';
  actions.append(toggleButton, deleteButton);

  element.append(info, actions);
  return element;
}

// Подсвечивает кнопку выбранного фильтра
function renderFilters() {
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
}

function renderItems() {
  const visible = getVisibleItems();

  itemList.textContent = '';
  visible.forEach((item) => itemList.appendChild(createItemElement(item)));

  emptyMessage.textContent = EMPTY_MESSAGES[currentFilter];
  emptyMessage.hidden = visible.length > 0;
}

function render() {
  renderFilters();
  renderItems();
}

// ---------- Форма ----------

function showTitleError(message) {
  titleError.textContent = message;
  titleInput.classList.add('invalid');
  titleInput.setAttribute('aria-invalid', 'true');
}

function clearTitleError() {
  titleError.textContent = '';
  titleInput.classList.remove('invalid');
  titleInput.removeAttribute('aria-invalid');
}

function handleSubmit(event) {
  event.preventDefault(); // страница не должна перезагружаться

  const title = titleInput.value.trim();
  if (title === '') {
    showTitleError('Введите название записи');
    titleInput.focus();
    return;
  }

  clearTitleError();
  addItem(title);

  // запись добавлена: поле очищается, черновик больше не нужен
  titleInput.value = '';
  clearDraft();
  titleInput.focus();
}

// При вводе пропадает сообщение об ошибке и обновляется черновик
function handleTitleInput() {
  clearTitleError();
  saveDraft(titleInput.value);
}

// ---------- Запуск ----------

function init() {
  const loaded = loadItems();
  items = loaded.items;
  currentFilter = loadFilter();
  titleInput.value = loadDraft();

  if (loaded.warning !== '') {
    showWarning(loaded.warning);
  }
  render();
}

form.addEventListener('submit', handleSubmit);
titleInput.addEventListener('input', handleTitleInput);
warningClose.addEventListener('click', hideWarning);
filterButtons.forEach((button) => {
  button.addEventListener('click', () => setFilter(button.dataset.filter));
});

init();

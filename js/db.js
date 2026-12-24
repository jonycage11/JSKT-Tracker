// IndexedDB access. All data lives on the phone only.

const DB_NAME = 'jskt-tracker';
const DB_VERSION = 1;
export const SCHEMA_VERSION = 1;

let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('categories', { keyPath: 'id' });
        const budgets = db.createObjectStore('budgets', { keyPath: 'id' });
        budgets.createIndex('month', 'month');
        const expenses = db.createObjectStore('expenses', { keyPath: 'id' });
        expenses.createIndex('date', 'date');
        db.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const getAll = (store) => run(store, 'readonly', (s) => s.getAll());
export const get = (store, id) => run(store, 'readonly', (s) => s.get(id));
export const put = (store, value) => run(store, 'readwrite', (s) => s.put(value));
export const remove = (store, id) => run(store, 'readwrite', (s) => s.delete(id));

export async function getSetting(key, fallback = null) {
  const row = await get('settings', key);
  return row ? row.value : fallback;
}
export const setSetting = (key, value) => put('settings', { key, value });

export const newId = () => crypto.randomUUID();

const DEFAULT_CATEGORIES = [
  { name: 'Food', color: '#ea580c', icon: '🍽️' },
  { name: 'Fuel', color: '#2563eb', icon: '⛽' },
  { name: 'Miscellaneous', color: '#7c3aed', icon: '🧾' },
];

// Runs at every start; only does anything on first run.
export async function seedIfEmpty() {
  if ((await getAll('categories')).length === 0) {
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      await put('categories', { id: newId(), ...c, sortOrder: i, archived: false });
    }
  }
  if ((await getSetting('schemaVersion')) === null) {
    await setSetting('schemaVersion', SCHEMA_VERSION);
  }
}

export async function getCategories({ includeArchived = false } = {}) {
  const all = await getAll('categories');
  return all.filter((c) => includeArchived || !c.archived).sort((a, b) => a.sortOrder - b.sortOrder);
}

// Expenses, newest first.
export async function getExpenses() {
  const all = await getAll('expenses');
  return all.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function saveExpense(data) {
  const now = new Date().toISOString();
  const existing = data.id ? await get('expenses', data.id) : null;
  const expense = {
    id: existing ? existing.id : newId(),
    amountPaise: data.amountPaise,
    categoryId: data.categoryId,
    date: data.date,
    method: data.method || '',
    note: (data.note || '').trim(),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };
  await put('expenses', expense);
  return expense;
}

export const deleteExpense = (id) => remove('expenses', id);

// Ask the browser not to evict our data. Safe to call every start.
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* not supported */ }
  return false;
}

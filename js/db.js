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

// ---- Budgets (one per category per month; id is month + category so there are no duplicates) ----

const budgetId = (month, categoryId) => `${month}_${categoryId}`;

export async function getBudgets(month) {
  const all = await getAll('budgets');
  return month ? all.filter((b) => b.month === month) : all;
}

// amountPaise of 0/null removes the budget.
export async function saveBudget(month, categoryId, amountPaise) {
  if (!amountPaise) return remove('budgets', budgetId(month, categoryId));
  return put('budgets', { id: budgetId(month, categoryId), month, categoryId, amountPaise });
}

export async function copyBudgets(fromMonth, toMonth) {
  for (const b of await getBudgets(fromMonth)) await saveBudget(toMonth, b.categoryId, b.amountPaise);
}

// ---- Categories ----

export async function saveCategory(data) {
  const all = await getAll('categories');
  const existing = data.id ? all.find((c) => c.id === data.id) : null;
  const category = existing
    ? { ...existing, name: data.name, color: data.color, icon: data.icon }
    : {
      id: newId(), name: data.name, color: data.color, icon: data.icon,
      sortOrder: all.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1, archived: false,
    };
  await put('categories', category);
  return category;
}

export async function setArchived(id, archived) {
  const c = await get('categories', id);
  await put('categories', { ...c, archived });
}

export async function moveCategory(id, direction) {
  const list = await getCategories({ includeArchived: true });
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  for (const [n, c] of list.entries()) if (c.sortOrder !== n) await put('categories', { ...c, sortOrder: n });
}

export async function countExpensesIn(categoryId) {
  return (await getAll('expenses')).filter((e) => e.categoryId === categoryId).length;
}

// Used only for categories with no expenses. Also removes their budgets.
export async function deleteCategory(id) {
  for (const b of (await getAll('budgets')).filter((b) => b.categoryId === id)) await remove('budgets', b.id);
  await remove('categories', id);
}

// ---- Backup and restore ----

export async function exportAll() {
  const [categories, budgets, expenses, settingRows] = await Promise.all([
    getAll('categories'), getAll('budgets'), getAll('expenses'), getAll('settings')]);
  const settings = {};
  for (const row of settingRows) settings[row.key] = row.value;
  return { categories, budgets, expenses, settings };
}

// Replaces ALL data in one transaction: if anything fails, nothing changes.
export async function replaceAll({ categories, budgets, expenses, settings }) {
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['categories', 'budgets', 'expenses', 'settings'], 'readwrite');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Restore was cancelled'));
    try {
      for (const name of ['categories', 'budgets', 'expenses', 'settings']) tx.objectStore(name).clear();
      categories.forEach((r) => tx.objectStore('categories').put(r));
      budgets.forEach((r) => tx.objectStore('budgets').put(r));
      expenses.forEach((r) => tx.objectStore('expenses').put(r));
      for (const [key, value] of Object.entries(settings)) tx.objectStore('settings').put({ key, value });
      tx.objectStore('settings').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
    } catch (err) {
      tx.abort(); // undo the clear() calls so the existing data is kept
      reject(err);
    }
  });
}

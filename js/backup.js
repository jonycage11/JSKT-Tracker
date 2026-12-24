// Backup file format, validation and reminder rules. Pure functions (no browser APIs), so they can be tested.
// Reading and writing the database happens in db.js and screens/backup.js.

export const APP_ID = 'jskt-tracker';
export const SCHEMA_VERSION = 1;
export const REMINDER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export function buildBackup({ categories, budgets, expenses, settings }, now = new Date()) {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data: { categories, budgets, expenses, settings },
  };
}

export const backupFileName = (localDate) => `JSKT-Tracker-backup-${localDate}.json`;

// True when the user has data but no backup in the last 30 days (or never).
export function backupDue({ lastBackupAt, hasData }, now = new Date()) {
  if (!hasData) return false;
  if (!lastBackupAt) return true;
  const t = Date.parse(lastBackupAt);
  if (Number.isNaN(t)) return true;
  return (now.getTime() - t) / DAY_MS > REMINDER_DAYS;
}

export function daysSince(iso, now = new Date()) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.floor((now.getTime() - t) / DAY_MS);
}

// ---- Validation ----

const isStr = (v) => typeof v === 'string';
const isPaise = (v) => Number.isSafeInteger(v) && v > 0;
const isMonth = (v) => isStr(v) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

function isRealDate(v) {
  if (!isStr(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

class Invalid extends Error {}
const need = (cond, message) => { if (!cond) throw new Invalid(message); };

function uniqueIds(rows, label) {
  const seen = new Set();
  for (const r of rows) {
    need(isStr(r.id) && r.id !== '', `${label}: a row has no id`);
    need(!seen.has(r.id), `${label}: duplicate id`);
    seen.add(r.id);
  }
  return seen;
}

// Returns { ok: true, data, counts, exportedAt } or { ok: false, error }.
// Only known fields are copied, so unexpected content in the file is never stored.
export function validateBackup(text) {
  try {
    let file;
    try { file = JSON.parse(text); } catch { throw new Invalid('This is not a valid JSON file.'); }
    need(file && typeof file === 'object' && file.app === APP_ID, 'This file is not a JSKT Tracker backup.');
    need(Number.isInteger(file.schemaVersion) && file.schemaVersion >= 1, 'The backup has no version number.');
    need(file.schemaVersion <= SCHEMA_VERSION, 'This backup was made by a newer version of the app. Update the app first.');
    const d = file.data;
    need(d && Array.isArray(d.categories) && Array.isArray(d.budgets) && Array.isArray(d.expenses),
      'The backup is missing categories, budgets or expenses.');

    const categories = d.categories.map((c) => {
      need(c && isStr(c.name) && c.name.trim() !== '', 'A category has no name.');
      need(isStr(c.color) && isStr(c.icon), `Category "${c.name}" is missing its color or icon.`);
      need(typeof c.sortOrder === 'number' && Number.isFinite(c.sortOrder), `Category "${c.name}" has a bad order.`);
      need(typeof c.archived === 'boolean', `Category "${c.name}" has a bad archived value.`);
      return { id: c.id, name: c.name, color: c.color, icon: c.icon, sortOrder: c.sortOrder, archived: c.archived };
    });
    const categoryIds = uniqueIds(categories, 'Categories');

    const budgets = d.budgets.map((b) => {
      need(b && isMonth(b.month), 'A budget has an invalid month.');
      need(isPaise(b.amountPaise), 'A budget has an invalid amount.');
      need(categoryIds.has(b.categoryId), 'A budget refers to a category that is not in the backup.');
      return { id: b.id, month: b.month, categoryId: b.categoryId, amountPaise: b.amountPaise };
    });
    uniqueIds(budgets, 'Budgets');

    const expenses = d.expenses.map((e) => {
      need(e && isPaise(e.amountPaise), 'An expense has an invalid amount.');
      need(isRealDate(e.date), 'An expense has an invalid date.');
      need(categoryIds.has(e.categoryId), 'An expense refers to a category that is not in the backup.');
      need(isStr(e.createdAt) && isStr(e.updatedAt), 'An expense is missing its timestamps.');
      need(e.method === undefined || isStr(e.method), 'An expense has a bad payment method.');
      need(e.note === undefined || isStr(e.note), 'An expense has a bad note.');
      return {
        id: e.id, amountPaise: e.amountPaise, categoryId: e.categoryId, date: e.date,
        method: e.method || '', note: e.note || '', createdAt: e.createdAt, updatedAt: e.updatedAt,
      };
    });
    uniqueIds(expenses, 'Expenses');

    // Settings: keep only the ones the app uses.
    const s = d.settings && typeof d.settings === 'object' ? d.settings : {};
    const settings = {};
    if (isStr(s.userName)) settings.userName = s.userName.slice(0, 60);
    if (Array.isArray(s.reportedMonths)) settings.reportedMonths = s.reportedMonths.filter(isMonth);

    return {
      ok: true,
      data: { categories, budgets, expenses, settings },
      counts: { categories: categories.length, budgets: budgets.length, expenses: expenses.length },
      exportedAt: isStr(file.exportedAt) ? file.exportedAt : null,
    };
  } catch (err) {
    if (err instanceof Invalid) return { ok: false, error: err.message };
    throw err;
  }
}

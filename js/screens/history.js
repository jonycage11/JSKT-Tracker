// History: expenses grouped by date, filtered by month, category and note search.
import { getExpenses, getCategories } from '../db.js';
import { formatRupees, formatDateLong, formatMonth, localDateString, monthKey } from '../format.js';
import { esc } from './util.js';

// Remembered while the app is open, so returning from Edit keeps the filters.
const filters = { month: monthKey(localDateString()), category: '', search: '' };

export async function renderHistory(el) {
  const [categories, all] = await Promise.all([getCategories({ includeArchived: true }), getExpenses()]);
  const catById = new Map(categories.map((c) => [c.id, c]));

  el.innerHTML = `
    <h1>History</h1>
    <div class="card filters">
      <input id="f-month" type="month" value="${filters.month}" aria-label="Month">
      <select id="f-cat" aria-label="Category">
        <option value="">All categories</option>
        ${categories.map((c) => `<option value="${esc(c.id)}"${c.id === filters.category ? ' selected' : ''}>${esc(c.name)}${c.archived ? ' (archived)' : ''}</option>`).join('')}
      </select>
      <input id="f-search" type="search" placeholder="Search notes" value="${esc(filters.search)}">
    </div>
    <div id="list"></div>`;

  const list = el.querySelector('#list');

  function paint() {
    const q = filters.search.trim().toLowerCase();
    const rows = all.filter((x) =>
      (!filters.month || monthKey(x.date) === filters.month) &&
      (!filters.category || x.categoryId === filters.category) &&
      (!q || x.note.toLowerCase().includes(q)));

    if (rows.length === 0) {
      list.innerHTML = '<div class="card empty">No expenses found. Tap + to add one.</div>';
      return;
    }
    const total = rows.reduce((s, x) => s + x.amountPaise, 0);
    const groups = new Map();
    for (const x of rows) groups.set(x.date, [...(groups.get(x.date) || []), x]);

    list.innerHTML = `
      <div class="total-bar"><span>${filters.month ? esc(formatMonth(filters.month)) : 'All time'}: ${rows.length} expense${rows.length === 1 ? '' : 's'}</span>
        <strong>${formatRupees(total)}</strong></div>
      ${[...groups].map(([date, items]) => `
        <section class="day">
          <h2>${formatDateLong(date)}
            <span>${formatRupees(items.reduce((s, x) => s + x.amountPaise, 0))}</span></h2>
          ${items.map((x) => {
            const c = catById.get(x.categoryId);
            return `<a class="row" href="#/add/${esc(x.id)}">
              <span class="dot" style="background:${esc(c?.color || '#999')}">${esc(c?.icon || '•')}</span>
              <span class="info"><b>${esc(c?.name || 'Unknown')}</b>
                <small>${[x.method, x.note].filter(Boolean).map(esc).join(' · ')}</small></span>
              <span class="amt">${formatRupees(x.amountPaise)}</span>
            </a>`;
          }).join('')}
        </section>`).join('')}`;
  }

  el.querySelector('#f-month').addEventListener('change', (e) => { filters.month = e.target.value; paint(); });
  el.querySelector('#f-cat').addEventListener('change', (e) => { filters.category = e.target.value; paint(); });
  el.querySelector('#f-search').addEventListener('input', (e) => { filters.search = e.target.value; paint(); });
  paint();
}

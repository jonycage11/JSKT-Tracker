// Budget screen: set a budget per category for a month.
import { getCategories, getBudgets, saveBudget, copyBudgets } from '../db.js';
import { formatRupees, formatMonth, parseAmountToPaise, localDateString, monthKey } from '../format.js';
import { addMonths } from '../calc.js';
import { toast } from '../app.js';
import { esc } from './util.js';

let viewMonth = null;

// On first opening of a new month with no budgets, offer to copy last month's.
export async function mountCopyBanner(host, month, onDone) {
  host.innerHTML = '';
  const prev = addMonths(month, -1);
  if (month !== monthKey(localDateString())) return;
  if ((await getBudgets(month)).length > 0) return;
  const prevBudgets = await getBudgets(prev);
  if (prevBudgets.length === 0) return;
  const total = prevBudgets.reduce((s, b) => s + b.amountPaise, 0);
  host.innerHTML = `<div class="card notice">
    <b>New month</b>
    <p>Copy ${esc(formatMonth(prev))} budgets (${formatRupees(total)} in total)?</p>
    <button class="btn primary" id="copy-yes">Copy budgets</button></div>`;
  host.querySelector('#copy-yes').addEventListener('click', async () => {
    await copyBudgets(prev, month);
    toast('Budgets copied');
    onDone();
  });
}

export async function renderBudget(el) {
  const thisMonth = monthKey(localDateString());
  if (!viewMonth) viewMonth = thisMonth;
  const month = viewMonth;
  const [categories, budgets] = await Promise.all([getCategories(), getBudgets(month)]);
  const byCat = new Map(budgets.map((b) => [b.categoryId, b.amountPaise]));

  el.innerHTML = `
    <h1>Budget</h1>
    <div class="month-nav">
      <button class="icon-btn" id="prev" aria-label="Previous month">‹</button>
      <strong>${esc(formatMonth(month))}</strong>
      <button class="icon-btn" id="next" aria-label="Next month">›</button>
    </div>
    <div id="copy"></div>
    <form id="form" class="card" novalidate>
      ${categories.map((c) => `
        <label class="field">${esc(c.icon)} ${esc(c.name)}
          <input data-id="${esc(c.id)}" type="text" inputmode="decimal" autocomplete="off" placeholder="No budget"
            value="${byCat.has(c.id) ? esc(String(byCat.get(c.id) / 100)) : ''}">
        </label>`).join('') || '<p>No categories yet. Add one in Settings.</p>'}
      <p id="error" class="error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Save budgets</button>
      <p class="hint">Leave a box empty for no budget. You can change budgets any time during the month.</p>
    </form>`;

  const rerender = () => renderBudget(el);
  el.querySelector('#prev').addEventListener('click', () => { viewMonth = addMonths(month, -1); rerender(); });
  el.querySelector('#next').addEventListener('click', () => { viewMonth = addMonths(month, 1); rerender(); });
  mountCopyBanner(el.querySelector('#copy'), month, rerender);

  el.querySelector('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const entries = [];
    for (const input of el.querySelectorAll('input[data-id]')) {
      const text = input.value.trim();
      const paise = text === '' || /^0*\.?0*$/.test(text) ? 0 : parseAmountToPaise(text);
      if (paise === null) {
        const err = el.querySelector('#error');
        err.textContent = `"${text}" is not a valid amount. Use numbers like 7000 or 250.50.`;
        err.hidden = false; input.focus(); return;
      }
      entries.push([input.dataset.id, paise]);
    }
    for (const [id, paise] of entries) await saveBudget(month, id, paise);
    toast('Budgets saved');
    rerender();
  });
}

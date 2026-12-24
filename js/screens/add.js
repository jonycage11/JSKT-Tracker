// Add / edit expense. Route: #/add (new) or #/add/<id> (edit).
import { getCategories, get, saveExpense, deleteExpense } from '../db.js';
import { parseAmountToPaise, localDateString } from '../format.js';
import { go, toast } from '../app.js';
import { esc } from './util.js';

const METHODS = ['Cash', 'UPI', 'Card', 'Other'];

export async function renderAdd(el, id) {
  const categories = await getCategories({ includeArchived: true });
  const existing = id ? await get('expenses', id) : null;
  if (id && !existing) { toast('Expense not found'); return go('history'); }

  // Show active categories, plus the expense's own category if it was archived.
  const choices = categories.filter((c) => !c.archived || (existing && c.id === existing.categoryId));
  let categoryId = existing?.categoryId || choices[0]?.id;
  let method = existing?.method || '';
  const amountText = existing ? String(existing.amountPaise / 100) : '';

  el.innerHTML = `
    <h1>${existing ? 'Edit expense' : 'Add expense'}</h1>
    <form id="form" class="card" novalidate>
      <label class="field">Amount (₹)
        <input id="amount" class="amount" type="text" inputmode="decimal" autocomplete="off"
               placeholder="0" value="${esc(amountText)}">
      </label>
      <div class="field">Category
        <div class="chips" id="cats">
          ${choices.map((c) => `
            <button type="button" class="chip" data-id="${esc(c.id)}" style="--c:${esc(c.color)}">
              ${esc(c.icon)} ${esc(c.name)}</button>`).join('')}
          <a class="chip" href="#/category/new" style="text-decoration:none">+ New category</a>
        </div>
      </div>
      <label class="field">Date
        <input id="date" type="date" value="${existing?.date || localDateString()}">
      </label>
      <div class="field">Payment method (optional)
        <div class="chips" id="methods">
          ${METHODS.map((m) => `<button type="button" class="chip" data-m="${m}">${m}</button>`).join('')}
        </div>
      </div>
      <label class="field">Note (optional)
        <input id="note" type="text" maxlength="200" value="${esc(existing?.note || '')}">
      </label>
      <p id="error" class="error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Save</button>
      ${existing ? '<button class="btn danger" type="button" id="del">Delete</button>' : ''}
    </form>`;

  const $ = (s) => el.querySelector(s);
  const paint = () => {
    el.querySelectorAll('#cats .chip').forEach((b) => b.classList.toggle('on', b.dataset.id === categoryId));
    el.querySelectorAll('#methods .chip').forEach((b) => b.classList.toggle('on', b.dataset.m === method));
  };
  paint();

  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    categoryId = b.dataset.id; paint();
  });
  $('#methods').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    method = method === b.dataset.m ? '' : b.dataset.m; paint(); // tap again to clear
  });

  const fail = (msg) => { const p = $('#error'); p.textContent = msg; p.hidden = false; };

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const amountPaise = parseAmountToPaise($('#amount').value);
    if (amountPaise === null) return fail('Enter an amount greater than zero, e.g. 585 or 250.50');
    if (!categoryId) return fail('Choose a category');
    const date = $('#date').value;
    if (!date) return fail('Choose a date');
    await saveExpense({ id: existing?.id, amountPaise, categoryId, date, method, note: $('#note').value });
    if (existing) { toast('Changes saved'); go('history'); return; }
    toast('Expense saved');
    $('#amount').value = ''; $('#note').value = ''; $('#error').hidden = true;
    $('#amount').focus(); // ready for the next one; category and date are kept
  });

  if (existing) {
    $('#del').addEventListener('click', async () => {
      if (!confirm('Delete this expense? This cannot be undone.')) return;
      await deleteExpense(existing.id);
      toast('Expense deleted');
      go('history');
    });
  }
  if (!existing) $('#amount').focus();
}

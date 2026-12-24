// Reports screen: pick a month, preview the numbers, create Excel or PDF.
import { getCategories, getBudgets, getExpenses, getSetting, setSetting } from '../db.js';
import { buildReport, reportFileName } from '../reportdata.js';
import { makeExcel, makePdf } from '../reports.js';
import { shareOrDownload, canShareFiles } from '../files.js';
import { formatRupees, localDateString, monthKey } from '../format.js';
import { addMonths } from '../calc.js';
import { toast } from '../app.js';
import { esc } from './util.js';

// Month the user last looked at; defaults to last month, since that is the one usually wanted.
let chosen = null;

export async function markReported(month) {
  const done = await getSetting('reportedMonths', []);
  if (!done.includes(month)) await setSetting('reportedMonths', [...done, month]);
}

export async function renderReports(el) {
  const today = localDateString();
  chosen ||= addMonths(monthKey(today), -1);
  const [categories, budgets, expenses, userName] = await Promise.all([
    getCategories({ includeArchived: true }), getBudgets(), getExpenses(), getSetting('userName', '')]);
  const report = () => buildReport({ month: chosen, categories, budgets, expenses, today, userName });

  el.innerHTML = `
    <h1>Reports</h1>
    <div class="card">
      <label class="field">Month
        <input id="month" type="month" value="${chosen}">
      </label>
      <div id="preview"></div>
    </div>
    <button class="btn primary" id="xlsx">Create Excel (.xlsx)</button>
    <button class="btn" id="pdf">Create PDF</button>
    <div id="ready"></div>
    <p class="hint">Reports are made on your phone and are not saved automatically. Totals match the Home screen.</p>`;

  const paint = () => {
    const r = report();
    const buttons = el.querySelectorAll('#xlsx, #pdf');
    buttons.forEach((b) => { b.disabled = r.isEmpty; });
    el.querySelector('#preview').innerHTML = r.isEmpty
      ? '<p class="empty">No budgets or expenses in this month.</p>'
      : `<div class="stats">
           <div><small>Budget</small><b>${formatRupees(r.total.budget)}</b></div>
           <div><small>Spent</small><b>${formatRupees(r.total.spent)}</b></div>
           <div><small>${r.total.remaining < 0 ? 'Over by' : 'Remaining'}</small><b>${formatRupees(Math.abs(r.total.remaining))}</b></div>
         </div>
         <p class="hint">${r.expenseRows.length} expense${r.expenseRows.length === 1 ? '' : 's'} in ${esc(r.monthLabel)}</p>`;
  };
  paint();

  el.querySelector('#month').addEventListener('change', (e) => {
    if (e.target.value) { chosen = e.target.value; el.querySelector('#ready').innerHTML = ''; paint(); }
  });

  // Share sheets only open straight after a tap (iPhone Safari is strict about this), and making a report
  // takes a moment. So on phones: tap Create, then tap "Save or share". Elsewhere it downloads at once.
  async function save(blob, name, month) {
    const result = await shareOrDownload(blob, name);
    if (result !== 'cancelled') {
      await markReported(month);
      toast(result === 'shared' ? 'Report ready' : 'Report downloaded');
    }
  }

  async function create(button, make, ext) {
    const label = button.textContent;
    const ready = el.querySelector('#ready');
    ready.innerHTML = '';
    button.disabled = true; button.textContent = 'Creating…';
    try {
      const month = chosen;
      const blob = await make(report());
      const name = reportFileName(month, ext);
      if (canShareFiles(blob.type)) {
        ready.innerHTML = `<button class="btn primary" id="save">Save or share ${esc(name)}</button>`;
        ready.querySelector('#save').addEventListener('click', async () => {
          try { await save(blob, name, month); } catch (err) { alert('Could not save the report: ' + err.message); }
        });
      } else {
        await save(blob, name, month);
      }
    } catch (err) {
      alert('Could not create the report: ' + err.message);
    } finally {
      button.textContent = label; button.disabled = report().isEmpty;
    }
  }
  el.querySelector('#xlsx').addEventListener('click', (e) => create(e.currentTarget, makeExcel, 'xlsx'));
  el.querySelector('#pdf').addEventListener('click', (e) => create(e.currentTarget, makePdf, 'pdf'));
}

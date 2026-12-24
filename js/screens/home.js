// Home dashboard: month total plus one card per category.
import { getCategories, getBudgets, getExpenses, getSetting } from '../db.js';
import { summarizeMonth, addMonths } from '../calc.js';
import { formatRupees, formatMonth, localDateString, monthKey } from '../format.js';
import { backupDue } from '../backup.js';
import { mountCopyBanner } from './budget.js';
import { esc } from './util.js';

let viewMonth = null;

const STATUS_TEXT = { ok: 'On track', warn: 'Getting close', over: 'Over budget', none: 'No budget set' };

function statusLabel(item) {
  if (item.status === 'over') return `Over by ${formatRupees(item.overBy)}`;
  return STATUS_TEXT[item.status];
}

export async function renderHome(el) {
  const today = localDateString();
  if (!viewMonth) viewMonth = monthKey(today);
  const month = viewMonth;
  const [categories, budgets, expenses] = await Promise.all([
    getCategories({ includeArchived: true }), getBudgets(), getExpenses()]);
  const s = summarizeMonth({ categories, budgets, expenses, month, today });

  const backupNeeded = backupDue({ lastBackupAt: await getSetting('lastBackupAt', null), hasData: expenses.length > 0 });

  // New month: remind to create last month's report (until it has been created once).
  const prev = addMonths(monthKey(today), -1);
  const reported = await getSetting('reportedMonths', []);
  const needsReport = month === monthKey(today) && !reported.includes(prev)
    && expenses.some((e) => monthKey(e.date) === prev);

  el.innerHTML = `
    <h1>Home</h1>
    <div class="month-nav">
      <button class="icon-btn" id="prev" aria-label="Previous month">‹</button>
      <strong>${esc(formatMonth(month))}</strong>
      <button class="icon-btn" id="next" aria-label="Next month">›</button>
    </div>
    <div id="copy"></div>
    ${needsReport ? `<a class="card notice link-row" href="#/reports"><span>${esc(formatMonth(prev))} report is ready to create</span><span>›</span></a>` : ''}
    ${backupNeeded ? '<a class="card notice link-row" href="#/backup"><span>Time to back up your data</span><span>›</span></a>' : ''}
    <section class="card summary s-${s.status}">
      <div class="big">
        <span>${s.remaining < 0 ? 'Over by' : 'Remaining'}</span>
        <strong>${formatRupees(Math.abs(s.remaining))}</strong>
      </div>
      ${s.totalBudget ? `<div class="bar"><i style="width:${Math.min(100, (s.totalSpent / s.totalBudget) * 100)}%"></i></div>` : ''}
      <div class="stats">
        <div><small>Budget</small><b>${formatRupees(s.totalBudget)}</b></div>
        <div><small>Spent</small><b>${formatRupees(s.totalSpent)}</b></div>
        <div><small>Days left</small><b>${s.daysLeft ?? '–'}</b></div>
      </div>
      <p class="status-text">${s.totalBudget ? statusLabel(s) : 'No budgets set for this month. Open the Budget tab.'}</p>
    </section>
    ${s.cards.length === 0 ? '<div class="card empty">Nothing to show yet. Add an expense or set a budget.</div>' : ''}
    ${s.cards.map((c) => `
      <section class="card cat s-${c.status}">
        <header><span class="dot" style="background:${esc(c.category.color)}">${esc(c.category.icon)}</span>
          <b>${esc(c.category.name)}${c.category.archived ? ' (archived)' : ''}</b>
          <span class="badge">${statusLabel(c)}</span></header>
        <p class="line"><strong>${formatRupees(c.spent)}</strong>${c.budget ? ` of ${formatRupees(c.budget)}` : ' spent'}</p>
        ${c.budget ? `<div class="bar"><i style="width:${Math.min(100, c.pct * 100)}%"></i></div>
        <div class="stats two">
          <div><small>${c.remaining < 0 ? 'Over by' : 'Remaining'}</small><b>${formatRupees(Math.abs(c.remaining))}</b></div>
          ${c.safePerDay !== null ? `<div><small>Safe per day</small><b>${formatRupees(c.safePerDay, { decimals: true })}</b></div>` : ''}
        </div>` : ''}
      </section>`).join('')}`;

  const rerender = () => renderHome(el);
  el.querySelector('#prev').addEventListener('click', () => { viewMonth = addMonths(month, -1); rerender(); });
  el.querySelector('#next').addEventListener('click', () => { viewMonth = addMonths(month, 1); rerender(); });
  mountCopyBanner(el.querySelector('#copy'), month, rerender);
}

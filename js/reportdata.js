// Turns raw data into the rows a monthly report shows. Pure, so it can be tested.
// Uses the same summarizeMonth() as the dashboard, so report totals always match the Home screen.
import { summarizeMonth } from './calc.js';
import { formatMonth, monthKey, formatRupees } from './format.js';

// Plain text for the report, so over-budget rows are clear even without colors.
function statusText(status, overBy) {
  if (status === 'over') return `Over by ${formatRupees(overBy, { decimals: true }).replace('₹', 'Rs. ')}`;
  return { ok: 'On track', warn: 'Getting close', none: 'No budget' }[status];
}

export function buildReport({ month, categories, budgets, expenses, today, userName = '' }) {
  const s = summarizeMonth({ categories, budgets, expenses, month, today });
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));

  // categories with neither a budget nor spending are left out of the report
  const summaryRows = s.cards.filter((c) => c.budget > 0 || c.spent > 0).map((c) => ({
    category: c.category.name, budget: c.budget, spent: c.spent, remaining: c.remaining,
    status: statusText(c.status, c.overBy),
  }));
  const total = { category: 'Total', budget: s.totalBudget, spent: s.totalSpent, remaining: s.remaining, status: statusText(s.status, s.overBy) };

  const expenseRows = expenses
    .filter((e) => monthKey(e.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((e) => ({
      date: e.date, category: nameOf.get(e.categoryId) || 'Unknown',
      method: e.method || '', note: e.note || '', amountPaise: e.amountPaise,
    }));

  return {
    month, monthLabel: formatMonth(month), userName: userName.trim(), generatedOn: today,
    title: `Expense report: ${formatMonth(month)}`,
    summaryRows, total, expenseRows,
    isEmpty: summaryRows.length === 0 && expenseRows.length === 0,
  };
}

export const reportFileName = (month, ext) => `JSKT-Tracker-${month}.${ext}`;

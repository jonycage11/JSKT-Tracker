// Budget math. Pure functions (no browser APIs). All money is whole paise.
import { monthKey } from './format.js';

export function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

// Days from today to month end, including today. null if `key` is not today's month.
export function daysLeft(today, key) {
  if (monthKey(today) !== key) return null;
  return daysInMonth(key) - Number(today.slice(8, 10)) + 1;
}

// max(remaining, 0) / daysLeft, rounded to whole paise. null when not applicable.
export function safePerDay(remainingPaise, days) {
  if (!days || days < 1) return null;
  return Math.round(Math.max(remainingPaise, 0) / days);
}

// 'none' (no budget) | 'ok' (<75%) | 'warn' (75% to 100%) | 'over' (>100%)
export function statusOf(spentPaise, budgetPaise) {
  if (!budgetPaise) return 'none';
  if (spentPaise > budgetPaise) return 'over';
  if (spentPaise * 100 >= budgetPaise * 75) return 'warn';
  return 'ok';
}

export function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Everything the dashboard shows for one month.
// Categories with no budget are still listed (if they have spending) and counted in the totals.
export function summarizeMonth({ categories, budgets, expenses, month, today }) {
  const budgetBy = new Map();
  for (const b of budgets) if (b.month === month) budgetBy.set(b.categoryId, b.amountPaise);
  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month);
  const spentBy = new Map();
  for (const e of monthExpenses) spentBy.set(e.categoryId, (spentBy.get(e.categoryId) || 0) + e.amountPaise);

  const left = daysLeft(today, month);
  const cards = [...categories]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((category) => {
      const budget = budgetBy.get(category.id) || 0;
      const spent = spentBy.get(category.id) || 0;
      const remaining = budget - spent;
      return {
        category, budget, spent, remaining,
        overBy: Math.max(spent - budget, 0),
        pct: budget ? spent / budget : null,
        status: statusOf(spent, budget),
        safePerDay: budget ? safePerDay(remaining, left) : null,
      };
    })
    // hide archived categories that have nothing to show
    .filter((c) => !c.category.archived || c.spent > 0 || c.budget > 0);

  const totalBudget = [...budgetBy.values()].reduce((s, v) => s + v, 0);
  const totalSpent = monthExpenses.reduce((s, e) => s + e.amountPaise, 0);
  return {
    cards, totalBudget, totalSpent,
    remaining: totalBudget - totalSpent,
    overBy: Math.max(totalSpent - totalBudget, 0),
    status: statusOf(totalSpent, totalBudget),
    daysLeft: left,
  };
}

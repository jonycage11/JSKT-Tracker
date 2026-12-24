import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, reportFileName } from '../js/reportdata.js';
import { summarizeMonth } from '../js/calc.js';
import { formatDateShort } from '../js/format.js';

const categories = [
  { id: 'food', name: 'Food', sortOrder: 0, archived: false },
  { id: 'fuel', name: 'Fuel', sortOrder: 1, archived: false },
  { id: 'misc', name: 'Miscellaneous', sortOrder: 2, archived: false },
];
const budgets = [
  { month: '2026-06', categoryId: 'food', amountPaise: 700000 },
  { month: '2026-06', categoryId: 'fuel', amountPaise: 400000 },
  { month: '2026-05', categoryId: 'food', amountPaise: 999900 },
];
const e = (id, categoryId, date, amountPaise, extra = {}) => ({ id, categoryId, date, amountPaise, createdAt: id, ...extra });
const expenses = [
  e('3', 'misc', '2026-06-25', 12050, { note: 'Pen & paper' }),
  e('1', 'food', '2026-06-24', 58500, { method: 'UPI' }),
  e('2', 'fuel', '2026-06-24', 25000),
  e('9', 'food', '2026-05-30', 11100),
];
const input = { month: '2026-06', categories, budgets, expenses, today: '2026-06-24', userName: ' Asha ' };

test('report totals equal the dashboard totals', () => {
  const r = buildReport(input);
  const s = summarizeMonth(input);
  assert.equal(r.total.budget, s.totalBudget);
  assert.equal(r.total.spent, s.totalSpent);
  assert.equal(r.total.remaining, s.remaining);
  assert.equal(r.total.spent, 58500 + 25000 + 12050);
});

test('expense rows sum to total spent and are only that month, oldest first', () => {
  const r = buildReport(input);
  assert.equal(r.expenseRows.reduce((s, x) => s + x.amountPaise, 0), r.total.spent);
  assert.deepEqual(r.expenseRows.map((x) => x.date), ['2026-06-24', '2026-06-24', '2026-06-25']);
});

test('summary rows include unbudgeted spending and category names', () => {
  const r = buildReport(input);
  assert.deepEqual(r.summaryRows.map((x) => x.category), ['Food', 'Fuel', 'Miscellaneous']);
  assert.equal(r.summaryRows[2].budget, 0);
  assert.equal(r.summaryRows[2].spent, 12050);
});

test('title, name trimmed, empty detection, file names', () => {
  const r = buildReport(input);
  assert.equal(r.title, 'Expense report: June 2026');
  assert.equal(r.userName, 'Asha');
  assert.equal(buildReport({ ...input, month: '2025-01' }).isEmpty, true);
  assert.equal(reportFileName('2026-06', 'xlsx'), 'JSKT-Tracker-2026-06.xlsx');
});

test('formatDateShort', () => assert.equal(formatDateShort('2026-06-05'), '5 Jun 2026'));

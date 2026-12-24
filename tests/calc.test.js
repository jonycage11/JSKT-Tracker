import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysInMonth, daysLeft, safePerDay, statusOf, addMonths, summarizeMonth } from '../js/calc.js';
import { formatRupees } from '../js/format.js';

const cat = (id, sortOrder, extra = {}) => ({ id, name: id, color: '#000', icon: 'x', sortOrder, archived: false, ...extra });
const budget = (month, categoryId, rupees) => ({ id: month + categoryId, month, categoryId, amountPaise: rupees * 100 });
const exp = (categoryId, date, rupees) => ({ id: categoryId + date + rupees, categoryId, date, amountPaise: rupees * 100 });

test('PLAN TEST CASE: 24/06/2026, Food 7000/585, Fuel 4000/250', () => {
  const s = summarizeMonth({
    categories: [cat('food', 0), cat('fuel', 1)],
    budgets: [budget('2026-06', 'food', 7000), budget('2026-06', 'fuel', 4000)],
    expenses: [exp('food', '2026-06-24', 585), exp('fuel', '2026-06-24', 250)],
    month: '2026-06', today: '2026-06-24',
  });
  const [food, fuel] = s.cards;
  assert.equal(s.daysLeft, 7);
  assert.equal(formatRupees(food.spent), '₹585');
  assert.equal(formatRupees(food.remaining), '₹6,415');
  assert.equal(formatRupees(food.safePerDay), '₹916.43');
  assert.equal(formatRupees(fuel.spent), '₹250');
  assert.equal(formatRupees(fuel.remaining), '₹3,750');
  assert.equal(formatRupees(fuel.safePerDay), '₹535.71');
  assert.equal(s.totalBudget, 1100000);
  assert.equal(s.totalSpent, 83500);
  assert.equal(s.remaining, 1016500);
});

test('daysInMonth and leap years', () => {
  assert.equal(daysInMonth('2026-06'), 30);
  assert.equal(daysInMonth('2026-12'), 31);
  assert.equal(daysInMonth('2026-02'), 28);
  assert.equal(daysInMonth('2028-02'), 29);
});

test('daysLeft includes today; null for other months', () => {
  assert.equal(daysLeft('2026-06-30', '2026-06'), 1);
  assert.equal(daysLeft('2026-06-01', '2026-06'), 30);
  assert.equal(daysLeft('2026-06-24', '2026-05'), null);
  assert.equal(daysLeft('2026-06-24', '2026-07'), null);
});

test('safePerDay never negative and handles no days', () => {
  assert.equal(safePerDay(-5000, 7), 0);
  assert.equal(safePerDay(641500, 7), 91643);
  assert.equal(safePerDay(1000, null), null);
  assert.equal(safePerDay(1000, 0), null);
});

test('statusOf thresholds', () => {
  assert.equal(statusOf(0, 0), 'none');
  assert.equal(statusOf(500, 0), 'none');
  assert.equal(statusOf(7499, 10000), 'ok');
  assert.equal(statusOf(7500, 10000), 'warn');
  assert.equal(statusOf(10000, 10000), 'warn');
  assert.equal(statusOf(10001, 10000), 'over');
});

test('over budget shows overBy and zero safe per day', () => {
  const s = summarizeMonth({
    categories: [cat('food', 0)], budgets: [budget('2026-06', 'food', 1000)],
    expenses: [exp('food', '2026-06-10', 1200)], month: '2026-06', today: '2026-06-24',
  });
  assert.equal(s.cards[0].status, 'over');
  assert.equal(s.cards[0].overBy, 20000);
  assert.equal(s.cards[0].safePerDay, 0);
  assert.equal(s.overBy, 20000);
});

test('spending without a budget is shown and counted in the total', () => {
  const s = summarizeMonth({
    categories: [cat('food', 0), cat('misc', 1)], budgets: [budget('2026-06', 'food', 1000)],
    expenses: [exp('food', '2026-06-02', 100), exp('misc', '2026-06-03', 300)],
    month: '2026-06', today: '2026-06-24',
  });
  assert.equal(s.cards[1].status, 'none');
  assert.equal(s.cards[1].spent, 30000);
  assert.equal(s.cards[1].safePerDay, null);
  assert.equal(s.totalSpent, 40000);
  assert.equal(s.remaining, 100000 - 40000);
});

test('other months ignored; past month has no days left or safe/day', () => {
  const s = summarizeMonth({
    categories: [cat('food', 0)],
    budgets: [budget('2026-05', 'food', 1000), budget('2026-06', 'food', 2000)],
    expenses: [exp('food', '2026-05-31', 500), exp('food', '2026-06-01', 100)],
    month: '2026-05', today: '2026-06-24',
  });
  assert.equal(s.totalBudget, 100000);
  assert.equal(s.totalSpent, 50000);
  assert.equal(s.daysLeft, null);
  assert.equal(s.cards[0].safePerDay, null);
});

test('archived categories only appear when they have spending or a budget', () => {
  const base = { categories: [cat('a', 0, { archived: true })], month: '2026-06', today: '2026-06-24' };
  assert.equal(summarizeMonth({ ...base, budgets: [], expenses: [] }).cards.length, 0);
  assert.equal(summarizeMonth({ ...base, budgets: [], expenses: [exp('a', '2026-06-02', 5)] }).cards.length, 1);
});

test('addMonths crosses year boundaries', () => {
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-06', 0), '2026-06');
});

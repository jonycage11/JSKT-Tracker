import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRupees, parseAmountToPaise, localDateString, formatDateLong, formatMonth, monthKey } from '../js/format.js';

test('formatRupees uses Indian grouping', () => {
  assert.equal(formatRupees(0), '₹0');
  assert.equal(formatRupees(58500), '₹585');
  assert.equal(formatRupees(70000 * 100), '₹70,000');
  assert.equal(formatRupees(10000000), '₹1,00,000');
  assert.equal(formatRupees(123456789 * 100), '₹12,34,56,789');
});

test('formatRupees shows paise only when needed', () => {
  assert.equal(formatRupees(91643), '₹916.43');
  assert.equal(formatRupees(50, { decimals: false }), '₹0.50');
  assert.equal(formatRupees(58500, { decimals: true }), '₹585.00');
});

test('formatRupees handles negatives', () => {
  assert.equal(formatRupees(-5000), '-₹50');
  assert.equal(formatRupees(-1234500), '-₹12,345');
});

test('parseAmountToPaise parses valid input exactly', () => {
  assert.equal(parseAmountToPaise('585'), 58500);
  assert.equal(parseAmountToPaise('250.5'), 25050);
  assert.equal(parseAmountToPaise('250.50'), 25050);
  assert.equal(parseAmountToPaise('1,200.05'), 120005);
  assert.equal(parseAmountToPaise('₹ 99'), 9900);
  assert.equal(parseAmountToPaise('0.1'), 10); // no 0.1+0.2 style float error
  assert.equal(parseAmountToPaise('19.99'), 1999);
});

test('parseAmountToPaise rejects bad input', () => {
  for (const bad of ['', '   ', '0', '0.00', '-5', 'abc', '1.234', '1..2', '12.', '.5', null, undefined]) {
    assert.equal(parseAmountToPaise(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});

test('localDateString uses local date, not UTC', () => {
  // 02:00 local on 24 June: the UTC date could still be 23 June in India (UTC+5:30).
  assert.equal(localDateString(new Date(2026, 5, 24, 2, 0, 0)), '2026-06-24');
  assert.equal(localDateString(new Date(2026, 0, 5, 23, 59, 0)), '2026-01-05');
});

test('date helpers', () => {
  assert.equal(formatDateLong('2026-06-24'), 'Wed, 24 Jun 2026');
  assert.equal(formatMonth('2026-06'), 'June 2026');
  assert.equal(monthKey('2026-06-24'), '2026-06');
});

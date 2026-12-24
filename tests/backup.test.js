import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, validateBackup, backupDue, daysSince, backupFileName } from '../js/backup.js';

const data = () => ({
  categories: [{ id: 'c1', name: 'Food', color: '#fff', icon: 'x', sortOrder: 0, archived: false }],
  budgets: [{ id: '2026-06_c1', month: '2026-06', categoryId: 'c1', amountPaise: 700000 }],
  expenses: [{ id: 'e1', amountPaise: 58500, categoryId: 'c1', date: '2026-06-24', method: 'UPI', note: 'Lunch ₹ ही', createdAt: 'a', updatedAt: 'b' }],
  settings: { userName: 'Asha', reportedMonths: ['2026-05'] },
});
const text = (mutate) => { const f = buildBackup(data(), new Date('2026-06-24T10:00:00Z')); mutate?.(f); return JSON.stringify(f); };

test('export then validate round-trips everything', () => {
  const r = validateBackup(text());
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, data());
  assert.deepEqual(r.counts, { categories: 1, budgets: 1, expenses: 1 });
  assert.equal(r.exportedAt, '2026-06-24T10:00:00.000Z');
});

test('empty database is a valid backup', () => {
  const r = validateBackup(JSON.stringify(buildBackup({ categories: [], budgets: [], expenses: [], settings: {} })));
  assert.equal(r.ok, true);
});

test('rejects non-JSON, wrong app, newer version, missing data', () => {
  assert.match(validateBackup('hello').error, /not a valid JSON/);
  assert.match(validateBackup('{"app":"other"}').error, /not a JSKT/);
  assert.match(validateBackup(text((f) => { f.schemaVersion = 99; })).error, /newer version/);
  assert.match(validateBackup(text((f) => { delete f.data.expenses; })).error, /missing/);
  assert.equal(validateBackup('null').ok, false);
});

test('rejects bad expenses', () => {
  const bad = (fn) => validateBackup(text((f) => fn(f.data.expenses[0]))).ok;
  assert.equal(bad((e) => { e.amountPaise = 1.5; }), false);
  assert.equal(bad((e) => { e.amountPaise = -100; }), false);
  assert.equal(bad((e) => { e.amountPaise = 0; }), false);
  assert.equal(bad((e) => { e.date = '2026-02-30'; }), false);
  assert.equal(bad((e) => { e.date = '24/06/2026'; }), false);
  assert.equal(bad((e) => { e.categoryId = 'ghost'; }), false);
  assert.equal(bad((e) => { e.note = 5; }), false);
});

test('rejects bad budgets, categories and duplicate ids', () => {
  assert.equal(validateBackup(text((f) => { f.data.budgets[0].month = '2026-13'; })).ok, false);
  assert.equal(validateBackup(text((f) => { f.data.budgets[0].categoryId = 'ghost'; })).ok, false);
  assert.equal(validateBackup(text((f) => { f.data.categories[0].name = '  '; })).ok, false);
  assert.equal(validateBackup(text((f) => { f.data.categories.push({ ...f.data.categories[0] }); })).ok, false);
});

test('unknown fields are dropped', () => {
  const r = validateBackup(text((f) => {
    f.data.expenses[0].evil = '<script>'; f.data.settings.other = 1; f.data.settings.userName = 'x'.repeat(100);
  }));
  assert.equal(r.ok, true);
  assert.equal('evil' in r.data.expenses[0], false);
  assert.equal('other' in r.data.settings, false);
  assert.equal(r.data.settings.userName.length, 60);
});

test('backup reminder after more than 30 days, never when there is no data', () => {
  const now = new Date('2026-07-30T12:00:00Z');
  const base = new Date('2026-06-30T12:00:00Z').toISOString();
  assert.equal(backupDue({ lastBackupAt: base, hasData: true }, now), false);                       // exactly 30 days
  assert.equal(backupDue({ lastBackupAt: '2026-06-29T12:00:00Z', hasData: true }, now), true);       // 31 days
  assert.equal(backupDue({ lastBackupAt: null, hasData: true }, now), true);                         // never
  assert.equal(backupDue({ lastBackupAt: null, hasData: false }, now), false);
  assert.equal(backupDue({ lastBackupAt: 'garbage', hasData: true }, now), true);
});

test('daysSince and file name', () => {
  assert.equal(daysSince('2026-06-20T00:00:00Z', new Date('2026-06-24T01:00:00Z')), 4);
  assert.equal(daysSince('nope'), null);
  assert.equal(backupFileName('2026-06-24'), 'JSKT-Tracker-backup-2026-06-24.json');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const listed = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

function walk(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name).split(path.sep).join('/')]);
}

test('every file listed in sw.js exists', () => {
  for (const f of listed.filter((f) => f !== './')) assert.ok(fs.existsSync(path.join(root, f)), `missing: ${f}`);
});

test('every app file on disk is listed in sw.js (otherwise it breaks offline)', () => {
  const onDisk = ['css', 'js', 'vendor', 'icons'].flatMap(walk);
  for (const f of onDisk) assert.ok(listed.includes(f), `not cached by sw.js: ${f}`);
  for (const f of ['index.html', 'manifest.webmanifest']) assert.ok(listed.includes(f), `not cached: ${f}`);
});

test('manifest is valid and its icons exist', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.ok(m.start_url.startsWith('.'), 'start_url must be relative so it works under /JSKT-Tracker/');
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, i.src)), `missing icon ${i.src}`);
});

test('index.html links manifest and apple touch icon', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="icons\/apple-touch-icon\.png"/);
});

// Startup and navigation (hash routing: #/home, #/add, #/add/<id>, #/history ...)
import { seedIfEmpty, requestPersistence } from './db.js';
import { renderAdd } from './screens/add.js';
import { renderHistory } from './screens/history.js';
import { renderHome } from './screens/home.js';
import { renderBudget } from './screens/budget.js';
import { renderReports } from './screens/reports.js';
import { renderBackup } from './screens/backup.js';
import { renderSettings } from './screens/settings.js';
import { renderCategories, renderCategoryEdit } from './screens/categories.js';

const screen = document.getElementById('screen');

const routes = {
  home: () => renderHome(screen),
  add: (arg) => renderAdd(screen, arg),
  history: () => renderHistory(screen),
  budget: () => renderBudget(screen),
  settings: () => renderSettings(screen),
  backup: () => renderBackup(screen),
  reports: () => renderReports(screen),
  categories: () => renderCategories(screen),
  category: (arg) => renderCategoryEdit(screen, arg),
};

export function go(path) {
  location.hash = '#/' + path;
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

async function route() {
  const [name, arg] = location.hash.replace(/^#\//, '').split('/');
  const key = routes[name] ? name : 'history';
  document.querySelectorAll('.bottom-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.tab === (['categories', 'category', 'reports', 'backup'].includes(key) ? 'settings' : key));
  });
  screen.scrollTop = 0;
  window.scrollTo(0, 0);
  await routes[key](arg);
}

async function start() {
  await seedIfEmpty();
  requestPersistence();
  window.addEventListener('hashchange', route);
  if (!location.hash) location.hash = '#/history';
  else route();
}

start().catch((err) => {
  screen.innerHTML = `<div class="card"><h1>Could not start</h1><p>${String(err)}</p></div>`;
});

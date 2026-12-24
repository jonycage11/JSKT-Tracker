// Startup and navigation (hash routing: #/home, #/add, #/add/<id>, #/history ...)
import { seedIfEmpty, requestPersistence } from './db.js';
import { renderAdd } from './screens/add.js';
import { renderHistory } from './screens/history.js';
import { renderPlaceholder } from './screens/placeholder.js';

const screen = document.getElementById('screen');

const routes = {
  home: () => renderPlaceholder(screen, 'Home', 'The dashboard arrives in phase 2.'),
  add: (arg) => renderAdd(screen, arg),
  history: () => renderHistory(screen),
  budget: () => renderPlaceholder(screen, 'Budget', 'Monthly budgets arrive in phase 2.'),
  settings: () => renderPlaceholder(screen, 'Settings', 'Categories, reports and backup arrive in later phases.'),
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
    a.classList.toggle('active', a.dataset.tab === key);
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

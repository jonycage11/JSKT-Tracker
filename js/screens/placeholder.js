import { esc } from './util.js';

export function renderPlaceholder(el, title, text) {
  el.innerHTML = `<h1>${esc(title)}</h1><div class="card"><p>${esc(text)}</p></div>`;
}

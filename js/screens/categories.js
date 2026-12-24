// Category list (#/categories) and editor (#/category/<id> or #/category/new).
import { getCategories, get, saveCategory, setArchived, moveCategory, countExpensesIn, deleteCategory } from '../db.js';
import { go, toast } from '../app.js';
import { esc } from './util.js';

const ICONS = ['🍽️', '⛽', '🧾', '🛒', '🏠', '🚌', '💊', '🎬', '📱', '👕', '🎓', '🎁', '💡', '🐾', '✈️', '☕'];
const COLORS = ['#ea580c', '#2563eb', '#7c3aed', '#16a34a', '#db2777', '#0891b2', '#ca8a04', '#475569'];

export async function renderCategories(el) {
  const list = await getCategories({ includeArchived: true });
  el.innerHTML = `
    <h1>Categories</h1>
    ${list.map((c, i) => `
      <div class="row cat-row${c.archived ? ' archived' : ''}">
        <span class="dot" style="background:${esc(c.color)}">${esc(c.icon)}</span>
        <a class="info" href="#/category/${esc(c.id)}"><b>${esc(c.name)}</b>
          ${c.archived ? '<small>Archived</small>' : ''}</a>
        <button class="icon-btn" data-move="-1" data-id="${esc(c.id)}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-btn" data-move="1" data-id="${esc(c.id)}" aria-label="Move down" ${i === list.length - 1 ? 'disabled' : ''}>↓</button>
      </div>`).join('')}
    <a class="btn primary" href="#/category/new" style="text-align:center;text-decoration:none">Add category</a>
    <p class="hint">Tap a category to edit it. A category with expenses is archived instead of deleted, so old reports stay correct.</p>`;
  el.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', async () => {
    await moveCategory(b.dataset.id, Number(b.dataset.move));
    renderCategories(el);
  }));
}

export async function renderCategoryEdit(el, idArg) {
  const isNew = !idArg || idArg === 'new';
  const existing = isNew ? null : await get('categories', idArg);
  if (!isNew && !existing) { toast('Category not found'); return go('categories'); }
  let color = existing?.color || COLORS[0];
  let icon = existing?.icon || ICONS[0];

  el.innerHTML = `
    <h1>${isNew ? 'New category' : 'Edit category'}</h1>
    <form id="form" class="card" novalidate>
      <label class="field">Name
        <input id="name" type="text" maxlength="30" value="${esc(existing?.name || '')}">
      </label>
      <label class="field">Icon (type or paste any emoji, or pick one)
        <input id="icon" type="text" maxlength="8" value="${esc(icon)}" style="font-size:1.6rem">
      </label>
      <div class="field">
        <div class="chips" id="icons">${ICONS.map((i) => `<button type="button" class="chip" data-icon="${i}">${i}</button>`).join('')}</div>
      </div>
      <label class="field">Color (pick any, or choose a preset)
        <input id="color" type="color" value="${esc(color)}" style="height:48px;padding:4px">
      </label>
      <div class="field">
        <div class="chips" id="colors">${COLORS.map((c) => `<button type="button" class="chip swatch" data-color="${c}" style="--c:${c};background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
      </div>
      <p id="error" class="error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Save</button>
      ${existing && !existing.archived ? '<button class="btn danger" type="button" id="remove">Delete</button>' : ''}
      ${existing?.archived ? '<button class="btn" type="button" id="restore">Restore from archive</button>' : ''}
    </form>`;

  const paint = () => {
    el.querySelectorAll('#icons .chip').forEach((b) => b.classList.toggle('on', b.dataset.icon === icon));
    el.querySelectorAll('#colors .chip').forEach((b) => b.classList.toggle('on', b.dataset.color === color));
    el.querySelector('#icon').value = icon;
    el.querySelector('#color').value = color;
  };
  paint();
  el.querySelector('#icons').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (b) { icon = b.dataset.icon; paint(); }
  });
  el.querySelector('#colors').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (b) { color = b.dataset.color; paint(); }
  });

  el.querySelector('#icon').addEventListener('input', (e) => { icon = e.target.value.trim(); });
  el.querySelector('#color').addEventListener('input', (e) => { color = e.target.value; paint(); });

  el.querySelector('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    icon = el.querySelector('#icon').value.trim() || '🏷️';
    const name = el.querySelector('#name').value.trim();
    if (!name) {
      const err = el.querySelector('#error'); err.textContent = 'Enter a name'; err.hidden = false; return;
    }
    await saveCategory({ id: existing?.id, name, color, icon });
    toast('Category saved');
    go('categories');
  });

  el.querySelector('#remove')?.addEventListener('click', async () => {
    const n = await countExpensesIn(existing.id);
    if (n > 0) {
      if (!confirm(`"${existing.name}" has ${n} expense${n === 1 ? '' : 's'}, so it will be archived (hidden from new entries; old reports stay correct). Continue?`)) return;
      await setArchived(existing.id, true);
      toast('Category archived');
    } else {
      if (!confirm(`Delete "${existing.name}"? This cannot be undone.`)) return;
      await deleteCategory(existing.id);
      toast('Category deleted');
    }
    go('categories');
  });
  el.querySelector('#restore')?.addEventListener('click', async () => {
    await setArchived(existing.id, false);
    toast('Category restored');
    go('categories');
  });
}

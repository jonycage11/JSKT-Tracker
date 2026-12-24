import { getSetting, setSetting } from '../db.js';
import { toast } from '../app.js';
import { esc } from './util.js';

export async function renderSettings(el) {
  const name = await getSetting('userName', '');
  el.innerHTML = `
    <h1>Settings</h1>
    <div class="card">
      <label class="field">Your name (used in report titles)
        <input id="name" type="text" maxlength="60" value="${esc(name)}">
      </label>
    </div>
    <a class="card link-row" href="#/categories"><span>🏷️ Categories</span><span>›</span></a>
    <div class="card empty">Reports and backup arrive in the next phases.</div>`;
  el.querySelector('#name').addEventListener('change', async (e) => {
    await setSetting('userName', e.target.value.trim());
    toast('Name saved');
  });
}

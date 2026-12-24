import { getSetting, setSetting } from '../db.js';
import { toast, checkForUpdate } from '../app.js';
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
    <a class="card link-row" href="#/reports"><span>📊 Reports (Excel &amp; PDF)</span><span>›</span></a>
    <a class="card link-row" href="#/backup"><span>💾 Backup &amp; restore</span><span>›</span></a>
    <button class="card link-row" id="check-update" type="button" style="width:100%;border:0;font:inherit;text-align:left"><span>🔄 Check for updates</span><span>›</span></button>`;
  el.querySelector('#check-update').addEventListener('click', async () => {
    const r = await checkForUpdate();
    toast(r === 'latest' ? 'You have the latest version' : r === 'update' ? 'Update found, see the banner' : 'Could not check (offline?)');
  });
  el.querySelector('#name').addEventListener('change', async (e) => {
    await setSetting('userName', e.target.value.trim());
    toast('Name saved');
  });
}

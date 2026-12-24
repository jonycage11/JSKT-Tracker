// Backup and restore screen (#/backup).
import { exportAll, replaceAll, getSetting, setSetting, seedIfEmpty } from '../db.js';
import { buildBackup, validateBackup, backupFileName, daysSince } from '../backup.js';
import { shareOrDownload } from '../files.js';
import { localDateString } from '../format.js';
import { toast } from '../app.js';
import { esc } from './util.js';

function lastBackupText(iso) {
  if (!iso) return 'You have never backed up.';
  const days = daysSince(iso);
  if (days === null) return 'Last backup date unknown.';
  return days === 0 ? 'Last backup: today.' : `Last backup: ${days} day${days === 1 ? '' : 's'} ago.`;
}

export async function renderBackup(el) {
  const last = await getSetting('lastBackupAt', null);
  el.innerHTML = `
    <h1>Backup</h1>
    <div class="card">
      <p><b>${esc(lastBackupText(last))}</b></p>
      <p class="hint">Your data lives only on this phone. If you delete the app, clear browser data or lose the phone, it is gone. Save a backup file somewhere safe (Files, Drive, email to yourself).</p>
      <button class="btn primary" id="export">Back up now</button>
    </div>
    <div class="card">
      <b>Restore</b>
      <p class="hint">Choose a backup file. This <b>replaces everything</b> currently in the app.</p>
      <input id="file" type="file" accept=".json,application/json" hidden>
      <button class="btn" id="restore">Restore from file…</button>
    </div>`;

  el.querySelector('#export').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const file = buildBackup(await exportAll());
      const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
      const result = await shareOrDownload(blob, backupFileName(localDateString()));
      if (result !== 'cancelled') {
        await setSetting('lastBackupAt', new Date().toISOString());
        toast(result === 'shared' ? 'Backup ready' : 'Backup downloaded');
        renderBackup(el);
      }
    } catch (err) {
      alert('Backup failed: ' + err.message);
    } finally { btn.disabled = false; }
  });

  const input = el.querySelector('#file');
  el.querySelector('#restore').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const f = input.files[0];
    input.value = '';
    if (!f) return;
    try {
      const result = validateBackup(await f.text());
      if (!result.ok) { alert('Cannot restore: ' + result.error + '\n\nNothing was changed.'); return; }
      const { expenses, budgets, categories } = result.counts;
      const when = result.exportedAt ? new Date(result.exportedAt).toLocaleString() : 'unknown date';
      if (!confirm(`Restore this backup (made ${when})?\n\n${expenses} expenses, ${budgets} budgets, ${categories} categories.\n\nThis REPLACES all data currently in the app.`)) return;
      await replaceAll(result.data);
      await seedIfEmpty();
      await setSetting('lastBackupAt', result.exportedAt || new Date().toISOString());
      toast('Backup restored');
      renderBackup(el);
    } catch (err) {
      alert('Restore failed: ' + err.message + '\n\nYour existing data was not changed.');
    }
  });
}

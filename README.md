# JSKT Tracker

Personal finance tracker PWA for iPhone and Android: log expenses, set monthly category budgets, see what's left, and export Excel/PDF reports. **Data stays on your phone.** No server, no login, no ads.

Plain HTML, CSS and JavaScript. No build step, no frameworks, no Python.

## Install on your phone

Open the app's web address (see "Deploy" below), then:

- **iPhone:** open the link in **Safari** → Share → **Add to Home Screen**.
- **Android:** open the link in **Chrome** → menu (⋮) → **Install app** (or **Add to Home screen**).

**Install first, then enter data.** On iPhone the Safari tab and the Home Screen app keep *separate* data, so always use the Home Screen icon afterwards. After the first load the app works offline (try airplane mode).

## Using it

| Tab | What it does |
|---|---|
| Home | Month budget, spent, remaining, days left, and a card per category with a safe amount per day |
| + (Add) | Log an expense in a few seconds. A new category can be added from here too |
| History | Expenses by date; filter by month and category; search notes |
| Budget | Monthly budget per category; offers to copy last month's budgets in a new month |
| Settings | Your name (for report titles), categories, reports, backup and restore, check for updates |

Colors have text too: green below 75% ("On track"), amber 75–100% ("Getting close"), red above ("Over by ₹X").

## Back up your data

Your data exists only on the phone. Deleting the app, clearing browser data or losing the phone **loses it**. Use **Settings → Backup & restore → Back up now** and keep the file somewhere safe (Files, Drive, email to yourself). The app reminds you if the last backup is over 30 days old. To restore, choose the file under **Restore from file**.

Data is tied to the web address. If the address ever changes, back up on the old one and restore on the new one.

## Deploy (GitHub Pages, free)

Hosting only delivers the app files over HTTPS; expense data is never uploaded.

1. Merge the work into the `main` branch.
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`. (Free Pages needs a public repository.)
3. After a minute the app is at `https://<username>.github.io/JSKT-Tracker/`. Send that link to the people using it.

All paths in the app are relative, so it works under that `/JSKT-Tracker/` sub-folder. **Never commit real expense data or backup files** (`.gitignore` blocks `*backup*.json`).

## Releasing an update

The service worker caches every file so the app works offline. To ship a change:

1. Edit the code.
2. In `sw.js`, change `const VERSION = 'jskt-v1'` to the next number (`jskt-v2`, ...). If you added or removed a file, update the `ASSETS` list too. `npm test` fails if the list is out of date.
3. Commit and push to `main`.

Phones pick up the new version the next time they are opened online and show an **Update** banner; tapping it reloads the app. **Settings → Check for updates** does it on demand.

## Develop

```
python -m http.server 8000        # then open http://localhost:8000
node --test "tests/*.test.js"      # unit tests (Node 20+)
sh tools/make-icons.sh             # regenerate icons (headless Edge/Chrome)
```

Layout:

```
index.html, manifest.webmanifest, sw.js
css/styles.css
js/app.js        navigation, startup, service worker
js/db.js         IndexedDB access
js/calc.js       budget math (pure)         js/format.js    rupee and date formatting
js/reportdata.js report rows (pure)         js/reports.js   Excel and PDF
js/backup.js     backup format + checks     js/files.js     share / download
js/screens/      one file per screen
vendor/          SheetJS (xlsx 0.20.3), jsPDF 3.0.3, jspdf-autotable 5.0.2
tests/           tests for calc, format, reports, backup and the service worker
```

Money is stored as whole paise (integers). Dates are local `YYYY-MM-DD` strings, never derived from UTC.

## Known limits

- Entry is manual. iPhone web apps cannot read SMS, and there is no personal Google Pay API.
- Reports are created on request, not saved automatically.
- The PDF writes "Rs." because its built-in fonts have no ₹ symbol. Excel shows ₹.

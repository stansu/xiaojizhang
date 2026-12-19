# Xiaojizhang — Expense tracker PWA

> 🌐 English | [繁體中文](README.zh-TW.md)

**Live: <https://stansu.github.io/xiaojizhang/>**

Installable on phones and desktops, works offline, and can optionally sync through your own private GitHub repository.

![Overview screen](preview/home.png)

## Features

- **Quick entry** — amount, expense/income, category, account, date and note on one page.
- **Categories and statistics** — monthly summary, category donut, daily trend bars, average and largest transaction.
- **Multiple accounts** — cash, bank, credit card; custom names, types and opening balances.
- **Transaction list** — filter by month and type; search notes, categories, accounts and amounts; tap to edit or delete.
- **CSV export** — all or one month, with Chinese headers and a BOM so Excel opens it cleanly.
- **Backup and restore** — full JSON backup; restore replaces current data or merge-import keeps local data and adds the file.
- **Custom categories** — add, rename, change emoji, set expense/income; mark **excluded from statistics** (for transfers, withdrawals, card repayments) while keeping the row and balance effect; categories in use cannot be deleted.
- **Optional GitHub private sync** — phones and computers share one dataset with automatic merge and delete propagation, using your own private repository; no extra backend or monthly fee.
- **Offline** — Service Worker caches app assets; works without a network after installation.
- **Dark mode** — follows the system.
- **Mobile first** — bottom navigation, large buttons, safe-area support, tested down to 320 px.
- **Desktop layout** — wide screens switch to left navigation, two-column overview/statistics and settings cards; the entry form becomes a centred dialog.

## Screens

| Overview | Entry |
| --- | --- |
| ![Overview](preview/home.png) | ![Entry](preview/entry.png) |

| Details | Statistics |
| --- | --- |
| ![Details](preview/detail.png) | ![Statistics](preview/stats.png) |

| Settings | Dark mode |
| --- | --- |
| ![Settings](preview/settings.png) | ![Dark mode](preview/home-dark.png) |

## GitHub private sync (optional)

![GitHub sync settings](preview/sync.png)

Sync data is stored as `sync.json` in a **private repository** you choose. The app uses the GitHub Contents API directly; no third-party service is involved.

The app defaults to `stansu/xiaojizhang-data`. To use your own account, create a private repository and enter `owner/repo` in **Private database** in the app.

### First-time setup (per device)

1. Create a **private** repository, e.g. `xiaojizhang-data` (the settings dialog has a link to create one).
2. Open **Settings → GitHub sync → Set up sync**, enter `GitHub account/repository`.
3. Open the GitHub token settings link and create a **Fine-grained personal access token**:
   - Repository access: **Only select repositories** → your private data repository
   - Repository permissions → **Contents: Read and write**
   - Optionally set an expiry; regenerate when it expires
4. Copy the `github_pat_...` token, paste it into the app, and press **Save and sync**.
5. Repeat on each device; they can share one token or each use their own.

Notes:

- The app refuses to sync to a **public** repository, so financial data cannot be exposed by accident.
- The token is stored only in this device's `localStorage`; it is not written into backups or uploaded anywhere. Do not use sync on a shared device.
- While sync is on: changes upload automatically; opening or returning to the app and every minute it checks the remote; there is also **Sync now**.
- Merge rules: additions and edits from both sides are merged; for the same transaction the newer modification time wins; deletions propagate to other devices.
- **Clear all data** and **Restore backup** replace the whole dataset on every synced device; both ask for confirmation. Back up first.
- **Remove sync settings** only stops syncing on this device; the GitHub repository data is not deleted.
- To share the app: the other person uses their own GitHub account, private repository and token. Never share your token.

## Run locally

Requires Python 3 (or any static server):

```bash
python3 -m http.server 4173
```

- On this computer or phone: <http://127.0.0.1:4173/>
- Other devices on the LAN: replace `127.0.0.1` with the computer's LAN IP.  
  Note: Service Worker / installation needs HTTPS or localhost; over a LAN IP with plain HTTP the app works online only.

## Install to the home screen

- **Android / Chrome:** open the URL → menu → **Install app** or **Add to Home screen**.
- **iPhone / Safari:** open the URL → Share → **Add to Home Screen**.
- The app's **Settings → Install to home screen** also shows a prompt, and Chrome may show an **Install app** button.

After installation it opens full-screen and the Service Worker provides offline start.

## Data and privacy

- Without sync, accounts, categories and records live in the browser's `localStorage` (`xiaojizhang.v1`) and are never uploaded.
- With GitHub sync, financial data (including deletion markers) lives in your private repository; only your GitHub account and tokens can read/write it. There is no extra end-to-end encryption.
- Before clearing site data or changing phones, use **Settings → Data → Backup JSON**. The backup contains data but **not** the sync token.
- Credit-card accounts: spending is recorded as a negative balance (debt), not available credit.

## Development and structure

A pure static site with no build step and no npm packages.

```text
index.html              app shell and all screens
style.css               mobile-first styles, desktop layout, dark mode
app.js                  ledger logic, sync merging, import/export
manifest.webmanifest    PWA manifest
sw.js                   offline cache
icons/                  app icons (maskable + Apple Touch Icon)
preview/                README screenshots
```

After changing assets, bump `CACHE_NAME` in `sw.js` and the `?v=` versions in `index.html` / `app.js` so installed apps pick up the new files and cache.

## Compatibility

- Recent Chrome, Edge and Safari are recommended.
- Offline/install need **HTTPS** (or localhost).
- No backend; sync is an optional private-GitHub feature and requires a token.

## Tests and verification

There are no automated tests yet. Manual verification checklist (check the browser console is error-free):

1. Add an expense and an income; reload and confirm both persist.
2. Switch months, filter by type, search a note; totals match the list.
3. Edit and delete a transaction; overview, account balances and statistics update.
4. Export CSV and JSON backup; test restore and merge import.
5. Add a custom category marked **excluded from statistics**; it stays in the list but is excluded from totals.
6. In Chrome DevTools → Application → Service Workers, confirm registration; go offline, reload, and confirm the app opens.
7. With GitHub sync enabled: add/edit/delete on two devices and confirm merge/delete propagation; confirm public repositories are rejected.

## License

No license file yet. See the repository for the current status.

---

Xiaojizhang v1.6 · offline · your data, your control

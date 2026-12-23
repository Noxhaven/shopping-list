# Shopping List

A lightweight **progressive web app (PWA)** for grocery lists. Create **shops** (Tesco, Lidl, …) and add items per shop. Items go in **English or Lithuanian** (comma- or newline-separated); the app sorts them into categories, remembers everything offline, and works on mobile or desktop.

## Live demo

After enabling [GitHub Pages](https://docs.github.com/en/pages) for this repo (root or `/docs`), open:

`https://<username>.github.io/shopping-list/`

## Features

- **Multiple shops**: switch with chips; add items to the active shop
- Bulk add: type or paste many items at once
- Automatic categories: Fruit & Vegetables, Meat & Fish, Dairy, Bakery, Pasta & Rice, Drinks, Household, Frozen, Other
- Lithuanian-friendly matching (stems and word endings, diacritic-insensitive)
- Rename or delete a shop; tap to tick items; **Clear ticked** or **Clear all** per shop (with confirmation)
- **History · Istorija**: ticked products are saved automatically; open History from the header to add a past product back. Tap a product or **Add · Pridėti** to choose which shop receives it. Long-press or right-click a history product to delete it. Clearing ticked items does not erase history
- Existing single-list data migrates into a default shop **My list**
- Data stored in **localStorage** on your device
- **Offline-first**: service worker caches the app after the first visit

## Install as an app

1. Open the site in **Chrome**, **Edge**, or **Safari** on your phone.
2. Use **Add to Home Screen** / **Install app** from the browser menu.
3. Launch it like any other app—no app store required.

## Run locally

No build step. From this folder:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080/`. The service worker needs a real origin (localhost is fine); opening `index.html` as a `file://` URL will not register the worker.

### Tests

```bash
npm test
```

## Files

| File | Purpose |
|------|---------|
| `index.html` | UI and persistence |
| `categorise.js` | EN/LT grocery categorisation (shared with tests) |
| `storage.js` | Multi-shop state, product history, and legacy migration (shared with tests) |
| `sw.js` | Service worker for offline caching |
| `manifest.webmanifest` | PWA manifest |
| `icon.svg`, `icon-192.png`, `icon-512.png` | App icons |

## License

Use freely for personal or educational purposes.

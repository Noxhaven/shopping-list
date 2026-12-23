const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  createEmptyState,
  loadAppState,
  saveAppState,
  getActiveShop,
  recordTickedProduct,
  undoTickedProduct,
  sortedHistory,
  deleteHistoryProduct,
  addHistoryProductToActiveShop,
  addHistoryProductToShop,
  STORAGE_KEY
} = require('../storage.js');
const { categorize } = require('../categorise.js');
const fs = require('node:fs');
const path = require('node:path');

let idSeq = 0;
function testId() {
  idSeq += 1;
  return 'id' + idSeq;
}

function memoryStorage(initial) {
  const bag = { ...initial };
  return {
    bag,
    getItem: (k) => bag[k] ?? null,
    setItem: (k, v) => {
      bag[k] = v;
    },
    removeItem: (k) => {
      delete bag[k];
    }
  };
}

function addListItem(state, name) {
  const shop = getActiveShop(state);
  shop.items.push({
    id: testId(),
    name,
    category: categorize(name),
    ticked: false
  });
  return shop.items[shop.items.length - 1];
}

test('the list UI records a ticked product in history', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="btnHistory"/);
  assert.match(html, /History · Istorija/);
  const header = html.match(/<header>[\s\S]*?<\/header>/);
  assert.ok(header, 'index.html must include the page header');
  assert.match(header[0], /id="btnHistory"/);
  assert.doesNotMatch(html, /PWA ready/);
  assert.doesNotMatch(html, /id="swStatus"/);
  const shopsPanel = html.match(/<section class="shops-panel"[\s\S]*?<\/section>/);
  assert.ok(shopsPanel, 'index.html must include the shops panel');
  assert.match(shopsPanel[0], /id="shopChips"/);
  assert.doesNotMatch(shopsPanel[0], /id="btnHistory"/);
  const toolbar = html.match(/<div class="toolbar" id="toolbar"[\s\S]*?<\/div>/);
  assert.ok(toolbar, 'index.html must include the list toolbar');
  assert.doesNotMatch(toolbar[0], /id="btnHistory"/);
  assert.match(html, /if \(it\.ticked\) recordTickedProduct\(state, it\.name, Date\.now\(\)\);/);
  assert.match(html, /else undoTickedProduct\(state, it\.name\);/);
  assert.match(html, /Delete · Ištrinti/);
  assert.match(html, /Cancel · Atšaukti/);
  assert.match(html, /deleteHistoryProduct\(state, historyMenuName\)/);
  assert.match(html, /addEventListener\('contextmenu'/);
  assert.match(html, /id="shopMenu"/);
  assert.match(html, /Choose a shop · Pasirinkite parduotuvę/);
  assert.match(html, /addHistoryProductToShop\(state, shopId, name, categorize, uid\)/);
  assert.match(html, /openShopMenu\(name\)/);
});

test('ticking a product records it in history and history persists', () => {
  idSeq = 0;
  const storage = memoryStorage();
  const state = createEmptyState(testId);
  const item = addListItem(state, '  Milk  ');
  item.ticked = true;
  recordTickedProduct(state, item.name, 1000);
  saveAppState(storage, state);

  const loaded = loadAppState(storage, categorize, testId);
  const history = sortedHistory(loaded.state);
  assert.equal(history.length, 1);
  assert.equal(history[0].name, 'Milk');
  assert.equal(history[0].lastBoughtAt, 1000);
  assert.ok(storage.bag[STORAGE_KEY]);

  const reloaded = loadAppState(storage, categorize, testId);
  assert.equal(sortedHistory(reloaded.state)[0].name, 'Milk');
});

test('clearing ticked items from the list does not erase history', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  const item = addListItem(state, 'duona');
  item.ticked = true;
  recordTickedProduct(state, item.name, 2000);
  getActiveShop(state).items = getActiveShop(state).items.filter((it) => !it.ticked);
  assert.equal(getActiveShop(state).items.length, 0);
  assert.equal(sortedHistory(state)[0].name, 'duona');
});

test('history keeps one entry per product and shows the most recently bought first', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  recordTickedProduct(state, 'Milk', 1000);
  recordTickedProduct(state, 'duona', 2000);
  recordTickedProduct(state, '  milk ', 3000);
  const history = sortedHistory(state);
  assert.equal(history.length, 2);
  assert.equal(history[0].name, 'milk');
  assert.equal(history[0].timesBought, 2);
  assert.equal(history[1].name, 'duona');
});

test('unticking removes history only when that tick was the only recording', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  recordTickedProduct(state, 'obuoliai', 1000);
  undoTickedProduct(state, 'Obuoliai');
  assert.equal(sortedHistory(state).length, 0);

  recordTickedProduct(state, 'obuoliai', 2000);
  recordTickedProduct(state, 'obuoliai', 3000);
  undoTickedProduct(state, 'obuoliai');
  assert.equal(sortedHistory(state).length, 1);
  assert.equal(sortedHistory(state)[0].timesBought, 1);
});

test('deleting a product from history persists and leaves the shopping list unchanged', () => {
  idSeq = 0;
  const storage = memoryStorage();
  const state = createEmptyState(testId);
  addListItem(state, 'milk');
  recordTickedProduct(state, 'milk', 1000);
  recordTickedProduct(state, 'duona', 2000);

  const removed = deleteHistoryProduct(state, '  Milk ');
  assert.equal(removed, true);
  assert.deepEqual(sortedHistory(state).map((entry) => entry.name), ['duona']);
  assert.equal(getActiveShop(state).items.length, 1);
  assert.equal(getActiveShop(state).items[0].name, 'milk');

  saveAppState(storage, state);
  const loaded = loadAppState(storage, categorize, testId);
  assert.deepEqual(sortedHistory(loaded.state).map((entry) => entry.name), ['duona']);
  assert.equal(getActiveShop(loaded.state).items[0].name, 'milk');
});

test('adding from history skips a duplicate when the product is already on the list unticked', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  recordTickedProduct(state, 'Pienas', 1000);
  addListItem(state, 'pienas');
  const added = addHistoryProductToActiveShop(state, 'Pienas', categorize, testId);
  assert.equal(added, false);
  assert.equal(getActiveShop(state).items.length, 1);

  getActiveShop(state).items[0].ticked = true;
  const addedAgain = addHistoryProductToActiveShop(state, 'Pienas', categorize, testId);
  assert.equal(addedAgain, true);
  assert.equal(getActiveShop(state).items.length, 2);
  assert.equal(getActiveShop(state).items[1].ticked, false);
});

test('adding from history puts the product on the chosen shop and skips an unticked duplicate there', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  const firstShopId = state.shops[0].id;
  const secondShopId = testId();
  state.shops.push({ id: secondShopId, name: 'Tesco', items: [] });
  recordTickedProduct(state, 'Pienas', 1000);

  const added = addHistoryProductToShop(state, secondShopId, 'Pienas', categorize, testId);
  assert.equal(added, true);
  assert.equal(state.shops.find((shop) => shop.id === firstShopId).items.length, 0);
  assert.equal(state.shops.find((shop) => shop.id === secondShopId).items.length, 1);
  assert.equal(state.shops.find((shop) => shop.id === secondShopId).items[0].name, 'Pienas');
  assert.equal(state.shops.find((shop) => shop.id === secondShopId).items[0].ticked, false);

  const duplicate = addHistoryProductToShop(state, secondShopId, 'pienas', categorize, testId);
  assert.equal(duplicate, false);
  assert.equal(state.shops.find((shop) => shop.id === secondShopId).items.length, 1);

  const addedToFirst = addHistoryProductToShop(state, firstShopId, 'Pienas', categorize, testId);
  assert.equal(addedToFirst, true);
  assert.equal(state.shops.find((shop) => shop.id === firstShopId).items.length, 1);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  migrateLegacyItems,
  createEmptyState,
  normalizeShopName,
  loadAppState,
  getActiveShop,
  DEFAULT_SHOP_NAME,
  LEGACY_KEY,
  STORAGE_KEY
} = require('../storage.js');

let idSeq = 0;
function testId() {
  idSeq += 1;
  return 'id' + idSeq;
}

test('migrateLegacyItems wraps items in default shop', () => {
  idSeq = 0;
  const state = migrateLegacyItems(
    [
      { id: 'a1', name: 'milk', category: 'Dairy', ticked: false },
      { id: 'a2', name: 'beer', category: 'Drinks', ticked: true }
    ],
    testId
  );
  assert.equal(state.version, 2);
  assert.equal(state.shops.length, 1);
  assert.equal(state.shops[0].name, DEFAULT_SHOP_NAME);
  assert.equal(state.shops[0].items.length, 2);
  assert.equal(state.activeShopId, state.shops[0].id);
});

test('migrateLegacyItems with empty array still creates My list shop', () => {
  idSeq = 0;
  const state = migrateLegacyItems([], testId);
  assert.equal(state.shops[0].name, DEFAULT_SHOP_NAME);
  assert.equal(state.shops[0].items.length, 0);
});

test('createEmptyState has one empty shop', () => {
  idSeq = 0;
  const state = createEmptyState(testId);
  assert.equal(state.shops.length, 1);
  assert.equal(getActiveShop(state).items.length, 0);
});

test('normalizeShopName trims and collapses spaces', () => {
  assert.equal(normalizeShopName('  Tesco  '), 'Tesco');
  assert.equal(normalizeShopName(''), '');
});

test('loadAppState migrates legacy key', () => {
  idSeq = 0;
  const bag = {
    [LEGACY_KEY]: JSON.stringify([{ id: 'x', name: 'duona', category: 'Bakery', ticked: false }])
  };
  const storage = {
    getItem: (k) => bag[k] ?? null,
    removeItem: (k) => {
      delete bag[k];
    },
    setItem: (k, v) => {
      bag[k] = v;
    }
  };
  const categorize = () => 'Bakery';
  const { state, changed } = loadAppState(storage, categorize, testId);
  assert.equal(changed, true);
  assert.equal(state.shops[0].items[0].name, 'duona');
  assert.equal(bag[LEGACY_KEY], undefined);
  const { saveAppState } = require('../storage.js');
  saveAppState(storage, state);
  assert.ok(bag[STORAGE_KEY]);
});
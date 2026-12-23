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

test('loadAppState keeps valid shops when another shop entry is corrupt', () => {
  idSeq = 0;
  const storage = memoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      version: 2,
      activeShopId: 'keep',
      shops: [
        {
          id: 'keep',
          name: 'Tesco',
          items: [{ id: 'i1', name: 'milk', category: 'Dairy', ticked: false }]
        },
        null
      ]
    })
  });
  const { state, changed } = loadAppState(storage, () => 'Dairy', testId);
  assert.equal(changed, true);
  assert.equal(state.shops.length, 1);
  assert.equal(state.shops[0].name, 'Tesco');
  assert.equal(state.shops[0].items[0].name, 'milk');
});

test('loadAppState keeps valid items when one item entry is corrupt', () => {
  idSeq = 0;
  const storage = memoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      version: 2,
      activeShopId: 'keep',
      shops: [
        {
          id: 'keep',
          name: 'Tesco',
          items: [
            { id: 'i1', name: 'milk', category: 'Dairy', ticked: false },
            null
          ]
        }
      ]
    })
  });
  const { state, changed } = loadAppState(storage, () => 'Dairy', testId);
  assert.equal(changed, true);
  assert.equal(state.shops[0].items.length, 1);
  assert.equal(state.shops[0].items[0].name, 'milk');
});

test('loadAppState marks repaired invalid saved state as changed', () => {
  idSeq = 0;
  const storage = memoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: 1, items: [] })
  });
  const { state, changed } = loadAppState(storage, () => 'Other', testId);
  assert.equal(changed, true);
  assert.equal(state.version, 2);
  assert.equal(state.shops.length, 1);
});

test('validateAndFixState never throws on non-object shops or items', () => {
  idSeq = 0;
  const { validateAndFixState } = require('../storage.js');
  assert.doesNotThrow(() => validateAndFixState({ version: 2, shops: [null] }, testId));
  idSeq = 0;
  assert.doesNotThrow(() =>
    validateAndFixState({ version: 2, shops: ['oops'] }, testId)
  );
  idSeq = 0;
  assert.doesNotThrow(() =>
    validateAndFixState(
      { version: 2, shops: [{ id: 'a', name: 'Tesco', items: [null] }] },
      testId
    )
  );
});
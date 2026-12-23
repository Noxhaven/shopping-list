/**
 * Multi-shop list state and migration from legacy flat item list.
 */

const STORAGE_KEY = 'shopping-list-state-v2';
const LEGACY_KEY = 'shopping-list-items-v1';
const DEFAULT_SHOP_NAME = 'My list';

/**
 * @param {() => string} createId
 */
function createEmptyState(createId) {
  const shopId = createId();
  return {
    version: 2,
    activeShopId: shopId,
    shops: [{ id: shopId, name: DEFAULT_SHOP_NAME, items: [] }]
  };
}

/**
 * @param {unknown} legacyItems
 * @param {() => string} createId
 */
function migrateLegacyItems(legacyItems, createId) {
  const items = Array.isArray(legacyItems) ? legacyItems : [];
  const shopId = createId();
  return {
    version: 2,
    activeShopId: shopId,
    shops: [
      {
        id: shopId,
        name: DEFAULT_SHOP_NAME,
        items: items.filter(isPlainObject).map((it) => ({
          id: it.id ? String(it.id) : createId(),
          name: it.name ? String(it.name) : '',
          category: it.category ? String(it.category) : 'Other',
          ticked: Boolean(it.ticked)
        }))
      }
    ]
  };
}

function normalizeShopName(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 64);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {object} state
 * @param {() => string} createId
 */
function validateAndFixState(state, createId) {
  if (!isPlainObject(state) || state.version !== 2 || !Array.isArray(state.shops)) {
    return createEmptyState(createId);
  }

  const shops = [];
  for (const shop of state.shops) {
    if (!isPlainObject(shop)) continue;
    if (!shop.id) shop.id = createId();
    shop.name = normalizeShopName(shop.name) || DEFAULT_SHOP_NAME;
    const items = [];
    for (const it of Array.isArray(shop.items) ? shop.items : []) {
      if (!isPlainObject(it)) continue;
      if (!it.id) it.id = createId();
      if (typeof it.name !== 'string') it.name = '';
      if (typeof it.category !== 'string') it.category = 'Other';
      it.ticked = Boolean(it.ticked);
      items.push(it);
    }
    shop.items = items;
    shops.push(shop);
  }

  if (shops.length === 0) {
    return createEmptyState(createId);
  }

  state.shops = shops;
  if (!state.activeShopId || !state.shops.some((s) => s.id === state.activeShopId)) {
    state.activeShopId = state.shops[0].id;
  }
  return state;
}

/**
 * @param {object} state
 * @param {(name: string) => string} categorize
 */
function recategorizeState(state, categorize) {
  let changed = false;
  for (const shop of state.shops) {
    for (const it of shop.items) {
      const category = categorize(it.name);
      if (it.category !== category) {
        it.category = category;
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * @param {{ getItem: (k: string) => string|null, setItem?: (k: string, v: string) => void, removeItem?: (k: string) => void }} storage
 * @param {(name: string) => string} categorize
 * @param {() => string} createId
 */
function loadAppState(storage, categorize, createId) {
  let changed = false;
  let state;

  const raw = storage.getItem(STORAGE_KEY);
  const legacy = storage.getItem(LEGACY_KEY);

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const before = JSON.stringify(parsed);
      state = validateAndFixState(parsed, createId);
      if (JSON.stringify(state) !== before) changed = true;
    } catch {
      state = createEmptyState(createId);
      changed = true;
    }
  } else if (legacy) {
    try {
      state = migrateLegacyItems(JSON.parse(legacy), createId);
      changed = true;
      if (storage.removeItem) storage.removeItem(LEGACY_KEY);
    } catch {
      state = createEmptyState(createId);
      changed = true;
    }
  } else {
    state = createEmptyState(createId);
  }

  if (recategorizeState(state, categorize)) changed = true;
  return { state, changed };
}

function getActiveShop(state) {
  return state.shops.find((s) => s.id === state.activeShopId) || state.shops[0];
}

function saveAppState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORAGE_KEY,
    LEGACY_KEY,
    DEFAULT_SHOP_NAME,
    createEmptyState,
    migrateLegacyItems,
    normalizeShopName,
    validateAndFixState,
    recategorizeState,
    loadAppState,
    getActiveShop,
    saveAppState
  };
}

if (typeof globalThis !== 'undefined') {
  globalThis.STORAGE_KEY = STORAGE_KEY;
  globalThis.LEGACY_KEY = LEGACY_KEY;
  globalThis.createEmptyState = createEmptyState;
  globalThis.migrateLegacyItems = migrateLegacyItems;
  globalThis.normalizeShopName = normalizeShopName;
  globalThis.validateAndFixState = validateAndFixState;
  globalThis.recategorizeState = recategorizeState;
  globalThis.loadAppState = loadAppState;
  globalThis.getActiveShop = getActiveShop;
  globalThis.saveAppState = saveAppState;
}
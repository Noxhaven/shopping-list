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
    shops: [{ id: shopId, name: DEFAULT_SHOP_NAME, items: [] }],
    history: []
  };
}

/**
 * Display form used when adding items: trim and collapse inner spaces.
 * @param {unknown} raw
 */
function normalizeProductName(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Match products the way the list treats the same item: case and surrounding spaces.
 * @param {unknown} raw
 */
function productKey(raw) {
  return normalizeProductName(raw).toLowerCase();
}

/**
 * @param {unknown} history
 * @returns {Array<{name: string, lastBoughtAt: number, timesBought: number}>}
 */
function sanitizeHistory(history) {
  const byKey = new Map();
  for (const entry of Array.isArray(history) ? history : []) {
    if (!isPlainObject(entry)) continue;
    const name = normalizeProductName(entry.name);
    const key = productKey(name);
    if (!key) continue;
    const lastBoughtAt = Number(entry.lastBoughtAt);
    const timesBought = Number(entry.timesBought);
    const next = {
      name,
      lastBoughtAt: Number.isFinite(lastBoughtAt) ? lastBoughtAt : 0,
      timesBought: Number.isFinite(timesBought) && timesBought > 0 ? Math.floor(timesBought) : 1
    };
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, next);
      continue;
    }
    prev.timesBought += next.timesBought;
    if (next.lastBoughtAt >= prev.lastBoughtAt) {
      prev.name = next.name;
      prev.lastBoughtAt = next.lastBoughtAt;
    }
  }
  return sortedHistoryEntries([...byKey.values()]);
}

/**
 * @param {Array<{name: string, lastBoughtAt: number, timesBought: number}>} entries
 */
function sortedHistoryEntries(entries) {
  return entries.slice().sort((a, b) => {
    if (b.lastBoughtAt !== a.lastBoughtAt) return b.lastBoughtAt - a.lastBoughtAt;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
}

/**
 * @param {object} state
 */
function ensureHistory(state) {
  if (!Array.isArray(state.history)) state.history = [];
  return state.history;
}

/**
 * Record a ticked product. Same product updates the existing entry.
 * @param {object} state
 * @param {unknown} name
 * @param {number} [now]
 */
function recordTickedProduct(state, name, now) {
  const label = normalizeProductName(name);
  const key = productKey(label);
  if (!key) return;
  const history = ensureHistory(state);
  const boughtAt = Number.isFinite(now) ? now : Date.now();
  const existing = history.find((entry) => productKey(entry.name) === key);
  if (existing) {
    existing.name = label;
    existing.lastBoughtAt = boughtAt;
    existing.timesBought = (Number(existing.timesBought) || 0) + 1;
  } else {
    history.push({ name: label, lastBoughtAt: boughtAt, timesBought: 1 });
  }
  state.history = sortedHistoryEntries(history);
}

/**
 * Undo a mistaken tick. Removes the product only when this was its only recording.
 * @param {object} state
 * @param {unknown} name
 */
function undoTickedProduct(state, name) {
  const key = productKey(name);
  if (!key) return;
  const history = ensureHistory(state);
  const index = history.findIndex((entry) => productKey(entry.name) === key);
  if (index === -1) return;
  const nextCount = (Number(history[index].timesBought) || 1) - 1;
  if (nextCount <= 0) {
    history.splice(index, 1);
  } else {
    history[index].timesBought = nextCount;
  }
}

/**
 * @param {object} state
 */
function sortedHistory(state) {
  return sortedHistoryEntries(ensureHistory(state));
}

/**
 * Remove a product from history. Shopping-list items are left unchanged.
 * @param {object} state
 * @param {unknown} name
 * @returns {boolean} whether a history entry was removed
 */
function deleteHistoryProduct(state, name) {
  const key = productKey(name);
  if (!key) return false;
  const history = ensureHistory(state);
  const next = history.filter((entry) => productKey(entry.name) !== key);
  if (next.length === history.length) return false;
  state.history = next;
  return true;
}

/**
 * Put a history product on a chosen shop list.
 * Skips a duplicate when the same product is already on that shop and not ticked.
 * @param {object} state
 * @param {string} shopId
 * @param {unknown} name
 * @param {(name: string) => string} categorize
 * @param {() => string} createId
 * @returns {boolean} whether a new list item was added
 */
function addHistoryProductToShop(state, shopId, name, categorize, createId) {
  const label = normalizeProductName(name);
  const key = productKey(label);
  if (!key) return false;
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) return false;
  const alreadyOpen = shop.items.some((it) => !it.ticked && productKey(it.name) === key);
  if (alreadyOpen) return false;
  shop.items.push({
    id: createId(),
    name: label,
    category: categorize(label),
    ticked: false
  });
  return true;
}

/**
 * Put a history product back on the active shop list.
 * Skips a duplicate when the same product is already on the list and not ticked.
 * @param {object} state
 * @param {unknown} name
 * @param {(name: string) => string} categorize
 * @param {() => string} createId
 * @returns {boolean} whether a new list item was added
 */
function addHistoryProductToActiveShop(state, name, categorize, createId) {
  const shop = getActiveShop(state);
  return addHistoryProductToShop(state, shop.id, name, categorize, createId);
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
    ],
    history: []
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

function emptyStateKeepingHistory(state, createId) {
  const empty = createEmptyState(createId);
  empty.history = sanitizeHistory(state && state.history);
  return empty;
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
    return emptyStateKeepingHistory(state, createId);
  }

  state.shops = shops;
  state.history = sanitizeHistory(state.history);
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
    normalizeProductName,
    productKey,
    sanitizeHistory,
    validateAndFixState,
    recategorizeState,
    loadAppState,
    getActiveShop,
    saveAppState,
    recordTickedProduct,
    undoTickedProduct,
    sortedHistory,
    deleteHistoryProduct,
    addHistoryProductToShop,
    addHistoryProductToActiveShop
  };
}

if (typeof globalThis !== 'undefined') {
  globalThis.STORAGE_KEY = STORAGE_KEY;
  globalThis.LEGACY_KEY = LEGACY_KEY;
  globalThis.createEmptyState = createEmptyState;
  globalThis.migrateLegacyItems = migrateLegacyItems;
  globalThis.normalizeShopName = normalizeShopName;
  globalThis.normalizeProductName = normalizeProductName;
  globalThis.productKey = productKey;
  globalThis.validateAndFixState = validateAndFixState;
  globalThis.recategorizeState = recategorizeState;
  globalThis.loadAppState = loadAppState;
  globalThis.getActiveShop = getActiveShop;
  globalThis.saveAppState = saveAppState;
  globalThis.recordTickedProduct = recordTickedProduct;
  globalThis.undoTickedProduct = undoTickedProduct;
  globalThis.sortedHistory = sortedHistory;
  globalThis.deleteHistoryProduct = deleteHistoryProduct;
  globalThis.addHistoryProductToShop = addHistoryProductToShop;
  globalThis.addHistoryProductToActiveShop = addHistoryProductToActiveShop;
}
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  categorize,
  normalize,
  stemMatchScore,
  CATEGORY_RULES
} = require('../categorise.js');

/** @type {[string, string][]} */
const CASES = [
  // Owner report
  ['pork mince.', 'Meat & Fish'],
  ['squash', 'Drinks'],
  ['Wrap', 'Bakery'],
  ['cling wrap', 'Household'],
  ['clingfilm', 'Household'],
  ['butternut squash', 'Fruit & Vegetables'],
  // Owner's other items
  ['agurkas', 'Fruit & Vegetables'],
  ['garlic', 'Fruit & Vegetables'],
  ['potatoes', 'Fruit & Vegetables'],
  ['svogunai', 'Fruit & Vegetables'],
  ['Butter', 'Dairy'],
  ['Pienas', 'Dairy'],
  ['Yogurt', 'Dairy'],
  ['Duona', 'Bakery'],
  ['Makaronai', 'Pasta & Rice'],
  ['beer', 'Drinks'],
  ['sultys', 'Drinks'],
  // UK grocery senses
  ['biscuits', 'Bakery'],
  ['courgette', 'Fruit & Vegetables'],
  ['aubergine', 'Fruit & Vegetables'],
  ['orange squash', 'Drinks'],
  ['beef mince', 'Meat & Fish'],
  ['chicken mince', 'Meat & Fish'],
  ['tortilla wrap', 'Bakery'],
  ['plastic wrap', 'Household'],
  // EN / LT variety
  ['obuoliai', 'Fruit & Vegetables'],
  ['vištiena', 'Meat & Fish'],
  ['faršas', 'Meat & Fish'],
  ['pienas', 'Dairy'],
  ['duona', 'Bakery'],
  ['makaronai', 'Pasta & Rice'],
  ['alus', 'Drinks'],
  ['muilas', 'Household'],
  ['obuolių sultys', 'Drinks'],
  // Avoid false positives
  ['pork chops', 'Meat & Fish'],
  ['leek', 'Fruit & Vegetables'],
  ['poras', 'Fruit & Vegetables'],
  // Same class as the original por/pork false match
  ['team', 'Other'],
  ['teaspoon', 'Other'],
  ['figure', 'Other'],
  ['india', 'Other'],
  ['code', 'Other'],
  ['cornflakes', 'Other'],
  ['maisai', 'Household'],
  ['kukuruzai', 'Fruit & Vegetables'],
  ['teas', 'Drinks'],
  ['hams', 'Meat & Fish'],
];

for (const [input, expected] of CASES) {
  test(`${JSON.stringify(input)} → ${expected}`, () => {
    assert.equal(categorize(input), expected);
  });
}

test('short stem por does not match pork', () => {
  assert.equal(stemMatchScore(normalize('pork'), 'por'), 0);
  assert.equal(categorize('pork'), 'Meat & Fish');
});

test('normalized stems belong to only one category', () => {
  const seen = new Map();
  for (const rule of CATEGORY_RULES) {
    for (const stem of rule.stems) {
      const key = normalize(stem);
      const previous = seen.get(key);
      assert.equal(
        previous === undefined || previous === rule.category,
        true,
        `stem ${JSON.stringify(stem)} maps to both ${previous} and ${rule.category}`
      );
      seen.set(key, rule.category);
    }
  }
});

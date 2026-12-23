const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('page locks a light colour scheme for iOS Safari', () => {
  assert.match(html, /<meta name="color-scheme" content="light">/);
  assert.match(html, /color-scheme:\s*light only/);
});

test('dark-mode media query keeps opaque light inputs and cards', () => {
  const block = html.match(/@media \(prefers-color-scheme: dark\) \{([\s\S]*?)\n    \}/);
  assert.ok(block, 'index.html must override prefers-color-scheme: dark');
  const css = block[1];
  assert.match(css, /background-color:\s*#ffffff/);
  assert.match(css, /background-color:\s*#dfe8df/);
  assert.match(css, /-webkit-text-fill-color:\s*#2c2e30/);
  assert.match(css, /textarea#bulkInput/);
});

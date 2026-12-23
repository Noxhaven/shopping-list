const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function localRef(href) {
  if (!href || /^(https?:|data:|mailto:)/i.test(href)) return null;
  return href.replace(/^\.\//, '').split('?')[0];
}

function htmlRefs(html) {
  const refs = [];
  for (const match of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
    const ref = localRef(match[1]);
    if (ref) refs.push(ref);
  }
  return refs;
}

function manifestIcons(manifest) {
  return (manifest.icons || []).map((icon) => localRef(icon.src)).filter(Boolean);
}

function precacheList(sw) {
  const block = sw.match(/const PRECACHE = \[([\s\S]*?)\];/);
  assert.ok(block, 'sw.js must declare PRECACHE');
  return [...block[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1] || './');
}

function appFileRegex(sw) {
  const match = sw.match(/const APP_FILE = \/(.+)\/([a-z]*);/);
  assert.ok(match, 'sw.js must declare APP_FILE');
  return new RegExp(match[1], match[2]);
}

test('GitHub Pages .nojekyll marker is present', () => {
  assert.equal(fs.existsSync(path.join(ROOT, '.nojekyll')), true);
});

test('every app asset is precached, matched by the service worker, and present on disk', () => {
  const html = read('index.html');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  const sw = read('sw.js');
  const precache = new Set(precacheList(sw));
  const appFile = appFileRegex(sw);

  const required = new Set([
    'index.html',
    'manifest.webmanifest',
    'sw.js',
    ...htmlRefs(html),
    ...manifestIcons(manifest)
  ]);

  for (const file of required) {
    if (file === './') continue;
    assert.equal(fs.existsSync(path.join(ROOT, file)), true, `${file} is missing on disk`);
    if (file !== 'sw.js') {
      assert.equal(precache.has(file), true, `${file} is missing from PRECACHE`);
    }
    if (file !== 'index.html') {
      assert.equal(appFile.test('/' + file), true, `${file} is not matched by APP_FILE`);
    }
  }

  for (const file of precache) {
    if (file === './' || file === '') continue;
    assert.equal(fs.existsSync(path.join(ROOT, file)), true, `PRECACHE entry ${file} is missing on disk`);
  }
});

test('service worker fetch handler is network-first', () => {
  const sw = read('sw.js');
  assert.match(sw, /async function networkFirst\(/);
  assert.match(sw, /event\.respondWith\(networkFirst\(event\.request\)\)/);
  assert.doesNotMatch(
    sw,
    /caches\.match\(request\)\.then\(\(cached\) => \{\s*if \(cached\) return cached;/
  );
});

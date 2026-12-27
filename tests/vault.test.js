const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

// Runs the real crypto.js and vault.js against a minimal DOM.
function app(store = {}) {
  const ids = {}, buttons = [];
  const node = (tag, attrs = {}, ...children) => {
    const n = { tag, attrs, children, value: '', textContent: '', style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, append(...c) { this.children.push(...c); },
      appendChild(c) { this.children.push(c); return c; }, focus() {}, setAttribute(k, v) { this[k] = v; } };
    if (attrs?.id) ids[attrs.id] = n;
    if (attrs?.onclick) buttons.push({ label: children.filter(c => typeof c === 'string').join(''), click: attrs.onclick });
    return n;
  };
  let view;
  const SG = { el: node, vaultItems: [], persist() {}, activity_log: { log() {} },
    store: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } },
    router: { register: (n, fn) => { view = fn; }, go: () => {} } };
  const document = { createElement: t => new Proxy(node(t), { set(o, k, v) { o[k] = v; if (k === 'id') ids[v] = o; return true; } }),
    getElementById: id => ids[id] };
  const ctx = vm.createContext({ SG, document, crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob, setTimeout: () => 0, alert(m) { throw new Error(m); }, console });
  for (const f of ['js/crypto.js', 'js/vault.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  return { SG, store, ids, async press(label) { buttons.length = 0; view(node('div')); return buttons.find(b => b.label === label); } };
}

test('setup keeps the master password for the first save', async () => {
  const a = app();
  const setup = await a.press('Encrypt & unlock vault');
  a.ids['setup-pw'].value = a.ids['setup-pw2'].value = 'long-master-password';
  await setup.click();
  assert.equal(a.SG._vaultMem.password, 'long-master-password');
});

for (const broken of ['', 'null']) test(`a vault saved with ${JSON.stringify(broken)} by an old version is recovered`, async () => {
  const a = app(), items = [{ id: 1, site: 'Example' }];
  a.store.vaultVerifier = await a.SG.crypto.makeVerifier('long-master-password');
  a.store.vaultEncrypted = await a.SG.crypto.encrypt(items, broken);
  const unlock = await a.press('Unlock');
  a.ids['unlock-pw'].value = 'wrong-password';
  await unlock.click();
  assert.equal(a.SG._vaultMem.items, null);
  a.ids['unlock-pw'].value = 'long-master-password';
  await unlock.click();
  assert.equal(a.SG._vaultMem.items[0].site, 'Example');
  assert.equal((await a.SG.crypto.decrypt(a.store.vaultEncrypted, 'long-master-password'))[0].site, 'Example');
  await assert.rejects(a.SG.crypto.decrypt(a.store.vaultEncrypted, broken));
});

test('cleanup keeps temporary files changed in the last day', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-clean-')), old = process.env.TMPDIR, local = process.env.LOCALAPPDATA;
  try {
    process.env.TMPDIR = process.env.TEMP = path.join(dir, 't'); process.env.LOCALAPPDATA = path.join(dir, 'l');
    fs.mkdirSync(path.join(dir, 't'));
    const fresh = path.join(dir, 't', 'fresh.tmp'), stale = path.join(dir, 't', 'stale.tmp'), past = new Date(Date.now() - 3 * 864e5);
    fs.writeFileSync(fresh, 'x'); fs.writeFileSync(stale, 'x'); fs.utimesSync(stale, past, past);
    await require('../server/tool-clean').clean(['temp']);
    assert.equal(fs.existsSync(fresh), true);
    assert.equal(fs.existsSync(stale), false);
  } finally {
    if (old === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = old;
    if (local === undefined) delete process.env.LOCALAPPDATA; else process.env.LOCALAPPDATA = local;
    delete process.env.TEMP;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

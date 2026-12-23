const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

test("private mode persists, hides previous records and limits deletion to history", () => {
  let profile;
  function open() {
    const window = { addEventListener() {} };
    const localStorage = {getItem: () => profile, setItem: (_, value) => { profile = value; }};
    vm.runInNewContext(fs.readFileSync(require.resolve("../js/store.js"), "utf8"),
      {window, localStorage, SG: window.SG = {}, setTimeout, clearTimeout});
    return window.SG.store;
  }
  const store = open();
  const keys = ["activity", "novaHistory", "lastCompletedScan"];
  for (const key of keys) store.set(key, "old");
  store.set("vaultEncrypted", "keep");
  store.set("privateMode", true);
  assert.ok(store.flush());
  const restored = open();
  for (const key of keys) {
    assert.equal(restored.get(key, null), null);
    restored.set(key, "new");
  }
  restored.set("privateMode", false);
  for (const key of keys) assert.equal(restored.get(key), "old");
  restored.set("privateMode", true);
  assert.ok(restored.clearHistory());
  assert.deepEqual(JSON.parse(profile), {vaultEncrypted:"keep", privateMode:true});
});

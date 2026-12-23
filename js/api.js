// The renderer only receives configuration status and provider responses.
SG.api = (function () {
  let nova = {}, vt = {}, failedCleanup = false;
  async function provider(action,name,data) {
    if (action === "request" && SG.store.privateMode()) return {ok:false,error:"private_mode"};
    try {
      if (window.sentivo?.provider) return await window.sentivo.provider(action,name,data);
    } catch {}
    return {ok:false,error:"Windows desktop required"};
  }
  async function init() {
    [nova,vt] = await Promise.all(["nova","vt"].map(name=>provider("status",name)));
    const legacy = SG.store.get("apiKey","");
    if (legacy && nova.ok && nova.available && !nova.configured) await setKey(legacy);
  }
  function forgetOldKey() {
    SG.store.del("apiKey");
    failedCleanup = !SG.store.flush();
  }
  async function setKey(key) {
    if (!(await provider("save","nova",key)).ok) return false;
    forgetOldKey();
    nova = await provider("status","nova");
    return nova.ok && nova.configured;
  }
  async function clearKey() {
    if (nova.configured && !(await provider("remove","nova")).ok) return false;
    forgetOldKey();
    nova = await provider("status","nova");
    return !failedCleanup;
  }
  function warning() {
    if (failedCleanup || SG.store.get("apiKey","") || vt.legacy)
      return "An older plain-text key may remain. Replace or remove the affected key in Settings.";
    if (!nova.ok || !vt.ok || !nova.available || !vt.available)
      return "Protected storage unavailable. Check your Windows desktop profile.";
    return "";
  }
  return {init, provider, warning, setKey, clearKey,
    refreshVT: async () => { vt = await provider("status","vt"); },
    hasKey: () => !!(nova.configured || SG.store.get("apiKey","")),
    getMode: () => nova.ok && nova.configured ? "electron" : "mock",
    ask: messages => provider("request","nova",messages)};
})();

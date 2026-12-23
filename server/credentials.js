const fs = require("node:fs");
const path = require("node:path");
const VT = require("./tool-virustotal");

// Only loaded by the desktop main process. No operation returns a saved key.
module.exports = function credentials(root, storage, isWindows) {
  const file = name => path.join(root, name + ".protected");
  const ready = async () => isWindows && await storage.isAsyncEncryptionAvailable();
  async function save(name, value) {
    if (!await ready() || typeof value !== "string" || !value || value.length > 4096)
      throw Error("unavailable");
    const bytes = await storage.encryptStringAsync(value);
    if ((await storage.decryptStringAsync(bytes)).result !== value) throw Error("verify");
    const tmp = file(name) + ".tmp";
    fs.writeFileSync(tmp, bytes, {mode:0o600});
    fs.renameSync(tmp, file(name));
    if (await read(name) !== value) throw Error("stored_value_check_failed");
  }
  async function read(name) {
    if (!await ready()) throw Error("unavailable");
    return (await storage.decryptStringAsync(fs.readFileSync(file(name)))).result;
  }
  async function handle(action, name, data) {
    if (!["nova","vt"].includes(name)) return {ok:false,error:"provider"};
    try {
      if (action === "remove") {
        fs.rmSync(file(name), {force:true});
        if (name === "vt") fs.rmSync(VT.KEY_FILE, {force:true});
        return {ok:true};
      }
      if (action === "save") {
        await save(name, data);
        if (name === "vt") fs.rmSync(VT.KEY_FILE, {force:true});
        return {ok:true};
      }
      if (action === "status") {
        if (name === "vt" && fs.existsSync(VT.KEY_FILE)) {
          if (!fs.existsSync(file(name))) {
            await save(name, fs.readFileSync(VT.KEY_FILE,"utf8").trim());
            fs.unlinkSync(VT.KEY_FILE);
          }
        }
        const configured = fs.existsSync(file(name));
        if (configured) await read(name);
        return {ok:true, available:await ready(), configured,
          legacy:name === "vt" && fs.existsSync(VT.KEY_FILE), rate:VT.rateStatus()};
      }
      if (action !== "request") return {ok:false,error:"operation"};
      const key = await read(name);
      if (name === "vt") {
        if (data.sha256) return await VT.lookupHash(data.sha256,key);
        if (typeof data.path !== "string" || !path.isAbsolute(data.path) || /^[\\/]{2}/.test(data.path))
          return {ok:false,error:"local_path_required"};
        return await VT.lookupFile(data.path,key);
      }
      if (!Array.isArray(data) || !data.every(m => ["user","assistant"].includes(m.role) && typeof m.content==="string"))
        return {ok:false,error:"messages"};
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", redirect:"error", signal:AbortSignal.timeout(45000),
        headers:{"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},
        body:JSON.stringify({model:"claude-sonnet-4-6", max_tokens:1000,
          system:"You are Nova in SentivoGuard. Offer plain-language defensive advice. You cannot see this computer. Never invent results or request secrets.",
          messages:data.map(({role,content})=>({role,content}))})
      });
      if (!res.ok) return {ok:false,error:"http_"+res.status};
      const response = await res.json();
      return {ok:true,text:response.content?.[0]?.text || "",usage:response.usage};
    } catch {
      return {ok:false,error:action==="request"?"request_failed":"protected_storage_unavailable",
        legacy:name==="vt" && fs.existsSync(VT.KEY_FILE),configured:fs.existsSync(file(name))};
    }
  }
  let queue = Promise.resolve();
  return (action,...args) => {
    if (action === "request") return handle(action,...args);
    queue = queue.then(()=>handle(action,...args));
    return queue;
  };
};

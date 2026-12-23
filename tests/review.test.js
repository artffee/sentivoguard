const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {inspect,redact} = require("../js/share");
const credentials = require("../server/credentials");

test("redact common contacts and preserve Bulgarian text",()=>{
  assert.deepEqual(redact("София ivan@example.org +359 888 123 456"),{
    clean:"София [email] [phone]", emails:1,phones:1});
  assert.equal(redact("(415) 555-0199").phones,1);
  assert.throws(()=>inspect(Buffer.from("invalid")));
  assert.ok(inspect(Buffer.concat([Buffer.from([255,216,255]),Buffer.from("GPSLatitude")])).gps);
});

test("Windows storage adapter fails closed and exposes status only",async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"sg-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  // Test double for the OS key service. No real secrets.
  const fake={isAsyncEncryptionAvailable:async()=>true,
    encryptStringAsync:async()=>Buffer.from("opaque"),
    decryptStringAsync:async()=>({result:"dummy"})};
  const locked=credentials(root,fake,false);
  assert.equal((await locked("save","nova","dummy")).ok,false);
  const run=credentials(root,fake,true);
  assert.equal((await run("save","nova","wrong")).ok,false);
  assert.deepEqual(fs.readdirSync(root),[]);
  assert.equal((await run("save","nova","dummy")).ok,true);
  const status=await run("status","nova");
  assert.ok(status.configured);
  assert.ok(!JSON.stringify(status).includes("dummy"));
  assert.equal(fs.readFileSync(path.join(root,"nova.protected"),"utf8"),"opaque");
  assert.ok((await run("remove","nova")).ok);
  assert.deepEqual(fs.readdirSync(root),[]);
});

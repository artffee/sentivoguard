const assert = require("node:assert/strict");
const test = require("node:test");
const inspect = require("../js/linkcheck");
test("reject non-web links and ambiguous input",()=>{
  for (const raw of ["", "ftp://example.org", "hello", "javascript:void(0)", "http:///test.example", "a@b.test", "bad host.example", "example.org\\path", "foo..example", "a".repeat(4097)]) assert.equal(inspect(raw), null);
});
test("report only the parsed host and flags",()=>{
  assert.deepEqual(inspect("example.org"), {host:"example.org",flags:[]});
  assert.deepEqual(inspect("http://site.example@192.0.2.3:8080/a%2eexe?q=private"),{host:"192.0.2.3",flags:["http","user","ip","port","file"]});
  assert.deepEqual(inspect("https://bit.ly/go?next=https%3A%2F%2Fexample.org").flags,["short","nested"]);
  assert.deepEqual(inspect("https://пример.бг/").flags,["idn"]);
  assert.deepEqual(inspect("https://[2001:db8::1]").flags,["ip"]);
  assert.deepEqual(inspect("https://notbit.ly/").flags,[]);
});

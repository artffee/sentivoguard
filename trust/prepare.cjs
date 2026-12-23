const fs = require("node:fs");
const path = require("node:path");
const exec = require("node:child_process").execFileSync;
process.chdir(__dirname);
fs.mkdirSync("../assets",{recursive:true});
fs.mkdirSync("build/assets",{recursive:true});
exec(process.execPath, ["node_modules/terser/bin/terser","node_modules/jsqr/dist/jsQR.js","-c","-m","-o","qr.min.js"],{cwd:"build",stdio:"inherit"});
exec(process.platform==="win32"?"python":"python3",["bundle.py"],{stdio:"inherit"});

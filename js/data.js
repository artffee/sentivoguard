// SentivoGuard — data layer
// STATIC catalogs are defined inline. MUTABLE state is hydrated from SG.store
// with the inline values used as first-run defaults.

window.SG = window.SG || {};

// ─── Static catalogs (read-only) ──────────────────────────────────────────

SG.scanners = [
  { id: "npm",    name: "npm Package",       module: "npm_audit.py",
    desc: "Audits package.json install hooks, source patterns, binary files, typosquatting." },
  { id: "pip",    name: "Python Package",    module: "pip_audit.py",
    desc: "setup.py execution analysis, source patterns, .pyd/.dll extension files." },
  { id: "folder", name: "Local Folder",      module: "folder_audit.py",
    desc: "7 categories: cred theft, exfil, exec, obfuscation, persistence, mining, ransomware." },
  { id: "github", name: "GitHub Repo",       module: "github_audit.py",
    desc: "Shallow-clones repo, scans Actions for injection, runs full folder scan." },
  { id: "gem",    name: "Ruby Gem",          module: "gem_audit.py",
    desc: "eval/system/HTTP/ENV theft/Marshal.load/Base64/native C extensions." },
  { id: "docker", name: "Docker Image",      module: "docker_audit.py",
    desc: "4-phase: inspect, layer history, layer tar extraction, secrets in env." },
  { id: "ext",    name: "Browser Extension", module: "extension_audit.py",
    desc: "CRX/XPI parsing, manifest permissions, CSP weaknesses, keylogger patterns." }
];

SG.scanDefaults = {
  npm:    "left-pad@1.3.0",
  pip:    "requests==2.31.0",
  folder: "C:\\Users\\usivaylo\\Downloads\\suspect-tool",
  github: "https://github.com/example/repo",
  gem:    "rest-client-1.6.13",
  docker: "node:18-alpine",
  ext:    "C:\\Users\\usivaylo\\AdBlock-Pro.crx"
};

const userDefault = { email: '', plan: 'Free', devices: 1, novaTokensUsed: 0, novaTokensLimit: 0 };
SG.user = SG.store.get('user', userDefault);
const vaultDefault = [];
SG.vaultItems = SG.store.get("vaultItems", vaultDefault);

const activityDefault = [];
SG.activity = SG.store.get("activity", activityDefault);

// Convenience: persist any of the named mutable slots after a mutation.
SG.persist = function (key) {
  if (SG[key] != null) SG.store.set(key, SG[key]);
};

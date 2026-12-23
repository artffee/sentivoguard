// SentivoGuard — data layer
// STATIC catalogs are defined inline. MUTABLE state is hydrated from SG.store
// with the inline values used as first-run defaults.

window.SG = window.SG || {};

// ─── Static catalogs (read-only) ──────────────────────────────────────────

SG.tools = [
  { id: "instinct",  name: "Instinct Scanner", cat: "Security", icon: "◈",
    desc: "Review a folder or a specific package with the local service.",
    tier: "Free" },

  { id: "vpn",       name: "Shield VPN", cat: "VPN", icon: "◐",
    desc: "Unavailable in this beta.",
    tier: "Standard" },

  { id: "nova",      name: "Nova AI", cat: "AI", icon: "★",
    desc: "Optional assistant. Requires a configured API provider.",
    tier: "Plus" },

  { id: "clean",     name: "SentivoClean", cat: "System", icon: "◇",
    desc: "Measure local caches and review selected categories before removal.",
    tier: "Free" },

  { id: "vault",     name: "SentivoVault", cat: "Privacy", icon: "▣",
    desc: "Store passwords in a local encrypted vault.",
    tier: "Plus" },

  { id: "block",     name: "SentivoBlock", cat: "Privacy", icon: "⊘",
    desc: "Inspect entries in your system hosts file.",
    tier: "Standard" },

  { id: "watch",     name: "SentivoWatch", cat: "Security", icon: "◉",
    desc: "View connections reported by the Windows service.",
    tier: "Standard" },

  { id: "wall",      name: "SentivoWall", cat: "Security", icon: "▤",
    desc: "Review Windows Firewall profile status.",
    tier: "Plus" },

  { id: "chat",      name: "SentivoChat", cat: "Privacy", icon: "▭",
    desc: "Coming soon.",
    tier: "Plus" },

  { id: "transfer",  name: "SentivoTransfer", cat: "Privacy", icon: "⇌",
    desc: "Coming soon.",
    tier: "Ultimate" },

  { id: "dns",       name: "SentivoDNS", cat: "Privacy", icon: "⌖",
    desc: "Inspect DNS resolvers and check response times.",
    tier: "Plus" },

  { id: "hotspot",   name: "SentivoHotspot", cat: "VPN", icon: "⌒",
    desc: "Coming soon.",
    tier: "Ultimate" },

  { id: "drivers",   name: "SentivoDrivers", cat: "System", icon: "⚙",
    desc: "Review installed drivers and signing information.",
    tier: "Ultimate" },

  { id: "defend",    name: "SentivoDefend", cat: "Security", icon: "⌬",
    desc: "Review Windows Defender status.",
    tier: "Standard" }
];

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

SG.scanDefaults = {};
const userDefault = { email: "", plan: "Free", devices: 1, novaTokensUsed: 0, novaTokensLimit: 0 };
SG.user = SG.store.get("user", userDefault);

const vaultDefault = [];
SG.vaultItems = SG.store.get("vaultItems", vaultDefault);

const activityDefault = [];
SG.activity = SG.store.get("activity", activityDefault);

// Convenience: persist any of the named mutable slots after a mutation.
SG.persist = function (key) {
  if (SG[key] != null) SG.store.set(key, SG[key]);
};

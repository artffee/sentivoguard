// SentivoGuard — real-time file watcher daemon.
// Watches Downloads, Desktop, Documents, Temp and AppData/Roaming. New files get the same checks
// as a disk scan, once they have finished being written.

const fs   = require("fs");
const path = require("path");
const os   = require("os");

const { inspectFile, isScript, isProgram } = require("./file-inspector");
const { isWhitelisted } = require("./quarantine");

// ─── Pub/sub event bus ─────────────────────────────────────────────

const subscribers = new Set();
function subscribe(cb) { subscribers.add(cb); return () => subscribers.delete(cb); }
function publish(ev)   { for (const cb of subscribers) { try { cb(ev); } catch {} } }

// ─── Watcher state ─────────────────────────────────────────────────

const state = {
  running: false,
  watchers: [],
  paths:   [],
  recentEvents: [],     // ring buffer (last 200)
  startedAt: null,
  totalEvents: 0,
  totalFindings: 0
};

const MAX_RECENT = 200;

// Wait until a file has been quiet for this long before reading it.
const SETTLE_MS = 1200;
const MAX_PENDING = 2000;
const pending = new Map();      // path → timer
const retries = new Set();      // folders waiting to be watched again
const inspected = new Map();    // path → "size:mtime" already checked

function defaultPaths() {
  const home  = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const roam  = process.env.APPDATA       || path.join(home, "AppData", "Roaming");
  return [
    path.join(home, "Downloads"),
    path.join(home, "Desktop"),
    path.join(home, "Documents"),
    os.tmpdir(),
    path.join(local, "Temp"),
    roam
  ].filter(p => safeExists(p));
}

function safeExists(p) { try { fs.accessSync(p); return true; } catch { return false; } }

function isInteresting(filePath) {
  return isScript(filePath) || isProgram(filePath) ||
    /\.(?:pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|txt|mp3|mp4|avi|mov|zip)$/i.test(filePath);
}

function schedule(full, root, eventType) {
  if (!isInteresting(full)) return;
  if (!pending.has(full) && pending.size >= MAX_PENDING) return;
  clearTimeout(pending.get(full));
  pending.set(full, setTimeout(() => { pending.delete(full); check(full, root, eventType).catch(() => {}); }, SETTLE_MS));
}

async function check(full, root, eventType) {
  let stat;
  try { stat = await fs.promises.lstat(full); } catch { return; }   // already gone
  if (!stat.isFile() || !state.running || isWhitelisted(full)) return;
  const stamp = stat.size + ":" + stat.mtimeMs;
  if (inspected.get(full) === stamp) return;
  if (inspected.size > 5000) inspected.clear();
  inspected.set(full, stamp);
  const { findings } = await inspectFile(full, stat);
  record({ type: "file_event", eventType, path: full, name: path.basename(full), size: stat.size,
    mtime: stat.mtimeMs, watchedRoot: root, findings, ts: Date.now() });
}

function record(ev) {
  state.recentEvents.unshift(ev);
  if (state.recentEvents.length > MAX_RECENT) state.recentEvents.pop();
  state.totalEvents++;
  if (ev.findings && ev.findings.length) state.totalFindings++;
  publish(ev);
}

function watch(root) {
  let w;
  try {
    w = fs.watch(root, { recursive: true }, (eventType, filename) => {
      if (filename) schedule(path.join(root, filename), root, eventType);
    });
  } catch (e) {
    publish({ type: "error", message: "Could not watch " + root + ": " + e.message, ts: Date.now() });
    return;
  }
  // Without a listener, one bad folder would stop the whole service.
  w.on("error", () => {
    // Elsewhere, an unreadable subfolder raises an error but the rest is still watched.
    if (process.platform !== "win32" && safeExists(root)) return;
    try { w.close(); } catch {}
    state.watchers = state.watchers.filter(x => x !== w);
    // Windows ends the watch after an error, so open it again if the folder is still there.
    const retry = setTimeout(() => {
      retries.delete(retry);
      if (safeExists(root)) watch(root);
      state.running = state.watchers.length > 0 || retries.size > 0;
    }, 5000);
    retry.unref();
    retries.add(retry);
  });
  state.watchers.push(w);
}

function start(paths) {
  if (state.running) return state;
  state.paths = (paths && paths.length ? paths : defaultPaths()).slice(0, 8);
  state.startedAt = Date.now();

  for (const p of state.paths) watch(p);

  state.running = state.watchers.length > 0;
  publish({ type: "started", paths: state.paths, ts: Date.now() });
  return state;
}

function stop() {
  for (const w of state.watchers) {
    try { w.close(); } catch {}
  }
  state.watchers = [];
  for (const timer of pending.values()) clearTimeout(timer);
  pending.clear();
  for (const timer of retries) clearTimeout(timer);
  retries.clear();
  state.running = false;
  publish({ type: "stopped", ts: Date.now() });
}

function status() {
  return {
    running:        state.running,
    paths:          state.paths,
    startedAt:      state.startedAt,
    totalEvents:    state.totalEvents,
    totalFindings:  state.totalFindings,
    recentCount:    state.recentEvents.length,
    subscribers:    subscribers.size
  };
}

function recent(limit = 50) {
  return state.recentEvents.slice(0, Math.min(limit, MAX_RECENT));
}

module.exports = {
  start, stop, status, recent,
  subscribe,
  defaultPaths,
  isInteresting
};

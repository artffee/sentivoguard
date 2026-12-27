// Streaming disk scanner.
//   - Async generator yields three event types: "progress", "finding", "complete".
//   - Walks directories breadth-first using fs.promises (non-blocking).
//   - Every file goes through file-inspector.js (content, name and location).
//   - Yields to the event loop every 100 files so the server stays responsive.
//   - Caller can stop iteration any time (e.g. on client disconnect) — the
//     async generator simply isn't pulled again.

const fs   = require("fs");
const fsp  = require("fs").promises;
const path = require("path");
const os   = require("os");

const { inspectFile } = require("./file-inspector");
const { computeVerdict } = require("./scanner-folder");
const { isWhitelisted } = require("./quarantine");

const SKIP_DIR_NAMES = new Set([
  "node_modules", ".git", ".svn", ".hg",
  "venv", ".venv", "__pycache__",
  "dist", "build", "out", ".next",
  ".cache", ".gradle", ".m2", ".cargo", ".rustup",
  "$Recycle.Bin", "$RECYCLE.BIN", "System Volume Information",
  "Windows", "WinSxS", "DriverStore"   // skip OS internals on full-disk scans
]);

// Build the standard preset of "risky" directories on Windows.
function quickScanPaths() {
  const home = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const roam  = process.env.APPDATA       || path.join(home, "AppData", "Roaming");
  const tmp   = os.tmpdir();
  const winRoot = process.env.SystemRoot || "C:\\Windows";

  return [
    path.join(home, "Downloads"),
    path.join(home, "Desktop"),
    path.join(home, "Documents"),
    tmp,
    path.join(local, "Temp"),
    path.join(winRoot, "Temp"),
    roam,
    path.join(home, "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup"),
    path.join(local, "Microsoft", "Windows", "Start Menu", "Programs", "Startup")
  ].filter(p => safeExists(p));
}

function safeExists(p) {
  try { fs.accessSync(p); return true; } catch { return false; }
}

function rel(f, base) {
  try {
    const r = path.relative(base, f);
    return r && !r.startsWith("..") ? r.replace(/\\/g, "/") : f.replace(/\\/g, "/");
  } catch { return f.replace(/\\/g, "/"); }
}

/**
 * Async generator. Yields:
 *   { type: "start", roots, mode }
 *   { type: "progress", filesScanned, currentDir, findings, elapsed }
 *   { type: "finding", ...findingShape }
 *   { type: "complete", verdict, exitCode, stats }
 */
async function* scanDisk(opts = {}) {
  const start = Date.now();
  const { quick = false, target = null, maxFiles = 50_000 } = opts;
  const roots = quick
    ? quickScanPaths()
    : (target ? [path.resolve(target)] : quickScanPaths());

  const findings = [];
  let filesScanned = 0;
  let dirsScanned  = 0;
  let skipped = 0;
  let truncated = 0;
  const visited = new Set();

  yield { type: "start", roots, mode: quick ? "quick" : "custom", maxFiles, ts: start };

  // Track abort signal via a function on opts (so caller can flip it).
  const isAborted = () => !!opts.aborted;

  for (const root of roots) {
    if (isAborted()) break;

    const baseDir = root;
    yield { type: "progress", filesScanned, currentDir: root, findings: findings.length, elapsed: Date.now() - start, root: true };

    // BFS queue
    const queue = [[root, 0]];
    while (queue.length && !isAborted() && filesScanned < maxFiles) {
      const [dir, depth] = queue.shift();
      dirsScanned++;
      let entries;
      try { entries = await fsp.readdir(dir, { withFileTypes: true }); }
      catch { skipped++; continue; }

      for (const e of entries) {
        if (isAborted() || filesScanned >= maxFiles) break;
        if (e.isSymbolicLink()) { skipped++; continue; }
        if (SKIP_DIR_NAMES.has(e.name)) { skipped++; continue; }
        const full = path.join(dir, e.name);

        if (e.isDirectory()) {
          if (depth < 8) queue.push([full, depth + 1]); else skipped++;
          continue;
        }
        if (!e.isFile()) continue;

        // Skip whitelisted paths (set by user via Quarantine view).
        if (isWhitelisted(full)) {
          continue;
        }

        if (visited.has(full)) continue;
        visited.add(full);
        filesScanned++;

        let st;
        try { st = await fsp.stat(full); } catch { skipped++; continue; }

        const result = await inspectFile(full, st);
        if (result.truncated) truncated++;
        if (result.unreadable) skipped++;
        for (const found of result.findings) {
          const f = { ...found, file: rel(full, baseDir) };
          findings.push(f);
          yield { type: "finding", ...f, absolutePath: full, root: baseDir, confidence: "heuristic" };
        }

        // Yield progress every 100 files (and yield to event loop).
        if (filesScanned % 100 === 0) {
          yield { type: "progress",
                  filesScanned, currentDir: dir,
                  findings: findings.length,
                  elapsed: Date.now() - start };
          await new Promise(r => setImmediate(r));
        }
      }
    }
  }

  const verdict = computeVerdict(findings);
  yield {
    type: "complete",
    verdict: isAborted() || filesScanned >= maxFiles ? 'INCOMPLETE' : verdict.label,
    coverage: { limited: true, fileLimitReached: filesScanned >= maxFiles, skipped, truncated,
      note: 'Checks scripts, file names, locations and disguised programs. Programs are not analysed inside. No findings does not prove a file is safe.' },
    exitCode: verdict.exit,
    aborted: isAborted(),
    stats: {
      filesScanned,
      dirsScanned,
      findingsCount: findings.length,
      elapsedMs: Date.now() - start,
      roots
    }
  };
}

module.exports = { scanDisk, quickScanPaths };

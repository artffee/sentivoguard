// Content checks shared by the disk scan, the folder scan and live monitoring.
// Severity here means "how sure are we", because the app offers to quarantine
// every HIGH finding at once:
//   HIGH   – strong evidence on its own (test virus, reverse shell, disguised program)
//   MEDIUM – unusual, worth a look
//   LOW    – normal in many honest programs, shown for information only

const fsp  = require("fs").promises;
const path = require("path");
const { PATTERNS, SHELL_PATTERNS, EXTS, SUSPICIOUS_NAMES, locationRisk } = require("./patterns");
const { lineOf } = require("./walker");

const MAX_BYTES_PER_FILE = 200_000;
const MAX_TEXT_FILE      = 5_000_000;

// The harmless industry test file. Kept in pieces so other antivirus programs
// do not flag this source file.
const TEST_VIRUS = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-", "TEST-FILE!$H+H*"].join("");

const SHELL_NAME = /["'`](?:\/usr)?(?:\/bin\/(?:env\s+)?(?:ba|z|da|k)?sh|cmd(?:\.exe)?|powershell(?:\.exe)?)["'`]/i;

// All conditions must be true for the same file.
const COMBINATIONS = [
  { ext: [".py"], category: "reverse_shell", severity: "HIGH",
    message: "Reverse shell: connects out and hands over a command line (Python)",
    all: [/\bsocket\b/, /\.connect(?:_ex)?\s*\(|create_connection\s*\(/, /os\.dup2\s*\(|subprocess\.\w+\s*\(|pty\.spawn\s*\(/, SHELL_NAME, /os\.dup2\s*\(|\.recv\s*\(|std(?:in|out)\s*=\s*\w*s(?:ock)?\b/] },
  { ext: [".js", ".mjs", ".cjs", ".ts"], category: "reverse_shell", severity: "HIGH",
    message: "Reverse shell: pipes a network connection into a command line (JavaScript)",
    all: [/require\s*\(\s*['"](?:node:)?net['"]\s*\)|from\s+['"](?:node:)?net['"]/, /\.(?:connect|createConnection)\s*\(/, /\bspawn\s*\(|\bexec\s*\(/, SHELL_NAME, /\.pipe\s*\(\s*\w+\.stdin|stdin\.write\s*\(/] },
  { ext: [".ps1", ".psm1", ".bat", ".cmd"], category: "reverse_shell", severity: "HIGH",
    message: "Reverse shell: runs commands received over the network (PowerShell)",
    all: [/Net\.Sockets\.TcpClient/i, /GetStream\s*\(/i, /\biex\b|Invoke-Expression/i] },
  { ext: [".ps1", ".psm1", ".bat", ".cmd", ".vbs", ".hta"], category: "download_and_run", severity: "HIGH",
    message: "Downloads code from the internet and runs it immediately",
    all: [/DownloadString\s*\(|DownloadData\s*\(|\b(?:Invoke-WebRequest|Invoke-RestMethod|iwr|irm)\b/i,
          /(?:^|[\s;|&({"'])(?:iex|Invoke-Expression)\b/im, /https?:\/\/|DownloadString|DownloadData/i] },
  { ext: [".ps1", ".psm1", ".bat", ".cmd", ".vbs"], category: "download_and_run", severity: "MEDIUM",
    message: "Downloads a program and starts it",
    all: [/DownloadFile\s*\(|-OutFile\b|Start-BitsTransfer|\bcurl(?:\.exe)?\s[^\n]*\s-o\b|ADODB\.Stream/i,
          /Start-Process|Invoke-Item|\.Run\s*[("]|^\s*start\s+/im, /\.(?:exe|scr|msi|dll|bat|ps1)\b/i] },
  { ext: null, category: "credential_theft", severity: "HIGH",
    message: "Reads and decrypts passwords saved in the browser",
    all: [/Login Data/, /CryptUnprotectData|Local State|os_crypt|encrypted_key/i, /password_value/i] }
];

const SINGLE = [
  { ext: null, category: "reverse_shell", severity: "HIGH", message: "Reverse shell: sends a command line to another computer",
    rx: /(?:ba|z|da)?sh\s+-i\s*(?:>&|&>|<|\|)[^\n]{0,40}\/dev\/(?:tcp|udp)\/|\bnc(?:at)?(?:\.exe)?\s[^\n]{0,80}-e\s+(?:\/bin\/\w*sh|cmd(?:\.exe)?|powershell)/i },
  { ext: null, category: "ransomware", severity: "HIGH", message: "Deletes Windows backup copies, as ransomware does",
    rx: /vssadmin(?:\.exe)?\s+delete\s+shadows|wmic(?:\.exe)?\s+shadowcopy\s+delete|wbadmin(?:\.exe)?\s+delete\s+catalog/i },
  { ext: [".py"], category: "obfuscation", severity: "HIGH", message: "Hidden Python code: decodes or downloads code and runs it",
    rx: /\bexec\s*\(\s*(?:compile\s*\(\s*)?(?:(?:__import__\s*\(\s*['"](?:base64|zlib|marshal|codecs)['"]\s*\)|base64|zlib|marshal|codecs)\s*\.|(?:urllib\.request\.|requests\.)\w+\s*\()/ },
  { ext: [".ps1", ".psm1", ".bat", ".cmd", ".vbs"], category: "obfuscation", severity: "HIGH", message: "Hidden PowerShell code: decodes text and runs it",
    rx: /(?:\biex\b|Invoke-Expression)[^\n]{0,120}FromBase64String/i }
];

// Everyday techniques in honest software. Without this, a scan of any app or
// project folder would offer to quarantine hundreds of good files.
const EVERYDAY = [
  [/^eval\(\) —|^new Function\(\)|^Spawns a child process|^Dynamic require|^Reflective constructor/, "LOW"],
  [/^Reads sensitive environment|^Reads browser cookies|^Very long base64|^Long sequence of hex|^Outbound HTTP to a raw IP/, "LOW"],
  [/^Modifies cron|^Writes to XDG|^PowerShell execution-policy|^VBS object creation|^Hard-codes ransomware|^VBS launches/, "LOW"],
  [/^Posts to a Discord|^Posts to Telegram|^Connection to suspicious TLD|^Encoded payload sent|^Reads stored credentials/, "MEDIUM"],
  [/^Creates a scheduled task|^Writes a registry Run|^Registry persistence|^Recursive walk|^PowerShell downloads an executable|^Ransom note/, "MEDIUM"],
  [/^References a known browser cryptominer|^References xmrig|^eval\(Buffer/, "MEDIUM"]
];

function snippet(s) { return s.replace(/\s+/g, " ").trim().slice(0, 100); }
function extOf(name) { return path.extname(name).toLowerCase(); }
function isScript(name) { return EXTS.disk_text.includes(extOf(name)); }
function isProgram(name) { return EXTS.disk_binary.includes(extOf(name)); }

function strongFindings(content, name) {
  const ext = extOf(name);
  const applies = rule => !rule.ext || rule.ext.includes(ext);
  const out = [];
  for (const rule of COMBINATIONS) {
    if (!applies(rule)) continue;
    const hits = rule.all.map(rx => content.match(rx));
    if (hits.every(Boolean)) out.push({ severity: rule.severity, category: rule.category, message: rule.message,
      line: lineOf(content, hits[1].index), match: snippet(hits[1][0]) });
  }
  for (const rule of SINGLE) {
    const hit = applies(rule) && content.match(rule.rx);
    if (hit) out.push({ severity: rule.severity, category: rule.category, message: rule.message,
      line: lineOf(content, hit.index), match: snippet(hit[0]) });
  }
  return out;
}

// One entry per rule, and at most one informational entry per file.
function scriptFindings(content, name) {
  const out = strongFindings(content, name);
  let info = null;
  for (const [category, items] of [...Object.entries(PATTERNS), ...Object.entries(SHELL_PATTERNS)]) {
    for (const rule of items) {
      rule.regex.lastIndex = 0;
      const hit = rule.regex.exec(content);
      rule.regex.lastIndex = 0;
      if (!hit) continue;
      const everyday = EVERYDAY.find(([rx]) => rx.test(rule.message));
      const finding = { severity: everyday ? everyday[1] : rule.severity, category, message: rule.message,
        line: lineOf(content, hit.index), match: snippet(hit[0]) };
      if (finding.severity === "LOW") info = info || finding; else out.push(finding);
    }
  }
  if (info && !out.length) out.push(info);
  return out;
}

function nameAndPlaceFindings(file, size) {
  const base = path.basename(file), out = [];
  const add = (severity, category, message, match = base) => out.push({ severity, category, message, line: 0, match });
  const named = SUSPICIOUS_NAMES.find(rule => rule.rx.test(base));
  if (named) add(named.severity, "suspicious_name", named.message);
  const place = locationRisk(file);
  if (place) add(place.severity, "suspicious_location", place.message);
  if (size > 0 && size < 256 && /\.(exe|dll|scr)$/i.test(base)) add("LOW", "anomalous_size", "Unusually small program file", size + " bytes");
  return out;
}

const DOCUMENT = /\.(?:pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|bmp|webp|txt|csv|mp3|mp4|avi|mov)$/i;

async function firstBytes(file, count) {
  const handle = await fsp.open(file, "r");
  try {
    const buffer = Buffer.alloc(count);
    const { bytesRead } = await handle.read(buffer, 0, count, 0);
    return buffer.subarray(0, bytesRead);
  } finally { await handle.close(); }
}

// Is this really a Windows program? Checks both signatures, not just "MZ".
async function isWindowsProgram(file) {
  const head = await firstBytes(file, 4096);
  if (head.length < 64 || head.toString("latin1", 0, 2) !== "MZ") return false;
  const at = head.readUInt32LE(60);
  return at + 4 <= head.length && head.toString("latin1", at, at + 4) === "PE\0\0";
}

// Returns { findings, truncated, unreadable }.
async function inspectFile(file, stat) {
  const name = path.basename(file), findings = [];
  let truncated = false, unreadable = false;
  try {
    if (stat.size >= TEST_VIRUS.length && stat.size <= 1024 &&
        (await firstBytes(file, 1024)).toString("latin1").trimStart().startsWith(TEST_VIRUS)) {
      findings.push({ severity: "HIGH", category: "test_virus", line: 1, match: "EICAR test file",
        message: "EICAR antivirus test file (harmless, used to check that a scanner works)" });
    }
    if (isScript(name) && stat.size > 0) {
      if (stat.size <= MAX_TEXT_FILE) {
        const raw = await fsp.readFile(file);
        const utf16 = raw[0] === 0xff && raw[1] === 0xfe;      // common for PowerShell files
        truncated = raw.length > MAX_BYTES_PER_FILE * (utf16 ? 2 : 1);
        findings.push(...scriptFindings(raw.toString(utf16 ? "utf16le" : "utf8").slice(0, MAX_BYTES_PER_FILE), name));
      } else truncated = true;
    } else if (DOCUMENT.test(name) && stat.size >= 64 && await isWindowsProgram(file)) {
      findings.push({ severity: "HIGH", category: "disguised_program", line: 0, match: name,
        message: "A Windows program disguised as a document, picture or video" });
    }
  } catch { unreadable = true; }
  findings.push(...nameAndPlaceFindings(file, stat.size));
  return { findings, truncated, unreadable };
}

module.exports = { inspectFile, strongFindings, scriptFindings, isScript, isProgram, TEST_VIRUS };

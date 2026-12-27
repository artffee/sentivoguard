// Read-only views of Windows settings, each backed by /api/tool/<id>.

// Helpers used by the real-fetch handlers below
function fmtBool(v)    { return v === true ? "On" : v === false ? "Off" : "—"; }
function fmtBytes(b) {
  if (b == null) return "—";
  if (b >= 1024 * 1024) return (b / 1024 / 1024).toFixed(2) + " MB";
  if (b >= 1024)        return (b / 1024).toFixed(0) + " KB";
  return b + " B";
}
function fmtDate(s) {
  if (!s || s === "—") return "—";
  const d = new Date(s);
  return isFinite(d) ? d.toLocaleDateString() : "—";
}

const placeholders = [
  { id: "block",    title: "Hosts file",    sub: "Addresses blocked or redirected on this PC", icon: "⊘",
    realFetch: async () => {
      const r = await SG.backend.toolBlock();
      if (!r.ok) throw r;
      return [
        ["Hosts file size",   fmtBytes(r.sizeBytes)],
        ["Active mappings",   String(r.activeMappings)],
        ["Blocked entries",   String(r.blockedHosts)],
        ["Sample blocks",     (r.samples || []).slice(0, 3).join(", ") || "(none)"]
      ];
    },
    desc: "Shows whether your hosts file blocks or redirects addresses. Malware sometimes adds entries here." },

  { id: "wall",     title: "Windows Firewall",     sub: "Is the firewall on?", icon: "▤",
    realFetch: async () => {
      const r = await SG.backend.toolWall();
      if (!r.ok) throw r;
      const enabledProfiles = (r.profiles || []).filter(p => p.Enabled).map(p => p.Name).join(", ");
      return [
        ["Enabled profiles", enabledProfiles || "(none)"],
        ["Active rules",     String(r.rulesEnabled || 0)],
        ["Inbound rules",    String(r.inboundRules || 0)],
        ["Blocking rules",   String(r.blockingRules || 0)]
      ];
    },
    desc: "All three profiles should be on." },

  { id: "defend",   title: "Windows Defender",   sub: "Is your antivirus on and up to date?", icon: "⌬",
    realFetch: async () => {
      const r = await SG.backend.toolDefend();
      if (!r.ok) throw r;
      // PowerShell sends one exclusion as text, several as a list, and none as empty.
      const all = [r.ExclusionPaths, r.ExclusionExtensions, r.ExclusionProcesses].flat().filter(x => typeof x === "string" && x);
      const exclusions = all.some(x => /administrator/i.test(x)) ? "Only visible to administrators" : all.length;
      return [
        ["Real-time protection", fmtBool(r.RealTimeProtectionEnabled)],
        ["Antivirus definitions", r.AntivirusSignatureVersion || "—"],
        ["Last quick scan",      fmtDate(r.QuickScanEndTime)],
        ["Active exclusions",    String(exclusions)]
      ];
    },
    desc: "Real-time protection should be on. Exclusions are places Defender does not check, so there should be few." },

  { id: "dns",      title: "DNS",      sub: "Which servers look up addresses for you", icon: "⌖",
    realFetch: async () => {
      const r = await SG.backend.toolDns();
      if (!r.ok) throw r;
      const resolvers = (r.interfaces || [])
        .flatMap(i => i.servers || [])
        .filter((v, i, a) => a.indexOf(v) === i)
        .slice(0, 3)
        .join(", ") || "(none)";
      const probe = (name) => {
        const p = (r.dohProbes || []).find(x => x.name && x.name.startsWith(name));
        return p ? (p.ok ? p.latencyMs + " ms" : "unreachable") : "—";
      };
      return [
        ["Active DNS resolvers", resolvers],
        ["Cloudflare DoH",       probe("Cloudflare")],
        ["Google DoH",           probe("Google")]
      ];
    },
    desc: "Shows your DNS servers, and how fast two well-known encrypted services answer from here." },

  { id: "drivers",  title: "Drivers",  sub: "Installed drivers and unsigned ones", icon: "⚙",
    realFetch: async () => {
      const r = await SG.backend.toolDrivers();
      if (!r.ok) throw r;
      const total    = r.total || 0;
      const unsigned = r.unsigned || 0;
      return [
        ["Total drivers",  String(total)],
        ["Unsigned",       String(unsigned)],
        ["Signed",         String(total - unsigned)],
        ["Checked",        new Date().toLocaleTimeString()]
      ];
    },
    desc: "Unsigned drivers are not always harmful, but check that you know them." }
];

placeholders.forEach(p => {
  SG.router.register(p.id, function (view) {
    const el = SG.el;
    const status = el("p", { class: "muted", role: "status", style: "white-space:pre-line" }, "");
    const grid = el("div", { class: "tool-grid-3" });
    const refresh = el("button", { class: "btn btn-ghost", onclick: load }, "Refresh");
    const open = p.id !== "block" && window.sentivo?.openWindowsScreen && window.sentivo.platform === "win32"
      ? el("button", { class: "btn btn-primary", onclick: async () => {
          if (!await window.sentivo.openWindowsScreen(p.id)) alert("Windows could not open that screen.");
        } }, "Open in Windows") : null;

    view.append(
      el("div", { class: "card", style: "margin-bottom:14px" },
        el("div", { class: "between" },
          el("p", { style: "margin:0;max-width:60ch" }, p.desc),
          el("div", { class: "row", style: "gap:8px" }, refresh, open))),
      status, grid);
    load();

    async function load() {
      refresh.disabled = true;
      status.textContent = "Asking Windows…";
      try {
        const live = await p.realFetch();
        if (!grid.isConnected) return;
        grid.replaceChildren(...live.map(([k, v]) => el("div", { class: "card" },
          el("div", { class: "qs-card-label" }, k),
          el("div", { class: "qs-card-value", style: "font-size:18px;margin-top:4px;overflow-wrap:anywhere" }, v))));
        status.textContent = "";
      } catch (e) {
        grid.replaceChildren();
        status.textContent = SG.explain(e instanceof Error ? { error: "no_backend" } : e);
      }
      refresh.disabled = false;
    }
  }, { title: p.title, sub: p.sub });
});

// Nova route — opens the floating panel and shows hint view
SG.router.register("nova", function (view) {
  const el = SG.el, ready = SG.api.getMode() === "electron";
  if (ready) setTimeout(() => SG.nova.open(), 50);
  view.append(el("div", { class: "placeholder" },
    el("div", { class: "placeholder-icon" }, "★"),
    el("h3", {}, ready ? "Nova is ready" : "Nova needs an API key"),
    el("p", {}, ready
      ? "Paste a scan finding and ask what it means. What you type is sent to Anthropic and billed to your own API account."
      : "Nova explains scan findings in plain language. It uses your own Anthropic API key, which Anthropic bills separately. The rest of SentivoGuard works without it."),
    el("button", { class: "btn btn-primary", onclick: () => ready ? SG.nova.open() : SG.router.go("settings") }, ready ? "Open Nova" : "Add a key in Settings")));
}, { title: "Nova", sub: "Optional help from AI, with your own key" });

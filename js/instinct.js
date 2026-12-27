// Package check: one thing at a time, chosen by the user.
SG.router.register("instinct", function (view) {
  const el = SG.el;
  const kinds = [
    { id: "folder", name: "Folder",            hint: "Any folder with scripts or code", scan: "scanFolder",    pick: "folder", files: true },
    { id: "npm",    name: "npm package",       hint: "Folder that contains package.json", scan: "scanNpm",     pick: "folder", files: true },
    { id: "pip",    name: "Python package",    hint: "Unpacked Python package folder", scan: "scanPip",        pick: "folder", files: true },
    { id: "gem",    name: "Ruby gem",          hint: "Unpacked gem folder", scan: "scanGem",                   pick: "folder", files: true },
    { id: "github", name: "GitHub repository", hint: "https://github.com/owner/project (needs Git)", scan: "scanGithub" },
    { id: "ext",    name: "Browser extension", hint: ".crx, .xpi or .zip file", scan: "scanExtension",         pick: "extension" },
    { id: "docker", name: "Docker image",      hint: "Image name, such as node:22-alpine (needs Docker)", scan: "scanDocker" }
  ];
  const labels = { CLEAN: ["v-clean", "Nothing suspicious found"], CAUTION: ["v-caution", "Worth a look"], SUSPICIOUS: ["v-suspicious", "Suspicious code found"] };

  let kind = kinds[0], busy = false;
  const select = el("select", { class: "field-control", "aria-label": "What to check", onchange: e => { kind = kinds.find(k => k.id === e.target.value); choose(); } },
    ...kinds.map(k => el("option", { value: k.id }, k.name)));
  const input = el("input", { type: "text", class: "field-control", "aria-label": "Location", style: "flex:1;min-width:260px" });
  input.addEventListener("keydown", e => { if (e.key === "Enter") run(); });
  const browse = el("button", { class: "btn btn-ghost", onclick: async () => {
    const chosen = await window.sentivo.pickPath(kind.pick);
    if (chosen) input.value = chosen;
  } }, "Browse…");
  const go = el("button", { class: "btn btn-primary", onclick: () => run() }, "Check");
  const results = el("div", { "aria-live": "polite" });

  view.append(
    el("div", { class: "card", style: "margin-bottom:16px" },
      el("h3", { style: "margin:0 0 6px" }, "Check code before you use it"),
      el("p", { class: "muted", style: "margin:0 0 14px" }, "Looks for password theft, hidden code, reverse shells, miners and risky install scripts. Many honest packages use some of these techniques, so read each finding before deciding."),
      el("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, select, input, browse, go)),
    results);
  choose();

  function choose() {
    input.value = "";
    input.placeholder = kind.hint;
    browse.style.display = kind.pick && window.sentivo?.pickPath ? "" : "none";
    results.replaceChildren();
  }
  function note(text) { results.replaceChildren(el("div", { class: "card" }, text)); }

  async function run() {
    const target = input.value.trim().replace(/^"|"$/g, "");
    if (busy) return;
    if (!target) return note("Choose something to check first.");
    const current = kind;
    busy = true; go.disabled = select.disabled = true;
    note("Checking…");
    let r;
    try { r = await SG.backend[current.scan](target); }
    catch (e) { r = { ok: false, error: "no_backend" }; }
    busy = false; go.disabled = select.disabled = false;
    if (!results.isConnected) return;
    if (!r.ok) return note(SG.explain(r));
    show(r, current);
    SG.activity_log.log(r.verdict === "CLEAN" ? "ok" : "warn", "•", "Package check · " + current.name + " · " + (labels[r.verdict] || [0, r.verdict])[1]);
  }

  function show(r, current) {
    const [cls, text] = labels[r.verdict] || ["v-caution", r.verdict];
    const order = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    const found = [...r.findings].sort((a, b) => order[a.severity] - order[b.severity]);
    results.replaceChildren(
      el("div", { class: "between", style: "margin-bottom:12px" },
        el("span", { class: "verdict " + cls }, text),
        el("span", { class: "muted" }, (r.package ? r.package.name + " " + (r.package.version || "") + " · " : "") +
          (r.stats?.filesScanned != null ? r.stats.filesScanned + " files · " : "") + found.length + (found.length === 1 ? " finding" : " findings"))),
      el("div", { class: "findings" }, ...found.slice(0, 100).map(f => row(f, r, current))));
    if (found.length > 100) results.append(el("p", { class: "muted" }, "Showing the 100 most serious of " + found.length + " findings."));
  }

  function row(f, r, current) {
    const where = f.file || "";
    const place = el("span", { class: "finding-loc" }, where + (f.line ? ":" + f.line : ""));
    let action = null;
    if (current.files && r.target && where) {
      const full = f.absolutePath || r.target.replace(/[\\/]+$/, "") + "/" + where;
      action = el("button", { class: "btn btn-sm btn-ghost", onclick: async () => {
        if (!confirm("Move this file to quarantine?\n\n" + full + "\n\nYou can put it back at any time.")) return;
        const q = await SG.backend.quarantine(full, f.severity + " · " + f.message, f);
        if (!q.ok) return alert(SG.explain(q));
        action.replaceWith(el("span", { class: "tag tag-warn" }, "IN QUARANTINE"));
      } }, "Quarantine");
    }
    return el("div", { class: "finding" },
      el("div", { class: "finding-sev sev-" + f.severity.toLowerCase() }, f.severity),
      el("div", { class: "finding-msg" }, el("b", {}, f.message), f.match ? el("div", { class: "mono tiny muted", style: "overflow-wrap:anywhere" }, f.match) : null),
      el("div", { class: "row", style: "gap:8px" }, place, action));
  }
}, { title: "Package check", sub: "Folders, packages, repositories and extensions" });

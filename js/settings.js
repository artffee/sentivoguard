// Settings view — Anthropic API key, plan, danger zone

SG.router.register("settings", function (view) {
  const el = SG.el;

  const mode    = SG.api.getMode();
  const hasKey  = !!SG.api.getKey();
  const masked  = hasKey ? maskKey(SG.api.getKey()) : "";

  const modeLabel =
    mode === "electron" ? "Ready" :
    mode === "browser"  ? "Unavailable in browser" :
                          "Not configured";
  const modeTag =
    mode === "electron" ? "tag-ok" :
    mode === "browser"  ? "tag-plus" : "tag-warn";

  // ── Nova / API key card ──
  const apiCard = el("div", { class: "card" },
    el("div", { class: "between", style: "margin-bottom: 14px;" },
      el("div", {},
        el("h4", { class: "card-title" }, "Nova AI (optional)"),
        el("p", { class: "card-sub" },
          "Paste your Anthropic API key to enable real Nova responses. " +
          "Saved using OS encryption in the desktop app. Provider usage is billed to your Anthropic account.")
      ),
      el("span", { class: "tag " + modeTag }, modeLabel)
    ),

    el("div", { class: "field" },
      el("span", { class: "field-label" }, "API key"),
      el("div", { class: "field-value", id: "apikey-row" },
        hasKey
          ? el("span", { class: "mono" }, masked)
          : el("span", { class: "muted" }, "(not set)"),
        el("div", { class: "row" },
          hasKey
            ? el("button", {
                class: "btn btn-sm btn-danger",
                onclick: clearKey
              }, "Remove")
            : null,
          el("button", {
            class: "btn btn-sm btn-ghost",
            onclick: showEditor
          }, hasKey ? "Replace" : "Set key")
        )
      ),
      el("div", { id: "apikey-editor", class: "hidden", style: "margin-top: 10px;" },
        el("div", { class: "row", style: "gap: 8px;" },
          inputEl({
            id: "apikey-input",
            type: "password",
            placeholder: "sk-ant-api03-…",
            style: "flex: 1; background: var(--bg-3); border: 1px solid var(--bg-4); color: var(--fg-0); padding: 8px 12px; border-radius: 6px; font-family: var(--font-mono); font-size: 12.5px;"
          }),
          el("button", { class: "btn btn-primary", onclick: saveKey }, "Save"),
          el("button", { class: "btn btn-ghost", onclick: hideEditor }, "Cancel")
        ),
        el("div", { class: "tiny muted", style: "margin-top: 6px;" },
          "Get a key at console.anthropic.com → API keys. " +
          "Nova is available in the desktop app through its secure main process."
        )
      )
    ),

    el("div", { class: "tool-grid-3", style: "margin-top: 18px;" },
      stat("Tokens used (lifetime)", (SG.user.novaTokensUsed || 0).toLocaleString()),
      stat("API billing", "Your provider account"),
      stat("Conversation history",   (SG.store.get("novaHistory", []).length) + " messages")
    )
  );

  // ── VirusTotal API key card ──
  const vtCard = el("div", { class: "card", style: "margin-top: 14px;" },
    el("div", { class: "between", style: "margin-bottom: 14px;" },
      el("div", {},
        el("h4", { class: "card-title" }, "VirusTotal (optional)"),
        el("p", { class: "card-sub" },
          "Look up file hashes against 70+ commercial AV engines. " +
          "Free tier: 4 requests/minute, 500/day. Sign up at virustotal.com/gui/join-us.")
      ),
      el("span", { class: "tag", id: "vt-status" }, "loading…")
    ),

    el("div", { class: "field" },
      el("span", { class: "field-label" }, "API key"),
      el("div", { class: "field-value", id: "vt-row" },
        el("span", { class: "muted" }, "(loading)"),
        el("div", { class: "row" },
          el("button", { class: "btn btn-sm btn-ghost", onclick: showVtEditor }, "Set / Replace"),
          el("button", { class: "btn btn-sm btn-danger", onclick: clearVtKey }, "Remove")
        )
      ),
      el("div", { id: "vt-editor", class: "hidden", style: "margin-top: 10px;" },
        el("div", { class: "row", style: "gap: 8px;" },
          inputEl({
            id: "vt-input",
            type: "password",
            placeholder: "VirusTotal API key (64 hex chars)",
            style: "flex: 1; background: var(--bg-3); border: 1px solid var(--bg-4); color: var(--fg-0); padding: 8px 12px; border-radius: 6px; font-family: var(--font-mono); font-size: 12.5px;"
          }),
          el("button", { class: "btn btn-primary", onclick: saveVtKey }, "Save"),
          el("button", { class: "btn btn-ghost",   onclick: hideVtEditor }, "Cancel")
        )
      )
    )
  );

  // Pull current VT status from backend if available
  if (SG.backend && SG.backend.isReal()) {
    SG.backend.vtStatus().then(r => {
      const row = document.getElementById("vt-row");
      const tag = document.getElementById("vt-status");
      if (!row || !tag) return;
      if (r.ok && r.configured) {
        row.firstChild.textContent = "Key saved on this computer";
        tag.className = "tag tag-ok";
        tag.textContent = "READY · " + r.rate.day.used + "/" + r.rate.day.limit + " today";
      } else {
        row.firstChild.textContent = "Not set. Scans work without it.";
        tag.className = "tag tag-warn";
        tag.textContent = "OPTIONAL";
      }
    });
  } else {
    setTimeout(() => {
      const tag = document.getElementById("vt-status");
      if (tag) {
        tag.className = "tag tag-warn";
        tag.textContent = "BACKEND OFFLINE";
      }
    }, 50);
  }

  function showVtEditor() {
    document.getElementById("vt-editor").classList.remove("hidden");
    document.getElementById("vt-input").focus();
  }
  function hideVtEditor() {
    document.getElementById("vt-editor").classList.add("hidden");
  }
  async function saveVtKey() {
    const v = document.getElementById("vt-input").value.trim();
    if (!v) return;
    if (!/^[a-f0-9]{64}$/i.test(v)) {
      if (!confirm("That doesn't look like a VirusTotal key (expected 64 hex chars). Save anyway?")) return;
    }
    const r = await SG.backend.vtSetKey(v);
    if (!r.ok) { alert("Failed: " + (r.error || "unknown")); return; }
    SG.activity_log.log("ok", "✓", "<b>VirusTotal</b> · API key configured");
    SG.router.go("settings");
  }
  async function clearVtKey() {
    if (!confirm("Remove the VirusTotal API key?")) return;
    await SG.backend.vtClearKey();
    SG.activity_log.log("info", "↓", "<b>VirusTotal</b> · API key removed");
    SG.router.go("settings");
  }

  const accountCard = el('div', {class:'card'},
    el('h4', {class:'card-title'}, 'Free beta'),
    el('p', {}, 'Every feature is free during the beta. Nova is optional and uses your own Anthropic API key, which Anthropic bills separately.'),
    settingRow('App version', SG.backend.state.version || window.sentivo?.appVersion || 'Unavailable'));

  const monitorCard = el("div", { class: "card", style: "margin-bottom: 14px;" },
    el("div", { class: "between" },
      el("div", {},
        el("h4", { class: "card-title" }, "Watch new files"),
        el("p", { class: "card-sub" }, "Checks files as they arrive in Downloads, Desktop, Documents and Temp, and alerts you to dangerous ones. " +
          "It works while SentivoGuard is running, also from the tray.")),
      SG.monitorSwitch()));

  // ── Danger zone ──
  const dangerCard = el("div", { class: "card", style: "margin-top: 14px; border-color: rgba(230,57,70,0.25);" },
    el("h4", { class: "card-title", style: "color: var(--danger);" }, "Danger zone"),
    el("p", { class: "card-sub" },
      "These actions delete data SentivoGuard keeps on this computer. Resetting everything also deletes your password vault."),

    el("div", { style: "display:flex; gap:8px; margin-top: 8px; flex-wrap: wrap;" },
      el("button", {
        class: "btn btn-danger btn-sm",
        onclick: () => confirmReset("novaHistory", "Clear Nova history")
      }, "Clear Nova history"),
      el("button", {
        class: "btn btn-danger btn-sm",
        onclick: () => confirmReset("activity", "Clear activity feed")
      }, "Clear activity feed"),
      el("button", {
        class: "btn btn-danger btn-sm",
        onclick: () => confirmFull()
      }, "Reset everything")
    )
  );

  view.append(monitorCard, vtCard, apiCard, accountCard, dangerCard);
  apiCard.style.marginTop = accountCard.style.marginTop = "14px";

  // ── helpers ──
  function inputEl(attrs) {
    const i = document.createElement("input");
    for (const k in attrs) {
      if (k === "style") i.setAttribute("style", attrs[k]);
      else i[k] = attrs[k];
    }
    return i;
  }
  function showEditor() {
    document.getElementById("apikey-editor").classList.remove("hidden");
    document.getElementById("apikey-input").focus();
  }
  function hideEditor() {
    document.getElementById("apikey-editor").classList.add("hidden");
  }
  async function saveKey() {
    const v = document.getElementById("apikey-input").value.trim();
    if (!v) return;
    if (!v.startsWith("sk-ant-")) {
      if (!confirm("That doesn't look like an Anthropic key (expected prefix sk-ant-…). Save anyway?")) return;
    }
    try { await SG.api.setKey(v); } catch (e) { alert(e.message); return; }
    SG.nova.refreshMode();
    SG.activity_log.log("ok", "✓", "<b>Settings</b> · Anthropic API key configured");
    SG.router.go("settings");
  }
  async function clearKey() {
    if (!confirm("Remove the saved API key? Nova will be unavailable.")) return;
    await SG.api.clearKey();
    SG.nova.refreshMode();
    SG.activity_log.log("info", "↓", "<b>Settings</b> · Anthropic API key removed");
    SG.router.go("settings");
  }
  function confirmReset(key, label) {
    if (!confirm(label + "? This cannot be undone.")) return;
    SG.store.del(key);
    if (key === "novaHistory" && SG.nova) SG.nova.reset();
    if (key === "activity") {
      SG.activity = [];
      document.dispatchEvent(new CustomEvent("sg:activity"));
    }
    SG.router.go("settings");
  }
  function confirmFull() {
    if (!confirm("Wipe ALL local SentivoGuard state — vault, Nova history, settings? This cannot be undone.")) return;
    SG.store.reset();
    location.hash = "";
    location.reload();
  }
  function settingRow(label, value) {
    return el("div", {
      class: "between",
      style: "padding: 10px 0; border-bottom: 1px solid var(--bg-4);"
    },
      el("div", { style: "font-size: 12.5px;" }, label),
      el("div", { class: "mono", style: "font-size: 12.5px; color: var(--fg-1);" }, value)
    );
  }
  function stat(label, value) {
    return el("div", { class: "card", style: "padding: 14px;" },
      el("div", { class: "qs-card-label" }, label),
      el("div", { class: "qs-card-value", style: "font-size: 18px; margin-top: 4px;" }, value)
    );
  }
  function maskKey(k) {
    if (k.length <= 10) return k;
    return k.slice(0, 10) + "…" + k.slice(-4);
  }
}, { title: "Settings", sub: "Monitoring, optional services and local data" });

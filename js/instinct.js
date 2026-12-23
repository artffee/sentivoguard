// Do not replay sample results when the local service is unavailable.
SG.router.register("instinct", function (view) {
  const el = SG.el;
  const REAL_IDS = new Set(SG.scanners.map(s => s.id));
  const realBadge = el("span", { class: "tag" }, SG.backend.isReal() ? "Service online" : "Service offline");
  const summary = el("div", { class: "card", style: "margin-bottom: 16px;" },
    el("div", { class: "between" },
      el("div", {},
        el("div", { class: "caps muted" }, "Instinct v2 · Security Engine"),
        el("h3", { style: "margin: 4px 0 6px; font-size: 18px;" },
          "Package and folder checks"),
        el("div", { class: "muted", style: "font-size: 12.5px;" },
          "Enter a target before running a check. Remote package checks may use the network.")
      ),
      el("div", { class: "row" },
        realBadge,
        el("button", {
          class: "btn btn-primary",
          onclick: () => runAll()
        }, "▶ Scan entered targets")
      )
    )
  );

  const scannerGrid = el("div", { class: "scanner-grid" },
    ...SG.scanners.map(s => scannerCard(s))
  );

  // Terminal output
  const terminalWrap = el("div", { class: "card", style: "padding: 0;" },
    el("div", {
      class: "between",
      style: "padding: 12px 16px; border-bottom: 1px solid var(--bg-4);"
    },
      el("div", { class: "row" },
        el("span", { class: "caps muted" }, "Live Output"),
        el("span", { id: "scan-target", class: "mono tiny muted" }, "")
      ),
      el("div", { id: "scan-verdict-slot" })
    ),
    el("div", { class: "terminal", id: "terminal" },
      el("div", { class: "terminal-line t-dim" },
        "[•] Instinct v2 · Ready · Pick a scanner. " +
        (SG.backend.isReal() ? "Real backend online." : "Service offline."))
    )
  );

  // Findings panel — populated dynamically after each scan.
  const findingsWrap = el("div", {},
    el("div", { class: "section-head" },
      el("h3", {}, "Recent findings · Quarantine"),
      el("button", { class: "btn btn-ghost", onclick: () => SG.router.go("quarantine") }, "View quarantine")
    ),
    el("div", { class: "findings", id: "findings" },
      el("div", {
        class: "muted",
        style: "padding: 16px; text-align: center; font-size: 12px;"
      }, "Run a scan to see findings here.")
    )
  );

  view.append(summary, scannerGrid, terminalWrap, findingsWrap);

  // ── helpers ───────────────────────────────────────────────────────
  function dispatchScan(id, target) {
    switch (id) {
      case "npm":    return SG.backend.scanNpm(target);
      case "folder": return SG.backend.scanFolder(target);
      case "pip":    return SG.backend.scanPip(target);
      case "gem":    return SG.backend.scanGem(target);
      case "github": return SG.backend.scanGithub(target);
      case "docker": return SG.backend.scanDocker(target);
      case "ext":    return SG.backend.scanExtension(target);
      default:       return Promise.resolve({ ok: false, error: "unknown_scanner" });
    }
  }

  function scannerCard(s) {
    const isReal = SG.backend.isReal() && REAL_IDS.has(s.id);
    return el("div", { class: "scanner-card" },
      el("div", { class: "scanner-head" },
        el("div", {},
          el("h4", { class: "scanner-name" }, s.name,
            isReal ? el("span", { class: "tag tag-ok",
              style: "margin-left: 8px; font-size: 9px; padding: 1px 6px;" }, "REAL") : null),
          el("div", { class: "scanner-mod" }, s.module)
        ),
        el("button", {
          class: "btn btn-ghost btn-sm",
          onclick: () => runScanner(s)
        }, "▶ Run")
      ),
      el("div", { class: "scanner-desc" }, s.desc),
      el("div", { class: "scanner-input" },
        el("input", {
          type: "text",
          id: "input-" + s.id,
          placeholder: "Enter target"
        })
      )
    );
  }

  function runScanner(s) {
    const target = document.getElementById("input-" + s.id).value.trim();
    if (!target) return alert("Enter a target first.");
    document.getElementById("scan-target").textContent = "$ instinct " + s.id + " " + target;

    if (SG.backend.isReal() && REAL_IDS.has(s.id)) {
      runReal(s, target);
    } else {
      alert("Local service unavailable. No scan ran.");
    }
  }

  function runAll() {
    document.getElementById("scan-target").textContent = "$ instinct scan-all";
    const jobs = SG.scanners.map(s => [s, document.getElementById("input-" + s.id).value.trim()]).filter(job => job[1]);
    if (!jobs.length) return alert("Enter at least one target first.");
    const next = () => {
      if (!jobs.length || !view.contains(terminalWrap)) return;
      if (!SG.backend.isReal()) return alert("Local service unavailable. Remaining checks stopped.");
      const [scanner, target] = jobs.shift();
      runReal(scanner, target, () => setTimeout(next, 350));
    };
    next();
  }

  // ── REAL backend run ──────────────────────────────────────────────
  async function runReal(scanner, target, done) {
    const term = document.getElementById("terminal");
    const slot = document.getElementById("scan-verdict-slot");
    term.innerHTML = "";
    slot.innerHTML = "";
    addLine(term, "info", "$ instinct " + scanner.id + " " + target);
    addLine(term, "dim", "─".repeat(54));
    addLine(term, "info", "[i] " + scanner.name + " · live backend scan...");

    const result = await dispatchScan(scanner.id, target);

    if (!result.ok) {
      addLine(term, "danger", "[X] Backend error: " + (result.error || "unknown") +
                              (result.target ? " (" + result.target + ")" : ""));
      slot.appendChild(el("span", { class: "verdict v-suspicious" }, "● ERROR"));
      if (done) done();
      return;
    }

    // Stream-render the structured findings.
    const stats = result.stats || {};
    addLine(term, "dim", "    " + (stats.filesScanned || 0) + " files scanned · " +
                                   (stats.elapsedMs    || 0) + " ms · " +
                                   (stats.findingsCount || result.findings.length) + " findings");

    if (result.package) {
      addLine(term, "dim", "    package: " + result.package.name + "@" + (result.package.version || "?") +
                            (result.package.license ? " · license: " + result.package.license : ""));
    }

    addLine(term, "dim", "");

    if (!result.findings.length) {
      addLine(term, "ok", "[✓] No findings — surface scan complete");
    } else {
      // Group by category
      const byCategory = {};
      for (const f of result.findings) (byCategory[f.category] = byCategory[f.category] || []).push(f);
      for (const cat of Object.keys(byCategory)) {
        addLine(term, "dim", "    " + cat.replace(/_/g, " ") + " (" + byCategory[cat].length + ")...");
        for (const f of byCategory[cat].slice(0, 6)) {
          const cls = f.severity === "HIGH" ? "danger" : f.severity === "MEDIUM" ? "warn" : "info";
          const symbol = f.severity === "HIGH" ? "[X]" : f.severity === "MEDIUM" ? "[!]" : "[~]";
          const where = f.line ? f.file + ":" + f.line : f.file;
          addLine(term, cls, symbol + " " + f.severity + " — " + f.message + " · " + where);
        }
        if (byCategory[cat].length > 6) {
          addLine(term, "dim", "    … " + (byCategory[cat].length - 6) + " more");
        }
      }
    }

    addLine(term, "dim", "");
    const cls = result.verdict === "CLEAN" ? "v-clean" : result.verdict === "CAUTION" ? "v-caution" : "v-suspicious";
    const lineClass = result.verdict === "CLEAN" ? "ok" : result.verdict === "CAUTION" ? "warn" : "danger";
    addLine(term, lineClass, "VERDICT: " + result.verdict +
                              "  ·  " + (result.findings.length) + " findings  ·  exit " + result.exitCode);
    slot.appendChild(el("span", { class: "verdict " + cls }, "● " + result.verdict));

    // Render findings panel
    renderFindings(result.findings, scanner, target);

    // Activity log
    SG.activity_log.log(lineClass, result.verdict === "CLEAN" ? "✓" : result.verdict === "CAUTION" ? "!" : "X",
      "<b>Instinct · " + scanner.name + "</b> · REAL · " + result.verdict +
      " · <span class='mono'>" + escapeHtml(target) + "</span>");

    if (done) done();
  }

  function renderFindings(findings, scanner, target) {
    const wrap = document.getElementById("findings");
    wrap.innerHTML = "";
    if (!findings.length) {
      wrap.appendChild(el("div", {
        class: "muted",
        style: "padding: 16px; text-align: center; font-size: 12px;"
      }, "No findings — clean."));
      return;
    }
    findings.slice(0, 30).forEach(f => {
      const sevClass = f.severity === "HIGH" ? "high" : f.severity === "MEDIUM" ? "medium" : "low";
      wrap.appendChild(
        el("div", { class: "finding" },
          el("div", { class: "finding-sev sev-" + sevClass }, f.severity),
          el("div", { class: "finding-msg" },
            el("b", {}, f.message), " ",
            el("span", { class: "muted tiny" }, "[" + f.category.replace(/_/g, " ") + "]")
          ),
          el("div", { class: "row" },
            el("span", { class: "finding-loc" }, f.line ? f.file + ":" + f.line : f.file)
          )
        )
      );
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function addLine(term, t, l) {
    const node = el("div", { class: "terminal-line t-" + t }, l);
    term.appendChild(node);
    term.scrollTop = term.scrollHeight;
  }

}, {
  title: "Instinct Scanner",
  sub: "Checks require the local service"
});

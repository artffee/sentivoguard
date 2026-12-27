// SentivoClean — real cache enumeration + safe deletion via /api/clean.

SG.router.register("clean", function (view) {
  const el = SG.el;

  // ── render shell ──
  const realBadge = SG.backend.isReal()
    ? el("span", { class: "tag tag-ok" }, "MEASURED")
    : el("span", { class: "tag tag-warn" }, "UNAVAILABLE");

  const totalEl = el("div", { class: "clean-summary-num", id: "clean-total" }, "—");
  const summary = el("div", { class: "clean-summary" },
    el("div", {},
      el("div", { class: "caps muted", style: "display: flex; gap: 10px; align-items:center;" },
        "Can be freed", realBadge),
      totalEl,
      el("div", { class: "muted tiny" }, "across selected categories")
    ),
    el("div", { class: "row" },
      el("button", { class: "btn btn-ghost", onclick: () => loadCategories() }, "Measure again"),
      el("button", {
        class: "btn btn-primary",
        id: "clean-run",
        onclick: runClean
      }, "Clean now")
    )
  );

  const grid = el("div", { class: "clean-categories", id: "clean-grid" },
    el("div", {
      class: "muted",
      style: "padding: 20px; text-align: center; font-size: 12px; grid-column: 1 / -1;"
    }, "Scanning…")
  );

  view.append(summary, grid);

  // Categories the user has selected — id → boolean.
  // Persists in store so the user's choice survives reloads.
  let selected = SG.store.get("cleanSelected", null);
  let categories = [];

  loadCategories();

  // ── load ──
  async function loadCategories() {
    if (SG.backend.isReal()) {
      const r = await SG.backend.cleanScan();
      if (r.ok) {
        categories = r.categories;
        // Default selection: include any category with available bytes.
        if (!selected) {
          selected = {};
          categories.forEach(c => { selected[c.id] = !!c.bytes; });   // the Recycle Bin is always the user's choice
          SG.store.set("cleanSelected", selected);
        }
        render();
        return;
      }
    }
    categories = [];
    selected = {};
    alert('Cache information unavailable. No cleanup has been performed.');
    render();
  }

  // ── render ──
  function render() {
    grid.innerHTML = "";
    if (!categories.length) {
      grid.appendChild(el("div", {
        class: "muted",
        style: "padding: 20px; text-align: center; font-size: 12px; grid-column: 1 / -1;"
      }, "No cleanable categories detected."));
      totalEl.textContent = "0 MB";
      return;
    }
    categories.forEach(c => grid.appendChild(catCard(c)));
    recomputeTotal();
  }

  function catCard(c) {
    const isSelected = !!selected[c.id];
    const dim = !c.available && !c.dynamic;
    const card = el("div", {
      class: "clean-cat",
      style: dim ? "opacity: 0.5;" : ""
    },
      el("div", {
        class: "clean-check" + (isSelected ? " checked" : ""),
        onclick: () => toggle(c, card)
      }, isSelected ? "✓" : ""),
      el("div", { class: "clean-info" },
        el("b", {}, c.name),
        el("span", {}, c.dynamic ? "Size not measured" : c.available ? c.display : "Not on this PC")
      )
    );
    return card;
  }


  function toggle(c, card) {
    if (!c.available && !c.dynamic) return;
    selected[c.id] = !selected[c.id];
    SG.store.set("cleanSelected", selected);
    const check = card.querySelector(".clean-check");
    check.classList.toggle("checked", selected[c.id]);
    check.textContent = selected[c.id] ? "✓" : "";
    recomputeTotal();
  }

  function recomputeTotal() {
    const total = categories
      .filter(c => selected[c.id])
      .reduce((sum, c) => sum + (c.bytes || 0), 0);
    totalEl.textContent = formatBytes(total);
    return total;
  }

  // ── run ──
  async function runClean() {
    const ids = categories.filter(c => selected[c.id] && (c.available || c.dynamic)).map(c => c.id);
    if (!ids.length) { alert("Select at least one category to clean."); return; }

    const btn = document.getElementById("clean-run");
    btn.disabled = true;
    btn.textContent = "Cleaning…";

    if (SG.backend.isReal()) {
      const cats = categories.filter(c => selected[c.id] && (c.available || c.dynamic));
      const ok = confirm(
        "Delete these files? This cannot be undone.\n\n" +
        cats.map(c => "• " + c.name + (c.dynamic ? "" : " · " + c.display)).join("\n") +
        "\n\nClose your browsers first. Files in use are skipped."
      );
      if (!ok) {
        btn.disabled = false;
        btn.textContent = "Clean now";
        return;
      }
      const r = await SG.backend.cleanRun(ids);
      if (!r.ok) {
        alert(SG.explain(r));
      } else {
        SG.activity_log.log("ok", "✓",
          "<b>Clean up</b> · freed <b>" + r.display + "</b> across " +
          r.perCategory.length + " categories");
        alert("Done. Freed " + r.display + ". Files in use were skipped.");
        // Re-scan to show new (much smaller) sizes.
        await loadCategories();
      }
    } else {
      alert('Local service unavailable. No files were deleted.');
    }

    btn.disabled = false;
    btn.textContent = "Clean now";
  }

  // ── utils ──
  function formatBytes(b) {
    if (b == null) return "0 B";
    if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + " GB";
    if (b >= 1024 ** 2) return (b / 1024 ** 2).toFixed(0) + " MB";
    if (b >= 1024)      return (b / 1024).toFixed(0) + " KB";
    return b + " B";
  }
}, { title: "Clean up", sub: "Temporary files and browser cache only" });

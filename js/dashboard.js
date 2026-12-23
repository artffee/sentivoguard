// Dashboard view

SG.router.register("dashboard", function (view) {
  const el = SG.el;

  let last;
  const title = el("h2", {class:"hero-title"});
  const detail = el("p", {class:"hero-desc"});
  const quick = el("div", {class:"quick-stats"});
  const hero = el("section", {class:"dash-hero"},
    el("div", {class:"hero-card"},
      el("div", {class:"hero-eyebrow"}, "Device overview"),
      title, detail,
      el("div", {class:"hero-actions"},
        el("button", {class:"btn btn-primary", onclick:()=>SG.router.go("diskscan")}, "Open Disk Scan"),
        el("button", {class:"btn btn-ghost", onclick:()=>SG.router.go("linkcheck")}, "Check a link"))),
    quick);
  function refresh() {
    last = SG.store.get("lastCompletedScan", null);
    const online = SG.backend.isReal();
    title.textContent = online ? (last ? "Last completed scan" : "Ready for your first scan") : "Local service offline";
    detail.textContent = !online ? "Device checks need the local service. Link Check works offline." :
      last ? new Date(last.at).toLocaleString() + " · " + last.files + " files reviewed · " + last.findings + " findings. Results apply only to that scan." :
      "No completed disk scan recorded in this profile. Choose a quick scan or select a folder.";
    quick.replaceChildren(
      qsCard("◈", "Plan", SG.user.plan),
      qsCard("◎", "Event stream", SG.realtime.isConnected() ? "Connected" : "Disconnected"),
      qsCard("↗", "Link Check", "On device"));
  }
  refresh();
  const events = new AbortController();
  const options = {signal: events.signal};
  SG.router.cleanup = () => events.abort();
  for (const event of ["sg:plan", "sg:scan-summary", "sg:backend", "sg:realtime"]) document.addEventListener(event, refresh, options);
  const unavailable = new Set(["vpn","chat","transfer","hotspot"]);
  // Tools grid
  const grid = el("div", { class: "tools-grid" },
    ...SG.tools.filter(t => !unavailable.has(t.id)).map(toolCard)
  );

  // Activity (live)
  const feed = el("div", { class: "feed", id: "dash-feed" });
  renderFeed(feed);

  // Re-render whenever activity changes (or every 30s for "x m ago")
  function onActivity() {
    if (document.body.contains(feed)) renderFeed(feed);
  }
  document.addEventListener("sg:activity", onActivity, options);
  document.addEventListener("sg:activity-tick", onActivity, options);

  view.append(
    hero,
    el("div", { class: "section-head" },
      el("h3", {}, "Tools"),
      el("span", { class: "section-action", onclick: () => SG.router.go("settings") }, "Settings →")
    ),
    grid,
    el("div", { class: "section-head" },
      el("h3", {}, "Activity history"),
      el("span", {
        class: "section-action",
        onclick: () => {
          if (SG.store.privateMode()) return SG.router.go("privacy");
          if (!confirm("Clear activity feed?")) return;
          SG.activity = [];
          SG.persist("activity");
          document.dispatchEvent(new CustomEvent("sg:activity"));
        }
      }, SG.store.privateMode() ? "Privacy Center →" : "Clear →")
    ),
    el("p", {class:"muted tiny"}, SG.store.privateMode() ? "Private mode is on. Saved history is hidden and recording is paused." : "Older versions may have saved sample events. History does not indicate current protection."), feed
  );

  function renderFeed(feed) {
    SG.activity_log.refreshTimes();
    feed.innerHTML = "";
    const items = (SG.activity || []).slice(0, 10);
    if (!items.length) {
      feed.appendChild(
        el("div", {
          class: "muted",
          style: "padding: 20px; text-align: center; font-size: 12px;"
        }, "Activity will appear here after you use a tool.")
      );
      return;
    }
    items.forEach(a =>
      feed.appendChild(
        el("div", { class: "feed-item" },
          el("div", { class: "feed-icon " + a.type }, a.icon),
          el("div", { class: "feed-meta" }, String(a.msg).replace(/<\/?b>/g, "")),
          el("div", { class: "feed-time" }, a.time)
        )
      )
    );
  }

  function qsCard(icon, label, value) {
    return el("div", { class: "qs-card" },
      el("div", { class: "qs-card-meta" },
        el("div", { class: "qs-card-label" }, label),
        el("div", { class: "qs-card-value" }, value)
      ),
      el("div", { class: "qs-card-icon" }, icon)
    );
  }

  function toolCard(t) {
    const tagClass =
      t.tier === "Free"     ? "tag-ok" :
      t.tier === "Standard" ? "" :
      t.tier === "Plus"     ? "tag-plus" : "tag-ult";
    return el("button", {
      type: "button", class: "tool-card", style: "text-align:left;color:inherit;font:inherit",
      onclick: () => SG.router.go(t.id)
    },
      el("div", { class: "tool-card-head" },
        el("div", { class: "tool-icon" }, t.icon),
        el("span", { class: "tag " + tagClass }, t.tier)
      ),
      el("h4", { class: "tool-name" }, t.name),
      el("div", { class: "tool-cat" }, t.cat),
      el("p", { class: "tool-desc" }, t.desc),
      el("span", { class:"muted tiny" }, "Open →")
    );
  }
}, { title: "Dashboard", sub: "Local device overview" });

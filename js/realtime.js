// Real-time client — subscribes to the backend's SSE stream and pushes
// notable events into the activity feed.

SG.realtime = (function () {
  let es = null;
  let connected = false;
  let lastStatus = null;

  function start() {
    if (es) return;
    if (typeof EventSource === "undefined") return;
    if (!SG.backend.isReal()) return;

    try {
      es = new EventSource("/api/realtime/events");
    } catch {
      return;
    }

    es.onopen = () => {
      connected = true;
      document.dispatchEvent(new CustomEvent("sg:realtime", { detail: { status: "connected" } }));
    };

    es.onerror = () => {
      connected = false;
      document.dispatchEvent(new CustomEvent("sg:realtime", { detail: { status: "disconnected" } }));
      // EventSource auto-reconnects; nothing to do.
    };

    es.onmessage = (e) => {
      let ev;
      try { ev = JSON.parse(e.data); }
      catch { return; }
      handle(ev);
    };
  }

  function stop() {
    if (es) { es.close(); es = null; }
    connected = false;
  }

  // Switch monitoring on or off for good (remembered between starts).
  async function setServer(on) {
    try {
      const r = await fetch("/api/realtime/" + (on ? "start" : "stop"),
        { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      return r.ok;
    } catch { return false; }
  }
  async function enable() {
    if (!await setServer(true)) return false;
    SG.store.set("monitoring", true);
    start();
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    return true;
  }
  async function disable() {
    if (!await setServer(false)) return false;
    SG.store.set("monitoring", false);
    stop();
    return true;
  }

  // Files that need a decision. Shown on the dashboard until handled.
  function alerts() { return SG.store.get("alerts", []); }
  function resolveAlert(path) {
    SG.store.set("alerts", alerts().filter(a => a.path !== path));
    document.dispatchEvent(new CustomEvent("sg:alerts"));
  }
  function addAlert(ev, top) {
    const seen = SG.store.get("lastAlertTs", 0);
    if (ev.ts <= seen) return false;             // already shown before a reconnect
    SG.store.set("lastAlertTs", ev.ts);
    SG.store.set("alerts", [{ path: ev.path, name: ev.name, severity: top.severity, category: top.category, message: top.message, ts: ev.ts },
      ...alerts().filter(a => a.path !== ev.path)].slice(0, 30));
    document.dispatchEvent(new CustomEvent("sg:alerts"));
    return true;
  }

  function isConnected() { return connected; }
  function getStatus() { return lastStatus; }

  function handle(ev) {
    if (ev.type === "hello") {
      lastStatus = ev.status;
      document.dispatchEvent(new CustomEvent("sg:realtime", { detail: { status: "ready" } }));
      return;
    }

    if (ev.type === "started" || ev.type === "stopped") {
      SG.activity_log.log("info", "◐",
        "<b>Real-time monitor</b> · " + ev.type +
        (ev.paths ? " · watching " + ev.paths.length + " paths" : ""));
      return;
    }

    if (ev.type === "error") {
      // Watcher couldn't start on a path — surface quietly.
      return;
    }

    if (ev.type === "file_event") {
      const findings = ev.findings || [];
      const high = findings.find(f => f.severity === "HIGH");
      const med  = findings.find(f => f.severity === "MEDIUM");
      const top  = high || med || findings[0];

      // Low findings are normal in honest files, so they never interrupt.
      if (!top || top.severity === "LOW" || !addAlert(ev, top)) return;

      const fname = ev.name || ev.path;
      const escaped = escapeHtml(fname);
      const pathShort = (ev.path || "").length > 60
        ? "…" + ev.path.slice(-60)
        : ev.path;

      if (top) {
        const t = top.severity === "HIGH"   ? "danger"
                : top.severity === "MEDIUM" ? "warn"
                :                              "info";
        const i = top.severity === "HIGH"   ? "X"
                : top.severity === "MEDIUM" ? "!"
                :                              "•";
        SG.activity_log.log(t, i,
          "<b>Real-time</b> · new file flagged · <b>" + escaped + "</b> · " +
          top.severity + " · " + escapeHtml(top.message) +
          " · <span class='mono tiny'>" + escapeHtml(pathShort) + "</span>");
        // Optional desktop notification on HIGH (only if user has granted).
        if (top.severity === "HIGH" && "Notification" in window &&
            Notification.permission === "granted") {
          new Notification("SentivoGuard found a dangerous file", {
            body: top.message + "\n" + ev.path,
            silent: false
          });
        }
      }
      // Note: we deliberately don't log low-noise file events to avoid spam.
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  return { start, stop, enable, disable, alerts, resolveAlert, isConnected, getStatus };
})();

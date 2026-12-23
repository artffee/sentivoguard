// SentivoGuard — bootstrap

(async function () {
  // Wire sidebar nav
  document.querySelectorAll(".nav-item").forEach(el => {
    el.href = "#" + el.dataset.route;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const route = el.dataset.route;
      if (route) SG.router.go(route);
    });
  });

  // Top bar buttons
  document.getElementById("quick-scan").addEventListener("click", () => SG.router.go("diskscan"));
  document.getElementById("open-nova").addEventListener("click",  () => SG.nova.open());

  // Backend health probe — must complete before first view render so views can
  // read SG.backend.isReal() correctly.
  await Promise.all([SG.backend.probe(), SG.api.init()]);
  injectBackendBadge();

  // Apply stored license (if any) to SG.user before views render.
  if (SG.license) SG.license.applyToUser();

  // Listen for nav events from the Electron tray menu.
  if (window.sentivo && window.sentivo.onNav) {
    window.sentivo.onNav((route) => SG.router.go(route));
  }

  // Subscribe to the real-time file event stream (SSE).
  // Real-time monitoring is a Plus/Ultimate feature — gate it.
  function syncStream() {
    if (SG.backend.isReal() && SG.license.has("realtime")) SG.realtime.start();
    else SG.realtime.stop();
  }
  syncStream();
  document.addEventListener("sg:plan", syncStream);
  document.addEventListener("sg:backend", syncStream);
  if (SG.backend.isReal() && SG.license.has("realtime")) {
    // Ask once for desktop-notification permission so HIGH events can pop up.
    if ("Notification" in window && Notification.permission === "default") {
      // Defer until a later interaction — Chrome rejects on-load asks.
      setTimeout(() => Notification.requestPermission().catch(() => {}), 4000);
    }
  }

  // Initial route from hash, fallback to dashboard
  const initial = (location.hash || "#dashboard").slice(1);
  SG.router.go(initial);

  // Init Nova chat panel
  SG.nova.init();

  function showPlan() {
    document.querySelector(".user-name").textContent = SG.user.licensed ? SG.user.email : "Local profile";
    document.querySelector(".user-plan").textContent = SG.user.plan + " plan";
  }
  showPlan();
  document.addEventListener("sg:plan", showPlan);
  let pending = false;
  async function checkService() {
    if (pending || document.hidden) return;
    pending = true;
    try { await SG.backend.probe(); } finally { pending = false; }
  }
  window.addEventListener("focus", checkService);
  setInterval(checkService, 30000);

  // Re-render the backend badge on probe state changes.
  document.addEventListener("sg:backend", injectBackendBadge);

  function injectBackendBadge() {
    let badge = document.getElementById("backend-badge");
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "backend-badge";
      badge.className = "status-pill";
      badge.style.cssText = "margin-right: 6px; font-size: 11.5px;";
      const right = document.querySelector(".topbar-right");
      if (right) right.insertBefore(badge, right.firstChild);
    }
    const ready = SG.backend.isReal();
    badge.className = "status-pill " + (ready ? "status-ok" : "status-warn");
    badge.textContent = ready ? "Local service online" : "Local service offline";
    badge.title = "Service connectivity only. Open Disk Scan for a file check.";
  }
})();

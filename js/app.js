// SentivoGuard — bootstrap

(async function () {
  // Wire sidebar nav
  document.querySelectorAll(".nav-item").forEach(el => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const route = el.dataset.route;
      if (route) SG.router.go(route);
    });
  });

  // Top bar buttons
  document.getElementById("quick-scan").addEventListener("click", quickScan);
  document.getElementById("open-nova").addEventListener("click",  () => SG.nova.open());

  // Backend health probe — must complete before first view render so views can
  // read SG.backend.isReal() correctly.
  await SG.backend.probe();
  injectBackendBadge();

  // Apply stored license (if any) to SG.user before views render.
  if (SG.license) await SG.license.initialize();
  await SG.api.init();

  // Listen for nav events from the Electron tray menu.
  if (window.sentivo && window.sentivo.onNav) {
    window.sentivo.onNav((route) => route === "quickscan" ? quickScan() : SG.router.go(route));
  }

  // Watch new files unless the user switched it off.
  if (SG.backend.isReal() && SG.store.get("monitoring", true)) await SG.realtime.enable();

  // Initial route from hash, fallback to dashboard
  const initial = (location.hash || "#dashboard").slice(1);
  SG.router.go(initial);

  // Init Nova chat panel. Its shortcut only appears once a key is set.
  SG.nova.init();
  SG.nova.refreshMode();

  // Re-render the backend badge on probe state changes.
  document.addEventListener("sg:backend", injectBackendBadge);

  function quickScan() {
    SG.startQuickScan = true;
    SG.router.go("diskscan");
  }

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
    if (SG.backend.isReal()) {
      badge.className = "status-pill status-ok";
      badge.innerHTML = '<span class="status-dot"></span> Scanner ready';
    } else {
      badge.className = "status-pill status-warn";
      badge.innerHTML = '<span class="status-dot"></span> Service unavailable';
      badge.title = "Restart SentivoGuard to use the scanner";
    }
  }
})();

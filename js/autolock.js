// Lock after 10 minutes without a click or key press, whichever screen is open.
(() => {
  let last = Date.now();
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, () => {
    last = Date.now();
    if (SG._vaultMem?.items) SG._vaultMem.lastUseTs = last;
  }, true);
  const timer = setInterval(() => {
    const M = SG._vaultMem;
    if (!M || M.items == null || Date.now() - last < 10 * 60 * 1000) return;
    Object.assign(M, { items: null, password: null, selected: null, revealed: false, editing: false, creating: false });
    if (SG.router.current === "vault") SG.router.go("vault");
  }, 15000);
  timer.unref?.();
})();

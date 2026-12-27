// Shared on/off switch for live file monitoring.
SG.monitorSwitch = function (onChange) {
  const button = SG.el('button', { class: 'btn btn-ghost', disabled: true }, 'Checking…');
  let running = false;
  async function refresh() {
    try {
      const r = await fetch('/api/realtime/status').then(r => r.json());
      running = !!r.running;
      button.textContent = running ? 'Turn off' : 'Turn on';
      button.className = 'btn ' + (running ? 'btn-ghost' : 'btn-primary');
      button.disabled = false;
      if (onChange) onChange(r);
    } catch { button.textContent = 'Unavailable'; if (onChange) onChange({ ok: false }); }
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    const ok = running ? await SG.realtime.disable() : await SG.realtime.enable();
    if (!ok) alert('Could not change monitoring. Restart SentivoGuard and try again.');
    refresh();
  });
  refresh();
  return button;
};

SG.router.register('dashboard', view => {
  const el = SG.el;
  const online = SG.backend.isReal();
  const scan = SG.store.get('lastScan', null);
  const verdicts = { CLEAN: 'Nothing suspicious found', CAUTION: 'Some files are worth a look', SUSPICIOUS: 'Dangerous files found', INCOMPLETE: 'Scan did not finish' };

  // ── Status ──
  const monitor = el('p', { class: 'muted', style: 'margin:0' }, 'Checking…');
  const cards = el('div', { class: 'tool-grid-2' },
    el('section', { class: 'card' },
      el('div', { class: 'caps muted' }, 'Last scan'),
      el('h3', { style: 'margin:6px 0;font-size:20px' }, scan ? verdicts[scan.verdict] || scan.verdict : 'Not scanned yet'),
      el('p', { class: 'muted' }, scan ? new Date(scan.at).toLocaleString() + ' · ' + scan.files.toLocaleString() + ' files checked' : 'A quick scan checks the places where malware usually lands.'),
      el('button', { class: 'btn btn-primary', disabled: !online, onclick: () => { SG.startQuickScan = true; SG.router.go('diskscan'); } }, scan ? 'Scan again' : 'Scan my PC')),
    el('section', { class: 'card' },
      el('div', { class: 'caps muted' }, 'Live monitoring'),
      el('h3', { id: 'monitor-title', style: 'margin:6px 0;font-size:20px' }, '…'),
      monitor,
      el('div', { style: 'margin-top:14px' }, online ? SG.monitorSwitch(r => {
        const title = document.getElementById('monitor-title');
        if (title) title.textContent = r.running ? 'On' : 'Off';
        monitor.textContent = r.running ? 'New files in ' + r.paths.length + ' folders are checked as they arrive.' : 'New files are not being checked.';
      }) : null)));
  view.append(cards);
  if (!online) {
    monitor.textContent = 'The scanner is not running. Close SentivoGuard from the tray and start it again.';
    return;
  }

  // ── Alerts ──
  const alerts = el('section', { class: 'card', style: 'margin-bottom:16px' });
  view.append(alerts);
  function drawAlerts() {
    const list = SG.realtime.alerts();
    alerts.replaceChildren(el('h3', { style: 'margin:0 0 10px' }, list.length ? 'Needs your decision (' + list.length + ')' : 'No files need your attention'));
    for (const a of list) alerts.append(el('div', { class: 'finding', style: 'margin-top:8px' },
      el('div', { class: 'finding-sev sev-' + a.severity.toLowerCase() }, a.severity),
      el('div', { class: 'finding-msg' }, el('b', {}, a.name), ' ', a.message, el('div', { class: 'mono tiny muted', style: 'overflow-wrap:anywhere' }, a.path)),
      el('div', { class: 'row', style: 'gap:6px' },
        el('button', { class: 'btn btn-sm btn-danger', onclick: async e => {
          e.target.disabled = true;
          const r = await SG.backend.quarantine(a.path, a.severity + ' · ' + a.message, a);
          if (r.ok || r.error === 'not_found') SG.realtime.resolveAlert(a.path);
          else { e.target.disabled = false; alert(SG.explain(r)); }
        } }, 'Quarantine'),
        el('button', { class: 'btn btn-sm btn-ghost', onclick: () => SG.realtime.resolveAlert(a.path) }, 'Ignore'))));
  }
  drawAlerts();
  const redraw = () => alerts.isConnected ? drawAlerts() : document.removeEventListener('sg:alerts', redraw);
  document.addEventListener('sg:alerts', redraw);

  // ── Tools ──
  const actions = [
    ['defend', 'Windows Defender', 'See whether Windows antivirus is on and up to date.'],
    ['watch', 'Network connections', 'See which programs are talking to the internet now.'],
    ['clean', 'Clean up', 'Measure and delete temporary files and browser cache.'],
    ['vault', 'Password vault', 'Keep passwords encrypted on this computer.'],
    ['instinct', 'Package check', 'Check a code package, repository or browser extension.'],
    ['recovery', 'File recovery', 'Look for deleted photos and PDFs in a disk image.']
  ];
  view.append(el('div', { class: 'tools-grid' }, ...actions.map(([route, title, text]) =>
    el('button', { class: 'tool-card', onclick: () => SG.router.go(route) }, el('h3', {}, title), el('p', {}, text)))));

  // ── History ──
  const recent = (SG.activity || []).slice(0, 8);
  if (recent.length) view.append(el('section', { class: 'card', style: 'margin-top:16px' }, el('h3', { style: 'margin:0 0 8px' }, 'Recent activity'),
    ...recent.map(a => el('div', { class: 'between', style: 'padding:6px 0;font-size:13px' },
      el('span', { style: 'overflow-wrap:anywhere' }, new DOMParser().parseFromString(a.msg || '', 'text/html').body.textContent),
      el('span', { class: 'muted tiny', style: 'white-space:nowrap;margin-left:12px' }, a.ts ? new Date(a.ts).toLocaleString() : '')))));
  view.append(el('p', { class: 'muted', style: 'margin-top:16px;font-size:13px' },
    'SentivoGuard is a second opinion next to Windows Defender, so keep Defender on. It has no VPN and does not encrypt your traffic, and it does not change your firewall or DNS.'));
}, { title: 'Dashboard', sub: 'Your PC at a glance' });

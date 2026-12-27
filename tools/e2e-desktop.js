// Drives the real desktop app through every screen, on Windows or Linux.
// Usage: node tools/e2e-desktop.js <executable> <screenshot folder> [app folder]
// Needs: npm install --no-save playwright-core
// Uses a throwaway home folder. Never point it at a real profile.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { _electron } = require('playwright-core');
const { TEST_VIRUS } = require('../server/file-inspector');
const windows = process.platform === 'win32';

(async () => {
  const [executablePath, shots, source] = process.argv.slice(2);
  fs.mkdirSync(shots, { recursive: true });
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sg-e2e-')));
  const downloads = path.join(home, 'Downloads'), local = path.join(home, 'AppData', 'Local'), roaming = path.join(home, 'AppData', 'Roaming'), tmp = path.join(home, 'tmp');
  for (const d of [downloads, local, roaming, tmp, path.join(home, 'Desktop'), path.join(home, 'Documents')]) fs.mkdirSync(d, { recursive: true });
  const cache = path.join(local, 'Google', 'Chrome', 'User Data', 'Default', 'Cache'); fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, 'data_1'), Buffer.alloc(3_000_000));
  const login = path.join(local, 'Google', 'Chrome', 'User Data', 'Default', 'Login Data'); fs.writeFileSync(login, 'keep');
  fs.writeFileSync(path.join(downloads, 'holiday.txt'), 'nothing here');
  const bad = path.join(downloads, 'bad.txt'); fs.writeFileSync(bad, TEST_VIRUS);

  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: local, APPDATA: roaming, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
  delete env.SG_DATA_DIR;
  const args = [...(source ? [source] : []), '--user-data-dir=' + path.join(home, 'profile'), ...(windows ? [] : ['--no-sandbox'])];
  const launch = () => _electron.launch({ executablePath, args, env, timeout: 60000 });
  const results = [], ok = (name, detail) => { results.push(name); console.log('PASS', name, detail || ''); };
  let app = await launch(), page = await app.firstWindow();
  const problems = [], dialogs = [];
  function listen() {
    page.on('pageerror', e => problems.push('page error: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
    page.on('dialog', async d => { dialogs.push(d.message()); await d.accept().catch(() => {}); });
  }
  listen();
  const go = async route => { await page.click(`.nav-item[data-route="${route}"]`); await page.waitForTimeout(250); };
  const shot = name => page.screenshot({ path: path.join(shots, name + '.png') });
  const text = () => page.locator('#view').innerText();

  try {
    await page.waitForFunction(() => document.getElementById('monitor-title')?.textContent === 'On', null, { timeout: 30000 });
    ok('app starts and monitoring is on without a licence'); await shot('01-dashboard');

    // Quick scan
    await page.click('#quick-scan');
    await page.waitForFunction(() => /Scan complete/.test(document.getElementById('progress-title')?.textContent), null, { timeout: 60000 });
    assert.match(await text(), /EICAR antivirus test file/); ok('quick scan finds the test virus'); await shot('02-scan');
    await page.click('#fix-panel .btn-danger');
    await page.waitForFunction(() => /IN QUARANTINE/.test(document.getElementById('findings-list').textContent));
    assert.equal(fs.existsSync(bad), false); assert.equal(fs.existsSync(path.join(downloads, 'holiday.txt')), true);
    ok('bulk quarantine moves only the bad file'); await shot('03-scan-quarantined');

    // Restore
    await go('quarantine'); await page.waitForSelector('text=bad.txt'); await shot('04-quarantine');
    await page.click('text=Restore all'); await page.waitForSelector('text=Quarantine is empty', { timeout: 15000 });
    assert.equal(fs.readFileSync(bad, 'utf8'), TEST_VIRUS); ok('restore puts the same file back');

    // Monitoring alert
    const late = path.join(downloads, 'arrived.txt'); fs.writeFileSync(late, TEST_VIRUS);
    await go('dashboard'); await page.waitForSelector('text=arrived.txt', { timeout: 15000 }); ok('a new bad file raises an alert'); await shot('05-alert');
    await page.locator('.finding', { hasText: 'arrived.txt' }).getByText('Quarantine', { exact: true }).click();
    await page.waitForFunction(() => !/arrived\.txt/.test([...document.querySelectorAll('.finding')].map(n => n.textContent).join()));
    assert.equal(fs.existsSync(late), false); ok('the alert can quarantine the file');
    await page.click('text=Turn off'); await page.waitForFunction(() => document.getElementById('monitor-title').textContent === 'Off');
    await page.click('text=Turn on'); await page.waitForFunction(() => document.getElementById('monitor-title').textContent === 'On'); ok('monitoring switch works');

    // Package check
    const pkg = path.join(home, 'project'); fs.mkdirSync(pkg);
    fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0', scripts: { postinstall: 'node x.js' } }));
    await go('instinct'); await page.getByRole('button', { name: 'Check', exact: true }).click(); assert.match(await text(), /Choose something/);
    await page.selectOption('select', 'npm'); await page.fill('input.field-control', pkg); await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.waitForSelector('.verdict'); ok('package check works'); await shot('06-package-check');

    // Clean up
    await go('clean'); await page.waitForSelector('text=Chrome Cache'); await shot('07-clean');
    await page.click('#clean-run'); await page.waitForFunction(() => /Clean now/.test(document.getElementById('clean-run').textContent) && !document.getElementById('clean-run').disabled);
    assert.equal(fs.existsSync(path.join(cache, 'data_1')), false); assert.equal(fs.readFileSync(login, 'utf8'), 'keep'); ok('clean-up frees the cache and keeps saved logins');

    // Vault, across a restart
    await go('vault'); await page.fill('#setup-pw', 'correct horse 9'); await page.fill('#setup-pw2', 'correct horse 9'); await page.click('text=Encrypt & unlock vault');
    await page.waitForSelector('text=Export'); ok('vault opens'); await shot('08-vault');
    await app.evaluate(({ clipboard }) => clipboard.writeText('old'));
    await page.evaluate(() => navigator.clipboard.writeText('copied')); assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), 'copied'); ok('copy buttons are allowed to copy');

    // Windows screens
    for (const route of ['defend', 'wall', 'dns', 'drivers', 'block', 'watch']) {
      await go(route);
      await page.waitForFunction(() => !/Asking Windows|loading…/.test(document.getElementById('view').innerText), null, { timeout: 60000 });
      await page.waitForTimeout(route === 'watch' ? 6000 : 300);
      const body = (await text()).replace(/\s+/g, ' ');
      console.log('INFO', route, body.slice(0, 260)); assert.doesNotMatch(body, /NaN|undefined|\[object/); await shot('09-' + route);
      if (windows && route !== 'defend') { assert.doesNotMatch(body, /went wrong|too long|only available/); ok('Windows screen: ' + route); }
    }
    for (const route of ['recovery', 'nova', 'settings']) { await go(route); assert.ok((await text()).length > 100); await shot('10-' + route); }
    ok('every menu item opens');

    await page.waitForTimeout(500);
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await new Promise(r => setTimeout(r, 3000));
    app = await launch(); page = await app.firstWindow(); listen();
    await page.waitForFunction(() => document.getElementById('monitor-title')?.textContent === 'On', null, { timeout: 30000 });
    await go('vault'); await page.waitForSelector('input[type=password]'); await page.fill('input[type=password]', 'correct horse 9'); await page.keyboard.press('Enter');
    if (!await page.locator('text=Export').count()) await page.getByRole('button', { name: /unlock/i }).click();
    await page.waitForSelector('text=Export', { timeout: 15000 }); ok('vault opens with the same password after a restart');
    assert.deepEqual(problems, []); ok('no errors in the window');
    console.log(results.length + ' checks passed on ' + process.platform);
  } catch (e) {
    await shot('failure').catch(() => {});
    console.error('FAILED after:', results.at(-1), '\n', e.message, '\nproblems:', problems, '\ndialogs:', dialogs.slice(-4)); process.exitCode = 1;
  } finally {
    await app.evaluate(({ app }) => app.quit()).catch(() => {}); await new Promise(r => setTimeout(r, 2000));
    try { fs.rmSync(home, { recursive: true, force: true }); } catch {}
    process.exit();
  }
})();

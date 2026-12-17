const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const puppeteer = process.env.PUPPETEER_MODULE ? require(process.env.PUPPETEER_MODULE)
  : createRequire(path.resolve(root, '../chefu-inc-backend/package.json'))('puppeteer');

test('compact workspace responds before slow saves, rolls failures back, and respects reduced motion', { timeout: 180000 }, async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudence-interactions-'));
  const mockPath = path.join(temp, 'api.cjs');
  const statsPath = path.join(temp, 'stats.json');
  const screenshots = process.env.TEST_SCREENSHOTS_DIR || path.join(os.tmpdir(), 'cloudence-ui-review');
  fs.mkdirSync(screenshots, { recursive: true });
  fs.writeFileSync(mockPath, `
const fs = require('node:fs');
const original = global.fetch;
let files = Array.from({ length: 100 }, (_, index) => ({ id: 'photo-' + index, name: 'Project snapshot ' + String(index + 1).padStart(2, '0') + '.jpg',
  type: 'image', extension: 'jpg', size: 250000 + index * 1000, createdAt: '2026-12-01T12:30:00Z', updatedAt: '2026-12-01T12:30:00Z',
  url: 'https://api.chefu.co.za/cloudence/files/photo-' + index + '/content', users: [], isOwner: true,
  owner: { id: 'test-user', fullName: 'Cloudence User', email: 'test@example.com' } }));
const folders = [];
const stats = { started: 0, done: 0 };
const write = () => fs.writeFileSync(${JSON.stringify(statsPath)}, JSON.stringify(stats));
write();
global.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url || String(input));
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) return original(input, init);
  const method = init.method || 'GET';
  const body = init.body ? JSON.parse(init.body) : {};
  let data, status = 200;
  if (method !== 'GET') { stats.started++; write(); await new Promise(resolve => setTimeout(resolve, 1200)); }
  if (url.pathname === '/auth/me') data = { user: { uid: 'test-user', email: 'test@example.com', displayName: 'Cloudence User' } };
  else if (url.pathname === '/cloudence/files/usage') data = { used: 25000000, all: 2147483648, plan: 'free' };
  else if (url.pathname === '/cloudence/files' && method === 'GET') {
    const documents = url.searchParams.get('section') === 'images' ? files : [];
    data = { documents, total: documents.length, folders };
  } else if (url.pathname === '/cloudence/files/folders' && method === 'POST') {
    if (body.name === 'Fail folder') { status = 500; data = { message: 'Folder could not be saved' }; }
    else { folders.push({ id: 'folder-' + folders.length, name: body.name, section: body.section, createdAt: new Date().toISOString() }); data = { status: 'success', folders }; }
  } else if (url.pathname.startsWith('/cloudence/files/photo-') && method === 'PATCH') {
    if (body.name.startsWith('fail')) { status = 500; data = { message: 'Rename could not be saved' }; }
    else { const file = files.find(file => file.id === url.pathname.split('/').pop()); Object.assign(file, body); data = file; }
  } else if (url.pathname.startsWith('/cloudence/files/photo-') && method === 'DELETE') {
    if (url.pathname.endsWith('/photo-2')) { files = files.filter(file => file.id !== 'photo-2'); data = { status: 'success' }; }
    else { status = 500; data = { message: 'Delete could not be saved' }; }
  }
  else throw new Error('Unexpected API request ' + method + ' ' + url.pathname);
  if (method !== 'GET') { stats.done++; write(); }
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
};
`);
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--require', mockPath, path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port), '-H', '127.0.0.1'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser, page, output = '';
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(output)), 30000);
      const read = chunk => { output += chunk; if (String(chunk).includes('Ready in')) { clearTimeout(timeout); resolve(); } };
      server.stdout.on('data', read); server.stderr.on('data', read);
      server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Server exited ${code}: ${output}`)); });
    });
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    browser = await puppeteer.launch({ executablePath, headless: true });
    page = await browser.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(60000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith(base) || request.url().startsWith('data:')) request.continue();
      else if (request.url().includes('/auth/session')) request.respond({ status: 200, contentType: 'application/json', body: '{}' });
      else if (request.url().includes('/content')) request.respond({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#cce4df"/><path d="M0 85L34 32L62 64L80 43L100 77V100H0" fill="#49958b"/><circle cx="73" cy="23" r="9" fill="#f7e3b0"/></svg>' });
      else request.abort();
    });
    const stats = () => JSON.parse(fs.readFileSync(statsPath, 'utf8'));
    const clickText = async text => {
      await page.waitForFunction(value => Array.from(document.querySelectorAll('button,[role="menuitem"]')).some(node => node.textContent.trim() === value), {}, text);
      await page.evaluate(value => Array.from(document.querySelectorAll('button,[role="menuitem"]')).find(node => node.textContent.trim() === value).click(), text);
    };
    const settled = () => page.waitForFunction(() => !document.querySelector('[aria-label="Loading workspace"],[aria-busy="true"]') && Object.keys(sessionStorage).some(key => key.startsWith('cloudence.workspace.v1:') && JSON.parse(sessionStorage.getItem(key)).cachedAt > Date.now() - 60000));
    const openAction = async (name, action) => {
      await page.click(`button[aria-label="Actions for ${name}"]`);
      await clickText(action);
      await page.waitForSelector('[role="dialog"]');
    };
    const rename = async (name, nextName) => {
      await openAction(name, 'Rename');
      await page.waitForSelector('[role="dialog"] input[type="text"]');
      await page.focus('[role="dialog"] input[type="text"]');
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyA');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
      await page.type('[role="dialog"] input[type="text"]', nextName);
      await page.click('.modal-submit-button');
    };
    await page.setCookie({ name: '__session', value: 'mock-session', url: base });
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${base}/images`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-file-id="photo-0"]');
    await settled();
    const selectTheme = async (theme, trigger = 'button[aria-label="Toggle theme"]') => {
      await page.click(trigger);
      await clickText(theme);
      await page.waitForFunction(value => document.documentElement.classList.contains('dark') === (value === 'Dark'), {}, theme);
    };
    await selectTheme('Dark');
    assert.equal(await page.$eval('.workspace-shell', node => getComputedStyle(node).backgroundColor), 'rgb(9, 9, 11)');
    assert.equal(await page.$eval('.workspace-nav-link:not(.shad-active)', node => getComputedStyle(node).color), 'rgb(212, 212, 216)');
    assert.equal(await page.$eval('.workspace-shell .main-content', node => getComputedStyle(node).borderTopWidth), '0px');
    await page.hover('button[aria-label="Star Project snapshot 01.jpg"]');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('button[aria-label="Star Project snapshot 01.jpg"]')).backgroundColor === 'rgb(31, 31, 31)');
    await selectTheme('Light');
    const density = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('[data-file-id]'));
      return { total: cards.length, firstTop: cards[0].getBoundingClientRect().top, visible: cards.filter(card => card.getBoundingClientRect().bottom <= innerHeight).length };
    });
    assert.equal(density.total, 100);
    assert.ok(density.firstTop < 360, `First files start at ${density.firstTop}px`);
    assert.ok(density.visible >= 12, `Only ${density.visible} files visible`);
    await page.screenshot({ path: path.join(screenshots, 'workspace-desktop.png') });
    for (const width of [1920, 1024, 768, 390, 375, 320]) {
      await page.setViewport({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}px`);
    }
    await page.setViewport({ width: 375, height: 812 });
    await page.screenshot({ path: path.join(screenshots, 'workspace-mobile.png') });
    await page.click('button[aria-label="Open navigation"]');
    await page.waitForSelector('.workspace-mobile-menu button[aria-label="Toggle theme"]');
    await selectTheme('Dark', '.workspace-mobile-menu button[aria-label="Toggle theme"]');
    assert.equal(await page.$eval('.workspace-shell', node => getComputedStyle(node).backgroundColor), 'rgb(9, 9, 11)');
    await selectTheme('Light', '.workspace-mobile-menu button[aria-label="Toggle theme"]');
    await page.click('button[aria-label="Close navigation"]');
    await page.setViewport({ width: 1440, height: 900 });

    await rename('Project snapshot 01.jpg', 'Updated photo.jpg');
    await page.waitForSelector('input[aria-label="Select Updated photo.jpg"]');
    assert.equal(stats().done, 0, 'rename must appear before the delayed API finishes');
    assert.equal(await page.$eval('[data-file-id="photo-0"]', node => node.getAttribute('aria-busy')), 'true');
    await settled();
    await page.waitForFunction(() => document.body.innerText.includes('File renamed'));
    await rename('Updated photo.jpg', 'fail-photo.jpg');
    await page.waitForSelector('input[aria-label="Select fail-photo.jpg"]');
    assert.equal(stats().done, 1, 'failed rename must first be optimistic');
    await page.waitForSelector('input[aria-label="Select Updated photo.jpg"]');
    await page.waitForFunction(() => document.body.innerText.includes('The previous state was restored.'));
    await settled();

    await openAction('Updated photo.jpg', 'Delete');
    await page.click('.modal-delete-button');
    await page.waitForFunction(() => !document.querySelector('[data-file-id="photo-0"]'));
    assert.equal(stats().done, 2, 'delete must disappear before its request finishes');
    await page.waitForSelector('[data-file-id="photo-0"]');
    await settled();
    await page.click('button[aria-label="Create new folder"]');
    await page.waitForSelector('#folder-name');
    await page.type('#folder-name', 'Fail folder');
    await clickText('Create folder');
    await page.waitForSelector('a[aria-label="Open folder Fail folder"][aria-disabled="true"]');
    assert.equal(stats().done, 3, 'new folder must appear before saving');
    await page.waitForFunction(() => !document.querySelector('a[aria-label="Open folder Fail folder"]'));
    await settled();

    // A partial batch failure restores only the unsuccessful file.
    await page.click('input[aria-label="Select Project snapshot 02.jpg"]');
    await page.click('input[aria-label="Select Project snapshot 03.jpg"]');
    await page.waitForSelector('button[aria-label="Selected file actions"]');
    await page.click('button[aria-label="Selected file actions"]');
    const deletionStyle = await page.evaluate(() => {
      const item = Array.from(document.querySelectorAll('[role="menuitem"]')).find(node => node.textContent.trim() === 'Delete selected');
      return { color: getComputedStyle(item).color, icon: getComputedStyle(item.querySelector('svg')).width };
    });
    assert.equal(deletionStyle.color, 'rgb(225, 29, 72)');
    assert.equal(deletionStyle.icon, '16px');
    await clickText('Delete selected');
    await page.waitForSelector('[role="dialog"]');
    await page.evaluate(() => Array.from(document.querySelectorAll('[role="dialog"] button')).find(node => node.textContent.trim() === 'Delete selected').click());
    await page.waitForFunction(() => !document.querySelector('[data-file-id="photo-1"]') && !document.querySelector('[data-file-id="photo-2"]'));
    assert.equal(stats().done, 4, 'bulk deletion must hide files before the API completes');
    await page.waitForSelector('[data-file-id="photo-1"]');
    await page.waitForFunction(() => document.body.innerText.includes('1 deleted, 1 failed'));
    await settled();
    assert.equal(await page.$('[data-file-id="photo-2"]'), null);
    assert.equal(await page.$eval('input[aria-label="Select Project snapshot 02.jpg"]', node => node.checked), true);
    await page.click('button[aria-label="Clear selection"]');
    await page.waitForFunction(() => document.querySelectorAll('[role="dialog"],[role="menu"]').length === 0 && getComputedStyle(document.body).pointerEvents !== 'none');

    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluate(() => { window.__cloudencePreview = document.querySelector('[data-file-id="photo-0"] img'); });
    await page.click('button[aria-label="Switch to list view"]');
    await page.waitForFunction(() => document.querySelector('.workspace-files')?.classList.contains('flex'));
    assert.equal(await page.evaluate(() => window.__cloudencePreview === document.querySelector('[data-file-id="photo-0"] img')), true, 'switching views must preserve previews');
    assert.equal(await page.$eval('.workspace-page', node => getComputedStyle(node).transform), 'none');
    await page.click('button[aria-label="Switch to grid view"]');
    await page.waitForFunction(() => document.querySelector('.workspace-files')?.classList.contains('grid'));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
    const client = await page.createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await client.send('Performance.enable');
    const before = Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(metric => [metric.name, metric.value]));
    if (process.env.WORKSPACE_TRACE) await page.tracing.start({ path: path.join(screenshots, 'workspace-trace.json'), categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
    const frames = await page.evaluate(async () => {
      document.querySelector('button[aria-label="Switch to list view"]').click();
      const samples = []; let previous;
      await new Promise(resolve => {
        const tick = now => { if (previous) samples.push(now - previous); previous = now; if (samples.length >= 50) resolve(); else requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      samples.sort((a, b) => a - b);
      return { p50: samples[25], p95: samples[Math.floor(samples.length * .95)], longFrames: samples.filter(value => value > 50).length };
    });
    if (process.env.WORKSPACE_TRACE) await page.tracing.stop();
    const after = Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(metric => [metric.name, metric.value]));
    const work = Object.fromEntries(['LayoutCount', 'RecalcStyleCount', 'ScriptDuration', 'TaskDuration'].map(name => [name, after[name] - before[name]]));
    assert.equal(await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect.getTiming().iterations === Infinity).length), 0, 'workspace must have no ambient animation loops');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ density, cpuThrottle: 4, frames, work, screenshots }));
  } catch (error) {
    if (page) {
      console.log(await page.evaluate(() => ({ url: location.href, dialogs: Array.from(document.querySelectorAll('[role="dialog"]')).map(node => node.innerText), toasts: Array.from(document.querySelectorAll('.app-toast')).map(node => node.innerText), pending: document.querySelectorAll('[aria-busy="true"]').length })));
      await page.screenshot({ path: path.join(screenshots, 'workspace-failure.png') });
    }
    console.log(output);
    throw error;
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) { const exited = new Promise(resolve => server.once('exit', resolve)); server.kill(); await exited; }
    for (const file of [mockPath, statsPath]) if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(temp);
  }
});

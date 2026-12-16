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

test('workspace caches survive navigation and reload, work offline, and refresh after changes', { timeout: 180000 }, async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudence-workspace-test-'));
  const mockPath = path.join(temp, 'api.cjs');
  const statsPath = path.join(temp, 'stats.json');
  fs.writeFileSync(mockPath, `
const fs = require('node:fs');
const original = global.fetch;
const stats = { reads: 0, writes: 0 };
const folders = [{ id: 'invoices', name: 'Invoices', section: 'documents', createdAt: '2026-01-01T00:00:00Z' }];
const file = { id: 'one', name: 'report.pdf', type: 'document', extension: 'pdf', size: 123,
  url: 'https://api.chefu.co.za/cloudence/files/one/content', createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z', isOwner: true, users: [], owner: { id: 'test-user', email: 'test@example.com', fullName: 'Test User' } };
const quota = { used: 123, all: 2147483648, plan: 'free', ...Object.fromEntries(['image','document','video','audio','other'].map(type => [type, { size: type === 'document' ? 123 : 0, latestDate: '' }])) };
global.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url || String(input));
  if (['127.0.0.1','localhost'].includes(url.hostname)) return original(input, init);
  const method = init.method || 'GET';
  let data;
  if (url.pathname === '/auth/me') data = { user: { uid: 'test-user', email: 'test@example.com', displayName: 'Test User' } };
  else if (url.pathname === '/cloudence/files/usage') data = quota;
  else if (url.pathname === '/cloudence/files/dashboard') { stats.reads++; data = { recentFiles: [file], quota }; }
  else if (url.pathname === '/cloudence/files' && method === 'GET') {
    stats.reads++;
    const documents = !url.searchParams.get('folder') && url.searchParams.get('section') !== 'images' ? [file] : [];
    data = { total: documents.length, documents, folders: url.searchParams.get('section') === 'images' ? [] : folders };
  } else if (url.pathname === '/cloudence/files/folders' && method === 'POST') {
    stats.writes++;
    const body = JSON.parse(init.body);
    folders.push({ id: 'new-folder', name: body.name, section: body.section, createdAt: new Date().toISOString() });
    data = { status: 'success' };
  } else throw new Error('Unexpected request ' + method + ' ' + url.pathname);
  fs.writeFileSync(${JSON.stringify(statsPath)}, JSON.stringify(stats));
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
`);
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const server = spawn(process.execPath, ['--require', mockPath, path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser;
  let page;
  let output = '';
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Server timed out: ${output}`)), 30000);
      const read = (chunk) => { output += chunk; if (String(chunk).includes('Ready in')) { clearTimeout(timer); resolve(); } };
      server.stdout.on('data', read);
      server.stderr.on('data', read);
      server.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Server exited ${code}: ${output}`)); });
    });
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || [
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ].find((file) => fs.existsSync(file)) || puppeteer.executablePath();
    browser = await puppeteer.launch({ executablePath, headless: true });
    page = await browser.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(60000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setRequestInterception(true);
    const base = `http://127.0.0.1:${port}`;
    page.on('request', (request) => {
      if (request.url().startsWith(base) || request.url().startsWith('data:')) request.continue();
      else if (request.url().includes('/auth/session')) request.respond({ status: 200, contentType: 'application/json', body: '{}' });
      else request.abort();
    });
    const stats = () => JSON.parse(fs.readFileSync(statsPath, 'utf8'));
    const ready = () => page.waitForFunction(() => {
      const params = new URLSearchParams(location.search);
      const queryKey = JSON.stringify(['section', location.pathname.slice(1), params.get('query') || '', params.get('folder') || 'root', Number(params.get('offset') || 0)]);
      return !document.querySelector('[aria-label="Loading workspace"],[aria-busy="true"]') && Object.keys(sessionStorage).some(key => key.startsWith('cloudence.workspace.v1:') && decodeURIComponent(key).endsWith(queryKey) && JSON.parse(sessionStorage.getItem(key)).cachedAt > performance.timeOrigin);
    });
    await page.setCookie({ name: '__session', value: 'mock-session', url: base });
    await page.goto(`${base}/documents`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    await ready();
    const firstReads = stats().reads;
    await page.click('a[aria-label="Open folder Invoices"]');
    await page.waitForSelector('button[aria-label="Folder actions for Invoices"]');
    await ready();
    assert.equal(stats().reads, firstReads + 1);
    await page.click('nav[aria-label="Folder breadcrumb"] a[href^="/documents"]');
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    await ready();
    assert.equal(stats().reads, firstReads + 1, 'fresh root listing must not refetch');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    await ready();
    await page.waitForFunction(()=>!document.querySelector('[aria-label="Loading workspace"]'));
    await page.waitForFunction(() => Object.keys(sessionStorage).some(key => key.startsWith('cloudence.workspace.v1:') && decodeURIComponent(key).endsWith('["section","documents","","root",0]') && JSON.parse(sessionStorage.getItem(key)).cachedAt > performance.timeOrigin));
    assert.equal(stats().reads, firstReads + 2, 'reload must revalidate restored metadata once');

    await page.setOfflineMode(true);
    await page.click('a[aria-label="Open folder Invoices"]');
    await page.waitForSelector('button[aria-label="Folder actions for Invoices"]');
    assert.ok(await page.$('button[aria-label="Folder actions for Invoices"]'), 'saved folders remain available offline');
    await page.click('nav[aria-label="Folder breadcrumb"] a[href^="/documents"]');
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    assert.equal(stats().reads, firstReads + 2);
    await page.setOfflineMode(false);
    await ready();

    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await ready();
    assert.equal(stats().reads, firstReads + 2, 'reconnect and focus must reuse the confirmed current listing');

    await page.click('button[aria-label="Create new folder"]');
    await page.waitForSelector('#folder-name');
    await page.type('#folder-name', 'Archive');
    await page.evaluate(() => Array.from(document.querySelectorAll('button')).find((button) => button.textContent === 'Create folder').click());
    await page.waitForSelector('a[aria-label="Open folder Archive"]');
    await ready();
    await page.waitForSelector('a[aria-label="Open folder Archive"]:not([aria-disabled="true"])');
    assert.equal(stats().writes, 1);
    assert.ok(stats().reads > firstReads + 1, 'mutations must refresh the listing');

    const beforeStale = stats().reads;
    await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('cloudence.workspace.v1:')).forEach((key) => {
      const entry = JSON.parse(sessionStorage.getItem(key));
      entry.cachedAt = Date.now() - 61000;
      sessionStorage.setItem(key, JSON.stringify(entry));
    }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('a[aria-label="Open folder Archive"]');
    await ready();
    assert.equal(stats().reads, beforeStale + 1, 'stale restored data must revalidate');
    assert.deepEqual(errors, []);
    console.log('Browser cache passed: navigation, reload, offline folders, reconnect, forced refresh, mutation invalidation, and stale revalidation.');
  } catch (error) {
    if (page) console.log(await page.evaluate(() => ({ url: location.href, text: document.body.innerText })));
    console.log(output);
    throw error;
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) { const exit = new Promise((resolve) => server.once('exit', resolve)); server.kill(); await exit; }
    for (const file of [mockPath, statsPath]) if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(temp);
  }
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..');
const puppeteer = process.env.PUPPETEER_MODULE
  ? require(process.env.PUPPETEER_MODULE)
  : createRequire(path.resolve(root, '../chefu-inc-backend/package.json'))('puppeteer');

test('Clarity starts only with consent on the signed-out homepage', { timeout: 120_000 }, async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudence-homepage-'));
  const mock = path.join(temp, 'mock-api.cjs');
  fs.writeFileSync(mock, `
    const original = global.fetch;
    global.fetch = async (input, init = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url || String(input));
      if (['localhost', '127.0.0.1'].includes(url.hostname)) return original(input, init);
      if (url.pathname === '/auth/me') return new Response(JSON.stringify({
        user: { uid: 'homepage-test', email: 'homepage@example.test', displayName: 'Test User' }
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      throw new Error('External requests are disabled in homepage tests: ' + url.pathname);
    };
  `);
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--require', mock, path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser;
  try {
    await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('Server did not start: ' + output)), 30_000);
      const read = chunk => {
        output += chunk;
        if (output.includes('Ready in')) { clearTimeout(timer); resolve(); }
      };
      server.stdout.on('data', read); server.stderr.on('data', read);
      server.once('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code + output)); });
    });
    const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const executablePath = process.env.BROWSER_EXECUTABLE_PATH || (fs.existsSync(edge) ? edge : undefined);
    browser = await puppeteer.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setRequestInterception(true);
    let clarityLoads = 0;
    async function expectClarityLoads(expected) {
      for (let attempts = 0; clarityLoads < expected && attempts < 60; attempts++) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.equal(clarityLoads, expected);
    }
    page.on('request', request => {
      if (request.url().startsWith('https://www.clarity.ms/tag/')) {
        clarityLoads++;
        return request.respond({ status: 200, contentType: 'application/javascript', body: '' });
      }
      const accountOrigin = new URL(process.env.NEXT_PUBLIC_ACCOUNT_APP_URL || 'https://myaccount.chefu.co.za').origin;
      if (request.isNavigationRequest() && request.url().startsWith(accountOrigin + '/login?')) {
        return request.respond({ status: 200, contentType: 'text/html', body: '<h1>Mock account sign-in</h1>' });
      }
      if (request.url().startsWith(base + '/_vercel/')) return request.respond({ status: 200, contentType: 'application/javascript', body: '' });
      return request.url().startsWith(base) || request.url().startsWith('data:')
        ? request.continue() : request.abort();
    });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const findButton = async text => {
      await page.waitForSelector('footer details[data-homepage-privacy] > summary', { visible: true });
      await page.$eval('footer details[data-homepage-privacy]', details => {
        if (!details.open) details.querySelector('summary').click();
      });
      await page.waitForFunction(wanted => [...document.querySelectorAll('button')]
        .some(button => button.textContent.trim() === wanted), { timeout: 8000 }, text);
      await page.evaluate(wanted => {
        const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === wanted);
        if (!button) throw new Error('Missing analytics control: ' + wanted);
        button.click();
      }, text);
    };
    await page.waitForSelector('footer details[data-homepage-privacy] > summary', { visible: true });
    assert.equal(await page.$eval('footer details[data-homepage-privacy]', details => details.open), false);
    assert.equal(clarityLoads, 0, 'Clarity does not load before opt-in');
    await findButton('No thanks');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(clarityLoads, 0, 'Denial is respected across reloads');
    await findButton('Allow homepage analytics');
    await page.waitForFunction(() => typeof window.clarity === 'function');
    await expectClarityLoads(1);
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.$eval(
      'header a[href="/sign-in"]', link => link.click()
    )]);
    assert.equal(await page.evaluate(() => typeof window.clarity), 'undefined');
    assert.equal(clarityLoads, 1, 'Sign-in opens a new document and does not load Clarity');
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await expectClarityLoads(2);
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), findButton('Turn off homepage analytics')]);
    await page.waitForFunction(() => document.querySelector('[aria-label="Optional website analytics"]')?.textContent.includes('Allow homepage analytics'));
    assert.equal(await page.evaluate(() => typeof window.clarity), 'undefined');
    assert.equal(clarityLoads, 2, 'Revoking consent reloads without Clarity');
    await findButton('Allow homepage analytics');
    await expectClarityLoads(3);
    await page.setCookie({ name: '__session', value: 'mock-homepage-session', url: base });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('main a[href="/dashboard"]');
    assert.equal(await page.evaluate(() => typeof window.clarity), 'undefined');
    assert.equal(clarityLoads, 3, 'Signed-in homepage never loads Clarity');
    assert.equal(await page.$$eval('main a[href="/sign-up"]', nodes => nodes.length), 0);
    assert.ok(await page.$$eval('main a[href="/dashboard"]', nodes => nodes.length) >= 3);
    assert.deepEqual(errors, []);

  } finally {
    if (browser) { browser.disconnect(); browser.process()?.kill(); }
    if (server.exitCode === null) server.kill();
  }
});

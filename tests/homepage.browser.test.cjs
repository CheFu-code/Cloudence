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

test('homepage works across screen sizes, keyboard interactions, and account states', { timeout: 120_000 }, async t => {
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
    page.on('request', request => {
      if (request.url().startsWith('https://www.clarity.ms/tag/')) {
        clarityLoads++;
        return request.respond({ status: 200, contentType: 'application/javascript', body: '' });
      }
      return request.url().startsWith(base) || request.url().startsWith('data:')
        ? request.continue() : request.abort();
    });
    await page.setViewport({ width: 1440, height: 1000 });
    await page.goto(base, { waitUntil: 'networkidle0' });
    assert.equal(await page.$$eval('h1', nodes => nodes.length), 1);
    assert.equal(await page.$$eval('#faq details', nodes => nodes.length), 8);
    assert.match(await page.$eval('main', node => node.innerText), /Get started free/);
    const summary = await page.$('#faq details:nth-child(2) summary');
    await summary.focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#faq details:nth-child(2)').open);
    const focus = await summary.evaluate(node => ({ width: getComputedStyle(node).outlineWidth, style: getComputedStyle(node).outlineStyle }));
    assert.equal(focus.width, '2px'); assert.equal(focus.style, 'solid');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('#faq details:nth-child(2)').open);
    for (const width of [1440, 1024, 768, 640, 390, 320]) {
      await page.setViewport({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No page overflow at ${width}px`);
      const table = await page.$eval('#storage table', node => node.getBoundingClientRect().toJSON());
      assert.ok(table.x >= 0 && table.right <= width, `File limits fit at ${width}px`);
      if (width < 1024) {
        await page.evaluate(() => scrollTo(0, 0));
        const trigger = await page.$('button[aria-controls="mobile-nav-drawer"]');
        await trigger.click();
        await page.waitForSelector('#mobile-nav-drawer');
        assert.equal(await trigger.evaluate(node => node.getAttribute('aria-expanded')), 'true');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#mobile-nav-drawer', { hidden: true });
        assert.ok(await trigger.evaluate(node => document.activeElement === node));
      }
    }
    await page.setViewport({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(temp, 'mobile.png'), fullPage: true });
    await page.setViewport({ width: 1440, height: 1000 });
    await page.screenshot({ path: path.join(temp, 'desktop.png'), fullPage: true });
    const findButton = text => page.evaluate(wanted => {
      const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === wanted);
      if (!button) throw new Error('Missing analytics control: ' + wanted);
      button.click();
    }, text);
    assert.equal(clarityLoads, 0, 'Clarity does not load before opt-in');
    await findButton('No thanks');
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(clarityLoads, 0, 'Denial is respected across reloads');
    await findButton('Allow homepage analytics');
    await page.waitForFunction(() => typeof window.clarity === 'function');
    await page.waitForNetworkIdle();
    assert.equal(clarityLoads, 1, 'Clarity loads only after opt-in');
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.$eval(
      'header a[href="/sign-in"]', link => link.click()
    )]);
    assert.equal(await page.evaluate(() => typeof window.clarity), 'undefined');
    assert.equal(clarityLoads, 1, 'Sign-in opens a new document and does not load Clarity');
    await page.goto(base, { waitUntil: 'networkidle0' });
    assert.equal(clarityLoads, 2, 'Allowed choice persists on the public homepage');
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), findButton('Turn off homepage analytics')]);
    assert.equal(clarityLoads, 2, 'Revoking consent reloads without Clarity');
    await findButton('Allow homepage analytics');
    await page.waitForNetworkIdle();
    assert.equal(clarityLoads, 3);
    await page.setCookie({ name: '__session', value: 'mock-homepage-session', url: base });
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(clarityLoads, 3, 'Signed-in homepage never loads Clarity');
    assert.equal(await page.$$eval('main a[href="/sign-up"]', nodes => nodes.length), 0);
    assert.ok(await page.$$eval('main a[href="/dashboard"]', nodes => nodes.length) >= 3);
    assert.deepEqual(errors, []);
    t.diagnostic('Desktop and mobile screenshots: ' + temp);
  } finally {
    if (browser) { browser.disconnect(); browser.process()?.kill(); }
    if (server.exitCode === null) server.kill();
  }
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const os = require('node:os');
const { test } = require('node:test');
const webRoot = path.resolve(__dirname, '..');
// Use the workspace's existing browser tooling; standalone checkouts can set PUPPETEER_MODULE.
const puppeteer = process.env.PUPPETEER_MODULE ? require(process.env.PUPPETEER_MODULE) : createRequire(path.resolve(webRoot, '../chefu-inc-backend/package.json'))('puppeteer');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudence-folder-test-'));
const mockPath = path.join(temp, 'mock-api.cjs');
fs.writeFileSync(mockPath, `
const originalFetch = global.fetch;
const folders = [];
const file = {id:'file-1',name:'report.pdf',type:'document',extension:'pdf',url:'https://api.chefu.co.za/cloudence/files/file-1/content',size:123,owner:{id:'test-user',email:'test@example.com',fullName:'Test User'},users:[],isOwner:true,createdAt:'2026-10-14T00:00:00Z',updatedAt:'2026-10-14T00:00:00Z',folderId:null};
const files = [file, {...file, id:'file-2', name:'notes.pdf'}];
global.fetch = async (input, init = {}) => {
 const url = new URL(typeof input === 'string' ? input : input.url || String(input));
 if (['127.0.0.1','localhost'].includes(url.hostname)) return originalFetch(input, init);
 const method = init.method || 'GET';
 const body = init.body ? JSON.parse(init.body) : {};
 let data;
 if (url.pathname === '/auth/me') data = { user: {uid:'test-user',email:'test@example.com',displayName:'Test User'} };
 else if (url.pathname === '/cloudence/files/usage') data = { plan:'free', expiresAt:null, used:0, all:2147483648 };
 else if (url.pathname === '/cloudence/bookmarks') data = { starred:[], pinned:[], folders };
 else if (url.pathname === '/cloudence/files' && method === 'GET') data = {total:2,documents:files.filter(file=>!url.searchParams.get('folder') || url.searchParams.get('folder')===file.folderId),folders:folders.filter(f=>f.section===url.searchParams.get('section'))};
 else if (url.pathname === '/cloudence/files/folders' && method === 'POST') { folders.push({id:'folder-'+(folders.length+1),name:body.name,section:body.section,createdAt:new Date().toISOString()}); data={status:'success'}; }
 else if (url.pathname === '/cloudence/files/file-1/folder' && method === 'PATCH') { file.folderId = body.folderId; data={status:'success'}; }
 else if (url.pathname === '/cloudence/files/folders/move' && method === 'POST') {files.filter(file=>body.fileIds.includes(file.id)).forEach(file=>file.folderId=body.folderId);data={status:'success',moved:body.fileIds.length};}
 else if (url.pathname === '/cloudence/files/folders/cleanup' && method === 'POST') data={status:'success',cleaned:0,checked:0,remaining:0};
 else if (url.pathname === '/cloudence/files/folders/folder-1' && method === 'DELETE') {folders.splice(folders.findIndex(f=>f.id==='folder-1'),1);files.forEach(file=>{if(file.folderId==='folder-1')file.folderId=null;});data={status:'success'};}
 else if (url.pathname === '/cloudence/files/folders/folder-1' && method === 'PATCH') {folders[0].name=body.name;data={status:'success'};}
 else throw new Error('Unexpected mock API request '+method+' '+url.pathname);
 return new Response(JSON.stringify(data), {status:200, headers:{'Content-Type':'application/json'}});
};
`);

async function main() {
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const server = spawn(process.execPath, ['--require', mockPath, path.join(webRoot, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port), '-H', '127.0.0.1'], {cwd:webRoot,stdio:['ignore','pipe','pipe']});
  let browser;
  let page;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Next server timed out')), 60000);
      const read = chunk => {if(String(chunk).includes('Ready in')) {clearTimeout(timer);resolve();}};
      server.stdout.on('data',read); server.stderr.on('data',read);
      server.once('exit',code=>{clearTimeout(timer);reject(new Error('Next exited '+code));});
    });
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>fs.existsSync(file)) || puppeteer.executablePath();
    browser = await puppeteer.launch({executablePath,headless:true});
    page = await browser.newPage();
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(60000);
    page.setDefaultNavigationTimeout(30000);
    await page.setRequestInterception(true);
    page.on('request', request => {
      if(request.url().startsWith('http://127.0.0.1:'+port) || request.url().startsWith('data:')) request.continue();
      else request.abort();
    });
    const base = 'http://127.0.0.1:'+port;
    await page.setCookie({name:'__session',value:'mock-session',url:base});
    await page.goto(base+'/documents?sort=name-asc',{waitUntil:'domcontentloaded'});
    const clickText = async text => {
      const control = await page.waitForFunction(text => {
        const layers = Array.from(document.querySelectorAll('[role="dialog"],[role="menu"]'))
          .filter(layer => layer.getClientRects().length && layer.getAttribute('data-state') !== 'closed').reverse();
        for (const root of layers.length ? layers : [document]) {
          const match = Array.from(root.querySelectorAll('button,a,[role="menuitem"]')).find(element =>
            element.getClientRects().length && !element.disabled && element.getAttribute('aria-disabled') !== 'true' && element.textContent.trim() === text);
          if (match) return match;
        }
        return false;
      }, {}, text);
      const element = control.asElement();
      assert.ok(element);
      await element.click();
      await control.dispose();
    };
    await clickText('New folder');
    await page.waitForSelector('input[placeholder="e.g. Invoices"]');
    if (process.env.FOLDER_SCREENSHOT) await page.screenshot({ path: process.env.FOLDER_SCREENSHOT });
    await page.type('input[placeholder="e.g. Invoices"]','Invoices');
    await clickText('Create folder');
    await page.waitForSelector('a[aria-label="Open folder Invoices"]:not([aria-disabled="true"])');
    await page.waitForFunction(()=>!document.querySelector('button[aria-label="Create new folder"]')?.disabled);
    assert.ok(await page.$('button[aria-label="Create new folder"]'));
    assert.ok(await page.$('article a[aria-label="Open folder Invoices"]'));
    await clickText('New folder');
    await page.waitForSelector('input[placeholder="e.g. Invoices"]');
    await page.type('input[placeholder="e.g. Invoices"]','Archive');
    await clickText('Create folder');
    await page.waitForSelector('a[aria-label="Open folder Archive"]:not([aria-disabled="true"])');
    await page.waitForFunction(()=>!document.querySelector('button[aria-label="Create new folder"]')?.disabled);
    await page.type('input[aria-label="Search folders"]','Invoice');
    await page.waitForFunction(()=>!document.querySelector('a[href*="folder=folder-2"]'));
    await page.click('input[aria-label="Search folders"]',{clickCount:3});
    await page.keyboard.press('Backspace');
    await page.select('select[aria-label="Sort folders"]','name-desc');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('a[href*="folder="]'))[0]?.getAttribute('aria-label')==='Open folder Invoices');
    await page.click('button[aria-label="Actions for report.pdf"]');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(e=>e.textContent.trim()==='Move to'));
    await page.evaluate(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).find(e=>e.textContent.trim()==='Move to').click());
    await page.waitForSelector('[role="dialog"] select');
    await page.select('[role="dialog"] select','folder-1');
    await clickText('move');
    await page.waitForFunction(()=>!document.querySelector('input[aria-label="Select report.pdf"]'));
    await page.waitForFunction(()=>getComputedStyle(document.body).pointerEvents!=='none' && document.querySelectorAll('[role="dialog"],[role="menu"]').length===0);
    assert.ok(await page.$('input[aria-label="Select notes.pdf"]'));
    await page.click('a[aria-label="Open folder Invoices"]');
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    await page.click('button[aria-label="Actions for report.pdf"]');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(e=>e.textContent.trim()==='Move to'));
    await page.evaluate(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).find(e=>e.textContent.trim()==='Move to').click());
    await page.waitForSelector('[role="dialog"] select');
    assert.equal(await page.$eval('[role="dialog"] select', element=>Array.from(element.options).some(option=>option.value==='folder-1')), false, 'current folder must not be a move destination');
    assert.equal(await page.$eval('.modal-submit-button', element=>element.disabled), true);
    await clickText('Cancel');
    await page.waitForFunction(()=>getComputedStyle(document.body).pointerEvents!=='none' && document.querySelectorAll('[role="dialog"],[role="menu"]').length===0);
    await page.click('nav[aria-label="Folder breadcrumb"] a[href^="/documents"]');
    await page.waitForFunction(()=>!document.querySelector('input[aria-label="Select report.pdf"]') && document.querySelector('input[aria-label="Select notes.pdf"]'));
    await page.evaluate(()=>document.querySelectorAll('button[aria-label="Dismiss notification"]').forEach(button=>button.click()));
    await page.waitForFunction(()=>!document.querySelector('.app-toast[data-state="open"]'));
    await page.waitForSelector('input[aria-label="Select notes.pdf"]:not(:disabled)');
    await page.click('input[aria-label="Select notes.pdf"]');
    await page.waitForSelector('button[aria-label="Selected file actions"]');
    await page.click('button[aria-label="Selected file actions"]');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Move to' && item.getClientRects().length > 0));
    const moveItem = await page.evaluateHandle(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).find(item=>item.textContent.trim()==='Move to' && item.getClientRects().length > 0));
    await moveItem.hover();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Invoices'));
    assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Outside folders')), false);
    await clickText('Invoices');
    await page.waitForFunction(()=>!document.querySelector('input[aria-label="Select notes.pdf"]'));
    await page.click('a[aria-label="Open folder Invoices"]');
    await page.waitForFunction(()=>document.querySelectorAll('[data-file-id]').length===2);
    assert.equal(await page.$('[data-file-id] span[title="Invoices"]'),null);
    assert.equal(await page.$eval('[data-file-id] .workspace-file-meta-size',node=>node.textContent), '123 Bytes');
    await page.evaluate(()=>document.querySelectorAll('button[aria-label="Dismiss notification"]').forEach(button=>button.click()));
    await page.waitForFunction(()=>!document.querySelector('.app-toast[data-state="open"]'));
    await page.waitForSelector('input[aria-label="Select report.pdf"]:not(:disabled)');
    await page.click('input[aria-label="Select report.pdf"]');
    await page.waitForSelector('button[aria-label="Selected file actions"]');
    await page.click('button[aria-label="Selected file actions"]');
    await page.evaluate(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).find(item=>item.textContent.trim()==='Move to' && item.getClientRects().length > 0).focus());
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Outside folders'));
    assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Invoices')),false);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.click('button[aria-label="Clear selection"]');
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('folder')==='folder-1' && document.body.innerText.includes('report.pdf'));
    assert.equal(await page.evaluate(()=>new URL(location.href).searchParams.get('sort')), 'name-asc');
    await page.click('button[aria-label="Folder actions for Invoices"]');
    await clickText('Rename');
    try { await page.waitForSelector('input[placeholder="e.g. Invoices"]', {timeout:5000}); }
    catch (error) {
      console.log(await page.evaluate(()=>({text:document.body.innerText, pointerEvents:getComputedStyle(document.body).pointerEvents,menus:document.querySelectorAll('[role="menu"]').length,dialogs:document.querySelectorAll('[role="dialog"]').length,rename:document.querySelector('button[aria-label="Folder actions for Invoices"]')?.outerHTML})));
      await page.screenshot({path:path.join(temp,'failure.png'),fullPage:true});
      throw error;
    }
    await page.focus('input[placeholder="e.g. Invoices"]');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.type('input[placeholder="e.g. Invoices"]','Work');
    await clickText('Save changes');
    await page.waitForSelector('button[aria-label="Folder actions for Work"]');
    await page.click('button[aria-label="Folder actions for Work"]');
    await clickText('Delete');
    await clickText('Delete folder');
    await page.waitForFunction(()=>location.pathname==='/documents' && !new URL(location.href).searchParams.has('folder') && document.body.innerText.includes('report.pdf'));
    assert.equal(await page.$('button[aria-label="Folder actions for Work"]'),null);
    await page.waitForFunction(()=>getComputedStyle(document.body).pointerEvents!=='none');
    await page.click('button[aria-label="Folder tools"]');
    await clickText('Clean up folders');
    await page.waitForFunction(()=>document.body.innerText.includes('Folder cleanup complete'));
    await page.setViewport({width:375,height:812,isMobile:true,hasTouch:true});
    await page.waitForSelector('input[aria-label="Select report.pdf"]');
    await page.evaluate(()=>document.querySelectorAll('button[aria-label="Dismiss notification"]').forEach(button=>button.click()));
    await page.waitForFunction(()=>!document.querySelector('.app-toast[data-state="open"]'));
    await page.tap('input[aria-label="Select report.pdf"]');
    await page.waitForSelector('button[aria-label="Selected file actions"]');
    await page.tap('button[aria-label="Selected file actions"]');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="menuitem"]')).some(item=>item.textContent.trim()==='Move to' && item.getClientRects().length > 0));
    await clickText('Move to');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="dialog"] button')).some(item=>item.textContent.trim()==='Archive'));
    const pickerBounds = await page.$eval('[role="dialog"]', node => { const rect = node.getBoundingClientRect(); return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom}; });
    assert.ok(pickerBounds.left >= 0 && pickerBounds.right <= 375 && pickerBounds.top >= 0 && pickerBounds.bottom <= 812, 'mobile folder picker must stay inside the viewport');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const pictures = process.env.TEST_SCREENSHOTS_DIR || path.join(os.tmpdir(),'cloudence-ui-review');
    fs.mkdirSync(pictures,{recursive:true});
    await page.screenshot({path:path.join(pictures,'workspace-mobile-actions.png')});
    console.log('Browser flow passed: folder search/sort, single and bulk moves, Unfiled, focus restoration, rename, delete, and cleanup.');
  } catch (error) {
    if (page) console.log(await page.evaluate(()=>({url:location.href, text:document.body.innerText, actions:document.querySelector('button[aria-label="Selected file actions"]')?.outerHTML,active:document.activeElement?.outerHTML,inputs:Array.from(document.querySelectorAll('input[type="checkbox"]')).map(input=>input.getAttribute('aria-label')),pointerEvents:getComputedStyle(document.body).pointerEvents})));
    throw error;
  } finally {
    if(browser) await browser.close();
    if(server.exitCode===null) {const exited=new Promise(resolve=>server.once('exit',resolve));server.kill();await exited;}
    fs.unlinkSync(mockPath);
    if (fs.readdirSync(temp).length === 0) fs.rmdirSync(temp);
  }
}
test('folder organization works in the production browser without leaving the page locked', { timeout: 180000 }, main);

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const { createCanvas } = require('@napi-rs/canvas');
const root = path.resolve(__dirname, '..');
const backend = createRequire(path.resolve(root, '../chefu-inc-backend/package.json'));

function pdfFixture() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 2 /Kids [3 0 R 5 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',
    '',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (const [index, title] of [[3, 'Cloudence preview page one'], [5, 'Cloudence preview page two']]) {
    const commands = `BT /F1 20 Tf 40 740 Td (${title}) Tj ET`;
    objects[index] = `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`;
  }
  let output = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(output);
}

test('private previews stay in app, reuse image bytes, render real PDFs, stream media, and release resources', { timeout: 120000 }, async () => {
  const fixtures = {
    'next/dynamic': `import React from 'react';export default function dynamic(load,{loading:Loading}={}){const Component=React.lazy(load);return props=><React.Suspense fallback={Loading?<Loading/>:null}><Component {...props}/></React.Suspense>}`,
    '@/components/WorkspaceCacheProvider': `export const useWorkspaceAccount=()=> 'preview-test';`,
    '@/lib/utils': `export const convertFileSize=size=>size+' bytes';`,
    '../LazyFileActions': `import React from 'react';import {MoreHorizontal} from 'lucide-react';export default ({file,onActionComplete})=><button type='button' aria-label={'Actions for '+file.name} onClick={()=>setTimeout(()=>onActionComplete?.(),1000)} className='flex size-8 shrink-0 items-center justify-center rounded-md text-slate-400'><MoreHorizontal className='size-4'/></button>;`,
    '@/lib/actions/file.actions': `export const getFileDownloadUrl=async id=>{window.downloadRequests=(window.downloadRequests||0)+1;await new Promise(resolve=>setTimeout(resolve,200));return {downloadUrl:'/download/'+id}};`,
  };
  const bundle = await backend('esbuild').build({
    stdin: { contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {AppMotionProvider} from './components/AppMotionProvider';import {FilePreviewProvider} from './components/FilePreviewProvider';import {FilePreviewLink} from './components/FilePreviewLink';import {activateImagePreviewCache} from './lib/cache/image-preview-cache';activateImagePreviewCache('preview-test');const files=[['image','png'],['pdf','pdf'],['video','webm'],['audio','wav'],['text','txt'],['unsupported','html'],['broken','png'],['large','pdf']];createRoot(document.getElementById('root')).render(<AppMotionProvider><FilePreviewProvider><main id='main-content' tabIndex={-1}>{files.map(([id,extension])=><FilePreviewLink key={id} file={{$id:id,name:id+'.'+extension,type:id,isOwner:true,extension,url:location.origin+'/files/'+id+'/content',size:id==='large'?200*1024**2:1000}} className='m-2 inline-block rounded border p-2' data-open={id}>{id}</FilePreviewLink>)}</main></FilePreviewProvider></AppMotionProvider>);`, resolveDir: root, loader: 'tsx' },
    bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', external: ['pdfjs-dist'], define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{ name: 'fixtures', setup(build) {
      build.onResolve({ filter: /.*/ }, args => Object.hasOwn(fixtures, args.path) ? { path: args.path, namespace: 'fixture' } : undefined);
      build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents: fixtures[args.path], loader: 'tsx', resolveDir: root }));
    } }],
  });
  const css = await require('postcss')([require('tailwindcss')(path.join(root, 'tailwind.config.ts'))]).process(fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8'), { from: path.join(root, 'app/globals.css') });
  const canvas = createCanvas(900, 600), context = canvas.getContext('2d');
  context.fillStyle = '#0f766e'; context.fillRect(0, 0, 900, 600); context.fillStyle = 'white'; context.font = '48px sans-serif'; context.fillText('Cloudence preview', 100, 300);
  const image = canvas.toBuffer('image/png'), pdf = pdfFixture();
  const wav = Buffer.alloc(44 + 8000);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40); wav.fill(128, 44);
  const requests = [], errors = [], external = [];
  // Half-second 160x90 VP8 WebM generated with ffmpeg; no runtime encoder needed.
  const video = Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwH/////////EU2bdKtNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEj7AEAAAAAAABoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjMuMS4xMDFXQYxMYXZmNjMuMS4xMDFEiYhAf0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WI2QH+78EhNy6cgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QF9eEA4JCwgaC6gVqagQJVsIRVuYEBElTDZ9Zzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYzLjEuMTAxc3OxY8CLY8WI2QH+78EhNy5nyKBFo4dFTkNPREVSRIeTTGF2YzYzLjEuMTAxIGxpYnZweB9DtnVAwueBAKPVgQAAgPAFAJ0BKqAAWgAARwiFhYiFhIgCAgJ1qgP4AgaaFqTnr0ZeI569GXiOevRl4jnr0ZeI569GXiOUAP77aJf/PTNeYP8nP/25H+3I/25H/7bCAKOYgQBkABECAAUQrAAYABhYL/QACICBAAAAo5iBAMgAEQIABRCsABgAGFgv9AAIgIEAAACjmIEBLAARAgAFEKwAGAAYWC/0AAiAgQAAAKOYgQGQABECAAUQrAAYABhYL/QACICBAAAA', 'base64');
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    requests.push(pathname);
    if (pathname === '/') { res.setHeader('Content-Type', 'text/html'); res.end(`<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'><script type='importmap'>{"imports":{"pdfjs-dist":"/pdf.mjs"}}</script><style>${css.css}body{font-family:Arial,sans-serif}</style><div id='root'></div><script type='module' src='/preview.js'></script>`); return; }
    if (pathname === '/preview.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].text); return; }
    if (pathname === '/pdf.mjs' || pathname.startsWith('/ocr-assets/')) {
      const file = pathname === '/pdf.mjs' ? path.join(root, 'node_modules/pdfjs-dist/build/pdf.mjs') : path.join(root, 'public', pathname);
      if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', file.endsWith('.mjs') ? 'text/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'); fs.createReadStream(file).pipe(res); return;
    }
    const kind = pathname.split('/')[2];
    const payload = { image, pdf, audio: wav, video, text: Buffer.from('<script>window.uploadExecuted=true</script>\nPlain document text') }[kind];
    if (payload) {
      res.setHeader('Content-Type', { image: 'image/png', pdf: 'application/pdf', audio: 'audio/wav', video: 'video/webm', text: 'text/plain' }[kind]);
      res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('Accept-Ranges', 'bytes');
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
      if (range) { const start = Number(range[1]), end = Math.min(payload.length - 1, range[2] ? Number(range[2]) : payload.length - 1); res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${payload.length}`, 'Content-Length': end - start + 1 }); res.end(payload.subarray(start, end + 1)); }
      else { res.setHeader('Content-Length', payload.length); res.end(payload); }
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await backend('puppeteer').launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (!request.url().startsWith(origin) && !request.url().startsWith('blob:') && !request.url().startsWith('data:')) external.push(request.url()); });
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(origin); await page.waitForSelector('[data-open="image"]');
    assert.equal(requests.some(url => url.startsWith('/files/')), false, 'No file bytes fetched before opening');
    const open = async kind => { await page.click(`[data-open="${kind}"]`); await page.waitForSelector('[role="dialog"]'); };
    const close = async () => { await page.keyboard.press('Escape'); await page.waitForSelector('[role="dialog"]', { hidden: true }); };
    await open('image');
    await page.waitForFunction(() => document.querySelector('[role="dialog"] img')?.naturalWidth === 900);
    assert.equal(new URL(page.url()).pathname, '/');
    for (const label of ['Zoom in', 'Rotate clockwise', 'Fit to screen']) await page.click(`[aria-label="${label}"]`);
    const folder = path.join(os.tmpdir(), 'cloudence-preview-review'); fs.mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: path.join(folder, 'desktop.png') });
    for (const width of [375, 320]) {
      await page.setViewport({ width, height: 701 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'No mobile page overflow');
      const rect = await page.$eval('[role="dialog"]', node => ({ width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height }));
      assert.equal(Math.round(rect.width), width); assert.equal(Math.round(rect.height), 701);
      assert.equal(await page.$eval('[aria-label="Close preview"]', node => { const box = node.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; }), true, 'Close remains visible on small screens');
    }
    await page.setViewport({ width: 375, height: 701 }); await page.screenshot({ path: path.join(folder, 'mobile.png') });
    await page.click('[aria-label="Close preview"]'); await page.waitForSelector('[role="dialog"]', { hidden: true });
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-open')), 'image', 'Restores keyboard focus');
    await open('image'); await page.waitForSelector('[role="dialog"] img'); await page.click('[aria-label="Actions for image.png"]'); await close();
    assert.equal(requests.filter(url => url === '/files/image/content').length, 1, 'Repeat preview reuses private image cache');
    await open('pdf');
    await page.waitForSelector('[role="dialog"] canvas');
    await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('page one'));
    await page.click('[aria-label="Next page"]');
    await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('page two'));
    await new Promise(resolve => setTimeout(resolve, 1000));
    assert.ok(await page.$('[role="dialog"]'), 'A late action from the previous file does not close the current preview');
    await page.focus('[aria-label="Page number"]'); await page.keyboard.press('Backspace'); await page.keyboard.type('1'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('page one'));
    await page.click('[aria-label="Zoom in"]'); await page.waitForSelector('[role="dialog"] canvas');
    await page.screenshot({ path: path.join(folder, 'pdf-mobile.png') });
    await close();
    await open('text'); await page.waitForSelector('pre');
    assert.ok(await page.$eval('pre', node => node.textContent.includes('<script>'))); assert.equal(await page.evaluate(() => window.uploadExecuted), undefined); await close();
    for (const kind of ['video', 'audio']) {
      await open(kind);
      try { await page.waitForFunction(() => document.querySelector('video,audio')?.readyState >= 1, { timeout: 10000 }); }
      catch (error) { throw new Error(`${kind} metadata failed (${video.length} video bytes): ${await page.$eval('[role="dialog"]', node => node.textContent)}; ${errors.join('; ')}`, { cause: error }); }
      await page.evaluate(async () => { window.previousMedia = document.querySelector('video,audio'); window.previousMedia.muted = true; await window.previousMedia.play(); });
      await close();
      assert.equal(await page.evaluate(() => window.previousMedia.paused && !window.previousMedia.hasAttribute('src')), true, 'Close stops playback and releases the source');
    }
    for (const kind of ['unsupported', 'large']) { await open(kind); await page.waitForSelector('[role="dialog"]'); assert.equal(await page.$('iframe,object,embed'), null); await close(); assert.equal(requests.filter(url => url === `/files/${kind}/content`).length, 0); }
    await open('broken'); await page.waitForSelector('[role="alert"]'); await close();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await open('image'); await page.click('[aria-label="Download file"]'); await close();
    await new Promise(resolve => setTimeout(resolve, 250));
    assert.equal(requests.filter(url => url.startsWith('/download/')).length, 0, 'Closing cancels late download navigation');
    assert.equal(await page.evaluate(() => window.downloadRequests), 1);
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    console.log('Preview screenshots:', folder);
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
});

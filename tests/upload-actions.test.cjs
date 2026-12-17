const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const files = load('lib/cloudence-file.ts');
const clientDependencies = { '@/lib/cloudence-file': files,
  '@/lib/cache/browser-workspace': { activeWorkspaceAccount: () => 'account-1' } };
const queue = load('lib/upload-queue.ts');
const validation = load('lib/upload-validation.ts', { '@/constants': { BLOCKED_EXTENSIONS: new Set(['exe', 'js']), MAX_FILE_SIZE: 50 * 1024 * 1024 } });
const { UploadError } = load('lib/client-api.ts', clientDependencies);
const example = { isOwner: true, id: 'file-1', name: 'report.pdf', extension: 'pdf', users: ['alice@example.com', 'bob@example.com'] };

function installXHR(t, send) {
  const original = global.XMLHttpRequest;
  const requests = [];
  global.XMLHttpRequest = class {
    constructor() { this.upload = {}; this.headers = {}; requests.push(this); }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) {
      this.body = body;
      Promise.resolve().then(() => send(this)).then(async (response) => {
        if (this.aborted) return;
        this.status = response.status;
        this.responseText = await response.text();
        this.onload();
      }).catch(() => { if (!this.aborted) this.onerror(); });
    }
    abort() { this.aborted = true; this.onabort?.(); }
  };
  t.after(() => {
    if (original === undefined) delete global.XMLHttpRequest;
    else global.XMLHttpRequest = original;
  });
  return requests;
}

test('uploads larger than the action limit go straight to the API as credentialed multipart', async (t) => {
  let receivedBytes = 0;
  let contentType;
  const server = http.createServer(async (request, response) => {
    contentType = request.headers['content-type'];
    for await (const chunk of request) receivedBytes += chunk.length;
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ ...example, sha256: 'private', ownerId: 'private' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const nativeFetch = global.fetch;
  const requests = installXHR(t, (xhr) => nativeFetch(`http://127.0.0.1:${server.address().port}/cloudence/files`, {
    method: xhr.method, headers: xhr.headers, body: xhr.body,
  }));
  const client = load('lib/client-api.ts', clientDependencies);
  const file = new File([new Uint8Array(6 * 1024 * 1024)], 'large.mp4', { type: 'video/mp4' });
  const result = await client.uploadFile(file, { folderId: 'folder-1' });
  const xhr = requests[0];
  assert.match(xhr.url, /\/cloudence\/files$/);
  assert.equal(xhr.withCredentials, true);
  assert.equal(xhr.method, 'POST');
  assert.equal(xhr.body.get('file').size, file.size);
  assert.equal(xhr.body.get('name'), file.name);
  assert.equal(xhr.body.get('folderId'), 'folder-1');
  assert.ok(receivedBytes > file.size);
  assert.match(contentType, /^multipart\/form-data; boundary=/);
  assert.equal(new Headers(xhr.headers).has('content-type'), false);
  assert.equal(xhr.headers['x-chefu-app'], 'cloudence');
  assert.equal(xhr.headers['x-chefu-account'], 'account-1');
  assert.equal(result.$id, 'file-1');
  assert.equal('sha256' in result, false);
});

test('upload and sign-out failures expose API and network errors', async (t) => {
  const client = load('lib/client-api.ts', clientDependencies);
  let networkError = false;
  installXHR(t, async () => {
    if (networkError) throw new Error('Network unavailable');
    return new Response(JSON.stringify({ message: 'API unavailable' }), { status: 503 });
  });
  t.mock.method(global, 'fetch', async () => ({ ok: false, json: async () => ({ message: 'API unavailable' }) }));
  await assert.rejects(client.uploadFile(new File(['x'], 'test.txt')), /API unavailable/);
  await assert.rejects(client.signOutUser(), /API unavailable/);
  networkError = true;
  await assert.rejects(client.uploadFile(new File(['x'], 'test.txt')), /connection/);
  global.fetch = async () => { throw new Error('Network unavailable'); };
  await assert.rejects(client.signOutUser(), /Network unavailable/);
});

test('duplicate lookup sends only a fingerprint and size using the authenticated session', async t => {
  const client = load('lib/client-api.ts', clientDependencies);
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.match(url, /\/cloudence\/files\/upload-check$/);
    assert.equal(options.credentials, 'include'); assert.equal(options.cache, 'no-store');
    assert.deepEqual(JSON.parse(options.body), { sha256: 'b'.repeat(64), size: 1024 });
    assert.equal(options.headers['Content-Type'], 'application/json');
    return new Response(JSON.stringify({ duplicate: true, name: 'existing.txt' }));
  });
  assert.deepEqual(await client.checkUploadDuplicate('b'.repeat(64), 1024), { duplicate: true, name: 'existing.txt' });
});

test('upload progress reaches the caller and cancellation aborts the request', async (t) => {
  const requests = installXHR(t, () => new Promise(() => {}));
  const client = load('lib/client-api.ts', clientDependencies);
  const progress = [];
  const controller = new AbortController();
  const upload = client.uploadFile(new File(['x'], 'test.txt'), { signal: controller.signal, onProgress: (value) => progress.push(value) });
  requests[0].upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
  assert.deepEqual(progress, [50]);
  controller.abort();
  await assert.rejects(upload, (error) => error.name === 'AbortError');
  assert.equal(requests[0].aborted, true);
  const early = new AbortController();
  early.abort();
  await assert.rejects(client.uploadFile(new File(['x'], 'test.txt'), { signal: early.signal }), (error) => error.name === 'AbortError');
  assert.equal(requests.length, 1);
});

function uploaderHarness(t, duplicate = false, uploadPlan = 'free', serverPlan = 'free') {
  const slots = [];
  let cursor = 0;
  let drop;
  let cleanup;
  const uploads = [];
  const revoked = [];
  let urls = 0;
  let refreshes = 0;
  let invalidations = 0;
  let planReads = 0;
  const scopes = [];
  const toasts = [];
  let dropOptions;
  let account = 'test-user';
  t.mock.method(URL, 'createObjectURL', () => `blob:preview-${urls++}`);
  t.mock.method(URL, 'revokeObjectURL', (url) => revoked.push(url));
  const slot = (initial) => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = initial;
    return index;
  };
  const adapters = {
    'react': {
      useState: (initial) => {
        const index = slot(initial);
        return [slots[index], (value) => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useRef: (initial) => slots[slot({ current: initial })],
      useCallback: (callback) => callback,
      useEffect: (callback) => { if (!cleanup) cleanup = callback(); },
    },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'react-dropzone': { useDropzone: (options) => { drop = options.onDrop; dropOptions = options; return { getRootProps: () => ({}), getInputProps: () => ({}) }; } },
    'next/image': 'Image',
    'next/navigation': { useRouter: () => ({ refresh: () => refreshes++ }) },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/Thumbnail': 'Thumbnail',
    '@/constants': { MAX_FILE_SIZE: 50 * 1024 * 1024 },
    '@/lib/utils': { cn: (...values) => values.join(' '), convertFileSize: size => `${size} Bytes`, getFileType: () => ({ type: 'document', extension: 'txt' }) },
    'motion/react': { motion: { div: 'div' } },
    '@animate-ui/react/utils/motion': { spring: { selection: {} }, useTempoTransition: value => value, useShouldReduceMotion: () => false },
    '@/hooks/use-toast': { useToast: () => ({ toast: (value) => toasts.push(value) }) },
    '@/components/WorkspacePlanProvider': { useWorkspaceFeatures: () => ({ uploadPlan }) },
    '@/lib/cache/browser-workspace': { activeWorkspaceAccount: () => account, beginWorkspaceMutation: () => ({ commit() {}, rollback() {} }), invalidateWorkspaceQueries: prefixes => scopes.push(prefixes) },
    '@/lib/ocr/upload-events': { indexUploadedFile() {} },
    '@/lib/upload-queue': queue,
    '@/lib/upload-validation': validation,
    '@/lib/upload-deduplication': load('lib/upload-deduplication.ts', { '@/lib/upload-fingerprint': { fingerprintUpload: async () => duplicate ? 'a'.repeat(64) : null } }),
    '@/lib/actions/file.actions': { getUploadPlan: async () => { planReads++; return serverPlan; }, refreshWorkspace: async () => { invalidations++; } },
    '@/lib/client-api': { UploadError, checkUploadDuplicate: async () => ({ duplicate, name: 'already.txt' }), uploadFile: (file, options) => new Promise((resolve, reject) => {
      uploads.push({ file, options, resolve, reject });
      options.signal.addEventListener('abort', () => reject(new DOMException('Canceled', 'AbortError')), { once: true });
    }) },
  };
  adapters["@/hooks/use-file-uploader"] = load("hooks/use-file-uploader.ts", adapters);
  const { default: Uploader } = load("components/FileUploader.tsx", adapters);
  const render = () => { cursor = 0; return Uploader({}); };
  const nodes = (node) => {
    if (!node || typeof node !== 'object') return [];
    if (Array.isArray(node)) return node.flatMap(nodes);
    return [node, ...nodes(node.props?.children)];
  };
  render();
  return { render, nodes, uploads, revoked, toasts, scopes, setAccount: value => { account = value; }, planReads: () => planReads, drop: (files) => drop(files), getDropOptions: () => dropOptions, refreshes: () => refreshes, invalidations: () => invalidations, cleanup: () => cleanup() };
}

test('a pending plan check cannot start transfers after unmount or an account change', async t => {
  for (const close of [true, false]) {
    let finishPlan;
    const plan = new Promise(resolve => { finishPlan = resolve; });
    const h = uploaderHarness(t, false, null, plan);
    const pending = h.drop([new File(['private'], 'report.txt')]);
    if (close) h.cleanup(); else h.setAccount('another-account');
    finishPlan('free');
    await pending;
    assert.equal(h.uploads.length, 0);
    assert.equal(h.invalidations(), 0);
    assert.equal(h.toasts.length, 0);
    if (!close) h.cleanup();
  }
});

test('canceling a preview aborts only that file and releases every preview URL', async (t) => {
  const h = uploaderHarness(t);
  const { render, nodes, uploads, revoked, drop, cleanup } = h;
  const batch = drop([new File(['one'], 'same.txt'), new File(['two'], 'same.txt')]);
  await new Promise(setImmediate);
  assert.equal(uploads.length, 2);
  uploads[0].options.onProgress(50);
  assert.equal(nodes(render()).filter((node) => node.type === 'progress')[0].props.value, 50);
  const cancel = nodes(render()).filter((node) => node.type === 'button')[0];
  cancel.props.onClick({ stopPropagation() {} });
  assert.equal(uploads[0].options.signal.aborted, true);
  assert.equal(uploads[1].options.signal.aborted, false);
  uploads[1].resolve(example);
  await batch;
  assert.deepEqual(revoked.sort(), ['blob:preview-0', 'blob:preview-1']);
  assert.equal(h.refreshes(), 0, 'confirmed uploads must not reload the layout');
  assert.equal(h.invalidations(), 1);
  assert.equal(nodes(render()).filter((node) => node.type === 'progress').length, 0);
  cleanup();
});

test('duplicate uploads show one explanatory toast without transfer or workspace refresh', async t => {
  const h = uploaderHarness(t, true);
  await h.drop([new File(['same'], 'report.txt')]);
  assert.equal(h.uploads.length, 0);
  assert.equal(h.toasts.length, 1);
  assert.equal(h.toasts[0].title, 'This file is already uploaded');
  assert.match(h.toasts[0].description, /report.txt.*No extra copy/);
  assert.equal(h.invalidations(), 0); assert.equal(h.refreshes(), 0);
  assert.equal(h.revoked.length, 1);
  h.cleanup();
});

test('logout navigates only after success and shows a red error toast on failure', async () => {
  const toasts = [];
  const navigations = [];
  let fail = true;
  let pending = false;
  const adapters = {
    'react': { useState: () => [pending, (value) => { pending = value; }] },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'next/image': 'Image',
    '@/components/ui/button': { Button: 'Button' },
    '@/hooks/use-toast': { useToast: () => ({ toast: (value) => toasts.push(value) }) },
    '@/lib/client-api': { signOutUser: async () => { if (fail) throw new Error('Sign-out unavailable'); } },
  };
  adapters["@/hooks/use-logout"] = load("hooks/use-logout.ts", adapters);
  const { LogoutButton } = load("components/LogoutButton.tsx", adapters);
  const previous = global.window;
  global.window = { location: { assign: (url) => navigations.push(url) } };
  try {
    await LogoutButton({}).props.onClick();
    assert.deepEqual(navigations, []);
    assert.equal(toasts[0].className, 'error-toast');
    assert.equal(toasts[0].description, 'Sign-out unavailable');
    assert.equal(pending, false);
    fail = false;
    await LogoutButton({ mobile: true }).props.onClick();
    assert.deepEqual(navigations, ['/sign-in']);
  } finally {
    if (previous === undefined) delete global.window;
    else global.window = previous;
  }
});

test('a thousand-file selection creates no previews or network requests', async (t) => {
  const h = uploaderHarness(t);
  await h.drop(Array(1000).fill(new File(['x'], 'test.txt')));
  assert.equal(h.uploads.length, 0);
  assert.equal(h.revoked.length, 0);
  assert.equal(h.toasts.length, 1);
  assert.match(h.toasts[0].description, /15/);
  assert.equal(h.getDropOptions().maxFiles, 15);
  h.cleanup();
});

test('batch uploads run at most three at a time and produce one summary', async (t) => {
  const h = uploaderHarness(t);
  const batch = h.drop(Array.from({ length: 8 }, (_, index) => new File(['x'], `${index}.txt`)));
  await new Promise(setImmediate);
  assert.equal(h.uploads.length, 3);
  h.uploads.slice(0, 3).forEach((upload) => upload.resolve(example));
  await new Promise(setImmediate);
  assert.equal(h.uploads.length, 6);
  h.uploads.slice(3, 6).forEach((upload) => upload.resolve(example));
  await new Promise(setImmediate);
  assert.equal(h.uploads.length, 8);
  h.uploads.slice(6).forEach((upload) => upload.resolve(example));
  await batch;
  assert.equal(h.toasts.length, 1);
  assert.match(h.toasts[0].description, /8 uploaded/);
  assert.equal(h.revoked.length, 8);
  assert.equal(h.invalidations(), 1);
  h.cleanup();
});

test('a queued cancellation makes no request and a rate limit stops further uploads', async (t) => {
  const h = uploaderHarness(t);
  const batch = h.drop(Array.from({ length: 8 }, (_, index) => new File(['x'], `${index}.txt`)));
  await new Promise(setImmediate);
  const cancel = h.nodes(h.render()).filter((node) => node.type === 'button')[3];
  cancel.props.onClick({ stopPropagation() {} });
  h.uploads[0].reject(new UploadError('Please wait before uploading more files.', 429));
  h.uploads[1].resolve(example);
  h.uploads[2].resolve(example);
  await batch;
  assert.equal(h.uploads.length, 3);
  assert.equal(h.toasts.length, 1);
  assert.match(h.toasts[0].description, /2 uploaded, 1 failed, 1 canceled, 4 skipped/);
  assert.equal(h.toasts[0].className, 'error-toast');
  assert.equal(h.revoked.length, 8);
  assert.equal(h.invalidations(), 1);
  h.cleanup();
});

test('upload batches reuse layout entitlements and refresh only affected query families once', async t => {
  const h = uploaderHarness(t);
  const batch = h.drop([new File(['a'], 'one.txt'), new File(['b'], 'two.txt')]);
  await new Promise(setImmediate);
  assert.equal(h.planReads(), 0);
  h.uploads[0].resolve({ ...example, type: 'document' });
  await new Promise(setImmediate);
  assert.deepEqual(h.scopes, [], 'a partial batch must not trigger another list read');
  h.uploads[1].resolve({ ...example, type: 'document' });
  await batch;
  assert.equal(h.invalidations(), 1);
  assert.deepEqual(h.scopes, [['dashboard', 'search:', 'shared-by-me:', '["section","documents",']]);
  assert.equal(h.refreshes(), 0);
  h.cleanup();
});

test('missing layout entitlements retain the server-side plan lookup fallback', async t => {
  const h = uploaderHarness(t, false, null);
  const batch = h.drop([new File(['a'], 'one.txt')]);
  await new Promise(setImmediate);
  assert.equal(h.planReads(), 1);
  h.uploads[0].reject(new Error('Upload failed'));
  await batch;
  assert.equal(h.invalidations(), 0);
  h.cleanup();
});

test('a potentially upgraded upload limit is checked once for the batch before rejecting files', async t => {
  const h = uploaderHarness(t, false, 'free', '100gb');
  // This size is rejected by Free but accepted by a paid tier.
  const file = new File([new Uint8Array(12 * 1024 * 1024)], 'large.txt', { type: 'text/plain' });
  const batch = h.drop([file, file]);
  await new Promise(setImmediate);
  assert.equal(h.planReads(), 1);
  assert.equal(h.uploads.length, 2);
  h.uploads.forEach(upload => upload.resolve({ ...example, type: 'document' }));
  await batch;
  h.cleanup();
});


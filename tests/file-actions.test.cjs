const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

const input = load('lib/file-input.ts');
const files = load('lib/cloudence-file.ts');
const folderView = load('lib/folder-view.ts');
const validation = load('lib/upload-validation.ts', { '@/constants': { BLOCKED_EXTENSIONS: new Set(['exe', 'js']), MAX_FILE_SIZE: 50 * 1024 * 1024 } });
const { FILE_SIZE_LIMITS } = load('lib/landing-content.ts');

test('homepage file-size table matches enforced upload limits for every plan and format', () => {
  const examples = [
    { name: 'drawing.svg', type: 'image/svg+xml' },
    { name: 'notes.txt', type: 'text/plain' },
    { name: 'photo.jpg', type: 'image/jpeg' },
    { name: 'report.pdf', type: 'application/pdf' },
    { name: 'clip.mp4', type: 'video/mp4' },
  ];
  assert.equal(FILE_SIZE_LIMITS.length, examples.length);
  FILE_SIZE_LIMITS.forEach((limit, index) => {
    for (const [plan, column] of [['free', 'free'], ['50gb', 'pro'], ['100gb', 'plus']]) {
      const file = { ...examples[index], size: limit[column] * 1024 ** 2 };
      assert.equal(validation.validateUploadFile(file, plan), null);
      assert.ok(validation.validateUploadFile({ ...file, size: file.size + 1 }, plan));
    }
  });
});
const example = { isOwner: true, id: 'file-1', name: 'report.pdf', extension: 'pdf', users: ['alice@example.com', 'bob@example.com'] };

test('file actions render a small trigger until activated and open on the first click', () => {
  let activated = false;
  const jsx = (type, props) => ({ type, props });
  const { default: LazyActions } = load('components/LazyFileActions.tsx', {
    '@/hooks/use-file-context-menu': { useFileContextMenu: () => ({ surface: {}, request: undefined }) },
    react: { useState: () => [activated, (value) => { activated = value; }] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'next/image': 'Image',
    'next/dynamic': (_loader, options) => {
      assert.equal(options.ssr, false);
      return 'LoadedActions';
    },
  });
  const initial = LazyActions({ file: example }).props.children;
  assert.equal(initial.type, 'button');
  assert.equal(initial.props['aria-expanded'], false);
  initial.props.onClick();
  const opened = LazyActions({ file: example }).props.children;
  assert.equal(opened.type, 'LoadedActions');
  assert.equal(opened.props.initialOpen, true);
  assert.equal(opened.props.file, example);
});

test('storage ring renders accurate accessible percentages without chart-library hydration', () => {
  const jsx = (type, props) => ({ type, props });
  const { Chart } = load('components/Chart.tsx', {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/lib/utils': { convertFileSize: (bytes) => `${bytes} bytes` },
  });
  for (const [used, expected] of [[0, 0], [1024 ** 3, 50], [3 * 1024 ** 3, 100], [-1, 0], [NaN, 0]]) {
    const ring = Chart({ used }).props.children[0];
    assert.equal(ring.type, 'svg');
    assert.equal(ring.props['aria-label'], `${expected}% of ${2 * 1024 ** 3} bytes storage used`);
    assert.equal(ring.props.children[1] ? ring.props.children[1].props.strokeDasharray : undefined, expected ? `${expected} 100` : undefined);
  }
  const paidRing = Chart({ used: 25 * 1024 ** 3, capacity: 100 * 1024 ** 3 }).props.children[0];
  assert.equal(paidRing.props['aria-label'], `${25}% of ${100 * 1024 ** 3} bytes storage used`);
});

test('the image optimizer rejects old public file previews and protected API content', () => {
  const { middleware } = load('middleware.ts');
  const { NextRequest } = require('next/server');
  const preview = (source) => middleware(new NextRequest(`https://cloudence.chefu.co.za/_next/image?url=${encodeURIComponent(source)}&w=128&q=75`));
  for (const source of [
    'https://res.cloudinary.com/demo/image/upload/s--signed--/c_fill,w_160/chefu/cloudence/owner/file.png',
    'https://api.chefu.co.za/cloudence/files/file-1/content?preview=1',
  ]) {
    const response = preview(source);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
  assert.equal(preview('/assets/icons/logo.svg').status, 200);
  assert.equal(preview('https://res.cloudinary.com/demo/image/upload/avatar.png').status, 200);
});

function actionHarness(overrides = {}) {
  let slots = [];
  let cursor = 0;
  const updates = [];
  const toasts = [];
  const element = (type, props, key) => ({ type, props, key });
  const ui = (names) => Object.fromEntries(names.map((name) => [name, name]));
  const adapters = {
    './BookmarkProvider': { useBookmarks: () => ({ data: { starred: [], pinned: [], folders: [] }, pending: new Set(), toggle() {} }) },
    '@/components/WorkspacePlanProvider': { useWorkspaceFeatures: () => ({ versionHistory: overrides.plan === '100gb', protectedLinks: overrides.plan === '100gb' }) },
    'react': { useRef: () => ({ current: null }), useEffect: () => {}, useState: (initial) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (value) => { slots[index] = value; }];
    } },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    'next/image': 'Image',
    'next/navigation': { usePathname: () => '/dashboard' },
    '@/constants': { actionsDropdownItems: ['share', 'rename', 'delete', 'details', 'download'].map((value) => ({ value, label: value })) },
    '@/components/ui/dialog': ui(['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle']),
    '@/components/ui/dropdown-menu': ui(['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem', 'DropdownMenuLabel', 'DropdownMenuSeparator', 'DropdownMenuTrigger']),
    '@/components/ui/input': ui(['Input']),
    '@/components/ui/button': ui(['Button']),
    '@/components/ActionsModalContent': ui(['FileDetails', 'ShareInput']),
    '@/components/FileLibraryManager': 'FileLibraryManager',
    '@/hooks/use-toast': { useToast: () => ({ toast: (value) => toasts.push(value) }) },
    '@/lib/file-input': input,
    '@/lib/actions/file.actions': {
      updateFileUsers: async (value) => { updates.push(value); return overrides.failShare ? { error: 'Save failed' } : files.normalizeFile(example); },
      moveFileToFolder: async (value) => { updates.push(value); return { status: 'success' }; },
    },
  };
  adapters["@/hooks/use-file-actions"] = load("hooks/use-file-actions.ts", adapters);
  const { default: Dropdown } = load("components/ActionDropdown.tsx", adapters);
  const file = files.normalizeFile({ ...example, ...overrides });
  const render = () => { cursor = 0; return Dropdown({ file, folders: overrides.folders, onActionComplete: overrides.onActionComplete }); };
  function find(node, predicate) {
    if (!node || typeof node !== 'object') return undefined;
    if (Array.isArray(node)) return node.map((child) => find(child, predicate)).find(Boolean);
    if (predicate(node)) return node;
    return find(node.props?.children, predicate);
  }
  const shareItem = find(render(), (node) => node.type === 'DropdownMenuItem' && node.key === 'share');
  if (shareItem) shareItem.props.onClick();
  return { render, find, updates, toasts };
}

test('Share adds normalized recipients while keeping existing access', async () => {
  const h = actionHarness();
  h.find(h.render(), (node) => node.type === 'ShareInput').props.onInputChange([' Carol@Example.com ', 'ALICE@example.com', '']);
  await h.find(h.render(), (node) => node.props?.className === 'modal-submit-button').props.onClick();
  assert.deepEqual(h.updates[0].addEmails, ['carol@example.com', 'alice@example.com']);
  assert.equal(h.updates[0].emails, undefined);
  assert.equal(h.updates[0].shareExpiresAt, undefined);
});

test('preview actions return to the workspace only after a successful save', async () => {
  for (const failShare of [false, true]) {
    let completed = 0;
    const h = actionHarness({ failShare, onActionComplete: () => { completed++; } });
    h.find(h.render(), node => node.type === 'ShareInput').props.onInputChange(['new@example.com']);
    await h.find(h.render(), node => node.props?.className === 'modal-submit-button').props.onClick();
    assert.equal(completed, failShare ? 0 : 1);
  }
});

test('shared recipients can organize files in personal folders and move them back to the section root', async () => {
  const folder = { id: 'folder-1', name: 'Work', section: 'documents' };
  const h = actionHarness({ isOwner: false, folders: [folder] });
  assert.equal(h.find(h.render(), (node) => node.type === 'DropdownMenu').props.modal, false, 'The menu must not leave a competing pointer lock when its action dialog opens');
  h.find(h.render(), (node) => node.type === 'DropdownMenuItem' && node.key === 'move').props.onClick();
  const destination = h.find(h.render(), (node) => node.type === 'select');
  destination.props.onChange({ target: { value: folder.id } });
  await h.find(h.render(), (node) => node.props?.className === 'modal-submit-button').props.onClick();
  assert.equal(h.updates[0].folderId, folder.id);
  const root = actionHarness({ isOwner: false, folderId: folder.id, folders: [folder] });
  root.find(root.render(), (node) => node.type === 'DropdownMenuItem' && node.key === 'move').props.onClick();
  root.find(root.render(), (node) => node.type === 'select').props.onChange({ target: { value: '' } });
  await root.find(root.render(), (node) => node.props?.className === 'modal-submit-button').props.onClick();
  assert.equal(root.updates[0].folderId, null);
});

test('move destinations exclude the current folder and the action rejects a same-folder move', async () => {
  const folders = [{ id: 'current', name: 'Current' }, { id: 'other', name: 'Other' }, { id: 'pending', name: 'Saving', pending: true }];
  const file = files.normalizeFile({ ...example, folderId: 'current' });
  assert.deepEqual(folderView.moveDestinations(folders, [file]).map(item => item.id), ['', 'other']);
  assert.deepEqual(folderView.moveDestinations(folders, [{ ...file, folderId: null }]).map(item => item.id), ['current', 'other']);
  assert.deepEqual(folderView.moveDestinations(folders, []).map(item => item.id), []);
  const h = actionHarness({ folderId: 'current', folders });
  h.find(h.render(), node => node.type === 'DropdownMenuItem' && node.key === 'move').props.onClick();
  const select = h.find(h.render(), node => node.type === 'select');
  assert.equal(select.props.value, folderView.NO_MOVE_DESTINATION);
  assert.equal(h.find(select, node => node.type === 'option' && node.props.value === 'current'), undefined);
  select.props.onChange({ target: { value: 'current' } });
  const submit = h.find(h.render(), node => node.props?.className === 'modal-submit-button');
  assert.equal(submit.props.disabled, true);
  await submit.props.onClick();
  assert.deepEqual(h.updates, []);
});

test('bulk delete bounds concurrency, deduplicates IDs, and returns partial failures without losing successes', async t => {
  let running = 0, peak = 0;
  let invalidations = 0;
  const refreshed = [];
  const requested = [];
  t.mock.method(global, 'fetch', async (url, init) => {
    assert.equal(init.method, 'DELETE');
    running++; peak = Math.max(peak, running); requested.push(url);
    await new Promise(resolve => setTimeout(resolve, 5));
    running--;
    return new Response(JSON.stringify(url.endsWith('/bad') ? { message: 'Permission denied' } : { status: 'success' }), { status: url.endsWith('/bad') ? 403 : 200 });
  });
  const actions = load('lib/actions/file.actions.ts', {
    '@/lib/workspace-cache': { invalidateWorkspaceCache: async () => { invalidations++; } },
    'next/cache': { revalidatePath: value => refreshed.push(value) },
    '@/lib/session-headers': { sessionHeaders: async () => ({}) },
    '@/lib/cloudence-file': files, '@/lib/file-input': input,
  });
  const result = await actions.deleteFiles({ fileIds: ['one', 'two', 'bad', 'four', 'five', 'one'], path: '/documents' });
  assert.equal(peak, 3);
  assert.equal(requested.length, 5);
  assert.deepEqual(result.deletedIds, ['one', 'two', 'four', 'five']);
  assert.deepEqual(result.failed, [{ id: 'bad', error: 'Permission denied' }]);
  assert.equal(invalidations, 1, 'expire the server tag once for the batch, rather than for every deleted file');
  assert.deepEqual(refreshed, []);
  assert.match((await actions.deleteFiles({ fileIds: [], path: '/documents' })).error, /between 1 and 50/);
  assert.match((await actions.deleteFiles({ fileIds: Array.from({ length: 51 }, (_, i) => `${i}`), path: '/documents' })).error, /between 1 and 50/);
  assert.equal(requested.length, 5);
});

test('new-folder moves work without existing folders and preserve creation when the move fails', async t => {
  const folder = { id: 'new-folder', name: 'Project files', section: 'images' };
  const requests = [], refreshed = [];
  let failCreate = false, failMove = false;
  t.mock.method(global, 'fetch', async (url, init) => {
    requests.push({ url, method: init.method, body: JSON.parse(init.body) });
    if (url.endsWith('/folders')) return new Response(JSON.stringify(failCreate ? { message: 'Folder already exists' } : { status: 'success', folders: [folder] }), { status: failCreate ? 400 : 200 });
    return new Response(JSON.stringify(failMove ? { message: 'Move was rejected' } : { status: 'success', moved: 2 }), { status: failMove ? 403 : 200 });
  });
  const actions = load('lib/actions/file.actions.ts', {
    'next/cache': { revalidatePath: value => refreshed.push(value) },
    '@/lib/session-headers': { sessionHeaders: async () => ({}) },
    '@/lib/cloudence-file': files, '@/lib/file-input': input,
  });
  const args = { section: 'images', name: ' Project files ', fileIds: ['one', 'two', 'one'], path: '/images' };
  assert.deepEqual(await actions.createFolderAndMoveFiles(args), { folder, moved: 2 });
  assert.equal(requests.length, 2, 'creation supplies the destination without an extra listing request');
  assert.deepEqual(requests[1].body, { fileIds: ['one', 'two'], folderId: folder.id });
  assert.deepEqual(refreshed, []);
  failMove = true;
  assert.deepEqual(await actions.createFolderAndMoveFiles(args), { folder, error: 'Move was rejected' });
  failCreate = true;
  const before = requests.length;
  assert.deepEqual(await actions.createFolderAndMoveFiles(args), { error: 'Folder already exists' });
  assert.equal(requests.length, before + 1, 'failed creation must never send a move');
  assert.deepEqual(folderView.moveDestinations([], [{ ...example, folderId: null }]), []);
});

test('folder actions send scoped endpoints and refresh only after successful changes', async (t) => {
  const requests = [];
  const refreshed = [];
  let fail = false;
  t.mock.method(global, 'fetch', async (url, init) => {
    requests.push({ url, ...init });
    return new Response(JSON.stringify(fail ? { message: 'Folder already exists' } : { status: 'success' }), { status: fail ? 400 : 200 });
  });
  const actions = load('lib/actions/file.actions.ts', {
    'next/cache': { revalidatePath: (path) => refreshed.push(path) },
    '@/lib/session-headers': { sessionHeaders: async () => ({ Origin: 'https://cloudence.chefu.co.za' }) },
    '@/lib/cloudence-file': files, '@/lib/file-input': input,
  });
  await actions.saveFolder({ section: 'documents', name: 'Work' });
  assert.equal(requests[0].method, 'POST');
  assert.match(requests[0].url, /\/cloudence\/files\/folders$/);
  assert.deepEqual(JSON.parse(requests[0].body), { section: 'documents', name: 'Work' });
  await actions.saveFolder({ section: 'documents', id: 'folder-1', remove: true, refresh: false });
  assert.equal(requests[1].method, 'DELETE');
  assert.deepEqual(refreshed, []);
  fail = true;
  assert.equal((await actions.moveFileToFolder({ fileId: 'file-1', folderId: null, path: '/documents' })).error, 'Folder already exists');
  assert.deepEqual(refreshed, []);
});

test('folder search and sorting stay local and pagination preserves file search and sort', () => {
  const source = [{ id: 'b', name: 'Work10', createdAt: '2026-10-02' }, { id: 'a', name: 'Work2', createdAt: '2026-10-01' }, { id: 'c', name: 'Photos', createdAt: '2026-10-03' }];
  assert.deepEqual(folderView.visibleFolders(source, ' WORK ', 'name-asc').map((folder) => folder.id), ['a', 'b']);
  assert.deepEqual(folderView.visibleFolders(source, '', 'newest').map((folder) => folder.id), ['c', 'b', 'a']);
  assert.deepEqual(source.map((folder) => folder.id), ['b', 'a', 'c']);
  const href = folderView.folderHref('documents', 'query=invoice&sort=name-asc&folder=old&offset=200&filter=unfiled', 'new folder', 100);
  const query = new URL(href, 'https://example.com').searchParams;
  assert.equal(query.get('query'), 'invoice');
  assert.equal(query.get('sort'), 'name-asc');
  assert.equal(query.get('folder'), 'new folder');
  assert.equal(query.get('offset'), '100');
  assert.equal(query.has('filter'), false);
  assert.equal(new URL(folderView.folderHref('documents', query.toString()), 'https://example.com').searchParams.has('folder'), false);
});

test('bulk selection caps at 50 and makes one move request for visible files', async () => {
  const sample = Array.from({ length: 60 }, (_, index) => ({ ...example, $id: `file-${index}` }));
  const slots = [];
  let cursor = 0;
  const requests = [];
  const toasts = [];
  const { useFileSelection } = load('hooks/use-file-selection.ts', {
    './use-zip-download': { useZipDownload: () => ({ download: async () => {} }) },
    react: { useState: (value) => {
      const position = cursor++;
      if (!(position in slots)) slots[position] = value;
      return [slots[position], (next) => { slots[position] = typeof next === 'function' ? next(slots[position]) : next; }];
    }, useEffect: () => {}, useMemo: (fn) => fn(), useCallback: (fn) => fn },
    'next/navigation': { usePathname: () => '/documents' },
    '@/lib/folder-view': folderView,
    '@/hooks/use-toast': { useToast: () => ({ toast: (toast) => toasts.push(toast) }) },
    '@/lib/actions/file.actions': { moveFilesToFolder: async (input) => { requests.push(input); return { moved: input.fileIds.length }; } },
  });
  const render = (visible = sample) => { cursor = 0; return useFileSelection(visible, 'root', [{ id: 'folder-1', name: 'Work' }]); };
  render().selectPage();
  assert.equal(render().selected.length, 50);
  render().toggle('file-59');
  assert.equal(render().selected.length, 50);
  await render().move('');
  await render().move('missing-folder');
  assert.equal(requests.length, 0, 'same-folder and unavailable moves must not send requests');
  await render(sample.slice(0, 3)).move('folder-1');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].fileIds, ['file-0', 'file-1', 'file-2']);
  assert.equal(requests[0].folderId, 'folder-1');
  assert.equal(render().selected.length, 0);
  assert.equal(toasts[0].title, '3 files moved');
});

test('removing one recipient preserves everyone else even with an empty input', async () => {
  const h = actionHarness();
  await h.find(h.render(), (node) => node.type === 'ShareInput').props.onRemove('alice@example.com');
  assert.deepEqual(h.updates[0].removeEmails, ['alice@example.com']);
  assert.equal(h.updates[0].emails, undefined);
  assert.equal(h.toasts[0].title, 'Share settings updated');
});

test('empty Share input disables submission', () => {
  const h = actionHarness();
  assert.equal(h.find(h.render(), (node) => node.props?.className === 'modal-submit-button').props.disabled, true);
});

test('non-owners see only Details and Download', () => {
  const h = actionHarness({ isOwner: false });
  for (const key of ['share', 'rename', 'delete']) {
    assert.equal(h.find(h.render(), (node) => node.type === 'DropdownMenuItem' && node.key === key), undefined);
  }
  for (const key of ['details', 'download']) assert.ok(h.find(h.render(), (node) => node.key === key));
});

test('invalid emails are explained inline and prevent the Share action', async () => {
  const h = actionHarness();
  h.find(h.render(), (node) => node.type === 'ShareInput').props.onInputChange(['bad-address']);
  assert.match(h.find(h.render(), (node) => node.type === 'ShareInput').props.emailError, /bad-address/);
  const button = h.find(h.render(), (node) => node.props?.className === 'modal-submit-button');
  assert.equal(button.props.disabled, true);
  await button.props.onClick();
  assert.deepEqual(h.updates, []);
});

test('expiration can be saved without new recipients, cleared, and rejects past dates', async () => {
  const h = actionHarness();
  const future = input.localDateTime(new Date(Date.now() + 86_400_000).toISOString());
  h.find(h.render(), (node) => node.type === 'ShareInput').props.onExpiryChange(future);
  const button = h.find(h.render(), (node) => node.props?.className === 'modal-submit-button');
  assert.equal(button.props.disabled, false);
  await button.props.onClick();
  assert.equal(h.updates[0].shareExpiresAt, new Date(future).toISOString());
  assert.equal(h.updates[0].emails, undefined);
  assert.equal(h.updates[0].addEmails, undefined);
  const old = actionHarness({ shareExpiresAt: new Date(future).toISOString() });
  old.find(old.render(), (node) => node.type === 'ShareInput').props.onExpiryChange('');
  await old.find(old.render(), (node) => node.props?.className === 'modal-submit-button').props.onClick();
  assert.equal(old.updates[0].shareExpiresAt, '');
  const past = actionHarness();
  past.find(past.render(), (node) => node.type === 'ShareInput').props.onExpiryChange('2000-01-01T00:00');
  assert.match(past.find(past.render(), (node) => node.type === 'ShareInput').props.expiryError, /future/);
  assert.equal(past.find(past.render(), (node) => node.props?.className === 'modal-submit-button').props.disabled, true);
});

test('rename action preserves a single extension and rejects blank names', async (t) => {
  const sent = [];
  const revalidated = [];
  t.mock.method(global, 'fetch', async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return { ok: true, json: async () => example };
  });
  const actions = load('lib/actions/file.actions.ts', {
    'next/cache': { revalidatePath: (value) => revalidated.push(value) },
    '@/lib/session-headers': { sessionHeaders: async () => ({ Cookie: '__session=test', origin: 'https://cloudence.chefu.co.za' }) },
    '@/lib/cloudence-file': files,
    '@/lib/file-input': input,
  });
  for (const [name, extension, expected] of [
    ['report.pdf', 'pdf', 'report.pdf'], ['report', 'pdf', 'report.pdf'],
    ['  report.PDF  ', 'pdf', 'report.PDF'], ['annual.report.pdf', 'pdf', 'annual.report.pdf'],
    ['README', '', 'README'],
  ]) {
    await actions.renameFile({ fileId: 'file-1', name, extension, path: '/dashboard' });
    assert.equal(sent.at(-1).name, expected);
  }
  const rejected = await actions.renameFile({ fileId: 'file-1', name: ' ', extension: 'pdf', path: '/dashboard' });
  assert.equal(rejected.error, 'A file name is required.');
  assert.equal(sent.length, 5);
  assert.equal(revalidated.length, 0, 'the query store handles persistent workspace views');
});

test('sharing sends recipient deltas and expiry-only requests never replace the recipient list', async (t) => {
  const sent = [];
  t.mock.method(global, 'fetch', async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return { ok: true, json: async () => example };
  });
  const actions = load('lib/actions/file.actions.ts', {
    'next/cache': { revalidatePath() {} },
    '@/lib/session-headers': { sessionHeaders: async () => ({ Cookie: '__session=test', origin: 'https://cloudence.chefu.co.za' }) },
    '@/lib/cloudence-file': files,
    '@/lib/file-input': input,
  });
  await actions.updateFileUsers({ fileId: 'file-1', addEmails: [' New@Example.com '], path: '/dashboard' });
  await actions.updateFileUsers({ fileId: 'file-1', removeEmails: ['ALICE@example.com'], path: '/dashboard' });
  await actions.updateFileUsers({ fileId: 'file-1', shareExpiresAt: '', path: '/dashboard' });
  assert.deepEqual(sent, [{ addUsers: ['new@example.com'] }, { removeUsers: ['alice@example.com'] }, { shareExpiresAt: '' }]);
});

test('extracted upload validation preserves per-type size limits and blocked extensions', () => {
  for (const [name, megabytes] of [['image.png', 20], ['notes.txt', 10], ['document.pdf', 25], ['vector.svg', 5], ['video.mp4', 50]]) {
    assert.equal(validation.validateUploadFile({ name, size: megabytes * 1024 * 1024 }), null);
    assert.match(validation.validateUploadFile({ name, size: megabytes * 1024 * 1024 + 1 }), /exceeds/);
  }
  assert.match(validation.validateUploadFile({ name: 'blocked.exe', size: 1 }), /blocked/);
});

test('paid upload plans apply the backend per-file tier multipliers', () => {
  const mb = 1024 * 1024;
  assert.equal(validation.validateUploadFile({ name: 'photo.png', size: 40 * mb }, '50gb'), null);
  assert.match(validation.validateUploadFile({ name: 'photo.png', size: 40 * mb + 1 }, '50gb'), /exceeds/);
  assert.equal(validation.validateUploadFile({ name: 'photo.png', size: 100 * mb }, '100gb'), null);
  assert.equal(validation.validateUploadFile({ name: 'video.mp4', size: 250 * mb }, '100gb'), null);
  assert.match(validation.validateUploadFile({ name: 'video.mp4', size: 250 * mb + 1 }, '100gb'), /exceeds/);
  assert.match(validation.validateUploadFile({ name: 'photo.bin', type: 'image/png', size: 101 * mb }, '100gb'), /exceeds/);
});

test('file sorting stays local, handles numbered names, and preserves the input array', () => {
  const { sortFiles } = load('lib/file-sort.ts');
  const source = [{ name: 'file10.pdf', size: 10 }, { name: 'file2.pdf', size: 2 }];
  assert.deepEqual(sortFiles(source, 'name-asc').map((file) => file.name), ['file2.pdf', 'file10.pdf']);
  assert.deepEqual(sortFiles(source, 'size-desc').map((file) => file.size), [10, 2]);
  assert.equal(source[0].name, 'file10.pdf');
});

test('search initializes from the URL without clearing an existing filter', async () => {
  const queries = [];
  const navigations = [];
  const { useFileSearch } = load('hooks/use-file-search.ts', {
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'test-user' },
    'react': { useState: (initial) => [initial, () => {}], useEffect: (callback) => callback() },
    'next/navigation': { useSearchParams: () => new URLSearchParams('query=report'), usePathname: () => '/documents', useRouter: () => ({ push: (url) => navigations.push(url) }) },
    'use-debounce': { useDebounce: (query) => [query] },
    '@/lib/actions/file.actions': { getFiles: async (args) => { queries.push(args); return { documents: [] }; } },
  });
  assert.equal(useFileSearch().query, 'report');
  assert.deepEqual(navigations, []);
  assert.equal(queries[0].searchText, 'report');
});

test('changing local file filters or sort does not refetch an unchanged search query', () => {
  let params = new URLSearchParams('query=report');
  const dependencies = [];
  let effectIndex = 0;
  const requests = [];
  const router = { push: () => { throw new Error('Local filtering must not navigate'); } };
  const { useFileSearch } = load('hooks/use-file-search.ts', {
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'test-user' },
    react: { useState: (initial) => [initial, () => {}], useEffect: (callback, next) => {
      const index = effectIndex++;
      if (!dependencies[index] || next.some((value, position) => value !== dependencies[index][position])) callback();
      dependencies[index] = next;
    } },
    'next/navigation': { useSearchParams: () => params, usePathname: () => '/documents', useRouter: () => router },
    'use-debounce': { useDebounce: (query) => [query] },
    '@/lib/actions/file.actions': { getFiles: async (input) => { requests.push(input); return { documents: [] }; } },
  });
  useFileSearch();
  params = new URLSearchParams('query=report&filter=unfiled&sort=name-asc');
  effectIndex = 0;
  useFileSearch();
  assert.equal(requests.length, 1);
});

test('search history trims entries, deduplicates case-insensitively, and stays bounded', () => {
  const { normalizeSearchHistory, addSearchToHistory } = load('hooks/use-search-history.ts', {
    react: { useCallback() {}, useEffect() {}, useState() {} },
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'test-user' },
  });

  assert.deepEqual(normalizeSearchHistory([' Reports ', 'reports', '', null, 'Invoices']), [
    'Reports',
    'Invoices',
  ]);
  assert.deepEqual(addSearchToHistory(['one', 'two'], ' ONE '), ['ONE', 'two']);
  assert.equal(normalizeSearchHistory(Array.from({ length: 12 }, (_, index) => `q${index}`)).length, 10);
});

test('compact file cards show file size instead of a folder label', () => {
  const jsx = (type, props) => ({ type, props });
  const { default: Card } = load('components/Card.tsx', {
    react: { memo: (component) => component },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/components/Thumbnail': 'Thumbnail', '@/components/FormattedDateTime': 'Date',
    '@/components/FileStarButton': 'FileStarButton',
    '@/components/FilePreviewLink': { FilePreviewLink: 'FilePreviewLink' },
    '@/components/LazyFileActions': 'Actions', '@/lib/utils': { cn: (...values) => values.join(' '), convertFileSize: () => '123 bytes' },
  });
  const text = (node) => typeof node === 'string' ? node : Array.isArray(node) ? node.map(text).join(' ') : node?.props ? text(node.props.children) : '';
  for (const view of ['grid', 'list']) {
    const content = text(Card({ file: files.normalizeFile({ ...example, folderId: 'folder-1' }), view, folders: [{ id: 'folder-1', name: 'Work' }] }));
    assert.doesNotMatch(content, /Work/);
    assert.match(content, /123 bytes/);
    assert.doesNotMatch(text(Card({ file: files.normalizeFile(example), view, folders: [] })), /Unfiled/);
  }
});

test('exiting file cards hand focus to a present sibling or the files heading', () => {
  const { focusAdjacentPresenceItem } = load('components/PresenceSurface.tsx');
  let focused;
  const focusTarget = (name) => ({ focus: () => { focused = name; } });
  const exiting = {
    hasAttribute: (name) => name === 'inert',
    getAttribute: (name) => name === 'data-presence' ? 'exiting' : null,
    querySelector: () => focusTarget('exiting'),
  };
  const remaining = {
    hasAttribute: () => false,
    getAttribute: () => 'present',
    querySelector: () => focusTarget('remaining'),
  };
  const leaving = { parentElement: null };
  leaving.parentElement = { children: [leaving, exiting, remaining] };

  focusAdjacentPresenceItem(leaving);
  assert.equal(focused, 'remaining');

  focused = undefined;
  leaving.parentElement.children = [leaving, exiting];
  focusAdjacentPresenceItem(leaving, focusTarget('heading'));
  assert.equal(focused, 'heading');
});

test('the section hides filed files and calculates totals and selection from the visible list', () => {
  const jsx = (type, props) => ({ type, props });
  let selectionFiles;
  const sample = [
    { ...files.normalizeFile(example), $id: 'loose', folderId: null, size: 123 },
    { ...files.normalizeFile(example), $id: 'filed', folderId: 'folder-1', size: 456 },
  ];
  const { default: View } = load('components/TypeFileView.tsx', {
    react: { useMemo: (fn) => fn(), useRef: () => ({ current: null }), useCallback: fn => fn }, 'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/components/PresenceSurface': { default: 'PresenceSurface', PresenceGroup: 'PresenceGroup', focusAdjacentPresenceItem() {} },
    '@animate-ui/react/utils/motion': { spring: { reflow: {} }, transition: { fade: {} }, useTempoTransition: value => value },
    '@/hooks/use-file-view': { useFileView: () => ({ sortedFiles: sample, currentSort: 'name-asc', currentView: 'grid' }) },
    '@/hooks/use-file-selection': { useFileSelection: (items) => { selectionFiles = items; return { selected: [], busy: false }; } },
    '@/lib/folder-view': folderView,
    '@/components/Sort': 'Sort', '@/components/SelectableFileCard': 'Card', '@/components/ViewToggle': { ViewToggle: 'Toggle' },
    '@/components/FolderBrowser': 'Folders', '@/lib/utils': { cn: (...values) => values.join(' '), convertFileSize: (bytes) => `${bytes} bytes` },
    '@/components/FileSelectionToolbar': 'SelectionToolbar',
    '@/components/WorkspaceUploadLink': 'UploadLink',
    '@/hooks/use-file-drag-drop': { useFileDragDrop: () => ({}) },
    '@/components/ui/button': { Button: 'Button' },
  });
  const text = (node) => typeof node === 'string' ? node : Array.isArray(node) ? node.map(text).join(' ') : node?.props ? text(node.props.children) : '';
  const root = View({ type: 'documents', files: sample, totalSize: 579 });
  assert.deepEqual(selectionFiles.map((file) => file.$id), ['loose']);
  assert.match(text(root), /123 bytes/);
  assert.doesNotMatch(text(root), /579 bytes/);
  View({ type: 'documents', files: sample, totalSize: 579, folderId: 'folder-1' });
  assert.deepEqual(selectionFiles.map((file) => file.$id), ['filed']);
});

test('protected previews bypass the shared image optimizer and never reuse old storage URLs', () => {
  const element = (type, props) => ({ type, props });
  const { Thumbnail } = load('components/Thumbnail.tsx', {
    'react/jsx-runtime': { jsx: element, jsxs: element },
    'next/image': 'Image',
    '@/components/ImageHoverPreview': 'HoverPreview',
    '@/lib/utils': { cn: (...values) => values.join(' '), getFileIcon: () => '/assets/icons/file-pdf.svg', getOptimizedThumbnailUrl: () => { throw new Error('Private images must not enter the optimizer'); } },
  });
  const url = 'https://api.chefu.co.za/cloudence/files/file-1/content';
  const image = Thumbnail({ type: 'image', extension: 'png', url }).props.children;
  assert.equal(image.props.src, url + '?preview=1');
  assert.equal(image.props.unoptimized, true);
  const pdf = Thumbnail({ type: 'document', extension: 'pdf', url }).props.children;
  assert.equal(pdf.props.src, '/assets/icons/file-pdf.svg');
  assert.equal(files.normalizeFile({ ...example, url, signedUrl: 'https://res.cloudinary.com/old-public' }).url, url);
});

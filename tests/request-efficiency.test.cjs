const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('version downloads retain fresh authorization without invalidating or reloading metadata', async t => {
  const states = []; let cursor = 0, mounted = false, reads = 0, authorizations = 0, invalidations = 0;
  const popup = { location: { href: '' } };
  const previous = Object.getOwnPropertyDescriptor(global, 'window');
  Object.defineProperty(global, 'window', { configurable: true, value: { open: () => popup } });
  t.after(() => previous ? Object.defineProperty(global, 'window', previous) : delete global.window);
  const { default: Manager } = load('components/FileLibraryManager.tsx', {
    react: {
      useState: initial => { const index = cursor++; if (!(index in states)) states[index] = initial;
        return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; },
      useCallback: callback => callback,
      useRef: initial => { const index = cursor++; if (!(index in states)) states[index] = { current: initial }; return states[index]; },
      useEffect: callback => { if (!mounted) { mounted = true; callback(); } },
    },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    '@/lib/actions/library.actions': {
      getFileVersions: async () => { reads++; return { canRestore: true, versions: [{ id: 'old', size: 50, createdAt: '2026-01-01' }] }; },
      getFileVersionDownloadUrl: async () => { authorizations++; return { downloadUrl: 'https://files.example/authorized-download' }; },
    },
    '@/lib/client-api': {}, '@/lib/ocr/upload-events': {}, '@/lib/actions/file.actions': {},
    '@/lib/cache/browser-workspace': { invalidateBrowserWorkspace: () => invalidations++, activeWorkspaceAccount: () => 'test-user' },
    './WorkspaceCacheProvider': { useWorkspaceAccount: () => 'test-user' },
    '@/lib/utils': { convertFileSize: size => String(size) },
    './WorkspacePlanProvider': { useWorkspaceFeatures: () => ({ versionHistory: true }) },
    '@/hooks/use-toast': { useToast: () => ({ toast() {} }) },
  });
  const render = () => { cursor = 0; const content = Manager({ file: { $id: 'file', extension: 'pdf' }, mode: 'versions' }); return content.type(content.props); };
  const nodes = value => !value || typeof value !== 'object' ? [] : Array.isArray(value) ? value.flatMap(nodes) : [value, ...nodes(value.props?.children)];
  render(); await new Promise(setImmediate);
  const button = nodes(render()).find(node => node.type === 'button' && node.props.children === 'Download');
  await button.props.onClick();
  assert.equal(authorizations, 1);
  assert.equal(reads, 1, 'opening the manager is the only version-list read');
  assert.equal(invalidations, 0);
  assert.equal(popup.location.href, 'https://files.example/authorized-download');
});

test('persistent workspace mutations skip layout renders; ordinary server pages still revalidate', async t => {
  const refreshed = [];
  t.mock.method(global, 'fetch', async () => Response.json({ id: 'one', name: 'one.pdf', extension: 'pdf' }));
  const actions = load('lib/actions/file.actions.ts', {
    'next/cache': { revalidatePath: path => refreshed.push(path) },
    '@/lib/session-headers': { sessionHeaders: async () => ({ Cookie: '__session=private' }) },
    '@/lib/cloudence-file': { normalizeFile: value => value },
    '@/lib/file-input': { renameFilename: value => value },
  });
  await actions.renameFile({ fileId: 'one', name: 'one.pdf', extension: 'pdf', path: '/documents?folder=work' });
  assert.deepEqual(refreshed, []);
  await actions.renameFile({ fileId: 'one', name: 'one.pdf', extension: 'pdf', path: '/settings' });
  assert.deepEqual(refreshed, ['/settings']);
});

test('reused upload entitlements expire normally and unknown plans retain their lookup fallback', () => {
  const { workspaceFeatures } = load('lib/plan-features.ts');
  const now = Date.parse('2026-12-15T10:00:00Z');
  assert.equal(workspaceFeatures({ plan: '100gb', expiresAt: '2026-12-16T10:00:00Z' }, now).uploadPlan, '100gb');
  assert.equal(workspaceFeatures({ plan: '50gb', expiresAt: '2026-12-16T10:00:00Z' }, now).uploadPlan, '50gb');
  assert.equal(workspaceFeatures({ plan: '100gb', expiresAt: '2026-12-14T10:00:00Z' }, now).uploadPlan, 'free');
  assert.equal(workspaceFeatures(null, now).uploadPlan, null);
});

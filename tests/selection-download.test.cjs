const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('multiple selected files use one ZIP; single files stay direct and ZIP errors permit retry', async t => {
  const previous = Object.getOwnPropertyDescriptor(global, 'document');
  const clicks = [], archives = [], directReads = [], feedback = [], slots = [];
  let cursor = 0, failArchive = false;
  Object.defineProperty(global, 'document', { configurable: true, value: {
    createElement: () => { const link = { remove() {}, click() { clicks.push({ href: link.href, name: link.download, target: link.target }); } }; return link; },
    body: { appendChild() {} },
  } });
  t.after(() => previous ? Object.defineProperty(global, 'document', previous) : delete global.document);
  const react = {
    useState: initial => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
    },
    useRef: initial => { const index = cursor++; return slots[index] ||= { current: initial }; },
    useCallback: callback => callback, useMemo: callback => callback(), useEffect() {},
  };
  const toast = value => { feedback.push(value); return { update: update => feedback.push(update) }; };
  const zip = load('hooks/use-zip-download.ts', {
    react, '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'owner' },
    './use-toast': { useToast: () => ({ toast }) },
    '@/lib/actions/archive.actions': { prepareArchive: async (account, input) => {
      archives.push({ account, input });
      return failArchive ? { error: 'Access to a selected file expired.' } : { url: 'https://api.example/archive', name: 'Cloudence files.zip', files: input.fileIds.length };
    } },
  });
  const { useFileSelection } = load('hooks/use-file-selection.ts', {
    react, './use-zip-download': zip,
    'next/navigation': { usePathname: () => '/documents' },
    '@/hooks/use-toast': { useToast: () => ({ toast }) },
    '@/lib/actions/file.actions': { getFileDownloadUrls: async ids => {
      directReads.push(ids);
      return { downloads: ids.map(id => ({ id, name: `${id}.txt`, downloadUrl: `https://api.example/${id}/download` })) };
    } },
  });
  const files = ['one', 'two', 'three'].map(id => ({ $id: id, name: `${id}.txt`, users: [], isOwner: true }));
  const render = () => { cursor = 0; return useFileSelection(files, 'root'); };
  render().selectPage();
  const pending = render().download();
  assert.equal(render().busy, true);
  await render().download(); // A second click during preparation must not start another archive.
  await pending;
  assert.deepEqual(archives, [{ account: 'owner', input: { fileIds: ['one', 'two', 'three'] } }]);
  assert.equal(directReads.length, 0);
  assert.equal(clicks.length, 1);
  assert.equal(clicks[0].name, 'Cloudence files.zip');
  assert.equal(render().busy, false);

  render().selectOnly('one');
  await render().download();
  assert.deepEqual(directReads, [['one']]);
  assert.equal(archives.length, 1);
  assert.equal(clicks[1].name, 'one.txt');
  assert.equal(clicks[1].target, undefined, 'native download must not open an automatic popup');
  await render().downloadAsZip();
  assert.deepEqual(archives[1].input.fileIds, ['one']);

  failArchive = true;
  render().selectPage();
  await render().download();
  assert.equal(clicks.length, 3, 'failed archives must not launch a partial download');
  assert.equal(render().busy, false);
  assert.deepEqual(render().selected, ['one', 'two', 'three'], 'keep selection available for retry');
  assert.equal(feedback.at(-1).variant, 'destructive');
  assert.match(feedback.at(-1).description, /expired/);
});

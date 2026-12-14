const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

function transfer(types = []) {
  return { types, effectAllowed: '', dropEffect: '', clearData() { this.types = []; }, setData(type) { this.types.push(type); }, setDragImage() {} };
}

test('internal drags only trust live IDs from this page and cannot become upload drops', () => {
  const drag = load('lib/file-drag.ts');
  assert.equal(drag.readFileDrag(transfer([drag.FILE_DRAG_TYPE])), null);
  const data = transfer();
  drag.startFileDrag(data, { section: 'documents', ids: ['one', 'two'] });
  assert.deepEqual(drag.readFileDrag(data).ids, ['one', 'two']);
  data.types.push('Files');
  assert.equal(drag.isFileUploadDrag(data), false);
  assert.equal(drag.isFileUploadDrag(transfer(['Files'])), true);
  drag.endFileDrag();
  assert.equal(drag.readFileDrag(data), null);
});

test('OS drops reach only the visible persistent uploader, with an explicit destination and a busy guard', async () => {
  const registry = load('lib/workspace-upload.ts');
  const calls = [];
  registry.registerWorkspaceUploader({ element: () => ({ getClientRects: () => [] }), busy: () => false, upload: async () => { throw new Error('Hidden uploader must not run'); } });
  let busy = false;
  const remove = registry.registerWorkspaceUploader({ element: () => ({ getClientRects: () => [1] }), busy: () => busy, upload: async (files, destination) => calls.push({ files, destination }) });
  const files = [new File(['hello'], 'notes.txt')];
  assert.equal(await registry.uploadDroppedFiles(files, { folderId: 'work', section: 'documents' }), 'started');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].destination, { folderId: 'work', section: 'documents' });
  busy = true;
  assert.equal(await registry.uploadDroppedFiles(files, { folderId: null }), 'busy');
  assert.equal(calls.length, 1);
  remove();
  assert.equal(await registry.uploadDroppedFiles(files, { folderId: null }), 'unavailable');
});

test('folder drops move the selected group and reject same-folder, foreign-section and saving destinations', t => {
  const old = ['window', 'document', 'Element'].map(name => [name, Object.getOwnPropertyDescriptor(global, name)]);
  Object.defineProperty(global, 'window', { configurable: true, value: new EventTarget() });
  Object.defineProperty(global, 'document', { configurable: true, value: { querySelectorAll: () => [] } });
  Object.defineProperty(global, 'Element', { configurable: true, value: class {} });
  t.after(() => old.forEach(([name, descriptor]) => descriptor ? Object.defineProperty(global, name, descriptor) : delete global[name]));
  const drag = load('lib/file-drag.ts');
  const { useFileDragDrop } = load('hooks/use-file-drag-drop.ts', {
    react: { useCallback: fn => fn, useRef: () => ({ current: null }), useEffect: () => {} },
    '@/lib/file-drag': drag,
  });
  const moves = [], selected = [];
  const files = [{ $id: 'one', folderId: 'work' }, { $id: 'two', folderId: null }];
  const hook = useFileDragDrop({ section: 'documents', files, selected: ['one', 'two'], busy: false, onMove: async (...args) => moves.push(args), onSelect: id => selected.push(id) });
  const data = transfer();
  const element = { hasAttribute: () => false, setAttribute() {}, removeAttribute() {} };
  let allowed = false;
  const event = { dataTransfer: data, target: {}, currentTarget: element, preventDefault: () => { allowed = true; }, stopPropagation() {} };
  hook.onDragStart(event, 'one');
  hook.getDropProps('archive').onDragOver(event);
  assert.equal(allowed, true);
  hook.getDropProps('archive').onDrop(event);
  assert.deepEqual(moves, [['archive', ['one', 'two']]]);
  drag.startFileDrag(data, { section: 'documents', ids: ['one'] });
  hook.getDropProps('work').onDrop(event);
  hook.getDropProps('archive', true).onDrop(event);
  drag.startFileDrag(data, { section: 'images', ids: ['one'] });
  hook.getDropProps('archive').onDrop(event);
  assert.equal(moves.length, 1);
  const single = useFileDragDrop({ section: 'documents', files, selected: ['two'], busy: false, onMove: async () => {}, onSelect: id => selected.push(id) });
  single.onDragStart(event, 'one');
  assert.deepEqual(selected, ['one']);
  assert.deepEqual(drag.readFileDrag(data).ids, ['one']);
  hook.onDragEnd();
});

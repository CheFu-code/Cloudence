const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const ts = require('typescript');

module.exports = function load(relative, mocks = {}) {
  const adapters = {
    './image-preview-cache': { activateImagePreviewCache() {}, clearImagePreviews() {}, invalidateImagePreviews() {} },
    '@/lib/cache/client-resources': { cachedFileSearch: (input, fallback) => fallback(input), navigateWorkspace: (href, fallback) => fallback(href) },
    '@/lib/cache/browser-workspace': { invalidateBrowserWorkspace() {}, clearBrowserWorkspace() {}, activeWorkspaceAccount: () => 'test-user', beginWorkspaceMutation: () => ({ commit() {}, rollback() {} }) },
    '@/lib/cache/optimistic-workspace': { changeWorkspaceFiles: () => () => {}, changeWorkspaceFolder: () => () => {} },
    '@/lib/workspace-cache': {
      cachedWorkspaceRead: (_url, _headers, loader) => loader(),
      invalidateWorkspaceCache: async () => {},
    },
    ...mocks,
  };
  const filename = path.resolve(__dirname, '../..', relative);
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  const localRequire = createRequire(filename);
  vm.runInThisContext(`(function(require,module,exports){${outputText}\n})`, { filename })(
    (name) => Object.hasOwn(adapters, name) ? adapters[name]
      : name === '@/lib/map-concurrent' ? load('lib/map-concurrent.ts')
      : name === '@/lib/folder-view' ? load('lib/folder-view.ts')
      : name === '@/lib/workspace-upload' ? load('lib/workspace-upload.ts')
      : localRequire(name), module, module.exports,
  );
  return module.exports;
};

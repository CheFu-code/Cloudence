const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const resources = load('lib/cache/workspace-resources.ts');
const helpers = load('lib/shared-by-me.ts', { './cache/workspace-resources': resources });
const optimistic = load('lib/cache/optimistic-workspace.ts', { './workspace-resources': resources });
const base = { $id: 'file', name: 'Report', isOwner: true, type: 'document', url: '', size: 1, users: [], owner: {}, $createdAt: '2026-01-01' };

test('recipient permissions combine folder access with individual expiration overrides without inventing edit access', () => {
  const file = { ...base, folderId: 'project', users: ['alice@example.test', 'bob@example.test', 'carol@example.test'], shareExpiresAt: '2000-01-01', shareExpiresAtByUser: { 'alice@example.test': null } };
  const folder = { id: 'project', sharedWith: ['bob@example.test'] };
  const recipients = helpers.fileRecipients(file, [folder]);
  assert.equal(recipients[0].status, 'active'); assert.equal(recipients[0].expiresAt, null);
  assert.equal(recipients[1].status, 'active'); assert.equal(recipients[1].viaFolder, true); assert.equal(recipients[1].directExpiry, '2000-01-01');
  assert.equal(recipients[2].status, 'expired');
  assert.equal(helpers.sharingExpiry('invalid'), 'Invalid expiry');
  const normalized = load('lib/cloudence-file.ts').normalizeFile({ ...file, id: 'file', shareExpiresAtByUser: file.shareExpiresAtByUser });
  assert.deepEqual(normalized.shareExpiresAtByUser, file.shareExpiresAtByUser);
  assert.equal(load('lib/cloudence-file.ts').normalizeFile({ ...file, id: 'file', isOwner: false }).shareExpiresAtByUser, undefined);
});

test('removing direct shares updates outgoing caches while inherited shares and link history remain manageable', () => {
  const file = { ...base, users: ['alice@example.test'] };
  const saved = { documents: [file], total: 1, folders: [], links: [], scanned: 1 };
  const remove = optimistic.changeWorkspaceFiles([{ file, changes: { users: [] } }]);
  assert.equal(remove('shared-by-me:files:', saved, true).documents.length, 0);
  const project = { id: 'project', name: 'Project', createdAt: '2026-01-01', section: 'documents', sharedWith: ['alice@example.test'] };
  const inherited = { ...saved, documents: [{ ...file, folderId: 'project' }], folders: [project] };
  assert.equal(remove('shared-by-me:files:', inherited, true).documents.length, 1);
  assert.equal(remove('shared-by-me:files:', { ...saved, documents: [{ ...file, hasProtectedLinks: true }] }, true).documents.length, 1);
  const folderOnly = { ...saved, folders: [project] };
  const stop = optimistic.changeWorkspaceFolder('documents', 'project', { ...folderOnly.folders[0], sharedWith: [] });
  assert.equal(stop('shared-by-me:folders:', folderOnly, true).folders.length, 0);
  assert.deepEqual(saved.documents[0].users, ['alice@example.test']); // Confirmed state remains intact for rollback.
});

test('failed link revocation restores its status and shows an error without changing other cached links', async () => {
  const link = { id: 'link', fileId: 'file', fileName: 'Report', status: 'active', expiresAt: '2099-01-01', downloads: 2, maxDownloads: 10, revoked: false, permission: 'download' };
  const saved = { documents: [base], folders: [], total: 1, scanned: 1, links: [link, { ...link, id: 'other' }] };
  let cached = saved, resolve;
  const request = new Promise(done => { resolve = done; });
  const notifications = [];
  const { useSharedByMe } = load('hooks/use-shared-by-me.ts', {
    react: { useState: initial => [initial, () => {}], useRef: value => ({ current: value }), useCallback: callback => callback },
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'owner' },
    './use-workspace-query': { useWorkspaceQuery: () => ({ data: saved }) },
    '@/lib/cache/workspace-reads': { readSharedByMe() {} },
    '@/lib/actions/file.actions': {}, '@/lib/actions/library.actions': { revokeProtectedLink: () => request },
    '@/lib/cache/workspace-resources': resources, '@/lib/cache/optimistic-workspace': optimistic, '@/lib/shared-by-me': helpers,
    '@/lib/cache/browser-workspace': { beginWorkspaceMutation: patch => {
      cached = patch('shared-by-me:links:', saved, true);
      return { commit() {}, rollback() { cached = saved; } };
    } }, './use-toast': { useToast: () => ({ toast: value => notifications.push(value) }) },
  });
  const operation = useSharedByMe('links', '').revokeLink(link);
  assert.equal(cached.links[0].status, 'revoked'); assert.equal(cached.links[1].status, 'active');
  resolve(Promise.reject(new Error('Network unavailable')));
  await operation;
  assert.equal(cached, saved); assert.equal(notifications[0].variant, 'destructive');
  assert.equal(helpers.linkStatus(link, Date.parse('2100-01-01')), 'expired');
  assert.equal(helpers.linkStatus({ ...link, downloads: 10 }), 'limit-reached');
});

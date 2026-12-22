const assert = require('node:assert/strict');
const test = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('account entry links skip the flow-ID redirect without changing app, prompt or return target', () => {
  const { accountAppUrl } = load('lib/account-app.ts');
  const params = { app: 'cloudence', prompt: 'select_account', returnTo: 'https://cloudence.chefu.co.za/dashboard' };
  for (const path of ['/login', '/register']) {
    const url = new URL(accountAppUrl(path, params));
    assert.match(url.searchParams.get('flow_id'), /^[a-f0-9]{32}$/);
    for (const [key, value] of Object.entries(params)) assert.equal(url.searchParams.get(key), value);
    assert.equal(url.pathname, path);
    assert.notEqual(url.searchParams.get('flow_id'), new URL(accountAppUrl(path, params)).searchParams.get('flow_id'));
  }
  const id = '0123456789abcdef0123456789abcdef';
  assert.equal(new URL(accountAppUrl('/login', { ...params, flow_id: id })).searchParams.get('flow_id'), id);
  for (const path of ['/', '/logout']) assert.equal(new URL(accountAppUrl(path)).searchParams.has('flow_id'), false);
});

test('runtimes without randomUUID retain the working legacy entry path', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else Reflect.deleteProperty(globalThis, 'crypto');
  });
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
  const { accountAppUrl } = load('lib/account-app.ts');
  const url = new URL(accountAppUrl('/login', { app: 'cloudence', returnTo: '/dashboard' }));
  assert.equal(url.searchParams.get('app'), 'cloudence');
  assert.equal(url.searchParams.get('returnTo'), '/dashboard');
  assert.equal(url.searchParams.has('flow_id'), false);
});

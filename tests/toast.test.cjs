const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

function feedback() {
  const calls = [], sounds = [], dismissed = [];
  let count = 0;
  const toast = { dismiss: id => dismissed.push(id) };
  for (const kind of ['success', 'error', 'info', 'warning', 'loading', 'message']) {
    toast[kind] = (title, options) => {
      const id = options.id ?? ++count;
      calls.push({ kind, title, options, id });
      return id;
    };
  }
  const api = load('hooks/use-toast.ts', {
    sonner: { toast }, '@/lib/interaction-sounds': { playSound: kind => sounds.push(kind) },
  });
  return { ...api, calls, sounds, dismissed };
}

test('loading feedback updates the same Sonner notification and preserves partial options', () => {
  const { toast, calls, sounds, dismissed, useToast } = feedback();
  const notification = toast({ title: 'Preparing ZIP', description: 'Checking files', duration: Infinity });
  assert.equal(calls[0].kind, 'loading');
  assert.deepEqual(sounds, []);
  notification.update({ title: 'ZIP requested', duration: 5000 });
  assert.equal(calls[1].id, notification.id);
  assert.equal(calls[1].kind, 'success');
  assert.equal(calls[1].options.description, 'Checking files');
  assert.equal(calls[1].options.duration, 5000);
  assert.deepEqual(sounds, ['success']);
  notification.dismiss();
  assert.deepEqual(dismissed, [notification.id]);
  assert.equal(useToast(), useToast()); // No per-consumer state/subscription.
});

test('errors use Sonner error styling, and native action/cancel options survive migration', () => {
  const { toast, calls, sounds, useToast, dismissed } = feedback();
  const action = { label: 'Retry', onClick() {} };
  const cancel = { label: 'Cancel', onClick() {} };
  toast({ title: 'Upload failed', className: 'error-toast extra', action, cancel });
  assert.equal(calls[0].kind, 'error');
  assert.equal(calls[0].options.className, 'extra');
  assert.equal(calls[0].options.action, action);
  assert.equal(calls[0].options.cancel, cancel);
  toast({ title: 'Move failed', variant: 'destructive' });
  toast({ title: 'Queue full', type: 'warning' });
  toast({ title: 'Nothing to index', type: 'info' });
  assert.deepEqual(calls.map(call => call.kind), ['error', 'error', 'warning', 'info']);
  assert.deepEqual(sounds, ['error', 'error']);
  useToast().dismiss();
  assert.deepEqual(dismissed, [undefined]);
});

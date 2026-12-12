import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_REPORTS, faultBody, installRuntimeFaults, isNoise } from '../src/net/runtimeFaults.js';

function fakeWin() {
  const listeners = {};
  return {
    navigator: { userAgent: 'test-ua' },
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
    fire: (t, e) => (listeners[t] || []).forEach((fn) => fn(e)),
    listeners,
  };
}

test('uncaught errors and rejections are sent once each to /client-error', () => {
  const win = fakeWin();
  const sent = [];
  installRuntimeFaults({ win, endpoint: () => 'https://w1/client-error', send: (url, body) => sent.push({ url, body: JSON.parse(body) }), build: () => '/assets/index-abc.js' });
  const err = new Error('boom');
  win.fire('error', { error: err, message: 'boom', filename: 'https://x/assets/index.js', lineno: 3, colno: 9 });
  win.fire('error', { error: err, message: 'boom' });
  win.fire('unhandledrejection', { reason: new Error('nope') });
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, 'https://w1/client-error');
  assert.equal(sent[0].body.kind, 'runtime');
  assert.equal(sent[0].body.message, 'boom');
  assert.equal(sent[0].body.ua, 'test-ua');
  assert.equal(sent[0].body.build, '/assets/index-abc.js');
  assert.equal(sent[1].body.kind, 'rejection');
});

test('reports are capped per page and noise is ignored', () => {
  const win = fakeWin();
  const sent = [];
  installRuntimeFaults({ win, endpoint: () => 'u', send: (u, b) => sent.push(b) });
  win.fire('error', { message: 'ResizeObserver loop completed with undelivered notifications.' });
  win.fire('error', { message: 'Script error.' });
  for (let i = 0; i < MAX_REPORTS + 4; i++) win.fire('error', { error: new Error('e' + i) });
  assert.equal(sent.length, MAX_REPORTS);
  assert.equal(isNoise('x', 'chrome-extension://abc/x.js'), true);
});

test('nothing is sent without a World 1 endpoint, and uninstall removes the listeners', () => {
  const win = fakeWin();
  const sent = [];
  const off = installRuntimeFaults({ win, endpoint: () => '', send: (u, b) => sent.push(b) });
  win.fire('error', { error: new Error('x') });
  assert.equal(sent.length, 0);
  off();
  assert.equal(win.listeners.error.length, 0);
});

test('the body keeps the load-fault caps', () => {
  const body = JSON.parse(faultBody({ message: 'm'.repeat(900), stack: 's'.repeat(9000) }));
  assert.equal(body.message.length, 300);
  assert.equal(body.stack.length, 2500);
});

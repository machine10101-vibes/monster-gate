import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CHAT_MAX_H, CHAT_MAX_W, CHAT_MIN_H, CHAT_MIN_W, CHAT_SIZE_KEY,
  chatSizeFromCorner, clampChatSize, readChatSize, writeChatSize,
} from '../src/ui/chatResize.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('dragging the top-right corner grows the chat and cannot shrink past the log', () => {
  const view = { w: 1280, h: 800 };
  const grown = chatSizeFromCorner({ w: 320, h: 112 }, { x: 140, y: 40 }, { x: 40, y: 140 }, view);
  assert.deepEqual(grown, { w: 420, h: 212 });
  const shrunk = chatSizeFromCorner({ w: 320, h: 112 }, { x: 0, y: 400 }, { x: 200, y: 0 }, view);
  assert.equal(shrunk.w, CHAT_MIN_W);
  assert.equal(shrunk.h, CHAT_MIN_H);
});

test('a dragged chat stays on the screen', () => {
  const capped = clampChatSize(4000, 4000, { w: 900, h: 700 });
  assert.equal(capped.w, Math.min(CHAT_MAX_W, 900 - 32));
  assert.equal(capped.h, Math.min(CHAT_MAX_H, 700 - 180));
  assert.ok(capped.w < 900);
  assert.ok(capped.h < 700);
});

test('the chosen size is remembered and a bad save is ignored', () => {
  const mem = new Map();
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
  };
  writeChatSize(store, { w: 480, h: 260 });
  assert.deepEqual(readChatSize(store, { w: 1280, h: 800 }), { w: 480, h: 260 });
  assert.equal(mem.get(CHAT_SIZE_KEY), '{"w":480,"h":260}');
  mem.set(CHAT_SIZE_KEY, '{');
  assert.equal(readChatSize(store), null);
  mem.set(CHAT_SIZE_KEY, '{"w":"big"}');
  assert.equal(readChatSize(store), null);
});

test('the corner grip is desktop-only and the chat mounts it', () => {
  const view = src('../src/net/worldView.js');
  const style = src('../src/style.css');
  assert.match(view, /mountChatResize\(chat/);
  assert.match(style, /#world-chat \.wc-resize/);
  assert.match(style, /body\.touch #world-chat \.wc-resize \{[^}]*display:\s*none/);
  assert.match(style, /cursor:\s*nesw-resize/);
});

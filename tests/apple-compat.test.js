import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { uuid } from '../src/engine/uuid.js';
import { Audio8 } from '../src/engine/audio.js';

const SRC = new URL('../src/', import.meta.url).pathname;
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

test('uuid works on Safari before 15.4, which has getRandomValues but no randomUUID', () => {
  const old = { getRandomValues: (b) => b.fill(7) };
  assert.match(uuid(old), V4);
  assert.match(uuid(undefined), V4);
  assert.equal(uuid({ randomUUID: () => 'native' }), 'native');
});

test('game code avoids Object.hasOwn and bare crypto.randomUUID, which older iPhones lack', () => {
  const bad = [];
  for (const f of files(SRC)) {
    const src = readFileSync(f, 'utf8');
    if (/Object\.hasOwn\(/.test(src)) bad.push(`${f}: Object.hasOwn`);
    if (/\bcrypto\.randomUUID\(\)/.test(src)) bad.push(`${f}: crypto.randomUUID`);
  }
  assert.deepEqual(bad, []);
});

test('sound wakes again after iOS suspends or interrupts it', () => {
  for (const state of ['suspended', 'interrupted', 'running', 'closed']) {
    const a = new Audio8();
    let resumed = 0;
    a.ctx = { state, resume: () => { resumed++; return Promise.resolve(); } };
    a.unlock();
    assert.equal(resumed, state === 'suspended' || state === 'interrupted' ? 1 : 0, state);
  }
  const audio = readFileSync(new URL('../src/engine/audio.js', import.meta.url), 'utf8');
  assert.match(audio, /this\.ctx\.state !== 'running' && this\.ctx\.state !== 'closed'/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /addEventListener\('pointerdown', \(\) => this\.audio\.unlock\(\), \{ once: true \}\)/);
  assert.match(main, /\['pointerdown', 'touchend', 'keydown'\]/);
});

test('the options card fits the height Safari actually shows', () => {
  const css = readFileSync(new URL('../src/ui/options.css', import.meta.url), 'utf8');
  assert.match(css, /max-height: min\(720px, calc\(100dvh - 24px/);
});

test('the menu column is lifted clear of the hotbar in the same pass, not a frame later', () => {
  // Every landscape tap runs four resize passes. Lifting on the next frame let the column drop and jump
  // back each time, and a tap in that frame missed the bag on a landscape iPhone SE.
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  const body = hud.slice(hud.indexOf('  layoutHud() {'), hud.indexOf('  clearMenuOfHotbar() {'));
  const sync = body.search(/\n\s*this\.clearMenuOfHotbar\(\);/);
  const raf = body.indexOf('requestAnimationFrame');
  assert.ok(sync > 0, 'layoutHud lifts the column directly');
  assert.ok(raf > sync, 'the next-frame check comes after the direct lift');
});

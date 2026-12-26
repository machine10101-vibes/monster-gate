import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { serverAnimState, hopsToAttack, hopHeight } from '../src/entities/serverAnim.js';

const monSrc = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');
const serverContent = readFileSync(new URL('../server/content.js', import.meta.url), 'utf8');

test('the server attack becomes each World 1 type\'s own attack animation', () => {
  assert.equal(serverAnimState('boar', 'attack'), 'charge');
  assert.equal(serverAnimState('wraith', 'attack'), 'bite');
  assert.equal(serverAnimState('lavabudgedragon', 'attack'), 'bite');
  for (const k of ['demonknight', 'holyknight', 'keepwarden']) {
    assert.equal(serverAnimState(k, 'windup'), 'wind');
    assert.equal(serverAnimState(k, 'attack'), 'strike');
    assert.equal(serverAnimState(k, 'recover'), 'recover');
  }
  assert.equal(serverAnimState('darksycledragon', 'attack'), 'windup');
  assert.ok(hopsToAttack('slime') && hopsToAttack('voidslime') && !hopsToAttack('boar'));
});

test('movement states pass through unchanged', () => {
  for (const type of ['slime', 'boar', 'wraith', 'demonknight']) {
    for (const s of ['idle', 'chase']) assert.equal(serverAnimState(type, s), s);
  }
  assert.equal(serverAnimState('boar', undefined), 'idle');
});

test('every monster type the World 1 server spawns has a mapped attack', () => {
  const found = [
    ...[...serverContent.matchAll(/\['([a-z]+)', \d+, \d+\]/g)].map((m) => m[1]),
    ...[...serverContent.matchAll(/monster\(`[a-z]+_\$\{i\}`, '([a-z]+)'/g)].map((m) => m[1]),
    ...[...serverContent.matchAll(/monster\('[a-z_0-9]+', '([a-z]+)'/g)].map((m) => m[1]),
  ];
  // Hens (src/data/chickens.js) never strike: they run.
  const types = [...new Set(found)].filter((t) => t !== 'chicken');
  assert.ok(types.length >= 6, `found ${types}`);
  for (const t of types) {
    const visible = hopsToAttack(t) || serverAnimState(t, 'attack') !== 'attack';
    assert.ok(visible, `${t} plays an attack`);
  }
});

test('the slime hop rises and lands', () => {
  assert.equal(hopHeight(0), 0);
  assert.equal(hopHeight(1), 0);
  assert.ok(hopHeight(0.5) > 1 && hopHeight(0.5) < 1.5);
  assert.ok(hopHeight(0.25) < hopHeight(0.5));
});

test('a server state change restarts the animation timer from when World 1 began it, and far damage numbers are hidden', () => {
  assert.match(monSrc, /applyServerAnimState\(serverState, startedAt = null\) \{\s*noteBlow\(this, String\(serverState \|\| 'idle'\), stateAge\(startedAt\)\);\s*noteSpecial\(this, String\(serverState \|\| 'idle'\), stateAge\(startedAt\)\);\s*const next = serverAnimState\(this\.type, serverState, strokeOf\(this, strokesOf\(this\.type\)\)\);\s*if \(next === this\.state\) return;\s*this\.state = next;[\s\S]{0,260}this\.t = stateAge\(startedAt\);/);
  assert.equal((monSrc.match(/this\.applyServerAnimState\(state\.state, state\.sa\)/g) || []).length, 2, 'both server state paths use the mapping and the start time');
  assert.doesNotMatch(monSrc, /!this\.serverController && (typeof state\.state === 'string'|state\.state)\) this\.state = state\.state/);
  assert.match(monSrc, /Math\.hypot\(hx - hp0\.x, hz - hp0\.z\) <= DAMAGE_TEXT_RANGE\) g\.hud\.floatText/);
});

test('World 1 monsters are always driven by the server, never by a browser', () => {
  assert.match(monSrc, /applyServerState\(state\) \{[\s\S]{0,400}this\.serverController = false;/);
  assert.doesNotMatch(monSrc, /this\.serverController = state\.controller_id === /);
  assert.doesNotMatch(monSrc, /if \(this\.serverController\) \{\s*this\.x = state\.x;/, 'no per-frame snap that freezes a locally controlled monster');
  assert.match(monSrc, /const ground = g\.world\?\.heightAt\?\.\(this\.x, this\.z\);/, 'server-driven monsters stand on the ground');
});

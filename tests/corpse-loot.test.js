import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Progress } from '../src/systems/progress.js';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FX, TYPES } from '../src/entities/pirateAI.js';
import { lootItemName } from '../src/ui/lootWindow.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a kill is recorded and its drops are rolled onto a list, not into the bag', () => {
  const p = new Progress();
  p.loadRaw({});
  p.recordKill('slime');
  assert.equal(p.kills('slime'), 1);
  assert.ok(p.seen('slime'));
  assert.equal(p.good('bones'), 0, 'recording a kill adds nothing to the bag');
  const drops = p.rollDrops('slime');
  assert.deepEqual(drops, [{ kind: 'good', id: 'bones', amount: 1 }]);
  assert.equal(p.good('bones'), 0, 'rolling adds nothing to the bag either');
  const chicken = p.rollDrops('chicken');
  assert.ok(chicken.some((d) => d.kind === 'material' || d.kind === 'good'));
  assert.ok(chicken.some((d) => d.id === 'bones'));
});

test('loot rows are named for gold, gear, goods and materials', () => {
  assert.equal(lootItemName({ kind: 'gold', id: 'gold' }), 'Gold');
  assert.equal(lootItemName({ kind: 'good', id: 'bones' }), 'Bones');
  assert.equal(lootItemName({ kind: 'material', id: 'holydust' }), 'Holy Dust');
  assert.equal(lootItemName({ kind: 'gear', id: 'holyhammer' }), 'Smiterfall War Hammer');
});

test('a body with loot stays: nothing dissolves, and the body leaves the monster list for the corpse list', () => {
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /const keepBody = !!this\.loot;/);
  assert.match(mon, /const dissolve = \(start, len, cols, n = 2\) => \{\s*if \(keepBody\) return 0;/);
  assert.match(mon, /const fade = keepBody \? 0 :/);
  assert.match(mon, /if \(u >= dur\) \{\s*this\.remove = true;\s*this\.leaveBody = keepBody;/);
  const main = src('../src/main.js');
  assert.match(main, /if \(m\.leaveBody && m\.loot\?\.items\?\.length\) this\.addCorpse\(m\);\s*else m\.dispose\(\);/);
  assert.match(main, /m\.loot = loot\.length && !m\.debugTank \? \{ items:/);
});

test('no last act is cut short: a body with nothing on it goes when it is over, and one with loot plays it out where it lies', () => {
  const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
  const dies = (type, loot) => {
    const m = new Monster({
      scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0, shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true }, player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
    }, type, 0, 0);
    Object.assign(m, { spawnT: 0, serverAuthoritative: true, serverId: 'm1', dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot });
    for (let i = 0; i < 60 * 6 && !m.remove; i++) m.deadAnim(1 / 60);
    return m;
  };
  const kinds = [...TYPES].filter((t) => MONSTER_BUILDERS[t]().kind);
  assert.ok(kinds.length > 15, `${kinds.length} of them`);
  for (const type of kinds) {
    const bare = dies(type, null);
    assert.ok(bare.remove && bare.deadT >= bare.lasts && bare.lasts > 1.9 && !bare.leaveBody, `${type} is cleared after ${bare.deadT} s, and its end takes ${bare.lasts}`);
    const full = dies(type, { items: [{ i: 0 }] });
    assert.ok(full.remove && full.leaveBody && full.deadT < FX[type].deathDur + 0.05, `${type} can be searched after ${full.deadT} s`);
  }
  assert.match(src('../src/main.js'), /if \(c\.deadT < \(c\.lasts \|\| 0\)\) c\.deadAnim\(dt\);/);
});

test('right-click opens a body\'s loot and otherwise still evades; F opens the nearest body', () => {
  const input = src('../src/engine/input.js');
  assert.match(input, /if \(!this\.onSecondary\?\.\(e\.clientX, e\.clientY\)\) this\.press\('evade'\);/);
  const main = src('../src/main.js');
  assert.match(main, /this\.input\.onSecondary = \(x, y\) => this\.started && !this\.uiBlocking && \(this\.rightClickBody\(x, y\) \|\| this\.rightClickStation\(x, y\) \|\| this\.targeting\.rightClick\(x, y\)\);/);
  assert.match(main, /const body = this\.nearestBody\(BODY_RANGE\);\s*if \(body\) \{\s*this\.openBody\(body\);/);
  assert.match(main, /else if \(lootWindowTarget\(\)\) hideLootWindow\(\);/, 'Escape closes the loot window');
  assert.match(main, /\|\| !!this\.nearestBody\(BODY_RANGE\);\s*this\.hud\.setTalkVisible\(near && this\.input\.touch\);/, 'touch players get the interact button beside a body');
});

test('on World 1 the client asks the server and a party sees Roll instead of Take', () => {
  const main = src('../src/main.js');
  assert.match(main, /if \(c\.loot\.server\) \{[\s\S]*?this\.mmo\?\.lootCorpse\?\.\(c\.loot\.corpseId, which, room\);\s*return;/);
  for (const t of ['corpse', 'corpse_update', 'corpse_gone']) assert.match(src('../src/net/mmo.js'), new RegExp(`msg\\.type === '${t}'`));
  assert.match(src('../src/net/mmo.js'), /const frame = \{ corpse_id: String\(corpseId\), index: which === 'all' \? 'all' : Number\(which\) \};/);
  assert.match(src('../src/net/mmo.js'), /encode\('loot_corpse', frame\)/);
  const win = src('../src/ui/lootWindow.js');
  assert.match(win, /const rolls = \(it\) => loot\.party && !it\.own;/, 'a hunter\'s own arrows are never rolled for');
  assert.match(win, /take\.textContent = rolls\(it\) \? 'Roll' : 'Take';/);
  assert.match(win, /all\.textContent = loot\.items\.some\(rolls\) \? 'Roll for all' : 'Loot all';/);
});

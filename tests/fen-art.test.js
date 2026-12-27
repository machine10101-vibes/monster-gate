import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildQuagmaw, buildBogling, QUAGMAW_SCALE, BOGLING_SCALE, QUAGMAW_VENTS, QUAGMAW_MOUTHS } from '../src/entities/quagmawModel.js';
import * as fen from '../src/entities/quagmawFenAI.js';
import { QUAGMAW_SKILLS } from '../src/data/quagmaw.js';
import { QUAGMAW_DEN as V } from '../src/data/quagmawDen.js';
import { planQuagmawDen } from '../src/world/quagmawDen.js';

/** The Drowned Fen art pass: the Bogling and Quagmaw keep their rigs and their cost, and the fen keeps its floor. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const meshes = (root) => {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n++; });
  return n;
};
const finite = (model, label) => {
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), label));
};
/** Runs a monster through `states` with the fen's own animation code, checking every matrix stays finite. */
function exercise(type, model, states, hp = 1) {
  const m = { type, model, obj: model.root, state: 'idle', hp, maxHp: 1, flash: 0, x: 3, y: 0, z: 5, yaw: 0.4, baseScale: type === 'quagmaw' ? QUAGMAW_SCALE : BOGLING_SCALE, game: null, home: { x: 3, z: 5 } };
  for (const state of states) {
    m.state = state;
    for (let i = 0; i < 90; i++) {
      const r = fen.animate(m, 1 / 60, { t: 2 + i / 60, spd: state === 'chase' ? 3 : 0, dist: 6, hk: 0, lookSm: 0.2, spawnS: 1, lat: 0, bank: 0 });
      assert.ok(Number.isFinite(r.rootY) && Number.isFinite(r.rootX), `${type} ${state} root`);
    }
    finite(model, `${type} ${state}`);
    assert.ok(model.mat.emissive.toArray().every((v) => Number.isFinite(v) && v >= 0 && v < 0.2), `${type} ${state}: the windup glow stays a tint, not a wash`);
  }
  const c = { u: 0, ease: (v) => v * v * (3 - 2 * v), side: 1, bs: m.baseScale, dissolve: () => 0, fl: { land: true } };
  for (c.u = 0; c.u < 3; c.u += 1 / 30) fen.dead(m, 1 / 30, c);
  finite(model, `${type} dead`);
}

test('the Bogling keeps its rig and its cost, and moves through every state', () => {
  const b = buildBogling();
  // Before the art pass: 7,880 triangles in 15 meshes. After round 1 and round 2 alike: 8,276 in 15 (round 2 only
  // repainted its back).
  assert.ok(b.tris > 7880 && b.tris <= 8700, `bogling triangles ${b.tris}`);
  assert.ok(meshes(b.root) <= 15, `bogling meshes ${meshes(b.root)}`);
  for (const k of ['body', 'head', 'jaw', 'lure', 'tail']) assert.ok(b.parts[k]?.isObject3D, `bogling part ${k}`);
  assert.equal(b.parts.legs.length, 4);
  for (const L of b.parts.legs) assert.ok(L.u.isObject3D && L.l.isObject3D && Math.abs(L.side) === 1 && (L.row === 0 || L.row === 1));
  // The lure and the eyes glow (their own unlit meshes), so a Bogling shows in the dark of the fen.
  for (const k of ['head', 'lure']) assert.ok(b.parts[k].children.filter((o) => o.isMesh).length === 2, `${k} has a glowing part`);
  assert.equal(BOGLING_SCALE, 1.35);
  exercise('bogling', b, ['idle', 'chase', 'bitewind', 'bite', 'slamwind', 'slam', 'spitwind', 'spit', 'recover']);
});

test('Quagmaw falls into the mire with a wave, a splash and a jolt, once, and the fen grows calm', () => {
  const model = buildQuagmaw();
  const seen = [];
  const note = (name) => (...a) => { seen.push([name, ...a]); };
  const game = {
    vfx: { plume: note('plume'), sparks: note('sparks'), debris: note('debris'), ring: note('ring') },
    fx: { cancelTelegraph() {}, burst: note('burst'), shockwave: note('shockwave') },
    world: { quagmawDen: { setRage: note('rage') } },
    shake: note('shake'),
    punch: note('punch'),
  };
  const m = { type: 'quagmaw', model, obj: model.root, state: 'dead', hp: 0, maxHp: 1, flash: 0, x: 3, y: 0, z: 5, yaw: 0.4, baseScale: QUAGMAW_SCALE, game, home: { x: 3, z: 5 } };
  const c = { u: 0, ease: (v) => v * v * (3 - 2 * v), side: 1, bs: m.baseScale, dissolve: () => 0, fl: {} };
  const run = (to) => { for (; c.u < to; c.u += 1 / 30) fen.dead(m, 1 / 30, c); };
  const count = (name) => seen.filter(([n]) => n === name).length;
  run(1.6);
  assert.equal(seen.length, 0, 'nothing flies before she lands');
  run(3.5);
  for (const k of ['ring', 'plume', 'debris']) assert.ok(count(k) >= 1, `her fall draws a ${k}`);
  for (const k of ['shake', 'punch']) assert.equal(count(k), 1, `one ${k}`);
  assert.deepEqual(seen.find(([n]) => n === 'rage'), ['rage', 0]);
});

test('Quagmaw keeps her rig and her cost, and moves through every state, calm and enraged', () => {
  const q = buildQuagmaw();
  // Before the art pass: 125,764 triangles in 47 meshes. After round 1: 133,200 in 46. After round 2: 134,296 in 46.
  assert.ok(q.tris > 125764 && q.tris <= 138000, `quagmaw triangles ${q.tris}`);
  assert.ok(meshes(q.root) <= 47, `quagmaw meshes ${meshes(q.root)}`);
  const p = q.parts;
  assert.ok(p.body.isObject3D && p.vents.isObject3D && p.ventMat.isMaterial);
  assert.equal(p.tail.length, 3);
  assert.equal(p.legs.length, 4);
  assert.deepEqual(p.necks.map((n) => n.kind), ['gator', 'toad', 'eel']);
  for (const n of p.necks) {
    assert.equal(n.segs.length, 4);
    assert.ok(n.head.isObject3D && n.jaw.isObject3D && n.jaw.parent === n.head && n.head.parent === n.segs[3]);
    // Each head has eyes (or the eel's lit jaw) that glow.
    assert.ok(n.head.children.some((o) => o.isMesh && o.material.isMeshBasicMaterial), `${n.kind} head glows`);
  }
  for (const c of p.vents.children) if (c.isMesh) assert.equal(c.material, p.ventMat);
  assert.equal(QUAGMAW_SCALE, 2);
  // Where the effects come from has not moved.
  assert.equal(QUAGMAW_VENTS.length, 12);
  assert.deepEqual(QUAGMAW_MOUTHS.gator.map((v) => +v.toFixed(2)), [0, 7.5, 5.8]);
  const states = ['idle', 'chase', ...Object.keys(QUAGMAW_SKILLS).flatMap((k) => [`${k}wind`, k]), 'recover'];
  exercise('quagmaw', q, states);
  exercise('quagmaw', buildQuagmaw(), states, 0.3);
});

test('the fen is redressed without moving its floor, and takes its own light from the sky', () => {
  const plan = planQuagmawDen();
  const count = (a) => a.reduce((s, v) => s + v, 0);
  // The walkable floor, the boardwalk, the mire and the pools are what they were before the art pass.
  assert.deepEqual([count(plan.open), count(plan.walk), count(plan.mire), count(plan.pool), count(plan.hall)], [4752, 323, 253, 112, 3006]);
  assert.equal(V.water, 2.2);
  const den = src('../src/world/quagmawDen.js');
  assert.match(den, /game\.sky\.denMood = MOOD/);
  assert.match(src('../src/world/sky.js'), /const mood = this\.denMood;\s*this\.denMood = null;/);
  // Repeated props are instanced, and nothing in the builder rolls its own dice.
  assert.match(den, /new THREE\.InstancedMesh/);
  assert.doesNotMatch(den, /Math\.random/);
  assert.doesNotMatch(src('../src/entities/quagmawModel.js'), /Math\.random/);
});

test('round 2: the banks, the water and the light are dressed without telling the game anything new', () => {
  const den = src('../src/world/quagmawDen.js');
  // The four great roots are drawn as a root on a low mound, but the game is still told the column's height there
  // (a shot in flight stops on `heightAt`), so they are the cover they were.
  assert.match(den, /coverH\.set\(i, 15 \+ n \* 1\.5\);/);
  // The low ledges of the banks too: a shot still stops at the foot of the bank (agent-logs/den-cover/cover.mjs).
  assert.match(den, /if \(ledge === 1 \|\| ledge === 2\) coverH\.set\(i, h\);\n\s*if \(ledge === 1\) h = /);
  assert.match(den, /heightAt: \(x, z\) => \{[^}]*return coverH\.get\(lz \* W \+ lx\) \?\? H\[lz \* W \+ lx\];/);
  // The landing's floor is the height it was: the boards are laid on it, not built into it.
  assert.match(den, /if \(dry\[i\]\) \{[^}]*h = FLOOR \+ 0\.3 \+ n \* 0\.08;/);
  assert.doesNotMatch(den, /if \(boards\(x, z\)\) \{\s*h = /);
  // The bank dressing is drawn as instances in the den's bands, not one mesh a root.
  assert.match(den, /name: 'quagmaw-banks'/);
  // No light is added that the renderer must work out each frame, and the light the den asks of the sky is still
  // one object, handed over once a frame.
  assert.doesNotMatch(den, /new THREE\.(PointLight|SpotLight|DirectionalLight|HemisphereLight|AmbientLight)/);
  assert.equal(den.match(/game\.sky\.denMood = MOOD;/g).length, 1);
  assert.match(den, /update\(dt, at = null, game = null\)/);
  // Nothing reads the group round 1 took out.
  for (const f of ['../src/world/quagmawDen.js', '../src/entities/quagmawAI.js', '../src/entities/boglingAI.js', '../src/entities/quagmawFenAI.js', '../src/main.js']) assert.doesNotMatch(src(f), /quagmaw-vault-root/, f);
  // The water's shader still only raises what cannot be negative.
  const water = src('../src/world/fenLand.js');
  assert.match(water, /pow\(/);
  assert.doesNotMatch(water, /Math\.random/);
  for (const m of water.matchAll(/pow\(([^;]*?),\s*[\d.]+\)/g)) assert.match(m[1], /^(max|clamp)\(/, `pow base guarded: ${m[0]}`);
});

test('what stands over a den steps aside only while it is in the camera\'s way', async () => {
  const { archLine, nearSight, stepAside } = await import('../src/world/denSight.js');
  const at = { x: 0, y: 2, z: 0 };
  const cam = { x: 0, y: 14, z: 12 };
  assert.ok(nearSight([1, 8, 6], cam, at, 3.4), 'between the two');
  assert.ok(nearSight([2, 14, 13], cam, at, 3.4), 'right by the camera');
  assert.ok(!nearSight([0, 3, -8], cam, at, 3.4), 'beyond the hunter');
  assert.ok(!nearSight([9, 10, 6], cam, at, 3.4), 'off to the side');
  // The far arch over the way goes, the one ahead of the hunter stays.
  const arch = (z) => {
    const g = { position: { x: 0, y: 1.7, z }, rotation: { y: 0 }, visible: true, children: [{ geometry: { boundingBox: { min: { x: -6, y: 0 }, max: { x: 6, y: 9 } } } }] };
    return { g, line: archLine(g) };
  };
  const list = [arch(5), arch(-12)];
  stepAside(list, cam, at, 3.6);
  assert.deepEqual(list.map((a) => a.g.visible), [false, true]);
});

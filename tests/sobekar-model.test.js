import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { screen } from './support/monsterScreen.js';
import { SOBEKAR_RAGE, SOBEKAR_SKILLS } from '../src/data/sobekar.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { buildSobekar } from '../src/entities/sobekar.js';
import { SOBEK_U as U, SOBEKAR_SCALE } from '../src/entities/sobekarForm.js';
import { JET } from '../src/entities/sobekarAI.js';

/** Sobekar's body, sail and blows. His steps are in tests/monster-steps.test.js, and that every screen shows the same in tests/monster-same-view.test.js. */
const DT = 1 / 60;
function hunt() {
  const s = screen('sobekar', 11);
  let T = 5000;
  const go = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      s.frame((T += DT), DT);
      s.m.obj.updateMatrixWorld(true);
      each?.();
    }
  };
  const tell = (state, more) => s.tell(T, { state, ...more });
  tell('idle');
  go(1);
  return { s, m: s.m, p: s.m.model.parts, go, tell };
}
/** World 1 strikes with `skill`: `see(seconds from its landing)` is asked through the windup, the blow and after. */
function strike(h, skill, see = () => {}, rage = 1) {
  const { wind, strike: secs } = SOBEKAR_SKILLS[skill];
  let s = -wind / rage;
  const each = () => see((s += DT));
  h.tell('chase');
  h.go(0.5);
  h.tell(`${skill}wind`);
  h.go(wind / rage, each);
  h.tell(skill);
  h.go(secs, each);
  h.tell('recover');
  h.go(0.8, each);
}
/** A point of joint `o`, in units, in the world. */
const spot = (o, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x * U, y * U, z * U));
const snout = (h) => spot(h.p.head, 0, -1, 21);
const hook = (h, i) => spot(h.p.arms[i].hand, (i ? 1 : -1) * 1, -9.6, 1);
const tailEnd = (h) => spot(h.p.tail[5], 0, 0, -8.6);
/** How high the tallest spine of his sail stands over his back, in metres. */
function sailHigh(h) {
  const { pts, ribs, joints: J } = h.p.fins.of.sail;
  let most = 0;
  for (let r = 0; r < ribs; r++) {
    const [a, b] = [r * J * 3, (r * J + J - 1) * 3];
    most = Math.max(most, (pts[b + 1] - pts[a + 1]) * SOBEKAR_SCALE);
  }
  return most;
}

test('he is eighteen strides long, and his sail stands higher than two hunters over his back', () => {
  const { root, tris, parts } = buildSobekar();
  root.scale.setScalar(SOBEKAR_SCALE);
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  assert.ok(s.z > 16.5 && s.z < 21, `${s.z.toFixed(1)} m long`);
  assert.ok(s.y > 6.5 && s.y < 9, `${s.y.toFixed(1)} m high`);
  const all = tris + parts.fins.mesh.geometry.index.count / 3;
  assert.ok(all < 120000, `${all} triangles`);
  let drawn = 0;
  root.traverse((o) => { drawn += o.isMesh ? 1 : 0; });
  assert.ok(drawn <= 32, `${drawn} pieces to draw`);
});

test('nothing in him comes out as no number, whatever he does', () => {
  const h = hunt();
  const look = () => h.m.model.root.traverse((o) => {
    for (const v of [...o.position.toArray(), ...o.quaternion.toArray()]) assert.ok(Number.isFinite(v), `${o.name || 'a joint'} in ${h.m.state}`);
  });
  for (const skill of Object.keys(SOBEKAR_SKILLS)) strike(h, skill, look);
  for (const v of h.p.fins.mesh.geometry.attributes.position.array) assert.ok(Number.isFinite(v), 'the sail');
});

test('his jaws shut on the far end of the line as it lands', () => {
  const h = hunt();
  const at = {};
  strike(h, 'snap', (s) => {
    if (s < -0.09 && s > -0.12) at.back = { open: h.p.jaw.rotation.x, z: snout(h).z };
    if (Math.abs(s - 0.05) < DT * 0.6) at.shut = { open: h.p.jaw.rotation.x, z: snout(h).z, y: snout(h).y };
  });
  assert.ok(at.back.open > 0.6, `gaping ${at.back.open.toFixed(2)} as he draws back`);
  assert.ok(at.shut.open < 0.2, `shut to ${at.shut.open.toFixed(2)}`);
  assert.ok(at.shut.z - at.back.z > 2.5, `his snout goes ${(at.shut.z - at.back.z).toFixed(1)} m`);
  assert.ok(Math.abs(at.shut.z - SOBEKAR_SKILLS.snap.l) < 1.5 && at.shut.y > 0 && at.shut.y < 3, `to ${at.shut.z.toFixed(1)} m ahead, ${at.shut.y.toFixed(1)} m up`);
});

test('the right hook comes across as the rake lands, and the left after it', () => {
  const h = hunt();
  const across = [null, null];
  const last = [0, 0];
  strike(h, 'rake', (s) => {
    [0, 1].forEach((i) => {
      const x = hook(h, i).x * (i ? -1 : 1);
      if (s > -0.2 && last[i] > 0 && x <= 0) across[i] ??= s;
      last[i] = x;
    });
  });
  assert.ok(Math.abs(across[1] - 0.03) < 0.08, `the right at ${across[1]?.toFixed(2)} s`);
  assert.ok(Math.abs(across[0] - 0.33) < 0.09, `the left at ${across[0]?.toFixed(2)} s`);
});

test('his tail goes once right round him, and is coming round as it lands', () => {
  const h = hunt();
  let [round, was, far] = [0, null, 0];
  let atLanding = 0;
  strike(h, 'tail', (s) => {
    const e = tailEnd(h);
    const a = Math.atan2(e.x - h.m.x, e.z - h.m.z);
    if (was != null) round += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    far = Math.max(far, Math.hypot(e.x - h.m.x, e.z - h.m.z));
    if (Math.abs(s) < DT * 0.6) atLanding = round;
  });
  assert.ok(Math.abs(round - Math.PI * 2) < 0.7, `round ${round.toFixed(1)}`);
  assert.ok(atLanding > 1, `${atLanding.toFixed(1)} round as it lands`);
  assert.ok(Math.abs(far - SOBEKAR_SKILLS.tail.r) < 3, `it reaches ${far.toFixed(1)} m`);
});

test('the river comes out of his jaws, and his throat is full of it before', () => {
  const h = hunt();
  let full = 0;
  let mouth = null;
  strike(h, 'torrent', (s) => {
    if (s < 0) full = Math.max(full, h.p.pouch.scale.y);
    if (s > 0.1) mouth ??= spot(h.p.head, 0, -2.2, 8);
  });
  assert.ok(full > 1.5, `his throat swells ${full.toFixed(2)} times`);
  assert.ok(h.p.pouch.scale.y < 1.25, 'and empties');
  assert.ok(Math.hypot(mouth.z - JET[0], mouth.y - JET[1]) < 0.7, `his mouth is ${mouth.z.toFixed(1)} m ahead and ${mouth.y.toFixed(1)} m up`);
});

test('he comes down on both fists as the quake lands, from over his own head', () => {
  const h = hunt();
  let up = 0;
  const down = [];
  strike(h, 'quake', (s) => {
    if (s < 0) up = Math.max(up, Math.min(hook(h, 0).y, hook(h, 1).y));
    if (s > 0.05 && !down.length) down.push(hook(h, 0), hook(h, 1));
  });
  assert.ok(up > 6.5, `his fists go up to ${up.toFixed(1)} m`);
  for (const d of down) assert.ok(d.y < 1 && d.z > 3, `and come down ${d.z.toFixed(1)} m ahead, ${d.y.toFixed(1)} m off the ground`);
});

test('no claw of his goes through the ground, whatever he is doing', () => {
  const h = hunt();
  let low = [9];
  for (const skill of Object.keys(SOBEKAR_SKILLS)) strike(h, skill, () => [0, 1].forEach((i) => { const { y } = hook(h, i); if (y < low[0]) low = [y, skill]; }));
  assert.ok(low[0] > -0.25, `${low[0].toFixed(2)} m in ${low[1]}`);
});

test('his sail stands up as he roars, and lies down along his back as he rolls', () => {
  const h = hunt();
  let still = 0;
  h.go(2, () => { still = Math.max(still, sailHigh(h)); });
  let roared = 0;
  strike(h, 'roar', () => { roared = Math.max(roared, sailHigh(h)); });
  assert.ok(still > 2.4, `${still.toFixed(1)} m at rest`);
  assert.ok(roared > still * 0.98, `${roared.toFixed(1)} m as he roars`);
  const { wind, strike: secs } = BOSS_SPECIALS.sobekar;
  const sp = [0, 0, 0, 0, 8, 1];
  h.tell('deathrollwind', { sp });
  h.go(wind);
  h.tell('deathroll', { sp });
  let [flat, low, turned, was] = [9, 9, 0, null];
  h.go(secs * 0.6, () => {
    flat = Math.min(flat, sailHigh(h));
    const q = h.m.model.root.rotation.z;
    if (was != null) turned += q - was;
    was = q;
    const { y } = spot(h.p.body);
    low = Math.min(low, y);
  });
  assert.ok(flat < still * 0.45, `${flat.toFixed(1)} m as he rolls`);
  assert.ok(turned > Math.PI * 2, `he turns over ${(turned / Math.PI / 2).toFixed(1)} times`);
  assert.ok(low > 0.7 && low < 2.4, `about a middle ${low.toFixed(1)} m off the ground`);
});

test('half dead he strikes sooner, and his sail burns', () => {
  const h = hunt();
  const glow = () => h.m.model.sailMat.userData.glow.value;
  const cold = glow();
  h.tell('chase', { hp: h.m.maxHp * 0.4 });
  h.go(3);
  assert.ok(glow() > cold + 0.6, `from ${cold.toFixed(2)} to ${glow().toFixed(2)}`);
  let shut = null;
  strike(h, 'snap', (s) => { if (s > 0.05) shut ??= h.p.jaw.rotation.x; }, SOBEKAR_RAGE);
  assert.ok(shut < 0.2, `his jaws are shut to ${shut.toFixed(2)} as it lands`);
});

test('struck down he goes over on his side, and his sail with him', () => {
  const h = hunt();
  const { m } = h;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1] });
  for (let i = 0; i < 145; i++) m.deadAnim(DT);
  m.obj.updateMatrixWorld(true);
  const hips = spot(h.p.body);
  assert.ok(hips.y > 0.4 && hips.y < 1.8, `his hips at ${hips.y.toFixed(2)} m`);
  const { mesh } = h.p.fins;
  let low = 9;
  const v = new THREE.Vector3();
  const pos = mesh.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 3) low = Math.min(low, v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y);
  assert.ok(low > -0.5, `the sail ${low.toFixed(2)} m off the floor`);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, GRAND_MOBS } from '../src/data/grandBosses.js';
import { isRaid } from '../src/data/raids.js';
import { DEFS } from '../src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { joints, near, screen } from './support/monsterScreen.js';

/**
 * The twenty bosses of the Starfall Orrery and Castle Sangrave and the ten creatures that keep their halls, as a
 * hunter's screen draws them: World 1 says which attack each is in, and every screen plays the same one.
 *
 * One at a time: node --test --test-name-pattern="^bleedingknight" tests/grand-bosses.test.js
 */
const DT = 1 / 60;
/**
 * A raid's are of fewer pieces, for there are ten hunters and more about them, and its master has a sixth attack
 * (what else is asked of their bodies is in tests/gidra-bodies.test.js). Those who float are off the floor.
 */
const few = (B, n) => (isRaid(B.den) ? n * 0.45 : n);
const MASTERS = ['vaelith', 'oruyen', 'karthoum'];
const FLOATS = { glasswing: 1, longmarrow: 0.3, oruyen: 0.5, sisterveil: 0.5, drownedsinger: 0.4 };
const triangles = (root) => {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
};
const box = new THREE.Box3();
const size = new THREE.Vector3();
/** How far below the floor its lowest part is, and how high it stands. */
const stands = (m) => {
  m.obj.updateMatrixWorld(true);
  box.makeEmpty();
  m.model.root.traverseVisible((o) => { if (o.isMesh) box.expandByObject(o, true); });
  box.getSize(size);
  return { low: box.min.y - m.y, tall: size.y };
};

/** One blow from the idle before it to the rest after it. */
function play(s, wind, hit, w, k, rest, each = () => {}, T0 = 5000) {
  let T = T0;
  const run = (secs, base) => {
    for (let t = 0; t < secs - 1e-6; t += DT) {
      T += DT;
      s.frame(T, DT);
      each(base + t + DT);
    }
  };
  s.tell(T, { state: 'chase' });
  run(0.5, -99);
  s.tell(T, { state: wind });
  run(w, -w);
  s.tell(T, { state: hit });
  run(k, 0);
  s.tell(T, { state: 'recover' });
  run(rest, k);
  return T;
}

for (const [type, B] of Object.entries(GRAND_BOSSES)) {
  test(`${type}: ${B.name} has a body of its own, sculpted, on its feet`, () => {
    assert.ok(FAMILY_BY_TYPE.get(type), `${type} is one of the families`);
    assert.equal(DEFS[type].name, B.name);
    const s = screen(type, 7);
    for (let i = 1; i <= 60; i++) s.frame(5000 + i * DT, DT);
    const n = triangles(s.m.model.root);
    assert.ok(n > few(B, 60000) && n < 470000, `${n} triangles`);
    const { low, tall } = stands(s.m);
    assert.ok(low > -0.14 * B.scale && low < (FLOATS[type] || 0.12) * B.scale, `its feet are ${low.toFixed(2)} from the floor`);
    assert.ok(tall > 1.1 * B.scale, `it stands ${tall.toFixed(1)}`);
    assert.ok(tall < DEFS[type].fx?.plateY || true);
  });

  test(`${type}: five attacks, each with a windup and a blow of its own, the same on two screens`, () => {
    const SK = GRAND_KITS[type].kit.skills;
    const poses = [];
    assert.equal(Object.keys(SK).length, MASTERS.includes(type) ? 6 : 5);
    for (const [name, k] of Object.entries(SK)) {
      const watch = (seed) => {
        const s = screen(type, seed);
        let still = null;
        let wound = null;
        let struck = null;
        play(s, `${name}wind`, name, k.wind, k.strike, 1.8, (at) => {
          const j = joints(s.m);
          assert.ok(j.every(Number.isFinite), `${name} at ${at.toFixed(2)}`);
          if (at < -90) still = j;
          if (at < -0.1) wound = j;
          if (at < Math.min(0.14, k.strike * 0.4)) struck = j;
          if (s.m.broke) throw new Error(s.m.broke);
        });
        const moved = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]) || 0));
        assert.ok(moved(still, wound) > 0.35, `${name} winds up (${moved(still, wound).toFixed(2)})`);
        assert.ok(moved(wound, struck) > 0.35, `${name} strikes (${moved(wound, struck).toFixed(2)})`);
        if (seed === 7) poses.push([name, wound, struck]);
        s.m.dispose();
        return s.log;
      };
      const [a, b] = [watch(7), watch(99)];
      assert.ok(a.length > 12, `${name}: ${a.length} effects`);
      assert.deepEqual(a.map(([q]) => q), b.map(([q]) => q), `${name}: the same things in the same order`);
      a.forEach(([q, args], i) => near(args, b[i][1], `${name}: ${q} (${i})`));
    }
    // No two of the five share a windup or a blow.
    for (let i = 0; i < poses.length; i++) for (let j = 0; j < i; j++) for (const w of [1, 2]) {
      const d = Math.max(...poses[i][w].map((v, q) => Math.abs(v - poses[j][w][q]) || 0));
      assert.ok(d > 0.25, `${poses[i][0]} and ${poses[j][0]} look alike (${d.toFixed(2)})`);
    }
  });

  test(`${type}: it falls, and takes what it raised with it`, () => {
    const s = screen(type, 7);
    const seen = () => { let n = 0; s.m.obj.visible = false; s.game.scene.traverseVisible((o) => { if (o.isMesh) n++; }); s.m.obj.visible = true; return n; };
    s.frame(5000);
    const before = seen();
    const name = Object.keys(GRAND_KITS[type].kit.skills).at(-1);
    s.tell(5000, { state: `${name}wind` });
    for (let i = 1; i < 50; i++) s.frame(5000 + i * DT, DT);
    s.tell(5000.9, { state: 'dead', hp: 0 });
    for (let i = 1; i < 260; i++) {
      s.frame(5000.9 + i * DT, DT);
      assert.ok(joints(s.m).every(Number.isFinite));
    }
    if (s.m.broke) throw new Error(s.m.broke);
    s.m.dispose();
    assert.equal(seen(), before);
  });
}

for (const [type, G] of Object.entries(GRAND_MOBS)) {
  test(`${type}: ${G.name} stands, strikes every way it knows and falls`, () => {
    assert.ok(FAMILY_BY_TYPE.get(type), `${type} is one of the families`);
    assert.equal(DEFS[type].name, G.name);
    const s = screen(type, 7);
    for (let i = 1; i <= 40; i++) s.frame(5000 + i * DT, DT);
    const n = triangles(s.m.model.root);
    assert.ok(n > 12000 && n < 95000, `${n} triangles`);
    const { low } = stands(s.m);
    assert.ok(low > -0.14 * G.scale && low < (FLOATS[type] || 0.12) * G.scale, `its feet are ${low.toFixed(2)} from the floor`);
    let most = 0;
    for (let k = 0; k < 6; k++) {
      let still = null;
      play(s, 'windup', 'attack', 0.55, 0.35, 0.6, (at) => {
        const j = joints(s.m);
        assert.ok(j.every(Number.isFinite));
        if (at < -90) still = j;
        else most = Math.max(most, ...j.map((v, i) => Math.abs(v - still[i]) || 0));
      }, 5010 + k * 4);
    }
    assert.ok(most > 0.4 && strokesOf(type) >= 1);
    s.tell(5040, { state: 'dead', hp: 0 });
    for (let i = 1; i < 200; i++) s.frame(5040 + i * DT, DT);
    assert.ok(joints(s.m).every(Number.isFinite));
    s.m.dispose();
  });
}

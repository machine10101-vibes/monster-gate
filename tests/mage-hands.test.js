import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CLASSES } from '../src/data/skills.js';
import { SKILL_POSES, samplePose } from '../src/entities/skillPoses.js';
import { comboStep } from '../src/entities/attackCombos.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { Player } from '../src/entities/player.js';

const mage = CLASSES.mage || Object.values(CLASSES).find((c) => c.id === 'mage');
const ACTIVE = [...mage.trainer, ...mage.paths.flatMap((p) => p.skills)].filter((s) => s.kind !== 'passive').map((s) => s.id);
const DT = 1 / 60;

/** Sample a timeline finely: [u, values, weight]. */
const frames = (pose) => Array.from({ length: 101 }, (_, i) => i / 100).map((u) => ({ u, ...samplePose(pose, u) }));

test('every mage spell works the free hand: it opens, turns at the wrist and closes as the pose hands back', () => {
  assert.equal(ACTIVE.length, 17);
  for (const id of ACTIVE) {
    const f = frames(SKILL_POSES[id]);
    const open = f.filter((x) => x.w === 1 && (x.v.oL || 0) > 0.5);
    assert.ok(open.length >= 40, `${id}: the free hand is open through the spell (${open.length}/101)`);
    assert.ok(f.some((x) => Math.abs(x.v.xL || 0) > 0.5 || Math.abs(x.v.tL || 0) > 0.9), `${id}: the wrist bends or turns`);
    // Shown open only while the pose still has weight: closed again by the end.
    const last = f.at(-1);
    assert.ok(last.w * (last.v.oL || 0) < 0.5, `${id}: the hand closes as the pose hands back`);
  }
});

test('a staff spell keeps both hands on the shaft for the release, then the second hand gestures', () => {
  for (const id of ACTIVE) {
    if (id === 'blink') continue;
    const staff = SKILL_POSES[id].staff;
    assert.equal(samplePose(staff, 0.1).v.two, 1, `${id}: two-handed on the release`);
    const free = frames(staff).filter((x) => (x.v.two ?? 1) < 0.05 && x.w * (x.v.oL || 0) > 0.5);
    assert.ok(free.length >= 10, `${id}: the second hand leaves the shaft open (${free.length})`);
    const firstFree = free[0].u;
    assert.ok(firstFree > 0.2, `${id}: not before the release (${firstFree})`);
    // On the shaft the hand is a fist.
    for (const x of frames(staff)) if ((x.v.two || 0) > 0.5) assert.ok(x.w * (x.v.oL || 0) <= 0.5, `${id}: closed on the shaft at ${x.u}`);
  }
});

test('the open hand is built beside each fist, hidden, on a hunter body only', () => {
  const m = buildHumanoid({ hd: true, style: 'real', kit: 'mage' });
  for (const side of ['L', 'R']) {
    const open = m[`open${side}`];
    const fist = m[`fist${side}`];
    assert.ok(open && fist, `open and closed ${side} hands`);
    assert.equal(open.visible, false);
    assert.equal(open.parent, m[`wrist${side}`], 'on the wrist with the fist');
    assert.equal(fist.parent, m[`wrist${side}`]);
    // The open hand is longer than the fist (the fingers hang straight) and no wider.
    const a = new THREE.Box3().setFromObject(open);
    const b = new THREE.Box3().setFromObject(fist);
    assert.ok(a.min.y < b.min.y - 0.02, `${side}: fingers reach past the fist`);
  }
  // A gloved hunter opens a gloved hand.
  const g = buildHumanoid({ hd: true, style: 'real', kit: 'mage', armor: { arms: 'iron' } });
  assert.ok(g.openL && g.openR);
  // Low detail and the old body keep the fist only.
  assert.equal(buildHumanoid({ hd: false, style: 'real', kit: 'mage' }).openL, null);
});

function caster(held) {
  const game = { scene: new THREE.Scene(), monsters: [], time: 0, progress: { classId: 'mage', data: {} }, audio: new Proxy({}, { get: () => () => {} }) };
  const p = new Player(game);
  p.setLook({});
  p.setArmor({});
  if (held) {
    p.setSheath(held);
    p.setHeld(held);
    p.drawWeapon();
  } else p.setHeld(null);
  for (let i = 0; i < 40; i++) {
    game.time += DT;
    p.tickStow?.(DT);
    p.pose(DT);
  }
  return p;
}

/** Play a spell to the end, recording which hands were shown open. */
function cast(p, id) {
  p.castSkillId = id;
  p.playCast(id, 0.3);
  const seen = [];
  while (p.castT > 0) {
    p.game.time += DT;
    p.castT = Math.max(0, p.castT - DT);
    p.stateT += DT;
    if (p.state === 'use' && p.stateT > p.stateDur) p.setState('idle');
    p.tickStow?.(DT);
    p.pose(DT);
    const m = p.model;
    seen.push({ u: 1 - p.castT / p.castDur, L: m.openL.visible, Lfist: m.fistL.visible, R: m.openR.visible, ik: p.ikW || 0 });
  }
  for (let i = 0; i < 20; i++) {
    p.game.time += DT;
    p.pose(DT);
  }
  return seen;
}

test('a wand caster opens the free hand for the spell; the wand hand keeps its grip', () => {
  const p = caster('wand');
  for (const id of ['fireball', 'frostbolt', 'meteor', 'chainlightning']) {
    const seen = cast(p, id);
    assert.ok(seen.filter((s) => s.L).length > seen.length * 0.4, `${id}: free hand open for much of the cast`);
    assert.ok(seen.every((s) => s.L !== s.Lfist), `${id}: exactly one of the open hand and the fist is shown`);
    assert.ok(seen.every((s) => !s.R), `${id}: the wand hand never opens`);
    assert.equal(p.model.openL.visible, false, `${id}: closed again after`);
    assert.equal(p.model.fistL.visible, true);
  }
});

test('bare-handed, both hands open; a book in the off hand stays held', () => {
  const bare = caster(null);
  const seen = cast(bare, 'fireball');
  assert.ok(seen.some((s) => s.L) && seen.some((s) => s.R), 'both hands open bare-handed');

  const p = caster('wand');
  p.model.bookG.add(new THREE.Object3D());
  p.model.bookG.visible = true;
  const withBook = cast(p, 'fireball');
  assert.ok(withBook.every((s) => !s.L), 'the hand holding the book never opens');
});

test('a staff caster opens the second hand only once it has let go of the shaft', () => {
  const p = caster('darkstaff');
  for (const id of ['fireball', 'meteor', 'stormcall']) {
    const seen = cast(p, id);
    assert.ok(seen.some((s) => s.L), `${id}: the second hand opens after the release`);
    assert.ok(seen.every((s) => !(s.L && s.ik > 0.5)), `${id}: never open while on the shaft`);
    assert.ok(seen.every((s) => !s.R), `${id}: the staff hand keeps its grip`);
  }
});

test('the wand chain works the free hand with each flick', () => {
  for (let combo = 0; combo < 3; combo++) {
    const step = comboStep({ kind: 'ranged', style: 'wand', held: 'wand' }, 'wand', combo);
    assert.ok(step.hands, `wand step ${combo} keys the free hand`);
  }
  for (let combo = 0; combo < 3; combo++) assert.ok(!comboStep({ kind: 'melee', style: 'sword', held: 'blade' }, 'blade', combo).hands, 'a sword chain leaves the hand alone');
  const p = caster('wand');
  p.beginAttack({ id: 'wand', kind: 'ranged', style: 'wand', dur: 0.5, stam: 0, held: 'wand' }, 0, () => {});
  let open = 0;
  let frames = 0;
  while (p.state === 'attack' && frames < 120) {
    p.game.time += DT;
    p.stateT += DT;
    if (p.stateT >= p.stateDur) p.setState('idle');
    p.pose(DT);
    frames++;
    if (p.model.openL.visible) open++;
  }
  assert.ok(open > 5, `the free hand opens through the flick (${open} frames)`);
  for (let i = 0; i < 10; i++) p.pose(DT);
  assert.equal(p.model.openL.visible, false, 'and closes after');
});

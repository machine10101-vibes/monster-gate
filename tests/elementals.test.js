import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CLASSES, SKILLS } from '../src/data/skills.js';
import { ELEMENTALS, ELEMENTAL_ORDER, elementalAttack, elementalOf, pathPoints } from '../src/data/elementals.js';
import { FORM_S, buildElementalModel, buildElementalProp, elementalPoint, poseElemental } from '../src/world/elementalModels.js';
import { BLOWS, shareElemental } from '../src/systems/elementals.js';
import { castSkill, clearSkillWorld, petSkill, petStatus, setPetMode, updateSkillWorld } from '../src/systems/skillcast.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { dropRemoteFx, tickRemoteFx } from '../src/net/remoteFx.js';
import { SKILL_POSES } from '../src/entities/skillPoses.js';
import { ELEMENTAL_KINDS } from '../src/world/elementalModels.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mage = CLASSES.mage;
const NOOP = () => {};
const quiet = (own = {}) => new Proxy(own, { get: (t, k) => (k in t ? t[k] : NOOP) });
const treeOf = (kind) => mage.paths.find((p) => p.id === ELEMENTALS[kind].path);
const learnedFor = (kind) => ({ [treeOf(kind).skills[0].id]: 1 });

/** A field with a mage in it, everything drawn into a real scene and nothing on a screen. */
function field(kind, foes = [{ x: 0, z: 6 }]) {
  const scene = new THREE.Group();
  const live = [];
  const hits = [];
  const game = {
    scene, monsters: [], time: 0, shake: NOOP, hitstop: NOOP, screenOf: () => [0, 0], mmo: null,
    player: {
      pos: { x: 0, y: 0, z: 0 }, yaw: 0, facing: { x: 0, z: 1 }, cds: {}, state: 'idle', hp: 100, maxHp: 100, mana: 500, maxMana: 500, stamina: 100, maxStamina: 100,
      playCast: NOOP, spend: NOOP, heal: NOOP, moveBy: NOOP, invuln: 0,
    },
    vfx: quiet({ scene, density: 1, n: (c) => c, add: (o) => { o.t ||= 0; live.push(o); return o; }, trail: () => ({ add: NOOP, end: NOOP }) }),
    fx: quiet(), audio: quiet(), hud: quiet(), world: { heightAt: () => 0, canStep: () => true, resolve: NOOP },
    progress: {
      classId: 'mage', data: { skills: { learned: kind ? learnedFor(kind) : {} } }, hasSkill: (id) => id === 'summonelemental' || (kind ? id in learnedFor(kind) : false),
      level: () => 1, attrRank: () => 0, weaponRank: () => 0, skillPoints: () => ({ spent: 1 }), hunterLevel: 10,
      gearBonus: { stamina: 0, crit: 0, hp: 0, mana: 0, melee: 0, spell: 0, ranged: 0 }, wornEnchants: { all: [] }, weaponItem: { dmg: 3, style: 'wand', kind: 'ranged' },
    },
    strikeMonster(m, dmg, dx, dz, knock, crit, type) { hits.push({ m, dmg, type }); return true; },
    items: [{ dmg: 3, style: 'wand', kind: 'ranged' }], sel: 0,
  };
  game.monsters = foes.map((f, i) => ({ y: 0, yaw: 0, radius: 0.5, hp: 1000, maxHp: 1000, dead: false, level: 1, serverId: `m${i}`, def: { aggro: 9, dmg: 1 }, status: [], afflict(what, t) { this.status.push([what, t]); }, ...f }));
  const step = (s, dt = 1 / 30) => {
    for (let t = 0; t < s - 1e-6; t += dt) {
      updateSkillWorld(game, dt);
      for (const o of live.splice(0)) {
        o.t += dt;
        if (!o.update || o.update(dt, o)) live.push(o);
        else o.dispose?.();
      }
      for (const m of game.monsters) if (m.slowT > 0) m.slowT -= dt;
    }
  };
  return { game, hits, step, scene, live };
}
const call = (f) => {
  f.game.player.cds = {};
  assert.equal(castSkill(f.game, 'summonelemental'), true);
  f.step(0.7);
  assert.ok(f.game.skillState.elemental, 'it answers');
};

test('each talent tree of the Mage has its own elemental, and the deepest tree decides which answers', () => {
  assert.deepEqual(ELEMENTAL_ORDER.map((k) => ELEMENTALS[k].path).sort(), mage.paths.map((p) => p.id).sort());
  assert.deepEqual([...ELEMENTAL_KINDS].sort(), [...ELEMENTAL_ORDER].sort());
  for (const kind of ELEMENTAL_ORDER) assert.equal(elementalOf(mage, learnedFor(kind)), kind);
  assert.equal(elementalOf(mage, {}), 'magma', 'no points yet: the first tree');
  assert.equal(elementalOf(mage, undefined), 'magma');
  const [fire, ice] = ['magma', 'frost'].map((k) => treeOf(k).skills);
  assert.equal(elementalOf(mage, { [fire[0].id]: 1, [ice[0].id]: 1, [ice[1].id]: 1 }), 'frost');
  assert.equal(pathPoints(mage, { [ice[0].id]: 2 }).ice, 2 * (ice[0].cost || 1));
});

test('every elemental has a basic attack and three skills, no two alike, each with its blows, its name and its picture', () => {
  const ids = new Set();
  const icons = src('../src/ui/skillIcons.js');
  for (const kind of ELEMENTAL_ORDER) {
    assert.equal(ELEMENTALS[kind].skills.length, 3);
    for (let n = 0; n <= 3; n++) {
      const a = elementalAttack(kind, n);
      assert.ok(!ids.has(a.id), a.id);
      ids.add(a.id);
      assert.equal(BLOWS[a.id]?.length, a.beats.length, `${a.id}: something happens at every beat`);
      assert.ok(a.beats.every((b) => b < a.dur), `${a.id}: inside its own time`);
      assert.ok(a.name && a.desc);
      if (n) assert.match(icons, new RegExp(`\\n  ${a.id}: \\(x\\)`), `${a.id} has an icon`);
    }
  }
  assert.equal(elementalAttack('magma', 4), null);
  const s = SKILLS.summonelemental;
  assert.ok(s && s.classId === 'mage' && s.source === 'trainer');
  assert.ok(s.dur < s.cd, 'out for a while, not for good');
  assert.ok(SKILL_POSES.summonelemental?.staff);
});

test('the three bodies stand on the ground, hold together in every pose, and give back what they borrowed', () => {
  for (const kind of ELEMENTAL_ORDER) {
    const m = buildElementalModel(kind);
    assert.ok(m.tris > 60000 && m.tris < 135000, `${kind}: ${m.tris} triangles`);
    poseElemental(m, 3);
    m.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m.root);
    assert.ok(box.max.y > 1.8 && box.max.y < 4, `${kind} stands ${box.max.y.toFixed(2)} tall`);
    assert.ok(box.min.y > -0.4 && box.min.y < 0.7, `${kind} from ${box.min.y.toFixed(2)}`);
    for (let act = -1; act <= 3; act++) for (const at of [0, 0.2, 0.5, 0.9, 1.3]) for (const age of [0, 0.6, 9]) {
      poseElemental(m, 7.3, { speed: act < 0 ? 1 : 0, stride: 2, act, at, side: -1, age, left: 5, heat: 0.5 });
      m.root.updateMatrixWorld(true);
      m.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${kind} act ${act} at ${at}`));
    }
    const part = Object.keys(m.parts)[0];
    const p = elementalPoint(m, part, 0, 0, 0, new THREE.Vector3());
    assert.ok(Number.isFinite(p.x + p.y + p.z));
    m.dispose();
  }
  for (const what of ['boulder', 'lance']) buildElementalProp(what).dispose();
});

test('Summon Elemental: it takes shape, fights by itself, and goes when its time is up', () => {
  for (const kind of ELEMENTAL_ORDER) {
    const f = field(kind);
    call(f);
    const e = f.game.skillState.elemental;
    assert.equal(e.kind, kind);
    const st = petStatus(f.game);
    assert.equal(st.petName, ELEMENTALS[kind].name);
    assert.equal(st.elemental, true);
    assert.equal(st.skills.length, 3);
    assert.equal(f.hits.length, 0, 'nothing while it is taking shape');
    assert.equal(petSkill(f.game, 1), false, 'nor any order');
    f.step(6);
    assert.ok(f.hits.length >= 3, `${kind} struck ${f.hits.length} times on its own`);
    assert.ok(f.hits.every((h) => h.type === 'spell'));
    f.step(SKILLS.summonelemental.dur);
    assert.equal(f.game.skillState.elemental, null);
    assert.equal(petStatus(f.game), null, 'and its bar with it');
    f.step(6);
    assert.equal(f.scene.children.length, 0, `${kind} leaves nothing in the world`);
  }
});

test('all nine skills reach their foes from the bar, wait for their cooldown, and stay inside World 1\'s stuns and slows', () => {
  for (const kind of ELEMENTAL_ORDER) for (const n of [1, 2, 3]) {
    const a = elementalAttack(kind, n);
    const f = field(kind, [{ x: 0, z: 6 }, { x: 0.6, z: 6.6 }]);
    call(f);
    setPetMode(f.game, 'defensive');
    f.step(FORM_S + 0.2);
    assert.equal(f.hits.length, 0, 'defensive: it waits');
    if (a.self) f.game.skillState.elemental.x = 0, f.game.skillState.elemental.z = 5;
    assert.equal(petSkill(f.game, n), true, a.id);
    assert.equal(petSkill(f.game, n), false, `${a.id} is spent`);
    f.step(5);
    assert.ok(f.hits.length >= 1, `${a.id} struck`);
    for (const [what, t] of f.game.monsters.flatMap((m) => m.status)) {
      if (what === 'stun') assert.ok(t <= 2.5, `${a.id} stuns ${t}`);
      if (what === 'slow') assert.ok(t <= 6, `${a.id} slows ${t}`);
    }
    assert.ok(petStatus(f.game).skills[n - 1].cd > 0);
    clearSkillWorld(f.game);
    assert.equal(f.game.skillState?.elemental || null, null);
  }
});

test('with nothing near, an order is refused and costs nothing', () => {
  const f = field('storm', [{ x: 60, z: 60 }]);
  call(f);
  f.step(FORM_S + 0.2);
  assert.equal(petSkill(f.game, 1), false);
  assert.equal(petStatus(f.game).skills[0].cd, 0);
});

test('it keeps up with its mage, and comes to them across the world', () => {
  const f = field('storm', []);
  call(f);
  f.step(FORM_S + 0.2);
  f.game.player.pos.x = 12;
  f.step(3);
  const e = f.game.skillState.elemental;
  assert.ok(Math.hypot(e.x - 12, e.z) < 4, `${e.x.toFixed(1)}, ${e.z.toFixed(1)}`);
  f.game.player.pos.x = 300;
  f.step(0.5);
  assert.ok(Math.hypot(e.x - 300, e.z) < 4);
});

/** What the others are sent, as they read it. */
const told = (f) => cleanAct(JSON.parse(JSON.stringify(captureAct({ ...f.game.player, state: 'idle', model: {} }, { elemental: shareElemental(f.game) }))));

test('every other screen has the same elemental in the same place doing the same thing, and it hurts nothing there', () => {
  for (const kind of ELEMENTAL_ORDER) for (const n of [1, 2, 3]) {
    const f = field(kind);
    call(f);
    f.step(FORM_S + 0.2);
    const other = field(null);
    const remote = { game: other.game, x: 0, y: 0, z: 0, yaw: 0, look: { cls: 'mage' }, model: { group: new THREE.Group() }, obj: new THREE.Group(), dead: false };
    petSkill(f.game, n);
    let same = 0;
    for (let i = 0; i < 120; i++) {
      f.step(1 / 30);
      remote.act = told(f);
      tickRemoteFx(remote, 1 / 30);
      const a = f.game.skillState.elemental;
      const b = remote.fxGame.skillState.elemental;
      assert.ok(b?.puppet && b.kind === kind);
      if (i > 5 && a.act === b.act) same++;
      // A leap or a dash is run by the watcher itself, so it may be a moment behind.
      if (i > 5 && a.act !== 1) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.6, `${kind} ${n}: ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} apart at ${i}`);
    }
    assert.ok(same > 95, `${kind} ${n}: the same attack on ${same} of 114 frames`);
    assert.equal(other.hits.length, 0, 'a stand-in strikes nothing');
    assert.equal(other.game.monsters[0].status.length, 0);
    assert.equal(petStatus(other.game), null, 'and gives the watcher no bar');
    dropRemoteFx(remote);
    remote.act = { ...remote.act, el: undefined };
  }
});

test('an elemental sent by a tampered client is refused or put back in range', () => {
  const f = field('frost');
  call(f);
  const good = told(f).el;
  assert.equal(good.length, 16);
  assert.equal(cleanAct({ el: ['toString', ...good.slice(1)] })?.el, undefined);
  assert.equal(cleanAct({ el: good.slice(0, 9) })?.el, undefined);
  const wild = cleanAct({ el: ['frost', ...Array(15).fill('1e999')] })?.el;
  if (wild) assert.ok(wild.slice(1).every(Number.isFinite));
  const a = { el: [...good] };
  const b = { el: [...good] };
  b.el[1] += 2;
  assert.ok(Math.abs(blendAct(a, b, 0.5).el[1] - good[1] - 1) < 1e-6, 'between two words it moves smoothly');
});

test('the bar, the tab and the pictures know the elementals', () => {
  assert.match(src('../src/ui/hud.js'), /dressPetBar/);
  assert.match(src('../src/ui/charTabs.js'), /classId === 'mage'\) tabs\.push\(\['pet', 'Elemental'\]\)/);
  assert.match(src('../src/ui/catalog.js'), /spec\.kind === 'elemental'/);
  assert.match(src('../play/index.html'), /class="pet-time"/);
});

import * as THREE from 'three';
import { CLASSES } from '../data/skills.js';
import { ELEMENTALS, elementalAttack, elementalOf } from '../data/elementals.js';
import { FORM_S, LEAVE_S, buildElementalModel, buildElementalProp, elementalPoint, poseElemental } from '../world/elementalModels.js';
import { prepareElemental } from '../world/elementalShop.js';
import { AMBIENT, ARRIVE, COLD, D, HOT, LEAVE, SHARDS, STONE, VOLT, callingCircle, eruption, fireBurst, groundMark, hurl, iceBurst, later, skyBolt, snowWall, spotKey, voltBurst } from '../world/elementalFx.js';
import { sceneClock } from '../world/worldClock.js';
import { actorDice, actorEvents, clockEvents } from '../engine/sparkDice.js';
import { abilityMul, applyBurn, applySlow, atRelease, nearest, petTarget, radiusHit, scaleDmg, skillWorld } from './skillcast.js';

/**
 * The Mage's elementals at work (src/data/elementals.js has their numbers, src/world/elementalModels.js their bodies).
 *
 * One runs on its own mage's screen, which decides where it goes and what it strikes. Every other screen is told that
 * (shareElemental, carried by the hunter's act) and runs the very same attacks through the same code with the same dice
 * on a stand-in game that can hurt nothing (src/net/remoteFx.js), so all hunters see the same elemental do the same.
 */
const R = D.R;
const TAU = Math.PI * 2;
const KINDS = Object.keys(ELEMENTALS);
/** Beyond this it does not walk: it comes apart and takes shape again beside its mage. */
const LOST = 24;
const turn = (from, to) => {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
};
const chest = (m) => ({ x: m.x, y: m.y + (m.hover || 0) + 0.85, z: m.z });
const at = new THREE.Vector3();
const point = (e, part, x, y, z) => {
  elementalPoint(e.model, part, x, y, z, at);
  return { x: at.x, y: at.y, z: at.z };
};

/* ------------------------------------------------------------------ */
/* Called and sent home                                                 */
/* ------------------------------------------------------------------ */

function raise(game, kind, x, z, yaw, life) {
  const st = skillWorld(game);
  dropElemental(game);
  const model = buildElementalModel(kind, { rough: !!game.rehearsing });
  game.scene.add(model.root);
  st.elemental = {
    kind, model, x, z, y: game.world.heightAt(x, z), yaw, vx: 0, vz: 0, spd: 0, stride: 0,
    act: -1, at: 0, count: 0, from: { x, z }, aim: { x, y: 0, z }, hop: 0,
    age: 0, was: -1, left: life, life, heat: 0, heatK: 0, acc: 0, gap: 0.4, cds: [0, 0, 0], prey: null, guard: null, order: null, held: null, ev: {},
  };
  return st.elemental;
}

export function dropElemental(game) {
  const st = skillWorld(game);
  const e = st.elemental;
  if (!e) return;
  st.elemental = null;
  dropHeld(e);
  game.scene.remove(e.model.root);
  e.model.dispose();
}

/** Everything of theirs gone at once: a new hunt, another hunter, a hunter out of sight. */
export function clearElementals(game) {
  dropElemental(game);
  skillWorld(game).elThings = [];
}

/** The Summon Elemental cast. On another hunter's stand-in only the circle is drawn: the elemental itself comes with their act. */
export function callElemental(game, s) {
  const p = game.player;
  const f = p.facing;
  const spot = { x: p.pos.x + f.x * 1.9 + f.z * 0.9, z: p.pos.z + f.z * 1.9 - f.x * 0.9 };
  p.playCast('cast', 0.95);
  D.use(actorDice(p, 'el:call', p.fxSeq | 0), () => callingCircle(game, spot.x, game.world.heightAt(spot.x, spot.z), spot.z));
  game.audio.tone(210, 0.5, 'triangle', 0.09, 260);
  game.audio.tone(420, 0.35, 'sine', 0.06, 300, 0.15);
  if (p.remote) return true;
  atRelease(game, p, 0.5, () => {
    const pr = game.progress;
    raise(game, elementalOf(CLASSES[pr.classId], pr.data?.skills?.learned), spot.x, spot.z, p.yaw, s.dur || 30);
  });
  return true;
}

/* ------------------------------------------------------------------ */
/* Orders                                                               */
/* ------------------------------------------------------------------ */

/** The elemental's state for its bar: null when none is out. */
export function elementalStatus(game, mode) {
  const e = skillWorld(game).elemental;
  if (!e || e.puppet) return null;
  const def = ELEMENTALS[e.kind];
  return {
    mode, life: e.left, lifeMax: e.life, kind: e.kind, petName: def.name, color: def.color, path: def.path, elemental: true,
    skills: def.skills.map((a, i) => ({ id: a.id, name: a.name, desc: a.desc, cd: Math.max(0, e.cds[i]), max: a.cd })),
  };
}

/** Orders one of its three skills (n: 1 to 3) at the foe it is fighting, or else the one nearest its mage. */
export function elementalSkill(game, n) {
  const e = skillWorld(game).elemental;
  const a = e && elementalAttack(e.kind, n);
  if (!e || !a || n < 1) return false;
  if (e.age < FORM_S || e.left <= LEAVE_S) return false;
  if (e.cds[n - 1] > 0) {
    game.hud?.toast?.(`${a.name} is not ready.`);
    return false;
  }
  const p = game.player;
  const near = (m) => m && !m.dead && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) <= 13;
  const foe = near(e.prey) ? e.prey : nearest(game, p.pos.x, p.pos.z, 13);
  if (!foe && !a.self) {
    game.hud?.toast?.('Nothing for your elemental to strike.');
    return false;
  }
  // A new order takes the place of one it had not got to yet, which is ready again.
  if (e.order) e.cds[e.order.n - 1] = 0;
  e.order = { n, foe, t: 0 };
  e.cds[n - 1] = a.cd;
  return true;
}

function begin(game, e, n, foe) {
  const a = elementalAttack(e.kind, n);
  e.act = n;
  e.at = 0;
  e.count = (e.count + 1) & 0xffff;
  e.foe = foe || null;
  e.from = { x: e.x, z: e.z };
  if (foe) e.yaw = Math.atan2(foe.x - e.x, foe.z - e.z);
  if (n === 0) e.gap = a.gap * (e.heat > 0 ? 0.5 : 1);
  aimAt(game, e, foe);
}

/** Where the blow goes: at the foe, short of it for a leap, or well past it for a dash. */
function aimAt(game, e, foe) {
  const id = elementalAttack(e.kind, e.act).id;
  const x = foe ? foe.x : e.x + Math.sin(e.yaw) * 3;
  const z = foe ? foe.z : e.z + Math.cos(e.yaw) * 3;
  const dx = x - e.from.x;
  const dz = z - e.from.z;
  const d = Math.hypot(dx, dz) || 1;
  const off = id === 'volcanicslam' ? -Math.min(d, 1 + (foe?.radius || 0.4)) : id === 'thunderdash' ? 2.6 : 0;
  e.aim.x = x + (dx / d) * off;
  e.aim.z = z + (dz / d) * off;
  // Never over the edge of a cliff.
  if (off > 0 && Math.abs(game.world.heightAt(e.aim.x, e.aim.z) - game.world.heightAt(x, z)) > 1.6) {
    e.aim.x = x;
    e.aim.z = z;
  }
  e.aim.y = foe ? chest(foe).y : game.world.heightAt(e.aim.x, e.aim.z) + 0.85;
}

/* ------------------------------------------------------------------ */
/* Blows                                                                */
/* ------------------------------------------------------------------ */

const power = (game, v) => Math.max(1, Math.round(v * abilityMul(game)));

function hit(game, e, m, v, knock = 2) {
  if (!m || m.dead) return;
  const dx = m.x - e.x;
  const dz = m.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  game.strikeMonster(m, scaleDmg(game, power(game, v), 'spell'), dx / d, dz / d, knock, false, 'spell');
  game.petStruck?.(m);
}
const blast = (game, x, z, r, v, knock, fn) => radiusHit(game, x, z, r, v > 0 ? power(game, v) : 0, knock, (m) => { if (v > 0) game.petStruck?.(m); if (!m.dead) fn?.(m); }, 'spell');
const stun = (m, t) => !m.dead && m.afflict('stun', t);

/** The foe a blow is for: its own mark on the mage's screen, the monster standing there on any other. */
const foeOf = (game, e) => (e.foe && !e.foe.dead ? e.foe : nearest(game, e.aim.x, e.aim.z, 2.6));
const aimPoint = (game, e) => {
  const m = foeOf(game, e);
  return m ? chest(m) : { x: e.aim.x, y: e.aim.y, z: e.aim.z };
};

/** Something of an elemental's that stays a while: it does its harm every half second. */
function linger(game, life, o) {
  const thing = { t: 0, acc: 0, life, ...o };
  (skillWorld(game).elThings ||= []).push(thing);
  return thing;
}

function dropHeld(e) {
  if (!e.held) return;
  e.held.root.parent?.remove(e.held.root);
  e.held.dispose();
  e.held = null;
}

/** What each attack does at each of its beats: BLOWS[id][beat](game, e, a). */
export const BLOWS = {
  /* ------------------------------ magma ------------------------------ */
  moltenfist: [(game, e, a) => {
    const S = e.count % 2 ? 'L' : 'R';
    const m = foeOf(game, e);
    const p = point(e, `fist${S}`, S === 'L' ? 40 : -40, 20, 22);
    fireBurst(game, p.x, p.y, p.z, 0.75);
    game.vfx.slashArc(e.x, e.y + 1.15, e.z, e.yaw, { radius: 1.7, thick: 0.6, sweep: 1.7, color: 0xff7a1e, life: 0.24, spin: S === 'L' ? -6 : 6 });
    game.vfx.debris(p.x, p.y, p.z, { color: STONE, count: 4, speed: 3, up: 2.5, size: [0.06, 0.14] });
    game.audio.tone(95, 0.16, 'square', 0.12, -40);
    game.audio.noise(0.14, 0.1, 700);
    if (m) {
      hit(game, e, m, a.power, 3);
      applyBurn(game, m, a.burn);
    }
  }],
  volcanicslam: [
    (game, e) => {
      const v = game.vfx;
      groundMark(game, 'crack', e.x, e.z, 1.3, { life: 1.1, grow: 0.08 });
      v.plume(e.x, e.y + 0.1, e.z, { color: [0x6a5a50, 0x82705f], count: 10, ring: true, spread: 0.6, out: 3, up: 0.6, size: 0.6, grow: 2.4, life: 1, alpha: 0.4, drag: 2.4 });
      v.debris(e.x, e.y + 0.1, e.z, { color: STONE, count: 8, speed: 3, up: 5, size: [0.08, 0.2], spread: 0.7 });
      game.audio.tone(70, 0.3, 'sawtooth', 0.12, 60);
    },
    (game, e, a) => {
      const x = e.aim.x;
      const z = e.aim.z;
      const y = game.world.heightAt(x, z);
      groundMark(game, 'crack', x, z, a.radius * 1.2, { life: 2.6, grow: 0.12 });
      groundMark(game, 'lava', x, z, 1.35, { life: 2.4, grow: 0.12 });
      eruption(game, x, y, z, a.radius);
      game.audio.tone(48, 0.5, 'sawtooth', 0.2, -18);
      game.audio.noise(0.4, 0.2, 420);
      game.shake(0.3);
      blast(game, x, z, a.radius, a.power, 6, (m) => {
        stun(m, a.stun);
        applyBurn(game, m, a.burn);
      });
    },
  ],
  magmabomb: [
    (game, e) => {
      const p = point(e, 'fistR', -40, 10, 14);
      const y = game.world.heightAt(p.x, p.z);
      groundMark(game, 'crack', p.x, p.z, 1.1, { life: 1.4, grow: 0.1 });
      game.vfx.debris(p.x, y + 0.1, p.z, { color: STONE, count: 10, speed: 2.6, up: 5, size: [0.08, 0.2], dust: 0x6a5a50 });
      fireBurst(game, p.x, y + 0.3, p.z, 0.6);
      dropHeld(e);
      e.held = buildElementalProp('boulder');
      e.held.root.position.set(0, -0.36, 0.16);
      e.model.parts.fistR.add(e.held.root);
      game.audio.tone(80, 0.3, 'sawtooth', 0.12, 50);
      game.audio.noise(0.25, 0.12, 500);
    },
    (game, e, a) => {
      const from = point(e, 'fistR', -40, 2, 18);
      const to = { x: e.aim.x, y: game.world.heightAt(e.aim.x, e.aim.z) + 0.35, z: e.aim.z };
      dropHeld(e);
      game.audio.tone(130, 0.25, 'sawtooth', 0.1, -50);
      const time = 0.4 + Math.hypot(to.x - from.x, to.z - from.z) * 0.035;
      const mote = (v, p) => {
        v.spark(p.x, p.y, p.z, R(-0.8, 0.8), R(-0.2, 1), R(-0.8, 0.8), D.pick(HOT), R(0.05, 0.1), 0.55, 2, 0.6);
        if (R(0, 1) < 0.4) v.puff(p.x, p.y, p.z, 0, 0.3, 0, 0x3a3230, 0.3, 0.9, { grow: 2.4, alpha: 0.35, hot: 0.3 });
      };
      hurl(game, 'boulder', from, () => to, time, { arc: 2.1, spin: 8, scale: 1.1, trail: { color: 0xff6a1a, width: 0.5, life: 0.32, glow: 2.4 }, mote }, () => {
        const y = to.y - 0.35;
        eruption(game, to.x, y, to.z, a.radius * 0.9);
        groundMark(game, 'lava', to.x, to.z, a.radius, { life: a.pool + 0.9, grow: 0.3 });
        game.audio.tone(52, 0.45, 'sawtooth', 0.18, -16);
        game.audio.noise(0.35, 0.18, 500);
        game.shake(0.24);
        blast(game, to.x, to.z, a.radius, a.power, 5, (m) => applyBurn(game, m, a.burn));
        const ev = {};
        const ev2 = {};
        linger(game, a.pool, {
          draw() {
            const v = game.vfx;
            v.glowNow(to.x, y + 0.3, to.z, 0xff6a1a, a.radius * 1.5, 0.35);
            D.each(clockEvents(ev, 14, spotKey(to.x, to.z, 'pool'), v.density), () => {
              const q = R(0, TAU);
              const d = a.radius * 0.8 * Math.sqrt(R(0, 1));
              v.spark(to.x + Math.cos(q) * d, y + 0.1, to.z + Math.sin(q) * d, R(-0.2, 0.2), R(0.8, 2.4), R(-0.2, 0.2), D.pick(HOT), R(0.05, 0.1), R(0.5, 1), 1.5, 0.4);
            });
            // Now and then a bubble bursts.
            D.each(clockEvents(ev2, 3, spotKey(to.x, to.z, 'bubble'), v.density), () => {
              const q = R(0, TAU);
              const d = a.radius * 0.65 * Math.sqrt(R(0, 1));
              const x = to.x + Math.cos(q) * d;
              const z = to.z + Math.sin(q) * d;
              v.prism(x, y, z, { w: 0.24, h: R(0.6, 1.2), segs: 4, color: 0xff5a14, core: 0xffd070, taper: 0.25, rise: 0.08, hold: 0.05, fall: 0.3, alpha: 0.8, flicker: true });
              v.sparks(x, y + 0.2, z, HOT, 5, 2, 0.07, 0.5, 7, 1.4);
            });
          },
          tick: () => blast(game, to.x, to.z, a.radius, a.dps, 0, (m) => applyBurn(game, m, 1.5)),
        });
      });
    },
  ],
  livingfurnace: [(game, e, a) => {
    const v = game.vfx;
    if (!e.puppet) e.heat = a.buff;
    groundMark(game, 'crack', e.x, e.z, a.radius * 1.15, { life: 2.4, grow: 0.25 });
    v.ring(e.x, e.y + 0.12, e.z, { color: 0xffb040, r0: 0.4, r1: a.radius * 1.25, life: 0.5, thick: 0.16, fill: 0.3 });
    v.ring(e.x, e.y + 1.2, e.z, { axis: 'cam', color: 0xffe0a0, r0: 0.3, r1: 2.6, life: 0.35, thick: 0.12 });
    fireBurst(game, e.x, e.y + 1.2, e.z, 1.7);
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * TAU;
      const x = e.x + Math.sin(q) * a.radius * 0.72;
      const z = e.z + Math.cos(q) * a.radius * 0.72;
      v.prism(x, game.world.heightAt(x, z), z, { w: 0.42, h: R(1.3, 2.2), segs: 5, color: 0xff5a14, core: 0xffd070, taper: 0.2, rise: 0.12, hold: 0.22, fall: 0.4, alpha: 0.8, flicker: true, delay: 0.02 * (i % 3) });
    }
    game.audio.tone(62, 0.8, 'sawtooth', 0.18, 30);
    game.audio.noise(0.6, 0.16, 380);
    game.shake(0.22);
    blast(game, e.x, e.z, a.radius, a.power, 5, (m) => applyBurn(game, m, a.burn));
  }],

  /* ------------------------------ frost ------------------------------ */
  icelance: [(game, e, a) => {
    const from = point(e, 'handL', 31, 30, 14);
    const m = foeOf(game, e);
    const to = aimPoint(game, e);
    const spot = () => (m && !m.dead ? chest(m) : to);
    game.vfx.ring(from.x, from.y, from.z, { axis: { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, color: 0xbfeaff, r0: 0.1, r1: 0.7, life: 0.22, thick: 0.18 });
    game.vfx.sparks(from.x, from.y, from.z, COLD, 8, 2.6, 0.06, 0.4, 4);
    game.audio.tone(900, 0.1, 'triangle', 0.07, 400);
    const time = Math.max(0.08, Math.hypot(to.x - from.x, to.z - from.z) / a.flight);
    hurl(game, 'lance', from, spot, time, { scale: 0.85, trail: { color: 0x8fd8ff, width: 0.32, life: 0.26, glow: 1.5 }, mote: (v, p) => v.spark(p.x, p.y, p.z, R(-0.5, 0.5), R(-0.5, 0.3), R(-0.5, 0.5), D.pick(COLD), R(0.03, 0.07), 0.6, 1.5, 0.6) }, (b) => {
      iceBurst(game, b.x, b.y, b.z, 0.8);
      game.audio.tone(1300, 0.12, 'triangle', 0.08, -500);
      if (m) {
        hit(game, e, m, a.power, 2);
        applySlow(game, m, a.slow, 0.6);
      }
    });
  }],
  glacialspikes: [(game, e, a) => {
    const v = game.vfx;
    const dx = Math.sin(e.yaw);
    const dz = Math.cos(e.yaw);
    const ox = e.x + dx * 0.9;
    const oz = e.z + dz * 0.9;
    const pace = 0.045;
    iceBurst(game, ox, e.y + 0.25, oz, 1.1);
    game.audio.tone(170, 0.35, 'triangle', 0.14, 260);
    game.audio.noise(0.45, 0.14, 2600);
    game.shake(0.2);
    for (let d = 0.7, i = 0; d < a.reach; d += 0.72, i++) {
      const tall = 1.1 + 1.5 * (d / a.reach) + R(0, 0.5);
      for (const side of i % 2 ? [-1, 1] : [0]) {
        const w = side * R(0.45, 0.85);
        const x = ox + dx * d + dz * w;
        const z = oz + dz * d - dx * w;
        const y = game.world.heightAt(x, z);
        v.prism(x, y - 0.08, z, { w: R(0.34, 0.5) * (side ? 0.8 : 1.15), h: tall * (side ? 0.7 : 1), color: 0x6fc0ee, core: 0xeafaff, solid: true, kind: 'ice', glow: true, tilt: 0.3, rise: 0.09, hold: 0.75, fall: 0.4, delay: d * pace, onShatter: (px, py, pz) => v.debris(px, py, pz, { color: SHARDS, count: 3, speed: 2.6, up: 3, size: [0.06, 0.15] }) });
      }
      if (i % 3 === 0) later(game, d * pace, () => {
        const x = ox + dx * d;
        const z = oz + dz * d;
        const y = game.world.heightAt(x, z);
        groundMark(game, 'frost', x, z, 1.5, { life: 3.4, grow: 0.2 });
        v.plume(x, y + 0.2, z, { color: [0xdcf2ff, 0xbfe2f6], count: 4, spread: 0.6, out: 1.4, up: 0.6, size: 0.5, grow: 2.6, life: 1.2, alpha: 0.3, drag: 2 });
        v.sparks(x, y + 0.4, z, COLD, 8, 4, 0.07, 0.5, 8, 2);
      });
    }
    // Each foe is struck as the ice reaches it.
    for (const m of game.monsters) {
      if (!m || m.dead) continue;
      const rx = m.x - ox;
      const rz = m.z - oz;
      const along = rx * dx + rz * dz;
      if (along < -0.6 || along > a.reach || Math.abs(rx * dz - rz * dx) > a.width + (m.radius || 0.4) * 0.6) continue;
      later(game, Math.max(0, along) * pace, () => {
        hit(game, e, m, a.power, 5);
        applySlow(game, m, a.slow, 0.5);
      });
    }
  }],
  crystalprison: [(game, e, a) => {
    const v = game.vfx;
    const m = foeOf(game, e);
    const x = m ? m.x : e.aim.x;
    const z = m ? m.z : e.aim.z;
    const y = game.world.heightAt(x, z);
    const hand = point(e, 'handL', 31, 30, 14);
    const wide = Math.max(0.55, (m?.radius || 0.45) * 1.15);
    v.streak(hand, { x, y: y + 0.9, z }, { color: 0xbfeaff, width: 0.16, life: 0.25 });
    groundMark(game, 'frost', x, z, wide + 1.5, { life: 3.4, grow: 0.25 });
    iceBurst(game, x, y + 0.6, z, 1);
    // A cage of ice leaning in over it, thickest in the middle.
    const hold = 1.62;
    for (let i = 0; i < 9; i++) {
      const q = (i / 9) * TAU + R(-0.1, 0.1);
      v.prism(x + Math.cos(q) * wide, y - 0.1, z + Math.sin(q) * wide, { w: R(0.3, 0.46), h: R(1.4, 2.3) + wide * 0.6, color: 0x5fb4ea, core: 0xeafaff, solid: true, kind: 'ice', glow: true, tilt: 0.22, rise: 0.16, hold, fall: 0.2, delay: 0.015 * i });
    }
    v.dome(() => ({ x, y, z }), { radius: wide + 0.75, color: 0x7fccff, life: 2, lift: 0.9 });
    game.audio.tone(620, 0.3, 'triangle', 0.12, 500);
    game.audio.noise(0.3, 0.1, 4200);
    if (m) stun(m, a.stun);
    later(game, 2, () => {
      iceBurst(game, x, y + 0.9, z, 1.9);
      v.debris(x, y + 0.8, z, { color: SHARDS, count: 18, speed: 6, up: 5, size: [0.09, 0.26], spread: 0.6, dust: 0xdcf2ff });
      v.ring(x, y + 0.12, z, { color: 0xbfeaff, r0: 0.3, r1: a.radius * 1.4, life: 0.4, thick: 0.14, fill: 0.2 });
      game.audio.tone(1500, 0.22, 'triangle', 0.12, -900);
      game.audio.noise(0.3, 0.16, 5200);
      game.shake(0.18);
      blast(game, x, z, a.radius, a.power, 4, (o) => applySlow(game, o, 2, 0.5));
    });
  }],
  whiteout: [(game, e, a) => {
    const v = game.vfx;
    const { x, z } = foeOf(game, e) || e.aim;
    const y = game.world.heightAt(x, z);
    groundMark(game, 'frost', x, z, a.radius * 1.15, { life: a.storm + 1.6, grow: 0.7 });
    snowWall(game, x, z, a.radius, a.storm);
    v.ring(x, y + 0.12, z, { color: 0xeafaff, r0: a.radius * 1.3, r1: 0.5, life: 0.45, thick: 0.1, fill: 0.15 });
    v.plume(x, y + 0.2, z, { color: [0xdcf2ff, 0xffffff], count: 16, ring: true, spread: a.radius * 0.6, out: 1.6, up: 0.4, size: 0.9, grow: 2.6, life: 1.8, alpha: 0.34, drag: 1.6, curl: 0.6 });
    game.audio.noise(1.4, 0.16, 900, 0.5);
    game.audio.tone(300, 0.9, 'sine', 0.08, 260);
    blast(game, x, z, a.radius, a.power, 0, (m) => applySlow(game, m, 1.6, 0.45));
    const ev = {};
    const ev2 = {};
    linger(game, a.storm, {
      draw() {
        D.each(clockEvents(ev, 8, spotKey(x, z, 'icicle'), v.density), () => {
          const q = R(0, TAU);
          const d = a.radius * 0.85 * Math.sqrt(R(0, 1));
          const px = x + Math.cos(q) * d;
          const pz = z + Math.sin(q) * d;
          const py = game.world.heightAt(px, pz);
          v.streak({ x: px - 0.9, y: py + 4.4, z: pz - 0.4 }, { x: px, y: py + 0.1, z: pz }, { color: 0xbfeaff, width: 0.12, life: 0.16 });
          v.prism(px, py - 0.05, pz, { w: R(0.14, 0.24), h: R(0.5, 1), color: 0x7fc8f0, core: 0xf0fcff, solid: true, kind: 'ice', tilt: 0.4, rise: 0.05, hold: 0.45, fall: 0.3, delay: 0.1 });
          v.sparks(px, py + 0.2, pz, COLD, 4, 2.4, 0.05, 0.4, 7);
        });
        D.each(clockEvents(ev2, 20, spotKey(x, z, 'snow'), v.density), () => {
          const q = R(0, TAU);
          const d = a.radius * R(0.3, 1);
          v.puff(x + Math.cos(q) * d, y + R(0.2, 2), z + Math.sin(q) * d, -Math.sin(q) * 4.5, 0, Math.cos(q) * 4.5, D.pick([0xffffff, 0xdcf2ff]), R(0.16, 0.34), 0.7, { grow: 1.8, alpha: 0.3, lift: 0, curl: 0.4, drag: 0.8 });
        });
      },
      tick() {
        game.audio.noise(0.5, 0.05, 1100, 0.5);
        blast(game, x, z, a.radius, a.dps, 0, (m) => applySlow(game, m, 1.2, 0.45));
      },
    });
  }],

  /* ------------------------------ storm ------------------------------ */
  arcbolt: [(game, e, a) => {
    const v = game.vfx;
    const S = e.count % 2 ? 'L' : 'R';
    const from = point(e, `hand${S}`, S === 'L' ? 39 : -39, 28, 16);
    const m = foeOf(game, e);
    const to = aimPoint(game, e);
    v.bolt(from, to, { seg: 10, width: 0.2, jag: 0.4, life: 0.24, branches: 2, color: 0xc5ecff });
    later(game, 0.08, () => v.bolt(from, to, { seg: 14, width: 0.08, jag: 0.22, life: 0.12, branches: 2, color: 0xffffff }));
    v.glow(from.x, from.y, from.z, 0x9fe8ff, 1.5, 0.16);
    voltBurst(game, to.x, to.y, to.z, 0.75);
    game.audio.tone(1100, 0.08, 'sawtooth', 0.07, -700);
    game.audio.noise(0.12, 0.09, 3800);
    if (!m) return;
    hit(game, e, m, a.power, 2);
    const next = nearest(game, m.x, m.z, a.jump, new Set([m]));
    if (!next) return;
    const there = chest(next);
    later(game, 0.07, () => {
      v.bolt(to, there, { seg: 8, width: 0.14, jag: 0.36, life: 0.2, branches: 1, color: 0xb5ecff });
      voltBurst(game, there.x, there.y, there.z, 0.55);
      hit(game, e, next, a.power * 0.6, 1);
    });
  }],
  thunderdash: [
    (game, e) => {
      const v = game.vfx;
      groundMark(game, 'charge', e.from.x, e.from.z, 1.4, { life: 0.8, grow: 0.1, color: 0x4ab0ff });
      voltBurst(game, e.x, e.y + 1.1, e.z, 1.2);
      v.ring(e.x, e.y + 0.12, e.z, { color: 0x9fe8ff, r0: 1.6, r1: 0.3, life: 0.2, thick: 0.2 });
      game.audio.tone(1500, 0.14, 'sawtooth', 0.1, -1000);
      game.audio.noise(0.2, 0.14, 3000);
    },
    (game, e, a) => {
      const v = game.vfx;
      const y0 = game.world.heightAt(e.from.x, e.from.z);
      const y1 = game.world.heightAt(e.aim.x, e.aim.z);
      const b = { x: e.aim.x, y: y1 + 1, z: e.aim.z };
      const s = { x: e.from.x, y: y0 + 1, z: e.from.z };
      v.bolt(s, b, { seg: 16, width: 0.42, jag: 0.5, life: 0.34, branches: 3, color: 0x8fdcff });
      v.bolt({ ...s, y: s.y + 0.5 }, { ...b, y: b.y + 0.4 }, { seg: 14, width: 0.2, jag: 0.7, life: 0.26, branches: 2, color: 0xeaffff });
      later(game, 0.1, () => v.bolt({ ...s, y: s.y - 0.5 }, { ...b, y: b.y - 0.4 }, { seg: 14, width: 0.14, jag: 0.5, life: 0.2, branches: 3, color: 0xffffff }));
      const dx = b.x - s.x;
      const dz = b.z - s.z;
      const len = Math.hypot(dx, dz) || 1;
      for (let d = 0.8; d < len; d += 1.6) {
        const x = s.x + (dx / len) * d;
        const z = s.z + (dz / len) * d;
        groundMark(game, 'crack', x, z, 0.9, { life: 1.3, grow: 0.06, color: 0x4ad0ff, core: 0xeaffff });
        v.plume(x, game.world.heightAt(x, z) + 0.2, z, { color: [0x6a7896, 0x8a9ab8], count: 2, spread: 0.3, out: 1, up: 0.5, size: 0.4, grow: 2.4, life: 0.9, alpha: 0.32 });
      }
      groundMark(game, 'charge', b.x, b.z, 1.9, { life: 1.1, grow: 0.12, color: 0x4ab0ff });
      voltBurst(game, b.x, b.y, b.z, 1.5);
      game.audio.tone(140, 0.3, 'square', 0.14, -60);
      game.audio.noise(0.35, 0.18, 1600);
      game.shake(0.2);
      for (const m of game.monsters) {
        if (!m || m.dead) continue;
        const k = Math.max(0, Math.min(1, ((m.x - s.x) * dx + (m.z - s.z) * dz) / (len * len)));
        if (Math.hypot(m.x - s.x - dx * k, m.z - s.z - dz * k) > a.width + (m.radius || 0.4) * 0.6) continue;
        const c = chest(m);
        voltBurst(game, c.x, c.y, c.z, 0.7);
        hit(game, e, m, a.power, 4);
        stun(m, a.stun);
      }
    },
  ],
  balllightning: [(game, e, a) => {
    const v = game.vfx;
    const from = point(e, 'torso', 0, 80, 44);
    const dx = Math.sin(e.yaw);
    const dz = Math.cos(e.yaw);
    const reach = Math.max(2, Math.min(6.5, Math.hypot(e.aim.x - from.x, e.aim.z - from.z) + 1.2));
    voltBurst(game, from.x, from.y, from.z, 1.1);
    game.audio.tone(320, 0.4, 'sawtooth', 0.09, 160);
    const ev = {};
    const key = spotKey(from.x, from.z, 'orb');
    const orb = { x: from.x, y: from.y, z: from.z };
    // Quick off the hands, slow at the end, always at the height of a foe's chest.
    const move = (t) => {
      const k = 1 - (1 - Math.min(1, t / a.orb)) ** 2;
      orb.x = from.x + dx * reach * k;
      orb.z = from.z + dz * reach * k;
      const want = game.world.heightAt(orb.x, orb.z) + 1.05;
      orb.y = from.y + (want - from.y) * Math.min(1, t * 2) + Math.sin(t * 7) * 0.07;
    };
    v.dome(() => orb, { radius: 0.52, color: 0x6fd0ff, life: a.orb, lift: 0, squash: 1 });
    v.dome(() => orb, { radius: 0.34, color: 0xe8fbff, life: a.orb, lift: 0, squash: 1 });
    linger(game, a.orb, {
      draw(t) {
        move(t);
        v.glowNow(orb.x, orb.y, orb.z, 0xffffff, 0.9, 1);
        v.glowNow(orb.x, orb.y, orb.z, 0x4ab8ff, 2.6 + Math.sin(t * 30) * 0.3, 0.8);
        D.each(clockEvents(ev, 16, key, v.density), () => {
          const q = R(0, TAU);
          const up = R(-1, 1);
          const d = R(0.6, 1.15);
          v.bolt({ ...orb }, { x: orb.x + Math.cos(q) * d, y: orb.y + up * 0.7, z: orb.z + Math.sin(q) * d }, { seg: 5, width: 0.05, jag: 0.18, life: 0.11, branches: 1, color: 0xb5ecff });
          v.spark(orb.x, orb.y, orb.z, Math.cos(q) * 2, up * 2, Math.sin(q) * 2, D.pick(VOLT), 0.05, 0.4, 3);
        });
      },
      tick() {
        game.audio.tone(900, 0.06, 'sawtooth', 0.04, -500);
        blast(game, orb.x, orb.z, a.radius, a.power, 0);
        // A lash of light to every foe it shocks.
        for (const m of game.monsters) {
          if (!m || m.dead || Math.hypot(m.x - orb.x, m.z - orb.z) > a.radius + (m.radius || 0.4) * 0.4) continue;
          const c = chest(m);
          v.bolt({ ...orb }, c, { seg: 8, width: 0.12, jag: 0.34, life: 0.2, branches: 1, color: 0xc5ecff });
          v.sparks(c.x, c.y, c.z, VOLT, 6, 4, 0.05, 0.3, 5);
        }
      },
      end() {
        voltBurst(game, orb.x, orb.y, orb.z, 1.5);
        groundMark(game, 'charge', orb.x, orb.z, 1.6, { life: 0.9, grow: 0.1, color: 0x4ab0ff });
        game.audio.noise(0.2, 0.12, 2600);
      },
    });
  }],
  eyeofthestorm: [0, 1, 2, 3, 4].map((i) => (game, e, a) => {
    const v = game.vfx;
    if (i === 0) {
      groundMark(game, 'charge', e.x, e.z, 3.4, { life: 1.9, grow: 0.3, color: 0x4ab0ff });
      v.ring(e.x, e.y + 0.14, e.z, { color: 0x9fe8ff, r0: 0.5, r1: a.radius * 0.6, life: 0.6, thick: 0.05 });
    }
    // Its foes in an order every screen counts alike.
    const foes = game.monsters
      .filter((m) => m && !m.dead && (m === e.foe || (m.def?.aggro || 0) > 0) && Math.hypot(m.x - e.x, m.z - e.z) <= a.radius)
      .sort((p, q) => String(p.serverId ?? '').localeCompare(String(q.serverId ?? '')) || p.x - q.x);
    const m = foes[i % (foes.length || 1)];
    const q = R(0, TAU);
    const d = R(1.5, 3.5);
    const x = m ? m.x : e.aim.x + Math.cos(q) * d;
    const z = m ? m.z : e.aim.z + Math.sin(q) * d;
    skyBolt(game, x, game.world.heightAt(x, z), z, 1.15);
    const top = point(e, i % 2 ? 'handL' : 'handR', i % 2 ? 39 : -39, 28, 16);
    v.bolt(top, { x: top.x, y: top.y + 5, z: top.z }, { seg: 9, width: 0.1, jag: 0.4, life: 0.2, branches: 1, color: 0x9fe8ff });
    game.audio.tone(75, 0.35, 'sawtooth', 0.15, -30);
    game.audio.noise(0.3, 0.17, 1900);
    game.shake(0.16);
    blast(game, x, z, 1.4, a.power, 3, (o) => stun(o, a.stun));
  }),
};

/* ------------------------------------------------------------------ */
/* One step, the same on every screen                                   */
/* ------------------------------------------------------------------ */

/** Its attack runs on: each beat it passes happens, a leap or a dash carries it from where it stood to where it aimed. */
function runAct(game, e, dt) {
  e.hop = 0;
  if (e.act < 0) return;
  const a = elementalAttack(e.kind, e.act);
  const was = e.at;
  e.at += dt;
  const fired = a.beats.map((b, i) => (was < b && e.at >= b ? i : -1)).filter((i) => i >= 0);
  if (a.id === 'volcanicslam' || a.id === 'thunderdash') {
    const [t0, t1] = a.beats;
    const k = Math.max(0, Math.min(1, (e.at - t0) / (t1 - t0)));
    if (e.at >= t0 && (e.at < t1 || fired.includes(1))) {
      e.x = e.from.x + (e.aim.x - e.from.x) * k;
      e.z = e.from.z + (e.aim.z - e.from.z) * k;
      e.y = game.world.heightAt(e.x, e.z);
      if (a.id === 'volcanicslam') e.hop = Math.sin(k * Math.PI) * 2.5;
    }
  }
  if (fired.length) {
    place(e);
    for (const i of fired) D.use(actorDice(game.player, `el:${a.id}:${i}`, e.count), () => BLOWS[a.id][i](game, e, a));
  }
  if (e.at >= a.dur) {
    e.act = -1;
    e.foe = null;
    dropHeld(e);
  }
}

/** Stands the body where it is and poses it. */
function place(e) {
  const root = e.model.root;
  root.visible = true;
  root.position.set(e.x, e.y + e.hop, e.z);
  root.rotation.y = e.yaw;
  const a = e.act >= 0 ? elementalAttack(e.kind, e.act) : null;
  poseElemental(e.model, sceneClock(), {
    speed: e.act >= 0 ? 0 : Math.min(1, e.spd / 5), stride: e.stride, act: a ? e.act : -1, at: e.at, side: e.count % 2 ? 1 : -1, age: e.age, left: e.left, heat: e.heatK,
  });
  if (e.held) e.held.uniforms.uTime.value = sceneClock();
}

function live(game, e, dt) {
  const p = game.player;
  // Taking shape, waking, coming apart.
  if (e.was < 0 && e.age >= 0) D.use(actorDice(p, 'el:arrive', e.count), () => {
    ARRIVE[e.kind](game, e.x, e.y, e.z);
    CRY[e.kind](game.audio);
    game.shake(0.15);
  });
  if (e.leftWas > LEAVE_S && e.left <= LEAVE_S) D.use(actorDice(p, 'el:leave', e.count), () => {
    LEAVE[e.kind](game, e.x, e.y, e.z);
    game.audio.tone(260, 0.5, 'triangle', 0.08, -180);
  });
  e.was = e.age;
  e.leftWas = e.left;
  e.heatK += ((e.heat > 0 ? 1 : 0) - e.heatK) * Math.min(1, dt * 6);
  place(e);
  const ev = (name, rate) => actorEvents(p, (e.ev[name] ||= {}), rate, `el:${name}`, game.vfx.density ?? 1);
  if (e.age > FORM_S * 0.7 && e.left > LEAVE_S) AMBIENT[e.kind](game, e, ev);
  if (e.heat > 0) furnace(game, e, ev, dt);
}

const CRY = {
  magma: (au) => {
    au.tone(55, 0.9, 'sawtooth', 0.16, 25);
    au.noise(0.7, 0.14, 420);
  },
  frost: (au) => {
    au.tone(740, 0.7, 'triangle', 0.1, 420);
    au.tone(1110, 0.5, 'sine', 0.06, 500, 0.12);
    au.noise(0.5, 0.08, 4200);
  },
  storm: (au) => {
    au.tone(90, 0.6, 'sawtooth', 0.15, -30);
    au.noise(0.6, 0.2, 1500);
  },
};

/** Living Furnace: a ring of fire walks with it, and what stands inside burns. */
function furnace(game, e, ev, dt) {
  const a = ELEMENTALS.magma.skills[2];
  const v = game.vfx;
  D.each(ev('ring', 20), () => {
    const q = R(0, TAU);
    const d = a.radius * R(0.82, 1);
    const x = e.x + Math.cos(q) * d;
    const z = e.z + Math.sin(q) * d;
    const y = game.world.heightAt(x, z);
    v.prism(x, y, z, { w: R(0.18, 0.3), h: R(0.5, 1.1), segs: 4, color: 0xff5a14, core: 0xffc860, taper: 0.2, rise: 0.08, hold: 0.1, fall: 0.3, alpha: 0.7, flicker: true });
    v.spark(x, y + 0.3, z, 0, R(1, 2), 0, D.pick(HOT), 0.06, 0.7, -0.5, 0.4);
  });
  e.acc += dt;
  if (e.acc < 0.5) return;
  e.acc = 0;
  blast(game, e.x, e.z, a.radius, a.dps, 0, (m) => applyBurn(game, m, 1.2));
}

/** The pools, storms and orbs it has left standing. */
function tickThings(game, st, dt) {
  const list = st.elThings;
  if (!list?.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.t += dt;
    c.acc += dt;
    c.draw?.(c.t);
    if (c.acc >= 0.5) {
      c.acc -= 0.5;
      D.use(actorDice(game.player, 'el:tick', Math.round(c.t * 2)), () => c.tick?.());
    }
    if (c.t < c.life) continue;
    list.splice(i, 1);
    D.use(actorDice(game.player, 'el:end', 0), () => c.end?.());
  }
}

/* ------------------------------------------------------------------ */
/* On its mage's own screen                                             */
/* ------------------------------------------------------------------ */

/** A mage who knows the calling has the one that would answer carved ahead of time, so the first one costs no pause. */
function makeReady(game, st) {
  const pr = game.progress;
  if (game.player.remote || pr?.classId !== 'mage' || !pr.hasSkill?.('summonelemental')) return;
  const kind = elementalOf(CLASSES.mage, pr.data?.skills?.learned);
  if (st.elReady !== kind && prepareElemental(kind)) st.elReady = kind;
}

export function tickElementals(game, dt) {
  const st = skillWorld(game);
  tickThings(game, st, dt);
  const e = st.elemental;
  if (!e) makeReady(game, st);
  if (!e || e.puppet) return;
  e.age += dt;
  e.left -= dt;
  e.heat = Math.max(0, e.heat - dt);
  e.gap = Math.max(0, e.gap - dt);
  for (let i = 0; i < 3; i++) if (e.order?.n !== i + 1) e.cds[i] = Math.max(0, e.cds[i] - dt);
  if (e.left <= 0) {
    dropElemental(game);
    return;
  }
  if (game.player.dead) e.left = Math.min(e.left, LEAVE_S);
  if (e.act >= 0) {
    const a = elementalAttack(e.kind, e.act);
    e.vx = e.vz = e.spd = 0;
    // It follows its mark with its eyes until the blow leaves it.
    if (e.at < a.beats[0] && e.foe && !e.foe.dead) {
      e.yaw += turn(e.yaw, Math.atan2(e.foe.x - e.x, e.foe.z - e.z)) * (1 - Math.exp(-14 * dt));
      aimAt(game, e, e.foe);
    }
    runAct(game, e, dt);
  } else if (e.age > FORM_S && e.left > LEAVE_S) think(game, e, dt);
  if (skillWorld(game).elemental === e) live(game, e, dt);
}

function think(game, e, dt) {
  const p = game.player;
  const def = ELEMENTALS[e.kind];
  const gone = Math.hypot(p.pos.x - e.x, p.pos.z - e.z);
  if (gone > LOST) {
    // Its mage has crossed the world: it takes shape again at their side.
    Object.assign(e, { x: p.pos.x - p.facing.x * 1.6, z: p.pos.z - p.facing.z * 1.6, age: 0, was: -1, vx: 0, vz: 0, order: null, prey: null, guard: null, count: (e.count + 1) & 0xffff });
    e.y = game.world.heightAt(e.x, e.z);
    return;
  }
  let n = 0;
  let prey = petTarget(game, e);
  e.prey = prey;
  if (e.order) {
    const o = e.order;
    const a = elementalAttack(e.kind, o.n);
    o.t += dt;
    if (!a.self && (!o.foe || o.foe.dead || o.t > 4)) {
      // Its mark fell or ran before it got there: the skill is ready again.
      e.cds[o.n - 1] = 0;
      e.order = null;
    } else {
      n = o.n;
      prey = a.self ? null : o.foe;
      if (a.self || Math.hypot(prey.x - e.x, prey.z - e.z) <= a.range) {
        e.order = null;
        begin(game, e, n, prey || e.prey);
        return;
      }
    }
  }
  const a = elementalAttack(e.kind, 0);
  const near = def.id === 'magma';
  let tx;
  let tz;
  let stop;
  let pace = def.speed;
  if (prey) {
    tx = prey.x;
    tz = prey.z;
    stop = near ? a.range * 0.8 + (prey.radius || 0.4) : a.range * 0.72;
    pace *= 1.25;
    const d = Math.hypot(tx - e.x, tz - e.z);
    const facing = Math.abs(turn(e.yaw, Math.atan2(tx - e.x, tz - e.z)));
    if (n === 0 && e.gap <= 0 && facing < 0.6 && d <= a.range + (near ? (prey.radius || 0.4) : 0)) {
      begin(game, e, 0, prey);
      return;
    }
  } else {
    // At its mage's shoulder, a stride behind.
    const f = p.facing;
    tx = p.pos.x + f.z * 1.7 - f.x * 1.3;
    tz = p.pos.z - f.x * 1.7 - f.z * 1.3;
    stop = 0.3;
    if (gone > 6) pace *= 1.7;
  }
  const dx = tx - e.x;
  const dz = tz - e.z;
  const d = Math.hypot(dx, dz);
  const want = d > stop ? Math.min(pace, (d - stop) * 5) : 0;
  const k = 1 - Math.exp(-(want > e.spd ? 8 : 10) * dt);
  e.vx += ((d > 0.01 ? dx / d : 0) * want - e.vx) * k;
  e.vz += ((d > 0.01 ? dz / d : 0) * want - e.vz) * k;
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  game.keepClear?.(e);
  e.spd = Math.hypot(e.vx, e.vz);
  const face = e.spd > 0.6 ? Math.atan2(e.vx, e.vz) : prey ? Math.atan2(dx, dz) : p.yaw;
  e.yaw += turn(e.yaw, face) * (1 - Math.exp(-(prey ? 12 : 8) * dt));
  e.stride = (e.stride + e.spd * dt * 1.9) % TAU;
  e.y += (game.world.heightAt(e.x, e.z) - e.y) * Math.min(1, dt * 16);
}

/* ------------------------------------------------------------------ */
/* On every other screen                                                */
/* ------------------------------------------------------------------ */

/**
 * The elemental as its mage's screen has it, for the others: [kind, x, y, z, yaw, speed, stride, attack (-1 none),
 * seconds into it, how many it has made, where it is aimed x y z, seconds since it was called, seconds left, buff left].
 */
export function shareElemental(game) {
  const e = game?.skillState?.elemental;
  if (!e || e.puppet) return null;
  return [e.kind, e.x, e.y, e.z, e.yaw, e.spd, e.stride, e.act, e.at, e.count, e.aim.x, e.aim.y, e.aim.z, Math.min(99, e.age), Math.max(0, e.left), e.heat];
}

/** Another mage's elemental, kept where and how its own screen has it. Null: they have none. */
export function keepElemental(game, told, dt) {
  const st = skillWorld(game);
  let e = st.elemental;
  if (!told || !KINDS.includes(told[0])) {
    if (e) dropElemental(game);
    return;
  }
  const [kind, x, y, z, yaw, spd, stride, act, t, count, ax, ay, az, age, left, heat] = told;
  if (e && e.kind !== kind) e = null;
  // The first of its kind on this screen is carved while the calling circle still turns.
  if (!e && !game.rehearsing && !prepareElemental(kind, Math.max(6, dt * 400))) return;
  const fresh = !e;
  if (fresh) {
    e = raise(game, kind, x, z, yaw, left);
    e.puppet = true;
    e.count = act >= 0 ? count - 1 : count;
  }
  // Newly called, or called again after a long road: it takes shape here too. One already standing just stands there.
  if (fresh || age < e.age - 1) {
    e.age = age;
    e.was = age < 0.6 ? -1 : age;
    if (!fresh) e.act = -1;
  } else e.age = Math.abs(age - e.age) > 0.4 ? age : e.age + dt;
  e.left = Math.abs(left - e.left) > 0.4 ? left : e.left - dt;
  e.leftWas ??= e.left;
  e.heat = heat;
  if (count !== e.count) {
    e.count = count;
    if (act >= 0) {
      e.act = act;
      // Seen from the start of it, or joined part way: beats already past are not played again.
      e.at = fresh ? t : Math.min(t, 0.12);
      e.from = { x: e.x, z: e.z };
      e.foe = null;
      dropHeld(e);
    }
  }
  if (e.act >= 0 && act === e.act) Object.assign(e.aim, { x: ax, y: ay, z: az });
  runAct(game, e, dt);
  const id = e.act >= 0 ? elementalAttack(e.kind, e.act).id : '';
  const carried = (id === 'volcanicslam' || id === 'thunderdash') && e.at > elementalAttack(e.kind, e.act).beats[0] && e.at < elementalAttack(e.kind, e.act).beats[1] + 0.25;
  if (!carried) {
    // Any small gap a leap left closes in a few frames instead of a jump.
    const far = Math.hypot(x - e.x, z - e.z);
    const k = far > 3 || far < 0.15 ? 1 : 1 - Math.exp(-16 * dt);
    e.x += (x - e.x) * k;
    e.z += (z - e.z) * k;
    e.y += (y - e.y) * (far > 3 ? 1 : 1 - Math.exp(-20 * dt));
    e.yaw += turn(e.yaw, yaw) * (1 - Math.exp(-18 * dt));
  }
  e.spd = spd;
  e.stride = stride;
  live(game, e, dt);
}

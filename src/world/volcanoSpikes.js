import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { meshFrom } from '../entities/humanoid.js';
import { VOLCANO_DEN as V } from '../data/volcanoDen.js';
import { ICE_DEN } from '../data/iceDen.js';

/**
 * Ceiling spikes. While a den's lord fights a hunter in its chamber it shakes the roof and brings spikes
 * down from it: Volcanum drops stalactites of obsidian, the Ravenous Snow Yeti King drops icicles. A circle
 * marks each one, it falls, it shatters on the floor, and a hunter still inside the circle is hurt. Below
 * half health the lord calls them more often, and more at once. The first spike of every volley falls where
 * the hunter is heading.
 *
 * Driven by the client while the lord is fighting the hunter it is shown to, so it is the same alone and on
 * World 1 (where the server runs the lord's other attacks): the damage is the hunter's own, like any hit.
 */
export const CEILING_SPIKES = {
  radius: 1.8,
  warn: 1.4,
  fall: 0.45,
  from: 26,
  dmg: 9,
  knock: 9,
  rest: 2.4,
  cooldown: [7, 10],
  enragedCooldown: [4.5, 6.5],
  count: [3, 4],
  enragedCount: [5, 6],
  reach: 34,
  firstDelay: 3,
};

const C = CEILING_SPIKES;
const rand = ([a, b]) => a + Math.random() * (b - a);
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

const templates = {};

/** A stalactite of basalt and obsidian, veined with lava, its tip still glowing. Point down, about 4 tall. */
function buildStalactite() {
  const M = new VoxelModel(14, 48, 14);
  for (let y = 0; y < 48; y++) {
    const t = y / 47;
    const r = 0.5 + Math.pow(t, 0.8) * 5.6;
    for (let z = 0; z < 14; z++) {
      for (let x = 0; x < 14; x++) {
        const d = Math.hypot(x + 0.5 - 7, z + 0.5 - 7);
        if (d > r + (hash3(x, y >> 2, z, 7) - 0.5) * 1.2) continue;
        const vein = d > r - 1.2 && hash3(x, y >> 3, z, 9) > 0.82;
        if (y < 5) M.set(x, y, z, y < 2 ? 0xffe9a0 : 0xff8a24, true);
        else if (vein) M.set(x, y, z, 0xff5a12, true);
        else M.set(x, y, z, J(hash3(x, y, z, 3) > 0.7 ? 0x3d3d45 : hash3(x, y, z, 4) > 0.5 ? 0x2b2b31 : 0x1f1f24, x, y, z, 5));
      }
    }
  }
  return meshFrom(M, 7, 0, 7, toonMaterial({ vertexColors: true }), 0.085);
}

/** An icicle: clear blue ice with a white frosted skin, banded where it froze in layers, the tip glinting. */
function buildIcicle() {
  const M = new VoxelModel(14, 52, 14);
  for (let y = 0; y < 52; y++) {
    const t = y / 51;
    const r = 0.4 + Math.pow(t, 0.9) * 5.4;
    for (let z = 0; z < 14; z++) {
      for (let x = 0; x < 14; x++) {
        const d = Math.hypot(x + 0.5 - 7, z + 0.5 - 7);
        if (d > r + (hash3(x, y >> 2, z, 17) - 0.5) * 1.0) continue;
        const skin = d > r - 1.1;
        const band = hash3(0, y >> 2, 0, 19) > 0.6;
        if (y < 4) M.set(x, y, z, y < 2 ? 0xffffff : 0xd8fbff, true);
        else if (skin) M.set(x, y, z, J(band ? 0xeef8ff : 0xcfe9f8, x, y, z, 21, 0.04));
        else M.set(x, y, z, J(hash3(x, y, z, 23) > 0.5 ? 0x6fbde8 : 0x8fcff0, x, y, z, 25, 0.04));
      }
    }
  }
  return meshFrom(M, 7, 0, 7, toonMaterial({ vertexColors: true }), 0.085);
}

/** What each den's roof drops, and who calls it down. */
const CEILINGS = {
  volcano: {
    boss: 'volcanum',
    area: V.chamber,
    build: buildStalactite,
    warn: 0xff3a12,
    grit: [0xff6a1a, 0x6c727c],
    impact: [0x2b2b31, 0x6c727c, 0xff6a1a, 0xffb236],
    shock: 0xff8a24,
    roar: [0xff5a12, [0xff5a12, 0xffb236, 0x2b2b31]],
    crumble: [0x2b2b31, 0x3d3d45, 0x6c727c],
    told: 'Volcanum shakes the volcano: spikes are falling from the ceiling!',
  },
  ice: {
    boss: 'yetiking',
    area: ICE_DEN.hall,
    build: buildIcicle,
    warn: 0x7fd0ff,
    grit: [0xffffff, 0xbfeaff],
    impact: [0xffffff, 0xd8f3ff, 0x7fd0ff, 0xbfeaff],
    shock: 0xbfeaff,
    roar: [0x7fd0ff, [0xffffff, 0xbfeaff, 0x7fd0ff]],
    crumble: [0xffffff, 0xd8f3ff, 0x9fd8ff],
    told: 'The Yeti King roars: icicles are falling from the roof!',
  },
};

function spikeMesh(S, den) {
  const free = S.pool.find((m) => !m.userData.busy);
  if (free) {
    free.userData.busy = true;
    return free;
  }
  const kind = CEILINGS[den.kind];
  if (!templates[den.kind]) templates[den.kind] = kind.build();
  const m = templates[den.kind].clone();
  m.userData.busy = true;
  den.group.add(m);
  S.pool.push(m);
  return m;
}

function release(game, sp) {
  sp.mesh.visible = false;
  sp.mesh.userData.busy = false;
  if (sp.slot) game.fx?.cancelTelegraph?.(sp.slot);
}

/** Where the volley falls: one ahead of the hunter, the rest scattered around them on open ground, never on the lord. */
export function spikeTargets(den, P, lead, boss, n, rng = Math.random) {
  const out = [];
  const ok = (x, z) => den.walkable(x, z)
    && Math.hypot(x - boss.x, z - boss.z) > 4
    && out.every((q) => Math.hypot(q.x - x, q.z - z) > 2.6);
  const ax = P.x + lead.x;
  const az = P.z + lead.z;
  if (ok(ax, az)) out.push({ x: ax, z: az });
  else if (ok(P.x, P.z)) out.push({ x: P.x, z: P.z });
  for (let tries = 0; tries < 60 && out.length < n; tries++) {
    const a = rng() * Math.PI * 2;
    const r = 2.4 + rng() * 5.2;
    const x = P.x + Math.cos(a) * r;
    const z = P.z + Math.sin(a) * r;
    if (ok(x, z)) out.push({ x, z });
  }
  return out;
}

function callDown(game, den, S, boss) {
  const K = CEILINGS[den.kind];
  const P = game.player.pos;
  const enraged = boss.hp < boss.maxHp * 0.5;
  const n = Math.round(rand(enraged ? C.enragedCount : C.count));
  const lead = { x: (S.vel?.x || 0) * 0.7, z: (S.vel?.z || 0) * 0.7 };
  const targets = spikeTargets(den, P, lead, boss, n);
  targets.forEach((q, k) => {
    const ground = den.heightAt(q.x, q.z);
    const mesh = spikeMesh(S, den);
    mesh.visible = false;
    // Built tip-down: only turn it about its own axis.
    mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    mesh.scale.setScalar(0.9 + Math.random() * 0.5);
    const delay = k * 0.16;
    S.falling.push({
      x: q.x, z: q.z, ground, mesh, t: -delay, phase: 'warn',
      slot: null, delay,
    });
  });
  // The roar that shakes the ceiling loose.
  game.fx?.ring?.(boss.x, boss.y + 0.4, boss.z, K.roar[0], 22, 7, 0.12, 0.7);
  game.fx?.burst?.(boss.x, boss.y + 3, boss.z, K.roar[1], 14, 4, 0.12, 0.7);
  game.shake?.(0.35);
  game.audio?.tone?.(46, 1.2, 'sawtooth', 0.12, -14);
  game.audio?.noise?.(1.1, 0.16, 180, 0.6);
  if (!S.told) {
    S.told = true;
    game.hud?.toast?.(K.told, 3000);
  }
  S.cool = rand(enraged ? C.enragedCooldown : C.cooldown);
}

function stepSpike(game, den, S, sp, dt) {
  const K = CEILINGS[den.kind];
  sp.t += dt;
  if (sp.t < 0) return;
  const fx = game.fx;
  if (sp.phase === 'warn') {
    if (!sp.slot) sp.slot = fx?.telegraph?.(sp.x, sp.ground + 0.05, sp.z, 0, 'circle', C.radius, 0, K.warn, C.warn) || null;
    const fallStart = C.warn - C.fall;
    if (sp.t < fallStart) {
      // Grit and embers trickle down first: something above is coming loose.
      if (Math.random() < dt * 7) fx?.emit?.(sp.x + (Math.random() - 0.5) * 1.6, sp.ground + 7, sp.z + (Math.random() - 0.5) * 1.6, 0, -5, 0, Math.random() < 0.3 ? K.grit[0] : K.grit[1], 0.06, 1.1, 9);
      return;
    }
    const u = Math.min(1, (sp.t - fallStart) / C.fall);
    sp.mesh.visible = true;
    sp.mesh.position.set(sp.x, C.from - (C.from - sp.ground) * u * u, sp.z);
    if (sp.t < C.warn) return;
    // Impact.
    sp.phase = 'rest';
    sp.rest = 0;
    sp.mesh.position.y = sp.ground - 0.6;
    fx?.burst?.(sp.x, sp.ground + 0.5, sp.z, K.impact, 18, 5.5, 0.12, 0.7);
    fx?.shockwave?.(sp.x, sp.ground, sp.z, K.shock, 1.7);
    game.shake?.(0.18);
    game.audio?.noise?.(0.35, 0.22, 160, 0.7);
    const P = game.player;
    if (P && !P.dead && Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < C.radius && P.pos.y < sp.ground + 2.5) {
      P.hurt(C.dmg, sp.x, sp.z, C.knock);
    }
    return;
  }
  sp.rest += dt;
  if (sp.rest < C.rest) return;
  // It crumbles away.
  fx?.burst?.(sp.x, sp.ground + 1.2, sp.z, K.crumble, 12, 2.4, 0.1, 0.6);
  release(game, sp);
  S.falling.splice(S.falling.indexOf(sp), 1);
}

/** Called every frame. Does nothing outside a den whose roof can fall. */
export function updateCeilingSpikes(game, dt) {
  const w = game.world;
  for (const den of w?.dens || []) if (CEILINGS[den.kind]) updateDen(game, w, den, dt);
}

function updateDen(game, w, den, dt) {
  const K = CEILINGS[den.kind];
  const S = den.spikes || (den.spikes = { cool: C.firstDelay, falling: [], pool: [], told: false, last: null, vel: null });
  const inDen = w.realm === 'cave' && w.den === den;
  if (!inDen) {
    for (const sp of S.falling) release(game, sp);
    S.falling.length = 0;
    S.cool = C.firstDelay;
    return;
  }
  for (const sp of [...S.falling]) stepSpike(game, den, S, sp, dt);
  const P = game.player;
  if (!P || P.dead || !game.started) return;
  if (S.last && dt > 0) S.vel = { x: (P.pos.x - S.last.x) / dt, z: (P.pos.z - S.last.z) / dt };
  S.last = { x: P.pos.x, z: P.pos.z };
  const boss = game.monsters.find((m) => m.type === K.boss && !m.dead && !m.remove && den.contains(m.x, m.z));
  const inChamber = Math.hypot(P.pos.x - K.area.x, P.pos.z - K.area.z) < K.area.r + 1;
  if (!boss || !inChamber || Math.hypot(boss.x - P.pos.x, boss.z - P.pos.z) > C.reach) {
    S.cool = Math.max(S.cool, 2.5);
    return;
  }
  S.cool -= dt;
  if (S.cool <= 0) callDown(game, den, S, boss);
}

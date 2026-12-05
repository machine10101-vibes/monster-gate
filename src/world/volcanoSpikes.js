import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { meshFrom } from '../entities/humanoid.js';
import { VOLCANO_DEN as V } from '../data/volcanoDen.js';
import { ICE_DEN } from '../data/iceDen.js';
import { CEILING_SPIKES, cleanVolley } from '../data/ceilingSpikes.js';
import { worldMs } from './worldClock.js';
import { clockEvents } from '../engine/sparkDice.js';

/**
 * Ceiling spikes: how they look. While a den's lord fights hunters in its chamber it shakes the roof and brings
 * spikes down from it: Volcanum drops stalactites of obsidian, the Ravenous Snow Yeti King drops icicles. A
 * circle marks each one, it falls, it shatters on the floor.
 *
 * World 1 rolls every volley and judges every hit (server/world.js `tickCeilingSpikes`, src/data/ceilingSpikes.js).
 * This screen only draws the volley it is told (`ceiling_spikes` -> `showCeilingVolley`), timed on the world clock,
 * so every hunter in the chamber sees the same spikes fall in the same places at the same moment. A spike that
 * catches this hunter arrives as the lord's own `monster_hit` (with its knock-back), never from here.
 */
export { CEILING_SPIKES, spikeTargets } from '../data/ceilingSpikes.js';

const C = CEILING_SPIKES;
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

/**
 * Draw a volley World 1 rolled (`ceiling_spikes`). The spikes are timed from when the server rolled them, on the
 * world clock, so a screen that hears late catches up rather than dropping them later than everyone else.
 */
export function showCeilingVolley(game, msg, now = worldMs()) {
  const v = cleanVolley(msg);
  const w = game?.world;
  if (!v || !w) return false;
  const den = (w.dens || []).find((d) => d.kind === v.den);
  if (!den || w.realm !== 'cave' || w.den !== den) return false;
  const K = CEILINGS[den.kind];
  const S = spikeState(den);
  // Heard after it is all over (or with a clock gone wrong): nothing to draw. Early (a clock behind): start now.
  const late = Math.max(0, (now - v.at) / 1000);
  for (const q of v.spikes) {
    const t = late - q.delay;
    if (t >= C.warn + C.rest) continue;
    const mesh = spikeMesh(S, den);
    mesh.visible = false;
    // Built tip-down: only turn it about its own axis.
    mesh.rotation.set(0, q.rot, 0);
    mesh.scale.setScalar(q.scale);
    S.falling.push({ x: q.x, z: q.z, ground: den.heightAt(q.x, q.z), mesh, t, phase: 'warn', slot: null, delay: q.delay });
  }
  // The roar that shakes the ceiling loose, from the lord as this screen shows him.
  const boss = (game.monsters || []).find((m) => (v.id != null && String(m.serverId) === v.id) || (m.type === K.boss && !m.dead && den.contains(m.x, m.z)));
  if (boss && late < 1) {
    game.fx?.ring?.(boss.x, boss.y + 0.4, boss.z, K.roar[0], 22, 7, 0.12, 0.7);
    game.fx?.burst?.(boss.x, boss.y + 3, boss.z, K.roar[1], 14, 4, 0.12, 0.7);
    game.shake?.(0.35);
    game.audio?.tone?.(46, 1.2, 'sawtooth', 0.12, -14);
    game.audio?.noise?.(1.1, 0.16, 180, 0.6);
  }
  if (!S.told) {
    S.told = true;
    game.hud?.toast?.(K.told, 3000);
  }
  return true;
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
      // On World 1's clock with the dice of that spot: the same grit over the same circle on every screen.
      for (const { R } of clockEvents((sp.gritEv = sp.gritEv || {}), 7, `grit:${Math.round(sp.x * 2)}:${Math.round(sp.z * 2)}`)) {
        fx?.emit?.(sp.x + (R() - 0.5) * 1.6, sp.ground + 7, sp.z + (R() - 0.5) * 1.6, 0, -5, 0, R() < 0.3 ? K.grit[0] : K.grit[1], 0.06, 1.1, 9);
      }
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
    // Whoever it caught hears it from World 1 (the lord's `monster_hit`, with the knock-back from this spike).
    return;
  }
  sp.rest += dt;
  if (sp.rest < C.rest) return;
  // It crumbles away.
  fx?.burst?.(sp.x, sp.ground + 1.2, sp.z, K.crumble, 12, 2.4, 0.1, 0.6);
  release(game, sp);
  S.falling.splice(S.falling.indexOf(sp), 1);
}

function spikeState(den) {
  return den.spikes || (den.spikes = { falling: [], pool: [], told: false });
}

/** Called every frame: moves the spikes World 1 called down. Does nothing outside a den whose roof can fall. */
export function updateCeilingSpikes(game, dt) {
  const w = game.world;
  for (const den of w?.dens || []) if (CEILINGS[den.kind]) updateDen(game, w, den, dt);
}

function updateDen(game, w, den, dt) {
  const S = spikeState(den);
  if (!(w.realm === 'cave' && w.den === den)) {
    for (const sp of S.falling) release(game, sp);
    S.falling.length = 0;
    return;
  }
  for (const sp of [...S.falling]) stepSpike(game, den, S, sp, dt);
}

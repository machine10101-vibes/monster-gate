import * as THREE from 'three';
import { sparkDice } from '../engine/sparkDice.js';
import { BROOD, COURT } from '../data/grandMobs.js';
import { PROPS } from './grandProps.js';
import { burns, gust, scatter, shock } from './impactFx.js';
import { monsterEvents } from './monsterDice.js';

/**
 * What breaks out of the floor when a boss of Castle Hollowmere or the Loomdeep strikes. An attack names a kind (`fx` in
 * src/data/grandBosses.js); a kind is the colours it is drawn in, what comes up where it lands (src/entities/grandProps.js)
 * and what flies. Where it lands is the attack's own shape: every spot below lies inside the ground it was marked on.
 *
 *   tele glow debris dust scorch   the mark, the light, the chips, the dust and the burn
 *   prop    [name, size, how many to a spot]            fly    [name, size, how many, metres a second, wings a second]
 *   plume   smoke, spray or gas                          pillar a shaft of light or flame where it lands
 *   wave    true: a wall of it runs down a line          bolt   true: lightning reaches every spot from the boss
 *   sound   [hz, seconds, wave, slide]
 */
const C = COURT;
const B = BROOD;
export const KINDS = {
  grave: { tele: 0xc8b070, glow: [C.soul, C.soulHi, C.bone, C.soulDeep], debris: [C.earth, 0x3a2c1c, 0x6c5638, C.bone], dust: 0x6a5a44, prop: ['headstone', 0.9, 1], sound: [58, 0.6, 'square', -24] },
  coffin: { tele: 0xc8b070, glow: [C.soul, C.soulHi, C.bone, C.soulDeep], debris: [0x583a24, 0x745034, C.earth, C.bone], dust: 0x6a5a44, prop: ['coffin', 1.2, 1], sound: [52, 0.7, 'square', -20] },
  bone: { tele: C.soul, glow: [C.soul, C.soulHi, C.white, C.soulDeep], debris: [C.bone, C.boneDeep, C.earth, 0x3a2c1c], dust: 0x6a5a44, prop: ['bonehand', 1.15, 3], sound: [70, 0.6, 'sawtooth', -20] },
  candle: { tele: C.soul, glow: [C.soul, C.soulHi, C.white, C.soulDeep], debris: [C.earth, C.bone, 0x3a2c1c, C.soulDeep], dust: 0x4a5a54, scorch: 0x06201c, pillar: { color: C.soul, core: C.soulHi, w: 1.3, h: 2.6 }, wave: true, sound: [210, 0.8, 'triangle', 60] },
  claw: { tele: 0xffb04a, glow: [0xffb04a, 0xffe0a0, C.white, 0xb0601a], debris: [C.stone, C.stoneDeep, C.earth, 0x6c5638], dust: 0x7a6a58, sound: [120, 0.4, 'sawtooth', -70] },
  earth: { tele: 0xffb04a, glow: [0xffb04a, 0xffe0a0, C.white, 0xb0601a], debris: [C.earth, 0x6c5638, C.stone, C.stoneDeep], dust: 0x7a6a58, prop: ['slab', 0.8, 1], sound: [44, 0.8, 'square', -14] },
  howl: { tele: 0xffd08a, glow: [0xffe0a0, C.white, 0xffb04a, 0xffd08a], debris: [C.earth, C.stone, 0x6c5638, C.stoneDeep], dust: 0x8a7a64, rings: true, sound: [240, 1.1, 'sawtooth', -140] },
  blood: { tele: C.blood, glow: [C.blood, C.bloodHi, C.white, C.bloodDeep], debris: [C.bloodDeep, C.blood, 0x3a0410, C.stoneDeep], dust: 0x5a2028, scorch: 0x26040a, sound: [90, 0.5, 'sawtooth', -50] },
  stone: { tele: 0xc8ccd8, glow: [C.white, C.waterHi, C.stoneHi, C.water], debris: [C.stone, C.stoneHi, C.stoneDeep, C.stone], dust: 0x8a8c98, prop: ['slab', 1.0, 1], sound: [46, 0.7, 'square', -18] },
  chain: { tele: C.blood, glow: [C.blood, C.bloodHi, C.white, C.bloodDeep], debris: [C.plateHi, C.plate, C.stoneDeep, C.bloodDeep], dust: 0x5a5a66, prop: ['chain', 1.15, 1], sound: [300, 0.5, 'square', -180] },
  soul: { tele: C.soul, glow: [C.soul, C.soulHi, C.white, C.soulDeep], debris: [C.plate, C.soulDeep, C.stoneDeep, C.soul], dust: 0x3a5a58, scorch: 0x04201c, pillar: { color: C.soul, core: C.soulHi, w: 1.2, h: 2.2 }, wave: true, sound: [180, 0.7, 'triangle', -60] },
  bloodfall: { tele: C.blood, glow: [C.blood, C.bloodHi, C.white, C.bloodDeep], debris: [C.bloodDeep, C.blood, 0x3a0410, 0x26040a], dust: 0x5a2028, scorch: 0x26040a, prop: ['bloodspike', 1.0, 1], pillar: { color: C.blood, core: C.bloodHi, w: 1.0, h: 4.4, light: true }, sound: [76, 0.7, 'sawtooth', -30] },
  bloodwave: { tele: C.blood, glow: [C.blood, C.bloodHi, C.white, C.bloodDeep], debris: [C.bloodDeep, C.blood, C.blood, 0x3a0410], dust: 0x6a1828, scorch: 0x26040a, wave: true, plume: { color: [0x8a1020, 0xc81c34, 0x5a0814], count: 3, size: 0.9, up: 2.2, life: 0.7, lift: -1.4 }, sound: [110, 0.7, 'triangle', -50] },
  gale: { tele: 0xd8ecff, glow: [C.white, 0xd8ecff, 0xa8ccf0, C.white], debris: [C.stoneHi, C.stone, 0xd8d8e0, C.stoneDeep], dust: 0xb0b8c8, fly: ['blade', 0.8, 5, 22, 0], sound: [340, 0.6, 'sawtooth', -220] },
  water: { tele: C.water, glow: [C.water, C.waterHi, C.white, C.water], debris: [C.waterHi, C.water, 0x2a6a90, C.waterHi], dust: 0x6aa0b8, wave: true, plume: { color: [0x6ab8d8, 0xc4ecff, 0x3a88b0], count: 3, size: 0.8, up: 3.2, life: 0.8, lift: -2 }, sound: [130, 0.8, 'triangle', -70] },
  rubble: { tele: 0xc8ccd8, glow: [C.white, C.waterHi, C.stoneHi, C.water], debris: [C.stone, C.stoneHi, C.stoneDeep, C.stone], dust: 0x8a8c98, prop: ['slab', 0.8, 1], sound: [60, 0.6, 'square', -20] },
  gas: { tele: C.gas, glow: [C.gas, C.gasHi, C.white, 0x4a7a10], debris: [0x3a4a18, 0x5a6a28, 0x222a10, C.gas], dust: 0x6a7a3a, plume: { color: [0x6a9a20, 0x9ad83a, 0x3a5a10], count: 5, size: 1.1, up: 1.2, life: 1.8, lift: 0.5 }, sound: [260, 0.6, 'sawtooth', -120] },
  spark: { tele: C.spark, glow: [C.spark, C.white, 0xc8e8ff, 0x3a78d8], debris: [C.stone, C.stoneDeep, C.fleshDeep, C.stoneHi], dust: 0x7a7c88, scorch: 0x0a0e1a, prop: ['slab', 0.7, 1], sound: [54, 0.6, 'square', -18] },
  lightning: { tele: C.spark, glow: [C.spark, C.white, 0xc8e8ff, 0x3a78d8], debris: [C.stoneDeep, C.stone, C.spark, C.fleshDeep], dust: 0x6a7a98, scorch: 0x0a0e1a, bolt: true, sound: [620, 0.5, 'sawtooth', -480] },
  wail: { tele: C.waterHi, glow: [C.waterHi, C.white, C.water, C.soulHi], debris: [C.waterHi, C.water, C.stoneHi, C.stone], dust: 0x90b8c8, rings: true, wave: true, sound: [660, 1.2, 'triangle', -340] },
  hands: { tele: C.water, glow: [C.water, C.waterHi, C.white, C.soul], debris: [0x3a6a7c, C.water, C.stoneDeep, C.waterHi], dust: 0x5a8090, prop: ['drownedhand', 1.25, 3], sound: [92, 0.7, 'triangle', -36] },
  bats: { tele: C.blood, glow: [C.blood, C.bloodHi, C.night, C.bloodDeep], debris: [0x1c1218, 0x34101e, C.bloodDeep, 0x541828], dust: 0x3a2030, fly: ['bat', 1.0, 16, 21, 9], sound: [420, 0.8, 'sawtooth', 200] },
  spikes: { tele: C.blood, glow: [C.blood, C.bloodHi, C.white, C.bloodDeep], debris: [C.plate, C.plateHi, C.bloodDeep, C.stoneDeep], dust: 0x4a4650, prop: ['ironspike', 1.2, 4], sound: [190, 0.5, 'square', -110] },
  night: { tele: 0x9a5aff, glow: [0x9a5aff, C.blood, 0xd8b8ff, C.night], debris: [0x1a1026, C.night, 0x2c1a44, C.bloodDeep], dust: 0x3a2a54, scorch: 0x08040e, prop: ['bloodspike', 0.8, 1], plume: { color: [0x1a1026, 0x2c1a44, 0x4a2a7a], count: 4, size: 1.2, up: 1.6, life: 1.4 }, sound: [38, 1.1, 'sawtooth', -10] },
  dusk: { tele: 0xff7a3a, glow: [0xff7a3a, 0xffd0a0, C.blood, C.white], debris: [C.bloodDeep, 0x2c1a44, C.blood, C.stoneDeep], dust: 0x5a2a30, scorch: 0x1a0408, wave: true, pillar: { color: 0xff5a30, core: 0xffe0b0, w: 1.3, h: 2.8 }, sound: [280, 1.1, 'sawtooth', -220] },
  amber: { tele: B.amber, glow: [B.amber, B.amberHi, C.white, B.amberDeep], debris: [B.amber, B.amberDeep, B.amberHi, B.earth], dust: 0x8a6a40, prop: ['amber', 1.0, 1], sound: [380, 0.5, 'triangle', -200] },
  chitin: { tele: 0xffb04a, glow: [B.amberHi, C.white, B.amber, B.violetHi], debris: [B.chitin, B.chitinHi, B.earth, B.chitinDeep], dust: 0x6a5a5a, prop: ['thorn', 0.95, 1], sound: [160, 0.4, 'square', -80] },
  petal: { tele: B.petal, glow: [B.petal, C.white, 0xffd8e6, B.jade], debris: [B.petal, B.petalDeep, C.white, 0xffd8e6], dust: 0xc8a0b0, prop: ['petal', 1.0, 1], sound: [480, 0.35, 'triangle', -260] },
  spore: { tele: B.spore, glow: [B.spore, 0xf0b8ff, C.white, 0x702c84], debris: [0x702c84, B.spore, B.earth, B.vine], dust: 0x7a4a88, prop: ['toadstool', 1.0, 1], plume: { color: [0x9a48ae, 0xc06ad0, 0x5a2a6a], count: 3, size: 0.9, up: 1.2, life: 1.5, lift: 0.4 }, sound: [140, 0.6, 'triangle', -50] },
  vine: { tele: 0x9ad84a, glow: [0x9ad84a, 0xe0ffa0, B.spore, B.vine], debris: [B.vine, 0x2e4c22, B.earth, 0x628e46], dust: 0x5a6a44, prop: ['tendril', 1.05, 1], wave: true, sound: [100, 0.6, 'sawtooth', -40] },
  acid: { tele: B.acid, glow: [B.acid, 0xf0ff9a, C.white, 0x6a8a10], debris: [B.acid, 0x86aa14, 0x4a6a08, B.earth], dust: 0x7a8a3a, scorch: 0x1a2404, plume: { color: [0x86aa14, 0xc0e83a, 0x4a6a08], count: 4, size: 0.8, up: 2, life: 1, lift: -0.4 }, wave: true, sound: [220, 0.7, 'sawtooth', -140] },
  smoke: { tele: 0xd8c8a8, glow: [B.amberHi, B.amber, C.white, 0xb0a48c], debris: [0x6a6258, 0x8a8274, B.amberDeep, 0x4a443c], dust: 0x9a9284, plume: { color: [0x8a8274, 0xb0a898, 0x5a544c], count: 7, size: 1.3, up: 1.1, life: 2, lift: 0.6 }, sound: [100, 0.8, 'triangle', -30] },
  bees: { tele: B.honey, glow: [B.amber, B.amberHi, C.white, B.honey], debris: [0x201408, B.honey, B.amberDeep, B.honey], dust: 0x9a7a40, fly: ['bee', 1.7, 26, 15, 16], sound: [150, 1.0, 'sawtooth', 30] },
  honey: { tele: B.honey, glow: [B.amber, B.amberHi, C.white, B.honey], debris: [B.honey, 0xc87a1a, 0x9a5410, B.amberHi], dust: 0x9a7a40, prop: ['comb', 1.0, 1], sound: [84, 0.7, 'triangle', -30] },
  venom: { tele: B.venom, glow: [B.venom, B.venomHi, C.white, B.venomDeep], debris: [B.venom, B.venomDeep, B.chitin, B.venomHi], dust: 0x5a7a40, scorch: 0x0c2004, plume: { color: [0x3c8a18, 0x7ae03a, 0x1c5a0c], count: 3, size: 0.8, up: 1.8, life: 1 }, wave: true, sound: [240, 0.6, 'sawtooth', -150] },
  moondust: { tele: B.moon, glow: [B.moon, B.moonHi, C.white, 0x7a6cb0], debris: [0xb8b6d4, 0xd8d8ec, 0x7a6cb0, B.moonHi], dust: 0xb0b0d0, plume: { color: [0xb8b6d4, 0xd8d8ec, 0x7a6cb0], count: 5, size: 1, up: 1.4, life: 1.7, lift: 0.3 }, sound: [520, 0.8, 'triangle', -160] },
  moon: { tele: B.moon, glow: [B.moon, B.moonHi, C.white, 0x4a78d8], debris: [0x7a6cb0, 0xb8b6d4, 0x4a78d8, B.moonHi], dust: 0x9098c0, pillar: { color: B.moon, core: 0xffffff, w: 1.2, h: 5, light: true }, wave: true, sound: [460, 1, 'sine', -120] },
  web: { tele: B.silver, glow: [B.silver, C.white, B.violetHi, B.silk], debris: [B.silk, C.white, B.silkDeep, B.silver], dust: 0xc8c4d8, prop: ['silkspire', 0.95, 1], sound: [300, 0.5, 'triangle', -160] },
  needle: { tele: B.silver, glow: [B.silver, C.white, B.violetHi, B.silver], debris: [B.silver, B.silkDeep, C.white, 0x747a90], dust: 0xa8a8c0, fly: ['needle', 1.5, 4, 26, 0], sound: [720, 0.4, 'square', -420] },
  silver: { tele: B.silver, glow: [B.silver, C.white, B.violet, B.violetHi], debris: [B.silver, B.violet, B.silkDeep, C.white], dust: 0xa8a8c0, pillar: { color: B.silver, core: 0xffffff, w: 0.9, h: 3.4, light: true }, wave: true, prop: ['silkspire', 0.8, 1], sound: [560, 0.8, 'triangle', -200] },
  brood: { tele: B.violet, glow: [B.violet, B.violetHi, C.white, B.silver], debris: [B.silk, B.silkDeep, B.chitin, B.violet], dust: 0x9a90b0, prop: ['eggsac', 1.0, 1], plume: { color: [0x5c4a70, 0x9a90b0, 0xa45aff], count: 2, size: 0.8, up: 1.4, life: 1 }, sound: [64, 0.9, 'sawtooth', -20] },
};

const TAU = Math.PI * 2;

/** Every spot an attack breaks out at: { x, z, r how much ground it has, k how late it comes, out which way it points }. */
export function spotsOf(api, skill, at) {
  const s = api.SK[skill];
  const out = [];
  if (s.shape === 'blast') {
    const c = api.kit.blastAt(skill, at.x, at.z, at.yaw);
    const n = Math.max(5, Math.round(s.r * 1.5));
    if (s.off) out.push({ x: c.x, z: c.z, r: s.r * 0.5, k: 0, out: at.yaw, big: true });
    for (let i = 0; i < n; i++) {
      const a = at.yaw + (i / n) * TAU + 0.3;
      const d = s.r * (i % 2 ? 0.78 : 0.62);
      out.push({ x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, r: s.r * 0.26, k: 0.5, out: a });
    }
  } else if (s.shape === 'rain') {
    for (const c of api.kit.spots(skill, at.x, at.z, at.yaw)) out.push({ x: c.x, z: c.z, r: s.r * 0.7, k: 0, out: Math.atan2(c.x - at.x, c.z - at.z), big: true });
  } else if (s.shape === 'ring') {
    const n = Math.round(s.r * 1.25);
    for (let i = 0; i < n; i++) {
      const a = at.yaw + (i / n) * TAU;
      const d = s.r0 + (s.r - s.r0) * (i % 2 ? 0.74 : 0.34);
      out.push({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d, r: 1.2, k: i % 2 ? 0.7 : 0, out: a, thin: i % 2 === 1 });
    }
  } else {
    const yaws = api.kit.lines(skill, at.yaw);
    const wide = s.w > 6;
    for (const yaw of yaws) {
      const n = wide ? 4 : yaws.length > 4 ? 4 : yaws.length > 1 ? 5 : 7;
      for (let i = 1; i <= n; i++) for (const e of wide ? [-0.33, 0, 0.33] : [i % 2 ? 0.14 : -0.14]) {
        const d = (i / n) * s.l - 0.6;
        out.push({ x: at.x + Math.sin(yaw) * d + Math.cos(yaw) * e * s.w, z: at.z + Math.cos(yaw) * d - Math.sin(yaw) * e * s.w, r: Math.min(1.7, s.w * 0.4), k: (i / n) * 1.4, out: yaw, thin: wide && e !== 0 && i % 2 === 0 });
      }
    }
  }
  return out;
}

/**
 * The strokes that cut wider than the weapon that makes them, as far as the mark goes: how high, how far round and how
 * it leans. The weapon's own path is drawn from where it really is (src/entities/strikeFx.js).
 */
const ARCS = {
  sweep: { up: 0.42, sweep: 3.0, tilt: 0.08, flip: -1 }, rake: { up: 0.6, sweep: 2.5, tilt: 0.42, flip: -1, twice: true }, whirl: { up: 0.44, sweep: 6.1, tilt: 0.05, flip: -1, twice: true }, spin: { up: 0.3, sweep: 6.1, tilt: 0.05, flip: -1, twice: true },
};

/** What the floor throws up under an attack of this kind, and the light left in its cracks. */
const soilIn = (kind) => ({ chips: kind.debris.slice(0, 3), dust: kind.dust, hot: burns(kind.glow[0]) ? kind.glow[0] : 0 });

/** A strike lands. `api` is the boss's own (src/entities/areaBossAI.js). */
export function strikeGrand(m, skill, api) {
  const g = m.game;
  const s = api.SK[skill];
  const kind = KINDS[s.fx];
  const at = api.stance(m);
  const { SCALE } = api;
  const y = m.y;
  const arc = ARCS[s.part];
  const [color, hot] = [kind.tele, kind.glow[1]];
  if (arc) {
    const radius = s.l || s.r;
    gust(g, at.x, y, at.z, at.yaw, radius, soilIn(kind), { flip: arc.flip, wide: Math.min(1.5, arc.sweep * 0.27) });
    for (let i = 0; i < (arc.twice ? 2 : 1); i++) g.vfx.slashArc(m.x, y + (arc.up + i * 0.14) * SCALE, m.z, m.yaw, { radius: radius * (1 - i * 0.12), thick: 1.7 - i * 0.5, sweep: arc.sweep, color, hot, tilt: arc.tilt * (i ? -0.8 : 1), flip: (arc.flip || 1) * (i ? -1 : 1), life: 0.36 + i * 0.08, sweepT: 0.18, tail: 0.96 });
  }
  const spots = spotsOf(api, skill, at);
  const run = ['line', 'fan', 'cross'].includes(s.shape);
  // What reaches out from it to where it lands: spit, a thrown net, a bolt.
  if (kind.bolt || ['spit', 'volley', 'breath', 'beam', 'thrust', 'sting'].includes(s.part)) {
    // A sting leaves the end of the tail, a thrust the blade held low before it; the rest leaves the head.
    const tail = s.part === 'sting' && m.model?.parts?.tail?.at(-1);
    const from = tail ? tail.getWorldPosition(new THREE.Vector3()) : s.part === 'thrust' ? api.bodyPoint(m, 0.9 * SCALE, 0.7 * SCALE) : api.headPoint(m);
    const to = run ? api.kit.lines(skill, at.yaw).map((yaw) => ({ x: at.x + Math.sin(yaw) * s.l, z: at.z + Math.cos(yaw) * s.l })) : spots.filter((p) => p.big || kind.bolt);
    // Many at once are thinner, or where they start would only be white.
    const thin = Math.min(1, 3.4 / Math.max(1, to.length));
    for (const p of to) {
      if (kind.bolt) g.vfx.bolt(from, { x: p.x, y: y + 0.2, z: p.z }, { color: kind.glow[0], width: 0.16 + 0.24 * thin, jag: 0.8, life: 0.4, branches: 2 });
      g.vfx.streak(from, { x: p.x, y: y + 0.3, z: p.z }, { color: kind.glow[1], width: (s.w ? Math.min(1.5, s.w * 0.3) : 0.9) * thin, life: 0.34, white: 0.55, beam: true });
      g.vfx.streak(from, { x: p.x, y: y + 0.24, z: p.z }, { color: kind.glow[0], width: (s.w ? Math.min(3.4, s.w * 0.8) : 2.2) * (0.3 + 0.7 * thin), life: 0.5, white: 0.12, gain: 0.8, beam: true });
    }
  }
  if (s.shape === 'ring') {
    g.vfx.ring(at.x, y + 0.12, at.z, { r0: s.r0, r1: s.r, life: 0.6, color, thick: 0.34 });
    g.vfx.ring(at.x, y + 0.2, at.z, { r0: s.r0 * 0.6, r1: s.r, life: 0.8, color: kind.glow[1], thick: 0.16 });
    shock(g, at.x, y + 0.05, at.z, kind.glow[0], s.r);
  } else if (s.shape === 'blast') {
    const c = api.kit.blastAt(skill, at.x, at.z, at.yaw);
    shock(g, c.x, y + 0.05, c.z, color, s.r);
    g.vfx.ring(c.x, y + 0.12, c.z, { r0: 0.5, r1: s.r, life: 0.45, color: kind.glow[1], thick: 0.3 });
    if (kind.scorch) g.vfx.scorch(c.x, c.z, s.r * 0.8, kind.scorch, 0.5, 5);
    scatter(g, c.x, y + 0.4, c.z, kind.debris, 26, 7, 0.17, 0.9, 14, 6);
  } else if (run && s.part === 'rush') g.vfx.streak({ x: at.x, y: y + 1.4, z: at.z }, { x: at.x + Math.sin(at.yaw) * s.l, y: y + 1.4, z: at.z + Math.cos(at.yaw) * s.l }, { color, width: 3, life: 0.3, white: 0.3, beam: true });
  if (kind.rings) for (let i = 0; i < 3; i++) g.vfx.ring(m.x, y + 0.6 * SCALE, m.z, { r0: 0.6, r1: (s.r || s.l) * (0.7 + i * 0.16), life: 0.6 + i * 0.16, color: kind.glow[i % 2], thick: 0.14, delay: i * 0.08 });

  spots.forEach((p, i) => erupt(g, kind, p, y, i, spots.length));
  if (kind.fly) launch(g, kind, s, skill, api, at, y);

  const mid = s.shape === 'blast' ? api.kit.blastAt(skill, at.x, at.z, at.yaw) : run ? { x: at.x + Math.sin(at.yaw) * s.l * 0.4, z: at.z + Math.cos(at.yaw) * s.l * 0.4 } : at;
  g.vfx.flash(mid.x, y + 1.6, mid.z, color, 6, 0.32, 22);
  const [hz, secs, wave, slide] = kind.sound;
  api.sfx(g, hz, secs, wave, 0.18, slide);
  api.sfx(g, 44, 0.5, 'square', 0.14, -16);
  api.shakeNear(m, Math.min(0.9, 0.3 + s.dmg * 0.03));
}

/** One spot of it: chips and light, and what stands up out of the floor there. */
function erupt(g, kind, p, y, i, total) {
  const R = sparkDice(p.x, p.z, 'grand', i, total);
  const few = total > 14;
  const delay = p.k * 0.16;
  scatter(g, p.x, y + 0.25, p.z, kind.debris, p.big ? 14 : few ? 5 : 8, p.big ? 6 : 4.4, 0.13, 0.8, 13, 5);
  scatter(g, p.x, y + 0.25, p.z, kind.glow, p.big ? 12 : few ? 4 : 6, 5, 0.1, 0.55, 3, 4);
  if (i % 2 === 0) g.fx.dust(p.x, y, p.z, p.big ? 4 : 2, 1.6, kind.dust);
  if (p.big || (p.k > 0 && i % 3 === 1)) g.vfx.crack?.(p.x, p.z, Math.max(1.2, p.r * 1.25), { hot: soilIn(kind).hot, life: 3.2 });
  if (kind.scorch && (p.big || i % 3 === 0)) g.vfx.scorch(p.x, p.z, Math.max(1.3, p.r * 1.3), kind.scorch, 0.5, 5);
  if (kind.plume && (!few || i % 2 === 0)) g.vfx.plume(p.x, y + 0.3, p.z, { ...kind.plume, spread: p.r * 0.7, out: p.r * 0.6 });
  if (kind.wave) g.vfx.glow(p.x, y + 0.7, p.z, kind.glow[0], 2.4, 0.4 + delay);
  if (kind.pillar && !p.thin && (!few || i % 2 === 0)) g.vfx.prism(p.x, y, p.z, { color: kind.pillar.color, core: kind.pillar.core, w: kind.pillar.w * (p.big ? 1.6 : 1), h: kind.pillar.h * (p.big ? 1.3 : 0.8 + R() * 0.4), life: 0.6 + delay, kind: kind.pillar.light ? 'light' : 'energy' });
  if (!kind.prop) return;
  const [name, size, n] = kind.prop;
  const make = PROPS[name];
  for (let k = 0; k < (p.big ? n : p.thin ? 0 : 1); k++) {
    const a = R() * TAU;
    const d = k ? p.r * (0.5 + R() * 0.4) : p.big && n > 1 ? p.r * 0.2 : 0;
    g.vfx.rise(name, make, p.x + Math.sin(a) * d, y, p.z + Math.cos(a) * d, { size: size * (p.big ? 1.15 : 0.62) * (0.85 + R() * 0.35), life: 1.1 + R() * 0.6, delay: delay + k * 0.04, yaw: a, tilt: 0.12 + R() * 0.3, lean: p.out });
  }
}

/** What flies: down every line of it, or out from the middle all round. */
function launch(g, kind, s, skill, api, at, y) {
  const [name, size, n, speed, flap] = kind.fly;
  const make = PROPS[name];
  const R = sparkDice(at.x, at.z, name, n);
  const send = (x, z, yaw, far, wide) => {
    const side = (R() - 0.5) * wide;
    const v = speed * (0.85 + R() * 0.3);
    g.vfx.rise(name, make, x + Math.cos(yaw) * side, y + 0.7 + R() * 1.6, z - Math.sin(yaw) * side, { size: size * (0.8 + R() * 0.5), life: far / v, delay: R() * (flap ? 0.24 : 0.08), yaw, vel: [Math.sin(yaw) * v, flap ? R() * 1.4 - 0.4 : -0.6, Math.cos(yaw) * v], flap, spin: 0 });
  };
  if (s.l) for (const yaw of api.kit.lines(skill, at.yaw)) for (let i = 0; i < Math.max(2, Math.round(n / (s.arms ? 2 : 1))); i++) send(at.x, at.z, yaw, s.l, s.w * 0.8);
  else if (s.shape === 'rain') for (const c of api.kit.spots(skill, at.x, at.z, at.yaw)) for (let i = 0; i < 6; i++) send(c.x, c.z, R() * TAU, s.r, s.r);
  else for (let i = 0; i < n * 2; i++) send(at.x, at.z, (i / (n * 2)) * TAU, s.r, 1);
}

/** Through a windup: light and grit drawn to the hands, or the mouth, that will strike. */
export function gatherGrand(m, { g, wind, wk, headPoint, bodyPoint }, api) {
  if (!wind) return;
  const s = api.SK[wind];
  const kind = KINDS[s.fx];
  const mouth = ['scream', 'spit', 'breath', 'beam'].includes(s.part);
  const up = { raise: 0.5, cast: 1.1, volley: 1.2, hurl: 1.9, lash: 1.8, thrust: 0.9, sting: 1.6, fan: 1 }[s.part];
  if (!mouth && up === undefined) return;
  const hp = mouth ? headPoint(m) : bodyPoint(m, 0.35 * api.SCALE, up * api.SCALE);
  for (const { R } of monsterEvents(m, 'pull', 26 + wk * 22)) {
    const a = R() * TAU;
    const r = 1.2 + R() * 2.6;
    g.fx.emit(hp.x + Math.cos(a) * r, hp.y + (R() - 0.5) * 3, hp.z + Math.sin(a) * r, -Math.cos(a) * r * 2.5, 0, -Math.sin(a) * r * 2.5, kind.glow[(R() * 4) | 0], 0.1, 0.4, 0);
  }
}

/** The palette the shared brain draws with while an attack of this kind is under way. */
export const paletteOf = (fx) => KINDS[fx];

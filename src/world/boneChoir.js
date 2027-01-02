import * as THREE from 'three';
import { BONECHOIR } from '../data/grandBosses.js';
import { BONE_DEN as V } from '../data/gidraDens.js';
import { buildBoneLand } from './boneLand.js';
import { NOISE_GLSL } from './denCraft.js';
import { beam, rnd, setter, turns, wardFrame } from './raidKit.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildAnchor, buildAnemone, buildBoneAltar, buildBoneBell, buildBoneLamp, buildBoneOrgan, buildBoneShelf, buildCoral, buildFont, buildHeadstone, buildJawArch, buildKelp, buildLureStalk,
  buildNautilus, buildPew, buildRib, buildRingRope, buildTealCandles, buildTideLitter, buildVeiled, buildVertebra, buildWhaleSkull, buildWreck,
} from './boneProps.js';

/**
 * The Bone Choir under the Open Throat, the dream of the fourth head (src/data/gidraDens.js): a church at the bottom of the sea,
 * built by what drowned there out of whatever had drowned before it.
 *
 *   the narthex, the sexton's yard    a shell for a doormat; graves, and the bells to ring over them
 *   the unlit trench                  black mud, stalks with a light at the end, and the boats that believed them
 *   the veiled cloister               somebody of stone in every corner, with a cloth over them
 *   the organ loft                    pipes that were bones
 *   the reef ring                     a rope round it, and coral to watch
 *   the spiral chamber                shells, each with nobody home
 *   the marrow                        the inside of something very long
 *   the altar                         a window, and Karthoum before it
 *   the ossuaries between, and the font
 *   the wards    a curtain of water in the jaws of a whale, that falls away when a chapel's keepers are down
 */
const TEAL = 0x5cecd4;
const room = (id) => V.rooms.find((r) => r.id === id);
/** Green water with the day a long way up; and each chapel's own share of it. */
const MOOD = { fog: 0x24504e, bg: 0x0e2a30, near: 28, far: 110, sky: 0xd4f4e8, ground: 0x4a6c68, hemi: 1.5, sun: 0xdcfff0, sunI: 1.2 };
const moods = {
  lychgate: { ...MOOD, fog: 0x2e4e48, bg: 0x142a28, ground: 0x5c6c5c },
  trench: { ...MOOD, fog: 0x101c34, bg: 0x050a18, near: 20, far: 84, sky: 0xbcd4f4, ground: 0x34445c, hemi: 1.3, sun: 0xb4d0ff, sunI: 0.95 },
  cloister: { ...MOOD, fog: 0x3c5458, bg: 0x1c2c34, sky: 0xe4f4f4, ground: 0x5c6c70, sun: 0xeafaff },
  organ: { ...MOOD, fog: 0x1e4848, bg: 0x0a2428, sun: 0xd0fff0 },
  pugil: { ...MOOD, fog: 0x3c5c4c, bg: 0x1c342c, sky: 0xfff6dc, ground: 0x6c6c50, sun: 0xfff0c8, sunI: 1.35 },
  chamber: { ...MOOD, fog: 0x3c4a54, bg: 0x1a2430, sky: 0xf4ecf0, ground: 0x6c6470, sun: 0xfff0ec },
  marrow: { ...MOOD, fog: 0x4c2e30, bg: 0x24121a, sky: 0xf8dcd0, ground: 0x6c4c48, sun: 0xffe0d0, sunI: 1.15 },
};
const MOOD_ALTAR = { ...MOOD, fog: 0x1e5458, bg: 0x0a2c34, near: 34, far: 136, sky: 0xdcfff4, ground: 0x4c7270, hemi: 1.6, sun: 0xe0fff4, sunI: 1.3 };

/** Every model of the Choir, made once, the first time a hunter goes in. */
const makeModels = () => ({
  ribs: [1, 2].map((s) => buildRib(s)),
  lamps: [1, 2, 3].map((s) => buildBoneLamp(s)),
  candles: [1, 2, 3].map((s) => buildTealCandles(s)),
  corals: [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 0], [7, 1], [8, 3]].map(([s, k]) => buildCoral(s, k)),
  kelp: [buildKelp(1, 4), buildKelp(2, 3), buildKelp(3, 5)],
  flowers: [1, 2, 3].map((s) => buildAnemone(s)),
  bits: [1, 2, 3].map((s) => buildTideLitter(s)),
  graves: [1, 2, 3, 4, 5].map((s) => buildHeadstone(s)),
  bells: [1, 2].map((s) => buildBoneBell(s)),
  pews: [1, 2, 3].map((s) => buildPew(s)),
  organ: [buildBoneOrgan(1, 11), buildBoneOrgan(2, 7)],
  shelves: [1, 2, 3].map((s) => buildBoneShelf(s)),
  veiled: [1, 2, 3].map((s) => buildVeiled(s)),
  anchors: [1].map((s) => buildAnchor(s)),
  rope: [buildRingRope(1)],
  post: [buildRingRope(2, 0)],
  shells: [buildNautilus(1, 1.5), buildNautilus(2, 1), buildNautilus(3, 2)],
  whale: [buildWhaleSkull(1)],
  backs: [1, 2, 3].map((s) => buildVertebra(s)),
  wrecks: [1, 2].map((s) => buildWreck(s)),
  lures: [1, 2, 3].map((s) => buildLureStalk(s)),
  jaws: buildJawArch(),
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const m = M();
  const S = setter(h, V);
  const H = (id) => h.room[id];
  const bubbles = (lx, y, lz, n = 5, r = 0.4, rise = 5) => h.motes(lx, y + 0.2, lz, { r, rise, n, color: 0xc8fff0, size: 0.075, speed: 0.2, sway: 0.35 });
  const lamp = S.plain(m.lamps, { also: (lx, y, lz, yaw) => { const [gx, gz] = [lx + Math.sin(yaw) * 0.84, lz + Math.cos(yaw) * 0.84]; h.lamp(gx, 2.5, gz, TEAL, 12, 1.25); h.halo(gx, y + 2.5, gz, 1.8, TEAL, 0.3, 0.1); } });
  const candles = S.plain(m.candles, { odd: 0.2, also: (lx, y, lz) => { h.lamp(lx, 1, lz, TEAL, 7, 0.9); h.halo(lx, y + 0.7, lz, 1, TEAL, 0.24, 0.2); } });
  const coral = S.plain(m.corals, { odd: 0.5, also: (lx, y, lz) => { if (S.count() % 3 === 0) bubbles(lx, y, lz); } });
  const kelp = S.plain(m.kelp, { odd: 0.3, also: (lx, y, lz) => h.lamp(lx, 2, lz, 0x6ad8a0, 5, 0.35) });
  const light = (r, k = 0.5, color = 0xd4fff0) => h.shed(r.x, r.z, color, r.r * 1.25, k);
  /** What every chapel has: lamps, coral at the foot of its walls, weed, and the small stuff of the sea bed. */
  const common = (r, { lamps = 6, corals = 9, weeds = 4, flowers = 4, from = 0.5, shade = 0xd4fff0, k = 0.5 } = {}) => {
    S.round(r, turns(lamps, from), 1.6, 0.7, lamp, { solid: 0.42, gap: 0.9 });
    S.round(r, turns(corals, from * 0.37), 1.3, 1, coral, { solid: 0.62, gap: 0.6 });
    S.round(r, turns(weeds, from + 0.9), 1, 0.7, kelp, { solid: 0.4, gap: 0.6 });
    S.round(r, turns(flowers, from + 0.3), 1.8, 0.6, S.plain(m.flowers, { odd: 0.4, scale: 1.2, also: (lx, y, lz) => h.lamp(lx, 0.8, lz, 0xffa0c0, 4, 0.4) }), { solid: 0.35, gap: 0.6 });
    S.strew(r, Math.round(r.r * 0.8), m.bits, { from: 0.25, to: 0.96 });
    light(r, k, shade);
    h.motes(r.x, h.sample(r.x, r.z) + 0.3, r.z, { r: r.r * 0.8, rise: 7, n: 34, color: 0xb0f0e0, size: 0.05, speed: 0.05, sway: 1.3 });
  };

  // What was planned to stand on the floors: ribs, leant in to the middle of each.
  h.blocks('rib').forEach((b, i) => { const r = ['altar', 'organ', 'chamber'].map(H).reduce((a, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? q : a)); h.put(m.ribs[i % 2], b.x, h.sample(b.x, b.z) - 0.1, b.z, Math.atan2(r.x - b.x, r.z - b.z), b.r / 1.3); h.hold(b.x, b.z, b.r + 0.5); h.lamp(b.x, 2, b.z, TEAL, 7, 0.6); });

  /* the open throat, and the narthex */
  for (const s of [-1, 1]) { const [x, z] = [V.gate.x + s * 3.9, V.gate.z - 3.4]; h.put(m.lamps[0], x, h.sample(x, z), z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.9); h.lamp(x, 2, z, TEAL, 9, 1); }
  { const r = H('narthex'); S.round(r, turns(5, 1.9), 2.4, 1.6, S.plain(m.pews), { solid: 1.25, gap: 0.8 }); S.round(r, turns(3, 2.6), 2, 1.3, S.plain(m.veiled), { solid: 0.6, gap: 0.8 }); common(r, { lamps: 5, corals: 6 }); S.round(r, turns(4, 0.2), 1.6, 0.7, candles, { solid: 0.4, gap: 0.5 }); }

  /* the sexton's yard */
  { const r = H('lychgate'); S.round(r, turns(3, 0.95), 3, 2.1, S.plain(m.bells, { also: (lx, y, lz) => h.lamp(lx, 1.6, lz, TEAL, 7, 0.7) }), { solid: 1.7, gap: 1 }); S.round(r, turns(11, 0.3), 2.6, 1.2, S.plain(m.graves, { odd: 0.2, also: (lx, y, lz) => h.lamp(lx, 0.8, lz, TEAL, 4, 0.4) }), { solid: 0.8, gap: 0.9 }); S.round(r, turns(3, 2.1), 2.6, 1.6, S.plain(m.anchors), { solid: 1, gap: 0.9 }); common(r, { lamps: 6, corals: 6, weeds: 5 }); }

  /* the ossuaries */
  for (const [n, id] of ['ossuary', 'steps', 'vestry', 'undercroft', 'ribs'].entries()) { const r = H(id); S.round(r, turns(5, 0.35 + n), 1.1, 1.7, S.plain(m.shelves, { also: (lx, y, lz) => h.lamp(lx, 1.6, lz, TEAL, 6, 0.6) }), { solid: 1.3, gap: 0.7 }); S.round(r, turns(6, 0.8 + n), 1.5, 0.7, candles, { solid: 0.4, gap: 0.6 }); common(r, { lamps: 4, corals: 4, weeds: 2, flowers: 2, from: 0.2 + n, k: 0.55 }); if (id === 'ribs') S.round(r, turns(3, 1.3), 1.8, 1, S.plain(m.backs), { solid: 0.8, gap: 0.6 }); }

  /* the unlit trench */
  { const r = H('trench'); S.round(r, turns(3, 0.9), 3.6, 2.5, S.plain(m.wrecks, { scale: 1.15, also: (lx, y, lz) => { h.lamp(lx, 1.2, lz, 0x6ac8ff, 7, 0.8); bubbles(lx, y, lz, 9, 0.9, 7); } }), { solid: 2.1, gap: 1 }); S.round(r, turns(13, 0.24), 1.9, 0.8, S.plain(m.lures, { odd: 0.4, scale: 1.15, also: (lx, y, lz) => { h.lamp(lx, 1.6, lz, 0x62b8ff, 9, 1.25); h.halo(lx, y + 1.5, lz, 1.8, 0x62c8ff, 0.24, 0.2); } }), { solid: 0.4, gap: 0.8 }); S.round(r, turns(2, 2.4), 2.6, 1.6, S.plain(m.anchors), { solid: 1, gap: 0.9 }); S.round(r, turns(6, 0.6), 1.2, 1, coral, { solid: 0.62, gap: 0.6 }); S.round(r, turns(5, 1.1), 1, 0.7, kelp, { solid: 0.4, gap: 0.6 }); S.strew(r, 18, m.bits); light(r, 0.42, 0xa8ccff); h.motes(r.x, h.sample(r.x, r.z) + 0.2, r.z, { r: 17, rise: 7, n: 70, color: 0x7ad0ff, size: 0.055, speed: 0.045, sway: 1.5 }); }

  /* the veiled cloister */
  { const r = H('cloister'); S.round(r, turns(12, 0.262), 2.2, 1, S.plain(m.veiled, { scale: 1.1, also: (lx, y, lz, yaw) => { h.lamp(lx, 1.8, lz, TEAL, 6, 0.6); h.halo(lx + Math.sin(yaw) * 0.5, y + 1.75, lz + Math.cos(yaw) * 0.5, 0.8, TEAL, 0.24, 0.2); } }), { solid: 0.65, gap: 0.9 }); S.round(r, turns(5, 0.55), 1.8, 1.5, S.plain(m.pews), { solid: 1.25, gap: 0.7 }); S.round(r, turns(6, 0.1), 1.7, 0.7, candles, { solid: 0.4, gap: 0.6 }); common(r, { lamps: 6, corals: 5, weeds: 3, shade: 0xe4fcff }); }

  /* the organ loft */
  { const r = H('organ'); S.round(r, [-Math.PI / 2], 2.6, 3.2, S.plain([m.organ[0]], { scale: 1.3, also: (lx, y, lz) => { h.lamp(lx, 2.4, lz + 1, TEAL, 13, 1.3); h.halo(lx, y + 3, lz + 0.6, 4, TEAL, 0.16, 0.06); bubbles(lx, y + 5, lz, 22, 2.2, 7); } }), { solid: 2.5, gap: 1 }); S.round(r, turns(5, 0.3), 2, 2.1, S.plain([m.organ[1]], { also: (lx, y, lz) => { h.lamp(lx, 2, lz, TEAL, 8, 0.8); bubbles(lx, y + 3.4, lz, 8, 1); } }), { solid: 1.6, gap: 0.9 }); S.round(r, turns(6, 0.8), 3, 1.5, S.plain(m.pews), { solid: 1.25, gap: 0.8 }); S.round(r, turns(6, 0.05), 1.7, 0.7, candles, { solid: 0.4, gap: 0.6 }); common(r, { lamps: 5, corals: 5, weeds: 3 }); }

  /* the reef ring */
  { const r = H('pugil'); const n = 22; const R = r.r - 2.9; const at = (k) => { const a = (k / n) * Math.PI * 2; return [r.x + Math.cos(a) * R, r.z + Math.sin(a) * R]; }; const ok = Array.from({ length: n }, (_, k) => h.claim(...at(k), 0.45, { solid: 0.34, gap: 0.5 })); for (let k = 0; k < n; k++) { if (!ok[k]) continue; const [x, z] = at(k); const roped = ok[(k + 1) % n]; const [x1, z1] = at(k + 1); h.put(roped ? m.rope[0] : m.post[0], x, h.sample(x, z), z, Math.atan2(-(z1 - z), x1 - x), 1); if (roped) for (const t of [0.33, 0.67]) h.hold(x + (x1 - x) * t, z + (z1 - z) * t, 0.5, 0.4); } S.round(r, turns(16, 0.1), 1.2, 1.1, coral, { solid: 0.62, gap: 0.5 }); common(r, { lamps: 6, corals: 5, weeds: 4, flowers: 8, shade: 0xfff4d4, k: 0.6 }); }

  /* the font */
  { const r = H('font'); const y = h.sample(r.x + r.lake + 2, r.z); h.one('bonechoir-font', buildFont(), r.x, y - 0.5, r.z, 0, 1.2); h.lamp(r.x, 2.4, r.z, TEAL, 13, 1.4); h.halo(r.x, y + 2, r.z, 3, TEAL, 0.24, 0.08); bubbles(r.x, y + 1.6, r.z, 20, 1.2, 6); S.round(r, turns(6, 0.5), 1.7, 0.7, candles, { solid: 0.4, gap: 0.6 }); common(r, { lamps: 5, corals: 6, weeds: 3, from: 0.9 }); }

  /* the spiral chamber */
  { const r = H('chamber'); S.round(r, turns(3, 0.35), 3.2, 2.1, S.plain([m.shells[2]], { also: (lx, y, lz) => { h.lamp(lx, 1.8, lz, TEAL, 8, 0.8); bubbles(lx, y + 2, lz, 7, 0.5); } }), { solid: 1.7, gap: 1 }); S.round(r, turns(8, 0.75), 2.2, 1.5, S.plain([m.shells[0], m.shells[1]], { odd: 0.3, also: (lx, y, lz) => h.lamp(lx, 1.2, lz, TEAL, 5, 0.5) }), { solid: 1.1, gap: 0.9 }); common(r, { lamps: 6, corals: 7, weeds: 3, shade: 0xfff0f4 }); }

  /* the marrow: backbones, and the ribs of it all round */
  { const r = H('marrow'); S.round(r, turns(12, 0.13), 1.4, 1.5, S.plain(m.ribs, { scale: 0.86, also: (lx, y, lz) => h.lamp(lx, 1.6, lz, 0xff9a80, 7, 0.7) }), { solid: 1.2, gap: 0.8 }); S.round(r, turns(8, 0.4), 2.4, 1.2, S.plain(m.backs, { scale: 1.3, odd: 0.3 }), { solid: 1, gap: 0.8 }); S.round(r, [-0.6], 3.4, 2.6, S.plain(m.whale, { scale: 0.9, also: (lx, y, lz) => h.lamp(lx, 1.6, lz, TEAL, 8, 0.8) }), { solid: 1.9, gap: 1 }); common(r, { lamps: 5, corals: 4, weeds: 0, flowers: 6, shade: 0xffdccc }); }

  // Down the ways: lamps, coral, and ribs over the longest of them.
  S.ways(5, 0.75, 0.7, (lx, y, lz, yaw) => [lamp, coral, candles][S.count() % 3](lx, y, lz, yaw), { solid: 0.42, gap: 0.6 });

  /* the altar of the fourth head */
  const q = H('altar');
  const y = h.sample(q.x, q.z);
  const back = { x: q.x, z: q.z - 25 };
  h.one('bonechoir-altar', buildBoneAltar(), back.x, y - 0.1, back.z, 0, 1.1);
  for (let k = 0; k < 5; k++) h.hold(back.x + (k - 2) * 3, back.z + 0.6, 2.7, 2.4);
  h.lamp(back.x, 5, back.z, TEAL, 20, 1.6);
  for (const s of [-1, 1]) h.lamp(back.x + s * 5, 2, back.z + 3, TEAL, 11, 1.2);
  h.halo(back.x, y + 7, back.z - 2, 7, TEAL, 0.16, 0.04);
  // What comes through the window lies down across the floor.
  for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.24; h.group.add(beam(h.time, [h.OX + back.x + (k - 2) * 1.3, y + 8 - Math.abs(k - 2) * 0.5, h.OZ + back.z - 2], [h.OX + back.x + Math.sin(a) * 30, y, h.OZ + back.z + 22 + Math.cos(a) * 4], 2.4, k % 2 ? 0x4ab8ff : TEAL, 0.13)); }
  for (const s of [-1, 1]) { const [x, z] = [q.x + s * 17, q.z - 23]; if (h.claim(x, z, 2.6, { solid: 2.2, gap: 0.5 })) { h.put(m.whale[0], x, y - 0.1, z, -s * 0.6, 1.25); h.lamp(x, 2, z, TEAL, 9, 0.9); } }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const [x, z] = [q.x + s * (27.5 + k), q.z - 8 + k * 14]; if (h.claim(x, z, 2, { solid: 1.6, gap: 0.5 })) { h.put(m.organ[1], x, y - 0.05, z, -s * Math.PI / 2, 1.2); h.lamp(x - s, 2, z, TEAL, 8, 0.8); bubbles(x, y + 4, z, 9, 1, 8); } }
  S.round(q, turns(16, 0.2), 1.9, 0.7, (...p) => (S.count() % 2 ? candles : lamp)(...p), { solid: 0.42, gap: 0.9 });
  S.round(q, turns(9, 0.4), 2.2, 1.1, S.plain(m.veiled, { scale: 1.2 }), { solid: 0.7, gap: 0.9 });
  S.round(q, turns(13, 0.05), 1.5, 1.1, coral, { solid: 0.62, gap: 0.7 });
  S.round(q, turns(8, 0.7), 1, 0.7, kelp, { solid: 0.4, gap: 0.6 });
  S.strew(q, 26, m.bits, { from: 0.5 });
  h.shed(q.x, q.z, 0xd0fff0, 37, 0.6);
  h.motes(q.x, y + 0.4, q.z, { r: 26, rise: 10, n: 100, color: 0xb4fff0, size: 0.065, speed: 0.06, sway: 1.5 });
}

/** What grows out of the walls over a hunter's head. */
function walls(h, s) {
  if (s.v > 0.42 || !s.room(s.x, s.z, 3.8)) return;
  const m = M();
  const list = s.v < 0.12 ? m.flowers : m.corals.filter((_, k) => k !== 4);
  h.put(list[Math.floor(s.v * 197) % list.length], s.x + s.nx * 0.2, s.base + 3.5 + rnd(s.x, s.z) * 2.6, s.z + s.nz * 0.2, Math.atan2(s.nx, s.nz), 0.7 + s.v * 1.4, 1.2);
}

/** The curtain of a ward: it comes down from the jaws, and when it is let go the last of it runs down and away. */
function curtain(time) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: time, uShut: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform float uShut; ${NOISE_GLSL}
      void main(){ vec2 p = vP; float fall = p.y + uTime * 3.4; float ropes = vn(vec2(p.x * 2.6, fall * 0.34)) * 0.55 + vn(vec2(p.x * 7.5, fall * 0.8)) * 0.3 + vn(vec2(p.x * 19.0, fall * 1.9)) * 0.15;
        float head = mix(-0.6, 7.4, uShut) + (vn(vec2(p.x * 1.7, 4.0)) - 0.5) * 2.2 * (1.0 - uShut); float on = smoothstep(head + 0.5, head - 0.3, p.y); float thin = smoothstep(0.2, 0.62, ropes + 0.16);
        float foam = smoothstep(1.3, 0.0, p.y + (ropes - 0.5) * 1.1) + smoothstep(0.62, 0.84, ropes) * 0.8 + smoothstep(0.9, 0.0, abs(p.y - head)) * (1.0 - uShut) * 0.8; vec3 deep = mix(vec3(0.008, 0.1, 0.13), vec3(0.04, 0.36, 0.36), ropes); float a = on * mix(0.5, 0.9, thin); vec3 c = deep * a + vec3(0.6, 0.94, 0.9) * clamp(foam, 0.0, 1.0) * on * 0.62 + vec3(0.06, 0.34, 0.3) * on * 0.3;
        gl_FragColor = vec4(c, clamp(a + foam * on * 0.3, 0.0, 1.0)); if (on < 0.01) discard; }`,
  });
}
function ward(h, w, y) {
  const { at, frame, arch } = wardFrame(h, w, y);
  arch.add(h.model(M().jaws));
  const mat = curtain(h.time);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w.half * 2 + 1.6, 6.4), mat);
  sheet.geometry.translate(0, 3.1, 0);
  sheet.renderOrder = 4;
  frame.add(sheet);
  for (const s of [-1, 1]) { h.hold(...at(s * 5.3, -w.mouth), 1.3, 1); const [bx, bz] = at(s * 4.4, -w.mouth - 0.5); h.lamp(bx, 2.6, bz, TEAL, 10, 1.1); }
  h.motes(w.x - h.OX, y + 0.1, w.z - h.OZ, { r: w.half * 0.9, rise: 1.6, n: 24, color: 0xd8fff8, size: 0.09, speed: 0.4, sway: 0.5 });
  return { frame, arch, top: 8, set(shut) { mat.uniforms.uShut.value = shut; frame.visible = shut > 0.01; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildBoneChoir = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: BONECHOIR, mood: MOOD, moodBoss: MOOD_ALTAR, moods, dress, walls, ward,
  land: buildBoneLand,
  seat: { x: room('altar').x, z: room('altar').z - 25, hw: 9, hd: 5 },
  words: {
    opens: 'The water falls away',
    again: (name) => `${name}: its dead are standing again, and the water has come down behind you.`,
    held: (name, left) => `The water comes down too hard to pass. ${left} of the dead of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0x4af0d8, dust: 0x4c5a54, light: TEAL,
});

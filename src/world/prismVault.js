import * as THREE from 'three';
import { PRISMVAULT } from '../data/grandBosses.js';
import { PRISM_DEN as V } from '../data/gidraDens.js';
import { buildPrismLand } from './prismLand.js';
import { beam, setter, turns, wardFrame } from './raidKit.js';
import { buildWardedDen } from './wardedDen.js';
import { NOISE_GLSL } from './denCraft.js';
import {
  HUES, buildBurrow, buildCandleTree, buildCluster, buildCocoon, buildCradle, buildFacet, buildGeode, buildLens, buildMirror, buildPrismGate, buildPrismLamp, buildSeamRidge, buildSpire,
  buildSplinters, buildSplitStone,
} from './prismProps.js';

/**
 * The Prism Vault under the Cracked Brow, the dream of the first head (src/data/gidraDens.js): a comb of crystal halls wound
 * round an eighth, each in the next of the seven colours that light comes apart into.
 *
 *   red      the Splitting Hall, where the stones have been bitten in two and go on giving light
 *   amber    the Geode, and the young ones of it standing round
 *   gold     the Gallery of Lenses, a beam handed on from glass to glass
 *   green    the Silken Prism, and what is asleep in it
 *   blue     the Hall of Second Selves: looking-glasses, and somebody in every one
 *   deep     the Living Seam, come up through the floor and gone down again
 *   violet   the Thousand Lights
 *   white    the Dreaming Facet, where Vaelith is
 *   the wards    panes of each hall's own colour between two spires, that go out from the middle when its keepers are down
 */
const HALLS = ['kennel', 'hollow', 'gallery', 'cocoon', 'mirrors', 'seam', 'lights'];
const light = (hue) => HUES[hue][3];
const room = (id) => V.rooms.find((r) => r.id === id);

/** The light of each: its own colour in the air, pale so that hunters keep theirs. */
const mix = (a, b, k) => { const c = new THREE.Color(a).lerp(new THREE.Color(b), k); return c.getHex(); };
const MOOD = { fog: 0x2c2646, bg: 0x0c0918, near: 30, far: 112, sky: 0xe6def8, ground: 0x5a4e80, hemi: 1.5, sun: 0xf2eaff, sunI: 1.15 };
const moodOf = (hue) => ({ ...MOOD, fog: mix(MOOD.fog, HUES[hue][0], 0.62), bg: mix(MOOD.bg, HUES[hue][0], 0.3), sky: mix(MOOD.sky, light(hue), 0.2), ground: mix(MOOD.ground, HUES[hue][1], 0.6), sun: mix(MOOD.sun, light(hue), 0.12) });
const MOOD_HEART = { ...MOOD, fog: 0x3a3454, bg: 0x141024, near: 36, far: 138, sky: 0xf0eaff, ground: 0x6c6490, hemi: 1.6, sun: 0xffffff, sunI: 1.25 };
const moods = Object.fromEntries(HALLS.map((id, n) => [id, moodOf(n)]));
for (let n = 1; n <= 6; n++) { const m = {}; for (const [k, v] of Object.entries(moods[HALLS[n - 1]])) m[k] = ['fog', 'bg', 'sky', 'ground', 'sun'].includes(k) ? mix(v, moods[HALLS[n]][k], 0.5) : v; moods[`cell${n}`] = m; }

/** Every model of the Vault, made once, the first time a hunter goes in. */
const makeModels = () => {
  const per = (fn) => Array.from({ length: 8 }, (_, hue) => fn(hue));
  return {
    small: per((hue) => [1, 2, 3].map((s) => buildCluster(s, hue, 0.62 + s * 0.14))),
    big: per((hue) => [4, 5].map((s) => buildCluster(s, hue, 1.5 + (s % 2) * 0.3))),
    spires: per((hue) => [1, 2].map((s) => buildSpire(s, hue))),
    bits: per((hue) => [1, 2, 3].map((s) => buildSplinters(s, hue))),
    lamps: per((hue) => [buildPrismLamp(1, hue)]),
    split: [1, 2, 3].map((s) => buildSplitStone(s, 0)),
    geodes: [buildGeode(1, 1, 1.9), buildGeode(2, 1, 1.35), buildGeode(3, 1, 1)],
    lenses: [buildLens(1, 2), buildLens(2, 2, { h: 2.2 })],
    cocoons: [1, 2, 3].map((s) => buildCocoon(s, 3)),
    mirrors: [1, 2, 3].map((s) => buildMirror(s, 4)),
    burrows: [1, 2].map((s) => buildBurrow(s, 5)),
    ridges: [1, 2, 3].map((s) => buildSeamRidge(s, 5)),
    trees: [buildCandleTree(1, 6, 3), buildCandleTree(2, 6, 3.7), buildCandleTree(3, 6, 2.3)],
    facet: buildFacet(1),
    gates: HALLS.map((_, n) => buildPrismGate(n)),
  };
};
let models = null;
const M = () => (models ||= makeModels());
/** What turns, every frame: [thing, height, speed, phase]. */
const turning = [];

function dress(h) {
  const m = M();
  const S = setter(h, V);
  turning.length = 0;
  const glow = (hue, { up = 1.1, r = 6, k = 0.7, n = 5 } = {}) => (lx, y, lz, yaw, s = 1) => {
    h.lamp(lx, up * s, lz, light(hue), r, k);
    h.halo(lx, y + up * s, lz, 1.5 * s + 0.4, light(hue), 0.2, 0.08);
    if (n) h.motes(lx, y + 0.5, lz, { r: 0.9, rise: 2.6, n, color: light(hue), size: 0.05, speed: 0.1, sway: 0.5 });
  };
  const lamp = (hue) => S.plain(m.lamps[hue], { turn: -Math.PI / 2, also: (lx, y, lz, yaw) => {
    const [gx, gz] = [lx + Math.sin(yaw) * 0.17, lz + Math.cos(yaw) * 0.17];
    h.lamp(gx, 3.2, gz, light(hue), 12, 1.25);
    h.halo(gx, y + 3.4, gz, 2.2, light(hue), 0.34, 0.08);
  } });
  /** What every hall has round its walls: crystal, and lamps between. */
  const common = (r, hue, { lamps = 5, big = 4, small = 9 } = {}) => {
    S.round(r, turns(lamps, 0.5 + hue), 2.6, 0.7, lamp(hue), { solid: 0.4, gap: 1 });
    S.round(r, turns(big, 0.15 + hue * 0.7), 1.6, 1.4, S.plain(m.big[hue], { odd: 0.3, also: glow(hue, { up: 1.6, r: 8, k: 0.8 }) }), { solid: 1.05, gap: 0.8 });
    S.round(r, turns(small, 0.33 + hue), 1, 0.8, S.plain(m.small[hue], { odd: 0.5, also: glow(hue, { up: 0.8, r: 5, k: 0.55, n: 3 }) }), { solid: 0.5, gap: 0.6 });
    S.strew(r, Math.round(r.r * 0.9), m.bits[hue], { from: 0.2, to: 0.95 });
    h.shed(r.x, r.z, light(hue), r.r * 1.1, 0.34);
    h.shed(r.x, r.z, 0xf0e8ff, r.r * 1.15, 0.3);
    h.motes(r.x, h.sample(r.x, r.z) + 0.4, r.z, { r: r.r * 0.8, rise: 5, n: 26, color: light(hue), size: 0.055, speed: 0.06, sway: 1 });
  };
  const H = (id) => h.room[id];

  // What was planned to stand on the floor: three spires to a hall.
  h.blocks('spire').forEach((b, i) => { const hue = Math.floor(i / 3); h.put(m.spires[hue][i % 2], b.x, h.sample(b.x, b.z) - 0.1, b.z, i * 1.3, 0.94 + (i % 3) * 0.08); h.hold(b.x, b.z, 1.8); glow(hue, { up: 2.4, r: 9, k: 0.85, n: 8 })(b.x, h.sample(b.x, b.z), b.z, 0); });

  /* the way in, all its light still in one piece */
  for (const s of [-1, 1]) { const [x, z] = [V.gate.x + s * 3.9, V.gate.z - 3.4]; h.put(m.big[7][0], x, h.sample(x, z) - 0.1, z, s, 0.8); h.lamp(x, 1.6, z, light(7), 9, 1); }
  S.round(H('glimmer'), turns(7, 0.4), 2, 0.8, lamp(7), { solid: 0.4, gap: 1 });
  S.round(H('glimmer'), turns(6, 0.1), 1.4, 1.2, S.plain(m.big[7], { scale: 0.8, odd: 0.3, also: glow(7, { up: 1.4, r: 7, k: 0.8 }) }), { solid: 0.9, gap: 0.8 });
  S.strew(H('glimmer'), 12, m.bits.flat());
  h.shed(H('glimmer').x, H('glimmer').z, 0xf0e8ff, 15, 0.7);

  /* red: stones bitten in two */
  S.round(H('kennel'), turns(7, 0.9), 2.7, 1.7, S.plain(m.split, { scale: 1.15, odd: 0.3, also: glow(0, { up: 1.2, r: 8, k: 1 }) }), { solid: 1.25, gap: 1 });
  common(H('kennel'), 0);
  /* amber: geodes, their mouths to the middle */
  S.round(H('hollow'), turns(5, 0.3), 3, 2.1, S.plain([m.geodes[0], m.geodes[1]], { scale: 1.1, also: glow(1, { up: 1.5, r: 9, k: 1.2 }) }), { solid: 1.8, gap: 1 });
  S.round(H('hollow'), turns(5, 0.95), 2, 1.1, S.plain(m.geodes.slice(1), { scale: 0.9, odd: 0.4, also: glow(1, { up: 0.9, r: 6, k: 0.9 }) }), { solid: 0.95, gap: 0.8 });
  common(H('hollow'), 1, { big: 3, small: 7 });
  /* gold: lens to lens to lens */
  {
    const r = H('gallery');
    const at = [];
    for (const a of turns(6, 0.18)) h.stand(r, a, 3.2, 1.6, (lx, y, lz, yaw) => { h.put(S.next(m.lenses), lx, y - 0.04, lz, yaw, 1.05); at.push([h.OX + lx, y + 2.5, h.OZ + lz]); h.lamp(lx, 2.4, lz, light(2), 9, 1); h.halo(lx, y + 2.5, lz, 1.9, light(2), 0.3, 0.1); }, { solid: 1.2, gap: 1 });
    // Each hands the beam on to the next but one, so that it crosses over the floor above everybody's head.
    at.forEach((p, k) => { const q = at[(k + 2) % at.length]; if (at.length > 3) h.group.add(beam(h.time, [p[0], p[1] + 0.2, p[2]], [q[0], q[1] + 0.2, q[2]], 0.5, k % 2 ? light(2) : light(7), 0.42)); });
    common(r, 2, { big: 3, small: 7 });
  }
  /* green: the sleepers */
  S.round(H('cocoon'), turns(7, 0.55), 2.8, 1.7, S.plain(m.cocoons, { scale: 1.08, odd: 0.2, also: glow(3, { up: 2, r: 8, k: 1 }) }), { solid: 1.3, gap: 1 });
  common(H('cocoon'), 3);
  /* blue: the looking-glasses, nobody quite in step */
  S.round(H('mirrors'), turns(11, 0.28), 1.9, 1.35, S.plain(m.mirrors, { odd: 0.16, also: glow(4, { up: 1.8, r: 7, k: 0.8, n: 2 }) }), { solid: 1, gap: 0.9 });
  common(H('mirrors'), 4, { big: 2, small: 6 });
  /* deep blue: the seam */
  S.round(H('seam'), turns(4, 0.75), 3.4, 2, S.plain(m.burrows, { scale: 1.1, also: glow(5, { up: 1, r: 8, k: 1.1, n: 8 }) }), { solid: 1.9, gap: 1 });
  S.round(H('seam'), turns(6, 0.2), 2.1, 1.7, S.plain(m.ridges, { odd: 0.3, also: glow(5, { up: 1.1, r: 7, k: 0.9 }) }), { solid: 1.2, gap: 0.9 });
  common(H('seam'), 5, { big: 2 });
  /* violet: the thousand lights */
  S.round(H('lights'), turns(9, 0.35), 2.7, 1.2, S.plain(m.trees, { odd: 0.16, also: (lx, y, lz, yaw, s) => { h.lamp(lx, 2.6 * s, lz, light(6), 9, 1); h.halo(lx, y + 2.2 * s, lz, 2.4, light(6), 0.34, 0.3); h.motes(lx, y + 1.6, lz, { r: 1, rise: 2.6, n: 9, color: 0xe6c8ff, size: 0.055, speed: 0.16, sway: 0.5 }); } }), { solid: 0.8, gap: 1 });
  common(H('lights'), 6, { lamps: 3, big: 3 });

  /* the cells of the comb, each between two colours */
  for (let n = 1; n <= 6; n++) {
    const r = H(`cell${n}`);
    S.round(r, turns(3, n), 1.7, 0.7, lamp(n), { solid: 0.4, gap: 0.8 });
    S.round(r, turns(7, n * 0.4), 1.1, 0.9, (...p) => { const hue = S.count() % 2 ? n : n - 1; S.plain(m.small[hue], { odd: 0.6, scale: 1.1, also: glow(hue, { up: 0.9, r: 5, k: 0.7, n: 3 }) })(...p); }, { solid: 0.6, gap: 0.7 });
    S.strew(r, 7, [...m.bits[n - 1], ...m.bits[n]]);
    h.shed(r.x, r.z, light(n), 11, 0.3);
    h.shed(r.x, r.z, light(n - 1), 11, 0.3);
  }
  // And down the ways between.
  const hueAt = (lx, lz) => { if (lz > 292) return 7; const q = room('heart'); const a = (Math.atan2(lz - q.z, lx - q.x) - Math.PI / 2) / (Math.PI * 2); return Math.round((((a % 1) + 1) % 1) * 7) % 7; };
  S.ways(4.2, 0.1, 0.8, (lx, y, lz, yaw) => { const hue = hueAt(lx, lz); S.plain(m.small[hue], { odd: 0.5, scale: 0.9, also: glow(hue, { up: 0.8, r: 6, k: 0.8, n: 2 }) })(lx, y, lz, yaw); }, { gap: 1.6 });

  /* the heart */
  const q = H('heart');
  const y = h.sample(q.x, q.z);
  const back = { x: q.x, z: q.z - 20 };
  h.one('prismvault-cradle', buildCradle(), back.x, y - 0.1, back.z);
  for (let k = 0; k < 17; k++) { const a = Math.PI + 0.1 + (k / 16) * (Math.PI - 0.2); h.hold(back.x + Math.cos(a) * 9.8, back.z + Math.sin(a) * 6.2 + 1, 1.9, 1.5); }
  h.lamp(back.x, 5, back.z - 2, 0xffffff, 16, 1.3);
  HALLS.forEach((_, n) => { const a = Math.PI + 0.3 + (n / 6) * (Math.PI - 0.6); const [lx, lz] = [back.x + Math.cos(a) * 8.6, back.z + Math.sin(a) * 5 + 1.6]; h.lamp(lx, 2.6, lz, light(n), 8, 0.9); h.halo(lx, y + 2.4, lz, 2.4, light(n), 0.26, 0.08); });
  turns(14, 0.1).forEach((a, k) => { const hue = Math.round(((((a - Math.PI / 2) / (Math.PI * 2)) % 1 + 1) % 1) * 7) % 7; h.stand(q, a, 2.1, 1.5, k % 2 ? S.plain(m.big[hue], { scale: 1.1, odd: 0.3, also: glow(hue, { up: 1.8, r: 9, k: 0.9 }) }) : S.plain(m.spires[hue], { scale: 0.86, odd: 0.2, also: glow(hue, { up: 2.4, r: 10, k: 0.9, n: 8 }) }), { solid: 1.3, gap: 1 }); });
  // The light that comes up through the holes at its corners, a colour to each, and a facet turning in it.
  V.pits.forEach((p, k) => {
    const low = y - 7;
    h.group.add(beam(h.time, [h.OX + p.x, low, h.OZ + p.z], [h.OX + p.x, y + 13, h.OZ + p.z], 4.6, light(k), 0.34));
    h.lamp(p.x, 2, p.z, light(k), 12, 1.1);
    h.motes(p.x, y - 3, p.z, { r: 1.8, rise: 12, n: 26, color: light(k), size: 0.07, speed: 0.14, sway: 0.6 });
    const f = h.model(m.facet);
    f.position.set(h.OX + p.x, y + 4.4, h.OZ + p.z);
    f.scale.setScalar(1.15);
    h.group.add(f);
    turning.push([f, y + 4.4, k % 2 ? 0.3 : -0.24, k * 1.1]);
  });
  h.shed(q.x, q.z, 0xf0e8ff, 34, 0.55);
  h.motes(q.x, y + 0.5, q.z, { r: 24, rise: 8, n: 90, color: 0xfff4ff, size: 0.06, speed: 0.05, sway: 1.4 });
  S.strew(q, 22, m.bits.flat(), { from: 0.4, to: 0.96 });
}

/** What stands out of the rock beside the floor: crystal, leaning out of it at the height of a hunter's head. */
function walls(h, s) {
  if (s.v > 0.34 || !s.room(s.x, s.z, 3.6)) return;
  const q = room('heart');
  const hue = s.z > 292 ? 7 : Math.round(((((Math.atan2(s.z - q.z, s.x - q.x) - Math.PI / 2) / (Math.PI * 2)) % 1 + 1) % 1) * 7) % 7;
  const m = M();
  h.put(m.small[hue][Math.floor(s.v * 97) % 3], s.x + s.nx * 0.3, s.base + 1.3 + s.v * 5, s.z + s.nz * 0.3, Math.atan2(s.nx, s.nz), 0.9 + s.v * 1.6, 1.1);
}

/** The glass of a ward. It goes out from the middle. */
function paneMaterial(time, hue) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: time, uShut: { value: 1 }, uBody: { value: new THREE.Color(HUES[hue][1]) }, uLight: { value: new THREE.Color(HUES[hue][3]) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform float uShut; uniform vec3 uBody; uniform vec3 uLight; ${NOISE_GLSL}
      void main(){ vec2 q = vP * 0.85; vec2 s = plates(q + vec2(vP.y * 0.3, 0.0)); float d = length(vP - vec2(0.0, 2.6)); float open_ = (1.0 - uShut) * 8.0; float on = smoothstep(open_ - 0.3, open_ + 0.3, d + (s.y - 0.5) * 1.6);
        float line_ = smoothstep(0.07, 0.01, s.x); float sweep = smoothstep(0.24, 0.0, abs(fract((vP.x + vP.y) * 0.09 - uTime * 0.13) - 0.5)); float rim = smoothstep(0.7, 0.0, abs(d + (s.y - 0.5) * 1.6 - open_)) * step(0.02, 1.0 - uShut);
        float a = (0.34 + 0.2 * s.y) * on; vec3 c = uBody * (0.5 + 0.7 * s.y) * a + uLight * on * (line_ * 0.5 + sweep * 0.24 + 0.07) + uLight * rim * on * 0.9; gl_FragColor = vec4(c, a); if (on < 0.01) discard; }`,
  });
}
function ward(h, w, y) {
  const hue = HALLS.findIndex((id) => { const r = h.room[id]; return Math.hypot(w.x - h.OX - w.nx * 8 - r.x, w.z - h.OZ - w.nz * 8 - r.z) < r.r + 6; });
  const n = hue < 0 ? 6 : hue;
  const { at, frame, arch } = wardFrame(h, w, y);
  arch.add(h.model(M().gates[n]));
  const mat = paneMaterial(h.time, n);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w.half * 2 + 1.4, 5.6), mat);
  pane.geometry.translate(0, 2.7, 0);
  pane.renderOrder = 4;
  frame.add(pane);
  for (const s of [-1, 1]) { h.hold(...at(s * 5.3, -w.mouth), 1.5, 1.2); const [bx, bz] = at(s * 4.5, -w.mouth - 0.5); h.lamp(bx, 3, bz, light(n), 10, 1.1); h.halo(bx, y + 3.4, bz, 2, light(n), 0.28, 0.08); }
  h.halo(w.x - h.OX, y + 2.2, w.z - h.OZ, w.half, light(n), 0.14);
  return { frame, arch, top: 7, set(shut) { mat.uniforms.uShut.value = shut; frame.visible = shut > 0.01; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildPrismVault = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: PRISMVAULT, mood: MOOD, moodBoss: MOOD_HEART, moods, dress, walls, ward,
  land: buildPrismLand,
  seat: { x: room('heart').x, z: room('heart').z - 20, hw: 12, hd: 8 },
  words: {
    opens: 'The colours part',
    again: (name) => `${name}: its guards are on their feet, and the light has shut behind you.`,
    held: (name, left) => `The light stands as hard as glass. ${left} of the guards of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0xb79cff, dust: 0x6a5a98, light: 0xe4d8ff,
  tick(t) { for (const [f, y, speed, phase] of turning) { f.rotation.y = t * speed + phase; f.position.y = y + Math.sin(t * 0.6 + phase) * 0.5; } },
});

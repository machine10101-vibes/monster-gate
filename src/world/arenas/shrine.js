import * as THREE from 'three';
import { VoxelModel, hash3, jitter, shade } from '../../engine/voxel.js';
import { ARENA_CENTRE } from '../../data/arenas.js';
import { SHRINE_IDS, SHRINE_POWERS, SHRINE_REACH } from '../../data/arenaSkills.js';
import { ironAt } from '../demonFortress.js';
import { goldAt } from '../holyCastle.js';
import { NOISE_GLSL } from '../denCraft.js';
import { BASALT, ICE, MOSSROCK, SANDSTONE, SLATE, partsOf } from './pieces.js';

/**
 * The two power shrines of a coliseum: a low round of the ground's own stone that hunters walk over, with a channel cut
 * in it that fills with light as the shrine wakes, and over it the sign of the power it holds, tall enough to be told
 * from across the ring. World 1 says what each is doing (server/pvpShrines.js), so every screen shows the same.
 */

const { x: CX, y: FLOOR, z: CZ } = ARENA_CENTRE;
const V = 0.1;
/** The round lies this far into the floor, so a hunter's feet stay on top of it. */
const SUNK = 0.05;
const TOP = FLOOR + V - SUNK;
/** Where the sign hangs once it is awake, over the heads of whoever stands beneath. */
const HANGS = 2.75;
const TAU = Math.PI * 2;
const pickOf = (pal, seed, k = 0.04) => (x, y, z) => jitter(pal[Math.floor(hash3(x, y, z, seed) * pal.length)], k, hash3(x, y, z, seed + 1));
const STONE = { grand: SANDSTONE, crucible: BASALT, frostfang: ICE, verdant: MOSSROCK, gravehollow: SLATE };
const JADE = [0x3fae94, 0x358f7c, 0x56c8ac];
const TRIM = {
  grand: (x, y, z) => goldAt(x, y, z, 41), crucible: (x, y, z) => ironAt(x, y, z, 42), frostfang: pickOf([0xf2f7fc, 0xe4eef8, 0xfafdff], 43, 0.02),
  verdant: pickOf(JADE, 44, 0.05), gravehollow: pickOf([0xd8d0b8, 0xc4bca4, 0xe6dfca], 45, 0.04),
};

/** The signs, as they are read from in front: `#` the power's colour, `+` its bright heart, `o` its dark edge. */
const SIGNS = {
  might: ['.......#.......', '......+##......', '......+##......', '......+##......', '......+##......', '......+##......', '......+##......', '......+##......', '......+##......', '..#...+##...#..', '..###########..', '..o#########o..', '......ooo......', '......o#o......', '......ooo......', '.....#####.....', '......###......'],
  ward: ['#############', '#+++++#+++++#', '#+###+++###+#', '#+###+++###+#', '#+###+++###+#', '#+++++++++++#', '#+++++++++++#', '#+###+++###+#', '##+##+++##+##', '.#+##+++##+#.', '.##+#+++#+##.', '..##+++++##..', '...##+++##...', '....#####....', '......#......'],
  haste: ['.......####..', '......####...', '.....####....', '....+###.....', '...+###......', '..+########..', '..+++#####...', '......###....', '.....+##.....', '....+##......', '....+#.......', '...+#........', '...+.........'],
  mend: ['.............', '..###...###..', '.#++##.#####.', '#++##########', '#+###########', '#+###########', '#############', '.###########.', '..#########..', '...#######...', '....#####....', '.....###.....', '......#......'],
};

const lift = (hex, k) => { const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), k); return c.getHex(); };

function signParts(id) {
  const rows = SIGNS[id];
  const w = rows[0].length;
  const M = new VoxelModel(w, rows.length, 4);
  const color = SHRINE_POWERS[id].color;
  const tone = { '#': color, '+': lift(color, 0.5), o: shade(color, 0.55) };
  rows.forEach((row, r) => [...row].forEach((ch, x) => {
    if (!tone[ch]) return;
    const y = rows.length - 1 - r;
    for (let z = 0; z < 4; z++) M.set(x, y, z, z === 1 || z === 2 ? shade(color, 0.6) : tone[ch], true);
  }));
  return partsOf(M, 0.105, w / 2, rows.length / 2, 2);
}

/** The round itself: flags in rings, a kerb, and four low claws of the ground's trim that mark it when it is dark. */
function round(arenaId) {
  const R = 17;
  const n = R * 2 + 2;
  const M = new VoxelModel(n, 7, n);
  const c = n / 2;
  const stone = pickOf(STONE[arenaId], 141, 0.05);
  const trim = TRIM[arenaId];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - c, dz = z + 0.5 - c;
    const d = Math.hypot(dx, dz);
    if (d > R) continue;
    const a = (Math.atan2(dz, dx) / TAU + 1) % 1;
    const ring = d < 5.2 ? 0 : d < 11 ? 1 : 2;
    const cut = ring && ((a * (ring === 1 ? 8 : 16) + 0.5) % 1) < 0.9 / ((d / 5) * 2.4);
    const col = d > R - 1.6 ? trim(x, 0, z) : shade(stone(x, ring, z), cut || (d > 4.6 && d < 5.4) ? 0.52 : ring === 1 ? 1.06 : 0.86);
    M.set(x, 0, z, col);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * (TAU / 4);
    for (let q = 0; q < 6; q++) {
      const x = Math.round(c - 0.5 + Math.cos(a) * (R - 1.2 - q * 0.35));
      const z = Math.round(c - 0.5 + Math.sin(a) * (R - 1.2 - q * 0.35));
      const wide = q < 3 ? 1 : 0;
      M.box(x - wide, q ? q : 1, z - wide, x + 1 + wide, q + 1, z + 1 + wide, trim);
    }
  }
  return partsOf(M, V, c, 0, c, 6);
}

const vertex = 'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

/** One shrine: `set` tells it what it does, `tick` moves it. */
function shrineAt(world, spot, arenaId, signs, time) {
  const group = new THREE.Group();
  group.name = 'coliseum-shrine';
  const X = CX + spot.x;
  const Z = CZ + spot.z;
  for (const p of round(arenaId)) {
    const m = new THREE.Mesh(p.geo, world.mats[p.kind] || world.mats.solid);
    m.position.set(X, FLOOR - SUNK, Z);
    m.receiveShadow = true;
    m.name = 'coliseum-piece';
    group.add(m);
  }
  const uniforms = { uTime: time, uColor: { value: new THREE.Color(0xffffff) }, uGlow: { value: 0 }, uFull: { value: 0 }, uBurst: { value: 2 } };
  // The channel in the stone: it fills as the shrine wakes and empties as it burns down; and the ring it goes out in.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms, vertexShader: vertex,
    fragmentShader: `
      varying vec3 vP; uniform float uTime; uniform vec3 uColor; uniform float uGlow; uniform float uFull; uniform float uBurst;
      ${NOISE_GLSL}
      void main(){
        vec2 p = (floor(vP.xz * 16.0) + 0.5) / 16.0;
        float d = length(p); float a = atan(p.x, -p.y) / 6.2832; a = fract(a + 1.0);
        float ring = step(abs(d - 1.36), 0.075) * step(a, uFull);
        float faint = step(abs(d - 1.36), 0.04) * 0.2;
        float spoke = step(abs(fract(a * 8.0) - 0.5), 0.05 / max(d, 0.2)) * step(0.56, d) * step(d, 1.2) * smoothstep(0.0, 0.3, uFull - (d - 0.5) * 0.4);
        float heart = step(abs(d - 0.5), 0.06);
        float pulse = 0.78 + 0.22 * sin(uTime * 4.0 - d * 5.0);
        float pool = pow(max(0.0, 1.0 - d / 3.4), 2.0) * 0.34 * (0.85 + 0.3 * vn(p * 3.0 + uTime * 0.7));
        float k = (ring * 1.5 + faint + spoke * 0.65 + heart * 0.85) * pulse * uGlow + pool * uGlow;
        float b = uBurst; float wave = smoothstep(0.55, 0.0, abs(d - b * 4.2)) * (1.0 - b) * step(b, 1.0) * 1.5;
        vec3 col = mix(uColor, vec3(1.0), clamp(ring * 0.35 + wave * 0.3, 0.0, 1.0));
        gl_FragColor = vec4(col * (k + wave), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  floor.position.set(X, TOP + 0.02, Z);
  floor.renderOrder = 4;
  floor.name = 'coliseum-shrine-light';
  // A pillar of light that is seen over the walls and columns. Only its far side is drawn, so it stands behind the sign.
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 11, 20, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * vec3(normal.x, 0.0, normal.z)); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
      varying vec2 vU; varying float vF; uniform float uTime; uniform vec3 uColor; uniform float uGlow; uniform float uBurst;
      ${NOISE_GLSL}
      void main(){
        vec2 p = floor(vec2(vU.x * 34.0, vU.y * 60.0));
        float streak = vn(vec2(p.x * 0.9, p.y * 0.07 - uTime * 1.6)) * 0.7 + vn(vec2(p.x * 2.3, p.y * 0.16 - uTime * 2.7)) * 0.5;
        float up = pow(max(0.0, 1.0 - vU.y), 1.7);
        float b = step(uBurst, 1.0) * (1.0 - uBurst);
        float k = up * smoothstep(0.35, 0.95, streak) * (0.4 + vF * 0.75) * uGlow + up * b * 0.5 * (0.5 + vF);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), b * 0.4) * k, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  pillar.position.set(X, TOP + 5.5, Z);
  pillar.renderOrder = 6;
  pillar.name = 'coliseum-shrine-pillar';
  // Sparks that rise out of the round, moved by the world's clock alone, so they are the same sparks on every screen.
  const at = [];
  const move = [];
  for (let k = 0; k < 90; k++) {
    const a = hash3(k, 1, 7, 161) * TAU;
    const r = 0.25 + Math.sqrt(hash3(k, 2, 7, 161)) * 1.25;
    at.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    move.push(2 + hash3(k, 3, 7, 161) * 3.4, 0.35 + hash3(k, 4, 7, 161) * 0.5, hash3(k, 5, 7, 161), 0.07 + hash3(k, 6, 7, 161) * 0.08);
  }
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  dust.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 4));
  dust.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 5);
  const sparks = new THREE.Points(dust, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec4 aMove; varying float vA; varying float vH; uniform float uTime; uniform float uGlow;
      void main(){ float u = fract(uTime * aMove.y + aMove.z); float s = aMove.z * 40.0;
        vec3 q = position * (1.0 - u * 0.45) + vec3(sin(u * 5.0 + s) * 0.18, u * aMove.x, cos(u * 4.0 + s) * 0.18);
        vec4 mv = modelViewMatrix * vec4(q, 1.0); vH = step(0.7, aMove.z); vA = sin(min(1.0, u * 1.05) * 3.1416) * step(aMove.z * 0.95, uGlow) * uGlow;
        gl_PointSize = max(1.0, aMove.w * 640.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA; varying float vH; uniform vec3 uColor;
      void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(mix(uColor, vec3(1.0), vH * 0.6) * vA, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sparks.position.set(X, TOP + 0.05, Z);
  sparks.renderOrder = 7;
  sparks.name = 'coliseum-shrine-sparks';
  const signsHere = {};
  for (const id of SHRINE_IDS) {
    const g = new THREE.Group();
    g.visible = false;
    for (const p of signs[id]) {
      const m = new THREE.Mesh(p.geo, world.mats[p.kind] || world.mats.glow);
      m.name = 'coliseum-shrine-sign';
      g.add(m);
    }
    g.position.set(X, TOP + HANGS, Z);
    group.add(g);
    signsHere[id] = g;
  }
  group.add(floor, pillar, sparks);
  floor.visible = pillar.visible = sparks.visible = false;
  const lamp = { x: X, y: FLOOR + 1.9, z: Z, color: 0xffffff };
  const s = { state: 'dark', power: null, t: 0, span: 1, glow: 0, lamp, group };
  const show = () => {
    for (const id of SHRINE_IDS) signsHere[id].visible = false;
    const on = s.glow > 0.01 || uniforms.uBurst.value < 1;
    floor.visible = pillar.visible = sparks.visible = on;
  };
  return Object.assign(s, {
    set(power, state, secs = 0) {
      s.state = state;
      s.t = 0;
      s.span = Math.max(0.1, secs);
      if (SHRINE_POWERS[power]) {
        s.power = power;
        uniforms.uColor.value.setHex(SHRINE_POWERS[power].color);
        lamp.color = SHRINE_POWERS[power].color;
      }
      if (state === 'taken') uniforms.uBurst.value = 0;
      if (state === 'dark') { s.glow = 0; uniforms.uBurst.value = 2; show(); }
    },
    get lit() { return s.state === 'lit'; },
    tick(dt) {
      if (s.state === 'dark' && s.glow <= 0) return;
      s.t += dt;
      const k = Math.min(1, s.t / s.span);
      const want = s.state === 'wake' ? 0.15 + k * 0.45 : s.state === 'lit' ? 1 : 0;
      s.glow += (want - s.glow) * (1 - Math.exp(-dt * (s.state === 'lit' ? 7 : 4)));
      if (want === 0 && s.glow < 0.01) s.glow = 0;
      uniforms.uGlow.value = s.glow;
      uniforms.uFull.value = s.state === 'wake' ? k : s.state === 'lit' ? 1 - k : 0;
      if (uniforms.uBurst.value < 1) uniforms.uBurst.value += dt / 0.75;
      show();
      const sign = signsHere[s.power];
      if (sign) {
        // It climbs out of the stone, hangs there turning, and bursts upward when it is taken or sinks when it goes cold.
        let rise = 1, big = 1;
        if (s.state === 'wake') { rise = 1 - (1 - k) ** 2; big = 0.45 + 0.4 * k; }
        else if (s.state === 'lit') big = 0.85 + 0.35 * Math.min(1, s.t / 0.25) - 0.1 * Math.min(1, s.t / 0.5);
        else if (s.state === 'taken') { rise = 1 + s.t * 1.6; big = Math.max(0, 1.15 - s.t * 2.4); }
        else { rise = Math.max(0, 1 - s.t * 1.1); big = Math.max(0, 1 - s.t * 1.1); }
        sign.visible = big > 0.02;
        sign.rotation.y = (time.value * 1.7) % TAU + (s.state === 'taken' ? s.t * 13 : 0);
        sign.scale.setScalar(Math.max(0.01, big));
        sign.position.y = TOP + 0.2 + (HANGS - 0.2) * rise + Math.sin(time.value * 2.2) * 0.07;
      }
      if (want === 0 && s.glow === 0 && uniforms.uBurst.value >= 1 && s.t > 1.2) { s.state = 'dark'; show(); }
    },
  });
}

/** Both shrines of a ground. `tell(at, power, state, secs)` passes on what World 1 says; no arguments puts both out. */
export function buildShrines(world, arena, time) {
  const signs = Object.fromEntries(SHRINE_IDS.map((id) => [id, signParts(id)]));
  const both = arena.shrines.map((spot) => shrineAt(world, spot, arena.id, signs, time));
  const group = new THREE.Group();
  group.name = 'coliseum-shrines';
  group.add(...both.map((s) => s.group));
  let lamps = [];
  return {
    group, both, reach: SHRINE_REACH,
    get lamps() { return lamps; },
    tell(at, power, state, secs) {
      if (at === undefined) for (const s of both) s.set(null, 'dark');
      else both[at]?.set(power, state, secs);
      lamps = both.filter((s) => s.lit).map((s) => s.lamp);
    },
    tick(dt) { for (const s of both) s.tick(dt); },
  };
}

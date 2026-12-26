import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { VOXEL_GLOW, VoxelModel, hash3, shade } from '../engine/voxel.js';
import { J } from './models.js';

/**
 * Dark rune gates in the style of the Monster Gate logo: carved charcoal
 * ashlar, gold cornices and rivets, red runes in framed panels on the pillars,
 * a ruby-cut crest on the arch. The opening holds swirling red plasma with
 * rings and rising smoke, the same entrance effect as the other gates.
 */

const W = 46;
const H = 50;
const D = 13;
const S = 0.2;
const OX = 23;
const OZ = 5;
const RED = 0xff2a1a;
const RUBY = 0xff1f2a;
const INNER = 12;
const SPRING = 29;
const PLASMA_Y = 4.4;

/**
 * Voxel gate, base at y 0, opening facing local +z. `detail` 1 is the gate the
 * world places. A higher whole number builds the same gate from voxels that
 * many times finer: a true-round arch, mortar joints cut into the ashlar,
 * chipped stone, faceted gems and engraved runes. The landing page's loading
 * art is a render of that fine build.
 */
export function buildRuneGate(detail = 1) {
  const k = Math.max(1, Math.floor(detail) || 1);
  const fine = k > 1;
  const M = new VoxelModel(W * k, H * k, D * k);
  // Fine build only: cells on a mortar joint, cut back once the gate is laid.
  const joint = fine ? new Uint8Array(M.data.length) : null;
  const b = (v) => Math.floor(v / k);
  const stone = (x, y, z, plain = false) => {
    const bx = b(x);
    const by = b(y);
    const bz = b(z);
    const row = Math.floor(by / 3);
    const col = Math.floor((bx + (row % 2) * 3) / 5);
    const base = [0x3b3b42, 0x4a4a53, 0x303036, 0x57575f][Math.abs(col * 3 + row) % 4];
    let c = J(base, bx, by, bz, 21, 0.05);
    if (!fine) {
      if (y % 3 === 0) c = shade(c, 0.7);
      if ((x + z) % 4 === 0 && y % 3 !== 0) c = shade(c, 0.88);
      if (hash3(x >> 2, y >> 2, z >> 2, 22) > 0.92) c = shade(c, 0.66);
      return c;
    }
    c = J(c, x, y, z, 27, 0.03);
    if (hash3(bx >> 2, by >> 2, bz >> 2, 22) > 0.92) c = shade(c, 0.66);
    if (hash3(x >> 1, y >> 1, z >> 1, 28) > 0.88) c = shade(c, 0.88);
    if (plain) return c;
    const ly = y % (3 * k);
    const lx = (x + (row % 2) * 3 * k) % (5 * k);
    if (ly === 0 || lx === 0) {
      joint[M.idx(x, y, z)] = 1;
      return shade(c, 0.5);
    }
    if (ly === 3 * k - 1) return shade(c, 1.16);
    if (ly === 1 || lx === 1) return shade(c, 0.84);
    return c;
  };
  const cut = (x, y, z, plain) => shade(stone(x, y, z, plain), 0.74);
  const gold = (x, y, z) => {
    const bx = b(x);
    const by = b(y);
    const c = J((bx + by) % 3 === 0 ? 0xd4a944 : 0x9a7428, bx, by, b(z), 23, 0.05);
    if (!fine) return c;
    const e = y % k;
    return shade(J(c, x, y, z, 29, 0.03), e === k - 1 ? 1.22 : e === 0 ? 0.72 : 1);
  };
  const red = (x, y, z) => (fine && hash3(x >> 1, y >> 1, z, 30) > 0.8 ? 0xff4a2c : RED);
  const box = (x0, y0, z0, x1, y1, z1, c, glow) => M.box(x0 * k, y0 * k, z0 * k, x1 * k, y1 * k, z1 * k, c, glow);
  const dot = (x, y, z, c, glow) => box(x, y, z, x + 1, y + 1, z + 1, c, glow);
  // Fine build: a lozenge gem in a gold bezel, set one layer proud at depth z (base units).
  const gem = (cx, cy, r, z, bezel = 0.45) => {
    const R = r + bezel;
    for (let y = Math.floor((cy - R) * k); y <= Math.ceil((cy + R) * k); y++) {
      for (let x = Math.floor((cx - R) * k); x <= Math.ceil((cx + R) * k); x++) {
        const dx = (x + 0.5) / k - cx;
        const dy = (y + 0.5) / k - cy;
        const m = Math.abs(dx) + Math.abs(dy);
        if (m > R) continue;
        if (m > r) {
          M.set(x, y, z * k, gold(x, y, z * k));
          continue;
        }
        const ridge = Math.min(Math.abs(dx), Math.abs(dy)) < 0.6 / k;
        const c = m < r * 0.2 ? 0xffd0c8 : ridge ? 0xff8a80 : dy > 0 ? (dx < 0 ? 0xff5a5a : RUBY) : dx < 0 ? 0xd01020 : 0xa00818;
        for (let dz = 0; dz < Math.max(1, k >> 1); dz++) M.set(x, y, z * k + dz, c, true);
      }
    }
  };

  // Plinth: three stepped courses with a gold band between.
  box(0, 0, 0, W, 2, D - 1, cut);
  box(1, 2, 0, W - 1, 4, D - 1, stone);
  box(2, 4, 0, W - 2, 5, D, gold);
  box(3, 5, 0, W - 3, 6, D - 1, stone);

  // Pillars with fluted shafts, carved capitals and bases.
  for (const px of [4, 33]) {
    box(px, 6, 0, px + 9, 26, 11, stone);
    for (let x = px + 1; x < px + 9; x += 2) {
      box(x, 7, 11, x + 1, 25, 12, (fx, fy, fz) => {
        // Fine build: the ribs lose their front corners.
        if (fine && fz % k === k - 1 && (fx % k === 0 || fx % k === k - 1)) return null;
        return shade(stone(fx, fy, fz, fine), 0.82);
      });
    }
    box(px - 1, 6, 0, px + 10, 9, 12, cut);
    box(px - 1, 9, 0, px + 10, 10, 12, gold);
    box(px - 1, 24, 0, px + 10, 27, 12, cut);
    box(px - 2, 27, 0, px + 11, 28, 12, stone);
    box(px - 2, 28, 0, px + 11, 29, 12, gold);
    // Gold rivets along the shaft edges.
    for (let y = 11; y < 25; y += 6) {
      dot(px + 1, y, 11, (fx, fy, fz) => gold(fx - k, fy, fz));
      dot(px + 7, y, 11, (fx, fy, fz) => gold(fx - 7 * k, fy, fz));
    }
    // Rune panels: a gold frame around a glowing glyph.
    for (let i = 0; i < 3; i++) {
      const y0 = 11 + i * 5;
      const gx = px + 2;
      for (let x = gx; x <= gx + 5; x++) {
        dot(x, y0, 12, gold);
        dot(x, y0 + 5, 12, gold);
      }
      for (let y = y0; y <= y0 + 5; y++) {
        dot(gx, y, 12, gold);
        dot(gx + 5, y, 12, (fx, fy, fz) => gold(fx - 5 * k, fy, fz));
      }
      const g = (x, y) => dot(x, y, 11, red, true);
      if (i % 2 === 0) {
        for (let y = y0 + 1; y <= y0 + 4; y++) g(gx + 2, y);
        g(gx + 3, y0 + 4); g(gx + 3, y0 + 3); g(gx + 4, y0 + 2);
        g(gx + 1, y0 + 4);
      } else {
        for (let x = gx + 1; x <= gx + 4; x++) g(x, y0 + 2);
        g(gx + 2, y0 + 1); g(gx + 3, y0 + 3); g(gx + 2, y0 + 4);
      }
    }
    if (fine) gem(px + 4.5, 7.5, 0.9, 12);
  }

  // Arch band built from alternating voussoirs; the keystone is cut darker.
  for (let y = SPRING * k; y < H * k; y++) {
    for (let x = 0; x < W * k; x++) {
      const ax = (x + 0.5) / k - OX;
      const ay = (y + 0.5) / k - SPRING;
      const d = Math.hypot(ax, ay);
      if (d < INNER || d > 18.5) continue;
      const turn = ((Math.atan2(ay, ax) + Math.PI) / Math.PI) * 9;
      const seg = Math.floor(turn);
      const keystone = fine ? seg === 13 : seg === 4 || seg === 5;
      // Fine build: a joint between voussoirs, about one fine voxel wide.
      const seam = fine && d < 15.8 && turn - seg < 9 / (Math.PI * k * d);
      for (let z = 0; z < 11 * k; z++) {
        let c;
        if (d >= 16.9) c = gold(x, y, z);
        else if (d >= 15.8) c = shade(gold(x, y, z), 0.6);
        else if (keystone) c = shade(stone(x, y, z, fine), 1.25);
        else c = seg % 2 ? stone(x, y, z, fine) : cut(x, y, z, fine);
        if (seam) {
          c = shade(c, 0.5);
          joint[M.idx(x, y, z)] = 1;
        }
        M.set(x, y, z, c);
      }
      if (d < INNER + 1) {
        for (let z = 10 * k; z < 11 * k; z++) M.set(x, y, z, gold(x, y, z));
        for (let z = 11 * k; z < 12 * k; z++) M.set(x, y, z, red(x, y, z), true);
      } else if (fine && !seam) {
        // A rune stroke on every voussoir, a lozenge on the keystone.
        const mark = keystone
          ? Math.abs(ax) + Math.abs(d - 14.4) < 0.85
          : d > 13.7 && d < 15.1 && Math.abs(turn - seg - 0.5) < 0.07;
        if (mark) M.set(x, y, 11 * k, red(x, y, 11 * k), true);
      }
    }
  }

  // A glowing threshold rune line. The opening itself stays empty so the plasma shows from both sides.
  box(11, 5, 11, 36, 6, 12, red, true);
  for (let x = 13; x < 34; x += 4) dot(x, 6, 12, gold);

  if (!fine) {
    // Crest: a gold-rimmed shield with a ruby cut in its centre.
    for (let y = 37; y <= 49; y++) {
      const half = y < 43 ? 6 : Math.max(2, 6 - (y - 43) * 0.7);
      for (let x = Math.floor(OX - half); x <= Math.ceil(OX + half); x++) {
        const edge = Math.abs(x + 0.5 - OX) > half - 1.2 || y <= 37;
        M.set(x, y, 0, edge ? gold(x, y, 0) : stone(x, y, 0));
        for (let z = 1; z < 12; z++) {
          const rim = Math.abs(x + 0.5 - OX) > half - 1 || y === 49;
          M.set(x, y, z, rim ? gold(x, y, z) : stone(x, y, z));
        }
      }
    }
    const diamond = (cx, cy, r) => {
      for (let dy = -r; dy <= r; dy++) {
        const w = r - Math.abs(dy);
        for (let dx = -w; dx <= w; dx++) M.set(cx + dx, cy + dy, 12, dx === 0 && dy === 0 ? 0xffd0c8 : RUBY, true);
      }
    };
    diamond(OX, 44, 3);
    M.set(OX - 5, 43, 12, RED, true);
    M.set(OX + 5, 43, 12, RED, true);
    return M.build(S, OX, 0, OZ);
  }

  // Fine crest: the same shield, centred, with a faceted ruby in a gold bezel.
  for (let y = 37 * k; y < 50 * k; y++) {
    const yv = (y + 0.5) / k - 0.5;
    const half = yv < 43 ? 6 : Math.max(2, 6 - (yv - 43) * 0.7);
    const by = b(y);
    for (let x = Math.floor((OX - half - 0.5) * k); x < Math.ceil((OX + half + 0.5) * k); x++) {
      const off = Math.abs((x + 0.5) / k - OX);
      const rim = off > half - 0.6 || by === 49 || by === 37;
      const inlay = !rim && yv < 42.4 && by > 38 && off > half - 1.5 && off < half - 1.2;
      for (let z = 0; z < 12 * k; z++) M.set(x, y, z, rim ? gold(x, y, z) : inlay ? shade(gold(x, y, z), 0.6) : stone(x, y, z, true));
    }
  }
  gem(OX, 44.5, 3.4, 12, 0.6);
  gem(OX - 4.6, 43.5, 0.7, 12, 0.35);
  gem(OX + 4.6, 43.5, 0.7, 12, 0.35);

  // Runes engraved along the plinth course.
  for (let y = 2 * k; y < 4 * k; y++) {
    for (let x = 4 * k; x < 42 * k; x++) {
      const i = Math.floor((x / k - 4) / 3);
      const u = (x + 0.5) / k - 4 - i * 3;
      const v = (y + 0.5) / k - 2;
      if (v < 0.35 || v > 1.65) continue;
      const kind = i % 3;
      const on = kind === 0
        ? Math.abs(u - 1.5) < 0.17
        : kind === 1
          ? Math.abs(Math.abs(u - 1.5) - (1.65 - v) * 0.55) < 0.16
          : Math.abs(Math.abs(u - 1.5) - 0.45) < 0.15 && v > 0.55 && v < 1.45;
      if (on) M.set(x, y, 12 * k, red(x, y, 12 * k), true);
    }
  }

  // Cut the mortar joints back and chip the stone where it faces the air. Gold and runes stay whole.
  const { data, sx, sy, sz } = M;
  const gone = [];
  for (let z = 0; z < sz; z++) {
    for (let y = 0; y < sy; y++) {
      for (let x = 0; x < sx; x++) {
        const i = M.idx(x, y, z);
        const v = data[i];
        if (!v || v & VOXEL_GLOW) continue;
        const r = (v >> 16) & 255;
        const g = (v >> 8) & 255;
        const bl = v & 255;
        if (Math.max(r, g, bl) - Math.min(r, g, bl) > 40) continue;
        if (!joint[i] && hash3(x >> 1, y >> 1, z >> 1, 91) < 0.99) continue;
        const open = !M.has(x + 1, y, z) || !M.has(x - 1, y, z) || !M.has(x, y + 1, z) || !M.has(x, y - 1, z) || !M.has(x, y, z + 1) || !M.has(x, y, z - 1);
        if (open) gone.push(i);
      }
    }
  }
  for (const i of gone) data[i] = 0;

  return M.build(S / k, OX * k, 0, OZ * k);
}

const plasmaFrag = `
uniform float uTime;
uniform float uDir;
uniform float uAlpha;
varying vec2 vP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 c = vec2(vP.x, vP.y - ${PLASMA_Y.toFixed(2)});
  float r = length(c);
  float a = atan(c.y, c.x);
  // Spiral arms that wind inward and turn with time, in the direction of uDir.
  float spin = a * 2.0 + 4.2 / (r + 0.55) - uDir * uTime * 1.9;
  float arms = 0.5 + 0.5 * sin(spin * 3.0 + vn(vec2(r * 3.0, uTime * 0.6)) * 2.5);
  float n = vn(vec2(spin * 1.8, r * 5.0 - uDir * uTime * 1.4)) * 0.7 + vn(vec2(a * 4.0 + uTime * 0.35, r * 9.0)) * 0.3;
  float swirl = smoothstep(0.42, 0.95, arms * 0.62 + n * 0.55);
  float core = smoothstep(1.5, 0.0, r);
  vec3 deep = vec3(0.26, 0.02, 0.03);
  vec3 red = vec3(0.95, 0.14, 0.08);
  vec3 hot = vec3(1.0, 0.72, 0.36);
  vec3 col = mix(deep, red, clamp(n * 0.8 + swirl * 0.6, 0.0, 1.0));
  col = mix(col, hot, clamp(swirl * core * 0.9 + core * 0.22, 0.0, 1.0));
  float fade = smoothstep(0.0, 0.55, vP.y);
  float alpha = (0.22 + swirl * 0.7 + core * 0.25) * fade * uAlpha;
  gl_FragColor = vec4(col, alpha);
}
`;

const ringFrag = `
uniform float uTime;
uniform float uPhase;
uniform float uCells;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  p = floor(p * uCells) / uCells;
  float r = length(p);
  float t = fract(uTime * 0.42 + uPhase);
  float band = abs(r - mix(0.15, 1.05, t));
  float a = smoothstep(0.1, 0.0, band) * (1.0 - t);
  a *= smoothstep(1.05, 0.82, r);
  vec3 col = mix(vec3(1.0, 0.3, 0.12), vec3(1.0, 0.82, 0.55), t);
  gl_FragColor = vec4(col * (0.75 + a), a);
}
`;

/** The swirl laid flat, soft at its rim. */
const POOL_R = 2.6;
const poolFrag = plasmaFrag.replace('* fade * uAlpha;', `* uAlpha * (1.0 - smoothstep(${(POOL_R * 0.6).toFixed(2)}, ${POOL_R.toFixed(2)}, r));`).replace(/ *float fade = [^\n]*\n/, '');

/** Arch outline in local units, matching the opening: half-width INNER*S. */
function openingShape() {
  const hw = INNER * S;
  const spring = SPRING * S;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0.6);
  shape.lineTo(hw, 0.6);
  shape.lineTo(hw, spring);
  shape.absarc(0, spring, hw, 0, Math.PI, false);
  shape.lineTo(-hw, 0.6);
  return new THREE.ShapeGeometry(shape, 16);
}

const SMOKE_N = 90;

function smokeSystem() {
  const pos = new Float32Array(SMOKE_N * 3);
  const seed = new Float32Array(SMOKE_N);
  for (let i = 0; i < SMOKE_N; i++) seed[i] = hash3(i, 7, 3, 31);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xff3a1a,
    size: 0.42,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  return { points: new THREE.Points(geo, mat), pos, seed, geo };
}

function updateSmoke(sys, t) {
  const { pos, seed, geo } = sys;
  const hw = INNER * S * 0.9;
  for (let i = 0; i < SMOKE_N; i++) {
    const life = (t * (0.22 + seed[i] * 0.2) + seed[i]) % 1;
    const wob = Math.sin(t * 1.3 + i * 1.7) * 0.25 * life;
    pos[i * 3] = (seed[i] * 2 - 1) * hw * (0.5 + life * 0.7) + wob;
    pos[i * 3 + 1] = 0.5 + life * 5.4;
    pos[i * 3 + 2] = 0.2 + Math.cos(t * 0.9 + i) * 0.35 * life;
  }
  geo.attributes.position.needsUpdate = true;
}

/**
 * Place a rune gate on the ground. `yaw` turns the opening (local +z).
 * Returns the site with a `tick(t)` the world calls every frame.
 */
export function placeRuneGate(world, spec) {
  const built = buildRuneGate(spec.detail);
  let y = 0;
  if (spec.y != null) y = spec.y;
  else {
    for (let dz = -3.6; dz <= 3.6; dz += 0.6) {
      for (let dx = -1.6; dx <= 1.6; dx += 0.4) y = Math.max(y, world.heightAt(spec.x + dx, spec.z + dz));
    }
  }
  const group = new THREE.Group();
  group.name = spec.name || 'rune-gate';
  group.position.set(spec.x, y, spec.z);
  group.rotation.y = spec.yaw || 0;

  if (built.solid) {
    const solid = new THREE.Mesh(built.solid, withSkins(toonMaterial({ vertexColors: true })));
    solid.castShadow = true;
    solid.receiveShadow = true;
    group.add(solid);
  }
  if (built.glow) {
    group.add(new THREE.Mesh(built.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  }

  const plasmaVert = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const makeLayer = (dir, alpha, z) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uDir: { value: dir }, uAlpha: { value: alpha } },
      vertexShader: plasmaVert,
      fragmentShader: plasmaFrag,
    });
    const mesh = new THREE.Mesh(openingShape(), mat);
    mesh.position.set(0, 0, z);
    mesh.renderOrder = 3;
    group.add(mesh);
    return mat;
  };
  // A dark backdrop behind the plasma, drawn from the front only so the back still shows the swirl.
  const backdrop = new THREE.Mesh(openingShape(), new THREE.MeshBasicMaterial({ color: 0x0a0305 }));
  backdrop.position.set(0, 0, -0.5);
  group.add(backdrop);
  // Two counter-turning layers give the plasma depth.
  const glow = spec.glow ?? 1;
  const plasmaMats = [makeLayer(1, 1.0 * glow, 0), makeLayer(-1, 0.55 * glow, 0.04)];

  const ringGeo = new THREE.PlaneGeometry(4.2, 4.2);
  const ringMats = [0, 1].map((i) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPhase: { value: i / 2 }, uCells: { value: 18 * (spec.detail || 1) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: ringFrag,
  }));
  ringMats.forEach((mat, i) => {
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(0, PLASMA_Y, 0.25 + i * 0.05);
    ring.renderOrder = 4;
    group.add(ring);
  });

  const smoke = smokeSystem();
  smoke.points.position.set(0, 0, 0.4);
  smoke.points.renderOrder = 5;
  group.add(smoke.points);

  const light = new THREE.PointLight(0xff3a1a, 2.4, 12, 1.5);
  light.position.set(0, 1.8, 1.2);
  group.add(light);

  (spec.parent || world.group).add(group);

  // A den's way out: while the gate itself is not drawn (see `show`), its swirl lies on the ground at the threshold.
  let pool = null;
  if (spec.parent) {
    pool = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 32), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uDir: { value: 1 }, uAlpha: { value: 1 } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy + vec2(0.0, ${PLASMA_Y.toFixed(2)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: poolFrag,
    }));
    pool.name = 'gate-pool';
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.12, 1);
    pool.renderOrder = 3;
    pool.visible = false;
    group.add(pool);
    plasmaMats.push(pool.material);
  }

  // Pillar bases block walking; the gap between them is the opening.
  const yaw = spec.yaw || 0;
  if (spec.collide !== false) {
    for (const lx of [-3.3, 3.3]) {
      world.circle(spec.x + Math.cos(yaw) * lx, spec.z - Math.sin(yaw) * lx, 0.9);
    }
  }

  const site = {
    ...spec,
    y,
    group,
    // Stable map ownership survives distance-based scene streaming detaching the mesh.
    mapParent: spec.parent || world.group,
    light,
    tick(t) {
      for (const m of plasmaMats) m.uniforms.uTime.value = t;
      for (const mat of ringMats) mat.uniforms.uTime.value = t;
      updateSmoke(smoke, t);
      light.intensity = 1.8 + 0.8 * Math.sin(t * 3.1) * Math.sin(t * 1.7);
    },
    /**
     * Draw the gate, or only its swirl on the ground. The light stays on either way: a change in the number of
     * lights makes every lit material compile again, which is a hitch.
     */
    show(on) {
      for (const o of group.children) if (!o.isLight) o.visible = o === pool ? !on : on;
    },
  };
  if (!world.runeGates) world.runeGates = [];
  world.runeGates.push(site);
  return site;
}

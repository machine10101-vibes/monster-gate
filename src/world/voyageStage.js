import { GIDRA_MODELS } from './gidraModels.js';
import { SURFACE_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { hash3 } from '../engine/voxel.js';
import { RemoteHunter } from '../entities/remote.js';
import { PIER_PIECE } from './jungleShips.js';
import { buildBollard, buildHarborCrane, buildPierPiece, buildQuayEdge, fishingCutter } from './windwardModels.js';
import { buildHarborArm, buildKeep, buildTower, buildWallPiece } from './falenstineModels.js';
import { SWELL, cameraShot, hullMotion, planOf, sailSpeed, sailed, swellAt } from './voyageTrack.js';

/**
 * The sea crossing, drawn in the game: the ship under sail with the hunter on deck, the swell it rides, its wake
 * and spray, gulls and dolphins, the coast it leaves falling astern and the coast it is bound for rising out of
 * the haze. It is a stage set out on empty sea far from the built world; the game's own sky, sun, fog and hour
 * light it. The numbers (distance, swell, camera) are in src/world/voyageTrack.js.
 */

/** Where the stage stands: open sea, far from every continent. */
export const STAGE_AT = { x: -9000, y: 0, z: -9000 };

const DEG = Math.PI / 180;
const first = (list) => (Array.isArray(list) && list.length ? (Array.isArray(list[0]) ? list[0] : list) : null);
const nth = (list, k) => (Array.isArray(list) && list.length && Array.isArray(list[0]) ? list[Math.abs(k) % list.length] : first(list));
const rnd = (a, b, c) => hash3(a, b, c, 77);

/** Models built for the stage itself, kept between crossings. */
const cache = {};
const cached = (key, fn) => {
  if (!(key in cache)) {
    try {
      cache[key] = fn();
    } catch {
      cache[key] = null;
    }
  }
  return cache[key];
};

/* ------------------------------------------------------------------ */
/* Small builders                                                      */
/* ------------------------------------------------------------------ */

/** Collects coloured boxes into one mesh. */
class Boxes {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
  }

  /** A box from its centre and size; `c` is a colour number. */
  add(cx, cy, cz, w, h, d, c) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const col = new THREE.Color(c);
    const quad = (a, b, cc, dd, n) => {
      for (const p of [a, b, cc, a, cc, dd]) {
        this.pos.push(p[0], p[1], p[2]);
        this.nor.push(n[0], n[1], n[2]);
        this.col.push(col.r, col.g, col.b);
      }
    };
    quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
    quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]);
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]);
    quad([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [0, 0, 1]);
    quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]);
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/**
 * A piece of land as stepped blocks: `height(x, z)` gives the ground in metres (null for sea), `color(x, z, y)`
 * its colour. Cells are `cell` metres across over x0..x1, z0..z1.
 */
function landGeometry({ x0, x1, z0, z1, cell = 2, height, color }) {
  const nx = Math.ceil((x1 - x0) / cell);
  const nz = Math.ceil((z1 - z0) / cell);
  const H = new Float32Array(nx * nz).fill(NaN);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const h = height(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell);
    if (h != null && Number.isFinite(h)) H[j * nx + i] = Math.round(h * 2) / 2;
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? NaN : H[j * nx + i]);
  const FLOOR = -2.5;
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  const quad = (a, b, cc, d, n, hex, shade) => {
    c.set(hex).multiplyScalar(shade);
    for (const p of [a, b, cc, a, cc, d]) {
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0], n[1], n[2]);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const h = at(i, j);
    if (Number.isNaN(h)) continue;
    const xa = x0 + i * cell, xb = xa + cell, za = z0 + j * cell, zb = za + cell;
    const hex = color(xa + cell / 2, za + cell / 2, h);
    const tone = 0.93 + 0.14 * rnd(i, j, 5);
    quad([xa, h, za], [xa, h, zb], [xb, h, zb], [xb, h, za], [0, 1, 0], hex, tone);
    const side = (nh, a, b, n) => {
      const low = Number.isNaN(nh) ? FLOOR : nh;
      if (low >= h) return;
      quad([a[0], low, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], low, b[1]], n, hex, tone * 0.8);
    };
    side(at(i + 1, j), [xb, za], [xb, zb], [1, 0, 0]);
    side(at(i - 1, j), [xa, zb], [xa, za], [-1, 0, 0]);
    side(at(i, j + 1), [xb, zb], [xa, zb], [0, 0, 1]);
    side(at(i, j - 1), [xa, za], [xb, za], [0, 0, -1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Slow rolling noise, 0..1. */
function roll2(x, z, s) {
  const xi = Math.floor(x / s), zi = Math.floor(z / s);
  const fx = x / s - xi, fz = z / s - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = rnd(xi, 3, zi), b = rnd(xi + 1, 3, zi), c = rnd(xi, 3, zi + 1), d = rnd(xi + 1, 3, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/* ------------------------------------------------------------------ */
/* The sea                                                             */
/* ------------------------------------------------------------------ */

const SWELL_GLSL = `
float swell(vec2 p, float t) {
  return ${SWELL.map((s) => `${s.a.toFixed(4)} * sin(${s.kx.toFixed(4)} * p.x + ${s.kz.toFixed(4)} * p.y + ${s.w.toFixed(4)} * t + ${s.p.toFixed(4)})`).join('\n    + ')};
}
vec2 swellSlope(vec2 p, float t) {
  vec2 g = vec2(0.0);
  ${SWELL.map((s) => `g += ${s.a.toFixed(4)} * cos(${s.kx.toFixed(4)} * p.x + ${s.kz.toFixed(4)} * p.y + ${s.w.toFixed(4)} * t + ${s.p.toFixed(4)}) * vec2(${s.kx.toFixed(4)}, ${s.kz.toFixed(4)});`).join('\n  ')}
  return g;
}`;

function seaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSea: { value: 0 },
      uSpeed: { value: 0 },
      uHull: { value: new THREE.Vector2(40, 12) },
      uDeep: { value: new THREE.Color(0x12456f) },
      uShallow: { value: new THREE.Color(0x2f8fb4) },
      uSky: { value: new THREE.Color(0xbfe0f4) },
      uFog: { value: new THREE.Color(0xbfe0f4) },
      uFogNear: { value: 34 },
      uFogFar: { value: 150 },
      uLight: { value: new THREE.Color(1, 1, 1) },
      uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSea;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec2 vSea;
      varying float vH;
      ${SWELL_GLSL}
      void main() {
        vec3 p = position;
        vSea = vec2(p.x + uSea, p.z);
        float flat_ = 1.0 - smoothstep(130.0, 250.0, length(p.xz));
        vH = swell(vSea, uTime) * flat_;
        p.y += vH;
        vLocal = p;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpeed;
      uniform vec2 uHull;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform vec3 uFog;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform vec3 uLight;
      ${SURFACE_GLSL}
      uniform vec3 uSun;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec2 vSea;
      varying float vH;
      ${SWELL_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        // Anchor the fine ripples to the swell as the boat moves.
        vec2 cell = vSea;
        float detail = 1.0 - smoothstep(18.0,90.0,distance(cameraPosition,vWorld));
        vec3 ripple = waterRipple(cell,uTime,detail);
        vec2 slope = swellSlope(cell, uTime) + ripple.yz*(.036+.107*detail);
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float facing = max(dot(n, V), 0.0);
        float lit = max(dot(n, uSun), 0.0);
        float chop = noise(cell * 0.9 + vec2(uTime * 0.35, -uTime * 0.22));
        vec3 col = mix(uDeep, uShallow, clamp(vH * 1.1 + 0.42 + (chop - 0.5) * 0.35, 0.0, 1.0) * 0.6 + lit * 0.22);
        col = mix(col, uSky, pow(clamp(1.0 - facing, 0.0, 1.0), 3.0) * 0.6);
        vec3 Hh = normalize(uSun + V);
        float glint = smoothstep(.995, .9998, dot(n,Hh));
        col += vec3(1.0,.95,.81)*glint*glint*(.12+.79*detail);
        // Whitecaps on the crests.
        float cap = smoothstep(0.36, 0.5, vH + (noise(cell * 0.55 + uTime * 0.2) - 0.5) * 0.3);
        // The ship's wake: two arms opening from the bow, and the churned water astern.
        float back = uHull.x * 0.5 - vLocal.x;
        float side = abs(vLocal.z);
        float arm = side - uHull.y * 0.22 - back * 0.3;
        float arms = (1.0 - smoothstep(0.0, 1.3 + back * 0.03, abs(arm))) * step(0.0, back) * (1.0 - smoothstep(18.0, 120.0, back));
        float astern = (1.0 - smoothstep(uHull.y * 0.3, uHull.y * 0.5 + max(0.0, back - uHull.x) * 0.05, side))
          * smoothstep(uHull.x * 0.8, uHull.x * 1.02, back) * (1.0 - smoothstep(uHull.x + 30.0, uHull.x + 150.0, back));
        float hullEdge = (1.0 - smoothstep(uHull.y * 0.48, uHull.y * 0.62, side)) * step(0.0, back) * (1.0 - step(uHull.x, back));
        float lace = 0.45 + 0.55 * noise(cell * 1.6 + vec2(-uTime * 1.4, 0.0));
        float foam = max(cap * 0.75, max(max(arms, astern) * uSpeed, hullEdge * 0.35 * uSpeed) * lace);
        col = mix(col, vec3(0.94, 0.98, 1.0), clamp(foam, 0.0, 1.0));
        col += vec3(.32,.51,.54) * ripple.x * detail * foam * .32;
        col *= uLight;
        float fog = smoothstep(uFogNear, uFogFar, distance(cameraPosition, vWorld));
        gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
      }`,
  });
}

/* ------------------------------------------------------------------ */
/* The stage                                                           */
/* ------------------------------------------------------------------ */

export class VoyageStage {
  /**
   * @param game the running game (scene, sky, world models, player, progress)
   * @param dest a key of VOYAGE_PLANS
   * @param seconds how long the crossing lasts
   */
  constructor(game, dest, seconds) {
    this.game = game;
    this.plan = planOf(dest);
    if (!this.plan) throw new Error(`no voyage plan for ${dest}`);
    this.seconds = Math.max(1, Number(seconds) || this.plan.seconds);
    this.t = 0;
    this.u = 0;
    this.owned = [];
    this.figures = [];
    this.mats = {
      solid: withSkins(toonMaterial({ vertexColors: true })),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    this.root = new THREE.Group();
    this.root.name = 'voyage-stage';
    this.root.position.set(STAGE_AT.x, STAGE_AT.y, STAGE_AT.z);

    const cutter = this.plan.vessel === 'cutter';
    this.hull = cutter ? { len: 20, beam: 6 } : { len: 40, beam: 12 };
    this.view = cutter ? 0.56 : 1;

    this.sea = new THREE.Mesh(this.own(new THREE.PlaneGeometry(520, 520, 150, 150).rotateX(-Math.PI / 2)), this.own(seaMaterial()));
    this.sea.material.uniforms.uHull.value.set(this.hull.len, this.hull.beam);
    this.sea.frustumCulled = false;
    this.root.add(this.sea);

    this.ship = new THREE.Group();
    this.root.add(this.ship);
    this.buildVessel(cutter);
    this.buildCompany(cutter);
    this.buildSpray();
    this.buildGulls();
    this.buildDolphins();

    this.from = this.buildPort(this.plan.from, -1);
    this.to = this.buildPort(this.plan.to, 1);
    this.root.add(this.from, this.to);

    this.focus = new THREE.Vector3();
    game.scene.add(this.root);
    this.place(0);
  }

  own(thing) {
    this.owned.push(thing);
    return thing;
  }

  /** A model (a list of parts) as a group of meshes in the stage's own materials. */
  model(parts, x = 0, y = 0, z = 0, rot = 0, scale = 1) {
    const g = new THREE.Group();
    if (Array.isArray(parts)) {
      for (const p of parts) {
        if (!p?.geo) continue;
        const mesh = new THREE.Mesh(p.geo, p.kind === 'solid' ? this.mats.solid : this.mats.glow);
        mesh.castShadow = p.kind === 'solid';
        mesh.receiveShadow = p.kind === 'solid';
        g.add(mesh);
      }
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    return g;
  }

  boxes(b, shadow = true) {
    const mesh = new THREE.Mesh(this.own(b.geometry()), this.mats.solid);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }

  buildVessel(cutter) {
    const jungle = this.game.world?.models?.jungle;
    if (cutter) {
      // The fleet's own cutter under sail: bow along +x, 19 m long, deck at y 1.6.
      const parts = cached('cutterSet', () => fishingCutter('blue', 'set'));
      if (parts) this.ship.add(this.model(parts));
      else this.ship.add(this.boxes(new Boxes().add(0, 0.6, 0, 18, 2, 5, 0x1f5468).add(0, 1.55, 0, 17, 0.1, 4.6, 0xc09a62).add(1.5, 7.2, 0, 0.42, 11.4, 0.42, 0x5a3b22)));
      this.deck = { hunter: [6.6, 1.62, -0.5], captain: [-2.9, 1.62, 0.4], crew: [[2.6, 1.62, 1.2]] };
      return;
    }
    const parts = first(jungle?.shipRoyal);
    if (parts) this.ship.add(this.model(parts));
    else {
      // The world's models are not built (a test, a failed load): a plain hull so the crossing still shows a ship.
      const b = new Boxes().add(0, 0.6, 0, 38, 4.4, 10, 0x1f3a5f).add(0, 2.2, 0, 34, 0.3, 9, 0xc09a62);
      for (const x of [11, 1.2, -9.6]) b.add(x, 11, 0, 0.6, 18, 0.6, 0x5a3b22).add(x + 0.5, 10, 0, 0.3, 9, 9, 0xf4efe4);
      this.ship.add(this.boxes(b));
    }
    this.deck = { hunter: [15.2, 3.62, 1.1], captain: [-16.6, 4.92, 0], crew: [[3.4, 2.32, -3.6], [-5.6, 2.32, 3.4]] };
  }

  /** The hunter on deck (their own look, armor and weapon), the captain at the helm and the hands. */
  buildCompany() {
    const game = this.game;
    const P = game.player;
    if (!P || !game.scene) return;
    // The figures stand on a deck, not on the world's ground: a world that is always dry underfoot.
    const world = Object.create(game.world || {});
    world.heightAt = () => 50;
    const g = Object.create(game);
    Object.defineProperty(g, 'world', { value: world });
    const stand = (id, name, spot, yaw, dress) => {
      try {
        const h = new RemoteHunter(g, id, name);
        h.driven = true;
        dress(h);
        game.scene.remove(h.obj);
        this.ship.add(h.obj);
        this.figures.push({ h, spot, yaw });
      } catch (err) {
        console.warn('MG voyage figure skipped', err);
      }
    };
    stand('voyage:self', 'You', this.deck.hunter, Math.PI / 2, (h) => {
      if (P.lookOpts) {
        h.look = P.lookOpts;
        h.body.lookOpts = P.lookOpts;
        h.body.armorKey = null;
      }
      h.setAppearance({ look: h.look, armor: game.progress?.armorLook?.() || {}, held: game.progress?.weaponItem?.held || 'blade', sheath: game.progress?.weaponItem?.held || null });
      h.hand?.(null, true);
    });
    stand('voyage:captain', 'Captain', this.deck.captain, Math.PI / 2, (h) => h.setAppearance({ armor: {} }));
    this.deck.crew.forEach((spot, i) => stand(`voyage:hand${i}`, 'Deckhand', spot, i ? -0.4 : Math.PI * 0.8, (h) => h.setAppearance({ armor: {} })));
  }

  buildSpray() {
    const N = 90;
    const geo = this.own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.spray = { n: N, vel: new Float32Array(N * 3), life: new Float32Array(N), next: 0, acc: 0 };
    const mat = this.own(new THREE.PointsMaterial({ color: 0xf2fbff, size: 0.42, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
    this.sprayPts = new THREE.Points(geo, mat);
    this.sprayPts.frustumCulled = false;
    for (let i = 0; i < N; i++) geo.attributes.position.setY(i, -50);
    this.root.add(this.sprayPts);
  }

  buildGulls() {
    this.gulls = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const body = this.boxes(new Boxes().add(0, 0, 0, 0.9, 0.22, 0.26, 0xf4f4f0).add(0.5, 0.02, 0, 0.22, 0.12, 0.12, 0xe6a23c), false);
      const wing = (s) => {
        const w = this.boxes(new Boxes().add(0, 0, s * 0.62, 0.42, 0.06, 1.2, 0xe8e8e4).add(0, 0, s * 1.2, 0.3, 0.06, 0.34, 0x4a4a52), false);
        const pivot = new THREE.Group();
        pivot.add(w);
        g.add(pivot);
        return pivot;
      };
      g.add(body);
      this.gulls.push({ g, l: wing(-1), r: wing(1), r0: 13 + i * 3.1, h: 15 + (i % 3) * 3.4, sp: 0.34 + 0.07 * (i % 4), ph: i * 1.7 });
      g.scale.setScalar(this.view);
      this.root.add(g);
    }
  }

  buildDolphins() {
    this.dolphins = [];
    for (let i = 0; i < 3; i++) {
      const b = new Boxes()
        .add(0, 0, 0, 2.2, 0.62, 0.6, 0x5c7f9c).add(1.3, -0.04, 0, 0.7, 0.36, 0.34, 0x6a8dab)
        .add(-1.3, 0.02, 0, 0.6, 0.3, 0.3, 0x55768f).add(-1.75, 0.02, 0, 0.3, 0.16, 1.0, 0x4d6c84)
        .add(0.1, 0.44, 0, 0.5, 0.36, 0.12, 0x4d6c84).add(0.2, -0.26, 0, 1.4, 0.14, 0.5, 0xc9d6de);
      const m = this.boxes(b, false);
      m.visible = false;
      this.root.add(m);
      this.dolphins.push({ m, ph: i * 1.1, z: 13 + i * 3.4, x: 8 - i * 5 });
    }
  }

  /* ----------------------------- the coasts ----------------------------- */

  /**
   * A port, built round its berth at the group's origin with the land on the port side (z below zero).
   * `side` is -1 for the port being left (its sights lie ahead of the berth, passed after casting off) and
   * +1 for the port being reached (its sights lie before the berth, passed coming in).
   */
  buildPort(kind, side) {
    const g = new THREE.Group();
    const A = (x) => -x * side; // "x metres back along the way the ship came in"
    const models = this.game.world?.models || {};
    const jungle = models.jungle || {};
    const land = (spec) => {
      const m = new THREE.Mesh(this.own(landGeometry(spec)), this.mats.solid);
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    // A pier of the coast's own lengths, running out to the berth: [options...], landward first, their planks at `y`.
    const pier = (key, lengths, len, y, zEnd) => {
      const parts = cached(key, () => lengths.map((o) => buildPierPiece({ len, waterline: -y, ...o })));
      parts?.forEach((p, i) => g.add(this.model(p, 0, y, zEnd - len * (lengths.length - i - 0.5), -Math.PI / 2)));
    };
    const house = (b, x, y, z, w, d, h, wall, roof) => {
      b.add(x, y + h / 2, z, w, h, d, wall);
      for (let k = 0; k < 3; k++) b.add(x, y + h + 0.35 + k * 0.7, z, w + 0.8 - k * (w / 3), 0.7, d + 0.8 - k * 0.5, roof);
      b.add(x + w * 0.2, y + 1.1, z + d / 2 + 0.03, 0.9, 1.9, 0.08, 0x3a2a1c);
    };

    if (kind === 'pirateShore') {
      const height = (x, z) => {
        const along = 1 - Math.pow(Math.min(1, Math.abs(x + 10) / 128), 3);
        const inland = -24 - z + (roll2(x, z, 26) - 0.5) * 14;
        if (inland < 0 || along <= 0) return null;
        const beach = Math.min(1.5, inland * 0.11);
        const hill = Math.max(0, inland - 26) * 0.2 * (0.6 + roll2(x + 90, z, 34));
        const h = (beach + Math.min(13, hill)) * along - (1 - along) * 1.2;
        return h < -0.4 ? null : h;
      };
      land({ x0: -150, x1: 130, z0: -150, z1: -14, height,
        color: (x, z, y) => (y < 1.6 ? (rnd(x | 0, 1, z | 0) < 0.12 ? 0xe2cf96 : 0xecdba6) : y < 5 ? 0x4f9a48 : y < 9 ? 0x3f8440 : 0x33703a) });
      // The Pirate Shore's pier, in the lengths it is built of.
      pier('piratePier', [{ bird: 1, seed: 4 }, { lamp: 1, seed: 5 }, { head: true, seed: 7 }].map((o) => ({ ...PIER_PIECE, ...o, waterline: -1.3 })), PIER_PIECE.len, 1.3, -6.5);
      // Palms on the sand and up the slope, shacks on the beach, a pirate ship at the next berth.
      const palms = [jungle.palms, jungle.palmsLean, jungle.palmsShort].filter(Boolean);
      let k = 0;
      for (let x = -140; x < 124; x += 7) for (let z = -138; z < -26; z += 8) {
        const px = x + rnd(x, 2, z) * 6, pz = z + rnd(x, 4, z) * 6;
        const h = height(px, pz);
        if (h == null || h < 0.9 || rnd(x, 6, z) < 0.42 || Math.abs(px) < 5) continue;
        const parts = nth(palms[k % Math.max(1, palms.length)], k);
        k += 1;
        if (parts) g.add(this.model(parts, px, h, pz, rnd(x, 8, z) * 6.28, 0.9 + rnd(x, 9, z) * 0.35));
        else g.add(this.boxes(new Boxes().add(px, h + 2.6, pz, 0.5, 5.2, 0.5, 0x7a5630).add(px, h + 5.6, pz, 3.6, 0.8, 3.6, 0x3f8f3f)));
      }
      const shacks = jungle.shack;
      [[-14, -34, 0.3], [11, -36, -0.2], [26, -33, 0.5]].forEach(([x, z, r], i) => {
        const parts = Array.isArray(shacks) ? shacks[i % shacks.length] : null;
        const y = height(x, z) ?? 1.2;
        if (parts) g.add(this.model(parts, x, y, z, r));
        else {
          const b = new Boxes();
          house(b, x, y, z, 5, 4, 2.6, 0x9a7446, 0x6a8a3a);
          g.add(this.boxes(b));
        }
      });
      const black = first(jungle.shipBlack);
      if (black) g.add(this.model(black, A(64), 0, -14, side > 0 ? 0 : Math.PI));
      return g;
    }

    if (kind === 'falenstine') {
      const QUAY = 2;
      const height = (x, z) => {
        const along = 1 - Math.pow(Math.min(1, Math.abs(x + A(-14)) / 150), 4);
        if (z > -7.5 || along <= 0) return null;
        const inland = -7.5 - z;
        if (inland < 30) return QUAY;
        const rise = Math.max(0, inland - 34) * 0.16 * (0.7 + 0.6 * roll2(x, z, 40));
        return (QUAY + 0.5 + Math.min(15, rise)) * (0.4 + 0.6 * along);
      };
      land({ x0: -170, x1: 170, z0: -170, z1: -6, height,
        color: (x, z, y) => (y <= QUAY + 0.01 ? (((x / 2 | 0) + (z / 2 | 0)) & 1 ? 0xb9b4a6 : 0xaaa596) : y < 6 ? 0x6fae58 : y < 12 ? 0x5f9c50 : 0x578f4a) });
      // The city wall with its towers behind the quay, and the keep on the rise.
      const wall = cached('wall24', () => buildWallPiece(24, 8));
      const tower = cached('tower', () => buildTower(3.2, 14, 'blue', true));
      const keep = cached('keep', () => buildKeep());
      const arm = cached('armE', () => buildHarborArm(true));
      for (let i = -4; i <= 4; i++) {
        const x = i * 26;
        if (wall) g.add(this.model(wall, x, QUAY, -40));
        if (tower) g.add(this.model(tower, x + 13, QUAY, -40));
      }
      if (keep) g.add(this.model(keep, A(-20), height(A(-20), -112) ?? 10, -112));
      // Houses along the quay front: cream walls, blue and red roofs.
      const b = new Boxes();
      for (let i = -6; i <= 6; i++) {
        const x = i * 13 + (rnd(i, 1, 2) - 0.5) * 3;
        if (Math.abs(x) < 6) continue;
        house(b, x, QUAY, -24 - rnd(i, 2, 3) * 5, 7 + rnd(i, 3, 4) * 3, 6, 4.2 + rnd(i, 4, 5) * 2.6, i % 3 ? 0xf0e6cc : 0xe4d6b4, i % 2 ? 0x2c5f8f : 0xa8452f);
      }
      // The coped quay with its fenders and ladders, bollards, the crane, and goods waiting for a hold.
      const edges = cached('quayEdges', () => [false, true, false].map((steps, i) => buildQuayEdge({ steps, seed: 1 + i, waterline: -QUAY, drop: QUAY + 1 })));
      if (edges) for (let i = -10; i < 10; i++) g.add(this.model(edges[(i + 12) % 3], i * 8 + 4, QUAY, -7.5));
      const bollard = cached('bollard', () => buildBollard(1));
      if (bollard) for (let x = -44; x <= 44; x += 8) g.add(this.model(bollard, x, QUAY, -8.6));
      const crane = cached('crane', () => buildHarborCrane());
      if (crane) g.add(this.model(crane, A(-16), QUAY, -9.6));
      const goods = [...(models.crate || []), ...(models.barrel || [])];
      for (let i = 0; i < 9; i++) {
        const x = -18 + i * 4.4 + rnd(i, 7, 1), z = -13 - rnd(i, 8, 2) * 3;
        const parts = goods[i % Math.max(1, goods.length)];
        if (parts) g.add(this.model(parts, x, QUAY, z, rnd(i, 9, 4) * 6, 1.1));
        else b.add(x, QUAY + 0.6, z, 1.2, 1.2, 1.2, i % 2 ? 0x9a7446 : 0x8a6238);
      }
      g.add(this.boxes(b));
      // The harbor arm and its lighthouse, passed on the way in (or out).
      if (arm) g.add(this.model(arm, A(104), 0, -34, side > 0 ? 0 : Math.PI));
      return g;
    }

    if (kind === 'windward') {
      const height = (x, z) => {
        const along = 1 - Math.pow(Math.min(1, Math.abs(x) / 120), 3);
        const inland = -20 - z + (roll2(x, z, 22) - 0.5) * 12;
        if (inland < 0 || along <= 0) return null;
        const h = (Math.min(2.2, inland * 0.16) + Math.max(0, inland - 20) * 0.26 * (0.5 + roll2(x + 40, z, 30))) * along;
        return h < 0.1 ? null : Math.min(20, h);
      };
      land({ x0: -130, x1: 130, z0: -150, z1: -12, height,
        color: (x, z, y) => (y < 1.4 ? 0x9a9a94 : y < 7 ? 0x5f9358 : y < 13 ? 0x6f7a78 : 0xe9eef2) });
      // Windward's own pier, laid in the same 6 m lengths as the village's: landward arch, two lengths, the lamp head.
      pier('windwardPier', [{ shore: true }, {}, { seed: 2 }, { head: true }], 6, 1.1, -4.5);
      const b = new Boxes();
      [[-16, -30], [-5, -34], [9, -31], [21, -35], [34, -30]].forEach(([x, z], i) => house(b, x, height(x, z) ?? 1.6, z, 6, 5, 3, i % 2 ? 0xa0784a : 0x8f6a40, 0x52727a));
      g.add(this.boxes(b));
      const pines = models.pines;
      let k = 0;
      for (let x = -120; x < 120; x += 9) for (let z = -140; z < -40; z += 9) {
        const px = x + rnd(x, 2, z) * 7, pz = z + rnd(x, 4, z) * 7;
        const h = height(px, pz);
        if (h == null || h < 2.4 || h > 13 || rnd(x, 6, z) < 0.35) continue;
        const parts = nth(pines, k++);
        if (parts) g.add(this.model(parts, px, h, pz, rnd(x, 8, z) * 6.28, 1 + rnd(x, 9, z) * 0.4));
        else g.add(this.boxes(new Boxes().add(px, h + 2.6, pz, 0.5, 5, 0.5, 0x5a3b22).add(px, h + 5, pz, 3, 4, 3, 0x2f6a44)));
      }
      g.add(this.model(cached('cutterRed', () => fishingCutter('red')), A(26), 0, -9, Math.PI));
      return g;
    }

    if (kind === 'hydra') {
      // Gidra from the sea: its one pier, blossom woods over pale sand, and the white mountain standing behind them.
      const height = (x, z) => {
        const along = 1 - Math.pow(Math.min(1, Math.abs(x) / 190), 4);
        const inland = -22 - z + (roll2(x, z, 24) - 0.5) * 16;
        if (inland < 0 || along <= 0) return null;
        const d = Math.hypot((x - A(-26)) * 0.8, z + 168) / 92;
        const peak = d < 1 ? (1 - d) ** 1.5 * 74 * (0.84 + roll2(x, z, 13) * 0.3) : 0;
        const h = (Math.min(4, inland * 0.15) + Math.max(0, inland - 30) * 0.1 * roll2(x + 50, z, 32)) * along + peak;
        return h < 0.1 ? null : h;
      };
      land({ x0: -190, x1: 190, z0: -236, z1: -12, height,
        color: (x, z, y) => {
          const r = rnd(x | 0, 1, z | 0);
          if (y < 1.5) return r < 0.14 ? 0xe6d2b4 : 0xf0dfc4;
          if (y < 15 + r * 4) return roll2(x, z, 18) > 0.52 ? 0xe2a2b8 : 0x7cb45c;
          return y < 31 + r * 7 ? 0x8d8c92 : 0xf2f6fb;
        } });
      pier('gidraPier', [{ shore: true }, {}, { seed: 2 }, { head: true }], 6, 1.1, -4.5);
      const woods = [...GIDRA_MODELS.blossoms, ...(models.pines || [])];
      let k = 0;
      for (let x = -170; x < 170; x += 9) for (let z = -120; z < -34; z += 9) {
        const px = x + rnd(x, 2, z) * 7, pz = z + rnd(x, 4, z) * 7;
        const h = height(px, pz);
        if (h == null || h < 2.2 || h > 16 || rnd(x, 6, z) < 0.36 || Math.abs(px) < 7) continue;
        const parts = nth(woods, k++);
        if (parts) g.add(this.model(parts, px, h, pz, rnd(x, 8, z) * 6.28, 1.1 + rnd(x, 9, z) * 0.6));
      }
      return g;
    }

    // The fishing grounds: open water, sea stacks, marker buoys and another boat at its nets.
    const stacks = [[A(18), -34, 7, 11], [A(-30), -52, 10, 16], [A(52), 44, 6, 8]];
    for (const [cx, cz, r, top] of stacks) {
      land({ x0: cx - r - 2, x1: cx + r + 2, z0: cz - r - 2, z1: cz + r + 2, cell: 1.5,
        height: (x, z) => {
          const d = Math.hypot(x - cx, z - cz) / r;
          return d > 1 ? null : top * (1 - d * d) * (0.7 + 0.5 * roll2(x, z, 5)) - 0.5;
        },
        color: (x, z, y) => (y > top * 0.72 ? 0x7f9a5c : y < 0.8 ? 0x3d4a52 : 0x5d6a70) });
    }
    const b = new Boxes();
    this.buoys = [];
    [[-14, 16], [10, 22], [26, -18], [-6, -22]].forEach(([x, z], i) => {
      const buoy = new Boxes().add(0, 0.4, 0, 1.1, 1.0, 1.1, i % 2 ? 0xc0392b : 0xf2f2ee).add(0, 1.3, 0, 0.16, 1.0, 0.16, 0x3a3a40).add(0, 1.9, 0, 0.5, 0.36, 0.06, 0xe6b73c);
      const m = this.boxes(buoy, false);
      m.position.set(x, 0, z);
      g.add(m);
      this.buoys.push(m);
    });
    g.add(this.boxes(b));
    g.add(this.model(cached('cutterGreen', () => fishingCutter('green')), A(-46), 0, 36, 0.5));
    return g;
  }

  /* ----------------------------- each frame ----------------------------- */

  /** Share of the crossing done, 0..1. */
  get progress() {
    return this.u;
  }

  /** Put everything where it stands at share `u` of the crossing. */
  place(u, dt = 0) {
    const plan = this.plan;
    this.u = Math.max(0, Math.min(1, u));
    const s = sailed(this.u) * plan.length;
    const speed = sailSpeed(this.u);
    const t = this.t;
    const m = hullMotion(s, t, this.hull.len, this.hull.beam);
    this.ship.position.set(0, m.heave * 0.8, 0);
    this.ship.rotation.set(m.roll + Math.sin(t * 0.7) * 0.012, 0, m.pitch);
    // The ports stay where they are on the sea; the ship's own place is the stage's middle.
    this.from.position.x = -s;
    this.to.position.x = plan.length - s;
    for (const b of this.buoys || []) b.position.y = swellAt(b.position.x + b.parent.position.x + s, b.position.z, t) * 0.8;

    const su = this.sea.material.uniforms;
    su.uTime.value = t;
    su.uSea.value = s;
    su.uSpeed.value = speed;
    const sky = this.game.sky;
    const fog = this.game.scene?.fog;
    if (fog) {
      su.uFog.value.copy(fog.color);
      su.uSky.value.copy(fog.color);
      su.uFogNear.value = fog.near;
      su.uFogFar.value = fog.far;
    }
    const night = Math.max(0, Math.min(1, Number(sky?.night) || 0));
    su.uLight.value.setRGB(1 - 0.72 * night, 1 - 0.64 * night, 1 - 0.42 * night);
    if (sky?.sun) su.uSun.value.copy(sky.sun.position).sub(sky.sun.target?.position || this.focus).normalize();
    if (!(su.uSun.value.y > 0.05)) su.uSun.value.set(0.35, 0.8, 0.3).normalize();

    for (const f of this.figures) {
      f.h.present({ x: f.spot[0], y: f.spot[1], z: f.spot[2], yaw: f.yaw, move: 0, anim: 0, hp: 20 });
      try {
        f.h.update(Math.max(dt, 1e-3));
      } catch (err) {
        if (!f.warned) console.warn('MG voyage figure update', err);
        f.warned = true;
      }
    }

    // Gulls wheel over the masts; more of them near land.
    const nearLand = Math.max(0, 1 - s / 150, 1 - (plan.length - s) / 150);
    this.gulls.forEach((b, i) => {
      b.g.visible = i < 2 || nearLand > 0.15;
      const a = t * b.sp + b.ph;
      const r = b.r0 * this.view + Math.sin(a * 0.6) * 3;
      b.g.position.set(Math.cos(a) * r - 4, b.h * this.view + Math.sin(a * 1.3) * 1.6, Math.sin(a) * r);
      b.g.rotation.y = -a - Math.PI / 2;
      const flap = Math.sin(t * 6 + b.ph) * 0.55;
      b.l.rotation.x = flap;
      b.r.rotation.x = -flap;
    });

    // Dolphins run with the bow over open sea.
    const open = this.u > 0.3 && this.u < 0.7 && this.plan.vessel !== 'cutter';
    for (const d of this.dolphins) {
      const c = ((t * 0.42 + d.ph) % 1.6) / 1.6;
      const up = Math.sin(Math.min(1, c * 2.2) * Math.PI);
      d.m.visible = open && c < 0.46;
      d.m.position.set(d.x + c * 9, up * 2.3 - 0.7 + swellAt(s + d.x, d.z, t), d.z);
      d.m.rotation.z = Math.cos(Math.min(1, c * 2.2) * Math.PI) * 0.9;
    }

    this.spout(dt, speed, m.heave);
  }

  /** Spray thrown up where the bow meets the swell. */
  spout(dt, speed, heave) {
    const sp = this.spray;
    const pos = this.sprayPts.geometry.attributes.position;
    const bowX = this.hull.len * 0.46;
    sp.acc += dt * speed * 70;
    while (sp.acc >= 1) {
      sp.acc -= 1;
      const i = sp.next;
      sp.next = (sp.next + 1) % sp.n;
      const side = rnd(i, sp.next, Math.floor(this.t * 60)) < 0.5 ? -1 : 1;
      pos.setXYZ(i, bowX - rnd(i, 1, this.t * 31 | 0) * 4, heave + 0.3, side * (0.6 + rnd(i, 2, this.t * 17 | 0) * this.hull.beam * 0.2));
      sp.vel[i * 3] = -3 - rnd(i, 3, this.t * 13 | 0) * 5;
      sp.vel[i * 3 + 1] = 2.2 + rnd(i, 4, this.t * 11 | 0) * 3.2 * speed;
      sp.vel[i * 3 + 2] = side * (1.5 + rnd(i, 5, this.t * 7 | 0) * 3);
      sp.life[i] = 0.9;
    }
    for (let i = 0; i < sp.n; i++) {
      if (sp.life[i] <= 0) continue;
      sp.life[i] -= dt;
      sp.vel[i * 3 + 1] -= 9 * dt;
      const y = pos.getY(i) + sp.vel[i * 3 + 1] * dt;
      if (sp.life[i] <= 0 || y < -0.4) {
        pos.setY(i, -50);
        sp.life[i] = 0;
        continue;
      }
      pos.setXYZ(i, pos.getX(i) + sp.vel[i * 3] * dt, y, pos.getZ(i) + sp.vel[i * 3 + 2] * dt);
    }
    pos.needsUpdate = true;
  }

  /** Advance by a frame and stand the camera. `u` is the share of the crossing done (0..1). */
  frame(dt, camera, u) {
    this.t += dt;
    this.place(u ?? this.u, dt);
    if (!camera) return;
    const shot = cameraShot(this.u);
    const az = shot.az * DEG, el = shot.el * DEG;
    const dist = shot.dist * this.view;
    const o = this.root.position;
    this.focus.set(o.x + shot.lead * this.view, o.y + shot.up * this.view + this.ship.position.y, o.z);
    const cx = this.focus.x + Math.cos(el) * Math.cos(az) * dist;
    const cz = this.focus.z + Math.cos(el) * Math.sin(az) * dist;
    const floor = o.y + swellAt(cx - o.x + sailed(this.u) * this.plan.length, cz - o.z, this.t) + 1.8;
    camera.position.set(cx, Math.max(floor, this.focus.y + Math.sin(el) * dist), cz);
    camera.lookAt(this.focus);
    // The sky, its sun and its shadows follow what the game is looking at.
    this.game.cam?.look?.copy?.(this.focus);
  }

  dispose() {
    this.game.scene?.remove(this.root);
    for (const f of this.figures) {
      this.ship.remove(f.h.obj);
      try {
        f.h.dispose();
      } catch { /* a figure that never finished building */ }
    }
    this.figures = [];
    for (const o of this.owned) o.dispose?.();
    this.owned = [];
    this.mats.solid.dispose();
    this.mats.glow.dispose();
  }
}

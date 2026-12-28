import * as THREE from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { LOOMDEEP } from '../data/greatKits.js';
import { SKOL, skolathForm } from './skolathForm.js';
import { hangForm } from './formRig.js';
import { after } from './adrift.js';
import { clamp, glance, lerp, poseAt, ramp, smooth, soon } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * Skolath, the Hundredfold: how its pieces (src/entities/skolathForm.js) are put down, and how he goes. Nobody has seen all of him at once, and nor
 * does this: he is a line from his head back to a hole in the floor, and as many rings are strung on that as there is room for. When
 * he goes away from the hole more of him comes out of it; when he comes back it goes in again. Each foot is put down where the ring it is on has
 * got to, and stays there until that has gone by. His blows are the shared area boss's (src/entities/areaBossAI.js), told here
 * as poses in time:
 *
 *   mandiblesnap   up and back, and wide open; and shut, where you were
 *   coilcrush      he runs once round you, and goes on, and there is less and less room
 *   trample        he stamps where he is; then down the line with every leg he has
 *   legstorm       he is under the floor as well: it comes up all round, and all the feet on it come down
 *   venomarc       it can be seen coming, all the way up out of the hole; and out, five ways
 *
 * Badly enough hurt he comes up on either side as well, and goes down again, and does not stop. Left alone he puts a feeler through his
 * fangs, or counts his legs; or goes down one hole and out of the other after his own tail, or meets it. Struck down, the front of him is dead some
 * time before the rest hears of it. Then his other end comes to see what has happened.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, abs, floor, hypot, atan2, sqrt } = Math;
const { pitch: L, high: H } = SKOL;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const Z = new THREE.Vector3(0, 0, 1);
const fract = (v) => v - floor(v);

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

/** The most there can be of him at one time; and of what he brings with him. */
export const RINGS = 128;
export const HOLES = 6;
const BEADS = 15;
export const DROPS = 60;
export const POOLS = 25;
const STONES = 60;

const many = (root, geo, mat, n, box) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (How big he is does not depend on how much of him there is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(...(box?.[0] || [-0.2, 0.6, -0.2])), new THREE.Vector3(...(box?.[1] || [0.2, 0.8, 0.2])));
  o.userData.sharedGeo = true;
  o.castShadow = mat.isMeshToonMaterial === true;
  o.count = 0;
  root.add(o);
  return o;
};

export function buildSkolath() {
  const form = skolathForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  /** A light of its own, for what is under `g`. */
  const lit = (g, own = fire.clone()) => { g.traverse((o) => { if (o.isMesh && o.material === fire) o.material = own; }); return own; };
  const root = new THREE.Group();
  const order = (g) => { g.rotation.order = 'YXZ'; return g; };
  const head = order(joint(root, [0, 30, 6], 'head'));
  const eyes = lit(head);
  const jaws = [1, -1].map((side) => ({ g: order(joint(head, [SKOL.jaw[0] * side, SKOL.jaw[1], SKOL.jaw[2]], side > 0 ? 'jawL' : 'jawR')), side }));
  const wet = lit(jaws[0].g);
  lit(jaws[1].g, wet);
  const { geos } = form;
  const body = [-1.2, 0.3, -5];
  const rings = ['ringA', 'ringB'].map((k) => many(root, geos[k].solid, mat, RINGS / 2, [body, [1.8, 1.9, 1.7]]));
  const seams = ['ringA', 'ringB'].map((k) => { const o = many(root, geos[k].glow, fire, RINGS / 2); o.setColorAt(0, _c.setRGB(1, 1, 1)); return o; });
  const thighs = many(root, geos.thigh.solid, mat, RINGS * 2);
  const shins = many(root, geos.shin.solid, mat, RINGS * 2);
  const end = order(joint(root, [0, 12, -40], 'end'));
  const rear = lit(end);
  const prongs = [1, -1].map((side) => ({ g: order(joint(end, [SKOL.prong[0] * side, SKOL.prong[1], SKOL.prong[2]], side > 0 ? 'prongL' : 'prongR')), side }));
  const beads = many(root, geos.bead.solid, mat, BEADS * 2);
  const holes = many(root, geos.hole.solid, mat, HOLES, [[-1, 0, -1], [1, 0.5, 1]]);
  const pits = many(root, geos.pit.glow, fire, HOLES);
  const stones = many(root, geos.stone.solid, mat, STONES);
  const drops = many(root, geos.drop.glow, fire, DROPS);
  const pools = many(root, geos.splash.glow, fire, POOLS);
  end.visible = false;
  const model = {
    root, body: rings[0], head, mat, fire, tris: form.tris,
    parts: {
      body: rings[0], head, eyes, jaws, wet, rings, seams, thighs, shins, end, rear, prongs, beads, holes, pits, stones, drops, pools,
      strikers: jaws.map((j) => ({ node: j.g, kind: 'blade' })),
      bust: head,
    },
  };
  // As he is seen where nothing moves him.
  poseSkolath({ model, obj: root, t: 0, phase: 0, state: 'chase', x: 0, z: 0, yaw: 0, hp: 1, maxHp: 1, still: true }, 1, { t: 0 });
  return model;
}

/* ------------------------------------------------------------ a line to be strung on ------------------------------------------------------------ */

/** A line in the room he is in, in his own units, from his head backward: points, and how far along it each is. */
class Line {
  constructor() { this.p = []; this.n = 0; }
  clear() { this.n = 0; return this; }
  add(x, y, z) {
    const q = this.p[this.n] || (this.p[this.n] = { x: 0, y: 0, z: 0, u: 0 });
    const b = this.n ? this.p[this.n - 1] : null;
    const far = b ? hypot(x - b.x, y - b.y, z - b.z) : 0;
    if (b && far < 1e-4) return this;
    q.x = x; q.y = y; q.z = z; q.u = b ? b.u + far : 0;
    this.n++;
    return this;
  }
  get long() { return this.n ? this.p[this.n - 1].u : 0; }
  /** Where it is `u` along it, into `out`; before it begins and after it ends it goes straight on. */
  at(u, out) {
    const { p, n } = this;
    let [a, b] = [0, n - 1];
    while (b - a > 1) { const c = (a + b) >> 1; if (p[c].u <= u) a = c; else b = c; }
    const [A, B] = [p[a], p[b]];
    const k = (u - A.u) / (B.u - A.u || 1);
    out.x = A.x + (B.x - A.x) * k; out.y = A.y + (B.y - A.y) * k; out.z = A.z + (B.z - A.z) * k;
    return out;
  }
}
/** A point of a curve through its two ends, by the two ways it is drawn. */
const bez = (a, b, c, d, t) => { const s = 1 - t; return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d; };

/** How high the middle of him is `e` along from the middle of a hole: up out of it, and over the edge, and down. */
const climbs = (e) => H + 8.5 * Math.exp(-(((e - 17) / 8) ** 2)) - 24 * (1 - smooth(clamp(e / 12, 0, 1)));

/**
 * The whole of him that shows: from his neck, held up by `S`, to the floor behind him, and along that to the hole at (hx, hz). It does not go
 * straight there; it goes the way he went the last time.
 */
function lies(line, S, hx, hz) {
  line.clear();
  const [ct, st] = [cos(S.turn), sin(S.turn)];
  const [cn, sn] = [cos(S.nod), sin(S.nod)];
  const N = [S.side, S.up, S.fwd];
  const lift = clamp((S.up - H) / 20, 0, 1.4);
  const A = [0, H, S.back];
  // (Nose down is up behind it.)
  const k1 = 5 + 9 * lift;
  const P = [N[0] - st * cn * k1, N[1] + sn * k1, N[2] - ct * cn * k1];
  const k2 = max(4, 0.42 * (S.fwd - S.back)) + 6 * lift;
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    line.add(bez(N[0], P[0], A[0], A[0], t), max(S.low, bez(N[1], P[1], A[1], A[1], t)), bez(N[2], P[2], A[2] + k2, A[2], t));
  }
  const far = hypot(hx - A[0], hz - A[2]);
  const pull = clamp(far * 0.8, 46, 110);
  // From wherever it is it is come at from the side that he is on.
  const [dx, dz] = far > 1 ? [(hx - A[0]) / far, (hz - A[2]) / far] : [0, -1];
  const M = 64;
  const pts = lies.pts || (lies.pts = Array.from({ length: M + 1 }, () => [0, 0, 0]));
  let long = 0;
  for (let i = 0; i <= M; i++) {
    const t = i / M;
    pts[i][0] = bez(A[0], A[0], hx - dx * pull * 0.4, hx, t);
    pts[i][1] = bez(A[2], A[2] - pull * 0.5, hz - dz * pull * 0.4, hz, t);
    if (i) long += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    pts[i][2] = long;
  }
  for (let i = 1; i <= M; i++) {
    const [x, z, l] = pts[i];
    const e = long - l;
    const b = pts[min(M, i + 1)];
    const a = pts[i - 1];
    const n = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = S.sway * sin(e * 0.072 + 0.6) * ramp(0, 60, l) * ramp(16, 44, e);
    line.add(x - ((b[1] - a[1]) / n) * off, climbs(e) + S.wave * sin(e * 0.12 - S.beat) * ramp(20, 50, e) * ramp(0, 20, l), z + ((b[0] - a[0]) / n) * off);
  }
  line.add(hx, climbs(0) - 12, hz);
  return line;
}

/* ------------------------------------------------------------ the rings, and what they go on ------------------------------------------------------------ */

const P0 = { x: 0, y: 0, z: 0 };
const P1 = { x: 0, y: 0, z: 0 };
const P2 = { x: 0, y: 0, z: 0 };
const T = new THREE.Vector3();
const Xa = new THREE.Vector3();
const Ya = new THREE.Vector3();
const A1 = new THREE.Vector3();
const B1 = new THREE.Vector3();
const hip = new THREE.Vector3();
const foot = new THREE.Vector3();
const knee = new THREE.Vector3();
const pole = new THREE.Vector3();
const dir = new THREE.Vector3();
const spot = { x: 0, y: 0, z: 0 };
const aside = { x: 0, y: 0, z: 0 };

/** One bone of a leg from `a` toward `b`, bent up along `up`, `big` as big. */
function bone(o, i, a, b, up, big) {
  A1.subVectors(b, a).normalize();
  B1.crossVectors(A1, up).normalize();
  _v.crossVectors(B1, A1);
  _m.makeBasis(A1, _v, B1);
  _m.scale(_s.setScalar(big));
  _m.setPosition(a.x * U, a.y * U, a.z * U);
  o.setMatrixAt(i, _m);
}

/** STRIDE: how far a ring goes by between one step of a leg and the next; DOWN how much of that the foot is on the floor. */
export const STRIDE = 17;
export const DOWN = 0.62;

/** Puts `b` at the height `y`, `l` from `a`, the way that it was (or straight out). */
function flatten(a, b, l, y, side) {
  let [x, z] = [b.x - a.x, b.z - a.z];
  let d = hypot(x, z);
  if (d < 0.5) { [x, z] = [Xa.x * side, Xa.z * side]; d = hypot(x, z) || 1; }
  const high = clamp(y - a.y, -l * 0.96, l * 0.96);
  const k = sqrt(l * l - high * high) / d;
  b.set(a.x + x * k, a.y + high, a.z + z * k);
}

/**
 * Puts down one ring and its two legs. `P` its middle, T the way it goes, Xa its left; `id` which of him it is and `e` how far along the floor it
 * has got, which is what its feet go by. `how`: { big, curl 0 to 1 (dead), fling, glow [r, g, b], beat, drum }.
 */
function put(m, W, P, id, e, how) {
  const { rings, seams, thighs, shins } = m.model.parts;
  const kind = ((id % 2) + 2) % 2;
  if (W.n[kind] >= RINGS / 2) return;
  const big = how.big;
  Ya.crossVectors(T, Xa);
  // Where he is only half out there is only half a ring.
  let [y, thin] = [P.y, 1];
  const sunk = 3.4 * big + 4 * (1 - abs(T.y));
  if (y < sunk && how.goes) { thin = clamp((y + 6) / (sunk + 6), 0, 1); y = sunk; }
  if (thin < 0.06) return;
  // And whichever way he is bent he does not go through the floor, but where there is a hole in it.
  if (how.goes && e > 9) y = max(y, ramp(9, 20, e) * (7.7 * abs(Ya.y) + 11 * abs(Xa.y) + (T.y > 0 ? 8.8 : 5.4) * abs(T.y) * thin) * big);
  const i = W.n[kind]++;
  _m.makeBasis(Xa, Ya, T);
  _m.scale(_s.set(big, big, big * thin));
  _m.setPosition(P.x * U, y * U, P.z * U);
  rings[kind].setMatrixAt(i, _m);
  seams[kind].setMatrixAt(i, _m);
  seams[kind].setColorAt(i, _c.setRGB(...how.glow));
  if (thin < 0.9 || how.bare) return;
  // Its legs.
  const onFloor = ramp(21, 14, y / big) * ramp(0.3, 0.75, Ya.y) * (how.goes ? 1 : ramp(3, 11, y / big));
  const flat = hypot(T.x, T.z) || 1;
  const [fx, fz] = [T.x / flat, T.z / flat];
  for (const side of [1, -1]) {
    const k = W.legs;
    if (k >= RINGS * 2) return;
    W.legs++;
    hip.set(P.x, y, P.z).addScaledVector(Xa, side * SKOL.hip[0] * big).addScaledVector(Ya, SKOL.hip[1] * big).addScaledVector(T, SKOL.hip[2] * big);
    // Down, and it stays where it is while he goes by; and up, and on.
    const step = e / STRIDE - id * 0.3 + (side > 0 ? 0 : 0.5);
    const f = fract(step);
    const go = f < DOWN ? 0 : (f - DOWN) / (1 - DOWN);
    let lift = 5.4 * sin(go * PI) * how.steps;
    lift += how.drum ? 6 * how.drum * max(0, sin(how.beat * 13 + id * 1.9 + side)) : 0;
    lift += how.count ? 18 * how.count(id) : 0;
    const out = SKOL.foot * big * (1 - 0.5 * how.curl);
    // In the air it feels for something.
    const w = how.beat * 3.1 + id * 0.9 + side * 0.7;
    const reach = 15.5 + 1.6 * sin(w) + 2.5 * how.fling;
    foot.set(P.x, y, P.z).addScaledVector(Xa, side * lerp(reach, 5.5, how.curl) * big).addScaledVector(Ya, lerp(-10.5 + 9 * how.fling + 1.6 * sin(w * 0.8), -8.4, how.curl) * big).addScaledVector(T, (3.4 + 2.4 * cos(w) + 3 * how.fling * sin(how.beat * 23 + id * 2)) * big * (1 - how.curl));
    if (onFloor > 0) {
      let [gx, gz] = [P.x + side * fz * out + fx, P.z - side * fx * out + fz];
      if (how.path) {
        // Where along the way that he goes this foot was put down; and where it will be next.
        const mid = e + (0.5 * DOWN - f) * STRIDE;
        how.path(mid, side * out, spot);
        [gx, gz] = [spot.x, spot.z];
        if (go) { how.path(mid + STRIDE, side * out, spot); gx = lerp(gx, spot.x, smooth(go)); gz = lerp(gz, spot.z, smooth(go)); }
      }
      foot.x = lerp(foot.x, gx, onFloor);
      foot.y = lerp(foot.y, 0.25 + lift, onFloor);
      foot.z = lerp(foot.z, gz, onFloor);
    }
    if (how.goes) foot.y = max(foot.y, 0.25);
    const [a, b] = [SKOL.thigh * big, SKOL.shin * big];
    dir.subVectors(foot, hip);
    const d = clamp(dir.length(), abs(a - b) + 0.5, (a + b) * 0.985);
    dir.normalize();
    pole.copy(Ya).multiplyScalar(lerp(1, 0.4, how.curl)).addScaledVector(Xa, side * lerp(0.5, 1, how.curl));
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    knee.copy(hip).addScaledVector(dir, a * c).addScaledVector(pole, a * sqrt(1 - c * c));
    // A knee that would go through the floor lies on it, as far out as the leg is long; and so does the foot.
    if (how.goes && knee.y < 2.8 * big) { flatten(hip, knee, a, 2.8 * big, side); flatten(knee, foot, b, max(foot.y, 0.4), side); }
    bone(thighs, k, hip, knee, pole, big);
    bone(shins, k, knee, foot, pole, big);
  }
}

/** Which way a ring lies: along the line, and level with the floor as far as that lets it. Xa goes on from ring to ring. */
function turnTo(ax, ay, az) {
  T.set(ax, ay, az).normalize();
  Xa.addScaledVector(T, -Xa.dot(T));
  if (Xa.lengthSq() < 1e-4) Xa.set(T.z, 0, -T.x);
  Xa.normalize();
  const flat = hypot(T.x, T.z);
  if (flat > 0.05) {
    A1.set(T.z / flat, 0, -T.x / flat);
    if (A1.dot(Xa) > -0.2) Xa.lerp(A1, flat * flat * 0.8);
    Xa.addScaledVector(T, -Xa.dot(T)).normalize();
  }
}
/** Strings rings on `at(u, out)`, from `u0` for `n` of them. `first` which of him that is, `ends` how far the line goes, for his feet to go by. */
function strings(m, W, at, u0, n, first, ends, how) {
  const step = L * how.big;
  // The place `out` to the left of him where he is `e` along.
  how.path = (e, out, to) => {
    at(ends - e - 5, to);
    at(ends - e + 5, aside);
    const [ax, az] = [to.x - aside.x, to.z - aside.z];
    const k = out / (hypot(ax, az) || 1);
    at(ends - e, to);
    to.x += az * k;
    to.z -= ax * k;
  };
  for (let i = 0; i < n; i++) {
    const u = u0 + i * step;
    at(u - 1.6, P1);
    at(u + 1.6, P2);
    // The first of them that lies along the floor has its back up.
    if (!i) { const [ax, az] = [P1.x - P2.x, P1.z - P2.z]; if (hypot(ax, az) > 1.6) Xa.set(az, 0, -ax).normalize(); }
    turnTo(P1.x - P2.x, P1.y - P2.y, P1.z - P2.z);
    at(u, P0);
    how.each?.(i, u, P0);
    put(m, W, P0, first + i, ends - u, how);
  }
  how.path = null;
}

/* ------------------------------------------------------------ what he does ------------------------------------------------------------ */

/** Up, and looking at you. (`back`: where he comes down on the floor behind that.) */
const REST = { up: 34, fwd: 5, side: 0, nod: 0.06, turn: 0, back: -17, low: 8, sway: 6, wave: 0, beat: 0, jaw: 0, fling: 0, tilt: 0 };
/** What the poses add to that; and `bile` how far what he means to spit has come up him, `spill` how much of it is out. */
const ACTS = {
  mandiblesnap: [
    [-0.55, {}],
    [-0.3, { up: 8, fwd: -13, back: -4, nod: -0.3, jaw: 0.8, fling: 0.7 }],
    [-0.1, { up: 10, fwd: -15, back: -5, nod: -0.38, jaw: 1.25, fling: 1 }],
    [-0.03, { up: -6, fwd: 14, back: 4, nod: 0.3, jaw: 1.3, fling: 0.4 }],
    [0.02, { up: -18.5, fwd: 30, back: 10, nod: 0.1, jaw: -0.42 }],
    [0.2, { up: -18, fwd: 30, back: 10, nod: 0.12, jaw: -0.42, shake: 1 }],
    [0.4, { up: -12, fwd: 18, back: 6, nod: 0.1, jaw: -0.1 }],
    [0.85, {}],
  ],
  coilcrush: [
    [-0.55, {}],
    [-0.42, { up: -16, fwd: 6, jaw: 0.4 }],
    [-0.34, { up: -17, fwd: 8, jaw: 0.4 }],
    [0.4, { up: -17, fwd: 8, jaw: 0.6 }],
    [1.15, {}],
  ],
  trample: [
    [-0.55, {}],
    [-0.36, { up: -9, fwd: -8, back: -4, nod: 0.14, drum: 1, jaw: 0.3 }],
    [-0.06, { up: -12, fwd: -11, back: -6, nod: 0.2, drum: 1, jaw: 0.6 }],
    [0.06, { up: -17, fwd: 14, back: 6, nod: 0.02, jaw: 0.9, wave: 2.6, sway: -4 }],
    [0.6, { up: -17, fwd: 14, back: 6, nod: 0.02, jaw: 0.7, wave: 2.6, sway: -4 }],
    [0.74, { up: -4, fwd: 4, nod: -0.1, jaw: 0.2 }],
    [1.1, {}],
  ],
  legstorm: [
    [-0.55, {}],
    [-0.36, { up: 5, fwd: -6, nod: -0.1, fling: 0.8, shut: 0.4 }],
    [-0.1, { up: 14, fwd: -7, back: -2, nod: -0.24, fling: 1.4, jaw: 0.7, shut: 1 }],
    [0.02, { up: -12, fwd: 8, back: 3, nod: 0.3, jaw: 0.2, storm: 1, shake: 1 }],
    [0.16, { up: -4, fwd: 4, nod: 0.1, storm: 1, fling: 0.6 }],
    [0.28, { up: -13, fwd: 8, back: 3, nod: 0.3, storm: 1, shake: 1 }],
    [0.6, { up: -8, fwd: 4, nod: 0.1, storm: 1 }],
    [0.95, {}],
  ],
  venomarc: [
    [-0.55, {}],
    [-0.34, { up: 3, fwd: -7, nod: -0.16, jaw: 0.2, bile: 0.35 }],
    [-0.1, { up: 10, fwd: -14, back: -4, nod: -0.5, jaw: 0.8, bile: 0.95, fling: 0.7 }],
    [0.02, { up: -4, fwd: 9, back: 2, nod: 0.2, jaw: 1.2, bile: 1.05, spill: 1, fling: 0.3 }],
    [0.45, { up: -5, fwd: 9, back: 2, nod: 0.24, jaw: 1.15, bile: 1.4, spill: 1 }],
    [0.62, { up: -3, fwd: 4, jaw: 0.4, bile: 2 }],
    [1, { bile: 2 }],
  ],
};

/* The ways that he waits. */
export const EVERY = 13;
const [FEELS, COUNTS, PACES, MEETS] = [1, 2, 3, 4];

/* ------------------------------------------------------------ the holes ------------------------------------------------------------ */

const HALL = LOOMDEEP.rooms.find((r) => r.id === 'tangle');
/** The middle of the Hundred Ways; and where the holes are from there, in metres: the one that he comes out of, the ones either side, the one before him. */
export const MIDDLE = [LOOMDEEP.ox + HALL.x, LOOMDEEP.oz + HALL.z];
export const WAYS = [[0, -11.4], [-10.6, -8.6], [-9.4, 1.6], [10.6, -8.6], [9.4, 1.6]];
/** The point (x, z) of the world, from him, in his own units: into `out`. */
function toMine(m, big, x, z, out) {
  const [dx, dz, a] = [x - m.obj.position.x, z - m.obj.position.z, m.obj.rotation.y];
  out[0] = (dx * cos(a) - dz * sin(a)) / (U * big);
  out[1] = (dx * sin(a) + dz * cos(a)) / (U * big);
  return out;
}

/** One of the ways: how far it is open (0 to 1). */
function opens(m, W, x, z, by, turn = 0) {
  if (by < 0.01 || W.open >= HOLES) return;
  const { holes, pits } = m.model.parts;
  _m.makeRotationY(turn);
  _m.scale(_s.set(by, by, by));
  _m.setPosition(x * U, 0, z * U);
  holes.setMatrixAt(W.open, _m);
  pits.setMatrixAt(W.open, _m);
  W.open++;
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

const main = new Line();
const round = new Line();
const over = new Line();
const VIOLET = [0.46, 0.13, 0.66];
const BILE = [0.76, 0.95, 0.16];

/** His pose this frame. `act` the blow he is about, `s` seconds from its landing, `wind` how long he winds up; `rage` whether it is every leg at once. */
export function poseSkolath(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false, skills = null }) {
  const { root, parts: p } = m.model;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const B = (m.skol ||= { does: 0, calm: calm ? 1 : 0, P: {}, S: { ...REST }, on: {}, rage: rage ? 1 : 0, whole: true, seen: 0, now: 0, hole: null });
  const big = m.obj?.scale.x || 1;
  // World 1's clock, if that is what drives him (src/entities/monsterDice.js clockPhase): he sways alike for whoever looks.
  B.now = m.lookPhase == null ? B.now + dt : t + (m.phase || 0);
  const { now, S } = B;
  root.rotation.y = 0;
  // He does not lean into a turn: there is too much of him on the floor.
  if (m.obj) m.obj.rotation.z = 0;

  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered himself for it: he comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0 });
  let whole = 1;
  if (keys && !B.whole) {
    B.seen += dt;
    whole = ramp(0, 0.4, B.seen);
    for (const k in P) P[k] *= whole;
  }
  B.s = keys ? s : null;
  const v = (k) => P[k] || 0;

  /* What he does while he waits. */
  const G = glance(m, t + 5, EVERY);
  const moved = B.x == null ? 0 : hypot(m.x - B.x, m.z - B.z);
  Object.assign(B, { x: m.x, z: m.z });
  B.v = (B.v || 0) + (min(9, moved / max(dt, 1e-3)) - (B.v || 0)) * soon(dt, 9);
  const pace = ramp(0.12, 1, B.v);
  let habit = 0;
  if (calm && !m.still) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.02, 0.08, G.into) * (1 - ramp(0.9, 0.97, G.into)) * (1 - pace) : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 14);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [feels, counts, paces, meets] = [FEELS, COUNTS, PACES, MEETS].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.6 : 6);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  const wake = 1 - B.calm;
  const breath = sin(now * (1.2 + 1.2 * wake));

  /* How he holds himself. */
  const yawing = clamp(m.yawRate || 0, -3, 3);
  const swung = after(B.on, 'bend', clamp(-yawing * 0.3, -0.7, 0.7), 26, 7, dt);
  const swaying = sin(now * 0.8) * 0.6 + sin(now * 2.1 + 1) * 0.25;
  const run = pace * (keys ? 0 : 1);
  const G1 = B.T || (B.T = {});
  G1.up = REST.up - 11 * B.calm - 9 * run + v('up') + 0.7 * breath + 6 * hk;
  G1.fwd = REST.fwd + 3 * B.calm + 7 * run + v('fwd') - 8 * hk;
  G1.side = (keys ? 0.4 : 1) * 3.4 * swaying * (1 - run) - 10 * swung;
  G1.back = REST.back + 3 * run + v('back');
  G1.nod = REST.nod + v('nod') + 0.04 * breath + 0.12 * B.calm - 0.3 * hk;
  G1.turn = (calm ? G.yaw * 0.5 * (1 - max(feels, counts, meets)) : clamp(look, -0.8, 0.8)) * (keys ? 0.4 : 1) + 0.5 * swung;
  G1.tilt = (calm ? G.tilt * 0.2 : 0.06 * swaying) + 0.3 * hk;
  // He counts his legs: he has to look back at them. Or it is his other end that he looks at.
  const back = counts * ramp(0.06, 0.14, G.into) * (1 - ramp(0.86, 0.94, G.into));
  const shaken = counts * ramp(0.5, 0.52, G.into) * (1 - ramp(0.55, 0.57, G.into));
  const sees = meets * ramp(0.2, 0.3, G.into) * (1 - ramp(0.84, 0.92, G.into));
  const snaps = meets * ramp(MEET.bites - 0.02, MEET.bites + 0.004, G.into) * (1 - ramp(MEET.bites + 0.02, MEET.bites + 0.1, G.into));
  const starts = meets * ramp(MEET.shy, MEET.shy + 0.01, G.into) * (1 - ramp(MEET.bites - 0.02, MEET.bites, G.into));
  G1.turn += 1.25 * back - 0.5 * back * ramp(0.7, 0, (B.tells || 0) / 120) + 0.34 * shaken * sin(now * 13) + 0.62 * sees;
  G1.up += 9 * back + 5 * sees + 6 * starts - 14 * snaps - 4 * feels;
  G1.fwd += -3 * back - 12 * starts + 19 * snaps - 2 * feels;
  G1.side += 5 * back + 12 * snaps;
  G1.nod += 0.1 * back + 0.16 * snaps - 0.16 * starts + 0.16 * feels;
  G1.tilt += 0.24 * feels + 0.2 * sees * sin(now * 1.1);
  G1.jaw = 0.9 * starts - 0.4 * snaps - 0.3 * feels + v('jaw') + 0.5 * hk + (keys ? 0 : 0.22 * wake * max(0, sin(now * 1.7)) ** 6 + 0.1 * wake);
  G1.fling = v('fling') + 0.6 * hk;
  G1.sway = REST.sway + v('sway');
  G1.wave = v('wave') + 1.2 * run;
  G1.shut = v('shut');
  G1.low = REST.low;
  G1.beat = 0;
  const quick = soon(dt, keys ? 34 : 9);
  for (const k in G1) S[k] = m.still ? G1[k] : S[k] == null ? G1[k] : S[k] + (G1[k] - S[k]) * quick;
  const D = Object.assign(B.D ||= {}, S);
  D.beat = now * 9;
  const shake = v('shake') * sin(now * 70) * 0.5;
  D.up += shake;
  D.side += shake * 0.7;

  /* Where he comes out of the floor. */
  const [hx, hz] = homes(m, B, big, dt);
  const W = B.W || (B.W = { n: [0, 0], legs: 0, open: 0 });
  Object.assign(W, { n: [0, 0], legs: 0, open: 0 });

  const line = lies(main, D, hx, hz);
  const how = B.how || (B.how = {});
  Object.assign(how, { big: 1, curl: 0, fling: D.fling, glow: [0, 0, 0], beat: now, drum: v('drum'), steps: 1, goes: true, bare: false, count: null });
  how.each = (i, u) => shines(how, D, B, u, line.long, v('bile'), now);
  if (counts > 0.02) how.count = counting(B, G.into, counts, line.long);

  /* The front of him; and as much more of him as there is. */
  _e.set(D.nod, D.turn, D.tilt, 'YXZ');
  p.head.position.set(D.side * U, D.up * U, D.fwd * U);
  p.head.quaternion.setFromEuler(_e);
  p.head.visible = true;
  p.end.visible = false;
  Xa.set(cos(D.turn), 0, -sin(D.turn));
  opens(m, W, hx, hz, 1);
  const inM = 1 / (U * big);
  const last = lasting(B, keys ? act : null, s, wind, whole, dt);
  if (last.act === 'coilcrush') coils(m, W, line, D, how, last);
  else if (goesBy(B, paces, G.into, dt)) chases(m, B, W, line, D, how);
  else strings(m, W, (u, out) => line.at(u, out), 3.2, Math.ceil(line.long / L) + 1, 0, line.long, how);
  if (last.act === 'legstorm') storms(m, W, how, { ...last, hx, hz, inM });
  how.each = null;
  how.count = null;
  B.open = (B.open ?? (calm && !m.still ? 1 : 0)) + ((calm && !m.still ? 1 : 0) - (B.open ?? 0)) * soon(dt, 2.4);
  hoops(m, B, W, how, big, now, max(B.open, B.rage));

  B.met = m.still ? 0 : (B.met || 0) + (meets - (B.met || 0)) * soon(dt, 5);
  const met = B.met > 0.01 ? meeting(m, B, W, how, G.into, B.met, now) : null;
  jawing(m, D);
  feelers(m, B, dt, D, { now, feels, into: G.into, met });
  spits(m, act === 'venomarc' && keys ? s : null, whole, skills?.venomarc, inM);
  breaks(m, keys ? act : null, s, whole, inM);
  p.eyes.color.setScalar(0.92 + 0.1 * breath + 0.5 * B.rage + 0.4 * v('bile') * (v('bile') < 1.5 ? 1 : 0));
  p.wet.color.setScalar(0.8 + 0.9 * min(1, v('bile')) * (v('bile') < 1.5 ? 1 : 0));
  finish(m, W);
}

/** So much of him is on his way that he cannot stop halfway: what he had begun, if he is put off it, is played out. */
function lasting(B, act, s, wind, whole, dt) {
  const O = (B.last ||= { act: null, s: 0, wind, whole });
  if (act) return Object.assign(O, { act, s, wind, whole });
  if (O.act) {
    O.s = max(O.s, O.act === 'legstorm' ? STORM.down[0] : COIL.lets[0]) + dt;
    if (!(O.s < (O.act === 'legstorm' ? STORM.down[1] : O.act === 'coilcrush' ? COIL.back[1] : 0)) || O.whole < 0.5) O.act = null;
  }
  return O;
}

/** What is lit in a ring `u` back from his head: the seam of it, and more where he is angry; and what is on its way up. */
function shines(how, D, B, u, long, bile, now) {
  const dim = 0.5 + 0.2 * sin(now * 2 - u * 0.05) + 0.9 * B.rage * (0.6 + 0.4 * sin(now * 7 - u * 0.12)) + 1.4 * (D.shut || 0);
  const at = bile ? long * (1 - min(1, bile)) : 1e4;
  const g = bile && bile < 1.9 ? Math.exp(-(((u - at) / 16) ** 2)) + 0.5 * ramp(at, at + 20, u) * (1 - ramp(1.05, 1.5, bile)) : 0;
  for (let k = 0; k < 3; k++) how.glow[k] = VIOLET[k] * dim * (1 - min(1, g)) + BILE[k] * min(1.1, g);
}

/** Where his hole is, in his own units. In the Hundred Ways it is always the same one; elsewhere it is behind where he was first seen. */
function homes(m, B, big, dt) {
  const [x, z] = [m.obj.position.x, m.obj.position.z];
  if (m.still) return [6, -64];
  const inHall = hypot(x - MIDDLE[0], z - MIDDLE[1]) < 40;
  const from = inHall ? MIDDLE : m.home ? [m.home.x, m.home.z] : B.from || (B.from = [x, z]);
  const to = [from[0] + WAYS[0][0], from[1] + WAYS[0][1]];
  // He is not made to be led out of there; but if he is, he has another.
  const far = hypot(x - to[0], z - to[1]);
  if (far > 44) { to[0] = x + ((to[0] - x) / far) * 44; to[1] = z + ((to[1] - z) / far) * 44; }
  B.middle = from;
  return toMine(m, big, to[0], to[1], B.at || (B.at = [0, 0]));
}

/* ------------------------------------------------------------ more of him ------------------------------------------------------------ */

/** Turns a piece of him to lie along T, with Xa to its left, at `P`. */
function lay(g, P, k = 1) {
  Ya.crossVectors(T, Xa);
  _q.setFromRotationMatrix(_m.makeBasis(Xa, Ya, T));
  g.quaternion.slerp(_q, k);
  g.position.lerp(_v.set(P.x * U, P.y * U, P.z * U), k);
}

/** How wide he goes round, and how tight he ends, in his own units; how far round he runs; how many times round that is, drawn in; and when he lets go, and is back. */
export const COIL = { wide: 52, tight: 21, turns: 2.5, round: 2, from: 0.6, lets: [0.4, 0.62], back: [0.46, 1.1] };
/** He runs out and round you; then there is less and less room. */
function coils(m, W, line, D, how, { s, wind, whole }) {
  const { head } = m.model.parts;
  const { wide, tight, turns, from } = COIL;
  const arc = COIL.round * TAU * tight;
  const lets = 1 - ramp(...COIL.lets, s);
  const goes = ramp(-from * wind, -0.07, s) * (1 - ramp(...COIL.back, s)) * whole;
  const shuts = ramp(-0.1, 0.12, s) * lets;
  // Where he runs: out from where he stands, bearing round, and round.
  over.clear();
  for (let i = 0; i <= 70; i++) {
    const a = (i / 70) * turns * PI;
    const out = min(1, a / (0.5 * PI));
    const r = wide * 2 * smooth(out * 0.5);
    over.add(sin(a) * r + D.side * (1 - out), lerp(D.up, H, smooth(out)), cos(a) * r + D.fwd * (1 - out));
  }
  const at = over.long * goes;
  // And where that has got to when it is drawn in: round on itself, and up.
  const R = lerp(wide, tight, shuts) + 0.7 * shuts * sin(s * 16) * ramp(0.1, 0.2, s) * (1 - ramp(0.4, 0.5, s));
  const nose = turns * PI + PI * shuts;
  const drawn = ramp(-0.14, -0.02, s) * lets * whole;
  if (drawn > 0) {
    round.clear();
    const M = 72;
    let [ex, ey, ez, ea] = [0, 0, 0, 0];
    for (let i = 0; i <= M; i++) {
      const d = (i / M) * arc;
      const layer = (arc - d) / (TAU * R);
      const up = layer < 0.75 ? 0 : layer < 1 ? smooth((layer - 0.75) / 0.25) : layer;
      const r = R * (1 - 0.1 * up * shuts);
      ea = nose - d / R;
      [ex, ey, ez] = [sin(ea) * r, H + 12.6 * up * shuts + 7 * shuts * ramp(26, 0, d), cos(ea) * r];
      round.add(ex, ey, ez);
    }
    // And from there back to where the rest of him lies.
    const k = 26;
    line.at(66, P0);
    line.at(69, P1);
    const n = hypot(P0.x - P1.x, P0.z - P1.z) || 1;
    const [bx, bz] = [P0.x + ((P0.x - P1.x) / n) * k, P0.z + ((P0.z - P1.z) / n) * k];
    for (let i = 1; i <= 16; i++) { const t = i / 16; round.add(bez(ex, ex - cos(ea) * k, bx, P0.x, t), lerp(ey, P0.y, smooth(t)), bez(ez, ez + sin(ea) * k, bz, P0.z, t)); }
    for (let u = 70; u < line.long; u += 6) { line.at(u, P0); round.add(P0.x, P0.y, P0.z); }
    line.at(line.long + 8, P0);
    round.add(P0.x, P0.y, P0.z);
  }
  const place = (u, out) => {
    if (at - u >= 0) over.at(at - u, out); else line.at(u - at, out);
    if (drawn > 0) { round.at(u, P2x); mix(out, P2x, drawn); }
    return out;
  };
  const long = lerp(at + line.long, round.long, drawn);
  how.curl = 0.3 * shuts;
  strings(m, W, place, 3.2, Math.ceil(long / L) + 1, 0, at + line.long + shuts * 60, how);
  how.curl = 0;
  // His head goes first.
  place(0, P0);
  place(5, P2);
  Xa.set(cos(D.turn), 0, -sin(D.turn));
  turnTo(P0.x - P2.x, P0.y - P2.y, P0.z - P2.z);
  place(0, P0);
  lay(head, P0, ramp(0, 0.06, goes));
}
const P2x = { x: 0, y: 0, z: 0 };
const mix = (a, b, k) => { a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k; a.z += (b.z - a.z) * k; };

/** The ring that he comes up in all round: how far out the middle of it is, how much bigger he is there; and when it is up. */
export const STORM = { mid: (GREAT_BOSSES.skolath.skills.legstorm.r0 + GREAT_BOSSES.skolath.skills.legstorm.r) / 2, big: 1.35, up: [-0.2, 0.02], down: [0.6, 0.86] };
function storms(m, W, how, { s, whole, hx, hz, inM }) {
  const { big, up, down } = STORM;
  const r = STORM.mid * inM;
  const n = floor((TAU * r) / (L * big));
  const gate = atan2(hx, hz);
  const Q = monsterDice(m, 'storm');
  if (s < up[0] || s > down[1]) return;
  how.big = big;
  how.goes = false;
  const turn = s * 0.5;
  for (let i = 0; i < n; i++) {
    const late = Q() * 0.08;
    const a = (i / n) * TAU + turn;
    const high = ramp(up[0] + late, up[1] - 0.03 + late * 0.4, s) * (1 - ramp(down[0] + late, down[1] - 0.06 + late * 0.7, s)) * whole;
    const y = lerp(-26, H * big + 1.4 * sin(i * 1.7), high);
    // (Not where he comes in himself.)
    if (y < -13 || abs(((a - gate + 3 * PI) % TAU) - PI) < 0.17) continue;
    P0.x = sin(a) * r; P0.y = y; P0.z = cos(a) * r;
    Xa.set(sin(a), 0, cos(a));
    turnTo(-cos(a), 0.16 * sin(i * 1.7 + 1), sin(a));
    how.glow[0] = 0.8; how.glow[1] = 0.4; how.glow[2] = 1.5;
    how.fling = 1.6 * (1 - ramp(-0.05, 0.02, s)) + 1.1 * (1 - high);
    how.drum = ramp(0.04, 0.1, s) * (1 - ramp(0.4, 0.55, s)) * 1.2;
    put(m, W, P0, i, i * 5.1, how);
  }
  how.big = 1;
  how.goes = true;
  how.drum = 0;
  how.fling = 0;
}

/** Up out of one of the ways beside him and down into the next, and there is no end to it. */
function hoops(m, B, W, how, big, now, open) {
  how.steps = 1;
  how.fling = 0.25;
  for (const side of [0, 1]) {
    const k = side ? B.rage : open;
    if (k < 0.02) continue;
    const [a, b] = [WAYS[1 + side * 2], WAYS[2 + side * 2]].map(([x, z], i) => toMine(m, big, B.middle[0] + x, B.middle[1] + z, (B.ends ||= [[0, 0], [0, 0]])[i]));
    // He is in no hurry until he is.
    const run = now * (B.rage > 0.5 ? 74 : 13) + side * 3;
    over.clear();
    const M = 26;
    for (let i = 0; i <= M; i++) {
      const f = (i / M) * PI;
      const c = 0.5 - 0.5 * cos(f);
      over.add(lerp(b[0], a[0], c), -16 + (16 + 33 + 3 * side) * k * sin(f) ** 0.8, lerp(b[1], a[1], c));
    }
    const first = floor(run / L);
    const off = run - first * L;
    const n = Math.ceil(over.long / L);
    for (let i = 0; i < 3; i++) how.glow[i] = VIOLET[i] * (0.6 + 1.2 * B.rage);
    Xa.set(b[1] - a[1], 0, a[0] - b[0]);
    strings(m, W, (u, out) => over.at(u, out), off, n, -first + 4000, 0, how);
    opens(m, W, a[0], a[1], ramp(0, 0.4, k), 1 + side);
    opens(m, W, b[0], b[1], ramp(0, 0.4, k), 2.6 + side);
  }
}

/* ------------------------------------------------------------ what he does while he waits ------------------------------------------------------------ */

/** Along from the hole to his head, a leg at a time: how high the legs of the ring `id` are. Then he does it again, to be sure. */
export const TELLS = [0.12, 0.5, 0.56, 0.86];
function counting(B, into, by, long) {
  const again = into > TELLS[2] - 0.02;
  const [a, b] = again ? [TELLS[2], TELLS[3]] : [TELLS[0], TELLS[1]];
  const at = long * (1 - clamp((into - a) / (b - a), 0, 1.06));
  B.tells = at;
  return (id) => by * Math.exp(-(((id * L - at) / 5) ** 2));
}

/** How much of him there is, when he goes by; and how far behind his other end he is. */
export const LOOP = { all: 336, gap: 104, hole: 47, from: 0.1, to: 0.88 };
/** How much of him has gone by. If he is called away he goes the rest of the way, or back, whichever is less, and quickly. */
function goesBy(B, by, into, dt) {
  const { all, gap, from, to } = LOOP;
  const end = all + gap;
  const at = clamp((into - from) / (to - from), 0, 1);
  if (by > 0.5) B.gone = end * at * at * (3 - 2 * at);
  else if (B.gone > 0) B.gone += (B.gone > end / 2 ? 460 : -460) * dt;
  if (!(B.gone > 0 && B.gone < end)) B.gone = 0;
  return B.gone > 0;
}
/** Down one hole and out of the other, after his own tail. */
function chases(m, B, W, line, D, how) {
  const { head, end, prongs } = m.model.parts;
  const { all, gap, hole } = LOOP;
  over.clear();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    over.add(D.side * (1 - t), bez(D.up, D.up + 14, 40, -16, t), bez(D.fwd, D.fwd + 17, hole + 1, hole, t));
  }
  const gone = B.gone;
  const place = (u, out) => (gone - u >= 0 ? over.at(gone - u, out) : line.at(u - gone, out));
  const first = max(0, Math.ceil((gone - over.long - 3.2) / L));
  const last = min(floor(all / L), Math.ceil((gone + line.long) / L) + 1);
  strings(m, W, place, 3.2 + first * L, last - first, first, gone + line.long, how);
  opens(m, W, 0, hole, ramp(0, 24, gone) * ramp(all + gap, all + gap - 12, gone), 0.7);
  const put1 = (g, u, at1) => {
    at1(u, P0);
    at1(u + 5, P2);
    turnTo(P0.x - P2.x, P0.y - P2.y, P0.z - P2.z);
    at1(u, P0);
    lay(g, P0);
    return P0.y > 2;
  };
  // The end of him; and then the beginning.
  const u = 3.2 + last * L;
  if (last * L >= all - L && gone + line.long > u) {
    Xa.set(1, 0, 0);
    end.visible = put1(end, u + 1, place);
    trails(m, prongs, 0.1);
  }
  const again = gone - all - gap;
  if (gone > 1e-3 && again < 0) {
    if (gone < over.long) { put1(head, 0, place); }
    else {
      head.visible = -again < line.long - 3;
      if (head.visible) {
        const behind = (v, out) => line.at(v - again, out);
        Xa.set(1, 0, 0);
        put1(head, 0, behind);
        strings(m, W, behind, 3.2, Math.ceil((line.long + again) / L) + 1, 0, line.long + again, how);
        if (-again < 20) blendTo(head, D, ramp(20, 2, -again));
      }
    }
  }
}
function blendTo(head, D, k) {
  _q.setFromEuler(_e.set(D.nod, D.turn, D.tilt, 'YXZ'));
  head.quaternion.slerp(_q, k);
}
/** The pair on his last ring, that he has never walked on. */
function trails(m, prongs, open, now = 0, flat = 0) {
  for (const { g, side } of prongs) g.rotation.set(-0.1 + 0.3 * flat + 0.12 * sin(now * 3 + side), side * (open + 0.1 * sin(now * 2.3 + side * 1.4)), 0);
}

/** His other end, up out of a hole at (x, z), with the very tip of it at `tip`: strung from the hole to there. */
function tailing(m, W, how, x, z, tip, open, now) {
  const { end, prongs } = m.model.parts;
  over.clear();
  // Straight up, if it is over the hole; and up and over, if it is not.
  const high = max(tip.y + 12, 26);
  const k = ramp(6, 26, hypot(tip.x - x, tip.z - z));
  const [c1, c2] = [lerp(lerp(-16, tip.y, 0.33), high, k), lerp(lerp(-16, tip.y, 0.66), lerp(high * 1.12, tip.y + 1, tip.flat || 0), k)];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    over.add(bez(x, x, lerp(x, tip.x, 0.55), tip.x, t), bez(-16, c1, c2, tip.y, t), bez(z, z, lerp(z, tip.z, 0.55), tip.z, t));
  }
  const n = Math.ceil(over.long / L);
  // It has its back to the hall, and what it walks on toward him.
  const far = hypot(x, z - 18) || 1;
  const back = () => Xa.set((z - 18) / far, 0, -x / far);
  back();
  over.at(over.long - 4, P1);
  over.at(over.long, P2);
  turnTo(P1.x - P2.x, P1.y - P2.y, P1.z - P2.z);
  P2.y = max(P2.y, 0);
  lay(end, P2);
  end.visible = over.long > 24;
  trails(m, prongs, open, now, tip.flat || 0);
  back();
  const from = (over.long - 8) % L;
  strings(m, W, (u, out) => over.at(u, out), from, max(0, floor((over.long - 8) / L) + 1), 7000 - n, 0, how);
}
/** It comes up beside him, and they look at each other. */
export const MEET = { hole: [31, 40], up: [0.12, 0.26], shy: 0.56, bites: 0.61, gone: [0.575, 0.625] };
function meeting(m, B, W, how, into, by, now) {
  const [x, z] = MEET.hole;
  const up = ramp(...MEET.up, into) * (1 - ramp(...MEET.gone, into)) * by;
  opens(m, W, x, z, ramp(0, 0.24, by) * (1 - ramp(0.9, 0.96, into)), 0.3);
  const near = ramp(0.3, 0.42, into) * (1 - ramp(MEET.shy, MEET.shy + 0.02, into));
  const tip = B.tip || (B.tip = { x: 0, y: 0, z: 0 });
  tip.x = lerp(30, 24, near) + 2.4 * sin(now * 1.3);
  tip.y = lerp(-20, lerp(34, 27, near) + 2 * sin(now * 1.9), up);
  tip.z = lerp(38, 32, near) + 1.6 * cos(now * 1.1);
  for (let i = 0; i < 3; i++) how.glow[i] = VIOLET[i] * 0.8;
  how.fling = 0.4;
  if (up > 0.02) tailing(m, W, how, x, z, tip, 0.25 + 0.3 * near * (0.5 + 0.5 * sin(now * 5)), now);
  return { near: near * by * by, up };
}

/* ------------------------------------------------------------ what comes out of him ------------------------------------------------------------ */

/** The five lines: how long it is on its way, how long it lies there; and how far down the line each of the pools is. */
export const SPILL = { out: [-0.02, 0.42], flies: 0.26, lies: [0.95, 1.35], at: [0.17, 0.36, 0.56, 0.75, 0.92] };
function spits(m, s, whole, skill, inM) {
  const { drops, pools, head } = m.model.parts;
  pools.visible = drops.visible = false;
  if (s == null || !skill || whole < 0.5 || s < SPILL.out[0] || s > SPILL.lies[1]) return;
  const { arms, spread, w, l } = skill;
  const lines = Array.from({ length: arms }, (_, k) => (k - (arms - 1) / 2) * spread);
  head.updateMatrix();
  F0.set(0, -4.6, 16).multiplyScalar(U).applyMatrix4(head.matrix).divideScalar(U);
  const reach = l * inM;
  // As wide as the line, and the last of them ends where that does.
  const r = (w / 2) * inM;
  let n = 0;
  lines.forEach((a, k) => SPILL.at.forEach((f, i) => {
    const t0 = SPILL.flies * (0.3 + 0.8 * f) + 0.02;
    const big = ramp(t0, t0 + 0.12, s) * (1 - ramp(...SPILL.lies, s + 0.1 * f));
    if (big < 0.02) return;
    const d = min(f * reach, reach - r);
    _q.setFromAxisAngle(_v.set(0, 1, 0), i * 2.4 + k);
    pools.setMatrixAt(n++, _m.compose(_s.set(sin(a) * d * U, (0.1 + 0.05 * i) * U, cos(a) * d * U), _q, _v.set(big * (r / 12.6), 0.6 + 0.4 * big, big * (r / 12.6))));
  }));
  pools.count = n;
  pools.visible = n > 0;
  pools.instanceMatrix.needsUpdate = true;
  const R = monsterDice(m, 'spit');
  n = 0;
  for (let i = 0; i < DROPS; i++) {
    const a = lines[i % arms];
    const [r1, r2, r3] = [R(), R(), R()];
    const t0 = lerp(SPILL.out[0], SPILL.out[1] - SPILL.flies, floor(i / arms) / (DROPS / arms));
    const f = (s - t0) / SPILL.flies;
    if (f <= 0 || f >= 1) continue;
    const d = reach * (0.3 + 0.64 * r1);
    const [x, z] = [sin(a) * d + (r2 - 0.5) * r * 0.9, cos(a) * d];
    const top = 9 + 8 * r3;
    _s.set(lerp(F0.x, x, f), lerp(F0.y, 0.6, f) + top * 4 * f * (1 - f), lerp(F0.z, z, f));
    dir.set(x - F0.x, 0.6 - F0.y + top * 4 * (1 - 2 * f), z - F0.z).normalize();
    _q.setFromUnitVectors(Z, dir);
    const k = (0.8 + 0.8 * r2) * ramp(0, 0.1, f);
    _s.y = max(_s.y, 3.4 * k * abs(dir.y) + 1.4 * k);
    drops.setMatrixAt(n++, _m.compose(_s.multiplyScalar(U), _q, _v.set(k, k, k * 1.5)));
  }
  drops.count = n;
  drops.visible = n > 0;
  drops.instanceMatrix.needsUpdate = true;
}

/** The floor, where he comes through it, or bites it: what of it is in the air. */
const BREAKS = { mandiblesnap: { at: 0, r: [0, 16], n: 26 }, legstorm: { at: -0.1, r: [46, 90], n: STONES } };
function breaks(m, act, s, whole, inM) {
  const { stones: o } = m.model.parts;
  const b = BREAKS[act];
  o.visible = false;
  if (!b || s == null || whole < 0.5 || s < b.at || s > b.at + 1.1) return;
  const R = monsterDice(m, 'stones');
  let n = 0;
  for (let i = 0; i < b.n; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const u = s - b.at - (act === 'legstorm' ? 0.1 * r4 : 0);
    const flies = 0.45 + 0.4 * r2;
    if (u <= 0 || u >= flies) continue;
    const a = r1 * TAU;
    const d = lerp(b.r[0], b.r[1], r3) + (6 + 14 * r4) * u;
    const mid = act === 'mandiblesnap' ? 6.4 * inM : 0;
    const k = (0.6 + 1.3 * r3 * r3) * (1 - ramp(0.75, 1, u / flies));
    const y = max(2.6 * k, (14 + 26 * r2) * 4 * (u / flies) * (1 - u / flies));
    _q.setFromEuler(_e.set(u * 9 * r2, r1 * 6, u * 11 * (r4 - 0.5), 'YXZ'));
    o.setMatrixAt(n++, _m.compose(_s.set(sin(a) * d * U, y * U, (cos(a) * d + mid) * U), _q, _v.set(k, k, k)));
  }
  o.count = n;
  o.visible = n > 0;
  o.instanceMatrix.needsUpdate = true;
}


function jawing(m, D) {
  for (const { g, side } of m.model.parts.jaws) g.rotation.set(0.05, side * (0.12 + 0.62 * D.jaw), side * 0.08);
}

/* ------------------------------------------------------------ his feelers ------------------------------------------------------------ */

const F0 = new THREE.Vector3();
const F1 = new THREE.Vector3();
const F2 = new THREE.Vector3();
function feelers(m, B, dt, D, { now, feels = 0, into = 0, met = null, limp = 0 }) {
  const { beads, head } = m.model.parts;
  head.updateMatrix();
  const mine = (v) => v.multiplyScalar(U).applyMatrix4(head.matrix).divideScalar(U);
  let n = 0;
  for (const side of [1, -1]) {
    const w = now * 2.3 + side * 1.3;
    const live = 1 - limp;
    mine(F0.set(SKOL.brow[0] * side, SKOL.brow[1], SKOL.brow[2]));
    mine(F1.set(side * (9 + 2 * sin(w) * live), 14 - 10 * limp + 2 * cos(w * 0.8) * live, 19));
    mine(F2.set(side * (23 + 5 * sin(w * 0.7) * live), 15 - 18 * limp + 6 * sin(w) * live, 20 + 6 * cos(w * 0.6) * live));
    if (feels > 0.01 && side < 0) {
      // One of them, through his fangs, from the root to the tip.
      const f = 0.36 + 0.5 * ramp(0.14, 0.84, into);
      A1.set(0, -4.4, 15.6);
      mine(A1);
      B1.set(-5 - 3 * f, lerp(-19, -7, f), lerp(24, 18, f));
      mine(B1);
      F2.lerp(B1, feels);
      const c = 1 - f;
      B1.copy(A1).addScaledVector(F0, -c * c).addScaledVector(F2, -f * f).divideScalar(2 * c * f);
      F1.lerp(B1, feels);
    }
    if (met?.near > 0.01 && side > 0) {
      F2.lerp(B1.set(B.tip.x, B.tip.y + 1.4 * sin(now * 6), B.tip.z), met.near);
      F1.lerp(B1.copy(F0).lerp(F2, 0.5).setY(max(F0.y, F2.y) + 7), met.near);
    }
    // (It is only so long.)
    const long = F2.distanceTo(F0);
    if (long > 36) F2.sub(F0).multiplyScalar(36 / long).add(F0);
    const tip = (B.on[`f${side}`] ||= F2.clone());
    tip.lerp(F2, m.still ? 1 : soon(dt, 14));
    for (let i = 0; i < BEADS && head.visible; i++) {
      const t = i / (BEADS - 1);
      const c = 1 - t;
      _v.set(0, 0, 0).addScaledVector(F0, c * c).addScaledVector(F1, 2 * c * t).addScaledVector(tip, t * t);
      dir.copy(F1).sub(F0).multiplyScalar(c).addScaledVector(tip, t).addScaledVector(F1, -t).normalize();
      _v.y = max(_v.y, 1.6);
      beads.setMatrixAt(n++, _m.compose(_v.multiplyScalar(U), _q.setFromUnitVectors(Z, dir), _s.set(1.15 - 0.6 * t, 1.15 - 0.6 * t, 1)));
    }
  }
  beads.count = n;
  beads.visible = n > 0;
  beads.instanceMatrix.needsUpdate = true;
}

/** So many of each there are, this frame. */
function finish(m, W) {
  const { rings, seams, thighs, shins, holes, pits } = m.model.parts;
  const set = (o, n) => { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; };
  for (const k of [0, 1]) { set(rings[k], W.n[k]); set(seams[k], W.n[k]); }
  set(thighs, W.legs);
  set(shins, W.legs);
  set(holes, W.open);
  set(pits, W.open);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** He cries; he falls; it goes back along him; his other end comes up, and finds him; and lies down. In seconds. */
export const DONE = { cries: 0.5, falls: [0.42, 0.95], hears: [1, 2.7], comes: [2.2, 3], finds: [3, 3.5], lies: [3.75, 4.35], out: 4.6, gone: 5.3, hole: [54, 33] };

/** His end, `u` seconds in. */
function settles(m, dt, u, side) {
  const B = m.skol;
  const p = m.model.parts;
  const big = m.obj.scale.x || 1;
  const { S, W, how } = B;
  B.now += dt;
  if (!B.D0) {
    B.D0 = { ...S };
    // From here on nothing that he had begun goes on.
    p.pools.visible = p.drops.visible = p.stones.visible = false;
  }
  const { D0, now } = B;
  const cries = ramp(0, 0.16, u) * (1 - ramp(DONE.cries, DONE.falls[1] - 0.1, u));
  const falls = ramp(DONE.falls[0], DONE.falls[1], u) ** 1.6;
  const dead1 = ramp(0.9, 1.4, u);
  const D = B.D;
  D.up = lerp(D0.up + 16 * cries, 9.4 + 1.1 * sin(PI * ramp(DONE.falls[1], DONE.falls[1] + 0.26, u)), falls);
  D.fwd = lerp(D0.fwd - 9 * cries, 19, falls);
  D.side = lerp(D0.side + 2 * cries * sin(u * 31), side * 7, falls);
  D.nod = lerp(D0.nod - 0.6 * cries, 0.02, falls);
  D.turn = lerp(D0.turn + 0.16 * cries * sin(u * 26), side * 0.34, falls);
  D.tilt = lerp(D0.tilt, -side * 0.24, falls);
  D.jaw = lerp(D0.jaw, 1.3, cries) * (1 - falls) + 0.34 * falls;
  D.fling = max(0, cries * 1.3);
  D.back = lerp(D0.back, REST.back + 8, falls);
  D.sway = REST.sway + 5 * falls;
  D.wave = 0;
  D.low = REST.low;
  const [hx, hz] = homes(m, B, big, dt);
  Object.assign(W, { n: [0, 0], legs: 0, open: 0 });
  const line = lies(main, D, hx, hz);
  _e.set(D.nod, D.turn, D.tilt, 'YXZ');
  p.head.position.set(D.side * U, D.up * U, D.fwd * U);
  p.head.quaternion.setFromEuler(_e);
  p.head.visible = true;
  p.end.visible = false;
  // It goes back along him; and as it comes to each of them, that is the end of that one.
  const heard = lerp(-10, line.long + 40, ramp(...DONE.hears, u));
  Object.assign(how, { big: 1, curl: 0, fling: D.fling, beat: now, drum: 0, steps: 1, goes: true, bare: false, count: null });
  how.each = (i, v) => {
    const gone = ramp(v - 6, v + 26, heard);
    how.curl = 0.86 * gone;
    how.drum = 1.5 * ramp(v - 20, v - 4, heard) * (1 - gone);
    const lit = (1 - gone) * (0.9 + 1.5 * how.drum);
    for (let k = 0; k < 3; k++) how.glow[k] = VIOLET[k] * lit;
    P0.y -= 2.4 * gone * (P0.y > 9 && P0.y < 14 ? 1 : 0);
  };
  Xa.set(cos(D.turn), 0, -sin(D.turn));
  strings(m, W, (v, out) => line.at(v, out), 3.2, Math.ceil(line.long / L) + 1, 0, line.long, how);
  opens(m, W, hx, hz, 1);
  how.each = null;
  how.curl = how.drum = 0;
  // Then his other end. It has not been told.
  const [tx, tz] = [side * DONE.hole[0], DONE.hole[1]];
  const comes = ramp(...DONE.comes, u);
  const finds = ramp(...DONE.finds, u);
  const lay1 = ramp(...DONE.lies, u);
  const out = ramp(DONE.out - 0.3, DONE.out + 0.3, u);
  opens(m, W, tx, tz, ramp(DONE.comes[0] - 0.4, DONE.comes[0] + 0.1, u), 0.4);
  if (comes > 0) {
    const tip = B.tip || (B.tip = { x: 0, y: 0, z: 0 });
    const feels = sin(now * 5) * finds * (1 - lay1);
    tip.x = lerp(lerp(side * 50, side * 27, finds), side * 23, lay1) + 1.6 * sin(now * 1.7) * (1 - lay1);
    tip.y = lerp(lerp(-20, 38, comes), 26.5, finds) + 1.6 * feels;
    tip.y = lerp(tip.y, 9.4, lay1) + 3 * sin(PI * lay1);
    tip.z = lerp(lerp(31, 27, finds), 24, lay1) + 1.4 * feels * (1 - lay1);
    tip.flat = lay1;
    how.fling = 0.5 * (1 - finds);
    how.curl = 0.5 * lay1;
    for (let k = 0; k < 3; k++) how.glow[k] = VIOLET[k] * 1.2 * (1 - out);
    tailing(m, W, how, tx, tz, tip, lerp(0.7, 0.1, finds) + 0.12 * feels, now * (1 - lay1));
    tip.flat = 0;
    how.curl = 0;
  }
  for (const { g, side: w } of p.jaws) g.rotation.set(0.05, w * (0.12 + 0.62 * D.jaw), w * 0.08);
  feelers(m, B, dt, D, { now, limp: dead1 });
  p.eyes.color.setScalar(lerp(1.3, 0.1, dead1));
  p.wet.color.setScalar(lerp(1.2, 0.25, dead1));
  p.rear.color.setScalar(1.1 * (1 - 0.86 * out));
  finish(m, W);
  return { cried: u > 0.05, fell: u >= DONE.falls[1] - 0.06, told: ramp(...DONE.hears, u), up: u >= DONE.comes[0], found: finds > 0.9, down: lay1 > 0.9, out: u >= DONE.out };
}

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export const skolathPose = (skills) => (p, { dt, t, ctx, atk, s, windS, enraged }, m) => {
  poseSkolath(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged, skills });
  return { level: true };
};

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  if (!m.skol) poseSkolath(m, dt, { t: 0 });
  const side = c.side || 1;
  const { cried, fell, told, up, found, down, out } = settles(m, dt, c.u, side);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('cried', cried, () => { sfx(g, 340, 0.9, 'sawtooth', 0.08, -220); sfx(g, 90, 0.8, 'sawtooth', 0.08, -30); g.shake(0.4); });
  once('fell', fell, () => { g.fx.dust(m.x + sin(m.yaw) * 0.9 * scale, m.y, m.z + cos(m.yaw) * 0.9 * scale, 16, 3.4, pal.dust); g.shake(0.6); sfx(g, 70, 0.6, 'triangle', 0.18, -30); });
  for (let i = 1; i <= 8; i++) once(`legs${i}`, told >= i / 8.5, () => sfx(g, 520 - i * 30, 0.07, 'square', 0.025, -160));
  once('otherEnd', up, () => { const [x, z] = there(m, side * DONE.hole[0], DONE.hole[1], scale); g.fx.dust(x, m.y, z, 12, 3, pal.dust); g.shake(0.3); sfx(g, 60, 0.7, 'triangle', 0.13, 20); });
  once('found', found, () => sfx(g, 210, 0.5, 'sine', 0.07, 40));
  once('lies', down, () => { sfx(g, 180, 1.4, 'sine', 0.08, -110); g.shake(0.2); });
  once('bossFell', out, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 7, life: 1, color: 0x8a5cd0, thick: 0.12 }); });
  if (cried && !fell) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'cry', 26)) {
        const [x, z] = there(m, (R() - 0.5) * 16, 16, scale);
        g.fx.emit(x, m.y + (1.6 + R() * 0.7) * scale, z, (R() - 0.5) * 4, 1 + 3 * R(), (R() - 0.5) * 4, pal.glow[floor(R() * 3)], 0.14, 0.6, -10);
      }
    });
  }
}
/** Where in the world a place (x, z) before him is. */
function there(m, x, z, scale) {
  const [c, s] = [cos(m.yaw), sin(m.yaw)];
  return [m.x + (x * c + z * s) * U * scale, m.z + (z * c - x * s) * U * scale];
}

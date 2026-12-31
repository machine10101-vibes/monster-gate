import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { clamp, ease, glance, lerp, ramp, smooth, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { hangForm } from '../formRig.js';
import { along } from './fighterBody.js';
import { LINK, NAZRETH, NAZRETH_U as U, nazrethForm } from './nazrethForm.js';

/**
 * Nazreth, the Viper Queen: how her pieces (src/entities/grand/nazrethForm.js) hang together, and how she goes. She has one length, and it is always the same: some of
 * it stands up under her, bent like an S, and the rest lies on the floor. Standing she is wound round herself; going anywhere she unwinds from the front, and is drawn
 * out behind in waves, each of which stays where it is on the floor while she goes through it, as snakes do. All of her links are strung along that anew in every frame.
 *
 *   crescents    both moons crossed before her, and three cuts: out, out, and in
 *   viperhug     up as high as she will go with her coils thrown open round whoever is there; and they are drawn shut
 *   venomrain    her head goes back, and she spits at the roof, and it comes down
 *   tailscythe   down behind her arms, her tail out along the floor; and the whole of her goes round
 *   serpentdart  wound tight and leaning away; and she is where you were, straight as a spear
 *
 * Left alone she dances to something nobody plays; puts her face down to the floor and tastes who has been by; and looks at herself in one of her blades. Below half
 * her strength her hood is open all the time, and what is painted on it lights up. At the end she sinks into her own coils, and her hood shuts.
 */
const { sin, cos, abs, max, min, floor, acos, atan2, hypot, PI } = Math;
const TAU = PI * 2;
const V = NAZRETH;
const SIDES = [1, -1];

/** How long she is from the girdle down, in units; how much of that stands up; and how many links it is, of either kind. */
export const LONG = { all: 188, stands: 31 };
const N = Math.floor(LONG.all / LINK.step);
/** How thick she is, `s` from her girdle. */
export const thick = (s) => (s < 60 ? lerp(5.5, 6.7, s / 60) : lerp(6.7, 1.5, ((s - 60) / (LONG.all - 60)) ** 1.3));
const KIND = Array.from({ length: N }, (_, i) => (thick(i * LINK.step) > 3.9 ? 'link' : 'slight') + (i & 1 ? 'A' : 'B'));
/** Which of her links wear a ring. */
const RINGS = [11, 21, 31];

export function buildNazreth() {
  const form = nazrethForm();
  const light = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const [venom, eyes] = [light(), light()];
  const { mat, joint } = hangForm(form, U, undefined, venom);
  const { joint: seen } = hangForm(form, U, mat, eyes);
  const root = new Group();
  const hips = joint(root, [0, 30, 0], 'girdle');
  const chest = joint(hips, V.chest, 'chest');
  const head = seen(chest, V.neck, 'head');
  for (const g of [hips, chest, head]) g.rotation.order = 'YXZ';
  const jaw = joint(head, V.jaw, 'jaw');
  const tongue = joint(head, V.tongue, 'tongue');
  const hood = joint(chest, V.hood, 'hood');
  const silk = joint(hips, V.silk, 'silk');
  const sting = joint(root, [0, 2, -60], 'sting');
  const rings = RINGS.map((i) => Object.assign(joint(root, [0, 4, -20], 'band'), { i }));
  const arms = V.arms.flatMap((A, n) => SIDES.map((side) => {
    const k = side > 0 ? 'L' : 'R';
    const arm = joint(chest, [A.at[0] * side, A.at[1], A.at[2]], `arm${n}${k}`);
    const fore = joint(arm, [0, -A.upper, 0], `fore${n}${k}`);
    const hand = joint(fore, [0, -A.fore, 0], `hand${n}${k}`);
    return { n, side, k: n ? k.toLowerCase() : k, arm, fore, hand, A };
  }));
  const moons = arms.filter((a) => !a.n).map((a) => joint(a.hand, [0, -0.6, 0], 'moon'));
  const links = Object.fromEntries(['linkA', 'linkB', 'slightA', 'slightB'].map((id) => {
    const mesh = new InstancedMesh(form.geos[id].solid, mat, KIND.filter((k) => k === id).length);
    mesh.name = id;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.sharedGeo = true;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.boundingSphere = new Sphere(new Vector3(0, 20 * U, 0), 170 * U);
    root.add(mesh);
    return [id, mesh];
  }));
  const parts = {
    hips, body: chest, chest, head, jaw, tongue, hood, silk, sting, rings, arms, moons, links, venom, eyes, bust: head, legs: [],
    strikers: [...moons.map((node) => ({ node, kind: 'blade' })), { node: sting, kind: 'tail' }],
  };
  const model = { root, body: hips, mat, tris: form.tris, parts };
  const still = { model, nazreth: fresh() };
  stands(still, 0, REST, { coil: 1, trip: 0, bend: 0, turn: 0, t: 0 });
  poses(still, 0, REST, { quick: 1, hunt: 0, look: 0, t: 0, breath: 0 });
  return model;
}
const fresh = () => ({ coil: 1, trip: 0, pace: 0, bend: 0, calm: 1, turn: 0, whirl: { x: 0, v: 0 }, hood: { x: 0.4, v: 0 }, silk: [{ x: 0, v: 0 }, { x: 0, v: 0 }], jolt: 0, habit: null, puff: 0, tail: 0 });

/* ------------------------------------------------------------ how she lies ------------------------------------------------------------ */

/** The line of her, from her girdle to the end: where each point is, which way her head is from there, and her back; in units. */
const UPRIGHT = 30;
const LAID = 92;
/** The waves she goes in: how far apart, and how far to either side. */
const WAVE = { long: 54, wide: 7.5 };
const LINE = Array.from({ length: UPRIGHT + LAID + 1 }, () => ({ s: 0, at: new Vector3(), t: new Vector3(), up: new Vector3() }));
/** How steep she stands, from the floor (0) to her girdle (1): she comes up past the upright, and over again. */
const STEEP = [[0, 0], [0.26, 1.62], [0.56, 1.8], [1, 1.12]];
function steep(q) { let i = 1; while (i < STEEP.length - 1 && STEEP[i][0] < q) i++; const [[a, x], [b, y]] = [STEEP[i - 1], STEEP[i]]; return lerp(x, y, smooth(clamp((q - a) / (b - a), 0, 1))); }
/** Where her girdle comes to be from where she leaves the floor, as she is at rest: that much further back she leaves it. */
let from = null;
const [_a, _b, _c] = [new Vector3(), new Vector3(), new Vector3()];
const _q = new Quaternion();
const _m = new Matrix4();
const _s = new Vector3();

/**
 * Lays her out. `P`: { rise: how much more of her stands up; tip: leaning forward, in radians; sway: to her left; arch: how much of an S she is in; girth: how far out her
 * coils are let; pile: how high; uncoil, tail (its end off the floor), curl (bent all one way, as a scythe is), fwd, side }. `L`: { coil: how far she is wound round herself, trip: how far she has gone, bend: how she is turning, turn }.
 */
function stands(m, dt, P, L) {
  const { root } = m.model;
  const up = clamp(LONG.stands + P.rise, 12, 60);
  const coil = L.coil * (1 - P.uncoil);
  const first = from === null;
  const back = first ? 0 : from;
  const pile = 7.6 * P.pile * coil;
  const base = LINE[UPRIGHT];
  base.at.set(P.side, thick(up) * 0.84 + pile, P.fwd - back);
  /* Up from the floor. */
  const ds = up / UPRIGHT;
  for (let i = UPRIGHT; i >= 0; i--) {
    const q = 1 - i / UPRIGHT;
    const a = lerp(1.57 * ramp(0, 0.4, q), steep(q), P.arch) - P.tip * ramp(0.1, 0.9, q) + 0.05 * P.quiver * sin(q * 9 + L.t * 47);
    const o = LINE[i];
    o.s = (1 - q) * up;
    const lean = P.sway * ramp(0.05, 0.7, q) + 0.5 * P.sway * sin(q * PI);
    o.t.set(sin(lean), sin(a) * cos(lean), cos(a) * cos(lean));
    if (i < UPRIGHT) o.at.copy(LINE[i + 1].at).addScaledVector(_a.copy(LINE[i + 1].t).add(o.t).normalize(), ds);
  }
  if (first) { from = LINE[0].at.z; if (abs(from) > 0.01) { stands(m, dt, P, L); return; } }
  /* And back along it: wound round herself, or in waves. */
  const rest = LONG.all - up;
  const dl = rest / LAID;
  let way = 0;
  let wound = 0;
  let gone = 0;
  for (let i = 1; i <= LAID; i++) {
    const o = LINE[UPRIGHT + i];
    const s = i * dl;
    const c = smooth(clamp(coil * 1.7 - 0.7 * (1 - s / rest), 0, 1));
    const r = 9 + P.girth + 1.36 * wound;
    wound += (dl / r) * (0.35 + 0.65 * c);
    way += dl * (c / r + (1 - c) * (L.bend + 0.01 * P.curl));
    // The track she goes along is where it is on the floor, however far on she has got: `gone` is how far back from her this is as the crow flies.
    const wide = WAVE.wide * (1 - c) * (1 - 0.6 * P.stiff);
    const at = ((L.trip - gone) / WAVE.long) * TAU;
    const to = atan2(wide * (ramp(0, 34, gone) * (TAU / WAVE.long) * cos(at) - (ramp(0, 34, gone + 0.5) - ramp(0, 34, gone - 0.5)) * sin(at)), 1);
    gone += dl * cos(to);
    o.s = up + s;
    o.t.set(sin(way + to), 0, cos(way + to));
    o.at.copy(LINE[UPRIGHT + i - 1].at).addScaledVector(o.t, -dl);
    const tip = ramp(rest - 40, rest, s) * P.tail;
    o.at.y = thick(o.s) * 0.84 + pile * (1 - ramp(8, 92, s)) + 13 * tip * tip + 0.5 * tip * sin(L.t * 61 + s * 0.4) * P.rattle;
  }
  /* All of it turned, if she is turning. */
  if (L.turn) for (const o of LINE) { o.at.applyAxisAngle(_b.set(0, 1, 0), L.turn); o.t.applyAxisAngle(_b, L.turn); }
  /* On whatever ground there is. */
  const world = m.game?.world;
  const k = (m.baseScale || 1) * U;
  if (world?.heightAt && m.obj) {
    const [sn, cs] = [sin(m.obj.rotation.y), cos(m.obj.rotation.y)];
    let was = 0;
    for (let i = UPRIGHT; i <= UPRIGHT + LAID; i++) {
      const o = LINE[i];
      if (i % 3 === 0 || i === UPRIGHT) { const y = world.heightAt(m.obj.position.x + (o.at.x * cs + o.at.z * sn) * k, m.obj.position.z + (o.at.z * cs - o.at.x * sn) * k); if (Number.isFinite(y)) was = clamp(y - m.obj.position.y, -1.4 * m.baseScale, 1.4 * m.baseScale) / k; }
      o.at.y += was - root.position.y / U;
      if (i === UPRIGHT) for (let j = 0; j < i; j++) LINE[j].at.y += was - root.position.y / U;
    }
  }
  for (let i = 0; i < LINE.length; i++) {
    const [p, n] = [LINE[max(0, i - 1)], LINE[min(LINE.length - 1, i + 1)]];
    const o = LINE[i];
    if (i > UPRIGHT) o.t.copy(p.at).sub(n.at).normalize();
    // Her back is up where she lies, and behind her where she stands.
    _a.set(o.t.z, 0, -o.t.x);
    if (i <= UPRIGHT) _a.set(cos(L.turn), 0, -sin(L.turn));
    o.up.copy(o.t).cross(_a.addScaledVector(o.t, -_a.dot(o.t)).normalize());
  }
}
const spot = { at: new Vector3(), t: new Vector3(), up: new Vector3() };
/** The place on her that is `s` from her girdle. */
function onLine(s) {
  let i = 1;
  if (s > LINE[UPRIGHT].s) i = min(LINE.length - 1, UPRIGHT + 1 + floor((s - LINE[UPRIGHT].s) / (LINE[UPRIGHT + 1].s - LINE[UPRIGHT].s)));
  else i = clamp(1 + floor(s / LINE[1].s), 1, UPRIGHT);
  const [a, b] = [LINE[i - 1], LINE[i]];
  const u = clamp((s - a.s) / (b.s - a.s), 0, 1);
  spot.at.copy(a.at).lerp(b.at, u);
  spot.t.copy(a.t).lerp(b.t, u).normalize();
  spot.up.copy(a.up).lerp(b.up, u).normalize();
  return spot;
}
/** Turns `out` so that its z points up her, and its y out of her back. */
const lying = (o, out) => { _a.copy(o.up).cross(o.t).normalize(); _b.copy(o.t).cross(_a); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, o.t)); };
/** Strings the links along it, and what she wears on them. */
function strings(m) {
  const { parts: p } = m.model;
  const n = { linkA: 0, linkB: 0, slightA: 0, slightB: 0 };
  KIND.forEach((id, i) => {
    const s = i * LINK.step;
    const o = onLine(s);
    const k = thick(s) / (id.startsWith('link') ? LINK.stout : LINK.slight);
    lying(o, _q);
    _m.compose(_c.copy(o.at).multiplyScalar(U), _q, _s.set(k, k, id.startsWith('link') ? 1 : 0.92));
    p.links[id].setMatrixAt(n[id]++, _m);
  });
  for (const id in p.links) p.links[id].instanceMatrix.needsUpdate = true;
  for (const r of p.rings) {
    const s = r.i * LINK.step + 2;
    const o = onLine(s);
    lying(o, r.quaternion);
    r.position.copy(o.at).multiplyScalar(U);
    r.scale.set(1, 1, 1).multiplyScalar(thick(s) / 5.9);
  }
  const end = onLine(LONG.all - 3);
  lying(end, p.sting.quaternion);
  p.sting.position.copy(end.at).multiplyScalar(U);
}

/* ------------------------------------------------------------ her arms ------------------------------------------------------------ */

const [_d, _e, _f, _g, _h] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
/** Puts the wrist of `a` at (x, y, z) of her breast, in units, with the elbow out toward `pole`; `twist` is how far the hand is turned about the arm. */
function reaches(a, x, y, z, pole, twist, k) {
  const { upper, fore } = a.A;
  _d.set(x, y, z).sub(_e.set(a.A.at[0] * a.side, a.A.at[1], a.A.at[2]));
  const far = clamp(_d.length(), abs(upper - fore) + 1, (upper + fore) * 0.995);
  _d.normalize();
  _f.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  const A = acos(clamp((upper * upper + far * far - fore * fore) / (2 * upper * far), -1, 1));
  _g.copy(_d).multiplyScalar(cos(A)).addScaledVector(_f, sin(A));
  _h.copy(_d).multiplyScalar(far).addScaledVector(_g, -upper).normalize();
  // Its y runs up the bone, and it is bent about its x.
  const xx = _e.copy(_g).cross(_h).normalize();
  _b.copy(_g).negate();
  _a.copy(xx).cross(_b);
  _q.setFromRotationMatrix(_m.makeBasis(xx, _b, _a));
  a.arm.quaternion.slerp(_q, k);
  const bent = acos(clamp(_g.dot(_h), -1, 1));
  a.fore.rotation.x += (bent - a.fore.rotation.x) * k;
  a.hand.rotation.y += (twist - a.hand.rotation.y) * k;
}

/* ------------------------------------------------------------ how she may hold herself ------------------------------------------------------------ */

/*
 * Of her length: see `stands`. wp, wy, wr: her girdle, forward, round, over; cp, cy, cr: her breast on that; hn, ht, hi: her head, down, round, to one side. jaw, tongue; hood, 0 shut to 1 spread; glow.
 * R, L: where her upper hands are, from the middle of her breast, x out to that side, y, z; and t, how far that blade is turned over. r, l: her lower hands.
 */
const arms = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`R${k}`, v], [`L${k}`, v]]));
const lower = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`r${k}`, v], [`l${k}`, v]]));
const REST = {
  rise: 0, tip: 0, sway: 0, arch: 1, girth: 0, pile: 1, uncoil: 0, tail: 0.5, rattle: 0.3, stiff: 0, curl: 0, fwd: 0, side: 0, quiver: 0, turn: 0, wp: 0, wy: 0, wr: 0, cp: 0, cy: 0, cr: 0, hn: 0, ht: 0, hi: 0, jaw: 0, tongue: 0, hood: 0.56, glow: 0,
  ...arms({ x: 17.4, y: 2.4, z: 6.4, t: 0.3 }), ...lower({ x: 9.6, y: 3.4, z: 8.6, t: 0 }),
};
const CROSSED = { Rx: -5, Ry: 15, Rz: 11, Rt: 0.6, Lx: -3, Ly: 9, Lz: 14, Lt: 0.6, ...lower({ x: 9, y: -2, z: 4 }) };
const THROWN = { ...arms({ x: 23, y: 9, z: 6, t: 1.2 }), ...lower({ x: 13, y: 0, z: 6 }) };
const CRESCENTS = [
  [-1.15, {}],
  [-0.7, { ...CROSSED, rise: 6, tip: -0.2, cy: 0.3, wy: 0.2, hood: 0.8, hn: 0.1 }, 'out'],
  [-0.14, { ...CROSSED, rise: 8, tip: -0.32, cy: 0.42, wy: 0.3, hood: 1, hn: 0.16, quiver: 0.4, glow: 0.6 }],
  [0, { ...THROWN, Lx: 6, Ly: 14, Lz: 12, rise: -4, tip: 0.5, cy: -0.5, wy: -0.3, hood: 1, jaw: 0.5, glow: 1 }, 'in'],
  [0.1, { ...THROWN, Ry: 4, rise: -6, tip: 0.58, cy: 0.5, wy: 0.3, hood: 1, jaw: 0.6, glow: 1 }, 'lin'],
  [0.18, { ...THROWN, Ry: 16, Ly: 16, Rx: 20, Lx: 20, rise: -2, tip: 0.44, hood: 1, jaw: 0.4, glow: 1 }],
  [0.3, { ...arms({ x: -2, y: 2, z: 15, t: 0.9 }), Ly: 6, ...lower({ x: 13, y: 0, z: 2 }), rise: -7, tip: 0.66, cp: 0.2, hood: 1, jaw: 0.7, glow: 1 }, 'in'],
  [0.56, { ...arms({ x: -1, y: 2, z: 14, t: 0.9 }), Ly: 6, rise: -6, tip: 0.6, cp: 0.16, hood: 0.8 }],
  [1.15, {}],
];
const OPEN = { ...arms({ x: 21, y: 21, z: 1, t: 1.4 }), ...lower({ x: 15, y: 9, z: 7 }) };
const SHUT = { ...arms({ x: 3, y: 3, z: 14, t: 1.4 }), Ly: 7, ...lower({ x: 1, y: -1, z: 12 }) };
const VIPERHUG = [
  [-1.25, {}],
  [-0.84, { rise: -6, tip: 0.1, girth: 4, ...lower({ x: 9, y: 0, z: 8 }), hood: 0.6 }],
  [-0.4, { ...OPEN, rise: 17, tip: -0.12, girth: 14, pile: 0, hood: 1.06, hn: 0.3, jaw: 0.8, glow: 0.8, tail: 0.2 }, 'out'],
  [-0.12, { ...OPEN, rise: 19, tip: -0.2, girth: 15.5, pile: 0, hood: 1.1, hn: 0.34, jaw: 1, glow: 1, quiver: 0.6, tail: 0.2 }],
  [0, { ...SHUT, rise: 2, tip: 0.66, girth: 0, pile: 1.6, hood: 1, cp: 0.3, hn: 0.1, jaw: 1, glow: 1 }, 'in'],
  [0.14, { ...SHUT, rise: -5, tip: 0.62, girth: -2.4, pile: 2, hood: 1, cp: 0.4, hn: 0.3, jaw: 0, glow: 1, quiver: 0.7 }, 'out'],
  [0.56, { ...SHUT, rise: -5, tip: 0.58, girth: -2.6, pile: 2, hood: 0.9, cp: 0.36, hn: 0.3, quiver: 0.9, sway: 0.1 }],
  [1.25, {}],
];
const SPREADS = { ...arms({ x: 21, y: 0, z: -3, t: 0.4 }), ...lower({ x: 13, y: 12, z: 6 }) };
/** When each of the three mouthfuls goes up. */
export const SPITS = [-0.78, -0.66, -0.54];
const VENOMRAIN = [
  [-1.45, {}],
  [-1.04, { ...SPREADS, rise: 3, tip: 0.3, hn: 0.4, hood: 0.6, glow: 0.5 }],
  [-0.84, { ...SPREADS, rise: 10, tip: -0.34, cp: -0.24, hn: -0.6, hood: 1.06, jaw: 0.2, glow: 1.3 }, 'out'],
  [-0.77, { ...SPREADS, rise: 11, tip: -0.2, cp: -0.1, hn: -0.94, hood: 1.1, jaw: 1.2, glow: 1.3 }, 'in'], [-0.7, { ...SPREADS, rise: 10, tip: -0.34, cp: -0.24, hn: -0.7, hood: 1, jaw: 0.5, glow: 1 }],
  [-0.65, { ...SPREADS, rise: 11, tip: -0.2, cp: -0.1, hn: -0.94, ht: 0.4, hood: 1.1, jaw: 1.2, glow: 1.2 }, 'in'], [-0.59, { ...SPREADS, rise: 10, tip: -0.34, cp: -0.24, hn: -0.7, hood: 1, jaw: 0.5, glow: 1 }],
  [-0.53, { ...SPREADS, rise: 11, tip: -0.2, cp: -0.1, hn: -0.94, ht: -0.4, hood: 1.1, jaw: 1.2, glow: 1.1 }, 'in'],
  [-0.2, { ...SPREADS, rise: 9, tip: -0.2, cp: -0.1, hn: -0.4, hood: 1, jaw: 0.3, glow: 0.8 }],
  [0, { ...arms({ x: 18, y: 14, z: 5, t: 0.4 }), ...lower({ x: 12, y: 14, z: 8 }), rise: 4, tip: 0.1, hn: 0.2, hood: 1.1, glow: 1.2 }, 'in'],
  [0.5, { ...arms({ x: 18, y: 12, z: 5, t: 0.4 }), ...lower({ x: 12, y: 13, z: 8 }), rise: 3, tip: 0.06, hn: 0.16, hood: 0.9, glow: 0.7 }],
  [1.2, {}],
];
const LOW = { rise: -11, tip: 0.34, uncoil: 1, stiff: 1, curl: 1.15, pile: 0, tail: 0, hood: 0.7 };
const TAILSCYTHE = [
  [-1.3, {}],
  [-0.8, { ...LOW, ...CROSSED, rise: -6, turn: -0.5, stiff: 0.4 }],
  [-0.16, { ...LOW, ...CROSSED, turn: -1.1, cy: 0.5, quiver: 0.4, glow: 0.4 }],
  [0, { ...LOW, ...THROWN, turn: 0.3, cy: -0.4, jaw: 0.6, glow: 1, hood: 1 }, 'in'],
  [0.38, { ...LOW, ...THROWN, turn: TAU - 0.4, cy: -0.4, jaw: 0.6, glow: 1, hood: 1 }, 'lin'],
  [0.58, { ...LOW, ...arms({ x: 14, y: 3, z: 10, t: 0.4 }), turn: TAU, rise: -7, cy: 0.2 }, 'out'],
  [1.3, { turn: TAU }],
];
const SPEAR = { ...arms({ x: 3.4, y: 14.6, z: 18.4, t: 1.57 }), ...lower({ x: 10, y: -3, z: -6 }) };
const SERPENTDART = [
  [-1.15, {}],
  [-0.66, { ...arms({ x: 14, y: 5, z: -7, t: 0.6 }), rise: 2, tip: -0.3, girth: -1.6, pile: 1.5, hn: 0.24, hood: 0.7 }, 'out'],
  [-0.12, { ...arms({ x: 12, y: 6, z: -10, t: 0.6 }), rise: -2, tip: -0.56, girth: -2.4, pile: 1.8, fwd: -8, cp: 0.2, hn: 0.42, hood: 0.3, quiver: 0.7, glow: 0.8 }],
  [0, { ...SPEAR, rise: 4, tip: 0.86, uncoil: 0.8, stiff: 1, pile: 0.4, cp: 0.1, hood: 0.2, jaw: 1, glow: 1 }, 'in'],
  [0.12, { ...SPEAR, rise: 8, tip: 0.98, uncoil: 1, stiff: 1, pile: 0, cp: 0.1, hood: 0.16, jaw: 1, glow: 1, tail: 0 }, 'lin'],
  [0.44, { ...SPEAR, rise: 6, tip: 0.94, uncoil: 1, stiff: 0.8, pile: 0, cp: 0.08, hood: 0.3, jaw: 0.6, glow: 0.8, tail: 0 }],
  [0.66, { ...THROWN, rise: 2, tip: 0.2, uncoil: 0.8, stiff: 0.3, pile: 0, hood: 1, glow: 0.4 }, 'out'],
  [1.35, {}],
];
export const MOVES = { crescents: { wind: 1.15, rows: CRESCENTS }, viperhug: { wind: 1.25, rows: VIPERHUG }, venomrain: { wind: 1.45, rows: VENOMRAIN }, tailscythe: { wind: 1.3, rows: TAILSCYTHE }, serpentdart: { wind: 1.15, rows: SERPENTDART } };

/* What she does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const step = (d) => ({ sway: 0.34 * d, side: -3 * d, wr: -0.2 * d, cr: -0.16 * d, hi: 0.3 * d, ht: -0.1 * d, rise: 5, hood: 0.9, glow: 0.3, Rx: 16 - 3 * d, Ry: 14 + 7 * d, Rz: 6, Lx: 16 + 3 * d, Ly: 14 - 7 * d, Lz: 6, rx: 11, ry: 9 - 6 * d, rz: 7, lx: 11, ly: 9 + 6 * d, lz: 7 });
const TASTES = { rise: -3, tip: 1.36, cp: 0.5, hn: 0.24, hood: 0.16, tongue: 1, ...arms({ x: 20, y: 3, z: 0, t: 0.4 }), ...lower({ x: 9, y: 3, z: 10 }) };
const MIRROR = { Rx: 5, Ry: 13, Rz: 14.6, Rt: 1.5, rx: 6, ry: 2, rz: 9, lx: 2, ly: 13, lz: 8, ht: -0.24, hn: 0.12, tip: -0.04, cy: -0.2 };
const HABITS = [
  ['dances', [[0.3, {}], [1.2, step(1), 'io'], [2.2, step(-1), 'io'], [3.2, step(1), 'io'], [4.2, step(-1), 'io'], [5.2, step(0.8), 'io'], [6.4, {}]]],
  ['tastes', [[0.3, {}], [1.6, TASTES], [2.6, { ...TASTES, sway: 0.4, ht: 0.3 }], [4, { ...TASTES, sway: -0.4, ht: -0.3 }], [4.8, TASTES], [5.4, { hood: 0.9, rise: 6, tongue: 0, hn: -0.1 }, 'out'], [6.6, {}]]],
  ['admires', [[0.3, {}], [1.4, MIRROR], [2.6, { ...MIRROR, hi: 0.24, ht: -0.36 }], [3.6, { ...MIRROR, hi: -0.2, ht: -0.06, hood: 0.8 }], [4.4, { ...MIRROR, hood: 1, hn: -0.04 }], [5, { ...MIRROR, hood: 1, hn: -0.04, jaw: 0.4 }], [6.2, {}]]],
];
export const NAZRETH_KIND = { habits: HABITS, beat: { every: 11 } };
const { every: EVERY } = NAZRETH_KIND.beat;

/* ------------------------------------------------------------ her pose ------------------------------------------------------------ */

const POLE = [new Vector3(), new Vector3()];
/** Everything over the girdle, by what the line under it does. */
function poses(m, dt, P, { quick, hunt, look, t, breath, bow = 0 }) {
  const { parts: p, root } = m.model;
  const top = LINE[0];
  const B = m.nazreth;
  const turn = B.turn;
  // She leans as the end of that does, and half of it she gives back.
  const flat = _c.copy(top.t).applyAxisAngle(_b.set(0, 1, 0), -turn);
  const pitch = atan2(flat.z, max(0.02, flat.y));
  const over = atan2(flat.x, max(0.1, flat.y));
  p.hips.position.copy(top.at).multiplyScalar(U);
  p.hips.rotation.y -= B.set || 0;
  B.set = turn;
  ease(p.hips, 0.62 * pitch + P.wp - 0.16, P.wy + 0.2 * look, -0.6 * over + P.wr, quick);
  p.hips.rotation.y += turn;
  ease(p.chest, P.cp - 0.1 * pitch + 0.02 * breath + bow, P.cy + 0.3 * look, P.cr + 0.25 * over, quick);
  const nod = p.hips.rotation.x + p.chest.rotation.x;
  ease(p.head, P.hn - 0.8 * clamp(nod, -0.4, 1.4) + 0.06 * hunt, P.ht - 0.5 * (P.wy + P.cy) + 0.4 * look, P.hi - 0.5 * (p.hips.rotation.z + p.chest.rotation.z), quick);
  p.jaw.rotation.x += (0.52 * P.jaw - p.jaw.rotation.x) * quick;
  /* Whatever she does with herself she does not go into the floor: it is her length that gives. */
  const d = under(root, [[p.chest, 0, 11 * U, 5 * U, 3 * U], [p.head, 0, 5 * U, 4 * U, 2 * U], [p.hips, 0, 0, 5 * U, 2 * U]], -root.position.y);
  if (d > 0) {
    p.hips.position.y += d;
    for (let i = 0; i <= UPRIGHT; i++) LINE[i].at.y += (d / U) * (1 - i / UPRIGHT);
  }
  strings(m);
  const own = breath * 0.4;
  for (const a of p.arms) {
    const s = a.side;
    const [x, y, z] = [P[`${a.k}x`], P[`${a.k}y`], P[`${a.k}z`]];
    const idle = B.calm * (a.n ? 1.2 : 0.6);
    reaches(a, s * (x + idle * sin(t * 0.9 + a.n * 2 + s)), y + own + idle * sin(t * 1.1 + s + a.n), z + idle * cos(t * 0.8 + a.n + s), a.n ? POLE[1].set(s, -0.5, -0.5) : POLE[0].set(s, -0.2, -0.7), s * P[`${a.k}t`], quick);
  }
}

export function goes(m, dt, info, move) {
  const { parts: p } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.nazreth ||= fresh());
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 3);
  if (hk > B.jolt + 0.3) B.hood.v += 5;
  B.jolt = max(hk, B.jolt - dt * 2.6);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  /* How she goes: what she has gone, and how she turns, in her own lengths. */
  const unit = U * (m.baseScale || 1);
  const v0 = hypot(m.avx || 0, m.avz || 0);
  const pace = clamp((v0 / (m.baseScale || 1) - 0.08) / 0.5, 0, 1);
  B.pace += (pace - B.pace) * soon(dt, 6);
  B.trip += (v0 * dt) / unit;
  // Unwinding is quicker than winding up again.
  B.coil += ((1 - pace) - B.coil) * soon(dt, pace > 0.5 ? 2.6 : 1.5);
  const bend = clamp(((m.yawRate || 0) * unit) / max(0.9, v0), -0.045, 0.045) * pace;
  B.bend += (bend - B.bend) * soon(dt, 3);
  const still = 1 - B.pace;

  if (!calm) B.habit = null;
  else if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
  const own = move ? 1 : ramp(0.6, 1, still);
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : { ...REST };
  if (own < 1) for (const k in REST) P[k] = lerp(REST[k], P[k], own);
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  B.T = T;
  const quick = soon(dt, move ? 46 : 9);

  B.puff += dt * (1.3 + 1.2 * enraged);
  const breath = sin(B.puff);
  const free = move ? 0 : 1;
  const hunt = 1 - B.calm;
  P.rise += free * (0.7 * breath + 3 * hunt - 5 * B.pace) - 6 * B.jolt;
  P.sway += free * (0.05 * sin(t * 0.7) + 0.1 * sin((B.trip / WAVE.long) * TAU) * B.pace);
  P.tip += free * (0.16 * B.pace + 0.03 * sin(t * 0.9)) - 0.3 * B.jolt;
  P.tail = max(P.tail * (move ? 1 : 1 - 0.9 * B.pace), 0);
  P.rattle += free * hunt * 1.6;
  P.wp += 0.12 * free * B.pace;
  P.hn -= 0.3 * B.jolt;
  P.jaw += 0.7 * B.jolt + 0.12 * free * hunt;
  // On her way anywhere her blades are carried back, clear of the floor.
  if (free) { const w = B.pace; for (const k of ['R', 'L']) { P[`${k}x`] = lerp(P[`${k}x`], 18.6, w); P[`${k}z`] = lerp(P[`${k}z`], -5, w); P[`${k}y`] = lerp(P[`${k}y`], 0.4, w) + 2 * hunt * (1 - w); P[`${k}z`] += 3 * hunt * (1 - w); } }
  const was = B.turn;
  B.turn = P.turn;
  const whirl = dt > 0 ? spring(B.whirl, clamp((B.turn - was) / dt, -20, 20), 160, 22, dt) : 0;
  // The end of her comes round after the rest.
  stands(m, dt, P, { coil: B.coil, trip: B.trip, bend: B.bend + clamp(whirl * 0.0007, -0.02, 0.02), turn: B.turn % TAU, t });
  B.turn %= TAU;
  poses(m, dt, P, { quick, hunt, look: free * clamp(look, -0.9, 0.9), t, breath });

  /* Her hood. Below half her strength it is not shut again. */
  const open = spring(B.hood, max(P.hood + 0.3 * hunt * free + 0.03 * breath, 0.98 * enraged * (move ? 0.7 : 1)) + 0.5 * B.jolt, 130, 13, dt);
  p.hood.scale.set(clamp(lerp(0.2, 1, open), 0.2, 1.16), lerp(0.86, 1, clamp(open, 0, 1)), lerp(1.5, 1, clamp(open, 0, 1)));
  p.hood.rotation.set(0.5 * p.head.rotation.x - 0.05 + 0.03 * sin(t * 2.2) * open, 0.3 * p.head.rotation.y, 0.3 * p.head.rotation.z);
  const lit = 0.5 + 0.5 * P.glow + 0.5 * enraged * (0.8 + 0.2 * sin(t * 5)) + 0.05 * sin(t * 2.4);
  p.venom.color.setRGB(lit * (enraged ? 1.06 : 1), lit, lit * (enraged ? 0.7 : 1));
  p.eyes.color.setScalar(0.8 + 0.3 * P.glow + 0.36 * enraged);

  /* A tongue, now and then; and the silk. */
  const flicks = max(0, sin(t * 1.5)) > 0.94 || P.tongue > 0.5 ? 0.5 + 0.5 * sin(t * 26) : 0;
  p.tongue.scale.setScalar(max(0.02, (0.2 + 0.9 * flicks) * (flicks > 0 || P.jaw > 0.6 ? 1 : 0)));
  p.tongue.rotation.x = 0.4 * sin(t * 26 + 1);
  const [A, D] = B.silk;
  const hang = -p.hips.rotation.x + 0.34 * B.pace;
  p.silk.rotation.set(clamp(spring(A, clamp(hang, -1.3, 0.06), 60, 5, dt), -1.4, 0.1), 0, clamp(spring(D, -p.hips.rotation.z - whirl * 0.05, 50, 5, dt), -0.6, 0.6));
  return {};
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** When: she throws her head up, sinks, lies down; her hood shuts; the venom goes out; and the whole of it. */
export const DONE = { cries: 0.4, sinks: 1.3, lies: 2.1, shuts: 2.8, dark: 3.2, gone: 4.2 };
const CRIES = { ...REST, ...OPEN, rise: 12, tip: -0.36, cp: -0.2, hn: -0.4, jaw: 1.2, hood: 1.1 };
const SINKS = { ...REST, ...arms({ x: 15, y: 3, z: 7, t: 1.2 }), ...lower({ x: 8, y: 2, z: 9 }), rise: -6, tip: 0.44, cp: 0.36, hn: 0.5, jaw: 0.3, hood: 0.7, sway: 0.1, tail: 0 };
const LIES = { ...REST, ...arms({ x: 19.4, y: 13, z: -5, t: 0 }), ...lower({ x: 15, y: 6, z: 1.4 }), rise: -2, tip: 2.4, cp: 0.44, wp: 1, hn: 0.22, ht: 0.8, hi: 0.1, jaw: 0.24, hood: 0.3, tail: 0, rattle: 0, pile: 0.5, girth: 3 };
const mixed = (a, b, k) => Object.fromEntries(Object.keys(REST).map((q) => [q, lerp(a[q], b[q], k)]));
export function goesDown(m, dt, u, { sfx, safe }) {
  const { parts: p, root } = m.model;
  const B = (m.nazreth ||= fresh());
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  B.first ||= { ...REST };
  const P = u < DONE.cries ? mixed(B.first, CRIES, ramp(0, DONE.cries, u)) : u < DONE.sinks ? mixed(CRIES, SINKS, ramp(DONE.cries + 0.1, DONE.sinks, u)) : mixed(SINKS, LIES, ramp(DONE.sinks, DONE.lies, u));
  const jar = u > DONE.lies ? Math.exp(-(u - DONE.lies) * 5) * sin((u - DONE.lies) * 20) : 0;
  P.quiver = 0.6 * (1 - ramp(0.4, 1.4, u));
  P.turn = 0;
  P.tip -= 0.03 * jar;
  B.turn = 0;
  B.calm = 0;
  B.coil += (1 - B.coil) * soon(dt, 1.6);
  B.bend *= 1 - soon(dt, 4);
  stands(m, dt, P, { coil: B.coil, trip: B.trip, bend: B.bend, turn: 0, t: u });
  poses(m, dt, P, { quick: soon(dt, 14), hunt: 0, look: 0, t: 0, breath: 0 });
  const shut = ramp(DONE.lies - 0.3, DONE.shuts, u);
  const open = spring(B.hood, P.hood * (1 - 0.7 * shut), 90, 12, dt);
  p.hood.scale.set(clamp(lerp(0.2, 1, open), 0.2, 1.16), lerp(0.86, 1, clamp(open, 0, 1)), lerp(1.5, 1, clamp(open, 0, 1)));
  p.hood.rotation.set(0.5 * p.head.rotation.x, 0.3 * p.head.rotation.y, 0);
  const dark = ramp(DONE.lies, DONE.dark, u);
  p.venom.color.setScalar(lerp(1.1, 0.12, dark) * (dark > 0 && dark < 0.9 && sin(u * 33) < -0.5 ? 0.6 : 1));
  p.eyes.color.setScalar(lerp(1.2, 0.08, dark));
  p.tongue.scale.setScalar(u > DONE.lies ? 0.9 : 0.02);
  p.silk.rotation.set(clamp(spring(B.silk[0], clamp(-p.hips.rotation.x, -1.3, 0), 60, 6, dt), -1.4, 0.1), 0, 0);
  if (u > DONE.lies && !B.lay) { B.lay = true; safe?.(() => { m.game.fx.dust(m.x, m.y, m.z, 10, 2.6, 0xc8a878); sfx(m.game, 60, 0.5, 'square', 0.18, -24); }); }
}

import { Float32BufferAttribute, Quaternion, Vector3 } from 'three';
import { clamp, smooth, spring } from './beastMoves.js';

/**
 * Cloth that hangs from a waist or a shoulder: a skirt, a robe, a coat's tails, a cape. It stays one piece and bends, as
 * morph targets, so that its shadow goes with it: it swings, it opens as he turns, waves run round the hem, and the leg
 * that goes ahead pushes its own side of it out.
 *
 * A robe down to the ground is `long: { thigh, shin }`: it goes over the knee and the ankle of each leg, wherever they are, so
 * that neither comes through it, and gathers on the floor when he bends his knees.
 *
 * `drape(mesh, { top, legs, stiff })` once; `stirDrape(d, dt, { fwd, side, open, legs, wave })` a frame. The bends are
 * worked out once for a sculpt and shared by every copy of it.
 */
const { abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const BENT = new WeakSet();

/**
 * How far each point of the cloth goes with one whole unit of each bend; `h` is 0 where it is held and 1 at the hem.
 * In order: forward, sideways, open, two halves of a wave round the hem, and with the left and the right leg; for a long
 * robe those two go with the ankles, bent at `knee`, the next two with the knees, and with the last two the front of it hangs
 * straight down from a knee that is ahead of its ankle.
 */
const bends = (legs, wide, knee) => {
  const over = (leg, k, front) => (x, z, h, far, out) => {
    out[0] = 0;
    out[1] = exp(-(((x - leg) / wide) ** 4)) * k(h) * far * (front ? smooth(clamp(0.5 + z * 6, 0, 1)) : 1);
  };
  const low = (h) => max(0, h - knee) / (1 - knee);
  const mid = (h) => (h < knee ? h / knee : (1 - h) / (1 - knee));
  const by = (leg) => (x, z, h, far, out) => {
    const near = exp(-(((x - leg) / wide) ** 2));
    out[0] = 0;
    out[1] = near * h * far;
  };
  const wave = (f) => (x, z, h, far, out) => {
    const r = max(1e-3, hypot(x, z));
    const w = f(atan2(x, z) * 4 + h * 2.2) * h ** 1.6 * far;
    out[0] = (x / r) * w;
    out[1] = (z / r) * w;
  };
  return [
    (x, z, h, far, out) => { out[0] = 0; out[1] = h ** 1.5 * far; },
    (x, z, h, far, out) => { out[0] = h ** 1.5 * far; out[1] = 0; },
    (x, z, h, far, out) => { const r = max(1e-3, hypot(x, z)); out[0] = (x / r) * h ** 1.4 * far; out[1] = (z / r) * h ** 1.4 * far; },
    wave(sin), wave(cos),
    ...(knee ? [over(legs[0], low), over(legs[1], low), over(legs[0], mid), over(legs[1], mid), over(legs[0], low, true), over(legs[1], low, true)] : [by(legs[0]), by(legs[1])]),
  ];
};

/** `top`: the height, in the mesh's own space, above which it does not move; `legs`: how far out to the side each leg is; `behind`: it hangs behind them, and only a leg going back moves it. */
export function drape(mesh, { top = 0, legs = [-0.2, 0.2], wide = abs(legs[1] - legs[0]) * 0.5, stiff = 70, damp = 7, behind = false, long = null } = {}) {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const far = top - g.boundingBox.min.y;
  if (!BENT.has(g)) {
    BENT.add(g);
    const p = g.getAttribute('position');
    const out = [0, 0];
    g.morphAttributes.position = bends(legs, wide, long && (top + long.thigh) / far).map((bend) => {
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const h = clamp((top - p.getY(i)) / far, 0, 1);
        if (!h) continue;
        bend(p.getX(i), p.getZ(i), h, far, out);
        a[i * 3] = out[0];
        a[i * 3 + 2] = out[1];
      }
      return new Float32BufferAttribute(a, 3);
    });
    g.morphTargetsRelative = true;
  }
  mesh.updateMorphTargets();
  return { mesh, stiff, damp, behind, far, long, low: g.boundingBox.min.y, reach: max(g.boundingBox.max.z, -g.boundingBox.min.z), fwd: { x: 0, v: 0 }, side: { x: 0, v: 0 }, open: { x: 0, v: 0 }, legs: [{ x: 0, v: 0 }, { x: 0, v: 0 }] };
}

const _k = new Vector3();
const _a = new Vector3();
const _q = new Quaternion();
/** What a leg does to a long robe: how far ahead its ankle and its knee are, less what there is room for inside. `leg`: { hip, knee }. */
function under(d, leg) {
  const { thigh, shin, room = 0.03 } = d.long;
  _k.set(0, -thigh, 0).applyQuaternion(leg.hip.quaternion);
  _a.set(0, -shin, 0).applyQuaternion(_q.copy(leg.hip.quaternion).multiply(leg.knee.quaternion)).add(_k);
  const past = (z) => (z < 0 ? z : max(0, z - room)) / d.far;
  const [ankle, knee] = [past(_a.z), past(_k.z)];
  const held = 0.15 + 0.85 * (d.stood ?? 1);
  return [ankle * held, knee * held, max(0, knee - ankle) * (d.stood ?? 1)];
}
/** Gathers a long robe up on the floor, however low its wearer goes. `place`: from the hips to the ground he is on; gives how much of its length spreads out there. */
export function gatherRobe(d, place) {
  const e = place.elements;
  const up = e[5];
  // Going over, it is no longer held out by his knees nor piles up under him: it falls in along his legs.
  d.stood = smooth(clamp((up - 0.55) / 0.35, 0, 1));
  const on = smooth(clamp((up - 0.3) / 0.25, 0, 1));
  // Its lowest edge: before him as he leans forward, out as far as his knees hold it; or behind him.
  const w = d.mesh.morphTargetInfluences;
  const ahead = d.reach + d.far * max(0, w[5] + w[9], w[6] + w[10]);
  const s = 1 + on * (clamp((e[13] - 0.012 + min(0, e[9] * ahead, -e[9] * d.reach) - 0.5 * d.reach * abs(e[1])) / (-d.low * max(0.3, up)), 0.45, 1) - 1);
  d.mesh.scale.y = s;
  return (1 - s) * d.stood;
}

/** `fwd`, `side`: how far the hem is dragged, by its length; `open`: how far it stands out; `legs`: how far each thigh is ahead; `wave`: [how high, how far round]. */
export function stirDrape(d, dt, { fwd = 0, side = 0, open = 0, legs = [0, 0], wave = [0, 0], limbs = null } = {}) {
  const w = d.mesh.morphTargetInfluences;
  if (!w) return;
  const far = 0.6;
  w[0] = clamp(spring(d.fwd, fwd, d.stiff, d.damp, dt), -far, far);
  w[1] = clamp(spring(d.side, side, d.stiff, d.damp, dt), -far, far);
  w[2] = clamp(spring(d.open, open, d.stiff, d.damp, dt), -0.12, far);
  if (d.long && limbs) for (const i of [0, 1]) [w[5 + i], w[7 + i], w[9 + i]] = under(d, limbs[i]);
  w[3] = wave[0] * cos(wave[1]);
  w[4] = wave[0] * sin(wave[1]);
  if (!d.long) for (const i of [0, 1]) w[5 + i] = clamp(spring(d.legs[i], d.behind ? min(0, legs[i]) : legs[i], d.stiff * 3.2, d.damp * 2.6, dt), -far, far);
}

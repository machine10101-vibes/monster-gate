import * as THREE from 'three';

/**
 * Feet on the floor. The legs are posed by angle: thigh, knee and ankle all turn about the hip's x axis (positive
 * swings the part back). This works out how far below the hip the lowest point of each foot ends up, so the hip can
 * stand at the height that puts the longer leg's foot on the floor, and the other knee can be straightened or bent
 * until that foot is on the floor too. Without it a lunge leaves the back foot floating or its toe and knee sunk
 * into the ground.
 */

const M = new THREE.Matrix4();
const INV = new THREE.Matrix4();
const PART = new THREE.Box3();

/** The highest a standing thigh comes: a little short of level with the hip. */
export const THIGH_LEVEL = -1.45;
/** A knee never goes nearer the floor than this (a kneel rests on it). */
export const KNEE_CLEAR = 0.05;
/** The straightest a planted knee is allowed: never locked back. */
const KNEE_MIN = 0.06;
const KNEE_MAX = 2.5;
/**
 * A foot this far short of the floor even with the leg at its longest is lifted on purpose (a raised knee, a stamp
 * in the making) and left alone; nearer than that, the hip comes down to meet it.
 */
const LIFT_FROM = 0.2;
const LIFT_TO = 0.3;

/**
 * The foot (with its boot) as a box in its ankle's own frame, and the leg lengths, worked out once per model.
 * side: -1 left, 1 right.
 */
export function footBox(model, side) {
  const key = side < 0 ? 'footBoxL' : 'footBoxR';
  if (model[key]) return model[key];
  const ankle = side < 0 ? model.ankleL : model.ankleR;
  const knee = side < 0 ? model.kneeL : model.kneeR;
  ankle.updateWorldMatrix(true, true);
  INV.copy(ankle.matrixWorld).invert();
  const box = new THREE.Box3();
  ankle.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    PART.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(INV, o.matrixWorld));
    box.union(PART);
  });
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.05, -0.12, -0.06), new THREE.Vector3(0.05, 0, 0.14));
  const f = {
    y0: box.min.y,
    y1: box.max.y,
    z0: box.min.z,
    z1: box.max.z,
    thigh: Math.abs(knee.position.y),
    shin: Math.abs(ankle.position.y),
  };
  model[key] = f;
  return f;
}

/**
 * The ankle that keeps a standing foot flat on the floor; once the shin leans well forward over the foot (the back
 * leg of a lunge, a kneel) the heel comes up and the foot rolls onto its ball and toes.
 */
export function standAnkle(th, k) {
  const shin = th + k;
  const heel = Math.max(0, shin - 0.45) * 0.85;
  return Math.max(-0.75, Math.min(0.9, -shin + heel));
}

/** How far below the hip the lowest point of the foot is, for thigh th, knee k, ankle a and sideways spread z. */
export function legDrop(f, th, k, a, z = 0) {
  const shin = th + k;
  const phi = shin + a;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  // The lowest corner once the chain has turned the foot phi about x: heel or toe, sole or instep.
  const low = Math.max(-(f.y0 * c - f.z0 * s), -(f.y0 * c - f.z1 * s), -(f.y1 * c - f.z0 * s), -(f.y1 * c - f.z1 * s));
  return (f.thigh * Math.cos(th) + f.shin * Math.cos(shin) + low) * Math.cos(z);
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The knee, between a and b, that puts the foot `want` below the hip (the nearer end if neither reaches). */
function kneeFor(f, th, z, want, a, b) {
  const miss = (k) => legDrop(f, th, k, standAnkle(th, k), z) - want;
  let ma = miss(a);
  const mb = miss(b);
  if (ma * mb > 0) return Math.abs(ma) <= Math.abs(mb) ? a : b;
  for (let i = 0; i < 18; i++) {
    const mid = (a + b) / 2;
    const mm = miss(mid);
    if (mm * ma > 0) {
      a = mid;
      ma = mm;
    } else {
      b = mid;
    }
  }
  return (a + b) / 2;
}

/**
 * Plant both feet. legs: [{ th, k, z, off }] for left and right as posed, where off is how much further the floor is
 * below that foot than below the hip (the whole body rolled to one side lifts one foot and sinks the other).
 * dip lowers the hip below the longer leg's reach (a breath, a settle): the knees take it, the feet stay put.
 * Returns { hip, kL, kR }: the hip height (the floor below the hip's origin) and the two knees that put the feet on it.
 * A knee is never left below the floor. A foot held well clear of the floor on purpose stays up.
 */
export function plantFeet(model, legs, dip = 0) {
  const fs = [footBox(model, -1), footBox(model, 1)];
  const drop = (i, k) => legDrop(fs[i], legs[i].th, k, standAnkle(legs[i].th, k), legs[i].z);
  // Each leg is longest with the shin hanging plumb below the knee.
  const plumb = legs.map((L) => Math.max(KNEE_MIN, -L.th));
  const longest = legs.map((L, i) => Math.max(drop(i, L.k), drop(i, plumb[i])) - L.off);
  // The longer leg stands on the floor, less any dip.
  let hip = Math.max(drop(0, legs[0].k) - legs[0].off, drop(1, legs[1].k) - legs[1].off) - dip;
  // A leg that cannot reach the floor even at its longest, by more than a step's give, is lifted on purpose.
  const lift = longest.map((d) => smooth(LIFT_FROM, LIFT_TO, hip - d));
  // Otherwise the hip comes down to meet it, and the other leg bends.
  for (let i = 0; i < 2; i++) if (lift[i] < 1) hip = Math.min(hip, hip + (longest[i] - hip) * (1 - lift[i]));
  // No knee is pushed into the floor.
  for (let i = 0; i < 2; i++) hip = Math.max(hip, fs[i].thigh * Math.cos(legs[i].th) * Math.cos(legs[i].z) + KNEE_CLEAR - legs[i].off);
  const out = legs.map((L, i) => {
    const want = hip + L.off;
    const have = drop(i, L.k);
    let k = L.k;
    // Too long for the floor: bend past plumb until the foot is on it. Short of it: bring the shin toward plumb.
    if (have > want) k = kneeFor(fs[i], L.th, L.z, want, Math.max(L.k, plumb[i]), KNEE_MAX);
    else if (have < want) k = kneeFor(fs[i], L.th, L.z, want, L.k, plumb[i]);
    return L.k + (k - L.k) * (1 - lift[i]);
  });
  return { hip, kL: out[0], kR: out[1] };
}

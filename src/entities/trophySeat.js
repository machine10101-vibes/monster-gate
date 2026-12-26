/**
 * Seats the horns, fins, crystals, fur and claws of a set (weaponModels.js trophies) on the fitted armour. They were
 * sculpted to stand on the surface the body had before the armour was fitted to it (armorFit.js), so each is moved by as
 * much as that surface moved under it, and stands as high above the armour as it was made to.
 */

/** Each joint's own place on its part's coarse grid, and the row the part's fit counts from. */
const JOINT = { head: [10, 0, 10], back: [13, 0, 9], shoulder: [6.5, 26, 7], forearm: [6.5, 14, 7], knee: [6.5, 15, 6.5], foot: [6.5, 4, 6.5] };

/** What a mount's height is measured from, for a point of the part: the limb's axis, or a middle under a dome. */
const MIDDLE = {
  head: (X, Y, c) => { c[0] = 10; c[1] = Math.min(Y, 6); c[2] = 10; },
  back: (X, Y, c) => { c[0] = X; c[1] = Y; c[2] = 9; },
  shoulder: (X, Y, c) => { c[0] = 6.5; c[1] = Math.min(Y, 22); c[2] = 7; },
  forearm: (X, Y, c) => { c[0] = 6.5; c[1] = Y; c[2] = 7; },
  knee: (X, Y, c) => { c[0] = 6.5; c[1] = Y; c[2] = 6.5; },
  foot: (X, Y, c) => { c[0] = 6.5; c[1] = Y; c[2] = 6.5; },
};

/** Half the width and depth of the block each part's armour is painted on: a piece much wider than one wraps round it. */
const HALF = { head: [7, 7], back: [7.8, 5], shoulder: [3.9, 3.9], forearm: [3.9, 3.9], knee: [3.9, 3.9], foot: [3.9, 3.9] };

const solid = ({ M, f, row0 }, X, Y, Z) => M.has(Math.floor(X * f), Math.floor((Y + row0) * f), Math.floor(Z * f));

/** How far out from `c` along `d` the solid of `s` ({ M, f voxels to a body voxel, row0 }) reaches, or -1. */
function reachOf(s, c, d) {
  for (let r = 15; r > 0; r -= 0.2) if (solid(s, c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r)) return r;
  return -1;
}

/** The value a share `k` of the way up a list. */
const rank = (list, k) => list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * k))];

/** The unit way out from the part's middle at a point, into `d`; returns the point's distance along it. */
function outward(at, X, Y, Z, c, d) {
  MIDDLE[at](X, Y, c);
  if (at === 'back') {
    d[0] = 0; d[1] = 0; d[2] = -1;
    return Math.abs(Z - c[2]);
  }
  d[0] = X - c[0]; d[1] = Y - c[1]; d[2] = Z - c[2];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  for (let k = 0; k < 3; k++) d[k] /= l;
  return l;
}

/**
 * How far the surface under a point moved from `was` to `now`: the middle of nine soundings round it, so that a stud or
 * a fin painted there does not count. Null where there is no armour under it.
 */
function surfaceMove(at, was, now) {
  const seen = new Map();
  const c = [0, 0, 0];
  const d = [0, 0, 0];
  const e = [0, 0, 0];
  return (X, Y, Z) => {
    const id = `${Math.round(X * 2)} ${Math.round(Y * 2)} ${Math.round(Z * 2)}`;
    if (seen.has(id)) return seen.get(id);
    const list = [];
    outward(at, X, Y, Z, c, d);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const from = at === 'back' ? [c[0] + a * 0.8, c[1] + b * 0.8, c[2]] : [c[0], c[1] + b * 0.7, c[2]];
        e[0] = at === 'back' ? 0 : d[0] + a * 0.18 * d[2];
        e[1] = d[1];
        e[2] = at === 'back' ? -1 : d[2] - a * 0.18 * d[0];
        const r0 = reachOf(was, from, e);
        const r1 = reachOf(now, from, e);
        if (r0 > 0 && r1 > 0) list.push(r1 - r0 * was.k);
      }
    const v = list.length ? rank(list, 0.5) : null;
    seen.set(id, v);
    return v;
  };
}

/** The same, evened out round the body and along it, for a piece that is bent: it must not tear where the armour steps. */
function evened(at, moved, usual) {
  const seen = new Map();
  const c = [0, 0, 0];
  return (X, Y, Z) => {
    const id = `${Math.round(X * 2)} ${Math.round(Y * 2)} ${Math.round(Z * 2)}`;
    if (seen.has(id)) return seen.get(id);
    MIDDLE[at](X, Y, c);
    const x = X - c[0];
    const z = Z - c[2];
    let sum = 0;
    let n = 0;
    for (let a = -4; a <= 4; a++) {
      const s = Math.sin(a * 0.16);
      const k = Math.cos(a * 0.16);
      const nx = at === 'back' ? X + a : c[0] + x * k + z * s;
      const nz = at === 'back' ? Z : c[2] + z * k - x * s;
      for (let b = -2; b <= 2; b++) {
        const w = (5 - Math.abs(a)) * (3 - Math.abs(b));
        sum += w * (moved(nx, Y + b, nz) ?? usual);
        n += w;
      }
    }
    seen.set(id, sum / n);
    return sum / n;
  };
}

function settle(o) {
  o.geometry.attributes.position.needsUpdate = true;
  o.geometry.computeBoundingBox();
  o.geometry.computeBoundingSphere();
}

const SEATS = new Map();
const HIDDEN = 'hidden';

/**
 * Seat a trophy's mesh. `r` is its sculpt ({ M, ox, oy, oz, size }), `at` the joint it hangs from, `unit` a body voxel's
 * size. `on` holds the two surfaces, `was()` the one it was sculpted to and `now` the fitted one, both { M, f, row0 }.
 * A shell that wraps round the body is let out or drawn in with it; a horn, a claw, an eye or a lantern moves as one
 * piece and keeps its shape. `key` names all that this depends on, so that it is worked out once for each.
 */
export function seatTrophy(group, r, at, on, unit, key) {
  const known = SEATS.get(key);
  if (known) {
    let n = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.attributes.position.array.set(known[n++]);
      settle(o);
    });
    return;
  }
  const [jx, jy, jz] = JOINT[at];
  const { sx, sy, sz, data } = r.M;
  if (typeof on.was === 'function') on.was = on.was();
  const moved = surfaceMove(at, on.was, on.now);
  const c = [0, 0, 0];
  const d = [0, 0, 0];
  // How much of a piece was clear of the armour, 0 to 1, over a sample of its voxels.
  const sample = (all) => all.filter((_, k) => k % Math.ceil(all.length / 240) === 0);
  const wasClear = (all) => {
    const some = sample(all);
    const [cx, , cz] = JOINT[at];
    const { k } = on.was;
    return some.reduce((n, p) => n + (solid(on.was, (p[0] - cx) / k + cx, p[1], (p[2] - cz) / k + cz) ? 0 : 1), 0) / some.length;
  };
  // How much farther out a piece has to go for as much of it to be clear again: a ridge painted where it is fixed lifts
  // it too. `by(p)` is how far each point goes so far, along `way`.
  const raise = (all, by, way) => {
    const some = sample(all);
    const free = wasClear(all) * some.length;
    let more = 0;
    for (; more < 2; more += 0.25) {
      const n = some.reduce((sum, p) => {
        const m = by(p) + more;
        return sum + (solid(on.now, p[0] + way[0] * m, p[1] + way[1] * m, p[2] + way[2] * m) ? 0 : 1);
      }, 0);
      if (n >= free) break;
    }
    return more;
  };
  // Which piece each voxel belongs to, and how far that piece moves: a step, or for one that wraps the body and is
  // bent with it, how far each point of it does.
  const piece = new Int32Array(data.length);
  const moves = [null];
  const todo = [];
  for (let s = 0; s < data.length; s++) {
    if (!data[s] || piece[s]) continue;
    const id = moves.length;
    piece[s] = id;
    todo.push(s);
    const all = [];
    let near = Infinity;
    const lo = [Infinity, Infinity];
    const hi = [-Infinity, -Infinity];
    while (todo.length) {
      const i = todo.pop();
      const x = i % sx;
      const y = Math.floor(i / sx) % sy;
      const z = Math.floor(i / (sx * sy));
      const X = ((x + 0.5 - r.ox) * r.size) / unit + jx;
      const Y = ((y + 0.5 - r.oy) * r.size) / unit + jy;
      const Z = ((z + 0.5 - r.oz) * r.size) / unit + jz;
      lo[0] = Math.min(lo[0], X); hi[0] = Math.max(hi[0], X);
      lo[1] = Math.min(lo[1], Z); hi[1] = Math.max(hi[1], Z);
      const h = outward(at, X, Y, Z, c, d);
      near = Math.min(near, h);
      all.push([X, Y, Z, h]);
      for (let dz = -1; dz <= 1; dz++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (x + dx < 0 || y + dy < 0 || z + dz < 0 || x + dx >= sx || y + dy >= sy || z + dz >= sz) continue;
            const k = i + dx + sx * (dy + sy * dz);
            if (data[k] && !piece[k]) { piece[k] = id; todo.push(k); }
          }
    }
    // On a helm, what the painter had drawn over altogether (a pad under a toad's eye) is not brought out.
    if (at === 'head' && wasClear(all) < 0.08) { moves.push(HIDDEN); continue; }
    if (hi[0] - lo[0] > HALF[at][0] * 1.25 || hi[1] - lo[1] > HALF[at][1] * 1.25) {
      const under = all.filter((_, k) => k % 7 === 0).map((p) => moved(p[0], p[1], p[2])).filter((v) => v !== null);
      // Round a limb or a helm it is a cage, a cuff or a crown, let out evenly all round; down a back it follows the armour.
      const even = under.length ? rank(under, 0.85) : 0;
      const by = at === 'back' ? evened(at, moved, even) : () => even;
      const lift = raise(all, (p) => { outward(at, p[0], p[1], p[2], c, d); return by(p[0], p[1], p[2]); }, d);
      moves.push((X, Y, Z) => by(X, Y, Z) + lift);
      continue;
    }
    // The root is whatever of the piece lies closest to the body's middle. It is seated by the higher part of the surface
    // under it, so that a plate lying across an uneven one is not half buried in it.
    const far = [];
    const way = [0, 0, 0];
    for (const p of all) {
      if (p[3] > near + 1) continue;
      const v = moved(p[0], p[1], p[2]);
      if (v !== null) far.push(v);
      outward(at, p[0], p[1], p[2], c, d);
      for (let k = 0; k < 3; k++) way[k] += d[k];
    }
    const l = Math.hypot(...way) || 1;
    for (let k = 0; k < 3; k++) way[k] /= l;
    let by = far.length ? rank(far, 0.85) : 0;
    if (far.length) by += raise(all, () => by, way);
    moves.push(way.map((v) => v * by * unit));
  }
  const kept = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const nor = o.geometry.attributes.normal;
    const of = o.geometry.userData.of;
    for (let i = 0; i < pos.count; i += 4) {
      // Four corners to a face; unless the mesh says which voxel it belongs to, that is half a voxel in from its middle.
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (let k = 0; k < 4; k++) { mx += pos.getX(i + k) / 4; my += pos.getY(i + k) / 4; mz += pos.getZ(i + k) / 4; }
      const x = Math.floor(mx / r.size + r.ox - nor.getX(i) * 0.5);
      const y = Math.floor(my / r.size + r.oy - nor.getY(i) * 0.5);
      const z = Math.floor(mz / r.size + r.oz - nor.getZ(i) * 0.5);
      const move = moves[piece[of ? of[i / 4] : x + sx * (y + sy * z)]];
      for (let k = i; k < i + 4; k++) {
        if (move === HIDDEN) pos.setXYZ(k, mx, my, mz);
        else if (Array.isArray(move)) pos.setXYZ(k, pos.getX(k) + move[0], pos.getY(k) + move[1], pos.getZ(k) + move[2]);
        else {
          const X = pos.getX(k) / unit + jx;
          const Y = pos.getY(k) / unit + jy;
          const Z = pos.getZ(k) / unit + jz;
          const by = move(X, Y, Z) * unit;
          outward(at, X, Y, Z, c, d);
          pos.setXYZ(k, pos.getX(k) + d[0] * by, pos.getY(k) + d[1] * by, pos.getZ(k) + d[2] * by);
        }
      }
    }
    kept.push(pos.array.slice());
    settle(o);
  });
  if (SEATS.size > 200) SEATS.clear();
  SEATS.set(key, kept);
}

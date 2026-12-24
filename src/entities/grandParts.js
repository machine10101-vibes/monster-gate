/**
 * Small things sculpted again and again on what the bosses of Castle Hollowmere and the Loomdeep leave: skulls, grave
 * lamps, mushrooms, webs, bees, a centipede's body, the black sun. `H` is the house (grandHouse.js) whose colours they
 * take; `f` is any sheet of forgeKit's or regalia's.
 */
import { hash3 } from '../engine/voxel.js';
import { met, tone, lerp, track, disc, chain, smooth } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';
import { HOUSE, at } from './grandHouse.js';

export const TAU = Math.PI * 2;
export const round = (n, fn, o = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + o; fn(Math.cos(a), Math.sin(a), i, a); } };
export const both = (fn) => { fn(-1); fn(1); };

/**
 * Drop what hangs in the air: all but the largest piece of a finished sculpt. `least` keeps the pieces that have that
 * many voxels too (they rest on the hunter, or on the piece below), and counts voxels that meet at a corner as joined,
 * so that nets stay whole. `lost` is the size of the largest piece that went.
 */
export function tidy(r, least = 0) {
  const { M } = r, d = M.data, of = new Int32Array(d.length), runs = [0], steps = [];
  for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (least ? x || y || z : Math.abs(x) + Math.abs(y) + Math.abs(z) === 1) steps.push(x + (y + z * M.sy) * M.sx);
  for (let i = 0; i < d.length; i++) {
    if (!d[i] || of[i]) continue;
    const run = [i]; of[i] = runs.length;
    for (const c of run) for (const s of steps) if (d[c + s] && !of[c + s]) { of[c + s] = runs.length; run.push(c + s); }
    runs.push(run.length);
  }
  const most = Math.max(...runs), keep = runs.map((n) => n && (n === most || (least && n >= least)));
  if (runs.length > 2) for (let i = 0; i < d.length; i++) if (d[i] && !keep[of[i]]) d[i] = 0;
  r.lost = Math.max(0, ...runs.filter((n, i) => i && !keep[i]));
  return r;
}

/* ------------------------------ parts ------------------------------ */

/** A house's hard surface, soft surface and metal as paint for blocks (B), eggs (O) and tubes (T). */
export const pB = (H, k = 1, w = 'plate') => (x, y, z, e) => (e < 0.55 ? H.trimT() : H[w](x + y * 0.6, z + y * 0.3, k));
export const pO = (H, k = 1, w = 'plate') => (dx, dy, dz, x, y, z) => H[w](x + y * 0.6, z, k + dz * 0.1);
export const pT = (H, k = 1, w = 'plate') => (t, q, x, y, z, side) => H[w](x + y * 0.6, z, k * (side > 0 ? 1.05 : 0.95));
export const tusk = (f, H, pts, r) => f.tube(pts, [r, 0.35], H.tusk);
export const stud = (f, H, x, z, r = 1) => { const y = f.top(x, z); both((k) => f.orb(x, k * y, z, r, 0.9, r, (dx, dy, dz) => H.trimT(dx - dz < -0.3 ? 1.25 : 0.95))); };
/** The house's mark on both faces of what stands at (x, z). */
export const signOn = (f, H, x, z, r, one, two) => f.face(x - r, z - r, x + r, z + r, (px, pz) => H.sign(px - x, pz - z, r, one, two));

/** A skull looking out of both faces, the house's fire in its eyes. */
export function skull(f, H, x, y, z, s, { jaw = true, thick = 1, bone = null } = {}) {
  const [lo, mid, , hi] = bone ?? [H.bone[0], H.bone[2], H.bone[2], H.bone[3]];
  f.orb(x, y, z, 4 * s, 3.4 * s * thick, 3.9 * s, (dx, dy, dz) => {
    if (Math.abs(dy) > 0.34) {
      const e = Math.hypot((Math.abs(dx) - 0.42) * 1.05, (dz + 0.1 - Math.abs(dx) * 0.3) * 1.2);
      if (e < 0.26) return H.fire(1 - e * 3);
      if (e < 0.36 || (Math.abs(dx) < 0.13 && dz < -0.32 && dz > -0.66)) return lo;
    }
    return tone(mid, 0.98 + dz * 0.16);
  }, 2.3);
  const row = (zz, hz) => f.block(x, y, zz, 2.5 * s, 2.7 * s * thick, hz, (px) => (wrapT((px - x) / s + 0.5, 1) < 0.24 ? lo : hi), 0.5);
  row(z - 3.9 * s, 1.1 * s);
  if (jaw) { f.block(x, y, z - 5.1 * s, 2.2 * s, 2 * s * thick, 0.6 * s, () => H.fire(0.4), 0.2); row(z - 6.2 * s, 1 * s); }
}
/** Mushrooms: a pale stem, a violet cap with light in its gills. */
export function shroom(f, H, x, y, z, r, h, lean = 0) {
  f.tube([[x, y, z], [x + lean * 0.4, y, z + h * 0.6], [x + lean, y, z + h]], [r * 0.34, r * 0.26], H.bone[3]);
  f.orb(x + lean, y, z + h, r, r, r * 0.72, (dx, dy, dz, px, py, pz) => (dz < -0.3 ? H.fire(0.75) : hash3(Math.floor(px / 1.3), Math.floor(py / 1.3), Math.floor(pz / 1.3), 81) > 0.8 ? H.fire(0.95) : tone(H.extra[1], 1 + dz * 0.4)));
}
/** A many-legged body along a path of [x, z]: plates lapped tail to head, a leg out of each side of every one. */
export function crawler(f, H, path, n, r, leg, { cy = 0, k0 = 0 } = {}) {
  const w = track(path);
  for (let i = 0; i < n; i++) {
    const q = w(i / (n - 1)), s = r * (0.7 + 0.3 * Math.sin((i / (n - 1)) * Math.PI));
    if (leg) both((k) => f.tube([[q.x + q.dz * k * s * 0.7, cy, q.z - q.dx * k * s * 0.7], [q.x + q.dz * k * (s + leg * 0.6) + q.dx, cy, q.z - q.dx * k * (s + leg * 0.6) + q.dz], [q.x + q.dz * k * (s + leg) - q.dx * 1.4, cy, q.z - q.dx * k * (s + leg) - q.dz * 1.4]], [0.95, 0.35], (t) => (t > 0.7 ? H.bone[3] : at(H.soft, 0.7))));
    f.orb(q.x, cy, q.z, s, s * 0.8, s * 0.95, (dx, dy, dz) => { const a = dx * q.dx + dz * q.dz; return a > 0.62 ? at(H.hard, 0.95) : a < -0.55 ? H.extra[0] : Math.abs(dx * q.dz - dz * q.dx) < 0.16 ? H.extra[2] : at(H.hard, 0.55 + a * 0.2 + (k0 && i % k0 === 0 ? 0.2 : 0)); });
  }
  return w;
}
/** A web in the plane of the weapon: a hoop, its spokes and the turns between them. */
export function web(f, cx, cz, r, c, { n = 8, turns = 4, h = 0.45, cy = 0, rim = 0, hub = null } = {}) {
  f.slab(cx - r, cz - r, cx + r, cz + r, disc(cx, cz, r), h, (d, y, x, z) => {
    const q = Math.hypot(x - cx, z - cz), a = Math.atan2(z - cz, x - cx) * (n / TAU), e = Math.abs(wrapT(a, 1) - 0.5);
    if (hub && q < r * 0.14) return hub;
    if (d < rim || (0.5 - e) * (q * TAU) / n < 0.42) return c;
    return Math.abs(wrapT((q / r) * (1 + (0.25 - e * e) * -0.5 + 0.12) * turns, 1) - 0.5) < (0.42 * turns) / r ? c : null;
  }, { cy });
}
/** Honey, blood or venom running down from (x, z). */
export const drip = (f, H, x, y, z, l, r = 0.8, h = 0.75) => { f.tube([[x, y, z], [x, y, z - l]], [r * 0.6, r * 0.5], (t, q) => H.fire(h - q * 0.2), { curve: false }); f.orb(x, y, z - l, r, r, r * 1.3, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : h)); };

/** A slot from (x0, z0) to (x1, z1), r to either side. */
export const bar2 = (x0, z0, x1, z1, r) => (x, z) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - r; };
/** A chain on a core as thin as a hair, so that every link holds to the next. */
export const links = (f, pts, c, r = 0.9) => { f.tube(pts, r * 0.42, met(tone(c, 0.7))); chain(f, pts, c, r); };
/** A line of light down both faces of something round, along [x, z] points, `w` wide. */
export function vein(f, H, path, w = 0.55, h = 0.8) {
  const pts = smooth(path, 8), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
  f.face(Math.min(...xs) - w, Math.min(...zs), Math.max(...xs) + w, Math.max(...zs), (x, z) => {
    let d = 9;
    for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return d < w ? H.fire(h + 0.2 - d * 0.3) : null;
  });
}
/** A lantern of iron and grave light, `s` across. */
export function lamp(f, H, x, y, z, s) {
  f.lathe(z - s, z + s, s * 0.62, (q, ang, k) => H.fire(0.95 - k * 0.4), { cx: x, cy: y });
  for (const [a, b, r] of [[-s * 1.24, -s * 0.94, 0.94], [s * 0.94, s * 1.24, 0.94]]) f.lathe(z + a, z + b, s * r, H.trimT(), { cx: x, cy: y });
  f.lathe(z + s * 1.2, z + s * 2, (q) => s * 0.86 * (1 - (q - z - s * 1.2) / (s * 0.9)), H.trimT(0.85), { cx: x, cy: y });
  round(4, (c, q) => f.tube([[x + c * s * 0.82, y + q * s * 0.82, z - s], [x + c * s * 0.82, y + q * s * 0.82, z + s]], 0.32 + s * 0.05, H.trimT(1.1), { curve: false }), 0.78);
}
/** A small skull with crow's feathers at the tip of a bow. */
export function plumeSkull(f, H, k) { f.orb(-11.6, 0, k * 52, 2.4, 2.2, 2.4, (dx, dy, dz) => (Math.abs(dy) > 0.4 && Math.hypot(Math.abs(dx) - 0.42, dz) < 0.3 ? H.fire(0.9) : 0xccb890)); }
/** A bee, or a hornet of the matriarch's, sitting on the thing. */
export function bee(f, x, y, z, s) {
  f.orb(x, y, z, s, s * 0.8, s * 0.8, (dx) => (wrapT(dx * 1.9 + 0.2, 1) < 0.42 ? 0x24160c : 0xf0b030));
  f.orb(x + s * 1.1, y, z, s * 0.5, s * 0.5, s * 0.5, 0x24160c);
  for (const k of [-1, 1]) f.orb(x + s * 0.1, y + k * s * 0.5, z + s * 0.9, s * 0.8, s * 0.34, s * 0.5, 0xf4f0dc);
}
export function wasp(f, H, x, y, z, s) { bee(f, x, y, z, s); f.tube([[x - s * 0.8, y, z], [x - s * 2, y, z - s * 0.5]], [s * 0.3, 0.3], H.fire(0.8), { curve: false }); }

/** The black sun of Corvane: a dark disc, a crown of fire and gold rays, in the plane of the weapon. */
export function blackSun(f, x, z, r, y = 2, { rays = 12, cy = 0 } = {}) {
  f.slab(x - r * 1.7, z - r * 1.7, x + r * 1.7, z + r * 1.7, (px, pz) => { const q = Math.hypot(px - x, pz - z), e = Math.abs(wrapT(Math.atan2(pz - z, px - x) * (rays / TAU), 1) - 0.5) * 2; return q - r * (1.06 + (1 - e) ** 1.4 * 0.6); }, (d, px, pz) => y * (Math.hypot(px - x, pz - z) < r * 0.72 ? 1 : 0.7), (d, yy, px, pz) => { const q = Math.hypot(px - x, pz - z) / r; return q < 0.7 ? 0x0c0810 : q < 0.8 ? HOUSE.sunlessduke.fire(1) : q < 1 ? HOUSE.sunlessduke.fire(0.62) : q < 1.1 ? HOUSE.sunlessduke.fire(0.3) : met(d < 0.4 ? 0xf8e0a0 : 0xe4b860); }, { cy });
}

/** A moth's wing with an eye on it, out of `root`: `a` leans it from +z toward the side k. */
export const mothwing = (f, k, root, r, a, y = 0, spot = true) => {
  const H = HOUSE.lumivane;
  const cx = root[0] + Math.sin(a) * r * k, cz = root[1] + Math.cos(a) * r;
  f.slab(cx - r * 1.2, cz - r * 1.2, cx + r * 1.2, cz + r * 1.2, (x, z) => { const dx = x - root[0], dz = z - root[1], u = (dx * Math.sin(a) * k + dz * Math.cos(a)) / (r * 1.9), v = (dx * Math.cos(a) * k - dz * Math.sin(a)) / r; return u <= 0 ? 1 : (Math.abs(v) - Math.sin(Math.min(1, u) * Math.PI * 0.86) ** 0.7 * (0.72 + u * 0.24) + (u > 1 ? 9 : 0) + Math.sin(Math.atan2(v, u) * 16) * 0.04 * u) * r * 0.7; }, 0.55, (d, yy, x, z) => {
    const e = Math.hypot(x - lerp(root[0], cx, 1.2), z - lerp(root[1], cz, 1.2)) / r, q = Math.hypot(x - root[0], z - root[1]);
    if (d < 0.6) return at(H.soft, 0.95);
    if (spot && e < 0.16) return H.fire(0.95); if (spot && e < 0.3) return H.extra[0]; if (spot && e < 0.38) return H.fire(0.5);
    return d < 1.7 ? H.extra[1] : wrapT(q * 0.24 + Math.sin(Math.atan2(x - root[0], z - root[1]) * 14) * 0.1, 1) < 0.24 ? at(H.soft, 0.3) : at(H.soft, 0.62);
  }, { cy: y });
};

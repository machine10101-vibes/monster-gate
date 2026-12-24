/**
 * The weapons of Castle Hollowmere and the Loomdeep, five from each of their twenty bosses: a great sword, a maul, a
 * longbow, a staff and a dagger, sculpted at the fine grain of forgeKit.js out of what the boss was made of
 * (src/entities/grandHouse.js). Their rows are in src/data/grandGear.js.
 *
 * The forms at the head of the file are the five weapon types. BIND says how each house guards, collars and ends a
 * weapon, and FORGED_GRAND holds the weapons, house by house.
 */
import { hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, prof, line, saw, track, ring, gem, plume, horn, flame, chain, disc, poly, less, any, smooth } from './forgeKit.js';
import { sword, bow, wing, tuft, rose, taper, wrapT } from './forgedBeasts.js';
import { HOUSE, at, cell } from './grandHouse.js';

const TAU = Math.PI * 2;
const round = (n, fn, o = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + o; fn(Math.cos(a), Math.sin(a), i, a); } };
const both = (fn) => { fn(-1); fn(1); };

/* ------------------------------ parts ------------------------------ */

/** A house's hard surface, soft surface and metal as paint for blocks (B), eggs (O) and tubes (T). */
const pB = (H, k = 1, w = 'plate') => (x, y, z, e) => (e < 0.55 ? H.trimT() : H[w](x + y * 0.6, z + y * 0.3, k));
const pO = (H, k = 1, w = 'plate') => (dx, dy, dz, x, y, z) => H[w](x + y * 0.6, z, k + dz * 0.1);
const pT = (H, k = 1, w = 'plate') => (t, q, x, y, z, side) => H[w](x + y * 0.6, z, k * (side > 0 ? 1.05 : 0.95));
const tusk = (f, H, pts, r) => f.tube(pts, [r, 0.35], H.tusk);
const stud = (f, H, x, z, r = 1) => { const y = f.top(x, z); both((k) => f.orb(x, k * y, z, r, 0.9, r, (dx, dy, dz) => H.trimT(dx - dz < -0.3 ? 1.25 : 0.95))); };
/** The house's mark on both faces of what stands at (x, z). */
const signOn = (f, H, x, z, r, one, two) => f.face(x - r, z - r, x + r, z + r, (px, pz) => H.sign(px - x, pz - z, r, one, two));

/** A skull looking out of both faces, the house's fire in its eyes. */
function skull(f, H, x, y, z, s, { jaw = true, thick = 1, bone = null } = {}) {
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
function shroom(f, H, x, y, z, r, h, lean = 0) {
  f.tube([[x, y, z], [x + lean * 0.4, y, z + h * 0.6], [x + lean, y, z + h]], [r * 0.34, r * 0.26], H.bone[3]);
  f.orb(x + lean, y, z + h, r, r, r * 0.72, (dx, dy, dz, px, py, pz) => (dz < -0.3 ? H.fire(0.75) : hash3(Math.floor(px / 1.3), Math.floor(py / 1.3), Math.floor(pz / 1.3), 81) > 0.8 ? H.fire(0.95) : tone(H.extra[1], 1 + dz * 0.4)));
}
/** A many-legged body along a path of [x, z]: plates lapped tail to head, a leg out of each side of every one. */
function crawler(f, H, path, n, r, leg, { cy = 0, k0 = 0 } = {}) {
  const w = track(path);
  for (let i = 0; i < n; i++) {
    const q = w(i / (n - 1)), s = r * (0.7 + 0.3 * Math.sin((i / (n - 1)) * Math.PI));
    if (leg) both((k) => f.tube([[q.x + q.dz * k * s * 0.7, cy, q.z - q.dx * k * s * 0.7], [q.x + q.dz * k * (s + leg * 0.6) + q.dx, cy, q.z - q.dx * k * (s + leg * 0.6) + q.dz], [q.x + q.dz * k * (s + leg) - q.dx * 1.4, cy, q.z - q.dx * k * (s + leg) - q.dz * 1.4]], [0.95, 0.35], (t) => (t > 0.7 ? H.bone[3] : at(H.soft, 0.7))));
    f.orb(q.x, cy, q.z, s, s * 0.8, s * 0.95, (dx, dy, dz) => { const a = dx * q.dx + dz * q.dz; return a > 0.62 ? at(H.hard, 0.95) : a < -0.55 ? H.extra[0] : Math.abs(dx * q.dz - dz * q.dx) < 0.16 ? H.extra[2] : at(H.hard, 0.55 + a * 0.2 + (k0 && i % k0 === 0 ? 0.2 : 0)); });
  }
  return w;
}
/** A web in the plane of the weapon: a hoop, its spokes and the turns between them. */
function web(f, cx, cz, r, c, { n = 8, turns = 4, h = 0.45, cy = 0, rim = 0, hub = null } = {}) {
  f.slab(cx - r, cz - r, cx + r, cz + r, disc(cx, cz, r), h, (d, y, x, z) => {
    const q = Math.hypot(x - cx, z - cz), a = Math.atan2(z - cz, x - cx) * (n / TAU), e = Math.abs(wrapT(a, 1) - 0.5);
    if (hub && q < r * 0.14) return hub;
    if (d < rim || (0.5 - e) * (q * TAU) / n < 0.42) return c;
    return Math.abs(wrapT((q / r) * (1 + (0.25 - e * e) * -0.5 + 0.12) * turns, 1) - 0.5) < (0.42 * turns) / r ? c : null;
  }, { cy });
}
/** Honey, blood or venom running down from (x, z). */
const drip = (f, H, x, y, z, l, r = 0.8, h = 0.75) => { f.tube([[x, y, z], [x, y, z - l]], [r * 0.6, r * 0.5], (t, q) => H.fire(h - q * 0.2), { curve: false }); f.orb(x, y, z - l, r, r, r * 1.3, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : h)); };

/** A slot from (x0, z0) to (x1, z1), r to either side. */
const bar2 = (x0, z0, x1, z1, r) => (x, z) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - r; };
/** A chain on a core as thin as a hair, so that every link holds to the next. */
const links = (f, pts, c, r = 0.9) => { f.tube(pts, r * 0.42, met(tone(c, 0.7))); chain(f, pts, c, r); };
/** A line of light down both faces of something round, along [x, z] points, `w` wide. */
function vein(f, H, path, w = 0.55, h = 0.8) {
  const pts = smooth(path, 8), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
  f.face(Math.min(...xs) - w, Math.min(...zs), Math.max(...xs) + w, Math.max(...zs), (x, z) => {
    let d = 9;
    for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return d < w ? H.fire(h + 0.2 - d * 0.3) : null;
  });
}
/** A lantern of iron and grave light, `s` across. */
function lamp(f, H, x, y, z, s) {
  f.lathe(z - s, z + s, s * 0.62, (q, ang, k) => H.fire(0.95 - k * 0.4), { cx: x, cy: y });
  for (const [a, b, r] of [[-s * 1.24, -s * 0.94, 0.94], [s * 0.94, s * 1.24, 0.94]]) f.lathe(z + a, z + b, s * r, H.trimT(), { cx: x, cy: y });
  f.lathe(z + s * 1.2, z + s * 2, (q) => s * 0.86 * (1 - (q - z - s * 1.2) / (s * 0.9)), H.trimT(0.85), { cx: x, cy: y });
  round(4, (c, q) => f.tube([[x + c * s * 0.82, y + q * s * 0.82, z - s], [x + c * s * 0.82, y + q * s * 0.82, z + s]], 0.32 + s * 0.05, H.trimT(1.1), { curve: false }), 0.78);
}
/** A small skull with crow's feathers at the tip of a bow. */
function plumeSkull(f, H, k) { f.orb(-11.6, 0, k * 52, 2.4, 2.2, 2.4, (dx, dy, dz) => (Math.abs(dy) > 0.4 && Math.hypot(Math.abs(dx) - 0.42, dz) < 0.3 ? H.fire(0.9) : 0xccb890)); }
/** A bee, or a hornet of the matriarch's, sitting on the thing. */
function bee(f, x, y, z, s) {
  f.orb(x, y, z, s, s * 0.8, s * 0.8, (dx) => (wrapT(dx * 1.9 + 0.2, 1) < 0.42 ? 0x24160c : 0xf0b030));
  f.orb(x + s * 1.1, y, z, s * 0.5, s * 0.5, s * 0.5, 0x24160c);
  for (const k of [-1, 1]) f.orb(x + s * 0.1, y + k * s * 0.5, z + s * 0.9, s * 0.8, s * 0.34, s * 0.5, 0xf4f0dc);
}
function wasp(f, H, x, y, z, s) { bee(f, x, y, z, s); f.tube([[x - s * 0.8, y, z], [x - s * 2, y, z - s * 0.5]], [s * 0.3, 0.3], H.fire(0.8), { curve: false }); }

/* ------------------------------ forms ------------------------------ */

const NONE = () => [() => 0, () => 0];
/** An edge as fn(t, a): the shared forms hand on `t` alone, so the length along the path is worked out here. */
const along = (fn, path) => { if (typeof fn !== 'function') return fn; let n = 0; for (let i = 1; i < path.length; i++) n += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); return (t, a) => fn(t, a ?? t * n); };
/** The finished thing without whatever came loose from it. */
const tidy = (r) => {
  const { M } = r, d = M.data, steps = [1, M.sx, M.sx * M.sy].flatMap((n) => [n, -n]), of = new Int32Array(d.length);
  let best = 0, most = 0, n = 0;
  for (let i = 0; i < d.length; i++) {
    if (!d[i] || of[i]) continue;
    const run = [i]; of[i] = ++n;
    for (const c of run) for (const s of steps) if (d[c + s] && !of[c + s]) { of[c + s] = n; run.push(c + s); }
    if (run.length > most) { most = run.length; best = n; }
  }
  if (n > 1) for (let i = 0; i < d.length; i++) if (d[i] && of[i] !== best) d[i] = 0;
  r.loose = n - 1;
  return r;
};
const blade = (H, o) => () => tidy(sword({ ...H, ...BIND[H.id] }, { ...o, l: along(o.l, o.path), r: along(o.r, o.path), skin: o.skin ?? H.skin({ cut: o.keen ?? 0, body: o.body, vein: o.vein, veinAt: o.veinAt, from: o.from, to: o.to, wide: o.wide }) })());
/** A two-handed hammer; `head(f, Z)` is sculpted round (0, 0, Z), 26 out along x and 13 along y. */
const maul = (H, head, { z1 = 84 } = {}) => () => {
  const K = 2, Z = 90, f = forge({ K, x: 34, y: 19, z: [-20, 130] }), B = BIND[H.id];
  f.lathe(-12, z1, 2.3, H.haft);
  for (const [a, c] of [[-9, 16], [30, 50]]) { f.lathe(a, c, 2.8, H.wrap); ring(f, a, 2.6, H.ring); ring(f, c, 2.6, H.ring); }
  B.pommel(f, -11, 1.15);
  B.collar(f, Z - 22, Z - 11);
  head(f, Z);
  return tidy(f.done({ size: (0.015 / K) * 0.88 }));
};
const longbow = (H, o) => () => tidy(bow({ ...H, ...BIND[H.id] }, { teeth: NONE, skin: (p) => H.plate(p.s, p.a, p.s > 0 ? 1.08 : 0.92), string: H.trim[1], ...o, l: along(o.l ?? taper(2.7, 0.85), o.limb), r: along(o.r ?? taper(2.7, 0.85), o.limb) })());
/** A war staff; `head(f)` stands above z 88. */
const staff = (H, head, { z1 = 92, foot = true } = {}) => () => {
  const f = forge({ K: 2.2, x: 21, y: 18, z: [-32, 136] }), B = BIND[H.id];
  f.lathe(-20, z1, 1.95, H.haft);
  f.lathe(-7, 31, 2.35, H.wrap);
  for (const z of [-7.4, 11.4, 31.4, 54, 74]) ring(f, z, 2, H.ring, { w: 1 });
  if (foot) { f.tube([[0, 0, -19], [0, 0, -31]], [2.4, 0.35], H.tusk, { curve: false }); ring(f, -20, 2.3, H.ring, { w: 1.4 }); }
  if (z1 >= 90) B.collar(f, 79, 91);
  head(f, 92);
  return f.done({ whole: true });
};
const dagger = (H, o) => () => {
  const f = forge({ K: 3, x: o.x ?? 16, y: 8, z: [-20, 57] }), B = BIND[H.id];
  if (o.path) f.blade({ path: o.path, l: o.l, r: o.r ?? o.l, h: o.h ?? H.h * 0.72, bevel: o.bevel ?? 1.9 }, o.skin ?? H.skin({ cut: o.keen ?? 0, vein: o.vein ?? 0.4, wide: o.wide ?? 1.5, body: o.body, veinAt: o.veinAt, from: o.from, to: o.to }));
  f.lathe(6, 12, 1.5, H.trimLo);
  f.lathe(-6, 7, (z) => 1.75 + Math.sin(((z + 6) / 13) * Math.PI) * 0.22, H.wrap);
  ring(f, -5.6, 1.7, H.ring, { w: 0.8 }); ring(f, 6.6, 1.7, H.ring, { w: 0.8 });
  (o.pommel ?? ((g) => B.pommel(g, -6.4, 0.66)))(f);
  if (o.guard !== null) (o.guard ?? ((g) => B.guard(g, 9, 0.5)))(f);
  o.extra?.(f, o.path && track(o.path));
  return tidy(f.done());
};

/* ------------------------------ how each house binds a weapon ------------------------------ */

const collarOf = (H, more) => (f, z0, z1) => { f.lathe(z0, z1, prof([z0, 2.4], [lerp(z0, z1, 0.4), 3.9], [z1, 2.8]), (z, ang) => H.plate(ang * 3.4, z)); ring(f, z0 + 0.6, 2.5, H.ring); ring(f, z1 - 0.8, 2.7, H.ring); more?.(f, z0, z1); };
const ballPommel = (H, r = 2.7) => (f, z, s = 1) => { f.lathe(z - 5 * s, z + 0.6, prof([z - 5 * s, 0.7 * s], [z - 3 * s, r * s], [z + 0.6, 1.8 * s]), (q, ang) => (Math.abs(q - z + 2.6 * s) < 0.5 * s ? H.trimT(1.1) : H.plate(ang * 3, q))); gem(f, 0, z - 2.6 * s, 1.1 * s, H.gem, { h: r * s * 0.9 }); };
const clawPommel = (H, heart = true) => (f, z, s = 1) => { if (heart) f.orb(0, 0, z - 3 * s, 2.1 * s, 2.1 * s, 2.4 * s, (dx, dy, dz) => H.fire(0.9 - Math.hypot(dx, dz) * 0.5)); round(4, (c, q) => tusk(f, H, [[c * 1.6 * s, q * 1.6 * s, z + 0.4], [c * 3.1 * s, q * 3.1 * s, z - 2.6 * s], [c * 0.9 * s, q * 0.9 * s, z - 7 * s]], 1.1 * s), 0.78); };
const bar = (f, H, z, s, w, { tip = 1.4, rise = 0 } = {}) => { f.slab(-w * s, z - 2.4 * s, w * s, z + (2.4 + rise) * s, any((x, q) => Math.max(Math.abs(x) - w * s + 1, Math.abs(q - z - (x / w) ** 2 * rise * 0.6) - 1.7 * s), disc(-(w - tip) * s, z + rise * 0.5 * s, tip * 1.6 * s), disc((w - tip) * s, z + rise * 0.5 * s, tip * 1.6 * s)), (d) => (1.6 + Math.min(1, d * 0.6)) * s, (d, y, x, q) => (d < 0.55 ? H.trimT() : H.plate(x, q))); };
const plumeGuard = (H, cols, n = 4, len = 14) => (f, z, s = 1) => { both((k) => { for (let i = n - 1; i >= 0; i--) plume(f, k * 1.5 * s, z - 0.6 + i * 0.4, k * (2.1 - i * 0.3), (len - i * 1.6) * s, 2 * s, cols, { h: 1.6 - i * 0.22, bend: k * 1.6 * s }); }); f.lathe(z - 2.6 * s, z + 2.8 * s, 3.2 * s, (q) => H.trimT(Math.abs(q - z) > 1.8 * s ? 1.15 : 0.85)); gem(f, 0, z, 1.7 * s, H.gem, { rim: H.trim[1], h: 3 * s }); };

const h = HOUSE;
const RAVEN = { lo: 0x161c28, mid: 0x2c3a52, hi: 0x8294b6, vein: 0xc4d2e6 };
const PETALS = { lo: 0xf6d0da, mid: 0xfff0f4, hi: 0xcc6a90, vein: 0xe08aac };
const CLEAR = { skin: 0x9ab088, hi: 0xd0a42e, bone: 0xa0761c };
const BAT = { skin: 0x3a0818, hi: 0x86142a, bone: horn(0x100c16, 0x483c56, 0xf0c468) };
const MOTHY = (H, spot = true) => (f, k, root, r, a, y = 0) => {
  // One wing with an eye on it: `a` leans it from +z toward the side k.
  const cx = root[0] + Math.sin(a) * r * k, cz = root[1] + Math.cos(a) * r;
  f.slab(cx - r * 1.2, cz - r * 1.2, cx + r * 1.2, cz + r * 1.2, (x, z) => { const dx = x - root[0], dz = z - root[1], u = (dx * Math.sin(a) * k + dz * Math.cos(a)) / (r * 1.9), v = (dx * Math.cos(a) * k - dz * Math.sin(a)) / r; return u <= 0 ? 1 : (Math.abs(v) - Math.sin(Math.min(1, u) * Math.PI * 0.86) ** 0.7 * (0.72 + u * 0.24) + (u > 1 ? 9 : 0) + Math.sin(Math.atan2(v, u) * 16) * 0.04 * u) * r * 0.7; }, 0.55, (d, yy, x, z) => {
    const e = Math.hypot(x - lerp(root[0], cx, 1.2), z - lerp(root[1], cz, 1.2)) / r, q = Math.hypot(x - root[0], z - root[1]);
    if (d < 0.6) return at(H.soft, 0.95);
    if (spot && e < 0.16) return H.fire(0.95); if (spot && e < 0.3) return H.extra[0]; if (spot && e < 0.38) return H.fire(0.5);
    return d < 1.7 ? H.extra[1] : wrapT(q * 0.24 + Math.sin(Math.atan2(x - root[0], z - root[1]) * 14) * 0.1, 1) < 0.24 ? at(H.soft, 0.3) : at(H.soft, 0.62);
  }, { cy: y });
};
const mothwing = MOTHY(h.lumivane);

const BIND = {
  gravewright: { pommel: ballPommel(h.gravewright), collar: collarOf(h.gravewright), guard(f, z, s = 1) { bar(f, h.gravewright, z, s, 11, { rise: -2 }); both((k) => { f.tube([[k * 9.4 * s, 0, z], [k * 10 * s, 0, z - 6 * s]], [1 * s, 0.35], h.gravewright.trimT(), { curve: false }); }); skull(f, h.gravewright, 0, 0, z + 0.6 * s, 0.9 * s, { jaw: false }); } },
  grimmaul: { pommel: clawPommel(h.grimmaul, false), collar: collarOf(h.grimmaul, (f, z0) => tuft(f, z0 + 4, 3, 9, [0x43372f, 0x7e6c5e, 0x2a211e], 13)), guard(f, z, s = 1) { both((k) => { for (const [a, b, r] of [[10, 8, 1.9], [12, 1, 1.6], [8, -5, 1.3]]) tusk(f, h.grimmaul, [[k * 2 * s, 0, z], [k * a * 0.7 * s, 0, z + b * 0.1 * s], [k * a * s, 0, z + b * s]], r * s); }); f.orb(0, 0, z, 4.8 * s, 3.5 * s, 3 * s, pO(h.grimmaul, 1, 'soften'), 1.9); tuft(f, z - 1, 3.2 * s, 5 * s, [0x43372f, 0x7e6c5e, 0x2a211e], 10); } },
  headsman: { pommel: (f, z, s = 1) => { f.lathe(z - 5 * s, z + 0.6, line([z - 5 * s, 2.2 * s], [z - 4 * s, 3 * s], [z - 1 * s, 2.7 * s], [z + 0.6, 1.8 * s]), (q, ang) => (wrapT(ang * 1.27, 1) < 0.14 ? h.headsman.trimLo : h.headsman.plate(ang * 3, q)), { sides: 6 }); }, collar: collarOf(h.headsman), guard(f, z, s = 1) { bar(f, h.headsman, z, s, 12, { tip: 1.8 }); both((k) => stud(f, h.headsman, k * 9.6 * s, z, 1 * s)); signOn(f, h.headsman, 0, z, 2.3 * s, h.headsman.trimT(1.2), h.headsman.fire(0.6)); } },
  sercorvin: { pommel: clawPommel(h.sercorvin), collar: collarOf(h.sercorvin, (f, z0) => both((y) => { for (let i = -2; i <= 2; i++) plume(f, i * 1.1, z0 + 3, Math.PI - i * 0.42, 13 - Math.abs(i) * 1.6, 1.8, RAVEN, { y: y * 2.4 }); })), guard: plumeGuard(h.sercorvin, RAVEN, 5, 15) },
  countess: { pommel: (f, z, s = 1) => { rose(f, 0, 0, z - 2.6 * s, 2.7 * s, [0x4c0a18, 0x9c182e, 0xe8646a]); round(4, (c, q) => f.tube([[c, q, z + 0.4], [c * 2.6 * s, q * 2.6 * s, z - 1 * s]], [0.8 * s, 0.4], met(0xe4b860)), 0.4); }, collar: collarOf(h.countess), guard(f, z, s = 1) { both((k) => { f.tube([[k * 1.4 * s, 0, z], [k * 6 * s, 0, z - 2.6 * s], [k * 10.6 * s, 0, z + 0.6 * s], [k * 9.6 * s, 0, z + 5 * s], [k * 6.6 * s, 0, z + 4 * s]], [1.5 * s, 0.6], (t) => met(wrapT(t * 9, 1) < 0.2 ? 0x946428 : 0xe4b860)); f.orb(k * 6.8 * s, 0, z + 3.8 * s, 1.1 * s, 1.1 * s, 1.1 * s, (dx, dy, dz) => lit(dz > 0.2 ? 0xffc8c8 : 0xf0283e)); }); rose(f, 0, 0, z, 3.4 * s, [0x4c0a18, 0x9c182e, 0xe8646a]); } },
  vorgrath: { pommel: ballPommel(h.vorgrath, 3), collar: collarOf(h.vorgrath), guard(f, z, s = 1) { both((k) => { wing(f, [k * 2 * s, z], [[k * 9 * s, z + 8 * s], [k * 13.4 * s, z + 3 * s], [k * 10 * s, z - 5 * s]], 0.4, { skin: 0x525764, hi: 0x8c92a0, bone: h.vorgrath.tusk }, { h: 0.9 * s, r: 1.7 * s }); }); f.orb(0, 0, z, 4 * s, 3.3 * s, 3.4 * s, pO(h.vorgrath, 1.1), 2.6); signOn(f, h.vorgrath, 0, z, 2.6 * s, 0x2a2e38); } },
  doctorthorne: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2.6 * s, 2.4 * s, 2.4 * s, 2.6 * s, (dx, dy, dz) => h.doctorthorne.fire(dz > 0.4 ? 0.2 : dx < -0.3 && dz > 0 ? 1 : 0.6)); f.lathe(z - 1.4 * s, z + 0.6, 1.8 * s, h.doctorthorne.trimT()); f.orb(0, 0, z - 5.4 * s, 1.1 * s, 1.1 * s, 1 * s, 0xb8a474); }, collar: collarOf(h.doctorthorne), guard(f, z, s = 1) { both((k) => f.tube([[k * 1.4 * s, 0, z - 0.6 * s], [k * 7 * s, 0, z - 1.6 * s], [k * 8.6 * s, 0, z - 5 * s], [k * 6 * s, 0, z - 7 * s]], [1.4 * s, 0.9 * s], h.doctorthorne.trimT())); f.block(0, 0, z, 3.4 * s, 2.8 * s, 2.2 * s, pB(h.doctorthorne), 0.8); gem(f, 0, z, 1.3 * s, h.doctorthorne.gem, { rim: 0xd8a848, h: 2.8 * s }); } },
  patchwork: { pommel: (f, z, s = 1) => { f.lathe(z - 5 * s, z + 0.4, 2.7 * s, (q, ang) => (wrapT(ang * 0.955, 1) < 0.1 ? h.patchwork.trimLo : h.patchwork.trimT(q < z - 4.2 * s ? 1.2 : 0.95)), { sides: 6 }); }, collar: collarOf(h.patchwork), guard(f, z, s = 1) { f.block(0, 0, z, 10 * s, 2.6 * s, 2 * s, pB(h.patchwork), 0.8); both((k) => { f.lathe(z - 3.4 * s, z + 3.4 * s, 2.4 * s, (q) => h.patchwork.trimT(Math.abs(q - z) > 2.4 * s ? 1.2 : 0.9), { cx: k * 9.6 * s, sides: 6 }); f.tube([[k * 9.6 * s, 0, z + 3 * s], [k * 9.6 * s, 0, z + 8 * s]], [1.1 * s, 0.8 * s], met(0xa2a8ba), { curve: false }); f.orb(k * 9.6 * s, 0, z + 8.6 * s, 1.5 * s, 1.5 * s, 1.5 * s, h.patchwork.fire(0.9)); }); } },
  evaine: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2.6 * s, 2.5 * s, 2.5 * s, 2.5 * s, (dx, dy, dz) => met(dx < 0 && dz > 0.2 ? 0xffffff : dz < -0.4 ? 0xb6cacc : 0xe8f0f0)); round(3, (c, q) => f.tube([[c * 1.4, q * 1.4, z + 0.6], [c * 2.9 * s, q * 2.9 * s, z - 2 * s], [c * 1.8 * s, q * 1.8 * s, z - 5.6 * s]], [0.9 * s, 0.4], h.evaine.bone[2])); }, collar: collarOf(h.evaine), guard(f, z, s = 1) { const coral = (t) => (t > 0.75 ? 0xfff0e8 : 0xeec0b4); both((k) => { f.tube([[k * 1.4 * s, 0, z], [k * 7 * s, 0, z - 0.6 * s], [k * 11.6 * s, 0, z + 4 * s], [k * 11 * s, 0, z + 9.6 * s]], [1.7 * s, 0.5], coral); f.tube([[k * 6 * s, 0, z - 0.4 * s], [k * 10 * s, 0, z - 3.4 * s]], [1.1 * s, 0.5], coral); f.tube([[k * 9.4 * s, 0, z + 1.6 * s], [k * 13.8 * s, 0, z + 3 * s]], [1 * s, 0.5], coral); f.orb(k * 4.4 * s, 0, z, 1.4 * s, 2.4 * s, 1.4 * s, met(0xf4fafa)); }); f.orb(0, 0, z, 3.2 * s, 2.9 * s, 3 * s, pO(h.evaine)); gem(f, 0, z, 1.6 * s, h.evaine.gem, { rim: 0xe8f2f2, h: 2.8 * s }); } },
  sunlessduke: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2.8 * s, 2.6 * s, 2.6 * s, 2.6 * s, 0x0c0810); round(8, (c, q) => f.tube([[c * 2.2 * s, 0, z - 2.8 * s + q * 2.2 * s], [c * 4.6 * s, 0, z - 2.8 * s + q * 4.6 * s]], [0.8 * s, 0.3], (t) => (t < 0.4 ? h.sunlessduke.fire(0.7) : met(0xf0c468)), { curve: false })); }, collar: collarOf(h.sunlessduke, (f, z0) => round(4, (c, q) => tusk(f, h.sunlessduke, [[c * 2.6, q * 2.6, z0 + 3], [c * 7, q * 7, z0 + 5], [c * 8, q * 8, z0 + 12]], 1.4))), guard(f, z, s = 1) { both((k) => wing(f, [k * 2 * s, z], [[k * 9 * s, z + 9.6 * s], [k * 14.4 * s, z + 5.4 * s], [k * 14 * s, z - 2 * s], [k * 8 * s, z - 6 * s]], 0.4, BAT, { h: 0.7 * s, r: 1.5 * s })); blackSun(f, 0, z + 0.4 * s, 4.4 * s, 3 * s); } },
  khezzik: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2 * s, 2.6 * s, 2.6 * s, 2.6 * s, (dx, dy, dz) => h.khezzik.fire(0.5 + dz * 0.4)); tusk(f, h.khezzik, [[0, 0, z - 3.4 * s], [1.4 * s, 0, z - 6 * s], [5 * s, 0, z - 7 * s]], 1.5 * s); }, collar: collarOf(h.khezzik, (f, z0) => round(4, (c, q) => tusk(f, h.khezzik, [[c * 2.6, q * 2.6, z0 + 2], [c * 6, q * 6, z0 + 2], [c * 7.4, q * 7.4, z0 + 8]], 1.3))), guard(f, z, s = 1) { both((k) => { f.orb(k * 5 * s, 0, z, 4 * s, 2.8 * s, 2.8 * s, pO(h.khezzik)); tusk(f, h.khezzik, [[k * 7 * s, 0, z + 1 * s], [k * 12.6 * s, 0, z + 2 * s], [k * 11.4 * s, 0, z + 9 * s]], 1.9 * s); tusk(f, h.khezzik, [[k * 6 * s, 0, z + 1.6 * s], [k * 8.4 * s, 0, z + 4 * s], [k * 9.4 * s, 0, z + 8.4 * s]], 1.2 * s); }); gem(f, 0, z, 2 * s, h.khezzik.gem, { rim: 0xeeae3a, h: 2.6 * s, sides: 6 }); } },
  siccara: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2 * s, 1.9 * s, 1.9 * s, 2.2 * s, (dx, dy, dz) => h.siccara.fire(0.55 + dz * 0.4)); both((k) => plume(f, 0, z + 0.4, Math.PI + k * 0.7, 6.4 * s, 1.7 * s, PETALS, { y: 0.8 })); }, collar: collarOf(h.siccara, (f, z0, z1) => both((y) => { for (const i of [-1, 0, 1]) plume(f, i * 1.4, z1 - 2, i * 0.7, 11, 2.4, PETALS, { y: y * 2.2 }); })), guard(f, z, s = 1) { both((k) => { plume(f, k * s, z, k * 1.9, 13 * s, 3 * s, PETALS, { h: 1.4 * s }); plume(f, k * s, z, k * 1.24, 12 * s, 2.7 * s, PETALS, { h: 1 * s }); plume(f, k * s, z - 1, k * 2.6, 9 * s, 2.2 * s, PETALS, { h: 0.8 * s }); }); f.orb(0, 0, z, 2.8 * s, 2.8 * s, 2.8 * s, (dx, dy, dz) => (hash3(Math.floor(dx * 4), 0, Math.floor(dz * 4), 82) > 0.6 ? h.siccara.fire(0.95) : h.siccara.fire(0.5))); } },
  brannoch: { pommel: ballPommel(h.brannoch), collar: collarOf(h.brannoch, (f, z0) => { shroom(f, h.brannoch, 3, 1, z0 + 3, 2.6, 4, 2); shroom(f, h.brannoch, -3, -1, z0 + 5, 2, 3, -1.6); }), guard(f, z, s = 1) { bar(f, h.brannoch, z, s, 12, { rise: 2 }); f.tube([[-9 * s, 1.6 * s, z], [-3 * s, 2.6 * s, z + 2 * s], [2 * s, -2.4 * s, z - 1.4 * s], [9 * s, -1.4 * s, z + 2 * s]], [1 * s, 0.5], 0xcab48e); shroom(f, h.brannoch, 7 * s, 0, z + 1, 2.7 * s, 3.6 * s, 1); shroom(f, h.brannoch, -9.6 * s, 0, z + 1, 2 * s, 3 * s, -1); gem(f, 0, z, 1.6 * s, h.brannoch.gem, { rim: 0xa0a4bc, h: 2.8 * s }); } },
  quillmarrow: { pommel: (f, z, s = 1) => { for (let i = 0; i < 3; i++) f.lathe(z - (1.8 + i * 1.7) * s, z - (0.1 + i * 1.7) * s, (2.9 - i * 0.6) * s, (q, ang) => tone(at(h.quillmarrow.hard, wrapT(ang * 2.4 + q * 0.4, 1) < 0.3 ? 0.3 : 0.62), 1)); }, collar: collarOf({ ...h.quillmarrow, plate: (u, z) => at(h.quillmarrow.hard, wrapT(z, 1.8) < 0.5 ? 0.2 : wrapT(u + z, 2.2) < 0.7 ? 0.5 : 0.75) }), guard(f, z, s = 1) { f.slab(-11 * s, z - 4 * s, 11 * s, z + 5 * s, poly([[-10.6 * s, z + 2.4 * s], [-8 * s, z - 1.6 * s], [0, z - 3.6 * s], [8 * s, z - 1.6 * s], [10.6 * s, z + 2.4 * s], [6 * s, z + 3.6 * s], [0, z + 2.4 * s], [-6 * s, z + 3.6 * s]]), 2.3 * s, (d, y, x, q) => (d < 0.6 ? 0xe0b058 : h.quillmarrow.plate(x, q))); for (const x of [-7, 4.6]) drip(f, h.quillmarrow, x * s, 0, z - 1 * s, 3.4 * s, 0.8 * s); } },
  vesskir: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2.4 * s, 2.5 * s, 2.5 * s, 3 * s, (dx, dy, dz) => (wrapT(dz * 2.4, 1) < 0.45 ? 0xd0a42e : 0x201828)); f.tube([[0, 0, z - 5 * s], [0, 0, z - 9 * s]], [1 * s, 0.3], h.vesskir.fire(0.8)); }, collar: collarOf(h.vesskir), guard(f, z, s = 1) { both((k) => { wing(f, [k * 1.6 * s, z + 0.4], [[k * 10 * s, z + 8 * s], [k * 14.6 * s, z + 3.4 * s]], 0.3, CLEAR, { h: 0.5 * s, r: 0.9 * s }); wing(f, [k * 1.6 * s, z - 0.6], [[k * 13 * s, z + 0.6 * s], [k * 9 * s, z - 4.4 * s]], 0.3, CLEAR, { h: 0.5 * s, r: 0.8 * s }); f.orb(k * 2.4 * s, 0, z, 1.8 * s, 2.6 * s, 2.4 * s, (dx, dy, dz) => h.vesskir.fire(wrapT(dx * 3 + dz * 3, 1) < 0.3 ? 0.4 : 0.75)); }); f.orb(0, 0, z - 0.6, 2 * s, 2.7 * s, 2.6 * s, 0xd0a42e); } },
  lumivane: { pommel: (f, z, s = 1) => { f.slab(-3.4 * s, z - 6.4 * s, 3.4 * s, z + 0.6, less(disc(0, z - 3 * s, 3.2 * s), disc(0, z - 1.6 * s, 2.7 * s)), 1 * s, (d) => h.lumivane.fire(0.6 + d * 0.3)); f.orb(0, 0, z - 1.6 * s, 1 * s, 1 * s, 1 * s, h.lumivane.trimT()); }, collar: collarOf(h.lumivane, (f, z0) => tuft(f, z0 + 4, 3, 8, [0xb8b6d4, 0xf4f6ff, 0x706c92], 13)), guard(f, z, s = 1) { both((k) => { mothwing(f, k, [k * 1.2 * s, z - 0.6], 6.6 * s, 1.3); mothwing(f, k, [k * 1.2 * s, z - 0.6], 4.4 * s, 2.3, 0); }); f.orb(0, 0, z, 2.4 * s, 2.6 * s, 3.4 * s, pO(h.lumivane, 1, 'soften')); gem(f, 0, z + 0.6 * s, 1.2 * s, h.lumivane.gem, { h: 2.4 * s }); } },
  omm: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 2.4 * s, 2.8 * s, 2.8 * s, 2.8 * s, (dx, dy, dz) => (Math.abs(dx + dz * 0.4) < 0.14 ? 0xb65c5c : tone(0xf0e8c8, 1 + dz * 0.1))); }, collar: collarOf(h.omm), guard(f, z, s = 1) { f.orb(0, 0, z, 6.4 * s, 3.4 * s, 3.4 * s, (dx, dy, dz) => (Math.abs(dz - 0.2) < 0.2 ? 0x8a3a40 : tone(0xd68880, 1 + dz * 0.14))); both((k) => { f.orb(k * 6.4 * s, 0, z, 3.4 * s, 2.8 * s, 2.8 * s, (dx, dy, dz) => tone(0xb65c5c, 1.05 + dz * 0.14)); for (let i = 0; i < 4; i++) f.tube([[k * (2.4 + i * 2.1) * s, 0, z + 2 * s], [k * (2.8 + i * 2.5) * s, 0, z + (7 - i * 0.7) * s]], [1.2 * s, 0.35], h.omm.tusk, { curve: false }); }); } },
  skolath: { pommel: (f, z, s = 1) => { for (let i = 0; i < 3; i++) f.orb(i * i * 0.7 * s, 0, z - (1 + i * 2) * s, (2.4 - i * 0.5) * s, (2.2 - i * 0.4) * s, 1.4 * s, (dx, dy, dz) => (dz < -0.4 ? 0x5a4a7a : 0xc45c2a)); both((k) => tusk(f, h.skolath, [[(2.4 + k) * s, 0, z - 5 * s], [(4 + k * 1.6) * s, 0, z - 8 * s]], 0.9 * s)); }, collar: collarOf(h.skolath, (f, z0) => both((k) => { for (let i = 0; i < 3; i++) tusk(f, h.skolath, [[k * 2.6, 0, z0 + 2 + i * 3], [k * 7, 0, z0 + 1 + i * 3], [k * 8.4, 0, z0 - 4 + i * 3]], 1); })), guard(f, z, s = 1) { crawler(f, h.skolath, [[-12.6 * s, z + 5 * s], [-7 * s, z - 0.6 * s], [0, z - 0.4 * s], [7 * s, z - 0.6 * s], [12.6 * s, z + 5 * s]], 11, 2.3 * s, 2.8 * s); f.orb(0, 0, z, 3 * s, 2.8 * s, 2.8 * s, pO(h.skolath, 1.1)); both((k) => f.orb(k * 1.4 * s, 0, z + 0.6 * s, 0.8 * s, 3 * s, 0.8 * s, h.skolath.fire(0.8))); } },
  oletha: { pommel: (f, z, s = 1) => { f.lathe(z - 6.4 * s, z + 0.6, prof([z - 6.4 * s, 0.5], [z - 3 * s, 2.5 * s], [z + 0.6, 1.6 * s]), (q, ang) => h.oletha.plate(ang * 3, q)); f.orb(0, 0, z - 7 * s, 1 * s, 1 * s, 1 * s, h.oletha.fire(0.8)); }, collar: collarOf(h.oletha), guard(f, z, s = 1) { both((k) => { f.tube([[k * 1.4 * s, 0, z - 0.4], [k * 6.4 * s, 0, z - 1 * s], [k * 10 * s, 0, z + 3 * s], [k * 9 * s, 0, z + 8.6 * s], [k * 6.6 * s, 0, z + 7 * s]], [1.5 * s, 0.5], (t) => met(t > 0.7 ? 0xffffff : 0xb8bcd4)); f.orb(k * 9.4 * s, 0, z + 1.4 * s, 1.3 * s, 1.6 * s, 1.3 * s, h.oletha.fire(0.75)); }); f.orb(0, 0, z, 3 * s, 2.8 * s, 3 * s, pO(h.oletha)); signOn(f, h.oletha, 0, z, 2.2 * s, 0x4a209a); } },
  ysmera: { pommel: (f, z, s = 1) => { f.orb(0, 0, z - 3 * s, 2.8 * s, 2.8 * s, 3.2 * s, (dx, dy, dz) => (Math.abs(dx) < 0.1 + Math.abs(dz) * 0.5 && Math.abs(dz) < 0.6 && Math.abs(dy) > 0.4 ? h.ysmera.fire(0.9) : 0x1c1626)); both((k) => f.tube([[k * 1.2 * s, 0, z - 5.4 * s], [k * 0.4 * s, 0, z - 8.4 * s]], [0.7 * s, 0.3], met(0xc8d4ff), { curve: false })); }, collar: collarOf(h.ysmera, (f, z0) => round(4, (c, q) => tusk(f, h.ysmera, [[c * 2.6, q * 2.6, z0 + 6], [c * 7.4, q * 7.4, z0 + 8], [c * 6.4, q * 6.4, z0 - 1]], 1.1))), guard(f, z, s = 1) { both((k) => { for (const [a, b, c2, d] of [[9, 7.6, 12.6, 1], [11, 4, 14.6, -4.6], [9.6, -0.6, 11.8, -8], [6.4, 9.6, 8.6, 14]]) tusk(f, h.ysmera, [[k * 1.6 * s, 0, z], [k * a * s, 0, z + b * s], [k * c2 * s, 0, z + d * s]], 1.25 * s); }); f.orb(0, 0, z - 0.4, 3.4 * s, 3.2 * s, 3.8 * s, (dx, dy, dz) => (Math.abs(dy) > 0.4 && dz > -0.2 && Math.hypot(wrapT(dx * 2.2, 1) - 0.5, wrapT(dz * 2.2, 1) - 0.5) < 0.24 ? h.ysmera.fire(0.85) : 0x281f38)); } },
};
/** The black sun of Corvane: a dark disc, a crown of fire and gold rays, in the plane of the weapon. */
function blackSun(f, x, z, r, y = 2, { rays = 12 } = {}) {
  f.slab(x - r * 1.7, z - r * 1.7, x + r * 1.7, z + r * 1.7, (px, pz) => { const q = Math.hypot(px - x, pz - z), e = Math.abs(wrapT(Math.atan2(pz - z, px - x) * (rays / TAU), 1) - 0.5) * 2; return q - r * (1.06 + (1 - e) ** 1.4 * 0.6); }, (d, px, pz) => y * (Math.hypot(px - x, pz - z) < r * 0.72 ? 1 : 0.7), (d, yy, px, pz) => { const q = Math.hypot(px - x, pz - z) / r; return q < 0.7 ? 0x0c0810 : q < 0.8 ? HOUSE.sunlessduke.fire(1) : q < 1 ? HOUSE.sunlessduke.fire(0.62) : q < 1.1 ? HOUSE.sunlessduke.fire(0.3) : met(d < 0.4 ? 0xf8e0a0 : 0xe4b860); });
}

/* ------------------------------ the weapons ------------------------------ */
const WEAPONS = {
  /* ------------------------------ Mortimer Vane, the Gravewright: ash wood, cold iron, grave light ------------------------------ */
  gravewright: (H) => ({
    // The Last Spadeful: a grave spade ground to an edge.
    sword: blade(H, {
      x: 17, path: [[0, 13], [0, 98]], l: prof([0, 2.2], [0.4, 2.2], [0.47, 9.4], [0.8, 10.4], [0.92, 7.6], [1, 1]), h: (t) => (t < 0.42 ? 2.2 : 1.9), bevel: 2.4,
      skin: (p) => {
        if (p.t < 0.42) return wrapT(p.a, 11) < 1.6 ? H.trimT() : H.haft(p.a, p.s);
        if (p.d < 2) return H.edge(p.d, 2);
        if (p.t < 0.485) return H.trimLo;
        const v = Math.abs(p.s - Math.sin(p.a * 0.36) * 1.1);
        return p.t < 0.6 && v < 0.55 ? H.fire(0.7) : H.plate(p.s, p.a);
      },
      extra: (f) => { signOn(f, H, 0, 76, 8, H.trimT(1.15), H.fire(0.7)); for (const [x, z] of [[-6.6, 54.4], [6.6, 54.4], [0, 47]]) stud(f, H, x, z, 1.1); both((k) => f.tube([[k * 2, 0, 44], [k * 5, 0, 49], [k * 8.4, 0, 51]], [1.3, 1], H.trimT())); },
    }),
    // The Headstone, with the name worn off it.
    maul: maul(H, (f, Z) => {
      const st = [0x34383a, 0x4a5052, 0x646c6c, 0x808a88, 0xa2aca8], paint = (x, y, z, k = 1) => (cell(x + y * 0.5, z, 3, 21) < 0.1 ? 0x4a6040 : tone(at(st, 0.5 + (cell(x, z, 2.6, 22) - 0.5) * 0.3), k));
      f.slab(-17, Z - 14, 17, Z + 27, any((x, z) => Math.max(Math.abs(x) - 15.4, Math.abs(z - Z + 1) - 11), (x, z) => Math.max(Math.hypot(x, z - Z - 9.4) - 15.4, -(z - Z - 9))), (d) => 7 + Math.min(1.6, d * 0.7), (d, y, x, z) => (d < 1 ? st[4] : paint(x, y, z)));
      f.block(0, 0, Z - 12.6, 18.6, 10.4, 3.2, (x, y, z, e) => (e < 0.7 ? st[4] : paint(x, y, z, 0.9)), 1);
      signOn(f, H, 0, Z + 13, 7.4, st[0], H.fire(0.6));
      // Lines of a name nobody can read, lit from behind.
      f.face(-12, Z - 9, 12, Z + 3, (x, z) => { const r = wrapT(z - Z + 9, 4.2); return r < 1.5 && Math.abs(x) < 11 - Math.floor((z - Z + 9) / 4.2) * 1.4 && cell(x, Math.floor(z / 4.2), 1.6, 23) > 0.3 ? (cell(x, z, 5, 24) > 0.6 ? H.fire(0.35) : st[0]) : null; });
      f.slab(-3, Z + 9, 16, Z + 26, (x, z) => Math.abs(x - 11 + (Z + 24 - z) * 0.5 + Math.sin(z) * 0.8) - 0.5, 8.8, st[0]);
      for (const y of [-1, 1]) f.tube([[-15, y * 8, Z - 9], [-8, y * 9.4, Z - 4], [2, y * 9, Z - 8], [14, y * 8, Z - 2]], 0.9, 0x4a6040);
    }),
    // Six Feet of Ash: a bow made of coffin boards, nailed.
    bow: longbow(H, {
      limb: [[1, 4], [3, 18], [-6, 39], [-13, 54]], l: prof([0, 2.4], [0.5, 2.6], [1, 0.8]), r: prof([0, 2.4], [0.5, 2.6], [1, 0.8]), string: 0x8af4e4, glowString: true,
      skin: (p) => (wrapT(p.a, 13) < 2.2 ? H.trimT(wrapT(p.a, 13) < 0.5 ? 0.7 : 1) : p.d < 0.6 ? 0x3a2a1c : tone(0x6a5036, 0.9 + hash3(Math.floor(p.s * 1.2 + 40), Math.floor(p.a / 7), 0, 25) * 0.3)),
      extra: (f, at_, b, k) => { for (const t of [0.24, 0.46, 0.68]) { const q = at_(t); f.tube([[q.x - 2, 0, q.z], [q.x + 5, 0, q.z + k * 0.6]], [0.9, 0.35], met(0xa2a8ba), { curve: false }); } plumeSkull(f, H, k); },
      riser: (f) => { links(f, [[2, 0, 3], [7, 0, 1], [8.4, 0, -6]], 0x8a9088, 0.8); lamp(f, H, 8.4, 0, -11, 2.6); },
    }),
    // The Corpse-Candle: a shepherd's crook of black iron, a lantern hung in it.
    staff: staff(H, (f) => {
      f.tube([[0, 0, 88], [-1, 0, 104], [1, 0, 118], [9, 0, 125], [15, 0, 119], [13.6, 0, 113]], [2.1, 1.2], pT(H, 1.1));
      for (const [x, z, a] of [[-1, 102, -1], [0.4, 114, -1], [7, 125, 1]]) f.tube([[x, 0, z], [x + a * 6, 0, z + 4]], [1.2, 0.35], H.trimT(), { curve: false });
      links(f, [[13.6, 0, 115], [13.4, 0, 108]], 0x8a9088, 1);
      lamp(f, H, 13.4, 0, 99, 5);
      flame(f, 13.4, 0, 97, 9, 2.8, H.flame, { seed: 3 });
      skull(f, H, 0, 0, 93, 1);
      both((k) => { f.lathe(97, 101, 1.3, 0xe8e0c8, { cx: k * 3.4, cy: -k * 1.6 }); flame(f, k * 3.4, -k * 1.6, 101, 5, 1.2, H.flame, { seed: k + 5 }); });
    }),
    // The Sexton's Trowel.
    dagger: dagger(H, {
      path: [[0, 9], [0, 54]], l: prof([0, 1.4], [0.24, 1.4], [0.36, 6.4], [0.6, 5.4], [1, 0]), h: 1.2,
      skin: (p) => (p.t < 0.27 ? H.trimT() : p.d < 1.4 ? H.edge(p.d, 1.4) : Math.abs(p.s) < 0.5 && p.t < 0.85 ? H.fire(0.75) : H.plate(p.s, p.a)),
      guard: (f) => { bar(f, H, 9, 0.5, 9); skull(f, H, 0, 0, 10, 0.6, { jaw: false }); },
    }),
  }),

  /* ------------------------------ Grimmaul, the Kennel Beast: jawbone, pelt and a broken chain ------------------------------ */
  grimmaul: (H) => ({
    // Rendmaw: the lower jaw of something the kennel lost.
    sword: blade(H, {
      x: 22, path: [[0, 13], [4, 42], [2, 72], [-9, 97]], l: prof([0, 3.6], [0.4, 4.6], [0.8, 3.4], [1, 0]), r: prof([0, 3.6], [0.4, 5], [0.8, 3.6], [1, 0]), h: 2.4,
      skin: (p) => { const v = Math.abs(p.s + p.w * 0.2 - Math.sin(p.a * 0.2) * 0.7); return p.t < 0.12 ? H.soften(p.s, p.a) : p.t < 0.78 && v < 0.5 ? H.fire(0.7) : p.side < 0 && p.d < 1.6 ? 0xa04a48 : tone(blend(H.bone[1], H.bone[3], p.t + p.u * 0.14), wrapT(p.a + p.s, 9) < 0.5 ? 0.82 : 1); },
      extra: (f, w) => { [[0.17, 7], [0.28, 11], [0.39, 8], [0.5, 9], [0.61, 7.4], [0.72, 6], [0.82, 4.4]].forEach(([t, l]) => { const q = w(t); tusk(f, H, [[q.x - q.dz * 3, 0, q.z + q.dx * 3], [q.x - q.dz * (3 + l * 0.6), 0, q.z + q.dx * 3 + l * 0.24], [q.x - q.dz * (3 + l), 0, q.z + q.dx * 3 + l * 0.8]], 1.8); }); ring(f, 24, 4.6, H.ring, { w: 1.3, flat: 0.7, cx: 1.6 }); links(f, [[5.6, 0, 24], [8, 0, 18], [6, 0, 12]], 0xa8acb8, 1); },
    }),
    // Kennelbreaker: the beast's own head on one side, the collar's spikes on the other.
    maul: maul(H, (f, Z) => {
      f.lathe(Z - 11, Z + 11, 11, (z, ang) => (Math.abs(z - Z) > 9.4 ? H.trimT() : H.plate(ang * 10, z)), { cx: 5 });
      for (let j = -1; j <= 1; j++) for (const a of [-0.9, -0.3, 0.3, 0.9]) f.tube([[5 + Math.cos(a) * 9, Math.sin(a) * 9, Z + j * 6.6], [5 + Math.cos(a) * 19, Math.sin(a) * 17, Z + j * 8]], [2.2, 0.35], (t) => met(t > 0.6 ? 0xd6dce8 : 0x787c8e), { curve: false });
      f.orb(-9, 0, Z + 3, 10.4, 9, 10, pO(H, 1, 'soften'), 2.2);
      f.block(-20, 0, Z + 0.6, 7.4, 5, 4.2, (x, y, z, e) => (x < -25.6 && z > Z + 1.4 ? 0x120e0d : e < 1 ? 0x43372f : H.soften(x + y, z)), 1.4);
      f.tube([[-8, 0, Z - 6], [-15, 0, Z - 9.4], [-24, 0, Z - 9]], [4, 2.6], pT(H, 0.85, 'soften'), { flat: 1.3 });
      f.block(-19, 0, Z - 5.4, 6.4, 3.6, 1.8, 0x6a1a20, 0.6);
      both((y) => { for (const [x, l] of [[-25, 6], [-21.4, 3.4], [-18, 3.4], [-14.6, 3]]) { f.tube([[x, y * 4, Z - 2], [x, y * 4.2, Z - 2 - l]], [1.3, 0.35], H.tusk, { curve: false }); f.tube([[x + 1.7, y * 3.2, Z - 8.4], [x + 1.7, y * 3.4, Z - 8.4 + l * 0.8]], [1.1, 0.35], H.tusk, { curve: false }); } f.orb(-15.4, y * 6.6, Z + 6, 2, 1.8, 1.5, H.fire(0.9)); f.tube([[-5, y * 6, Z + 10], [-3, y * 8, Z + 17], [1, y * 8.4, Z + 23]], [3.4, 0.4], pT(H, 0.9, 'soften'), { flat: 0.6 }); });
      tuft(f, Z + 6, 9, 12, [0x43372f, 0x7e6c5e, 0x2a211e], 16);
    }),
    // The Howling Bough.
    bow: longbow(H, {
      limb: [[1, 4], [5, 17], [-3, 38], [-13, 54]], l: prof([0, 2.8], [0.5, 2.8], [1, 0.4]), r: prof([0, 2.8], [0.5, 2.8], [1, 0.4]), string: 0xd8c8a0, h: (t) => lerp(2.8, 1, t),
      skin: (p) => (p.t < 0.34 ? H.soften(p.s, p.a) : p.t < 0.37 ? H.trimT() : tone(blend(H.bone[1], H.bone[3], p.t), wrapT(p.a, 6) < 0.6 ? 0.8 : p.s > 0 ? 1.06 : 0.94)),
      extra: (f, w, b, k) => { for (const [t, l] of [[0.44, 7], [0.6, 6], [0.76, 4.4]]) { const q = w(t); tusk(f, H, [[q.x + 1.4, 0, q.z], [q.x + l, 0, q.z + k * 1.6], [q.x + l + 1, 0, q.z + k * l]], 1.4); } },
      riser: (f) => { f.orb(5.4, 0, 0, 3.4, 3.4, 3.6, pO(H, 1.1, 'soften')); both((k) => f.orb(7, k * 2, 1.4, 0.9, 1.2, 0.8, H.fire(0.95))); tusk(f, H, [[8, 0, -1], [11, 0, -2], [11, 0, -6]], 1.1); },
    }),
    // The Moon on a Chain.
    staff: staff(H, (f) => {
      f.orb(0, 0, 91, 5, 5, 4, pO(H, 1, 'soften')); tuft(f, 91, 4, 11, [0x43372f, 0x7e6c5e, 0x2a211e], 14);
      both((k) => tusk(f, H, [[k * 2, 0, 92], [k * 11, 0, 97], [k * 14, 0, 107], [k * 10, 0, 116]], 2.3));
      f.slab(-13, 98, 13, 126, less(disc(0, 112, 11.4), disc(4.6, 115.4, 9.2)), (d) => 1 + Math.min(1.8, d * 0.6), (d, y, x, z) => (cell(x, z, 2.6, 26) < 0.16 ? H.fire(0.4) : H.fire(d < 0.8 ? 0.55 : 0.9)));
      ring(f, 96, 5, H.ring, { w: 1.7 }); round(8, (c, s) => f.tube([[c * 5, s * 5, 96], [c * 8.6, s * 8.6, 96.6]], [1.2, 0.35], met(0xd6dce8), { curve: false }));
      links(f, [[-9, 0, 104], [-14, 0, 96], [-11, 0, 86], [-3, 0, 80]], 0xa8acb8, 1.1);
    }),
    // Slipchain: two claws and what held them.
    dagger: dagger(H, {
      x: 18, guard: (f) => { f.orb(0, 0, 9, 4.4, 3, 3, pO(H, 1, 'soften')); ring(f, 7, 2.6, H.ring, { w: 1 }); },
      extra: (f) => { f.tube([[0, 0, 9], [-4, 0, 22], [-1, 0, 37], [9, 0, 51]], (t) => lerp(3.9, 0.35, t ** 1.2), (t, q, x, y, z, s) => tone(blend(0x2a211e, H.bone[3], t * 1.3), s > 0 ? 1.1 : 0.9), { flat: 0.7 }); vein(f, H, [[-1, 13], [-4, 22], [-1, 37], [3, 43]], 0.6, 0.6); tusk(f, H, [[3, 0, 11], [8, 0, 16], [9, 0, 25]], 1.7); links(f, [[0, 0, -8], [4, 0, -12], [7, 0, -9]], 0xa8acb8, 0.9); },
    }),
  }),

  /* ------------------------------ Hask, the Red Headsman: a blunt sword, a block, a gallows ------------------------------ */
  headsman: (H) => ({
    // The Red Verdict: square at the end, because it was never meant to be thrust.
    sword: blade(H, {
      path: [[0, 13], [0, 98]], l: prof([0, 4.6], [0.1, 6], [0.9, 7], [0.97, 6.6], [1, 5.4]), h: 1.8, wide: 2.8,
      skin: (p) => { const e = Math.min(p.d, (1 - p.t) * p.total); if (e < 2.6) return H.edge(e, 2.6); if (p.t < 0.62 && Math.abs(p.s) < 1.7) return Math.abs(p.s) < 0.6 ? H.fire(0.5 - p.t * 0.3) : met(H.steel[0]); return cell(p.s + p.a * 0.1, p.a, 4, 27) < 0.16 && p.t > 0.4 ? 0x8a1622 : H.plate(p.s, p.a, 1.1); },
      extra: (f) => { for (const z of [80, 86, 92]) f.slab(-2, z - 2, 2, z + 2, disc(0, z, 1.4), 3, 0); signOn(f, H, 0, 68, 5, H.trimT(1.2), H.fire(0.7)); },
    }),
    // The Block, with the last axe still in it.
    maul: maul(H, (f, Z) => {
      const wood = (x, y, z, k = 1) => tone(at([0x24160e, 0x3a2416, 0x543622, 0x6e4a30, 0x8a6244], 0.5 + (cell(z * 0.7 + y * 0.5, x, 3.2, 28) - 0.5) * 0.5), k);
      f.fill(-22, -12, Z - 12, 18, 12, Z + 12, (x, y, z) => { const r = Math.hypot(y, z - Z) + Math.sin(Math.atan2(y, z - Z) * 7) * 0.4; if (r > 11.4 || x < -21 || x > 17) return null; if (x < -19.6 || x > 15.6) { const w = wrapT(r + Math.sin(Math.atan2(y, z - Z) * 3) * 0.5, 2.6); return x > 15.6 && r < 7 && cell(y, z, 2.6, 29) > 0.4 ? 0x7a1420 : w < 0.7 ? 0x3a2416 : 0xa87c54; } return wood(x, y, z, r > 10.6 ? 1.1 : 1); });
      for (const x of [-16, 11.4]) f.fill(x - 2, -14, Z - 14, x + 2, 14, Z + 14, (px, y, z) => { const r = Math.hypot(y, z - Z); return r < 12.8 && r > 10.4 ? (Math.abs(px - x) > 1.2 ? H.trimT() : wrapT(Math.atan2(y, z - Z) * 2.55, 1) < 0.2 ? H.trimT(1.3) : H.trimLo) : null; });
      f.slab(-14, Z + 6, 10, Z + 34, less(disc(-3, Z + 13, 13.6), disc(-3, Z + 35, 15.4)), (d) => Math.min(1.5, 0.5 + d * 0.4), (d, y, x, z) => (z < Z + 13 ? H.edge(0.4) : d < 1 ? H.trimT(1.1) : H.plate(x, z)));
      for (const x of [-6, 4, 9]) drip(f, H, x, -11.6, Z + 6, 7 + (x % 3), 1);
    }, { z1: 80 }),
    // The Gallows Arm.
    bow: longbow(H, {
      limb: [[1, 4], [2, 20], [-6, 40], [-14, 54]], l: prof([0, 2.8], [1, 1.4]), r: prof([0, 2.8], [1, 1.4]), string: 0xc8b48a, h: (t) => lerp(2.8, 1.4, t), bevel: 0.8,
      skin: (p) => (wrapT(p.a, 16) < 5 ? (wrapT(p.a + p.s * 0.5, 1.7) < 0.5 ? 0x7a6442 : 0xc0a878) : p.d < 0.6 ? 0x24160e : tone(0x4c3220, 0.9 + hash3(Math.floor(p.s + 40), Math.floor(p.a / 8), 0, 30) * 0.35)),
      extra: (f, w, b, k) => { const q = w(0.62); if (k > 0) { f.tube([[q.x + 2, 0, q.z], [q.x + 9, 0, q.z + 0.6]], [1.4, 1.1], 0x4c3220, { curve: false }); f.tube([[q.x + 8, 0, q.z], [q.x + 8, 0, q.z - 8]], 0.8, 0xc0a878, { curve: false }); f.slab(q.x + 3, q.z - 18, q.x + 13, q.z - 7, less(disc(q.x + 8, q.z - 12, 3.8), disc(q.x + 8, q.z - 12, 2.5)), 0.9, 0xc0a878); } for (const t of [0.34, 0.82]) { const s = w(t); stud(f, H, s.x, s.z, 1); } },
      riser: (f) => { f.block(3, 0, 0, 2.6, 3.2, 4.4, pB(H), 0.8); signOn(f, H, 3, 0, 2.4, H.trimT(1.2), H.fire(0.7)); },
    }),
    // The Long Drop: a gibbet, occupied.
    staff: staff(H, (f) => {
      f.block(0, 0, 124, 9, 2, 1.8, (x, y, z, e) => (e < 0.5 ? 0x24160e : 0x543622), 0.6); f.tube([[0, 0, 88], [0, 0, 96]], [3, 5], H.trimT(), { curve: false });
      skull(f, H, 0, 0, 111, 1.5, { thick: 1.1 });
      round(8, (c, s, i) => f.tube([[c * 5, s * 5, 95], [c * 9.4, s * 9.4, 102], [c * 9.8, s * 9.8, 112], [c * 6, s * 6, 120], [c, s, 123]], [1.1, 1], (t) => (wrapT(t * 5 + i * 0.3, 1) < 0.16 ? 0x7a3a20 : H.trimT(0.9))));
      for (const [z, r] of [[96, 5.4], [106, 10], [116, 8.4]]) ring(f, z, r, H.ring, { w: 1 });
      both((k) => { f.tube([[k * 8, 0, 124], [k * 8, 0, 119]], 0.7, 0xc0a878, { curve: false }); f.orb(k * 8, 0, 118, 1.4, 1.4, 1.6, 0xa08a60); });
      f.tube([[0, 0, 125], [0, 0, 133]], [1.6, 0.35], met(0xd6dce8), { curve: false }); drip(f, H, 2, -4, 101, 6, 0.8);
    }),
    // Small Mercy: a hatchet's blade and no haft.
    dagger: dagger(H, {
      x: [-9, 17], path: [[0, 9], [0, 52]], l: prof([0, 2], [0.9, 2.4], [1, 1.6]), r: prof([0, 2.2], [0.3, 2.6], [0.42, 7.4], [0.7, 10.4], [0.94, 11.4], [1, 9.4]), keen: 1, h: 1.4, wide: 2,
      extra: (f) => { f.slab(-1, 44, 5, 50, disc(1.6, 47, 1.7), 3, 0); signOn(f, H, 4.4, 37, 3.4, H.trimT(1.2), H.fire(0.7)); drip(f, H, 6, 0, 28, 3, 0.7); },
    }),
  }),

  /* ------------------------------ Ser Corvin, the Headless: blue steel, raven feather, soul fire ------------------------------ */
  sercorvin: (H) => ({
    // Nevermourn.
    sword: blade(H, {
      path: [[0, 13], [0, 99]], l: prof([0, 4], [0.08, 5], [0.7, 4.4], [0.86, 4.6], [1, 0]), wide: 2.2, vein: 0.85, from: 0.03, to: 0.8,
      extra: (f) => { both((k) => tusk(f, { tusk: (t) => met(t > 0.6 ? 0xe4ecfa : 0x7c8cac) }, [[k * 3, 0, 18], [k * 8, 0, 21], [k * 9.4, 0, 27]], 1.5)); both((y) => signOn(f, H, 0, 25, 3.6, H.trimT(1.1), H.fire(0.9))); f.tube([[0, 0, 93], [0, 0, 99]], [0.7, 0.4], H.fire(0.9), { curve: false }); },
    }),
    // The Empty Helm: whose it was, and what is left in it.
    maul: maul(H, (f, Z) => {
      f.lathe(Z - 13, Z + 12, prof([Z - 13, 12.6], [Z - 9, 11.6], [Z + 6, 12], [Z + 12, 8]), (z, ang, q, x, y) => {
        const f0 = Math.abs(x);
        if (Math.abs(z - Z - 2.4) < 1.5 && f0 < 8.4 && f0 > 0.9) return q > 0.93 ? null : H.fire(1);
        if (f0 < 0.9) return H.trimT();
        if (z < Z - 2 && f0 < 7 && wrapT(x, 2.4) < 0.9 && wrapT(z, 3) < 1.7 && z > Z - 9) return H.fire(0.35);
        return z < Z - 11.4 || z > Z + 10.6 ? H.trimT() : Math.abs(z - Z - 5) < 0.7 ? H.trimT(0.9) : H.plate(ang * 11, z);
      }, { flat: 0.9 });
      for (const [x, h_, s, l] of [[0, 27, 1, 1], [-4, 19, 2, -3], [4.4, 21, 3, 3], [-1.6, 14, 4, 1]]) flame(f, x, 0, Z + 9, h_, 5, H.flame, { seed: s, lean: l });
      both((k) => { for (let i = 0; i < 4; i++) plume(f, k * 11, Z + 6 - i * 3.4, k * (0.9 + i * 0.36), 15 - i * 1.6, 2.6, RAVEN, { h: 2.4 - i * 0.4, bend: k * 1.6 }); });
    }),
    // Ravenspan.
    bow: longbow(H, {
      limb: [[1, 4], [4, 18], [-4, 38], [-14, 54]], string: 0x8af4e4, glowString: true, l: prof([0, 2.2], [0.4, 2.6], [1, 0.4]), r: prof([0, 2.2], [0.4, 2.6], [1, 0.4]),
      skin: (p) => (Math.abs(p.s) < 0.45 && p.t < 0.85 ? H.fire(0.7) : p.d < 0.7 ? H.trimT() : H.plate(p.s, p.a)),
      extra: (f, w, b, k) => { [[0.16, 14, 1.35], [0.3, 14.6, 1.12], [0.44, 14, 0.92], [0.58, 12.4, 0.74], [0.72, 10, 0.56], [0.86, 7.4, 0.36]].forEach(([t, l, a], i) => { const q = w(t); plume(f, q.x + 0.6, q.z, k > 0 ? a : Math.PI - a, l, 2.5, RAVEN, { h: 0.7, y: (i & 1) * 0.6 }); }); },
      riser: (f) => { f.orb(4.6, 0, 0, 3.2, 3, 3.4, pO(H)); tusk(f, { tusk: (t) => (t > 0.5 ? 0x566688 : 0x3a4862) }, [[6.4, 0, 1], [11, 0, 0], [12.6, 0, -4]], 1.7); both((y) => f.orb(5.6, y * 2.6, 1.2, 0.9, 0.9, 0.9, H.fire(0.95))); },
    }),
    // The Rider's Voice: he carries it because it will not stay on.
    staff: staff(H, (f) => {
      skull(f, H, 0, 0, 110, 1.8, { thick: 1.1 });
      for (const [x, y, h_, s, l] of [[0, 0, 17, 1, 0], [-4, 1, 12, 2, -2], [4, -1, 13, 3, 2]]) flame(f, x, y, 115, h_, 3.4, H.flame, { seed: s, lean: l });
      round(4, (c, s) => f.tube([[c * 3, s * 3, 88], [c * 9, s * 9, 95], [c * 9.4, s * 9.4, 104], [c * 5.6, s * 5.6, 109]], [1.9, 0.4], (t, q, x, y, z, side) => (wrapT(t * 8, 1) < 0.16 ? 0x141a26 : t > 0.76 ? met(0xe4ecfa) : tone(met(0x3a4862), side > 0 ? 1.1 : 0.9))), 0.78);
      both((k) => { for (let i = 0; i < 4; i++) plume(f, k * 2, 91 - i * 2.6, k * (0.74 + i * 0.44), 17 - i * 2, 2.4, RAVEN, { h: 1.2 - i * 0.2 }); });
    }),
    // The Quill.
    dagger: dagger(H, {
      path: [[0, 9], [1.4, 32], [-1, 54]], l: (t) => prof([0, 1.4], [0.2, 4.4], [0.7, 3.8], [1, 0])(t), h: 1, bevel: 1.2,
      skin: (p) => (Math.abs(p.s) < 0.5 ? H.fire(0.85 - p.t * 0.4) : p.d < 0.6 ? met(0xe4ecfa) : wrapT(p.a - Math.abs(p.s) * 1.1, 2.6) < 0.7 ? 0x141a26 : met(tone(0x566688, 1 + p.t * 0.3))),
      guard: (f) => { both((k) => { for (let i = 0; i < 3; i++) plume(f, k * 0.6, 8.4, k * (1.9 - i * 0.44), 7.6 - i, 1.3, RAVEN, { h: 1.1 - i * 0.2 }); }); f.orb(0, 0, 8.6, 2, 2, 1.8, H.trimT()); },
    }),
  }),

  /* ------------------------------ Countess Isaura, the Red Bath: gold, garnet and good manners ------------------------------ */
  countess: (H) => ({
    // Crimson Etiquette.
    sword: blade(H, {
      x: [-14, 22], path: [[0, 13], [-4, 38], [-2, 68], [13, 98]], l: prof([0, 2.6], [0.5, 3], [1, 0]), r: prof([0, 2.6], [0.5, 3.4], [0.9, 2.6], [1, 0]), h: 1.4, keen: 1, vein: 0.5, veinAt: (p) => -p.w * 0.3,
      extra: (f, w) => { for (const t of [0.34, 0.52, 0.68]) { const q = w(t); drip(f, H, q.x + 3, 0, q.z - 2, 2.4, 0.8, 0.6); } for (const t of [0.05, 0.1]) { const q = w(t); f.lathe(q.z - 0.6, q.z + 0.6, 3.6, met(0xf0c468), { cx: q.x, flat: 0.6 }); } },
    }),
    // Thorn and Rose.
    maul: maul(H, (f, Z) => {
      rose(f, 0, 0, Z, 13.4, [0x4c0a18, 0x9c182e, 0xe8646a]);
      both((k) => { rose(f, k * 14.6, 0, Z - 1, 9, [0x4c0a18, 0x9c182e, 0xe8646a]); for (const [a, l] of [[0.5, 15], [1.2, 16], [2.1, 14]]) plume(f, k * 8, Z - 4, k * a, l, 3.6, { lo: 0x1a2a16, mid: 0x2e4a22, hi: 0xe4b860, vein: 0xe4b860 }, { y: 4, h: 0.7, both: true }); for (const [x, z, a, b] of [[23, 2, 27, 6], [19, 9, 23, 16], [19, -8, 25, -13], [9, 12, 11, 20]]) f.tube([[k * x, 0, Z + z], [k * a, 0, Z + b]], [1.7, 0.35], met(0xe4b860), { curve: false }); });
      for (const y of [-1, 1]) f.tube([[-21, y * 8, Z - 6], [-9, y * 12, Z - 9], [4, y * 13, Z - 6], [16, y * 9, Z + 6], [22, y * 5, Z + 5]], 1.1, (t) => met(wrapT(t * 12, 1) < 0.24 ? 0x946428 : 0xe4b860));
      f.orb(0, 0, Z, 3, 13.8, 3, (dx, dy, dz) => H.fire(0.95 - Math.hypot(dx, dz) * 0.4)); drip(f, H, -8, -8, Z - 9, 8, 1.2); drip(f, H, 5, 9, Z - 10, 6, 1);
    }),
    // Whalebone: laced as tightly as a court dress.
    bow: longbow(H, {
      limb: [[1, 4], [6, 17], [-3, 37], [-13, 54]], l: prof([0, 2], [0.4, 2.2], [1, 0.4]), r: prof([0, 2], [0.4, 2.2], [1, 0.4]), string: 0xf0283e, glowString: true,
      skin: (p) => (wrapT(p.a, 9) < 1.2 ? met(0xe4b860) : tone(blend(0xd4c2c8, 0xfff6f4, p.t), p.s > 0 ? 1 : 0.88)),
      extra: (f, w, b, k) => { const pts = []; for (let i = 0; i <= 8; i++) { const q = w(0.1 + i * 0.09); pts.push([q.x + (i & 1 ? 5.4 : 0), 0, q.z]); } f.tube(pts, 0.6, 0x9c182e, { curve: false }); const back = w(0.12), end = w(0.8); f.tube([[back.x + 5, 0, back.z], [w(0.45).x + 7, 0, w(0.45).z], [end.x + 5, 0, end.z]], [1.1, 0.7], 0x221620); rose(f, w(0.92).x + 1, 0, w(0.92).z, 2.6, [0x4c0a18, 0x9c182e, 0xe8646a]); },
      riser: (f) => rose(f, 5, 0, 0, 3.6, [0x4c0a18, 0x9c182e, 0xe8646a]),
    }),
    // The Everfull Chalice.
    staff: staff(H, (f) => {
      f.lathe(90, 121, prof([90, 3], [94, 5.6], [97, 2.4], [101, 2.2], [106, 8], [114, 10.6], [121, 11.6]), (z, ang, q, x) => { if (z > 117 && q < 0.86) return z > 119 ? null : H.fire(0.4 + (1 - q) * 0.6); if (z > 119.6) return met(0xf8e0a0); if (Math.abs(z - 112.4) < 2.4 && wrapT(ang * 1.273, 1) < 0.5) return Math.hypot(wrapT(ang * 1.273, 1) - 0.25, (z - 112.4) / 9) < 0.18 ? H.fire(0.7) : met(0x946428); return met(tone(wrapT(ang * 1.91 + z * 0.05, 1) < 0.12 ? 0xc08c3e : 0xe4b860, Math.abs(x) < 3 ? 1.06 : 0.94)); });
      for (const [a, l] of [[0.4, 13], [2.3, 9], [3.7, 16], [5.1, 11]]) { const c = Math.cos(a), s = Math.sin(a); f.tube([[c * 10, s * 10, 120], [c * 11.8, s * 11.8, 119], [c * 10.4, s * 10.4, 119 - l * 0.5], [c * 8, s * 8, 119 - l]], [1.5, 0.9], (t, q) => H.fire(0.7 - q * 0.2)); }
      f.orb(0, 0, 126, 2.6, 2.6, 3, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : 0.65)); f.tube([[0, 0, 127], [0, 0, 133]], [1.8, 0.35], H.fire(0.65), { curve: false }); f.tube([[0, 0, 118], [0, 0, 124]], [0.6, 0.6], H.fire(0.5), { curve: false });
      both((k) => f.tube([[k * 8, 0, 107], [k * 14, 0, 110], [k * 13.4, 0, 117], [k * 10.4, 0, 118]], [1.3, 0.9], met(0xe4b860)));
    }),
    // The Hatpin.
    dagger: dagger(H, {
      path: [[0, 9], [0, 56]], l: prof([0, 1.7], [0.1, 1.2], [1, 0]), h: 1.2, bevel: 1.2, vein: 0, wide: 0.8, body: () => met(0xffd0d0),
      guard: (f) => { rose(f, 0, 0, 9.6, 3.8, [0x4c0a18, 0x9c182e, 0xe8646a]); both((k) => plume(f, 0, 9, k * 1.8, 6.4, 1.5, { lo: 0x1a2a16, mid: 0x2e4a22, hi: 0xe4b860, vein: 0xe4b860 })); }, extra: (f) => { const c = []; for (let i = 0; i <= 14; i++) c.push([Math.cos(i * 1.1) * 1.7, Math.sin(i * 1.1) * 1.7, 14 + i * 1.5]); f.tube(c, 0.55, met(0xe4b860)); },
    }),
  }),

  /* ------------------------------ Vorgrath, the Weeping Gargoyle: cut stone, moss, blue water ------------------------------ */
  vorgrath: (H) => ({
    // Keystone.
    sword: blade(H, {
      path: [[0, 13], [0, 98]], l: (t, a) => Math.max(0, prof([0, 5], [0.7, 6.4], [0.86, 6.8], [1, 0])(t) - (cell(a, 1, 6, 31) > 0.66 ? 1.3 : 0)), r: (t, a) => Math.max(0, prof([0, 5], [0.7, 6.8], [0.86, 6.8], [1, 0])(t) - (cell(a, 2, 7, 31) > 0.7 ? 1.6 : 0)), h: 2.6, bevel: 2,
      skin: (p) => { const v = Math.abs(p.s - Math.sin(p.a * 0.24) * 1.8 - Math.sin(p.a * 0.7) * 0.7); return v < 0.6 && p.t < 0.9 ? H.fire(0.9 - v) : v < 1.1 && p.t < 0.9 ? 0x23262e : p.d < 1 ? tone(0xb4bac6, 1) : H.plate(p.s, p.a); },
      extra: (f) => { signOn(f, H, 0, 27, 5, 0x23262e, H.fire(0.9)); for (const [x, z, l] of [[-3, 24, 5], [2.4, 23, 4]]) drip(f, H, x, -2.4, z, l, 0.7, 0.7); },
    }),
    // The Downspout.
    maul: maul(H, (f, Z) => {
      f.block(9, 0, Z, 13, 10.4, 11, (x, y, z, e) => (e < 1 ? 0x8c92a0 : H.plate(x + y, z)), 2);
      f.fill(19, -13, Z - 13, 25, 13, Z + 13, (x, y, z) => { const r = Math.max(Math.abs(y), Math.abs(z - Z)); return r < 12.6 - Math.max(0, x - 23) ? (r > 11 ? 0xb4bac6 : H.sign(y, z - Z, 8, 0x23262e) ?? H.plate(y, z)) : null; });
      f.orb(-9, 0, Z + 1, 11, 9.4, 10.4, pO(H, 1.06), 2.6);
      f.tube([[-12, 0, Z + 1], [-21, 0, Z - 1], [-27, 0, Z - 3]], [6.4, 4.6], (t, q, x, y, z) => (t > 0.9 && q < 0.62 ? H.fire(0.9) : t > 0.86 ? 0xb4bac6 : H.plate(x, z)));
      for (const [y, l] of [[-1.6, 17], [1.4, 13]]) f.tube([[-26, y, Z - 4], [-29.4, y, Z - 9], [-30, y, Z - 4 - l]], [2, 0.7], (t, q) => H.fire(0.9 - q * 0.5));
      both((y) => { f.orb(-15.6, y * 6.4, Z + 6.4, 2.2, 2, 1.8, H.fire(0.95)); drip(f, H, -16, y * 7.4, Z + 4.4, 6, 0.9, 0.6); f.tube([[-6, y * 6, Z + 9], [-5, y * 10, Z + 16], [3, y * 12, Z + 22]], [3, 0.5], H.tusk); f.tube([[-11, y * 8, Z + 3], [-7, y * 14, Z + 6], [-1, y * 15.4, Z + 11]], [2.4, 0.5], pT(H, 1.1), { flat: 1 }); });
      f.block(-13.6, 0, Z + 9.6, 5, 7.4, 1.7, 0x8c92a0, 0.8);
    }),
    // The Flying Buttress.
    bow: longbow(H, {
      limb: [[1, 4], [4, 18], [-3, 38], [-13, 54]], l: prof([0, 2.8], [0.5, 2.6], [1, 0.8]), r: prof([0, 2.8], [0.5, 2.6], [1, 0.8]), string: 0x7ab8ff, glowString: true, h: (t) => lerp(3, 1.3, t), bevel: 1,
      extra: (f, w, b, k) => { const a = w(0.12), c = w(0.5), e = w(0.86); f.tube([[a.x + 1, 0, a.z], [a.x + 10, 0, a.z + k * 6], [c.x + 10.4, 0, c.z], [e.x + 3, 0, e.z]], [1.5, 0.9], pT(H, 1.1)); for (const t of [0.3, 0.44, 0.58, 0.72]) { const q = w(t); f.tube([[q.x + 1, 0, q.z], [q.x + 9.4 - Math.abs(t - 0.44) * 12, 0, q.z + k * 2]], 0.8, 0x8c92a0, { curve: false }); } tusk(f, H, [[e.x + 1, 0, e.z], [e.x + 6, 0, e.z + k * 3], [e.x + 7, 0, e.z + k * 8]], 1.3); },
      riser: (f) => { f.orb(4.6, 0, 0, 3.4, 3.4, 3.8, pO(H, 1.1), 2.6); signOn(f, H, 4.6, 0, 3, 0x23262e, H.fire(0.9)); },
    }),
    // The Long Weeping: a window with the rain still in it.
    staff: staff(H, (f) => {
      const arch = (x, z, g) => Math.max(Math.abs(x) - 9.6 + g, 95 + g - z, z > 112 ? Math.hypot(Math.abs(x) + 5.4, z - 112) - 15 + g : -9);
      f.slab(-12, 90, 12, 134, less((x, z) => arch(x, z, 0), (x, z) => arch(x, z, 2.4)), 3, (d, y, x, z) => (d < 0.6 ? 0xb4bac6 : H.plate(x + y, z)));
      f.slab(-9, 96, 9, 126, any((x, z) => Math.max(Math.abs(x) - 0.7, 112 - z), (x, z) => Math.max(Math.abs(z - 112) - 0.7, Math.abs(x) - 8)), 1.4, 0x8c92a0);
      f.lathe(98, 113, (z) => { const t = (z - 98) / 15; return t < 0.4 ? 4.6 * Math.sqrt(1 - (1 - t / 0.4) ** 2 + 0.02) : 4.6 * (1 - (t - 0.4) / 0.6) ** 1.3 + 0.3; }, (z, ang, q, x) => H.fire(x < -1 && z > 102 && z < 106 ? 1 : 0.85 - q * 0.45));
      both((k) => { wing(f, [k * 9, 108], [[k * 18, 122], [k * 20, 112], [k * 17, 102]], 0.42, { skin: 0x525764, hi: 0x8c92a0, bone: H.tusk }, { h: 0.9, r: 1.6 }); tusk(f, H, [[k * 6, 0, 121], [k * 9, 0, 127], [k * 7, 0, 132]], 1.8); f.tube([[k * 8.6, -2.6, 108], [k * 8.8, -3, 96]], [0.9, 0.5], H.fire(0.6)); });
      f.block(0, 0, 93.6, 11, 4.4, 2, (x, y, z, e) => (e < 0.6 ? 0xb4bac6 : H.plate(x + y, z)), 0.8);
    }),
    // The Mason's Regret: the chisel that cut it.
    dagger: dagger(H, {
      path: [[0, 9], [0, 53]], l: prof([0, 2.6], [0.5, 2.8], [0.86, 4.6], [1, 4.8]), h: 1.7, bevel: 1.2,
      skin: (p) => { const e = (1 - p.t) * p.total; return e < 5 ? H.edge(e * 0.6, 3) : Math.abs(p.s - Math.sin(p.a * 0.4)) < 0.45 ? H.fire(0.8) : p.d < 0.7 ? 0xb4bac6 : H.plate(p.s, p.a); }, guard: (f) => { bar(f, H, 9, 0.55, 9); signOn(f, H, 0, 9, 1.8, 0x23262e, H.fire(0.9)); },
    }),
  }),

  /* ------------------------------ Doctor Thorne: brass, glass and something green ------------------------------ */
  doctorthorne: (H) => ({
    // The Bonesaw.
    sword: blade(H, {
      x: 20, path: [[0, 13], [0, 97]], l: prof([0, 4], [0.95, 4.6], [1, 3]), r: (t, a) => prof([0, 5], [0.95, 5.6], [1, 3])(t) + (t > 0.06 && t < 0.95 ? saw(a, 3.4, 0.6, 0.06) * 2.8 : 0), h: 1.2, bevel: 1.4,
      skin: (p) => (p.s < -2.6 ? H.trimT(p.d < 0.6 ? 1.2 : 0.95) : p.side > 0 && p.d < 1.4 ? (cell(p.a, 0, 9, 32) > 0.45 ? 0x9a1622 : met(0xeef6f0)) : p.side > 0 && p.d < 3 && cell(p.a, p.s, 3.4, 33) > 0.6 ? 0x7a1420 : met(tone(0xb8c4be, 0.95 + cell(p.s, p.a, 3, 34) * 0.1))),
      extra: (f) => { both((k) => { for (const z of [22, 40, 58, 76, 92]) f.orb(-3.4, k * 1.6, z, 1, 0.8, 1, H.trimT(1.25)); }); f.tube([[-5, 0, 95], [-10, 0, 90], [-10, 0, 24], [-5, 0, 18]], 1.4, H.trimT(), { curve: true }); for (const z of [36, 56, 76]) { f.lathe(z - 4, z + 4, 1.9, (q, ang, k) => (Math.abs(q - z) > 3 ? H.trimT() : H.fire(k < 0.5 ? 1 : 0.6)), { cx: -10 }); } },
    }),
    // The Full Dose.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z, 14, 13, 14, (dx, dy, dz, x, y, z) => { const lvl = dz + dx * 0.12; if (dx < -0.4 && dz > 0.3 && Math.abs(dy) > 0.5) return lit(0xf6ffc8); if (lvl > 0.36) return tone(0x8aa894, 1 + dz * 0.1); if (lvl > 0.3) return H.fire(1); return hash3(Math.floor(x / 2.6), Math.floor(y / 2.6), Math.floor(z / 2.6), 83) > 0.88 ? H.fire(0.95) : H.fire(0.6 - dz * 0.1); });
      f.lathe(Z + 11, Z + 23, prof([Z + 11, 6.4], [Z + 15, 4.8], [Z + 20, 5], [Z + 23, 6]), (z) => (z > Z + 21 ? H.trimT() : 0x9ab8a4)); f.lathe(Z + 22, Z + 28, 4.4, (z, ang) => tone(0xb8a474, cell(ang * 4, z, 1.6, 35) > 0.7 ? 0.8 : 1));
      round(6, (c, s) => f.tube([[c * 5, s * 5, Z - 13], [c * 14.8, s * 13.8, Z - 5], [c * 15, s * 14, Z + 5], [c * 5.6, s * 5.6, Z + 15]], 1.4, H.trimT()));
      ring(f, Z, 14.6, 0xd8a848, { w: 2, flat: 0.93 }); both((k) => { f.lathe(Z - 5, Z + 5, 4.4, (z, ang, q) => (Math.abs(z - Z) > 3.6 ? H.trimT(1.15) : wrapT(ang * 1.91, 1) < 0.2 ? H.trimLo : H.trimT(0.9)), { cx: k * 18 }); f.tube([[k * 20, 0, Z], [k * 29, 0, Z]], [2.6, 0.4], met(0xeef6f0), { curve: false }); });
      signOn(f, H, 0, Z - 1, 7, H.trimT(1.1), 0x2a3a1a);
    }),
    // The Second Opinion.
    bow: longbow(H, {
      limb: [[1, 4], [3, 19], [-6, 39], [-13, 54]], string: 0xb0f03a, glowString: true, l: prof([0, 2.4], [0.5, 2.6], [1, 0.6]), r: prof([0, 2.4], [0.5, 2.6], [1, 0.6]),
      skin: (p) => { const v = wrapT(p.a, 17); return v < 8 ? (wrapT(p.a + p.s * 0.7, 2.2) < 0.4 ? 0x948a74 : cell(p.a, p.s, 3, 36) > 0.86 ? 0x9a2430 : 0xe4dcc8) : v < 9 || v > 16 ? H.trimT() : tone(0x3a2a1e, p.s > 0 ? 1.15 : 0.9); },
      extra: (f, w, b, k) => { for (const [t, l] of [[0.3, 9], [0.62, 7]]) { const q = w(t), x = q.x + 5; f.lathe(Math.min(q.z, q.z + k * l), Math.max(q.z, q.z + k * l), 1.5, (z, ang, r) => (Math.abs(z - q.z - k * l / 2) > l * 0.38 ? H.trimT() : H.fire(r < 0.6 ? 1 : 0.6)), { cx: x }); f.tube([[x, 0, q.z + k * l], [x, 0, q.z + k * (l + 5)]], [0.6, 0.3], met(0xeef6f0), { curve: false }); f.tube([[q.x, 0, q.z + k * 1.5], [x, 0, q.z + k * 1.5]], 0.7, H.trimT(), { curve: false }); } },
      riser: (f) => { f.orb(4.4, 0, 0, 3.4, 3.2, 3.8, (dx, dy, dz) => (Math.abs(dz) > 0.75 ? H.trimT() : H.fire(dx < 0 ? 0.9 : 0.55))); ring(f, 0, 3.4, 0xd8a848, { cx: 4.4, w: 0.8 }); },
    }),
    // The Good Doctor: his other face.
    staff: staff(H, (f) => {
      f.orb(0, 0, 107, 8, 7.4, 8.4, pO(H, 1.2, 'soften'), 2.3);
      f.tube([[-4, 0, 106], [-11, 0, 106], [-17, 0, 101], [-20.4, 0, 94]], [4.8, 0.7], (t, q, x, y, z, s) => (t < 0.1 ? H.trimT() : Math.abs(y) < 0.7 && s > 0 ? 0x7a6a48 : wrapT(t * 9, 1) < 0.14 ? 0x7a6a48 : tone(0xdccca0, 1 - t * 0.16)));
      both((k) => { f.orb(-3.4, k * 6, 109, 2.9, 2.2, 2.9, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.68 ? H.trimT() : H.fire(dx < 0 && dz > 0 ? 1 : 0.7))); });
      f.lathe(113, 115, 13.4, (z, ang) => tone(0x1a201d, 1.1)); f.lathe(114.6, 126, prof([114.6, 8], [126, 9]), (z, ang) => (z < 117.4 ? 0xc8bea4 : z > 125 ? 0x3e4a42 : tone(0x2a332e, cell(ang * 8, z, 4, 37) > 0.7 ? 1.14 : 1)));
      f.lathe(90, 101, prof([90, 2.6], [98, 7], [101, 6]), (z, ang) => H.soften(ang * 6, z, 1.1)); f.orb(8, 0, 118, 1.4, 1.4, 1.6, H.fire(0.8)); plume(f, 7, 116, 0.5, 15, 2.2, { lo: 0x141a26, mid: 0x2a332e, hi: 0x566458, vein: 0x788878 });
      links(f, [[-3, 0, 95], [-7, 0, 89], [-5, 0, 83]], 0xd8a848, 0.9); f.orb(-5, 0, 80, 2.4, 2.4, 2.8, H.fire(0.7));
    }),
    // The Lancet.
    dagger: dagger(H, {
      x: 13, guard: (f) => { both((k) => f.slab(k * 5.4 - 4, 4.6, k * 5.4 + 4, 12.4, less(disc(k * 5.4, 8.5, 3.6), disc(k * 5.4, 8.5, 2.2)), 1, H.trimT())); f.lathe(7, 11, 3, H.trimT()); },
      extra: (f) => { f.lathe(11, 34, 3.1, (z, ang, q, x) => (z < 12.4 || z > 32.6 ? H.trimT(1.1) : wrapT(z, 4) < 0.6 && Math.abs(x) < 1.6 ? 0x2a3a1a : z > 28 ? tone(0x9ab8a4, 1) : H.fire(x < -1 ? 1 : 0.6))); f.lathe(33, 38, prof([33, 2.6], [38, 0.9]), H.trimT()); f.tube([[0, 0, 37], [0, 0, 56]], [0.95, 0.35], met(0xeef6f0), { curve: false }); drip(f, H, 0, 0, 56, 0.6, 0.7); },
    }),
  }),

  /* ------------------------------ Old Patchwork, the Stitched Giant: iron, cord and lightning ------------------------------ */
  patchwork: (H) => ({
    // Seamripper: half a pair of shears.
    sword: blade(H, {
      x: [-14, 20], path: [[0, 13], [1, 50], [4, 98]], l: prof([0, 3.4], [0.3, 4], [1, 0]), r: prof([0, 3], [0.14, 4], [0.24, 7.4], [0.7, 6], [1, 0]), keen: 1, wide: 3, h: 1.9, vein: 0.5, veinAt: () => -1.4,
      extra: (f) => { f.orb(1, 0, 28, 3, 3.4, 3, (dx, dy, dz) => (Math.abs(dx - dz) < 0.2 ? 0x23232a : H.trimT(1.1))); f.slab(-14, -7, -1, 9, less(disc(-7.2, 1.6, 6.4), disc(-7.2, 1.6, 4.2)), 1.8, H.trimT(0.9)); for (const [x, z] of [[2, 40], [3, 54], [4, 68]]) { f.tube([[x - 1.6, 1.9, z - 2], [x + 1.6, 1.9, z + 2]], 0.6, 0x1a1210); f.tube([[x + 1.6, 1.9, z - 2], [x - 1.6, 1.9, z + 2]], 0.6, 0x1a1210); } },
    }),
    // The Spark of Life.
    maul: maul(H, (f, Z) => {
      const cyl = (x0, x1, r, paint) => f.fill(x0, -r, Z - r, x1, r, Z + r, (x, y, z) => { const d = Math.hypot(y, z - Z); const R = typeof r === 'number' ? r : r; return d < R ? paint(x, d / R, Math.atan2(y, z - Z), y, z) : null; });
      cyl(-14, 14, 7.6, (x, q, a) => { const v = wrapT(x, 2.4); return q > 0.84 && v < 0.4 ? null : tone(met(0xc87a3a), v < 0.8 ? 0.7 : v > 1.8 ? 1.2 : 1); });
      both((k) => { cyl(Math.min(k * 13, k * 24), Math.max(k * 13, k * 24), 12, (x, q, a) => (Math.abs(Math.abs(x) - 18) > 4.4 ? (q > 0.86 ? H.trimT(1.1) : H.sign(Math.sin(a) * q, Math.cos(a) * q, 0.7, H.trimT(), H.fire(0.9)) ?? H.plate(a * 8, q * 10)) : wrapT(a * 1.91, 1) < 0.16 ? H.trimLo : H.plate(a * 12, x)));
        round(6, (c, s) => f.orb(k * 24, c * 9, Z + s * 9, 1.3, 1.5, 1.5, met(0xa2a8ba)));
        f.lathe(Z + 10, Z + 20, 2.4, (z, ang) => (wrapT(z, 2.6) < 1 ? 0x7a746a : 0xe8e4d8), { cx: k * 13.4 }); f.lathe(Z + 20, Z + 24, 1.4, H.trimT(), { cx: k * 13.4 }); f.orb(k * 13.4, 0, Z + 25.4, 2.4, 2.4, 2.4, H.fire(0.95)); });
      for (const s of [1, 2]) { const pts = [[-13, 0, Z + 25]]; for (let i = 1; i < 7; i++) pts.push([-13 + i * 3.7, (hash3(i, s, 0, 84) - 0.5) * 4, Z + 25 + (hash3(i, s, 1, 84) - 0.5) * 9]); pts.push([13, 0, Z + 25]); f.tube(pts, s === 1 ? 0.95 : 0.6, H.fire(s === 1 ? 1 : 0.6), { curve: false }); }
    }),
    // The Galvanic Bow.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-4, 38], [-13, 54]], string: 0x7ab8ff, glowString: true, l: prof([0, 2.2], [1, 1.2]), r: prof([0, 2.2], [1, 1.2]), bevel: 1,
      extra: (f, w, b, k) => { for (const t of [0.3, 0.55, 0.78]) { const q = w(t), z0 = q.z - 3; f.lathe(z0, z0 + 6, 3.6, (z) => (wrapT(z - z0, 2) < 0.8 ? null : 0xe8e4d8), { cx: q.x }); f.lathe(z0, z0 + 6, 2.6, 0x9a948a, { cx: q.x }); } const pts = []; for (let i = 0; i <= 7; i++) { const q = w(0.2 + i * 0.1); pts.push([q.x + 5 + (hash3(i, k + 2, 0, 85) - 0.5) * 5, 0, q.z]); } f.tube(pts, 0.65, H.fire(0.9), { curve: false }); f.orb(-11.4, 0, 53 * k, 2, 2, 2, H.fire(0.9)); },
      riser: (f) => { f.block(4, 0, 0, 3.2, 3.4, 5, (x, y, z, e) => (e < 0.6 ? H.trimT() : wrapT(z, 2) < 0.6 ? 0x23232a : met(0xc87a3a)), 0.8); gem(f, 4, 0, 1.6, H.gem, { h: 3.4, rim: 0xb08448 }); },
    }),
    // The Storm Rod.
    staff: staff(H, (f) => {
      for (let i = 0; i < 4; i++) { f.lathe(91 + i * 4, 93.6 + i * 4, 6.4 - i * 0.7, 0xe8e4d8); f.lathe(93 + i * 4, 95.4 + i * 4, 3.4 - i * 0.2, 0x7a746a); }
      f.lathe(105, 109, 4, H.trimT());
      round(3, (c, s) => { f.tube([[c * 3, s * 3, 107], [c * 11, s * 11, 111], [c * 11.6, s * 11.6, 121], [c * 6, s * 6, 129]], [1.6, 1], H.trimT(0.95)); f.orb(c * 5.6, s * 5.6, 129.6, 1.9, 1.9, 1.9, met(0xe0e8f4)); }, Math.PI / 6);
      f.orb(0, 0, 118, 4.6, 4.6, 4.8, (dx, dy, dz, x, y, z) => H.fire(0.62 + hash3(Math.floor(x / 1.4), Math.floor(y / 1.4), Math.floor(z / 1.4), 86) * 0.4));
      round(3, (c, s, i) => { const p = []; for (let j = 0; j <= 4; j++) p.push([c * (3 + j * 2) + (hash3(i, j, 0, 87) - 0.5) * 3, s * (3 + j * 2) + (hash3(i, j, 1, 87) - 0.5) * 3, 118 + (hash3(i, j, 2, 87) - 0.4) * 6]); f.tube(p, 0.6, H.fire(0.95), { curve: false }); }, Math.PI / 6);
      both((k) => f.tube([[k * 3, 0, 92], [k * 8, 0, 86], [k * 5, 0, 78], [k * 2, 0, 76]], 0.8, met(0xc87a3a)));
    }),
    // The Long Stitch.
    dagger: dagger(H, {
      path: [[0, 8], [0.6, 30], [-0.6, 56]], l: prof([0, 2.6], [0.24, 2.5], [1, 0]), h: 1.7, bevel: 2, vein: 0, wide: 1, body: (p) => met(tone(0xa2a8ba, p.s > 0 ? 1.1 : 0.9)),
      extra: (f) => { f.slab(-3, 11, 3, 21, bar2(0, 13, 0, 19, 1), 3, 0); const c = [[0, 0, 16], [4, 1.5, 14], [6, 0, 6], [3, -2, 0], [6, 0, -6], [3, 0, -12]]; f.tube(c, 0.75, (t) => (wrapT(t * 24, 1) < 0.4 ? 0x3a2418 : 0x7a5638)); f.orb(0, 0, 55, 1, 1, 1, H.fire(0.95)); }, guard: (f) => f.orb(0, 0, 8.4, 3.4, 2.8, 2, pO(H, 1, 'soften')),
    }),
  }),

  /* ------------------------------ Lady Evaine, the Drowned Bride: pearl, coral and pond water ------------------------------ */
  evaine: (H) => ({
    // Something Borrowed.
    sword: blade(H, {
      path: [[0, 13], [1.6, 44], [-1.4, 74], [0, 99]], l: (t, a) => prof([0, 3.4], [0.5, 4.4], [0.85, 3], [1, 0])(t) + Math.sin(a * 0.4) * 0.6 * (1 - t), r: (t, a) => prof([0, 3.4], [0.5, 4.4], [0.85, 3], [1, 0])(t) + Math.sin(a * 0.4 + 1.6) * 0.6 * (1 - t), vein: 0.8, veinAt: (p) => Math.sin(p.a * 0.32) * 0.9, h: 1.4,
      body: (p) => met(tone(blend(0x92aab0, 0xf4fafa, 0.5 + Math.sin(p.a * 0.5 + p.s) * 0.3), 1)),
      extra: (f) => { for (const [x, z, r] of [[-3.6, 22, 1.2], [3.8, 26, 1], [-3.4, 30, 0.9]]) f.orb(x, 0, z, r, 2.2, r, met(0xf4fafa)); f.tube([[3, 1.6, 14], [-2, 2, 22], [3, 2, 32], [-1, 1.8, 44], [2, 1.6, 54]], [0.9, 0.4], 0x2e5e48); f.tube([[-3, -1.6, 14], [2, -2, 24], [-2, -2, 36]], [0.9, 0.4], 0x2e5e48); },
    }),
    // The Anchor.
    maul: maul(H, (f, Z) => {
      const iron = (x, y, z, k = 1) => (cell(x + y, z, 3, 38) < 0.18 ? 0x3a6a5a : met(tone(at([0x24343a, 0x3a5058, 0x587078, 0x7a949a], cell(x, z + y, 2.4, 39)), k)));
      f.tube([[0, 0, Z - 12], [0, 0, Z + 22]], [3.8, 4.6], (t, q, x, y, z) => iron(x, y, z), { curve: false });
      f.tube([[-25, 0, Z + 1], [-20, 0, Z + 12], [-10, 0, Z + 20], [0, 0, Z + 23], [10, 0, Z + 20], [20, 0, Z + 12], [25, 0, Z + 1]], (t) => 3 + 2 * Math.sin(t * Math.PI), (t, q, x, y, z) => iron(x, y, z, 1.1));
      both((k) => f.slab(Math.min(k * 14, k * 32), Z - 8, Math.max(k * 14, k * 32), Z + 14, poly([[k * 26, Z - 7], [k * 31.4, Z + 9], [k * 24.6, Z + 6], [k * 16.4, Z + 5.4]]), (d) => 2 + Math.min(4, d), (d, y, x, z) => (d < 1 ? met(0xb6cacc) : iron(x, y, z))));
      f.tube([[0, -16, Z - 6], [0, 16, Z - 6]], [2.4, 2.4], (t, q, x, y, z) => tone(0x6a5a48, cell(y, x, 3, 40) > 0.6 ? 1.1 : 0.94), { curve: false }); both((k) => f.orb(0, k * 16, Z - 6, 3, 3, 3, met(0x7a949a)));
      links(f, [[4, 5, Z - 6], [12, 7, Z + 2], [6, 7, Z + 12], [-8, 7, Z + 10], [-14, 6, Z + 18]], 0x92aab0, 1.7);
      f.tube([[-12, -5, Z + 20], [-10, -6, Z + 8], [-14, -5, Z - 2]], [1.6, 0.6], 0x2e5e48); f.tube([[14, 4, Z + 18], [16, 5, Z + 6], [12, 4, Z - 5]], [1.6, 0.6], 0x46805e); for (const [x, y, z] of [[3.4, -3.4, 14], [-4, 3, 4], [18, -3.4, 15], [-20, 3.4, 12]]) f.orb(x, y, Z + z, 2, 2, 1.7, 0xc8c4b4);
      f.orb(0, 0, Z + 22, 4, 7, 4, (dx, dy, dz) => H.fire(0.9 - Math.hypot(dx, dz) * 0.5));
    }),
    // The Veil.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-3, 38], [-14, 54]], string: 0xf4fafa, l: prof([0, 2], [0.5, 2.2], [1, 0.4]), r: prof([0, 2], [0.5, 2.2], [1, 0.4]),
      skin: (p) => tone(blend(0x8a9a94, 0xd6e4e4, p.t + p.u * 0.1), wrapT(p.a + p.s * 2, 7) < 0.7 ? 0.8 : 1), whole: true,
      extra: (f, w, b, k) => { const pts = [w(0.08), w(0.3), w(0.52), w(0.74), w(0.92)].map((q) => [q.x, q.z]); const out = [[pts[4][0] + 3, pts[4][1]], [pts[3][0] + 10, pts[3][1]], [pts[2][0] + 13, pts[2][1]], [pts[1][0] + 11, pts[1][1]], [pts[0][0] + 6, pts[0][1]]]; const all = [...pts, ...out], xs = all.map((q) => q[0]), zs = all.map((q) => q[1]); f.slab(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), poly(all), 0.4, (d, y, x, z) => { if (d < 0.7) return 0xffffff; const u = wrapT(x + z * 0.5, 2.6), v = wrapT(z - x * 0.5, 2.6); return u < 0.8 || v < 0.8 ? 0xd6e4e4 : Math.hypot(wrapT(x, 7.8) - 3.9, wrapT(z, 7.8) - 3.9) < 1.7 ? 0xf4fafa : null; }); for (const q of out) f.orb(q[0], 0, q[1], 1.1, 1.1, 1.1, met(0xffffff)); },
      riser: (f) => { for (const [x, z, a, c] of [[3, 2, 9, 7], [4, 0, 11, 0], [3, -2, 9, -6]]) f.tube([[x, 0, z], [(x + a) / 2, 0, z * 0.8], [a, 0, c]], [1.3, 0.5], 0xeec0b4); f.orb(3.4, 0, 0, 2.2, 3, 2.2, met(0xffffff)); },
    }),
    // The Drowned Candelabrum.
    staff: staff(H, (f) => {
      const arm = met(0x7a949a);
      f.lathe(89, 100, prof([89, 3], [93, 5], [97, 2.6], [100, 3.4]), (z, ang) => (wrapT(ang * 1.27 + z * 0.1, 1) < 0.2 ? 0x2e5e48 : arm));
      for (const [x, y, z] of [[0, 0, 112], [-8, 3, 108], [8, -3, 108], [-15, 0, 105], [15, 0, 105]]) {
        f.tube(x ? [[0, 0, 96], [x * 0.6, y * 0.6, 94.6], [x, y, 98], [x, y, z - 4]] : [[0, 0, 98], [0, 0, z - 4]], 1.2, arm, { curve: !!x });
        f.lathe(z - 5, z - 3, 2.9, arm, { cx: x, cy: y }); f.lathe(z - 3, z + 4, 1.6, (q, ang) => (q > z + 2.6 ? 0xffffff : tone(0xe8e4d4, wrapT(ang * 0.955, 1) < 0.3 ? 0.88 : 1)), { cx: x, cy: y });
        f.tube([[x + 1.4, y, z + 2], [x + 1.8, y, z - 3]], 0.6, 0xf4f0e0); flame(f, x, y, z + 4, x ? 9 : 12, 2, H.flame, { seed: x + 40 });
      }
      f.tube([[-14, 0, 101], [-6, -2, 90], [6, 2, 90], [14, 0, 101]], [0.8, 0.8], met(0xf4fafa)); for (const [x, y, z] of [[-10, -1, 94.4], [-3, -2, 89.4], [3, 1.6, 89.4], [10, 1, 94.4]]) f.orb(x, y, z, 1.4, 1.4, 1.4, met(0xffffff));
      f.tube([[3, 0, 96], [7, 1, 88], [4, 2, 78]], [1.2, 0.5], 0x2e5e48);
    }),
    // Something Blue.
    dagger: dagger(H, {
      path: [[0, 9], [0, 54]], l: prof([0, 2.2], [0.35, 3.4], [1, 0]), h: 1.3, bevel: 1.6, skin: (p) => (p.d < 0.6 ? lit(0xf0fcff) : p.d < 1.3 ? met(0xe8fafa) : H.fire(0.4 + Math.sin(p.a * 0.5 + p.s) * 0.2 + (1 - p.t) * 0.2)),
      extra: (f) => { f.tube([[2, 1.4, 10], [-1.6, 1.8, 17], [1.4, 1.6, 25]], [0.8, 0.4], 0x2e5e48); },
    }),
  }),

  /* ------------------------------ Duke Valdric Corvane, the Sunless ------------------------------ */
  sunlessduke: (H) => ({
    // Sunless.
    sword: blade(H, {
      x: 23, path: [[0, 13], [0, 100]], l: (t, a) => Math.max(0, prof([0, 4.6], [0.6, 5.6], [0.85, 4], [1, 0])(t) + Math.sin(a * 0.46) * 1.5 * (1 - t * 0.5)), r: (t, a) => Math.max(0, prof([0, 4.6], [0.6, 5.6], [0.85, 4], [1, 0])(t) - Math.sin(a * 0.46) * 1.5 * (1 - t * 0.5)), h: 2,
      skin: (p) => { const m = Math.sin(p.a * 0.46) * 1.3 * (1 - p.t * 0.5) * -1, v = Math.abs(p.s - m); if (p.d < 0.7) return H.fire(0.85); if (p.d < 1.7) return H.fire(0.36); if (p.d < 2.3) return met(0x3a1420); if (p.t < 0.88 && v < 0.7) return H.fire(1 - v * 0.5); if (p.t < 0.88 && v < 1.2) return met(0xe4b860); return H.plate(p.s, p.a); },
      extra: (f, w) => { blackSun(f, 0, 28, 4.4, 2.8); for (const t of [0.42, 0.56, 0.7]) { const q = w(t); f.orb(q.x, 0, q.z, 1.1, 2.4, 1.1, met(0xf0c468)); } },
    }),
    // The Morning, Taken: a sun with its light let out.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z + 2, 12.4, 11.6, 12.4, (dx, dy, dz, x, y, z) => { const c = Math.abs(Math.sin(x * 0.34 + Math.sin(z * 0.4 + y * 0.4) * 1.2) * 2.4); return c < 0.34 ? H.fire(0.9 - c) : c < 0.6 ? 0x3a0818 : hash3(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), 88) > 0.7 ? 0x1e1826 : 0x0c0810; });
      f.slab(-32, Z - 24, 32, Z + 34, (x, z) => { const q = Math.hypot(x, z - Z - 2), e = Math.abs(wrapT(Math.atan2(z - Z - 2, x) * (16 / TAU), 1) - 0.5) * 2, long = Math.abs(wrapT(Math.atan2(z - Z - 2, x) * (8 / TAU), 1) - 0.5) > 0.25 ? 1 : 0.5; return Math.max(q - 14.4 - (1 - e) ** 1.3 * 12 * long, 12 - q); }, (d, x, z) => 2.6 - Math.min(1.4, Math.max(0, Math.hypot(x, z - Z - 2) - 15) * 0.14), (d, y, x, z) => { const q = Math.hypot(x, z - Z - 2); return q < 14 ? H.fire(1) : q < 16 ? H.fire(0.7) : d < 0.5 ? met(0xf8e0a0) : q < 19 ? H.fire(0.4) : met(0xe4b860); });
      both((k) => { f.tube([[k * 3, 0, Z - 12], [k * 13, 0, Z - 14], [k * 18, 0, Z - 6], [k * 15, 0, Z + 1]], [2.6, 0.6], H.tusk); f.orb(0, k * 11.4, Z + 2, 5, 1.6, 5, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.7 ? met(0xf0c468) : H.fire(0.95))); });
    }),
    // Night Without End.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-3, 38], [-14, 54]], string: 0xff6a30, glowString: true, l: prof([0, 2.6], [0.4, 2.8], [1, 0.5]), r: prof([0, 2.6], [0.4, 2.8], [1, 0.5]), h: (t) => lerp(2.8, 1, t),
      skin: (p) => (p.d < 0.6 ? met(0xe4b860) : Math.abs(p.s) < 0.5 && p.t < 0.86 ? H.fire(0.75) : H.plate(p.s, p.a)),
      extra: (f, w, b, k) => { const a = w(0.1), c = w(0.44), e = w(0.8); wing(f, [a.x, a.z], [[a.x + 13, a.z + k * 1], [a.x + 14.4, a.z + k * 13], [c.x + 13, c.z + k * 5], [e.x + 5, e.z + k * 2]], 0.34, BAT, { h: 0.55, r: 1.3 }); for (const [t, l] of [[0.5, 6], [0.72, 5]]) { const q = w(t); tusk(f, H, [[q.x + 1, 0, q.z], [q.x - 5, 0, q.z + k * 1], [q.x - l - 1, 0, q.z + k * l * 0.8]], 1.3); } },
      riser: (f) => blackSun(f, 5, 0, 3.8, 3.4),
    }),
    // The Regent of the Eclipse.
    staff: staff(H, (f) => {
      f.slab(-21, 92, 21, 134, (x, z) => { const q = Math.hypot(x, z - 113), e = Math.abs(wrapT(Math.atan2(z - 113, x) * (14 / TAU), 1) - 0.5) * 2; return Math.max(q - 14.2 - (1 - e) ** 1.4 * 6, 9.6 - q); }, 1.8, (d, y, x, z) => { const q = Math.hypot(x, z - 113); return q < 11 ? H.fire(1) : q < 13 ? H.fire(0.7) : q < 15 ? H.fire(0.4) : met(d < 0.5 ? 0xf8e0a0 : 0xe4b860); });
      f.orb(0, 0, 113, 8, 5, 8, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.9 ? H.fire(0.5) : 0x0c0810));
      both((k) => { f.tube([[k * 7.6, 0, 113], [k * 11, 0, 113]], 0.8, met(0xe4b860), { curve: false }); wing(f, [k * 2, 91], [[k * 12, 103], [k * 17.4, 96], [k * 13, 87]], 0.42, BAT, { h: 0.7, r: 1.6 }); f.tube([[k * 2, k * 2, 88], [k * 7, k * 4, 93], [k * 7, k * 2, 101]], [1.8, 0.5], H.tusk); });
      f.tube([[0, 0, 105], [0, 0, 100]], 0.8, met(0xe4b860), { curve: false }); f.lathe(92, 101, prof([92, 4], [96, 5], [101, 3]), (z, ang) => (wrapT(ang * 1.91, 1) < 0.2 ? met(0xe4b860) : H.plate(ang * 4, z)));
    }),
    // The Bargain.
    dagger: dagger(H, {
      path: [[0, 9], [0, 55]], l: (t, a) => Math.max(0, prof([0, 3.4], [0.6, 2.8], [1, 0])(t) + Math.sin(a * 0.62) * 1.1 * (1 - t * 0.6)), r: (t, a) => Math.max(0, prof([0, 3.4], [0.6, 2.8], [1, 0])(t) - Math.sin(a * 0.62) * 1.1 * (1 - t * 0.6)), h: 1.3,
      skin: (p) => { const v = Math.abs(p.s + Math.sin(p.a * 0.62) * 1 * (1 - p.t * 0.6)); return p.d < 0.6 ? H.fire(0.85) : p.d < 1.1 ? H.fire(0.36) : v < 0.45 && p.t < 0.9 ? met(0xf0c468) : H.plate(p.s, p.a); },
      guard: (f) => { both((k) => wing(f, [k, 8.6], [[k * 6, 13], [k * 9, 9.6], [k * 6, 5]], 0.4, BAT, { h: 0.6, r: 0.9 })); blackSun(f, 0, 9.4, 2.6, 2.4, { rays: 10 }); },
    }),
  }),

  /* ------------------------------ Khezzik, the Amber Sting ------------------------------ */
  khezzik: (H) => ({
    // Ambersting.
    sword: blade(H, {
      x: [-16, 21], path: [[0, 13], [-3, 40], [-1, 68], [12, 98]], l: prof([0, 4], [0.5, 5], [0.85, 3], [1, 0]), r: prof([0, 4], [0.5, 5.6], [0.85, 3.4], [1, 0]), h: 2.2,
      skin: (p) => { if (p.d < 1.6) return lit(p.d < 0.6 ? 0xfff2b0 : 0xffc040); const bug = p.t > 0.44 && p.t < 0.6 && Math.abs(p.s) < 1.2 - Math.abs(p.t - 0.52) * 9; return p.t < 0.16 ? H.plate(p.s, p.a) : bug || (p.t > 0.45 && p.t < 0.6 && wrapT(p.a, 3) < 0.5 && Math.abs(p.s) < 3) ? 0x3a1c08 : H.fire(0.42 + cell(p.s + p.a * 0.3, p.a, 4, 41) * 0.36 - p.t * 0.1); },
      extra: (f) => { for (const [x, z] of [[-1.6, 27], [-2.6, 34]]) both((k) => tusk(f, H, [[x + k * 3, 0, z], [x + k * 8.4, 0, z + 1], [x + k * 9.6, 0, z + 7]], 1.5)); },
    }),
    // The Pincer.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z, 11, 9.4, 11, pO(H)); ring(f, Z - 10, 5, H.ring, { w: 1.6 });
      both((k) => { f.orb(k * 14, 0, Z + 5, 10, 8.6, 9.4, pO(H, 1.06));
        f.tube([[k * 16, 0, Z + 11], [k * 25, 0, Z + 17], [k * 24, 0, Z + 27], [k * 14, 0, Z + 34]], [5.4, 0.7], (t, q, x, y, z, s) => (t > 0.66 ? H.tusk(t, q, x, y, z, s) : H.plate(x + y, z, s > 0 ? 1.1 : 0.94)));
        f.tube([[k * 9, 0, Z + 11], [k * 12, 0, Z + 17], [k * 13, 0, Z + 23], [k * 9.4, 0, Z + 29]], [4, 0.6], (t, q, x, y, z, s) => (t > 0.6 ? H.tusk(t, q, x, y, z, s) : H.plate(x + y, z, s > 0 ? 1.06 : 0.9)));
        for (let i = 0; i < 4; i++) f.orb(k * (21 - i * 1.6), 0, Z + 17 + i * 4, 1.6, 2, 1.4, H.bone[3]);
        round(5, (c, s) => f.orb(k * (14 + c * 6.6), 8, Z + 5 + s * 6, 1.1, 1, 1.1, H.fire(0.8))); round(5, (c, s) => f.orb(k * (14 + c * 6.6), -8, Z + 5 + s * 6, 1.1, 1, 1.1, H.fire(0.8))); });
      f.orb(0, 0, Z + 1, 5.4, 10.6, 5.4, (dx, dy, dz) => H.fire(1 - Math.hypot(dx, dz) * 0.55));
    }),
    // Stingtail.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-2, 38], [-13, 54]], string: 0xffc040, glowString: true, l: (t, a) => prof([0, 2.8], [1, 0.8])(t) * (0.8 + 0.34 * Math.sin((wrapT(a, 7) / 7) * Math.PI)), r: (t, a) => prof([0, 2.8], [1, 0.8])(t) * (0.8 + 0.34 * Math.sin((wrapT(a, 7) / 7) * Math.PI)), h: (t) => lerp(3, 1.4, t), bevel: 1.6,
      skin: (p) => { const v = wrapT(p.a, 7); return v < 0.9 ? H.fire(0.7) : v > 5.8 ? 0xd0a45c : H.plate(p.s, p.a, p.s > 0 ? 1.1 : 0.9); },
      extra: (f, w, b, k) => { for (const t of [0.3, 0.46, 0.62, 0.78]) { const q = w(t); tusk(f, H, [[q.x + 1.4, 0, q.z], [q.x + 6, 0, q.z + k], [q.x + 8, 0, q.z + k * 5]], 1.2); } f.orb(-12.4, 0, k * 53, 2.6, 2.4, 2.6, H.fire(0.7)); tusk(f, H, [[-12, 0, k * 54], [-7, 0, k * 58], [-3, 0, k * 55]], 1.6); },
      riser: (f) => gem(f, 4.4, 0, 3, H.gem, { rim: 0xeeae3a, h: 3.6, sides: 6 }),
    }),
    // The Fly in Amber.
    staff: staff(H, (f) => {
      f.orb(0, 0, 111, 9, 8, 11.4, (dx, dy, dz, x, y, z) => { if (Math.abs(dy) > 0.42) { const v = z - 111, b = Math.hypot(x / 1.7, (v + 1) / 5), wng = Math.hypot((Math.abs(x) - 3.4) / 2.6, (v - Math.abs(x) * 0.5) / 2); if (b < 1) return wrapT(v, 2.4) < 0.7 ? 0x5a2c06 : 0x24100a; if (Math.hypot(x / 1.7, (v - 5) / 1.5) < 1) return 0x24100a; if (wng < 1) return wng > 0.7 ? 0x7a3e0c : lit(0xffe49a); if (Math.abs(x) < 6 && Math.abs(x) > 1.4 && wrapT(v + Math.abs(x) * 0.5, 3.4) < 0.6 && v < 3 && v > -6) return 0x3a1c08; } return dx < -0.36 && dz > 0.42 ? H.fire(1) : H.fire(0.62 - Math.hypot(dx, dz) * 0.3); });
      f.lathe(90, 103, prof([90, 2.4], [98, 4], [103, 6]), (z, ang) => H.plate(ang * 5, z));
      round(4, (c, s) => { f.tube([[c * 2.4, s * 2.4, 90], [c * 11, s * 10, 97], [c * 12, s * 11, 109], [c * 7, s * 6.4, 121]], [2.2, 0.4], (t, q, x, y, z, side) => (t > 0.6 ? H.tusk(t, q, x, y, z, side) : wrapT(t * 10, 1) < 0.16 ? H.fire(0.6) : at(H.hard, side > 0 ? 0.6 : 0.4))); }, 0.78);
      f.tube([[0, 0, 121], [2, 0, 127], [8, 0, 131], [14, 0, 127], [14.4, 0, 122]], [2.6, 0.4], (t, q, x, y, z, s) => (t > 0.66 ? H.fire(0.8) : wrapT(t * 9, 1) < 0.18 ? 0xd0a45c : at(H.hard, s > 0 ? 0.6 : 0.4)));
    }),
    // Barb.
    dagger: dagger(H, {
      x: 17, guard: (f) => both((k) => tusk(f, H, [[0, 0, 8.4], [k * 5.4, 0, 9], [k * 6.4, 0, 13]], 1.6)),
      extra: (f) => { for (let i = 0; i < 4; i++) f.orb(-i * 0.7, 0, 11 + i * 4.6, 3.4 - i * 0.3, 2.6 - i * 0.2, 2.9, (dx, dy, dz) => (dz < -0.6 ? H.fire(0.7) : at(H.hard, 0.45 + dz * 0.2))); f.orb(-1.4, 0, 30, 4.2, 3.2, 4.4, (dx, dy, dz) => H.fire(dx < -0.2 && dz > 0.2 ? 1 : 0.55)); f.tube([[-0.6, 0, 32], [2, 0, 42], [9.4, 0, 53]], [2.7, 0.3], (t, q, x, y, z, s) => blend(0x8a4a08, 0x1c100a, s > 0 ? t : t * 0.6)); },
    }),
  }),

  /* ------------------------------ Siccara, the Pale Reaper: ivory, petal and patience ------------------------------ */
  siccara: (H) => ({
    // The Pale Harvest.
    sword: blade(H, {
      x: [-22, 18], path: [[0, 13], [6, 36], [7, 62], [-3, 84], [-15, 95]], l: prof([0, 3], [0.6, 4.4], [1, 0]), r: prof([0, 3], [0.6, 3.6], [1, 0]), keen: -1, h: 1.5, bevel: 2, vein: 0.5, veinAt: () => 1.2,
      body: (p) => (p.side > 0 && p.d < 1.4 ? 0xf6b0c8 : wrapT(p.a, 12) < 0.6 ? 0xdcb8c4 : tone(blend(0xdcd2be, 0xffffff, p.t), 1)),
      extra: (f, w) => { for (const t of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7]) { const q = w(t); f.tube([[q.x - q.dz * 3.4, 0, q.z + q.dx * 3.4], [q.x - q.dz * 6.6, 0, q.z + q.dx * 6.6 + 1.6]], [1, 0.3], H.bone[3], { curve: false }); } for (const [x, a] of [[2, 1.1], [1, 1.6]]) plume(f, x + 2, 17, a, 11, 2.4, PETALS, { h: 0.9 }); },
    }),
    // Prayerfist: two folded claws.
    maul: maul(H, (f, Z) => {
      both((k) => { f.tube([[k * 3, 0, Z - 12], [k * 12, 0, Z - 6], [k * 17, 0, Z + 6], [k * 12, 0, Z + 18]], [4.6, 5.6], pT(H, 1)); f.tube([[k * 12, 0, Z + 18], [k * 24, 0, Z + 16], [k * 28, 0, Z + 2], [k * 23, 0, Z - 12]], [5, 0.6], (t, q, x, y, z, s) => (t > 0.7 ? 0xf2a4c0 : s > 0 ? 0xffffff : H.plate(x + y, z)));
        for (let i = 0; i < 5; i++) f.tube([[k * (20 - i * 0.6), 0, Z + 13 - i * 5], [k * (14 - i * 0.4), 0, Z + 9 - i * 5]], [1.7, 0.4], H.bone[3], { curve: false });
        for (const [a, l, y] of [[0.4, 17, 0], [1.2, 15, 3], [-0.4, 14, -3]]) plume(f, k * 3, Z + 9, k * a, l, 4, PETALS, { h: 0.8, y }); });
      f.orb(0, 0, Z + 3, 7.4, 8.6, 9.6, pO(H, 1.04)); both((y) => f.orb(0, y * 7, Z + 5, 3.4, 2.6, 4, (dx, dy, dz) => H.fire(1 - Math.hypot(dx, dz) * 0.5)));
    }),
    // Petalfall.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-3, 38], [-14, 54]], string: 0x7af4c4, glowString: true, l: prof([0, 2], [0.5, 2.4], [1, 0.4]), r: prof([0, 2], [0.5, 2.4], [1, 0.4]),
      skin: (p) => (p.d < 0.6 ? 0xffffff : wrapT(p.a, 14) < 1 ? 0xc07894 : tone(blend(0xc8bca6, 0xfff6fa, p.t), p.s > 0 ? 1 : 0.9)),
      extra: (f, w, b, k) => { for (const [t, l, a] of [[0.18, 13, 1.3], [0.3, 12.4, 1.05], [0.44, 11, 0.85], [0.58, 9.4, 0.65], [0.72, 7.4, 0.45]]) { const q = w(t); plume(f, q.x + 0.6, q.z, k > 0 ? a : Math.PI - a, l, 2.9, PETALS, { h: 0.6 }); } for (const t of [0.42, 0.58, 0.74]) { const q = w(t); f.tube([[q.x - 1, 0, q.z], [q.x - 5, 0, q.z + k * 2]], [1, 0.3], H.bone[3], { curve: false }); } },
      riser: (f) => { f.orb(4.4, 0, 0, 3, 3, 3.4, pO(H, 1.04)); both((k) => f.orb(5.8, 0, k * 2.4, 1.6, 2.6, 1.6, H.fire(0.9))); },
    }),
    // The Reaper's Bloom.
    staff: staff(H, (f) => {
      const petal = (n, r, z0, z1, w, o) => round(n, (c, s) => f.tube([[c * 2, s * 2, z0], [c * r * 0.8, s * r * 0.8, z0 + (z1 - z0) * 0.3], [c * r, s * r, z0 + (z1 - z0) * 0.72], [c * r * 0.82, s * r * 0.82, z1]], (t) => w * Math.sin(0.35 + t * 2.6) + 0.3, (t, q, x, y, z, side) => (t > 0.86 ? 0xcc6a90 : Math.abs(side) < 0 ? 0xffffff : blend(0xe08aac, 0xfff0f4, 1 - Math.abs(t - 0.4)))), o);
      petal(5, 13.4, 92, 112, 3.8, 0.2); petal(5, 9.4, 95, 121, 3.4, 0.83); petal(3, 5, 99, 126, 2.6, 0.4);
      f.orb(0, 0, 110, 4.4, 4.4, 6, (dx, dy, dz) => H.fire(0.95 - Math.hypot(dx, dy) * 0.3)); round(5, (c, s) => { f.tube([[c * 2, s * 2, 113], [c * 5, s * 5, 122], [c * 7.4, s * 7.4, 127]], 0.55, 0xf6d0da); f.orb(c * 7.4, s * 7.4, 127.6, 1.2, 1.2, 1.2, H.fire(0.95)); });
      both((k) => f.tube([[k * 2, 0, 88], [k * 12, 0, 95], [k * 18, 0, 107], [k * 14, 0, 121], [k * 7, 0, 126]], [2.2, 0.4], (t, q, x, y, z, s) => (t > 0.74 ? 0xf2a4c0 : wrapT(t * 9, 1) < 0.12 ? 0xb8708c : s > 0 ? 0xffffff : 0xdcd2be)));
    }),
    // Quiet Grace.
    dagger: dagger(H, {
      x: [-9, 17], path: [[0, 9], [-3, 24], [0, 40], [11, 53]], l: prof([0, 2.4], [0.5, 3.4], [1, 0]), r: prof([0, 2], [0.5, 2.6], [1, 0]), keen: 1, h: 1.1, vein: 0, body: (p) => tone(blend(0xf6b0c8, 0xffffff, p.t), 1),
      extra: (f, w) => { for (const t of [0.3, 0.44, 0.58]) { const q = w(t); f.tube([[q.x + q.dz * 2, 0, q.z - q.dx * 2], [q.x + q.dz * 4.6, 0, q.z - q.dx * 4.6 + 1]], [0.8, 0.3], H.bone[3], { curve: false }); } },
    }),
  }),

  /* ------------------------------ Sir Brannoch, the Hollowed Knight: verdigris and mushrooms ------------------------------ */
  brannoch: (H) => ({
    // Hollow Oath: an honest sword with something growing through it.
    sword: blade(H, {
      path: [[0, 13], [0, 98]], l: (t, a) => Math.max(0, prof([0, 5], [0.76, 5.8], [1, 0])(t) - (cell(a, 4, 9, 42) > 0.74 ? 1.8 : 0)), r: prof([0, 5], [0.76, 5.8], [1, 0]), vein: 0.7, veinAt: (p) => Math.sin(p.a * 0.2) * 2 + Math.sin(p.a * 0.53), wide: 2.2,
      extra: (f) => { for (const [x, z, r, l] of [[4.6, 30, 2.4, 2], [-5, 47, 2, -2], [5, 66, 1.8, 1.4]]) shroom(f, H, x, 0, z, r, 2.6, l); f.tube([[-3, 1.8, 16], [3, 2.4, 27], [-3, 2.2, 40], [2, 2, 54], [0, 1.8, 66]], [1, 0.4], 0xcab48e); for (const [x, z] of [[-2, 22], [2.4, 36], [1, 60]]) f.orb(x, -1.8, z, 1.2, 1, 1.2, H.fire(0.85)); },
    }),
    // Sporefall.
    maul: maul(H, (f, Z) => {
      f.lathe(Z - 12, Z + 10, prof([Z - 12, 6], [Z - 6, 5], [Z + 4, 6.4], [Z + 10, 9]), (z, ang) => (wrapT(ang * 1.6, 1) < 0.16 ? 0xa08a6a : 0xeadcbc));
      f.fill(-27, -14, Z - 2, 27, 14, Z + 28, (x, y, z) => { const v = (z - Z) / 26, r = Math.hypot(x / 26, y / 13.4); if (v < 0) return r < 0.94 && z > Z - 1.4 - (1 - r) * 0 ? (wrapT(Math.atan2(y / 13.4, x / 26) * 6.4, 1) < 0.4 ? H.fire(0.85) : 0xe8b8f0) : null; if (r ** 2.2 + v ** 2 > 1) return null; if (v < 0.07) return H.fire(0.6); return Math.hypot(wrapT(x + (Math.floor(z / 7) & 1) * 4, 8.4) - 4.2, wrapT(z, 7) - 3.5) < 1.9 ? H.fire(0.95) : tone(blend(0x4a1c58, 0x9a44b0, v), cell(x, z + y, 3, 43) > 0.7 ? 1.12 : 1); });
      for (const [x, y, z, r, k] of [[-9, -5, -12, 4.4, -4], [10, 4, -10, 5, 5], [6, -7, -14, 3, 1]]) shroom(f, H, x * 0.4, y * 0.4, Z + z, r, 8, k);
      ring(f, Z - 11, 5.4, H.ring, { w: 1.7 });
    }),
    // Rootbound.
    bow: longbow(H, {
      limb: [[1, 4], [4, 17], [-4, 38], [-13, 54]], string: 0xe07af4, glowString: true, l: (t, a) => prof([0, 2.4], [1, 0.8])(t) + Math.sin(a * 0.5) * 0.5, r: (t, a) => prof([0, 2.4], [1, 0.8])(t) + Math.sin(a * 0.5 + 2) * 0.5, h: (t) => lerp(2.6, 1.2, t),
      skin: (p) => (Math.abs(p.s - Math.sin(p.a * 0.3) * 1.2) < 0.4 ? H.fire(0.7) : p.t < 0.2 ? H.plate(p.s, p.a) : tone(blend(0x74604a, 0xcab48e, p.t * 0.7 + p.u * 0.14), wrapT(p.a * 0.5 + p.s * 2, 3) < 0.7 ? 0.8 : 1)),
      extra: (f, w, b, k) => { const a = w(0.1), c = w(0.4), e = w(0.72); f.tube([[a.x + 3, 1, a.z], [c.x - 4, 0, c.z - k * 5], [c.x + 5, 0, c.z + k * 3], [e.x, 0, e.z]], [1.4, 0.5], 0xa08a6a); for (const [t, r] of [[0.26, 2.7], [0.5, 2.2], [0.74, 1.8]]) { const q = w(t); f.orb(q.x + 3.4, 0, q.z, r, 2.4, r * 0.8, (dx, dy, dz) => (dz * k < -0.3 ? H.fire(0.8) : 0x9a44b0)); f.tube([[q.x, 0, q.z - k], [q.x + 3, 0, q.z - k * 1.4]], 0.9, 0xeadcbc, { curve: false }); } },
      riser: (f) => gem(f, 4, 0, 2.7, H.gem, { rim: 0xa0a4bc, h: 3.4 }),
    }),
    // The Passenger.
    staff: staff(H, (f) => {
      f.lathe(92, 116, prof([92, 5], [97, 7.4], [108, 7.8], [116, 5.4]), (z, ang, q, x) => { const a = Math.abs(x); if (z > 104 && z < 107.4 && a < 6 && a > 0.7) return q > 0.9 ? null : H.fire(0.95); if (a < 0.7) return H.trimT(0.9); return z < 93.6 || z > 114 ? H.trimT() : H.plate(ang * 7, z); }, { flat: 0.95 });
      shroom(f, H, 0, 0, 113, 10.4, 13, 0); shroom(f, H, 5, -2, 112, 4.6, 6, 7); shroom(f, H, -5, 2, 112, 4, 5, -7); shroom(f, H, -7, -2, 96, 2.8, 3, -4);
      f.tube([[3, 4, 82], [8, 5, 92], [3, 8, 101], [-5, 7, 109]], [1.4, 0.6], 0xcab48e); f.tube([[-3, -4, 82], [-8, -4, 91], [-4, -8, 101], [4, -7, 108]], [1.4, 0.6], 0xcab48e);
      both((k) => tusk(f, H, [[k * 6.4, 0, 111], [k * 13, 0, 113], [k * 15, 0, 121]], 1.9));
    }),
    // Gillknife.
    dagger: dagger(H, {
      x: [-9, 14], path: [[0, 9], [0, 53]], l: prof([0, 2.4], [0.5, 2.8], [1, 0]), r: prof([0, 2.6], [0.4, 6], [0.72, 5], [1, 0]), keen: 1, h: 1.3, vein: 0,
      body: (p) => (p.s > 0.2 && wrapT(p.a, 2.6) < 1 ? H.fire(0.75) : p.s > 0.2 ? 0x7a3090 : H.plate(p.s, p.a)), extra: (f) => { shroom(f, H, -3, 0, 13, 1.9, 2.6, -1.6); shroom(f, H, 3, 0, 11, 1.5, 2, 2); },
    }),
  }),

  /* ------------------------------ Quillmarrow, the Beekeeper: straw, brass and honey ------------------------------ */
  quillmarrow: (H) => ({
    // The Uncapper.
    sword: blade(H, {
      path: [[0, 13], [0, 97]], l: prof([0, 4.4], [0.1, 6.6], [0.94, 7.4], [1, 4]), r: prof([0, 4.4], [0.1, 6.6], [0.94, 7.4], [1, 4]), h: 1.5, wide: 2,
      skin: (p) => { if (p.d < 2) return H.edge(p.d, 2); if (p.t > 0.08 && p.t < 0.9 && Math.abs(p.s) < 4.8) return H.plate(p.s, p.a); return met(tone(0x9ea2ac, 0.9 + cell(p.s, p.a, 3, 44) * 0.14)); },
      extra: (f) => { for (const [x, z, l] of [[-4, 52, 9], [2.6, 70, 12], [5, 38, 7]]) drip(f, H, x, -1.4, z, l, 1, 0.75); for (const [x, z] of [[-2, 60], [3, 27]]) bee(f, x, -2.4, z, 1.5); },
    }),
    // The Skep: do not shake.
    maul: maul(H, (f, Z) => {
      f.fill(-20, -14, Z - 13, 20, 14, Z + 17, (x, y, z) => { const v = (z - Z + 12) / 28; if (v < 0 || v > 1) return null; const q = wrapT(z - Z + 12, 4) / 4, R = Math.sqrt(Math.max(0, 1 - Math.max(0, v - 0.24) ** 2 / 0.6)), bulge = 1 - (q - 0.5) ** 2 * 0.34; const r = Math.hypot(x / 19, y / 13); if (r > R * bulge) return null; if (Math.hypot(x, (z - Z + 5) * 1.1) < 4 && Math.abs(y) > 8) return Math.hypot(x, (z - Z + 5) * 1.1) < 2.9 ? H.fire(0.4) : 0x5c4418; return at(H.hard, q < 0.14 ? 0.1 : wrapT(Math.atan2(y / 13, x / 19) * 8 + q * 0.6, 1) < 0.2 ? 0.3 : 0.55 + q * 0.2); });
      f.lathe(Z + 15, Z + 20, prof([Z + 15, 3.6], [Z + 20, 1.6]), (z) => at(H.hard, 0.8)); ring(f, Z - 11.6, 13.4, 0xa07038, { w: 1.6, flat: 1 });
      for (const [x, y, z, l] of [[-9, -11.4, -7, 11], [6, -12, -3, 8], [12, -8, -8, 12], [3, 12, -6, 10]]) drip(f, H, x, y, Z + z, l, 1.6, 0.75);
      for (const [x, y, z] of [[-14, -11, 8], [9, -12.6, 10], [16, 9, 3], [-4, 13, 12]]) bee(f, x, y, Z + z, 2.4);
    }),
    // The Drowsy Bow, with a smoker on it.
    bow: longbow(H, {
      limb: [[1, 4], [4, 18], [-4, 38], [-13, 54]], string: 0xffc040, glowString: true, l: prof([0, 2.4], [0.5, 2.6], [1, 0.8]), r: prof([0, 2.4], [0.5, 2.6], [1, 0.8]),
      skin: (p) => (wrapT(p.a, 15) < 1.4 ? H.trimT() : tone(0x8a5a30, 0.86 + hash3(Math.floor(p.s + 40), Math.floor(p.a / 6), 0, 45) * 0.34)),
      extra: (f, w, b, k) => { const pts = [w(0.16), w(0.34), w(0.52)], xs = pts.map((q) => q.x), zs = pts.map((q) => q.z); f.slab(Math.min(...xs) + 1, Math.min(...zs) - 2, Math.max(...xs) + 13, Math.max(...zs) + 2, poly([[pts[0].x + 1, pts[0].z], [pts[0].x + 7, pts[0].z + k * 3], [pts[1].x + 9, pts[1].z + k * 2], [pts[2].x + 5, pts[2].z], [pts[2].x + 1, pts[2].z], [pts[1].x + 1, pts[1].z]]), 1, (d, y, x, z) => H.plate(x, z)); drip(f, H, w(0.3).x + 7, 0, w(0.3).z - 1, 6, 0.9); bee(f, w(0.66).x + 5, 0, w(0.66).z, 1.7); },
      riser: (f) => { f.lathe(-4, 4, 2.8, (z, ang) => (wrapT(z, 2) < 0.6 ? H.trimT(0.7) : met(0x9ea2ac)), { cx: 5 }); f.tube([[5, 0, 4], [6, 0, 7], [10, 0, 9]], [2, 1.1], met(0x9ea2ac)); },
    }),
    // The Honey Dipper.
    staff: staff(H, (f) => {
      for (let i = 0; i < 7; i++) { const r = 10.4 * Math.sin(0.5 + i * 0.36), z = 94 + i * 4; f.lathe(z, z + 2.3, r, (q, ang) => tone(0xa06a34, wrapT(ang * r * 0.4, 1) < 0.2 ? 0.86 : 1)); f.lathe(z + 2, z + 4.2, r * 0.66, (q, ang) => H.fire(0.5 + cell(ang * 4, q, 2, 46) * 0.3)); }
      f.lathe(121, 126, prof([121, 3.6], [126, 1.2]), 0xa06a34);
      for (const [a, z, r, l] of [[0.3, 101, 10, 14], [1.9, 105, 10.6, 9], [3.4, 100, 10, 17], [4.8, 109, 9.6, 12]]) drip(f, H, Math.cos(a) * r, Math.sin(a) * r, z, l, 1.7, 0.72);
      for (const [x, y, z] of [[13, -3, 113], [-12, 4, 118], [6, -10, 124], [-9, -8, 97]]) bee(f, x, y, z, 2);
    }, { z1: 122 }),
    // The Hive Tool.
    dagger: dagger(H, {
      path: [[0, 9], [0, 46], [4, 54]], l: prof([0, 2.4], [0.7, 2.6], [1, 4.4]), h: 1.3, bevel: 1, skin: (p) => { const e = (1 - p.t) * p.total; return e < 4 ? H.edge(e * 0.7, 3) : p.t < 0.62 && Math.abs(p.s) < 1.7 ? H.fire(0.5 + cell(p.s, p.a, 2, 47) * 0.4) : met(p.d < 0.6 ? 0xf2f0e4 : 0x9ea2ac); },
      guard: (f) => { f.block(0, 0, 9, 5.4, 2, 1.7, (x, y, z, e) => (e < 0.5 ? H.trimT() : H.plate(x, z)), 0.6); bee(f, 0, -2.6, 10.4, 1.5); drip(f, H, 3, -1.6, 24, 6, 0.8); },
    }),
  }),

  /* ------------------------------ Vesskir, the Hornet Matriarch ------------------------------ */
  vesskir: (H) => ({
    // The Matriarch.
    sword: blade(H, {
      path: [[0, 13], [0, 99]], l: prof([0, 3], [0.18, 6], [0.36, 3.4], [0.5, 4.4], [1, 0]), h: (t) => (t < 0.4 ? 2.6 : 2), bevel: 2.4,
      skin: (p) => { if (p.t < 0.37) return H.plate(p.s, p.a, p.d < 0.8 ? 1.2 : 1); if (p.d < 1.4) return H.edge(p.d, 1.4); return Math.abs(p.s) < 1 - p.t * 0.6 ? H.fire(0.9 - p.t * 0.3) : tone(blend(0x34283e, 0xc09a28, p.t), 1); },
      extra: (f) => { both((k) => { tusk(f, H, [[k * 2.6, 0, 45], [k * 8, 0, 46], [k * 9, 0, 53]], 1.5); for (const z of [60, 68, 76]) f.tube([[k * 3.4, 0, z], [k * 6, 0, z - 4]], [1.1, 0.3], 0xf0cc58, { curve: false }); }); drip(f, H, 0, 0, 100, 1, 1, 0.9); },
    }),
    // The Paper Nest.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z + 2, 20, 13, 15, (dx, dy, dz, x, y, z) => { const hole = [[-0.42, 0.1, 0.2], [0.34, -0.3, 0.17], [0.2, 0.5, 0.15]].find(([a, b, r]) => Math.abs(dy) > 0.3 && Math.hypot(dx - a, dz - b) < r); if (hole) return Math.hypot(dx - hole[0], dz - hole[1]) < hole[2] * 0.7 ? H.fire(0.6) : 0x5a4630; const v = wrapT(z + Math.sin(x * 0.4 + y * 0.3) * 1.7 + Math.abs(x) * 0.2, 5.4); return v < 0.8 ? 0x5a4630 : tone(at([0xa68c68, 0xc4aa84, 0xe0cca8, 0xf0e0c2], cell(x + v, z, 4, 48)), v < 2 ? 1.05 : 0.95); });
      f.lathe(Z - 15, Z - 8, prof([Z - 15, 4], [Z - 8, 9]), (z, ang) => (wrapT(z, 2.4) < 0.6 ? 0x5a4630 : 0xc4aa84));
      f.lathe(Z + 13, Z + 28, prof([Z + 13, 6], [Z + 19, 5], [Z + 28, 0.6]), (z) => (z > Z + 22 ? H.fire(0.8) : wrapT(z, 3.6) < 1.8 ? 0xd0a42e : 0x201828));
      both((k) => { f.tube([[k * 18, 0, Z + 2], [k * 25, 0, Z + 2], [k * 32, 0, Z - 2]], [4.4, 0.5], (t) => (wrapT(t * 5, 1) < 0.5 ? 0x201828 : 0xd0a42e)); wing(f, [k * 6, Z + 13], [[k * 18, Z + 28], [k * 26, Z + 20], [k * 21, Z + 12]], 0.36, CLEAR, { h: 0.5, r: 1 }); });
      for (const [x, y, z] of [[-11, -12.4, 9], [8, -13, -6], [-6, 12.6, -7], [14, 10, 8]]) wasp(f, H, x, y, Z + z, 2.6);
    }),
    // Dronewing.
    bow: longbow(H, {
      limb: [[1, 4], [4, 18], [-3, 38], [-14, 54]], string: 0xb0f03a, glowString: true, l: prof([0, 2.6], [1, 0.6]), r: prof([0, 2.6], [1, 0.6]),
      extra: (f, w, b, k) => { const a = w(0.12), c = w(0.5); wing(f, [a.x + 1, a.z], [[a.x + 9, a.z + k * 24], [a.x + 13, a.z + k * 15], [a.x + 11, a.z + k * 4]], 0.3, CLEAR, { h: 0.5, r: 0.9 }); wing(f, [c.x + 1, c.z], [[c.x + 6, c.z + k * 13], [c.x + 7, c.z + k * 4]], 0.3, CLEAR, { h: 0.5, r: 0.7 }); f.tube([[-12, 0, k * 53], [-9, 0, k * 58], [-4, 0, k * 60]], [1.3, 0.3], H.fire(0.85)); },
      riser: (f) => { f.orb(4.6, 0, 0, 3, 3, 4, (dx, dy, dz) => (wrapT(dz * 2.4, 1) < 0.45 ? 0xd0a42e : 0x201828)); both((y) => f.orb(6, y * 2, 2, 1.3, 1.4, 2, H.fire(0.75))); },
    }),
    // Royal Venom.
    staff: staff(H, (f) => {
      f.lathe(90, 96, prof([90, 2.4], [96, 4]), H.trimT());
      f.orb(0, 0, 103, 7.4, 7.4, 10, (dx, dy, dz, x, y, z) => { const v = wrapT(z, 5); return v < 0.7 ? H.fire(0.8) : v < 2.6 ? 0xd0a42e : 0x34283e; });
      f.orb(0, 0, 117, 5.4, 5, 5, (dx, dy, dz) => { const e = Math.hypot((Math.abs(dx) - 0.6) * 1.4, dz - 0.1); return e < 0.46 ? H.fire(e < 0.24 ? 1 : 0.6) : Math.abs(dx) < 0.2 && dz < -0.2 ? 0xf0cc58 : 0x201828; });
      both((k) => { f.tube([[k * 1.6, 0, 121], [k * 4, 0, 128], [k * 10, 0, 131]], [0.9, 0.6], 0x34283e); f.orb(k * 10, 0, 131, 1.2, 1.2, 1.2, H.fire(0.9)); wing(f, [k * 4, 110], [[k * 15, 127], [k * 20, 119], [k * 17, 111]], 0.34, CLEAR, { h: 0.5, r: 1 }); wing(f, [k * 4, 107], [[k * 18, 106], [k * 15, 98]], 0.34, CLEAR, { h: 0.5, r: 0.9 }); f.tube([[k * 2, 0, 113.6], [k * 4.4, 0, 111], [k * 2, 0, 109.6]], [1.1, 0.4], 0xf0cc58); for (const [z, l] of [[108, 1], [103, 0], [98, -1]]) f.tube([[k * 5, -3, z], [k * 11, -6, z + l * 2 + 2], [k * 12, -7, z - 6]], [0.9, 0.35], 0x201828); });
      round(4, (c, s, i) => f.orb(c * 2.4, s * 2.4, 123.6 + (i & 1), 0.9, 0.9, 2, 0xf0cc58));
    }),
    // The Queen's Kiss.
    dagger: dagger(H, {
      extra: (f) => { f.orb(0, 0, 17, 4, 3.4, 8, (dx, dy, dz, x, y, z) => (wrapT(z, 4.4) < 2 ? 0xd0a42e : wrapT(z, 4.4) > 4 ? H.fire(0.8) : 0x201828)); f.tube([[0, 0, 23], [0.6, 0, 38], [0, 0, 56]], [2.4, 0.3], (t, q, x, y, z, s) => blend(0x4a3a10, 0xfff0a8, t)); vein(f, H, [[0.2, 26], [0.6, 38], [0.3, 48]], 0.5); both((k) => { for (const z of [34, 41]) f.tube([[k, 0, z], [k * 3.4, 0, z - 3.4]], [0.9, 0.3], 0xf0cc58, { curve: false }); }); drip(f, H, 0, 0, 56, 0.6, 0.8, 0.9); },
    }),
  }),

  /* ------------------------------ Lumivane, the Gloammoth ------------------------------ */
  lumivane: (H) => ({
    // Moonwing.
    sword: blade(H, {
      x: 22, path: [[0, 13], [-2, 40], [1, 70], [9, 98]], l: prof([0, 3], [0.5, 4.4], [1, 0]), r: prof([0, 3], [0.5, 4.8], [1, 0]), h: 1.5, wide: 2.4,
      skin: (p) => { const e = Math.hypot(p.s * 1, (p.a - p.total * 0.42) * 0.5); if (e < 1.4) return H.fire(1); if (e < 2.4) return 0x241f42; if (e < 3) return H.fire(0.5); return p.d < 1.2 ? lit(0xffffff) : p.d < 2.4 ? met(0xd8d8ec) : tone(blend(0x3a3264, 0xa8b4e0, p.t), wrapT(p.a - Math.abs(p.s) * 1.4, 5) < 0.6 ? 0.78 : 1); },
      extra: (f) => both((k) => { mothwing(f, k, [k * 1.4, 18], 7, 0.62); }),
    }),
    // The Lamp every moth goes to.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z + 2, 9.4, 9.4, 11, (dx, dy, dz) => H.fire(1 - Math.hypot(dx, dz) * 0.4));
      for (const z of [-11, 13]) { f.lathe(Z + z - 2.4, Z + z + 2.4, 12.6, (q, ang) => (Math.abs(q - Z - z) > 1.7 ? H.trimT(1.15) : H.plate(ang * 12, q))); }
      round(6, (c, s) => f.tube([[c * 11.4, s * 11.4, Z - 10], [c * 12.4, s * 12.4, Z + 1], [c * 11.4, s * 11.4, Z + 13]], 1.2, H.trimT()));
      f.lathe(Z + 15, Z + 25, prof([Z + 15, 11], [Z + 20, 5], [Z + 25, 1.4]), (z, ang) => (wrapT(ang * 0.955, 1) < 0.12 ? H.trimT(1.2) : H.plate(ang * 8, z)), { sides: 6 });
      both((k) => { mothwing(f, k, [k * 10, Z + 1], 12, 0.94, 0); mothwing(f, k, [k * 10, Z - 2], 8.4, 2.1, 0); });
    }),
    // Gloamwings.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-3, 38], [-13, 54]], string: 0xb4d8ff, glowString: true, l: prof([0, 2.2], [1, 0.5]), r: prof([0, 2.2], [1, 0.5]), whole: true,
      skin: (p) => (p.d < 0.6 ? met(0xf4f6ff) : H.soften(p.s, p.a)),
      extra: (f, w, b, k) => { const z = w(0.14), s = k, q = w(0.46); wing(f, [z.x, z.z], [[z.x + 5, z.z + s * 26], [z.x + 12, z.z + s * 20], [z.x + 13, z.z + s * 8]], 0.2, { skin: 0x9490b6, hi: 0xf4f6ff, bone: 0xc8ccec }, { h: 0.55, r: 0.8 }); f.orb(q.x + 7, 0, q.z - s * 1.4, 3.4, 1.1, 3.4, (dx, dy, dz) => { const r = Math.hypot(dx, dz); return r < 0.4 ? H.fire(1) : r < 0.76 ? 0x241f42 : H.fire(0.5); }); tuft(f, k > 0 ? 12 : -12, 2.4, 5, [0xb8b6d4, 0xf4f6ff, 0x706c92], 8, k); },
      riser: (f) => { f.orb(4.4, 0, 0, 3, 3, 4, pO(H, 1.1, 'soften')); both((k) => { f.tube([[6, 0, k * 2], [11, 0, k * 4], [13, 0, k * 9]], [0.8, 0.5], 0xf4f6ff); f.orb(5.6, 0, k * 1.6, 1.2, 2.4, 1.2, H.fire(0.9)); }); },
    }),
    // The Waning Moon.
    staff: staff(H, (f) => {
      f.slab(-16, 93, 16, 134, less(disc(0, 113, 14), disc(5.4, 116.4, 11.4)), (d) => 1 + Math.min(1.7, d * 0.5), (d, y, x, z) => (d < 0.7 ? H.fire(1) : cell(x, z, 2.7, 49) < 0.16 ? H.fire(0.42) : H.fire(0.76)));
      f.tube([[0, 0, 90], [-2, 0, 101], [4, 0, 112]], [1.7, 0.8], H.trimT());
      f.orb(4, 0, 114, 2.4, 2.6, 5.4, pO(H, 1.1, 'soften')); f.orb(4, 0, 120.6, 2.2, 2.2, 2, (dx, dy, dz) => (Math.abs(dy) > 0.4 && Math.abs(dx) > 0.2 ? H.fire(0.9) : 0xd8d8ec));
      both((k) => { mothwing(f, k, [4 + k * 1.4, 115], 5.6, 0.9, 0); mothwing(f, k, [4 + k * 1.4, 112], 3.8, 2.1, 0); f.tube([[4 + k * 0.8, 0, 122], [4 + k * 3, 0, 126.6], [4 + k * 6, 0, 128]], 0.55, 0xf4f6ff); });
      for (const [x, z, r] of [[-12, 97, 1.2], [15, 101, 1], [-14.6, 124, 0.9]]) f.orb(x, 0, z, r, r, r, H.fire(1)); links(f, [[-6, 0, 101], [-10, 0, 94], [-8, 0, 87]], 0xc8ccec, 0.8); f.orb(-8, 0, 84.6, 1.7, 1.7, 2.4, H.fire(0.95));
    }),
    // The Feeler.
    dagger: dagger(H, {
      x: 13, path: [[0, 9], [-1, 28], [4, 55]], l: prof([0, 1.4], [0.6, 1.2], [1, 0]), h: 1.1, bevel: 1, vein: 0, wide: 0.6, body: () => met(0xf4f6ff),
      extra: (f, w) => { for (let i = 1; i < 15; i++) { const q = w(0.05 + i * 0.056), l = 5.4 * Math.sin(0.4 + i * 0.18); both((k) => f.tube([[q.x, 0, q.z], [q.x + k * l, 0, q.z + 3.4]], [0.75, 0.4], (t) => (t > 0.76 ? H.fire(0.95) : 0xb8b6d4), { curve: false })); } },
    }),
  }),

  /* ------------------------------ Omm, the Unhatched ------------------------------ */
  omm: (H) => ({
    // Teething.
    sword: blade(H, {
      path: [[0, 13], [2, 44], [-1, 72], [0, 98]], l: (t, a) => prof([0, 3.6], [0.7, 4.6], [1, 0])(t) + Math.sin(a * 0.52) * 0.8, r: (t, a) => prof([0, 3.6], [0.7, 4.6], [1, 0])(t) + Math.sin(a * 0.52 + 1) * 0.8, h: 2.8, bevel: 3,
      skin: (p) => { const v = wrapT(p.a, 8.4); return p.t > 0.84 ? H.bone[3] : v < 0.8 ? 0xa04c50 : Math.abs(p.s) < 0.8 && p.t < 0.8 ? H.fire(0.6 + Math.sin(p.a * 0.3) * 0.2) : tone(blend(0xd68880, 0xecb4a6, p.u * 0.5 + 0.5), v > 7 ? 1.1 : 1); },
      extra: (f, w) => { for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const q = w(0.08 + i * 0.09), l = 4 + ((i * 7 + (k > 0 ? 3 : 0)) % 4); f.tube([[q.x + k * q.dz * 3, 0, q.z - k * q.dx * 3], [q.x + k * q.dz * (4.4 + l * 0.7), 0, q.z + 1.6], [q.x + k * q.dz * (4 + l), 0, q.z + 4]], [1.7, 0.4], H.tusk); } },
    }),
    // The Unhatched, or part of it.
    maul: maul(H, (f, Z) => {
      f.orb(-2, 0, Z + 2, 21, 13.4, 15, (dx, dy, dz, x, y, z) => { const c = dx - 0.36 - Math.abs(wrapT(z * 0.16 + y * 0.1, 1) - 0.5) * 0.34; if (c > 0.14) return null; if (c > 0) return 0xfffbe6; const v = Math.abs(Math.sin(x * 0.2 + Math.sin(z * 0.3) * 1.4 + y * 0.1) * 2.6); return v < 0.24 ? 0xb65c5c : hash3(Math.floor(x / 4), Math.floor(y / 4), Math.floor(z / 4), 89) > 0.82 ? 0xc4b48c : tone(0xf0e8c8, 1 + dz * 0.08); });
      f.orb(3, 0, Z + 2, 14.6, 11.4, 12, (dx, dy, dz) => (dx > 0.86 ? 0x8a3a40 : tone(0xd68880, 0.98 + dz * 0.1)));
      f.fill(13, -9, Z - 8, 21, 9, Z + 12, (x, y, z) => { const r = Math.hypot(y, z - Z - 2); return r < 8.6 - (x - 14) * 0.26 && r > 4.6 ? 0xb65c5c : r <= 4.6 && x < 16 ? H.fire(0.95 - r * 0.1) : null; });
      round(8, (c, s) => f.tube([[18, c * 7, Z + 2 + s * 7], [23, c * 5.4, Z + 2 + s * 5.4], [27, c * 4.6, Z + 2 + s * 4.6]], [1.8, 0.35], H.tusk));
      for (const [y, z, l] of [[-5, -3, 8], [3, -5, 11]]) drip(f, H, 20, y, Z + z, l, 1.2, 0.7);
      both((y) => f.tube([[-10, y * 11, Z - 8], [2, y * 14, Z - 3], [8, y * 12.4, Z + 7]], 1.4, 0xe8deba));
    }),
    // The Cord.
    bow: longbow(H, {
      limb: [[1, 4], [6, 17], [-2, 37], [-13, 54]], string: 0xd4f850, glowString: true, l: (t, a) => prof([0, 3], [1, 0.9])(t) * (0.84 + 0.26 * Math.sin((wrapT(a, 6) / 6) * Math.PI)), r: (t, a) => prof([0, 3], [1, 0.9])(t) * (0.84 + 0.26 * Math.sin((wrapT(a, 6) / 6) * Math.PI)), h: (t) => lerp(3, 1.4, t), bevel: 2,
      skin: (p) => (wrapT(p.a, 6) < 0.8 ? 0xb65c5c : tone(blend(0xdccfa8, 0xecb4a6, p.t), p.s > 0 ? 1.06 : 0.94)),
      extra: (f, w, b, k) => { const p = []; for (let i = 0; i <= 10; i++) { const q = w(0.12 + i * 0.075); p.push([q.x + 1 + Math.cos(i * 1.7) * 3.4, Math.sin(i * 1.7) * 3, q.z]); } f.tube(p, [1, 0.6], (t) => (wrapT(t * 9, 1) < 0.3 ? H.fire(0.8) : 0xb65c5c)); f.tube([[-13, 0, k * 53], [-16, 0, k * 57], [-12, 0, k * 60]], [1.5, 0.35], H.tusk); },
      riser: (f) => { f.orb(5, 0, 0, 3.6, 3.6, 4, (dx, dy, dz) => (dx > 0.4 ? (Math.hypot(dy, dz) < 0.5 ? H.fire(0.9) : 0x8a3a40) : 0xecb4a6)); round(6, (c, s) => f.tube([[7, c * 2.6, s * 2.8], [10, c * 1.8, s * 2]], [0.9, 0.3], H.tusk, { curve: false })); },
    }),
    // First Breath.
    staff: staff(H, (f) => {
      f.lathe(92, 118, (z) => 9.4 * Math.sin(0.3 + ((z - 92) / 26) * 2.3) , (z, ang, q, x, y) => { const cut = 113 + Math.sin(ang * 5) * 2.4; if (z > cut) return null; if (q < 0.74 && z > 104) return z > 110 ? null : H.fire(0.95 - (110 - z) * 0.06); if (z > cut - 1.2) return 0xfffbe6; return Math.abs(Math.sin(ang * 2 + Math.sin(z * 0.5)) * 2) < 0.2 ? 0xb65c5c : tone(0xf0e8c8, cell(ang * 5, z, 3, 50) > 0.8 ? 0.88 : 1); });
      f.tube([[0, 0, 106], [-2, 0, 116], [2, 0, 123], [7, 0, 126]], (t) => 4.6 - t * 0.8, (t, q, x, y, z, s) => (wrapT(t * 7, 1) < 0.16 ? 0xb65c5c : tone(0xecb4a6, s > 0 ? 1.05 : 0.95)));
      f.orb(8.4, 0, 126.6, 4.4, 4.4, 4.4, (dx, dy, dz) => (dx > 0.3 && Math.hypot(dy, dz) < 0.62 ? H.fire(1 - Math.hypot(dy, dz)) : dx > 0.3 && Math.hypot(dy, dz) < 0.85 ? 0x8a3a40 : 0xecb4a6)); round(7, (c, s) => f.tube([[11, c * 3.2, 126.6 + s * 3.2], [14.4, c * 2.2, 126.6 + s * 2.2]], [0.9, 0.3], H.tusk, { curve: false }));
      round(3, (c, s) => f.tube([[c * 3, s * 3, 84], [c * 8.6, s * 8.6, 92], [c * 9.4, s * 9.4, 103]], [1.5, 0.6], 0xe8deba)); drip(f, H, 11, 0, 122.6, 5, 0.9, 0.8);
    }),
    // The Eyetooth.
    dagger: dagger(H, {
      guard: (f) => { f.orb(0, 0, 9.6, 5, 3.4, 3, (dx, dy, dz) => (dz > 0.4 ? 0x8a3a40 : 0xd68880)); both((k) => f.tube([[k * 3.4, 0, 11], [k * 5, 0, 17]], [1.3, 0.35], H.tusk, { curve: false })); },
      extra: (f) => { f.tube([[0, 0, 10], [-2, 0, 24], [0, 0, 40], [6, 0, 54]], (t) => lerp(4, 0.35, t ** 1.3), (t, q, x, y, z, s) => tone(blend(0xdccfa8, 0xffffff, t * 1.4), s > 0 ? 1.04 : 0.93), { flat: 0.74 }); vein(f, H, [[-0.6, 14], [-1.4, 20], [-2.4, 24], [0.6, 30], [-1.4, 35], [1, 40]], 0.5, 0.6); },
    }),
  }),

  /* ------------------------------ Skolath, the Hundredfold ------------------------------ */
  skolath: (H) => ({
    // The Hundredfold: plate after plate after plate.
    sword: blade(H, {
      path: [[0, 13], [-2, 42], [2, 70], [0, 99]], l: (t, a) => prof([0, 4], [0.7, 5], [1, 0])(t) + (wrapT(a, 6) / 6) * 1.7, r: (t, a) => prof([0, 4], [0.7, 5], [1, 0])(t) + (wrapT(a, 6) / 6) * 1.7, h: 2, bevel: 2.2,
      skin: (p) => { const v = wrapT(p.a, 6); return p.d < 1.2 ? H.edge(p.d, 1.2) : v < 0.9 ? 0x32284a : v > 5.2 ? 0xf0944e : Math.abs(p.s) < 0.6 ? H.fire(0.75) : at(H.hard, 0.3 + (v / 6) * 0.4); },
      extra: (f, w) => { for (let i = 0; i < 10; i++) { const q = w(0.07 + i * 0.083); both((k) => f.tube([[q.x + k * 4, 0, q.z], [q.x + k * 9, 0, q.z + 0.6], [q.x + k * 10.4, 0, q.z + 5]], [1, 0.3], (t) => (t > 0.6 ? 0xfff0a8 : 0xd0a42e))); } },
    }),
    // The Coil.
    maul: maul(H, (f, Z) => {
      crawler(f, H, [[-22, Z - 9], [-2, Z - 11], [19, Z - 7], [25, Z + 6], [12, Z + 15], [-10, Z + 14], [-19, Z + 6], [-9, Z + 0.6], [9, Z + 2]], 24, 6, 4.4, { k0: 3 });
      f.orb(14, 0, Z + 3, 8, 8.6, 7, pO(H, 1.15)); both((y) => { f.orb(17, y * 6, Z + 6, 2, 1.7, 1.9, H.fire(0.95)); f.tube([[18, y * 4, Z], [26, y * 6, Z + 1], [30, y * 2, Z - 2]], [2.3, 0.4], H.tusk); f.tube([[18, y * 3, Z + 8], [24, y * 6, Z + 15], [32, y * 8, Z + 17]], [1, 0.4], 0xf0cc58); });
      f.tube([[0, 0, Z - 14], [0, 0, Z + 18]], [4, 4], pT(H, 0.8), { curve: false });
    }),
    // Thousand-Step.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-3, 38], [-14, 54]], string: 0xb0f03a, glowString: true, l: (t, a) => prof([0, 2.8], [1, 0.8])(t) * (0.8 + wrapT(a, 5) * 0.08), r: (t, a) => prof([0, 2.8], [1, 0.8])(t) * (0.8 + wrapT(a, 5) * 0.08), h: (t) => lerp(2.8, 1.2, t),
      extra: (f, w, b, k) => { for (let i = 0; i < 11; i++) { const q = w(0.1 + i * 0.076), l = 6.4 - i * 0.3; f.tube([[q.x + 1.6, 0, q.z], [q.x + l, 0, q.z + k * 0.6], [q.x + l + 1.4, 0, q.z + k * 4]], [0.95, 0.3], (t) => (t > 0.6 ? 0xfff0a8 : 0xd0a42e)); if (i & 1) f.tube([[q.x - 1.6, 0, q.z], [q.x - 5, 0, q.z + k * 2]], [0.9, 0.3], 0xd0a42e, { curve: false }); } both((s) => f.tube([[-13, 0, k * 54], [-13 + s * 2, 0, k * 58], [-13 + s * 6, 0, k * 60]], [0.8, 0.4], 0xf0cc58)); },
      riser: (f) => { f.orb(4.6, 0, 0, 3.2, 3.2, 4, pO(H, 1.1)); both((k) => f.orb(6.4, 0, k * 1.8, 1.2, 2.4, 1.2, H.fire(0.9))); },
    }),
    // The Marching Staff.
    staff: staff(H, (f) => {
      const pts = [[2, 0, 76], [4, 4, 83], [-3, 5, 90], [-6, -2, 97], [2, -6, 104], [7, 1, 111], [0, 5, 118], [-4, 0, 124]];
      f.tube(pts, [2.4, 4.4], (t, q, x, y, z, s) => (wrapT(t * 17, 1) < 0.16 ? 0x5a4a7a : wrapT(t * 17, 1) > 0.84 ? 0xf0944e : tone(0x9a3c1a, s > 0 ? 1.15 : 0.9)));
      for (let i = 0; i < 7; i++) { const [x, y, z] = pts[i], a = Math.atan2(y, x); for (const o of [-0.5, 0.5]) { const c = Math.cos(a + o), s = Math.sin(a + o); f.tube([[x, y, z], [x + c * 7, y + s * 7, z + 1], [x + c * 9, y + s * 9, z - 4]], [1, 0.3], (t) => (t > 0.6 ? 0xfff0a8 : 0xd0a42e)); } }
      f.orb(-4, 0, 126, 6, 5.6, 5, pO(H, 1.15)); both((k) => { f.orb(-4 + k * 3.4, -4, 127.4, 1.7, 1.6, 1.7, H.fire(0.95)); f.orb(-4 + k * 3.4, 4, 127.4, 1.7, 1.6, 1.7, H.fire(0.95)); tusk(f, H, [[-4 + k * 4, 0, 124], [-4 + k * 10, 0, 127], [-4 + k * 5, 0, 133]], 1.7); f.tube([[-4 + k * 2, 0, 130], [-4 + k * 8, 0, 133.6], [-4 + k * 14, 0, 130]], [0.8, 0.4], 0xf0cc58); });
      f.lathe(76, 125, 1.7, H.haft);
    }, { z1: 80 }),
    // The Forcipule.
    dagger: dagger(H, {
      x: [-9, 17], extra: (f) => { f.orb(0, 0, 13, 4.4, 3.4, 5, pO(H)); f.orb(-1, 0, 21, 3.8, 3, 4.6, pO(H, 1.1)); f.tube([[-1, 0, 23], [-5, 0, 34], [-1, 0, 46], [10, 0, 54]], [3.2, 0.3], (t, q, x, y, z, s) => (t > 0.6 ? 0xf0cc58 : tone(0xc45c2a, s > 0 ? 1.15 : 0.85)), { flat: 0.8 }); vein(f, H, [[-2, 26], [-5, 34], [-1, 46], [3, 49]], 0.55); both((k) => f.tube([[k * 3, 0, 14], [k * 7, 0, 15], [k * 7.6, 0, 20]], [1, 0.3], 0xf0cc58)); }, guard: null,
    }),
  }),

  /* ------------------------------ Mother Oletha, the Silk Abbess ------------------------------ */
  oletha: (H) => ({
    // Spindle's Edge.
    sword: blade(H, {
      path: [[0, 13], [0, 99]], l: prof([0, 2], [0.16, 4.4], [0.34, 3], [0.6, 3.6], [1, 0]), h: 1.6, wide: 2,
      skin: (p) => (p.t < 0.3 && p.d > 1 ? H.plate(p.s, p.a) : p.d < 1.8 ? H.edge(p.d, 1.8) : Math.abs(p.s) < 0.6 && p.t < 0.88 ? H.fire(0.95 - p.t * 0.4) : met(tone(0xcac6dc, 0.96 + cell(p.s, p.a, 3, 51) * 0.08))),
      extra: (f) => { f.tube([[2, 1.6, 40], [-2, 2, 46], [2, 1.8, 53], [-1.6, 1.8, 60], [1, 1.6, 68]], 0.55, 0x7a3cd8); f.tube([[4, 0, 16], [10, 1, 13], [12, 0, 4], [8, -1, -4]], [0.8, 0.5], 0xe6e2f2); f.orb(8, -1, -5, 1.1, 1.1, 1.6, H.fire(0.8)); },
    }),
    // The Distaff.
    maul: maul(H, (f, Z) => {
      f.fill(-22, -14, Z - 14, 22, 14, Z + 14, (x, y, z) => { const u = Math.abs(x) / 21, R = 13.4 * Math.sqrt(Math.max(0, 1 - u ** 2.4)), r = Math.hypot(y, z - Z); if (r > R) return null; const a = Math.atan2(y, z - Z); return H.plate(a * 9, x * 1.1, 1 - u * 0.1); });
      both((k) => { f.tube([[k * 19, 0, Z], [k * 32, 0, Z]], [3.4, 0.5], (t, q, x) => (wrapT(x, 4) < 0.8 ? 0x7a3cd8 : met(0xffffff)), { curve: false }); f.fill(Math.min(k * 14, k * 17.4), -13, Z - 13, Math.max(k * 14, k * 17.4), 13, Z + 13, (x, y, z) => { const r = Math.hypot(y, z - Z); return r < 12.4 && r > 7 ? (r > 11 ? met(0xe6e2f2) : 0x4a209a) : null; }); f.tube([[k * 6, k * 11, Z - 8], [k * 12, k * 14, Z - 18], [k * 8, k * 9, Z - 27]], [1, 0.6], 0xe6e2f2); });
      signOn(f, H, 0, Z, 6.4, 0x4a209a, H.fire(0.95)); f.tube([[0, 0, Z + 11], [0, 0, Z + 25]], [3, 0.4], met(0xffffff), { curve: false }); ring(f, Z + 13, 3.4, 0x7a3cd8, { w: 1.4 });
    }),
    // Warp and Weft.
    bow: longbow(H, {
      limb: [[1, 4], [5, 18], [-4, 38], [-13, 54]], string: 0xc48aff, glowString: true, l: prof([0, 2], [1, 0.6]), r: prof([0, 2], [1, 0.6]), whole: true, skin: (p) => (p.d < 0.6 ? met(0xffffff) : H.plate(p.s, p.a)),
      extra: (f, w, b, k) => { const a = w(0.12), e = w(0.88), m = w(0.5); f.tube([[a.x + 1, 0, a.z], [m.x + 11, 0, m.z - k * 3], [e.x + 1, 0, e.z]], [1.2, 0.8], met(0xb8bcd4)); const o = track([[a.x + 1, a.z], [m.x + 11, m.z - k * 3], [e.x + 1, e.z]]); for (let i = 1; i < 10; i++) { const q = w(0.12 + i * 0.076), r = o(i / 10); f.tube([[q.x, 0, q.z], [r.x, 0, r.z]], 0.42, i % 3 ? 0xffffff : 0x7a3cd8, { curve: false }); } for (const t of [0.36, 0.64]) { const pts = []; for (let i = 0; i <= 4; i++) { const u = 0.2 + i * 0.15, q = w(u), r = o((u - 0.12) / 0.76); pts.push([lerp(q.x, r.x, t), 0, lerp(q.z, r.z, t)]); } f.tube(pts, 0.42, 0xe6e2f2); } },
      riser: (f) => { f.orb(4.4, 0, 0, 2.7, 2.8, 4.4, pO(H)); signOn(f, H, 4.4, 0, 2.4, 0x4a209a, H.fire(0.9)); },
    }),
    // The Abbess's Crook.
    staff: staff(H, (f) => {
      both((k) => { f.tube([[k * 1.6, 0, 90], [k * 5, 0, 101], [k * 14, 0, 108], [k * 17, 0, 119], [k * 11, 0, 129]], [2.3, 0.4], (t) => met(t > 0.76 ? 0xffffff : 0xb8bcd4)); f.tube([[k * 13, 0, 107], [k * 19.4, 0, 110]], [1.4, 0.35], met(0xffffff), { curve: false }); f.tube([[k * 16.4, 0, 116], [k * 9.4, 0, 119]], [1.2, 0.35], met(0xffffff), { curve: false }); f.tube([[k * 14, 1, 108], [k * 12, 2, 98], [k * 14, 1, 88]], [0.9, 0.5], 0xe6e2f2); });
      web(f, 0, 112, 9.6, 0xffffff, { n: 8, turns: 4, h: 0.6 }); f.lathe(103, 121, (z) => 3.8 * Math.sqrt(Math.max(0.02, 1 - ((z - 112) / 9) ** 2)), (z, ang) => (wrapT(z + ang * 1.4, 3) < 0.7 ? 0x7a3cd8 : H.fire(0.8)));
      f.tube([[0, 0, 119], [0, 0, 132]], [1.4, 0.35], met(0xffffff), { curve: false }); f.lathe(91, 97, prof([91, 3], [94, 4.6], [97, 2.6]), (z, ang) => H.plate(ang * 4, z));
      f.lathe(94, 104, 1.7, met(0xb8bcd4));
    }),
    // The Bodkin.
    dagger: dagger(H, {
      path: [[0, 9], [0, 57]], l: prof([0, 1.8], [0.2, 2], [1, 0]), h: 1.3, bevel: 1.4, vein: 0.4, wide: 0.9, from: 0.3, body: () => met(0xffffff),
      extra: (f) => { f.slab(-1, 12, 1, 20, bar2(0, 14, 0, 18, 0.7), 3, 0); f.tube([[0, 0, 16], [4.6, 1, 13], [6, 0, 5], [3.6, -1, -3], [6, 0, -10]], 0.65, 0x7a3cd8); },
    }),
  }),

  /* ------------------------------ Ysmera, the Loom-Mother ------------------------------ */
  ysmera: (H) => ({
    // Fate's Selvedge.
    sword: blade(H, {
      x: 21, path: [[0, 13], [3, 40], [0, 68], [-6, 99]], l: prof([0, 4], [0.5, 5.4], [0.8, 4.4], [1, 0]), r: prof([0, 4], [0.5, 5.4], [0.8, 4], [1, 0]), h: 1.9, wide: 2.2,
      skin: (p) => { if (p.d < 2.2) return p.d < 0.7 ? lit(0xf0f4ff) : H.edge(p.d, 2.2); const x = Math.abs(wrapT(p.a, 9) - 4.5 - Math.abs(p.s)); if (Math.abs(p.s) < 0.55 && p.t < 0.9) return H.fire(0.95 - p.t * 0.2); return x < 0.45 && p.t < 0.86 ? met(0xa8b8f4) : tone(0x2c2438, 1 + cell(p.s, p.a, 3, 52) * 0.24); },
      extra: (f, w) => { [[0.12, 9, -1], [0.12, 9, 1], [0.22, 8, -1], [0.22, 8, 1], [0.32, 6.4, -1], [0.32, 6.4, 1]].forEach(([t, l, k]) => { const q = w(t); f.tube([[q.x + k * 4, 0, q.z], [q.x + k * (4 + l * 0.8), 0, q.z - 1], [q.x + k * (4 + l), 0, q.z + l * 0.9]], [1.4, 0.35], (u) => (u > 0.74 ? met(0xc8d4ff) : 0x32283c)); }); for (const t of [0.44, 0.58, 0.72]) { const q = w(t); f.orb(q.x, 0, q.z, 1.2, 2.6, 1.6, H.fire(0.95)); } },
    }),
    // The Warpweight.
    maul: maul(H, (f, Z) => {
      f.orb(0, 0, Z + 3, 13.4, 12, 14.4, (dx, dy, dz, x, y, z) => { if (Math.abs(dy) > 0.34) { const g = Math.abs(dx) - (0.09 + Math.abs(dz) * 0.42); if (g < 0 && Math.abs(dz) < 0.62) return H.fire(Math.abs(dz) < 0.1 ? 0.95 : 0.7 - Math.abs(dz) * 0.4); if (g < 0.09 && Math.abs(dz) < 0.72) return met(0xc8d4ff); } return Math.abs(Math.sin(x * 0.4) * 3 + z * 0.4 - Math.round(z * 0.4 / 3) * 3) < 0.34 ? 0x54466e : tone(0x1c1626, 1 + dz * 0.2 + hash3(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), 90) * 0.2); });
      both((k) => { for (const [a, b, c2, d, y] of [[18, 17, 27, 9, 3], [21, 8, 31, -4, 1], [21, -2, 30, -15, -1], [17, -9, 23, -24, -3]]) f.tube([[k * 9, y, Z + 3 + b * 0.3], [k * a, y * 1.6, Z + b + 3], [k * c2, y * 2, Z + d]], [3, 0.5], (t, q, x, yy, z, s) => (t > 0.8 ? met(0xc8d4ff) : wrapT(t * 6, 1) < 0.12 ? 0x6e5c80 : tone(0x32283c, s > 0 ? 1.3 : 0.9))); f.tube([[k * 4, 0, Z - 9], [k * 6, 0, Z - 16], [k * 2, 0, Z - 21]], [2.3, 0.4], met(0xc8d4ff)); });
      f.orb(0, 0, Z + 17, 8, 7.4, 6, (dx, dy, dz) => (Math.abs(dy) > 0.5 && Math.hypot(Math.abs(dx) - 0.4, (dz - 0.1) * 1.3) < 0.24 ? H.fire(1) : 0xe8e0d0)); round(5, (c, s, i) => f.tube([[(i - 2) * 3, 0, Z + 21], [(i - 2) * 4.6, 0, Z + 29 - Math.abs(i - 2) * 2]], [1.5, 0.35], 0xe8e0d0, { curve: false }));
      for (const [x, z] of [[-21, 2], [22, -1]]) web(f, x, Z + z + 6, 5.4, met(0xc8d4ff), { n: 6, turns: 3 });
    }),
    // The Eightfold.
    bow: longbow(H, {
      limb: [[1, 4], [6, 17], [-3, 37], [-14, 54]], string: 0xd4dcff, glowString: true, l: prof([0, 2.6], [0.5, 2.4], [1, 0.4]), r: prof([0, 2.6], [0.5, 2.4], [1, 0.4]), h: (t) => lerp(2.8, 1, t), whole: true,
      skin: (p) => (p.d < 0.6 ? met(0xc8d4ff) : Math.abs(p.s) < 0.5 && p.t < 0.86 ? H.fire(0.85) : H.plate(p.s, p.a)),
      extra: (f, w, b, k) => { const legs = [[0.1, 13, 6], [0.24, 13.6, 13], [0.38, 13, 17], [0.52, 11, 17]].map(([t, x, z]) => { const q = w(t), e = [q.x + x, q.z + k * z * 0.5]; f.tube([[q.x + 1, 0, q.z], [q.x + x * 0.86, 0, q.z - k * 2], [e[0], 0, e[1]]], [1.3, 0.35], (u) => (u > 0.76 ? met(0xc8d4ff) : 0x44385a)); return [q, e]; }); for (const u of [0.42, 0.72]) f.tube(legs.map(([q, e]) => [lerp(q.x, e[0], u) + 1, 0, lerp(q.z, e[1], u) - k * 1.4]), 0.42, met(0xc8d4ff), { curve: false }); f.orb(w(0.7).x + 1, 0, w(0.7).z, 1.4, 2.4, 1.6, H.fire(0.95)); },
      riser: (f) => { f.orb(5, 0, 0, 3.4, 3.2, 4.4, (dx, dy, dz) => 0xe8e0d0); for (const [z, x] of [[1.7, 6.6], [-1.7, 6.6], [0.6, 7.6], [-0.6, 7.6]]) both((y) => f.orb(x - 0.6, y * 2.2, z * 1.2, 0.8, 1, 0.8, H.fire(1))); },
    }),
    // The Pattern.
    staff: staff(H, (f) => {
      web(f, 0, 112, 14.4, met(0xc8d4ff), { n: 8, turns: 5, h: 0.7, rim: 1.6, hub: H.fire(1) });
      f.slab(-17, 95, 17, 130, less(disc(0, 112, 16.4), disc(0, 112, 14)), 2, (d, y, x, z) => (wrapT(Math.atan2(z - 112, x) * (8 / TAU) + 0.5, 1) < 0.16 ? met(0xc8d4ff) : 0xc8bca6));
      round(8, (c, s, i, a) => { const u = a; f.tube([[Math.cos(u) * 15.6, 0, 112 + Math.sin(u) * 15.6], [Math.cos(u + 0.1) * 20, 0, 112 + Math.sin(u + 0.1) * 20.4]], [1.8, 0.35], (t) => (t > 0.5 ? met(0xf0f4ff) : 0xc8bca6), { curve: false }); }, Math.PI / 8);
      for (const [a, r] of [[0.6, 7], [2.2, 10], [3.6, 6], [4.8, 11], [5.6, 9]]) f.orb(Math.cos(a) * r, 0, 112 + Math.sin(a) * r, 1.3, 1.3, 1.3, H.fire(1));
      f.orb(0, -2.6, 111, 3, 2.4, 3.6, (dx, dy, dz) => (Math.abs(dx) < 0.1 + Math.abs(dz) * 0.4 && Math.abs(dz) < 0.6 ? H.fire(1) : 0x1c1626)); f.orb(0, -2.6, 115.4, 1.9, 1.7, 1.7, 0xe8e0d0);
      both((k) => { for (const [a, b, c2, d] of [[5, 5, 8, 9], [6.6, 2, 10, 0], [6, -1.4, 9.6, -5], [4, -4, 6, -9]]) f.tube([[k * 1.6, -2.4, 112], [k * a, -5, 112 + b], [k * c2, -1.4, 112 + d]], [0.9, 0.35], 0x44385a); });
      both((k) => f.tube([[k * 2, 0, 86], [k * 6, 0, 92], [k * 4, 0, 98]], [1.7, 0.5], H.tusk));
    }),
    // The Fang.
    dagger: dagger(H, {
      x: 15, extra: (f) => { f.tube([[0, 0, 9], [-4, 0, 22], [-1, 0, 38], [8, 0, 55]], (t) => lerp(3.8, 0.3, t ** 1.15), (t, q, x, y, z, s) => (t > 0.78 ? met(0xf0f4ff) : wrapT(t * 9, 1) < 0.1 ? met(0xc8d4ff) : 0x281f38), { flat: 0.72 }); vein(f, H, [[-1.4, 13], [-4, 22], [-1, 38], [2, 44]], 0.55, 0.7); drip(f, H, 8, 0, 55, 0.6, 0.7, 1); both((k) => f.tube([[k * 2, 0, 12], [k * 6.4, 0, 16], [k * 5.4, 0, 23]], [1.2, 0.3], H.tusk)); },
    }),
  }),
};

const FORGED_LIST = Object.entries(WEAPONS).map(([id, fn]) => [id, fn(HOUSE[id])]);
/** Gear id key of each boss: ids lead with these, not with names other sets already start with. */
export const GRAND_KEY = { gravewright: 'gravewright', grimmaul: 'kennel', headsman: 'headsman', sercorvin: 'corvin', countess: 'countess', vorgrath: 'gargoyle', doctorthorne: 'plague', patchwork: 'patchwork', evaine: 'evaine', sunlessduke: 'duke', khezzik: 'khezzik', siccara: 'siccara', brannoch: 'brannoch', quillmarrow: 'quill', vesskir: 'vesskir', lumivane: 'lumivane', omm: 'omm', skolath: 'skolath', oletha: 'oletha', ysmera: 'ysmera' };
export const FORGED_GRAND = Object.fromEntries(FORGED_LIST.flatMap(([id, set]) => Object.entries(set).map(([kind, build]) => [`${GRAND_KEY[id]}${kind}`, build])));
/** What a swing of each leaves in the air: where along the weapon, its colour and whether it burns. */
export const GRAND_TRAIL = Object.fromEntries(Object.keys(WEAPONS).flatMap((id) => ['sword', 'maul', 'bow', 'staff', 'dagger'].map((kind) => [`${GRAND_KEY[id]}${kind}`, { c: HOUSE[id].glow[2], h: HOUSE[id].glow[3] }])));

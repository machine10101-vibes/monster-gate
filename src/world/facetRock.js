import { hash3, mix, shade } from '../engine/voxel.js';
import { Sprout, lin } from './plantKit.js';

/**
 * Cut stone: the crags rockSculpt.js lays out, built as the solids they are instead of stairs of cubes.
 *
 * A crag is the space behind a set of planes, so each plane shows as one true face. Worn edges are struck off it as
 * narrow bevels that catch the light, a corner here and there is chipped away, and every face is laid in blocks: courses
 * that follow the rock's bedding all the way round it, broken into lengths like drawn pixels, each a shade of its own.
 * What lies on a rock (moss, snow, ash) is a layer with a thickness, over the faces that can hold it.
 *
 * Sizes are in metres. Nothing here is random: a rock takes everything from its seed.
 */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const along = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Cuts a polygon back to the side of a plane where p·n <= d. */
function clip(poly, n, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dot(a, n) - d;
    const db = dot(b, n) - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out.length > 2 ? out : null;
}

const area = (poly, n) => {
  let s = [0, 0, 0];
  for (let i = 1; i < poly.length - 1; i++) s = along(s, cross(along(poly[i], poly[0], -1), along(poly[i + 1], poly[0], -1)), 0.5);
  return dot(s, n);
};
const middle = (poly) => {
  const c = [0, 0, 0];
  for (const p of poly) for (let k = 0; k < 3; k++) c[k] += p[k] / poly.length;
  return c;
};

/** The faces of the solid behind `planes` ({ n, d, kind }), each a flat polygon wound to face outward. */
export function facesOf(planes) {
  const far = Math.max(...planes.map((p) => Math.abs(p.d))) * 4 + 1;
  const out = [];
  planes.forEach((P, i) => {
    const t = norm(Math.abs(P.n[1]) < 0.9 ? cross([0, 1, 0], P.n) : cross([1, 0, 0], P.n));
    const b = cross(P.n, t);
    const o = [P.n[0] * P.d, P.n[1] * P.d, P.n[2] * P.d];
    let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, r]) => along(along(o, t, q * far), b, r * far));
    for (let j = 0; j < planes.length && poly; j++) if (j !== i) poly = clip(poly, planes[j].n, planes[j].d);
    if (poly && area(poly, P.n) > 1e-5) out.push({ n: P.n, d: P.d, kind: P.kind || 0, i, poly });
  });
  return out;
}

/** A crag's planes with its sharp edges struck off (`wear` metres deep) and a few corners broken away. */
function worn(planes, seed, wear, chips) {
  const faces = facesOf(planes);
  const extra = [];
  for (let i = 0; i < faces.length; i++) {
    for (let j = i + 1; j < faces.length; j++) {
      const A = faces[i];
      const B = faces[j];
      const c = dot(A.n, B.n);
      if (c > 0.84 || c < -0.4) continue;
      const edge = A.poly.filter((v) => Math.abs(dot(v, B.n) - B.d) < 1e-3);
      if (edge.length < 2 || Math.hypot(...along(edge[0], edge[edge.length - 1], -1)) < wear * 4) continue;
      const r = hash3(A.i, B.i, seed, 401);
      if (r < 0.2) continue;
      const n = norm([A.n[0] + B.n[0], A.n[1] + B.n[1], A.n[2] + B.n[2]]);
      extra.push({ n, d: dot(edge[0], n) - wear * (0.35 + r * 0.8), kind: 1 });
    }
  }
  const corners = faces.flatMap((f) => f.poly).filter((v) => v[1] > 0);
  for (let k = 0; k < chips && corners.length; k++) {
    const v = corners[Math.floor(hash3(k, 1, seed, 402) * corners.length)];
    let n = [0, 0.15, 0];
    for (const f of faces) if (Math.abs(dot(v, f.n) - f.d) < 1e-3) n = along(n, f.n, 0.6 + hash3(k, f.i, seed, 403) * 0.8);
    n = norm(n);
    extra.push({ n, d: dot(v, n) - wear * (1.6 + hash3(k, 2, seed, 404) * 2.6), kind: 2 });
  }
  return facesOf([...planes, ...extra]);
}

/** Splits a face into courses `bed` high across `up` and lengths about `run` long. Returns [{ poly, row, col }]. */
function blocks(face, { up, bed, run, seed }) {
  const lean = dot(up, face.n);
  // A face that lies flat has no courses to show: it is laid in rows across itself.
  const flat = Math.abs(lean) > 0.86;
  const a0 = hash3(face.i, 5, seed, 405) * 6.283;
  const across = flat ? norm(cross(face.n, [Math.cos(a0), 0.01, Math.sin(a0)])) : up;
  const side = norm(cross(across, face.n));
  const tall = flat ? run * 0.8 : bed;
  const cut = (poly, n, step, salt, min) => {
    const v = poly.map((p) => dot(p, n));
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    const at = (k) => (k + (hash3(k, salt, seed, 406) - 0.5) * 0.56) * step;
    const out = [];
    let k = Math.floor(lo / step) - 1;
    while (at(k + 1) <= lo + step * min) k++;
    let rest = poly;
    for (; rest; k++) {
      const top = at(k + 1);
      if (top >= hi - step * min) {
        out.push([rest, k]);
        break;
      }
      const piece = clip(rest, n, top);
      if (piece) out.push([piece, k]);
      rest = clip(rest, [-n[0], -n[1], -n[2]], -top);
    }
    return out;
  };
  const out = [];
  for (const [row, r] of cut(face.poly, across, tall, flat ? 7 + face.i : 1, 0.3)) {
    for (const [poly, c] of cut(row, side, run * (0.75 + hash3(r, 2, seed, 407) * 0.6), 11 + r * 3 + face.i * 31, 0.35)) out.push({ poly, row: flat ? 100 + r : r, col: c });
  }
  return out;
}

const inside = (p, poly, n, slack = 0) => {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const e = along(poly[(i + 1) % poly.length], a, -1);
    if (dot(cross(e, along(p, a, -1)), n) < -slack) return false;
  }
  return true;
};

/**
 * Builds a rock from `crags` ([{ planes: [{ n, d }] }], in metres, ground at y = 0) in the given `look`:
 *   pal     { lo, mid, hi, dust }, or (row) => such a palette, for banded stone
 *   tints   two tones, warm and cool, that odd faces weather to
 *   bed, run  height of its courses and length of its blocks;  dip  how its beds slope
 *   wear    depth of the bevels;  chips  corners broken off per crag;  foot  height of the stained foot
 *   cover   { tones, from, amount, thick, spill, low }  what lies on it, on faces looking up more than `from`
 *   moss    { tones, from, amount, r, low, tufts, blades }  cushions of it that crowd into patches there
 *   crack   { n, color, glow, len }  dark or glowing cracks;  spots  { n, tones, r }  lichen
 *   after   (ctx) => more dressing
 * Returns parts, as `bundle` does.
 */
export function cutStone(crags, look, seed, size) {
  const S = new Sprout();
  const G = new Sprout();
  const { pal, tints = null, bed = 0.2, run = 0.36, dip = [0.16, 0.1], wear = 0.035, chips = 1, foot = 0.2, floor = -0.09, strong = 1 } = look;
  const up = norm([dip[0], 1, dip[1]]);
  const solids = crags.map((c, ci) => {
    const planes = [...c.planes, { n: [0, -1, 0], d: -floor, kind: 9 }];
    return { faces: worn(planes, seed * 13 + ci, wear, chips), planes, ci };
  });
  /** How far a point stands clear of the other crags: 0 against one, below 0 inside it. */
  const clear = (p, ci) => {
    let near = 9;
    for (const s of solids) {
      if (s.ci === ci) continue;
      let out = -9;
      for (const q of s.planes) out = Math.max(out, dot(p, q.n) - q.d);
      near = Math.min(near, out);
    }
    return near;
  };
  const reach = Math.max(0.07, size * 0.12);
  const tone = (p, ci) => {
    const shut = 0.62 + 0.38 * clamp01(clear(p, ci) / reach);
    return shut * (0.7 + 0.3 * clamp01((p[1] + 0.03) / (foot * 1.4)));
  };
  const open = [];
  for (const s of solids) {
    for (const f of s.faces) {
      if (f.kind === 9) continue;
      const lit = 0.5 + f.n[1] * 0.34 + f.n[0] * 0.12 - f.n[2] * 0.1 + (hash3(f.i, s.ci, seed, 410) - 0.5) * 0.16;
      const paint = (row, col, y) => {
        const P = typeof pal === 'function' ? pal(row, s.ci) : pal;
        let c = lit > 0.62 ? mix(P.mid, P.hi, Math.min(1, (lit - 0.62) * 2.6)) : mix(P.lo, P.mid, Math.max(0, lit / 0.62));
        if (tints) {
          const t = hash3(f.i, s.ci, seed, 411);
          if (t > 0.6) c = mix(c, tints[0], (t - 0.6) * 0.7);
          else if (t < 0.4) c = mix(c, tints[1], (0.4 - t) * 0.7);
        }
        // A course keeps its shade all round the rock; each block differs a little from the next.
        c = shade(c, 1 + (hash3(row, 3, seed, 412) - 0.5) * 0.16 * strong + (hash3(row, col, seed + f.i, 413) - 0.5) * 0.13 * strong);
        if (P.dust != null && y < foot) c = mix(c, P.dust, 0.45 * clamp01(1 - y / foot));
        return c;
      };
      if (f.kind) {
        const m = middle(f.poly);
        if (f.poly.every((p) => clear(p, s.ci) < -0.004)) continue;
        // Worn edges are paler than the faces they part, a fresh break paler still.
        const c = shade(paint(0, f.i, m[1]), f.kind === 1 ? 1.13 : 1.05);
        S.poly(f.poly, f.n, c, f.poly.map((p) => tone(p, s.ci)));
        continue;
      }
      const list = blocks(f, { up, bed, run, seed: seed + s.ci * 7 }).filter((b) => !b.poly.every((p) => clear(p, s.ci) < -0.004));
      for (const b of list) S.poly(b.poly, f.n, paint(b.row, b.col, middle(b.poly)[1]), b.poly.map((p) => tone(p, s.ci)));
      if (list.length) open.push({ f, s, list });
    }
  }
  const ctx = { S, G, open, solids, seed, size, clear, up, look };
  if (look.crack) cracks(ctx, look.crack);
  if (look.spots) spots(ctx, look.spots);
  if (look.cover) cover(ctx, look.cover);
  if (look.moss) cushions(ctx, look.moss);
  look.after?.(ctx);
  return [S.part(), ...(G.empty ? [] : [G.part('glow')])];
}

/** A point on a face, `u` and `v` in 0..1 within its middle. */
export function spotOn(f, u, v) {
  const m = middle(f.poly);
  const a = f.poly[Math.floor(u * f.poly.length) % f.poly.length];
  const b = f.poly[(Math.floor(u * f.poly.length) + 1) % f.poly.length];
  const t = (u * f.poly.length) % 1;
  const e = along(a, along(b, a, -1), t);
  return along(m, along(e, m, -1), Math.sqrt(v) * 0.72);
}

/** The faces dressing goes on, the largest first, that pass `ok`. */
export const facesFor = (ctx, ok) => ctx.open.filter(({ f }) => ok(f)).sort((a, b) => area(b.f.poly, b.f.n) - area(a.f.poly, a.f.n));

/** Cracks: thin broken lines that run down a face, wide at the top and closing to nothing. */
export function cracks({ S, G, seed, size, clear, ...ctx }, { n = 2, color = 0x3a3d42, glow = false, len = 0.5, w = 0.03 }) {
  const list = facesFor({ ...ctx }, (f) => f.n[1] < 0.75 && f.n[1] > -0.15);
  // Some starts run off the face at once: it tries on until it has cut as many as were asked for.
  for (let k = 0, cut = 0; cut < n && k < n * 6 && list.length; k++) {
    const { f, s } = list[k % Math.min(list.length, 5)];
    const side = norm(cross([0, 1, 0], f.n));
    const down = norm(cross(side, f.n));
    let p = along(spotOn(f, hash3(k, 1, seed, 420), hash3(k, 2, seed, 421) * 0.5), down, -size * len * 0.24);
    let half = w * (0.8 + hash3(k, 3, seed, 422) * 0.5);
    const steps = 4;
    for (let q = 0; q < steps; q++) {
      const lean = (hash3(k, q, seed, 423) - 0.5) * 1.7;
      const e = along(along(p, down, (size * len) / steps), side, ((size * len) / steps) * lean);
      const thin = q === steps - 1 ? 0 : half * 0.8;
      const lift = f.n.map((v) => v * 0.006);
      const quad = [along(p, side, -half), along(p, side, half), along(e, side, thin), along(e, side, -thin)].map((v) => [v[0] + lift[0], v[1] + lift[1], v[2] + lift[2]]);
      if (!quad.every((v) => inside(v, f.poly, f.n) && clear(v, s.ci) > 0)) break;
      const c = typeof color === 'function' ? color(q / steps, k) : color;
      const poly = (thin ? quad : quad.slice(0, 3)).slice();
      if (dot(cross(along(poly[1], poly[0], -1), along(poly[2], poly[0], -1)), f.n) < 0) poly.reverse();
      (glow ? G : S).poly(poly, f.n, c, poly.map(() => 1));
      if (q === 1) cut++;
      p = e;
      half = thin;
    }
  }
}

/** Lichen: flat crusts of a few pale tones on the faces, ragged at the edge. */
export function spots({ S, seed, clear, ...ctx }, { n = 5, tones = [0xd6dad2, 0xc8c27a], r = 0.07 }) {
  const list = facesFor(ctx, (f) => f.n[1] < 0.8 && f.n[1] > -0.1);
  for (let k = 0; k < n && list.length; k++) {
    const { f, s } = list[k % Math.min(list.length, 7)];
    const c = spotOn(f, hash3(k, 1, seed, 430), hash3(k, 2, seed, 431));
    const side = norm(cross([0, 1, 0], f.n));
    const b = cross(f.n, side);
    const R = r * (0.6 + hash3(k, 3, seed, 432) * 0.8);
    const poly = [];
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * 6.283;
      const d = R * (0.65 + hash3(k, q, seed, 433) * 0.5);
      poly.push(along(along(along(c, side, Math.cos(a) * d), b, Math.sin(a) * d), f.n, 0.007));
    }
    if (!poly.every((v) => inside(v, f.poly, f.n) && clear(v, s.ci) > 0)) continue;
    S.poly(poly, f.n, tones[k % tones.length], poly.map((_, q) => 0.9 + (q % 2) * 0.14));
  }
}

/**
 * What has settled on the rock: a layer `thick` over the blocks of the faces that look up, broken by `amount`, that laps
 * over the edges it ends on. `spill` is how far tongues of it hang down there; `tufts` sets leaves in it.
 */
export function cover({ S, open, seed, size, clear }, { tones, from = 0.5, amount = 0.6, thick = 0.035, spill = 0, tufts = 0, blades = null, low = 0, lap = 0.02, under = 0.7, edge = null }) {
  let rim = 0;
  for (const { f, s, list } of open) {
    if (f.n[1] < from) continue;
    const held = list.filter((b) => {
      const m = middle(b.poly);
      if (m[1] < low) return false;
      const wave = hash3(Math.floor(m[0] / (size * 0.3) + 50), Math.floor(m[2] / (size * 0.3) + 50), seed, 440) * 0.6 + hash3(b.row, b.col, seed + f.i, 441) * 0.4;
      return wave < amount + (f.n[1] - from) * 0.35;
    });
    // A layer lies thicker where the ground under it is level.
    const lift = thick * (0.6 + 0.4 * f.n[1]);
    for (const b of held) {
      const m = middle(b.poly);
      const t = tones[Math.floor(hash3(b.row, b.col, seed, 442) * tones.length) % tones.length];
      const free = b.poly.map((p, i) => {
        const q = b.poly[(i + 1) % b.poly.length];
        const e = along(along(p, along(q, p, -1), 0.5), norm(cross(along(q, p, -1), f.n)), 0.004);
        return !held.some((o) => o !== b && inside(e, o.poly, f.n, 1e-6));
      });
      const outward = b.poly.map((p, i) => {
        // A corner between two free edges laps out over both.
        let o = [0, 0, 0];
        const q = b.poly[(i + 1) % b.poly.length];
        const r = b.poly[(i + b.poly.length - 1) % b.poly.length];
        if (free[i]) o = along(o, norm(cross(along(q, p, -1), f.n)), lap);
        if (free[(i + b.poly.length - 1) % b.poly.length]) o = along(o, norm(cross(along(p, r, -1), f.n)), lap);
        return o;
      });
      const base = b.poly.map((p, i) => along(p, outward[i], 1));
      const top = b.poly.map((p, i) => along([p[0] + outward[i][0] * 0.35, p[1] + lift + outward[i][1] * 0.35, p[2] + outward[i][2] * 0.35], f.n, 0));
      const shut = top.map((p) => 0.72 + 0.28 * clamp01(clear(p, s.ci) / 0.12));
      S.poly(top, norm([f.n[0], f.n[1] + 0.6, f.n[2]]), t, shut);
      b.poly.forEach((p, i) => {
        if (!free[i]) return;
        const j = (i + 1) % b.poly.length;
        const side = norm(cross(along(b.poly[j], p, -1), f.n));
        S.poly([base[i], base[j], top[j], top[i]], norm([side[0], side[1] + 0.35, side[2]]), edge ?? t, [under, under, 0.96, 0.96]);
        const l = Math.hypot(...along(b.poly[j], p, -1));
        // Tongues of it over the edge of the rock itself.
        if (spill && l > 0.07 && side[1] < 0.25) {
          const steps = Math.min(4, Math.max(1, Math.round(l / 0.13)));
          for (let k = 0; k < steps; k++) {
            const h = hash3(rim++, k, seed, 443);
            if (h < 0.35) continue;
            const q = along(base[i], along(base[j], base[i], -1), (k + 0.5) / steps);
            const wide = (l / steps) * 0.95;
            const along1 = norm(along(base[j], base[i], -1));
            const drop = spill * (0.4 + h * 0.9);
            const A = along(q, along1, -wide / 2);
            const B = along(q, along1, wide / 2);
            const out = along([0, 0, 0], side, 0.012);
            const tip = [q[0] + out[0], q[1] - drop, q[2] + out[2]];
            S.poly([along(A, out, 1), [tip[0] - along1[0] * wide * 0.2, tip[1], tip[2] - along1[2] * wide * 0.2], [tip[0] + along1[0] * wide * 0.2, tip[1], tip[2] + along1[2] * wide * 0.2], along(B, out, 1)], norm([side[0], 0.3, side[2]]), edge ?? t, [0.95, 0.75, 0.75, 0.95]);
          }
        }
      });
      if (tufts && blades && hash3(b.row, b.col, seed + f.i, 444) < tufts) {
        const n = 4;
        for (let k = 0; k < n; k++) {
          const a = k * 2.399 + b.row;
          const l = blades.len * (0.7 + hash3(k, b.row, seed + b.col, 445) * 0.6);
          S.leaf({ at: [m[0] + Math.cos(a) * 0.02, m[1] + lift * 0.8, m[2] + Math.sin(a) * 0.02], yaw: a, up: 1.15, down: 0.2, len: l, w: [l * 0.2, l * 0.24, l * 0.12], color: (q) => mix(blades.lo, blades.hi, q), dark: 0.75 });
        }
      }
    }
  }
}

/** Smooth noise over the ground, 0..1, its hills a metre across. */
function drift(x, z, seed) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((t) => t * t * (3 - 2 * t));
  const at = (a, b) => hash3(i + a, j + b, seed, 446);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/**
 * Moss: low cushions about `r` across that crowd into patches on the faces that look up, big in the middle of a patch and
 * crumbs at its edge, sagging over the lip of the rock where they reach it. `amount` is how much of such a face they take.
 */
export function cushions({ S, open, seed, size, clear }, { tones, from = 0.45, amount = 0.5, r = 0.08, low = 0, tufts = 0, blades = null }) {
  const wide = Math.max(size * 0.42, r * 3.2);
  let k = 0;
  for (const { f, s } of open) {
    if (f.n[1] < from) continue;
    const t = norm(cross([0.2, 1, 0.1], f.n));
    const b = cross(f.n, t);
    const m = middle(f.poly);
    const span = (v) => Math.max(...f.poly.map((p) => Math.abs(dot(along(p, m, -1), v))));
    const edges = f.poly.map((p, i) => ({ p, out: norm(cross(along(f.poly[(i + 1) % f.poly.length], p, -1), f.n)) }));
    const up = norm([f.n[0], f.n[1] + 0.35, f.n[2]]);
    const step = r * 1.36;
    const [nu, nv] = [Math.ceil(span(t) / step), Math.ceil(span(b) / step)];
    for (let j = -nv; j <= nv; j++) for (let i = -nu; i <= nu; i++) {
      k++;
      const [h0, h1, h2] = [1, 2, 3].map((q) => hash3(k, q, seed, 447));
      const c = along(along(m, t, (i + (j & 1) * 0.5 + (h0 - 0.5) * 0.7) * step), b, (j + (h1 - 0.5) * 0.7) * step);
      if (c[1] < low || !inside(c, f.poly, f.n) || clear(c, s.ci) < 0) continue;
      const lush = amount + (f.n[1] - from) * 0.3 - drift(c[0] / wide + 40, c[2] / wide + 40, seed) * 0.8 - h2 * 0.2;
      if (lush < 0.03) continue;
      const R = r * (0.62 + Math.min(1, lush * 3) * 0.62 + h0 * 0.16);
      const high = R * (0.34 + h1 * 0.2);
      const n = R > r * 1.05 ? 6 : 5;
      // Its green runs on from one cushion into the next, lighter where the patch is thick.
      const g = Math.min(0.999, clamp01(lush * 1.6) * 0.75 + h2 * 0.25) * (tones.length - 1);
      const tone = shade(mix(tones[Math.floor(g)], tones[Math.floor(g) + 1], g % 1), 0.96 + h1 * 0.08);
      const shut = 0.72 + 0.28 * clamp01(clear(c, s.ci) / 0.12);
      const [first, light] = [S.p.length / 3, lin(tone)];
      const put = (p, dir, v) => {
        S.p.push(...p);
        S.n.push(...norm(dir));
        S.c.push(light[0] * v * shut, light[1] * v * shut, light[2] * v * shut);
      };
      put(along(c, up, high), up, 1.08);
      for (const [q, y, v, lean] of [[0.62, 0.74, 0.96, 0.55], [1, -0.08, 0.6, 1.25]]) for (let a = 0; a < n; a++) {
        const w = (a / n) * 6.283 + h0 * 6;
        const rad = along(along([0, 0, 0], t, Math.cos(w)), b, Math.sin(w));
        const p = along(along(c, rad, R * q * (0.84 + hash3(k, a, seed, 448) * 0.32)), up, high * y);
        // What reaches past the lip of the rock sags over it.
        for (const e of edges) {
          const over = dot(along(p, e.p, -1), e.out);
          if (over <= 0) continue;
          for (let x = 0; x < 3; x++) p[x] -= e.out[x] * over * 0.55;
          p[1] -= over * 0.85;
        }
        put(p, along(up, rad, lean), v);
      }
      for (let a = 0; a < n; a++) {
        const d = (a + 1) % n;
        S.i.push(first, first + 1 + a, first + 1 + d, first + 1 + a, first + 1 + n + a, first + 1 + n + d, first + 1 + a, first + 1 + n + d, first + 1 + d);
      }
      if (blades && lush > 0.16 && h1 < tufts * 0.2) for (let q = 0; q < 4; q++) {
        const l = blades.len * (0.7 + hash3(k, q, seed, 449) * 0.6);
        S.leaf({ at: along(c, up, high * 0.8), yaw: q * 1.7 + h0 * 6, up: 1.15, down: 0.2, len: l, w: [l * 0.2, l * 0.24, l * 0.12], color: (g) => mix(blades.lo, blades.hi, g), dark: 0.75 });
      }
    }
  }
}

/** Grass and small leaves grown up round a rock's foot, `n` clumps of them, on the side away from the sun more than the other. */
export function footGrowth({ S, solids, seed }, { n = 5, len = 0.26, lo = 0x3f7f36, hi = 0x7cba50, blades = 4 }) {
  const rim = [];
  for (const s of solids) for (const f of s.faces) for (const p of f.poly) if (p[1] < 0) rim.push(p);
  if (!rim.length) return;
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    // The outermost point of the foot that way.
    let best = null;
    let far = -9;
    for (const p of rim) {
      const d = p[0] * Math.cos(a) + p[2] * Math.sin(a);
      if (d > far) {
        far = d;
        best = p;
      }
    }
    for (let q = 0; q < blades; q++) {
      const b = a + (q - (blades - 1) / 2) * 0.62;
      const l = len * (0.6 + hash3(k, q, seed, 451) * 0.6);
      S.leaf({ at: [best[0] * 0.96, -0.03, best[2] * 0.96], yaw: b, up: 1.25, down: 0.25, len: l, w: [l * 0.17, l * 0.18, l * 0.09], color: (t) => mix(lo, hi, t), dark: 0.75 });
    }
  }
}

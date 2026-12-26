import * as THREE from 'three';
import { GRIM as C } from '../data/grimthresh.js';
import { GRIMTHRESH_DEN as V } from '../data/grimthreshDen.js';
import { vnoise } from '../data/denPlans.js';
import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { patchHide, toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { trio } from './dwarfKit.js';
import { SKIN } from './joinery.js';
import { go, lerp3 } from './cutKit.js';
import { UP } from './formKit.js';
import { FIELD, OAK, STRAW, crow, hungSheaf, lamp, patchy, soot, timber, titheBanner } from './sheafKit.js';
import { BAY_X, BAY_Z, LOFT_REACH, bayKind } from './sheafFloor.js';

/**
 * What stands still in the cellars of the Last Sheaf and is built where it stands: the walls' lining (field stone, burned
 * boards, posts and rails) along a line eased through the corners of the plan, the barn's loft over it, the gallery round
 * the harvest hall and the strings of lanterns across the way. One mesh for each stretch of the den, each point of it lit
 * by the lamps about it.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;

/* ------------------------------------------------ lamplight ------------------------------------------------ */

/** How brightly the candles and lanterns light a spot, 0 to about 1. */
export function lampGlow(pools, x, y, z) {
  let e = 0;
  for (const q of pools) {
    const d = Math.hypot(x - q.x, (y - q.y) * 0.8, z - q.z) / (q.r * 1.15);
    if (d < 1) e += q.k * (1 - d) * (1 - d);
  }
  return Math.min(1.1, e);
}

/**
 * The den's own lit material: the world's solid material (it fades between the camera and the hunter the same way, and
 * draws the same skins) that also glows by `aGlow`, a number on each vertex or each instance saying how much lamplight
 * falls there. So walls and stacks near a lantern stand out of the dark warm, with no lamp of their own.
 */
export function lamplitMaterial() {
  const mat = withSkins(patchHide(toonMaterial({ vertexColors: true }), 'sheaf'));
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    base?.(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vSheafGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheafGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSheafGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * (vSheafGlow * 1.5);');
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = function sheafKey() {
    return `${key ? key.call(this) : ''}sheaf-lamplit`;
  };
  mat.side = THREE.FrontSide;
  return mat;
}

/** Four stretches of the den from the hall to the gate, each with its Joiners: solid, alight, and paper lit from within. */
export function sheafYard() {
  const yards = [0, 1, 2, 3].map((k) => trio(431 + k * 7));
  return {
    at: (z) => yards[clamp(Math.floor((z - OZ) / 45), 0, 3)],
    /** One geometry for each stretch, lit by `pools`. */
    finish: (pools) => yards.map(([K, G, P]) => {
      const parts = [[K, null], [G, 2.4], [P, 1.05]].filter(([J]) => !J.empty);
      const n = parts.reduce((s, [J]) => s + J.p.length / 3, 0);
      const out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), aSkin: new Float32Array(n * 3) };
      const rim = new Int16Array(n * 4).fill(32767);
      const glow = new Float32Array(n);
      const idx = [];
      let at = 0;
      for (const [J, lit] of parts) {
        const m = J.p.length / 3;
        out.position.set(J.p, at * 3);
        out.normal.set(J.n, at * 3);
        out.color.set(J.c, at * 3);
        if (lit === null) {
          out.aSkin.set(J.s, at * 3);
          for (let k = 0; k < m * 4; k++) rim[at * 4 + k] = Math.round(J.r[k] * 32767);
        }
        for (let k = 0; k < m; k++) glow[at + k] = lit ?? lampGlow(pools, J.p[k * 3], J.p[k * 3 + 1], J.p[k * 3 + 2]);
        for (const i of J.i) idx.push(i + at);
        at += m;
      }
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(out)) g.setAttribute(name, new THREE.BufferAttribute(a, 3));
      g.setAttribute('aRim', new THREE.BufferAttribute(rim, 4, true));
      g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    }),
  };
}

/* ------------------------------------------------ the walls' line ------------------------------------------------ */

const EASE = [1, 2, 3, 2, 1];
/**
 * Where the walls run: the border of the `ground` cells, its corners eased into a line a carpenter could have built.
 * `loops` are closed runs of { a, b, cell, back } ([x, z] in the den's own cells, the ground on the left; `back` is the
 * closed cell behind, -1 off the map); `corner(x, z)` is where a corner of the grid went, or null if no wall passes it.
 */
export function sheafWallLines(ground) {
  const open = (x, z) => x >= 0 && z >= 0 && x < W && z < D && ground[z * W + x];
  const from = new Map();
  const key = (p) => p[1] * (W + 1) + p[0];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!open(x, z)) continue;
    for (const [dx, dz, a, b] of [[-1, 0, [x, z + 1], [x, z]], [1, 0, [x + 1, z], [x + 1, z + 1]], [0, -1, [x, z], [x + 1, z]], [0, 1, [x + 1, z + 1], [x, z + 1]]]) {
      if (open(x + dx, z + dz)) continue;
      const off = x + dx < 0 || z + dz < 0 || x + dx >= W || z + dz >= D;
      const e = { a, b, cell: z * W + x, back: off ? -1 : (z + dz) * W + x + dx };
      if (!from.has(key(a))) from.set(key(a), []);
      from.get(key(a)).push(e);
    }
  }
  const spots = new Map();
  const loops = [];
  for (const list of from.values()) while (list.length) {
    const run = [list.pop()];
    for (;;) {
      const last = run[run.length - 1];
      const next = from.get(key(last.b));
      if (!next?.length) break;
      // Where two cells only touch at a corner, the wall keeps to its own.
      const k = Math.max(0, next.findIndex((e) => e.cell === last.cell));
      run.push(...next.splice(k, 1));
    }
    const n = run.length;
    const eased = run.map((_, k) => {
      const p = [0, 0];
      EASE.forEach((w, j) => {
        const q = run[(k + j - 2 + n * 2) % n].a;
        p[0] += (q[0] * w) / 9;
        p[1] += (q[1] * w) / 9;
      });
      return p;
    });
    run.forEach((e, k) => spots.set(key(e.a), eased[k]));
    loops.push(run.map((e, k) => ({ a: eased[k], b: eased[(k + 1) % n], cell: e.cell, back: e.back })));
  }
  return { loops, corner: (x, z) => spots.get(z * (W + 1) + x) ?? null };
}

/** A loop of wall measured along: `at(s)` is the spot s metres on ([x, z] in the world), `run(s)` the stretch it is on. */
function measured(loop) {
  const ends = [0];
  for (const { a, b } of loop) ends.push(ends[ends.length - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  const L = ends[loop.length];
  let k = 0;
  const find = (s) => {
    const t = clamp(s, 0, L - 1e-6);
    while (ends[k + 1] <= t) k++;
    while (ends[k] > t) k--;
    return k;
  };
  return {
    L,
    run: (s) => loop[find(s)],
    at(s) {
      const { a, b } = loop[find(s)];
      const t = (clamp(s, 0, L) - ends[k]) / (ends[k + 1] - ends[k] || 1);
      return [OX + a[0] + (b[0] - a[0]) * t, OZ + a[1] + (b[1] - a[1]) * t];
    },
  };
}

/* ------------------------------------------------ the lining ------------------------------------------------ */

const CHARRED = 0x71675f;
const q4 = (seed, k, i = 0) => hash3(k, i, seed, 1241);

/**
 * The cellar walls' lining: a footing of field stone (three courses round the harvest hall and the entry, a row of boulders
 * elsewhere), upright boards above it, burned to ragged heads in places and black with soot toward the top, two rails along
 * them, a charred post every few strides and the wall plate over all. Nothing collides with it.
 */
export function buildLining(yard, { loops, high, grand }) {
  loops.forEach((loop, l) => {
    const M = measured(loop);
    const base = FLOOR - 0.08;
    const top = (s) => high(M.run(s));
    /** The face of the wall between s0 and s1: its two ends, the way out into the open, the Joiners there. */
    const face = (s0, s1) => {
      const [a, b] = [M.at(s0), M.at(s1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = [-(b[1] - a[1]) / len, 0, (b[0] - a[0]) / len];
      const p = (e, y, out) => [e[0] + n[0] * out, y, e[1] + n[2] * out];
      const [K, G] = yard.at((a[1] + b[1]) / 2);
      return { a, b, n, p, K, G };
    };
    const fire = (s, y, h) => clamp(0.12 + 0.6 * ((y - base) / h) ** 1.3 + (vnoise(s * 0.23, y * 0.3 + l * 7, 1242) - 0.5) * 1.5, 0, 1);

    // The dark behind the boards.
    loop.forEach((e) => {
      const [a, b] = [[OX + e.a[0], OZ + e.a[1]], [OX + e.b[0], OZ + e.b[1]]];
      const [K] = yard.at(a[1]);
      const y = high(e);
      K.next();
      K.of(SKIN.DARK).face([[a[0], base, a[1]], [b[0], base, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], [-(b[1] - a[1]), 0, b[0] - a[0]], 0x0d0906, { rims: [0, 0, 0, 0] });
    });

    // Field stones: laid in courses that break joint, or a single row of whatever came out of the field.
    for (let course = 0; course < 3; course++) for (let s = 0, k = 0; s < M.L - 0.05; k++) {
      const r = q4(l * 31 + course, k, 1);
      const laid = grand(M.run(s + 0.3));
      const long = Math.min(M.L - s, laid ? 0.8 + r * 0.75 : 0.5 + r * 0.55);
      const next = s + (M.L - s - long < 0.35 ? M.L - s : long);
      if (course && !laid) {
        s = next;
        continue;
      }
      const { a, b, p, K } = face(s + 0.018, next - 0.018);
      const j = (i, wide) => (q4(l * 31 + course, k, i) - 0.5) * wide;
      const [y0, y1] = laid ? [base + course * 0.8, base + course * 0.8 + 0.775] : [base, base + 0.5 + q4(l * 31, k, 2) * 0.38];
      const out = (laid ? 0.3 - course * 0.045 : 0.27) + j(3, 0.09);
      const e = laid ? 0.02 : 0.1;
      // A stone out of the field narrows toward its head.
      const [c, d] = [0, 1].map((i) => (laid ? [a, b][i] : [0, 1].map((o) => a[o] + (b[o] - a[o]) * (i ? 0.92 + j(9, 0.1) : 0.08 + j(6, 0.1)))));
      K.next();
      K.of(SKIN.STONE).hexa([
        p(a, y0, out + j(4, e)), p(b, y0, out + j(5, e)), p(b, y0, 0), p(a, y0, 0),
        p(c, y1 + j(7, e * 1.5), out - 0.03 + j(8, e)), p(d, y1 + j(10, e * 1.5), out - 0.03 + j(11, e)), p(b, y1, 0), p(a, y1, 0),
      ], shade(FIELD[Math.floor(q4(l * 31 + course, k, 12) * 4)], 0.82 + course * 0.05), { skip: 'nc' });
      s = next;
    }

    // The boards: each its own width, and some burned off short.
    for (let s = 0, k = 0; s < M.L - 0.05; k++) {
      const wide = 0.34 + q4(l + 91, k, 1) * 0.3;
      const next = M.L - s - wide < 0.3 ? M.L : s + wide;
      const mid = (s + next) / 2;
      const { a, b, n, p, K, G } = face(s + 0.012, next - 0.012);
      s = next;
      const full = top(mid);
      const y0 = base + (grand(M.run(mid)) ? 2.36 : 0.42);
      const h = full - base;
      const short = q4(l + 91, k, 2) > 0.9 ? 0.7 + q4(l + 91, k, 3) * Math.min(2.6, (full - y0) * 0.5) : 0;
      const y1 = full - short;
      const out = 0.1 + q4(l + 91, k, 4) * 0.05;
      const rows = Math.max(1, Math.round((y1 - y0) / 2.1));
      const wood = shade(OAK[Math.floor(q4(l + 91, k, 5) * 3)], 0.78 + q4(l + 91, k, 6) * 0.3);
      const burn = (y, e) => (short ? clamp(fire(mid + e, y, h) + clamp(1 - (y1 - y) / 1.4, 0, 1), 0, 1) : fire(mid + e, y, h));
      const old = [K.stuff, K.grain];
      K.next();
      K.of(SKIN.WOOD, 'y');
      for (let r = 0; r < rows; r++) {
        const [ya, yb] = [y0 + ((y1 - y0) * r) / rows, y0 + ((y1 - y0) * (r + 1)) / rows];
        const e = [burn(ya, 0), burn(ya, 0.3), burn(yb, 0.3), burn(yb, 0)];
        const pts = [p(a, ya, out), p(b, ya, out), p(b, yb, out), p(a, yb, out)];
        const tones = e.map(soot);
        const rims = [0, 1, 0, 1];
        if (short && r === rows - 1) {
          // Eaten to a point.
          const t = 0.2 + q4(l + 91, k, 7) * 0.6;
          pts[2][1] -= 0.2 + q4(l + 91, k, 8) * 0.4;
          pts.splice(3, 0, go(lerp3(p(a, yb, out), p(b, yb, out), t), UP, 0.25));
          pts[4][1] -= q4(l + 91, k, 9) * 0.4;
          tones.splice(3, 0, 0.16);
          rims.splice(2, 0, 1);
          rims[3] = 1;
          if (q4(l + 91, k, 10) > 0.45) {
            const [u, v] = [pts[2], pts[3]];
            G.next();
            G.face([go(u, n, 0.012), go(v, n, 0.012), go(go(v, n, 0.012), UP, -0.07), go(go(u, n, 0.012), UP, -0.05)], n, C.ember);
          }
        }
        K.face(pts, n, mix(wood, CHARRED, ((e[0] + e[1] + e[2] + e[3]) / 4) * 0.75), { tones, rims, end: false });
      }
      const shut = [soot(burn(y0, 0)) * 0.7, soot(burn(y1, 0)) * 0.7];
      const hem = [y1 - (short ? 0.4 : 0), y1 - (short ? 0.6 : 0)];
      K.face([p(a, y0, out - 0.04), p(a, y0, out), p(a, hem[0], out), p(a, hem[0], out - 0.04)], [a[0] - b[0], 0, a[1] - b[1]], wood, { tones: [shut[0], shut[0], shut[1], shut[1]], rims: [0, 0, 0, 0], end: false });
      K.face([p(b, y0, out - 0.04), p(b, y0, out), p(b, hem[1], out), p(b, hem[1], out - 0.04)], [b[0] - a[0], 0, b[1] - a[1]], wood, { tones: [shut[0], shut[0], shut[1], shut[1]], rims: [0, 0, 0, 0], end: false });
      [K.stuff, K.grain] = old;
    }

    // Rails and the wall plate, bent round with the wall, a joint where two lengths meet.
    const strip = (s0, s1, y, out, back, deep, color, dim, ends) => {
      const { a, b, n, p, K } = face(s0, s1);
      const old = [K.stuff, K.grain];
      K.next();
      K.of(SKIN.WOOD, [b[0] - a[0], 0, b[1] - a[1]]);
      const t = [0.3, 0.7].map((f) => dim * soot(fire(s0 + (s1 - s0) * f, y, 9) * 0.85));
      K.face([p(a, y, back), p(b, y, back), p(b, y, out), p(a, y, out)], UP, color, { tones: [t[0], t[1], t[1], t[0]].map((v) => v * 1.12), rims: [1, 0, 1, 0], end: false });
      K.face([p(a, y - deep, out), p(b, y - deep, out), p(b, y, out), p(a, y, out)], n, color, { tones: [t[0], t[1], t[1], t[0]], rims: [1, 0, 1, 0], end: false });
      K.of(SKIN.END);
      const f = [b[0] - a[0], 0, b[1] - a[1]];
      for (const [e, g] of [[a, -1], [b, 1]]) if (ends.includes(g)) K.face([p(e, y - deep, back), p(e, y - deep, out), p(e, y, out), p(e, y, back)], go([0, 0, 0], f, g), color, { tones: [0.6, 0.6, 0.6, 0.6], rims: [1, 1, 1, 1] });
      [K.stuff, K.grain] = old;
    };
    // Where the wall steps up or down, so do its plate and its rails.
    const level = [];
    for (let s = 0, k = 0; k < loop.length; k++) {
      const len = Math.hypot(loop[k].b[0] - loop[k].a[0], loop[k].b[1] - loop[k].a[1]);
      const y = high(loop[k]);
      const last = level[level.length - 1];
      const same = last && Math.abs(last.y - y) < 0.02 && last.grand === grand(loop[k]);
      if (same) last.s1 = s + len;
      else level.push({ s0: s, s1: s + len, y, grand: grand(loop[k]) });
      s += len;
    }
    for (const { s0, s1, y, grand: big } of level) {
      const m = Math.max(1, Math.round((s1 - s0) / 1.25));
      for (let k = 0; k < m; k++) {
        const [u, v] = [s0 + ((s1 - s0) * k) / m, s0 + ((s1 - s0) * (k + 1)) / m];
        const tone = OAK[Math.floor(q4(l + 17, Math.floor(u / 5), 1) * 3)];
        const ends = [k ? 0 : -1, k < m - 1 ? 0 : 1];
        strip(u - 0.01, v + 0.01, y + 0.3, 0.27, -0.24, 0.36, tone, 1, ends);
        for (let r = 0, ry = base + (big ? 3.7 : 1.75); ry < y - 0.9; r++, ry += 2.9) strip(u, v, ry, 0.23, 0.08, 0.24, OAK[Math.floor(q4(l + 23 + r, Math.floor((u + r * 2) / 5), 1) * 3)], 0.95, ends);
      }
    }

    // The posts, fire still in the cracks of some.
    for (let s = 1.6, k = 0; s < M.L - 1; k++) {
      const { a, n, p, K, G } = face(s, s + 0.1);
      const y = Math.max(top(s - 0.3), top(Math.min(M.L, s + 0.3)));
      timber(K, G, p(a, base, 0.13), p(a, y, 0.13), 0.42, 0.44, { up: n, seed: l * 50 + k, burn: patchy(l * 13 + k, 0.15, 1, 3.4), step: 1.5, live: 0.24, ends: '' });
      s += 3.6 + q4(l + 5, k, 1) * 1.5;
    }
  });
}

/* ------------------------------------------------ the loft ------------------------------------------------ */

/** How dark it is over the walls, `d` cells back from the open ground. */
const dusk = (d) => 0.32 + 0.68 * clamp(1 - (d - 1) / (LOFT_REACH - 1), 0, 1) ** 1.5;

/** The loft's frame: tie beams across and purlins along, on every edge of a bay, with hay heaped in the bays that hold any. */
export function buildLoftFrame(yard, { loft, deck }) {
  const on = (x, z) => x >= 0 && z >= 0 && x < W && z < D && loft[z * W + x];
  const tall = (x, z) => (on(x, z) ? deck[z * W + x] : -Infinity);
  /** Lays one timber along each run of cells `n` long that holds loft on either side. */
  const lay = (n, side, put) => {
    for (let k = 0, from = -1, y = 0, d = 0; k <= n; k++) {
      const [A, B] = k < n ? side(k) : [null, null];
      const h = k < n ? Math.max(tall(...A), tall(...B)) : -Infinity;
      if (from >= 0 && (h === -Infinity || Math.abs(h - y) > 0.01)) {
        put(from, k, y, d / (k - from));
        from = -1;
      }
      if (h === -Infinity) continue;
      if (from < 0) [from, y, d] = [k, h, 0];
      d += on(...A) && on(...B) ? Math.min(loft[A[1] * W + A[0]], loft[B[1] * W + B[0]]) : loft[(on(...A) ? A : B)[1] * W + (on(...A) ? A : B)[0]];
    }
  };
  for (let bz = 0; bz * BAY_Z < D; bz++) for (let bx = 0; bx * BAY_X < W; bx++) {
    const [x0, z0] = [bx * BAY_X, bz * BAY_Z];
    const tone = (d, k) => shade(OAK[Math.floor(q4(k, bx, bz) * 3)], (0.7 + q4(k + 2, bx, bz) * 0.3) * dusk(d));
    if (z0) lay(BAY_X, (k) => [[x0 + k, z0 - 1], [x0 + k, z0]], (a, b, y, d) => {
      const [K] = yard.at(OZ + z0);
      K.of(SKIN.WOOD).box(OX + x0 + a, y - 0.06, OZ + z0 - 0.2, OX + x0 + b, y + 0.3, OZ + z0 + 0.26, tone(d, 61), { grain: 'x', skip: 'n' });
      if (d < 7 && a === 0) for (const e of [0.12, -0.08]) K.rod([OX + x0 + 0.02, y + 0.28, OZ + z0 + e], [OX + x0 + 0.02, y + 0.35, OZ + z0 + e], 0.05, shade(0x9a7448, dusk(d)), { sides: 5, stuff: SKIN.END, ends: 'b' });
    });
    if (x0) lay(BAY_Z, (k) => [[x0 - 1, z0 + k], [x0, z0 + k]], (a, b, y, d) => {
      const [K] = yard.at(OZ + z0);
      K.of(SKIN.WOOD).box(OX + x0 - 0.15, y - 0.06, OZ + z0 + a + (a ? 0 : 0.26), OX + x0 + 0.19, y + 0.19, OZ + z0 + b - (b < BAY_Z ? 0 : 0.2), tone(d, 64), { grain: 'z', skip: 'n' });
    });
    const [mx, mz] = [x0 + BAY_X / 2, z0 + BAY_Z / 2];
    if (bayKind(bx, bz) !== 2 || !on(mx, mz) || loft[mz * W + mx] > 7) continue;
    for (let k = 0; k < 2; k++) {
      const [x, z] = [mx - 0.7 + q4(66, bx, bz * 2 + k) * 1.6, mz + (k ? 1.5 : -1.3) + q4(67, bx, bz * 2 + k) * 0.6];
      if (!on(Math.floor(x - 1), Math.floor(z)) || !on(Math.floor(x + 1), Math.floor(z)) || !on(Math.floor(x), Math.floor(z - 1)) || !on(Math.floor(x), Math.floor(z + 1))) continue;
      const d = loft[Math.floor(z) * W + Math.floor(x)];
      const [K] = yard.at(OZ + z);
      K.of(SKIN.STRAW).mound(OX + x, OZ + z, [1.15 + q4(68, bx, bz + k) * 0.35, 1.35], 0.55 + q4(69, bx, bz + k) * 0.35, STRAW.map((c) => shade(c, 0.62 * dusk(d))), { y: tall(mx, mz) + 0.02, seed: bx * 40 + bz * 2 + k, rings: 3, sides: 9 });
    }
  }
}

/** Tie beams run out over the edge of the wall, a sheaf hung from every other end; behind some a king-post truss, on some a crow. */
export function buildOutriggers(yard, { ground, loft, deck }) {
  let n = 0;
  for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {
    if (loft[z * W + x] !== 1 || (x + z) % 2 || hash3(x, 3, z, 997) > 0.24) continue;
    const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => ground[(z + dz) * W + x + dx]);
    if (!out) continue;
    const [ox, oz] = out;
    // Back from the edge as far as the wall goes on, up to seven strides.
    let run = 0;
    let top = 0;
    const want = 4 + Math.floor(hash3(x, 4, z, 998) * 4);
    while (run < want) {
      const [qx, qz] = [x - ox * run, z - oz * run];
      if (qx < 1 || qz < 1 || qx >= W - 1 || qz >= D - 1 || !loft[qz * W + qx]) break;
      top = Math.max(top, deck[qz * W + qx]);
      run++;
    }
    if (run < 3) continue;
    const [K, G] = yard.at(OZ + z);
    const y = top + 0.54;
    const at = (t, up = 0) => [OX + x + 0.5 + ox * t, y + up, OZ + z + 0.5 + oz * t];
    const a = at(0.95);
    timber(K, G, a, at(0.6 - run), 0.44, 0.42, { seed: n + 3, burn: patchy(n * 3 + 1, n % 3 === 2 ? 0.35 : 0, n % 3 === 2 ? 1 : 0.7, 3), step: 1.1, live: 0.15 });
    K.of(SKIN.IRON).in(at(0.6), Math.atan2(ox, oz), () => K.box(-0.245, -0.235, -0.07, 0.245, 0.235, 0.07, 0x6a3c22, { skip: 'n' }));
    K.of();
    if (n % 2 === 0) hungSheaf(K, at(0.78, -0.2), 0.3, 1.25, 0.24, n + 1);
    if (run >= 5 && n % 3 === 1) {
      const side = (s, up) => [OX + x + 0.5 - ox * 2.8 - oz * s, y + up, OZ + z + 0.5 - oz * 2.8 + ox * s];
      const burn = patchy(n * 5, 0.1, 0.9, 2);
      timber(K, G, side(-2.6, 0.36), side(2.6, 0.36), 0.34, 0.32, { seed: n + 4, burn, step: 1.3, live: 0.1 });
      timber(K, G, side(0, 0.5), side(0, 2.35), 0.3, 0.3, { up: [ox, 0, oz], seed: n + 5, burn, step: 1, live: 0.1 });
      for (const s of [-1, 1]) {
        timber(K, G, side(s * 2.5, 0.5), side(s * 0.08, 2.24), 0.28, 0.26, { seed: n + 6 + s, burn, step: 1.2, live: 0.1 });
        timber(K, G, side(s * 0.12, 0.72), side(s * 1.25, 1.36), 0.2, 0.18, { seed: n + 9 + s, burn, step: 1.2, live: 0 });
      }
    }
    if (n % 4 === 2) crow(K, G, at(0.1, 0.2), { yaw: Math.atan2(ox, oz) + ((n % 3) - 1) * 0.5, size: 0.72, seed: n });
    n++;
  }
}

/* ------------------------------------------------ what hangs in the open ------------------------------------------------ */

const PAPER = [0xe08a1c, 0xd2660f, 0xe8a62c];
/** Lanterns of oiled paper on a cord slung from wall to wall: from `a` to `b` (each a peg's foot), sagging by `sag`. */
export function buildStrings(yard, strings) {
  strings.forEach(({ a, b, sag, step, pole = 1.5 }, sn) => {
    const [A, B] = [go(a, UP, pole), go(b, UP, pole)];
    for (const e of [a, b]) {
      const [K] = yard.at(e[2]);
      K.of(SKIN.WOOD).rod(go(e, UP, -0.3), go(e, UP, pole + 0.12), [0.1, 0.075], OAK[sn % 3], { sides: 6, ends: 'b' });
      K.turn(go(e, UP, pole - 0.07), 'y', [[0.08, 0], [0.105, 0.03], [0.105, 0.09], [0.08, 0.12]], { sides: 6, color: C.twine, stuff: SKIN.ROPE });
    }
    const n = Math.max(3, Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) / step));
    const at = (t) => go(lerp3(A, B, t), UP, -sag * 4 * t * (1 - t));
    for (let q = 0; q < n; q++) {
      const [p, r] = [at(q / n), at((q + 1) / n)];
      const [K, , P] = yard.at(p[2]);
      K.line([p, r], 0.022, 0x6a5434, { sides: 3, ends: false });
      if (!q) continue;
      const size = 0.9 + q4(sn + 71, q, 1) * 0.3;
      const col = PAPER[(q + sn) % 3];
      const long = 0.46 * size;
      const y = (v) => p[1] - 0.12 - long * (1 - v);
      P.turn([p[0], y(0), p[2]], 'y', [[0.1 * size, 0], [0.2 * size, long * 0.2, shade(col, 1.12)], [0.225 * size, long * 0.52, shade(col, 1.22)], [0.17 * size, long * 0.84, col], [0.08 * size, long, shade(col, 0.8)]], { sides: 7, smooth: true, spin: q4(sn + 71, q, 2) });
      for (const [v, r0] of [[0, 0.105], [1, 0.085]]) K.turn([p[0], y(v) - 0.02, p[2]], 'y', [[0, 0], [r0 * size, 0], [r0 * size, 0.045, 0x3a2c1e], [0, 0.055, 0x3a2c1e]], { sides: 7, stuff: SKIN.WOOD, smooth: false });
      K.rod([p[0], y(1), p[2]], p, 0.011, 0x6a5434, { sides: 3, ends: '', stuff: SKIN.ROPE });
      if (q % 2) K.line([[p[0], y(0), p[2]], [p[0] + 0.02, y(0) - 0.2, p[2]]], 0.02, C.twine, { sides: 3, ends: false });
    }
  });
}

/**
 * The barn's loft gallery round the far half of the hall: a boarded walk on joists and braces behind a rail, a lantern under
 * every joist, tithe banners and drying sheaves hung from it by turns. `bays` are { k, A, B }, the two ends of each bay as
 * [at the wall, in the middle, at the rail]; `y` is the height of the walk.
 */
export function buildGallery(yard, bays, y, hub) {
  const mid = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const up = (p, h) => [p[0], y + h, p[1]];
  for (const { k, A, B } of bays) {
    const [K, G] = yard.at(A[2][1]);
    K.of(SKIN.WOOD);
    for (let b = 0; b < 4; b++) {
      const t = 0.13 + b * 0.25;
      K.bar(up(mid(A[0], A[2], t), 0.06), up(mid(B[0], B[2], t), 0.06), 0.46, 0.1, shade(OAK[(k + b) % 3], 0.9 + q4(81, k, b) * 0.25));
    }
    const burn = patchy(k + 5, 0, 0.75, 2);
    timber(K, G, up(A[0], -0.17), up(mid(A[0], A[2], 1.06), -0.17), 0.32, 0.34, { seed: k, burn, step: 0.9, live: 0.1 });
    timber(K, G, up(A[0], -2.2), up(mid(A[0], A[2], 0.9), -0.36), 0.24, 0.26, { seed: k + 3, burn, step: 1, live: 0.1 });
    // The rail: a post at the joist, a hand rail, and crossed laths under it.
    const [a, b] = [A[2], B[2]];
    K.of(SKIN.WOOD);
    K.bar(up(a, 0), up(a, 1.22), 0.19, 0.19, OAK[2], { up: [hub[0] - a[0], 0, hub[1] - a[1]] });
    K.turn(up(a, 1.22), 'y', [[0.1, 0], [0.125, 0.03], [0.07, 0.12], [0, 0.16]], { sides: 6, color: OAK[0], stuff: SKIN.WOOD });
    K.bar(up(a, 1.06), up(b, 1.06), 0.16, 0.1, shade(OAK[2], 1.1));
    K.bar(up(a, 0.2), up(b, 0.2), 0.09, 0.09, OAK[1]);
    for (let t = 0; t < 3; t++) for (const s of [0, 1]) K.bar(up(mid(a, b, (t + 0.06 + s * 0.88) / 3), 0.24), up(mid(a, b, (t + 0.94 - s * 0.88) / 3), 1.02), 0.045, 0.05, shade(OAK[(t + s) % 3], 0.95), { skip: 'nf' });
    lamp(K, G, up(a, -0.34), { w: 0.44, h: 0.6, drop: 0.2, yaw: k });
    if (k % 2 === 0) {
      const m = mid(a, b, 0.5);
      const [nx, nz] = [hub[0] - m[0], hub[1] - m[1]];
      const l = Math.hypot(nx, nz);
      K.in([m[0] + (nx / l) * 0.17, y + 1.08, m[1] + (nz / l) * 0.17], Math.atan2(nx, nz), () => titheBanner(K, [0, 0, 0], 1.15, 3.2 + (k % 3) * 0.35, k + 2, { nu: 8, nv: 10 }));
    } else for (let q = 0; q < 4; q++) hungSheaf(K, up(mid(a, b, 0.2 + q * 0.2), 0), 0.35 + ((q + k) % 3) * 0.25, 1.25, 0.25, k * 4 + q);
  }
}

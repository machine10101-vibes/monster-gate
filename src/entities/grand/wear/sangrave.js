import { forge, lit, met, tone, lerp, ease, prof, poly, bar, steel, groove, wraps, ring, flame } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, step, velvet, black, vine, bat, drape, wrapT } from '../castleKit.js';
import { finger } from '../trinkets.js';

/**
 * What Lord Vorkhail Sangrave wears, and what is left when he goes (src/data/sangraveGear.js): Sangrave's Own Plate, the
 * shield called the Closed Door, the sword the house is named for, the Red Chalice on its staff, the Mantle of the Long
 * Winter and the ring he made his bargain on. Black plate drawn out into wings and thorns, silver at every edge, and one
 * colour besides.
 */
const { abs, sin, cos, min, max, hypot, atan2, PI } = Math;

/** Black plate: there is violet in it, where it catches the light. */
const B = { lo: 0x100d16, base: 0x2a2534, mid: 0x453e55, hi: 0x6a6182 };
export const plate = (k = 1) => met(tone(B.base, step(k, 0.1)));
const [pit, sheen, gloss] = [met(B.lo), met(B.mid), met(B.hi)];
const [keen, bright, dim, low] = [met(0xf8faff), met(C.silverHi), met(C.silverMid), met(C.silverLo)];
/** In from the edge of a plate: a line of silver, the dark of the groove, the gloss on the black, and the black. */
const edged = (d, k = 1, w = 1.1) => (d < w * 0.55 ? keen : d < w ? bright : d < w + 0.7 ? pit : d < w + 1.8 ? sheen : plate(k));
const laps = (z, every, k = 1) => { const v = wrapT(z, every) / every; return v > 0.82 ? bright : v < 0.16 ? pit : v > 0.62 ? sheen : plate(k); };
/** Red glass with a light behind it, by heat. */
export const glass = (h) => lit(h > 0.86 ? 0xffc4b4 : h > 0.64 ? 0xff5c50 : h > 0.4 ? 0xe41c36 : h > 0.18 ? 0xa60e24 : 0x5e0814);
export const talon = (t) => (t > 0.55 ? keen : t > 0.2 ? bright : dim);
/** The two faces of a wing: black skin outside, red within. `q` is how far the nearest bone is. */
const hide = (q) => (q < 1.5 ? pit : q < 3 ? sheen : plate(1));
const lining = (q) => (q < 1.5 ? C.velvetLo : q < 3.2 ? C.velvet : C.velvetMid);

/**
 * A bat's wing spread in x and z: an arm from `root` to `wrist`, a finger-bone from there to each of `tips`, skin hung
 * between them in scallops as far as `heel`, and a claw past the end of every bone. `at(x, z)` is the depth it stands at.
 */
function wing(f, root, wrist, tips, { heel = root, at = () => 0, thick = 0.9, bone = 1.3, sag = 0.28, claw = 5, thumb = 5, front = hide, back = lining, rim = bright } = {}) {
  const edge = [root, wrist, tips[0]];
  const hang = (a, b, s) => {
    for (let i = 1; i < 8; i++) {
      const v = i / 8, q = s * sin(PI * v);
      edge.push([lerp(lerp(a[0], b[0], v), wrist[0], q), lerp(lerp(a[1], b[1], v), wrist[1], q)]);
    }
    edge.push(b);
  };
  for (let i = 1; i < tips.length; i++) hang(tips[i - 1], tips[i], sag);
  hang(tips[tips.length - 1], heel, sag * 0.7);
  const skin = poly(edge), bones = tips.map((t) => bar(...wrist, ...t, 0.1));
  const [xs, zs] = [0, 1].map((i) => edge.map((p) => p[i]));
  const ys = edge.map(([x, z]) => at(x, z));
  f.fill(min(...xs), min(...ys) - thick - 1, min(...zs), max(...xs), max(...ys) + thick + 1, max(...zs), (x, y, z) => {
    const o = y - at(x, z);
    if (abs(o) > thick) return null;
    const d = -skin(x, z);
    if (d <= 0) return null;
    return d < 0.95 ? rim : (o < 0 ? front : back)(min(...bones.map((b) => b(x, z))), d, x, z);
  });
  const p3 = ([x, z], up = 0) => [x, at(x, z), z + up];
  const silver = (t, q, x, y, z, side) => (side > 0 ? bright : dim);
  f.tube([p3(root), p3([(root[0] + wrist[0]) / 2, (root[1] + wrist[1]) / 2]), p3(wrist)], [bone * 1.5, bone * 1.2], silver);
  for (const t of tips) {
    const l = hypot(t[0] - wrist[0], t[1] - wrist[1]), e = [(t[0] - wrist[0]) / l, (t[1] - wrist[1]) / l];
    f.tube([0, 0.35, 0.7, 1].map((k) => p3([lerp(wrist[0], t[0], k), lerp(wrist[1], t[1], k)])), [bone * 1.1, bone * 0.7], silver);
    if (claw) f.tube([p3(t), p3([t[0] + e[0] * claw * 0.6, t[1] + e[1] * claw * 0.6 - claw * 0.06]), p3([t[0] + e[0] * claw * 0.95, t[1] + e[1] * claw * 0.95 - claw * 0.34])], [bone * 0.95, 0.28], talon);
  }
  // The thumb.
  if (thumb) {
    const l = hypot(wrist[0] - root[0], wrist[1] - root[1]) || 1, e = [(wrist[0] - root[0]) / l, (wrist[1] - root[1]) / l];
    f.orb(wrist[0], at(...wrist), wrist[1], bone * 1.5, bone * 1.5, bone * 1.5, (dx, dy, dz) => (dz > 0 ? bright : dim));
    f.tube([p3(wrist), p3([wrist[0] + e[0] * thumb * 0.6, wrist[1] + e[1] * thumb * 0.6]), p3([wrist[0] + e[0] * thumb * 0.8 + thumb * 0.3 * Math.sign(tips[0][0] - root[0] || 1), wrist[1] + e[1] * thumb])], [bone, 0.28], talon);
  }
}
/** The same wing on the other side. */
const across = (k, pts) => pts.map(([x, z]) => [x * k, z]);

/** A silver bat asleep on the back of something, head down, its wings shut round it. */
function sleeper(f, x, y, z, s) {
  f.orb(x, y, z, 4.6 * s, 2.6 * s, 7.6 * s, (dx, dy, dz) => (abs(dx) < 0.14 ? low : abs(abs(dx) * 4.6 - 2.6 - dz) < 0.5 ? keen : dim));
  f.orb(x, y, z - 7.6 * s, 2.6 * s, 2.4 * s, 2.6 * s, (dx, dy, dz) => (dz < 0 ? bright : dim));
  for (const k of [-1, 1]) {
    f.tube([[x + k * 1.4 * s, y + 0.2, z - 9 * s], [x + k * 2.4 * s, y + 0.4, z - 12 * s]], [1.1 * s, 0.3], keen, { curve: false });
    f.orb(x + k * 1.1 * s, y + 2 * s, z - 8 * s, 0.75, 0.75, 0.75, () => glass(0.7));
    f.tube([[x + k * 1.6 * s, y, z + 6.8 * s], [x + k * 1.2 * s, y, z + 9.6 * s]], [0.8, 0.6], dim, { curve: false });
  }
}

/** How far into a heart (x, z) is, about its middle: 0 at the rim, 1 at the deepest. `s` is its half width. */
export const heartAt = (x, z, s) => {
  const ax = abs(x) / s, dz = z / s;
  if (dz > 0.16) return 1 - hypot(ax - 0.46, dz - 0.16) / 0.56;
  const w = 1.02 * max(0, (dz + 1.24) / 1.4) ** 0.78;
  return w <= 0 ? -1 : min(1 - ax / w, (dz + 1.24) * 1.2);
};

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-34, 34], [-26, 33], [-13, 54]);
    // The skull of it: broad plates laid back from the brow, and a ridge over the middle.
    dome(f, 0, 14.6, 28.6, 13.4, 14.2, 14.8, (p) => {
      if (p.z < 1.1) return bright;
      const a = abs(p.u) + p.z * 0.24, n = Math.floor(a / 7.2), v = wrapT(a, 7.2);
      return v < 0.8 ? pit : v < 2 ? sheen : plate(n % 2 ? 1.2 : 1);
    }, { core: B.lo });
    f.tube([[0, -13.6, 17], [0, -9, 26], [0, 0.4, 29.4], [0, 10, 25.6], [0, 14.8, 14], [0, 15, 2]], 1.25, (t, q, x) => (abs(x) < 0.5 ? keen : dim));
    // Two tall ears laid back and out, open to the front: broad at the root, hooked at the tip, ribbed inside.
    const wide = prof([0, 6.4], [0.2, 9.8], [0.5, 7], [0.8, 3.2], [1, 0.9]);
    for (const k of [-1, 1]) {
      f.fill(k > 0 ? 0 : -33, -13, 11, k > 0 ? 33 : 0, 32, 50, (x, y, z) => {
        const t = (z - 11) / 38;
        if (t < 0 || t > 1) return null;
        const mx = k * x - 9.4 - 13.6 * t ** 1.5, my = y + 1.6 - 17 * t ** 1.25, w = wide(t);
        const u = mx * 0.84 + my * 0.54, q = u / w, e = w - abs(u);
        if (e < 0) return null;
        const s = -mx * 0.54 + my * 0.84 - 5 * (1 - t * 0.7) * (0.62 - q * q);
        if (abs(s) > 1.2) return null;
        if (e < 1.1) return e < 0.6 ? keen : bright;
        const bone = abs(wrapT(q * 2.2 + 0.5, 1) - 0.5) * w < 1.1;
        if (s < 0) return e < 1.8 || bone ? B.lo : abs(q) < 0.72 && t < 0.82 ? tone(abs(q) < 0.24 ? C.velvetMid : C.velvet, step(1.02 - t * 0.36)) : C.velvetLo;
        return e < 1.8 ? pit : abs(u) < 0.75 ? dim : plate(u > 0 ? 1.2 : 1);
      });
      f.tube([[k * 22.4, 14.8, 47.4], [k * 24.6, 16.6, 50.4], [k * 27.6, 18.4, 52.4]], [1.4, 0.3], talon);
    }
    // The face: a keel to the chin, and the slit he looks out of, drawn up at the ends.
    const keel = prof([-5, 2.4], [1, 6], [6, 5.4], [10, 3.8], [14, 1.6], [18, 0.6]);
    f.fill(-15, -24, -6, 15, 2, 18, (x, y, z) => {
      const ax = abs(x), w = 14.3 - max(0, 5 - z) * 0.42, chin = -5 + ax * 0.52;
      if (ax > w || y > 1.4 || z < chin) return null;
      const d = y + 14.7 * Math.sqrt(1 - (ax / w) ** 2.5) + max(0, 1 - ax / 9.4) ** 1.1 * keel(z);
      if (d < 0) return null;
      if (d > 2.6) return undefined;
      const mid = 8.8 + ax * 0.46, h = 1.05 * max(0, 1 - (ax / 12.6) ** 2), s = abs(z - mid);
      if (ax > 0.9 && s < h) return d < 1.2 ? 0 : glass(1 - ax * 0.055);
      if (ax < 13 && s < h + 0.8) return bright;
      if (ax < 13 && s < h + 1.6) return pit;
      if (z - chin < 1.1) return bright;
      if (ax < 0.75) return keen;
      // He need not breathe; the slits are for the look of it, fanned like the ribs of a wing.
      if (z < mid - 3 && ax > 3.4 && ax < 11.4 && wrapT(z - ax * 0.5 + 1, 3.3) < 0.85) return d < 1 ? 0 : B.lo;
      return ax < 3 ? sheen : plate(z > mid ? 1.2 : 1);
    });
    // A fang from each cheek, past the chin.
    for (const k of [-1, 1]) {
      f.tube([[k * 11.8, -8.6, 6.4], [k * 12, -14, 2.4], [k * 10.2, -17.6, -3.2], [k * 7.8, -18, -9.6]], prof([0, 1.9], [0.35, 2], [0.8, 1.1], [1, 0.3]), (t, q, x, y, z, side) => (t < 0.14 ? low : t > 0.8 || side * k > 0 ? keen : bright));
      f.orb(k * 12, -9.4, 6, 2.6, 2.8, 2.6, (dx, dy, dz) => (dz > 0 ? bright : dim));
    }
    // The crown: briar in silver, thorns standing up out of it, one red drop on the brow.
    const loop = [];
    for (let i = 0; i <= 26; i++) { const a = (i / 26) * PI * 2; loop.push([sin(a) * 14.7, -cos(a) * 15.6 + 0.2, 17 + cos(a) * 1.2 + sin(a * 6.5) * 0.5]); }
    vine(f, loop, 1.15, { every: 5.4, thorn: 2.2 });
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.4, tall = [13, 10.4, 8.8, 7][abs(i)], [x, y] = [sin(a), -cos(a)];
      f.tube([[x * 14.6, y * 15.2, 17.6], [x * 16, y * 16.4, 17.6 + tall * 0.55], [x * 15.6, y * 15.6, 18 + tall]], [1.7, 0.3], talon);
    }
    f.orb(0, -16.6, 17, 1.8, 1.7, 2.5, (dx, dy, dz) => glass(dx < 0 && dz > 0 ? 0.95 : 0.55 - dz * 0.2));
    // The gorget it locks to.
    trunk(f, -6, 1, (z) => 12.4 - z * 0.3, (z) => 13.6 - z * 0.3, (z) => 13.4 - z * 0.3, (p) => laps(p.z + 6, 3.4), { core: B.lo, inner: 3 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 32, [-27, 26], [-28, 76]);
    const A = prof([0, 16.6], [8, 15.4], [25, 18.6], [34, 18], [38, 13]), F = prof([0, 15], [8, 14.2], [15, 15.8], [26, 19.4], [33, 17.4], [38, 12]);
    // Two wings folded over the breast: ribs from each shoulder, a scallop hung between every two of them.
    const S = [16.4, 36.4], E = [[1.2, 12], [8.8, 8.8], [16.6, 12.6]];
    const rib = ([x, z], t) => [lerp(S[0], x, t) - sin(PI * t) * 1.4, lerp(S[1], z, t) + sin(PI * t) * 1.6];
    const lines = E.map((e) => { const p = [0, 0.33, 0.66, 1].map((t) => rib(e, t)); return (x, z) => min(...[0, 1, 2].map((i) => bar(...p[i], ...p[i + 1], 0.1)(x, z))); });
    const hem = (ax) => { for (let i = 1; i < E.length; i++) if (ax <= E[i][0]) { const v = max(0, (ax - E[i - 1][0]) / (E[i][0] - E[i - 1][0])); return lerp(E[i - 1][1], E[i][1], v) + 3.4 * sin(PI * v); } return E[E.length - 1][1]; };
    const field = (ax, z) => { const a = atan2(S[1] - z, S[0] - ax); let n = 0; for (const [x, y] of E) if (a > atan2(S[1] - y, S[0] - x)) n++; return n; };
    trunk(f, 0, 38, A, F, prof([0, 15], [9, 13.8], [26, 15], [38, 11.6]), (p) => {
      const ax = abs(p.x), u = abs(p.u), z = p.z;
      if (z < 7.6) return z < 1 || z > 6.6 ? bright : wrapT(p.u + 1, 6.2) < 2 ? dim : B.lo;
      if (u > 16.8 && u < 21.4) return u < 17.5 || u > 20.7 ? bright : wrapT(z, 3.2) < 1 ? pit : sheen;
      const neck = 35.6 - max(0, 9 - ax) * 0.3;
      if (z > neck) return z > neck + 1.2 ? velvet(p.u, 0.2) : bright;
      if (z < hem(ax)) return wrapT(z + 1, 3.4) < 0.8 ? sheen : B.lo;
      if (z < hem(ax) + 1.1) return keen;
      if (ax < 1.3) return ax < 0.5 ? pit : bright;
      const q = min(...lines.map((l) => l(ax, z)));
      if (q < 0.7 && !p.front) return dim;
      return q < 1.7 || z < hem(ax) + 1.8 ? pit : q < 2.9 ? sheen : plate(field(ax, z) % 2 ? 1.3 : 1);
    }, { core: B.lo });
    const front = (ax, z) => -F(z) * (1 - min(0.97, ax / A(z)) ** 2.6) ** (1 / 2.6);
    for (const k of [-1, 1]) {
      for (const e of E) {
        const pts = [0.04, 0.3, 0.55, 0.8, 1].map((t) => { const [x, z] = rib(e, t); return [x * k, front(x, z) - 0.2, z]; });
        f.tube(pts, [1.35, 0.85], (t, q, x, y, z, side) => (side * k > 0 ? bright : dim));
        const [x, y, z] = pts[4];
        f.tube([[x, y, z], [x * 0.98, y - 1.2, z - 2], [x * 0.94, y - 0.6, z - 4.4]], [1.05, 0.28], talon);
      }
    }
    // The heart, in the middle where they meet; four claws hold it in.
    f.fill(-10, -26, 13, 10, -15, 35, (x, y, z) => {
      const h = heartAt(x, z - 25.4, 6.4), r = heartAt(x, z - 25.2, 8);
      if (h > 0) {
        const out = -19.8 - 4.2 * Math.sqrt(h);
        return y < out ? null : y > -17 ? undefined : glass(abs(x) < 0.55 ? 0.95 : step(0.26 + h * 0.5 + (x < 0 ? 0.16 : 0) + (z > 26 ? 0.1 : 0), 0.08));
      }
      return r > 0 && y > -20.8 && y < -15 ? (h > -0.16 ? pit : y < -20 ? keen : bright) : null;
    });
    for (const k of [-1, 1]) {
      f.tube([[k * 8, -19.6, 30.6], [k * 6.6, -23.4, 29.8], [k * 4, -24.6, 27.8]], [1.4, 0.3], talon);
      f.tube([[k * 6, -19.6, 19.4], [k * 4.4, -23, 20.4], [k * 2.2, -23.8, 22.4]], [1.3, 0.3], talon);
    }
    // The belt: his bat, with its wings out, for a buckle; and pointed lames hung from it.
    trunk(f, -9.4, 1.4, (z) => 16.8 - z * 0.24, (z) => 15.2 - z * 0.26, (z) => 15.2 - z * 0.2, (p) => {
      const foot = -9.2 + abs(wrapT(p.u + 3.4, 6.8) - 3.4) * 1.5;
      return p.z < foot ? null : p.z > -0.4 ? pit : edged(p.z - foot, wrapT(p.u + 3.4, 13.6) < 6.8 ? 1.2 : 0.95);
    }, { inner: 1.9 });
    bat(f, 0, -16.2, 3.4, 9.4, { thick: 1.3, hi: keen & 0xffffff, mid: C.silverMid });
    // The collar: a band round the back of the neck, and out of it a wing on either side of the head.
    f.fill(-19, -7, 32, 19, 20.6, 45, (x, y, z) => {
      const r = hypot(x / 1.02, y - 1.6), R = 13.4 + (z - 32) * 0.42, top = 44 - max(0, 4 - y) * 0.7;
      if (y < -6 || z > top || abs(r - R) > 1.1) return null;
      return z > top - 1.1 ? bright : r < R ? velvet(atan2(x, y) * 15, 0.3) : z > top - 1.9 ? pit : plate(1);
    });
    const at = (x, z) => 19.4 - ease(13, 27, abs(x)) * 9.4 + (z - 40) * 0.07;
    for (const k of [-1, 1]) wing(f, ...across(k, [[7.6, 36], [9.6, 51]]), across(k, [[13.6, 73], [23.6, 62.4], [26, 47.4]]), { heel: [k * 14, 35], at, front: lining, back: hide, claw: 5, thumb: 0, bone: 1.35 });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 18, [6, 24], [-30, 40]);
    // Crimson velvet, from the belt to the knee; and his bat between the shoulders, asleep.
    f.fill(-15, 9, -29, 15, 23, 2, (x, y, z) => {
      const t = max(0, -z / 28), c = 17.6 + t * 2.4 - (x / 14) ** 2 * 3 + sin(x * 0.9) * (0.3 + t * 0.7), foot = -28 + abs(sin(x * 0.336)) * 5;
      if (abs(x) > 11 + t * 3 || z < foot || abs(y - c) > 0.95) return null;
      return z < foot + 1 ? bright : z < foot + 1.9 ? C.clothLo : velvet(x, t * 0.8, 1.04, 0.9);
    });
    sleeper(f, 0, 16.4, 22, 1);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-14, 40], [-19, 24], [-18, 42]);
    // Velvet to the elbow; three lames cut like the hem of a wing; and the wing itself, half open.
    f.lathe(-17, -5, prof([-17, 9.8], [-11, 12.4], [-5, 12]), (z, a, q, x) => (x < -9 ? null : z < -15.8 ? bright : velvet(a * 11, 0.3, 0.95, 1.4)), { cx: 1, cy: 1 });
    for (const [z0, z1, r0, r1, k] of [[-11, -3.6, 14.4, 13.2, 0.95], [-5.4, 1.8, 15.2, 14.2, 1.1], [0, 7.4, 15.6, 15, 1.2]]) {
      f.lathe(z0, z1, prof([z0, r0], [z1, r1]), (z, a, q, x) => {
        const foot = z0 + abs(sin(a * 2.5 + 0.4)) * 2.6;
        return x < -8 || z < foot || q < 0.8 ? null : edged(z - foot, k);
      }, { cx: 1, cy: 1 });
    }
    f.orb(1.4, 1, 6, 15.6, 14.8, 11, (dx, dy, dz, x, y, z) => {
      if (z < 6 || x < -9) return null;
      const a = wrapT(atan2(dy, dx) * 10, 7.85), r = hypot(dx, dy);
      return r > 0.3 && a < 0.7 ? pit : r > 0.3 && a < 1.8 ? sheen : plate(1.1);
    }, 2.2);
    wing(f, [-4, 9], [3.4, 20], [[11, 35.4], [24, 30], [32, 18.6], [30.4, 5.4]], { heel: [13, 2.6], at: (x) => 0.4 + max(0, x + 1) ** 1.5 * 0.05, claw: 6, thumb: 5.4, bone: 1.6 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-14, 20], [-14, 20], [-17, 12]);
    // A vambrace that opens at the wrist like the mouth of a sleeve, in points.
    f.lathe(-16, 0, prof([-16, 12.6], [-13, 11.2], [-9, 10.1], [-2, 10.5], [0, 10]), (z, a, q) => {
      const foot = -15.8 + abs(sin(a * 3)) * 2.2;
      if (q < 0.78 || z < foot) return null;
      if (z > -1.1) return bright;
      return z < foot + 3 ? edged(z - foot, 1.1) : wrapT(a * 9, 9.42) < 0.8 ? pit : wrapT(a * 9, 9.42) < 2 ? sheen : plate(1);
    }, { cy: 1 });
    f.orb(0.6, 3.4, 1, 9.6, 8.8, 6.6, (dx, dy, dz) => (abs(dz) > 0.84 ? bright : abs(dz) > 0.72 ? pit : plate(dz > 0 ? 1.2 : 1)), 2.3);
    // Three thorns down the outside, the longest at the elbow.
    for (const [z, l] of [[1.4, 9], [-4.4, 6.6], [-9.4, 4.8]]) f.tube([[8.2, 2.4, z], [9.4 + l * 0.4, 3.4, z + 1.2], [9.4 + l * 0.8, 5.4, z + 2 + l * 0.42]], [1.9, 0.3], talon);
    f.tube([[0.6, 10.6, 1], [0.6, 15, 2.6], [0.6, 18.4, 6.4]], [2.2, 0.3], talon);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-11, 13], [-17, 4]);
    // Black lames down every finger, and a talon past the end of it.
    fingers(f, (t, i, e) => { const j = wrapT(t * 5 + (i & 1) * 0.3, 1); return abs(t - 0.36) < 0.05 && e < 0.62 ? bright : t > 0.88 ? dim : j < 0.16 ? pit : j > 0.84 ? sheen : plate(1 + (i & 1) * 0.2); });
    for (let i = 0; i < 4; i++) { const y = -5.2 + i * 4.3; f.tube([[-8.4, y, -9.4], [-10.8, y, -5.6], [-10, y, -0.8]], [1.9, 0.3], talon); f.tube([[9.6, y, -6.6], [12.4, y, -7.6]], [1.5, 0.35], talon, { curve: false }); }
    f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.6], [0.6, 8.4]), (z, a, q, x) => (x < 1.4 ? null : z > -0.6 ? bright : laps(z + 8, 3.7)), { cy: 1 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-14, 19], [-19, 17], [-31, 4]);
    // The split skirt: velvet round the outside of the leg, open within.
    f.fill(-13, -16, -31, 17, 17, 0, (x, y, z) => {
      const t = -z / 29, a = atan2(y - 0.8, x - 1.4), r = hypot(x - 1.4, y - 0.8), foot = -30 + abs(sin(a * 2.6 + 0.5)) * 4.4;
      if (a > 1.95 || a < -2.25 || z < foot) return null;
      const R = 11.2 + t * 3 + sin(a * 9.4 + t) * (0.3 + t * 0.6);
      if (abs(r - R) > 0.95) return null;
      return z < foot + 1.1 ? bright : z < foot + 2 ? C.clothLo : a > 1.84 || a < -2.14 ? C.clothLo : velvet(a * 9.9, t * 0.8, 1.04, 0.95);
    });
    // Two tassets over it, black, drawn to a point: one in front and one outside.
    const tasset = (u, z, w, deep) => { const foot = -deep + abs(u) * 1.35 - max(0, abs(u) - w * 0.62) * 0.5; return abs(u) > w ? -1 : min(w - abs(u), (z - foot) * 0.6); };
    f.fill(-9, -18, -22, 12, 2, 2, (x, y, z) => {
      const u = x - 1.2, d = tasset(u, z, 9, 21), c = -13.2 + (u / 10) ** 2 * 4.6 + z * 0.05;
      if (d < 0 || abs(y - c) > 1.05) return null;
      return z > 0.6 ? pit : abs(u) < 0.7 ? bright : abs(abs(u) - 4 - z * 0.09) < 0.6 && z > -13 ? dim : edged(d, u > 0 ? 1.2 : 1);
    });
    f.fill(9, -9, -18, 18, 11, 2, (x, y, z) => {
      const u = y - 1, d = tasset(u, z, 8.4, 17), c = 14 - (u / 9) ** 2 * 3.4 - z * 0.05;
      if (d < 0 || abs(x - c) > 1.05) return null;
      return z > 0.6 ? pit : abs(u) < 0.7 ? bright : edged(d, u < 0 ? 1.2 : 1);
    });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 18], [-21, 14], [-24, 14]);
    // The greave: a keel down the shin with thorns on it.
    f.lathe(-23, -4, prof([-23, 9.2], [-13, 10.8], [-4, 9.4]), (z, a, q, x, y) => (z < -21.9 ? bright : abs(x - 1) < 0.8 && y < 0 ? keen : abs(x - 1) < 1.6 && y < 0 ? pit : y > 1.6 && y < 2.6 ? pit : y > 2.6 ? laps(z + 23, 5.6) : plate(x < 1 ? 1 : 1.2)), { cx: 1, cy: 0.6 });
    for (const [z, l] of [[-9, 5], [-14.4, 4], [-19.4, 3]]) f.tube([[1, -9.4, z], [1, -11 - l * 0.5, z + 0.6], [1, -10.6 - l, z + 1.6 + l * 0.3]], [1.6, 0.3], talon);
    // A bat for the knee, over a plain black cop.
    f.orb(1, -5, 0.6, 9.2, 8.2, 8.2, (dx, dy, dz) => (abs(dz) > 0.84 ? bright : abs(dz) > 0.74 ? pit : plate(1)), 2.3);
    bat(f, 1, -14, 0.4, 12.4, { thick: 1, hi: 0xf0f4ff, mid: C.silverMid });
    f.orb(1, -12.6, 0.4, 3.4, 2.4, 5, dim);
    for (const z of [7.4, -6.6]) f.lathe(z - 1.2, z + 1.2, 9.9, (q, a, k, x, y) => (y > 7 ? null : q > z + 0.2 ? bright : pit), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 20], [-34, 18], [-9, 12]);
    f.fill(-9, -23, -8.2, 11, 12, 3, (x, y, z) => {
      const u = x - 1, w = y > -8 ? 9.4 : 9.4 * max(0, 1 - ((-8 - y) / 15) ** 1.6), h = y < -5 ? 1.8 + (y + 5) * 0.4 : 2.4;
      if (abs(u) > w || z > h || (y > 5 && ((y - 5) / 6.4) ** 2 + (u / 9.6) ** 2 > 1)) return null;
      if (z < -7) return B.lo;
      if (z < -5.9) return bright;
      return y > -2 && z > h - 1.2 ? bright : abs(u) < 0.7 && y < -2 ? dim : laps(-y + 30, 4.6, 1.05);
    });
    // The toe: one long talon.
    f.tube([[1, -16, -4], [1, -22, -2.4], [1, -28.4, -3.6], [1, -32.6, -7.4]], prof([0, 3.4], [0.4, 2.6], [1, 0.35]), (t, q, x, y, z, side) => (t < 0.12 ? low : side > 0 || t > 0.7 ? keen : bright));
    // And a wing at the ankle, laid back.
    const s = { ...f, fill: (x0, y0, z0, x1, y1, z1, fn) => f.fill(y0, x0, z0, y1, x1, z1, (x, y, z) => fn(y, x, z)), orb: (x, y, z, rx, ry, rz, p) => f.orb(y, x, z, ry, rx, rz, typeof p === 'function' ? (a, b, c) => p(b, a, c) : p), tube: (pts, r, p, o) => f.tube(pts.map(([x, y, z]) => [y, x, z]), r, p, o) };
    wing(s, [-3.4, -1.6], [0.6, 4], [[7, 10.4], [12.6, 6.4], [14, 0.4]], { heel: [4, -4], at: (y) => 11 + y * 0.12, thick: 0.85, bone: 0.95, claw: 2.6, thumb: 0, front: hide, back: hide });
    ring(f, 2, 10.8, C.silverHi, { w: 1.2, cx: 1, cy: 0.8 });
    return stand(f);
  }]],
};

/* ------------------------------ what he fights with ------------------------------ */

const weapons = {
  // Sangrave: a black blade with a heart of glass all the way up it, a thorn on the ricasso for every lord there has
  // been, and one place left.
  sangravegreatsword() {
    const f = forge({ K: 1.85, x: 34, y: 9, z: [-40, 134] });
    const F = { from: 0.004, to: 0.92, w: 2 };
    const half = prof([0, 5], [0.08, 6.4], [0.17, 9], [0.4, 7.4], [0.72, 6.4], [0.88, 5.2], [1, 0]);
    // The glass is full as far as the last man it met; above that it is only dark.
    const heart = (a, g) => { const full = a < 60 + sin(g * 5) * 1.2; return glass(full ? step(0.92 - g * 0.6 + sin(a * 0.42) * 0.1, 0.1) : 0.3 - g * 0.24); };
    f.blade({ path: [[0, 33], [0, 131]], curve: false, l: half, r: half, h: 2.2, bevel: 4, hollow: groove(F, 0.7) }, steel({ lo: 0x5e0814, base: B.base, hi: C.silver, edge: 0xffffff }, {
      bevel: 1.25,
      fuller: { ...F, col: (p, g) => (g < 0.84 ? heart(p.a, g) : bright) },
      coat: (p) => (p.d > 1.25 && p.d < 1.9 ? pit : p.d >= 1.9 && p.d < 3.2 && abs(p.s) > 2.8 ? gloss : null),
    }));
    // The ricasso, silver down both sides, and the thorns.
    f.fill(-5.4, -3, 8, 5.4, 3, 41, (x, y, z) => {
      const ax = abs(x), d = 5 - ax, h = 2.5 * min(1, 0.4 + d / 3);
      if (d < 0 || abs(y) > (ax < 2 ? 1.8 : h)) return null;
      return ax < 1.68 ? heart(z - 33, ax / 2) : ax < 2.7 ? bright : d < 1 ? keen : d < 1.7 ? pit : plate(1.1);
    });
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) {
      const z = 19.4 + i * 4.3, l = 8.4 - i * 0.9;
      f.block(k * 5, 0, z, 1.6, 2.4, 1.9, (x, y, q, e) => (e < 0.6 ? keen : dim), 0.8);
      // The one that is empty.
      if (k > 0 && i === 4) { f.fill(5.2, -1, z - 0.9, 7, 1, z + 0.9, () => 0); continue; }
      f.tube([[k * 5.4, 0, z], [k * (6 + l * 0.6), 0, z + 0.8], [k * (5.6 + l), 0, z + 2.4 + l * 0.42]], [1.75, 0.34], talon);
    }
    // The guard: a bat with its wings out, the heart of it glass on either face. All of it stands clear of the fist.
    for (const k of [-1, 1]) wing(f, ...across(k, [[3, 12], [11, 17.8]]), across(k, [[27.6, 20.4], [29, 9], [21.4, 1], [12.4, -1.6]]), { heel: [k * 2.6, 6.2], thick: 1, bone: 1.5, claw: 4.4, thumb: 5, sag: 0.3, front: (q) => (q < 1.6 ? low : met(C.silver)), back: (q) => (q < 1.6 ? low : met(C.silver)) });
    f.orb(0, 0, 11.2, 6.6, 4.4, 6.6, (dx, dy, dz) => (dz > 0.5 ? bright : dim));
    for (const s of [-1, 1]) {
      f.fill(-5.4, s > 0 ? 2 : -6.6, 4.4, 5.4, s > 0 ? 6.6 : -2, 17.6, (x, y, z) => {
        const h = heartAt(x, z - 11.4, 3.9), r = heartAt(x, z - 11.3, 5);
        if (h > 0) return abs(y) > 4.2 + 2 * Math.sqrt(h) ? null : glass(0.4 + h * 0.4 + (x < 0 ? 0.16 : 0));
        return r > 0 && abs(y) < 4.9 ? keen : null;
      });
    }
    f.lathe(-28, 6, (z) => 2.05 + sin(min(1, (z + 28) / 28) * PI) * 0.35, (z, a) => (wrapT(z + a * 0.6, 4.2) < 0.7 ? bright : wraps.wind(C.cloth, C.clothLo, 2.1, 0.24)(z, a)));
    for (const z of [-27.4, -14, 3.2]) ring(f, z, 2.2, C.silverHi, { w: 1.1 });
    // The pommel: four claws shut on a drop.
    f.orb(0, 0, -33, 3.2, 3.2, 3.8, (dx, dy, dz) => glass(0.62 + dz * 0.3 - (dx > 0 ? 0.14 : 0)));
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, [c, s] = [cos(a), sin(a)]; f.tube([[c * 1.6, s * 1.6, -28.4], [c * 4, s * 4, -31.6], [c * 3.6, s * 3.6, -35.6], [c * 0.9, s * 0.9, -38.4]], [1.3, 0.4], talon); }
    return f.done({ whole: true });
  },

  // The Red Chalice: black thorn, a claw of silver at the top of it, the cup in the claw, and what is in the cup.
  sangravestaff() {
    const f = forge({ K: 1.75, x: 18, y: 18, z: [-52, 126] });
    const bark = (t, q, x, y, z, side) => tone(side > 0 ? C.briarHi : C.briar, step(0.9 + wrapT(z * 0.13 + x * 0.2, 1) * 0.2, 0.1));
    f.tube([[0, 0, -49], [1.4, 0.6, -34], [-0.8, -0.4, -16], [0, 0, -4], [0, 0, 8], [1.2, -0.6, 24], [-1.2, 0.6, 42], [0.6, 0, 60], [0, 0, 72]], prof([0, 1.4], [0.3, 2.1], [0.8, 2.3], [1, 3]), bark);
    const coil = [];
    for (let i = 0; i <= 34; i++) { const a = i * 0.62; coil.push([cos(a) * 3.4, sin(a) * 3.4, 12 + i * 1.72]); }
    vine(f, coil, 1.05, { every: 6.4, thorn: 4, metal: false, lo: C.briar, mid: C.briarHi, hi: 0xa8909a });
    vine(f, [[0, 0, -47], [2.4, 1, -34], [-2, -1.4, -20], [1.6, 1, -10]], 0.9, { every: 7, thorn: 3.4, metal: false, lo: C.briar, mid: C.briarHi, hi: 0xa8909a, seed: 3 });
    f.lathe(-9, 10, 2.5, wraps.wind(C.velvetMid, C.velvetLo, 2.6, 0.22));
    for (const z of [-9, 10, 70]) ring(f, z, 2.6, C.silverHi, { w: 1.3 });
    f.tube([[0, 0, -48], [0, 0, -51.6]], [2, 0.4], talon, { curve: false });
    // Four talons, up round the cup.
    f.orb(0, 0, 73.4, 4.8, 4.8, 4, (dx, dy, dz) => (dz > 0.2 ? bright : dim));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4, [c, s] = [cos(a), sin(a)];
      f.tube([[c * 2.6, s * 2.6, 73], [c * 9.6, s * 9.6, 75.6], [c * 13.4, s * 13.4, 82.4], [c * 13, s * 13, 90], [c * 10.6, s * 10.6, 94.6]], prof([0, 2.1], [0.5, 1.9], [0.8, 1.3], [1, 0.4]), (t, q, x, y, z, side) => (t > 0.66 ? keen : side > 0 ? bright : dim));
    }
    // The cup: a foot, a knop, a deep bowl chased with a wing on each side, brim full.
    f.lathe(75, 105, prof([75, 5.4], [77, 4.6], [79, 2.4], [81, 3.4], [83, 2.4], [87, 8], [94, 11.4], [105, 12.4]), (z, a, q) => {
      if (z > 92 && q < 0.86) return z > 103.4 ? glass(0.5 + (q < 0.5 ? 0.2 : 0)) : C.bloodDeep;
      if (z > 103.8) return keen;
      if (z > 100) return z > 103 ? pit : wrapT(a * 2.546, 1) < 0.3 ? glass(0.55) : dim;
      if (z > 99.2 || abs(z - 81) < 0.8) return keen;
      return z > 85 ? (abs(wrapT(a * 1.273 + sin((z - 85) * 0.35) * 0.2, 1) - 0.5) < 0.08 ? bright : met(C.silver)) : z > 79 ? dim : bright;
    });
    flame(f, 0, 0, 102, 22, 8.4, [0xa60e24, 0xff3a40, 0xffc4b4], { lean: 1.6, seed: 5 });
    return f.done({ whole: true });
  },
};

/* ------------------------------ the shield, the mantle, the ring ------------------------------ */

/** The same sheet with its z turned over: the top of a shield is toward -z. */
const flip = (f) => ({
  ...f,
  fill: (x0, y0, z0, x1, y1, z1, fn) => f.fill(x0, y0, -z1, x1, y1, -z0, (x, y, z) => fn(x, y, -z)),
  orb: (x, y, z, rx, ry, rz, p, pow) => f.orb(x, y, -z, rx, ry, rz, typeof p === 'function' ? (a, b, c) => p(a, b, -c) : p, pow),
  tube: (pts, r, p, o) => f.tube(pts.map(([x, y, z]) => [x, y, -z]), r, typeof p === 'function' ? (t, q, x, y, z, s) => p(t, q, x, y, -z, -s) : p, o),
});

/** The Closed Door: the castle's own gate, shut. A leaf to each side, barred; his bat over the pair of them; a keyhole. */
function sangraveshield() {
  const f = flip(forge({ K: 1.95, x: 25, y: [-1, 15], z: [-44, 42] }));
  // In from the rim: a pointed arch on straight posts, and a foot that comes to a low point.
  const inset = (x, z) => { const ax = abs(x); return min(19.6 - ax, z + 40 - ax * 0.42, z > 13 ? 27.6 - hypot(ax + 8, z - 13) : 99); };
  const rise = (x, d) => 2.4 + 4.6 * Math.sqrt(max(0, 1 - (x / 25) ** 2)) * min(1, d / 7);
  f.fill(-20, 0, -41, 20, 11, 41, (x, y, z) => {
    const ax = abs(x), d = inset(x, z);
    if (d < 0) return null;
    const post = d < 3.6, barred = [19, -8.4, -27].find((b) => abs(z - b) < 2);
    const cut = !post && ax < 0.8, plank = !post && wrapT(ax - 1.7, 5.3) < 0.7;
    const h = rise(x, d) + (post ? 1.7 : barred !== undefined && ax > 1.6 ? 0.9 : cut ? -1.8 : plank ? -0.7 : 0);
    if (y > h) return null;
    if (h - y > 1.4) return low;
    if (cut) return glass(0.3);
    if (post) return d < 0.7 ? keen : d < 1.2 ? bright : d < 1.8 ? pit : d > 3 ? bright : wrapT(z + 40, 7) < 0.8 ? pit : sheen;
    if (ax < 1.7) return bright;
    if (barred !== undefined) { const e = 2 - abs(z - barred); return e < 0.6 ? pit : wrapT(ax - 4.4, 5.3) < 1.4 && e > 1.1 ? keen : e < 1.1 ? bright : dim; }
    return plank ? pit : plate(Math.floor((ax - 1.7) / 5.3) % 2 ? 1.2 : 0.95);
  });
  // Thorns up the arch.
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const a = 0.28 + i * 0.3, x = 27 * cos(a) - 8, z = 13 + 27 * sin(a); f.tube([[k * x, 2.6, z], [k * (x + cos(a) * 3), 3, z + sin(a) * 3], [k * (x + cos(a) * 4.4), 3, z + sin(a) * 4.4 + 2]], [1.5, 0.32], talon); }
  // The bat: a wing to a leaf, and the face of it over the crack, an eye on either side.
  const over = (x, z) => rise(x, inset(x, z)) + 1.5;
  for (const k of [-1, 1]) {
    wing(f, ...across(k, [[4, 3], [8, 13]]), across(k, [[15.6, 14.6], [16, 4.4], [12.4, -3.4], [6, -6.6]]), { heel: [k * 2.4, -4], at: over, thick: 1.2, bone: 1.15, claw: 0, thumb: 3.6, front: (q) => (q < 1.3 ? low : dim), back: (q) => (q < 1.3 ? low : dim), rim: keen });
    f.tube([[k * 3.4, 8.6, 9], [k * 5.2, 9, 14], [k * 6.4, 8, 20]], [2.4, 0.4], (t, q, x) => (t > 0.5 || abs(x) > 4.8 ? keen : dim));
  }
  f.orb(0, 7.4, 6.6, 6.2, 4.4, 6.4, (dx, dy, dz) => (abs(dx) < 0.1 ? low : dz > 0.3 ? bright : dim));
  f.orb(0, 7, -2.6, 3.4, 3, 6, (dx, dy, dz) => (abs(dx) < 0.16 ? low : wrapT(dz * 4, 1) < 0.24 ? low : dim));
  for (const k of [-1, 1]) {
    f.orb(k * 2.9, 10.4, 7.4, 2.2, 1.7, 1.9, (dx, dy, dz) => glass(0.6 + dz * 0.3 - dx * k * 0.2));
    f.tube([[k * 1.4, 10.4, 2.8], [k * 1.3, 10.8, 1], [k * 1.1, 10.2, -1.2]], [0.8, 0.28], keen);
  }
  // The lock.
  f.fill(-5, 4, -25.6, 5, 11, -11.4, (x, y, z) => {
    const w = 4.6 - max(0, -18 - z) * 0.44, d = min(w - abs(x), z + 25.4, -11.6 - z), top = rise(x, 9) + 1.9;
    if (d < 0 || y > top) return null;
    const hole = hypot(x, z + 16.4) < 1.6 || (z < -16.4 && z > -21.6 && abs(x) < 0.7 + (-16.4 - z) * 0.14);
    if (hole) return y > top - 1.5 ? 0 : glass(0.75);
    return d < 0.8 ? keen : d < 1.4 ? low : bright;
  });
  return f.done({ whole: true });
}

/** The Mantle of the Long Winter: black without and red within, its hem cut like a wing's, and a collar in two points. */
function sangravecape() {
  const f = forge({ K: 1.5, x: 27, y: [-64, 31], z: [-21, 10] });
  drape(f, {
    top: 14, bot: 23, length: 63, folds: 0.58, deep: 1.7, curve: 3.8, flow: 5,
    len: (x, u) => 63 - 8.6 * abs(sin(u * PI * 2.5)) ** 0.8 - abs(u) * 3,
    paint: (p) => {
      if (p.edge < 0.8) return bright;
      if (p.edge < 1.6) return p.inner ? C.velvetLo : C.clothLo;
      if (p.inner) return p.fold > 0.62 ? C.velvetHi : p.fold < -0.55 ? C.velvetLo : p.t > 0.7 ? C.velvet : C.velvetMid;
      // Bones up it from every point of the hem, as in a wing.
      const off = abs(p.u - Math.round(p.u * 2.5) / 2.5) * (abs(p.u) > 0.02 ? p.x / p.u : 14);
      if (p.t > 0.36 && off < 0.5) return p.t > 0.62 ? dim : low;
      return black(p.x * 0.72, p.t, 1.02, 0.9);
    },
  });
  // The collar: up behind the head, forward at the sides.
  const stands = (x) => 11.6 + 15.6 * ease(1, 12.6, abs(x)) - ease(12.6, 17.4, abs(x)) * 20;
  f.fill(-18, -2, -14, 18, 28.4, 8, (x, y, z) => {
    const ax = abs(x), h = stands(x), c = -8.6 + ease(7, 19, ax) * 12 - y * 0.05, slope = (ease(7, 19, ax + 0.5) - ease(7, 19, ax - 0.5)) * 12;
    if (y > h || ax > 17.4 || abs(z - c) > hypot(1, slope)) return null;
    const e = min(h - y, 17.4 - ax);
    if (e < 1.1) return e < 0.6 ? keen : bright;
    return z > c ? (e < 1.9 ? C.velvetLo : tone(ax < 6 ? C.velvet : C.velvetMid, step(0.92 + y * 0.008))) : e < 1.9 ? C.clothLo : black(x * 0.8, 0.2, 1.04, 0.7);
  });
  // What holds it: a silver bat asleep, head down, its wings shut round it; and a chain to either shoulder.
  f.orb(0, -5.4, -10.4, 4.6, 7.6, 2.6, (dx, dy, dz, x) => (abs(x) < 0.6 ? low : abs(abs(x) - 2.6 + dy) < 0.5 ? keen : dim));
  f.orb(0, -13, -10.6, 2.6, 2.6, 2.4, (dx, dy) => (dy < 0 ? bright : dim));
  for (const k of [-1, 1]) {
    f.tube([[k * 1.4, -14.4, -10.8], [k * 2.4, -17.4, -11]], [1.1, 0.3], keen, { curve: false });
    f.orb(k * 1.1, -13.4, -12.6, 0.7, 0.7, 0.7, () => glass(0.7));
    f.tube([[k * 1.6, 1.4, -10.4], [k * 1.2, 4, -10.6]], [0.8, 0.6], dim, { curve: false });
    const links = [];
    for (let i = 0; i <= 8; i++) links.push([k * (3.4 + i * 1.5), -3.6 - sin((i / 8) * PI) * 3 + i * 0.5, -9.8 + i * 0.75]);
    links.forEach(([x, y, z], i) => f.orb(x, y, z, 1.15, 1.15, 1.15, i % 2 ? dim : bright));
    f.orb(k * 15.8, -0.4, -2.6, 2.6, 2.6, 2.2, (dx, dy, dz) => (hypot(dx, dy) < 0.4 ? glass(0.6) : dy > 0 ? bright : dim));
  }
  return f.done();
}

/** The Bargain: thorns outside and thorns within, and one drop that has not dried. */
const sangravering = () => finger((a, r, z) => {
  const v = wrapT(a * 2.546 + z * 0.13, 1);
  return v < 0.16 ? low : v > 0.72 ? bright : dim;
}, (f) => {
  for (let i = 0; i < 12; i++) {
    const a = 0.62 + (i / 11) * (PI * 2 - 1.24), [s, c] = [sin(a), cos(a)], z = i % 2 ? 1.6 : -1.6;
    f.tube([[s * 15, c * 15, z], [s * 18.4, c * 18.4, z * 1.2], [sin(a + 0.16) * 21.4, cos(a + 0.16) * 21.4, z]], [1.7, 0.3], talon);
    if (i % 2) f.tube([[s * 13, c * 13, 0], [sin(a + 0.1) * 9.6, cos(a + 0.1) * 9.6, 0]], [1.5, 0.3], talon, { curve: false });
  }
  // The drop, and the thorns that have grown up round it.
  f.fill(-9, 13, -9, 9, 40, 9, (x, y, z) => {
    const t = (y - 15) / 22, w = t < 0 ? 0 : t < 0.4 ? 7.6 * Math.sqrt(1 - ((0.4 - t) / 0.42) ** 2) : 7.6 * max(0, 1 - ((t - 0.4) / 0.6) ** 1.3);
    const q = hypot(x, z) / (w || 0.01);
    if (t < 0 || t > 1 || q > 1) return null;
    return glass(step(0.86 - q * 0.34 - (x > 0 ? 0.18 : 0) - abs(t - 0.45) * 0.5, 0.08));
  });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.4, [s, c] = [sin(a), cos(a) * 0.8]; f.tube([[s * 6, 13.4, c * 5], [s * 9.4, 18.4, c * 9.4], [s * 9, 25, c * 9], [s * 5.4, 30.4 + (i % 2) * 2, c * 5.4]], prof([0, 2], [0.6, 1.5], [1, 0.32]), talon); }
}, { K: 1.9, high: 40 });

const blackUnder = (x, y) => (y % 6 === 5 ? B.hi : y % 6 === 0 ? B.lo : B.base);
const redUnder = (x, y) => (y % 7 === 0 ? C.velvetLo : C.velvet);
const clothUnder = (x, y) => (y % 7 === 0 ? C.clothLo : C.cloth);
export const sangrave = {
  regalia: { sangraveset: suit },
  under: { sangraveset: { helm: blackUnder, body: clothUnder, arm: (x, y) => (y < 9 ? blackUnder(x, y) : redUnder(x, y)), legs: clothUnder, boots: blackUnder } },
  cover: { sangraveset: { skin: blackUnder, belt: (x, y, z, b) => (b ? C.silverHi : B.lo) } },
  weapons,
  shields: { sangraveset: sangraveshield },
  capes: { sangravecape },
  rings: { sangravering },
  trails: {
    sangravegreatsword: { b: [0, 0, 0.56], t: [0, 0, 1.96], col: C.blood, hot: 0xffd0c8 },
  },
};

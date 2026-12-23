/**
 * The trinkets of the two throne instances (src/data/throneGear.js): the Star of the Oath and the Signet of Dawnspire
 * from the Holy Juggernaut, the Heart of the Eclipse and the King's Black Band from the Shadow King. Their capes are
 * in src/entities/capes.js.
 *
 * Necklaces lie in the x-y plane with the pendant at the origin, as the others do (weaponsMagma.js); `worn` closes the
 * chain round the neck. Rings stand in the x-y plane, the finger along z, the bezel on top (ringModels.js, which hands
 * in its own canvas and voxel size).
 */
import { HOLY } from '../data/knights.js';
import { SHADE } from '../data/throneLords.js';
import { J, hash3, tube, vnoise } from './monsterKit.js';
import { AZURE } from './weaponsThrone.js';

const TAU = Math.PI * 2;
const gold = (x, y, z, s = 0) => (((Math.round(x) + Math.round(y) + Math.round(z)) & 3) === 0 ? J(HOLY.goldHi, x, y, z, 900 + s, 0.03) : J(HOLY.gold, x, y, z, 901 + s, 0.04));
const goldLo = (x, y, z, s = 0) => J(HOLY.goldLo, x, y, z, 902 + s, 0.05);
const marble = (x, y, z, s = 0) => J(HOLY.plate[Math.floor(hash3(Math.round(x) >> 1, Math.round(y) >> 1, Math.round(z) >> 1, 903 + s) * 3)], x, y, z, 904 + s, 0.03);
const iron = (x, y, z, s = 0) => J([0x2a2634, 0x1e1a28, 0x383246, 0x16121e][Math.floor(hash3(Math.round(x) >> 1, Math.round(y) >> 1, Math.round(z) >> 1, 905 + s) * 4)], x, y, z, 906 + s, 0.05);
const violet = (d) => (d < 0.3 ? 0xffffff : d < 0.6 ? SHADE.violetHi : d < 0.88 ? SHADE.violet : 0x6a2ad8);
const hot = (r) => {
  r.M.hot = true;
  return r;
};

/** The points of a chain hung round the pendant's top at (0, y0): closed close to the neck when worn, long when laid out. */
function chainPts(worn, y0) {
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const th = (i / 120) * TAU;
    pts.push(worn ? [22 * Math.sin(th), y0 + 4 * (1 - Math.cos(th)), -22 * (1 - Math.cos(th))] : [34 * Math.sin(th), y0 + 30 * (1 - Math.cos(th)), Math.sin(th * 2) * 0.5]);
  }
  return pts;
}

/** A tapering spike from `a` to `b` in the plane of the pendant, `flat` thick. */
function ray(c, a, b, w, flat, paint, glow = false) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  for (let k = 0; k <= len * 2; k++) {
    const t = k / (len * 2), r = w * (1 - t) + 0.3;
    for (let q = -r; q <= r; q += 0.5) for (let z = 0; z < Math.max(1, flat * (1 - Math.abs(q) / (r + 0.01)) * (1 - t * 0.6) + 0.6); z++) {
      const x = a[0] + ux * t * len - uy * q, y = a[1] + uy * t * len + ux * q;
      c.set(x, y, (a[2] || 0) + z, paint(t, q / r, x, y, z), glow);
      if (z) c.set(x, y, (a[2] || 0) - z + 1, paint(t, q / r, x, y, -z), glow);
    }
  }
}

/* ------------------------------ the Star of the Oath ------------------------------ */

export function oathStarVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // Eight points: four long ones of marble edged in gold, four short ones of gold between them.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 2;
    const long = k % 2 === 0;
    const L = !long ? 9.5 : k === 4 ? 17 : 13;
    ray(c, [Math.cos(a) * 3, Math.sin(a) * 3, 1], [Math.cos(a) * L, Math.sin(a) * L, 1], long ? 3.8 : 2.4, long ? 3 : 2,
      (t, q, x, y, z) => (!long ? gold(x, y, z, 1) : Math.abs(q) > 0.62 || t > 0.86 ? gold(x, y, z, 2) : Math.abs(q) < 0.16 && t < 0.7 ? J(AZURE.cloth[4], x, y, z, 907) : marble(x, y, z)));
  }
  // A ring of gold set with eight beads ties the points together.
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU;
    for (let r = 7; r <= 8.4; r += 0.7) for (let z = 0; z <= 2; z++) c.set(Math.cos(a) * r, Math.sin(a) * r, z, goldLo(i, r, z, 3));
  }
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    K.ball(c, Math.cos(a) * 7.8, Math.sin(a) * 7.8, 2.4, 1.2, (x, y, z, d) => (d < 0.6 ? HOLY.glowHi : HOLY.glow), true);
  }
  // The heart: blue glass, white where the light stands in it, in a collar of gold.
  K.ball(c, 0, 0, 2, 5, (x, y, z) => gold(x, y, z, 4));
  K.ball(c, 0, 0, 4, 3.9, (x, y, z, d) => (z > 6 && Math.hypot(x, y) < 2 ? 0xffffff : d > 0.9 ? AZURE.glassHi : AZURE.glass), true);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let r = 0; r < 4; r++) c.set(dx * r, dy * r, 7.6 - r * r * 0.12, 0xffffff, true);
  // The bail, a small crown of gold.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    for (const z of [0, 1, 2]) c.set(Math.cos(a) * 2.7, 15 + Math.sin(a) * 2.4, z, gold(i, 0, z, 5));
  }
  const pts = chainPts(worn, 17);
  tube(c, pts, worn ? 1.05 : 1.25, (t, d, x, y, z) => (Math.floor(t * 48) % 2 ? gold(x, y, z, 6) : goldLo(x, y, z, 7)));
  for (let k = 1; k < 12; k++) {
    const p = pts[Math.round((k / 12) * 120)];
    K.ball(c, p[0], p[1], p[2], k % 3 === 0 ? 2.1 : 1.6, (x, y, z, d) => (k % 3 === 0 ? (d < 0.6 ? AZURE.glassHi : AZURE.glass) : marble(x, y, z, 8)), k % 3 === 0);
  }
  return hot(c.done());
}

/* ------------------------------ the Heart of the Eclipse ------------------------------ */

export function eclipseHeartVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // The corona: a ring of violet fire, tongues of it licking out unevenly.
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * TAU;
    const out = 8.2 + 2.6 * vnoise(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9, 0, 920) + (i % 26 < 5 ? 2.2 * (1 - Math.abs((i % 26) - 2) / 3) : 0);
    for (let r = 6.8; r <= out; r += 0.5) for (const z of [1, 2]) c.set(Math.cos(a) * r, Math.sin(a) * r, z, violet((r - 6.4) / (out - 5.8)), true);
  }
  // The sphere: no shine in it, only the faintest violet at its lower edge.
  K.ball(c, 0, 0, 2, 6.6, (x, y, z, d) => (d > 0.93 && y < -3.4 ? 0x2a1848 : J(0x08060e, x, y, z, 921, 0.03)));
  // Five claws of black iron cage it from behind, their tips bent over the front.
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const u = (i / 26) * 2.5;
      const R = 9.6;
      pts.push([ca * Math.sin(u) * R, sa * Math.sin(u) * R, 2 - Math.cos(u) * (R - 0.6)]);
    }
    tube(c, pts, (t) => 1.9 - t * 1.2, (t, d, x, y, z) => (t > 0.86 ? 0xa89cc8 : t > 0.5 && d < 0.4 ? 0x5a5270 : iron(x, y, z, 1)));
    // A spine stands out from the knuckle of each.
    ray(c, [ca * 9.8, sa * 9.8, 1], [ca * (k === 0 ? 13 : 16), sa * (k === 0 ? 13 : 16), 1], 1.7, 2, (t, q, x, y, z) => (t > 0.65 ? 0x8a80a4 : iron(x, y, z, 2)));
  }
  // The bail, and a chain of spiked black links with a violet spark in every fourth.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    for (const z of [0, 1, 2]) c.set(Math.cos(a) * 2.8, 14.6 + Math.sin(a) * 2.5, z, iron(i, 0, z, 3));
  }
  const pts = chainPts(worn, 16.8);
  tube(c, pts, worn ? 1.1 : 1.3, (t, d, x, y, z) => (Math.floor(t * 46) % 2 ? J(0x5a5270, x, y, z, 922) : iron(x, y, z, 4)));
  for (let k = 1; k < 16; k++) {
    const p = pts[Math.round((k / 16) * 120)];
    if (k % 4 === 0) K.ball(c, p[0], p[1], p[2], 1.9, (x, y, z, d) => violet(d), true);
    else {
      const q = pts[Math.round((k / 16) * 120) - 2];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      const nx = (p[1] - q[1]) / l, ny = -(p[0] - q[0]) / l;
      for (let i = 0; i <= 4; i++) c.set(p[0] + nx * i * 0.8, p[1] + ny * i * 0.8, p[2], i > 2 ? 0xa89cc8 : iron(p[0], p[1], i, 5));
    }
  }
  return hot(c.done());
}

/* ------------------------------ the rings ------------------------------ */

/** A band in the x-y plane: `paint(j, k, a, x, y, z)` with j outward from the middle of the band and k along the finger. */
function ringBand(c, R, thick, wide, paint) {
  for (let s = 0; s < 300; s++) {
    const a = (s / 300) * TAU;
    for (let k = -wide; k <= wide; k++) for (let j = -thick; j <= thick; j++) {
      const x = Math.cos(a) * (R + j), y = Math.sin(a) * (R + j);
      const v = paint(j, k, a, x, y, k);
      if (v === null || v === undefined) continue;
      if (typeof v === 'object') c.set(x, y, k, v.c, true);
      else c.set(x, y, k, v);
    }
  }
}

/** The Signet of Dawnspire: a marble band rimmed in gold, the white castle standing on it for a stone. */
export function dawnspireSignetVoxels(canvas, size) {
  const c = canvas();
  const R = 16;
  ringBand(c, R, 3, 5, (j, k, a, x, y, z) => {
    if (Math.abs(k) === 5) return j > 2 || j < -2 ? null : gold(x, y, z, 10);
    if (j === 3 && k === 0) return { c: Math.floor(a * 20) % 4 ? HOLY.glow : HOLY.glowHi };
    if (j === 3 && Math.abs(k) >= 3) return gold(x, y, z, 11);
    if (j === 3 && Math.floor((a / TAU) * 24 + (k > 0 ? 0.5 : 0)) % 3 === 0) return HOLY.plateLo;
    return marble(x, y, z, 12);
  });
  // The rock it stands on: three steps of marble with a lip of gold.
  const top = R + 3;
  for (let h = 0; h < 3; h++) {
    const w = 9 - h;
    for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) c.set(x, top + h, z, h === 1 && Math.max(Math.abs(x), Math.abs(z)) === w ? gold(x, h, z, 13) : marble(x, h, z, 14));
  }
  const base = top + 3;
  // The curtain wall, crenellated, with a gate toward the wearer.
  for (let y = 0; y < 5; y++) for (let q = -6; q <= 6; q++) for (const s of [-1, 1]) {
    if (y === 4 && Math.abs(q) % 2 === 1) continue;
    const gate = s > 0 && Math.abs(q) <= 1 && y < 3;
    c.set(q, base + y, s * 6, gate ? AZURE.glass : y === 3 ? goldLo(q, y, s, 15) : marble(q, y, s, 15), gate);
    c.set(s * 6, base + y, q, y === 3 ? goldLo(s, y, q, 15) : marble(s, y, q, 15));
  }
  // Four towers with gold caps, and the keep with its lamp lit.
  const spire = (cx, cz, r, h, cap) => {
    for (let y = 0; y < h; y++) for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.hypot(x, z) <= r + 0.4) c.set(cx + x, base + y, cz + z, y === h - 1 ? goldLo(x, y, z, 16) : marble(x, y, z, 16));
    for (let y = 0; y < cap; y++) {
      const rr = (r + 0.9) * (1 - y / cap);
      for (let x = -r - 1; x <= r + 1; x++) for (let z = -r - 1; z <= r + 1; z++) if (Math.hypot(x, z) <= rr) c.set(cx + x, base + h + y, cz + z, y > cap - 3 ? HOLY.goldHi : gold(x, y, z, 17));
    }
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(sx * 6, sz * 6, 2, 8, 5);
  spire(0, 0, 3, 13, 8);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = 7; y < 11; y++) for (let q = 0; q < 2; q++) c.set(dx * 3.4 + (dz ? q - 0.5 : 0), base + y, dz * 3.4 + (dx ? q - 0.5 : 0), y === 9 ? 0xffffff : 0xffe9a0, true);
  return hot(c.done(size));
}

/** The King's Black Band: black iron cracked through with violet light, seven spines round a stone with an eclipse in it. */
export function kingsBandVoxels(canvas, size) {
  const c = canvas();
  const R = 16;
  ringBand(c, R, 3, 4, (j, k, a, x, y, z) => {
    if (Math.abs(k) === 4 && Math.abs(j) > 1) return null;
    const n = vnoise(Math.cos(a) * 3.4 + 20, Math.sin(a) * 3.4 + 20, k * 0.22 + 9, 930);
    if (j >= 2 && Math.abs(n - 0.5) < 0.045) return { c: Math.abs(n - 0.5) < 0.018 ? SHADE.violetHi : SHADE.violet };
    if (Math.abs(k) === 4) return J(0x5a5270, x, y, z, 931, 0.06);
    return iron(x, y, z, 6);
  });
  // The seat, and the stone: black, with a thin ring of violet fire standing in it.
  const top = R + 2;
  for (let h = 0; h < 6; h++) {
    const r = 6 + h * 0.55;
    for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) {
      const d = Math.hypot(x, z);
      if (d <= r) c.set(x, top + h, z, h === 5 && d > r - 1.2 ? 0x6a6478 : iron(x, h, z, 7));
    }
  }
  for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) {
    const d = Math.hypot(x, z);
    if (d > 7.2) continue;
    const h = Math.round(Math.sqrt(Math.max(0, 1 - (d / 7.6) ** 2)) * 4);
    for (let y = 0; y <= h; y++) {
      const fire = y === h && d > 3.2 && d < 5.2;
      c.set(x, top + 6 + y, z, fire ? violet(Math.abs(d - 4.2) / 1.1) : J(0x0a0812, x, y, z, 932, 0.03), fire);
    }
  }
  // Seven spines, taller toward the back as the crown's are.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU - Math.PI / 2;
    const L = 10 + 4 * (0.5 - 0.5 * Math.sin(a));
    for (let i = 0; i <= L * 2; i++) {
      const t = i / (L * 2), r = 1.9 * (1 - t) + 0.35;
      const d = 9 + t * 3.4;
      const cx = Math.cos(a) * d, cy = top + 3 + t * L, cz = Math.sin(a) * d;
      for (let x = -r; x <= r; x += 0.8) for (let y = -r; y <= r; y += 0.8) for (let z = -r; z <= r; z += 0.8) if (Math.hypot(x, y, z) <= r) c.set(cx + x, cy + y, cz + z, t > 0.74 ? 0xa89cc8 : t > 0.5 ? 0x5a5270 : iron(cx + x, cy + y, cz + z, 8));
    }
    // A violet spark at the root of each.
    c.set(Math.cos(a) * 11, top + 3, Math.sin(a) * 11, SHADE.violetHi, true);
  }
  return hot(c.done(size));
}

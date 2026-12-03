/**
 * Maelstrom of Grandiose: the tide dragon's rare staff, sculpted by hand. It cannot be forged; only Grandiose
 * drops it.
 *
 * The haft is Grandiose's own spine: vertebrae of pale nacre bone with short dorsal spurs, tide scale between
 * them, silver bands, and pink coral grown over the joints. The grip is wrapped in abyssal hide. At the head,
 * a silver and coral collar holds two of his wing fins, which cup forward around a glowing spiral whirlpool, and
 * in the eye of the whirlpool floats a glowing abyssal pearl. A crown of curved nacre spikes rises over it, as
 * on his back, and the foot of the staff is his tail fluke with a smaller pearl.
 *
 * Built with the weapon voxel kit (src/entities/weaponModels.js ctx), haft along +z.
 */
import { J, lerp, mix } from './monsterKit.js';
import { TIDE as P } from './weaponsGrand.js';

const COLLAR = 112;
const EYE = 140;

/** A tapered line of balls; `col(t, x, y, z, d)` colours it and `glow(t)` lights it. */
function bone(K, c, a, b, r0, r1, col, glow = () => false) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    K.ball(c, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(r0, r1, t), (x, y, z, d) => col(t, x, y, z, d), glow(t));
  }
}

function coralTuft(K, c, x, y, z, s, seed) {
  const arms = [[1, 0.3, 1.4], [-0.8, 0.9, 1.6], [0.3, -1.1, 1.9], [-0.5, -0.4, 0.9], [1.2, 1, 0.8]];
  for (const [dx, dy, dz] of arms) {
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      K.ball(c, x + dx * s * t * 2.2, y + dy * s * t * 2.2, z + dz * s * t * 2.2, lerp(1.3, 0.6, t) * s, (xx, yy, zz) =>
        J(t > 0.8 ? P.coralHi : (k & 1) ? P.coralLo : P.coral, xx, yy, zz, seed, 0.06));
    }
  }
}

/** The spine: vertebrae, spurs, scale between, silver bands, coral. */
function spine(K, c) {
  // Core of tide scale.
  K.rod(c, -16, COLLAR, 2.2, (x, y, z) => J((z & 1) ? P.scale : P.scaleLo, x, y, z, 400, 0.05));
  // Grip of abyssal hide, wound in a spiral, between silver bands.
  K.rod(c, -4, 30, 2.7, (x, y, z) => {
    const a = Math.atan2(y + 0.5, x + 0.5);
    return J((Math.floor(z * 0.6 + a * 1.1) & 1) ? P.hide : P.deep, x, y, z, 401, 0.05);
  });
  for (const z of [-5, 30]) K.ringAt(c, z, 3, P.silverHi, 2);
  // Vertebrae from the grip to the collar.
  for (let z = 34; z < COLLAR - 2; z += 7) {
    const big = ((z - 34) / 7) % 3 === 0;
    K.ball(c, 0, 0, z, big ? 3.6 : 3.2, (x, y, zz, d) => J(d > 0.85 ? P.nacreLo : P.nacre, x, y, zz, 402, 0.04), false, 0.6);
    // Transverse processes and a dorsal spur.
    for (const d of [-1, 1]) bone(K, c, [d * 2, 0, z], [d * 5, 0, z + 1.5], 1.1, 0.6, () => P.nacreLo);
    bone(K, c, [0, 2, z], [0, 5.5, z + 3], 1.2, 0.5, (t, x, y, zz) => J(t > 0.75 ? P.silverHi : P.nacre, x, y, zz, 403, 0.03));
    if (big) K.ringAt(c, z + 3, 2.6, P.silver, 1);
  }
  // A glowing water channel running up the front of the spine.
  for (let z = 34; z < COLLAR; z++) if ((z - 34) % 7 > 1) c.set(0, -3, z, (z & 3) === 0 ? P.glowHi : P.glow, true);
  // Coral grown over the joints.
  coralTuft(K, c, -2, -1, 52, 0.7, 404);
  coralTuft(K, c, 2, 1, 80, 0.6, 405);
  coralTuft(K, c, -1, 2, 98, 0.5, 406);
}

/** The tail fluke at the foot of the staff, with a small pearl. */
function fluke(K, c) {
  K.ringAt(c, -16, 2.8, P.silver, 1);
  for (const d of [-1, 1]) {
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const x = d * (1 + t * 10);
      const z = -18 - Math.sin(t * Math.PI * 0.8) * 7 + t * t * 4;
      const w = lerp(2.6, 0.6, t);
      for (let s = -w; s <= w; s += 0.5) {
        const zz = Math.round(z + s);
        const xx = Math.round(x);
        const rim = Math.abs(s) > w - 0.6;
        c.set(xx, 0, zz, J(rim ? P.silverHi : t > 0.6 ? P.scaleHi : P.scale, xx, 0, zz, 407, 0.04));
        c.set(xx, -1, zz, J(rim ? P.silver : P.scaleLo, xx, -1, zz, 408, 0.04));
      }
    }
  }
  K.ball(c, 0, 0, -20, 2.2, (x, y, z, d) => (d < 0.5 ? P.pearl : P.glow), true);
}

/** Collar: a silver cup ringed with coral, where the fins and spikes are seated. */
function collar(K, c) {
  for (let z = COLLAR; z <= COLLAR + 8; z++) {
    const t = (z - COLLAR) / 8;
    const r = lerp(3, 6.5, t);
    K.ringAt(c, z, r, z === COLLAR + 8 ? P.silverHi : (z & 1) ? P.silver : P.steel, 1);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    coralTuft(K, c, Math.cos(a) * 5, Math.sin(a) * 5, COLLAR + 3, 0.45, 410 + i);
  }
}

/**
 * Two wing fins rising from the collar and cupping forward round the whirlpool. Each fin is a fan of bony rays
 * (nacre, silver tipped) with sea-green membrane between them, bending toward -y (the front) as it rises.
 */
function wingFins(K, c) {
  const rays = 6;
  for (const d of [-1, 1]) {
    const ray = (r, t) => {
      // Fan angle from near-vertical to outward-low.
      const fan = lerp(0.15, 1.2, r / (rays - 1));
      const len = lerp(44, 26, r / (rays - 1));
      const L = t * len;
      const x = d * (5 + Math.sin(fan) * L * 1.05);
      const z = COLLAR + 6 + Math.cos(fan) * L;
      // Cup forward: the farther from the haft, the more toward -y.
      const y = -Math.pow(Math.abs(x) / 18, 2) * 9 - t * 2;
      return [x, y, z];
    };
    // Membrane between neighbouring rays.
    for (let r = 0; r < rays - 1; r++) {
      for (let s = 0; s <= 60; s++) {
        const t = s / 60;
        const a = ray(r, t);
        const b = ray(r + 1, t);
        for (let v = 0; v <= 1; v += 0.05) {
          // Scalloped trailing edge between rays.
          if (t > 1 - 0.14 * Math.sin(v * Math.PI)) continue;
          const x = Math.round(lerp(a[0], b[0], v));
          const y = Math.round(lerp(a[1], b[1], v));
          const z = Math.round(lerp(a[2], b[2], v));
          const vein = Math.abs(v - 0.5) < 0.05 && (s & 1);
          const col = vein ? P.memHi : mix(P.mem, P.memHi, t * 0.55);
          c.set(x, y, z, J(col, x, y, z, 420 + r, 0.05), vein && t > 0.4);
        }
      }
    }
    // The rays themselves, over the membrane.
    for (let r = 0; r < rays; r++) {
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const [x, y, z] = ray(r, t);
        K.ball(c, x, y, z, lerp(1.5, 0.55, t), (xx, yy, zz) => J(t > 0.88 ? P.silverHi : (i % 5) === 4 ? P.nacreLo : P.nacre, xx, yy, zz, 430, 0.03));
      }
    }
  }
}

/** The whirlpool: three glowing spiral arms tightening into the pearl, with spray. */
function whirlpool(K, c) {
  const arms = 3;
  for (let a0 = 0; a0 < arms; a0++) {
    const base = (a0 / arms) * Math.PI * 2;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = base + t * Math.PI * 2 * 1.75;
      const r = lerp(14, 5.2, t ** 0.85);
      const z = EYE - 10 + t * 14 + Math.sin(a * 2) * 1.2;
      const col = t > 0.75 ? P.glowHi : t > 0.35 ? P.glow : P.water;
      K.ball(c, Math.cos(a) * r, Math.sin(a) * r * 0.75 - 4, z, lerp(1.6, 0.8, t), col, true);
    }
  }
  // Spray droplets flung off the rim.
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996;
    const r = 15 + (i % 4) * 1.5;
    c.set(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.75 - 4), Math.round(EYE - 8 + (i % 5) * 3), P.glowHi, true);
  }
}

/** The abyssal pearl at the heart: white core, iridescent shell. */
function abyssalPearl(K, c) {
  K.ball(c, 0, -4, EYE, 5.4, (x, y, z, d) => {
    if (d < 0.4) return P.pearl;
    if (d < 0.7) return P.glowHi;
    const hue = (x + z) & 3;
    return hue === 0 ? P.nacreHi : hue === 1 ? P.glowHi : P.glow;
  }, true);
}

/** Nacre crown spikes rising over the head, curving outward, as on Grandiose's back. */
function crown(K, c) {
  const spikes = [[0, 30, 2.6], [-1, 24, 2.2], [1, 24, 2.2], [-2, 17, 1.8], [2, 17, 1.8]];
  for (const [k, len, r0] of spikes) {
    const x0 = k * 4;
    const z0 = EYE + 6;
    const pts = [];
    for (let i = 0; i <= len; i++) {
      const t = i / len;
      pts.push([x0 + k * t * t * 9, 2 + t * 3, z0 + i * (1 - t * 0.25)]);
    }
    for (let i = 0; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      const [x, y, z] = pts[i];
      K.ball(c, x, y, z, lerp(r0, 0.5, t ** 0.85), (xx, yy, zz) =>
        J(t > 0.84 ? P.silverHi : (i % 4) === 3 ? P.nacreLo : t > 0.45 ? P.nacreHi : P.nacre, xx, yy, zz, 440, 0.03));
    }
  }
  // A silver bar the spikes rise from, behind the pearl.
  bone(K, c, [-9, 2, EYE + 5], [9, 2, EYE + 5], 1.8, 1.8, (t, x, y, z) => J((Math.round(x) & 1) ? P.silver : P.silverHi, x, y, z, 441, 0.03));
}

export function grandioseStaffVoxels(K) {
  const c = K.ctx();
  spine(K, c);
  fluke(K, c);
  collar(K, c);
  wingFins(K, c);
  whirlpool(K, c);
  abyssalPearl(K, c);
  crown(K, c);
  return c.done();
}

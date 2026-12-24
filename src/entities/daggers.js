/**
 * The forged daggers of the metals, and those of Sobekar and the giants. The other monsters' daggers are in
 * forgedDaggers.js. A dagger's blade is about half a sword's.
 *
 * Coordinates match the other held weapons: the grip sits at the origin and the weapon runs along +z. Flat blades
 * lie in the x-z plane (width on x, thickness on y) with the cutting edge, or the inside of a hook, toward +x.
 */
import { SOBEK } from '../data/sobekar.js';
import { slateHide, spineBone, scute, sailFin } from './weaponsSobek.js';
import { cycDagger } from './weaponsGiant.js';
import { magmaDagger } from './weaponsMagma.js';
import { J, lerp, shade, hash3, sweep, curve, tube } from './monsterKit.js';
import { prof } from './greatswordKit.js';

/** The butt and the top of the grip, and where a blade starts, in voxels along the weapon. */
const G0 = -5;
const G1 = 8;
const B0 = 12;

// Indexed by metal rank. Width at heel, waist and belly, tip offset,
// guard span and sweep, pommel radius and blade end (in grip coordinates).
const FORGED = [
  [3, 4, 5, 0, 5, 0, 3, 44],     // Copper leaf
  [5, 4, 3, -3, 6, -3, 2, 46],   // Iron clip point
  [4, 3, 2, 0, 9, 0, 3, 50],     // Steel stiletto
  [3, 3, 4, 7, 7, 4, 2, 49],     // Mithril crescent
  [6, 4, 6, 0, 8, -4, 4, 46],    // Adamite spade
  [5, 4, 4, 0, 7, 3, 3, 49],     // Titanium lance
  [4, 3, 5, -5, 9, 4, 4, 48],    // Platinum falcon
  [5, 3, 4, 0, 8, 5, 3, 50],     // Rune wave
  [6, 5, 4, 5, 9, 6, 4, 49],     // Dragonite fang
];

export function metalDagger(K, T, rank = 0) {
  const c = K.ctx();
  const [heel, waist, belly, tip, span, turn, cap, end] = FORGED[rank];
  const bright = rank >= 7;
  K.wrapRod(c, T, G0, G1, 1.9);
  for (const z of [G0, G1]) K.ringAt(c, z, 2, T.guardHi, 1);
  // Faceted end caps and inset pins on both faces.
  for (let z = -11; z < G0; z++) {
    const d = Math.abs(z + 8);
    const radius = Math.max(1, cap - (rank % 2 ? d : Math.floor(d / 2)));
    for (let x = -radius; x < radius; x++) for (let y = -2; y < 2; y++) {
      const pin = Math.abs(x + .5) + d < 2;
      c.set(x, y, z, pin ? T.glow : d === 2 ? T.edge : T.guard, pin && bright);
    }
  }
  for (let x = -span; x < span; x++) {
    const d = Math.floor(Math.abs(x + .5));
    const u = d / (span - 1);
    const sweepDir = rank === 3 || rank === 6 ? Math.sign(x + .5) : 1;
    const base = 9 + Math.round(turn * sweepDir * u * u);
    const depth = d < 3 ? 3 : 2;
    for (let y = -depth; y < depth; y++) for (let h = -1; h <= 2; h++) {
      const jewel = d + Math.abs(h) <= 1;
      c.set(x, y, base + h, jewel ? T.glow : h === 2 || u > .85 ? T.guardHi : T.guard, jewel && bright);
    }
  }
  const width = prof([0, heel], [.30, waist], [.63, belly], [1, .55]);
  const bend = t => rank === 7 ? 2 * Math.sin(t * Math.PI * 3) : tip * t * t;
  sweep(c, {
    z0: B0, z1: end, bend, right: width,
    left: t => rank === 8 && t < .65 ? width(t) + (Math.floor(t * 36) % 6) * .48 : width(t),
    thick: (t, u) => t > .83 || (rank >= 3 && u < .24 && t < .66) ? 2 : 4,
    paint: ({ x, y, z, t, u, ed, side }) => {
      if (ed < .95) return J(T.edge, x, y, z, 7, .02);
      if (rank >= 3 && u < .24 && t < .66) {
        if (bright && z % 6 !== 0) return { c: T.glow, g: true };
        return rank === 5 && z % 8 < 5 ? 0x56e5ff : T.dark;
      }
      return J(shade(T.blade, side < 0 ? .76 : 1.06), x, y, z, 9, .035);
    },
  });
  return c.done();
}

// Short overlapping tufts stay attached even at the dagger's small scale.
function ruff(c, z, radius, length, colors, seed) {
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI / 7;
    const reach = length * (0.58 + 0.45 * hash3(i, 0, 0, seed));
    const path = curve(t => {
      const r = radius - 1 + reach * t;
      return [r * Math.cos(angle), r * Math.sin(angle), z + 1 - t * t * 2];
    }, reach + 2);
    tube(c, path, t => 1.45 - 0.42 * t, t => colors[Math.floor(3.99 * t)]);
  }
}

function binding(K, c, metal, cord) {
  for (const z of [G0, G1 - 1]) K.rod(c, z, z + 1, 2.65, (x, y, h) => h === z ? shade(metal, 0.63) : metal);
  for (let z = G0 + 2; z < G1 - 1; z++) {
    const a = (z - G0) * Math.PI / 4;
    for (const side of [-1, 1]) c.set(side * Math.cos(a) * 2, side * Math.sin(a) * 2, z, cord);
  }
}

/** Sobekar: one hooked thumb claw, short and thick, in a knuckle of spine bone with a fin of his sail down its back. */
function gaffDagger(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2.1, (x, y, z) => slateHide(x, y, z, 470));
  K.ringAt(c, G0, 2.1, SOBEK.boneHi, 1);
  K.ringAt(c, G1, 2.1, SOBEK.boneHi, 2);
  // Pommel: a knob of black scute and a small fang.
  K.ball(c, 0, 0, G0 - 2, 2.9, (x, y, z) => scute(x, y, z, 471), false, 0.85);
  tube(c, curve((t) => [-t * 1.5, 0, G0 - 4 - t * 5], 6), (t) => lerp(1.5, 0.96, t), (t, d, x, y, z) => J(t > 0.6 ? SOBEK.toothHi : SOBEK.tooth, x, y, z, 472, 0.02));
  // The knuckle the claw grew from.
  K.ball(c, 0, 0, G1 + 3.5, 4.8, (x, y, z) => spineBone(x, y, z, 473), false, 0.75, 0.8);
  for (const y of [3, -4]) for (const x of [-1, 0]) c.set(x, y, G1 + 3, SOBEK.eye, true);
  // The claw: straight and heavy for most of its length, then it comes round to a gaff point.
  const path = (t) => [-1.5 + 10 * t ** 3.2 + Math.sin(t * Math.PI) * -2.2, 0, G1 + 5 + t * 37];
  const rad = (t) => lerp(4.9, 0.96, t ** 0.9);
  tube(c, curve(path, 42), rad, (t, d, x, y, z) => {
    if (t > 0.88) return J(SOBEK.clawHi, x, y, z, 474, 0.03);
    if (t < 0.1) return J(SOBEK.boneLo, x, y, z, 475, 0.04);
    const p = path(t);
    // Pale along the inside of the hook, growth rings across the back.
    if (x + 0.5 > p[0] + rad(t) * 0.45) return J(SOBEK.clawHi, x, y, z, 476, 0.03);
    return J(Math.floor(t * 18) % 5 === 0 ? SOBEK.clawLo : SOBEK.claw, x, y, z, 477, 0.035);
  }, false, 0.55);
  // A fin of sail down the back of the claw: bone spines and the membrane between, barred in blue.
  sailFin(c, {
    base: (s) => { const t = 0.08 + s * 0.44; const p = path(t); return [p[0] - rad(t) + 1.2, 0, p[2]]; },
    up: [-1, 0, 0.12], h: (s) => 2.5 + 4.8 * Math.sin(Math.PI * (0.12 + s * 0.88)) ** 0.8, n: 4, len: 17, thick: [0, -1, 0], spots: false, over: 0.6, r: 0.9, seed: 479,
  });
  // Teal crest feathers bound at the guard.
  ruff(c, G1 + 1, 2.2, 3.2, [SOBEK.crestLo, SOBEK.crest, SOBEK.crest, SOBEK.crestHi], 478);
  K.ringAt(c, G1 + 1, 2.2, SOBEK.boneHi, 3);
  binding(K, c, SOBEK.boneHi, SOBEK.band);
  return c.done();
}

const SCULPTS = {
  sobekdagger: gaffDagger,
  cycdagger: cycDagger,
  magmadagger: magmaDagger,
};

/** Held kinds of the monster daggers: the three sculpted here and the rest, which are in forgedDaggers.js, forgedPit.js,
 * forgedTomb.js and grand/wear/. */
export const MONSTER_DAGGERS = [
  'orcdagger', 'budgedagger', 'darkdagger', 'yetidagger', 'volcdagger', 'varkdagger', 'morrowdagger', 'belldagger', 'velthdagger',
  'skyrdagger', 'quagdagger', 'grimdagger', 'sobekdagger', 'cycdagger', 'magmadagger', 'granddagger', 'tigerdagger', 'raptordagger',
  'piratedagger', 'curseddagger', 'sandwormdagger', 'scorpiondagger', 'demondagger', 'wardendagger', 'rexdagger', 'holydagger',
  'helldagger', 'sphinxdagger', 'tidedagger', 'stingdagger', 'wyrmdagger', 'larderdagger',
];

export function monsterDaggers(kit) {
  return Object.fromEntries(Object.entries(SCULPTS).map(([id, sculpt]) => [id, () => sculpt(kit)]));
}

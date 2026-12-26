/**
 * The daggers of Sobekar and the giants. The metals' are in forgedDaggersMetal.js and the other monsters' in
 * forgedDaggers.js. A dagger's blade is about half a sword's.
 *
 * Coordinates match the other held weapons: the grip sits at the origin and the weapon runs along +z. Flat blades
 * lie in the x-z plane (width on x, thickness on y) with the cutting edge, or the inside of a hook, toward +x.
 */
import { SOBEK } from '../data/sobekar.js';
import { slateHide, spineBone, scute, sailFin } from './weaponsSobek.js';
import { cycDagger } from './weaponsGiant.js';
import { magmaDagger } from './weaponsMagma.js';
import { J, lerp, shade, hash3, curve, tube } from './monsterKit.js';

/** The butt and the top of the grip, in voxels along the weapon. */
const G0 = -5;
const G1 = 8;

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

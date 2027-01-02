import { Group } from 'three';
import { hangForm } from '../formRig.js';
import { bodyOf } from './carve.js';
import { GIDRA_LOOKS } from './looks.js';

/** What the folk of the Prism Vault have in common: crystals that come up out of its floor, colours in the order light comes apart into, and a last act told in moments. */
const TAU = Math.PI * 2;
const { cos, sin } = Math;
const { glass, burn, rose, aqua, prism } = GIDRA_LOOKS;

/** One crystal out of the floor, `h` metres tall. */
export const spire = (g, K, x, y, z, w, h, { rise = 0.07, hold = 0.5, fall = 0.4 } = {}) => g.vfx.prism(x, y - 0.1, z, { solid: true, kind: 'ice', color: K.hue, core: K.hi, w, h, rise, hold, fall, taper: 0.1 });
/** A bed of them round a place, the tallest in the middle; `amber`: some of them warm. */
export function sprout(g, x, y, z, r, tall, { n = 6, looks = [burn, glass, glass], hold = 0.5, turn = 0 } = {}) {
  for (let i = 0; i <= n; i++) {
    const a = turn + (i / n) * TAU;
    const d = i === n ? 0 : r * (0.45 + 0.24 * (i % 2));
    spire(g, looks[i % looks.length], x + sin(a) * d, y, z + cos(a) * d, (i === n ? 0.34 : 0.24) * r, tall * (i === n ? 1 : 0.5 + 0.2 * (i % 2)), { hold });
  }
}

/** White light come apart: a look for each of its seven colours, in their order. */
const hue = (c, hi, deep) => ({ ...prism, hue: c, hi, deep, chips: [c, hi, deep] });
export const SEVEN = [hue(0xff4a6a, 0xffd0d8, 0x8a1a3a), hue(0xff8a3a, 0xffe0c0, 0x9a3a10), hue(0xffd04a, 0xfff4c8, 0x9a6a10), hue(0x7ae04a, 0xe0ffc8, 0x2a7a1a), hue(0x3adcd0, 0xd0fff8, 0x107a80), hue(0x4a8aff, 0xd0e0ff, 0x1a3a9a), hue(0xa05aff, 0xe8d4ff, 0x4a1a9a)];
export const PAIR = [rose, aqua];

/** The moments of a last act: each of `acts`, [seconds, what then], once (`dies.then` of a body, src/entities/gidra/puppet.js). */
export const last = (...acts) => (m, u, { safe, fl, bodyPoint }) => acts.forEach(([when, f], i) => {
  if (u < when || fl[`act${i}`]) return;
  fl[`act${i}`] = true;
  safe(() => f(m.game, m, (ahead = 0, up = 0, right = 0) => bodyPoint(m, ahead * m.baseScale, up * m.baseScale, right * m.baseScale)));
});

/** A thing that is thrown, dropped or stood in the hall, carved as they are: what makes one, for `put` in the `stage` of a move. `shapes` lie round [0, 0, 0], `U` metres to a unit. */
export const carved = (shapes, paint, { U = 0.1, K = 1, bounds = [-16, 16, -16, 16, -16, 16] } = {}) => () => {
  const form = bodyOf({ U, K, joints: { it: [null, [0, 0, 0]] }, pieces: { it: shapes }, paint, bounds });
  const o = new Group();
  hangForm(form, U).joint(o, [0, 0, 0], 'it');
  return o;
};

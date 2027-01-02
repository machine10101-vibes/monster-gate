import { GIDRA_LOOKS } from '../looks.js';
import { boom } from '../../grand/looks.js';

/**
 * Oruyen's signature attack, The River Turns Over (src/data/bossSpecials.js): what it looks like, as SHOWS in src/entities/bossSpecialFx.js takes it.
 * How the body goes through it is `special` in src/entities/gidra/bosses/oruyen.js.
 */
const L = GIDRA_LOOKS.jade;

export const show = {
  color: L.hue, flare: [0.3, 0.3, 0.3], plate: 15,
  land(c, k) { boom(c.g, L, k.x, c.y, k.z, 3); },
};

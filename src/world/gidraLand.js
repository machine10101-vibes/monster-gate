import { GID_BIOMES, GID_COLS, GID_ORIGIN, GID_ROWS, gidraPlace } from '../data/gidra.js';
import { CasindoraStream } from './casindoraStream.js';
import { gidCodeAt, gidFarGrid, gidHeightAt, gidPlan, genGidTile } from './gidraTerrain.js';
import { dressGidTile } from './gidraDress.js';
import { tickGidraAir } from './gidraAir.js';

/**
 * Gidra as the world holds it: the continent's own plan, ground and dressing, built round the hunter by the stream that
 * builds Casindora (casindoraStream.js). None of it is made at load: a hunter who wakes up here, or sails here, finds the
 * tile underfoot made first.
 */

/** Each country from afar: its ground and its woods together. */
const FAR = {
  A: [0.35, 0.5, 0.3], B: [0.85, 0.55, 0.64], N: [0.68, 0.34, 0.14], X: [0.62, 0.55, 0.82], Z: [0.2, 0.46, 0.32], T: [0.92, 0.86, 0.72], U: [0.33, 0.24, 0.45],
  K: [0.2, 0.22, 0.25], Y: [0.72, 0.58, 0.26], D: [0.88, 0.82, 0.68], H: [0.5, 0.32, 0.48], C: [0.92, 0.72, 0.64], S: [0.55, 0.55, 0.45], w: [0.18, 0.42, 0.62],
};
const SNOW = [0.9, 0.93, 0.98];
const ROCK = [0.5, 0.5, 0.53];

export const GIDRA = {
  id: 'gidra',
  name: 'Gidra',
  tag: 'gid',
  /** Sets its tiles' keys apart from Casindora's (the map keeps both in one list). */
  prefix: 'g',
  origin: GID_ORIGIN,
  cols: GID_COLS,
  rows: GID_ROWS,
  /** Only from its own waters: the other continents never see it. */
  wake: 400,
  /** A hunter who lands here has no country made at load to stand on. */
  hurry: true,
  codeAt: gidCodeAt,
  loaded: () => false,
  plan: gidPlan,
  tile: genGidTile,
  far: gidFarGrid,
  farColor: (c, h) => (c === 'A' && h > 29 ? SNOW : c === 'A' && h > 18 ? ROCK : FAR[c] || FAR.A),
  under: () => null,
  place: (x, z) => gidraPlace(x, z, countryAt(x, z)),
  dress: dressGidTile,
  land: (code) => ({ arctic: false, volcanic: false, jungle: false, desert: false, emberAt: () => 0, chillAt: () => 0, gidra: code }),
};

/** The name of the country (x, z) lies in, by its tile. */
function countryAt(x, z) {
  const code = gidCodeAt(Math.floor((x - GID_ORIGIN.x) / 144), Math.floor((z - GID_ORIGIN.z) / 144));
  return code === 'S' ? null : GID_BIOMES[code].name;
}

export class GidraStream extends CasindoraStream {
  constructor(world) {
    super(world, GIDRA);
  }

  update(game, dt, t) {
    if (this.tiles.size) tickGidraAir(t, 1 - Math.min(1, game.world.waterMat?.uniforms?.uLight?.value ?? 1));
    super.update(game, dt, t);
  }

  /** The height of Gidra's ground at (x, z), built there yet or not; null off its grid. */
  groundAt(x, z) {
    return this.near(x, z, 0) ? gidHeightAt(x - GID_ORIGIN.x, z - GID_ORIGIN.z) : null;
  }
}

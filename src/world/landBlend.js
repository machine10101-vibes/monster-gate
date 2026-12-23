import { hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE, LOOSE_GROUND } from './terrain.js';

/**
 * Tile borders, drawn as one land.
 *
 * Every land is made on its own: its grass tint runs off noise in its own coordinates with its own seed, and its
 * biome stops where the tile stops. Laid side by side, two lands met in a ruler-straight line, a step of green
 * (or of grass to snow, sand or ash) that the world map showed as a grid of squares.
 *
 * This works out how the ground near a border is drawn, nothing else. Each land keeps its own `top`, `tint` and
 * `forest` (they decide what grows and what can be walked or dug); the blended copy goes in `land.look`, and the
 * terrain mesh and the map are drawn from it. Every choice hangs on world position alone, so every player sees
 * the same border.
 *
 * Near a border:
 * - the same ground on both sides (grass and grass, stone and stone) shades from one side's colour into the
 *   other's, meeting half way on the line;
 * - different loose ground (grass and snow, sand and ash) meets along a line that wanders in lobes either side of
 *   the border, with a scatter of each kind across it.
 */

/** Cells either side of a border that shade into the other land. */
export const BLEND_BAND = 48;
/** How far, in cells, the line between two kinds of ground wanders from the border. */
const WANDER = 34;
/** Width of the scatter of each kind of ground across that line. */
const SPECKLE = 10;

const GRASSY = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);
const sameGround = (a, b) => a === b || (GRASSY.has(a) && GRASSY.has(b));

/** The look a land is drawn with: a copy of its ground made the first time a border touches it. */
export function lookOf(land) {
  if (!land.look) {
    const d = land.data;
    land.look = {
      top: (d.drawn?.top || d.top).slice(),
      tint: (d.drawn?.tint || d.tint).slice(),
      forest: d.forest ? Float32Array.from(d.forest) : new Float32Array(d.top.length),
    };
  }
  return land.look;
}

/** The land's data as it is drawn: its own heights and zones with the blended ground on top. */
export function drawnData(land) {
  if (land.data.drawn) lookOf(land);
  return land.look ? { ...land.data, top: land.look.top, tint: land.look.tint, forest: land.look.forest } : land.data;
}

/** The cell of the drawn ground at world (x, z): `{ data, i }`, or null where no land lies. */
export function drawnCell(lands, x, z) {
  for (const land of lands) {
    if (x < land.x0 || z < land.z0 || x >= land.x0 + W || z >= land.z0 + W) continue;
    return { data: drawnData(land), i: (Math.floor(z) - land.z0) * W + (Math.floor(x) - land.x0) };
  }
  return null;
}

const dry = (d, i) => d.H[i] >= WATER_Y + 0.05 && d.zone[i] !== ZONE.WATER && d.zone[i] !== ZONE.LAKE;
const loose = (d, i) => dry(d, i) && LOOSE_GROUND.has(d.top[i]) && d.zone[i] !== ZONE.MINE;

/** Where, across the border at `along`, the line between two kinds of ground runs: -1..1, in units of WANDER. */
function wander(axis, edge, along) {
  const s = axis === 'x' ? 7307 : 7309;
  // Long sweeps with smaller lobes on them, pushed away from the middle so the line seldom runs along the border.
  const n = valueNoise(along * 0.028, edge * 0.011, s) * 0.6 + valueNoise(along * 0.09, edge * 0.017, s + 1) * 0.4 - 0.5;
  // Some lobes reach right out and others barely leave the border. At one reach they all came out the same depth
  // and the line read as a row of even teeth (the snowline north of Gilantre).
  const reach = 0.38 + 0.62 * valueNoise(along * 0.017 + 40, edge * 0.013, s + 2);
  return Math.sign(n) * Math.min(1, Math.abs(n) * 2.6) ** 0.7 * reach;
}

/**
 * Blend the border between land `a` and land `b`, where `b` lies just east of `a` (axis 'x') or just south of it
 * (axis 'z'). Both must be W by W and on the same grid row or column.
 *
 * With `only` set to 'a' or 'b', only that land is redrawn and the other stays as it is: the redrawn land takes on
 * the other's ground right at the line and shades back into its own across the band. That is how a land streamed
 * in later meets one that was drawn already.
 */
export function blendEdge(a, b, axis, { only = null } = {}) {
  const da = a.data;
  const db = b.data;
  if (!da?.top || !db?.top || da.top.length !== W * W || db.top.length !== W * W) return;
  const la = only === 'b' ? null : lookOf(a);
  const lb = only === 'a' ? null : lookOf(b);
  const edge = axis === 'x' ? b.x0 : b.z0;
  // Local index of the cell `depth` cells in from the shared border, `k` cells along it.
  const ia = axis === 'x' ? (k, depth) => k * W + (W - 1 - depth) : (k, depth) => (W - 1 - depth) * W + k;
  const ib = axis === 'x' ? (k, depth) => k * W + depth : (k, depth) => depth * W + k;
  for (let k = 0; k < W; k++) {
    const along = (axis === 'x' ? a.z0 : a.x0) + k;
    // The line between kinds of ground, in cells from the border: negative into `a`, positive into `b`. When one
    // side stays as drawn, the line wanders only into the side that gives way.
    const w = wander(axis, edge, along);
    const line = only === 'b' ? Math.abs(w) * WANDER * 0.75 : only === 'a' ? -Math.abs(w) * WANDER * 0.75 : w * WANDER;
    for (let depth = 0; depth < BLEND_BAND; depth++) {
      // Shading: half way on the line when both sides give way, all the way to the other land when one does.
      const fade = 1 - smoothstep(0, BLEND_BAND, depth + 0.5);
      const share = only ? fade : fade * 0.5;
      const i = ia(k, depth);
      const j = ib(k, depth);
      if (la) blendCell(da, la, i, db, j, -(depth + 0.5), line, share, edge, along, axis);
      if (lb) blendCell(db, lb, j, da, i, depth + 0.5, line, share, edge, along, axis);
    }
  }
}

/**
 * One cell `i` of land data `d` (drawn into `look`), against the cell `j` of the other land that mirrors it across
 * the border. `s` is the cell's place across the border (negative on the west or north side) and `line` where the
 * line between two kinds of ground runs.
 */
function blendCell(d, look, i, o, j, s, line, share, edge, along, axis) {
  const own = d.top[i];
  const other = o.top[j];
  // Which side's ground shows here: the side of the wandering line the cell is on, with a scatter across it.
  const wx = axis === 'x' ? edge + s : along;
  const wz = axis === 'x' ? along : edge + s;
  // The line is ragged in both directions, not a smooth curve: drifts and bare patches break it up.
  line += (valueNoise(wx * 0.075, wz * 0.075, 7313) - 0.5) * 13 + (valueNoise(wx * 0.21, wz * 0.21, 7317) - 0.5) * 5;
  const onOther = s < 0 ? s > line : s < line;
  let takeOther = onOther;
  const off = Math.abs(s - line);
  if (off < SPECKLE) {
    if (hash2(Math.floor(wx * 2), Math.floor(wz * 2), 7311) < 0.45 * (1 - off / SPECKLE) ** 1.5) takeOther = !takeOther;
  }
  if (!sameGround(own, other) && takeOther && loose(d, i) && loose(o, j) && Math.abs(d.H[i] - o.H[j]) <= 2.5) {
    look.top[i] = other;
    look.tint[i * 3] = o.tint[j * 3];
    look.tint[i * 3 + 1] = o.tint[j * 3 + 1];
    look.tint[i * 3 + 2] = o.tint[j * 3 + 2];
  } else if (sameGround(look.top[i], other) && dry(d, i) && dry(o, j)) {
    for (let c = 0; c < 3; c++) look.tint[i * 3 + c] += (o.tint[j * 3 + c] - look.tint[i * 3 + c]) * share;
  }
  // The map's shade of woodland follows the same band.
  if (o.forest) look.forest[i] += (o.forest[j] - look.forest[i]) * share;
}

/** Blend every border between lands that sit side by side on the grid. Returns how many borders were blended. */
export function blendLandBorders(lands) {
  const at = new Map();
  for (const l of lands) if (l.data?.top?.length === W * W) at.set(`${l.x0},${l.z0}`, l);
  let n = 0;
  for (const a of at.values()) {
    const east = at.get(`${a.x0 + W},${a.z0}`);
    const south = at.get(`${a.x0},${a.z0 + W}`);
    if (east) {
      blendEdge(a, east, 'x');
      n++;
    }
    if (south) {
      blendEdge(a, south, 'z');
      n++;
    }
  }
  return n;
}

/**
 * A land streamed in later (a Casindora tile) beside lands drawn at load (Falenstine's country): it shades into
 * theirs at every shared border, and theirs stay as they are. `landAt(x, z)` finds a drawn land by its corner.
 * Returns how many borders were blended.
 */
export function blendIntoDrawn(land, landAt) {
  let n = 0;
  const west = landAt(land.x0 - W, land.z0);
  const east = landAt(land.x0 + W, land.z0);
  const north = landAt(land.x0, land.z0 - W);
  const south = landAt(land.x0, land.z0 + W);
  if (west?.data && west !== land && (n += 1)) blendEdge(west, land, 'x', { only: 'b' });
  if (east?.data && east !== land && (n += 1)) blendEdge(land, east, 'x', { only: 'a' });
  if (north?.data && north !== land && (n += 1)) blendEdge(north, land, 'z', { only: 'b' });
  if (south?.data && south !== land && (n += 1)) blendEdge(land, south, 'z', { only: 'a' });
  return n;
}

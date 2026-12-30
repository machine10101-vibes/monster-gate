import { coverChunk } from './groundCover.js';

// Tile snapshots are copied once per nearby land, never transferred out of the game.
const tiles = new Map();
self.onmessage = ({ data: { id, tile, snapshot, drop, x, z, density } }) => {
  if (drop != null) tiles.delete(drop);
  if (snapshot) tiles.set(tile, snapshot);
  // Keep double precision until the client has checked the exact positions against live obstacles.
  const pieces = coverChunk(tiles.get(tile), x, z, { density, precision: Float64Array });
  self.postMessage({ id, pieces }, Object.values(pieces).map((a) => a.buffer));
};

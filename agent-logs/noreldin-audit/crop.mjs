// node crop.mjs <out.png> <worldCellX0> <worldCellZ0> <w> <h> <scale>   (cells from the continent's north-west corner)
import { writeFileSync } from 'node:fs';
import { buildLands, raster, crop } from './atlas.mjs';
const [out, x0, z0, w, h, s] = process.argv.slice(2);
const R = raster(buildLands());
writeFileSync(out, crop(R, +x0, +z0, +w, +h, +s));

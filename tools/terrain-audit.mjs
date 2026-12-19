#!/usr/bin/env node
/**
 * Headless audit of the open world's ground on both continents.
 *
 *   node tools/terrain-audit.mjs [outDir] [--no-cas] [--json]
 *
 * Generates every land the game builds (Oakhollow, Southford, the ring, Falenstine's country and every Casindora
 * tile), lays them on one grid of world cells and reports, by world coordinate:
 *   - road cells a hunter cannot walk between (a step over 1 between neighbours),
 *   - roads that stop at a tile border with no road on the other side,
 *   - separate road networks (connected groups of road cells) and their sizes,
 *   - ground that does not meet across a tile border,
 *   - water that stops dead on a tile border.
 * With an outDir it also writes a 1 px per cell tile map of each continent with the roads picked out.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { generateTile, W, WATER_Y, ZONE } from '../src/world/terrain.js';
import { STARTER, TILES } from '../src/world/tiles.js';
import { TILE } from '../src/engine/materials.js';
import { openSouthPass, generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { openRingPasses, openValeSides, generateRing } from '../src/world/ring.js';
import { generateFalenstineLands } from '../src/world/falenstineLand.js';
import { generateCasTile, codeAt } from '../src/world/casindoraTerrain.js';
import { CAS_COLS, CAS_ORIGIN, CAS_ROWS, inCasRegion } from '../src/data/casindora.js';
import { landMapRgb } from '../src/world/world.js';

const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith('--'));
const withCas = !args.includes('--no-cas');
const asJson = args.includes('--json');

/* ------------------------------------------------------------------ the lands ------------------------------------------------------------------ */

export function buildLands({ casindora = true } = {}) {
  const oak = generateTile(STARTER);
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  const lands = [
    { kind: 'oakhollow', x0: 0, z0: 0, data: oak, cont: 'noreldin' },
    { kind: 'southford', x0: 0, z0: SOUTH_Z, data: south, cont: 'noreldin' },
    ...generateRing(oak, south).map((l) => ({ ...l, cont: 'noreldin' })),
    ...generateFalenstineLands().map((l) => ({ ...l, cont: 'casindora' })),
  ];
  if (casindora) {
    for (let cz = 0; cz < CAS_ROWS; cz++) {
      for (let cx = 0; cx < CAS_COLS; cx++) {
        if (inCasRegion(cx, cz) || codeAt(cx, cz) === 'S') continue;
        lands.push({ kind: `cas${cx}-${cz}`, x0: CAS_ORIGIN.x + cx * W, z0: CAS_ORIGIN.z + cz * W, data: generateCasTile(cx, cz), cont: 'casindora', cas: true });
      }
    }
  }
  return lands;
}

const ROAD_TILES = new Set([TILE.PATH, TILE.COBBLE, TILE.FLAGSTONE]);

/** One grid over every land: height, surface, road and water per world cell. */
export function buildGrid(lands) {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const l of lands) {
    x0 = Math.min(x0, l.x0);
    z0 = Math.min(z0, l.z0);
    x1 = Math.max(x1, l.x0 + W);
    z1 = Math.max(z1, l.z0 + W);
  }
  const gw = x1 - x0;
  const gh = z1 - z0;
  const n = gw * gh;
  const g = { x0, z0, gw, gh, H: new Float32Array(n).fill(NaN), top: new Uint8Array(n), road: new Uint8Array(n), water: new Uint8Array(n), forest: new Float32Array(n), land: new Int16Array(n).fill(-1), zone: new Uint8Array(n), cas: new Uint8Array(n) };
  lands.forEach((l, li) => {
    const d = l.data;
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const j = (l.z0 - z0 + z) * gw + (l.x0 - x0 + x);
        g.H[j] = d.H[i];
        g.top[j] = d.top[i];
        g.forest[j] = d.forest ? d.forest[i] : 0;
        g.zone[j] = d.zone[i];
        g.land[j] = li;
        const wetZone = d.zone[i] === ZONE.WATER || d.zone[i] === ZONE.LAKE;
        g.water[j] = d.kind ? d.kind[i] : d.H[i] < WATER_Y || (wetZone && d.H[i] <= 0.5) ? 1 : 0;
        // A road cell under water is a bridge's span: the deck is walked separately, so it is not ground road.
        g.road[j] = !g.water[j] && (d.pathMask?.[i] > 0 || ROAD_TILES.has(d.top[i])) ? 1 : 0;
        g.cas[j] = l.cas ? 1 : 0;
      }
    }
  });
  return g;
}

/* ------------------------------------------------------------------ the checks ------------------------------------------------------------------ */

export function audit(lands, g) {
  const { gw, gh, H, road, water, land } = g;
  const wx = (j) => g.x0 + (j % gw);
  const wz = (j) => g.z0 + Math.floor(j / gw);
  const where = (j) => ({ x: wx(j), z: wz(j), land: lands[land[j]]?.kind });
  const out = { roadSteps: [], roadBanks: [], roadSeamStops: [], seamSteps: [], waterSeamStops: [], networks: [] };

  // 1. Road cells that do not walk into each other.
  for (let j = 0; j < gw * gh; j++) {
    if (!road[j]) continue;
    for (const k of [j + 1, j + gw]) {
      if (k >= gw * gh || !road[k] || (k === j + 1 && (j + 1) % gw === 0)) continue;
      const d = Math.abs(H[j] - H[k]);
      if (d > 1.01) out.roadSteps.push({ ...where(j), step: +d.toFixed(2), seam: land[j] !== land[k] });
    }
  }

  // 1b. Road that does not sit on its ground: a trench or a dyke, with a sheer bank more than 1.5 high right
  // beside it (water and roads beside it do not count; nor do Casindora's cut canyons and hold terraces).
  for (let j = 0; j < gw * gh; j++) {
    if (!road[j] || g.cas[j]) continue;
    const cx = j % gw;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (cx + dx < 0 || cx + dx >= gw) continue;
      const k = j + dz * gw + dx;
      if (k < 0 || k >= gw * gh || land[k] < 0 || road[k] || water[k]) continue;
      const d = Math.abs(H[k] - H[j]);
      if (d > 1.5) {
        out.roadBanks.push({ ...where(j), step: +d.toFixed(2) });
        break;
      }
    }
  }

  // 2 and 4. Tile borders: ground that does not meet, and roads or water that stop on the line.
  const seams = [];
  for (let j = 0; j < gw * gh; j++) {
    if (land[j] < 0) continue;
    for (const [k, across] of [[j + 1, gw], [j + gw, 1]]) {
      if (k >= gw * gh || land[k] < 0 || land[k] === land[j] || (across === gw && (j + 1) % gw === 0)) continue;
      seams.push([j, k, across]);
    }
  }
  for (const [j, k, along] of seams) {
    const d = Math.abs(H[j] - H[k]);
    // Casindora's tiles are cut from one continuous function, so a cliff on a border there is only a cliff.
    const oneGround = g.cas[j] && g.cas[k];
    const bothDry = !water[j] && !water[k] && !oneGround;
    if (d > 1.5 && bothDry) out.seamSteps.push({ ...where(j), to: lands[land[k]].kind, step: +d.toFixed(2) });
    // A road cell on the line with no road within two cells along the line on the far side.
    for (const [a, b] of [[j, k], [k, j]]) {
      if (road[a]) {
        let met = false;
        for (let o = -3; o <= 3; o++) if (road[b + o * along]) met = true;
        if (!met) out.roadSeamStops.push({ ...where(a), to: lands[land[b]].kind });
      }
      if (!oneGround && water[a] && !water[b] && H[b] > H[a] + 0.6 && H[b] > WATER_Y + 0.3) out.waterSeamStops.push({ ...where(a), to: lands[land[b]].kind, bank: +(H[b] - H[a]).toFixed(2), kind: water[a] });
    }
  }

  // 3. Road networks: groups of road cells joined edge to edge or corner to corner.
  const label = new Int32Array(gw * gh).fill(-1);
  const stack = [];
  for (let s = 0; s < gw * gh; s++) {
    if (!road[s] || label[s] >= 0) continue;
    const id = out.networks.length;
    const net = { id, cells: 0, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, lands: new Set() };
    stack.push(s);
    label[s] = id;
    while (stack.length) {
      const j = stack.pop();
      net.cells++;
      const x = wx(j);
      const z = wz(j);
      net.x0 = Math.min(net.x0, x);
      net.z0 = Math.min(net.z0, z);
      net.x1 = Math.max(net.x1, x);
      net.z1 = Math.max(net.z1, z);
      net.lands.add(lands[land[j]].kind);
      const cx = j % gw;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          if (cx + dx < 0 || cx + dx >= gw) continue;
          const k = j + dz * gw + dx;
          if (k < 0 || k >= gw * gh || !road[k] || label[k] >= 0) continue;
          label[k] = id;
          stack.push(k);
        }
      }
    }
    net.lands = [...net.lands];
    out.networks.push(net);
  }
  out.label = label;
  return out;
}

/** Collapse a list of flagged cells into runs: one entry per cluster within `gap` cells. */
export function clusters(list, gap = 6) {
  const groups = [];
  for (const p of list) {
    const g = groups.find((q) => p.x >= q.x0 - gap && p.x <= q.x1 + gap && p.z >= q.z0 - gap && p.z <= q.z1 + gap && q.land === p.land);
    if (g) {
      g.x0 = Math.min(g.x0, p.x);
      g.x1 = Math.max(g.x1, p.x);
      g.z0 = Math.min(g.z0, p.z);
      g.z1 = Math.max(g.z1, p.z);
      g.n++;
      g.max = Math.max(g.max, p.step ?? p.bank ?? 0);
    } else groups.push({ land: p.land, to: p.to, x0: p.x, x1: p.x, z0: p.z, z1: p.z, n: 1, max: p.step ?? p.bank ?? 0 });
  }
  return groups;
}

/* ------------------------------------------------------------------ pictures ------------------------------------------------------------------ */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
export function writePNG(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}

/** The tile map of a world rectangle, `scale` px per cell: map colours, hill shading, roads and flagged cells. */
export function picture(g, rect, scale = 1, marks = [], grid = true) {
  const [rx0, rz0, rx1, rz1] = rect;
  const w = (rx1 - rx0) * scale;
  const h = (rz1 - rz0) * scale;
  const rgb = new Uint8Array(w * h * 3);
  const flagged = new Map();
  for (const m of marks) flagged.set(m.x + ',' + m.z, m.c || [255, 0, 0]);
  for (let z = rz0; z < rz1; z++) {
    for (let x = rx0; x < rx1; x++) {
      const gx = x - g.x0;
      const gz = z - g.z0;
      let c = [14, 44, 78];
      if (gx >= 0 && gz >= 0 && gx < g.gw && gz < g.gh) {
        const j = gz * g.gw + gx;
        if (g.land[j] >= 0) {
          const hh = g.H[j];
          c = landMapRgb(g.top[j], g.water[j] > 1 ? -0.6 : hh, g.forest[j]);
          // Hill shade from the north-west, so steps and banks show.
          const hn = gx > 0 && gz > 0 && g.land[j - g.gw - 1] >= 0 ? g.H[j - g.gw - 1] : hh;
          const sh = Math.max(0.6, Math.min(1.35, 1 + (hh - hn) * 0.16));
          c = c.map((v) => v * sh);
          if (g.road[j]) c = g.top[j] === TILE.PATH ? [222, 180, 104] : [235, 226, 204];
          if (g.top[j] === TILE.LAVA) c = [255, 110, 30];
        }
      }
      const f = flagged.get(x + ',' + z);
      if (f) c = f;
      if (grid && (((x % W) + W) % W === 0 || ((z % W) + W) % W === 0)) c = c.map((v) => v * 0.72);
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const p = (((z - rz0) * scale + sy) * w + (x - rx0) * scale + sx) * 3;
          rgb[p] = Math.min(255, c[0]);
          rgb[p + 1] = Math.min(255, c[1]);
          rgb[p + 2] = Math.min(255, c[2]);
        }
      }
    }
  }
  return { w, h, rgb };
}

/* ------------------------------------------------------------------ run ------------------------------------------------------------------ */

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const lands = buildLands({ casindora: withCas });
  const g = buildGrid(lands);
  const a = audit(lands, g);
  const nets = a.networks.filter((n) => n.cells >= 12).sort((p, q) => q.cells - p.cells);
  const report = {
    lands: lands.length,
    seconds: +((Date.now() - t0) / 1000).toFixed(1),
    roadSteps: clusters(a.roadSteps),
    roadBanks: clusters(a.roadBanks, 3).filter((c) => c.n >= 6),
    roadSeamStops: clusters(a.roadSeamStops),
    seamSteps: clusters(a.seamSteps, 10),
    waterSeamStops: clusters(a.waterSeamStops, 10),
    networks: nets.map((n) => ({ cells: n.cells, box: [n.x0, n.z0, n.x1, n.z1], lands: n.lands })),
  };
  if (asJson) console.log(JSON.stringify(report));
  else {
    console.log(`${lands.length} lands in ${report.seconds}s`);
    const show = (name, list, f) => {
      console.log(`\n${name}: ${list.length}`);
      for (const c of list) console.log('  ' + f(c));
    };
    const box = (c) => `x ${c.x0}..${c.x1} z ${c.z0}..${c.z1}`;
    show('Road steps a hunter cannot walk', report.roadSteps, (c) => `${c.land} ${box(c)} cells ${c.n} worst ${c.max}`);
    show('Road in a trench or on a dyke (bank over 1.5)', report.roadBanks, (c) => `${c.land} ${box(c)} cells ${c.n} worst ${c.max}`);
    show('Roads that stop at a tile border', report.roadSeamStops, (c) => `${c.land} -> ${c.to} ${box(c)} cells ${c.n}`);
    show('Ground that does not meet across a border', report.seamSteps, (c) => `${c.land} -> ${c.to} ${box(c)} cells ${c.n} worst ${c.max}`);
    show('Water that stops on a border', report.waterSeamStops, (c) => `${c.land} -> ${c.to} ${box(c)} cells ${c.n} bank ${c.max}`);
    show('Road networks', report.networks, (n) => `${n.cells} cells, x ${n.box[0]}..${n.box[2]} z ${n.box[1]}..${n.box[3]}: ${n.lands.join(', ')}`);
  }
  if (outDir) {
    const dir = resolve(outDir);
    mkdirSync(dir, { recursive: true });
    // --crop=x0,z0,x1,z1,scale,name : a close view of one world rectangle.
    for (const c of args.filter((q) => q.startsWith('--crop='))) {
      const [cx0, cz0, cx1, cz1, sc, name] = c.slice(7).split(',');
      const pc = picture(g, [+cx0, +cz0, +cx1, +cz1], +sc || 3, []);
      writePNG(join(dir, `${name || 'crop'}.png`), pc.w, pc.h, pc.rgb);
    }
    const marks = [
      ...a.roadSteps.map((p) => ({ x: p.x, z: p.z, c: [255, 0, 0] })),
      ...a.roadBanks.map((p) => ({ x: p.x, z: p.z, c: [255, 140, 0] })),
      ...a.roadSeamStops.map((p) => ({ x: p.x, z: p.z, c: [255, 0, 255] })),
      ...a.waterSeamStops.map((p) => ({ x: p.x, z: p.z, c: [0, 255, 255] })),
    ];
    const nor = TILES.reduce((r, t) => (t.built ? [Math.min(r[0], (t.tx - 4) * W), Math.min(r[1], (t.tz - 5) * W), Math.max(r[2], (t.tx - 3) * W), Math.max(r[3], (t.tz - 4) * W)] : r), [Infinity, Infinity, -Infinity, -Infinity]);
    const p1 = picture(g, nor, 1, marks);
    writePNG(join(dir, 'noreldin.png'), p1.w, p1.h, p1.rgb);
    if (withCas) {
      const p2 = picture(g, [CAS_ORIGIN.x, CAS_ORIGIN.z, CAS_ORIGIN.x + CAS_COLS * W, CAS_ORIGIN.z + CAS_ROWS * W], 1, marks);
      writePNG(join(dir, 'casindora.png'), p2.w, p2.h, p2.rgb);
    }
    console.log(`\nMaps written to ${dir}`);
  }
}

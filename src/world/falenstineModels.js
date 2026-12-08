import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { bundle } from './models.js';
import { KS, cyl, ringV, cone, masonry } from './keepKit.js';

/**
 * The voxel models of Falenstine: homes and shops, the cathedral, bank and barracks, towers, walls, the harbor
 * arms, the castle keep, market stalls, the fountain and the castle's furniture. Every building is built with its
 * door on +z; the city builder turns it to face its street.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const S = 0.25;

const STONE = [0xc4bfb2, 0xb8b3a6, 0xcdc8bb, 0xaea99c];
const MORTAR = 0x8a857a;
const PLASTER = [0xeadfc6, 0xe2d6bb, 0xf0e6cf];
const TIMBER = 0x5a3b22;
const SLATE = [0x4a5568, 0x424c5e, 0x525d70];
const ROOFS = { red: [0xa8442e, 0x9a3c28, 0xb44c34], blue: [0x3f6a9a, 0x37608e, 0x4872a4], green: [0x3f7a5a, 0x37704f, 0x4a8666], brown: [0x7a5230, 0x6e4a2c, 0x865a36], slate: SLATE };
const GOLD = 0xe6b73c;
const WIN = 0xffd88a;

const stoneAt = masonry(STONE, MORTAR, 71, 5, 3);

/* ------------------------------------ helpers ------------------------------------ */

/** A centred model: footprint W by D voxels with a margin, height H voxels. */
function newModel(W, D, H) {
  const m = new VoxelModel(W + 6, H + 8, D + 6);
  return { m, ox: 3, oz: 3 };
}

function out(m, scale) {
  return bundle([[m, scale, m.sx / 2, 0, m.sz / 2]]);
}

/** A glowing window block on the +z wall at (x, y), w by h voxels, with a timber frame. */
function windowFront(m, x, y, z, w, h, frame = TIMBER) {
  m.box(x - 1, y - 1, z, x + w + 1, y + h + 1, z + 1, frame);
  m.box(x, y, z, x + w, y + h, z + 1, WIN, 2);
  m.box(x + (w >> 1), y, z, x + (w >> 1) + 1, y + h, z + 1, frame);
}

function windowSide(m, x, y, z, w, h, frame = TIMBER) {
  m.box(x, y - 1, z - 1, x + 1, y + h + 1, z + w + 1, frame);
  m.box(x, y, z, x + 1, y + h, z + w, WIN, 2);
}

/** A pitched roof over [x0,x1) x [z0,z1), ridge along x, starting at height y0 with `rise` layers. */
/** A cone roof's colour: shingle rows from a roof palette (`cone` takes one colour or a function, not a palette). */
function shingles(palette) {
  return (x, y, z) => J(shade(palette[(Math.floor(x / 2) + Math.floor(z / 2) + y) % palette.length], 0.9 + (y % 2) * 0.1), x, y, z, 5, 0.04);
}

function gableRoof(m, x0, x1, z0, z1, y0, rise, palette, over = 1) {
  const zc = (z0 + z1) / 2;
  const half = (z1 - z0) / 2 + over;
  for (let k = 0; k < rise; k++) {
    const hw = half * (1 - k / (rise + 0.5));
    for (let z = Math.floor(zc - hw); z < Math.ceil(zc + hw); z++) {
      for (let x = x0 - over; x < x1 + over; x++) {
        const c = palette[(Math.floor(x / 2) + k) % palette.length];
        m.set(x, y0 + k, z, J(shade(c, 0.9 + (k % 2) * 0.1), x, y0 + k, z, 5, 0.04));
      }
    }
  }
  // Gable ends in plaster.
  for (let k = 0; k < rise - 1; k++) {
    const hw = half * (1 - (k + 1) / (rise + 0.5)) - over;
    for (const x of [x0, x1 - 1]) for (let z = Math.ceil(zc - hw); z < Math.floor(zc + hw); z++) m.set(x, y0 + k, z, PLASTER[0]);
  }
}

/** A door arch on the +z wall: opening `w` wide, `h` tall, with a dark plank door and a stone surround. */
function doorFront(m, cx, z, w, h, wood = 0x4a2e1a) {
  const x0 = Math.floor(cx - w / 2);
  for (let y = 0; y < h; y++) {
    const half = y > h - 3 ? w / 2 - (y - (h - 3)) * 0.8 : w / 2;
    for (let x = x0; x < x0 + w; x++) {
      if (Math.abs(x + 0.5 - cx) <= half) m.set(x, y + 1, z, J(wood, x, y, z, 9, 0.06));
    }
  }
  m.box(x0 - 1, 1, z, x0, h + 1, z + 1, 0x8a8478);
  m.box(x0 + w, 1, z, x0 + w + 1, h + 1, z + 1, 0x8a8478);
  m.box(x0 - 1, h + 1, z, x0 + w + 1, h + 2, z + 1, 0x8a8478);
  m.set(Math.floor(cx) + 1, 1 + (h >> 1), z, GOLD);
}

function awning(m, x0, x1, y, z0, z1, colors) {
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const k = z - z0;
      m.set(x, y - (k >> 1), z, colors[Math.floor(x / 2) % colors.length]);
    }
  }
}

function crenels(m, x0, x1, y, z0, z1, color, step = 2) {
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      if (edge && ((x + z) >> (step >> 1)) % 2 === 0) m.box(x, y, z, x + 1, y + 2, z + 1, color);
    }
  }
}

/* ----------------------------------- buildings ----------------------------------- */

/**
 * A gabled hall. spec: kind, w (front width, units), d (depth), h (wall height), v (variant). The door is on the
 * +z face. Kinds change the walls, roof, trim and extras.
 */
export function buildHall(spec) {
  const { kind, w, d, h, v = 0 } = spec;
  const W = Math.round(w / S);
  const D = Math.round(d / S);
  const H = Math.round(h / S);
  const style = {
    house: { wall: 'plaster', roof: ['red', 'blue', 'green', 'brown'][v % 4], chimney: true },
    workshop: { wall: 'plaster', roof: ['brown', 'slate', 'green'][v % 3], chimney: true, awning: [0xb23a2a, 0xece0bc] },
    shop: { wall: 'plaster', roof: ['blue', 'green', 'red'][v % 3], awning: [[0x2a6aa8, 0xece0bc], [0x2a8a52, 0xece0bc], [0x7a3a8a, 0xece0bc]][v % 3], sign: spec.sign },
    smithy: { wall: 'stone', roof: 'slate', chimney: true, forge: true, sign: 'anvil' },
    tavern: { wall: 'plaster', roof: 'brown', chimney: true, sign: 'anchor', storeys: 2, lantern: true },
    guildhall: { wall: 'stone', roof: 'green', banner: 0x2f7f5a, storeys: 2, grand: true },
    exchange: { wall: 'stone', roof: 'blue', columns: true, banner: GOLD, storeys: 2 },
    bank: { wall: 'stone', roof: 'slate', columns: true, bars: true, storeys: 2 },
    customs: { wall: 'stone', roof: 'blue', flag: 0x1f3a5f, storeys: 2, v },
    library: { wall: 'stone', roof: 'green', columns: true, arched: true, dome: true, storeys: 2 },
    fishmarket: { wall: 'open', roof: 'blue', awning: [0x2a6aa8, 0xece0bc] },
    warehouse: { wall: 'timber', roof: 'brown', bigDoor: true },
    stable: { wall: 'timber', roof: 'brown', stalls: true },
    barracks: { wall: 'stone', roof: 'slate', flat: true, banner: 0xa83030, storeys: 2 },
    cathedral: { wall: 'stone', roof: 'slate', tower: true, rose: true, storeys: 3 },
  }[kind] || { wall: 'plaster', roof: 'red' };

  const { m, ox, oz } = newModel(W, D, H + 40);
  const x0 = ox;
  const x1 = ox + W;
  const z0 = oz;
  const z1 = oz + D;
  const wallColor = (x, y, z) => {
    if (style.wall === 'stone') return stoneAt(x, y, z);
    if (style.wall === 'timber') return J(y % 7 === 0 ? 0x4a2e1a : 0x7a5230, x, y, z, 12, 0.07);
    // Plaster with timber framing.
    const beam = (x - x0) % 12 === 0 || (z - z0) % 12 === 0 || y % 10 === 0 || y === H - 1;
    return beam ? J(TIMBER, x, y, z, 13, 0.05) : J(PLASTER[(x + z) % 3], x, y, z, 14, 0.04);
  };
  // Foundation and walls.
  if (style.wall !== 'open') {
    m.box(x0 - 1, 0, z0 - 1, x1 + 1, 2, z1 + 1, (x, y, z) => stoneAt(x, y, z));
    for (let y = 2; y < H; y++) {
      for (let z = z0; z < z1; z++) {
        for (let x = x0; x < x1; x++) {
          const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
          if (edge) m.set(x, y, z, wallColor(x, y, z));
        }
      }
    }
    // Floor slab so the roof has something to sit on.
    m.box(x0, H - 1, z0, x1, H, z1, 0x6a5a48);
  } else {
    // Open market hall: posts, a low counter and a striped roof.
    for (const px of [x0, x1 - 1, Math.floor((x0 + x1) / 2)]) for (const pz of [z0, z1 - 1]) m.box(px, 0, pz, px + 1, H, pz + 1, TIMBER);
    m.box(x0, 0, z0, x1, 5, z0 + 2, (x, y, z) => J(0x7a5230, x, y, z, 15, 0.06));
    m.box(x0 + 2, 0, z0 + 6, x1 - 2, 4, z0 + 9, 0x9a9a9a);
    m.box(x0 + 3, 4, z0 + 6, x0 + 9, 5, z0 + 9, 0xc8d4de);
    m.box(x1 - 10, 4, z0 + 6, x1 - 3, 5, z0 + 9, 0x9ab4c8);
  }
  // Windows.
  if (style.wall !== 'open') {
    const rows = style.storeys || 1;
    for (let r = 0; r < rows; r++) {
      const wy = 5 + r * Math.floor((H - 4) / rows) + (r > 0 ? 0 : 1);
      const count = Math.max(2, Math.floor(W / 14));
      for (let i = 0; i < count; i++) {
        const wx = x0 + 5 + Math.floor(((W - 10 - 4) * i) / Math.max(1, count - 1));
        if (r === 0 && Math.abs(wx + 2 - (x0 + W / 2)) < 6) continue;
        if (style.arched) {
          windowFront(m, wx, wy, z1 - 1, 4, 9);
          m.box(wx, wy + 9, z1 - 1, wx + 4, wy + 10, z1, WIN, 2);
        } else windowFront(m, wx, wy, z1 - 1, 4, 5);
      }
      for (let i = 0; i < Math.max(1, Math.floor(D / 18)); i++) {
        const wz = z0 + 6 + i * 14;
        windowSide(m, x0 - 1 + 1, wy, wz, 4, 5);
        windowSide(m, x1 - 1, wy, wz, 4, 5);
      }
    }
    doorFront(m, x0 + W / 2, z1 - 1, style.grand || style.bigDoor ? 10 : 6, style.grand || style.bigDoor ? 13 : 9);
  }
  // Roof.
  const rise = style.flat ? 0 : Math.max(6, Math.round(Math.min(D, W) * 0.42));
  if (style.flat) {
    m.box(x0 - 1, H, z0 - 1, x1 + 1, H + 2, z1 + 1, (x, y, z) => stoneAt(x, y, z));
    crenels(m, x0 - 1, x1 + 1, H + 2, z0 - 1, z1 + 1, 0xaea99c);
    for (const [cx, cz] of [[x0, z0], [x1 - 1, z0], [x0, z1 - 1], [x1 - 1, z1 - 1]]) {
      cyl(m, cx + 0.5, cz + 0.5, H, H + 14, 3.2, (x, y, z) => stoneAt(x, y, z));
      cone(m, cx + 0.5, cz + 0.5, H + 14, 8, 3.8, 0.8, shingles(ROOFS.red));
    }
  } else if (style.wall === 'open') {
    for (let z = z0 - 1; z < z1 + 1; z++) for (let x = x0 - 1; x < x1 + 1; x++) m.set(x, H + ((z - z0) >> 3), z, style.awning[Math.floor((x - x0) / 3) % 2]);
  } else {
    gableRoof(m, x0, x1, z0, z1, H, rise, ROOFS[style.roof] || ROOFS.red);
  }
  // Extras.
  if (style.dome) {
    cone(m, x0 + W / 2, z0 + D / 2, H + rise, 10, 7, 0.8, 0x4a9a8a);
    m.box(Math.floor(x0 + W / 2), H + rise + 10, Math.floor(z0 + D / 2), Math.floor(x0 + W / 2) + 1, H + rise + 14, Math.floor(z0 + D / 2) + 1, GOLD);
  }
  if (style.chimney) {
    const cx = x0 + 4;
    const cz = z0 + Math.floor(D / 2);
    m.box(cx, H, cz, cx + 3, H + rise + 4, cz + 3, (x, y, z) => stoneAt(x, y, z));
    m.box(cx, H + rise + 4, cz, cx + 3, H + rise + 5, cz + 3, style.forge ? 0xff7a22 : 0x4a4a52, !!style.forge);
  }
  if (style.columns) {
    const cols = Math.max(3, Math.floor(W / 7));
    for (let i = 0; i < cols; i++) {
      const px = x0 + 3 + Math.floor(((W - 8) * i) / (cols - 1));
      cyl(m, px + 0.5, z1 + 2.5, 0, H - 1, 1.6, (x, y, z) => J(0xe6e1d4, x, y, z, 20, 0.03));
      cyl(m, px + 0.5, z1 + 2.5, H - 1, H, 2.1, 0xcdc8bb);
    }
    m.box(x0 - 1, H - 1, z1, x1 + 1, H + 1, z1 + 5, 0xcdc8bb);
    for (let k = 0; k < 6; k++) m.box(x0 + k * 2, H + 1 + k, z1, x1 - k * 2, H + 2 + k, z1 + 5, 0xdad5c8);
  }
  if (style.bars) for (let i = 0; i < 4; i++) m.box(x0 + 6 + i * 6, 6, z1 - 1, x0 + 7 + i * 6, 14, z1, 0x2a2a30);
  if (style.awning && style.wall !== 'open') awning(m, x0 + Math.floor(W / 2) - 8, x0 + Math.floor(W / 2) + 8, 11, z1, z1 + 5, style.awning);
  if (style.sign) hangingSign(m, x1 - 8, 12, z1 + 1, style.sign);
  if (style.banner) {
    for (const bx of [x0 + 5, x1 - 6]) {
      m.box(bx, 6, z1, bx + 3, 20, z1 + 1, style.banner);
      m.box(bx + 1, 8, z1, bx + 2, 12, z1 + 1, GOLD);
      m.box(bx, 4, z1, bx + 3, 6, z1 + 1, shade(style.banner, 0.8));
    }
  }
  if (style.flag) {
    const px = x1 - 3;
    const pz = z1 - 3;
    m.box(px, H, pz, px + 1, H + rise + 18, pz + 1, 0x6a5a48);
    m.box(px + 1, H + rise + 10, pz, px + 8, H + rise + 17, pz + 1, style.flag);
    m.box(px + 3, H + rise + 12, pz, px + 6, H + rise + 15, pz + 1, GOLD);
  }
  if (style.lantern) {
    m.box(x0 + 3, 11, z1, x0 + 4, 13, z1 + 1, TIMBER);
    m.box(x0 + 3, 9, z1 + 1, x0 + 5, 12, z1 + 3, 0xffc866, 1);
  }
  if (style.stalls) for (let i = 0; i < 4; i++) m.box(x0 + 5 + i * 10, 2, z1 - 1, x0 + 8 + i * 10, 11, z1, 0x2a1a10);
  if (style.tower) cathedralTower(m, x0, z1, W, H, D);
  if (style.rose) {
    const cx = x0 + Math.floor(W / 2);
    cyl(m, cx + 0.5, z1, H - 12, H - 3, 4.2, (x, y, z, dd) => (dd < 1.4 ? GOLD : dd < 3 ? 0x5a8ad8 : 0xb04a6a), 2);
  }
  return out(m, S);
}

function hangingSign(m, x, y, z, kind) {
  m.box(x, y + 6, z, x + 1, y + 7, z + 5, 0x3a2a1a);
  m.box(x, y + 5, z + 4, x + 5, y + 6, z + 5, 0x3a2a1a);
  const col = { anchor: 0x1f3a5f, anvil: 0x4a4a52, bow: 0x2a6a3a, flask: 0x7a3a8a }[kind] || 0x7a5230;
  m.box(x - 1, y, z + 4, x + 6, y + 5, z + 5, col);
  m.box(x + 1, y + 1, z + 4, x + 4, y + 4, z + 5, GOLD);
}

function cathedralTower(m, x0, z1, W, H, D) {
  const cx = x0 + Math.floor(W / 2);
  const cz = z1 - 8;
  cyl(m, cx + 0.5, cz + 0.5, 0, H + 28, 6, (x, y, z) => stoneAt(x, y, z));
  ringV(m, cx + 0.5, cz + 0.5, H + 28, H + 30, 6, 7.4, 0xaea99c);
  cone(m, cx + 0.5, cz + 0.5, H + 30, 24, 6.4, 0.6, shingles(SLATE));
  m.box(cx, H + 54, cz, cx + 1, H + 62, cz + 1, GOLD);
  for (const y of [H - 4, H + 10, H + 20]) {
    for (const [dx, dz] of [[0, 6], [6, 0], [-6, 0], [0, -6]]) {
      if (dz === 6) m.box(cx - 1, y, cz + dz, cx + 2, y + 6, cz + dz + 1, WIN, 2);
    }
  }
  // Buttresses along the nave.
  for (let z = 14; z < D - 14; z += 16) {
    m.box(x0 - 3, 0, z, x0, H - 4, z + 2, (x, y, zz) => stoneAt(x, y, zz));
    m.box(x0 + W, 0, z, x0 + W + 3, H - 4, z + 2, (x, y, zz) => stoneAt(x, y, zz));
  }
}

/** A round tower: the Mage School. Door on +z. */
export function buildMageTower(spec) {
  const { w, h } = spec;
  const R = (w / 2) / S;
  const H = Math.round(h / S);
  const { m, ox } = newModel(Math.ceil(R * 2), Math.ceil(R * 2), H + 30);
  const cx = ox + R;
  const cz = ox + R;
  cyl(m, cx, cz, 0, H, R, (x, y, z) => stoneAt(x, y, z));
  for (const y of [H * 0.45, H * 0.8]) ringV(m, cx, cz, Math.floor(y), Math.floor(y) + 2, R, R + 1.6, 0x8a8478);
  for (let k = 0; k < 4; k++) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      const wx = Math.floor(cx + dx * (R - 0.5));
      const wz = Math.floor(cz + dz * (R - 0.5));
      const wy = 8 + k * Math.floor((H - 14) / 4);
      m.box(wx, wy, wz, wx + 1 + (dz === 0 ? 0 : 3) * (dz !== 0 ? 1 : 0), wy + 6, wz + 1 + (dx !== 0 ? 3 : 0), WIN, 2);
    }
  }
  ringV(m, cx, cz, H, H + 3, R - 1, R + 2.4, 0x8a8478);
  cone(m, cx, cz, H + 3, 26, R + 2.4, 0.8, [0x2a3a8a, 0x34449a][0]);
  m.box(Math.floor(cx), H + 29, Math.floor(cz), Math.floor(cx) + 1, H + 40, Math.floor(cz) + 1, 0xb08aff, 1);
  m.box(Math.floor(cx) - 1, 1, Math.floor(cz + R) - 1, Math.floor(cx) + 3, 12, Math.floor(cz + R) + 1, 0x4a2e1a);
  return out(m, S);
}

/** A little house: the Old Quarter. */
export const buildHouse = (v, w, d, h) => buildHall({ kind: 'house', w, d, h, v });

/* ------------------------------------ walls and towers ------------------------------------ */

/** A straight curtain-wall piece, `len` units long (x), 3 deep, `h` high, crenellated, with a walkway. */
export function buildWallPiece(len, h = 8, thick = 3) {
  const L = Math.round(len / S);
  const T = Math.round(thick / S);
  const H = Math.round(h / S);
  const m = new VoxelModel(L, H + 8, T + 2);
  m.box(0, 0, 1, L, H, 1 + T, (x, y, z) => stoneAt(x, y, z));
  m.box(0, H, 1, L, H + 1, 1 + T, 0x8a857a);
  for (let x = 0; x < L; x++) {
    if ((x >> 1) % 2 === 0) {
      m.box(x, H + 1, 1, x + 1, H + 5, 2, (xx, y, z) => stoneAt(xx, y + H, z));
      m.box(x, H + 1, T, x + 1, H + 5, T + 1, (xx, y, z) => stoneAt(xx, y + H, z));
    }
  }
  // Arrow slits.
  for (let x = 12; x < L - 6; x += 24) m.box(x, H - 10, 1 + T - 1, x + 1, H - 4, 1 + T, 0x14141a);
  return bundle([[m, S, 0, 0, (T + 2) / 2]]);
}

/** A round tower with a conical roof and a banner, `r` units across the half. */
export function buildTower(r = 3.2, h = 14, roof = 'blue', banner = true) {
  const R = r / S;
  const H = Math.round(h / S);
  const { m, ox } = newModel(Math.ceil(R * 2) + 4, Math.ceil(R * 2) + 4, H + 36);
  const cx = ox + R + 2;
  cyl(m, cx, cx, 0, H, R, (x, y, z) => stoneAt(x, y, z));
  ringV(m, cx, cx, H, H + 2, R - 0.8, R + 1.2, 0x8a857a);
  ringV(m, cx, cx, H + 2, H + 5, R - 0.2, R + 1.2, (x, y, z) => stoneAt(x, y, z));
  for (let a = 0; a < 8; a++) {
    const ax = Math.round(cx + Math.cos((a / 8) * Math.PI * 2) * (R + 0.8));
    const az = Math.round(cx + Math.sin((a / 8) * Math.PI * 2) * (R + 0.8));
    m.box(ax, H + 5, az, ax + 1, H + 7, az + 1, 0xaea99c);
  }
  for (const y of [H * 0.35, H * 0.7]) {
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const wx = Math.floor(cx + dx * (R - 0.5));
      const wz = Math.floor(cx + dz * (R - 0.5));
      m.box(wx, Math.floor(y), wz, wx + 1 + (dz === 0 ? 0 : 1), Math.floor(y) + 5, wz + 1 + (dx === 0 ? 0 : 1), WIN, 2);
    }
  }
  cone(m, cx, cx, H + 7, 22, R + 1.4, 0.6, shingles(ROOFS[roof] || ROOFS.blue));
  if (banner) {
    m.box(Math.floor(cx), H + 28, Math.floor(cx), Math.floor(cx) + 1, H + 42, Math.floor(cx) + 1, 0x6a5a48);
    m.box(Math.floor(cx) + 1, H + 34, Math.floor(cx), Math.floor(cx) + 9, H + 41, Math.floor(cx) + 1, 0xb02a2a);
    m.box(Math.floor(cx) + 3, H + 36, Math.floor(cx), Math.floor(cx) + 7, H + 39, Math.floor(cx) + 1, GOLD);
  }
  return out(m, S);
}

/** The north gatehouse: two towers and a closed portcullis between them. 18 wide (x), door on +z. */
export function buildGatehouse(width = 20, h = 12) {
  const Wv = Math.round(width / S);
  const H = Math.round(h / S);
  const m = new VoxelModel(Wv + 8, H + 40, 40);
  const tw = 28;
  for (const tx of [4, Wv + 4 - tw]) {
    m.box(tx, 0, 4, tx + tw, H + 8, 4 + 32, (x, y, z) => stoneAt(x, y, z));
    crenels(m, tx, tx + tw, H + 8, 4, 4 + 32, 0xaea99c);
    cone(m, tx + tw / 2, 20, H + 10, 18, 11, 1, shingles(ROOFS.blue));
  }
  const gx0 = 4 + tw;
  const gx1 = Wv + 4 - tw;
  // The passage is open: a lintel with a raised portcullis above the road.
  m.box(gx0, 36, 10, gx1, H + 8, 26, (x, y, z) => stoneAt(x, y, z));
  for (let x = gx0 + 2; x < gx1 - 1; x += 3) m.box(x, 28, 24, x + 1, 36, 25, 0x3a3a42);
  m.box(gx0, 36, 10, gx1, 37, 26, 0x6a665c);
  m.box(gx0, H + 8, 10, gx1, H + 11, 26, 0x8a857a);
  for (const bx of [gx0 + 4, gx1 - 9]) {
    m.box(bx, H - 6, 27, bx + 5, H + 6, 28, 0x1f3a5f);
    m.box(bx + 1, H - 3, 27, bx + 4, H + 2, 28, GOLD);
  }
  return bundle([[m, S, m.sx / 2, 0, 20]]);
}

/** A harbor arm: a solid fort 20 by 33 units with a crenellated top, ending in a round tower (the `tip`). */
export function buildHarborArm(lighthouse = false) {
  const SC = 0.4;
  const Wv = Math.round(20 / SC);
  const Dv = Math.round(33 / SC);
  const H = Math.round(9 / SC);
  const m = new VoxelModel(Wv + 4, H + Math.round(30 / SC), Dv + 4);
  const stone = masonry(STONE, MORTAR, 91, 4, 2);
  m.box(2, 0, 2, Wv + 2, H, Dv + 2, (x, y, z) => stone(x, y, z));
  m.box(2, H, 2, Wv + 2, H + 1, Dv + 2, 0x8a857a);
  for (let z = 2; z < Dv + 2; z++) {
    for (let x = 2; x < Wv + 2; x++) {
      const edge = x < 4 || x >= Wv || z < 4 || z >= Dv;
      if (edge && ((x + z) >> 1) % 2 === 0) m.box(x, H + 1, z, x + 1, H + 4, z + 1, stone(x, H + 1, z));
    }
  }
  // Cannon ports facing the channel.
  for (const z of [12, 26, 40, 54, 68]) {
    for (const x of [2, Wv + 1]) m.box(x, 8, z, x + 1, 13, z + 3, 0x14141a);
  }
  // The tower at the tip (south end, high z).
  const tcx = Wv / 2 + 2;
  const tcz = Dv - 6;
  cyl(m, tcx, tcz, H, H + Math.round(14 / SC), 6.5, (x, y, z) => stone(x, y, z));
  if (lighthouse) {
    cyl(m, tcx, tcz, H + Math.round(14 / SC), H + Math.round(18 / SC), 4, (x, y, z) => (y % 6 < 3 ? 0xf4efe4 : 0xb02a2a));
    ringV(m, tcx, tcz, H + Math.round(18 / SC), H + Math.round(18 / SC) + 2, 3, 5.4, 0x3a3a42);
    cyl(m, tcx, tcz, H + Math.round(18 / SC) + 2, H + Math.round(18 / SC) + 8, 2.4, 0xffe9a0, 1);
    cone(m, tcx, tcz, H + Math.round(18 / SC) + 8, 7, 3.6, 0.5, 0x2a3a8a);
  } else {
    ringV(m, tcx, tcz, H + Math.round(14 / SC), H + Math.round(14 / SC) + 2, 5, 7.4, 0x8a857a);
    cone(m, tcx, tcz, H + Math.round(14 / SC) + 2, 16, 7.2, 0.6, shingles(ROOFS.blue));
    m.box(Math.floor(tcx), H + Math.round(14 / SC) + 17, Math.floor(tcz), Math.floor(tcx) + 1, H + Math.round(14 / SC) + 27, Math.floor(tcz) + 1, 0x6a5a48);
    m.box(Math.floor(tcx) + 1, H + Math.round(14 / SC) + 20, Math.floor(tcz), Math.floor(tcx) + 8, H + Math.round(14 / SC) + 26, Math.floor(tcz) + 1, 0xb02a2a);
  }
  // Chain eyes on the inner faces at the tip.
  return bundle([[m, SC, Wv / 2 + 2, 0, 2]]);
}

/** A chain across the channel, `len` units, hanging in a shallow curve. */
export function buildChain(len = 36) {
  const L = Math.round(len / 0.2);
  const m = new VoxelModel(L, 10, 4);
  for (let x = 0; x < L; x++) {
    const t = x / (L - 1);
    const sag = Math.round(Math.sin(t * Math.PI) * 5);
    m.set(x, 8 - sag, 1, (x >> 1) % 2 ? 0x4a4a52 : 0x2a2a30);
    m.set(x, 7 - sag, 1, 0x2a2a30);
  }
  return bundle([[m, 0.2, L / 2, 0, 2]]);
}

/* ------------------------------------- the castle ------------------------------------- */

/** The keep: three storeys, four corner towers, a central tower, a portal on +z, banners. 52 by 50 units. */
export function buildKeep() {
  const SC = 0.4;
  const Wv = Math.round(52 / SC);
  const Dv = Math.round(50 / SC);
  const H = Math.round(22 / SC);
  const m = new VoxelModel(Wv + 20, Math.round(70 / SC), Dv + 20);
  const o = 10;
  const stone = masonry([0xe0dccf, 0xd6d1c3, 0xe8e4d8, 0xcdc8bb], 0xa8a396, 111, 6, 3);
  // Body.
  m.box(o, 0, o, o + Wv, H, o + Dv, (x, y, z) => stone(x, y, z));
  // Storey bands and the battlement.
  for (const y of [Math.round(7.5 / SC), Math.round(15 / SC)]) m.box(o - 1, y, o - 1, o + Wv + 1, y + 2, o + Dv + 1, 0xb8b3a6);
  m.box(o - 1, H, o - 1, o + Wv + 1, H + 3, o + Dv + 1, 0xb8b3a6);
  crenels(m, o - 1, o + Wv + 1, H + 3, o - 1, o + Dv + 1, 0xcdc8bb, 3);
  // Windows: three rows on all four faces.
  for (let row = 0; row < 3; row++) {
    const y = Math.round((2.5 + row * 7.5) / SC);
    for (let i = 0; i < 7; i++) {
      const x = o + 8 + Math.floor(((Wv - 18) * i) / 6);
      if (row === 0 && Math.abs(x - (o + Wv / 2)) < 9) continue;
      m.box(x - 1, y - 1, o + Dv, x + 3, y + 8, o + Dv + 1, 0x8a857a);
      m.box(x, y, o + Dv, x + 2, y + 7, o + Dv + 1, WIN, 2);
      m.box(x - 1, y - 1, o - 1, x + 3, y + 8, o, 0x8a857a);
      m.box(x, y, o - 1, x + 2, y + 7, o, WIN, 2);
    }
    for (let i = 0; i < 6; i++) {
      const z = o + 8 + Math.floor(((Dv - 18) * i) / 5);
      m.box(o - 1, y - 1, z - 1, o, y + 8, z + 3, 0x8a857a);
      m.box(o - 1, y, z, o, y + 7, z + 2, WIN, 2);
      m.box(o + Wv, y - 1, z - 1, o + Wv + 1, y + 8, z + 3, 0x8a857a);
      m.box(o + Wv, y, z, o + Wv + 1, y + 7, z + 2, WIN, 2);
    }
  }
  // Corner towers.
  for (const [cx, cz] of [[o + 2, o + 2], [o + Wv - 2, o + 2], [o + 2, o + Dv - 2], [o + Wv - 2, o + Dv - 2]]) {
    cyl(m, cx, cz, 0, H + Math.round(10 / SC), 8.5, (x, y, z) => stone(x, y, z));
    ringV(m, cx, cz, H + Math.round(10 / SC), H + Math.round(10 / SC) + 3, 7, 10, 0xb8b3a6);
    cone(m, cx, cz, H + Math.round(10 / SC) + 3, 22, 10, 0.8, shingles(ROOFS.blue));
    m.box(Math.floor(cx), H + Math.round(10 / SC) + 25, Math.floor(cz), Math.floor(cx) + 1, H + Math.round(10 / SC) + 38, Math.floor(cz) + 1, 0x6a5a48);
    m.box(Math.floor(cx) + 1, H + Math.round(10 / SC) + 30, Math.floor(cz), Math.floor(cx) + 9, H + Math.round(10 / SC) + 37, Math.floor(cz) + 1, 0x1f3a5f);
    for (let k = 0; k < 4; k++) {
      m.box(Math.floor(cx) - 1, Math.round((3 + k * 4.5) / SC), Math.floor(cz + 8), Math.floor(cx) + 1, Math.round((3 + k * 4.5) / SC) + 6, Math.floor(cz + 8) + 1, WIN, 2);
    }
  }
  // The great tower in the middle.
  const mx = o + Wv / 2;
  const mz = o + Dv / 2 - 4;
  cyl(m, mx, mz, H, H + Math.round(14 / SC), 14, (x, y, z) => stone(x, y, z));
  ringV(m, mx, mz, H + Math.round(14 / SC), H + Math.round(14 / SC) + 3, 12, 16, 0xb8b3a6);
  cone(m, mx, mz, H + Math.round(14 / SC) + 3, 34, 16, 1, shingles(ROOFS.blue));
  m.box(Math.floor(mx), H + Math.round(14 / SC) + 36, Math.floor(mz), Math.floor(mx) + 1, H + Math.round(14 / SC) + 56, Math.floor(mz) + 1, 0x6a5a48);
  m.box(Math.floor(mx) + 1, H + Math.round(14 / SC) + 42, Math.floor(mz), Math.floor(mx) + 14, H + Math.round(14 / SC) + 55, Math.floor(mz) + 1, 0x1f3a5f);
  m.box(Math.floor(mx) + 4, H + Math.round(14 / SC) + 46, Math.floor(mz), Math.floor(mx) + 11, H + Math.round(14 / SC) + 52, Math.floor(mz) + 1, GOLD);
  for (let k = 0; k < 3; k++) {
    for (const a of [0, 1, 2, 3]) {
      const ax = Math.round(mx + Math.cos(a * 1.571) * 13.5);
      const az = Math.round(mz + Math.sin(a * 1.571) * 13.5);
      m.box(ax, H + 6 + k * 14, az, ax + 2, H + 14 + k * 14, az + 2, WIN, 2);
    }
  }
  // The great portal on +z: a pointed arch, double doors, banners and the steps.
  const px = o + Wv / 2;
  const pz = o + Dv;
  for (let y = 0; y < Math.round(11 / SC); y++) {
    const half = y < 20 ? 10 : Math.max(0, 10 - (y - 20) * 0.7);
    for (let x = Math.floor(px - half); x < Math.ceil(px + half); x++) m.set(x, y + 4, pz, J(0x4a2e1a, x, y, pz, 3, 0.06));
  }
  for (let y = 0; y < Math.round(11 / SC) + 4; y++) {
    const half = y < 24 ? 12 : Math.max(0, 12 - (y - 24) * 0.7);
    m.box(Math.floor(px - half) - 2, y + 4, pz, Math.floor(px - half), y + 5, pz + 1, 0xb8b3a6);
    m.box(Math.ceil(px + half), y + 4, pz, Math.ceil(px + half) + 2, y + 5, pz + 1, 0xb8b3a6);
  }
  m.box(Math.floor(px) - 1, 4, pz, Math.floor(px) + 1, 40, pz + 1, 0x2a1a10);
  for (let s = 0; s < 6; s++) m.box(Math.floor(px - 14 - s), 0, pz + 1 + s, Math.ceil(px + 14 + s), 4 - Math.min(3, s >> 1), pz + 2 + s, 0xcdc8bb);
  for (const bx of [px - 24, px + 18]) {
    m.box(Math.floor(bx), 8, pz, Math.floor(bx) + 6, 52, pz + 1, 0x1f3a5f);
    m.box(Math.floor(bx) + 1, 28, pz, Math.floor(bx) + 5, 42, pz + 1, GOLD);
    m.box(Math.floor(bx), 4, pz, Math.floor(bx) + 6, 8, pz + 1, shade(0x1f3a5f, 0.8));
  }
  return bundle([[m, SC, m.sx / 2, 0, o + Dv / 2]]);
}

/* ----------------------------------- city furniture ----------------------------------- */

/** A market stall with a striped awning, goods on the counter. 6 by 4 units. */
export function buildStall(color = 0xb23a2a, goods = 0) {
  const m = new VoxelModel(32, 28, 24);
  m.box(2, 0, 4, 30, 8, 20, (x, y, z) => J(0x7a5230, x, y, z, 31, 0.06));
  m.box(2, 8, 4, 30, 9, 20, 0x9a6a3c);
  for (const [px, pz] of [[2, 4], [29, 4], [2, 19], [29, 19]]) m.box(px, 0, pz, px + 1, 22, pz + 1, TIMBER);
  for (let z = 2; z < 22; z++) for (let x = 0; x < 32; x++) m.set(x, 20 + ((z - 2) >> 3), z, (x >> 2) % 2 ? 0xf0e6cc : color);
  for (let i = 0; i < 6; i++) m.box(3 + i * 4, 9, 6, 6 + i * 4, 11 + (i % 3), 10, [0xd8402f, 0xe8b840, 0x4a9a3a, 0xece0bc, 0xb06a3a, 0x7a3a8a][(i + goods) % 6]);
  return bundle([[m, 0.2, 16, 0, 12]]);
}

/** The fountain: a round basin with a tiered spout. 8 across. */
export function buildFountain() {
  const m = new VoxelModel(48, 40, 48);
  cyl(m, 24, 24, 0, 5, 19, (x, y, z) => stoneAt(x, y, z));
  ringV(m, 24, 24, 5, 8, 16.5, 19, (x, y, z) => stoneAt(x, y + 3, z));
  cyl(m, 24, 24, 5, 6, 16.5, 0x6ab4d8);
  cyl(m, 24, 24, 6, 16, 3, (x, y, z) => stoneAt(x, y, z));
  cyl(m, 24, 24, 16, 18, 8, (x, y, z) => stoneAt(x, y, z));
  cyl(m, 24, 24, 18, 19, 7, 0x6ab4d8);
  cyl(m, 24, 24, 19, 28, 1.6, (x, y, z) => stoneAt(x, y, z));
  cyl(m, 24, 24, 28, 30, 4.4, (x, y, z) => stoneAt(x, y, z));
  cyl(m, 24, 24, 30, 36, 1.2, 0xbfe8ff, 1);
  return bundle([[m, 0.2, 24, 0, 24]]);
}

/** A statue of King Alaric's line on a plinth: 3 units square, 7 tall. */
export function buildStatue() {
  const m = new VoxelModel(20, 56, 20);
  m.box(2, 0, 2, 18, 8, 18, (x, y, z) => stoneAt(x, y, z));
  m.box(4, 8, 4, 16, 14, 16, (x, y, z) => stoneAt(x, y + 3, z));
  const bronze = (x, y, z) => J(0x7a8a6a, x, y, z, 41, 0.05);
  m.box(7, 14, 7, 13, 34, 13, bronze);
  m.box(6, 24, 8, 7, 34, 12, bronze);
  m.box(13, 24, 8, 14, 34, 12, bronze);
  m.box(7, 34, 7, 13, 42, 13, bronze);
  m.box(6, 42, 6, 14, 44, 14, GOLD);
  m.box(7, 44, 7, 13, 47, 13, GOLD);
  m.box(13, 28, 9, 15, 52, 11, 0xb8c0c8);
  return bundle([[m, 0.2, 10, 0, 10]]);
}

/** A gangway: a plank from the quay to the ship's rail, `len` units. Runs along +x. */
export function buildGangway(len = 7) {
  const L = Math.round(len / 0.2);
  const m = new VoxelModel(L, 20, 12);
  for (let x = 0; x < L; x++) {
    const y = 2 + Math.round((x / L) * 8);
    m.box(x, y, 2, x + 1, y + 1, 10, (xx, yy, z) => J(0xa07848, xx, yy, z, 51, 0.06));
    if (x % 6 === 0) m.box(x, y + 1, 2, x + 1, y + 2, 10, 0x6a4a28);
  }
  for (const z of [2, 9]) for (let x = 0; x < L; x++) m.box(x, 2 + Math.round((x / L) * 8) + 2, z, x + 1, 2 + Math.round((x / L) * 8) + 3, z + 1, 0xece0bc);
  return bundle([[m, 0.2, 0, 0, 6]]);
}

/** A street banner: a tall pole with a crossbar and a pennant, 7 units high. */
export function buildBannerPole(color = 0x1f3a5f) {
  const m = new VoxelModel(22, 40, 8);
  m.box(10, 0, 3, 12, 3, 5, (x, y, z) => stoneAt(x, y, z));
  m.box(10, 3, 3, 12, 38, 5, 0x4a3320);
  m.box(11, 38, 3, 12, 40, 5, GOLD);
  m.box(2, 30, 3, 20, 32, 5, 0x6a5a48);
  m.box(3, 11, 4, 19, 30, 5, color);
  for (let x = 3; x < 19; x++) m.box(x, 7 + (x % 3) * 2, 4, x + 1, 11, 5, color);
  m.box(8, 16, 4, 14, 26, 5, GOLD);
  m.box(10, 12, 4, 12, 16, 5, GOLD);
  return bundle([[m, 0.2, 11, 0, 4]]);
}

/** A stone bench with a plank seat and back: 4 units long, along x. */
export function buildBench() {
  const m = new VoxelModel(26, 12, 10);
  for (const x of [1, 22]) m.box(x, 0, 1, x + 3, 5, 8, (xx, y, z) => stoneAt(xx, y, z));
  m.box(0, 5, 1, 26, 6, 8, (x, y, z) => J(0x8a6238, x, y, z, 71, 0.06));
  m.box(1, 6, 1, 25, 10, 2, (x, y, z) => J(0x7a5230, x, y, z, 72, 0.06));
  return bundle([[m, 0.2, 13, 0, 5]]);
}

/** A fishing rowboat hauled up on the beach: 8 units long, with thwarts and a pair of oars. */
export function buildBoat() {
  const m = new VoxelModel(48, 18, 22);
  const plank = (x, y, z) => J(0x8a6238, x, y, z, 61, 0.07);
  for (let x = 2; x < 46; x++) {
    const t = (x - 24) / 22;
    const half = Math.round(8 * Math.sqrt(Math.max(0, 1 - t * t * t * t)));
    for (let z = 11 - half; z <= 11 + half; z++) {
      m.set(x, 0, z, plank(x, 0, z));
      const edge = Math.abs(z - 11) >= half - 1;
      if (edge) for (let y = 1; y < 5 + Math.round(Math.abs(t) * 2); y++) m.set(x, y, z, plank(x, y, z));
    }
  }
  for (const tx of [14, 24, 33]) m.box(tx, 2, 4, tx + 2, 3, 19, 0xa57a46);
  m.box(4, 5, 10, 12, 6, 12, 0x5a3b22);
  m.box(15, 3, 3, 16, 10, 4, 0x6a4a28);
  m.box(15, 3, 19, 16, 10, 20, 0x6a4a28);
  m.box(8, 1, 9, 14, 2, 13, 0xd8c890);
  return bundle([[m, 0.2, 24, 0, 11]]);
}

/* ----------------------------------- castle interiors ----------------------------------- */

/** One interior floor: stone floor, tall walls with a banner band, as one model. Cells come from the plan. */
export function buildFloorShell(plan, f, FX0, FZ0, scale = 0.5) {
  const Wv = Math.round((f.x1 - f.x0) / scale);
  const Dv = Math.round((f.z1 - f.z0) / scale);
  const m = new VoxelModel(Wv, 22, Dv);
  const flag = masonry([0x9a9488, 0xa8a296, 0x8e887c], 0x6a665c, 131, 6, 3);
  const wallH = 9;
  const k = 1 / scale;
  for (let z = 0; z < Dv; z++) {
    for (let x = 0; x < Wv; x++) {
      const cx = f.x0 + Math.floor(x / k);
      const cz = f.z0 + Math.floor(z / k);
      const c = plan.cls[cz * plan.W + cx];
      // The terrain is the floor; the shell is only the walls.
      if (c === 10) {
        for (let y = 0; y < wallH; y++) m.set(x, y, z, flag(x, y, z));
        // A painted band and banners on the inner faces.
        m.set(x, 6, z, 0x7a2a2a);
      }
    }
  }
  return bundle([[m, scale, 0, 0, 0]]);
}

/** A stone doorway with dark doors and a glowing transom, 6 wide, 9 tall, facing +z. Set into a wall. */
export function buildPortal() {
  const m = new VoxelModel(40, 56, 8);
  m.box(0, 0, 0, 40, 56, 4, (x, y, z) => stoneAt(x, y, z));
  for (let y = 0; y < 38; y++) {
    const half = y < 28 ? 10 : Math.max(0, 10 - (y - 28) * 1.1);
    m.box(Math.floor(20 - half), y, 3, Math.ceil(20 + half), y + 1, 5, J(0x3a2412, 5, y, 3, 77, 0.06));
  }
  m.box(19, 0, 4, 21, 28, 5, 0x1a1008);
  m.box(8, 38, 3, 32, 46, 5, 0xb8b3a6);
  m.box(11, 40, 4, 29, 44, 5, WIN, 2);
  m.box(0, 50, 0, 40, 56, 6, 0xb8b3a6);
  return bundle([[m, 0.2, 20, 0, 2]]);
}

/** A long table with benches: 12 by 3 units. */
export function buildTable(len = 12, cloth = 0xf0e6cc) {
  const L = Math.round(len / 0.2);
  const m = new VoxelModel(L, 18, 24);
  m.box(0, 8, 6, L, 10, 18, (x, y, z) => J(0x7a5230, x, y, z, 71, 0.06));
  m.box(0, 10, 7, L, 11, 17, cloth);
  for (let x = 2; x < L; x += Math.max(8, Math.floor(L / 4))) for (const z of [6, 17]) m.box(x, 0, z, x + 2, 8, z + 1, TIMBER);
  m.box(0, 4, 0, L, 6, 4, 0x6a4a2a);
  m.box(0, 4, 20, L, 6, 24, 0x6a4a2a);
  for (let x = 4; x < L - 3; x += 12) m.box(x, 11, 10, x + 3, 13, 14, [0xd8d4c8, 0xe6b73c][(x >> 3) % 2]);
  return bundle([[m, 0.2, L / 2, 0, 12]]);
}

/** The throne on a dais: 6 wide. */
export function buildThrone() {
  const m = new VoxelModel(60, 50, 44);
  m.box(2, 0, 2, 58, 4, 42, 0x7a2a2a);
  m.box(8, 4, 8, 52, 7, 36, 0x8a3a3a);
  m.box(22, 7, 18, 38, 12, 30, 0x5a3b22);
  m.box(22, 12, 18, 38, 14, 30, 0x2a6a8a);
  m.box(22, 14, 28, 38, 40, 31, 0x5a3b22);
  m.box(24, 16, 28, 36, 38, 29, GOLD);
  m.box(22, 14, 18, 24, 22, 30, 0x5a3b22);
  m.box(36, 14, 18, 38, 22, 30, 0x5a3b22);
  m.box(18, 40, 29, 42, 44, 30, GOLD);
  for (const x of [4, 54]) {
    m.box(x, 4, 4, x + 2, 36, 6, 0xcdc8bb);
    m.box(x - 1, 36, 3, x + 3, 38, 7, GOLD);
  }
  return bundle([[m, 0.2, 30, 0, 22]]);
}

/** A bookshelf wall piece: 6 wide, 7 tall. Door-side on +z. */
export function buildShelf(w = 6) {
  const L = Math.round(w / 0.2);
  const m = new VoxelModel(L, 36, 10);
  m.box(0, 0, 0, L, 36, 8, 0x5a3b22);
  for (let r = 0; r < 4; r++) {
    for (let x = 1; x < L - 1; x++) {
      const bc = [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0xc8a040, 0x5a2a6a, 0xd8d0b8][(x * 3 + r) % 6];
      m.box(x, 3 + r * 8, 1, x + 1, 9 + r * 8 - (x % 3), 7, bc);
    }
  }
  return bundle([[m, 0.2, L / 2, 0, 4]]);
}

/** A bed: 4 by 6 units, with a quilt in the given colour. */
export function buildBed(quilt = 0x2a6aa8) {
  const m = new VoxelModel(22, 22, 32);
  m.box(1, 3, 1, 21, 6, 31, 0x5a3b22);
  m.box(2, 6, 2, 20, 9, 30, quilt);
  m.box(2, 9, 2, 20, 11, 8, 0xf0e6cc);
  m.box(1, 3, 28, 21, 18, 31, 0x5a3b22);
  m.box(1, 3, 1, 21, 10, 3, 0x5a3b22);
  return bundle([[m, 0.2, 11, 0, 16]]);
}

/** A hearth with a glowing fire: 6 wide, set against a wall. */
export function buildHearth() {
  const m = new VoxelModel(34, 40, 16);
  m.box(0, 0, 0, 34, 40, 12, (x, y, z) => stoneAt(x, y, z));
  m.box(8, 1, 0, 26, 18, 12, 0x14100c);
  m.box(11, 1, 2, 23, 6, 9, 0xff7a22, 1);
  m.box(14, 4, 3, 20, 10, 8, 0xffd23f, 1);
  m.box(0, 40, 0, 34, 42, 14, 0x8a857a);
  return bundle([[m, 0.2, 17, 0, 6]]);
}

/** A big arched banner hanging on a wall: 3 wide, 8 tall. */
export function buildBanner(color = 0x1f3a5f) {
  const m = new VoxelModel(18, 46, 4);
  m.box(0, 38, 0, 18, 40, 2, 0x6a5a48);
  m.box(1, 6, 0, 17, 38, 1, color);
  for (let x = 1; x < 17; x++) m.box(x, 4 + (x % 2) * 2, 0, x + 1, 6, 1, color);
  m.box(6, 18, 0, 12, 30, 1, GOLD);
  m.box(8, 14, 0, 10, 18, 1, GOLD);
  return bundle([[m, 0.2, 9, 0, 1]]);
}

/** Stairs: a flight of ten steps, 7 wide, 8 long, climbing along -z. Shown at the end of each hall. */
export function buildStairs() {
  const m = new VoxelModel(40, 40, 50);
  for (let s = 0; s < 10; s++) m.box(2, 0, 2 + s * 4, 38, 3 + s * 3, 6 + s * 4, (x, y, z) => stoneAt(x, y + s * 3, z));
  for (const x of [1, 38]) m.box(x, 0, 2, x + 2, 34, 44, 0x8a857a);
  m.box(1, 34, 2, 3, 36, 44, 0x6a5a48);
  m.box(38, 34, 2, 40, 36, 44, 0x6a5a48);
  return bundle([[m, 0.2, 20, 0, 25]]);
}

/** A telescope on a tripod, and a star map table (the Observatory). */
export function buildTelescope() {
  const m = new VoxelModel(40, 40, 40);
  for (const [x, z] of [[8, 10], [32, 10], [20, 32]]) m.line(x, 0, z, 20, 18, 20, 0x5a3b22, 1);
  m.line(12, 20, 28, 30, 36, 8, 0x9a8a5a, 3);
  m.line(30, 36, 8, 34, 38, 4, GOLD, 4);
  return bundle([[m, 0.2, 20, 0, 20]]);
}

/** A treasure pile: chests and coin heaps for the Treasury. */
export function buildTreasure() {
  const m = new VoxelModel(40, 22, 30);
  m.box(2, 0, 2, 22, 10, 16, 0x7a5230);
  m.box(2, 10, 2, 22, 13, 16, 0x5a3b22);
  m.box(3, 10, 8, 21, 12, 10, GOLD);
  for (let i = 0; i < 70; i++) {
    const x = 20 + Math.floor(hash3(i, 1, 2, 7) * 18);
    const z = 4 + Math.floor(hash3(i, 3, 2, 8) * 22);
    m.box(x, 0, z, x + 2, 3 + Math.floor(hash3(x, z, 1, 9) * 4), z + 2, GOLD);
  }
  m.box(4, 13, 5, 6, 15, 7, 0xb02a2a, 1);
  return bundle([[m, 0.2, 20, 0, 15]]);
}

/** An altar for the chapel: stone block with a gold cloth and candles. */
export function buildAltar() {
  const m = new VoxelModel(40, 30, 22);
  m.box(2, 0, 2, 38, 14, 20, (x, y, z) => stoneAt(x, y, z));
  m.box(2, 14, 2, 38, 16, 20, 0xf0e6cc);
  m.box(8, 16, 8, 32, 17, 14, GOLD);
  for (const x of [6, 33]) {
    m.box(x, 16, 9, x + 2, 24, 11, 0xf4efe4);
    m.box(x, 24, 9, x + 2, 27, 11, 0xffd23f, 1);
  }
  return bundle([[m, 0.2, 20, 0, 11]]);
}

export function buildFalenstineModels() {
  const kinds = {};
  return {
    hall: (spec) => {
      const key = `${spec.kind}:${spec.w}:${spec.d}:${spec.h}:${spec.v || 0}:${spec.sign || ''}`;
      return (kinds[key] ||= spec.kind === 'magetower' ? buildMageTower(spec) : buildHall(spec));
    },
    wall: (len, h) => (kinds[`wall${len}:${h}`] ||= buildWallPiece(len, h)),
    tower: (r, h, roof, banner) => (kinds[`tower${r}:${h}:${roof}:${banner}`] ||= buildTower(r, h, roof, banner)),
    gatehouse: () => (kinds.gatehouse ||= buildGatehouse()),
    armWest: () => (kinds.armW ||= buildHarborArm(false)),
    armEast: () => (kinds.armE ||= buildHarborArm(true)),
    chain: () => (kinds.chain ||= buildChain()),
    keep: () => (kinds.keep ||= buildKeep()),
    stall: (c, g) => (kinds[`stall${c}${g}`] ||= buildStall(c, g)),
    fountain: () => (kinds.fountain ||= buildFountain()),
    statue: () => (kinds.statue ||= buildStatue()),
    gangway: () => (kinds.gangway ||= buildGangway()),
    boat: () => (kinds.boat ||= buildBoat()),
    bannerPole: (c) => (kinds[`pole${c}`] ||= buildBannerPole(c)),
    bench: () => (kinds.bench ||= buildBench()),
    table: (len, cloth) => (kinds[`table${len}${cloth}`] ||= buildTable(len, cloth)),
    throne: () => (kinds.throne ||= buildThrone()),
    shelf: () => (kinds.shelf ||= buildShelf()),
    bed: (c) => (kinds[`bed${c}`] ||= buildBed(c)),
    hearth: () => (kinds.hearth ||= buildHearth()),
    banner: (c) => (kinds[`banner${c}`] ||= buildBanner(c)),
    stairs: () => (kinds.stairs ||= buildStairs()),
    telescope: () => (kinds.telescope ||= buildTelescope()),
    treasure: () => (kinds.treasure ||= buildTreasure()),
    altar: () => (kinds.altar ||= buildAltar()),
    portal: () => (kinds.portal ||= buildPortal()),
  };
}

export { KS };

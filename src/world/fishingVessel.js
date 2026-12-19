import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { Boxes } from './boxes.js';

/**
 * The fishing vessel: a voxel trawler. Bow along +z, the waterline at y 0, the wheelhouse aft with a
 * gantry and net drum on the stern deck, a mast with a tan-bark steadying sail, and a raised forecastle.
 * The charter boat, the boats moored at Windward Haven and the boats in the sea crossing all use it.
 *
 * `opts`: beam (m), sternDeck / cabinDepth / foreDepth (m along the hull), bowTaper (share of the half
 * length where the bow starts to narrow), openDeck (keep the main deck clear, for a deck players walk on).
 * The returned group's userData.deck = { y, z0, z1, half }: the main deck's height and the clear stretch
 * between the wheelhouse front and the forecastle, with the bulwarks' inner half-width there.
 */

const COL = {
  keel: 0x2b2420, bottom: 0x8e2f24, boot: 0x1c1d22, paint: 0x1f5a6e, paintLo: 0x194a5b, stripe: 0xe9e2d0,
  cap: 0xc9a46a, deck: [0xb48a58, 0xa98050, 0xbd9461], deckDark: 0x8a6440, wood: 0x6b4a2c, woodDark: 0x4d3520,
  cabin: 0xe8e1cf, cabinShade: 0xd3cab4, trim: 0x6b4a2c, glass: 0x24404c, roof: 0x2f5f6e, funnel: 0xb03a2e,
  soot: 0x26262a, sail: [0xb5573a, 0xa84d33, 0xbf6343], mast: 0x5a3b22, rope: 0x9c8a66, net: 0x3f6f5a, netHi: 0x4d8068,
  float: 0xe6892e, crate: 0x8b6b43, fish: 0xa9bfcc, iron: 0x3a3d42, buoyRed: 0xc0392b, buoyWhite: 0xf2f2ee,
};

let solid = null;
let glow = null;
const cache = new Map();

function materials() {
  solid ??= toonMaterial({ vertexColors: true });
  glow ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return { solid, glow };
}

/** A line of small boxes from a to b: rigging, stays and the derrick boom. */
function line(b, a, c, size, color) {
  const n = Math.max(2, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / (size * 0.9)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    b.add(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t, size, size, size, color);
  }
}

/** An octagonal drum lying along x. */
function drum(b, x, y, z, w, r, color) {
  b.add(x, y, z, w, r * 2, r * 1.2, color).add(x, y, z, w, r * 1.2, r * 2, color);
}

function build(L, opts) {
  const b = new Boxes();
  const lit = new Boxes();
  const halfL = L / 2;
  const halfBeam = (opts.beam ?? L * 0.4) / 2;
  // Gear and the wheelhouse grow with the boat, but stay sized for a hunter on deck.
  const g = Math.min(1.45, Math.max(0.8, (L / 12) * 0.6 + 0.4));
  const dh = Math.min(1.3, 0.55 + L * 0.04); // freeboard: deck height above the water
  const draft = dh * 0.95;
  const bh = 0.55 * g; // bulwark height above the deck
  const wall = 0.26 * g;
  const sternDeck = opts.sternDeck ?? L * 0.16;
  const cabinDepth = opts.cabinDepth ?? L * 0.22;
  const foreDepth = opts.foreDepth ?? L * 0.17;
  const cabinBack = -halfL + sternDeck;
  const cabinFront = cabinBack + cabinDepth;
  const foreStart = halfL - foreDepth;
  const u0 = opts.bowTaper ?? 0.32;
  const shape = (z) => {
    const u = z / halfL;
    let f = 1;
    if (u > u0) f *= 1 - ((u - u0) / (1 - u0)) ** 1.8 * 0.94;
    if (u < -0.72) f *= 1 - ((-u - 0.72) / 0.28) ** 2 * 0.3;
    return halfBeam * Math.max(0.04, f);
  };
  const sheer = (z) => Math.max(0, z / halfL - 0.25) ** 2 * 1.1 * g;

  // Hull, slice by slice along its length.
  const n = Math.max(24, Math.round(L / 0.36));
  const step = L / n;
  for (let i = 0; i < n; i++) {
    const z = -halfL + step * (i + 0.5);
    const h = shape(z);
    const w = h * 2;
    const top = dh + bh + sheer(z);
    if (h > 0.25) b.add(0, -draft - 0.12, z, 0.34 * g, 0.24, step, COL.keel);
    b.add(0, -draft * 0.78, z, w * 0.42, draft * 0.3, step, COL.bottom);
    b.add(0, -draft * 0.5, z, w * 0.72, draft * 0.3, step, COL.bottom);
    b.add(0, -draft * 0.2, z, w * 0.9, draft * 0.34, step, COL.bottom);
    b.add(0, 0.02, z, w * 0.98, 0.14, step, COL.boot);
    b.add(0, dh * 0.3, z, w, dh * 0.5, step, COL.paintLo);
    b.add(0, dh * 0.72, z, w + 0.02, 0.13 * g, step, COL.stripe);
    b.add(0, dh * 0.86, z, w, dh * 0.2, step, COL.paint);
    b.add(0, dh - 0.05, z, w, 0.1, step, COL.deck[i % 3]);
    for (const sx of [-1, 1]) {
      const x = sx * (h - wall / 2);
      b.add(x, (dh + top) / 2, z, wall, top - dh, step, COL.paint);
      b.add(x, top + 0.05, z, wall + 0.1, 0.1, step, COL.cap);
    }
    // Scuppers: a dark slot low in the bulwark every few metres.
    if (i % Math.max(3, Math.round(2.4 / step)) === 1) for (const sx of [-1, 1]) b.add(sx * (h + 0.005), dh + 0.1, z, 0.02, 0.12, step * 0.7, COL.boot);
  }
  // Stem post up the bow, the transom board and a rudder astern.
  const bowTop = dh + bh + sheer(halfL);
  b.add(0, bowTop / 2, halfL + 0.05, 0.26 * g, bowTop + 0.4, 0.3, COL.cap);
  b.add(0, (dh + bh) / 2, -halfL - 0.06, shape(-halfL + step / 2) * 2, dh + bh, 0.14, COL.paint);
  b.add(0, dh * 0.72, -halfL - 0.08, shape(-halfL + step / 2) * 2 - 0.2, 0.13 * g, 0.12, COL.stripe);
  b.add(0, -draft * 0.6, -halfL - 0.3 * g, 0.14 * g, draft * 0.9, 0.7 * g, COL.woodDark);

  // Raised forecastle with its front bulkhead, a door, the windlass and anchor.
  const foreH = 0.95 * g;
  for (let z = foreStart; z < halfL - step; z += step) {
    const h = shape(z + step / 2);
    b.add(0, dh + foreH / 2, z + step / 2, h * 2 - wall * 2, foreH, step, COL.paint);
    b.add(0, dh + foreH + 0.05, z + step / 2, h * 2 - wall * 2, 0.1, step, COL.deck[((Math.round(z / step) % 3) + 3) % 3]);
  }
  const foreW = shape(foreStart + 0.1) * 2 - wall * 2;
  b.add(0, dh + foreH / 2, foreStart - 0.04, foreW, foreH, 0.08, COL.cabinShade);
  b.add(0, dh + foreH * 0.45, foreStart - 0.09, 0.7 * g, foreH * 0.85, 0.06, COL.wood);
  b.add(0.18 * g, dh + foreH * 0.45, foreStart - 0.13, 0.08, 0.08, 0.04, COL.cap);
  const winZ = foreStart + Math.min(foreDepth * 0.4, 1.4 * g);
  const deckF = dh + foreH + 0.1;
  b.add(0, deckF + 0.25 * g, winZ, 1.3 * g, 0.18 * g, 0.5 * g, COL.iron);
  drum(b, 0, deckF + 0.35 * g, winZ, 0.8 * g, 0.26 * g, COL.rope);
  for (const sx of [-1, 1]) b.add(sx * 0.55 * g, deckF + 0.3 * g, winZ, 0.16 * g, 0.6 * g, 0.36 * g, COL.iron);
  const anchorZ = halfL - foreDepth * 0.35;
  for (const sx of [-1, 1]) {
    const x = sx * (shape(anchorZ) + 0.06);
    b.add(x, dh + 0.25, anchorZ, 0.1, 0.9 * g, 0.12, COL.iron).add(x, dh - 0.18, anchorZ, 0.1, 0.12, 0.6 * g, COL.iron);
    b.add(x, dh + 0.7, anchorZ, 0.1, 0.24, 0.24, COL.iron);
  }

  // Wheelhouse: painted planks over a timber base, windows all round, a teal roof that overhangs.
  const cw = Math.min(halfBeam * 2 * 0.66, 3.8 * g);
  const ch = 2.05 * g;
  const cz = (cabinBack + cabinFront) / 2;
  b.add(0, dh + 0.18 * g, cz, cw + 0.08, 0.36 * g, cabinDepth + 0.08, COL.trim);
  b.add(0, dh + ch / 2, cz, cw, ch, cabinDepth, COL.cabin);
  for (let k = 1; k < 4; k++) b.add(0, dh + (ch * k) / 4.5, cz, cw + 0.03, 0.04, cabinDepth + 0.03, COL.cabinShade);
  const winY = dh + ch * 0.68;
  const winH = ch * 0.26;
  const panes = Math.max(2, Math.round(cw / (1.05 * g)));
  for (let k = 0; k < panes; k++) {
    const x = -cw / 2 + (cw / panes) * (k + 0.5);
    b.add(x, winY, cabinFront + 0.03, (cw / panes) * 0.72, winH, 0.06, COL.glass);
  }
  b.add(0, winY - winH / 2 - 0.06, cabinFront + 0.05, cw, 0.08, 0.1, COL.trim);
  const sidePanes = Math.max(1, Math.round(cabinDepth / (1.4 * g)));
  for (const sx of [-1, 1]) {
    for (let k = 0; k < sidePanes; k++) {
      const z = cabinBack + (cabinDepth / sidePanes) * (k + 0.5);
      b.add(sx * (cw / 2 + 0.03), winY, z, 0.06, winH, (cabinDepth / sidePanes) * 0.62, COL.glass);
    }
  }
  // A door on the starboard side and a lifebuoy on the back wall.
  b.add(-(cw / 2 + 0.04), dh + ch * 0.42, cabinBack + cabinDepth * 0.28, 0.06, ch * 0.78, 0.7 * g, COL.wood);
  const ringY = dh + ch * 0.5;
  const rr = 0.34 * g;
  const ringZ = cabinBack - 0.05;
  for (const [x, y, w, h, c] of [[0, rr, rr * 1.5, 0.14, COL.buoyRed], [0, -rr, rr * 1.5, 0.14, COL.buoyWhite], [rr, 0, 0.14, rr * 1.5, COL.buoyWhite], [-rr, 0, 0.14, rr * 1.5, COL.buoyRed]]) b.add(x, ringY + y, ringZ, w, h, 0.1, c);
  const roofY = dh + ch + 0.09 * g;
  b.add(0, roofY, cz, cw + 0.5 * g, 0.18 * g, cabinDepth + 0.6 * g, COL.roof);
  b.add(0, roofY + 0.13 * g, cz, cw + 0.1, 0.08 * g, cabinDepth + 0.2, COL.paintLo);
  // On the roof: a funnel, a searchlight, a radio mast with its crossbar, and the running lights.
  const funZ = cabinBack + cabinDepth * 0.3;
  b.add(0, roofY + 0.75 * g, funZ, 0.62 * g, 1.3 * g, 0.62 * g, COL.funnel);
  b.add(0, roofY + 1.45 * g, funZ, 0.68 * g, 0.18 * g, 0.68 * g, COL.soot);
  b.add(0, roofY + 0.85 * g, funZ, 0.64 * g, 0.12 * g, 0.64 * g, COL.stripe);
  b.add(cw * 0.25, roofY + 0.25 * g, cabinFront - 0.4 * g, 0.36 * g, 0.3 * g, 0.42 * g, COL.iron);
  lit.add(cw * 0.25, roofY + 0.25 * g, cabinFront - 0.18 * g, 0.24 * g, 0.2 * g, 0.04, 0xfff0b8);
  const radioZ = cabinBack + cabinDepth * 0.72;
  b.add(-cw * 0.25, roofY + 1.1 * g, radioZ, 0.1 * g, 2.1 * g, 0.1 * g, COL.iron);
  b.add(-cw * 0.25, roofY + 1.75 * g, radioZ, 0.9 * g, 0.07 * g, 0.07 * g, COL.iron);
  for (const [sx, c] of [[1, 0xff3b30], [-1, 0x3dff7a]]) {
    b.add(sx * (cw / 2 + 0.12 * g), roofY - 0.2 * g, cabinFront - 0.25 * g, 0.16 * g, 0.24 * g, 0.36 * g, COL.trim);
    lit.add(sx * (cw / 2 + 0.22 * g), roofY - 0.2 * g, cabinFront - 0.25 * g, 0.05, 0.16 * g, 0.22 * g, c);
  }

  // Mast forward of the wheelhouse: a tan-bark steadying sail, a derrick boom, stays and a pennant.
  // An open deck (the charter) keeps the walking space clear: the mast steps on the forecastle and its boom
  // reaches aft over the deck, well above a hunter's head.
  const open = !!opts.openDeck;
  const mastZ = open ? foreStart + Math.min(1, foreDepth * 0.25) : cabinFront + Math.min(1.6 * g, (foreStart - cabinFront) * 0.25);
  const mastFoot = open ? dh + 0.95 * g + 0.1 : dh;
  const mastH = 6.2 * g;
  const mastTop = mastFoot + mastH;
  b.add(0, (mastFoot + mastTop) / 2, mastZ, 0.26 * g, mastTop - mastFoot, 0.26 * g, COL.mast);
  b.add(0, mastFoot + mastH * 0.78, mastZ, 1.9 * g, 0.12 * g, 0.12 * g, COL.mast);
  b.add(0, mastFoot + 0.35 * g, mastZ, 0.5 * g, 0.7 * g, 0.5 * g, COL.woodDark);
  const sailRows = 13;
  const sailLen = open ? 3.2 * g : Math.min(2.6 * g, cabinFront - cabinBack + 0.4);
  for (let k = 0; k < sailRows; k++) {
    const y = mastFoot + 1.7 * g + k * 0.28 * g;
    const len = sailLen * (1 - k / (sailRows + 0.6));
    b.add(0.04 * Math.sin(k * 0.5), y, mastZ - 0.15 - len / 2, 0.08, 0.28 * g, len, COL.sail[Math.floor(k / 2) % 3]);
  }
  b.add(0, mastFoot + 1.45 * g, mastZ - sailLen / 2 - 0.1, 0.12 * g, 0.12 * g, sailLen + 0.3, COL.mast);
  const boomEnd = open ? [0, dh + mastH * 0.6, mastZ - 4.5 * g] : [0, dh + mastH * 0.55, Math.max(mastZ + 1, Math.min(foreStart - 0.6, mastZ + 3.2 * g))];
  line(b, [0, mastFoot + 1.2 * g, mastZ + (open ? -0.2 : 0.2)], boomEnd, 0.12 * g, COL.mast);
  line(b, [0, mastFoot + mastH * 0.8, mastZ], boomEnd, 0.06 * g, COL.rope);
  b.add(0, boomEnd[1] - 0.5 * g, boomEnd[2], 0.06, 1 * g, 0.06, COL.rope).add(0, boomEnd[1] - 1.05 * g, boomEnd[2], 0.22 * g, 0.18 * g, 0.12, COL.iron);
  line(b, [0, mastTop - 0.1, mastZ], [0, bowTop + 0.2, halfL + 0.05], 0.06 * g, COL.rope);
  line(b, [0, mastTop - 0.4, mastZ], [0, roofY + 0.2, cabinBack + 0.3], 0.06 * g, COL.rope);
  for (const sx of [-1, 1]) line(b, [sx * 0.9 * g, mastFoot + mastH * 0.78, mastZ], [sx * (shape(mastZ) - wall), dh + bh + sheer(mastZ), mastZ - 0.4], 0.05 * g, COL.rope);
  b.add(0, mastTop + 0.18 * g, mastZ, 0.36 * g, 0.36 * g, 0.36 * g, COL.cap);
  for (let k = 0; k < 4; k++) b.add(0, mastTop - 0.1 - k * 0.04, mastZ - 0.3 * g - k * 0.32 * g, 0.05, 0.36 * g - k * 0.06 * g, 0.34 * g, k % 2 ? 0xd0372c : 0xb02a2a);

  // Stern deck: an A-frame gantry over a net drum, the net spilling to the transom, floats along it.
  const gz = -halfL + 0.45 * g;
  const gw = shape(gz) * 2 - wall * 2 - 0.2;
  const gh = 2.9 * g;
  for (const sx of [-1, 1]) b.add(sx * gw / 2, dh + gh / 2, gz, 0.22 * g, gh, 0.22 * g, COL.iron);
  b.add(0, dh + gh, gz, gw + 0.22 * g, 0.24 * g, 0.24 * g, COL.iron);
  b.add(0, dh + gh - 0.4 * g, gz - 0.2, 0.12, 0.8 * g, 0.12, COL.rope);
  const dz = (cabinBack + gz) / 2 + 0.15 * g;
  const dr = Math.min(0.55 * g, (cabinBack - gz) * 0.32);
  drum(b, 0, dh + dr + 0.1, dz, gw * 0.62, dr, COL.net);
  drum(b, 0, dh + dr + 0.1, dz, gw * 0.62 + 0.02, dr * 0.84, COL.netHi);
  for (const sx of [-1, 1]) b.add(sx * (gw * 0.31 + 0.08), dh + dr + 0.1, dz, 0.12, dr * 2.3, dr * 2.3, COL.woodDark);
  for (let k = 0; k < 4; k++) b.add(((k % 2) - 0.5) * 0.4 * g, dh + 0.08, dz - dr - 0.2 - k * 0.3 * g, gw * (0.5 - k * 0.07), 0.14, 0.32 * g, k % 2 ? COL.net : COL.netHi);
  for (let k = 0; k < 5; k++) b.add(-gw * 0.25 + k * gw * 0.12, dh + dr * 2 + 0.16, dz, 0.16 * g, 0.12 * g, 0.16 * g, COL.float);

  // Fenders hung over both sides, and a name board on the bow.
  const fenders = Math.max(2, Math.round(L / 5));
  for (let k = 0; k < fenders; k++) {
    const z = -halfL * 0.7 + (k / Math.max(1, fenders - 1)) * halfL * 1.25;
    for (const sx of [-1, 1]) {
      const x = sx * (shape(z) + 0.12 * g);
      b.add(x, dh * 0.55, z, 0.22 * g, 0.48 * g, 0.22 * g, k % 2 ? COL.buoyWhite : COL.buoyRed);
      b.add(x, dh + bh * 0.5, z, 0.04, bh, 0.04, COL.rope);
    }
  }
  const nameZ = halfL - foreDepth * 0.75;
  for (const sx of [-1, 1]) b.add(sx * (shape(nameZ) + 0.02), dh * 0.9, nameZ, 0.03, 0.22 * g, 1.2 * g, COL.stripe);

  // Working gear on deck. A deck that players walk on (the charter) keeps it to the edges and the forecastle.
  const crate = (x, z, fish = true) => {
    b.add(x, dh + 0.28 * g, z, 0.75 * g, 0.5 * g, 0.55 * g, COL.crate);
    b.add(x, dh + 0.3 * g, z, 0.77 * g, 0.06, 0.57 * g, COL.woodDark);
    if (fish) b.add(x, dh + 0.56 * g, z, 0.6 * g, 0.08, 0.42 * g, COL.fish);
  };
  const barrel = (x, z, y = dh) => {
    b.add(x, y + 0.42 * g, z, 0.5 * g, 0.84 * g, 0.62 * g, COL.wood).add(x, y + 0.42 * g, z, 0.62 * g, 0.84 * g, 0.5 * g, COL.wood);
    for (const t of [0.18, 0.66]) b.add(x, y + t * g, z, 0.64 * g, 0.07 * g, 0.64 * g, COL.iron);
  };
  const coil = (x, z, y = dh) => {
    for (let k = 0; k < 3; k++) b.add(x, y + 0.06 + k * 0.08 * g, z, (0.62 - k * 0.1) * g, 0.08 * g, (0.62 - k * 0.1) * g, COL.rope);
  };
  const inner = shape(cabinFront) - wall;
  if (opts.openDeck) {
    const edge = inner - 0.3 * g;
    crate(cw / 2 + 0.55 * g, cabinFront + 0.35 * g);
    barrel(-(cw / 2 + 0.5 * g), cabinFront + 0.35 * g);
    coil(edge, foreStart - 0.4 * g);
    coil(-edge, (cabinFront + foreStart) / 2);
    crate(0.55 * g, halfL - foreDepth * 0.25, false);
    barrel(-0.6 * g, winZ + 0.9 * g, deckF);
    coil(0.7 * g, winZ - 0.4 * g, deckF);
    // A low hatch on the main deck, flush enough to walk over.
    b.add(0, dh + 0.06, (cabinFront + foreStart) / 2 + 1, Math.min(3.2, inner), 0.12, 2.6, COL.deckDark);
    for (let k = 0; k < 4; k++) b.add(0, dh + 0.13, (cabinFront + foreStart) / 2 + 1 - 0.9 + k * 0.6, Math.min(3, inner - 0.2), 0.02, 0.4, COL.wood);
  } else {
    const mid = (cabinFront + foreStart) / 2;
    crate(inner * 0.45, mid + 0.6 * g);
    crate(inner * 0.45, mid - 0.15 * g);
    crate(inner * 0.45 - 0.05, mid + 0.25 * g + 0.02);
    barrel(-inner * 0.5, mid + 0.8 * g);
    coil(-inner * 0.45, mid - 0.5 * g);
    b.add(0, dh + 0.12, foreStart - 0.9 * g, inner * 1.1, 0.24, 1.1 * g, COL.deckDark);
  }
  return { solid: b.geometry(), lit: lit.geometry(), deck: { y: dh, z0: cabinFront, z1: foreStart, half: Math.min(inner, shape(foreStart) - wall) } };
}

export function makeFishingVessel(length = 12, opts = {}) {
  const key = JSON.stringify([length, opts]);
  let built = cache.get(key);
  if (!built) {
    built = build(length, opts);
    cache.set(key, built);
  }
  const { solid: s, glow: l } = materials();
  const group = new THREE.Group();
  group.name = 'fishing-vessel';
  const hull = new THREE.Mesh(built.solid, s);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);
  group.add(new THREE.Mesh(built.lit, l));
  group.userData.deck = { ...built.deck };
  return group;
}

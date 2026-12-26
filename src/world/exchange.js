import { hash2, clamp, shade } from '../engine/voxel.js';
import { W } from './terrain.js';
import { STALL_GOODS, buildArch, buildCoinFountain, buildHall, buildLedgerBoard, buildPennant, buildSacks, buildTenderStall } from './exchangeModels.js';
import { MARKET } from '../data/market.js';

export { STALL_GOODS };

/**
 * The Gilantre Exchange: a walled-in market square just outside Gilantre's east gate, where
 * World 1 hunters list gear, monster parts and goods for each other. The east road forks
 * south-east of the farm pen and climbs gently onto a flat cobbled plaza. The Exchange Hall
 * closes the north side; two rings of tender stalls make a circular market street around a
 * coin fountain; ledger boards, lamps, pennants, carts and crates fill the gaps, and brokers
 * at the hall and the boards open the trading ledger.
 */

export const EXCHANGE = {
  x: MARKET.plaza.x,
  z: MARKET.plaza.z,
  /** Flat cobbles out to this radius. */
  flat: 21,
  /** Grass blends back to the prairie over this width. */
  blend: 7,
  hall: { x: MARKET.plaza.x, z: MARKET.plaza.z - 20, hw: 6.3, hd: 4.4 },
  road: { ax: 497, az: 144, bx: 522, bz: 136.5, half: 2.3 },
};

const TAU = Math.PI * 2;
const NORTH = -Math.PI / 2;

/** HUD area name while standing on the Exchange grounds (the plaza, the hall and the bank around them). */
export function exchangeAreaName(x, z) {
  return exchangeEdge(Number(x), Number(z)) <= EXCHANGE.blend ? 'Gilantre Exchange' : null;
}

/* --------------------------------- terrain --------------------------------- */

function segDist(x, z, r) {
  const vx = r.bx - r.ax;
  const vz = r.bz - r.az;
  const t = clamp(((x - r.ax) * vx + (z - r.az) * vz) / (vx * vx + vz * vz), 0, 1);
  return { d: Math.hypot(x - (r.ax + vx * t), z - (r.az + vz * t)), t };
}

/** Distance outside the hall's ground rectangle (with its steps), 0 inside. */
function hallDist(x, z) {
  const h = EXCHANGE.hall;
  const dx = Math.max(0, Math.abs(x - h.x) - (h.hw + 1.5));
  const dz = Math.max(0, Math.abs(z - h.z) - (h.hd + 1.5));
  return Math.hypot(dx, dz);
}

/** Distance outside the flat ground (plaza disc plus the hall's footing), 0 inside. */
export function exchangeEdge(x, z) {
  return Math.min(Math.max(0, Math.hypot(x - EXCHANGE.x, z - EXCHANGE.z) - EXCHANGE.flat), hallDist(x, z));
}

/** The plaza's level: the prairie's mean height under it, snapped to the half-unit grid. */
export function exchangeLevel(lands) {
  let sum = 0;
  let n = 0;
  for (const land of lands) {
    const H = land.data?.H;
    if (!H) continue;
    for (let lz = 0; lz < W; lz += 2) {
      for (let lx = 0; lx < W; lx += 2) {
        const x = land.x0 + lx + 0.5;
        const z = land.z0 + lz + 0.5;
        if (Math.hypot(x - EXCHANGE.x, z - EXCHANGE.z) > EXCHANGE.flat) continue;
        sum += H[lz * W + lx];
        n++;
      }
    }
  }
  return n ? Math.max(1.5, Math.round((sum / n) * 2) / 2) : 3;
}

/**
 * Height and paint for one cell of the Exchange grounds, or null when the cell is open prairie.
 * `original` is the cell's prairie height; `level` comes from exchangeLevel; `roadBase` is the
 * height the road starts from where it leaves the east road.
 */
export function exchangeShape(x, z, original, level, roadBase = original) {
  const road = segDist(x, z, EXCHANGE.road);
  const edge = exchangeEdge(x, z);
  if (edge <= 0) return { h: level, tag: 'cobble' };
  if (road.d < EXCHANGE.road.half) {
    const s = road.t * road.t * (3 - 2 * road.t);
    const join = clamp(1 - edge / EXCHANGE.blend, 0, 1);
    return { h: roadBase + (level - roadBase) * Math.max(s, join), tag: 'path' };
  }
  if (edge < EXCHANGE.blend) {
    const t = edge / EXCHANGE.blend;
    const s = t * t * (3 - 2 * t);
    return { h: level + (original - level) * s, tag: 'grass' };
  }
  return null;
}

/* --------------------------------- models --------------------------------- */

const GOLD = 0xe2b443;
const AWNINGS = [
  [0xc8402f, 0xf2ead3],
  [0x2f8f86, 0xf2ead3],
  [0x5b3d86, 0xe4d4f6],
  [0xd8a22a, 0x6a2a1a],
  [0x2a5a9a, 0xe8eef6],
  [0x3a7a3a, 0xf0e6c0],
  [0x9a2a5a, 0xf6dce6],
  [0x1f2c40, 0xe2b443],
];

let models = null;
export function exchangeModels() {
  if (models) return models;
  models = {
    hall: buildHall(),
    board: buildLedgerBoard(),
    arch: buildArch(),
    fountain: buildCoinFountain(),
    stalls: STALL_GOODS.map((g, i) => buildTenderStall(110 + i, AWNINGS[i % AWNINGS.length], g)),
    pennants: [
      buildPennant(0x8a1e1e, GOLD),
      buildPennant(0x1e4a8a, 0xf0e6cc),
      buildPennant(0x2a6a3a, GOLD),
      buildPennant(0xd8a22a, 0x6a2a1a),
      buildPennant(0x5b3d86, 0xf0e6cc),
    ],
    sacks: [buildSacks(1), buildSacks(2)],
  };
  return models;
}

/* --------------------------------- people --------------------------------- */

const BROKERS = [
  {
    id: 'odila', name: 'Odila Vane', title: 'Exchange Broker', at: [0, -12.6], service: 'exchange',
    look: { skin: 0xd8a882, hair: 0x2a1a14, hairStyle: 'long', tunic: 0x1f2c40, sleeve: 0xe2b443, pants: 0x2a2420, boots: 0x1c1612, belt: true, seed: 140 },
    lines: [
      'Welcome to the Gilantre Exchange. Search every listing on World 1, buy what you need, list what you do not.',
      'The house takes five coins in a hundred when something sells. Nothing if it does not.',
    ],
  },
  {
    id: 'tobin', name: 'Tobin Ledger', title: 'Ledger Keeper', at: [-9.4, -8.6], service: 'exchange',
    look: { skin: 0xc89870, hair: 0x8a8e94, hairStyle: 'short', beard: true, tunic: 0x365d75, sleeve: 0xe4d2b0, pants: 0x40352c, boots: 0x30251b, hat: 'cap', hatColor: 0x1f2c40, seed: 141 },
    lines: [
      'Every lot on this board is a hunter waiting for gold. Use the filters, you will be here all day otherwise.',
      'Listings stand three days. Unsold lots come back to you at collection.',
    ],
  },
  {
    id: 'mirela', name: 'Mirela Quill', title: 'Exchange Clerk', at: [9.4, -8.6], service: 'exchange',
    look: { skin: 0xb07850, hair: 0x5a2a1a, hairStyle: 'long', tunic: 0x6a3030, sleeve: 0xf0e6cc, pants: 0x3a2c22, boots: 0x2a1e16, belt: true, seed: 142 },
    lines: [
      'Sold something? Your gold waits here until you collect it, less the house fee.',
      'Check the going rate before you price. A fair lot sells by supper.',
    ],
  },
];

const HAWKERS = [
  { id: 'brann', name: 'Brann', title: 'Scale tender', at: [14.6, 4], lines: ['Budgefang scale, fresh off the plains! Find it on the ledger.', 'Volcanum hide, warm to the touch. Ask the brokers.'], look: { skin: 0xc58a5e, hair: 0x1a120e, beard: true, tunic: 0x3a7a3a, sleeve: 0x6a5438, pants: 0x3a342c, boots: 0x2a241c, seed: 143 } },
  { id: 'yeva', name: 'Yeva', title: 'Gem tender', at: [-14.6, 4], lines: ['Crystals from the deep wells! Shine like a coin.', 'Everything here is on the ledger. Search for what you need.'], look: { skin: 0xe0b890, hair: 0xd8a040, hairStyle: 'long', tunic: 0x5b3d86, sleeve: 0xe4d4f6, pants: 0x2a2440, boots: 0x1c1830, seed: 144 } },
];

const SHOPPERS = [
  ['pell', 'Pell', 'Hunter', 0x8a5a34, 0x4a3a2c, 145, ['I came for a helm and I am leaving with three.']],
  ['sorn', 'Sorn', 'Hunter', 0x2a5a9a, 0x2a2420, 146, ['Someone listed Snow Yeti fur under the going rate. Gone in a breath.']],
  ['ilsa', 'Ilsa', 'Trader', 0x9a2a5a, 0x3a2c22, 147, ['Price per unit, always check the price per unit.']],
  ['dov', 'Dov', 'Porter', 0x6a5438, 0x3a342c, 148, ['These crates do not carry themselves.']],
  ['marra', 'Marra', 'Hunter', 0x3a7a3a, 0x40352c, 149, ['I sold a Darksycle blade this morning. Paid for a week of potions.']],
  ['quint', 'Quint', 'Collector', 0xd8a22a, 0x2a2420, 150, ['I collect monster parts. Every family, every grade.']],
  ['tamsin', 'Tamsin', 'Hunter', 0x1f2c40, 0x30251b, 151, ['The fee is fair. The Exchange keeps the lots safe until they sell.']],
  ['oren', 'Oren', 'Apprentice', 0xc8402f, 0x3a2c22, 152, ['My master sent me for copper ore. Lots of copper ore.']],
  ['vela', 'Vela', 'Hunter', 0x2f8f86, 0x2a2420, 153, ['Filter by monster, then by level. That is how you find good gear.']],
  ['hask', 'Hask', 'Hunter', 0x5a4438, 0x1c1612, 154, ['Busiest square this side of the moat.']],
];

const SKINS = [0xd8a882, 0xc58a5e, 0xe0b890, 0xb07850, 0x8a5a3a, 0xf0c8a0];
const HAIRS = [0x2a1a14, 0x5a2a1a, 0xd8a040, 0x1a120e, 0x8a8e94, 0x6a4a2a];

function placePeople(world) {
  const P = EXCHANGE;
  world.npcSpots ||= {};
  const folk = [];
  const add = (p, sx, sz, extra = {}) => {
    const spot = 'exchange-' + p.id;
    world.npcSpots[spot] = { x: sx, z: sz };
    folk.push({ id: 'exchange_' + p.id, name: p.name, title: p.title, spot, yaw: Math.atan2(P.x - sx, P.z - sz), look: p.look, lines: p.lines, service: p.service, roam: null, ...extra });
  };
  for (const b of BROKERS) add(b, P.x + b.at[0], P.z + b.at[1], b.id === 'odila' ? { yaw: 0 } : {});
  for (const h of HAWKERS) add(h, P.x + h.at[0], P.z + h.at[1]);
  const roam = [{ x0: P.x - 14, z0: P.z - 8, x1: P.x + 14, z1: P.z + 15 }];
  SHOPPERS.forEach(([id, name, title, tunic, pants, seed, lines], i) => {
    const look = { skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 5) % HAIRS.length], hairStyle: i % 3 === 0 ? 'long' : 'short', beard: i % 4 === 1, tunic, sleeve: shade(tunic, 1.25), pants, boots: 0x2a1e16, belt: i % 2 === 0, seed };
    const a = (i / SHOPPERS.length) * TAU;
    add({ id, name, title, look, lines }, P.x + Math.cos(a) * 13.6, P.z + 3 + Math.sin(a) * 9, { roam });
  });
  world.exchange.folk = folk;
}

/* --------------------------------- dressing --------------------------------- */

/** Angles (from the plaza centre, atan2 of dz, dx) of the gaps: the hall approach and the road mouth. */
const ROAD_ANGLE = Math.atan2(EXCHANGE.road.bz - EXCHANGE.z, EXCHANGE.road.bx - EXCHANGE.x);
const angGap = (a, center, w) => Math.abs(Math.atan2(Math.sin(a - center), Math.cos(a - center))) < w;

/** `kit` is Gilantre's prop kit (benches, carts). */
export function dressExchange(world, kit = {}) {
  const K = exchangeModels();
  const P = EXCHANGE;
  const m = world.models;
  const placed = { stalls: 0, boards: 0, lamps: 0, pennants: 0 };
  world.exchange = { x: P.x, z: P.z, r: P.flat, hall: { ...P.hall }, folk: [], placed };
  const at = (a, r) => [P.x + Math.cos(a) * r, P.z + Math.sin(a) * r];
  const face = (x, z) => Math.atan2(P.x - x, P.z - z);
  const put = (parts, x, z, rot, scale, o = {}) => {
    if (!parts) return false;
    if (o.check !== false && !world.free(x, z, o.r ?? 0.8)) return false;
    world.putAt(parts, x, z, rot, scale, o.opts);
    if (o.collide) world.circle(x, z, o.collide);
    if (o.occ) world.occupy(x, z, o.occ);
    return true;
  };

  // The hall closes the north side; its steps come down toward the fountain.
  const H = P.hall;
  world.putAt(K.hall, H.x, H.z, 0, 1);
  world.box(H.x, H.z - 0.4, H.hw, H.hd - 0.2);
  world.occupy(H.x, H.z, 8.5);
  world.lightSpots.push({ x: H.x, y: world.heightAt(H.x, H.z) + 3.6, z: H.z + H.hd + 0.6, color: 0xffd27a });

  // The coin fountain at the heart, benches around it.
  put(K.fountain, P.x, P.z + 1, 0, 1, { check: false, collide: 2.1, occ: 3.4 });
  world.lightSpots.push({ x: P.x, y: world.heightAt(P.x, P.z) + 3, z: P.z + 1, color: 0xffe08a });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const [x, z] = [P.x + Math.cos(a) * 4.6, P.z + 1 + Math.sin(a) * 4.6];
    put(kit.bench, x, z, Math.atan2(P.x - x, P.z + 1 - z), 1, { r: 0.4, collide: 0.4, occ: 0.7 });
  }

  // Ledger boards beside the hall steps, where the brokers stand.
  for (const sx of [-1, 1]) {
    if (put(K.board, P.x + sx * 9.4, P.z - 10.4, 0, 1, { check: false, collide: 0.9, occ: 2.4 })) placed.boards++;
  }

  // Inner ring of stalls, facing out onto the market street; outer ring facing in.
  let g = 0;
  const stall = (a, r, outward) => {
    if (angGap(a, NORTH, 0.62) || angGap(a, ROAD_ANGLE, 0.34)) return;
    const [x, z] = at(a, r);
    const rot = face(x, z) + (outward ? Math.PI : 0);
    if (!world.free(x, z, 1.6)) return;
    world.putAt(K.stalls[g % K.stalls.length], x, z, rot, 1);
    g++;
    world.circle(x, z, 1.4);
    world.occupy(x, z, 2.1);
    placed.stalls++;
  };
  for (const off of [0.72, 1.1, 1.84, 2.22, 2.96, 4.36, 4.74, 5.42]) stall(NORTH + off, 11, true);
  for (let off = 0.7; off < TAU - 0.7; off += 0.272) stall(NORTH + off, 17.2, false);

  // Lamps along the market street, between the rings.
  for (let off = 0.55; off < TAU - 0.5; off += 0.62) {
    const [x, z] = at(NORTH + off, 14.1);
    if (!world.free(x, z, 0.3)) continue;
    world.lamp(x, z);
    world.occupy(x, z, 0.4);
    placed.lamps++;
  }

  // Pennants ring the rim; crates, barrels and sacks behind the outer stalls.
  let pi = 0;
  for (let off = 0.2; off < TAU - 0.1; off += 0.21) {
    const a = NORTH + off;
    if (angGap(a, NORTH, 0.5) || angGap(a, ROAD_ANGLE, 0.22)) continue;
    const [x, z] = at(a, 20.2);
    if (put(K.pennants[pi % K.pennants.length], x, z, -a, 1, { r: 0.2, collide: 0.12, occ: 0.3 })) {
      pi++;
      placed.pennants++;
    }
  }
  for (let k = 0; k < 30; k++) {
    const a = NORTH + 0.6 + hash2(k, 7, 160) * (TAU - 1.2);
    if (angGap(a, ROAD_ANGLE, 0.36)) continue;
    const [x, z] = at(a, 18.9 + hash2(k, 8, 161) * 1.0);
    const roll = hash2(k, 9, 162);
    const parts = roll > 0.66 ? m.crate?.[k % 2] : roll > 0.33 ? m.barrel?.[k % 2] : K.sacks[k % 2];
    put(parts, x, z, roll * 6, 1, { r: 0.45, collide: 0.35, occ: 0.5 });
  }

  // Carts by the road mouth, unloading for the tenders.
  for (const [dx, dz, rot] of [[-15.6, 9.6, 0.9], [-6.2, 18.4, 2.4]]) {
    put(kit.cart, P.x + dx, P.z + dz, rot, 0.9, { r: 1.2, collide: 0.9, occ: 1.6 });
  }

  // The arch where the Exchange road leaves the east road, and a sign for travellers.
  const R = P.road;
  const ax = R.ax + (R.bx - R.ax) * 0.38;
  const az = R.az + (R.bz - R.az) * 0.38;
  const along = Math.atan2(R.bx - R.ax, R.bz - R.az);
  world.putAt(K.arch, ax, az, along, 1);
  const px = Math.cos(along);
  const pz = -Math.sin(along);
  world.circle(ax + px * 2.9, az + pz * 2.9, 0.45);
  world.circle(ax - px * 2.9, az - pz * 2.9, 0.45);
  world.occupy(ax, az, 3.4);
  world.lightSpots.push({ x: ax, y: world.heightAt(ax, az) + 4.8, z: az, color: 0xffd080 });
  if (m.sign && world.free(R.ax - 1.5, R.az + 3, 0.5)) {
    world.putAt(m.sign, R.ax - 1.5, R.az + 3, 2.2, 1.05);
    world.circle(R.ax - 1.5, R.az + 3, 0.2);
  }

  // Keep trees and tufts off the square.
  for (let k = 0; k < 10; k++) {
    const [x, z] = at((k / 10) * TAU, 12);
    world.occupy(x, z, 9.5);
  }
  world.occupy(P.x, P.z, 9);

  placePeople(world);
}

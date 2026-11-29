import { fbm, hash2, lerp, smoothstep } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, ZONE } from './terrain.js';
import { jungleFeature, paintJungleCell, dressJungle } from './jungle.js';

/**
 * The western peninsula north of Silverrun Canopy (52): Mistwood Neck (42), giant-tree jungle
 * narrowing between two seas, and Silverleaf (32) at its tip, an elven village of white stone and
 * pale timber round a moonwell. The ground is the same jungle as the Canopy; ring.js shapes the
 * coast, and the village sits on a flattened terrace with a flagstone plaza.
 */

const TAU = Math.PI * 2;
export const PENINSULA_KINDS = ['mistneck', 'silverleaf'];

const CANOPY_DRESS = { giants: 12, broadleaf: 50, palms: 10, bananas: 10, bamboo: 8, bigLeaves: 70, ferns: 66, heliconia: 14, orchids: 28, hibiscus: 6, bushes: 24, mangrove: 4, rocks: 22, boulders: 6 };

export const PENINSULA_SPECS = {
  mistneck: {
    banner: ['The Western Peninsula', 'Mistwood Neck'], jungle: true, shade: 0.07, forest: 0.85, amp: 2.7, base: 3.3, seed: 141,
    rim: {},
    knolls: [[60, 40, 9, 2.6], [86, 104, 8, 2.4], [52, 120, 7, 2]],
    pools: [[94, 58, 8, 6]],
    roads: [[[88, 143], [84, 122], [76, 100], [68, 80], [64, 58], [68, 34], [72, 14], [72, 0]]],
    dress: { ...CANOPY_DRESS },
  },
  silverleaf: {
    banner: ['Elven Village', 'Silverleaf'], jungle: true, elven: true, shade: 0.04, forest: 0.8, amp: 2.4, base: 3.3, seed: 142,
    rim: {},
    knolls: [[38, 104, 7, 1.8], [108, 110, 7, 1.8]],
    village: { cx: 72, cz: 70, r: 25, h: 3.5, id: 'silverleaf', name: 'Silverleaf' },
    roads: [[[72, 143], [72, 122], [72, 95]], [[72, 45], [72, 30]]],
    // A stone overlook at the end of the north path, above the sea.
    overlook: { cx: 72, cz: 26, r: 6 },
    dress: { giants: 9, broadleaf: 36, palms: 8, bananas: 4, bamboo: 4, bigLeaves: 50, ferns: 52, heliconia: 12, orchids: 30, hibiscus: 10, bushes: 18, mangrove: 2, rocks: 14, boulders: 4 },
  },
};

/** Terrace and plaza for the village; the overlook pad; then the Canopy's jungle ground. */
export function elvenFeature(h, x, z, spec) {
  const v = spec.village;
  let out = null;
  if (v) {
    const d = Math.hypot(x - v.cx, z - v.cz);
    if (d < v.r + 14) {
      out = { h: lerp(v.h, h, smoothstep(v.r - 1, v.r + 14, d)), kind: 0 };
      h = out.h;
    }
  }
  const o = spec.overlook;
  if (o) {
    const d = Math.hypot(x - o.cx, z - o.cz);
    if (d < o.r + 8) {
      out = { h: lerp(3.5, h, smoothstep(o.r, o.r + 8, d)), kind: 0 };
      h = out.h;
    }
  }
  const j = v && Math.hypot(x - v.cx, z - v.cz) < v.r + 4 ? null : jungleFeature(h, x, z, spec);
  return j || out;
}

/** The village plaza: pale flagstone in rings round the moonwell, moss in the joints, lawn under the houses. */
export function paintElvenCell(out, H, x, z, kind, isPath, n, spec) {
  paintJungleCell(out, H, x, z, kind, isPath, n, spec);
  const i = z * W + x;
  if (out.zone[i] === ZONE.WATER) return;
  const gx = spec.ox + x;
  const gz = spec.oz + z;
  const set = (top, r, g, b) => {
    out.top[i] = top;
    out.tint[i * 3] = r;
    out.tint[i * 3 + 1] = g;
    out.tint[i * 3 + 2] = b;
  };
  const nB = fbm(gx * 0.21, gz * 0.21 + 7, spec.seed + 5, 2);
  const v = spec.village;
  if (v) {
    const d = Math.hypot(x - v.cx, z - v.cz);
    if (d < v.r + 1) {
      out.forest[i] = 0;
      out.zone[i] = ZONE.FIELD;
      const ring = d < 11 || (d > v.r - 4 && d < v.r - 1.5) || isPath;
      if (ring) {
        // Flagstone set in courses round the centre, with a darker joint every few stones.
        const a = Math.atan2(z - v.cz, x - v.cx);
        const joint = Math.floor(d) % 3 === 0 || Math.floor(a * d * 0.5) % 4 === 0;
        set(TILE.FLAGSTONE, joint ? 0.84 : 0.97 + nB * 0.04, joint ? 0.88 : 0.97 + nB * 0.03, joint ? 0.84 : 0.94);
      } else if (nB > 0.72) set(TILE.FLOWER_GRASS, 0.5 + nB * 0.1, 0.82, 0.44);
      else set(TILE.GRASS, 0.46 + nB * 0.1, 0.8, 0.42);
      return;
    }
  }
  const o = spec.overlook;
  if (o && Math.hypot(x - o.cx, z - o.cz) < o.r) {
    out.forest[i] = 0;
    out.zone[i] = ZONE.FIELD;
    set(TILE.FLAGSTONE, 0.95, 0.95, 0.92);
  }
}

/* ------------------------------ the village ------------------------------ */

const pickM = (arr, n) => (arr && arr.length ? arr[n % arr.length] : null);
const angWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function gateAngles(spec) {
  const v = spec.village;
  const out = [];
  for (const road of spec.roads) {
    for (const p of [road[0], road[road.length - 1]]) {
      const d = Math.hypot(p[0] - v.cx, p[1] - v.cz);
      if (Math.abs(d - v.r) < 5) out.push(Math.atan2(p[1] - v.cz, p[0] - v.cx));
    }
  }
  return out;
}

/** Elven folk: tall, fair or silver-haired, in greens, silvers and deep blues. */
export const ELVEN_FOLK = [
  {
    id: 'silverleaf-elder', name: 'Lady Aelwen Silverleaf', title: 'Elder', head: true, scale: 1.08,
    look: { skin: 0xf0d8c4, hair: 0xe8e8f0, hairStyle: 'short', hairLen: 12, ears: 'elf', tunic: 0x2a5a8a, sleeve: 0xd8dde8, pants: 0x1e3a5c, boots: 0xc8ccd6, belt: true, seed: 141 },
    lines: [
      'Welcome to Silverleaf, hunter. You walked the whole neck of the peninsula; few humans do.',
      'Our people came here before the Monster Gate opened, when the giant trees were saplings.',
      'The moonwell keeps the beasts of the jungle from our homes. Drink, if you like. It tastes of rain.',
    ],
  },
  {
    id: 'silverleaf-warden', name: 'Thalion', title: 'Warden', stand: [-6, 8],
    look: { skin: 0xe6c8b0, hair: 0xd8b04a, hairStyle: 'short', hairLen: 10, ears: 'elf', tunic: 0x2e6a3a, sleeve: 0x2e6a3a, pants: 0x3a3020, boots: 0x5a4a30, belt: true, bracer: true, seed: 142 },
    lines: [
      'I keep watch from the tower. Tigers come up the neck from the Canopy now and then.',
      'Mistwood Neck is the only way in by land. The sea guards the rest.',
    ],
  },
  {
    id: 'silverleaf-weaver', name: 'Ilyra', title: 'Silkweaver', roam: true,
    look: { skin: 0xf2dcc8, hair: 0x3a2a4a, hairStyle: 'short', hairLen: 12, ears: 'elf', tunic: 0x8a4ab0, sleeve: 0xe8e0f0, pants: 0x4a2a6a, boots: 0xc8ccd6, seed: 143 },
    lines: [
      'The silk is from moths that only fly on the north shore, on nights with no moon.',
      'Look out from the overlook north of the village. On a clear day you can see whales.',
    ],
  },
  {
    id: 'silverleaf-singer', name: 'Faelor', title: 'Singer', roam: true,
    look: { skin: 0xe8ccb4, hair: 0xa8b8c8, hairStyle: 'short', hairLen: 6, ears: 'elf', tunic: 0x2a8a8a, sleeve: 0x2a8a8a, pants: 0x1e4a4a, boots: 0x6a5a40, seed: 144 },
    lines: [
      'We sing to the trees at dusk. They have long memories, and they like to be reminded of themselves.',
      'Silverrun Canopy was ours once, before the temple there fell to ruin.',
    ],
  },
  {
    id: 'silverleaf-child', name: 'Nimri', title: 'Child', roam: true, scale: 0.7,
    look: { skin: 0xf2dcc8, hair: 0xe8d070, hairStyle: 'short', hairLen: 4, ears: 'elf', tunic: 0x4aa86a, sleeve: 0x4aa86a, pants: 0x2a5a3a, boots: 0x6a5a40, seed: 145 },
    lines: ['Your ears are round! Do you hear less? Can you hear the trees at all?'],
  },
];

function dressVillage(world, land, spec, E, J) {
  const v = spec.village;
  const data = land.data;
  const cx = land.x0 + v.cx + 0.5;
  const cz = land.z0 + v.cz + 0.5;
  const gates = gateAngles(spec);
  const nearGate = (a, w) => gates.some((g) => Math.abs(angWrap(a - g)) < w);
  const ptAt = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  const onPath = (x, z) => {
    const lx = Math.floor(x - land.x0);
    const lz = Math.floor(z - land.z0);
    return lx < 0 || lz < 0 || lx >= W || lz >= W || data.pathMask[lz * W + lx] === 1;
  };
  const put = (parts, x, z, rot, scale, o = {}) => {
    if (!parts) return false;
    if (o.free !== false && !world.free(x, z, o.r ?? 1)) return false;
    world.putAt(parts, x, z, rot, scale, o.opts);
    if (o.collide) world.circle(x, z, o.collide);
    if (o.occ) world.occupy(x, z, o.occ);
    if (o.light) world.lightSpots.push({ x, y: world.heightAt(x, z) + o.light[1], z, color: o.light[0] });
    return true;
  };
  const facing = (x, z) => Math.atan2(cx - x, cz - z);
  const elves = (world.elves ||= { villages: [], folk: [] });
  const info = { id: v.id, name: v.name, x: cx, z: cz, r: v.r };
  elves.villages.push(info);
  // The ambient system builds villagers from the tribe list; the elves join it.
  const tribe = (world.tribe ||= { villages: [], smoke: [], folk: [] });

  // The moonwell at the heart, with four lanterns and benches facing it.
  put(pickM(E.elvenMoonwell, 0), cx, cz, 0, 1, { r: 3.4, collide: 2.6, occ: 4, light: [0x9ad8ff, 1.6] });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const [x, z] = ptAt(a, 6.2);
    put(pickM(E.elvenLantern, 0), x, z, a, 1, { r: 0.5, collide: 0.2, occ: 0.5, light: [0xc8f0ff, 2.6] });
    const [bx, bz] = ptAt(a + Math.PI / 4, 7.4);
    if (!onPath(bx, bz)) put(pickM(E.elvenBench, 0), bx, bz, -a - Math.PI / 4 - Math.PI / 2, 1, { r: 0.7, collide: 0.5, occ: 0.8 });
  }

  // The hall faces down the main road from the far side of the plaza.
  const main = gates[0] ?? Math.PI / 2;
  const hallA = main + Math.PI;
  const [hx, hz] = ptAt(hallA, v.r - 9);
  const hallRot = facing(hx, hz);
  put(pickM(E.elvenHall, 0), hx, hz, hallRot, 1, { r: 4, free: false });
  for (const s of [-3.2, 0, 3.2]) world.circle(hx + Math.cos(hallRot) * s, hz - Math.sin(hallRot) * s, 3);
  world.occupy(hx, hz, 8);
  // Memorial spires of the founders flank the hall steps.
  for (const s of [-1, 1]) {
    const fx = hx + Math.sin(hallRot) * 6.8 + Math.cos(hallRot) * s * 4.6;
    const fz = hz + Math.cos(hallRot) * 6.8 - Math.sin(hallRot) * s * 4.6;
    put(pickM(E.elvenStatue, s > 0 ? 0 : 1), fx, fz, hallRot, 1, { r: 0.9, collide: 0.6, occ: 1 });
  }

  // Houses and a watchtower round the ring.
  let houses = 0;
  const slots = 11;
  for (let k = 0; k < slots; k++) {
    const a = main + ((k + 0.5) / slots) * TAU;
    if (nearGate(a, 0.42) || Math.abs(angWrap(a - hallA)) < 0.75) continue;
    const rr = v.r - 7 + ((k * 5) % 3) * 0.6;
    const [x, z] = ptAt(a, rr);
    if (onPath(x, z)) continue;
    const tower = k === 2;
    const parts = tower ? pickM(E.elvenTower, 0) : pickM(E.elvenHouse, k);
    const okk = put(parts, x, z, facing(x, z), tower ? 1 : 0.95 + (k % 2) * 0.06, tower ? { r: 2.4, collide: 1.9, occ: 2.8, light: [0xc8f0ff, 9] } : { r: 3.4, collide: 2.5, occ: 3.6 });
    if (!okk) continue;
    if (tower) info.tower = { x, z };
    else houses++;
    // A planter of flowers or a lantern beside each door.
    const side = a + (k % 2 ? 0.3 : -0.3);
    const [px, pz] = ptAt(side, rr - 3.8);
    if (k % 2) put(pickM(E.elvenPlanter, k), px, pz, facing(px, pz), 1, { r: 0.8, collide: 0.5, occ: 0.9 });
    else put(pickM(E.elvenLantern, 0), px, pz, a, 0.85, { r: 0.4, collide: 0.15, occ: 0.4, light: [0xc8f0ff, 2.2] });
  }
  info.houses = houses;

  // A low wall of white stone with silver caps, broken by arched gates where the roads come in.
  const R = v.r + 1.5;
  const segLen = 4;
  const nSeg = Math.round((TAU * R) / segLen);
  for (let k = 0; k < nSeg; k++) {
    const a = (k / nSeg) * TAU;
    if (nearGate(a, 0.2)) continue;
    const [x, z] = ptAt(a, R);
    if (onPath(x, z)) continue;
    world.putAt(pickM(E.elvenWall, 0), x, z, -a - Math.PI / 2, 1);
    world.circle(x, z, 0.9);
    world.circle(x + Math.sin(a) * 1.4, z - Math.cos(a) * 1.4, 0.7);
    world.circle(x - Math.sin(a) * 1.4, z + Math.cos(a) * 1.4, 0.7);
    world.occupy(x, z, 2);
  }
  for (const g of gates) {
    const [x, z] = ptAt(g, R + 0.3);
    world.putAt(pickM(E.elvenArch, 0), x, z, -g - Math.PI / 2, 1);
    for (const s of [-1, 1]) {
      const px = x - Math.sin(g) * s * 2.9;
      const pz = z + Math.cos(g) * s * 2.9;
      world.circle(px, pz, 0.6);
    }
    world.lightSpots.push({ x, y: world.heightAt(x, z) + 4.6, z, color: 0xc8f0ff });
    world.occupy(x, z, 3.4);
  }

  // Flowers and ferns along the inside of the wall.
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU + 0.05;
    if (nearGate(a, 0.3)) continue;
    const [x, z] = ptAt(a, v.r - 0.8 + (k % 3) * 0.4);
    if (onPath(x, z)) continue;
    const kind = k % 4;
    const parts = kind === 0 ? pickM(J.orchids, k) : kind === 1 ? pickM(J.heliconia, k) : kind === 2 ? pickM(J.ferns, k) : pickM(J.hibiscus, k);
    put(parts, x, z, k * 1.3, 0.8, { r: 0.6, occ: 0.5, opts: { cover: true } });
  }

  // The overlook: a ring of lanterns and a bench above the sea.
  const o = spec.overlook;
  if (o) {
    const ox = land.x0 + o.cx + 0.5;
    const oz = land.z0 + o.cz + 0.5;
    put(pickM(E.elvenBench, 0), ox, oz - 1.5, Math.PI, 1, { r: 0.7, collide: 0.5, occ: 0.8 });
    for (const s of [-1, 1]) put(pickM(E.elvenLantern, 0), ox + s * 3.6, oz, 0, 1, { r: 0.4, collide: 0.15, occ: 0.4, light: [0xc8f0ff, 2.6] });
    info.overlook = { x: ox, z: oz };
  }

  // Villagers: the elder waits on the hall steps, the warden by the tower path; the rest wander the plaza.
  const roam = [{ x0: cx - 11, z0: cz - 11, x1: cx + 11, z1: cz + 11 }];
  for (const p of ELVEN_FOLK) {
    const spot = 'elf-' + p.id;
    let [sx, sz] = p.stand ? [cx + p.stand[0], cz + p.stand[1]] : [cx + (hash2(p.look.seed, 1, 3) - 0.5) * 12, cz + (hash2(p.look.seed, 2, 3) - 0.5) * 12];
    if (p.head) [sx, sz] = [hx + Math.sin(hallRot) * 7.6, hz + Math.cos(hallRot) * 7.6];
    world.npcSpots[spot] = { x: sx, z: sz };
    const folk = { id: p.id, name: p.name, title: p.title, spot, yaw: Math.atan2(cx - sx, cz - sz), roam: p.roam ? roam : null, scale: p.scale, look: p.look, lines: p.lines };
    tribe.folk.push(folk);
    elves.folk.push(folk);
  }
}

export function dressElven(world, land, spec) {
  const J = world.models.jungle;
  if (!J) return;
  const shareProps = world.instanceProps;
  world.instanceProps = true;
  try {
    if (spec.village) dressVillage(world, land, spec, J, J);
  } finally {
    world.instanceProps = shareProps;
  }
  // The giant-tree jungle round about, thinning near the village.
  const v = spec.village;
  const o = spec.overlook;
  const density = v
    ? (lx, lz) => Math.min(smoothstep(v.r + 2, v.r + 16, Math.hypot(lx - v.cx, lz - v.cz)), o ? smoothstep(o.r + 2, o.r + 12, Math.hypot(lx - o.cx, lz - o.cz)) : 1)
    : null;
  dressJungle(world, land, { ...spec, density });
}

import { GID_CAMP, gidToWorld } from '../data/gidra.js';
import { hash3 } from '../engine/voxel.js';
import { buildLantern, buildLogBench } from './campScenery.js';
import { Joiner, SKIN, pieces, shade } from './joinery.js';
import { buildTeaTable } from './jadeProps.js';
import { buildBanner, buildBedroll, buildBookTable } from './trainerCamps.js';
import { buildTent } from './tentModel.js';
import { buildFishCrates } from './windwardModels.js';
import { placeCampFire } from './woodFire.js';

/**
 * The camp on the grass behind Hydra's Landing, where the three who send hunters to Gidra's raids live (src/data/gidraQuests.js):
 * Odalys Wren and her chart, Lanying Marsh and her tea, and Hob Marlow, the cook of the Ninth Wave, with a pot for fifteen.
 */
const WOOD = 0x6b4325, TAU = Math.PI * 2;

/** The chart of Gidra on an easel: four necks, four heads and a tail, inked on a sheet with curled corners. Faces +z. */
export function buildChartEasel(seed = 1) {
  const K = new Joiner(seed);
  const lean = (y, z = 0) => z - (y - 0.55) * 0.14;
  for (const s of [-1, 1]) K.bar([s * 0.62, 0, 0.16], [s * 0.2, 2.35, -0.2], 0.07, 0.05, WOOD, { stuff: SKIN.WOOD });
  K.bar([0, 0, -0.95], [0, 2.2, -0.24], 0.07, 0.05, shade(WOOD, 0.85), { stuff: SKIN.WOOD });
  K.bar([-0.72, 0.72, 0.1], [0.72, 0.72, 0.1], 0.05, 0.14, shade(WOOD, 1.1), { stuff: SKIN.WOOD });
  K.rod([-0.03, 2.28, -0.16], [0.03, 2.28, -0.16], 0.05, 0xb98a35, { stuff: SKIN.BRASS });
  const at = (u, v, out = 0) => { const y = 0.78 + v * 1.16; return [u * 0.86, y, lean(y, 0.07) + out + 0.03 * Math.abs(u) ** 6 * (1 - v)]; };
  K.boards([-0.93, 0.74, lean(0.74, 0.045)], [1.86, 0, 0], [0, 1.24, -0.174], 4, 0.03, (k) => shade(0x7a4d2b, 0.94 + (k % 2) * 0.1));
  K.cloth(10, 8, (i, j) => at(i / 5 - 1, 1 - j / 8, 0.012), (i, j) => shade(0xd8c79c, 0.93 + hash3(i, j, seed, 71) * 0.1), { stuff: SKIN.PLASTER });
  // The island: a body, four necks with a head on each, a coiled tail; the sea lines round it and a rose.
  K.of(SKIN.DARK);
  const ink = (pts, r, c) => K.line(pts.map(([u, v]) => at(u, v, 0.026)), r, c, { sides: 4, stuff: SKIN.DARK });
  const [INK, RED, SEA] = [0x3a2c26, 0xa8322e, 0x2f6f86];
  ink([[-0.2, 0.36], [0, 0.44], [0.2, 0.4], [0.24, 0.3], [0.02, 0.24], [-0.18, 0.28], [-0.2, 0.36]], 0.012, INK);
  for (const neck of [[[-0.18, 0.38], [-0.38, 0.52], [-0.46, 0.68], [-0.64, 0.76], [-0.78, 0.7]], [[-0.05, 0.43], [-0.12, 0.6], [-0.06, 0.74], [-0.14, 0.86], [-0.3, 0.84]],
    [[0.1, 0.43], [0.2, 0.58], [0.16, 0.72], [0.28, 0.84], [0.44, 0.82]], [[0.22, 0.36], [0.42, 0.44], [0.54, 0.58], [0.7, 0.64], [0.82, 0.56]]]) ink(neck, 0.015, INK);
  ink([[-0.16, 0.28], [-0.36, 0.18], [-0.58, 0.16], [-0.72, 0.28], [-0.62, 0.4], [-0.5, 0.34]], 0.011, INK);
  for (const [u, v] of [[-0.72, 0.74], [-0.24, 0.85], [0.78, 0.6]]) { ink([[u - 0.05, v - 0.045], [u + 0.05, v + 0.045]], 0.011, RED); ink([[u - 0.05, v + 0.045], [u + 0.05, v - 0.045]], 0.011, RED); }
  for (const [u, v, w] of [[0.5, 0.2, 0.22], [0.58, 0.14, 0.16], [-0.86, 0.5, 0.09], [0.55, 0.3, 0.1], [-0.84, 0.1, 0.12]]) ink([[u - w, v], [u - w / 2, v + 0.018], [u, v], [u + w / 2, v + 0.018], [u + w, v]], 0.007, SEA);
  K.of();
  // Notes pinned round the edge, and the ruler that she puts across them.
  for (const [u, v, r, c] of [[-0.98, 0.86, 0.2, 0xe8dfc4], [0.98, 0.3, -0.24, 0xdccfa6], [0.97, 0.9, 0.12, 0xe8dfc4]]) {
    K.in(at(u, v, 0.05), { roll: r }, () => { K.box(-0.13, -0.17, 0, 0.13, 0.03, 0.006, c, { stuff: SKIN.PLASTER, keep: true }); for (let k = 0; k < 4; k++) K.box(-0.1, -0.03 - k * 0.034, 0.006, 0.02 + (k % 2) * 0.07, -0.022 - k * 0.034, 0.009, INK, { stuff: SKIN.DARK }); K.orb([0, 0.01, 0.014], 0.016, RED, { rows: 3, sides: 6, stuff: SKIN.BARE }); });
  }
  K.in([0.1, 0.79, 0.2], 0.06, () => K.box(-0.4, -0.03, -0.01, 0.4, 0.03, 0.01, 0xc89a4a, { stuff: SKIN.WOOD, keep: true }));
  return pieces(K);
}

/** An iron pot for fifteen on a tripod, with a ladle in it, to stand over a camp fire. */
export function buildStewPot(seed = 1) {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  const top = [0, 2.3, 0];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; K.rod([Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05], [Math.cos(a) * -0.07, 2.42, Math.sin(a) * -0.07], [0.045, 0.035], shade(WOOD, 0.9 + k * 0.08), { sides: 6, stuff: SKIN.WOOD }); }
  K.line([[0.1, 2.22, 0], [0, 2.18, 0.1], [-0.1, 2.26, 0], [0, 2.3, -0.1], [0.1, 2.22, 0]], 0.028, 0xa08a5a);
  K.chain([top, [0, 1.5, 0]], 0.1);
  K.line([[-0.42, 1.14, 0], [-0.3, 1.42, 0], [0, 1.53, 0], [0.3, 1.42, 0], [0.42, 1.14, 0]], 0.02, 0x3a3c42, { stuff: SKIN.IRON });
  K.turn([0, 0.62, 0], 'y', [[0.1, 0], [0.34, 0.08, 0x34363c, SKIN.IRON], [0.47, 0.28, 0x2e3036, SKIN.IRON], [0.45, 0.46, 0x383a42, SKIN.IRON], [0.4, 0.52, 0x42454e, SKIN.IRON], [0.47, 0.56, 0x4c505a, SKIN.IRON], [0.43, 0.575, 0x4c505a, SKIN.IRON], [0.38, 0.5, 0x2a2c30, SKIN.IRON]], { sides: 14 });
  K.turn([0, 1.12, 0], 'y', [[0.39, 0], [0.2, 0.012, 0xb8793a, SKIN.BARE], [0, 0.016, 0xc08544, SKIN.BARE]], { sides: 12 });
  for (let k = 0; k < 9; k++) { const a = k * 2.4; const r = 0.1 + (k % 3) * 0.09; K.chunk([Math.cos(a) * r, 1.14, Math.sin(a) * r], [0.05, 0.03, 0.05], [0xd9862e, 0xe8dcc0, 0x6a8a3a][k % 3], { n: 6, seed: seed + k, stuff: SKIN.BARE }); }
  K.rod([0.2, 1.12, 0.08], [0.5, 1.72, 0.2], 0.02, 0x8a5a30, { stuff: SKIN.WOOD });
  return pieces(K, G);
}

/** A crook with a lantern on it: where the lantern hangs is [0.34, 1.9, 0]. */
function buildCrook(seed = 1) {
  const K = new Joiner(seed);
  K.line([[0, 0, 0], [0.02, 1.2, 0], [0, 2.1, 0], [0.1, 2.42, 0], [0.28, 2.46, 0], [0.34, 2.32, 0]], 0.04, WOOD, { sides: 6, stuff: SKIN.WOOD });
  return pieces(K);
}

const LOOKS = {
  gidra_odalys: { skin: 0x8a5a3c, hair: 0x2a211f, hairStyle: 'long', tunic: 0x3f5a78, sleeve: 0xe4d8bf, pants: 0x4a4038, boots: 0x2a201a, belt: true, seed: 621 },
  gidra_lanying: { skin: 0xe2b48c, hair: 0x1d1a1c, hairStyle: 'long', tunic: 0x8e2f3a, sleeve: 0xc9a14e, pants: 0x2c2a34, boots: 0x231d1a, belt: true, seed: 622 },
  gidra_hob: { skin: 0xd9a47c, hair: 0xb9b2a4, hairStyle: 'short', beard: true, tunic: 0x6a7a5a, sleeve: 0xd9d2c0, apron: 0xe0d6c0, pants: 0x3a3f44, boots: 0x2a2018, belt: true, seed: 623 },
};

/** Who stands where (metres from the middle of the camp, which is its fire), and what they say to a passer-by. */
const FOLK = [
  { id: 'gidra_odalys', name: 'Odalys Wren', title: 'Chartmaker', at: [-5.1, 1.9], yaw: 0.9, lines: [
    'Four necks, four heads and a tail. I did not put them in. I only hold the pencil.',
    'The north-west one has moved its eyebrow since Tuesday. I would like somebody else to say it, just once.',
    'There are three gates on it, one to each of the heads that talks in its sleep. Take nine others. Take a few more than that.',
  ] },
  { id: 'gidra_lanying', name: 'Lanying Marsh', title: 'Tea Merchant', at: [5.3, 1.3], yaw: -1.0, lines: [
    'You are the first customer that I have had on this whole continent. Sit down. It is on the house.',
    'Where there is a stair there is somebody at the top of it. It is only a matter of being announced.',
  ] },
  { id: 'gidra_hob', name: 'Hob Marlow', title: 'Cook of the Ninth Wave', at: [1.7, 1.5], yaw: 0.5, lines: [
    'Fish stew. It was fish stew yesterday too, but that one is what this one is made of.',
    'Do you hear that, over to the east? No. No, nor do I.',
  ] },
];

/** Put the camp up. Called while Gidra is made (world.js), before its ground is raised. */
export function buildGidraCamp(world) {
  const C = gidToWorld(GID_CAMP.u, GID_CAMP.v);
  const put = (parts, dx, dz, turn = 0, r = 0, scale = 1, opts) => {
    world.putAt(parts, C.x + dx, C.z + dz, turn, scale, opts);
    if (r) world.circle(C.x + dx, C.z + dz, r);
  };
  placeCampFire(world, C.x, C.z, 0.3);
  put(buildStewPot(3), 0, 0, 0.35, 1);
  // Three tents in a half ring, their doors to the fire: the chartmaker's, the crew's and the merchant's.
  for (const [dx, dz, main, accent, seed] of [[-7.2, -3.6, 0x2f4a68, 0xd8c79c, 711], [0.2, -8, 0x1f4a52, 0xf2ead3, 712], [7.3, -3.9, 0x7a2430, 0xd9b45a, 713]]) {
    put(buildTent(seed, main, accent), dx, dz, Math.atan2(-dx, -dz), 1.9, 1.1);
  }
  put(buildChartEasel(5), -6.5, 2.5, 1.1, 0.8);
  put(buildBookTable(6), -6.4, 0.2, 1.35, 0.75, 1.2);
  put(buildTeaTable(2), 6.6, 1.9, -1.2, 1.05, 0.82);
  put(buildBanner(8, 0x7a2430, 0xd9b45a), 8.1, 0.2, -1.1, 0.2, 1.2);
  put(buildBanner(9, 0x1f4a52, 0xf2ead3), -3.3, -6.6, 0.4, 0.2, 1.2);
  for (const [dx, dz, turn] of [[-2.9, 1.2, 1.25], [0.1, 3.5, 0.06], [-1.6, -2.9, -0.5]]) put(buildLogBench(Math.round(dx * 7 + 40)), dx, dz, turn, 0.55);
  put(buildBedroll(4, 0x1f4a52), 2.9, -6.1, -0.5, 0, 1.1);
  put(buildFishCrates(5), 3.2, -2.9, -0.6, 0.7);
  for (const [dx, dz, kind, r] of [[4.3, -4.5, world.models.barrel[1], 0.4], [-4.4, -5.2, world.models.crate[0], 0.45], [9, -1.4, world.models.crate[1], 0.45], [8.7, -0.5, world.models.crate[0], 0.42]]) put(kind, dx, dz, dx, r, 1.05);
  for (const [dx, dz, turn] of [[-8.2, 1.3, 0.3], [3.9, 5.6, 2.6], [-3.7, 5.8, 0.5]]) {
    const [x, z] = [C.x + dx, C.z + dz];
    const y = world.footAt(x, z);
    world.place(buildCrook(7), x, y, z, turn, 1);
    world.place(buildLantern(3), x + Math.cos(turn) * 0.34, y + 1.7, z - Math.sin(turn) * 0.34, turn, 1);
    world.circle(x, z, 0.15);
    world.lightSpots.push({ x, y: y + 1.9, z, color: 0xffc766 });
  }
  for (const { at, ...p } of FOLK) {
    (world.npcSpots ||= {})[p.id] = { x: C.x + at[0], z: C.z + at[1] };
    (world.extraFolk ||= []).push({ ...p, spot: p.id, look: LOOKS[p.id] });
  }
}

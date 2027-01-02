import { GID_FERRY as F } from '../data/gidraFerry.js';
import { WATER_Y } from './terrain.js';
import { buildFishCrates, buildMooringLine, buildPierPiece, buildRopeCoil, fishingCutter, pierLamps } from './windwardModels.js';
import { buildBarrel } from './models.js';

/** Hydra's Landing: the pier on Gidra's south shore with the Ninth Wave tied up at it. The port it serves stands above the beach (gidraSettlements.js). */
export function buildGidraLanding(world) {
  const { x, z0, piece, lengths, half, y } = F.pier;
  const z1 = z0 + piece * lengths;
  (world.docks ||= []).push({ x0: x - half, x1: x + half, z0, z1, y });
  // The ship lies alongside the fourth and fifth lengths, to the east.
  for (let i = 0; i < lengths; i++) {
    const berthed = i === 3 || i === 4;
    const opts = i === 0 ? { shore: true, seed: 3 } : i === lengths - 1 ? { head: true, seed: 5 } : berthed ? { berth: -1, tie: [i === 3, i === 4], seed: 7 + i } : { seed: 11 + i, ...(i === 2 && { bird: 1 }) };
    const zc = z0 + piece * (i + 0.5);
    world.place(buildPierPiece(opts), x, y, zc, -Math.PI / 2, 1);
    const [lamp] = pierLamps(opts);
    if (lamp) world.lightSpots.push({ x: x - lamp[2], y: y + lamp[1], z: zc + lamp[0], color: 0xffc766 });
  }
  const sz = z0 + piece * 4;
  const sx = x + half + 2.7;
  world.place(fishingCutter('blue'), sx, WATER_Y, sz, -Math.PI / 2, 1);
  world.box(sx, sz, 1.7, 5.6);
  for (const [from, to] of [[-5.1, -5.3], [5.1, 4.6]]) {
    const a = { x: x + half - 0.3, z: sz + from };
    const b = { x: sx - 1.2, z: sz + to };
    world.place(buildMooringLine(Math.hypot(b.x - a.x, b.z - a.z), WATER_Y + 1.5 - y - 0.2, 0.2), a.x, y + 0.2, a.z, Math.atan2(-(b.z - a.z), b.x - a.x), 1);
  }
  for (const [parts, dx, dz, turn, r] of [[buildFishCrates(4), -1.3, 9, 0.2, 0.6], [buildBarrel(3), -1.35, 10.8, 0, 0.42], [buildRopeCoil(6), 1.3, 33.6, 0, 0]]) {
    world.place(parts, x + dx, y, z0 + dz, turn, 1);
    if (r) world.circle(x + dx, z0 + dz, r);
  }
  // No one walks off its sides but at its landward end.
  for (const s of [-1, 1]) world.box(x + s * (half + 0.02), (z0 + z1) / 2 + 1, 0.12, (z1 - z0) / 2 - 1);
  world.box(x, z1 + 0.1, half, 0.12);
  (world.npcSpots ||= {}).gidraMate = { ...F.mate };
  (world.extraFolk ||= []).push({
    id: 'gidraMate', spot: 'gidraMate', name: 'Tamsin Vane', title: `Mate of the ${F.ship}`, service: 'voyage', voyage: 'gidra_return', prompt: 'sail home',
    yaw: Math.PI / 2,
    look: { skin: 0xb97f58, hair: 0xa8452a, hairStyle: 'long', tunic: 0x7a2f3e, sleeve: 0xe4d8bf, pants: 0x2f3540, boots: 0x231d1a, belt: true, seed: 611 },
    lines: [
      'From the crow\'s nest you can see it whole: four necks, four heads and a tail. We drew it twice, because nobody at home believed the first one.',
      'We thought we had found it empty. Then the lights came on along the shore: whole cities, older than ours, and very polite about it.',
      'Keep to the roads and the signposts see you from town to town. Off them, mind what has teeth, and give a wide berth to any camp with a fence of stakes.',
    ],
  });
}

/** Captain Isolde Vane at Windward Haven, who sails there. */
export function addGidraCaptain(world) {
  (world.npcSpots ||= {}).gidraCaptain = { ...F.captain };
  (world.extraFolk ||= []).push({
    id: 'gidraCaptain', spot: 'gidraCaptain', name: 'Captain Isolde Vane', title: `Master of the ${F.ship}`, service: 'voyage', voyage: 'gidra', prompt: 'sail for Gidra',
    yaw: Math.PI / 2,
    look: { skin: 0xb97f58, hair: 0xd8d2c4, hairStyle: 'long', tunic: 0x1f4a52, sleeve: 0xe4d8bf, pants: 0x2a2f3a, boots: 0x231d1a, hat: 'cap', hatColor: 0x1f4a52, belt: true, seed: 610 },
    lines: [
      'There is land north of the charts. We call it Gidra, for the shape of it: a hydra lying in the sea, with four heads up.',
      'The Ninth Wave goes over when someone wants to see it. No fare. I would rather be believed than paid.',
      'Ask for Rosamere when you land, or Asharra if you like the sun. There are more towns behind those than I have yet walked to.',
    ],
  });
}

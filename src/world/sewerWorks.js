import { CAS_DENS } from '../data/casindoraDens.js';
import { SKIN, pieces } from './joinery.js';
import { archRing, block, roundPath, trio } from './dwarfKit.js';

const stone = [0x665649, 0x8e775b, 0x887563, 0x646058, 0x977453];
const iron = 0x352f31;
const rust = 0x804127;
const copper = 0xb77f40;
const verdigris = 0x38716b;
const lime = 0xbfff56;
const route = new Set(['hub:cistern', 'cistern:warrens', 'warrens:sump', 'outfall:sump']);

function lamp(K, G, x, y, z, color) {
  for (const d of [-1, 1]) {
    K.box(x - 0.2, y + d*0.33 - 0.05, z - 0.2, x + 0.2, y + d*0.33 + 0.05, z + 0.2, iron, { stuff: SKIN.IRON });
    for (const e of [-1, 1]) K.rod([x+d*0.14, y-0.3, z+e*0.14], [x+d*0.14, y+0.3, z+e*0.14], 0.025, copper, { sides: 4 });
  }
  G.box(x-0.13, y-0.3, z-0.13, x+0.13, y+0.3, z+0.13, color);
}

// Repeated stone ribs. The jambs sit in the walls, so the original walkable width stays clear.
function rib(hw, color) {
  const [K, G] = trio(711);
  const path = roundPath(hw, 2.8, { jamb: 6, n: 15, flat: 0.68 });
  archRing(K, path, 0.53, -0.33, 0.33, stone, { proud: 0.05 });
  archRing(K, path, 0.13, -0.39, 0.39, [0x50473c, 0x6a6154]);
  for (const d of [-1, 1]) {
    const x = d * hw;
    for (const y of [0.15, 2.64]) block(K, x - 0.36, y, -0.54, x + 0.36, y + 0.29, 0.54, 0x93846b);
    K.bar([x, 2.72, 0], [x*0.77, 2.72, 0], 0.11, 0.12, iron);
    lamp(K, G, x*0.79, 2.3, 0, color);
  }
  return pieces(K, G);
}

// A flanged pipe runs the length of each bay. Draw them in one batch for the whole network.
function conduit() {
  const [K] = trio(712);
  K.of(SKIN.IRON);
  K.rod([0, 0, -3.51], [0, 0, 3.51], 0.23, rust, { sides: 12 });
  for (const z of [-3.34, 0]) {
    K.rod([0, 0, z - 0.1], [0, 0, z + 0.1], 0.33, verdigris, { sides: 12 });
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3;
      K.rod([0.28*Math.cos(a), 0.28*Math.sin(a), z-0.13], [0.28*Math.cos(a), 0.28*Math.sin(a), z+0.13], 0.036, copper, { sides: 5 });
    }
  }
  return pieces(K);
}

export function sewerBay({ a, b, cx, cz, ux, uz, hw, rot, y }, { yard, model, light, halo }) {
  const color = route.has(a + ':' + b) ? lime : 0xffaf51;
  yard.put(model('rib' + hw + color, () => rib(hw, color)), cx, y, cz, rot);
  for (const d of [-1, 1]) {
    const x = cx + d * uz * hw * 0.79, z = cz - d * ux * hw * 0.79;
    light(x, z, 2.3, color);
    halo(x, z, 2.3, 1.65, color, 0.28, 0.1);
    yard.put(model('sewerPipe', conduit), cx + d * uz * (hw - 0.16), y + 1.62, cz - d * ux * (hw - 0.16), rot);
  }
}

// Bars over a black outfall with a heavy bronze sluice wheel. In the nest the lower bars
// are bitten through, and the missing teeth of the wheel are on the rat's head.
function sluice(broken) {
  const [K, G] = trio(308);
  archRing(K, roundPath(3, 1.65, { n: 17 }), 0.63, -0.38, 0.42, stone, { proud: 0.07 });
  K.of(SKIN.IRON);
  for (let j = -6; j <= 6; j++) {
    const x = j * 0.46;
    const h = 1.65 + Math.sqrt(9 - x*x);
    const cut = broken && Math.abs(j) <= 3 ? 1.85 + 0.35 * Math.sin(j * 5) : 0;
    K.box(x-0.24, 0, -0.36, x+0.24, h, -0.22, 0x100e14);
    K.bar([x + cut*x*0.16, cut, 0], [x, h, 0], 0.15, 0.17, j%2 ? rust : iron);
    if (cut) G.orb([x, 0.4, -0.14], 0.048, 0xee6528);
  }
  K.box(-3, 2.31, 0.04, 3, 2.51, 0.28, 0x5c4634);
  const at = (i, r) => [r * Math.cos(i*Math.PI/12), 2.46 + r * Math.sin(i*Math.PI/12), 0.5];
  K.of(SKIN.BRASS);
  for (let i = 0; i < 24; i++) {
    if (broken && i > 13 && i < 22) continue;
    K.rod(at(i, 1.64), at(i + 1, 1.64), 0.14, i%4 ? verdigris : copper, { sides: 8 });
    if (!(i%3)) K.rod(at(i, 0.1), at(i, 1.87), 0.084, copper, { sides: 7 });
  }
  K.rod([0, 2.46, 0], [0, 2.46, 0.72], 0.34, copper, { sides: 10 });
  for (const s of [-1, 1]) lamp(K, G, s*3.17, 1.62, 0.56, broken ? lime : 0x81eeff);
  return pieces(K, G);
}

function midden() {
  const [K] = trio(324);
  // Crossed driftwood slats, bent ribs and little heaps of lost toll coins.
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    const x = Math.cos(a) * 1.13, z = Math.sin(a) * 0.87, y = 0.08 + (i%5)*0.072;
    K.bar([x-z*0.87, y, z+x*0.7], [x+z*0.87, y+0.12, z-x*0.7], 0.13, 0.09, [0x613b26, 0x946641, 0x604533][i%3], { stuff: SKIN.WOOD });
    K.rod([x*1.36, 0, z*1.47], [x*1.36, y*0.5, z*1.47], 0.1, copper, { stuff: SKIN.BRASS, sides: 8 });
  }
  for (let i = -3; i <= 3; i++) {
    const h = 1.12 - i*i*0.046;
    K.line([[i*0.27, 0, -0.54], [i*0.28, h*0.83, -0.4], [i*0.3, h, 0], [i*0.32, h*0.67, 0.39]], 0.073, 0xc3ac84, { sides: 6 });
  }
  return pieces(K);
}

export function sewerRoom(room, { yard, model, halo, light, air, taken }) {
  const { x, z, r, h, id } = room;
  const nest = id === 'sump';
  // Keep both diagonal approaches clear of barrel scatter and wall dressing, all the way
  // from the centre of each junction to the tunnel mouth.
  if (id === 'outfall' || id === 'warrens') {
    const sump = CAS_DENS.sewers.rooms.find(room => room.id === 'sump');
    const length = Math.hypot(sump.x - x, sump.z - z);
    for (let i = 0; i < r * Math.SQRT2 + 2; i += 2) {
      taken.push({ x: x + (sump.x - x) * i / length, z: z + (sump.z - z) * i / length, r: 1.65 });
    }
  }
  if (nest || id === 'outfall' || id === 'hub' || id === 'kingsdrain') {
    const side = id === 'hub' ? -1 : 1;
    const dx = id === 'hub' ? 6 : 0;
    const back = z - side*(r-0.72);
    const scale = id === 'hub' ? 0.65 : nest ? 1.34 : 1;
    // Reserve the wheel face before dressing the walls with drains and torches.
    for (const d of [-2, 0, 2]) taken.push({ x: x + dx + d*scale, z: back, r: 1.6*scale });
    yard.put(model('sluice' + nest, () => sluice(nest)), x+dx, h, back, side > 0 ? 0 : Math.PI, scale);
    for (const d of [-1, 1]) {
      const color = nest ? lime : 0x81eeff;
      light(x+dx+d*3.17*scale, back+side*scale, 1.62*scale, color);
      halo(x+dx+d*3.17*scale, back+side*scale, 1.62*scale, 2.4, color, 0.29);
    }
  }
  if (nest || id === 'warrens' || id === 'westvault') {
    const bed = model('midden', midden);
    for (const s of [-1, 1]) for (const d of [-1, 1]) {
      yard.put(bed, x + s*(r-2.1), h, z + d*(nest ? 5 : r-2.2), d + s, nest ? 1.15 : 0.8);
    }
    air(room, { color: 0xc8ff6a, n: 34, size: 0.063 });
  }
}

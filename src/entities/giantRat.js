import { Group } from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { RAT, RAT_KIT, SUMP } from '../data/giantRat.js';
import { sculptKit, lit } from './sculptKit.js';
import { greedyMesh } from './greedyMesh.js';
import { makeAreaBoss } from './areaBossAI.js';

const U = 0.046;
const { K, S, newModel, blob, tube, curve, spike } = sculptKit(1.4, U);
const coat = [0x20191f, 0x32242a, 0x493135, 0x674338, 0x895b47, 0xa87a58];
const skin = 0x9c5250;
const tooth = 0xdec599;
const brass = 0xb27b32;
const bile = lit(0xc7ff41);
const { sin, cos, PI } = Math;
// Successive local bends. Let the tail settle onto the floor in a shallow curve.
const BEND = [-0.32, -0.22, 0.08, 0.24, 0.21, 0.11, 0.02, 0.03, 0.03];

// Dark guard hairs over a lighter belly, grouped in short streaks along the spine.
function fur(x, y, z, dx, dy) {
  const n = hash3(x >> 1, y >> 1, (z + y) >> 2, 42);
  return dy < -0.5 ? (n > 0.4 ? 0x896151 : 0x705047)
    : coat[Math.max(0, Math.floor(1.2 + n * 2.1 + dy - (Math.abs(dx) < 0.28 ? 0.9 : 0)))];
}

export function buildGiantRat() {
  const root = new Group();
  const mat = toonMaterial({ vertexColors: true });
  function joint(parent, M, pivot, x, y, z) {
    const part = greedyMesh(M, ...pivot.map(v => v * K), mat, S);
    part.position.set(x * U, y * U, z * U);
    parent.add(part);
    return part;
  }
  const trunk = newModel(40, 44, 62);
  blob(trunk, 20, 18, 21, 16, 15, 20, fur, 3);
  blob(trunk, 20, 20, 39, 14, 16, 19, fur, 5);
  // Clumps of soaked hackles and the remains of an iron collar, with a brass drain tag.
  for (let j = 0; j < 7; j++) {
    const z = 15 + j * 5;
    for (const i of [-1, 0, 1]) spike(trunk, 20 + i * 6, 29 + j * 0.6, z, i * 0.3, 0.7, -1, 8 + (j % 3), 3, coat[1 + (j + i + 1) % 3]);
  }
  for (let i = 0; i < 24; i++) {
    const a = i * PI / 12;
    const x = 20 + sin(a) * 13, y = 20 + cos(a) * 14;
    blob(trunk, x, y, 49, 2.6, 2.6, 3, 0x343137);
    if (!(i % 2)) blob(trunk, x + sin(a) * 2.4, y + cos(a) * 2.4, 49, 1.25, 1.25, 1.25, brass);
  }
  blob(trunk, 20, 3.8, 52, 3.3, 3.6, 1.1, brass);
  blob(trunk, 20, 3.8, 53, 1.4, 1.6, 0.7, bile);
  const chest = joint(root, trunk, [20, 18, 30], 0, 23, -3);
  const skull = newModel(56, 46, 46);
  blob(skull, 28, 18, 15, 13, 12.5, 13, fur);
  blob(skull, 28, 15, 25, 9, 8.5, 12, fur);
  const mouth = newModel(20, 11, 24);
  blob(mouth, 10, 4, 11, 6.3, 3.8, 10, 0x633936);
  blob(mouth, 10, 6, 12, 5, 2.1, 9, 0x491e24);
  blob(mouth, 10, 7, 15, 3.3, 1.4, 5, skin);
  for (const d of [-1, 1]) {
    const x = 28 + d * 12;
    blob(skull, x, 28, 12, 7.5, 9, 3.7, coat[1]);
    blob(skull, x, 28, 14, 6.3, 7.3, 2.7, skin);
    blob(skull, x, 27, 15.8, 4.5, 5, 1.4, 0x5e2b30);
    blob(skull, 28 + d * 9, 15, 20, 6, 7, 6, fur);
    for (let j = 0; j < 4; j++) spike(skull, x, 13 + j * 2, 20, d, -0.7, -1, 8, 2.6, coat[2 + j % 3]);
    // Eye sockets under forward sloping brows.
    blob(skull, 28 + d * 8.2, 20, 24, 3.8, 3.2, 3.1, 0x190f15);
    blob(skull, 28 + d * 8.9, 20, 25, 2.6, 1.8, 2.5, lit(0xff540d));
    blob(skull, 28 + d * 9.5, 20.4, 26.5, 1, 1.2, 1, lit(0xffdb65));
    tube(skull, [[28 + 4*d, 21, 27], [x, 25, 20]], 1.8, 3.2, coat[3]);
    blob(skull, 28 + 4*d, 13, 32, 5, 4.5, 5.4, 0x98715a);
    for (let j = -1; j <= 1; j++) {
      tube(skull, curve([28 + 6*d, 13 + j, 34], [28 + 15*d, 15 + j*3, 36], [28 + (23 + j*2)*d, 11 + 6*j, 32 - j*3]), 0.54, 0.24, 0xceb598);
    }
    tube(skull, curve([28 + d*2.2, 12, 35], [28 + d*2, 5, 37], [28 + d*1.8, 3, 34]), 1.95, 1.3, t => t < 0.35 ? 0xb78957 : tooth);
    spike(mouth, 10 + d*4.3, 6, 17, d*0.1, 1, 0.15, 4, 1.2, tooth);
  }
  blob(skull, 28, 16, 36, 4.4, 2.8, 2.7, 0x48262b);
  for (const d of [-1, 1]) blob(skull, 28 + 2*d, 16, 38, 0.94, 1.1, 0.75, 0x1b1014);
  // Broken brass teeth of a valve wheel worn like a crown.
  for (let j = -3; j <= 3; j++) {
    const x = 28 + j * 2.6, y = 29 - Math.abs(j) * 0.7;
    blob(skull, x, y, 20, 2.4, 2.2, 2.3, brass);
    if (!(j % 2)) spike(skull, x, y, 20, j*0.18, 1, 0.1, j ? 6 : 9, 2.1, 0xd29a4a);
  }
  blob(skull, 28, 29, 22, 1.6, 2.3, 1.1, bile);
  const head = joint(chest, skull, [28, 17, 7], 0, 2, 20);
  const jaw = joint(head, mouth, [10, 6, 3], 0, -9, 10);
  const legs = [];
  for (const rear of [false, true]) for (const side of [-1, 1]) {
    const limb = newModel(18, 31, 29);
    const z = rear ? 13 : 8;
    blob(limb, 9, 20, z, rear ? 8.5 : 6, 10.5, rear ? 11 : 7, fur);
    tube(limb, [[9, 19, z + 3], [9, 9, z - 5], [9, 3, z - 1]], 5.4, 2.4, t => t > 0.7 ? skin : coat[2]);
    blob(limb, 9, 2.7, z + 2, 4, 2, 6.8, skin);
    for (let j = -1; j <= 1; j++) {
      tube(limb, [[9 + j*2, 3, z + 3], [9 + j*3, 1.5, z + 9]], 1.5, 1, 0xc67d6a);
      spike(limb, 9 + j*3, 1.5, z + 9, j*0.2, -0.3, 1, 3, 1, tooth);
    }
    legs.push(joint(root, limb, [9, 20, z], side * (rear ? 12 : 11), 20, rear ? -18 : 13));
  }
  const tail = [];
  for (let i = 0; i < BEND.length; i++) {
    const M = newModel(12, 12, 16);
    const r = 4.5 - i * 0.39;
    tube(M, [[6, 6, 13], [6, 6, 2]], r, r - 0.39, t => t < 0.2 || t > 0.72 ? 0x6f373d : skin);
    const seg = joint(tail.at(-1) || root, M, [6, 6, 13], 0, i ? 0 : 18, i ? -11 : -26);
    tail.push(seg);
  }
  const parts = { chest, head, jaw, legs, tail };
  pose(parts, { c: 0, t: 0, gait: 0, wk: 0, sk: 0 });
  return { root, mat, parts };
}

function pose(p, { c, t, gait, wk, sk, wind, hit, enraged }) {
  const coil = wind ? wk : 0;
  const snap = hit ? sin(PI * sk) : 0;
  const leap = hit === 'rabidpounce' ? snap : 0;
  const spin = hit === 'tailscourge' ? sk : 0;
  p.chest.rotation.x = 0.025 * sin(t * 3) - 0.16 * coil + 0.12 * snap;
  p.chest.position.y = U * (23 + 1.3 * gait * sin(c * 2) - coil * 3);
  p.head.rotation.set(0.05 * sin(t * 4) + snap * 0.25, 0.08 * sin(t * 1.8), 0.025 * cos(t * 3));
  p.jaw.rotation.x = 0.08 + (enraged ? 0.19 : 0) + coil * 0.52 + 0.06 * sin(t * 6);
  p.legs.forEach((leg, i) => {
    const a = c + (i === 1 || i === 2 ? PI : 0);
    leg.rotation.x = 0.52 * gait * sin(a) + (i < 2 ? -0.6 : 0.5) * leap;
    leg.position.y = U * (20 + 3.4 * gait * Math.max(0, cos(a)) - coil * 2);
  });
  p.tail.forEach((seg, i) => {
    seg.rotation.y = (spin ? 0.04 : 0.17 * sin(t * 3 - i * 0.55) + 0.13) + (i === 0 ? coil * 0.65 : 0);
    seg.rotation.x = BEND[i] + 0.012 * cos(t * 3 - i * 0.4);
  });
  return { rootY: leap * 0.9, spin: spin * PI * 2, level: true };
}

export const ratFamily = makeAreaBoss({
  type: 'giantrat', def: { ...RAT, radius: 1.25, gold: [15, 15], build: buildGiantRat },
  scale: 1, kit: RAT_KIT, ring: SUMP.ring, inside: SUMP.inside,
  cooldown: RAT_KIT.cooldown, rage: RAT_KIT.rage,
  roles: { gnash: 'slam', tailscourge: 'stomp', gutterrush: 'rush', rabidpounce: 'slam' },
  fx: { spark: [0xfac880, 0xffecda], burst: [skin, brass, coat[3]], death: [skin, brass, coat[1], 0xa0ba40], plateY: 3.3, deathDur: 2.5, rageText: 'Cornered!' },
  pal: { tele: 0xbbe435, glow: [0xc5fc41, 0xebffad, 0x83ad26, 0xb7dc2d], debris: [0x694738, brass, skin, 0x433e29], dust: 0x724535, arc: { color: brass, hot: tooth }, flare: [0.14, 0.18, 0.01] },
  head: { fwd: 1.98, up: 1.1 },
  body: {
    pose, gone: 1.6, cadence: (_, speed) => 1 + speed * 2.5,
    dead(m, dt, { u, side }) {
      const fall = Math.min(1, u / 0.8);
      m.obj.position.set(m.x, m.y, m.z);
      m.obj.rotation.set(0, m.yaw, 0);
      m.model.root.rotation.z = (side || 1) * fall * 1.55;
      m.model.root.position.y = 0.65 * fall * fall;
      m.model.mat.emissive.setRGB(0, 0, 0);
    },
  },
});

import * as THREE from 'three';
import { BONECHOIR } from '../data/grandBosses.js';
import { BONE_DEN as V } from '../data/gidraDens.js';
import { bedPile } from './easedLand.js';
import { buildLowLand, measures } from './lowLand.js';
import { buildWardedDen } from './wardedDen.js';

/** The Bone Choir, the dream of the fourth head: a drowned church in the ribs of something very large (src/data/gidraDens.js). */
const { GROUND_IN, WALL_IN } = measures(V);
const main = V.rooms.at(-1);
const MOOD = { fog: 0x12303a, bg: 0x06141c, near: 26, far: 100, sky: 0xc8e8e6, ground: 0x2e5458, hemi: 1.45, sun: 0xd8f4ec, sunI: 1 };
const BEDS = bedPile(18, (k) => ({ t: 0.5 + (k % 4) * 0.18, tone: (k * 0.37) % 1, kind: 0, proud: 0.06 + (k % 3) * 0.06 }));
const LAND = {
  rock: BEDS, brow: [[0.4, 0.1, -0.4], [0.1, 0.3, 0.2], [0, 0.2, 1]], head: '',
  ground: `${GROUND_IN} col = rgb(104.0, 100.0, 82.0) * (0.8 + 0.4 * vn(p * 1.3)) * mix(0.6, 1.0, smoothstep(0.0, 1.5, edge)); glow = lin(col) * lamp * 0.6;`,
  walls: `${WALL_IN} vec4 b = bedOf(bed); col = rgb(76.0, 82.0, 74.0) * (0.7 + 0.3 * b.z + 0.3 * n3(w * 2.0)); glow = lin(col) * lamp * 0.5;`,
};
const LIGHT = 0x6af0e0;

function dress(h) {
  for (const r of V.rooms) for (let k = 0; k < 4; k++) h.stand(r, 0.5 + k * 1.57, 2, 0.6, (lx, y, lz) => { h.lamp(lx, 2.6, lz, LIGHT, 11, 1.2); h.halo(lx, y + 2.6, lz, 1.6, LIGHT, 0.3); }, { solid: 0.4 });
}

function ward(h, w, y) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w.half * 2, 5, 0.6), new THREE.MeshBasicMaterial({ color: 0x4af0d8, transparent: true, opacity: 0.5 }));
  frame.position.set(w.x, y + 2.5, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  h.group.add(frame);
  return { set(shut) { frame.visible = shut > 0.02; frame.material.opacity = 0.5 * shut; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildBoneChoir = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: BONECHOIR, mood: MOOD, moodBoss: MOOD, dress, walls() {}, ward,
  land: (ground) => buildLowLand(V, LAND, ground),
  seat: { x: main.x, z: main.z - main.r * 0.7, hw: 4, hd: 4 },
  words: {
    opens: 'The bones let go',
    again: (name) => `${name}: its dead are standing again, and the ribs have closed.`,
    held: (name, left) => `The ribs are locked across the way. ${left} of the dead of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0x4af0d8, dust: 0x4c524a, light: LIGHT,
});

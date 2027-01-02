import * as THREE from 'three';
import { PRISMVAULT } from '../data/grandBosses.js';
import { PRISM_DEN as V } from '../data/gidraDens.js';
import { bedPile } from './easedLand.js';
import { buildLowLand, measures } from './lowLand.js';
import { buildWardedDen } from './wardedDen.js';

/** The Prism Vault, the dream of the first head: a comb of lilac stone where light comes apart into colours (src/data/gidraDens.js). */
const { GROUND_IN, WALL_IN } = measures(V);
const main = V.rooms.at(-1);
const MOOD = { fog: 0x2a2444, bg: 0x0e0a1c, near: 28, far: 108, sky: 0xe0d8f8, ground: 0x54487c, hemi: 1.5, sun: 0xf0e6ff, sunI: 1.1 };
const BEDS = bedPile(18, (k) => ({ t: 0.5 + (k % 4) * 0.18, tone: (k * 0.37) % 1, kind: 0, proud: 0.06 + (k % 3) * 0.06 }));
const LAND = {
  rock: BEDS, brow: [[0.4, 0.1, -0.4], [0.1, 0.3, 0.2], [0, 0.2, 1]], head: '',
  ground: `${GROUND_IN} col = rgb(92.0, 84.0, 116.0) * (0.8 + 0.4 * vn(p * 1.3)) * mix(0.6, 1.0, smoothstep(0.0, 1.5, edge)); glow = lin(col) * lamp * 0.6;`,
  walls: `${WALL_IN} vec4 b = bedOf(bed); col = rgb(74.0, 64.0, 100.0) * (0.7 + 0.3 * b.z + 0.3 * n3(w * 2.0)); glow = lin(col) * lamp * 0.5;`,
};
const LIGHT = 0xc8b0ff;

function dress(h) {
  for (const r of V.rooms) for (let k = 0; k < 4; k++) h.stand(r, 0.5 + k * 1.57, 2, 0.6, (lx, y, lz) => { h.lamp(lx, 2.6, lz, LIGHT, 11, 1.2); h.halo(lx, y + 2.6, lz, 1.6, LIGHT, 0.3); }, { solid: 0.4 });
}

function ward(h, w, y) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w.half * 2, 5, 0.6), new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0.5 }));
  frame.position.set(w.x, y + 2.5, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  h.group.add(frame);
  return { set(shut) { frame.visible = shut > 0.02; frame.material.opacity = 0.5 * shut; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildPrismVault = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: PRISMVAULT, mood: MOOD, moodBoss: MOOD, dress, walls() {}, ward,
  land: (ground) => buildLowLand(V, LAND, ground),
  seat: { x: main.x, z: main.z - main.r * 0.7, hw: 4, hd: 4 },
  words: {
    opens: 'The colours part',
    again: (name) => `${name}: its guards are on their feet, and the light has shut behind you.`,
    held: (name, left) => `The light stands as hard as glass. ${left} of the guards of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0xb79cff, dust: 0x4a4064, light: LIGHT,
});

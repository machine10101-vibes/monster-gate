import * as THREE from 'three';
import { JADECOURT } from '../data/grandBosses.js';
import { JADE_DEN as V } from '../data/gidraDens.js';
import { bedPile } from './easedLand.js';
import { buildLowLand, measures } from './lowLand.js';
import { buildWardedDen } from './wardedDen.js';

/** The Jade Court, the dream of the second head: a walled palace above the clouds (src/data/gidraDens.js). */
const { GROUND_IN, WALL_IN } = measures(V);
const main = V.rooms.at(-1);
const MOOD = { fog: 0x8aa0a8, bg: 0x6a8492, near: 34, far: 128, sky: 0xf4f0e0, ground: 0x6c7c70, hemi: 1.6, sun: 0xffe6c0, sunI: 1.25 };
const BEDS = bedPile(18, (k) => ({ t: 0.5 + (k % 4) * 0.18, tone: (k * 0.37) % 1, kind: 0, proud: 0.06 + (k % 3) * 0.06 }));
const LAND = {
  rock: BEDS, brow: [[0.4, 0.1, -0.4], [0.1, 0.3, 0.2], [0, 0.2, 1]], head: '',
  ground: `${GROUND_IN} col = rgb(112.0, 116.0, 106.0) * (0.8 + 0.4 * vn(p * 1.3)) * mix(0.6, 1.0, smoothstep(0.0, 1.5, edge)); glow = lin(col) * lamp * 0.6;`,
  walls: `${WALL_IN} vec4 b = bedOf(bed); col = rgb(124.0, 58.0, 44.0) * (0.7 + 0.3 * b.z + 0.3 * n3(w * 2.0)); glow = lin(col) * lamp * 0.5;`,
};
const LIGHT = 0xffb45a;

function dress(h) {
  for (const r of V.rooms) for (let k = 0; k < 4; k++) h.stand(r, 0.5 + k * 1.57, 2, 0.6, (lx, y, lz) => { h.lamp(lx, 2.6, lz, LIGHT, 11, 1.2); h.halo(lx, y + 2.6, lz, 1.6, LIGHT, 0.3); }, { solid: 0.4 });
}

function ward(h, w, y) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w.half * 2, 5, 0.6), new THREE.MeshBasicMaterial({ color: 0x7affc0, transparent: true, opacity: 0.5 }));
  frame.position.set(w.x, y + 2.5, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  h.group.add(frame);
  return { set(shut) { frame.visible = shut > 0.02; frame.material.opacity = 0.5 * shut; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildJadeCourt = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: JADECOURT, mood: MOOD, moodBoss: MOOD, dress, walls() {}, ward,
  land: (ground) => buildLowLand(V, LAND, ground),
  seat: { x: main.x, z: main.z - main.r * 0.7, hw: 4, hd: 4 },
  words: {
    opens: 'The gate swings back',
    again: (name) => `${name}: its guards have taken up their posts again, and the gate is barred.`,
    held: (name, left) => `The gate is barred from within. ${left} of the guards of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0x7affc0, dust: 0x7c3a2c, light: LIGHT,
});

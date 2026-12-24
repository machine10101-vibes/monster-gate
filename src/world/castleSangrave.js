import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { CAS_DENS } from '../data/casindoraDens.js';
import { SANGRAVE } from '../data/grandBosses.js';
import { lin } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';

/** Castle Sangrave, under the Sable Gatehouse in the eastern woods (CAS_DENS.sangrave, src/data/grandDens.js). */
const V = CAS_DENS.sangrave;
const LAMP = 0xffa050;
const STAR = 0xff3048;
const MOOD = { fog: 0x1c1420, bg: 0x08050a, near: 24, far: 92, sky: 0xd8e2ff, ground: 0x6a5a48, hemi: 1.24, sun: 0xffe6c0, sunI: 0.85 };
const MOOD_LORD = { fog: 0x30101a, bg: 0x0c0408, near: 34, far: 120, sky: 0xffeccc, ground: 0x9a7038, hemi: 1.36, sun: 0xffe0a8, sunI: 1.1 };

function dress(h) {
  for (const r of V.rooms) h.shed(r.x, r.z, LAMP, r.r * 1.3, 0.9);
}

/** Cut halls: low between the camera and a floor, climbing beyond it. */
function rise({ x, z, cavern }, foot, shelf) {
  for (let d = 1; d <= 5; d++) if (cavern(x, z - d)) return foot;
  for (let d = 1; d <= 7; d++) if (cavern(x, z + d)) return foot + shelf * (d > 3 ? 5 : 4);
  return foot + shelf * 3;
}

const C = Object.fromEntries(Object.entries({ floor: 0x5a5258, rock: 0x2c282e, brass: 0x3a3436, wet: 0x20262c }).map(([k, v]) => [k, lin(v)]));
const paint = ({ open, wet, block, deck, n }) => (wet ? { tile: TILE.STONE, rgb: C.wet } : { tile: TILE.STONE, rgb: (block || deck ? C.brass : open ? C.floor : C.rock).map((c) => c * (0.85 + n * 0.2)) });

const SKIN = `
  if (kind < 0.5) { vec2 e = fract(vW.xz / 2.0); dark = 0.4 * step(min(e.x, e.y), 0.05); }
  else if (kind < 1.5) dark = 0.3 * step(fract(p.y / 1.2), 0.08);`;

function ward(h, w, y) {
  const g = new THREE.Group();
  g.position.set(w.x, y, w.z);
  g.rotation.y = Math.atan2(w.nx, w.nz);
  const bars = new THREE.Mesh(new THREE.BoxGeometry(w.half * 2, 5, 0.3), new THREE.MeshBasicMaterial({ color: STAR, transparent: true, opacity: 0.4, depthWrite: false }));
  bars.position.y = 2.5;
  g.add(bars);
  h.group.add(g);
  return { set(shut) { bars.scale.y = Math.max(0.01, shut); bars.visible = shut > 0.02; } };
}

export function buildCastleSangrave(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V, kit: SANGRAVE, mood: MOOD, moodBoss: MOOD_LORD, dress, walls() {}, paint, rise, skin: { body: SKIN, uniforms: {} }, ward,
    seat: { x: V.rooms.at(-1).x, z: V.rooms.at(-1).z, hw: 8, hd: 8 },
    words: {
      opens: 'The door opens by itself',
      again: (name) => `${name}: those who keep it have risen, and the door is shut.`,
      held: (_name, left) => `The door is held shut from within. ${left} who keep it still stand${left === 1 ? 's' : ''}.`,
    },
    color: STAR, dust: 0xc8b890, light: LAMP,
  });
}

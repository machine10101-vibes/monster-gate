import * as THREE from 'three';
import { VoxelModel } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { greedyMesh } from './greedyMesh.js';

// Each part uses its joint as the origin. Only the two templates own geometry.
const scale = 0.04;
const templates = new Map();
const steel = 0x49546b, edge = 0x9caec7, black = 0x181525, gold = 0xe9a34d;
const leather = 0x693421, copper = 0xb55728, ember = 0xffc13d, jade = 0x50ffda;

function sculpt(dwarf) {
  const root = new THREE.Group();
  const mat = toonMaterial({ vertexColors: true });
  const trim = dwarf ? gold : jade;
  const coat = dwarf ? 0x522627 : 0x402769;
  const skin = dwarf ? 0x93645b : 0x76619b;
  function joint(parent, name, x, y, z) {
    const j = new THREE.Group();
    j.name = name;
    j.position.set(x * scale, y * scale, z * scale);
    parent.add(j);
    return j;
  }
  // Inclusive voxel ranges in local space. Rounded layers bevel the corners of armour and cloth.
  function paint(parent, draw) {
    const grid = new VoxelModel(48, 64, 56);
    function box(cx, y, cz, w, h, d, color, bevel = 0) {
      for (let i = -w; i <= w; i++) for (let k = -d; k <= d; k++) {
        if (Math.abs(i) + Math.abs(k) > w + d - bevel) continue;
        for (let j = 0; j < h; j++) grid.set(24 + cx + i, 36 + y + j, 24 + cz + k, color);
      }
    }
    draw(box);
    parent.add(greedyMesh(grid, 24.5, 36, 24.5, mat, scale));
  }
  const hip = dwarf ? 13 : 21;
  const shoulder = dwarf ? 11 : 15;
  const width = dwarf ? 9 : 6;
  const body = joint(root, 'body', 0, hip, 0);
  paint(body, b => {
    b(0, -1, 0, width - 1, shoulder, 4, coat, 2);
    for (let i = 0; i < 3; i++) {
      b(0, 4 + i * 3, 0, width - 1 + i, 3, 5, i === 1 ? steel : 0x303148, 3);
      b(0, 4 + i * 3, 5, width - 4 + i, 1, 0, dwarf ? copper : edge);
    }
    b(0, 0, 0, width, 3, 5, leather, 2);
    b(0, 0, 6, 2, 3, 0, gold);
    b(0, 1, 6, 1, 1, 0, black);
    if (!dwarf) {
      for (let i = 0; i < 12; i++) b(i - 5, i + 3, 6, 1, 1, 0, black);
      b(0, 13, 0, 8, 4, 6, coat, 4);
      b(0, 13, 7, 1, 2, 0, jade);
      for (let i = 0; i < 23; i++) {
        const w = 6 + Math.floor(i / 6);
        b(0, 13 - i, -6 - Math.floor(i / 8), w, 1, 1, i === 21 ? trim : coat);
      }
    } else {
      b(0, 2, -6, 7, 11, 3, leather, 2);
      for (const x of [-5, 0, 5]) {
        b(x, 3, -9, 1, 11, 1, steel);
        for (const y of [4, 11]) b(x, y, -9, 2, 1, 2, gold, 1);
      }
    }
  });
  paint(joint(body, 'cloth', 0, 0, 0), b => {
    for (let i = 0; i < 8; i++) b(0, -i - 1, 5, 4 - Math.floor(i / 2), 1, 0, i === 5 ? trim : coat);
  });
  paint(joint(body, 'head', 0, shoulder + 1, 1), b => {
    b(0, 0, 0, 6, 11, 5, skin, 2);
    if (dwarf) {
      b(0, 8, 0, 8, 4, 7, steel, 3);
      b(0, 12, 0, 6, 2, 5, steel, 2);
      b(0, 8, 0, 8, 1, 7, gold, 3);
      b(0, 9, 0, 1, 5, 7, copper);
      b(0, -4, 5, 6, 8, 2, 0x421e20, 2);
      for (const x of [-4, 0, 4]) {
        const y = x ? -7 : -10;
        b(x, y, 7, 1, 3 - y, 1, copper);
        b(x, y + 1, 7, 1, 2, 1, gold);
      }
      b(0, 3, 7, 1, 2, 1, skin);
    } else {
      b(0, 1, -3, 7, 12, 4, edge, 2);
      b(0, 9, 0, 7, 4, 6, 0xe9e1ff, 3);
      b(0, 13, 0, 5, 1, 4, edge, 2);
      for (let i = 0; i < 10; i++) b(i - 5, 10 - Math.floor(i / 3), 6, 1, 2, 0, 0xe9e1ff);
      b(0, -1, 4, 5, 6, 2, black, 1);
      b(0, 3, 6, 4, 1, 0, coat);
    }
    for (const s of [-1, 1]) {
      if (!dwarf) {
        for (let i = 0; i < 7; i++) b(s * (6 + i), 4 + i, 1, 0, 5 - Math.floor(i * 0.65), 1, skin);
        b(s * 7, 3, 2, 0, 3, 0, gold);
        b(s * 6, 0, 4, 0, 9, 1, edge);
      }
      b(s * 3, 5, 5, 2, 3, 1, black);
      b(s * 3, 6, 6, 1, 1, 0, dwarf ? ember : jade);
      if (dwarf) b(s * 3, 2, 8, 1, 2, 0, 0xd77936);
    }
  });
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const half = Math.floor(hip / 2);
    const leg = joint(root, 'leg' + side, s * (dwarf ? 5 : 3), hip, 0);
    const r = dwarf ? 4 : 2;
    paint(leg, b => b(0, -half, 0, r, half + 1, 3, black, 1));
    paint(joint(leg, 'knee' + side, 0, -half, 0), b => {
      b(0, half - hip, 0, r, hip - half + 1, 3, steel, 1);
      b(0, half - hip, 1, r, 3, 4, black, 1);
      b(0, -2, 0, r, 1, 3, trim, 1);
    });
    const arm = joint(body, 'arm' + side, s * (width + 3), shoulder, 0);
    const length = dwarf ? 6 : 9;
    paint(arm, b => {
      b(0, -length, 0, r, length, 3, coat, 1);
      b(0, -3, 0, r + 1, 5, 5, steel, 2);
      b(0, -3, 0, r + 1, 1, 5, dwarf ? gold : edge, 2);
      b(0, -1, 5, 1, 1, 0, trim);
    });
    const elbow = joint(arm, 'elbow' + side, 0, -length, 0);
    paint(elbow, b => {
      b(0, -length, 0, r, length + 1, 3, black, 1);
      b(0, -length + 3, 0, r, 4, 3, leather, 1);
      b(0, -length + 4, 0, r, 1, 3, gold, 1);
      if (!dwarf && s > 0) {
        b(0, -14, 0, 0, 6, 0, leather);
        b(0, -14, 0, 1, 1, 4, gold, 1);
        for (let i = 0; i < 14; i++) {
          const z = Math.floor(i * i / 40);
          b(0, -15 - i, z, 0, 1, i < 10 ? 2 : 1, edge);
          b(0, -15 - i, z + (i < 10 ? 2 : 1), 0, 1, 0, jade);
        }
      }
    });
  }
  if (dwarf) {
    const gun = joint(body, 'gun', 10, 6, 3);
    paint(gun, b => {
      for (let z = -5; z <= 22; z++) {
        const ring = z === -4 || z === 6 || z >= 19;
        const radius = ring ? 5 : 4;
        for (let x = -radius; x <= radius; x++) for (let y = -radius; y <= radius; y++) {
          const d = Math.hypot(x, y);
          if (d <= radius + 0.3 && (z < 17 || d >= 3)) b(x, y, z, 0, 1, 0, ring ? gold : z >= 16 ? black : steel);
        }
      }
      b(0, 5, 16, 0, 2, 1, ember);
    });
    joint(gun, 'muzzle', 0, 0, 23);
  }
  root.traverse(o => { if (o.isMesh) o.userData.sharedGeo = true; });
  return root;
}

function build(dwarf) {
  if (!templates.has(dwarf)) templates.set(dwarf, sculpt(dwarf));
  const root = templates.get(dwarf).clone(true);
  const mat = toonMaterial({ vertexColors: true });
  const parts = {};
  root.traverse(o => {
    if (o.name) parts[o.name] = o;
    if (o.isMesh) o.material = mat;
  });
  return { root, mat, parts };
}

export const buildDarkElfScout = () => build(false);
export const buildDarkDwarfCannoneer = () => build(true);

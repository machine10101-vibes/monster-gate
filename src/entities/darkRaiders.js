import * as THREE from 'three';
import { VoxelModel } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { greedyMesh } from './greedyMesh.js';

// Each part uses its joint as the origin. Only the templates own geometry.
const scale = 0.04;
const templates = new Map();
const edge = 0x9caec7, black = 0x181525, gold = 0xe9a34d;
const leather = 0x693421, ember = 0xffc13d, jade = 0x50ffda;

function sculpt(dwarf, specialist) {
  const hunter = dwarf && specialist;
  const rogue = !dwarf && specialist;
  const fur = 0xb69a76, pine = 0x175649, wine = 0x982346, violet = 0xe099ff;
  const steel = hunter ? 0x35494b : rogue ? 0x34304c : 0x49546b;
  const copper = hunter ? 0x632f22 : 0xb55728;
  const root = new THREE.Group();
  const mat = toonMaterial({ vertexColors: true });
  const trim = hunter ? 0x9cfc8a : rogue ? violet : dwarf ? gold : jade;
  const coat = hunter ? pine : rogue ? 0x241a38 : dwarf ? 0x522627 : 0x402769;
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
      b(0, 13, 7, 1, 2, 0, trim);
      if (rogue) {
        for (let i = 0; i < 10; i++) {
          b(4-i, 4+i, 6, 1, 1, 0, wine);
          b(4-i, 4+i, 7, 0, 1, 0, i % 3 ? leather : gold);
        }
        for (const x of [-6,6]) b(x, -1, 5, 1, 4, 1, leather);
        b(0, 13, 0, 8, 3, 6, wine, 3);
        b(0, 14, 7, 2, 2, 0, gold);
        b(0, 14, 8, 1, 2, 0, violet);
      }
      for (let i = 0; i < 23; i++) {
        const w = 6 + Math.floor(i / 6);
        if (rogue) {
          for (const sign of [-1,1]) {
            const spread = Math.max(0, Math.floor((i-9)/3));
            b(sign*(4+spread), 13-i, -7-Math.floor(i/6), 4, 1, 1, i===20 ? gold : wine);
            b(sign*(6+spread), 13-i, -8-Math.floor(i/6), 0, 1, 0, 0x591b3e);
          }
          continue;
        }
        b(0, 13 - i, -6 - Math.floor(i / 8), w, 1, 1, i === 21 ? trim : coat);
      }
    } else {
      if (hunter) {
        for (let x = -8; x <= 8; x++) b(x, 8+Math.abs(x)%3, 0, 0, 5, 6, fur, 0);
        for (let i=0;i<11;i++) b(i-6, i+1, 6, 1, 1, 0, i%3 ? leather : gold);
        b(-6, 0, -7, 4, 13, 3, leather, 2);
        for (const y of [1,10]) b(-6, y, -7, 4, 2, 3, gold, 1);
        for (let i=0;i<4;i++) {
          const x = -9+i*2, y = 19+i%2*3;
          b(x, 12, -7, 0, y-12, 0, edge);
          b(x, y-3, -7, 0, 4, 1, i%2 ? pine : trim);
        }
        return;
      }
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
    if (rogue) {
      // Folded hood with a pointed brow and an open eye line.
      for (let i=0;i<10;i++) {
        const w = 8-Math.floor(i*.72);
        b(0, 9+i, -Math.floor(i*.64), w, 1, w, coat, Math.min(3,w));
      }
      for (let x=-8;x<=8;x++) {
        const y=7+Math.floor(Math.abs(x)*.45);
        b(x,y,7,0,4,1,coat);
        b(x,y,8,0,1,0,Math.abs(x)<2 ? gold : wine);
      }
      for (const x of [-7,7]) b(x,0,5,1,11,2,coat);
      for (let i=0;i<6;i++) b(0,i-1,7,4,1,0,i===4 ? wine : black);
      b(0,8,9,0,2,0,violet);
    }
    if (hunter) {
      for (let i=0;i<6;i++) b(0,9+i,-i,8-i,1,6-i,pine,2);
      b(0,8,0,8,2,7,leather,3);
      for (const x of [-3,3]) {
        b(x,8,7,2,4,1,gold,1);
        b(x,9,8,1,2,0,0x268989);
        b(x-1,10,8,0,1,0,trim);
      }
      for (let i=0;i<10;i++) {
        b(-8-Math.floor(i/3),10+i,-i,1,1,1,i%3 ? fur : 0xeee2c6);
        b(0,1-i,8,1,1,0,i%3 ? 0x8f4c29 : gold);
      }
    }
    for (const s of [-1, 1]) {
      if (!dwarf) {
        for (let i = 0; i < 7; i++) b(s * (6 + i), 4 + i, 1, 0, 5 - Math.floor(i * 0.65), 1, skin);
        b(s * 7, 3, 2, 0, 3, 0, gold);
        b(s * 6, 0, 4, 0, 9, 1, edge);
      }
      b(s * 3, 5, 5, 2, 3, 1, black);
      b(s * 3, 6, 6, 1, 1, 0, specialist ? trim : dwarf ? ember : jade);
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
      if (hunter) {
        for (let x=-5;x<=5;x++) b(x, -2-Math.abs(x)%3, 0, 0, 6, 5, Math.abs(x)%2 ? fur : 0xdac6a0);
      }
      if (rogue) for (let i=0;i<3;i++) b(s*i,-4+i*2,0,3,1,5,i===2 ? gold : edge,2);
    });
    const elbow = joint(arm, 'elbow' + side, 0, -length, 0);
    paint(elbow, b => {
      b(0, -length, 0, r, length + 1, 3, black, 1);
      b(0, -length + 3, 0, r, 4, 3, leather, 1);
      b(0, -length + 4, 0, r, 1, 3, gold, 1);
      if (rogue) {
        b(0,-12,0,0,5,0,leather);
        b(0,-12,0,1,1,3,gold,1);
        for (let i=0;i<11;i++) {
          const z=Math.floor(i*i/26);
          b(0,-13-i,z,0,1,i<8 ? 2 : 1,edge);
          b(0,-13-i,z+1,0,1,0,violet);
          b(0,-13-i,z-1,0,1,0,steel);
        }
      } else if (!dwarf && s > 0) {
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
    const gun = joint(body, 'gun', hunter ? 8 : 10, 6, 3);
    paint(gun, b => {
      if (hunter) {
        b(0,-2,8,2,4,13,leather,1);
        b(0,2,10,1,1,11,steel);
        b(0,3,13,0,1,10,edge);
        for (const z of [0,10,19]) b(0,-2,z,2,5,1,gold,1);
        for (const sign of [-1,1]) for(let x=1;x<=14;x++) {
          const z=17-Math.floor(x*x/25);
          b(sign*x,0,z,0,2,1,x>11 ? gold : steel);
          b(sign*x,2,z,0,1,1,pine);
          b(sign*x,2,2+Math.floor(x*.55),0,1,0,edge);
        }
        for (let i=0;i<4;i++) b(0,3,21+i,Math.floor((3-i)/2),1,0,trim);
        return;
      }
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

function build(dwarf, specialist = false) {
  const key = Number(dwarf) + 2 * Number(specialist);
  if (!templates.has(key)) templates.set(key, sculpt(dwarf, specialist));
  const root = templates.get(key).clone(true);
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

export const buildDarkElfRogue = () => build(false, true);
export const buildDarkDwarfHunter = () => build(true, true);

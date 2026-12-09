import * as THREE from 'three';
import { VoxelModel, hash3, shade, RNG } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { buildBudge } from './budgeModel.js';

function meshFrom(model, size, ox, oy, oz, mat, castShadow = true) {
  const g = model.build(size, ox, oy, oz);
  const grp = new THREE.Group();
  if (g.solid) {
    const m = new THREE.Mesh(g.solid, mat);
    m.castShadow = castShadow;
    grp.add(m);
  }
  if (g.glow) grp.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  return grp;
}

function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.3, yFlat = -99) {
  for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        if (y < yFlat) continue;
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x, y, z, seed) - 0.5) * noise) m.set(x, y, z, typeof color === 'function' ? color(x, y, z, d) : color);
      }
}

/* -------------------------- budge dragon --------------------------- */
/** The Green Budge Dragon. The model, shared by its lava and giant kin, is in budgeModel.js. */
export function buildBudgeDragon() {
  return buildBudge('green');
}

/** The Giant Budge Dragon of the Budge Nest: the Budge Dragon's body, old and mossed over. Drawn far bigger. */
export function buildGiantBudgeDragon() {
  return buildBudge('giant');
}

/** The Lava Budge Dragon of the Volcano Den: the Budge Dragon's body in lava colours. */
export function buildLavaBudgeDragon() {
  return buildBudge('lava');
}

/* ------------------------------ fowl ------------------------------ */
export function buildFowl() {
  const S = 0.07;
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const M = new VoxelModel(16, 16, 18);
  const feather = (x, y, z) => {
    const h = hash3(x, y, z, 12);
    return h > 0.7 ? 0xffffff : h > 0.25 ? 0xf2f2f6 : 0xd9dbe6;
  };
  blob(M, 8, 6.5, 8, 5.4, 4.6, 6, feather, 6, 0.7);
  for (let i = 0; i < 18; i++) {
    const a = hash3(i, 1, 1, 5) * Math.PI * 2;
    const x = Math.round(8 + Math.cos(a) * 5.4);
    const z = Math.round(8 + Math.sin(a) * 6);
    const y = Math.round(5 + hash3(i, 2, 1, 5) * 4);
    M.set(x, y, z, 0xffffff);
  }
  for (let y = 9; y < 15; y++) M.box(7, y, 2, 9, y + 1, 4 + (y > 11 ? 1 : 0), (x, yy, z) => (yy > 11 ? 0xfffaf0 : 0xe8e8f0));
  blob(M, 8, 11, 12.5, 2.8, 2.8, 2.8, feather, 7, 0.4);
  M.box(7, 10, 15, 9, 12, 17, 0xf59a2a);
  M.box(7, 13, 11, 9, 15, 13, 0xe03a3a);
  M.set(6, 11, 14, 0x15101a);
  M.set(10, 11, 14, 0x15101a);
  M.box(6, 0, 7, 7, 3, 8, 0xf59a2a);
  M.box(9, 0, 7, 10, 3, 8, 0xf59a2a);
  M.box(5, 0, 6, 8, 1, 10, 0xf59a2a);
  M.box(8, 0, 6, 11, 1, 10, 0xf59a2a);
  const root = new THREE.Group();
  const body = meshFrom(M, S, 8, 0, 8, mat);
  root.add(body);
  return { root, body, mat, parts: { body } };
}

/* ------------------------------- cow ------------------------------ */
export function buildCow() {
  const S = 0.072;
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const hide = (x, y, z) => (hash3(x >> 1, y, z >> 1, 4) > 0.72 ? 0x2c2622 : 0xf7f4ee);
  const B = new VoxelModel(18, 14, 28);
  B.box(2, 4, 4, 16, 12, 24, hide);
  B.box(3, 12, 6, 15, 13, 22, hide);
  B.box(6, 2, 16, 12, 5, 22, 0xf2b6c4);
  const H = new VoxelModel(14, 12, 14);
  H.box(2, 3, 2, 12, 10, 10, hide);
  H.box(4, 4, 10, 10, 7, 13, 0xf3c2b0);
  H.box(5, 5, 12, 6, 6, 13, 0x2a1c18);
  H.box(8, 5, 12, 9, 6, 13, 0x2a1c18);
  H.set(5, 7, 11, 0x1a1412);
  H.set(9, 7, 11, 0x1a1412);
  H.box(3, 10, 4, 5, 13, 6, 0xe8e2d4);
  H.box(9, 10, 4, 11, 13, 6, 0xe8e2d4);
  const L = new VoxelModel(6, 10, 6);
  L.box(1, 2, 1, 5, 10, 5, hide);
  L.box(1, 0, 1, 5, 2, 5, 0x2a2420);
  const root = new THREE.Group();
  const body = meshFrom(B, S, 9, 4, 14, mat);
  root.add(body);
  const head = meshFrom(H, S, 7, 6, 2, mat);
  head.position.set(0, 8 * S, 12 * S);
  root.add(head);
  const legs = [];
  for (const [x, z] of [[-5, 6], [5, 6], [-5, -6], [5, -6]]) {
    const g = new THREE.Group();
    g.position.set(x * S, 0, z * S);
    g.add(meshFrom(L, S, 3, 0, 3, mat));
    root.add(g);
    legs.push(g);
  }
  const tailM = new VoxelModel(4, 10, 4);
  tailM.box(1, 1, 1, 3, 9, 3, 0x2c2622);
  tailM.box(0, 0, 0, 4, 2, 4, 0xf7f4ee);
  const tailG = new THREE.Group();
  tailG.position.set(0, 9 * S, -10 * S);
  tailG.add(meshFrom(tailM, S, 2, 8, 2, mat));
  root.add(tailG);
  return { root, body, mat, parts: { body, head, legs, tail: tailG } };
}

/* ---------------------------- butterfly --------------------------- */
export function buildButterfly(color) {
  const S = 0.045;
  const W = new VoxelModel(8, 2, 8);
  for (let z = 0; z < 7; z++)
    for (let x = 0; x < 7; x++) {
      const d = Math.hypot(x - 0.5, (z - 3) * 0.9);
      if (d < 5.2) W.set(x, 0, z, hash3(x, z, 1, 3) > 0.8 ? shade(color, 0.7) : (x + z) % 5 === 0 ? 0xffffff : color);
    }
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const g = W.build(S, 0, 0, 3.5);
  const root = new THREE.Group();
  const wingL = new THREE.Group();
  const wingR = new THREE.Group();
  const mk = (flip) => {
    const m = new THREE.Mesh(g.solid, mat);
    m.scale.x = flip;
    return m;
  };
  wingL.add(mk(1));
  wingR.add(mk(-1));
  root.add(wingL, wingR);
  const B = new VoxelModel(2, 2, 6);
  B.box(0, 0, 0, 1, 1, 6, 0x2a1a14);
  const bm = new THREE.Mesh(B.build(S, 0.5, 0.5, 3).solid, mat);
  root.add(bm);
  return { root, wingL, wingR };
}

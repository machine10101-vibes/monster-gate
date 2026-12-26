import * as THREE from 'three';
import { hash3, shade } from '../engine/voxel.js';
import { PIRATE_COVE as V } from '../data/pirateCove.js';

// Static fittings are packed by chamber and material. The timber, rope and rock
// share a single box template, including the sloping spars and lengths of cable.
function fittings() {
  const solid = [], glow = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const box = (x, y, z, w, h, d, c, lit = false, rotation = null) => {
    (lit ? glow : solid).push([x, y, z, w, h, d, c, rotation]);
  };
  const beam = (a, b, size, c) => {
    v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = v.length();
    if (!len) return;
    box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, size, len + 0.025, size, c, false,
      new THREE.Quaternion().setFromUnitVectors(up, v.normalize()));
  };
  const lamp = (x, y, z) => {
    box(x, y, z, 0.37, 0.58, 0.37, 0xffbd50, true);
    for (const s of [-1, 1]) {
      box(x, y + s * 0.32, z, 0.59, 0.12, 0.59, 0xb07833);
      box(x, y + s * 0.43, z, 0.36, 0.12, 0.36, 0x211a22);
      for (const t of [-1, 1]) box(x + t * 0.21, y, z + s * 0.21, 0.07, 0.61, 0.07, 0x402622);
    }
  };
  const hang = (a, b, sag, flags) => {
    let last = a;
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      const [x, y, z] = a.map((n, k) => n + (b[k] - n) * t - (k === 1 ? 4 * t * (1 - t) * sag : 0));
      beam(last, [x, y, z], 0.092, 0xb5915f);
      if (i === 5 || i === 15) {
        box(x, y - 0.35, z, 0.08, 0.75, 0.08, 0x312331);
        lamp(x, y - 1.12, z);
      } else if (flags && i % 2 === 0 && i < 20) {
        const dye = i % 6 === 0 ? 0xe8b34c : flags;
        for (let j = 0; j < 5; j++) box(x, y - 0.11 - 0.22 * j, z + j * 0.045, 0.96 - 0.18 * j, 0.24, 0.09, dye);
      }
      last = [x, y, z];
    }
  };
  const finish = (name) => {
    const base = new THREE.BoxGeometry();
    const { position, normal } = base.attributes;
    const parts = [];
    for (const boxes of [solid, glow]) {
      if (!boxes.length) continue;
      const n = boxes.length * position.count;
      const p = new Float32Array(n * 3), norm = new Float32Array(n * 3), color = new Float32Array(n * 3);
      const idx = [], tint = new THREE.Color();
      let start = 0;
      for (const [x, y, z, w, h, d, c, rotation] of boxes) {
        tint.setHex(c);
        q.identity();
        if (rotation) q.copy(rotation);
        for (let i = 0; i < position.count; i++) {
          const k = (start + i) * 3;
          v.set(position.getX(i) * w, position.getY(i) * h, position.getZ(i) * d).applyQuaternion(q);
          p[k] = x + v.x; p[k + 1] = y + v.y; p[k + 2] = z + v.z;
          v.fromBufferAttribute(normal, i).applyQuaternion(q).toArray(norm, k);
          tint.toArray(color, k);
        }
        for (const j of base.index.array) idx.push(j + start);
        start += position.count;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      geo.name = name;
      parts.push({ geo, kind : boxes === glow ? 'glow':'solid'});
    }
    base.dispose();
    return parts;
  };
  return { box, beam, lamp, hang, finish };
}

const BRASS = 0xe5a83f;
const WINE = 0x93172b;
const TAR = 0x211b24;
const WOOD = 0x58331f;

// The stays land on the gunwales. Keep the full deck and the gangway open.
function rigging() {
  const { box, beam, lamp, hang, finish } = fittings();
  const x = V.grotto.cx, z = V.castle.z1;
  const mast = [x, 21.2, 15.5];
  for (const sign of [-1, 1]) {
    const rail = x + sign * 9.5;
    const post = x + sign * 7.6;
    beam([post, 8, 20], [post, 15.3, 20], 0.32, WOOD);
    box(post, 15.3, 20, 0.53, 0.55, 0.53, BRASS);
    beam([post, 15, 20], mast, 0.12, 0xb7925a);
    hang([post, 14.9, 20], [rail, 7.2, 44], 2.25, WINE);
    beam([post, 15, 20], [rail, 6.1, 30], 0.115, 0x93794e);
    // Ratlines stretching between the shrouds.
    const point = (t, foot) => [post + sign * 1.9 * t, 15 - t * 8.9, 20 + (foot - 20) * t];
    beam(point(0, 26), point(1, 26), 0.115, 0x93794e);
    for (let k = 4; k < 18; k++) beam(point(k / 18, 26), point(k / 18, 30), 0.069, 0x987f59);
    // Forked standards with gilt edging above the galleries.
    beam([post - 1.45, 14.5, 20], [post + 1.45, 14.5, 20], 0.17, BRASS);
    for (let j = -6; j <= 6; j++) {
      const h = 3.65 + Math.abs(j) * 0.18;
      const u = post + j * 0.19, v = 20.2 + 0.22 * Math.sin(j * 0.65);
      box(u, 14.48 - h / 2, v, 0.2, h, 0.18, Math.abs(j) === 6 ? BRASS : shade(WINE, 0.87 + 0.12 * Math.cos(j)));
      box(u, 14.48 - h, v, 0.2, 0.15, 0.2, BRASS);
      if (Math.abs(j) <= 4) box(u, 12.9 - Math.abs(j) * 0.15, v + 0.11, 0.2, 0.32, 0.1, 0xffd581);
    }
    for (const off of [1.9, 5.45, 8.85]) {
      const u = x + sign * off;
      box(u, 6.62, z + 0.04, 0.35, 3.25, 0.38, TAR);
      for (const y of [5.23, 7.84, 8.27]) box(u, y, z + 0.09, 0.59, 0.24, 0.5, BRASS);
      beam([u, 7.05, z + 0.15], [u - sign, 8.11, z + 0.15], 0.19, WOOD);
      if (off !== 1.9) lamp(u, 7.22, z + 0.43);
    }
    // Swags between the carved stern posts.
    for (let j = 0; j < 32; j++) {
      const t = j / 31;
      const h = 0.3 + Math.sin(t * Math.PI * 2)**2 * 0.76;
      box(x + sign * (2.1 + t * 6.7), 8.88 - h / 2, z + 0.3, 0.23, h, 0.16, j % 4 === 1 ? 0xa92232 : WINE);
      box(x + sign * (2.1 + t * 6.7), 8.88 - h, z + 0.3, 0.23, 0.14, 0.18, BRASS);
    }
    for (const lz of [28, 36, 44]) {
      box(rail, 6.5, lz, 0.31, 1.7, 0.31, WOOD);
      lamp(rail, 7.52, lz);
    }
  }
  hang([x - 7.6, 15, 20], [x + 7.6, 15, 20], 0.86, 0);
  return finish('Sovereign Tide rigging');
}

const signs = [
  ['......#..','.....#...','....##...','...###...','.#######.','#########','#########','.#######.','..#####..'],
  ['...###...','...#.#...','...###...','....#....','.#######.','....#....','##..#..##','.#..#..#.','..#####..'],
  ['....#....','#..###..#','##.###.##','#########','.#######.','.##.#.##.','.#######.','.........','.#######.'],
];

// A timber gallery against the inside wall, with a powder bomb, anchor or crown.
// Sample the actual rock boundary so the posts never narrow a walkable cell.
function gallery(cave, index, open) {
  const { box, beam, hang, lamp, finish } = fittings();
  const { x, z, r } = cave;
  const dye = [0xb12621, 0x126581, 0x712960][index];
  const wall = (u, dir) => {
    let v = z;
    while (v > 0 && v < V.d && open[Math.floor(v) * V.w + Math.floor(u)]) v += dir;
    return v + 0.5;
  };
  const posts = [];
  for (let j = -2; j <= 2; j++) {
    const u = x + j * 4 + 0.5, v = wall(u, -1);
    posts.push([u, 9.4, v]);
    box(u, 6, v, 0.74, 8, 0.74, WOOD);
    for (const y of [3, 5.2, 7.4, 9.1]) box(u, y, v, 0.84, 0.29, 0.84, 0x292732);
    if (j !== -2) {
      const [px,, pz] = posts[posts.length - 2];
      for (const y of [5.7, 8.9]) beam([px, y, pz], [u, y, v], 0.46, WOOD);
      beam([px, 5.7, pz], [u, 8.9, v], 0.28, 0x8a573a);
      beam([u, 5.7, v], [px, 8.9, pz], 0.28, 0x8a573a);
    }
  }
  const [bx,, bz] = posts[2];
  const plane = z - 9.2;
  // A suspended walkway carries the weight of the standard above the store.
  for (let j = 0; j < posts.length; j++) {
    const [u,, v] = posts[j];
    const tip = [u, 8.9, plane - 0.6];
    beam([u, 6.15, v], tip, 0.36, WOOD);
    beam([u, 8.9, v], tip, 0.42, WOOD);
    box(u, 9.65, plane - 0.6, 0.34, 1.6, 0.34, TAR);
    box(u, 10.46, plane - 0.6, 0.44, 0.15, 0.44, BRASS);
  }
  for (let j = 0; j < 5; j++) box(bx, 8.93, plane - 0.65 - j * 0.36, 16.6, 0.25, 0.34, j % 2 ? WOOD : 0x764632);
  box(bx, 10.06, plane - 0.6, 16.7, 0.16, 0.16, WOOD);
  beam([bx - 2, 9.65, plane], [bx + 2, 9.65, plane], 0.25, BRASS);
  beam([bx, 9.4, bz], [bx, 9.65, plane], 0.36, WOOD);
  for (let j = -6; j <= 6; j++) {
    const u = bx + j * 0.26, v = plane + 0.09 * Math.sin(j * 1.5);
    const h = 4.68 - Math.abs(j) * 0.18;
    box(u, 9.6 - h / 2, v, 0.27, h, 0.18, Math.abs(j) === 6 ? BRASS : shade(dye, 0.95 + 0.16 * Math.cos(j * 1.5)));
    box(u, 9.6 - h, v, 0.27, 0.16, 0.19, BRASS);
    for (let k = 0; k < 9; k++) if (signs[index][k][j + 4] === '#') box(u, 8.66 - k * 0.28, v + 0.11, 0.265, 0.285, 0.08, 0xffdc93);
  }
  for (const s of [-1, 1]) {
    const u = x + s * (r - 0.5);
    const end = [u, 10.3, wall(u, 1)];
    box(u, 6.3, end[2], 0.52, 8.6, 0.52, WOOD);
    hang(posts[2 + s * 2], end, 1.2, dye);
    lamp(bx + s * 1.85, 9.01, plane);
    hang([bx + s * 8, 9.55, plane - 0.58], [bx, 9.6, plane], 1.1, 0);
  }
  return finish(cave.name);
}

// Broken ledges, damp strata and pendant teeth round the upper lip of the cavern.
// Only grow out from solid cells. All overhangs stay above the hunter and the crew.
function crags(open, heights, lo, hi) {
  const { box, finish }=fittings();
  for (let z = lo; z < hi; z++) for (let x = 2; x < V.w - 2; x++) {
    const i = z * V.w + x;
    if (open[i] || heights[i] < V.wall || !(open[i - 1] || open[i + 1] || open[i - V.w] || open[i + V.w])) continue;
    const rand = k => hash3(x, z, k, 411);
    const h = heights[i], top = h + 2 + rand(0) * 4.5;
    const rock = [0x1b2936, 0x25333e, 0x1c2832, 0x254044][Math.floor(rand(1) * 4)];
    box(x + 0.5, (h + top) / 2 - 0.22, z + 0.5, 1.4, top - h + 0.52, 1.42, rock);
    const dx = open[i + 1] ? 1 : open[i - 1] ? -1 : 0, dz = open[i + V.w] ? 1 : open[i - V.w] ? -1 : 0;
    // Water-polished basalt, a salt seam, and small glints of cave growth.
    const faceX = x + 0.5 + dx * 0.49, faceZ = z + 0.5 + dz * 0.49;
    const foot = 2.1 + rand(8) * 0.85;
    const width = 0.62 + rand(9) * 0.42;
    box(faceX, (foot + h) * 0.5, faceZ, dx ? 0.28 : width, h - foot, dz ? 0.28 : width, shade(rock, 1.18 + rand(10) * 0.6));
    const band = 3.6 + rand(12) * 1.8;
    box(faceX, band, faceZ, dx ? 0.37 : width, 0.18, dz ? 0.37 : width, 0x476366);
    if (rand(14) > 0.69) {
      for (let j = 0; j < 3; j++) {
        const off = (rand(16 + j) - 0.5) * 0.78;
        const y = band + rand(20 + j) * 1.15;
        box(faceX + dx * 0.15 + dz * off, y, faceZ + dz * 0.15 + dx * off, 0.22, 0.1, 0.22, 0x236d71);
        box(faceX + dx * 0.2 + dz * off, y + 0.075, faceZ + dz * 0.2 + dx * off, 0.15, 0.07, 0.15, 0x4ee0c2, true);
      }
    }
    const w = 1.34 + rand(2) * 1.15;
    box(x + 0.5, h + 0.4, z + 0.5, w, 0.43 + rand(3) * 0.7, w, shade(rock, 1.36));
    if (rand(5) > 0.42) {
      const len = 0.72 + rand(7) * 1.94;
      for (let j = 0; j < 3; j++) {
        const size = 0.73 - j * 0.24;
        box(x + 0.5 + dx * 0.45 * w, h + 0.49 - len * (j + 0.5) / 3, z + 0.5 + dz * 0.45 * w, size, len / 3 + 0.04, size, shade(rock, 1.48 - j * 0.16));
      }
    }
  }
  return finish('Blacktide cliffs');
}

export function dressCove(add, open, heights) {
  const place = parts => add(parts, V.ox, 0, V.oz);
  place(rigging());
  V.caves.forEach((c, i) => place(gallery(c, i, open)));
  for (let z = 1; z < V.d - 1; z += 36) place(crags(open, heights, z, Math.min(V.d - 1, z + 36)));
}

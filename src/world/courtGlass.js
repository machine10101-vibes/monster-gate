import * as THREE from 'three';
import { hallInlays } from './hallInlays.js';

const INK = 0x171328;
const SLATE = 0x403956;
const SILVER = 0xa69bc9;
const PEARL = 0xe3d3ff;
const VIOLET = 0xab68fd;
const TIDE = 0x66cced;
const TURN = Math.PI * 2;

// A pointed lancet between each pair of banners. The glass grows lighter
// toward the water overhead. The Prince's guard halls use the violet panes.
function lancet(f, guard) {
  f(INK, 0, 4.15, 0, 4.4, 8.3, 0.23);
  f(SLATE, 0, 0.67, 0.16, 4.4, 1.34, 0.29);
  f(SILVER, 0, 1.36, 0.28, 4.5, 0.12, 0.25);
  const panes = guard ? [0x271645, 0x42226a, 0x66329c, 0x9852d6] : [0x152450, 0x203e76, 0x305999, 0x4a8db3];
  for (let i = 0; i < 4; i++) {
    f(panes[i], 0, 2.04 + i * 1.16, 0.14, 3.48, 1.12, 0.08, 0, true);
  }
  for (const side of [-1, 1]) {
    f(SLATE, side * 1.98, 4.5, 0.14, 0.41, 6.2, 0.24);
    f(SILVER, side * 1.79, 3.78, 0.26, 0.11, 4.74, 0.13);
    f(INK, side * 1.51, 6.68, 0.26, 1.45, 2.75, 0.12, side * 0.76);
    f(SILVER, side * 0.9, 6.96, 0.35, 0.15, 2.55, 0.12, side * 0.79);
    f(INK, side * 0.79, 3.85, 0.22, 0.14, 4.86, 0.08);
    f(SILVER, side * 0.39, 3, 0.26, 0.09, 3.22, 0.08, -side * 0.24);
  }
  f(INK, 0, 5.24, 0.31, 2.22, 2.22, 0.12, Math.PI / 4);
  f(guard ? VIOLET : TIDE, 0, 5.24, 0.39, 1.88, 1.88, 0.08, Math.PI / 4, true);
  f(INK, 0, 5.24, 0.46, 1.56, 1.56, 0.08, Math.PI / 4);
  f(PEARL, 0, 5.24, 0.53, 0.52, 0.52, 0.1, Math.PI / 4, true);
  f(guard ? VIOLET : TIDE, 0, 5.24, 0.56, 0.12, 1.95, 0.09, 0, true);
}

function gallery(b, hall) {
  const guard = hall.id === 'veils';
  const half = (hall.x1 - hall.x0) / 2;
  const length = hall.z1 - hall.z0;
  for (const side of [-1, 1]) {
    // Banners hang down the wall from their pole, opposite ways on each side.
    for (let z = 5; z < length - 2; z += 8) {
      const mid = z - side * 3.8;
      if (mid > 2 && mid < length - 2) lancet(b.face(side * half, mid, -side * Math.PI / 2), guard);
    }
    b.box(SLATE, side * (half - 0.15), 8.6, length / 2, 0.68, 0.56, length);
    b.box(SILVER, side * (half - 0.17), 8.34, length / 2, 0.74, 0.09, length);
    // Flush silver and amethyst edging along the processional aisle.
    for (const x of [1.65, 2.18]) b.box(SILVER, side * x, 0.01, length / 2, 0.075, 0.018, length);
    for (let z = 2; z < length; z += 4) {
      b.box(SLATE, side * 1.92, 0.012, z, 0.9, 0.02, 0.9, Math.PI / 4);
      b.box(guard ? VIOLET : TIDE, side * 1.92, 0.022, z, 0.43, 0.01, 0.43, Math.PI / 4, 0, true);
    }
  }
}

// The same eight-point star surrounds the well and the dark sun in the
// floor. The marks are flush and stay inside the moving caustics layer.
function compass(b, r) {
  for (let i = 0; i < 32; i++) {
    const a = i * TURN / 32;
    const x = Math.sin(a), z = Math.cos(a);
    b.box(SILVER, x * r, 0.01, z * r, 0.198 * r, 0.014, 0.104, a);
    if (i % 4) continue;
    for (const side of [-1, 1]) {
      b.box(SLATE, x * (r + 1) + side * z * 0.47, 0.01, z * (r + 1) - side * x * 0.47, 0.24, 0.019, 2.37, a - side * 0.44);
    }
    b.box(VIOLET, x * r, 0.02, z * r, 0.41, 0.014, 0.41, a + Math.PI / 4, 0, true);
  }
}

// A broken aureole around the black sun already carved on the throne.
function eclipse(b, back) {
  const f = b.face(0, back + 1.76, 0);
  // A stepped fan of glass fills the gap between the throne and the
  // irregular sea wall. Its foot sits inside the existing raised dais.
  for (let j = -7; j <= 7; j++) {
    const h = 16 - Math.abs(j) * 0.75;
    f(j % 2 ? 0x221936 : 0x17152c, j, h / 2, -1.35, 1, h, 0.58);
    f(0x59437d, j, h, -1.35, 1, 0.23, 0.62);
    f(0x6948a9, j, h - 0.33, -1.03, 0.87, 0.08, 0.1, 0, true);
  }
  for (let k = 0; k < 40; k++) {
    const a = TURN * k / 40;
    const x = Math.sin(a), y = Math.cos(a);
    f(SLATE, x * 4.2, 8.25 + y * 4.2, 0, 0.69, 0.48, 0.34, -a);
    f(k % 5 ? VIOLET : PEARL, x * 4.2, 8.25 + y * 4.2, 0.2, 0.56, k % 5 ? 0.125 : 0.42, 0.11, -a, true);
    if (y < -0.5) continue;
    const len = k % 5 === 0 ? 2.6 : k % 2 ? 0.76 : 1.38;
    const d = 4.42 + len / 2;
    f(k % 5 ? SILVER : PEARL, x * d, 8.25 + y * d, 0, 0.18, len, 0.21, -a);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const u = side * (3.95 + i);
    const h = 5.5 + i * 1.67;
    f(INK, u, 1 + h / 2, -0.22, 0.97, h, 1.54);
    f(SILVER, u, h + 1, -0.22, 0.98, 0.22, 1.56);
    f(SLATE, u, h + 1.14, -0.22, 0.7, 0.7, 1.31, Math.PI / 4);
    f(i % 2 ? TIDE : VIOLET, u, 1.2 + h / 2, 0.58, 0.13, h - 0.95, 0.1, 0, true);
  }
}

export function dressCourtGlass(group, court) {
  const well = new THREE.Group();
  well.name = 'sunless-well-orbit';
  for (const hall of court.halls) {
    const x = court.ox + court.way.x;
    const z = court.oz + (hall.z ?? hall.z0);
    const b = hallInlays(group, 'sunless-' + hall.id, x, court.floor, z);
    if (!hall.r) gallery(b, hall);
    else {
      compass(b, hall.id === 'throne' ? 4.35 : 4.1);
      if (hall.id === 'throne') eclipse(b, court.dais.z0 - hall.z);
      else {
        // The orbit is entirely over the sealed well. No new floor obstacles.
        const orbit = hallInlays(well, 'sunless-prisms', 0, 0, 0);
        for (let k = 0; k < 8; k++) {
          const a = k * TURN / 8;
          const f = orbit.face(2.26 * Math.sin(a), 2.26 * Math.cos(a), a);
          const y = k % 2 ? 0 : 0.6;
          f(SILVER, 0, y, 0, 0.55, 0.55, 0.12, Math.PI / 4);
          f(INK, 0, y, 0, 0.44, 0.44, 0.15, Math.PI / 4);
          f(k % 2 ? VIOLET : TIDE, 0, y, 0, 0.31, 0.31, 0.18, Math.PI / 4, true);
          f(PEARL, 0, y, 0, 0.06, 1.2, 0.07, 0, true);
        }
        orbit.finish();
        well.position.set(x, court.floor + 2, z);
        group.add(well);
      }
    }
    b.finish();
  }
  return well;
}

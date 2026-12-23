import { hallInlays } from './hallInlays.js';

const BASALT = 0x332e39;
const STEEL = 0x65616f;
const IRON = 0x22202a;
const BRASS = 0xb0783a;
const GOLD = 0xffc45e;
const CINDER = 0xb73113;
const EMBER = 0xff6914;
const HEAT = 0xffd86b;
const DIAMOND = Math.PI / 4;

// Riveted drums over the furnace mouths and on the cell winches.
function wheel(f, u, h, r) {
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const x = Math.sin(a) * r, y = Math.cos(a) * r;
    f(i % 2 ? STEEL : BRASS, u + x, h + y, 0.24, r * 0.54, r * 0.32, 0.31, -a);
    if (i % 2 === 0) {
      f(STEEL, u + x * 0.5, h + y * 0.5, 0.21, 0.13, r, 0.2, -a);
      f(GOLD, u + x, h + y, 0.42, 0.11, 0.11, 0.08, DIAMOND);
    }
  }
  f(IRON, u, h, 0.33, r * 0.64, r * 0.64, 0.36, DIAMOND);
  f(EMBER, u, h, 0.54, r * 0.33, r * 0.33, 0.09, DIAMOND, true);
}

// Build *into* the wall. The old hearths depended on finding a seven-cell
// square of free floor at the rim, which failed for every forge placement.
function furnace(f, high) {
  const top = high ? 10 : 7.5;
  f(BASALT, 0, top / 2, -1.22, 4.9, top, 2.4);
  f(IRON, 0, 2.5, 0, 4.2, 5, 0.12);
  for (let i = 0; i < 4; i++) {
    f(i % 2 ? STEEL : BASALT, 0, 4.56 + i * 0.45, -0.95, 5.6 - i * 0.54, 0.46, 2.44);
  }
  for (const side of [-1, 1]) {
    f(IRON, side * 2.15, 2.23, 0, 0.7, 4.46, 0.48);
    for (const h of [0.45, 3.91, 4.45]) {
      f(BRASS, side * 2.15, h, 0, 0.82, 0.31, 0.68);
      f(GOLD, side * 2.15, h, 0.36, 0.16, 0.16, 0.09, DIAMOND);
    }
    f(STEEL, side * 1.88, top - 1.13, -0.92, 0.76, 3.3, 2.1);
    f(BRASS, side * 1.88, top + 0.4, -0.92, 0.94, 0.28, 2.27);
  }
  f(CINDER, 0, 2.3, 0.08, 3.57, 3.52, 0.06, 0, true);
  f(EMBER, 0, 2.03, 0.13, 3.23, 2.91, 0.06, 0, true);
  for (let k = -3; k <= 3; k++) {
    const h = 1.22 + Math.cos(k * 4) * 0.38;
    f(HEAT, k * 0.46, 0.68 + h / 2, 0.17, 0.47, h, 0.05, 0, true);
    f(IRON, k * 0.46, 2.31, 0.26, 0.16, 3.53, 0.15);
  }
  for (const h of [0.6, 1.23, 3.39, 4.08]) f(STEEL, 0, h, 0.34, 3.72, 0.19, 0.13);
  f(BRASS, 0, 4.78, 0.34, 1.15, 1.15, 0.2, DIAMOND);
  f(IRON, 0, 4.78, 0.47, 0.91, 0.91, 0.11, DIAMOND);
  f(HEAT, 0, 4.78, 0.56, 0.44, 0.44, 0.09, DIAMOND, true);
  if (high) wheel(f, 0, 7.97, 1.48);
  else for (let i = -1; i <= 1; i++) f(EMBER, i * 0.64, 6.83, 0, 0.22, 0.9, 0.1, 0, true);
}

// Wall panels in the side rooms. The jail has a chain hoist and hanging
// shackles, the armoury has tall axe blades and the Watch bears the hammer.
function relief(f, id) {
  f(BASALT, 0, 3.6, -0.7, 5.3, 7.2, 1.46);
  f(IRON, 0, 3.4, 0.05, 4.1, 6.8, 0.16);
  for (const h of [0.5, 6.62]) f(BRASS, 0, h, 0.17, 5.5, 0.3, 0.2);
  for (const side of [-1, 1]) {
    f(STEEL, side * 2.25, 3.48, 0.15, 0.53, 5.93, 0.35);
    if (id === 'pens') {
      for (let k = 0; k < 9; k++) f(k % 2 ? STEEL : BRASS, side * 1.26, 4.92 - k * 0.4, 0.26, k % 2 ? 0.1 : 0.28, 0.47, 0.15);
      f(STEEL, side * 1.26, 1.14, 0.28, 0.67, 0.67, 0.18, DIAMOND);
      f(IRON, side * 1.26, 1.14, 0.39, 0.45, 0.45, 0.11, DIAMOND);
    } else {
      f(BRASS, 0, 3.6, 0.19, 0.21, 4.9, 0.11, side * 0.59);
      f(STEEL, side * 1.17, 5.28, 0.27, 1.12, 0.76, 0.12, side * 0.59);
      if (id === 'armoury') f(GOLD, side * 1.57, 5.06, 0.32, 0.4, 1.29, 0.11, side * 0.59);
    }
  }
  if (id === 'pens') wheel(f, 0, 5, 1.23);
  else {
    f(BRASS, 0, 3.6, 0.31, 1.94, 1.94, 0.16, DIAMOND);
    f(BASALT, 0, 3.6, 0.42, 1.66, 1.66, 0.09, DIAMOND);
    f(EMBER, 0, 3.6, 0.5, 0.85, 0.85, 0.11, DIAMOND, true);
  }
}

// Twin spillways empty over the existing lava, clear of its walkable rim.
// Only the small streak batch moves. The static curtain hides its loop seam.
function spillway(b, room) {
  const y = room.id === 'firelake' ? 14 : 8;
  const z = room.id === 'firelake' ? -3.5 : -1.4;
  const depth = room.id === 'firelake' ? 2.3 : 1.45;
  for (const side of [-1, 1]) {
    const x = side * room.lava * 0.39;
    b.box(BASALT, x, y / 2 - 0.4, z - depth / 2 - 0.07, 3.76, y + 1.2, depth);
    for (const s of [-1, 1]) {
      b.box(STEEL, x + s * 1.58, y / 2, z, 0.58, y + 0.9, 0.72);
      for (const h of [1, y * 0.6, y]) b.box(BRASS, x + s * 1.58, h, z, 0.72, 0.36, 0.95);
    }
    b.box(IRON, x, y + 0.3, z - depth / 2 + 0.22, 4.47, 0.67, depth + 0.7);
    for (let i = -3; i <= 3; i++) {
      b.box([HEAT, EMBER, EMBER, CINDER][Math.abs(i)], x + i * 0.35, y / 2 - 0.3, z + Math.cos(i * 4) * 0.06, 0.36, y + 0.62, 0.25, 0, 0, true);
      b.box(i % 2 ? EMBER : HEAT, x + i * 0.39, -0.42, z + 0.57, 0.42, 0.25, 1.1 + 0.5 * Math.cos(i), 0, 0, true);
    }
  }
  return { height: y, front: z };
}

export function dressFoundry(den, def) {
  const falls = [];
  const bays = {
    watch: [[-1, 4], [1, 0]], pens: [[-1, 0]], armoury: [[-1, 0]],
    forge: [[-1, 5], [1, -1.5], [1, 3.5]], slag: [[-1, 0], [1, -2]],
    throne: [[-1, -8], [1, 0]],
  };
  for (const room of def.rooms) {
    if (room.id === 'door') continue;
    const x = def.ox + room.x, z = def.oz + room.z;
    const b = hallInlays(den.group, 'blackrock-' + room.id, x, room.h, z);
    if (room.lava) {
      const { height, front } = spillway(b, room);
      const glints = hallInlays(den.group, 'blackrock-' + room.id + '-flow', x, room.h, z);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
        glints.box(i % 2 ? GOLD : HEAT, s * room.lava * 0.39 + (i - 2) * 0.42, 0, front + 0.23, 0.11, 0.62 + i % 3 * 0.22, 0.08, 0, 0, true);
      }
      const { light: mesh } = glints.finish();
      // Account for the full travel of the animated highlights in culling.
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += height;
      falls.push({ mesh, height });
    } else {
      // The royal foundry rises behind the rock on either side of the
      // lake. Keep the rim and the view of the King's dais clear.
      if (room.id === 'throne') {
        for (const side of [-1, 1]) for (let j = 0; j < 5; j++) {
          const u = side * (9 + j * 2.2);
          const h = 9 + (j % 2 ? 3 : 0) + (j === 1 ? 3 : 0);
          const v = -26 + j * 1.26;
          b.box(j % 2 ? BASALT : IRON, u, h / 2, v, 2.25, h, 3.2);
          b.box(BRASS, u, h - 0.4, v, 2.36, 0.28, 3.4);
          for (let k = -1; k <= 1; k++) {
            b.box(k === 0 ? EMBER : CINDER, u + k * 0.51, h - 2.4, v + 1.61, 0.24, k === 0 ? 2.6 : 1.77, 0.1, 0, 0, true);
          }
          if (j % 2) b.box(STEEL, u, h + 0.27, v, 1.3, 1.3, 2.9, 0, DIAMOND);
        }
      }
      for (const [side, offset] of bays[room.id] || []) {
        // Stop at the first wall and skip bays that open onto a passage.
        let d = 0;
        while (d < room.r + 4 && den.walkable(x + side * (d + 0.5), z + offset)) d++;
        if (d >= room.r + 4) continue;
        const f = b.face(side * d, offset, -side * Math.PI / 2);
        if (room.id === 'forge' || room.id === 'slag') {
          // Fit the grates between consecutive steps of the rock face.
          const width = side > 0 ? 0.72 : 1;
          furnace((mat, u, h, v, w, ...rest) => f(mat, u * width, h, v, w * width, ...rest), room.id === 'forge');
          den.lights.push({ x: x + side * (d - 1.7), y: room.h + 2.2, z: z + offset, color: 0xff721f });
        } else relief(f, room.id);
      }
    }
    b.finish();
  }
  let time = 0;
  return (dt) => {
    time += dt;
    for (const { mesh, height } of falls) {
      const a = mesh.instanceMatrix.array;
      for (let k = 0; k < mesh.count; k++) {
        const phase = (k * 0.618 + time * (0.42 + k % 3 * 0.07)) % 1;
        a[k * 16 + 13] = (height - 1) * (1 - phase * phase) + 0.32;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

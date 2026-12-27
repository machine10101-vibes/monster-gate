import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildDelveRelief, buildFoundryStack, buildFurnace, buildSpillway } from './delveProps.js';
import { hallInlays } from './hallInlays.js';

/**
 * What is built into the walls of the Blackrock Delve (its models: src/world/delveProps.js): the Underforge's furnaces and
 * those of the Slag Halls, the carved panels of the side halls, the spillways over both lakes of fire, and the stacks of the
 * royal foundry behind the throne. One mesh of stone and one of fire to a room, so the camera can leave out whole rooms.
 */

/** The bays of each hall: [east 1 or west -1, how far south of its middle]. */
const BAYS = {
  watch: [[-1, 4], [1, 0]], pens: [[-1, 0]], armoury: [[-1, 0]],
  forge: [[-1, 5], [1, -1.5], [1, 3.5]], slag: [[-1, 0], [1, -2]],
  throne: [[-1, -8], [1, 0]],
};

/** Gathers models for one room, then draws each kind of stuff in one go, at every one of `spots` ([x, z]). */
function roomWork(parent, name, x, y, z, mats, spots = [[0, 0]]) {
  const got = { solid: [], glow: [] };
  const pose = new THREE.Object3D();
  return {
    put(parts, lx, lz, yaw = 0) {
      pose.position.set(lx, 0, lz);
      pose.rotation.set(0, yaw, 0);
      pose.updateMatrix();
      for (const { geo, kind } of parts) got[kind].push(geo.clone().applyMatrix4(pose.matrix));
    },
    finish() {
      for (const [kind, geos] of Object.entries(got)) {
        if (!geos.length) continue;
        const mesh = new THREE.InstancedMesh(mergeGeometries(geos), mats?.[kind], spots.length);
        spots.forEach(([sx, sz], k) => mesh.setMatrixAt(k, pose.matrix.makeTranslation(sx, 0, sz)));
        mesh.name = `${name}-${kind === 'glow' ? 'light' : 'stone'}`;
        mesh.position.set(x, y, z);
        parent.add(mesh);
      }
    },
  };
}

/** Dresses the walls of every hall of `def`. `mats` are the world's materials. Hand what comes back the time that passes, and the fire falls. */
export function dressFoundry(den, def, mats) {
  const falls = [];
  for (const room of def.rooms) {
    if (room.id === 'door') continue;
    const x = def.ox + room.x;
    const z = def.oz + room.z;
    const name = `blackrock-${room.id}`;
    if (room.lava) {
      // Twin spillways empty over the existing lava, clear of its walkable rim. Only the clots riding down them move.
      const far = room.id === 'firelake';
      const [height, front, deep] = far ? [14, -3.5, 2.3] : [8, -1.4, 1.45];
      const work = roomWork(den.group, name, x, room.h, z, mats, [-1, 1].map((s) => [s * room.lava * 0.39, front]));
      work.put(buildSpillway(height, deep), 0, 0);
      work.finish();
      const clots = hallInlays(den.group, `${name}-flow`, x, room.h, z);
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) clots.box(i % 3 ? 0xffb040 : 0xffe49a, s * room.lava * 0.39 + (i - 3) * 0.29, 0, front + 0.16 + (i % 2) * 0.06, 0.07 + (i % 3) * 0.03, 0.5 + (i % 3) * 0.3, 0.05, 0, 0, true);
      const { light: mesh } = clots.finish();
      // Culling must allow for how far they fall.
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += height;
      falls.push({ mesh, height });
      continue;
    }
    const work = roomWork(den.group, name, x, room.h, z, mats);
    // The royal foundry rises behind the rock on either side of the lake; its rim and the view of the dais stay clear.
    if (room.id === 'throne') for (const side of [-1, 1]) for (let j = 0; j < 5; j++) work.put(buildFoundryStack(j + 1, 9 + (j % 2 ? 3 : 0) + (j === 1 ? 3 : 0)), side * (9 + j * 2.2), -26 + j * 1.26);
    for (const [side, offset] of BAYS[room.id] || []) {
      // Stop at the first wall and skip bays that open onto a passage.
      let d = 0;
      while (d < room.r + 4 && den.walkable(x + side * (d + 0.5), z + offset)) d++;
      if (d >= room.r + 4) continue;
      const lit = room.id === 'forge' || room.id === 'slag';
      // The eastern grates fit between two steps of the rock face.
      work.put(lit ? buildFurnace(room.id === 'forge', side > 0 ? 0.72 : 1) : buildDelveRelief(room.id), side * d, offset, (-side * Math.PI) / 2);
      if (lit) den.lights.push({ x: x + side * (d - 1.7), y: room.h + 2.2, z: z + offset, color: 0xff721f });
    }
    work.finish();
  }
  let time = 0;
  return (dt) => {
    time += dt;
    for (const { mesh, height } of falls) {
      const a = mesh.instanceMatrix.array;
      for (let k = 0; k < mesh.count; k++) {
        const phase = (k * 0.618 + time * (0.42 + (k % 3) * 0.07)) % 1;
        a[k * 16 + 13] = (height - 1) * (1 - phase * phase) + 0.32;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

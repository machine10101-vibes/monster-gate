import * as THREE from 'three';

// A room's masonry and luminous inlay each need one draw. Keep the batches
// local so the camera can cull whole rooms, even in the long galleries.
export function hallInlays(parent, name, x, y, z) {
  const pieces = [[], []];
  const pose = new THREE.Object3D();
  const box = (color, u, h, v, width, height, depth, yaw = 0, roll = 0, glow = false) => {
    pose.position.set(u, h, v);
    pose.scale.set(width, height, depth);
    pose.rotation.set(0, yaw, roll, 'YXZ');
    pose.updateMatrix();
    pieces[+glow].push([pose.matrix.clone(), color]);
  };
  // A local elevation, +z pointing into the room.
  const face = (cx, cz, yaw) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return (color, u, h, v, w, height, depth, roll = 0, glow = false) =>
      box(color, cx + u * c + v * s, h, cz - u * s + v * c, w, height, depth, yaw, roll, glow);
  };
  function finish() {
    const geo = new THREE.BoxGeometry();
    const color = new THREE.Color();
    const batches = {};
    pieces.forEach((list, i) => {
      if (!list.length) return;
      const mat = i ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial();
      const batch = new THREE.InstancedMesh(geo, mat, list.length);
      batch.name = name + (i ? '-light' : '-stone');
      batch.position.set(x, y, z);
      list.forEach(([matrix, hex], k) => {
        batch.setMatrixAt(k, matrix);
        batch.setColorAt(k, color.setHex(hex));
      });
      parent.add(batch);
      batches[i ? 'light' : 'stone'] = batch;
    });
    return batches;
  }
  return { box, face, finish };
}

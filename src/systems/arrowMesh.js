import * as THREE from 'three';

/**
 * The arrow that flies from a bow: a round wooden shaft with painted cresting bands, a socketed broadhead with two
 * swept-back barbs, three feather vanes (the cock feather in the shot's own colour) and a split nock. Every part is
 * baked into one mesh with vertex colours and a little light from above, so a volley of arrows stays one draw call
 * each. The arrow points down +z; its middle sits at the origin.
 */

const WOOD = 0xc89a5c;
const WOOD_DARK = 0x8a5f34;
const BAND_DARK = 0x3a2414;
const NOCK = 0x2a2a30;

const col = new THREE.Color();
const tint = new THREE.Color();

/** Mix two hex colours, t of the way from a to b. */
function mixHex(a, b, t) {
  return col.setHex(a).lerp(tint.setHex(b), t).getHex();
}

/** Add one geometry's triangles, coloured and lit from above, to the running position/colour lists. */
function push(out, geo, hex, shade = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  col.setHex(hex);
  for (let i = 0; i < pos.count; i++) {
    out.p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    // A soft key light from above and a little from the side, so the shaft reads round and the head catches light.
    const ny = nor.getY(i);
    const nx = nor.getX(i);
    const k = shade * (0.72 + 0.34 * Math.max(0, ny) + 0.1 * nx - 0.12 * Math.max(0, -ny));
    out.c.push(Math.min(1, col.r * k), Math.min(1, col.g * k), Math.min(1, col.b * k));
  }
  if (g !== geo) g.dispose();
  geo.dispose();
}

/** A cylinder lying along z, from z0 to z1. */
function rod(r0, r1, z0, z1, seg = 7) {
  const geo = new THREE.CylinderGeometry(r1, r0, z1 - z0, seg, 1);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** A flat, double-faced polygon in the y-z plane (x = 0), turned `roll` about the shaft. */
function flat(points, roll, depth = 0.004) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  // Shape x is the shaft's z, shape y stands off the shaft; extrude depth is across the vane.
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.rotateZ(roll);
  return geo;
}

/**
 * Build the arrow geometry. `tip` colours the head, `fletch` the cock feather and the cresting, `thick` scales its
 * girth (skill arrows fly a little heavier).
 */
export function arrowGeometry({ tip = 0xdfe6ee, fletch = 0xf2efe6, thick = 1 } = {}) {
  const out = { p: [], c: [] };
  const th = thick;
  const r = 0.019 * th;
  const tail = -0.4;
  const neck = 0.3;

  // The shaft, a touch thinner at the tail, with a darker grain band near each end.
  push(out, rod(r * 0.92, r, tail + 0.02, neck), WOOD);
  push(out, rod(r * 1.04, r * 1.04, tail + 0.08, tail + 0.1), WOOD_DARK);
  // Cresting: the fletcher's painted rings just ahead of the feathers.
  push(out, rod(r * 1.12, r * 1.12, -0.13, -0.105), fletch, 0.95);
  push(out, rod(r * 1.12, r * 1.12, -0.1, -0.09), BAND_DARK);
  push(out, rod(r * 1.12, r * 1.12, -0.085, -0.07), fletch, 0.95);

  // The socket the head is set on, then the head: a flat, leaf-shaped broadhead with a raised spine.
  const head = tip;
  const headDark = mixHex(tip, 0x1a1c20, 0.45);
  const edge = mixHex(tip, 0xffffff, 0.55);
  push(out, rod(r * 1.05, r * 1.35, neck - 0.01, neck + 0.05), headDark);
  push(out, rod(r * 1.35, r * 1.1, neck + 0.05, neck + 0.07), head);
  const L = 0.19 * (0.9 + th * 0.1);
  const W = 0.062 * th;
  const z0 = neck + 0.05;
  const blade = [[z0, 0], [z0 + L * 0.18, W], [z0 + L * 0.5, W * 0.78], [z0 + L, 0]];
  for (const roll of [0, Math.PI]) push(out, flat(blade, roll, 0.007 * th), head);
  // The bright honed edges on the leading half, and a ridge down the middle.
  const hone = [[z0 + L * 0.45, W * 0.8], [z0 + L, 0], [z0 + L * 0.82, W * 0.16], [z0 + L * 0.42, W * 0.6]];
  for (const roll of [0, Math.PI]) push(out, flat(hone, roll, 0.009 * th), edge, 1.08);
  push(out, rod(r * 0.9, 0.001, z0, z0 + L * 1.02, 4), edge, 1.05);
  // Two barbs swept back from the blade's shoulders.
  const barb = [[z0 + L * 0.2, W * 0.92], [z0 - 0.045, W * 1.2], [z0 + L * 0.06, W * 0.55]];
  for (const roll of [0, Math.PI]) push(out, flat(barb, roll, 0.006 * th), headDark, 1.05);

  // Three vanes, 120 degrees apart, swept back from the cresting to the nock: the cock feather in the shot's colour.
  const vane = [[tail + 0.06, r], [tail + 0.035, 0.075 * th], [tail + 0.1, 0.085 * th], [-0.16, 0.05 * th], [-0.135, r]];
  const hen = mixHex(fletch, 0xfaf6ea, 0.6);
  for (let i = 0; i < 3; i++) {
    const roll = Math.PI / 2 + (i * Math.PI * 2) / 3;
    push(out, flat(vane, roll, 0.005), i === 0 ? fletch : hen, i === 0 ? 1 : 1.02);
    // A thin darker quill where each feather is glued to the shaft.
    push(out, flat([[tail + 0.05, r], [-0.14, r], [-0.14, r + 0.008], [tail + 0.05, r + 0.008]], roll, 0.008), mixHex(i === 0 ? fletch : hen, 0x000000, 0.3));
  }

  // The nock: a dark cap with a slot for the string.
  push(out, rod(r * 1.15, r * 1.15, tail - 0.005, tail + 0.03), NOCK);
  for (const s of [-1, 1]) {
    const ear = new THREE.BoxGeometry(r * 0.8, r * 2.2, 0.03);
    ear.translate(s * r * 0.75, 0, tail - 0.02);
    push(out, ear, NOCK);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * A ready arrow: an outer group the game aims and moves, and an inner mesh named `spin` that turns about the shaft
 * in flight, as a fletched arrow does.
 */
export function buildArrowMesh(style = {}) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(arrowGeometry(style), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'spin';
  g.add(mesh);
  // Yaw first, then pitch, so the nose can follow the flight path up and down.
  g.rotation.order = 'YXZ';
  return g;
}

/** Point an arrow down its flight path and turn it about the shaft. */
export function aimArrow(group, vx, vy, vz, age = 0) {
  const h = Math.hypot(vx, vz);
  if (h > 1e-4) group.rotation.y = Math.atan2(vx, vz);
  group.rotation.x = -Math.atan2(vy, Math.max(1e-4, h));
  const spin = group.children[0];
  if (spin) spin.rotation.z = age * 14;
}

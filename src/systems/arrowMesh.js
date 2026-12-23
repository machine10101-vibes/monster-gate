import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { HEAD, leadAt, trailAt } from '../world/arrowPartModels.js';

/**
 * The arrow that flies from a bow, sits on its string and lies in a fletcher's hand: a round grained shaft with
 * thread bindings and painted cresting, a socketed broadhead with a raised spine, ground bevels and two swept-back
 * barbs, three barred feather vanes (the cock feather in the shot's own colour) and a split nock. Every part is baked
 * into one mesh with vertex colours and a little light from above, so a volley of arrows stays one draw call each.
 * The arrow points down +z; its middle sits at the origin.
 */

const WOOD = 0xc89a5c;
const WOOD_HI = 0xdcb27a;
const WOOD_DARK = 0x9c6e3c;
const THREAD = 0xe9dcbc;
const THREAD_DARK = 0x9a7e56;
const GILT = 0xe0ac34;
const BAND_DARK = 0x3a2414;
const NOCK = 0x2a2a30;

/** The red cock feather of an ordinary arrow, in the bag, on the string and in flight. */
export const COCK_FEATHER = 0xc8321e;
/** How far the string's slot sits behind the arrow's middle. */
export const ARROW_TAIL = 0.42;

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

/** Add loose triangles, given as corners in turn (three to a face), in one colour. */
function facets(out, corners, hex, shade = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  push(out, geo, hex, shade);
}

/** The four corners of a face as two triangles. */
const quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d];

/** The shaft from `z0` to `z1`: a round dowel whose sides are split into lengths of lighter and darker grain. */
function grainedShaft(out, r0, r1, z0, z1) {
  const sides = 10;
  const parts = 6;
  const at = (s, k) => {
    const a = (s / sides) * Math.PI * 2;
    const r = r0 + (r1 - r0) * (k / parts);
    return [Math.cos(a) * r, Math.sin(a) * r, z0 + ((z1 - z0) * k) / parts];
  };
  for (let s = 0; s < sides; s++)
    for (let k = 0; k < parts; k++) {
      const n = hash3(s, k, 0, 91);
      facets(out, quad(at(s, k), at(s + 1, k), at(s + 1, k + 1), at(s, k + 1)), n > 0.8 ? WOOD_DARK : n > 0.45 ? WOOD : WOOD_HI);
    }
}

/** Turns of waxed thread (or paint) round the shaft: one short ring per colour, from `z` on. */
function rings(out, r, z, step, colours) {
  colours.forEach((c, i) => push(out, rod(r, r, z + i * step, z + (i + 1) * step, 10), c));
}

/**
 * The broadhead, in the outline of the forged arrowhead the hunter carries (HEAD in src/world/arrowPartModels.js):
 * flats falling away from a raised spine, a bright ground bevel to a honed edge, and barbs swept back past the neck.
 * `zAt` places a head unit along the arrow and `w` is the width of one.
 */
function broadhead(out, zAt, w, { flat, edge, dark }) {
  const steps = [HEAD.barb, 8.6, 10.4, 12, 14, 17, 21, 25, 29, HEAD.tip];
  const row = (u) => {
    // The blade's back edge curves: find where it starts at this point along the head.
    let v0 = 0;
    while (v0 < HEAD.wide && trailAt(v0) > u + 1e-3) v0 += 0.1;
    const v2 = Math.max(0, leadAt(u));
    v0 = Math.min(v0, v2);
    const v1 = Math.max(v0, v2 - 2.1);
    const spine = (1 - (u - HEAD.barb) / (HEAD.tip - HEAD.barb)) * 1.5 + 0.12;
    const rise = (v) => spine * (0.3 + 0.7 * Math.max(0, 1 - v / 3));
    return { z: zAt(u), v0, v1, v2, h0: rise(v0), h1: v1 >= v2 ? 0 : rise(v1) * 0.9 };
  };
  for (let i = 0; i + 1 < steps.length; i++) {
    const a = row(steps[i]);
    const b = row(steps[i + 1]);
    for (const up of [1, -1])
      for (const face of [1, -1]) {
        const p = (r, v, h) => [face * h * w, up * v * w, r.z];
        // Wound so the face looks outward whichever half and side it is on.
        const four = (c0, c1, c2, c3) => (up * face > 0 ? quad(c0, c3, c2, c1) : quad(c0, c1, c2, c3));
        facets(out, four(p(a, a.v0, a.h0), p(b, b.v0, b.h0), p(b, b.v1, b.h1), p(a, a.v1, a.h1)), i < 2 ? dark : flat, up > 0 ? 1.06 : 0.92);
        facets(out, four(p(a, a.v1, a.h1), p(b, b.v1, b.h1), p(b, b.v2, 0), p(a, a.v2, 0)), edge, up > 0 ? 1.1 : 0.98);
      }
  }
}

/**
 * One feather vane turned `roll` about the shaft: a parabolic cut made of slanted barbs, with bars across it, a
 * broken edge and a split or two. Its quill runs along the shaft.
 */
function vane(out, roll, r, th, z0, z1, hex, seed) {
  const n = 15;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const at = (h, z) => [c * h, s * h, z];
  const cut = (t) => 0.071 * th * Math.min(1, t / 0.16) ** 0.8 * Math.max(0, 1 - t ** 1.7) ** 0.8;
  const step = (z1 - z0) / n;
  const bar = mixHex(hex, 0x3a2014, 0.42);
  const light = mixHex(hex, 0xffffff, 0.3);
  for (let i = 0; i < n; i++) {
    // A barb leans back toward the nock, so its tip stands behind its root.
    const h0 = cut((i + 0.02) / n) * (0.95 + 0.1 * hash3(i, seed, 0, 92));
    const h1 = cut((i + 1) / n) * (0.95 + 0.1 * hash3(i, seed, 1, 92));
    const za = z0 + step * i;
    const split = i === 5 + seed || i === 10 - seed ? 0.55 : 0.04;
    const zb = za + step;
    const lean = (h) => h * 0.45;
    const tone = Math.floor(i / 2.5) % 2 ? bar : i % 2 ? hex : light;
    facets(out, quad(at(r, za), at(r, zb), at(r + h1, zb - lean(h1) - step * split), at(r + h0, za - lean(h0))), tone, 1.05);
  }
  // The quill, bound along the shaft.
  const q = 0.0035 * th;
  facets(out, [
    ...quad([c * r - s * q, s * r + c * q, z0], [c * r - s * q, s * r + c * q, z1], at(r + q * 2.4, z1), at(r + q * 2.4, z0)),
    ...quad(at(r + q * 2.4, z0), at(r + q * 2.4, z1), [c * r + s * q, s * r - c * q, z1], [c * r + s * q, s * r - c * q, z0]),
  ], mixHex(hex, 0xead6a8, 0.6), 0.95);
}

/**
 * Build the arrow geometry. `tip` colours the head's bevel and edge, `flat` its flats and `socket` its socket (both
 * follow the tip unless given), `fletch` the cock feather and the cresting; `thick` scales its girth (skill arrows
 * fly a little heavier).
 */
export function arrowGeometry({ tip = 0xdfe6ee, flat = null, socket = null, fletch = 0xf2efe6, thick = 1 } = {}) {
  const out = { p: [], c: [] };
  const th = thick;
  const r = 0.019 * th;
  const tail = -0.4;
  const neck = 0.29;
  const thread = [THREAD, THREAD_DARK, THREAD, THREAD_DARK, THREAD];

  // The shaft, a touch thinner at the tail, then the bindings either end of the feathers and behind the head.
  grainedShaft(out, r * 0.9, r, tail + 0.02, neck + 0.02);
  rings(out, r * 1.18, tail + 0.034, 0.006, thread);
  rings(out, r * 1.2, -0.139, 0.006, thread);
  rings(out, r * 1.22, neck - 0.028, 0.006, thread);
  // Cresting: the fletcher's painted rings just ahead of the feathers.
  rings(out, r * 1.1, -0.1, 0.01, [fletch, BAND_DARK, GILT, BAND_DARK, fletch]);

  // The head on its socket, laid out in the same units as the arrowhead in the bag.
  const unit = 0.0081 * (0.9 + th * 0.1);
  const zAt = (u) => neck - 0.005 + u * unit;
  const dark = socket ?? mixHex(tip, 0x1a1c20, 0.45);
  const edge = mixHex(tip, 0xffffff, 0.55);
  const w = 0.0078 * th;
  push(out, rod(r * 1.42, r * 1.34, zAt(0), zAt(1), 10), mixHex(dark, tip, 0.4));
  push(out, rod(r * 1.3, r * 1.05, zAt(1), zAt(HEAD.neck), 10), dark);
  push(out, rod(r * 1.36, r * 1.32, zAt(HEAD.ring), zAt(HEAD.ring + 1.5), 10), tip, 1.05);
  push(out, rod(r * 1.05, r * 0.72, zAt(HEAD.neck), zAt(HEAD.blade + 1), 8), dark, 1.05);
  broadhead(out, zAt, w, { flat: flat ?? mixHex(tip, 0x2a3038, 0.18), edge, dark });
  // The spine runs on from the neck and thins to the point.
  push(out, rod(r * 0.62, 0.001, zAt(HEAD.blade), zAt(HEAD.tip + 0.2), 4), edge, 1.02);

  // Three vanes, 120 degrees apart, from the nock's binding to the cresting: the cock feather in the shot's colour.
  const hen = mixHex(fletch, 0xfaf6ea, 0.75);
  for (let i = 0; i < 3; i++) vane(out, Math.PI / 2 + (i * Math.PI * 2) / 3, r * 0.95, th, tail + 0.062, -0.112, i === 0 ? fletch : hen, i);

  // The nock: a dark horn cap with a slot for the string.
  push(out, rod(r * 1.15, r * 1.12, tail - 0.005, tail + 0.034, 10), NOCK);
  push(out, rod(r * 1.2, r * 1.2, tail + 0.024, tail + 0.03, 10), mixHex(NOCK, 0xd8c8a0, 0.5));
  for (const s of [-1, 1]) {
    const ear = new THREE.BoxGeometry(r * 0.8, r * 2.2, 0.03);
    ear.translate(s * r * 0.75, 0, tail - 0.02);
    push(out, ear, NOCK);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const shapes = new Map();
let bright = null;

/** One geometry per style, shared by every arrow of it: a volley builds its shape once. */
function arrowShape(style) {
  const key = [style.tip, style.flat, style.socket, style.fletch, style.thick].join();
  let geo = shapes.get(key);
  if (!geo) shapes.set(key, (geo = arrowGeometry(style)));
  return geo;
}

/**
 * A ready arrow: an outer group the game aims and moves, and an inner mesh named `spin` that turns about the shaft
 * in flight, as a fletched arrow does. It is drawn at full brightness unless given a lit material of its own.
 */
export function buildArrowMesh(style = {}, material = null) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(arrowShape(style), material || (bright ||= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  mesh.name = 'spin';
  mesh.userData.sharedGeo = true;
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

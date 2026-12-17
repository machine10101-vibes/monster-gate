/**
 * Volcanum's two rare drops, sculpted by hand. Neither can be forged; only Volcanum drops them.
 *
 *  - Volcanum Wing: a double-bitted greataxe whose two blades are dragon wings. Each wing has an obsidian arm
 *    to the wrist and five long finger bones with ember knuckles and white claws; the membrane between them
 *    runs from deep purple at the wrist, through violet, to molten orange and a white-hot scalloped cutting
 *    edge, with veins of lava. The socket is a horned dragon skull with burning eyes; a horn crowns the head;
 *    the haft is obsidian split by a spiral of lava and banded in gold; a claw clutches a molten orb for the
 *    pommel.
 *  - Heart of Volcanum: a necklace. A heart of living fire, white-hot at the core, breaking through an
 *    obsidian shell along glowing fissures; four talons wrap its edges from a horned skull bail, two dragon
 *    wings spread behind it, and it hangs on a chain of gold and obsidian with ember beads. `worn` runs the
 *    chain round a hunter's neck instead of laying it out flat.
 *
 * Both use the weapon voxel kit (src/entities/weaponModels.js ctx). The axe is sculpted with its wings along y
 * and turned flat at the end, like the Yeti King's axe, so the catalog shows the wings face on and it swings
 * edge first.
 */
import { hash3, jitter } from '../engine/voxel.js';
import { VOLC } from '../data/volcanum.js';

const P = {
  obsid: 0x121016,
  obsidMid: 0x1c1922,
  obsidHi: 0x2c2834,
  sheen: 0x4a4458,
  scale: VOLC.scale,
  scaleHi: VOLC.scaleHi,
  // Saturated: unlit glow is tone mapped, and paler oranges wash out to beige on screen.
  lava: 0xff3c00,
  lavaHi: 0xff8a10,
  lavaWhite: 0xffd860,
  lavaDeep: 0xb01400,
  ember: 0xff5a08,
  mem: 0x24104c,
  memMid: 0x3e1f7a,
  memHi: 0x6a38b4,
  memGlow: 0x9a4ad8,
  memHot: 0xc8401c,
  bone: 0xd8d0c4,
  boneLo: 0xa49a8c,
  claw: 0xf6f0e4,
  gold: 0xffb040,
  goldLo: 0xc8781c,
  eye: 0xff6a12,
};

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(Math.floor(x), Math.floor(y), Math.floor(z), s));

/** Distance from (px, pz) to segment a-b, and where along it (0..1). */
function seg2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  return [Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t];
}

/** A tapered 3D line of voxels from a to b. `col(t, x, y, z)` gives the colour; `glow(t)` whether it shines. */
function bone3(c, a, b, r0, r1, col, glow = () => false) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const steps = Math.max(2, Math.ceil(len * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = a[0] + (b[0] - a[0]) * t;
    const cy = a[1] + (b[1] - a[1]) * t;
    const cz = a[2] + (b[2] - a[2]) * t;
    const r = r0 + (r1 - r0) * t;
    const n = Math.ceil(r);
    for (let z = -n; z <= n; z++) for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
      if (Math.hypot(x, y, z) > r) continue;
      c.set(cx + x, cy + y, cz + z, col(t, cx + x, cy + y, cz + z), glow(t));
    }
  }
}

/** A tube following a list of points; `col(s, i)` colours by arc length s. */
function tube(c, pts, r, col, glow = () => false) {
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = Math.max(1, Math.ceil(len * 2));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const cx = a[0] + (b[0] - a[0]) * t;
      const cy = a[1] + (b[1] - a[1]) * t;
      const cz = a[2] + (b[2] - a[2]) * t;
      const here = s + len * t;
      const n = Math.ceil(r);
      for (let z = -n; z <= n; z++) for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
        if (Math.hypot(x, y, z) > r) continue;
        c.set(cx + x, cy + y, cz + z, col(here, x, y, z), glow(here));
      }
    }
    s += len;
  }
  return s;
}

function sphere(c, cx, cy, cz, r, col, glow = () => false, sx = 1, sy = 1, sz = 1) {
  const n = Math.ceil(r * Math.max(sx, sy, sz)) + 1;
  for (let z = -n; z <= n; z++) for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
    const d = Math.hypot(x / sx, y / sy, z / sz);
    if (d > r) continue;
    c.set(cx + x, cy + y, cz + z, col(d / r, cx + x, cy + y, cz + z), glow(d / r));
  }
}

/** A curved claw in the wing's plane: from (a0, z0) along (da, dz), bending by (bendA, bendZ). */
function claw(put, a0, z0, da, dz, bendA, bendZ, len, r0, seed) {
  const steps = Math.ceil(len * 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + da * len * t + bendA * t * t * len;
    const z = z0 + dz * len * t + bendZ * t * t * len;
    const r = r0 * (1 - t * 0.85) + 0.3;
    const n = Math.ceil(r);
    for (let w = -n; w <= n; w++) for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) {
      if (Math.hypot(u, v, w) > r) continue;
      put(a + u, z + v, w, t > 0.8 ? P.claw : J(t < 0.3 ? P.boneLo : P.bone, a + u, z + v, w, seed), false);
    }
  }
}

/**
 * A dragon wing drawn in a plane. `put(a, z, depth, col, glow)` places a voxel: a runs out from the socket, z
 * along it, depth through the membrane. W is the wrist; `outline` runs from the top socket point, round the
 * finger tips, to the bottom socket point. The trailing edge between tips is scalloped, and its rim is the
 * molten cutting edge. The membrane shades from deep purple at the wrist to violet, then molten near the edge.
 */
function wing(put, W, outline, o = {}) {
  const { axe = false, bone = 2.2, boneTip = 1.1, sag = 0.22, edge = 2.2, hot = 6, seed = 0, knuckles = true, veins = true, claws = true, scale = 1, clawLen = 7 } = o;
  const tips = outline.slice(1, -1);
  const minA = Math.floor(Math.min(W[0], ...outline.map((p) => p[0])) - 2);
  const maxA = Math.ceil(Math.max(W[0], ...outline.map((p) => p[0])) + 2);
  const minZ = Math.floor(Math.min(W[1], ...outline.map((p) => p[1])) - 2);
  const maxZ = Math.ceil(Math.max(W[1], ...outline.map((p) => p[1])) + 2);
  const cross = (ax, az, bx, bz, px, pz) => (bx - ax) * (pz - az) - (bz - az) * (px - ax);
  // Veins: a trunk from the wrist into every panel, branching twice toward its edge.
  const veinLines = [];
  for (let i = 1; i < outline.length - 1; i++) {
    const A = outline[i];
    const B = outline[i + 1];
    const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const end = [W[0] + (m[0] - W[0]) * 0.7, W[1] + (m[1] - W[1]) * 0.7];
    const fork = [W[0] + (m[0] - W[0]) * 0.42, W[1] + (m[1] - W[1]) * 0.42];
    veinLines.push([W, end, 1.0]);
    for (const P2 of [A, B]) {
      const tgt = [end[0] + (P2[0] - end[0]) * 0.32, end[1] + (P2[1] - end[1]) * 0.32];
      veinLines.push([fork, tgt, 0.7]);
    }
  }
  for (let a = minA; a <= maxA; a++) {
    for (let z = minZ; z <= maxZ; z++) {
      const pa = a + 0.5;
      const pz = z + 0.5;
      let inside = false;
      let edgeDist = 99;
      for (let i = 0; i < outline.length - 1; i++) {
        const A = outline[i];
        const B = outline[i + 1];
        const s1 = cross(W[0], W[1], A[0], A[1], pa, pz);
        const s2 = cross(A[0], A[1], B[0], B[1], pa, pz);
        const s3 = cross(B[0], B[1], W[0], W[1], pa, pz);
        if (!((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0))) continue;
        const scallop = i > 0;
        const [d, t] = seg2(pa, pz, A[0], A[1], B[0], B[1]);
        const chord = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const dent = scallop ? sag * chord * Math.sin(Math.PI * t) : 0;
        if (d < dent) continue;
        inside = true;
        if (scallop) edgeDist = Math.min(edgeDist, d - dent);
      }
      if (!inside) continue;
      const fromWrist = Math.hypot(pa - W[0], pz - W[1]);
      const ratio = fromWrist / (fromWrist + Math.min(edgeDist, 60));
      let col;
      let glow = false;
      if (edgeDist < edge) {
        col = edgeDist < edge * 0.45 ? P.lavaWhite : P.lavaHi;
        glow = true;
      } else if (edgeDist < hot) {
        const k = (edgeDist - edge) / (hot - edge);
        col = k < 0.4 ? P.lava : k < 0.75 ? P.ember : P.memHot;
        glow = k < 0.75;
      } else {
        col = ratio < 0.42 ? P.mem : ratio < 0.62 ? P.memMid : ratio < 0.8 ? P.memHi : P.memGlow;
      }
      if (veins && edgeDist >= hot * 0.8) {
        for (const [p, q, w0] of veinLines) {
          const [d, t] = seg2(pa, pz, p[0], p[1], q[0], q[1]);
          const width = w0 * (1 - t * 0.5) * Math.max(0.6, scale);
          if (d < width) {
            col = d < width * 0.5 ? P.lavaHi : P.lava;
            glow = true;
          }
        }
      }
      // Shade the folds toward each rib, leaving a violet ridge beside the molten lip.
      if (axe && !glow && edgeDist >= hot) {
        const fold = Math.min(...tips.map(([x, y]) => seg2(pa, pz, ...W, x, y)[0]));
        col = fold < 3.5 ? P.mem : fold < 5 ? P.memMid : edgeDist < hot + 2 ? P.memGlow : P.memHi;
      }
      put(a, z, 0, J(col, a, z, 0, seed, glow ? 0.015 : 0.035), glow);
    }
  }
  // Bones: the arm from the socket to the wrist, then a finger to every tip.
  const line = (A, B, r0, r1, lava = true) => {
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const steps = Math.max(2, Math.ceil(len * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ca = A[0] + (B[0] - A[0]) * t;
      const cz = A[1] + (B[1] - A[1]) * t;
      const r = r0 + (r1 - r0) * t;
      const n = Math.ceil(r);
      for (let w = -n; w <= n; w++) for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) {
        const d = Math.hypot(u, v, w);
        if (d > r) continue;
        // A seam of lava along the face of each bone.
        const seam = lava && Math.abs(w) >= r - 0.9 && Math.hypot(u, v) < 0.7;
        const rim = d > r - 0.8;
        put(ca + u, cz + v, w, seam ? P.lava : J(rim ? P.obsidHi : P.obsidMid, ca + u, cz + v, w, seed + 7), seam);
      }
    }
  };
  line(outline[0], W, bone * 1.35, bone * 1.15);
  for (const T of tips) line(W, T, bone, boneTip);
  if (knuckles && !axe) {
    for (const T of tips) {
      const m = [W[0] + (T[0] - W[0]) * 0.52, W[1] + (T[1] - W[1]) * 0.52];
      const r = bone * 0.9 + 0.5;
      const n = Math.ceil(r);
      for (let w = -n; w <= n; w++) for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) {
        const d = Math.hypot(u, v, w);
        if (d > r) continue;
        put(m[0] + u, m[1] + v, w, d < r * 0.5 ? P.lavaWhite : d < r * 0.8 ? P.lavaHi : P.gold, d < r * 0.8);
      }
    }
  }
  // The wrist: a heavy knot of obsidian with a molten core and a gold ring.
  const wr = 3.4 * Math.max(0.55, scale);
  for (let w = -4; w <= 4; w++) for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
    const d = Math.hypot(u, v, w);
    if (d > wr) continue;
    const ring = Math.abs(d - wr * 0.75) < 0.5 && Math.abs(w) < 1;
    put(W[0] + u, W[1] + v, w, d < wr * 0.45 ? P.lavaWhite : ring ? P.gold : J(P.obsidHi, u, v, w, seed + 9), d < wr * 0.45);
  }
  // Faceted ember rivets. Paint the exposed faces, not just the buried core.
  if (axe) {
    for (const [i, tip] of [W, ...tips].entries()) {
      const reach = i ? 0.56 : 0;
      const a = W[0] + (tip[0] - W[0]) * reach;
      const z = W[1] + (tip[1] - W[1]) * reach;
      const r = i ? 3 : 5;
      for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) {
        const d = Math.abs(u) + Math.abs(v) * 0.8;
        if (d > r) continue;
        const lit = d < r * 0.55;
        const col = lit ? (d < 1.1 ? P.lavaWhite : P.lava) : d < r * 0.78 ? P.obsid : P.gold;
        const h = Math.round(r - d * 0.45);
        for (let w = -h; w <= h; w++) put(a + u, z + v, w, col, lit);
      }
    }
  }
  // White hooked claws past every finger tip, curling back toward the trailing edge.
  if (claws) {
    tips.forEach((T, k) => {
      const dx = T[0] - W[0];
      const dz = T[1] - W[1];
      const L = Math.hypot(dx, dz) || 1;
      // Shorten the fourth hook slightly so its diagonal tip shares a face with the blade.
      claw(put, T[0], T[1], dx / L, dz / L, (-dz / L) * 0.7, (dx / L) * 0.7, (axe && k === 3 ? 6.7 : clawLen) * scale, axe ? 2.3 : 1.5 * Math.max(0.6, scale), seed + k);
    });
  }
}

/* -------------------------------------------------------------------------------------------------------- */

const HEAD0 = 92;
const HEAD1 = 170;
const MID = (HEAD0 + HEAD1) / 2;

export function volcanumWingVoxels(K) {
  const c = K.ctx();

  // Pommel: a molten orb clutched by four talons, under a gold collar.
  sphere(c, 0, 0, -19, 6, (d, x, y, z) => {
    if (d < 0.45) return P.lavaWhite;
    const crack = hash3(Math.floor(x * 0.6), Math.floor(y * 0.6), Math.floor(z * 0.6), 41) > 0.8;
    if (d > 0.86 && crack) return P.obsid;
    return d < 0.72 ? P.lavaHi : P.lava;
  }, (d) => d < 0.92);
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = 3.4 + Math.sin(Math.PI * t) * 3.9;
      pts.push([Math.cos(ang) * r, Math.sin(ang) * r, -9 - t * 16]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      bone3(c, pts[i], pts[i + 1], 1.8 - t * 0.65, 1.8 - (t + 1 / 12) * 0.65, () => (t > 0.78 ? P.claw : t < 0.3 ? P.obsidHi : P.bone));
    }
  }
  for (let z = -11; z <= -7; z++) {
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 4) continue;
      c.set(x, y, z, z === -7 || z === -11 ? J(P.gold, x, y, z, 44) : J(P.goldLo, x, y, z, 45));
    }
  }

  // A window through the talons reveals the heart of the orb on both faces.
  for (const side of [-1, 1]) for (let a = -3; a <= 3; a++) for (let z = -5; z <= 5; z++) {
    const d = Math.abs(a) + Math.abs(z) * 0.65;
    if (d <= 3.5) c.set(side * 6, a, z - 19, d < 1.6 ? P.lavaWhite : d < 3 ? P.ember : P.goldLo, d < 3);
  }

  // Grip: Volcanum's black scale wound diagonally, with gold bands set with a lava gem.
  for (let z = -7; z < 36; z++) {
    const band = (z + 7) % 11 === 0 || (z + 7) % 11 === 1;
    const r = band ? 4.2 : 3.25;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > r) continue;
      const ang = Math.atan2(y + 0.5, x + 0.5);
      // Opposed leather winds cross at the centre of each gold-bound grip section.
      const wrap = (z + 7) % 11 - 6;
      const stitch = Math.abs(Math.abs(wrap) - 3 * Math.abs(Math.sin(ang)));
      let col = stitch < 0.7 ? P.memHi : stitch < 1.7 ? P.scaleHi : P.scale;
      if (band) col = d > r - 0.8 ? P.gold : P.goldLo;
      let glow = false;
      if (band && d > r - 0.9 && (z + 7) % 11 === 0 && Math.abs(Math.abs(ang) - Math.PI / 2) < 0.45) {
        col = P.lavaHi;
        glow = true;
      }
      c.set(x, y, z, J(col, x, y, z, 46), glow);
    }
  }

  // Haft: obsidian split by a double spiral of lava, banded in gold.
  for (let z = 36; z <= HEAD0 + 6; z++) {
    const ring = (z - 36) % 19;
    const band = ring < 4;
    const r = band ? 4.3 : 3.3;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > r) continue;
      c.set(x, y, z, band ? J(ring === 1 ? P.goldLo : P.gold, x, y, z, 47) : J(hash3(x, y >> 1, z >> 2, 47) > 0.6 ? P.obsidHi : P.obsidMid, x, y, z, 48));
    }
    if (band) continue;
    for (const off of [0, Math.PI]) {
      const a = z * 0.2 + off;
      for (const t of [a, a + 0.26]) c.set(Math.cos(t) * 3.2, Math.sin(t) * 3.2, z, off ? P.lava : P.lavaHi, true);
    }
  }

  // The two wings, one each side of the socket.
  for (const s of [-1, 1]) {
    const put = (a, z, depth, col, glow) => c.set(depth, s * a, z, col, glow);
    const W = [28, HEAD1 - 18];
    const outline = [
      [7, HEAD1 - 18],
      [52, HEAD1 + 16],
      [69, HEAD1 - 15],
      [70, MID - 11],
      [58, HEAD0 - 1],
      [39, HEAD0 - 24],
      [8, HEAD0 + 4],
    ];
    wing(put, W, outline, { axe: true, bone: 2.7, boneTip: 1.4, sag: 0.16, edge: 2.8, hot: 7.5, seed: s > 0 ? 61 : 71 });
    // The thumb: a hooked claw over the wrist.
    claw(put, W[0] - 1, W[1] + 3, -0.1, 1, -0.6, -0.25, 11, 2, s > 0 ? 81 : 91);
  }

  // The skull faces out on both sides. Positive depth is toward the viewer.
  // Mirror about the centre of the haft, between voxel -1 and voxel 0.
  for (let z = 81; z <= 189; z++) {
    const collar = z < 94;
    const spike = z >= 151;
    const width = collar ? 5 + (z - 81) * 0.34
      : spike ? Math.min(6, (190 - z) * 0.24 + 0.45)
      : 8 + Math.min(7, (z - 94) * 0.28, (151 - z) * 0.56);
    for (let a = 0; a < width; a++) {
      const bevel = a / width;
      const depth = Math.ceil((spike ? width * 0.65 : collar ? 5 : 9) * (1 - bevel * 0.52));
      const jewel = a + Math.abs(z - 146) * 0.48;
      for (let h = 0; h < depth; h++) {
        let col = bevel > 0.78 ? P.sheen : P.obsidMid;
        let glow = false;
        if (collar) {
          const band = (z - 81 + Math.floor(a / 2)) % 7;
          col = band < 2 ? P.gold : band === 2 ? P.goldLo : P.obsid;
        } else if (spike) {
          const vein = Math.abs(z - 168) * 0.18 + a;
          glow = vein < 2.7 || z >= 184;
          col = glow ? (vein < 1.3 ? P.lavaWhite : P.lava) : bevel > 0.65 ? P.gold : P.sheen;
        } else if (jewel < 6) {
          glow = jewel < 3.5;
          col = glow ? (jewel < 1.7 ? P.lavaWhite : P.lava) : jewel < 4.5 ? P.obsid : P.gold;
        } else if (a < 2) {
          col = P.sheen;
        } else if (z < 119) {
          const ridge = (z + Math.floor(a * 0.7)) % 7;
          col = ridge < 2 ? P.sheen : ridge === 2 ? P.obsid : P.obsidHi;
        }
        for (const x of [-1 - h, h]) for (const y of [-1 - a, a]) c.set(x, y, z, col, glow);
      }
    }
  }

  for (const side of [-1, 1]) {
    // Crown horns bow away from the central spear, then curl inward.
    const horn = [[9, 135], [15, 145], [18, 157], [17, 168], [12, 177]];
    const radii = [4.2, 3.9, 3.1, 2, 0.89];
    const hornPoint = ([a, z]) => [-0.5, side * a - 0.5, z];
    for (let i = 0; i < horn.length - 1; i++) {
      bone3(c, hornPoint(horn[i]), hornPoint(horn[i + 1]), radii[i], radii[i + 1],
        (t, x, y, z) => J(i >= 2 ? (i === 3 ? P.claw : P.bone) : t < 0.28 ? P.gold : P.obsidHi, x, y, z, 51));
    }
    for (const face of [-1, 1]) {
      const point = (a, z, h) => [face * h - 0.5, side * a - 0.5, z];
      // Cheek spurs, swept brows and paired ivory fangs.
      bone3(c, point(8, 112, 5), point(20, 126, 2), 3.2, 0.5, t => t > 0.75 ? P.gold : P.sheen);
      bone3(c, point(2, 127, 8), point(18, 139, 4), 2.7, 1, t => t < 0.22 ? P.gold : P.sheen);
      bone3(c, point(8, 100, 6), point(11, 86, 6), 2.7, 0.88, t => t < 0.23 ? P.goldLo : P.claw);
      bone3(c, point(4, 98, 8), point(5, 91, 7), 1.65, 0.45, () => P.bone);
      // Sloping sockets and vertical pupils. Inset the ember under the brow.
      for (let a = 1; a < 14; a++) for (let z = 115; z < 134; z++) {
        const d = Math.abs(z - 118 - a * 0.76) + Math.abs(a - 7) * 0.86;
        if (d > 6.5) continue;
        const fire = d < 4.6 && a !== 7;
        const col = fire ? (d < 2.6 ? P.lavaWhite : P.ember) : P.obsid;
        for (let h = 5; h <= 10 - Math.floor(a / 4); h++) c.set(...point(a + 0.5, z, h + 0.5), col, fire);
      }
      bone3(c, point(4, 103, 8), point(6, 106, 8), 1, 1.4, () => P.lava, () => true);
    }
  }

  // Sculpted with the wings along y: lay them flat (wings along x) so the catalog shows their faces.
  const flat = K.ctx();
  c.each((x, y, z, col, glow) => flat.set(y, x, z, col, glow));
  return flat.done();
}

/* -------------------------------------------------------------------------------------------------------- */

/** Inside-ness of a heart in pendant units: lobes up, point down (positive inside). */
function heartF(u, v) {
  return -((u * u + v * v - 1) ** 3 - u * u * v ** 3);
}

/**
 * The Heart of Volcanum. Faces +z. Flat (for the catalog) the chain is a closed loop above the pendant; worn,
 * the chain runs back round the neck and the pendant hangs on the chest.
 */
export function volcanumHeartVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  const R = 15;
  const halfAt = (g) => 2 + Math.min(5.5, Math.cbrt(Math.max(0, g)) * 7);
  // Glowing fissures: lines from the core out to the rim.
  const fissures = [];
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k / 9) * Math.PI * 2 + 0.2;
    const len = 0.9 + hash3(k, 1, 2, 3) * 0.4;
    const bend = (hash3(k, 2, 2, 3) - 0.5) * 0.6;
    fissures.push([[0, 0.15], [Math.cos(a) * len * 0.5 + bend * 0.2, 0.15 + Math.sin(a) * len * 0.5], [Math.cos(a + bend) * len, 0.15 + Math.sin(a + bend) * len]]);
  }
  for (let y = -20; y <= 18; y++) for (let x = -20; x <= 20; x++) {
    const u = (x + 0.5) / R;
    const v = (y + 0.5) / R + 0.08;
    const g = heartF(u, v);
    if (g <= 0) continue;
    const half = halfAt(g);
    const rr = Math.hypot(u, v - 0.2);
    let fd = 9;
    for (const [p0, p1, p2] of fissures) fd = Math.min(fd, seg2(u, v, p0[0], p0[1], p1[0], p1[1])[0], seg2(u, v, p1[0], p1[1], p2[0], p2[1])[0]);
    for (let z = -Math.ceil(half); z <= Math.ceil(half); z++) {
      if (Math.abs(z + 0.5) > half) continue;
      const surface = Math.abs(z + 0.5) > half - 1.3;
      const rim = g < 0.05;
      let col;
      let glow = true;
      if (rim) {
        col = J(P.gold, x, y, z, 20, 0.05);
        glow = false;
      } else if (surface && rr > 0.52 && fd > 0.06 + (1 - rr) * 0.03) {
        // The obsidian shell, sheened at its edges, breaking up toward the hot centre.
        const sheen = hash3(x >> 1, y >> 1, z > 0 ? 1 : 2, 21) > 0.82;
        col = J(sheen ? P.sheen : rr > 0.75 ? P.obsidHi : P.obsidMid, x, y, z, 22);
        glow = false;
      } else {
        col = rr < 0.26 ? P.lavaWhite : rr < 0.48 ? P.lavaHi : fd < 0.05 ? P.lavaHi : rr < 0.72 ? P.lava : P.lavaDeep;
      }
      c.set(x, y, z, col, glow);
    }
  }
  // Four talons wrap the heart's edges from the bail, curling onto its face near the point.
  for (const s of [-1, 1]) {
    for (const [inset, reach] of [[0.0, 0.92], [0.22, 0.6]]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * reach;
        // Walk round the heart outline from the top cleft down the side toward the point.
        const ang = Math.PI / 2 - t * Math.PI * 1.05;
        let rr = 0.4;
        for (let step = 0; step < 40 && heartF(s * Math.cos(ang) * rr, Math.sin(ang) * rr + 0.08 + 0.25) > 0; step++) rr += 0.04;
        const u = s * Math.cos(ang) * (rr - inset * 0.35);
        const v = Math.sin(ang) * (rr - inset * 0.35) + 0.25;
        const x = u * R;
        const y = (v - 0.08) * R;
        const g = Math.max(0.001, heartF(u, v + 0.08));
        const z = halfAt(g) * (0.55 + (i / 24) * 0.5) + 0.8;
        pts.push([x, y, z]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const t = i / (pts.length - 1);
        bone3(c, pts[i], pts[i + 1], 1.2 - t * 0.7, 1.2 - (t + 1 / 24) * 0.7, () => (t > 0.85 ? P.claw : t < 0.15 ? P.gold : (i % 6 === 0 ? P.boneLo : P.bone)));
      }
    }
  }
  // Two dragon wings spreading behind the heart.
  for (const s of [-1, 1]) {
    const put = (a, z, depth, col, glow) => c.set(s * a, z, depth - 3, col, glow);
    wing(put, [10, 15], [[5, 14], [22, 30], [33, 22], [36, 9], [29, -3], [14, 1]], {
      bone: 1.2, boneTip: 0.6, sag: 0.2, edge: 1.3, hot: 3.2, seed: s > 0 ? 31 : 37, knuckles: true, claws: true, scale: 0.5, clawLen: 8,
    });
  }
  // The bail: a horned skull above the heart, its eyes burning.
  sphere(c, 0, 19.5, 1, 4.3, (d, x, y, z) => (d > 0.78 ? J(P.obsidHi, x, y, z, 24) : P.obsidMid), () => false, 1.3, 1.05, 1.1);
  for (const s of [-1, 1]) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) c.set(s * 2 + dx * s, 19.8 + dy, 5.6, dx === 0 && dy === 0 ? P.lavaWhite : P.eye, true);
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push([s * (4 + t * 6), 21 + t * 6 + t * t * 3, 0]);
    }
    for (let i = 0; i < pts.length - 1; i++) bone3(c, pts[i], pts[i + 1], 1.5 - (i / 10) * 1.1, 1.5 - ((i + 1) / 10) * 1.1, () => (i > 7 ? P.claw : i % 3 === 0 ? P.gold : P.sheen));
  }
  // A gold ring through the skull for the chain.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3, 25 + Math.sin(a) * 2.2, 0, P.gold);
    c.set(Math.cos(a) * 3, 25 + Math.sin(a) * 2.2, 1, P.goldLo);
  }
  // The chain: gold and obsidian, with an ember bead every so often.
  const chainCol = (s) => (Math.floor(s / 3.2) % 2 ? P.gold : P.obsidHi);
  const beads = (pts, every) => {
    let s = 0;
    let next = every / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (next <= s + len) {
        const t = (next - s) / len;
        sphere(c, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 2.1, (d) => (d < 0.5 ? P.lavaWhite : d < 0.8 ? P.lavaHi : P.lava), () => true);
        next += every;
      }
      s += len;
    }
  };
  const pts = [];
  if (!worn) {
    // Laid out flat: a closed loop rising from the ring, with a clasp at the top.
    const Rx = 34;
    const Ry = 30;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rx * Math.sin(th), 25 + Ry * (1 - Math.cos(th)), -1 + Math.sin(th * 2) * 0.5]);
    }
    tube(c, pts, 1.25, (s) => chainCol(s));
    beads(pts, 21);
    sphere(c, 0, 25 + Ry * 2, -1, 2.4, (d) => (d > 0.6 ? P.gold : P.goldLo));
  } else {
    // Worn: the chain rises from the ring and runs back round the neck, a little higher at the back.
    const Rn = 22;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rn * Math.sin(th), 25 + 8 * (1 - Math.cos(th)) * 0.5, -Rn * (1 - Math.cos(th))]);
    }
    tube(c, pts, 1.1, (s) => chainCol(s));
    beads(pts, 24);
  }
  return c.done();
}


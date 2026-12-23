/**
 * Darksycle dragon weapons: sickle-curved bone blades with dark dusk-scale
 * spines, violet runes that burn along them, bat-wing guards with finger
 * bones, and gloom-core crystals at their hearts. Everything crescents.
 */
import { DARK as P } from '../data/darksycle.js';
import { J, lerp, shade, mix, curve, tube, crystal, eyeGem, scaleCol, scaleGrip, pathBlade, batWing, rune } from './monsterKit.js';
import { HILT, prof, ribbon, walk, shape, tooth, carve, emboss, disc, less, inlay, gem } from './greatswordKit.js';
import { shaft, staffGrip, band, cutGem, motes } from './staffKit.js';

const GRIP = [P.scaleLo, P.scale, P.scaleHi];
const TRIM = P.trim;
const GEM = { core: P.glowHi, mid: P.glow, skin: P.belly };
const WING = { body: P.membrane, edge: P.membraneHi, vein: shade(P.glow, 0.7), bone: P.bladeDark, claw: P.claw };
const BONE = mix(mix(P.blade, P.belly, 0.32), P.bladeDark, 0.2);

/**
 * Bone blade: dark scaled spine, lilac bone body, a violet light line running
 * one voxel inside the edge, bright edge. Spine side = side < 0 unless flip.
 */
function duskBone(p, o = {}) {
  const { spineSide = -1, spineW = 0.45, glowLine = true, runeEvery = 0 } = o;
  const { u, ed, x, y, z, side, top, bot } = p;
  const spine = side === spineSide && u > 1 - spineW;
  if (ed < 1.1 && !spine) return J(P.edge, x, y, z, 400, 0.02);
  if (glowLine && !spine && ed < 2.1 && (top || bot)) return { c: P.glow, g: true };
  if (spine) {
    if (runeEvery && (top || bot) && z % runeEvery === 0) return { c: P.glowHi, g: true };
    return scaleCol(P.scaleLo, P.scale, P.scaleHi, x, y, z, 2, 401);
  }
  return J(shade(mix(BONE, mix(P.blade, P.belly, 0.15), u), top ? 1.04 : 0.88), x, y, z, 402, 0.03);
}

function crescentPommel(K, c, z) {
  K.ball(c, 0, 0, z, 2.6, (x, y, zz) => J(TRIM, x, y, zz, 403, 0.04));
  pathBlade(c, { x0: 0, z0: z - 1, a0: Math.PI * 0.8, len: 10, turn: -1.9, side: -1, thick: 2, width: (f) => 2.6 * Math.sin(Math.PI * f) + 0.3, paint: (p) => duskBone(p, { glowLine: false }) });
  crystal(c, [0, 0, z - 4], [0, 0, 1], 3, 1.6, GEM);
}


/**
 * Gloomreaver: a blade that runs straight from the hand and then hooks over like a sickle. Its back is dusk
 * scale, its cutting edge pale bone with a line of gloom light just inside it, and where the bend begins a
 * notch in the back holds a shard of the gloom core.
 */
function duskGreatsword(K) {
  const c = K.ctx();
  const G = HILT.guard + 2;
  scaleGrip(K, c, HILT.grip0, HILT.grip1, 2.3, GRIP, TRIM);
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => J(z === HILT.riser ? P.bellyDark : P.belly, x, y, z, 405, 0.04));
  // Pommel: a small crescent, horns down, with a shard hung between them.
  emboss(c, shape([-6, 5, -27, -18], less(disc(0, -23, 5), disc(0, -26.5, 4.6))), {
    layers: (p) => (p.d < 0.9 ? 2 : 4),
    paint: (p) => J(p.d < 0.9 ? P.edge : p.pz > -20.6 ? TRIM : BONE, p.x, p.y, p.z, 408, 0.03),
  });
  crystal(c, [0, 0, -23.4], [0, 0, 1], 4.6, 1.7, GEM);
  // Guard: a crescent moon cupping the root of the blade, horns of bone, and the dragon's eye set in it.
  const moon = (px) => G + 11 - Math.sqrt(Math.max(0, 225 - px * px));
  emboss(c, shape([-16, 15, 5, 22], less(disc(0, G + 11, 15), disc(0, G + 17.5, 16.5))), {
    layers: (p) => (Math.abs(p.px) < 3.6 ? 8 : p.d < 0.9 ? 2 : Math.abs(p.px) > 11 ? 2 : Math.abs(p.px) > 6.5 ? 4 : 6),
    paint: (p) => {
      const { x, y, z, px, pz, d } = p;
      const ax = Math.abs(px);
      if (ax > 10.5) return J(mix(BONE, P.edge, Math.min(1, (ax - 10.5) / 4)), x, y, z, 409, 0.03);
      if (d < 0.9) return J(pz - moon(px) > 1.5 ? P.belly : TRIM, x, y, z, 410, 0.03);
      if (ax > 9) return J(TRIM, x, y, z, 411, 0.03);
      return scaleCol(mix(P.scaleLo, P.scale, 0.5), P.scale, mix(P.scale, P.scaleHi, 0.5), x + 14, y + 6, z, 3, 415);
    },
  });
  gem(c, 0, G - 1, 2.4, { core: 0xffd6ee, mid: P.eye, rim: 0x7a1050, glint: 0xffffff }, { pupil: P.pupil, bezel: TRIM });

  const len = 124;
  const at = walk({ x0: 0, z0: 12, len, turn: (f) => (f < 0.45 ? -0.22 : 2.3) });
  const right = prof([0, 3.2], [0.07, 3.2], [0.12, 5.4], [0.45, 5.8], [0.7, 7.4], [0.9, 4.6], [1, 0.3]);
  const left = prof([0, 3.2], [0.07, 3.2], [0.12, 5], [0.5, 5.4], [0.75, 5], [0.92, 2.8], [1, 0.3]);
  const cells = ribbon({ at, right, left, len });
  /** A point on the blade: s along the spine, q across it (-1 on the back -> 1 on the edge), and the heading. */
  const frame = (s) => {
    const [px, pz] = at(s);
    const [qx, qz] = at(Math.min(1, s + 0.004));
    const hl = Math.hypot(qx - px, qz - pz) || 1;
    return { px, pz, tx: (qx - px) / hl, tz: (qz - pz) / hl };
  };
  // Hooked spurs off the back of the straight run, like the claws of a wing.
  for (const s of [0.15, 0.25, 0.35]) {
    const f = frame(s);
    tooth(cells, f.px - f.tz * (left(s) - 0.6), f.pz + f.tx * (left(s) - 0.6), [-1, 0.9], 7, 5, 'spur');
  }
  // The notch, bitten out of the back where the blade begins to turn.
  const ns = 0.47;
  const nf = frame(ns);
  const nc = [nf.px - nf.tz * (left(ns) + 0.6), nf.pz + nf.tx * (left(ns) + 0.6)];
  const near = (p) => Math.hypot(p.x + 0.5 - nc[0], p.z + 0.5 - nc[1]);
  carve(cells, (p) => near(p) < 4.6);
  emboss(c, cells, {
    layers: (p) => (p.tag ? (p.d < 0.9 ? 2 : 4) : p.side > 0 ? (p.d < 2.1 ? 2 : p.d < 4.1 ? 4 : 6) : p.d < 1.1 ? 4 : 6),
    paint: (p) => {
      const { x, y, z, d, side } = p;
      if (p.tag) return J(mix(P.scaleHi, P.edge, p.k ** 1.5), x, y, z, 412, 0.03);
      if (near(p) < 5.9) return { c: near(p) < 5.2 ? P.glowHi : P.glow, g: true };
      if (side > 0 && d < 1.1) return J(P.edge, x, y, z, 400, 0.02);
      if (side > 0 && d < 2.1 && p.t > 0.1) return { c: P.glow, g: true };
      // From the back to the edge: dusk scale, a trim line, violet bone paling toward the edge.
      const f = (p.off + p.wl) / (p.wl + p.wr);
      if (side < 0 && d < 1.1) return J(mix(P.scale, P.scaleHi, 0.6), x, y, z, 413, 0.04);
      if (f < 0.42) return scaleCol(mix(P.scaleLo, P.scale, 0.45), P.scale, mix(P.scale, P.scaleHi, 0.4), x + 20, y, z, 4, 401);
      if (f < 0.49) return J(TRIM, x, y, z, 414, 0.03);
      return J(mix(P.bellyDark, P.bladeDark, Math.min(1, (f - 0.49) / 0.38)), x, y, z, 402, 0.03);
    },
  });
  crystal(c, [nc[0] + 0.6, 0, nc[1] - 0.5], [0.3, 0, 1], 4.8, 2.3, GEM);
  // Runes burn along the scaled back, each a different sign.
  const SIGNS = [
    [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, -1], [0, 1]],
    [[-2, 0], [-1, 0], [0, 0], [1, -1], [1, 1], [2, -1], [2, 1]],
    [[-2, -1], [-1, -1], [0, 0], [1, 1], [2, 1], [0, -1]],
    [[-2, 0], [-1, -1], [-1, 1], [0, 0], [1, 0], [2, 0]],
    [[-2, 1], [-1, 0], [0, -1], [1, 0], [2, 1], [0, 1]],
  ];
  let sign = 0;
  for (let s = 0.14; s < 0.9; s += 0.076) {
    if (Math.abs(s - ns) < 0.07) continue;
    const f = frame(s);
    const q = left(s) * 0.56;
    const ox = f.px - f.tz * q;
    const oz = f.pz + f.tx * q;
    for (const [a, b] of SIGNS[sign++ % SIGNS.length]) {
      inlay(c, Math.floor(ox + f.tx * a * 1.05 + f.tz * b), Math.floor(oz + f.tz * a * 1.05 - f.tx * b), { c: a === 0 && b === 0 ? P.glowHi : P.glow, g: true });
    }
  }
  return c.done();
}

/**
 * Gloomcore Staff: two great sickles close into a crescent moon round a floating gloom crystal, over a socket
 * with bat wings spread and a watching eye. Runes burn all the way up the shaft.
 */
function duskStaff(K) {
  const c = K.ctx();
  const dusk = (x, y, z) => scaleCol(P.scaleLo, shade(P.scale, 0.8), P.scale, x + 6, y + 6, z, 4, 418);
  crescentPommel(K, c, -15);
  shaft(c, -13, 86, prof([0, 2], [0.88, 2], [1, 2.8]), dusk);
  staffGrip(c, { wrap: (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, z, 2, 230), ferrule: TRIM, riser: P.belly });
  // Bands with studs of gloom light, and a rune on each face between them.
  for (const z of [36, 52, 68]) {
    band(c, z, 2, TRIM, { h: 2, studs: 4, stud: { c: P.glowHi, g: true }, seed: 419 });
    for (const y of [2, -3]) rune(c, 0, y, z + 8, P.glow, z + y);
  }
  // Socket with a watching eye on each face and a bat wing spread to either side.
  shaft(c, 82, 91, prof([0, 2.8], [0.3, 3.4], [0.6, 3.2], [1, 4.4]), (x, y, z) => J(z === 86 || z === 91 ? P.belly : TRIM, x, y, z, 412, 0.04));
  for (const sy of [-1, 1]) eyeGem(c, [0, sy * 3.3, 87], 1.7, P.eye, P.pupil, P.belly);
  for (const dir of [-1, 1]) batWing(c, [dir * 3, 86], [[dir * 0.95, 11], [dir * 1.45, 15], [dir * 1.95, 13], [dir * 2.45, 9]], WING, 0, 420);
  // A yoke joins the sickles over the socket.
  K.ball(c, 0, 0, 93.5, 4.6, (x, y, z) => J(z > 95 ? P.belly : TRIM, x, y, z, 424, 0.04), false, 0.7);
  // The sickles: scaled spines outside, bone bellies honed toward the crystal, thorns along their backs.
  const R = 20;
  const A0 = 1.05;
  const at = (dir, f) => {
    const a = A0 - f * 2.2;
    return [dir * (4 + R * (Math.cos(a) - Math.cos(A0))), 93 + R * (Math.sin(A0) - Math.sin(a)), a];
  };
  for (const dir of [-1, 1]) {
    pathBlade(c, {
      x0: dir * 4, z0: 93, a0: dir * A0, len: 44, turn: -dir * 2.2, side: -dir,
      thick: (f) => Math.round(lerp(6, 2, f)),
      width: (f) => 6.2 * Math.sin(Math.PI * Math.min(1, f + 0.1)) ** 0.6 * (1 - f ** 3) + 0.5,
      paint: (p) => {
        const { u, ed, x, y, z, top, bot } = p;
        if (u < 0.3) return (top || bot) && (x + z) % 5 === 0 ? { c: P.glowHi, g: true } : scaleCol(P.scaleLo, P.scale, P.scaleHi, x, y, z, 2, 401);
        if (ed < 1.1) return J(P.edge, x, y, z, 400, 0.02);
        if (ed < 2.2 && (top || bot)) return { c: P.glow, g: true };
        return J(shade(mix(BONE, mix(P.blade, P.belly, 0.15), u), top ? 1.04 : 0.88), x, y, z, 402, 0.03);
      },
    });
    for (const f of [0.16, 0.36, 0.56, 0.76]) {
      const [x, z, a] = at(dir, f);
      const nx = dir * Math.cos(a);
      const nz = -Math.sin(a) + 0.35;
      const l = 6.5 - f * 3;
      tube(c, curve((t) => [x + nx * t * l, 0, z + nz * t * l], l), (t) => lerp(1.5, 0.4, t), (t, d, xx, yy, zz) => J(t > 0.6 ? P.edge : P.bladeDark, xx, yy, zz, 421, 0.03));
    }
  }
  // The gloom crystal, adrift between them, with splinters of itself in orbit.
  const CUT = { hi: 0xdca8ff, mid: P.glow, lo: 0x6a2cc8, edge: P.glowHi };
  cutGem(c, [0, 0, 111], [0, 0, 1], 24, 6.4, CUT, { sides: 6, waist: 0.42, seed: 422 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const z = 111 + Math.sin(i * 2.4) * 7;
    cutGem(c, [Math.cos(a) * 3.4, Math.sin(a) * 10.5, z], [Math.cos(a) * 0.2, Math.sin(a) * 0.3, 1], 6, 1.5, CUT, { sides: 4, waist: 0.4, seed: 423 + i });
  }
  motes(c, [0, 0, 112], 8, 13, 12, [P.glowHi, P.glow], 430, 0.3);
  return c.done();
}

export function duskWeapons(K) {
  return {
    darkgreatsword: () => duskGreatsword(K),
    darkstaff: () => duskStaff(K),
  };
}



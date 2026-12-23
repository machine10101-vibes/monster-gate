/**
 * Bellwarden's weapon set, each piece cut from the Drowned Belfry itself: coral-red claw armour with bone-white
 * edges and serrated teeth, verdigris bell bronze for guards, collars and pommels (a little bell hangs from most
 * of them), sea-green light glowing through arched window slots, tarred rope grips crusted with barnacles. And its
 * two rare drops: its own cutting claw, and the Knell, a small bell that still rings on a chain.
 */
import { BELL as P } from '../data/bellwarden.js';
import { J, lerp, shade, hash3, sweep, curve, tube, horn, crystal } from './monsterKit.js';

/** The Bellwarden theme for the shared weapon builders (hammer grips, shield and book bases). */
export const BELL_THEME = {
  wrap: P.coral, wrapLo: P.coralLo, wrapHi: P.coralHi, blade: P.bone, edge: P.boneHi, dark: P.stoneLo,
  guard: P.verdi, guardHi: P.verdiHi, glow: P.glow, glow2: P.glowHi, wood: P.ropeLo, string: P.rope,
  membrane: P.kelp, membraneHi: P.kelpHi, claw: P.boneHi, horn: P.bone, hornDark: P.boneLo,
};

const B_BONE = { root: P.coral, body: P.bone, tip: P.boneHi };
const B_GLASS = { core: P.glowHi, mid: P.glow, skin: P.glowLo };

/** Claw armour: coral-red plates with a paler sheen at each band and white knobs here and there. */
export function clawCol(x, y, z, band = 9, seed = 900) {
  const v = (((z % band) + band) % band);
  if (v === 0) return J(P.coralLo, x, y, z, seed, 0.04);
  if (hash3(x >> 1, y >> 1, z >> 1, seed + 1) > 0.9) return J(P.boneHi, x, y, z, seed + 2, 0.03);
  return J(v === 1 ? P.coralHi : hash3(x, y >> 1, z >> 1, seed + 3) < 0.35 ? P.coralMid : P.coral, x, y, z, seed + 4, 0.05);
}
/** Verdigris bronze, the old metal showing on the high spots. */
export const verdiCol = (x, y, z, seed = 910) => {
  const h = hash3(x, y, z, seed);
  return J(h > 0.85 ? P.bronzeHi : h > 0.7 ? P.verdiHi : h < 0.2 ? P.verdiLo : P.verdi, x, y, z, seed + 1, 0.04);
};
const boneCol = (x, y, z, seed = 915) => J(((x + y + z) & 3) === 0 ? P.boneLo : P.bone, x, y, z, seed, 0.03);
const stoneCol = (x, y, z, seed = 918) => J(((z >> 2) + (x >> 2)) & 1 ? P.stoneMid : P.stone, x, y, z, seed, 0.05);

/** Paint for a claw blade: coral on the spine, bone-white toward the edge, the edge itself pale. */
function clawBlade(p, o = {}) {
  const { spine = 0.45, seed = 920 } = o;
  const { ed, u, x, y, z, top, bot, side } = p;
  if (ed < 1.2) return J(P.boneHi, x, y, z, seed, 0.02);
  const back = side === undefined ? u < spine : side < 0 || u < spine * 0.4;
  if (back) {
    const c = clawCol(x, y, z, 9, seed + 1);
    return top || bot ? c : shade(c, 0.88);
  }
  return shade(boneCol(x, y, z, seed + 2), top ? 1.04 : 0.93);
}

/** A grip of tarred rope wound round, a bronze ring at each end and a barnacle or two on it. */
function ropeGrip(K, c, z0, z1, r) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const strand = Math.floor(z * 0.9 + ang * 1.6) & 1;
    if (hash3(x, y, z, 925) > 0.96) return J(P.barnacle, x, y, z, 926, 0.05);
    return J(strand ? P.ropeLo : P.rope, x, y, z, 927, 0.05);
  });
  K.ringAt(c, z0, r, P.verdi, 1);
  K.ringAt(c, z1, r, P.bronze, 1);
}

/** A small verdigris bell, mouth toward -z (hung from a pommel) or +z, with a glowing clapper inside. */
function smallBell(c, p, r, dir = -1, seed = 930) {
  const L = r * 1.5;
  for (let k = 0; k <= L * 2; k++) {
    const s = k / (L * 2); // 0 at the crown, 1 at the lip
    const rr = r * (0.42 + 0.5 * s ** 1.5) + (s > 0.85 ? (s - 0.85) * r * 0.9 : 0);
    const z = p[2] + dir * s * L;
    const R = Math.ceil(rr) + 1;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > rr) continue;
      if (s > 0.18 && d < rr - 1.3) continue;
      const xx = Math.floor(p[0] + x);
      const yy = Math.floor(p[1] + y);
      c.set(xx, yy, Math.floor(z), s > 0.9 || Math.abs(s - 0.3) < 0.06 ? J(P.bronze, xx, yy, k, seed, 0.04) : verdiCol(xx, yy, k, seed + 1));
    }
  }
  c.set(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2] + dir * L * 0.8), P.glowHi, true);
  c.set(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2] + dir * L * 0.65), P.glow, true);
}

/** A bead of sea glass, glowing. */
function seaGlass(K, c, x, y, z, r) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.45 ? P.glowHi : d < 0.8 ? P.glow : P.glowLo), true);
}

/** A bone-white claw tooth along a path. */
function tooth(c, pts, r0, r1 = 0.4, seed = 935) {
  horn(c, pts, r0, r1, B_BONE, { ridges: 3, seed, tipFrom: 0.7 });
}

/** A collar of bell bronze with a row of glowing arched window slots round it, like the belfry. */
function belfryCollar(K, c, z0, z1, r, seed = 940) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const slot = Math.abs(((ang / (Math.PI * 2)) * 6 + 6) % 1 - 0.5) < 0.12 && z > z0 + 1 && z < z1 - 1;
    const outer = Math.hypot(x + 0.5, y + 0.5) > r - 1.1;
    if (slot && outer) return { c: z === z1 - 2 ? P.glowHi : P.glow, g: true };
    return z === z0 || z === z1 ? J(P.bronze, x, y, z, seed, 0.04) : stoneCol(x, y, z, seed + 1);
  });
}

/* ------------------------------- swords ------------------------------- */


/** Tidetoll Greatblade: the cutting claw, lit through its fuller by a row of lancet windows. */
function bellGreatsword(K) {
  const c = K.ctx();
  ropeGrip(K, c, -18, 26, 2.4);
  smallBell(c, [0, 0, -19], 3.8, -1, 950);
  belfryCollar(K, c, 27, 34, 4.8, 951);
  for (const d of [-1, 1]) {
    tooth(c, curve((t) => [d * (5 + Math.sin(t * 1.4) * 9), 0, 31 + t * 12 + t * t * 4], 18), 3.2, 0.6, 952);
  }
  const right = (t) => (t < 0.78 ? 8.4 : 8.4 * (1 - ((t - 0.78) / 0.22) ** 1.1)) + 0.3;
  const left = (t) => (t < 0.7 ? 6.6 : 6.6 * (1 - (t - 0.7) / 0.3)) + 0.3;
  sweep(c, {
    z0: 35, z1: 128, right, left,
    bend: (t) => -6 * t ** 2.2,
    thick: (t) => Math.round(lerp(8, 3, t)),
    paint: (p) => {
      const { u, t, x, y, z, top, bot, side } = p;
      // Lancet windows down the fuller, glowing sea-green.
      const wz = (z - 40) % 17;
      if (side < 0 && u < 0.35 && (top || bot) && t < 0.78 && wz > 2 && wz < 13 && Math.abs(p.x - p.xc + 1) < (wz > 10 ? 2 - (wz - 10) * 0.6 : 2)) return { c: wz < 6 ? P.glowHi : P.glow, g: true };
      return clawBlade(p, { spine: 0.55, seed: 953 });
    },
    teeth: [{ side: 1, from: 0.05, to: 0.82, every: 7, len: 4, base: 3, col: P.bone, tip: P.boneHi, rake: 0.7 }],
  });
  // A barnacle crust where the blade meets the collar, and a starfish on it.
  for (const [x, y, z] of [[-5, 3, 37], [4, -3, 39], [-2, 4, 41], [6, 3, 36]]) K.ball(c, x, y, z, 1.4, (xx, yy, zz, d) => (d < 0.45 ? P.barnacleLo : P.barnacle));
  return c.done();
}


/* ---------------------------- staff and wand -------------------------- */

/** Belfry Staff: a little open belfry of sea-worn stone on a claw-plated shaft, a glowing bell swinging inside. */
function bellStaff(K) {
  const c = K.ctx();
  K.rod(c, -14, 84, 2, (x, y, z) => (z % 11 === 0 ? J(P.bronze, x, y, z, 990, 0.04) : clawCol(x, y, z, 11, 991)));
  ropeGrip(K, c, -6, 26, 2.3);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => verdiCol(x, y, z, 992));
  // The belfry: four stone piers, a floor and a pyramid roof, open arches between.
  const H = 7;
  for (let z = 84; z <= 112; z++) {
    const roof = z > 104;
    const half = roof ? Math.max(0, Math.round(H * (1 - (z - 104) / 9))) : H;
    for (let y = -half; y <= half; y++) for (let x = -half; x <= half; x++) {
      const edge = Math.max(Math.abs(x + 0.5), Math.abs(y + 0.5));
      if (roof) {
        if (edge > half - 1) c.set(x, y, z, z % 2 ? stoneCol(x, y, z, 993) : J(P.stoneHi, x, y, z, 994, 0.04));
        continue;
      }
      const floor = z < 87 || z > 101;
      const pier = Math.abs(x + 0.5) > H - 2.2 && Math.abs(y + 0.5) > H - 2.2;
      if (floor) {
        if (edge <= H) c.set(x, y, z, z === 84 || z === 104 ? J(P.stoneHi, x, y, z, 995, 0.04) : stoneCol(x, y, z, 996));
      } else if (pier) c.set(x, y, z, stoneCol(x, y, z, 997));
    }
  }
  smallBell(c, [0, 0, 101], 4, -1, 998);
  K.rod(c, 101, 104, 0.8, P.iron);
  seaGlass(K, c, 0, 0, 92, 2.2);
  // Kelp hanging off the eaves, a gull feather in the roof.
  for (const [x, y] of [[7, 3], [-7, -2], [2, 7], [-3, -7]]) tube(c, curve((t) => [x * (1 + t * 0.1), y * (1 + t * 0.1), 103 - t * 12], 12), (t) => lerp(1, 0.4, t), (t, d, xx, yy, zz) => J(t > 0.5 ? P.kelpHi : P.kelp, xx, yy, zz, 999, 0.05));
  tube(c, curve((t) => [1 + t * 2, 1, 110 + t * 7], 8), (t) => lerp(1, 0.3, t), (t) => (t > 0.85 ? 0x5a5a5a : P.feather));
  return c.done();
}


/* -------------------------- the rare drops --------------------------- */

/**
 * Bellwarden's Cutting Claw: its own long cutting claw, cut off at the wrist. A coral-red palm with knobs of
 * bone, the long fixed finger for the blade with a saw of white teeth, the hinged finger above it a hand's width
 * apart, and the wrist set in a belfry collar whose windows glow. A small bell hangs at the pommel.
 */
export function bellwardenClawVoxels(K) {
  const c = K.ctx();
  ropeGrip(K, c, -15, 24, 2.6);
  smallBell(c, [0, 0, -16], 4.4, -1, 1040);
  belfryCollar(K, c, 25, 33, 5.4, 1041);
  // The palm: a swollen coral shell, bone underneath, knobbed.
  K.ball(c, 0, 0, 44, 8.5, (x, y, z, d) => {
    if (x > 3 && d > 0.6) return boneCol(x, y, z, 1042);
    if (d > 0.82 && hash3(x >> 1, y >> 1, z >> 1, 1043) > 0.82) return J(P.boneHi, x, y, z, 1044, 0.03);
    return clawCol(x, y, z, 8, 1045);
  }, false, 1.5, 0.75);
  // The fixed finger: the blade, long and straight-backed, its inner edge sawn with teeth.
  sweep(c, {
    z0: 52, z1: 132,
    right: (t) => 7.2 * (1 - t ** 2.6) + 0.5,
    left: (t) => 3.6 * (1 - t ** 1.4) + 0.4,
    bend: (t) => -4 * t * t,
    thick: (t) => Math.round(lerp(8, 2, t)),
    paint: (p) => clawBlade(p, { spine: 0.6, seed: 1046 }),
    teeth: [{ side: 1, from: 0.04, to: 0.86, every: 6, len: 4, base: 3, col: P.bone, tip: P.boneHi, rake: 0.6 }],
  });
  // The hinged finger, standing open above the blade.
  horn(c, curve((t) => [-5 - Math.sin(t * 1.3) * 7, 0, 50 + t * 46], 46), 4.2, 0.7, { root: P.coralLo, body: P.coral, tip: P.boneHi }, { ridges: 6, seed: 1047, tipFrom: 0.8 });
  for (let k = 0; k < 6; k++) {
    const t = 0.15 + k * 0.12;
    tooth(c, [[-5 - Math.sin(t * 1.3) * 7 + 2.5, 0, 50 + t * 46], [-5 - Math.sin(t * 1.3) * 7 + 5, 0, 52 + t * 46]], 1.2, 0.3, 1048 + k);
  }
  // Sea-green light leaking from the wrist, barnacles and a starfish on the palm.
  for (const [x, y, z] of [[-6, 4, 40], [-3, -5, 47], [-7, -2, 50], [2, 6, 38]]) K.ball(c, x, y, z, 1.5, (xx, yy, zz, d) => (d < 0.45 ? P.barnacleLo : P.barnacle));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    tube(c, curve((t) => [-4 + Math.cos(a) * t * 4, 6.5 + t * 0.3, 44 + Math.sin(a) * t * 4], 4), (t) => lerp(1.1, 0.4, t), (t, d, x, y, z) => J(t > 0.7 ? P.coralHi : P.starfish, x, y, z, 1053, 0.05));
  }
  crystal(c, [0, 0, 29], [0, 0, 1], 3, 2, B_GLASS, { seed: 1054, skinGlow: true });
  return c.done();
}

/**
 * The Knell of Bellwarden: a small bell of verdigris bronze, sea-green light burning inside it, hung from a
 * barnacled ring with a starfish and a gull feather caught in it, on a chain of bronze links and sea-glass beads.
 */
export function bellwardenKnellVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // The bell, mouth down (-y): profile round the y axis.
  const top = 14;
  const lip = -6;
  for (let y = lip; y <= top; y++) {
    const s = (top - y) / (top - lip);
    let r = 4 + 7 * s ** 1.6;
    if (s > 0.85) r += (s - 0.85) * 12;
    const R = Math.ceil(r) + 1;
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5);
      if (d > r) continue;
      const inner = d < r - 1.6 && s > 0.12;
      if (inner) {
        // The light inside, seen up through the mouth.
        if (d < r - 2.6 && s > 0.3) c.set(x, y, z, s > 0.8 ? P.glowHi : P.glow, true);
        continue;
      }
      let col;
      if (s > 0.92 || Math.abs(s - 0.22) < 0.04) col = J(P.bronzeHi, x, y, z, 1060, 0.04);
      else if (Math.abs(s - 0.55) < 0.06 && ((Math.atan2(z, x) * 8) & 1)) col = J(P.glow, x, y, z, 1061, 0.03);
      else col = verdiCol(x, y, z, 1062);
      c.set(x, y, z, col, Math.abs(s - 0.55) < 0.06 && ((Math.atan2(z, x) * 8) & 1) === 1);
    }
  }
  // The clapper, glowing.
  K.ball(c, 0, lip - 1, 0, 2.2, (x, y, z, d) => (d < 0.5 ? P.glowHi : P.glow), true);
  // Barnacles on the shoulder, a starfish on the face, a gull feather tucked behind.
  for (const [x, y, z] of [[5, 9, 3], [-4, 11, 4], [3, 12, -4], [-6, 5, -5]]) K.ball(c, x, y, z, 1.7, (xx, yy, zz, d) => (d < 0.45 ? P.barnacleLo : P.barnacle));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    tube(c, curve((t) => [Math.cos(a) * t * 5, 3 + Math.sin(a) * t * 5, 9.5 - t * 0.5], 5), (t) => lerp(1.3, 0.5, t), (t, d, x, y, z) => J(t > 0.75 ? P.coralHi : P.starfish, x, y, z, 1063, 0.05));
  }
  tube(c, curve((t) => [6 + t * 6, 12 + t * 8, -3 - t * 2], 11), (t) => lerp(1.2, 0.4, t), (t) => (t > 0.85 ? 0x5a5a5a : t < 0.1 ? 0xbcbcb0 : P.feather));
  // The crown loop and the ring the chain runs through.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3.2, top + 4 + Math.sin(a) * 2.6, 0, P.bronze);
    c.set(Math.cos(a) * 3.2, top + 4 + Math.sin(a) * 2.6, 1, P.bronzeLo);
  }
  // The chain: bronze links and rope, with a bead of sea glass every so often.
  const chainCol = (s) => (Math.floor(s / 3) % 3 === 2 ? P.rope : Math.floor(s / 3) % 2 ? P.bronze : P.verdi);
  const beads = (pts, every) => {
    let s = 0;
    let next = every / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (next <= s + len) {
        const t = (next - s) / len;
        seaGlass(K, c, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 2);
        next += every;
      }
      s += len;
    }
  };
  const pts = [];
  const y0 = top + 4;
  if (!worn) {
    const Rx = 34;
    const Ry = 30;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rx * Math.sin(th), y0 + Ry * (1 - Math.cos(th)), -1 + Math.sin(th * 2) * 0.5]);
    }
    tube(c, pts, 1.25, (s) => chainCol(s * 120));
    beads(pts, 21);
  } else {
    const Rn = 22;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rn * Math.sin(th), y0 + 8 * (1 - Math.cos(th)) * 0.5, -Rn * (1 - Math.cos(th))]);
    }
    tube(c, pts, 1.1, (s) => chainCol(s * 120));
    beads(pts, 24);
  }
  return c.done();
}

/**
 * Tidetoll Great Maul (bellhammer_twohand): a drum of the belfry's barnacled stone with lit lancet slots, the great
 * bell itself for one striking face, the crusher claw's knuckle for the other and a verdigris spire on top. Grip at
 * the origin, haft along +z, striking faces toward +x and -x, as in twoHammersBoss.js.
 */
function bellTwoHammer(K) {
  const c = K.ctx();
  K.rod(c, -10, 78, 2.3, (x, y, z) => clawCol(x, y, z, 7, 1000));
  ropeGrip(K, c, -8, 38, 2.8);
  for (const z of [46, 47, 77]) K.ringAt(c, z, 2.9, z === 47 ? P.bronzeHi : P.verdi, z);
  smallBell(c, [0, 0, -10], 3.2, -1, 1001);
  const Z = 86;
  const R = 10.5;
  // The stone drum: ashlar courses round the x axis, a ring of lit lancet slots, barnacles on the stone.
  for (let x = -12; x <= 12; x++)
    for (let y = -R - 1; y <= R; y++)
      for (let z = Z - R - 1; z <= Z + R; z++) {
        const py = y + 0.5;
        const pz = z + 0.5 - Z;
        const d = Math.hypot(py, pz);
        if (d > R) continue;
        const outer = d > R - 1.4;
        const ang = Math.atan2(py, pz);
        const slot = outer && Math.abs(x) <= 6 && Math.abs(((ang / (Math.PI * 2)) * 8 + 8) % 1 - 0.5) < 0.13 && Math.abs(x) % 6 !== 0;
        if (slot) c.set(x, y, z, Math.abs(x) === 3 ? P.glowHi : P.glow, true);
        else if (Math.abs(x) >= 11) c.set(x, y, z, J(P.bronze, x, y, z, 1002, 0.04));
        else if (outer && hash3(x, y, z, 1003) > 0.95) c.set(x, y, z, J(P.barnacle, x, y, z, 1004, 0.05));
        else c.set(x, y, z, x % 4 === 0 ? J(P.mortar, x, y, z, 1005, 0.04) : stoneCol(x, y, z, 1006));
      }
  // +x: the great bell, its lip the striking face, sea-green light inside.
  for (let a = 0; a <= 12; a++) {
    const s = a / 12;
    const rr = 7 + 5.5 * s ** 1.4 + (s > 0.8 ? (s - 0.8) * 6 : 0);
    const x = 12 + a;
    const Rr = Math.ceil(rr) + 1;
    for (let y = -Rr; y <= Rr; y++)
      for (let z = Z - Rr; z <= Z + Rr; z++) {
        const d = Math.hypot(y + 0.5, z + 0.5 - Z);
        if (d > rr) continue;
        if (a > 2 && d < rr - 1.6) { if (a > 9) c.set(x, y, z, P.glow, true); continue; }
        c.set(x, y, z, s > 0.85 || a === 6 ? J(P.bronzeHi, x, y, z, 1007, 0.04) : verdiCol(x, y, z, 1008));
      }
  }
  // -x: the crusher claw's knuckle, coral with bone-white knobs.
  K.ball(c, -17, 0, Z, 8.5, (x, y, z) => (hash3(x >> 1, y >> 1, z >> 1, 1009) > 0.86 ? P.boneHi : clawCol(x, y, z, 5, 1010)), false, 1.1, 1, 1);
  for (const [y, z] of [[-4, Z - 4], [4, Z - 4], [0, Z + 5], [-4, Z + 3], [4, Z + 3]]) tooth(c, curve((t) => [-23 - t * 4, y * (1 + t * 0.2), z], 5), 1.8, 0.5, 1011);
  // The spire on top, verdigris over a stone cap.
  horn(c, curve((t) => [0, 0, Z + R - 1 + t * 16], 16), 4, 0.5, { root: P.stone, body: P.verdi, tip: P.verdiHi }, { ridges: 5, seed: 1012, tipFrom: 0.9 });
  // Kelp trailing from the drum.
  for (const y of [-6, 6]) tube(c, curve((t) => [-6 + t * 2, y + Math.sin(t * 6) * 1.2, Z - R - t * 14], 14), 0.9, (t, d, x, yy, z) => J(t > 0.7 ? P.kelpLo : P.kelp, x, yy, z, 1013, 0.05));
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

export function bellWeapons(K) {
  return {
    bellhammer_twohand: () => bellTwoHammer(K),
    bellgreatsword: () => bellGreatsword(K),
    bellstaff: () => bellStaff(K),
  };
}

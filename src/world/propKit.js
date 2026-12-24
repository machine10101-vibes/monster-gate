import { hash3 } from '../engine/voxel.js';
import { GLOW } from '../entities/piratePaint.js';
import { carveForm, ell, lathe, path, slab, toneAt, vnoise } from '../entities/giantForm.js';
import { cast } from './denStone.js';

/**
 * What the furniture of the two great instances is carved with (src/world/hollowmereProps.js, src/world/loomProps.js):
 * plain shapes named for what they are made of, and a coat of paint for each stuff. A unit is a metre, y 0 the floor.
 *
 *   make({ K, box, shapes, ...own })   the model: every shape wears COATS[its tag], or `own[its tag]` where one is given
 */

export const mod = (v, n) => ((v % n) + n) % n;
export const h1 = (i, s, k = 0) => hash3(i, k, s, 1201);
export const grain = (q, f, s) => vnoise(q.x * f, q.y * f, q.z * f, s) - 0.5;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const RAMP = {
  stone: [0x262a33, 0x393f4b, 0x505868, 0x6c7586, 0x8d96a6, 0xb2bac6],
  slate: [0x15171f, 0x222631, 0x323845, 0x454d5d, 0x5e6879, 0x7e899a],
  marble: [0x57525e, 0x7a7480, 0x9d969f, 0xbfb8be, 0xdbd5d8, 0xf1edee],
  jet: [0x0b0b10, 0x16161e, 0x24242f, 0x363645, 0x4d4d60, 0x6e6e84],
  iron: [0x15161d, 0x242630, 0x373a46, 0x50545f, 0x737886, 0xa1a7b5],
  wood: [0x1b100b, 0x2d1b12, 0x432a1b, 0x5d3a26, 0x7a5034, 0x976a46],
  pale: [0x3a3028, 0x584a3c, 0x786650, 0x988468, 0xb8a486, 0xd6c6a8],
  velvet: [0x24040a, 0x430913, 0x670f1e, 0x8e172a, 0xb4263a, 0xd6505e],
  purple: [0x180c24, 0x2a1540, 0x40225e, 0x5a347e, 0x7a4ea2, 0xa078c4],
  linen: [0x6a6256, 0x8c8272, 0xaca290, 0xc8bfae, 0xe0d9ca, 0xf4efe4],
  gold: [0x3a2a12, 0x5f461c, 0x886629, 0xb28a3a, 0xd8b459, 0xf4dc90],
  brass: [0x34240e, 0x573d17, 0x7e5c24, 0xa67f35, 0xcca650, 0xecd07e],
  bone: [0x4e4232, 0x76664e, 0x9e8c6c, 0xc2b08c, 0xdccdaa, 0xf0e6cc],
  moss: [0x141d14, 0x213020, 0x324630, 0x486240, 0x648254, 0x86a46c],
  earth: [0x1a120e, 0x2c1f17, 0x423025, 0x5a4435, 0x755b48, 0x92765e],
  bark: [0x1c1512, 0x30241d, 0x48372b, 0x624c3b, 0x7f664f, 0xa08668],
  wax: [0x8c7a5a, 0xb09c76, 0xd0bd96, 0xe6d8b6, 0xf4ebd2, 0xfffaea],
  silk: [0x6c6a86, 0x9490b0, 0xb8b4d0, 0xd6d3e6, 0xebe9f4, 0xfdfcff],
  amber: [0x4a2006, 0x7c3a0a, 0xb05c10, 0xdc8620, 0xf4b444, 0xffdf92],
  honey: [0x5c3206, 0x8e540c, 0xbe7e18, 0xe2a832, 0xf6cc5e, 0xffeca4],
  paper: [0x4c4238, 0x6c5e50, 0x8e7e6c, 0xaea08c, 0xccc0ae, 0xe6dece],
  chitin: [0x140f1a, 0x251b30, 0x3a2b48, 0x544066, 0x745c88, 0x9c84b0],
  jade: [0x10302a, 0x1c4c40, 0x2c6c5a, 0x429078, 0x66b498, 0x9ad8be],
  leaf: [0x122414, 0x1e3a1e, 0x2e562a, 0x44763a, 0x649a50, 0x90be70],
};
export const FLAME = 0xffb648 | GLOW;
export const CANDLE = 0xffe2a0 | GLOW;
export const BLOOD_LIT = 0xff3a48 | GLOW;
export const MOONLIT = 0xa8ccff | GLOW;
export const SILKLIT = 0xd8c8ff | GLOW;
export const AMBERLIT = 0xffb040 | GLOW;
export const glow = (hex) => hex | GLOW;

/** A tone of `ramp`: lit from above and in front, in broad patches `size` to the metre. `more` lifts or lowers all of it. */
export const tone = (q, ramp, more = 0, { size = 1.4, rough = 0.4, base = 0.48, seed = 1211 } = {}) => toneAt(ramp, base + q.ny * 0.24 + q.nz * 0.06 + more + grain(q, size, seed) * rough);
/** Blocks of cut stone in courses `course` high and `wide` long, dark in the joints, green where the wet has stood. */
export function ashlar(q, ramp = RAMP.stone, { course = 0.52, wide = 0.96, more = 0, damp = 0.7 } = {}) {
  const row = Math.floor(q.y / course);
  const u = Math.abs(q.nx) > Math.abs(q.nz) ? q.z : q.x;
  const along = mod(u + (row % 2 ? wide / 2 : 0) + 40, wide);
  const flat = Math.abs(q.ny) > 0.75;
  if (!flat && (mod(q.y, course) < 0.09 || along < 0.09)) return ramp[0];
  if (q.y < damp * (0.5 + vnoise(q.x * 1.8, 3, q.z * 1.8, 1212)) && grain(q, 2.4, 1213) > -0.06) return tone(q, RAMP.moss, -0.06, { size: 3 });
  const cut = hash3(row, Math.floor((u + (row % 2 ? wide / 2 : 0) + 40) / wide), 0, 1214);
  return tone(q, ramp, more + (cut - 0.5) * 0.2, { rough: 0.3 });
}
/** Boards `wide` metres across, the grain running along `axis`. */
export function boards(q, ramp = RAMP.wood, { wide = 0.3, axis = 'y', more = 0 } = {}) {
  const across = axis === 'y' ? (Math.abs(q.nx) > Math.abs(q.nz) ? q.z : q.x) : axis === 'x' ? (Math.abs(q.ny) > 0.6 ? q.z : q.y) : (Math.abs(q.ny) > 0.6 ? q.x : q.y);
  const along = q[axis];
  if (mod(across, wide) < 0.05) return ramp[0];
  return toneAt(ramp, 0.42 + q.ny * 0.2 + more + (hash3(Math.floor(across / wide), 0, 0, 1215) - 0.5) * 0.2 + (vnoise(across * 9, along * 0.8, 0, 1216) - 0.5) * 0.4);
}
const rust = (q, ramp) => (grain(q, 2.2, 1217) > 0.26 ? 0x5e3424 : tone(q, ramp, 0, { size: 3, rough: 0.26 }));
/** Woven cloth, `folds` of it to the metre round whatever it hangs on. */
export const cloth = (q, ramp, more = 0, folds = 3) => toneAt(ramp, 0.46 + q.ny * 0.16 + more + Math.sin((q.x + q.z) * folds * 6.28) * 0.14 + grain(q, 1.6, 1218) * 0.24);

/** What every stuff looks like: q -> colour. */
export const COATS = {
  stone: (q) => ashlar(q), block: (q) => tone(q, RAMP.stone), slate: (q) => tone(q, RAMP.slate), jet: (q) => tone(q, RAMP.jet, 0, { rough: 0.24 }),
  marble: (q) => (Math.abs(vnoise(q.x * 1.3 + q.y * 0.6, q.y * 1.3, q.z * 1.3, 1219) - 0.5) < 0.025 ? RAMP.marble[1] : tone(q, RAMP.marble, 0.06, { rough: 0.2 })),
  iron: (q) => rust(q, RAMP.iron), steel: (q) => tone(q, RAMP.iron, 0.22, { rough: 0.2 }),
  wood: (q) => boards(q), beam: (q) => tone(q, RAMP.wood, -0.04, { size: 3 }), pale: (q) => boards(q, RAMP.pale),
  velvet: (q) => cloth(q, RAMP.velvet), purple: (q) => cloth(q, RAMP.purple), linen: (q) => cloth(q, RAMP.linen), rag: (q) => cloth(q, RAMP.linen, -0.24),
  gold: (q) => tone(q, RAMP.gold, 0.06, { rough: 0.24 }), brass: (q) => tone(q, RAMP.brass, 0, { rough: 0.3 }), bone: (q) => tone(q, RAMP.bone, 0, { size: 3 }),
  moss: (q) => tone(q, RAMP.moss, 0, { size: 3 }), earth: (q) => tone(q, RAMP.earth, 0, { size: 2.6 }), bark: (q) => toneAt(RAMP.bark, 0.4 + q.ny * 0.22 + (vnoise(q.x * 6, q.y * 0.8, q.z * 6, 1220) - 0.5) * 0.7),
  wax: (q) => tone(q, RAMP.wax, 0.1, { rough: 0.16 }), silk: (q) => tone(q, RAMP.silk, 0.02, { rough: 0.24 }), paper: (q) => tone(q, RAMP.paper), chitin: (q) => tone(q, RAMP.chitin, 0, { size: 2.6 }),
  amber: (q) => glow(toneAt(RAMP.amber, 0.44 + q.ny * 0.2 + grain(q, 2, 1221) * 0.8)), honey: (q) => glow(toneAt(RAMP.honey, 0.4 + q.ny * 0.2 + grain(q, 1.6, 1222) * 0.6)),
  jade: (q) => tone(q, RAMP.jade, 0, { rough: 0.3 }), leaf: (q) => tone(q, RAMP.leaf, 0, { size: 4, rough: 0.6 }),
  flame: () => FLAME, heart: () => CANDLE, dark: () => 0x07070b, blood: (q) => tone(q, RAMP.velvet, 0.06, { rough: 0.2 }), moon: () => MOONLIT, ember: () => BLOOD_LIT,
};

/** The parts of a model: every shape painted by its tag. `edge` is how far a painter may reach outside the skin. */
export function make({ K, box, shapes, blend = 0.14, core = 0x14141a, size = 1, ...own }) {
  return cast(carveForm({ K, box, shapes, blend, core, paint: (q) => (q.d > 0 ? 0 : (own[q.tag] || COATS[q.tag])(q)) }), size);
}

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

export const cut = (tag, c, h, o) => slab(tag, c, h, 0.02, o);
export const post = (tag, [x, y, z], tall, r0, r1 = r0) => lathe(tag, [x, y + tall, z], [[0, r1], [tall, r0]], 'y');
export const rod = (tag, a, b, r = 0.06, r1 = r) => path(tag, [a, b], r, r1, { hard: true });
/** A turned thing standing at (x, y, z): `prof` lists [height, radius] from its foot up. */
export function turned(tag, [x, y, z], prof, { wall = 0 } = {}) {
  const top = prof[prof.length - 1][0];
  return lathe(tag, [x, y + top, z], prof.map(([h, r]) => [top - h, r]).reverse(), 'y', { wall });
}
/** A shape cut away by another: `from` less every one of `holes`. */
export const less = (from, ...holes) => ({ ...from, d: (x, y, z) => holes.reduce((d, h) => Math.max(d, -h.d(x, y, z)), from.d(x, y, z)) });
/** Kept only where `keep(x, y, z)` is below zero. */
export const kept = (from, keep) => ({ ...from, d: (x, y, z) => Math.max(from.d(x, y, z), keep(x, y, z)) });
/** A candle `h` tall and its flame. */
export const candle = ([x, y, z], h = 0.34, r = 0.06) => [rod('wax', [x, y, z], [x, y + h, z], r), rod('flame', [x, y + h + 0.05, z], [x, y + h + 0.16, z], 0.055, 0.02)];
/** The outline of a pointed arch, below zero inside it: `w` half its width, `h` to its point, springing at h - w * 1.5. */
export function lancet(x, y, w, h) {
  const spring = h - w * 1.5;
  if (y < spring) return Math.abs(x) - w;
  // Each side is part of a circle struck from beyond the other.
  const R = w * 1.625;
  return Math.hypot(Math.abs(x) + R - w, y - spring) - R;
}
/** A skull `s` across at (x, y, z), looking along +z turned by `turn`. Its sockets are 'dark'. */
export function skull(x, y, z, s, turn = 0) {
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  const at = (a, b, d) => [x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s];
  return [ell('bone', at(0, 0.6, -0.1), [0.46 * s, 0.44 * s, 0.5 * s]), ell('bone', at(0, 0.24, 0.2), [0.3 * s, 0.24 * s, 0.26 * s]), ...[-1, 1].map((k) => ell('dark', at(k * 0.18, 0.52, 0.34), 0.12 * s, { hard: true }))];
}

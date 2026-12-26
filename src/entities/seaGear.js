import { carveForm, clamp01, ell, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, boot, cloth, cut, foreArm, hide, lit, metal, rucked, sheet, shin, stud, thigh, upperArm, worked } from './manForm.js';

/**
 * What men who went to sea wear and carry (the Pirate, src/entities/pirateForm.js; the Cursed Pirate,
 * src/entities/cursedPirateForm.js), carved over the kit's man (src/entities/manForm.js): the skirts, sleeves and cuffs of a
 * captain's coat, a sash, a tricorne, sea boots and a cutlass. `seaGear` takes the colours, each a ramp from dark to light, and
 * `worn(q, what)`, true where that cloth has rotted away, and `gap(y)`, how far to each side the coat hangs open, and gives
 * back what makes each piece; `stout`: how much bigger round than an ordinary strong man's his limbs and his coat are.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const K = 1.8;
const FINE = 2.4;
const R0 = 3.75;

export function seaGear({ COAT, LINING, GOLD, SHIRT, RED, BREECH, BOOT, FELT, STEEL, PLUME, worn = null, gap = (y) => 2.7 - y * 0.2, stout = 1 }) {
  const lace = (q, more = 0) => metal(GOLD, q, more);
  /** The rings of a loft, made as big round as he is. */
  const girth = (rings) => rings.map(([y, x, z, ...r]) => [y, x, z, ...r.map((v) => v * stout)]);

  /** The two ends of the sash, that hang from the knot. */
  const sash = () => carveForm({
    K, box: [-1.8, 2.2, -8.4, 0.8, -1, 1], blend: 0.2, core: RED[1],
    shapes: [
      slab('sash', [-0.4, -2.9, 0.1], [0.95, 3.1, 0.3], 0.25, { rot: [0, 0, 0.06] }), slab('sash', [0.8, -3.7, -0.2], [0.95, 4, 0.3], 0.25, { rot: [0, 0, -0.08] }),
    ],
    paint: (q) => (q.d > 0 || worn?.(q, 'sash') || (q.y < -5.4 && floor(q.x * 2.4 + 40) % 2 && q.y < -7 + (q.x > 0.2 ? 0 : 1.6)) ? 0 : (q.x > 0.2 ? abs(q.y + 6.5) : abs(q.y + 5)) < 0.42 ? lace(q) : cloth(RED, q, sin(q.x * 4) * 0.12)),
  });

  /** The skirts of his coat, open before him and slit behind. */
  const skirts = () => {
    const bell = loft('coat', 'y', girth([[-12.2, 0, -0.5, 8.4, 6.2, 6.8], [-9, 0, -0.4, 7.6, 5.6, 6], [-5, 0, -0.2, 6.6, 4.9, 5], [-1.5, 0, 0, 5.8, 4.2, 4.2], [1.8, 0, 0, 5.4, 4, 3.9]]));
    const hung = worked(bell, (x, y, z) => sin(atan2(x, z) * 9) * 0.3 * clamp01(-y / 8));
    return carveForm({
      K, box: [-9.6 * stout, 9.6 * stout, -12.2, 1.8, -8.2 * stout, 7 * stout], blend: 0.3, core: COAT[2],
      shapes: [cut(sheet(hung, 0.4), (x, y, z) => max(-11.6 - y + sin(x * 1.1) * 0.12, y - 1.5, z > 0 ? gap(y) - abs(x) : -y > 5 ? 0.24 + (-y - 5) * 0.05 - abs(x) : -9))],
      paint(q) {
        if (q.d > 0 || worn?.(q, 'skirts')) return 0;
        const { x, y, z } = q;
        const u = abs(x);
        const inside = hung.d(x, y, z) < -0.12;
        if (y < -10.8 || (z > 0 && u < gap(y) + 0.75) || (z < 0 && y < -5 && u < 0.95)) return lace(q, inside ? -0.25 : 0);
        if (inside) return cloth(LINING, q, -0.12);
        // Pocket flaps with three buttons.
        const a = abs(around(q));
        if (abs(a - 1.25) < 0.42 && y < -2.6 && y > -5.1 - cos((a - 1.25) * 7.4) * 0.5) return y > -3 || y < -4.8 ? lace(q, -0.1) : stud(a * 6.4, y + 4, 1.6, 0.4) < 1 ? lace(q, 0.2) : cloth(COAT, q, 0.12);
        return cloth(COAT, q, sin(atan2(x, z) * 9) * 0.1 * clamp01(-y / 6));
      },
    });
  };

  /** The tricorne: a felt brim caught up on three sides, laced with gold, with a plume behind the left cock. */
  const tricorne = ({ badge = true, plume = true, more = [], paint = null } = {}) => () => {
    const brim = {
      tag: 'brim', hard: true, at: 0, over: 0,
      d(x, y, z) {
        const r = hypot(x, z);
        const a = atan2(x, z);
        const c = clamp01((1 + cos(3 * a)) / 2) ** 1.6;
        const [R, H] = [R0 + 1.35 + 4 * c, 4 - 2.7 * c];
        const [ex, ey] = [R - R0, H];
        const [px, py] = [r - R0, y];
        // A little hollow on its way out, so that it curls.
        let t = clamp01((px * ex + py * ey) / (ex * ex + ey * ey));
        const sag = -sin(t * PI) * (0.35 + 0.75 * c);
        brim.at = t;
        brim.over = py - ey * t - sag;
        return (hypot(px - ex * t, py - ey * t - sag) - 0.4) * 0.72;
      },
    };
    return carveForm({
      K: 2.2, box: [-9.6, 9.6, -1, 9.4, -9, 10.2], blend: 0.4, core: FELT[1],
      shapes: [
        brim,
        loft('crown', 'y', [[-0.6, 0, 0, 3.9, 4, 4.1], [1.4, 0, 0, 3.8, 3.9, 4], [3.2, 0, 0, 3.3, 3.4, 3.5], [4.3, 0, 0, 2, 2.1, 2.2]]),
        // Skull and bones on the cock over his good eye.
        ...(!badge ? [] : [ell('bone', [4.35, 3.05, 2.55], [1.05, 1, 1.05], { hard: true }), slab('bone', [4.4, 1.95, 2.6], [0.6, 0.5, 0.6], 0.2, { rot: [0, 1.05, 0] }),
        ...[-1, 1].map((s) => path('bone', [[3.2, 2.5 + s * 1.05, 4.3], [5.2, 2.5 - s * 1.05, 0.9]], 0.34, 0.34, { hard: true }))]),
        // The plume, curling back.
        ...(!plume ? [] : [path('quill', [[-4, 1.8, 0.6], [-5.2, 5.2, -1.4], [-5.2, 7, -4.4], [-4.5, 6.4, -7.4]], 0.9, 1.5, { hard: true, flat: 0.5 }),
        ell('stud', [-4.3, 2.2, 1], [0.75, 0.75, 0.75], { hard: true })]), ...more,
      ],
      paint(q) {
        const { x, y, z, d } = q;
        if (d > 0) return 0;
        const own = paint?.(q);
        if (own != null) return own;
        if (q.tag === 'bone') return (hypot(x - 4.35, y - 3.05, z - 2.55) < 1.3 && abs(y - 3.1) < 0.36 && abs(abs((x - 4.35) * 0.5 - (z - 2.55) * 0.87) - 0.48) < 0.26) ? 0x1c1412 : toneAt(SHIRT, lit(q, 0.2));
        if (q.tag === 'quill') {
          const t = q.shape.along(x, y, z);
          // Barbs, split here and there along the edge.
          if (sin((y - z) * 3.4) > 0.72 && d > -0.5) return 0;
          return toneAt(PLUME, clamp01(0.12 + t * 0.62 + q.nx * -0.12 + sin((y - z * 0.6) * 4) * 0.1));
        }
        if (q.tag === 'stud') return lace(q, 0.2);
        if (q.tag === 'brim') {
          brim.d(x, y, z);
          if (worn?.(q, 'brim', brim.at)) return 0;
          if (brim.at > 0.86) return lace(q);
          return toneAt(FELT, lit(q, (vnoise(x, y, z, 3) - 0.5) * 0.2 + 0.04));
        }
        return y < 0.9 ? cloth(RED, q, -0.1) : toneAt(FELT, lit(q, 0.02));
      },
    });
  };

  /** The tails of his scarf, that stream out behind him. */
  const knot = () => carveForm({
    K: 2, box: [-2, 2, -6.4, 1.2, -1.6, 1], blend: 0.4, core: RED[1],
    shapes: [ell('red', [0, 0, 0], [1, 0.8, 0.8]), path('red', [[-0.3, -0.2, -0.2], [-0.8, -3, -0.5], [-0.7, -5.8, -0.3]], 0.5, 0.95, { hard: true, flat: 1 }), path('red', [[0.4, -0.2, -0.2], [0.9, -2.4, -0.2], [1, -4.4, 0]], 0.5, 0.8, { hard: true })],
    paint: (q) => (q.d > 0 || worn?.(q, 'knot') || abs(q.z + 0.3) > 0.62 && q.y < -1 ? 0 : cloth(RED, q, sin(q.x * 5) * 0.14)),
  });

  const sleeve = (side) => () => carveForm({
    K, box: [-4 * stout, 4 * stout, -10, 3.2 * stout, -4 * stout, 4 * stout], shell: 0.6, blend: 1.4, core: COAT[1],
    shapes: upperArm('coat', side, 1.02 * stout).map((s) => rucked(s, -8, 3.4, 0.24)),
    paint(q) {
      // A strap of gold lace on the shoulder, frayed at its edge.
      const tab = q.y > 0.7 && abs(q.z) < 1.7;
      if (q.d > (tab ? 0.55 : 0.02)) return 0;
      if (tab) return abs(q.z) > 1.2 ? lace(q, -0.12) : lace(q, 0.06);
      if (abs(q.y - 0.4) < 0.24) return cloth(COAT, q, -0.26);
      return cloth(COAT, q);
    },
  });
  /** The forearm in its sleeve, with a great turned-back cuff and the ruffle of his shirt below it. */
  const forearm = () => carveForm({
    K, box: [-4.4 * stout, 4.4 * stout, -9.2, 1.8, -4.4 * stout, 4.4 * stout], blend: 0.8, core: COAT[1],
    shapes: [
      ...foreArm('coat', 1.02 * stout).map((s) => rucked(s, 0, 3, 0.22)),
      loft('cuff', 'y', girth([[-6.7, 0, 0, 2.55, 2.65, 2.6], [-5, 0, 0, 2.85, 2.95, 2.9], [-3, 0, 0, 3.05, 3.15, 3.1]]), { hard: true }),
      worked(loft('lace', 'y', girth([[-8.5, 0, 0, 2.3, 2.4, 2.3], [-7.2, 0, 0, 1.75, 1.8, 1.8], [-6.2, 0, 0, 1.6, 1.7, 1.7]]), { hard: true }), (x, y, z) => sin(atan2(x, z) * 8) * 0.24 * clamp01((-6.8 - y) / 1.4)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'lace') return q.y < -8.1 && hypot(q.x, q.z) < 1.6 * stout ? SHIRT[0] : cloth(SHIRT, q, sin(around(q) * 8) * 0.12 + 0.05);
      if (q.tag === 'cuff') {
        if (q.y > -3.7 || q.y < -6.2) return q.y > -3.3 && hypot(q.x, q.z) < 2.5 * stout ? COAT[0] : lace(q);
        return stud(q.y + 0.1, max(0, 9 - 9) + min(abs(around(q) - 1.2), abs(around(q) + 1.2)) * 3, 1.25, 0.42) < 1 ? lace(q, 0.25) : cloth(LINING, q, 0.04);
      }
      return cloth(COAT, q);
    },
  });

  const leg = (side) => () => carveForm({
    K, box: [-4 * stout, 4 * stout, -13, 3, -4 * stout, 4 * stout], blend: 1.2, core: BREECH[1],
    shapes: thigh('breech', side, 1.02 * stout).map((s) => rucked(s, -10, 3.4, 0.24)),
    paint: (q) => (q.d > 0 ? 0 : cloth(BREECH, q, (floor((around(q) * 2.6 + 40) / 0.9) % 2 ? 0.1 : -0.06))),
  });

  /** Sea boots, turned down below the knee. */
  const calf = () => carveForm({
    K, box: [-4.2 * stout, 4.2 * stout, -11.2, 2.2, -4.4 * stout, 4.2 * stout], shell: 0.3, blend: 0.8, core: BOOT[1],
    shapes: [
      ...shin('boot', 1.12 * stout).map((s) => rucked(s, -9.4, 2.4, 0.22, 0.2)),
      loft('top', 'y', girth([[-5.1, 0, 0, 2.9, 2.9, 3.1], [-3, 0, 0, 2.75, 2.8, 2.9], [-1.2, 0, 0, 2.6, 2.7, 2.6]]), { hard: true }),
    ],
    paint(q) {
      if (q.tag === 'top') return q.d > 0 || q.y < -4.6 + sin(around(q) * 5) * 0.2 ? (q.d > 0 ? 0 : BOOT[0]) : hide(BOOT, q, 0.2);
      if (q.y > -1 && q.d <= 0) return cloth(BREECH, q, -0.04);
      // The strap across his instep, with its buckle.
      if (abs(q.y + 8.6 + q.z * 0.3) < 0.55) return q.d > 0.3 ? 0 : q.z > 0 && abs(abs(q.x) - 0.1) < 0.7 ? lace(q, 0.1) : hide(BOOT, q, -0.18);
      return q.d > 0 ? 0 : hide(BOOT, q, 0.02);
    },
  });
  const foot = (side) => () => carveForm({
    K, box: [-3.2, 3.2, -3, 2.4, -3.2, 5.6], blend: 0.8, core: BOOT[1], shapes: boot(side, { toe: 4.5, wide: 1.04 }),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BOOT[0] : hide(BOOT, q, q.z > 3 ? 0.14 : 0.04)),
  });

  /** The cutlass, its grip at the origin and its blade up along y, edge to the front (+z). */
  const cutlass = ({ notches = [6.1, 9.8, 14.3], paint = null } = {}) => () => {
    const L = 21;
    /** The middle of the blade sweeps back toward its point, and it broadens before it gets there. */
    const mid = (y) => -((y / L) ** 2) * 2.2 + 0.1;
    const wide = (y) => (y < L * 0.72 ? 1.05 + 0.5 * (y / L) : max(0, 1.41 * (1 - ((y - L * 0.72) / (L * 0.28)) ** 1.8)));
    const blade = { tag: 'steel', hard: true, d(x, y, z) {
      const w = wide(y);
      const u = (z - mid(y)) / max(0.05, w);
      // A back, a flat with a groove in it, and an edge.
      const thick = u < -0.4 ? 0.42 : u < 0.45 ? 0.36 : 0.36 * (1 - (u - 0.45) / 0.55) + 0.04;
      return max(abs(x) - thick, (abs(z - mid(y)) - w) * 0.9, 1.6 - y, y - L);
    } };
    return carveForm({
      K: FINE, box: [-2.7, 2.7, -4.2, 21.4, -5, 4.4], blend: 0.3, core: STEEL[1],
      shapes: [
        blade,
        path('grip', [[0, -2.2, 0], [0, 1.4, 0]], 0.62, 0.66, { hard: true }),
        // The shell over his knuckles, down to the pommel.
        cut(sheet(ell('brass', [0, -0.2, 0.3], [2.3, 2.6, 2.9]), 0.26), (x, y, z) => max(0.2 - z + abs(y) * 0.0, 0)),
        slab('brass', [0, 1.75, 0.1], [1.5, 0.34, 2.1], 0.25), ell('brass', [0, 1.75, -2.3], [0.5, 0.5, 0.6], { hard: true }),
        ell('brass', [0, -2.9, 0], [0.95, 0.8, 0.95], { hard: true }),
      ],
      paint(q) {
        const { x, y, z, d } = q;
        if (d > 0) return 0;
        const own = paint?.(q);
        if (own != null) return own;
        if (q.tag === 'brass') return lace(q, abs(q.z - 1.6) < 0.2 ? -0.1 : 0.02);
        if (q.tag === 'grip') return hide(BOOT, q, floor(y * 1.8 + 20) % 2 ? 0.1 : -0.16);
        const u = (z - mid(y)) / max(0.05, wide(y));
        // Notches in the edge, and a groove.
        if (u > 0.78 && notches.some((n) => abs(y - n) < 0.34)) return 0;
        if (u > 0.5) return toneAt(STEEL, 0.86 + (vnoise(y, 0, 0, 2) - 0.5) * 0.2);
        if (abs(u + 0.18) < 0.2 && y > 2.4 && y < L * 0.7) return toneAt(STEEL, 0.16);
        return toneAt(STEEL, clamp01(0.52 + (x > 0 ? 0.08 : -0.06) - (u < -0.7 ? 0.2 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.36));
      },
    });
  };

  return { lace, sash, skirts, tricorne, knot, sleeve, forearm, leg, calf, foot, cutlass };
}

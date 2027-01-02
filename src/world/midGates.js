import {
  buildActGoods, buildCarnivalSign, buildFairLamp, buildFairLitter, buildFairLuggage, buildFestoon, buildRopeLine, buildSideTent, buildTicketBooth, buildTornTop, buildTurnstile,
} from './carnivalProps.js';
import {
  buildCrumple, buildCutFlowers, buildGatePage, buildGreatPencil, buildOpenBook, buildPaperLantern, buildPopCastle, buildPopTree, buildScraps, buildTomeStack, buildWriterThings,
} from './storybookProps.js';

/**
 * What stands round the gates of Casindora's two instances for hunters of level 60 and 70 (src/data/midCasDens.js), a pad dresser
 * for each: the Torn Tent on the Highland Road and the Open Book in the Sylvan Woods. Called with what `dressPad`
 * (casindoraDress.js) has; the rune gate itself stands nine metres north of the pad's middle.
 */
const once = (make) => {
  let made = null;
  return () => (made ||= make());
};
const TAU = Math.PI * 2;

const fair = once(() => ({
  top: buildTornTop(), sign: buildCarnivalSign(), booth: buildTicketBooth(2), stile: buildTurnstile(), rope: buildRopeLine(6), lamps: [1, 2, 3].map((s) => buildFairLamp(s)), tents: [1, 2].map((s) => buildSideTent(s)),
  luggage: [1, 2].map((s) => buildFairLuggage(s)), goods: [1, 2, 3].map((s) => buildActGoods(s)), litter: [1, 2, 3].map((s) => buildFairLitter(s)), line: buildFestoon(14, 4.6, 1.1, 4),
}));

/** The Torn Tent: a big top that came down on one side, its mouth still lit; the sign, the booth, and a queue's ropes with no queue. */
export function dressTornTent({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = fair();
  const cz = lz - 15;
  put(m.top, lx, cz, 0, 1.3, { y: yAt(lx, cz) - 0.15 });
  // The canvas keeps people out all the way round it but at its mouth.
  for (let k = 0; k <= 22; k++) { const a = Math.PI * 0.5 + 0.62 + (k / 22) * (TAU - 1.24); for (const r of [15, 12.4, 9.8]) if (Math.sin(a) * r < 5) ctx.circle(WX + lx + Math.cos(a) * r, WZ + cz + Math.sin(a) * r, 1.7); }
  claim(lx, cz, 17);
  put(m.sign, lx, lz + 7.6, 0, 1.15, { y: yAt(lx, lz + 7.6) - 0.1 });
  for (const s of [-1, 1]) { ctx.circle(WX + lx + s * 6.44, WZ + lz + 7.6, 0.9); solid(m.stile, lx + s * 4.5, lz + 5.2, 0, 1.1, 0.7); }
  solid(m.booth, lx + 10.4, lz + 6.4, -0.35, 1.15, 1.6);
  for (const [dx, dz, k] of [[-6.6, 1.2, 0], [6.6, 1.2, 1], [-8.8, 9.6, 2], [8.8, 10.8, 0], [-15, -2, 1], [15.4, -1.4, 2]]) solid(m.lamps[k], lx + dx, lz + dz, k, 1.2, 0.35);
  for (const s of [-1, 1]) { put(m.rope, lx + s * 3.3, lz + 1.2, Math.PI / 2, 0.95, { y: yAt(lx + s * 3.3, lz + 1.2) - 0.02 }); for (const d of [-2, 0, 2]) ctx.circle(WX + lx + s * 3.3, WZ + lz + 1.2 + d, 0.35); }
  solid(m.tents[0], lx - 15.4, lz + 5, 0.9, 1.25, 2.6);
  solid(m.tents[1], lx + 17, lz + 3.6, -0.9, 1.25, 2.6);
  solid(m.luggage[0], lx - 10.4, lz + 4.4, 0.5, 1.15, 1.5);
  solid(m.luggage[1], lx + 13.4, lz + 9.8, -0.8, 1.15, 1.5);
  solid(m.goods[0], lx - 12.4, lz + 10.6, 0.5, 1.1, 1);
  solid(m.goods[1], lx + 8.6, lz + 13.4, -0.4, 1.1, 1);
  for (const s of [-1, 1]) put(m.line, lx + s * 10.6, lz + 0.4, s * 0.16, 1, { y: yAt(lx + s * 10.6, lz + 0.4) });
  [[-2.4, 11], [3.4, 12.6], [-6.2, 13.8], [1, 3.4], [-1.6, -2.6], [7.4, 4.2], [-9, 7.4], [12, 13]].forEach(([dx, dz], k) => put(m.litter[k % 3], lx + dx, lz + dz, k * 1.7, 1.3, { y: yAt(lx + dx, lz + dz) + 0.02 }));
}

const tale = once(() => ({
  book: buildOpenBook(), page: buildGatePage(), castle: buildPopCastle(), trees: [0, 1, 2].map((k) => buildPopTree(k + 1, k)), flowers: [0, 1, 2].map((k) => buildCutFlowers(k + 2, k)),
  lamps: [1, 2].map((s) => buildPaperLantern(s)), things: [1, 2].map((s) => buildWriterThings(s)), pencil: buildGreatPencil(1), tomes: [buildTomeStack(2, 3), buildTomeStack(4, 2)], scraps: [1, 2, 3].map((s) => buildScraps(s)), crumples: [1, 2].map((s) => buildCrumple(s)),
}));

/** The Open Book: lying open in the wood as big as a barn floor, a castle stood up out of one page, and its frontispiece on end with the gate in it. */
export function dressOpenBook({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = tale();
  const big = 1.25;
  const cz = lz - 18.6;
  const y = yAt(lx, cz) - 0.1;
  put(m.book, lx, cz, 0, big, { y });
  for (let x = -13.5; x <= 13.6; x += 2.7) for (const z of [-7.6, -4.5, -1.5, 1.5, 4.5, 7.4]) ctx.circle(WX + lx + x, WZ + cz + z, 1.9);
  claim(lx, cz, 16);
  // The pages it has opened on: a castle on its hill and trees.
  put(m.castle, lx - 7.2, cz - 1.6, 0.12, 1.15, { y: y + 1.5 });
  put(m.trees[0], lx + 5, cz - 4.6, 0.4, 0.95, { y: y + 1.55 });
  put(m.trees[1], lx + 8.4, cz - 2, 1.2, 1, { y: y + 1.5 });
  put(m.trees[2], lx + 11, cz - 5.4, 0.1, 0.9, { y: y + 1.1 });
  put(m.flowers[0], lx + 6.4, cz + 1, 0, 1.3, { y: y + 1.55 });
  // The frontispiece: hunters go through it.
  put(m.page, lx, lz - 9.5, 0, 1.12, { y: yAt(lx, lz - 9.5) - 0.1 });
  for (const s of [-1, 1]) for (const d of [6.9, 8.2, 9.3]) ctx.circle(WX + lx + s * d, WZ + lz - 9.5, 0.8);
  for (const s of [-1, 1]) { solid(m.lamps[s > 0 ? 0 : 1], lx + s * 6.2, lz + 1.4, 0, 1.3, 0.4); solid(m.lamps[s > 0 ? 1 : 0], lx + s * 4.8, lz + 11, 0, 1.2, 0.4); }
  solid(m.things[0], lx - 11.4, lz + 0.4, 0.4, 1.25, 1.3);
  solid(m.things[1], lx + 13.4, lz + 5.6, -0.6, 1.1, 1.2);
  put(m.pencil, lx + 12.4, lz - 2.2, 0.5, 0.95, { y: yAt(lx + 12.4, lz - 2.2) });
  for (let u = -4; u <= 4; u += 1) ctx.circle(WX + lx + 12.4 + Math.cos(0.5) * u, WZ + lz - 2.2 - Math.sin(0.5) * u, 0.7);
  claim(lx + 12.4, lz - 2.2, 4.6);
  solid(m.tomes[0], lx - 14, lz + 6, 0.5, 1, 1.9);
  solid(m.tomes[1], lx + 9.6, lz + 10.6, -0.5, 1, 1.9);
  solid(m.trees[1], lx - 9.8, lz + 11.2, 0.3, 0.9, 0.6);
  solid(m.trees[0], lx + 17, lz + 1.4, 0.7, 0.95, 0.6);
  [[-7.6, 5.4], [7.4, 6], [-5.6, 14], [12, 13.4], [-16, 1.6]].forEach(([dx, dz], k) => put(m.flowers[k % 3], lx + dx, lz + dz, k, 1.2, { y: yAt(lx + dx, lz + dz) - 0.02 }));
  solid(m.crumples[0], lx - 6.6, lz + 9.4, 0.4, 1.2, 0.7);
  solid(m.crumples[1], lx + 7.6, lz + 14.4, 1.4, 1, 0.6);
  [[-2.2, 7], [2.6, 9.6], [-3.6, 2.4], [1.2, -2.8], [4, 13.6], [-9.4, 7.4], [10, 1.8]].forEach(([dx, dz], k) => put(m.scraps[k % 3], lx + dx, lz + dz, k * 1.9, 1.3, { y: yAt(lx + dx, lz + dz) + 0.02 }));
}

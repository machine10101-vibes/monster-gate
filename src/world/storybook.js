import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { STORYBOOK_KIT } from '../data/grandBosses.js';
import { STORYBOOK_DEN } from '../data/midCasDens.js';
import { buildStorybookLand } from './storybookLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildBirdWing, buildBlotter, buildBookRow, buildBookplate, buildCardCloud, buildCardKnight, buildChapterHead, buildChessman, buildCrumple, buildCutBanner, buildCutFlowers, buildCutMushrooms,
  buildDrawnBridge, buildDueCard, buildFallingLeaf, buildFanThrone, buildFoldedTurret, buildGreatDesk, buildGreatPencil, buildGreatQuill, buildHungStars, buildHungSun, buildInkStand, buildLeafHeap, buildLeafTree,
  buildLooseLetter, buildPageLeaf, buildPaperBird, buildPaperBoat, buildPaperChain, buildPaperLantern, buildPlayingCard, buildPopCottage, buildPopTree, buildQuills, buildRolledColumn, buildRubber,
  buildRulerBridge, buildScraps, buildShavings, buildSketch, buildSpiltBottle, buildTakenPiece, buildTomeStack, buildWaxSeal, buildWellRim, buildWords, buildWriterThings,
} from './storybookProps.js';

/**
 * The Unwritten Tale, between the covers of the Open Book in the Sylvan Woods: a story somebody began and did not finish
 * (src/data/midCasDens.js):
 *
 *   the cover      whose book it is, and when it was due back
 *   the first page a meadow with a yellow road; its cottages and trees stand up on tabs, a sun hangs over it
 *   the keep       one sheet, folded: turrets, and knights that have only a front
 *   the river      ink, wall to wall, with one bridge that was drawn and one that was only ruled; boats go down it
 *   the spill      the bottle that went over, and what it took with it
 *   the lawn       squares of four metres, eight pieces left on them, the rest put down at the side
 *   the court      columns rolled from sheets, a pack of cards for a guard, a fan for a throne
 *   the forest     trees whose leaves are leaves
 *   the sky        clouds on strings, birds folded from squares, two corners of it not painted yet
 *   the last page  bare but for the pencil; books hold it flat, and the desk stands over the way out at the back of it
 *   the well       where all of it comes from
 *   the wards      the page itself shut across the way, a seal on it
 *
 * Everything that flies, floats or swings goes by World 1's clock, so that every hunter in it sees it in the same place.
 */
const V = STORYBOOK_DEN;
const TAU = Math.PI * 2;
const WARM = 0xffcf88;
const PEN = 0x8ab0ff;
const ROSE = 0xff8a80;
const DAY = 0xfff0d0;

/** Lamplight on paper: paler and barer the farther in, until the last page is hardly there at all. */
const MOOD = { fog: 0x8c7c5e, bg: 0x5a4e3a, near: 30, far: 104, sky: 0xfff0d6, ground: 0x8a7c62, hemi: 1.34, sun: 0xfff0cc, sunI: 1.04 };
const MOOD_LAST = { fog: 0xa89e88, bg: 0x8c826c, near: 30, far: 112, sky: 0xfffaf0, ground: 0x948a78, hemi: 1.42, sun: 0xfff6e4, sunI: 1.0 };
/** By what each page is dressed as. */
const MOODS = {
  once: { ...MOOD, fog: 0x90946c, sky: 0xfff6dc },
  river: { ...MOOD, fog: 0x6e7484, bg: 0x3e4454, sky: 0xe4ecff, sun: 0xfff0d8 },
  spill: { ...MOOD, fog: 0x3a3c50, bg: 0x1c1e2c, sky: 0xc8d0f0, ground: 0x565868, sun: 0xf0ecff, sunI: 0.92, hemi: 1.24 },
  board: { ...MOOD, fog: 0x8a9472, sky: 0xfcfae4 },
  court: { ...MOOD, fog: 0x8c5c54, bg: 0x54302c, sky: 0xffe2d4, sun: 0xffe4c4 },
  forest: { ...MOOD, fog: 0x8a6a44, bg: 0x4e3a24, sky: 0xffe4b8, sun: 0xffdca4 },
  sky: { ...MOOD, fog: 0x3e4874, bg: 0x1c2240, sky: 0xd4dcff, ground: 0x5c6284, sun: 0xf4eeff, hemi: 1.3 },
  well: { ...MOOD_LAST, fog: 0x6a5c54, bg: 0x3c322e, sky: 0xffeedc },
};

const R = Object.fromEntries(V.rooms.map((r) => [r.id, r]));
const CHAPTERS = ['CHAPTER ONE', 'CHAPTER TWO', 'CHAPTER SIX', 'THE LAST'];

/** Every model of the Tale, made once, the first time a hunter goes in. */
const makeModels = () => ({
  lamps: [1, 2, 3, 4].map((s) => buildPaperLantern(s)),
  scraps: [1, 2, 3].map((s) => buildScraps(s)),
  crumples: [1, 2, 3].map((s) => buildCrumple(s)),
  books: [1, 2, 3].map((s) => buildBookRow(s)),
  plate: [buildBookplate()],
  due: [buildDueCard()],
  cottages: [1, 2, 3].map((s) => buildPopCottage(s)),
  flowers: [0, 1, 2, 3, 4, 5].map((k) => buildCutFlowers(k + 1, k % 3)),
  trees: [0, 1, 2].map((k) => buildPopTree(k + 1, k)),
  turret: [buildFoldedTurret(1), buildFoldedTurret(2)],
  knights: [0, 1, 2].map((k) => buildCardKnight(k)),
  banners: [0, 1, 2, 3].map((k) => buildCutBanner(k)),
  drawn: [buildDrawnBridge()],
  ruled: [buildRulerBridge()],
  blotters: [1, 2].map((s) => buildBlotter(s)),
  quills: [1, 2, 3].map((s) => buildQuills(s)),
  bottle: [buildSpiltBottle()],
  stands: [1, 2, 3].map((s) => buildInkStand(s)),
  taken: [1, 2].map((s) => buildTakenPiece(s)),
  columns: [1, 2].map((s) => buildRolledColumn(s)),
  cards: [[0, 5], [1, 3], [2, 4], [0, 1], [1, 6]].map(([s, n]) => buildPlayingCard(s, n)),
  throne: [buildFanThrone()],
  oaks: [1, 2, 3].map((s) => buildLeafTree(s)),
  heaps: [1, 2].map((s) => buildLeafHeap(s)),
  falling: [0, 1, 2, 3].map((k) => buildFallingLeaf(k)),
  caps: [1, 2].map((s) => buildCutMushrooms(s)),
  clouds: [1, 2, 3].map((s) => buildCardCloud(s)),
  tomes: [[1, 5], [2, 4], [3, 6]].map(([s, n]) => buildTomeStack(s, n)),
  low: [[4, 2], [5, 3]].map(([s, n]) => buildTomeStack(s, n)),
  pencils: [1, 2, 3].map((s) => buildGreatPencil(s)),
  rubber: [buildRubber()],
  shavings: [1, 2].map((s) => buildShavings(s)),
  sketches: [1, 2].map((s) => buildSketch(s)),
  things: [1, 2].map((s) => buildWriterThings(s)),
  rim: [buildWellRim(R.well.lake + 0.1)],
  heads: CHAPTERS.map((t, k) => buildChapterHead(t, k)),
  leaves: [buildPageLeaf(-1), buildPageLeaf(1)],
  seals: [0, 1, 2, 3].map((k) => buildWaxSeal(k)),
});
let models = null;

function makeStorybook() {
  /** What moves: each is told the time. */
  const moving = [];
  const M = () => (models ||= makeModels());

  function dress(h) {
    const m = M();
    let q = 0;
    const next = (list) => list[q++ % list.length];
    const plain = (list, scale = 1, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - 0.02, lz, yaw + turn, scale);
    const lamp = (color = WARM, s = 1) => (lx, y, lz, yaw) => {
      const k = q++ % m.lamps.length;
      h.put(m.lamps[k], lx, y - 0.02, lz, yaw, s);
      const side = k % 2 ? -0.64 : 0.64;
      const [hx, hz] = [lx + Math.cos(yaw) * side * s, lz - Math.sin(yaw) * side * s];
      h.lamp(hx, 2.5 * s, hz, color, 10, 1.1);
      h.halo(hx, y + 2.55 * s, hz, 1.9, color, 0.26, 0.04);
    };
    const set = (room, dx, dz, yaw, r, fn, more) => {
      const [lx, lz] = [room.x + dx, room.z + dz];
      if (h.claim(lx, lz, r, { gap: 0.9, ...more })) fn(lx, h.sample(lx, lz), lz, yaw);
    };
    const SIDES = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] };
    const reachOf = (room, side, along) => { const [ux, uz] = SIDES[side]; let far = 2; while (far < 40 && h.isOpen(Math.floor(room.x + (ux ? 0 : along) + ux * far), Math.floor(room.z + (ux ? along : 0) + uz * far))) far += 0.1; return far; };
    /** Something with its back to a wall of a square hall: `side` 'n', 'e', 'w' or 's', `along` it from the middle, `inset` metres out from it. */
    const wall = (room, side, along, inset, r, fn, more) => {
      const [ux, uz, yaw] = SIDES[side];
      const far = reachOf(room, side, along) - inset;
      set(room, (ux ? 0 : along) + ux * far, (ux ? along : 0) + uz * far, yaw, r, fn, more);
    };
    /** Something flat on a wall. */
    const hang = (room, side, along, model, up = 0) => {
      const [ux, uz, yaw] = SIDES[side];
      const far = reachOf(room, side, along) - 0.16;
      h.put(model, room.x + (ux ? 0 : along) + ux * far, h.sample(room.x, room.z) + up, room.z + (ux ? along : 0) + uz * far, yaw);
    };
    /** Keeps hunters out of a long thing: circles `r` along it, from its middle, `half` to either side, turned to `yaw`. */
    const keep = (lx, lz, half, yaw, r) => { const n = Math.max(1, Math.round((half * 2) / (r * 1.3))); for (let k = 0; k <= n; k++) { const u = -half + (k * 2 * half) / n; const [x, z] = [lx + Math.cos(yaw) * u, lz - Math.sin(yaw) * u]; h.solid(x, z, r); h.hold(x, z, r, 0); } };
    /** Words lying on a page, read by who comes up it. */
    const words = (text, lx, lz, px, yaw = 0, color = undefined) => h.one('storybook-words', buildWords(text, px, color), lx, h.sample(lx, lz) + 0.015, lz, yaw);

    /* inside the cover */
    wall(R.cover, 'w', -2, 1.0, 0.9, lamp(), { solid: 0.4, gap: 0 });
    wall(R.cover, 'e', -2, 1.0, 0.9, lamp(), { solid: 0.4, gap: 0 });
    hang(R.cover, 'w', 1.6, m.plate[0]); hang(R.cover, 'e', 1.6, m.due[0]);

    /* Once Upon a Time */
    {
      const r = R.once;
      h.blocks('fold').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 18).forEach((b, k) => { h.put(m.cottages[k], b.x, h.sample(r.x, r.z) - 0.02, b.z, b.yaw, [b.hw / 2.5, 1, 1]); h.hold(b.x, b.z, 2.6, 0); const [fx, fz] = [b.x + Math.sin(b.yaw) * 2.2, b.z + Math.cos(b.yaw) * 2.2]; h.lamp(fx, 1.5, fz, WARM, 8, 0.9); h.halo(fx, h.sample(r.x, r.z) + 1.3, fz, 1.9, WARM, 0.2, 0.05); });
      for (const [a, k] of [[0.3, 0], [1.02, 1], [2.24, 2], [2.62, 0], [3.6, 1], [4.05, 2], [4.5, 0], [5.15, 1], [5.62, 2]]) h.stand(r, a, 2.4, 1.4, (lx, y, lz, yaw) => h.put(m.trees[k], lx, y - 0.02, lz, yaw, 0.95 + (k % 2) * 0.16), { solid: 0.7, gap: 0.6 });
      for (const a of [0.55, 1.3, 1.95, 2.45, 3.85, 4.75, 5.4, 5.95]) h.stand(r, a, 1.5, 0.9, plain(m.flowers, 1.15), { solid: 0, gap: 0.4 });
      for (const [dx, dz] of [[4.5, 7], [-6, -5], [-10, 3.8], [3.4, -12], [12, -2], [6, 12]]) set(r, dx, dz, dx, 0.9, plain(m.flowers, 1.05), { solid: 0, gap: 0.2 });
      for (const a of [0.1, 1.86, 2.9, 3.4, 4.3, 5.8]) h.stand(r, a, 1.7, 0.7, lamp(), { solid: 0.4, gap: 0.5 });
      words('ONCE UPON A TIME', r.x + 1.2, r.z + 12.6, 0.14);
      const sun = h.one('storybook-sun', buildHungSun(), r.x - 5, h.sample(r.x, r.z) + 7.6, r.z - 13.5, 0.15, 1.15);
      moving.push((t) => { sun.rotation.z = Math.sin(t * 0.6) * 0.09; });
      h.lamp(r.x - 5, 5, r.z - 12, DAY, 14, 0.9);
      h.halo(r.x - 5, h.sample(r.x, r.z) + 7.6, r.z - 13.3, 5, 0xffd070, 0.3, 0.02);
      [[1, 3.4, 9.4], [2, -7.4, 9.0]].forEach(([s, dx, up], k) => { const g = h.one('storybook-cloud', buildCardCloud(s, { hung: true }), r.x + dx, h.sample(r.x, r.z) + up, r.z - 14.4, 0, 0.9); const x = g.position.x; moving.push((t) => { g.position.x = x + Math.sin(t * 0.12 + k * 2) * 1.8; }); h.sights.push({ g, line: [[x, g.position.y + 0.7, g.position.z]] }); });
      birds(h, r, 3, 11, 7.2, 1);
    }

    /* the Folded Keep */
    {
      const r = R.keep;
      const y = h.sample(r.x, r.z);
      h.blocks('pillar').filter((b) => Math.max(Math.abs(b.x - r.x), Math.abs(b.z - r.z)) < 15).forEach((b, k) => { const g = h.one('storybook-turret', m.turret[k % 2], b.x, y - 0.02, b.z, k * 0.8); h.sights.push({ g, line: [2, 4, 6, 8].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 2.5, 0); h.lamp(b.x + Math.sign(r.x - b.x) * 2.4, 3, b.z + Math.sign(r.z - b.z) * 2.4, WARM, 9, 0.9); });
      for (const [side, a, k] of [['n', -7.4, 0], ['n', -3.6, 1], ['n', 3.6, 2], ['n', 7.4, 0], ['w', -7.6, 1], ['w', 7.6, 2], ['e', -7.6, 2], ['e', 7.6, 0]]) wall(r, side, a, 1.4, 1.2, (lx, yy, lz, yaw) => h.put(m.knights[k], lx, yy - 0.02, lz, yaw, 1.05), { solid: 1 });
      for (const [side, a, k] of [['n', -9.6, 0], ['n', 0, 1], ['n', 9.6, 3], ['w', -4.6, 2], ['e', 4.6, 1]]) hang(r, side, a, m.banners[k], 0.5);
      for (const [side, a] of [['n', -5.4], ['n', 5.4], ['w', -10], ['w', 10], ['e', -10], ['e', 10], ['s', -7], ['s', 7]]) wall(r, side, a, 1, 0.7, lamp(), { solid: 0.4, gap: 0.5 });
      words('THERE WAS A KEEP', r.x, r.z + 12.6, 0.17);
    }

    /* the Ink River */
    {
      const r = R.river;
      const y = h.sample(r.x, r.z + 6);
      h.put(m.drawn[0], r.x + 8, y, r.z - 5, 0);
      h.put(m.ruled[0], r.x - 8, y + 0.02, r.z - 5, 0);
      for (const [x, hw] of [[8, 2.6], [-8, 2.1]]) for (const s of [-1, 1]) for (const d of [-2, 0, 2]) h.hold(r.x + x + s * hw, r.z - 5 + d, 0.4, 0);
      h.blocks('fold').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 20).forEach((b, k) => { h.put(m.blotters[k], b.x, y - 0.02, b.z, b.yaw, 1); h.hold(b.x, b.z, 2.4, 0); });
      // Boats: in at one wall, out at the other, under both bridges' noses and out of the ink between.
      [1, 2, 3].forEach((s, k) => {
        const g = h.one('storybook-boat', buildPaperBoat(s), r.x, y, r.z - 5, Math.PI / 2, 1.05);
        moving.push((t) => { const c = ((t * 0.045 + k / 3) % 1) * 40 - 20; const under = Math.min(Math.abs(c - 8) - 2.7, Math.abs(c + 8) - 2.2); const down = Math.max(0, Math.min(1, (1.9 - under) / 1.6)); const end = Math.max(0, Math.min(1, (Math.abs(c) - 17) / 2)); g.position.set(h.OX + r.x + c, y - 0.5 - Math.max(down, end) * 2.4 + Math.sin(t * 1.3 + k) * 0.05, h.OZ + r.z - 5 + Math.sin(c * 0.3 + k) * 0.7); g.rotation.z = Math.sin(t * 0.9 + k * 2) * 0.08; g.rotation.x = -Math.max(down, 0) * 0.5; });
      });
      for (const b of h.brinks()) if (!b.deck && b.n > 0.62 && Math.hypot(b.x - r.x, b.z - r.z) < 22 && h.claim(b.x - b.nx * 0.4, b.z - b.nz * 0.4, 0.7, { solid: 0.35, gap: 1.4 })) h.put(next(m.quills), b.x - b.nx * 0.4, y - 0.02, b.z - b.nz * 0.4, b.n * 40, 0.8 + b.n * 0.3);
      for (const a of [0.2, 0.9, 1.25, 1.9, 2.3, 2.9, 3.9, 4.35, 5.1, 5.7]) h.stand(r, a, 1.6, 0.7, lamp(q % 3 ? WARM : PEN, 1.1), { solid: 0.4, gap: 0.6 });
      for (const [a, l] of [[0.45, m.things], [2.6, m.books], [1.6, m.crumples], [5.4, m.books], [4.0, m.things]]) h.stand(r, a, 2.1, 1.7, plain(l, 0.95), { solid: 1.3, gap: 0.8 });
      words('BY A RIVER', r.x, r.z + 13.4, 0.22);
      h.motes(r.x, y - 0.4, r.z - 5, { r: 9, rise: 2.4, n: 34, color: PEN, size: 0.07, speed: 0.12, sway: 0.5 });
      h.shed(r.x, r.z - 5, PEN, 16, 0.4);
    }

    /* the Spill */
    {
      const r = R.spill;
      h.stand(r, -1.75, 4.2, 2.4, (lx, y, lz) => { const yaw = 0.34; h.put(m.bottle[0], lx, y - 0.02, lz, yaw, 1.2); keep(lx, lz, 2, yaw + Math.PI / 2, 1.5); h.lamp(lx + 1.5, 2.6, lz + 3, PEN, 12, 1.3); h.halo(lx + 0.6, y + 1.2, lz + 2.4, 3, PEN, 0.2, 0.05); }, { solid: 1.7, gap: 0.8 });
      for (const a of [0.5, 1.15, 2.0, 2.5, 3.5, 4.1, 5.35]) h.stand(r, a, 2.1, 1.1, plain(m.stands, 1.2), { solid: 0.8, gap: 0.8 });
      for (const a of [0.15, 0.85, 1.6, 2.25, 2.85, 3.8, 5.0, 5.8]) h.stand(r, a, 1.3, 0.7, lamp(q % 2 ? PEN : WARM, 1.1), { solid: 0.4, gap: 0.6 });
      h.motes(r.x, h.sample(r.x, r.z), r.z, { r: 10, rise: 3.4, n: 46, color: PEN, size: 0.08, speed: 0.14, sway: 0.4 });
      h.shed(r.x, r.z, PEN, 16, 0.55);
    }

    /* the Chequered Lawn */
    {
      const r = R.board;
      const y = h.sample(r.x, r.z);
      h.blocks('piece').forEach((b, k) => { const [kind, dark] = [[1, 1], [0, 1], [5, 1], [3, 1], [2, 0], [4, 0], [0, 0], [0, 1]][k]; const g = h.one('storybook-piece', buildChessman(kind, !!dark), b.x, y - 0.02, b.z, dark ? 0.4 : 2.6); h.sights.push({ g, line: [1, 2, 3, 4].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 1.7, 0); });
      for (const [side, a] of [['n', -14], ['n', -6], ['n', 6], ['n', 14], ['w', -12], ['w', 4], ['w', 13], ['e', -12], ['e', 12], ['s', -13], ['s', 13]]) wall(r, side, a, 0.9, 0.7, lamp(), { solid: 0.4, gap: 0.5 });
      for (const [side, a] of [['n', -10], ['n', 10], ['w', -7], ['e', 7.4], ['w', 9]]) wall(r, side, a, 1.1, 1, plain(m.taken, 0.95, Math.PI / 2), { solid: 0.8, gap: 0.5 });
      for (const [side, a] of [['n', -2.4], ['n', 2.4], ['e', -8], ['s', -8], ['s', 8]]) wall(r, side, a, 0.9, 0.9, (lx, yy, lz, yaw) => h.put(m.flowers[2], lx, yy - 0.02, lz, yaw, 1.2), { solid: 0, gap: 0.3 });
    }

    /* the Paper Court */
    {
      const r = R.court;
      const y = h.sample(r.x, r.z);
      h.blocks('pillar').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 16).forEach((b, k) => { const g = h.one('storybook-column', m.columns[k % 2], b.x, y - 0.02, b.z, k); h.sights.push({ g, line: [1.5, 3, 4.5, 6, 7].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 1.4, 0); h.lamp(b.x - (b.x - r.x) * 0.1, 3, b.z - (b.z - r.z) * 0.1, k % 2 ? ROSE : WARM, 8, 0.8); });
      h.stand(r, -Math.PI / 2, 2.2, 2.2, (lx, yy, lz, yaw) => { h.put(m.throne[0], lx, yy - 0.02, lz, yaw, 1.05); keep(lx, lz, 1.5, yaw, 1); h.lamp(lx, 3, lz + 2.4, ROSE, 11, 1.3); h.halo(lx, yy + 2.6, lz + 0.8, 3.4, WARM, 0.22, 0.05); }, { solid: 1.6, gap: 0.6 });
      for (const a of [-2.5, -2.05, -1.1, -0.64, 0.5, 0.9, 1.5, 2.1, 2.65]) h.stand(r, a, 1.5, 1.1, plain(m.cards), { solid: 0.9, gap: 0.6 });
      for (const a of [-2.28, -0.87, 0.2, 1.2, 1.8, 2.9]) h.stand(r, a, 1.2, 0.7, lamp(WARM, 1.1), { solid: 0.4, gap: 0.5 });
      for (const [turn, k] of [[0.35, 1], [-0.35, 2], [Math.PI / 2 + 0.1, 3]]) { const g = h.one('storybook-chain', buildPaperChain(27, 2.4, k), r.x, y + 8.6, r.z - 1, turn); const [c, s] = [Math.cos(turn), Math.sin(turn)]; h.sights.push({ g, line: Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [g.position.x + c * (t - 0.5) * 27, g.position.y - Math.sin(t * Math.PI) * 2.4, g.position.z - s * (t - 0.5) * 27]; }) }); }
      h.motes(r.x, y + 1, r.z, { r: 11, rise: 5, n: 40, color: 0xffd0c0, size: 0.08, speed: 0.07, sway: 1 });
    }

    /* the Forest of Loose Leaves */
    {
      const r = R.forest;
      const y = h.sample(r.x, r.z);
      h.blocks('tree').forEach((b, k) => { const g = h.one('storybook-oak', m.oaks[k % 3], b.x, y - 0.02, b.z, k * 1.9, 0.94 + (k % 3) * 0.1); h.sights.push({ g, line: [1, 2.4, 3.8, 5.2, 6.4].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 1.4, 0); });
      for (const a of [0.1, 0.62, 1.9, 2.5, 2.9, 3.75, 4.3, 5.2, 5.7]) h.stand(r, a, 1.5, 0.7, lamp(WARM, 1.1), { solid: 0.4, gap: 0.6 });
      for (const a of [0.35, 1.3, 2.2, 3.5, 4.05, 4.9, 5.45]) h.stand(r, a, 1.9, 1.3, plain(m.heaps, 1.1), { solid: 0.7, gap: 0.6 });
      for (const a of [0.85, 2.7, 4.5, 6.0]) h.stand(r, a, 1.6, 1, plain(m.caps, 1.1), { solid: 0.5, gap: 0.5 });
      // Falling, always: leaves, and now and then a page.
      for (let k = 0; k < 16; k++) {
        const g = h.one('storybook-leaf', m.falling[k % 4], r.x, y, r.z, 0, 1.1);
        const [a, d] = [hash3(k, 1, 7, 12) * TAU, 3 + hash3(k, 2, 7, 12) * 13];
        const [x, z] = [h.OX + r.x + Math.cos(a) * d, h.OZ + r.z + Math.sin(a) * d];
        moving.push((t) => { const c = (t * 0.06 + hash3(k, 3, 7, 12)) % 1; g.position.set(x + Math.sin(c * 14 + k) * 1.1, y + 0.1 + (1 - c) * 7, z + Math.cos(c * 11 + k) * 0.8); g.rotation.set(Math.sin(c * 14 + k) * 0.8, c * 9 + k, Math.cos(c * 14 + k) * 0.7); g.scale.setScalar(1.1 * Math.min(1, c * 12 + 0.01, (1 - c) * 20 + 0.01)); });
      }
      h.motes(r.x, y + 1, r.z, { r: 15, rise: 6, n: 50, color: 0xffcc80, size: 0.07, speed: 0.06, sway: 1.1 });
      h.shed(r.x, r.z, 0xffb060, 20, 0.5);
    }

    /* the Paper Sky */
    {
      const r = R.sky;
      const y = h.sample(r.x - 4, r.z);
      h.blocks('cloud').forEach((b, k) => { const yaw = Math.atan2(r.x - b.x, r.z - b.z); const g = h.one('storybook-cloud', m.clouds[k % 3], b.x, y - 0.02, b.z, yaw * 0.6, 0.86); h.sights.push({ g, line: [1, 2, 6, 10].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 1.9, 0); h.lamp(b.x - (b.x - r.x) * 0.12, 2, b.z - (b.z - r.z) * 0.12, k % 2 ? 0xbcd0ff : WARM, 7, 0.7); });
      for (const [s, a, d, up] of [[1, 2.6, 13, 8.6], [2, 3.9, 14, 8], [3, 4.9, 14.5, 9], [4, 5.7, 14, 8.2], [5, 0.3, 14, 9]]) { const g = h.one('storybook-stars', buildHungStars(s, 6), r.x + Math.cos(a) * d, y + up, r.z + Math.sin(a) * d, a); h.sights.push({ g, line: [[g.position.x, g.position.y - 2, g.position.z]] }); moving.push((t) => { g.rotation.y = a + Math.sin(t * 0.3 + s) * 0.4; }); h.halo(r.x + Math.cos(a) * d, y + up - 1.6, r.z + Math.sin(a) * d, 3, 0xffdc90, 0.14, 0.1); }
      const moon = h.one('storybook-moon', buildHungSun(true), r.x + 4, y + 8.4, r.z - 16.6, 0, 1.5);
      moving.push((t) => { moon.rotation.y = Math.sin(t * 0.25) * 0.5; });
      h.halo(r.x + 4, y + 8.4, r.z - 16.2, 6, 0xffe2a0, 0.3, 0.02);
      h.lamp(r.x + 4, 6, r.z - 10, 0xffe2a0, 15, 1);
      for (const a of [0.55, 1.5, 2.3, 3.1, 4.1, 5.3]) h.stand(r, a, 1.3, 0.7, lamp(WARM, 1.1), { solid: 0.4, gap: 0.5 });
      birds(h, r, 7, 12, 6.6, 2);
      h.motes(r.x, y, r.z, { r: 15, rise: 8, n: 60, color: 0xffe6b0, size: 0.07, speed: 0.06, sway: 0.6 });
      h.shed(r.x, r.z, 0xa8c0ff, 20, 0.4);
    }

    /* the Last Page */
    {
      const r = R.desk;
      const y = h.sample(r.x, r.z);
      h.blocks('tome').forEach((b, k) => { const g = h.one('storybook-tome', m.tomes[k % 3], b.x, y - 0.02, b.z, Math.atan2(r.x - b.x, r.z - b.z), 1.2); h.sights.push({ g, line: [1, 2.5, 4, 5.5].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 2.5, 0); h.lamp(b.x - (b.x - r.x) * 0.08, 4, b.z - (b.z - r.z) * 0.08, WARM, 12, 1); h.halo(b.x, y + 5, b.z, 2.4, WARM, 0.26, 0.06); });
      const long = (a, d, yaw, k) => { const [lx, lz] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d]; if (!h.claim(lx, lz, 2, { solid: 0, gap: 2 })) return; h.put(m.pencils[k], lx, y - 0.02, lz, yaw, 0.9); keep(lx, lz, 3.9, yaw, 0.75); };
      long(2.62, 24, 1.0, 0); long(0.98, 24.5, -0.5, 1); long(-0.5, 25, 1.1, 2);
      for (const [a, l, s] of [[1.9, m.rubber, 1.4], [0.35, m.things, 1.1], [3.4, m.things, 1.2], [-2.15, m.low, 1], [-0.95, m.low, 1]]) h.stand(r, a, 3.6, 2.1, plain(l, s), { solid: 1.5, gap: 1 });
      for (const a of [1.2, 2.2, 2.95, 0.05, -0.25, 3.8, 1.55]) h.stand(r, a, 2.2, 1.1, plain(m.sketches, 1.1), { solid: 0.5, gap: 0.9 });
      for (const a of [0.7, 1.75, 2.45, 3.15, -2.5, -0.75]) h.stand(r, a, 2, 1.1, plain(q % 2 ? m.shavings : m.crumples, 1.25), { solid: 0.6, gap: 0.8 });
      for (const a of [0.2, 0.84, 1.4, 2.05, 2.75, 3.3, -2.35, -2.0, -1.1, -0.62]) h.stand(r, a, 1.4, 0.7, lamp(WARM, 1.25), { solid: 0.45, gap: 0.8 });
      // The desk, over the way to the well.
      const [dx, dz] = [r.x, r.z - 27.4];
      const desk = h.one('storybook-desk', buildGreatDesk(), dx, y - 0.03, dz, 0);
      for (const s of [-1, 1]) for (const d of [-0.8, 0, 0.8]) for (const u of [-0.8, 0.8]) h.solid(dx + s * 5.6 + u, dz + d, 0.9);
      for (const s of [-1, 1]) h.hold(dx + s * 5.6, dz, 2.6, 0);
      h.sights.push({ g: desk, line: [-6, -3, 0, 3, 6].map((u) => [h.OX + dx + u, y + 7, h.OZ + dz]) });
      h.lamp(dx - 2.2, 7, dz + 2.6, WARM, 15, 1.4);
      h.halo(dx - 2.2, y + 9, dz, 3.4, WARM, 0.36, 0.03);
      h.shed(r.x, r.z, DAY, 32, 0.3);
      h.motes(r.x, y + 0.5, r.z, { r: 22, rise: 8, n: 70, color: 0xfff6e0, size: 0.07, speed: 0.05, sway: 1 });
    }

    /* the Inkwell */
    {
      const r = R.well;
      const y = h.sample(r.x, r.z + 9.5);
      h.put(m.rim[0], r.x, y - 0.04, r.z, 0);
      for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; h.solid(r.x + Math.cos(a) * 7, r.z + Math.sin(a) * 7, 0.8); }
      h.hold(r.x, r.z, 7.8, 0);
      const quill = h.one('storybook-quill', buildGreatQuill(), r.x + 0.6, y - 0.9, r.z - 1, 0.4);
      quill.rotation.order = 'YXZ';
      moving.push((t) => { quill.rotation.z = -0.3 + Math.sin(t * 0.7) * 0.05; quill.rotation.x = Math.sin(t * 1.1) * 0.05; quill.position.y = y - 0.9 + Math.sin(t * 0.7) * 0.16; });
      h.sights.push({ g: quill, line: [3, 6, 9, 12].map((up) => [h.OX + r.x + 1 + up * 0.3, y + up, h.OZ + r.z - 1]) });
      // Letters that come up out of it, and go.
      [...'ONCEUPON'].forEach((ch, k) => { const g = h.one('storybook-letter', buildLooseLetter(ch), r.x, y, r.z, 0, 0.9); moving.push((t) => { const c = (t * 0.07 + k / 8) % 1; const a = k * 2.4 + t * 0.12; const d = 2.2 + (k % 3) * 1.1; g.position.set(h.OX + r.x + Math.cos(a) * d, y - 0.9 + c * 7.5, h.OZ + r.z + Math.sin(a) * d); g.rotation.set(0, Math.sin(t * 0.5 + k) * 0.7, Math.sin(t * 0.4 + k * 2) * 0.3); g.scale.setScalar(0.9 * Math.min(1, (1 - c) * 4, c * 6 + 0.05)); }); });
      h.lamp(r.x, 1.6, r.z, PEN, 14, 1.5);
      h.halo(r.x, y + 0.6, r.z, 7, PEN, 0.22, 0.05);
      h.motes(r.x, y - 0.4, r.z, { r: 5.4, rise: 7, n: 60, color: PEN, size: 0.09, speed: 0.16, sway: 0.6 });
      for (const a of [0.5, 1.2, 2.0, 2.7, 3.8, 5.5]) h.stand(r, a, 1.1, 0.7, lamp(WARM, 1.1), { solid: 0.4, gap: 0 });
      for (const a of [-1.57, -2.3, -0.85]) h.stand(r, a, 1.3, 1.1, plain(m.low, 0.7), { solid: 0.9, gap: 0 });
    }

    for (const [room, n] of [[R.once, 7], [R.keep, 6], [R.river, 9], [R.spill, 4], [R.court, 3], [R.sky, 5], [R.desk, 22]]) for (let k = 0; k < n; k++) {
      const a = hash3(k, room.x, room.z, 11) * TAU;
      const d = room.r * (0.3 + hash3(k, room.z, 3, 11) * 0.55);
      const [lx, lz] = [room.x + Math.cos(a) * d, room.z + Math.sin(a) * d];
      if (h.isOpen(Math.floor(lx), Math.floor(lz))) h.put(next(m.scraps), lx, h.sample(lx, lz) + 0.01, lz, k * 1.7, 0.9 + (k % 3) * 0.2);
    }
  }

  /** `n` birds folded from squares, round and round a hall `up` over its floor, `r` out. */
  function birds(h, room, n, r, up, seed) {
    for (let k = 0; k < n; k++) {
      const g = h.one('storybook-bird', buildPaperBird(seed + k), room.x, h.sample(room.x, room.z) + up, room.z, 0, 0.8);
      const wings = [-1, 1].map((s) => { const w = h.model(buildBirdWing(s, seed + k)); w.position.set(s * 0.14, 0, 0); g.add(w); return [w, s]; });
      const y = g.position.y;
      moving.push((t) => { const a = t * (0.2 + (k % 3) * 0.03) + (k / n) * TAU; const d = r - (k % 3) * 1.7; g.position.set(h.OX + room.x + Math.cos(a) * d, y + Math.sin(t * 0.7 + k * 1.9) * 0.9, h.OZ + room.z + Math.sin(a) * d * 0.8); g.rotation.y = -a; g.rotation.z = 0.24; for (const [w, s] of wings) w.rotation.z = s * (0.25 + Math.sin(t * 5.4 + k * 2) * 0.62); });
    }
  }

  function walls() {}

  /** One seal: a page shut across the way from both sides, wax over the join, the chapter's name above. */
  function ward(h, w, y) {
    const yaw = Math.atan2(w.nx, w.nz);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
    const m = M();
    const frame = new THREE.Group();
    frame.name = `storybook-gate-${w.crew}`;
    frame.position.set(w.x, y, w.z);
    // Its front is to those who come up to it.
    frame.rotation.y = yaw + Math.PI;
    const arch = new THREE.Group();
    arch.name = 'storybook-chapter';
    const [ax, az] = at(0, -w.mouth);
    arch.position.set(h.OX + ax, y, h.OZ + az);
    arch.rotation.y = yaw + Math.PI;
    arch.add(h.model(m.heads[w.crew - 1]));
    for (const side of [-1, 1]) {
      h.hold(...at(side * 5.2, -w.mouth), 1.5, 1.1);
      const [bx, bz] = at(side * 5.2, -w.mouth - 1.8);
      h.lamp(bx, 3.4, bz, WARM, 9, 1.1);
      const [cx, cz] = at(side * 5.2, -w.mouth);
      h.halo(cx, y + 7.8, cz, 1.8, WARM, 0.3, 0.06);
    }
    // Each leaf is hinged at its own wall.
    const wide = (w.half + 0.25) / 4.4;
    const leaves = [1, 0].map((k) => { const g = h.model(m.leaves[k]); g.position.x = (k ? -1 : 1) * (w.half + 0.25); g.scale.x = wide; return [g, k ? -1 : 1]; });
    const seal = h.model(m.seals[w.crew - 1]);
    seal.position.set(0, 2.9, 0.1);
    frame.add(...leaves.map(([g]) => g), seal);
    h.group.add(frame, arch);
    h.halo(w.x - h.OX, y + 2.9, w.z - h.OZ, 2.2, 0xff6a5a, 0.16, 0.2);
    return {
      frame,
      arch,
      top: 8.6,
      /** `shut` 1 the page whole and the wax on it, 0 the leaves turned back against the walls and the seal fallen. */
      set(shut, seconds) {
        const open = 1 - shut;
        for (const [g, side] of leaves) g.rotation.y = side * open * open * 1.5 + side * Math.sin(seconds * 0.9 + side) * 0.012 * shut;
        const fall = Math.min(1, open * 2.4);
        seal.visible = fall < 0.99;
        seal.position.y = 2.9 - fall * fall * 2.6;
        seal.rotation.z = fall * 1.3;
        seal.scale.setScalar(Math.max(0.05, 1 - fall * 0.5) * (1 + Math.sin(seconds * 2.2) * 0.015 * shut));
      },
    };
  }

  return { dress, walls, ward, tick(t) { for (const fn of moving) fn(t); } };
}

/** The Unwritten Tale as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildStorybook(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: STORYBOOK_KIT,
    mood: MOOD,
    moodBoss: MOOD_LAST,
    kindMoods: MOODS,
    land: buildStorybookLand,
    ...makeStorybook(),
    seat: { x: R.well.x, z: R.well.z, hw: 7, hd: 7 },
    words: {
      opens: 'The seal is broken',
      again: (name) => `Somebody has written ${name} out again, and sealed it.`,
      held: (name, left) => `The page is shut and sealed. ${left} of ${name} ${left === 1 ? 'is' : 'are'} still to be read.`,
    },
    color: PEN,
    dust: 0xe0d0a8,
    light: WARM,
  });
}

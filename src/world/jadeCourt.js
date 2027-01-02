import { JADECOURT } from '../data/grandBosses.js';
import { JADE_DEN as V } from '../data/gidraDens.js';
import { buildJadeLand } from './jadeLand.js';
import { rnd, setter, turns, wardFrame } from './raidKit.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildBalustrade, buildBellFrame, buildBonsai, buildBronzeCrane, buildBurner, buildCloudThrone, buildCourtBanner, buildCourtGate, buildCourtLitter, buildEaveLantern, buildFeatherFan,
  buildGardenRock, buildGateLeaf, buildHalberdRack, buildKoi, buildLanternPost, buildLanternString, buildLotus, buildMoonGate, buildPeachTree, buildPetals, buildPillar, buildScreen,
  buildStoneLantern, buildStoneLion, buildTeaShelves, buildTeaTable, buildWarDrum,
} from './jadeProps.js';

/**
 * The Jade Court at the top of the Cloud Stair, the dream of the second head (src/data/gidraDens.js): a palace with nobody left
 * to keep it for, and all of it kept.
 *
 *   the lantern steps, the court of the threshold    stone lions, and one that is not
 *   the garden                                       raked gravel, two ponds, and the way to three courts
 *   the house of nine cups, the white pavilion       tea laid out; fans of feathers
 *   the bell court, the moon cloister                the frame that the great bell walked away from; night, at any hour
 *   the lotus water, the parade                      over bridges with cloud under them
 *   the orchard                                      in flower and in fruit
 *   the throne above the clouds                      where Oruyen is
 *   the wards    lacquer gates, two leaves of them, that swing back when a court's keepers are down
 */
const WARM = 0xffb45a;
const SILK = [0x8a2c2a, 0x34546e, 0x3a6a50, 0x5c3454];
const room = (id) => V.rooms.find((r) => r.id === id);
/** Evening, with the sun on the tops of the clouds; and each court's own share of it. */
const MOOD = { fog: 0xa88a78, bg: 0x8c7480, near: 36, far: 132, sky: 0xffeed8, ground: 0x746a62, hemi: 1.5, sun: 0xffdcae, sunI: 1.3 };
const moods = {
  garden: { ...MOOD, fog: 0xa49680, bg: 0x88806e, ground: 0x70745c },
  teahouse: { ...MOOD, fog: 0x8c6850, bg: 0x5e4438, sky: 0xffe4c4, ground: 0x705440, sunI: 1.15 },
  pavilion: { ...MOOD, fog: 0xa4a8b0, bg: 0x848c9a, sky: 0xf6f6ff, ground: 0x787c84, sun: 0xfff0dc },
  cloister: { ...MOOD, fog: 0x4c5670, bg: 0x262e48, sky: 0xd4def4, ground: 0x4c546c, hemi: 1.45, sun: 0xd8e4ff, sunI: 1.05 },
  lotus: { ...MOOD, fog: 0x6c9898, bg: 0x4c7680, sky: 0xe8fcf4, ground: 0x507474, sun: 0xffe8c8 },
  parade: { ...MOOD, fog: 0xb07c5c, bg: 0x8e5c4c, ground: 0x7c6250 },
  orchard: { ...MOOD, fog: 0xb08c90, bg: 0x8e6c7c, sky: 0xfff0ec, ground: 0x707054 },
};
const MOOD_THRONE = { ...MOOD, fog: 0xd0a880, bg: 0xb08474, near: 40, far: 150, sky: 0xfff2dc, ground: 0x80705c, hemi: 1.55, sun: 0xffd498, sunI: 1.45 };

/** Every model of the Court, made once, the first time a hunter goes in. */
const makeModels = () => ({
  posts: [1, 2, 3].map((s) => buildLanternPost(s)),
  stones: [1, 2, 3].map((s) => buildStoneLantern(s)),
  pillars: [1, 2].map((s) => buildPillar(s)),
  lions: [1, 2].map((s) => buildStoneLion(s)),
  burners: [1, 2].map((s) => buildBurner(s)),
  rocks: [1, 2, 3].map((s) => buildGardenRock(s)),
  trees: [1, 2, 3].map((s) => buildPeachTree(s)),
  bonsai: [1, 2].map((s) => buildBonsai(s)),
  screens: [1, 2, 3].map((s) => buildScreen(s)),
  banners: SILK.map((c, s) => buildCourtBanner(s + 1, c)),
  rail: [buildBalustrade(2)],
  tables: [1, 2, 3].map((s) => buildTeaTable(s)),
  shelves: [1, 2].map((s) => buildTeaShelves(s)),
  fans: [1, 2].map((s) => buildFeatherFan(s)),
  cranes: [1, 2].map((s) => buildBronzeCrane(s)),
  bells: [buildBellFrame(1)],
  drums: [buildWarDrum(1)],
  racks: [1, 4].map((s) => buildHalberdRack(s)),
  moon: [buildMoonGate()],
  lotus: [1, 2, 3].map((s) => buildLotus(s)),
  koi: [1, 2, 3].map((s) => buildKoi(s)),
  petals: [1, 2, 3].map((s) => buildPetals(s)),
  litter: [1, 2].map((s) => buildCourtLitter(s)),
  strings: [buildLanternString(8.6, 5, 1), buildLanternString(8.6, 5, 2)],
  eaves: [1, 2].map((s) => buildEaveLantern(s)),
  gate: buildCourtGate(),
  leaf: buildGateLeaf(),
});
let models = null;
const M = () => (models ||= makeModels());
/** What swims: [fish, x, z of the middle, how far out, height, speed, phase]. */
const swimming = [];

function dress(h) {
  const m = M();
  const S = setter(h, V);
  swimming.length = 0;
  const H = (id) => h.room[id];
  const post = S.plain(m.posts, { turn: -Math.PI / 2, also: (lx, y, lz, yaw) => {
    const [gx, gz] = [lx + Math.sin(yaw) * 0.74, lz + Math.cos(yaw) * 0.74];
    h.lamp(gx, 2.7, gz, WARM, 12, 1.15);
    h.halo(gx, y + 2.75, gz, 1.7, WARM, 0.3, 0.1);
  } });
  const stone = S.plain(m.stones, { odd: 0.16, also: (lx, y, lz) => { h.lamp(lx, 1.5, lz, WARM, 7, 0.8); h.halo(lx, y + 1.4, lz, 0.9, WARM, 0.26, 0.14); } });
  const burner = S.plain(m.burners, { also: (lx, y, lz) => { h.lamp(lx, 1.5, lz, 0xff8a40, 5, 0.6); h.motes(lx, y + 1.5, lz, { r: 0.3, rise: 3.4, n: 9, color: 0xd8ccc0, size: 0.1, speed: 0.12, sway: 0.7 }); } });
  const light = (r, k = 0.5, color = 0xffe8cc) => h.shed(r.x, r.z, color, r.r * 1.25, k);
  const petals = (x, z, r, n, y = h.sample(x, z)) => h.motes(x, y + 0.1, z, { r, rise: 6, n, color: 0xe8a8b4, size: 0.085, speed: -0.06, sway: 1.6 });
  /** Along the edge of a drop or a pond: a rail, but where there is a way through it. */
  const pond = (p, out) => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + p.x; h.put(S.next(m.lotus), p.x + Math.cos(a) * p.r * 0.45, h.sample(out[0], out[1]) - 0.34, p.z + Math.sin(a) * p.r * 0.45, a, 1); } for (let k = 0; k < 3; k++) { const f = h.model(m.koi[k]); h.group.add(f); swimming.push([f, h.OX + p.x, h.OZ + p.z, p.r * (0.34 + k * 0.17), h.sample(out[0], out[1]) - 0.42, (k % 2 ? 1 : -1) * (0.3 + k * 0.07), k * 2.2 + p.z]); } };

  // What was planned to stand on the floors.
  h.blocks('pillar').forEach((b, i) => { h.put(m.pillars[i % 2], b.x, h.sample(b.x, b.z) - 0.05, b.z, i * 1.57, 1.08); h.hold(b.x, b.z, 1.7); h.lamp(b.x, 2.4, b.z, WARM, 6, 0.4); });
  h.blocks('rock').forEach((b, i) => { h.put(m.rocks[i], b.x, h.sample(b.x, b.z) - 0.1, b.z, i * 2.2, 1.12); h.hold(b.x, b.z, 2.4); });
  h.blocks('tree').forEach((b, i) => { const y = h.sample(b.x, b.z); h.put(m.trees[i % 3], b.x, y - 0.1, b.z, i * 1.9, 1.24); h.hold(b.x, b.z, 1.6); h.lamp(b.x, 3, b.z, 0xffb4a0, 8, 0.6); petals(b.x, b.z, 3, 16); });

  /* the cloud stair and the lantern steps */
  for (const s of [-1, 1]) { const [x, z] = [V.gate.x + s * 3.9, V.gate.z - 3.2]; h.put(m.posts[0], x, h.sample(x, z), z, s > 0 ? Math.PI : 0, 0.9); h.lamp(x, 2.6, z, WARM, 9, 1); }
  { const r = H('steps'); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const [x, z] = [r.x + s * 4.4, r.z - 7 + k * 7]; if (h.claim(x, z, 0.7, { solid: 0.45, gap: 0.4 })) stone(x, h.sample(x, z), z, 0); } S.round(r, turns(6, 0.5), 1.4, 0.7, post, { solid: 0.4, gap: 0.8 }); S.round(r, turns(4, 0.2), 1.2, 0.8, S.plain(m.banners), { solid: 0.5, gap: 0.8 }); light(r, 0.6); S.strew(r, 5, m.litter); }

  /* the threshold: a row of lions either hand, and a place where one is missing */
  { const r = H('gatehouse'); for (const s of [-1, 1]) for (const z of [-7, 0, 7]) { if (s > 0 && z === 0) continue; const [x, lz] = [r.x + s * 16.8, r.z + z]; if (h.claim(x, lz, 1.2, { solid: 1.05, gap: 0.6 })) { h.put(m.lions[s > 0 ? 1 : 0], x, h.sample(x, lz), lz, -s * Math.PI / 2, 1.15); } }
    S.round(r, turns(8, 0.39), 1.6, 0.7, post, { solid: 0.4, gap: 1 }); S.round(r, turns(6, 0.1), 1.3, 0.8, S.plain(m.banners), { solid: 0.5, gap: 0.8 }); S.round(r, turns(4, 0.8), 2.4, 0.9, burner, { solid: 0.7, gap: 1 }); S.round(r, turns(3, 2), 1.5, 1.4, S.plain(m.racks), { solid: 1, gap: 0.8 }); light(r); S.strew(r, 8, m.litter, { from: 0.6 }); }

  /* the garden */
  { const r = H('garden'); S.round(r, turns(6, 0.55), 1.8, 0.8, stone, { solid: 0.5, gap: 0.8 }); S.round(r, turns(5, 0.95), 2.2, 1.5, S.plain([m.trees[0], m.trees[2]], { scale: 0.86, odd: 0.2, also: (lx, y, lz) => petals(lx, lz, 2.4, 12, y) }), { solid: 1.05, gap: 1 }); S.round(r, turns(6, 0.2), 1.2, 0.8, S.plain(m.bonsai, { scale: 1.1 }), { solid: 0.6, gap: 0.8 }); S.round(r, turns(4, 0.7), 1.3, 0.7, post, { solid: 0.4, gap: 0.8 }); S.round(r, turns(4, 2.5), 2, 1.3, S.plain(m.rocks, { scale: 0.6, odd: 0.3 }), { solid: 0.9, gap: 0.8 }); light(r, 0.6); S.strew(r, 18, m.petals); V.pits.slice(4).forEach((p) => pond(p, [r.x, r.z])); }

  /* nine cups */
  { const r = H('teahouse'); S.round(r, turns(5, 0.32), 1.1, 1.7, S.plain(m.shelves), { solid: 1.3, gap: 0.6 }); S.round(r, turns(6, 0.85), 3.3, 1.6, S.plain(m.tables, { turn: Math.PI / 2, also: (lx, y, lz) => { h.lamp(lx, 1.2, lz, 0xff9a4a, 6, 0.7); h.motes(lx, y + 1.2, lz, { r: 0.3, rise: 1.8, n: 6, color: 0xe8e0d4, size: 0.08, speed: 0.16, sway: 0.4 }); } }), { solid: 1.2, gap: 1 }); S.round(r, turns(6, 0.1), 1.4, 1.5, S.plain(m.screens), { solid: 1.2, gap: 0.7 }); S.round(r, turns(6, 0.5), 1.5, 0.7, post, { solid: 0.4, gap: 0.8 }); S.round(r, turns(4, 1.2), 1.2, 0.8, S.plain(m.bonsai), { solid: 0.6, gap: 0.7 }); light(r, 0.5, 0xffdcb0); S.strew(r, 8, m.litter, { from: 0.5 }); }

  /* white feathers */
  { const r = H('pavilion'); S.round(r, turns(8, 0.3), 1.9, 1.3, S.plain(m.fans, { scale: 1.15, odd: 0.1, also: (lx, y, lz) => h.lamp(lx, 2.4, lz, 0xf0f4ff, 7, 0.7) }), { solid: 0.6, gap: 0.8 }); S.round(r, turns(6, 0.68), 2.5, 0.9, S.plain(m.cranes, { odd: 0.2 }), { solid: 0.6, gap: 0.9 }); S.round(r, turns(5, 0.12), 1.4, 1.5, S.plain([m.screens[1], m.screens[2]]), { solid: 1.2, gap: 0.8 }); S.round(r, turns(6, 0.52), 1.5, 0.7, post, { solid: 0.4, gap: 0.8 }); light(r, 0.6, 0xf4f4ff); h.motes(r.x, h.sample(r.x, r.z) + 0.2, r.z, { r: 14, rise: 7, n: 40, color: 0xf4f2ea, size: 0.11, speed: -0.035, sway: 1.9 }); }

  /* the bell court */
  { const r = H('belltower'); S.round(r, turns(6, 0.52), 3, 1.9, S.plain(m.bells, { also: (lx, y, lz) => { h.lamp(lx, 1.8, lz, WARM, 7, 0.5); } }), { solid: 1.6, gap: 1 }); S.round(r, turns(7, 0.2), 1.5, 0.7, post, { solid: 0.4, gap: 0.8 }); S.round(r, turns(6, 0.9), 2, 0.9, burner, { solid: 0.7, gap: 0.8 }); S.round(r, turns(5, 0.05), 1.3, 0.8, S.plain(m.banners), { solid: 0.5, gap: 0.8 }); light(r); S.strew(r, 7, m.litter, { from: 0.5 }); }

  /* the moon cloister */
  { const r = H('cloister'); S.round(r, [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75], 3.4, 2.4, S.plain(m.moon, { scale: 0.9, also: (lx, y, lz) => { h.lamp(lx, 2, lz, 0xc8dcff, 9, 0.9); h.halo(lx, y + 2, lz, 2.6, 0xc8dcff, 0.16, 0.05); } }), { solid: 0, gap: 0.8 }); S.round(r, turns(6, 0.42), 1.5, 0.8, stone, { solid: 0.5, gap: 0.7 }); S.round(r, turns(4, 0.9), 1.3, 0.8, S.plain(m.bonsai), { solid: 0.6, gap: 0.7 }); light(r, 0.6, 0xd4e0ff); h.motes(r.x, h.sample(r.x, r.z) + 0.3, r.z, { r: 11, rise: 5, n: 34, color: 0xd8e6ff, size: 0.06, speed: 0.05, sway: 1.2 }); }

  /* the lotus water */
  { const r = H('lotus'); V.pits.slice(0, 4).forEach((p) => pond(p, [r.x, r.z])); S.round(r, turns(9, 0.25), 1.5, 0.8, stone, { solid: 0.5, gap: 0.8 }); S.round(r, turns(5, 0.6), 1.5, 0.7, post, { solid: 0.4, gap: 0.8 }); S.round(r, turns(6, 0.05), 1.8, 1, S.plain(m.cranes), { solid: 0.6, gap: 0.8 }); S.round(r, turns(5, 0.95), 2, 1.3, S.plain(m.rocks, { scale: 0.66, odd: 0.3 }), { solid: 0.9, gap: 0.8 }); light(r, 0.6, 0xdcfff4); for (let k = 0; k < 9; k++) { const a = k * 2.4; const d = 7 + rnd(k, 5) * 9; h.put(S.next(m.petals), r.x + Math.cos(a) * d, h.sample(r.x, r.z) + 0.02, r.z + Math.sin(a) * d, a); } h.motes(r.x, h.sample(r.x, r.z) + 0.2, r.z, { r: 15, rise: 2.6, n: 40, color: 0xc8f4e8, size: 0.06, speed: 0.05, sway: 1.2 }); }

  /* the parade */
  { const r = H('parade'); S.round(r, turns(6, 0.42), 2, 1.3, S.plain(m.drums, { scale: 1.1 }), { solid: 1.05, gap: 0.9 }); S.round(r, turns(7, 0.15), 1.4, 1.4, S.plain(m.racks), { solid: 1, gap: 0.8 }); S.round(r, turns(12, 0.28), 1.3, 0.8, S.plain([m.banners[0], m.banners[0], m.banners[3]], { scale: 1.1 }), { solid: 0.5, gap: 0.8 }); S.round(r, turns(7, 0.6), 1.5, 0.7, post, { solid: 0.4, gap: 0.8 }); light(r, 0.5, 0xffdcb8); h.motes(r.x, h.sample(r.x, r.z) + 0.2, r.z, { r: 15, rise: 3, n: 30, color: 0xe8c090, size: 0.06, speed: 0.07, sway: 1.4 }); }

  /* the orchard that waits */
  { const r = H('orchard'); S.round(r, turns(6, 0.25), 2.2, 1.5, S.plain(m.trees, { odd: 0.3, also: (lx, y, lz) => petals(lx, lz, 2.6, 14, y) }), { solid: 1.05, gap: 1 }); S.round(r, turns(7, 0.5), 1.6, 0.8, stone, { solid: 0.5, gap: 0.8 }); S.round(r, turns(6, 0.1), 2, 1.2, S.plain(m.rocks, { scale: 0.55, odd: 0.4 }), { solid: 0.8, gap: 0.8 }); light(r, 0.65, 0xffe4dc); S.strew(r, 40, m.petals, { from: 0.1, to: 0.96 }); petals(r.x, r.z, 15, 80); }

  // Down the ways: a lantern every few paces, and strings of them from wall to wall.
  S.ways(5.4, 0.75, 0.6, (lx, y, lz, yaw) => (S.count() % 3 ? post : stone)(lx, y, lz, yaw), { solid: 0.42, gap: 0.6 });
  V.tunnels.forEach(([a, b, hw, more], t) => {
    if (more?.over) return;
    const [A, B] = [H(a), H(b)];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const [ux, uz] = [(B.x - A.x) / L, (B.z - A.z) / L];
    for (let s = A.r + 3, k = 0; s < L - B.r - 1.5; s += 7.5, k++) { const [x, z] = [A.x + ux * s, A.z + uz * s]; const y = h.sample(x, z); h.put(m.strings[(k + t) % 2], x, y + 5.4, z, Math.atan2(ux, uz), (hw * 2) / 8.6); h.lamp(x, 4.4, z, WARM, 8, 0.7); }
  });

  // A rail along everything there is to fall off.
  const rail = (lx, lz, yaw) => { h.put(m.rail[0], lx, h.sample(lx, lz) - 0.02, lz, yaw, 1); };
  for (const [a, b, hw, more] of V.tunnels) {
    if (!more?.over) continue;
    const [A, B] = [H(a), H(b)];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const [ux, uz] = [(B.x - A.x) / L, (B.z - A.z) / L];
    for (let s = A.r + 1; s < L - B.r; s += 2) for (const side of [-1, 1]) { const [x, z] = [A.x + ux * s - uz * side * (hw - 0.2), A.z + uz * s + ux * side * (hw - 0.2)]; if (h.isOpen(Math.floor(x), Math.floor(z))) rail(x, z, Math.atan2(ux, uz) + Math.PI / 2); }
  }

  /* the throne above the clouds */
  const q = H('throne');
  const y = h.sample(q.x, q.z);
  const seat = { x: q.x, z: q.z - 23 };
  h.one('jadecourt-throne', buildCloudThrone(), seat.x, y - 0.1, seat.z, 0, 1.25);
  for (let k = 0; k < 7; k++) h.hold(seat.x + (k - 3) * 2.3, seat.z + 1.4, 2, 1.9);
  for (const s of [-1, 1]) { h.lamp(seat.x + s * 4, 4, seat.z + 2, WARM, 13, 1.2); h.halo(seat.x, y + 6, seat.z + 1, 5, 0xffc46a, 0.14, 0.04); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const [x, z] = [q.x + s * (11.5 + k * 4.5), q.z - 21.5 + k * 4.5]; if (h.claim(x, z, 1.3, { solid: 1.05, gap: 0.4 })) h.put(m.pillars[k], x, y - 0.05, z, k, 1.1); }
  for (const s of [-1, 1]) for (const [dx, dz, fn, solid] of [[9, -19, burner, 0.8], [26, -6, S.plain(m.lions, { scale: 1.3 }), 1.2], [26, 6, S.plain(m.lions, { scale: 1.3 }), 1.2]]) { const [x, z] = [q.x + s * dx, q.z + dz]; if (h.claim(x, z, 1.2, { solid, gap: 0.4 })) fn(x, y, z, Math.atan2(-s * dx, -dz)); }
  S.round(q, turns(12, 0.13), 2, 0.7, post, { solid: 0.4, gap: 1 });
  S.round(q, turns(14, 0.34), 1.6, 0.8, S.plain(m.banners, { scale: 1.25 }), { solid: 0.5, gap: 0.9 });
  S.round(q, turns(8, 0.6), 2.4, 1.4, S.plain(m.screens, { scale: 1.1 }), { solid: 1.2, gap: 1 });
  h.shed(q.x, q.z, 0xffe6c0, 36, 0.6);
  h.motes(q.x, y + 0.4, q.z, { r: 25, rise: 8, n: 90, color: 0xffdc9a, size: 0.065, speed: 0.04, sway: 1.6 });
}

/** Lanterns on hooks under the eaves. */
function walls(h, s) {
  if (s.v > 0.3 || !s.room(s.x, s.z, 2.4)) return;
  h.put(M().eaves[Math.floor(s.v * 91) % 2], s.x + s.nx * 0.5, s.base + 2.3, s.z + s.nz * 0.5, Math.atan2(s.nx, s.nz), 1);
  h.lamp(s.x + s.nx, 2, s.z + s.nz, WARM, 5, 0.4);
}

/** Two leaves of lacquer and gilt in the way out, and a gate house over the mouth of it. */
function ward(h, w, y) {
  const { at, frame, arch } = wardFrame(h, w, y);
  arch.add(h.model(M().gate));
  const leaves = [-1, 1].map((s) => { const g = h.model(M().leaf); g.position.set(s * w.half, 0, 0); g.scale.x = w.half / 4.6; frame.add(g); return [g, s]; });
  for (const s of [-1, 1]) { h.hold(...at(s * 5.1, -w.mouth), 1.1, 0.8); const [bx, bz] = at(s * 4.2, -w.mouth - 0.5); h.lamp(bx, 3, bz, WARM, 10, 1.1); h.halo(bx, y + 4.1, bz, 1.5, WARM, 0.28, 0.1); }
  return { frame, arch, top: 8, set(shut) { const a = (1 - shut) * 1.5; for (const [g, s] of leaves) g.rotation.y = s < 0 ? -a : Math.PI + a; } };
}

/** `buildCasDen` is passed in (it imports this file). */
export const buildJadeCourt = (world, buildCasDen) => buildWardedDen(world, buildCasDen, {
  def: V, kit: JADECOURT, mood: MOOD, moodBoss: MOOD_THRONE, moods, dress, walls, ward,
  land: buildJadeLand,
  seat: { x: room('throne').x, z: room('throne').z - 23, hw: 9, hd: 6 },
  words: {
    opens: 'The gate swings back',
    again: (name) => `${name}: its guards have taken up their posts again, and the gate is barred.`,
    held: (name, left) => `The gate is barred from within. ${left} of the guards of ${name} still stand${left === 1 ? 's' : ''}.`,
  },
  color: 0x7affc0, dust: 0xa08c70, light: WARM,
  tick(t) { for (const [f, x, z, r, y, speed, phase] of swimming) { const a = t * speed + phase; f.position.set(x + Math.cos(a) * r, y + Math.sin(t * 0.9 + phase) * 0.03, z + Math.sin(a) * r); f.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(speed), Math.cos(a) * Math.sign(speed)) + Math.sin(t * 5 + phase) * 0.12; } },
});

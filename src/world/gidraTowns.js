import { hash2 } from '../engine/voxel.js';
import { HERDS } from '../data/cows.js';
import { spawnRealmFolk } from '../entities/ambient.js';
import { GID_ORIGIN, GID_TILE } from '../data/gidra.js';
import { GID_CROWD, GID_FOLK, GID_PEOPLES } from '../data/gidraFolk.js';
import { GID_SETTLEMENTS } from '../data/gidraSettlements.js';
import { casindoraModels } from './casindoraModels.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { buildStoneBridge } from './casindoraWay.js';
import * as CAMPS from './gidraCamps.js';
import * as HALLS from './gidraHalls.js';
import * as HOUSES from './gidraHouses.js';
import * as ST from './gidraStreet.js';
import { PAD_EDGE, builtAt, paveAt, roomOf, townPlan, wallsOf } from './gidraTownPlan.js';
import { profileAt } from './lineKit.js';

/**
 * Gidra's settlements, set up from their plans (gidraTownPlan.js) as the tiles they stand on come in: the buildings with
 * their walls, lamps and fires, the bridges, the lamps and signposts along the roads, and the people (src/data/gidraFolk.js).
 */

const T = GID_TILE;
/** The herds of Gidra graze open ground: nothing tall grows in their pastures. */
const GID_HERDS = HERDS.filter((h) => h.pen.cz < GID_ORIGIN.z + 10 * T && h.pen.cz > GID_ORIGIN.z);

/* ------------------------------------------------ the models ------------------------------------------------ */

const KIT = {
  hearth: (v) => HALLS.campHearth(v),
  stall: (v, style) => ST.buildStall(style, v),
  lamp: (v, style) => ST.buildLamp(style),
  banner: (v, style) => ST.buildBannerPole(style),
  well: (v, style) => ST.buildWell(style),
  koi: (v, style) => ST.buildKoiPond(v, style === 'opal' ? 0xffffff : undefined),
  sunPillar: () => ST.buildSunPillar(),
  rack: (v) => ST.buildRack(v),
  stakes: (v) => ST.buildStakes(v + 1, [0x6a4a2c, 0x5c4030, 0x8a7a60][v % 3]),
  goods: (v) => ST.buildGoods(v),
  wagon: (v) => ST.buildWagon(v),
  board: (v, style) => ST.buildBoard(style),
  bed: (v, style) => ST.buildBed(v, 1, ST.STYLE[style].stone),
  seat: (v, style) => ST.buildSeat(style),
  trays: () => ST.buildTeaTrays(),
};
/** The models whose look hangs on the town's style. */
const STYLED = new Set(['stall', 'lamp', 'banner', 'well', 'koi', 'board', 'bed', 'seat']);
const MADE = new Map();

/** The model a plan's piece names: [model, which] in a town of `style`. Made once. `M` is the world's own (`M.` names). */
export function townModel(model, which, style, M) {
  const [lib, name] = model.includes('.') ? model.split('.') : [null, model];
  if (lib) {
    const from = { C: casindoraModels, T: casindoraTownModels, M: () => M }[lib]()?.[name];
    // A list of models, or the parts of one.
    return Array.isArray(from?.[0]) ? from[which % from.length] : from;
  }
  const key = `${model}|${which}|${STYLED.has(model) ? style : ''}`;
  if (!MADE.has(key)) {
    const make = KIT[model] || ((v) => (HOUSES[model] || HALLS[model] || CAMPS[model])(v));
    MADE.set(key, make(which, style));
  }
  return MADE.get(key);
}

const bridges = new Map();
const signpost = (n) => { const k = 'sign' + n; if (!bridges.has(k)) bridges.set(k, ST.buildSignpost(n, n)); return bridges.get(k); };
const bridge = (b) => { const k = `${b.span.toFixed(1)}|${b.width.toFixed(1)}`; if (!bridges.has(k)) bridges.set(k, buildStoneBridge(b.span, b.width)); return bridges.get(k); };

/** Make everything the towns are built of ahead of time, yielding after each settlement: 0 to 1. */
export function* warmTowns(M) {
  for (let k = 0; k < GID_SETTLEMENTS.length; k++) {
    const { style } = GID_SETTLEMENTS[k];
    let n = 0;
    for (const p of townPlan(GID_SETTLEMENTS[k].id).pieces) {
      const was = MADE.size;
      townModel(p.m, p.v, style, M);
      if (MADE.size > was && ++n % 3 === 0) yield k / GID_SETTLEMENTS.length;
    }
    yield (k + 1) / GID_SETTLEMENTS.length;
  }
}

/* ------------------------------------------------ one tile's share ------------------------------------------------ */

/** What burns, and how high and how wide its light is. */
const FIRES = { hearth: [0xffa04a, 1], 'C.brazier': [0xff8a30, 1.4], 'M.orcFire': [0xff9a3a, 1], 'T.spit': [0xff9a3a, 0.9] };
const GLOWS = { duskLamp: [0xb08aff, 2.5, 0.44] };

/** Put what of the settlements and the roads stands on this tile. A generator: it rests between pieces. */
export function* dressGidTowns(world, tile, plan, ctx) {
  const M = world.models;
  const { x0: WX, z0: WZ } = tile.info;
  const X0 = WX - GID_ORIGIN.x;
  const Z0 = WZ - GID_ORIGIN.z;
  const here = (x, z) => x >= X0 && z >= Z0 && x < X0 + T && z < Z0 + T;
  const light = (x, y, z, color) => (world.lightSpots ||= []).push({ x, y, z, color });
  let n = 0;
  for (const pad of plan.pads) {
    if (pad.x + pad.r < X0 || pad.x - pad.r > X0 + T || pad.z + pad.r < Z0 || pad.z - pad.r > Z0 + T) continue;
    const town = townPlan(pad.id);
    const { style } = town.town;
    for (const p of town.pieces) {
      if (!here(pad.x + p.x, pad.z + p.z)) continue;
      const parts = townModel(p.m, p.v, style, M);
      if (!parts) continue;
      const x = GID_ORIGIN.x + pad.x + p.x;
      const z = GID_ORIGIN.z + pad.z + p.z;
      ctx.place(parts, x, pad.level, z, p.rot, p.s, {});
      const walls = wallsOf(p);
      const [ox, oz] = [GID_ORIGIN.x + pad.x, GID_ORIGIN.z + pad.z];
      for (const [cx, cz, r] of walls.c) ctx.circle(ox + cx, oz + cz, r);
      for (const [cx, cz, hw, hd] of walls.b) ctx.box(ox + cx, oz + cz, hw, hd);
      if (p.m === 'lamp') light(x + Math.cos(p.rot) * 0.4, pad.level + ST.LAMP_Y[ST.STYLE[style].lamp], z - Math.sin(p.rot) * 0.4, ST.STYLE[style].glow);
      else if (FIRES[p.m]) light(x, pad.level + FIRES[p.m][1], z, FIRES[p.m][0]);
      else if (GLOWS[p.m]) light(x + Math.cos(p.rot) * GLOWS[p.m][2], pad.level + GLOWS[p.m][1], z - Math.sin(p.rot) * GLOWS[p.m][2], GLOWS[p.m][0]);
      if (++n % 6 === 0) yield;
    }
    // Its people come with the tile its middle is on.
    if (here(pad.x, pad.z) && GID_FOLK[pad.id]) (tile.after ||= []).push((game) => settleFolk(game, pad));
    yield;
  }
  for (const b of plan.bridges) if (here(b.x, b.z)) ctx.place(bridge(b), GID_ORIGIN.x + b.x, b.deck, GID_ORIGIN.z + b.z, Math.atan2(-b.dz, b.dx), 1, {});
  for (const w of wayside(plan)) {
    if (!here(w.x, w.z)) continue;
    const x = GID_ORIGIN.x + w.x;
    const z = GID_ORIGIN.z + w.z;
    ctx.place(w.sign ? signpost(w.sign) : w.lamp ? townModel('lamp', 0, 'port', M) : townModel('C.cairns', w.k, null, M), x, w.y, z, w.rot, 1, {});
    ctx.circle(x, z, w.lamp ? 0.3 : 0.45);
    if (w.lamp) light(x + Math.cos(w.rot) * 0.4, w.y + ST.LAMP_Y.iron, z - Math.sin(w.rot) * 0.4, ST.STYLE.port.glow);
  }
}

/** What stands beside the roads: lamps along the paved ones, cairns along the rest, a signpost where one leaves a town. */
let ways = null;
export function wayside(plan) {
  if (ways) return ways;
  ways = [];
  const roads = plan.roads;
  const clear = (x, z, me) => plan.pads.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + 1.5) && plan.bridges.every((b) => Math.hypot(x - b.x, z - b.z) > b.span / 2 + 4)
    && roads.every((r) => r === me || r.line.pts.every(([a, b]) => Math.hypot(a - x, b - z) > r.half + 1.4)) && ways.every((w) => Math.hypot(w.x - x, w.z - z) > 9);
  // A spot `side` of the road, at the height of its verge.
  const spot = (r, i, side) => {
    const [x, z] = r.line.pts[i];
    const [x1, z1] = r.line.pts[Math.min(i + 1, r.line.pts.length - 1)];
    const [x0, z0] = r.line.pts[Math.max(0, i - 1)];
    const l = Math.hypot(x1 - x0, z1 - z0) || 1;
    const [nx, nz] = [(-(z1 - z0) / l) * side, ((x1 - x0) / l) * side];
    const out = r.half + 1;
    return { x: x + nx * out, z: z + nz * out, y: profileAt(r.line, r.prof, r.line.s[i]) - 0.04, rot: Math.atan2(nz, -nx) };
  };
  for (const r of roads) {
    // Where the road comes out of a settlement.
    for (let i = 1; i < r.line.pts.length; i++) {
      for (const p of plan.pads) {
        if (p.town.kind === 'hostile') continue;
        const d = (k) => Math.hypot(r.line.pts[k][0] - p.x, r.line.pts[k][1] - p.z) - p.r - 7;
        if (Math.sign(d(i)) === Math.sign(d(i - 1))) continue;
        const s = spot(r, i, d(i) > 0 ? 1 : -1);
        if (clear(s.x, s.z, r)) ways.push({ ...s, sign: 2 + (i % 2) });
      }
    }
  }
  for (const r of roads) {
    const gap = r.stone ? 21 : 46;
    let next = gap * 0.6;
    for (let i = 1, k = 0; i < r.line.pts.length; i++) {
      if (r.line.s[i] < next) continue;
      next += gap;
      const s = spot(r, i, k++ % 2 ? 1 : -1);
      if (clear(s.x, s.z, r)) ways.push({ ...s, lamp: !!r.stone, k: k % 2 });
    }
  }
  return ways;
}

/* ------------------------------------------------ its people ------------------------------------------------ */

/** Where every one of a settlement's people stands, in cells from its middle, and which way they face. */
export function folkPlan(id) {
  const plan = townPlan(id);
  const { people, folk } = GID_FOLK[id];
  const [sx, sz, sr] = plan.town.square;
  const walls = plan.pieces.map((p) => wallsOf(p));
  const out = [];
  const open = (x, z, r = 0.55) => Math.hypot(x, z) < plan.r && out.every((o) => Math.hypot(o.x - x, o.z - z) > 1.5)
    && walls.every(({ c, b }) => c.every(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) > cr + r) && b.every(([cx, cz, hw, hd]) => Math.abs(cx - x) > hw + r || Math.abs(cz - z) > hd + r));
  /** The open spot nearest to (x, z). */
  const near = (x, z) => {
    for (let q = 0; q < 220; q++) {
      const a = q * 2.399963;
      const d = Math.sqrt(q) * 0.45;
      if (open(x + Math.cos(a) * d, z + Math.sin(a) * d)) return [x + Math.cos(a) * d, z + Math.sin(a) * d];
    }
    return null;
  };
  const face = (x, z) => Math.atan2(sx - x, sz - z);
  const add = (who, x, z, yaw, more = {}) => out.push({ ...who, x, z, yaw, ...more });
  const strolls = [];
  folk.forEach(([name, title, where, tunic, lines, more = {}]) => {
    const who = { name, title, tunic, lines, more, people: more.people || people };
    if (where === 'walk') return strolls.push(who);
    if (typeof where === 'string' && where.startsWith('s:')) {
      const s = plan.stalls.find((q) => q.v === where.slice(2) && !q.kept);
      if (!s) throw new Error(`${id}: no stall for ${name}`);
      // Behind the counter, under the awning.
      return add(who, s.x - Math.sin(s.rot) * 0.42 - Math.cos(s.rot) * 0.1, s.z - Math.cos(s.rot) * 0.42 + Math.sin(s.rot) * 0.1, s.rot);
    }
    if (typeof where === 'string') {
      const d = where === 'hall' ? plan.pieces[0] : plan.doors[Number(where.slice(2))];
      if (!d) throw new Error(`${id}: no door for ${name}`);
      const out1 = where === 'hall' ? roomOf(d.m, d.v).b[3] * d.s + 1 : 0.5;
      const side = where === 'hall' ? 1.7 : 1.5;
      const at = near(d.x + Math.sin(d.rot) * out1 + Math.cos(d.rot) * side, d.z + Math.cos(d.rot) * out1 - Math.sin(d.rot) * side);
      return at && add(who, ...at, d.rot);
    }
    const a = (where[0] * Math.PI) / 180;
    const at = near(sx + Math.sin(a) * where[1], sz + Math.cos(a) * where[1]);
    return at && add(who, ...at, face(...at));
  });
  // The crowd: as many as the place is large.
  const crowd = GID_CROWD[people];
  const extra = { city: 9, town: 5, village: 2, camp: 0 }[plan.town.kind];
  const turn = Math.floor(hash2(plan.x, plan.z, 1401) * 10);
  for (let k = 0; k < extra; k++) {
    const tones = [ST.STYLE[plan.town.style].cloth, 0x7a6a4a, 0x4a6a7a, 0x8a5a3a, 0x5a6a4a, ST.STYLE[plan.town.style].two, 0x6a4a5a];
    strolls.push({ name: crowd.names[(turn + k) % 10], title: `${plan.town.name.replace(/^The /, '')} ${plan.town.kind === 'village' ? 'villager' : 'townsfolk'}`, tunic: tones[k % tones.length], lines: [crowd.lines[k % 3], crowd.lines[(k + 1) % 3]], more: {}, people });
  }
  // Walkers start spread out along the paving and keep to what of it is near them.
  const paved = [];
  for (let z = -plan.r + 2; z <= plan.r - 2; z += 1.5) for (let x = -plan.r + 2; x <= plan.r - 2; x += 1.5) if (Math.hypot(x, z) < plan.r - 3 && paveAt(plan, plan.x + x, plan.z + z) < -0.7 && open(x, z, 0.6)) paved.push([x, z]);
  strolls.forEach((who, k) => {
    const from = paved[Math.floor(((k + 0.5) / strolls.length) * paved.length)];
    if (!from) return;
    const [x, z] = near(...from) || from;
    const round = paved.filter(([a, b]) => Math.hypot(a - x, b - z) < 15);
    const roam = Array.from({ length: 7 }, (_, q) => round[Math.floor(((q + hash2(k, q, 1402)) / 7) * round.length)]).filter(Boolean).map(([a, b]) => ({ x0: a - 0.9, z0: b - 0.9, x1: a + 0.9, z1: b + 0.9 }));
    add(who, x, z, face(x, z), { roam });
  });
  return out;
}

/** One of a people, dressed. */
function look(who, n) {
  const P = GID_PEOPLES[who.people];
  const worn = { ...who.more };
  for (const k of ['service', 'trainerClass', 'people', 'child', 'prompt']) delete worn[k];
  const { child } = who.more;
  return {
    skin: P.skin[n % P.skin.length], hair: P.hair[(n * 3 + 1) % P.hair.length], hairStyle: child ? 'messy' : ['short', 'long', 'messy', 'long'][n % 4],
    ...(P.ears && { ears: P.ears, hairLen: 10 + (n % 3) * 2 }), ...(P.tusks && { tusks: true, eye: 0xc8a020 }), ...(who.people === 'dwarf' && n % 2 && { beard: true }),
    tunic: who.tunic, sleeve: [0xe4d8bf, 0x8a7a62, 0xd8ccb0, 0x5a5248][n % 4], pants: [0x3a3028, 0x4a3a2c, 0x2e3440, 0x5a4a3a][(n >> 1) % 4], boots: [0x2a1e14, 0x3a2a1c][n % 2], belt: true, seed: 900 + n, ...worn,
  };
}

const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');

/** Every one of a settlement's people as an NPC of the game (src/entities/ambient.js), in the world's own places. */
export function folkDefs(id) {
  const plan = townPlan(id);
  const [ox, oz] = [GID_ORIGIN.x + plan.x, GID_ORIGIN.z + plan.z];
  return folkPlan(id).map((who, k) => {
    const P = GID_PEOPLES[who.people];
    const { service, trainerClass, child, prompt } = who.more;
    const key = `gid_${id}_${slug(who.name)}`;
    return {
      id: key, spot: key, name: who.name, title: who.title, x: ox + who.x, z: oz + who.z, yaw: who.yaw, scale: (P.scale || 1) * (child ? 0.68 : 1) || undefined,
      ...(service && { service }), ...(trainerClass && { trainerClass }), ...(prompt && { prompt }), lines: who.lines, look: look(who, k + id.length * 7),
      ...(who.roam && { roam: who.roam.map((r) => ({ x0: ox + r.x0, z0: oz + r.z0, x1: ox + r.x1, z1: oz + r.z1 })) }),
    };
  });
}

/** Bring a settlement's people in, one a frame, the first time a hunter comes near it. */
function settleFolk(game, pad) {
  const w = game.world;
  const done = (w.__gidFolk ||= new Set());
  if (done.has(pad.id)) return;
  done.add(pad.id);
  const queue = (w.casFolkQueue ||= []);
  for (const def of folkDefs(pad.id)) queue.push((g) => {
    g.world.npcSpots[def.spot] = { x: def.x, z: def.z };
    (g.world.gidraFolk ||= []).push(...spawnRealmFolk(g, [def]));
  });
}

/** May something grow at (X, Z)? 0 not at all, 1 only what is walked through, 2 anything; outside the towns, 2. */
export function roomToGrow(plan, X, Z) {
  for (const { pen } of GID_HERDS) if (Math.abs(X + GID_ORIGIN.x - pen.cx) < pen.hx + 1.5 && Math.abs(Z + GID_ORIGIN.z - pen.cz) < pen.hz + 1.5) return 1;
  for (const p of plan.pads) {
    const d = Math.hypot(X - p.x, Z - p.z);
    if (d > p.r + PAD_EDGE) continue;
    const town = townPlan(p.id);
    if (d > p.r + 2) return 2;
    const street = paveAt(town, X, Z);
    if (street < 0.7) return 0;
    if (builtAt(town, X, Z)) return 0;
    for (const [dx, dz] of [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]]) if (builtAt(town, X + dx, Z + dz)) return 1;
    return street > 2.6 ? 2 : 1;
  }
  return 2;
}

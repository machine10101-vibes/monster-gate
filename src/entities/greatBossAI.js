import { GREAT_BOSSES, GREAT_COOLDOWN, GREAT_LORD_COOLDOWN, GREAT_RAGE, GREAT_TYPES } from '../data/greatBosses.js';
import { BROOD, COURT } from '../data/greatMobs.js';
import { GREAT_KITS, inHollowmere, inLoomdeep } from '../data/greatKits.js';
import { makeAreaBoss } from './areaBossAI.js';
import { ease3 } from './beastMove.js';
import { rigPose } from './bossSpecials.js';
import { BROOD_RIGS } from './broodModel.js';
import { COURT_FACES, COURT_RIGS } from './courtModel.js';
import { FACES, buildCrawler, crawl, crawlerDead } from './crawlerAI.js';
import { buildGrimmaul, GRIM_DONE, grimTrack, settles } from './grimmaul.js';
import { DONE as VANE_DONE, buildGravewright, graveTrack, taken } from './gravewright.js';
import { KINDS, gatherGreat, strikeGreat } from './greatFx.js';
import { poseMan } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { silkling } from './silklingAI.js';

/**
 * The twenty bosses of Castle Hollowmere and the Loomdeep: one family. Each runs on the shared boss brain
 * (src/entities/areaBossAI.js) over the attacks in src/data/greatBosses.js; those who stand on two legs are posed
 * there, or by a kind of their own (REMADE), the rest by src/entities/crawlerAI.js; what their attacks do to the floor is in src/entities/greatFx.js. What
 * is here is what is each one's own: the light they carry, how they stand, and what never quite stops moving on them.
 */
const TAU = Math.PI * 2;
const C = COURT;
const B = BROOD;
const mote = (m, g, at, spread, colors, R, { up = 1, size = 0.08, life = 0.8, g: fall = -0.6 } = {}) => g.fx.emit(at.x + (R() - 0.5) * spread, at.y + (R() - 0.5) * spread * 0.6, at.z + (R() - 0.5) * spread, (R() - 0.5) * 0.6, up * (0.5 + R()), (R() - 0.5) * 0.6, colors[(R() * colors.length) | 0], size, life, fall);

/** Bends `parts.wings` ({ side, arm, hand }) open by `f` 0..1 with a beat on top. */
function wingsTo(p, f, beat = 0) {
  for (const { side: k, arm, hand } of p.wings || []) {
    arm.rotation.set(0.12 - f * 0.1, k * (1.06 - f * 0.86), k * (0.1 * f + beat));
    hand?.rotation.set(0, k * (0.6 - f * 0.7), -k * (1.02 * (1 - f) - beat * 0.8));
  }
}

/**
 * What each has of its own. pal: [light, light's heart, chips, chips' other]; `stand` and `ends` change the shared
 * poses; `extra(p, info)` moves what no other body has; `live(m, info, api)` what comes off it all the time.
 */
const OWN = {
  gravewright: { pal: [C.soul, C.soulHi, C.earth, C.bone] },
  grimmaul: { pal: [0xffb04a, 0xffe0a0, C.stone, C.earth] },
  hask: {
    pal: [C.blood, C.bloodHi, C.plate, C.bloodDeep], ends: { slam: { rb: 0.42 } },
    live(m, { g, bodyPoint }, k) { for (const { R } of monsterEvents(m, 'drip', 5)) mote(m, g, bodyPoint(m, 0.2 * k, 1.1 * k, -0.4 * k), 0.8, [C.blood, C.bloodDeep], R, { up: -0.4, g: 6, life: 0.7 }); },
  },
  sercorvin: {
    pal: [C.soul, C.soulHi, C.plate, C.stoneDeep], stand: { rx: -0.2, rz: 0.24, re: -0.7, rb: -0.95, lx: -0.55, lz: 0.2, le: -1.35 }, ends: { slam: { rb: 0.1 } },
    extra(p, { t, windAs, wk = 0 }) { if (p.gun) p.gun.visible = !(windAs === 'hurl' && wk > 0.02); if (p.flame) p.flame.scale.set(1 + Math.sin(t * 9) * 0.06, 1 + Math.sin(t * 7.3) * 0.12, 1 + Math.cos(t * 8) * 0.06); },
    live(m, { g, bodyPoint, enraged }, k) { for (const { R } of monsterEvents(m, 'neck', enraged ? 34 : 20)) mote(m, g, bodyPoint(m, 0, 1.42 * k, 0), 0.7, [C.soul, C.soulHi, C.white], R, { up: 1.8, size: 0.12, life: 0.7 }); },
  },
  countess: {
    pal: [C.blood, C.bloodHi, C.clothHi, C.bloodDeep], stand: { lean: -0.04, rx: -0.4, rz: 0.4, re: -1.1, rb: -1.7, lx: -0.7, lz: 0.5, le: -1.4, hx: -0.06 }, float: 0.05,
    live(m, { g, bodyPoint, t }, k) { for (const { R } of monsterEvents(m, 'ribbon', 16)) { const a = t * 1.5 + R() * 0.7 + (R() < 0.5 ? Math.PI : 0); const at = bodyPoint(m, Math.cos(a) * 0.55 * k, (0.5 + 0.35 * Math.sin(a * 0.7)) * k, Math.sin(a) * 0.55 * k); g.fx.emit(at.x, at.y, at.z, 0, 0.3, 0, R() < 0.3 ? C.bloodHi : C.blood, 0.13, 0.7, 0); } },
  },
  vorgrath: {
    pal: [C.water, C.waterHi, C.stone, C.stoneDeep], stand: { lean: 0.3, rx: -0.35, rz: 0.36, re: -0.8, rb: -0.7, lx: -0.35, lz: 0.4, le: -0.8, crouch: 0.2, hx: -0.18 }, tail: true, wings: { rush: 1, leap: 1, sweep: 0.9, raise: 0.9, breath: 0.7, stomp: 0.8 },
    live(m, { g, headPoint }) { for (const { R } of monsterEvents(m, 'tears', 12)) { const h = headPoint(m); g.fx.emit(h.x + (R() - 0.5) * 0.6, h.y, h.z + (R() - 0.5) * 0.6, 0, -0.2, 0, C.waterHi, 0.08, 0.7, 7); } },
  },
  doctorthorne: {
    pal: [C.gas, C.gasHi, 0x3a4a18, C.cloth], stand: { lean: 0.12, rx: -0.6, rz: 0.2, re: -1.0, rb: -1.6, lx: -0.8, lz: 0.1, le: -1.2, hx: 0.1 },
    extra(p, { t, gait, c }) { p.censer?.rotation.set(Math.sin(t * 1.9) * 0.2 + Math.sin(c) * 0.2 * gait, 0, Math.sin(t * 1.3) * 0.16); },
    live(m, { g, bodyPoint }, k) { for (const { R } of monsterEvents(m, 'fume', 2.4)) { const at = bodyPoint(m, 0.3 * k, 0.55 * k, -0.4 * k); g.vfx.puff(at.x, at.y, at.z, (R() - 0.5) * 0.4, 0.6, (R() - 0.5) * 0.4, 0x6a9a20, 0.5, 1.6, { alpha: 0.35 }); } },
  },
  patchwork: {
    pal: [C.spark, C.white, C.stoneDeep, C.fleshDeep], stand: { lean: 0.12, rx: 0.1, rz: 0.34, re: -0.6, rb: 0.4, lx: 0.1, lz: 0.4, le: -0.6, hx: 0.12 },
    live(m, { g, bodyPoint, enraged }, k) { for (const { R } of monsterEvents(m, 'arc', enraged ? 5 : 2)) { const a = bodyPoint(m, -0.25 * k, 1.58 * k, -0.18 * k); const b = bodyPoint(m, -0.25 * k, 1.58 * k, 0.18 * k); g.vfx.bolt(a, b, { color: C.spark, width: 0.1, jag: 0.4, life: 0.14, seg: 6 }); } },
  },
  evaine: {
    pal: [C.water, C.waterHi, C.soul, 0x9ac0d0], stand: { lean: -0.05, rx: -0.6, rz: 0.24, re: -1.5, rb: -1.8, lx: -0.6, lz: 0.24, le: -1.5, hx: 0.12 }, float: 0.16,
    live(m, { g, bodyPoint }, k) { for (const { R } of monsterEvents(m, 'drown', 14)) mote(m, g, bodyPoint(m, (R() - 0.5) * k, 0.12 * k, (R() - 0.5) * k), 0.6, [C.waterHi, C.water, C.soulHi], R, { up: 0.9, size: 0.09, life: 1.1, g: -0.4 }); },
  },
  sunlessduke: {
    pal: [C.blood, C.bloodHi, C.plate, C.night], stand: { rx: -0.16, rz: 0.3, re: -0.55, rb: 1.15, lx: -0.2, lz: 0.6, le: -1.6, hx: -0.04 }, ends: { slam: { rb: 0.1 }, sweep: { rb: -0.05 } }, float: 0.05,
    extra(p, { t }) { if (p.halo) { p.halo.rotation.z = t * 0.16; const s = 1 + Math.sin(t * 1.3) * 0.02; p.halo.scale.set(s, s, 1); } },
    live(m, { g, bodyPoint, enraged }, k) {
      for (const { R } of monsterEvents(m, 'dusk', enraged ? 30 : 15)) mote(m, g, bodyPoint(m, -0.2 * k + (R() - 0.5) * 0.4 * k, (0.2 + R() * 0.4) * k, (R() - 0.5) * 0.7 * k), 0.8, [C.blood, C.bloodDeep, C.night], R, { up: 1.1, size: 0.13, life: 1 });
      if (enraged) for (const { R } of monsterEvents(m, 'corona', 12)) { const a = R() * TAU; const at = bodyPoint(m, -0.24 * k, 1.48 * k + Math.cos(a) * 0.36 * k, Math.sin(a) * 0.36 * k); g.fx.emit(at.x, at.y, at.z, 0, 0.5, 0, 0xff7a3a, 0.12, 0.6, -0.6); }
    },
  },
  khezzik: { pal: [B.amber, B.amberHi, B.earth, 0x6a4828] },
  siccara: { pal: [B.petal, 0xffd8e6, B.petalDeep, C.white] },
  brannoch: {
    pal: [B.spore, 0xf0b8ff, C.plate, B.earth], stand: { lean: 0.14, roll: 0.06, hx: 0.2 }, ends: { slam: { rb: 0.3 } },
    extra(p, { t, windAs, wk = 0, dead }) { (p.feelers || []).forEach((f, i) => f.rotation.set(Math.sin(t * 2.1 + i * 1.7) * 0.24 + (windAs === 'lash' ? -0.7 * ease3(wk) : 0), Math.sin(t * 1.4 + i) * 0.3, dead ? 0 : Math.sin(t * 1.8 + i * 2.2) * 0.2)); },
    live(m, { g, headPoint }) { for (const { R } of monsterEvents(m, 'spores', 11)) mote(m, g, headPoint(m), 1.2, [B.spore, 0xf0b8ff, 0x702c84], R, { up: 0.6, life: 1.3, g: 0.1 }); },
  },
  quillmarrow: {
    pal: [B.amber, B.amberHi, 0x6a5638, B.honey], stand: { lean: 0.1, rx: -0.4, rz: 0.2, re: -1.2, rb: -1.8, lx: -0.4, lz: 0.3, le: -1.0 },
    extra(p, { t, gait, c }) { p.censer?.rotation.set(Math.sin(t * 1.8) * 0.24 + Math.sin(c) * 0.24 * gait, 0, Math.sin(t * 1.2) * 0.2); },
    live(m, { g, bodyPoint, t, enraged }, k) { for (const { R } of monsterEvents(m, 'swarm', enraged ? 46 : 26)) { const a = t * 3.1 + R() * TAU; const r = (0.5 + R() * 0.45) * k; const at = bodyPoint(m, Math.cos(a) * r, (0.5 + R() * 1.1) * k, Math.sin(a) * r); g.fx.emit(at.x, at.y, at.z, -Math.sin(a) * 3, (R() - 0.5) * 2, Math.cos(a) * 3, R() < 0.5 ? B.amber : 0x201408, 0.08, 0.4, 0); } },
  },
  vesskir: { pal: [B.venom, B.venomHi, B.chitin, 0xd0a42e] },
  lumivane: { pal: [B.moon, B.moonHi, 0xb8b6d4, 0x7a6cb0], live(m, { g, bodyPoint }, k) { for (const { R } of monsterEvents(m, 'scales', 14)) mote(m, g, bodyPoint(m, (R() - 0.5) * k, 1.7 * k, (R() - 0.5) * 3.4 * k), 0.5, [B.moonHi, 0xb8b6d4], R, { up: -0.3, g: 0.8, life: 1.7 }); } },
  omm: { pal: [B.acid, 0xf0ff9a, 0xc4b48c, 0x8a3a40], live(m, { g, headPoint }) { for (const { R } of monsterEvents(m, 'drool', 8)) mote(m, g, headPoint(m), 0.7, [B.acid, 0x86aa14], R, { up: -0.2, g: 7, life: 0.7, size: 0.1 }); } },
  skolath: { pal: [B.venom, B.venomHi, 0x9a3c1a, B.chitin] },
  oletha: {
    pal: [B.silver, C.white, B.silk, B.violet], stand: { lean: -0.03, rx: -0.9, rz: 0.1, re: -1.5, rb: -2.0, lx: -0.9, lz: 0.1, le: -1.5, hx: 0.14 }, float: 0.06,
    extra(p, { t, windAs, hitAs, wk = 0, dead }) { (p.spinners || []).forEach((s, i) => { const k = s.userData.side; const reach = dead ? 0.2 : windAs ? 0.6 * ease3(wk) : hitAs ? -0.5 : 0; s.rotation.set(Math.sin(t * 1.6 + i) * 0.08 + reach * 0.6, k * (0.1 + Math.sin(t * 1.1 + i * 2) * 0.1), k * (Math.sin(t * 1.3 + i * 1.4) * 0.08 + reach * 0.3)); }); },
    live(m, { g, bodyPoint }, k) { for (const { R } of monsterEvents(m, 'lint', 9)) mote(m, g, bodyPoint(m, (R() - 0.5) * 0.8 * k, (0.4 + R()) * k, (R() - 0.5) * k), 0.4, [B.silver, C.white], R, { up: 0.3, life: 1.6, g: 0.05, size: 0.06 }); },
  },
  ysmera: {
    pal: [B.violet, B.silver, B.silkDeep, B.chitin],
    poses: { raise: [{}, { y: 9, p: -0.44, fy: 58, fz: 10 }], slam: [{ y: 6, p: -0.4, fy: 46, fz: 8 }, { y: -9, z: 12, fz: 22 }], breath: [{ y: 6, p: -0.3, hp: -0.3, f: 0.8, fy: 40, fz: 4 }, { y: -4, z: 5, p: 0.1, hp: 0.1, f: 0, wo: 1 }] },
    live(m, { g, bodyPoint, enraged }, k) {
      for (const { R } of monsterEvents(m, 'warp', enraged ? 26 : 12)) mote(m, g, bodyPoint(m, (-1 - R() * 1.6) * k, (2.7 + R() * 0.7) * k, (R() - 0.5) * 1.6 * k), 0.4, [B.silver, B.violet, C.white], R, { up: 0.5, life: 1.4, g: -0.1 });
    },
  },
};

/** Those who fight with their own hands: the ribbon behind a stroke comes off the claws, which are carved with the forearm (src/entities/strikeFx.js). */
const BARE = new Set(['vorgrath', 'patchwork']);
const bareHanded = (rig) => () => {
  const model = rig();
  const { elbowL, elbowR } = model.parts;
  model.parts.strikers = [elbowR, elbowL].map((node) => ({ node, kind: 'claw' }));
  return model;
};

/**
 * Those whose bodies are carved on the man's rig (src/entities/man.js) and who move by a kind of their own: { build, head, plate: how high his name
 * is, both by his scale; track: whatever of a blow is more than a coil and a stroke; throws: which of them is something thrown, that he must
 * know the reach of; leaps: which of them is a leap, that carries him with it (`m.leap`); dies: `(m, dt, u, side)`, his end; gone: when he goes to dust }.
 */
const REMADE = {
  grimmaul: { build: buildGrimmaul, head: { fwd: 0.5, up: 1.7 }, plate: 2.3, track: grimTrack, leaps: 'moonleap', dies: settles, gone: GRIM_DONE.gone },
  gravewright: { build: buildGravewright, head: { fwd: 0.19, up: 1.56 }, plate: 2.48, track: graveTrack, throws: 'coffintoss', dies: taken, gone: VANE_DONE.gone },
};
/**
 * Where a leap has carried its body, from where the monster itself is: { x, z in metres of the model; k: how far over it is, 0 to 1 }. It is off the
 * floor from the middle of the windup and down as that ends; the strike then takes the monster the same way, and the body waits there for it.
 */
function leapOf(m, { stance, lungeTo, ringOf }, lunge, { wind, hit, wk, bt }) {
  // (Whoever has only just come sees him land, and not where from.)
  if (wind) m.sprung = true;
  else if (!m.sprung) return null;
  const at = stance(m);
  const k = wind ? Math.min(1, Math.max(0, wk * 2 - 1)) : 1;
  const to = lungeTo(at, lunge, ringOf(m));
  const w = (wind || hit ? 1 : Math.max(0, 1 - bt * 5)) / (m.baseScale || 1);
  const dx = (at.x + (to.x - at.x) * k - m.x) * w;
  const dz = (at.z + (to.z - at.z) * k - m.z) * w;
  return { x: dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw), z: dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw), k };
}
/** Such a one, for the shared brain. */
const manBody = ({ track, throws, leaps, dies, gone }, { skills, scale }, apiOf) => ({
  gone,
  pose(p, info, m) {
    const { dt, t, ctx, atk, s, windS } = info;
    if (atk !== leaps) m.sprung = false;
    m.leap = leaps && atk === leaps ? leapOf(m, apiOf(), skills[leaps].lunge, info) : null;
    if (throws) m.throwTo = skills[throws].off / (m.baseScale || scale);
    poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (atk && track?.(stand, s, windS, atk)) });
    return { rootY: 0, level: true };
  },
  dead(m, dt, c) {
    const o = m.obj;
    o.position.set(m.x, m.y, m.z);
    o.rotation.set(0, m.yaw, 0);
    dies(m, dt, c.u, m.deadSide || 1);
    m.model.mat.emissive.setRGB(0, 0, 0);
  },
});

function make(type) {
  const b = GREAT_BOSSES[type];
  const own = OWN[type];
  const [light, heart, chip, chip2] = own.pal;
  const roles = Object.fromEntries(Object.entries(b.skills).map(([k, s]) => [k, s.part]));
  const man = b.form === 'man';
  const kit = GREAT_KITS[type];
  const { scale } = b;
  const anew = REMADE[type];
  const pal = { tele: light, glow: [light, heart, light, 0xffffff], debris: [chip, chip2, chip, light], dust: chip, arc: { color: light, hot: heart }, scorch: 0, beam: light, flare: [((light >> 16) & 255) / 620, ((light >> 8) & 255) / 620, (light & 255) / 620] };
  const plateY = (anew ? anew.plate : man ? 2.12 : FACES[type].up + (type === 'ysmera' ? 1.4 : type === 'khezzik' ? 1.9 : 0.9)) * scale;
  let boss = null;
  const cfg = {
    type,
    def: { name: b.name, hp: b.hp, radius: b.radius, speed: b.speed, dmg: b.dmg, gold: b.gold, aggro: b.lord ? 31 : 21, build: anew ? anew.build : man ? BARE.has(type) ? bareHanded(COURT_RIGS[type]) : COURT_RIGS[type] || BROOD_RIGS[type] : () => buildCrawler(type) },
    fx: { spark: [heart, light, 0xffffff], burst: [chip, light, heart], death: [chip, chip2, light, heart, 0xffffff], plateY, deathDur: b.lord ? 3.6 : 3.2, rageText: b.rage },
    scale, kit, ring: kit.ring, inside: b.den === 'hollowmere' ? inHollowmere : inLoomdeep,
    cooldown: b.lord ? GREAT_LORD_COOLDOWN : GREAT_COOLDOWN, rage: GREAT_RAGE, roles, pal,
    teleOf: (skill) => KINDS[b.skills[skill].fx].tele,
    stand: own.stand, ends: own.ends, head: anew ? anew.head : man ? COURT_FACES[type] : FACES[type],
    strikes: Object.fromEntries(Object.keys(b.skills).map((k) => [k, (m, api) => strikeGreat(m, k, api)])),
    tones: Object.fromEntries(Object.entries(b.skills).map(([k, s]) => { const [hz, , wave] = KINDS[s.fx].sound; return [k, [hz * 0.6, s.wind * 0.9, wave]]; })),
    live(m, info) {
      gatherGreat(m, info, boss.api);
      own.live?.(m, info, scale);
    },
    extra(p, info) {
      const { t, dt, gait, c, windAs, hitAs, wk = 0, sk = 0, enraged, dead, k0 = 0, k1 = 0 } = info;
      if (own.float && !dead) p.hip.position.y += own.float * (1 + Math.sin(t * 1.6) * 0.3);
      if (own.wings) {
        const want = dead ? 0.3 * k0 : (own.wings[windAs] ?? own.wings[hitAs]) !== undefined ? (own.wings[windAs] ?? own.wings[hitAs]) * (windAs ? ease3(Math.min(1, wk * 1.8)) : 1) : enraged ? 0.4 : 0.2;
        p.open = (p.open ?? 0.2) + (want - (p.open ?? 0.2)) * Math.min(1, dt * (hitAs ? 12 : 5));
        wingsTo(p, p.open, dead ? -0.4 * k1 : hitAs ? -Math.sin(sk * Math.PI) * 0.6 : windAs === 'leap' && wk > 0.5 ? Math.sin(t * 18) * 0.34 : Math.sin(t * 1.4) * 0.05 + Math.sin(c * 2) * 0.05 * gait);
      }
      own.extra?.(p, info);
    },
  };
  if (anew) cfg.body = manBody(anew, b, () => boss.api);
  if (!man) {
    cfg.body = {
      // Its feet keep to the floor: a stride is as long as the ground it covers.
      cadence: (p, spd) => (p.legs.length && !p.hover ? 0.6 + ((spd / scale / p.unit) * 0.62 * TAU) / (2 * (p.stride || 7)) : 1.4 + (spd / scale) * 2.4),
      pose: (p, info, m) => crawl(m, p, { ...info, scale }, own.poses),
      dead: (m, dt, c, tools) => crawlerDead(m, dt, c, tools, scale, pal),
    };
  }
  boss = makeAreaBoss(cfg);
  return boss;
}

const BOSSES = Object.fromEntries(GREAT_TYPES.map((t) => [t, make(t)]));
const all = [...Object.values(BOSSES), silkling];
const of = (m) => BOSSES[m.type] || silkling;

/** The poses keep the blow's own time (src/entities/strokes.js): Monster.animate need not show them ahead of it. */
export const LEAD = 0;
export const TYPES = new Set(all.flatMap((b) => [...b.TYPES]));
export const DEFS = Object.assign({}, ...all.map((b) => b.DEFS));
export const FX = Object.assign({}, ...all.map((b) => b.FX));
export const busy = (m) => of(m).busy(m);
export const holdsWarn = (m) => of(m).holdsWarn(m);
export const think = (m, dt, c) => of(m).think(m, dt, c);
export const animate = (m, dt, c) => of(m).animate(m, dt, c);
export const dead = (m, dt, c) => of(m).dead(m, dt, c);
/** World 1 has put the boss into `state`: its marks are laid, or its strike is drawn (Monster.applyServerAnimState). */
export const serverState = (m, state) => of(m).serverState?.(m, state);

import { GREAT_BOSSES, GREAT_COOLDOWN, GREAT_LORD_COOLDOWN, GREAT_RAGE, GREAT_TYPES } from '../data/greatBosses.js';
import { BROOD, COURT } from '../data/greatMobs.js';
import { GREAT_KITS, inHollowmere, inLoomdeep } from '../data/greatKits.js';
import { makeAreaBoss } from './areaBossAI.js';
import { ease3 } from './beastMove.js';
import { rigPose } from './bossSpecials.js';
import { BROOD_FACES, BROOD_RIGS } from './broodModel.js';
import { brannochTrack, buildBrannoch, DONE as BRAN_DONE, rests } from './brannoch.js';
import { buildQuillmarrow, DONE as QUILL_DONE, empties, quillTrack } from './quillmarrow.js';
import { buildCountess, countessTrack, DONE as ISAURA_DONE, undone } from './countess.js';
import { buildDoctorThorne, DONE as THORNE_DONE, sleeps, thorneTrack } from './doctorThorne.js';
import { FACES, buildCrawler, crawl, crawlerDead } from './crawlerAI.js';
import { buildEvaine, DONE as EVAINE_DONE, evaineTrack, rises } from './evaine.js';
import { buildGrimmaul, GRIM_DONE, grimTrack, settles } from './grimmaul.js';
import { buildPatchwork, DONE as PATCH_DONE, letGo, patchTrack } from './patchwork.js';
import { DONE as VANE_DONE, buildGravewright, graveTrack, taken } from './gravewright.js';
import { KINDS, gatherGreat, strikeGreat } from './greatFx.js';
import { beheaded, buildHask, DONE as HASK_DONE, haskTrack } from './hask.js';
import { buildSiccara, dead as siccaraDead, DONE as SICC_DONE, pose as siccaraPose } from './siccara.js';
import { buildKhezzik, dead as khezzikDead, DONE as KHEZ_DONE, pose as khezzikPose } from './khezzik.js';
import { poseMan } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { buildSerCorvin, corvinTrack, DONE as CORVIN_DONE, vigil } from './serCorvin.js';
import { silkling } from './silklingAI.js';
import { buildValdric, dawn, DONE as VALDRIC_DONE, valdricTrack } from './valdric.js';
import { buildVesskir, dead as vesskirDead, DONE as VESS_DONE, vesskirPose } from './vesskir.js';
import { buildOmm, dead as ommDead, DONE as OMM_DONE, ommPose } from './omm.js';
import { buildSkolath, dead as skolathDead, DONE as SKOLATH_DONE, skolathPose } from './skolath.js';
import { buildLumivane, dead as lumivaneDead, DONE as LUMI_DONE, lumivanePose } from './lumivane.js';
import { buildVorgrath, comesApart, VORG_DONE, vorgTrack } from './vorgrath.js';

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

/**
 * What each has of its own. pal: [light, light's heart, chips, chips' other]; `stand` and `ends` change the shared
 * poses; `extra(p, info)` moves what no other body has; `live(m, info, api)` what comes off it all the time.
 */
const OWN = {
  gravewright: { pal: [C.soul, C.soulHi, C.earth, C.bone] },
  grimmaul: { pal: [0xffb04a, 0xffe0a0, C.stone, C.earth] },
  hask: { pal: [C.blood, C.bloodHi, C.plate, C.bloodDeep] },
  sercorvin: { pal: [C.soul, C.soulHi, C.plate, C.stoneDeep] },
  countess: { pal: [C.blood, C.bloodHi, C.clothHi, C.bloodDeep] },
  vorgrath: { pal: [C.water, C.waterHi, C.stone, C.stoneDeep] },
  doctorthorne: { pal: [C.gas, C.gasHi, 0x3a4a18, C.cloth] },
  patchwork: { pal: [C.spark, C.white, C.stoneDeep, C.fleshDeep] },
  evaine: { pal: [C.water, C.waterHi, C.soul, 0x9ac0d0] },
  sunlessduke: { pal: [C.blood, C.bloodHi, C.plate, C.night] },
  khezzik: { pal: [B.amber, B.amberHi, B.earth, 0x6a4828] },
  siccara: { pal: [B.petal, 0xffd8e6, B.petalDeep, C.white] },
  brannoch: { pal: [B.spore, 0xf0b8ff, C.plate, B.earth] },
  quillmarrow: { pal: [B.amber, B.amberHi, 0x6a5638, B.honey] },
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

/**
 * Those whose bodies are carved on the man's rig (src/entities/man.js) and who move by a kind of their own: { build, head, plate: how high his name
 * is, both by his scale; track: whatever of a blow is more than a coil and a stroke; throws: which of them is something thrown, that he must
 * know the reach of; leaps: which of them is a leap, that carries him with it (`m.leap`); dies: `(m, dt, u, side)`, his end; gone: when he goes to dust }.
 */
const REMADE = {
  grimmaul: { build: buildGrimmaul, head: { fwd: 0.5, up: 1.7 }, plate: 2.3, track: grimTrack, leaps: 'moonleap', dies: settles, gone: GRIM_DONE.gone },
  gravewright: { build: buildGravewright, head: { fwd: 0.19, up: 1.56 }, plate: 2.48, track: graveTrack, throws: 'coffintoss', dies: taken, gone: VANE_DONE.gone },
  hask: { build: buildHask, head: { fwd: 0.27, up: 1.76 }, plate: 2.6, track: haskTrack, throws: 'blockthrow', dies: beheaded, gone: HASK_DONE.gone },
  sercorvin: { build: buildSerCorvin, head: { fwd: 0.4, up: 1.3 }, plate: 2.5, track: corvinTrack, throws: 'skullfire', dies: vigil, gone: CORVIN_DONE.gone },
  countess: { build: buildCountess, head: { fwd: 0.2, up: 1.66 }, plate: 2.56, track: countessTrack, dies: undone, gone: ISAURA_DONE.gone },
  vorgrath: { build: buildVorgrath, head: { fwd: 0.6, up: 1.5 }, plate: 2.5, track: vorgTrack, leaps: 'stonefall', dies: comesApart, gone: VORG_DONE.gone },
  doctorthorne: { build: buildDoctorThorne, head: { fwd: 0.36, up: 1.6 }, plate: 2.6, track: thorneTrack, throws: 'blackflask', dies: sleeps, gone: THORNE_DONE.gone },
  patchwork: { build: buildPatchwork, head: { fwd: 0.4, up: 1.72 }, plate: 2.76, track: patchTrack, throws: 'tableturn', dies: letGo, gone: PATCH_DONE.gone },
  evaine: { build: buildEvaine, head: { fwd: 0.2, up: 2 }, plate: 2.86, track: evaineTrack, dies: rises, gone: EVAINE_DONE.gone },
  sunlessduke: { build: buildValdric, head: { fwd: 0.22, up: 1.82 }, plate: 2.8, track: valdricTrack, throws: 'bloodmoon', dies: dawn, gone: VALDRIC_DONE.gone },
  brannoch: { build: buildBrannoch, head: { fwd: 0.3, up: 1.76 }, plate: 2.6, track: brannochTrack, throws: 'larvaltoss', dies: rests, gone: BRAN_DONE.gone },
  quillmarrow: { build: buildQuillmarrow, head: { fwd: 0.3, up: 1.6 }, plate: 2.5, track: quillTrack, throws: 'honeymire', dies: empties, gone: QUILL_DONE.gone },
};
/** Those who go on more legs than two and have a body and a way of moving of their own: { build, head, plate, gone } as above; pose and dead, all of it; blinks: which of its
 *  attacks is a leap that nobody sees (`m.leap`). */
const BEASTS = {
  khezzik: { build: buildKhezzik, head: { fwd: 0.9, up: 0.62 }, plate: 2.5, pose: khezzikPose, dead: khezzikDead, gone: KHEZ_DONE.gone },
  siccara: { build: buildSiccara, head: { fwd: 0.8, up: 2.86 }, plate: 3.7, pose: siccaraPose, dead: siccaraDead, gone: SICC_DONE.gone, blinks: 'blinkcut' },
  vesskir: { build: buildVesskir, head: { fwd: 0.8, up: 1.96 }, plate: 3.5, pose: vesskirPose(GREAT_BOSSES.vesskir.skills), dead: vesskirDead, gone: VESS_DONE.gone },
  lumivane: { build: buildLumivane, head: { fwd: 0.6, up: 1.96 }, plate: 3.6, pose: lumivanePose(GREAT_BOSSES.lumivane.skills), dead: lumivaneDead, gone: LUMI_DONE.gone },
  omm: { build: buildOmm, head: { fwd: 1.45, up: 0.8 }, plate: 2.3, pose: ommPose(GREAT_BOSSES.omm.skills), dead: ommDead, gone: OMM_DONE.gone },
  skolath: { build: buildSkolath, head: { fwd: 0.7, up: 1.55 }, plate: 2.6, pose: skolathPose(GREAT_BOSSES.skolath.skills), dead: skolathDead, gone: SKOLATH_DONE.gone },
};
/**
 * Where a leap has carried its body, from where the monster itself is: { x, z in metres of the model; k: how far over it is, 0 to 1 }. It is off the
 * floor from the middle of the windup and down as that ends; the strike then takes the monster the same way, and the body waits there for it.
 * One that `blinks` is where it was until it lands.
 */
function leapOf(m, { stance, lungeTo, ringOf }, lunge, { wind, hit, wk, bt }, blinks = false) {
  // (Whoever has only just come sees him land, and not where from.)
  if (wind) m.sprung = true;
  else if (!m.sprung) return null;
  const at = stance(m);
  const k = !wind ? 1 : blinks ? 0 : Math.min(1, Math.max(0, wk * 2 - 1));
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
    // (What lit him alive does not; what comes to him now may.)
    m.model.mat.emissive.setRGB(0, 0, 0);
    dies(m, dt, c.u, m.deadSide || 1);
  },
});

/** And one that is no man's shape. */
const beastBody = ({ blinks, pose, dead, gone }, { skills, scale }, pal, apiOf) => ({
  gone,
  pose(p, info, m) {
    if (blinks) {
      if (info.atk !== blinks) m.sprung = false;
      m.leap = info.atk === blinks ? leapOf(m, apiOf(), skills[blinks].lunge, info, true) : null;
    }
    return pose(p, info, m);
  },
  dead(m, dt, c, tools) {
    // With nothing on it a body is cleared away as soon as the usual time is up: this one's last act is longer.
    m.lasts = gone + 0.9;
    dead(m, dt, c, tools, scale, pal);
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
  const beast = BEASTS[type];
  const anew = REMADE[type] || beast;
  const pal = { tele: light, glow: [light, heart, light, 0xffffff], debris: [chip, chip2, chip, light], dust: chip, arc: { color: light, hot: heart }, scorch: 0, beam: light, flare: [((light >> 16) & 255) / 620, ((light >> 8) & 255) / 620, (light & 255) / 620] };
  const plateY = (anew ? anew.plate : man ? 2.12 : FACES[type].up + (type === 'ysmera' ? 1.4 : 0.9)) * scale;
  let boss = null;
  const cfg = {
    type,
    def: { name: b.name, hp: b.hp, radius: b.radius, speed: b.speed, dmg: b.dmg, gold: b.gold, aggro: b.lord ? 31 : 21, build: anew ? anew.build : man ? BROOD_RIGS[type] : () => buildCrawler(type) },
    fx: { spark: [heart, light, 0xffffff], burst: [chip, light, heart], death: [chip, chip2, light, heart, 0xffffff], plateY, deathDur: b.lord ? 3.6 : 3.2, rageText: b.rage },
    scale, kit, ring: kit.ring, inside: b.den === 'hollowmere' ? inHollowmere : inLoomdeep,
    cooldown: b.lord ? GREAT_LORD_COOLDOWN : GREAT_COOLDOWN, rage: GREAT_RAGE, roles, pal,
    teleOf: (skill) => KINDS[b.skills[skill].fx].tele,
    stand: own.stand, ends: own.ends, head: anew ? anew.head : man ? BROOD_FACES[type] : FACES[type],
    strikes: Object.fromEntries(Object.keys(b.skills).map((k) => [k, (m, api) => strikeGreat(m, k, api)])),
    tones: Object.fromEntries(Object.entries(b.skills).map(([k, s]) => { const [hz, , wave] = KINDS[s.fx].sound; return [k, [hz * 0.6, s.wind * 0.9, wave]]; })),
    live(m, info) {
      gatherGreat(m, info, boss.api);
      own.live?.(m, info, scale);
    },
    extra(p, info) {
      const { t, dead } = info;
      if (own.float && !dead) p.hip.position.y += own.float * (1 + Math.sin(t * 1.6) * 0.3);
      own.extra?.(p, info);
    },
  };
  if (beast) cfg.body = beastBody(beast, b, pal, () => boss.api);
  else if (anew) cfg.body = manBody(anew, b, () => boss.api);
  else if (!man) {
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

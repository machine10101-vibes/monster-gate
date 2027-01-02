import { CHAMPIONS } from '../src/data/champions.js';
import { ROLE_EFFECTS } from '../src/data/groupFinder.js';
import { hireLevel, hireWorn, hirelingById } from '../src/data/hirelings.js';
import { SHOT_RANGE } from '../src/data/arenaSkills.js';
import { WEAPON_WAYS, gapOf, weaponWay } from '../src/data/arenaBlows.js';
import { agilitySpeed, staminaHp, strengthMultiplier } from '../src/data/combatStats.js';
import { instanceAt } from '../src/data/instances.js';
import { RAID_STAND_IN, isRaid } from '../src/data/raids.js';
import { TIDE_DEN } from '../src/data/tideDen.js';
import { levelForXp } from '../src/data/gathering.js';
import { bodyOf } from './monsterMotion.js';
import { clearWalk, canStand, denFloor, findWay, heightAt, nearestSquare } from './denPaths.js';
import { drawChampions, makeChampion, measureOf } from './pvpChampions.js';

/**
 * The champions of a Group Finder group (server/finderRuns.js): the Colosseum's own (src/data/champions.js), gone into an
 * instance to take the places nobody came for. World 1 walks them by the instance's floor (server/denPaths.js) and they
 * strike, are struck and fall as hunters are. A tank among them goes first and holds what it strikes, a healer mends
 * whoever is worst hurt, and none of them starts a fight unless they were told to go on ahead.
 *
 * `hooks`: now, random, fight(champion, monster, times) (a blow of so many times their weapon's weight), show(champion,
 * type, frame) (to everybody near), mend(champion, somebody, amount), danger(monster, x, z) (whether what it is about to
 * do falls there), wards(run) -> shut(ax, az, bx, bz).
 */
const RUN = 4.7;
const TAU = Math.PI * 2;
const r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Which champions take which place, best liked first. */
const PLACES = { tank: ['ulfgar', 'hadric', 'brida'], healer: ['cassia', 'hadric'], dps: ['thessaly', 'fenwick', 'nix', 'jorund', 'saskia', 'torvald', 'brida'] };
/**
 * Against monsters they are plainer fighters than hunters. What each role deals, as a share of what a one-handed sword of
 * the hunters' own weight would: the damage dealers the most and the healer the least, whatever weapon they carry.
 */
const MIGHT = { tank: 0.38, healer: 0.27, dps: 0.52 };
const mean = (list) => list.reduce((n, v) => n + v, 0) / list.length;
/** What a weapon comes to in a second of striking: a bow or a wand gains nothing by strength, and is slower or quicker than a sword. */
const paceOf = (item, arm, strength) => (Number(item.dmg) || 8) * (item.kind === 'melee' ? strengthMultiplier(strength) * 1.17 : 1) / (arm.hits ? mean(arm.gaps) : arm.gap);
export function mightOf(role, item, arm, strength, measure) {
  const sword = (9 * measure.weapon * strengthMultiplier(measure.stats.strength) * 1.17) / mean(WEAPON_WAYS.onesword.gaps);
  return clamp((MIGHT[role] * sword) / paceOf(item, arm, strength), 0.15, 4);
}
/** Those a hunter has hired fight by their own level and gear (src/data/hirelings.js), and a good deal better than a stand-in would. */
const HIRED = 1.35;
const HEARTY = { tank: 1.6, healer: 1.15, dps: 1 };
/** How they stand up again: after this long, or a while longer where there is still fighting. */
const DOWN_MS = 14_000;
const DOWN_MOST_MS = 32_000;
/** Grandiose's jaws, as World 1 has them bite (server/world.js). */
const SWIMMER = TIDE_DEN.biteReach + 2.6 * TIDE_DEN.scale - 1;
/** Whoever is this far behind, or can find no way, catches up at a bound. */
const LOST = 42;
/** The healer's prayer: how often, how far, to whom, and what share of their health. */
const PRAYER = { rest: 2600, reach: 24, below: 0.82, share: 0.16, urgent: 0.45 };

/** Who takes these places: nobody twice, nobody who is `taken`, and of as many classes as can be. */
export function castChampions(places, random, taken = []) {
  const out = [];
  for (const role of places) {
    const free = PLACES[role].filter((id) => !taken.includes(id) && !out.some((o) => o.id === id));
    const fresh = free.filter((id) => !out.some((o) => CHAMPIONS.find((c) => c.id === o.id).cls === CHAMPIONS.find((c) => c.id === id).cls));
    const from = role === 'dps' ? (fresh.length ? fresh : free) : free.slice(0, 1);
    const id = from[Math.min(from.length - 1, Math.floor(random() * from.length))] || drawChampions(1, random, { taken: [...taken, ...out.map((o) => o.id)] })[0]?.id;
    if (id) out.push({ id, role, name: CHAMPIONS.find((c) => c.id === id).name, cls: CHAMPIONS.find((c) => c.id === id).cls });
  }
  return out;
}

export function createDenChampions(hooks) {
  const { now, random } = hooks;
  const statOf = (c, id) => levelForXp(c[`${id}Xp`] || 0, id);
  /** Looking for a way is the one thing here that costs: one search a turn, whoever asks. */
  let searchedAt = -1;

  /** A hunter for hire as they are now: their level, and what they have been given. */
  function hired(spec, record, role) {
    const level = hireLevel(record);
    const { weapon, armor, upgrades } = hireWorn(spec, record);
    const stats = Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((id) => [id, level]));
    const c = makeChampion(spec, { stats, hp: 20 + staminaHp(level), weapon: 1, defense: 0 }, 'even', HEARTY[role], null, { level, weapon, armor });
    c.combatUpgrades = upgrades;
    return c;
  }
  /** What they may cast in here: the skills that are a blow and leave them standing where they are. */
  const castable = (kit) => kit.filter((a) => a.hit > 0 && !a.move && ['front', 'around', 'shot', 'near', 'spot', 'foe'].includes(a.on));
  /** What a hired hunter's blows come to: they are measured against themselves, so a better weapon and every level tell. */
  const mightOfHired = (c, item, arm) => HIRED * mightOf(c.role, item, arm, statOf(c, 'strength'), measureOf([c]));
  /** They have gained a level, in the middle of it all: stronger at once, and back on their feet no sooner for it. */
  function refit(c, record) {
    const next = hired(hirelingById(c.hire), record, c.role);
    const item = hooks.itemOf(next);
    for (const k of ['strengthXp', 'agilityXp', 'staminaXp', 'attackXp', 'defenseXp', 'spiritXp', 'level', 'weapon', 'combatWeapon', 'held', 'combatArmor', 'armor', 'combatUpgrades', 'skillsLearned']) c[k] = next[k];
    if (c.hp > 0) c.hp = Math.min(next.maxHp, c.hp + next.maxHp - c.maxHp);
    c.maxHp = next.maxHp;
    c.kit = castable(next.kit);
    const arm = weaponWay(item);
    Object.assign(c.mind, { item, arm, ranged: item.kind === 'ranged', might: mightOfHired(c, item, arm), pace: RUN * agilitySpeed(statOf(c, 'agility')) });
  }

  /** A champion made up to the hunters' own measure, or somebody's hired hunter ({ hire, record, owner }), standing by the gate. */
  function make(run, { id, role, hire = null, record = null, owner = null }, hunters) {
    const measure = hire ? null : measureOf(hunters);
    const c = hire ? hired(hirelingById(hire), record, role) : makeChampion(CHAMPIONS.find((x) => x.id === id), measure, 'even', HEARTY[role]);
    if (hire) Object.assign(c, { hire, owner });
    const item = hooks.itemOf(c);
    const arm = weaponWay(item);
    Object.assign(c, { role, zone: 'cave', runId: run.id, denCopy: run.den?.id || null });
    c.mind = {
      item, arm, might: hire ? mightOfHired({ ...c, role }, item, arm) : mightOf(role, item, arm, statOf(c, 'strength'), measure), ranged: item.kind === 'ranged', pace: RUN * agilitySpeed(statOf(c, 'agility')), state: 'idle', since: now(), span: 0, combo: 0, swings: 0, casts: 0, vx: 0, vz: 0,
      foe: null, blow: null, strikeAt: 0, castAt: now() + 2500, healAt: 0, way: null, wayAt: -Infinity, wayTo: null, lostAt: 0, flee: null, fleeAt: 0, rolledAt: -Infinity, flight: null, hurtAt: -Infinity, side: random() < 0.5 ? 1 : -1, upAt: 0,
    };
    c.kit = castable(c.kit);
    place(run, c, run.gate.x, run.gate.z);
    return c;
  }
  /** Put down beside a place, each on their own square. */
  function place(run, c, x, z) {
    const f = denFloor(run.place);
    const k = run.champions.indexOf(c) + 1 || run.champions.length + 1;
    for (let i = 0; i < 24; i++) {
      const a = (k * 2.4) + i * 0.9;
      const r = 1.8 + (i >> 3) * 1.2;
      const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      if (canStand(f, px, pz) && clearWalk(f, x, z, px, pz)) { [c.x, c.z] = [px, pz]; break; }
      if (i === 23) [c.x, c.z] = [x, z];
    }
    c.y = heightAt(f, c.x, c.z) ?? run.gate.y ?? 0;
    c.mind.way = c.mind.flight = c.mind.flee = null;
    c.mind.lostAt = 0;
    c.yaw = Math.atan2(x - c.x, z - c.z);
    pose(c, now());
  }

  const enter = (m, state, t, span = 0) => Object.assign(m, { state, since: t, span });
  /** The pose every screen draws them by, in a hunter's own words (src/net/hunterAct.js). */
  function pose(c, t) {
    const m = c.mind;
    const into = Math.max(0, (t - m.since) / 1000);
    c.act = { s: m.state, t: m.state === 'idle' ? 0 : r2(Math.min(60, into)), d: r2(m.span / 1000), c: m.combo, hk: c.held };
    if (t - m.hurtAt < 250) c.act.h = r2(0.25 - (t - m.hurtAt) / 1000);
    c.anim = { attack: 1, roll: 2, dead: 3 }[m.state] || 0;
    c.combo = m.combo;
    c.attack_u = m.state === 'attack' && m.span ? r2(clamp((into * 1000) / m.span, 0, 1)) : 0;
    c.move = m.state === 'idle' ? r2(clamp(Math.hypot(m.vx, m.vz) / RUN, 0, 1)) : 0;
  }

  /** One step the way they mean to go. Nobody is through a wall for it: the floor says where there is ground. */
  function step(f, c, x, z, speed, dt, others) {
    const m = c.mind;
    const k = Math.min(1, dt * 9);
    m.vx += (x * speed - m.vx) * k;
    m.vz += (z * speed - m.vz) * k;
    if (Math.hypot(m.vx, m.vz) < 0.15) { m.vx = m.vz = 0; }
    let [dx, dz] = [m.vx * dt, m.vz * dt];
    // Nobody stands in anybody.
    for (const o of others) {
      const d = far(o, c);
      if (o === c || d > 0.9) continue;
      const a = d > 0.01 ? Math.atan2(c.x - o.x, c.z - o.z) : m.side;
      // A hunter who runs into them does not hold them up.
      const push = (0.9 - d) * dt * (o.champion ? 5 : 2);
      dx += Math.sin(a) * push;
      dz += Math.cos(a) * push;
    }
    if (!dx && !dz) return;
    for (const [sx, sz] of [[dx, dz], [dx, 0], [0, dz]]) {
      if (!clearWalk(f, c.x, c.z, c.x + sx, c.z + sz) && canStand(f, c.x, c.z)) continue;
      c.x += sx;
      c.z += sz;
      break;
    }
    const y = heightAt(f, c.x, c.z);
    if (y !== null) c.y = y;
    if (Math.hypot(m.vx, m.vz) > 0.8 && m.state === 'idle') c.yaw = Math.atan2(m.vx, m.vz);
  }

  /** The way to a place as a direction to run in now, [x, z]; null when there is none to be found. */
  function toward(run, f, c, x, z, t) {
    const m = c.mind;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 0.1) return [0, 0];
    if (clearWalk(f, c.x, c.z, x, z) && !run.shut(c.x, c.z, x, z)) { m.way = null; m.lostAt = 0; return [(x - c.x) / d, (z - c.z) / d]; }
    const stale = !m.way?.length || Math.hypot(m.wayTo.x - x, m.wayTo.z - z) > 2.5;
    if ((stale || t - m.wayAt > 4000) && t - m.wayAt > 500 && searchedAt !== t) {
      searchedAt = t;
      m.wayAt = t;
      m.way = findWay(f, c.x, c.z, x, z, { shut: run.shut })?.way || null;
      m.wayTo = { x, z };
      if (!m.way) m.lostAt ||= t;
      else m.lostAt = 0;
    }
    if (!m.way?.length) return null;
    while (m.way.length > 1 && Math.hypot(m.way[0].x - c.x, m.way[0].z - c.z) < 0.6) m.way.shift();
    const n = Math.hypot(m.way[0].x - c.x, m.way[0].z - c.z) || 1;
    return [(m.way[0].x - c.x) / n, (m.way[0].z - c.z) / n];
  }

  /** How far from a foe's middle its side is. Grandiose is met from the shore: he is all jaws, and nobody goes in to him. */
  const girth = (foe) => (foe.type === 'grandiose' ? SWIMMER : bodyOf(foe.type));
  /** Where to stand to get at a foe: beside it, or on the shore nearest to one that swims. */
  function ground(f, c, foe) {
    if (canStand(f, foe.x, foe.z)) return foe;
    const k = nearestSquare(f, foe.x, foe.z, 26);
    return k < 0 ? foe : { x: f.x + (k % f.w) + 0.5, z: f.z + ((k / f.w) | 0) + 0.5 };
  }

  /** Ground near by that nothing is about to fall on, the shortest run there first. */
  function safeGround(run, f, c, unsafe) {
    for (const r of [2, 3.5, 5, 7, 9.5]) {
      let best = null;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + c.mind.side;
        const p = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
        if (unsafe(p.x, p.z) || !clearWalk(f, c.x, c.z, p.x, p.z) || run.shut(c.x, c.z, p.x, p.z)) continue;
        const worth = -Math.abs(far(p, run.middle || c) - 6);
        if (!best || worth > best.worth) best = { ...p, worth };
      }
      if (best) return best;
    }
    return null;
  }

  /** Whom to strike, of the foes that are in the fight: a tank whatever is after somebody else, the rest what the tank or the hunters are at. */
  function pickFoe(run, c, foes) {
    const m = c.mind;
    let best = null;
    let least = Infinity;
    for (const f of foes) {
      const d = far(f, c);
      if (d > 34) continue;
      // What the hunters have marked comes first; only a tank still takes others off somebody before that.
      let worth = d + (f.hp / f.maxHp) * 3 - (f.id === m.foe ? 4 : 0) - (f === run.marked ? (c.role === 'tank' ? 12 : 60) : 0);
      if (c.role === 'tank') worth -= f.targetId && f.targetId !== c.id && run.roles.get(f.targetId) !== 'tank' ? 14 : 0;
      else worth -= (run.focus.get(f.id) || 0) * 8;
      if (worth < least) { least = worth; best = f; }
    }
    m.foe = best?.id || null;
    return best;
  }

  /** Raise somebody up who needs it most. True when the champion has turned to it. */
  function pray(run, c, t) {
    const m = c.mind;
    if (c.role !== 'healer' || t < m.healAt || m.state !== 'idle') return false;
    let who = null;
    let least = PRAYER.below;
    for (const p of run.standing) {
      const share = p.hp / (p.maxHp || 20);
      // The tank a little before anybody else.
      const want = share - (p.role === 'tank' || run.roles.get(p.id) === 'tank' ? 0.06 : 0);
      if (want < least && far(p, c) <= PRAYER.reach) { least = want; who = p; }
    }
    if (!who) return false;
    m.healAt = t + PRAYER.rest * (least < PRAYER.urgent ? 0.7 : 1);
    if (who !== c) c.yaw = Math.atan2(who.x - c.x, who.z - c.z);
    cast(c, 'layhands', t);
    hooks.mend(c, who, Math.max(1, Math.round((who.maxHp || 20) * PRAYER.share * (1 + ROLE_EFFECTS.healer.mend))));
    return true;
  }
  function cast(c, skill, t) {
    const m = c.mind;
    m.casts = (m.casts + 1) & 0xffff;
    m.strikeAt = Math.max(m.strikeAt, t + 650);
    hooks.show(c, 'skill_cast', { caster_id: c.id, skill, x: r2(c.x), y: r2(c.y), z: r2(c.z), yaw: r2(c.yaw), tal: [], n: m.casts });
  }

  /** A skill on the foe before them, for what it is worth against so many. */
  function useSkill(run, c, foe, foes, d, reach, t) {
    const m = c.mind;
    if (t < m.castAt || m.state !== 'idle' || !c.kit.length) return false;
    let best = null;
    for (const a of c.kit) {
      let hit = [];
      if (a.on === 'around') hit = foes.filter((f) => far(f, c) <= (a.radius || 3) + girth(f));
      else if (a.on === 'front') hit = foes.filter((f) => far(f, c) <= (a.reach || 3) + girth(f) && ((f.x - c.x) * (foe.x - c.x) + (f.z - c.z) * (foe.z - c.z)) / ((far(f, c) * d) || 1) >= a.dot);
      else if (d <= (m.ranged ? SHOT_RANGE : Math.max(reach, a.on === 'near' || a.on === 'spot' || a.on === 'shot' ? 9 : 0)) + girth(foe)) hit = [foe, ...foes.filter((f) => f !== foe && (a.on === 'near' || a.on === 'spot') && far(f, foe) < (a.radius || 4)).slice(0, 2)];
      if (!hit.length) continue;
      const worth = Math.min(3, a.hit) * (1 + (hit.length - 1) * 0.6) * (0.8 + random() * 0.4) - (a.id === m.lastSkill ? 0.8 : 0);
      if (!best || worth > best.worth) best = { a, hit, worth };
    }
    if (!best) { m.castAt = t + 600; return false; }
    m.castAt = t + 4200 + random() * 2600;
    m.lastSkill = best.a.id;
    c.yaw = Math.atan2(foe.x - c.x, foe.z - c.z);
    cast(c, best.a.id, t);
    m.blow = { at: t + (best.a.lands || (best.a.speed ? 170 + (d / best.a.speed) * 1000 : 260)), hit: best.hit.slice(0, 5), times: Math.min(2.4, best.a.hit), fall: 0.6 };
    return true;
  }
  function strike(c, foe, d, t) {
    const m = c.mind;
    c.yaw = Math.atan2(foe.x - c.x, foe.z - c.z);
    m.combo = (m.combo + 1) % 3;
    m.swings = (m.swings + 1) & 0xffff;
    const gap = gapOf(m.arm, m.combo) * 1.12;
    const ms = m.ranged ? clamp((m.item.dur || 0.45) * 1000, 260, 700) : gap * 0.8;
    m.strikeAt = t + gap * (1 + random() * 0.12);
    m.blow = { at: t + (m.ranged ? 220 + d * 32 : ms * 0.45), hit: [foe], times: 1, shot: m.ranged };
    enter(m, 'attack', t, ms);
    hooks.show(c, 'swing', { caster_id: c.id, combo: m.combo, dur: r2(ms / 1000), held: c.held, yaw: r2(c.yaw), n: m.swings });
  }
  /** What they swung or loosed gets there. */
  function land(c, t, reach) {
    const b = c.mind.blow;
    if (!b || t < b.at) return;
    c.mind.blow = null;
    let share = 1;
    const eager = isRaid(instanceAt(c.x, c.z)?.id) ? RAID_STAND_IN : 1;
    for (const f of b.hit) {
      if (f.dead || f.hp <= 0 || (!b.shot && !b.fall && far(f, c) > reach + girth(f) + 1.6)) continue;
      hooks.fight(c, f, b.times * share * c.mind.might * eager);
      share = b.fall || 1;
    }
  }

  /** Helped up where they lie. */
  function raise(c, t) {
    c.hp = Math.max(1, Math.round(c.maxHp * 0.5));
    enter(c.mind, 'idle', t);
    c.mind.blow = c.mind.foe = null;
    c.mind.strikeAt = t + 900;
    pose(c, t);
  }
  /** Back on their feet, where the others are. */
  function rise(run, c, t) {
    raise(c, t);
    if (run.anchor && far(run.anchor, c) > 18) place(run, c, run.anchor.x, run.anchor.z);
  }

  /**
   * One champion's turn. The run has been told off for it already (server/finderRuns.js): `foes` in the fight, who is
   * `standing`, `anchor` whom to keep by, and `next` the foe to go on to, where they lead.
   */
  function turn(run, c, t, dt) {
    const m = c.mind;
    const f = denFloor(run.place);
    if (m.state === 'dead') {
      const near = run.foes.some((x) => far(x, c) < 14);
      if (t >= m.upAt + (near ? DOWN_MOST_MS - DOWN_MS : 0)) rise(run, c, t);
      pose(c, t);
      return;
    }
    if (m.state === 'attack' && t - m.since >= m.span) enter(m, 'idle', t);
    const reach = m.ranged ? SHOT_RANGE - 2 : Math.max(1.9, m.arm.reach - 0.5);
    land(c, t, reach);
    if (m.flight) {
      const u = clamp((t - m.flight.from) / 420, 0, 1);
      m.vx = m.flight.x * 11 * (1 - u * 0.55);
      m.vz = m.flight.z * 11 * (1 - u * 0.55);
      const [nx, nz] = [c.x + m.vx * dt, c.z + m.vz * dt];
      if (canStand(f, nx, nz) && !run.shut(c.x, c.z, nx, nz)) { c.x = nx; c.z = nz; c.y = heightAt(f, nx, nz) ?? c.y; }
      if (u >= 1) { m.flight = null; enter(m, 'idle', t); }
      pose(c, t);
      return;
    }
    const others = [...run.champions.filter((o) => o.hp > 0), ...run.hunters];
    const go = (way, speed) => step(f, c, way ? way[0] : 0, way ? way[1] : 0, m.pace * speed, dt, others);

    // Out from under whatever is about to come down.
    const threats = run.foes.filter((x) => far(x, c) < 26 && hooks.danger(x, c.x, c.z));
    if (threats.length) {
      if (!m.fleeAt) m.fleeAt = t + c.skill.react * (0.7 + random() * 0.8);
      if (t >= m.fleeAt && !m.flee) {
        const all = run.foes.filter((x) => far(x, c) < 32);
        m.flee = safeGround(run, f, c, (x, z) => all.some((o) => hooks.danger(o, x, z)));
        if (m.flee && random() < c.skill.evade && t - m.rolledAt > 2500 && far(m.flee, c) > 2.4) {
          const d = far(m.flee, c);
          m.rolledAt = t;
          m.flight = { x: (m.flee.x - c.x) / d, z: (m.flee.z - c.z) / d, from: t };
          c.rollUntil = t + 300;
          c.yaw = Math.atan2(m.flight.x, m.flight.z);
          m.blow = null;
          enter(m, 'roll', t, 420);
          pose(c, t);
          return;
        }
      }
    } else { m.fleeAt = 0; m.flee = null; }
    if (m.flee) {
      const d = far(m.flee, c);
      if (d > 0.4) { go([(m.flee.x - c.x) / d, (m.flee.z - c.z) / d], 1.1); pose(c, t); return; }
    }

    if (pray(run, c, t)) { go(null, 0); pose(c, t); return; }

    // Somebody lies there: to them, and by them until they are up.
    const down = hooks.helps?.(run, c);
    if (down && m.state === 'idle') {
      const d = far(down, c);
      go(d > 1.6 ? toward(run, f, c, down.x, down.z, t) : null, 1.25);
      if (d <= 1.6) c.yaw = Math.atan2(down.x - c.x, down.z - c.z);
      pose(c, t);
      return;
    }

    const foe = pickFoe(run, c, run.marked && !run.foes.includes(run.marked) ? [...run.foes, run.marked] : run.foes) || (c === run.leader && run.next ? run.next : null);
    const anchor = run.anchor;
    // Lost, or the others are far off: there with them.
    if (anchor && anchor !== c && (far(anchor, c) > LOST || (m.lostAt && t - m.lostAt > 3500 && !foe))) { place(run, c, anchor.x, anchor.z); return; }
    if (foe) {
      const d = far(foe, c);
      const within = reach + girth(foe) * (m.ranged ? 1 : 0.85);
      const seen = !m.ranged || foe.type === 'grandiose' || clearWalk(f, c.x, c.z, foe.x, foe.z) || d < 5;
      if (d <= within && seen && m.state === 'idle') {
        if (!useSkill(run, c, foe, run.foes.includes(foe) ? run.foes : [foe], d, reach, t) && t >= m.strikeAt) strike(c, foe, d, t);
      }
      let way = null;
      let speed = 1;
      if (d > within - 0.3 || !seen) {
        const at = ground(f, c, foe);
        way = at === foe || far(at, c) > 1 ? toward(run, f, c, at.x, at.z, t) : null;
        // Out of their way for good: somebody else's to deal with.
        if (!way && m.lostAt && t - m.lostAt > 1500) {
          m.foe = null;
          if (foe === run.marked) run.target = run.marked = null;
        }
        if (m.state === 'attack' && !m.ranged) speed = 0.55;
      } else if (m.ranged && d < 6.5 && m.state === 'idle') {
        const [bx, bz] = [c.x + ((c.x - foe.x) / (d || 1)) * 3, c.z + ((c.z - foe.z) / (d || 1)) * 3];
        if (clearWalk(f, c.x, c.z, bx, bz)) { way = [(c.x - foe.x) / (d || 1), (c.z - foe.z) / (d || 1)]; speed = 0.8; }
      } else if (!m.ranged && c.role !== 'tank' && foe.targetId !== c.id && m.state === 'idle') {
        // Round to its side or its back, out of its face.
        const off = Math.atan2(c.x - foe.x, c.z - foe.z) - (foe.yaw || 0);
        if (Math.cos(off) > 0.2) { const a = Math.atan2(c.x - foe.x, c.z - foe.z) + (Math.PI / 2) * m.side; way = [Math.sin(a), Math.cos(a)]; speed = 0.5; }
      }
      go(way, speed);
      if (m.state === 'idle' && d < within + 1.5) c.yaw = Math.atan2(foe.x - c.x, foe.z - c.z);
      pose(c, t);
      return;
    }

    // Nothing to fight: beside whoever they keep to, each in their own place, and getting their breath back.
    if (c.hp < c.maxHp) {
      m.rest = (m.rest || 0) + c.maxHp * 0.05 * dt;
      if (m.rest >= 1) { c.hp = Math.min(c.maxHp, c.hp + Math.floor(m.rest)); m.rest %= 1; }
    }
    if (!anchor || anchor === c) { go(null, 0); pose(c, t); return; }
    const k = run.champions.indexOf(c);
    // Three abreast behind them, and in a raid three more behind those.
    const back = (anchor.yaw || 0) + Math.PI + [0.75, -0.75, 0][k % 3];
    const off = 2.6 + 2 * Math.floor(k / 3);
    let spot = { x: anchor.x + Math.sin(back) * off, z: anchor.z + Math.cos(back) * off };
    if (!canStand(f, spot.x, spot.z) || !clearWalk(f, anchor.x, anchor.z, spot.x, spot.z)) spot = nearestSquare(f, anchor.x, anchor.z, 3) >= 0 ? anchor : c;
    const d = far(spot, c);
    m.trailing = d > (m.trailing ? 0.7 : 2.4);
    go(m.trailing ? toward(run, f, c, spot.x, spot.z, t) : null, d > 9 ? 1.35 : d > 3 ? 1.1 : 0.75);
    pose(c, t);
  }

  return {
    make, place, turn, pose, raise, refit,
    /** A blow has landed on one of them. */
    hurt(c, t) {
      c.mind.hurtAt = t;
      if (c.hp > 0 || c.mind.state === 'dead') return false;
      c.mind.blow = c.mind.flight = c.mind.flee = null;
      c.mind.vx = c.mind.vz = 0;
      c.mind.upAt = t + DOWN_MS;
      enter(c.mind, 'dead', t);
      pose(c, t);
      return true;
    },
  };
}

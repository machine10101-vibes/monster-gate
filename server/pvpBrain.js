import { ARENA_CENTRE, ARENA_RADIUS, arenaBlocked, arenaGround, arenaResolve, arenaSight } from '../src/data/arenas.js';
import { ARENA_FURY, ARENA_SPIRIT_PER_S, BODY, RELEASE_MS, SHRINE_REACH, inFront, lasts } from '../src/data/arenaSkills.js';
import { GUARD, gapOf, weaponWay } from '../src/data/arenaBlows.js';
import { SKILLS } from '../src/data/skills.js';
import { agilitySpeed, spiritMana, staminaPool } from '../src/data/combatStats.js';
import { levelForXp } from '../src/data/gathering.js';
import { isBehind } from '../src/systems/rogue.js';
import { clearWalk, findWay } from './arenaPaths.js';

/** A hunter's own feet (Player.update): their run, a roll, a leap; what frost and the swing of a weapon leave of it. */
const RUN = 4.7;
const ROLL = { speed: 9.5, ms: 420, gap: 1250 };
const LEAP = 13;
const SLOWED = 0.6;
const SWINGING = 1.3;
/** How far through the air each leap is, ms, and how high, metres. */
const FLIGHTS = { leap: [480, 1.3], charge: [380, 0.5], worldsplitter: [550, 1.9], disengage: [360, 0.6] };
/** From how far they strike: a blade well inside World 1's own reach for it, so it is seen to land; a shot from not quite as far as it goes. */
const BLADE_SHORT = 1.7;
const BOW_SHORT = 1.5;
/** When in its swing a blade gets there (src/entities/attackCombos.js), so theirs is seen to land when it does. */
const CONTACT = [0.42, 0.4, 0.52];
/** A guard worn down to this is not held up against another blow: it would break. */
const WORN = GUARD.wear * 1.3;
/** Breath comes back to them as to a hunter (Player.update). */
const BREATH_PER_S = 34;
/** The lasting good of a skill, by the short name other screens know it (src/net/hunterAct.js BUFFS). */
const GLOWS = {
  warcry: 'wc', bulwark: 'bw', packtactics: 'pa', ironcitadel: 'ir', faithshield: 'fa', divineprotection: 'fa', retribution: 'rb', titansguard: 'ti',
  avatarofrage: 'av', guardianoflight: 'gu', divineascension: 'as', blessingofmight: 'mi', evasion: 'ev', sprint: 'sp', bladeflurry: 'fl', cripplingpoison: 'cp', thousandcuts: 'bl',
};
const TAU = Math.PI * 2;
const r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const far = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/**
 * How a champion fights. World 1 moves them as a hunter's own screen moves a hunter, no faster and through nothing, and
 * everything they do goes through the same doors as a hunter's press: `rules.attack`, `cast`, `pet` and `roll` are the
 * match's own (server/pvp.js), so they are refused what a hunter would be.
 *
 * `rules` also has: now, random, skills (server/pvpSkills.js), guard (server/pvpGuard.js), standing(match, team), teamOf(match, id), over(match),
 * tell(match, type, data), itemOf(session), dirty(session) and prime(match, session), which makes their next blow a finisher.
 */
export function createBrain(rules) {
  const { now, random, skills, guard, standing, teamOf, over, tell } = rules;
  const between = ([a, b]) => a + (b - a) * random();
  const statOf = (c, id) => levelForXp(c[id + 'Xp'] || 0, id);

  /** A champion comes out on the sand. */
  function wake(match, c) {
    const item = rules.itemOf(c);
    const way = weaponWay(item);
    c.mind = {
      item, arm: way, ranged: item.kind === 'ranged', range: way.reach - (way.hits ? BLADE_SHORT : BOW_SHORT), guardAt: null, guardTill: 0, guardLate: false, pace: RUN * agilitySpeed(statOf(c, 'agility')) * c.skill.foot,
      foe: null, foeAt: 0, seen: null, way: null, wayTo: null, wayAt: -Infinity, side: random() < 0.5 ? 1 : -1, sideAt: 0,
      // Nobody is off the mark the very moment the gates open, and no two together.
      strikeAt: match.startsAt + c.skill.react * (0.6 + random()), castAt: match.startsAt + between(c.skill.rest) * 0.6, thinkAt: match.startsAt, rollAt: null, rolledAt: -Infinity,
      combo: 0, swings: 0, casts: 0, state: 'idle', since: match.startsAt, span: 0, flight: null, vx: 0, vz: 0, hp: c.hp, hurtAt: -Infinity, woundedAt: -Infinity,
      pet: null, hushAt: 0, glow: new Map(), nerve: random(), shrine: null,
      fury: ARENA_FURY.start, mana: 50 + spiritMana(statOf(c, 'spirit')), breath: 100 + staminaPool(statOf(c, 'stamina')),
    };
    c.mind.most = { mana: c.mind.mana, breath: c.mind.breath };
    pose(match, c, now());
  }

  /* ------------------------------------------------ what they look like ------------------------------------------------ */

  const enter = (m, state, t, ms = 0) => { m.state = state; m.since = t; m.span = ms; };
  /** The pose every screen draws them by, in a hunter's own words (src/net/hunterAct.js). */
  function pose(match, c, t) {
    const m = c.mind;
    const into = Math.max(0, (t - m.since) / 1000);
    const act = { s: m.state, t: m.state === 'idle' ? 0 : r2(Math.min(60, into)), d: r2(m.span / 1000), c: m.combo, hk: c.held };
    if (t - m.hurtAt < 250) act.h = r2(0.25 - (t - m.hurtAt) / 1000);
    if (m.state === 'roll' && into < 0.38) act.i = r2(0.38 - into);
    if (skills.has(match, c.id, 'slow')) act.ch = 1;
    c.block = guard.up(match, c.id);
    if (c.block) act.sh = 1;
    if (m.flight?.lift) act.lp = [m.flight.lands ? 1 : 0, r2(Math.max(0, (m.flight.until - t) / 1000))];
    const glow = {};
    for (const [k, until] of m.glow) if (until > t) glow[k] = Math.max(0.1, Math.round((until - t) / 100) / 10); else m.glow.delete(k);
    const left = (kind) => { const e = skills.has(match, c.id, kind); return e ? Math.max(0.1, Math.round((e.until - t) / 100) / 10) : 0; };
    if (left('hide')) glow.st = left('hide');
    if (left('dance')) glow.sd = left('dance');
    const iron = skills.has(match, c.id, 'iron');
    if (iron) glow.ih = iron.n; else delete glow.ir;
    if (Object.keys(glow).length) act.bf = glow;
    const p = m.pet;
    if (p && m.state !== 'dead') act.pe = [p.kind, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.speed), r2(p.jaw), p.leap ? 1 : 0, p.bites, p.pounces, r2(p.stride)];
    c.act = act;
    c.anim = { attack: 1, roll: 2, dead: 3, stagger: 4 }[m.state] || 0;
    c.combo = m.combo;
    c.attack_u = m.state === 'attack' && m.span ? r2(clamp((into * 1000) / m.span, 0, 1)) : 0;
    c.move = m.state === 'idle' ? r2(clamp(Math.hypot(m.vx, m.vz) / RUN, 0, 1)) : 0;
    rules.dirty(c);
  }

  /* ------------------------------------------------ what they see ------------------------------------------------ */

  /** The ground under them: a coliseum's flat sand, or the vale's rise and fall (src/data/battlefield.js). */
  const floor = (match, c) => arenaGround(match.arena, c.x, c.z);
  /** Whoever they might fight. In a coliseum that is everybody; in the vale, whoever is near enough to be worth leaving their post for. */
  const others = (match, c) => {
    const all = standing(match, 1 - teamOf(match, c.id)).filter((f) => !skills.hiddenFrom(match, f, c));
    return match.field ? rules.foesFor(match, c, all) : all;
  };
  /** Whether two can see each other. Asked many times over in one moment, so it is worked out once in each. */
  function sees(match, a, b) {
    if (match.sightAt !== now()) {
      match.sightAt = now();
      match.sight = new Map();
    }
    const key = a.id && b.id ? (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`) : null;
    const known = key && match.sight.get(key);
    if (known !== undefined && known !== null) return known;
    const clear = arenaSight(match.arena, a.x, a.z, b.x, b.z);
    if (key) match.sight.set(key, clear);
    return clear;
  }
  /** Whom to fight: whoever is near, in sight and hurt, and as a rule the one they are fighting already. */
  function pickFoe(match, c, foes) {
    const m = c.mind;
    let best = null;
    let least = Infinity;
    for (const f of foes) {
      // Somebody raising their colours is stopped before anybody else is fought.
      const worth = far(f, c) + (f.hp / (f.maxHp || 20)) * 5 + (sees(match, c, f) ? 0 : 5) - (f.id === m.foe ? 3 : 0) - (f.pvpRaising ? 9 : 0);
      if (worth < least) { least = worth; best = f; }
    }
    m.foe = best?.id || null;
    return best;
  }

  /** Word of a skill on its way (server/pvpSkills.js): whoever sees it coming rolls out from under it, if they are quick. */
  function heard(match, by, a, targets, at) {
    if (drilling(match)) return;
    const t = now();
    for (const c of standing(match, 1 - teamOf(match, by.id))) {
      const m = c.mind;
      if (!m || random() > c.skill.evade) continue;
      let lands = null;
      if (a.on === 'shot' && targets.includes(c)) lands = RELEASE_MS + (far(c, by) / a.speed) * 1000;
      else if (a.on === 'spot' && (targets.includes(c) || (at && Math.hypot(at.x - c.x, at.z - c.z) < a.radius + 1))) lands = a.lands;
      else if (a.move === 'leap' && far(c, by) < 9) lands = a.lands;
      // Rolled into, not away from: World 1 lets a blow through a roll for its first three tenths of a second.
      if (lands !== null && lands - 170 >= c.skill.react * 0.6) m.rollAt = t + lands - 170;
    }
  }

  /**
   * A blade or a shot on its way to one of them, `ms` from landing: a finisher they may see coming in time, a lighter
   * blow only by good guess. They hold their guard up to it, at the last moment if they are good, or roll.
   */
  function swung(match, by, target, ms, finish) {
    if (drilling(match)) return;
    const c = target;
    const m = c.mind;
    // In the middle of a swing of their own there is still time to be ready for a finisher, but not for anything quicker.
    if (!m || m.flight || guard.up(match, c.id) || !(m.state === 'idle' || (m.state === 'attack' && finish))) return;
    const t = now();
    const sees = c.skill.react * 0.7;
    // Nobody is told of a lighter blow before it lands, however slow the weapon or far off the archer, and a guard held up to
    // every one of them would only slow their step. Now and then they are ready for one all the same.
    if ((!finish || ms < sees) && random() > 0.22) return;
    const chance = random();
    const mine = guard.sheet(match, c.id);
    if (chance < c.skill.guard && !mine.brokenTill && mine.meter >= WORN) {
      const late = random() < c.skill.parry && ms - 130 >= sees * 0.8;
      m.guardLate = late;
      m.guardAt = t + (late ? ms - 130 : Math.min(ms * 0.4, sees));
      m.guardTill = t + ms + 180 + random() * (late ? 120 : 1100);
    } else if (finish && chance < c.skill.guard + c.skill.evade * 0.4) m.rollAt = t + Math.max(sees, ms - 190);
  }
  /** Theirs has landed. */
  const struck = (c) => { if (c.mind) c.mind.fury = Math.min(100, c.mind.fury + ARENA_FURY.blow); };
  /** Driven back so many metres by a blow. */
  function shove(c, way, metres) {
    const m = c.mind;
    if (!m || m.flight) return;
    m.flight = { x: way.x, z: way.z, speed: metres / 0.2, from: now(), until: now() + 200, shoved: true };
  }
  /** Their guard up or down, as they mean it to be. Returns whether it is up. */
  function mindGuard(match, c, foe, d, t) {
    const m = c.mind;
    if (m.guardAt !== null && t >= m.guardAt) {
      m.guardAt = null;
      if (foe && (m.state === 'idle' || m.state === 'attack')) {
        c.yaw = facing(c, foe);
        guard.raise(match, c, c.yaw, !m.guardLate);
      }
    }
    if (!guard.up(match, c.id)) return false;
    if (m.state === 'attack') enter(m, 'idle', t);
    // Down again when the danger is past, when it is nearly worn through, or to make use of an opening.
    if (t >= m.guardTill || !foe || d > 8 || guard.sheet(match, c.id).meter < WORN || skills.has(match, c.id, 'edge')) {
      guard.lower(match, c.id);
      m.guardTill = 0;
      if (skills.has(match, c.id, 'edge')) m.strikeAt = Math.min(m.strikeAt, t + 60);
      return false;
    }
    return true;
  }

  /* ------------------------------------------------ getting about ------------------------------------------------ */

  /** The way there round whatever stands between, as a direction to run in now: [x, z, metres to go]. */
  function toward(match, c, x, z, t) {
    const m = c.mind;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 0.05) return [0, 0, 0];
    if (clearWalk(match.arena, c.x, c.z, x, z, 0.4)) { m.way = null; return [(x - c.x) / d, (z - c.z) / d, d]; }
    if (!m.way?.length || Math.hypot(m.wayTo.x - x, m.wayTo.z - z) > 1.6 || t - m.wayAt > 900) {
      m.way = findWay(match.arena, c.x, c.z, x, z);
      m.wayTo = { x, z };
      m.wayAt = t;
    }
    while (m.way.length > 1 && Math.hypot(m.way[0].x - c.x, m.way[0].z - c.z) < 0.5) m.way.shift();
    const next = m.way[0];
    const n = Math.hypot(next.x - c.x, next.z - c.z) || 1;
    return [(next.x - c.x) / n, (next.z - c.z) / n, d];
  }

  /** The best of the open ground around to fall back to: far from the foes, and not into a corner. */
  function openGround(match, c, foes) {
    let best = null;
    let most = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const x = c.x + Math.sin(a) * 4;
      const z = c.z + Math.cos(a) * 4;
      if (!clearWalk(match.arena, c.x, c.z, x, z, 0.5)) continue;
      const rim = match.field ? 4 : ARENA_RADIUS - Math.hypot(x - ARENA_CENTRE.x, z - ARENA_CENTRE.z);
      const worth = Math.min(...foes.map((f) => Math.hypot(f.x - x, f.z - z))) + Math.min(4, rim) * 0.7;
      if (worth > most) { most = worth; best = { x, z }; }
    }
    return best;
  }

  /** Ground that is hurting them now, if any. */
  const underfoot = (match, c) => match.zones.find((z) => z.a.hit > 0 && teamOf(match, z.by) !== teamOf(match, c.id) && Math.hypot(z.x - c.x, z.z - c.z) < z.a.radius + BODY + 0.3);

  /** The shrine that is worth running for now, or null. One of a team goes: the nearest. */
  function shrineFor(match, c, foe, t) {
    const s = match.shrine;
    const m = c.mind;
    if (!s?.power || (s.state !== 'wake' && s.state !== 'lit')) { m.shrine = null; return null; }
    if (m.shrine !== s.until && s.state === 'wake') { m.shrine = s.until; m.nerve = random(); }
    if (m.nerve > c.skill.shrine) return null;
    const o = match.arena.shrines[s.side];
    const at = { x: ARENA_CENTRE.x + o.x, z: ARENA_CENTRE.z + o.z };
    const mine = far(c, at);
    if (standing(match, teamOf(match, c.id)).some((p) => p !== c && p.mind && far(p, at) < mine)) return null;
    // Nobody waits about at a cold one, or walks past an opponent at their throat to get to it.
    if (s.state === 'wake' && s.until - t > (mine / m.pace) * 1000 + 700) return null;
    if (foe && far(foe, c) < 3.4 && mine > 5) return null;
    if (s.power === 'mend' && c.hp > c.maxHp * 0.9) return null;
    return mine < 16 ? at : null;
  }

  /** A burst of movement that nothing else interrupts: a roll or a flight. */
  function burst(match, c, t, dt) {
    const f = c.mind.flight;
    const u = clamp((t - f.from) / (f.until - f.from), 0, 1);
    const v = f.roll ? ROLL.speed * (1 - u * 0.55) : f.shoved ? f.speed * 2 * (1 - u) : f.speed;
    const from = { x: c.x, z: c.z };
    c.x += f.x * v * dt;
    c.z += f.z * v * dt;
    arenaResolve(match.arena, c, 0.4);
    // No blow, roll or leap carries anybody into the other company's camp.
    if (rules.barred?.(match, c)) Object.assign(c, from);
    c.y = floor(match, c) + (f.lift ? Math.sin(u * Math.PI) * f.lift : 0);
    if (t >= f.until) {
      c.y = floor(match, c);
      c.mind.flight = null;
      c.mind.vx = f.shoved ? 0 : f.x * 2;
      c.mind.vz = f.shoved ? 0 : f.z * 2;
      if (c.mind.state === 'roll') enter(c.mind, 'idle', t);
    }
  }

  function roll(match, c, t, x, z) {
    const m = c.mind;
    if (t - m.rolledAt < ROLL.gap || m.breath < 18 || m.flight) return false;
    if (!rules.attempt(() => rules.roll(c))) return false;
    const d = Math.hypot(x, z) || 1;
    m.rolledAt = t;
    m.breath -= 18;
    m.flight = { roll: true, x: x / d, z: z / d, from: t, until: t + ROLL.ms };
    c.yaw = Math.atan2(x, z);
    enter(m, 'roll', t, ROLL.ms);
    return true;
  }

  /* ------------------------------------------------ skills ------------------------------------------------ */

  const purse = { fury: 'fury', mana: 'mana', stamina: 'breath' };
  /** How much a skill would do for them just now; nothing at all below a half. */
  function worth(match, c, a, foe, foes, d, t) {
    const m = c.mind;
    const hurt = 1 - c.hp / (c.maxHp || 20);
    const on = (id, kind) => !!skills.has(match, id, kind);
    const seen = foe && sees(match, c, foe);
    const s = a.self || {};
    let n = 0;
    const blow = (f, hit = a.hit) => {
      let k = hit + (a.burn?.[0] || 0) * 0.7 + (a.poison?.[0] || 0) * 0.7;
      if (a.low && f.hp < (f.maxHp || 20) * a.low[0]) k *= a.low[1];
      if (a.back && (on(c.id, 'hide') || on(c.id, 'dance') || isBehind(f.x, f.z, f.yaw, c.x, c.z))) k *= a.back;
      // A hold only counts on somebody it can still take hold of.
      if (a.stun && !on(f.id, 'stun') && !skills.steady(match, f.id)) k += a.stun;
      if (a.slow && !on(f.id, 'slow')) k += 0.35;
      if (a.mark && !on(f.id, 'mark')) k += 0.7;
      return k;
    };
    switch (a.on) {
      case 'front':
        n = foes.filter((f) => far(f, c) <= a.reach + BODY * 0.4 && inFront(a, c.x, c.z, facing(c, foe || f), f.x, f.z) && sees(match, c, f)).reduce((k, f) => k + blow(f), 0);
        break;
      case 'around': {
        if (a.move === 'back') return foe && d < 3.4 && m.ranged ? 2.2 : 0;
        if (a.move === 'blink') return foe && m.ranged && d < 3.6 ? 2.2 + hurt : 0;
        const reach = a.move === 'leap' ? (FLIGHTS[a.id][0] / 1000) * LEAP : 0;
        const from = reach && foe && seen && d <= reach + a.radius * 0.5 ? foe : c;
        n = foes.filter((f) => far(f, from) <= a.radius + BODY * 0.5 && (from !== c || sees(match, c, f))).reduce((k, f) => k + blow(f), 0);
        if (from !== c && n && d > 3) n += 0.9;
        break;
      }
      case 'shot':
        if (foe && seen && d <= a.range) n = blow(foe) * (d > a.range * 0.8 ? 0.8 : 1);
        break;
      case 'near': {
        const list = foes.filter((f) => far(f, c) <= a.range && sees(match, c, f) && (!a.needs || on(f.id, a.needs))).slice(0, a.count);
        n = list.reduce((k, f, i) => k + blow(f, a.hit * (a.fall ?? 1) ** i), 0);
        break;
      }
      case 'spot':
        // A meteor is walked out from under, unless they are held or slowed, or have nowhere to be but here.
        if (foe && seen && d <= a.range) n = blow(foe) * (on(foe.id, 'stun') ? 1.3 : on(foe.id, 'slow') || foe.move < 0.4 ? 0.95 : 0.55) + (foes.length - 1) * 0.4;
        break;
      case 'zone': {
        const own = a.ahead !== undefined || a.follow;
        const near = foes.filter((f) => far(f, c) <= (own ? (a.ahead || 0) + a.radius * 0.8 : a.range) && sees(match, c, f)).length;
        n = near ? near * a.hit * Math.min(4, (a.dur * 1000) / a.every) * 0.55 + (a.hides && hurt > 0.5 ? 1.6 : 0) + (a.mend ? hurt : 0) : 0;
        break;
      }
      case 'foe':
        if (!foe || d > a.range - 0.5) return 0;
        n = blow(foe);
        if (a.move === 'behind') n += d > 3.5 ? 1.5 : 0.2;
        break;
      default:
    }
    // A guard held up to it is worth waiting out, unless the skill comes from where no guard helps.
    if (foe && n && a.hit && guard.up(match, foe.id) && ['front', 'around', 'near', 'foe', 'shot'].includes(a.on) && a.move !== 'behind') n *= 0.45 + 0.4 * random();
    const pressed = t - m.woundedAt < 1600;
    const close = d <= (m.ranged ? m.range : 4);
    if (s.guard || s.iron) n += pressed && !on(c.id, 'guard') ? 0.7 + hurt * 1.4 : 0;
    if (s.thorns) n += pressed ? 0.8 : 0;
    if (s.might) n += close && !on(c.id, 'might') ? 1.3 : 0;
    if (s.swift) n += close && !m.ranged ? 1.4 : 0;
    if (s.venom) n += close && !on(c.id, 'venom') ? 1.5 : 0;
    if (s.haste) n += !m.ranged && d > 5 ? 1.4 : 0;
    // Out of sight for the last few steps, or to slip away; not to cross the whole sand at a creep.
    if (s.hide) n += d > 4 && d < 8 ? 1.4 : hurt > 0.75 ? 1.1 : 0;
    if (s.dance) n += close ? 2 : 0;
    if (s.mend) {
      const need = a.ally ? Math.max(hurt, neediest(match, c)?.need || 0) : hurt;
      n += need > 0.3 ? need * s.mend * 1.1 : 0;
    }
    if (a.pet && !m.pet) n += 2.4;
    return n;
  }
  /** A teammate near by who is worse hurt than they are. */
  function neediest(match, c) {
    const mine = 1 - c.hp / (c.maxHp || 20);
    return standing(match, teamOf(match, c.id)).filter((p) => p !== c && far(p, c) < 13)
      .map((p) => ({ p, need: 1 - p.hp / (p.maxHp || 20) })).filter((x) => x.need > mine + 0.1).sort((a, b) => b.need - a.need)[0] || null;
  }

  function useSkill(match, c, foe, foes, d, t) {
    const m = c.mind;
    const ready = match.states.get(c.id)?.ready;
    let best = null;
    let most = 0.5;
    for (const a of c.kit) {
      const s = SKILLS[a.id];
      if ((ready?.get(a.id) || 0) > t || m[purse[s.res]] < (s.resource || 0) || (a.calm && t - m.woundedAt < a.calm)) continue;
      const n = worth(match, c, a, foe, foes, d, t) * (1 - (1 - c.skill.poise) * random());
      if (n > most) { most = n; best = a; }
    }
    if (!best) return false;
    const a = best;
    if (foe) c.yaw = a.move === 'blink' ? wayOut(match, c, foe, foes) : facing(c, foe);
    const ally = a.ally ? neediest(match, c)?.p : null;
    m.casts = (m.casts + 1) & 0xffff;
    const from = { x: c.x, z: c.z };
    const ok = rules.attempt(() => rules.cast(c, {
      skill: a.id, yaw: c.yaw, n: m.casts, ...(foe ? { target_id: foe.id } : {}), ...(ally ? { ally_id: ally.id } : {}),
      ...(foe && a.on === 'zone' && a.ahead === undefined ? { at: [foe.x, foe.z] } : {}),
    }));
    if (!ok) { m.castAt = t + 350; return false; }
    m[purse[SKILLS[a.id].res]] -= SKILLS[a.id].resource || 0;
    m.castAt = t + between(c.skill.rest);
    m.strikeAt = Math.max(m.strikeAt, t + 320);
    if (GLOWS[a.id]) m.glow.set(GLOWS[a.id], t + lasts(a) * 1000);
    if (a.pet) m.pet = { kind: 'wolf', x: c.x - Math.sin(c.yaw), y: c.y, z: c.z - Math.cos(c.yaw), yaw: c.yaw, vx: 0, vz: 0, speed: 0, jaw: 0, leap: null, bites: 0, pounces: 0, stride: 0, biteAt: t + 500, pounceAt: t + 1800, until: t + a.pet * 1000 };
    if (over(match)) return true;
    const lift = FLIGHTS[a.id];
    if (a.move === 'leap' && foe) {
      const ms = clamp(((d - 1.1) / LEAP) * 1000, 120, lift[0]);
      m.flight = { x: Math.sin(c.yaw), z: Math.cos(c.yaw), speed: LEAP, from: t, until: t + ms, lift: lift[1], lands: true };
    } else if (a.move === 'back') m.flight = { x: -Math.sin(c.yaw), z: -Math.cos(c.yaw), speed: LEAP, from: t, until: t + lift[0], lift: lift[1], lands: false };
    else if (a.move === 'blink') {
      for (let i = 0; i < 24; i++) {
        const at = { x: c.x + Math.sin(c.yaw) * 0.25, z: c.z + Math.cos(c.yaw) * 0.25 };
        if (arenaBlocked(match.arena, at.x, at.z, 0.4) || rules.barred?.(match, { ...at, pvpTeam: c.pvpTeam })) break;
        c.x = at.x;
        c.z = at.z;
      }
    } else if (a.move === 'behind' && foe) {
      // At their back, or as near to it as there is ground to stand on.
      for (const turn of [Math.PI, Math.PI * 0.7, -Math.PI * 0.7, Math.PI / 2, -Math.PI / 2, 0]) {
        const at = { x: foe.x + Math.sin(foe.yaw + turn) * 1.35, z: foe.z + Math.cos(foe.yaw + turn) * 1.35 };
        if (arenaBlocked(match.arena, at.x, at.z, 0.35)) continue;
        Object.assign(c, at);
        break;
      }
      c.yaw = facing(c, foe);
    }
    if (from.x !== c.x || from.z !== c.z) m.way = null;
    return true;
  }
  /** Where a blink takes them: to the open ground, away from whoever is at their throat. */
  function wayOut(match, c, foe, foes) {
    const at = openGround(match, c, foes);
    return at ? facing(c, at) : facing(foe, c);
  }

  /* ------------------------------------------------ the wolf at their side ------------------------------------------------ */

  /** A companion runs, bites and pounces as a hunter's own does (src/systems/skillcast.js tickWolf); World 1 counts the bite. */
  function runPet(match, c, foe, t, dt) {
    const p = c.mind.pet;
    if (!p) return;
    if (t > p.until || c.pvpDead) { c.mind.pet = null; return; }
    p.jaw = Math.max(0, p.jaw - dt / 0.22);
    if (p.leap) {
      const u = clamp((t - p.leap.from) / 420, 0, 1);
      const k = u * u * (3 - 2 * u);
      const prey = p.leap.foe;
      const d = Math.hypot(prey.x - p.leap.x, prey.z - p.leap.z) || 1;
      const go = Math.max(0, d - 1.3) / d;
      p.x = p.leap.x + (prey.x - p.leap.x) * k * go;
      p.z = p.leap.z + (prey.z - p.leap.z) * k * go;
      p.y = arenaGround(match.arena, p.x, p.z) + Math.sin(u * Math.PI) * Math.min(1, (d * go) / 2.5) * 1.5;
      p.yaw = facing(p, prey);
      p.speed = 6;
      if (u < 1) return;
      p.y = arenaGround(match.arena, p.x, p.z);
      p.leap = null;
      p.vx = p.vz = 0;
      p.pounces++;
      p.jaw = 1;
      p.biteAt = t + 500;
      rules.attempt(() => rules.pet(c, { target_id: prey.id, big: true }));
      return;
    }
    const prey = foe && far(foe, c) < 13 ? foe : null;
    const at = prey || { x: c.x + Math.cos(c.yaw) * 1.05 - Math.sin(c.yaw) * 0.9, z: c.z - Math.sin(c.yaw) * 1.05 - Math.cos(c.yaw) * 0.9 };
    const d = far(p, at);
    const room = Math.max(0, d - (prey ? 1.13 : 0.22));
    const v = Math.min(prey ? 9 : 7.5, room * 6);
    const ease = 1 - Math.exp(-10 * dt);
    p.vx += ((d > 0.01 ? ((at.x - p.x) / d) * v : 0) - p.vx) * ease;
    p.vz += ((d > 0.01 ? ((at.z - p.z) / d) * v : 0) - p.vz) * ease;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    arenaResolve(match.arena, p, 0.35);
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > 0.4 || prey) p.yaw += turnTo(p.yaw, prey ? facing(p, prey) : Math.atan2(p.vx, p.vz)) * (1 - Math.exp(-14 * dt));
    p.stride = (p.stride + (5.5 + Math.min(1.6, p.speed / 6) * 6) * dt) % TAU;
    if (!prey) return;
    if (d < 1.85 && t >= p.biteAt) {
      p.biteAt = t + 700;
      p.bites++;
      p.jaw = 1;
      rules.attempt(() => rules.pet(c, { target_id: prey.id }));
    } else if (d > 2.6 && d < 7 && t >= p.pounceAt && sees(match, p, prey)) {
      p.pounceAt = t + 7000;
      p.leap = { from: t, x: p.x, z: p.z, foe: prey };
    }
  }

  /* ------------------------------------------------ a moment of the fight ------------------------------------------------ */

  function tick(match, c, t, dt) {
    const m = c.mind;
    if (!m) return;
    if (c.hp < m.hp) {
      m.hurtAt = m.woundedAt = t;
      m.fury = Math.min(100, m.fury + ARENA_FURY.hurt);
      // Struck by somebody close: now and then they roll clear, or past them.
      if (!m.flight && !drilling(match) && random() < c.skill.evade * 0.22) m.rollAt ??= t + c.skill.react * 0.5;
    }
    m.hp = c.hp;
    if (c.pvpDead) {
      if (m.state !== 'dead') {
        Object.assign(m, { flight: null, pet: null, vx: 0, vz: 0 });
        c.y = floor(match, c);
        enter(m, 'dead', t);
      }
      pose(match, c, t);
      return;
    }
    // Up again at a hearthfire (server/pvpField.js): on their feet, with nothing in mind but their orders.
    if (m.state === 'dead') {
      Object.assign(m, { foe: null, seen: null, way: null, rollAt: null, strikeAt: t + c.skill.react, castAt: t + between(c.skill.rest) * 0.5 });
      enter(m, 'idle', t);
    }
    if (over(match) || t < match.startsAt) {
      m.vx = m.vz = 0;
      m.flight = null;
      c.y = floor(match, c);
      if (m.state !== 'idle') enter(m, 'idle', t);
      pose(match, c, t);
      return;
    }
    m.mana = Math.min(m.most.mana, m.mana + ARENA_SPIRIT_PER_S * dt);
    m.breath = Math.min(m.most.breath, m.breath + BREATH_PER_S * dt);
    m.fury = Math.min(100, m.fury + 1.2 * dt);

    const foes = others(match, c);
    let foe = foes.find((f) => f.id === m.foe) || null;
    if (!foe || t >= m.foeAt) {
      foe = pickFoe(match, c, foes);
      m.foeAt = t + 450;
    }
    if (foe) m.seen = { x: foe.x, z: foe.z };
    runPet(match, c, foe, t, dt);

    if (skills.has(match, c.id, 'stun')) {
      if (m.state !== 'stagger') enter(m, 'stagger', t, Math.max(100, skills.has(match, c.id, 'stun').until - t));
      m.vx = m.vz = 0;
      if (!m.flight?.lift) m.flight = null;
      else burst(match, c, t, dt);
      m.rollAt = null;
      m.guardAt = null;
      m.guardTill = 0;
      pose(match, c, t);
      return;
    }
    if (m.state === 'stagger') enter(m, 'idle', t);
    if (m.state === 'attack' && t - m.since >= m.span) enter(m, 'idle', t);
    if (m.flight) {
      burst(match, c, t, dt);
      pose(match, c, t);
      return;
    }

    // Raising their colours: they stand at the standard until it is done, or until somebody stops them.
    if (c.pvpRaising) {
      m.vx = m.vz = 0;
      m.rollAt = null;
      if (m.state !== 'idle') enter(m, 'idle', t);
      pose(match, c, t);
      return;
    }
    const d = foe ? far(foe, c) : Infinity;
    if (m.rollAt !== null && t >= m.rollAt) {
      const late = t - m.rollAt > 160;
      m.rollAt = null;
      if (!late) {
        // To the side, and a little away from them for an archer or toward them for a blade.
        const a = foe ? facing(c, foe) : c.yaw;
        const lean = m.ranged ? 2.1 : 1.2;
        const ways = [a + lean * m.side, a - lean * m.side, a + Math.PI].filter((w) => clearWalk(match.arena, c.x, c.z, c.x + Math.sin(w) * 2.6, c.z + Math.cos(w) * 2.6, 0.4));
        const w = ways[0] ?? a;
        if (roll(match, c, t, Math.sin(w), Math.cos(w))) { pose(match, c, t); return; }
      }
    }

    const seen = foe && sees(match, c, foe);
    if (drilling(match)) {
      drill(match, c, foe, d, seen, t, dt);
      pose(match, c, t);
      return;
    }
    if (mindGuard(match, c, foe, d, t)) {
      walk(match, c, foe, foes, seen, t, dt);
      if (foe) c.yaw = facing(c, foe);
      pose(match, c, t);
      return;
    }
    // Set on guarding against what is coming, they do not swing or cast over it.
    const set = m.guardAt !== null || t < m.guardTill;
    if (!set && t >= m.castAt && useSkill(match, c, foe, foes, d, t)) {
      if (over(match) || c.pvpDead || m.flight) { pose(match, c, t); return; }
    }
    if (!set && foe && seen && t >= m.strikeAt && m.state === 'idle' && far(foe, c) <= m.range && !hush(match, c, t)) strike(match, c, foe, t);
    walk(match, c, foe, foes, seen, t, dt);
    pose(match, c, t);
  }
  /** Out of sight and at their opponent's side, a rogue holds the plain blow a moment for the skill that is worth hiding for. */
  function hush(match, c, t) {
    const m = c.mind;
    if (!skills.has(match, c.id, 'hide') || !c.kit.some((a) => a.back > 1.4 && (match.states.get(c.id)?.ready?.get(a.id) || 0) <= t && m.breath >= (SKILLS[a.id].resource || 0))) { m.hushAt = 0; return false; }
    m.hushAt ||= t;
    if (t - m.hushAt > 1000) return false;
    m.castAt = Math.min(m.castAt, t);
    return true;
  }

  /* ------------------------------------------------ a lesson ------------------------------------------------ */

  /** Whether they are giving a lesson (server/pvpLessons.js) rather than fighting: no guard, no evading, no skills. */
  const drilling = (match) => !!match.lesson && (match.lesson.on.drill !== 'bout' || match.lesson.state !== 'on' || now() < match.lesson.restTill);
  /** What is the lesson's: they stand and are struck, or come close and strike, at a beat a beginner can follow. */
  function drill(match, c, foe, d, seen, t, dt) {
    const m = c.mind;
    const { on, state, restTill } = match.lesson;
    m.rollAt = m.guardAt = null;
    if (guard.up(match, c.id)) guard.lower(match, c.id);
    const strikes = foe && state === 'on' && (on.drill === 'blows' || on.drill === 'finishers');
    if (!strikes || t < restTill) {
      m.strikeAt = Math.max(m.strikeAt, t + 500);
      // Out of the way of a hunter who wants room for a bow, but never so far that they have to be looked for.
      const [x, z] = foe && (d > 11 || !seen) ? toward(match, c, foe.x, foe.z, t) : [0, 0];
      go(match, c, foe, d, x, z, 0.8, dt);
      return;
    }
    const near = seen && d <= m.range;
    if (near && t >= m.strikeAt && m.state === 'idle') {
      if (on.drill === 'finishers') rules.prime(match, c);
      strike(match, c, foe, t);
      m.strikeAt = t + (on.drill === 'finishers' ? 2600 : gapOf(m.arm, match.chains.get(c.id)?.step || 0) * 1.45);
    }
    const [x, z] = d > m.range - 0.6 || !seen ? toward(match, c, foe.x, foe.z, t) : [0, 0];
    go(match, c, foe, d, x, z, 0.85, dt);
  }

  function strike(match, c, foe, t) {
    const m = c.mind;
    c.yaw = facing(c, foe);
    const hurry = 1 - skills.share(match, c.id, 'swift', 'rush');
    const told = rules.attempt(() => rules.attack(c, foe.id));
    if (!told) { m.strikeAt = t + 200; return; }
    m.strikeAt = t + gapOf(m.arm, told.step) * hurry * c.skill.beat * (1 + random() * 0.18) + 10;
    m.combo = m.ranged ? (m.combo + 1) % 3 : told.step;
    m.swings = (m.swings + 1) & 0xffff;
    const ms = m.ranged ? clamp((m.item.dur || 0.45) * 1000 * hurry, 260, 700) : told.lands / CONTACT[told.step];
    enter(m, 'attack', t, ms);
    tell(match, 'swing', { caster_id: c.id, combo: m.combo, dur: r2(ms / 1000), held: c.held, yaw: c.yaw, n: m.swings });
  }

  function walk(match, c, foe, foes, seen, t, dt) {
    const m = c.mind;
    if (t >= m.sideAt) {
      m.sideAt = t + 900 + random() * 1700;
      if (random() < 0.45) m.side = -m.side;
    }
    const d = foe ? far(foe, c) : Infinity;
    const ground = c.skill.evade > 0.2 && underfoot(match, c);
    const shrine = shrineFor(match, c, foe, t);
    let x = 0;
    let z = 0;
    let share = 1;
    if (ground) {
      const out = Math.hypot(c.x - ground.x, c.z - ground.z) || 1;
      [x, z] = [(c.x - ground.x) / out, (c.z - ground.z) / out];
      if (!clearWalk(match.arena, c.x, c.z, c.x + x * 1.5, c.z + z * 1.5, 0.4)) [x, z] = [-z * m.side, x * m.side];
    } else if (shrine) {
      const [sx, sz, left] = toward(match, c, shrine.x, shrine.z, t);
      if (left > SHRINE_REACH * 0.5) [x, z] = [sx, sz];
    } else if (!foe && match.field) {
      // Nobody to fight: to the works they were sent to, and their company's colours up on its standard if they are not.
      const g = rules.goal(match, c, t);
      if (g) {
        const [sx, sz, left] = toward(match, c, g.x, g.z, t);
        if (left > g.near) [x, z] = [sx, sz];
        else if (g.raise && Math.hypot(m.vx, m.vz) < 1.5) rules.attempt(() => rules.raise(c, g.raise));
      }
    } else if (!foe) {
      // Nobody to be seen: on to where they last were, and then round the middle, where both shrines can be watched.
      const at = m.seen && Math.hypot(m.seen.x - c.x, m.seen.z - c.z) > 1.5 ? m.seen : null;
      if (!at) m.seen = null;
      const a = Math.atan2(c.x - ARENA_CENTRE.x, c.z - ARENA_CENTRE.z) + 0.5 * m.side;
      const [sx, sz] = toward(match, c, at ? at.x : ARENA_CENTRE.x + Math.sin(a) * 9, at ? at.z : ARENA_CENTRE.z + Math.cos(a) * 9, t);
      [x, z] = [sx, sz];
      share = at ? 1 : 0.7;
    } else if (m.ranged) {
      const near = Math.min(...foes.map((f) => far(f, c)));
      if (!seen || d > m.range - 0.8) [x, z] = toward(match, c, foe.x, foe.z, t);
      else if (near < 5.5 && c.skill.evade > 0.2) {
        const at = openGround(match, c, foes);
        if (at) [x, z] = toward(match, c, at.x, at.z, t);
      } else {
        // Never quite still: a step to this side and to that, and in or out to the distance they like.
        const a = facing(foe, c);
        const out = clamp((Math.min(8.2, m.range - 2) - d) * 0.35, -0.7, 0.7);
        x = Math.cos(a) * m.side + Math.sin(a) * out;
        z = -Math.sin(a) * m.side + Math.cos(a) * out;
        share = 0.62;
        if (!clearWalk(match.arena, c.x, c.z, c.x + x * 1.2, c.z + z * 1.2, 0.45)) { m.side = -m.side; x = z = 0; }
      }
    } else if (d > m.range - 0.7 || !seen) [x, z] = toward(match, c, foe.x, foe.z, t);
    else {
      const a = facing(foe, c);
      // A long weapon is best used from where a short one does not reach.
      const out = d < 1.2 ? 0.9 : m.arm.reach > 5.2 && d < 2.6 ? 0.5 : 0;
      x = Math.cos(a) * m.side + Math.sin(a) * out;
      z = -Math.sin(a) * m.side + Math.cos(a) * out;
      share = 0.34;
    }
    go(match, c, foe, d, x, z, share, dt);
  }
  /** A moment's step in a direction, at a share of their pace, as a hunter's own feet would take it. */
  function go(match, c, foe, d, x, z, share, dt) {
    const m = c.mind;
    // Nobody stands in anybody.
    for (const p of [...standing(match, 0), ...standing(match, 1)]) {
      const k = far(p, c);
      if (p === c || k > 0.95) continue;
      x += ((c.x - p.x) / (k || 1)) * 1.3;
      z += ((c.z - p.z) / (k || 1)) * 1.3;
    }
    const n = Math.hypot(x, z);
    const rush = Math.min(1.75, (1 + skills.share(match, c.id, 'rush')) * (skills.has(match, c.id, 'haste') ? 1.5 : 1));
    let v = n > 0.01 ? m.pace * share * rush : 0;
    if (skills.has(match, c.id, 'hide')) v *= 0.7;
    if (skills.has(match, c.id, 'slow')) v *= SLOWED;
    if (guard.up(match, c.id)) v *= GUARD.pace;
    if (m.state === 'attack') v = Math.min(v, m.ranged ? SWINGING : d > 1.8 ? 2.6 : SWINGING);
    const ease = 1 - Math.exp(-(v ? 13 : 12) * dt);
    m.vx += ((n > 0.01 ? (x / n) * v : 0) - m.vx) * ease;
    m.vz += ((n > 0.01 ? (z / n) * v : 0) - m.vz) * ease;
    const from = { x: c.x, z: c.z };
    c.x += m.vx * dt;
    c.z += m.vz * dt;
    arenaResolve(match.arena, c, 0.42);
    // World 1 lets no hunter walk into the other company's camp, so no soldier strays into it in a fight either.
    if (rules.barred?.(match, c)) Object.assign(c, from);
    if (match.field) c.y = floor(match, c);
    // They look where they run, and at their opponent when they strike or only shift their feet.
    const pace = Math.hypot(m.vx, m.vz);
    const look = m.state === 'attack' || pace < 2.4 ? (foe && !skills.hiddenFrom(match, foe, c) ? facing(c, foe) : null) : Math.atan2(m.vx, m.vz);
    if (look !== null) c.yaw += turnTo(c.yaw, look) * (1 - Math.exp(-15 * dt));
    c.yaw = ((c.yaw % TAU) + TAU) % TAU;
  }

  return { wake, tick, heard, swung, struck, shove };
}

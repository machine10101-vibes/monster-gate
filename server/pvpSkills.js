import { ProtocolError } from './protocol.js';
import { arenaInside, arenaSight } from '../src/data/arenas.js';
import { hunterLevel } from '../src/data/combatStats.js';
import { levelForXp } from '../src/data/gathering.js';
import { isBehind } from '../src/systems/rogue.js';
import { levelOfSkill, maySkill } from '../src/data/evenFooting.js';
import { GUARD } from '../src/data/arenaBlows.js';
import { AHEAD, BLOW_MOST, BODY, CAST_GAP_MS, PET_BITE, PET_POUNCE, RELEASE_MS, SEEN_WITHIN, STUN_MOST_S, STUN_SAFE_MS, arenaSkill, inFront, needsFoe, strayMeteor } from '../src/data/arenaSkills.js';

/** A press that comes this much early is let through: the screen's clock and World 1's are never quite the same. */
const EARLY_MS = 160;
/** How far a hunter's own step may still carry them once a stun has taken hold, while word of it is on the way. */
const STUN_GRACE_MS = 260;
/** A leap, a blink or a step behind somebody may cut a corner no walk could. */
const FREE_STEP_MS = 1100;
/** Skills that a guard can be held up against: what comes from somebody's hand, and not from the ground or the sky. */
const GUARDED = new Set(['front', 'around', 'near', 'foe', 'shot']);
/** A companion does not leave its hunter's side by more than this. */
const PET_LEASH = 16;
/** How far off a teammate may be to be mended. */
const ALLY_REACH = 14;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TWO_PI = Math.PI * 2;

/** Whether a hunter has a skill to use: their own class's, and learned, or theirs for the learning at their level. */
export function knowsSkill(session, a) {
  if (!a || (a.cls !== session.classId && a.cls !== session.liveVisual?.cls)) return false;
  if (session.skillsLearned?.[a.id]) return true;
  // The saved hunter can lag behind a visit to the trainer; the talents are told with their gear.
  if (a.capstone) return !!session.liveTalents?.includes?.(a.id);
  return hunterLevel((stat) => levelForXp(session[stat + 'Xp'] || 0, stat)) >= a.level;
}

/**
 * Skills in the coliseums. World 1 checks each cast, tells everybody in the match of it the same moment, and settles
 * whom it reaches when it gets there: a shot can be rolled under or left behind a column, a meteor walked out from under.
 *
 * `rules` is what the match itself does (server/pvp.js): land(match, by, target, damage, extra), mend(match, by,
 * target, amount, extra), blow(session, target, times), standing(match, team), teamOf, live, over,
 * judge and tell; heard(match, session, skill, targets, at), if there is one, hears of every cast as it is let through;
 * guard (server/pvpGuard.js); opening, open and parried (server/pvpStrikes.js); and stunned(match, target).
 */
export function createArenaSkills(rules) {
  const { now, land, mend, blow, standing, teamOf, live, over, judge, tell, heard, guard } = rules;

  /* ------------------------------------------------ what a fighter is under ------------------------------------------------ */

  const sheet = (match, id) => {
    let s = match.states.get(id);
    if (!s) match.states.set(id, (s = new Map()));
    return s;
  };
  /** The state a fighter is in now: its entry { until, v, … }, or null. */
  const has = (match, id, kind) => {
    const e = match.states.get(id)?.get(kind);
    return e && e.until > now() ? e : null;
  };
  const share = (match, id, ...kinds) => Math.max(0, ...kinds.map((k) => has(match, id, k)?.v || 0));
  const tellState = (match, id, only = null) => {
    const t = now();
    const on = [];
    for (const [k, e] of sheet(match, id)) if (e.until > t) on.push([k, Math.round(e.until - t), ...(e.n ? [e.n] : [])]);
    tell(match, 'pvp_state', { match_id: match.id, id, on }, only);
  };
  /** Put a fighter under something: the stronger of two stays, and for as long as the longer. */
  const put = (match, id, kind, seconds, more = {}) => {
    const t = now();
    const was = has(match, id, kind);
    const e = { until: t + seconds * 1000, ...more };
    if (was) {
      e.until = Math.max(e.until, was.until);
      if ((was.v || 0) > (e.v || 0)) e.v = was.v;
      if (was.next) e.next = was.next;
    }
    sheet(match, id).set(kind, e);
    tellState(match, id);
  };
  const drop = (match, id, ...kinds) => {
    const s = match.states.get(id);
    if (!s) return;
    let gone = false;
    for (const k of kinds) if (has(match, id, k)) { s.delete(k); gone = true; }
    if (gone) tellState(match, id);
  };
  /** Hold somebody where they are. Not again so soon after the last time, unless it `must` be: a guard has broken. */
  const stun = (match, target, seconds, must = false) => {
    const t = now();
    const s = sheet(match, target.id);
    if ((s.safeUntil || 0) > t && !must) return false;
    const most = Math.min(STUN_MOST_S, seconds);
    s.safeUntil = t + most * 1000 + STUN_SAFE_MS;
    s.heldFrom = t + STUN_GRACE_MS;
    target.move = 0;
    rules.stunned?.(match, target);
    put(match, target.id, 'stun', most);
    return true;
  };
  const hiddenFrom = (match, target, from) => !!(has(match, target.id, 'hide') || has(match, target.id, 'dance')) && far(target, from) > SEEN_WITHIN;

  /* ------------------------------------------------ blows ------------------------------------------------ */

  /**
   * Bites, burns and the like come in drops, often of less than one health. What is too little to count is kept and
   * counts with the next: rounded up each time, a wolf and a little poison were worth three of themselves to the young.
   */
  const dropped = (match, to, kind, amount) => {
    const kept = (sheet(match, to.id).kept ||= {});
    const sum = (kept[kind] || 0) + amount;
    const whole = Math.floor(sum + 1e-6);
    kept[kind] = Math.max(0, sum - whole);
    return whole;
  };
  /** What a blow comes to once everything either of them is under has had its say. `drip`: it is one drop of many, of this kind. */
  const weigh = (match, by, target, damage, drip = '') => {
    if (!(damage > 0)) return 0;
    const iron = has(match, target.id, 'iron');
    if (iron) {
      if (--iron.n <= 0) drop(match, target.id, 'iron');
      else tellState(match, target.id);
      return 1;
    }
    const up = (1 + (by ? share(match, by.id, 'might') : 0)) * (1 + share(match, target.id, 'mark'));
    const through = damage * up * (1 - share(match, target.id, 'guard'));
    return drip ? dropped(match, target, drip, through) : Math.max(1, Math.round(through));
  };
  /**
   * After a blow: whoever took it is hidden no longer, nor is whoever swung a weapon; and what answers a blow answers
   * it. `lasting`: the ground they stand on did it, and nobody's hand.
   */
  const answer = (match, by, target, damage, { weapon = false, lasting = false } = {}) => {
    if (weapon) drop(match, by.id, 'hide');
    if (!damage) return;
    sheet(match, target.id).woundedAt = now();
    drop(match, target.id, 'hide');
    if (lasting || over(match)) return;
    const venom = weapon && has(match, by.id, 'venom');
    if (venom && target.hp > 0) {
      ail(match, by, target, 'poison', [venom.v, venom.lasts]);
      put(match, target.id, 'slow', 1.5);
    }
    const drink = has(match, target.id, 'drink');
    if (drink && target.hp > 0) mend(match, target, target, blow(target, target, drink.v));
    const thorns = has(match, target.id, 'thorns');
    if (thorns && !by.pvpDead) land(match, target.id, by, weigh(match, null, by, blow(target, by, thorns.v)), { thorns: true });
  };
  /** A wound that goes on: so many blows in all, a share of them each second. */
  const ail = (match, by, target, kind, [blows, seconds]) => put(match, target.id, kind, seconds + 0.05, { v: blows / seconds, by: by.id, next: now() + 1000 });

  /** One skill's blow on one opponent, with everything it leaves on them. */
  const strike = (match, session, a, target, times, { unseen = false, lasting = false, from = session } = {}) => {
    if (target.pvpDead || over(match) || !(times || a.stun || a.slow || a.mark)) return 0;
    const t = now();
    const theirs = match.fighters.get(target.id);
    if (target.pvpInvulnUntil > t) {
      theirs.evades++;
      land(match, session.id, target, 0, { skill: a.id, evaded: true });
      if (!lasting) rules.open(match, target);
      return 0;
    }
    const met = GUARDED.has(a.on) && a.hit > 0 && a.move !== 'behind' && !lasting ? guard.meets(match, target, from.x, from.z, Math.min(3, times)) : null;
    if (met?.perfect) {
      theirs.perfects++;
      land(match, session.id, target, 0, { skill: a.id, perfect: true });
      rules.open(match, target);
      if ((a.on === 'front' || a.on === 'around') && far(session, target) < 5.5) rules.parried(match, session);
      return 0;
    }
    let damage = 0;
    if (times > 0) {
      const more = lasting ? 1 : rules.opening(match, session);
      let n = times * more;
      if (a.low && target.hp < (target.maxHp || 20) * a.low[0]) n *= a.low[1];
      if (a.back && (unseen || isBehind(target.x, target.z, target.yaw, session.x, session.z))) n *= a.back;
      const whole = Math.min(Math.ceil((target.maxHp || 20) * BLOW_MOST), blow(session, target, n));
      damage = Math.min(target.hp, Math.ceil((target.maxHp || 20) * BLOW_MOST), weigh(match, session, target, whole * (met ? met.left : 1), a.on === 'zone' ? `${a.id} ${session.id}` : ''));
      if (met) { theirs.guards++; theirs.stopped += Math.max(0, Math.round(whole) - damage); }
      if (damage) land(match, session.id, target, damage, { skill: a.id, ...(met ? { guarded: true } : {}), ...(met?.broke ? { broke: true } : {}), ...(more > 1 ? { edge: true } : {}) });
      if (a.leech && damage) mend(match, session, session, Math.max(1, Math.round(damage * a.leech)));
    }
    // What a guard stops leaves nothing behind, but a guard that breaks leaves its hunter reeling.
    if (met) {
      if (met.broke && target.hp > 0 && !over(match)) stun(match, target, GUARD.stagger, true);
    } else if (target.hp > 0 && !over(match)) {
      if (a.stun) stun(match, target, a.stun);
      if (a.slow) {
        if (a.freeze && has(match, target.id, 'slow')) stun(match, target, a.freeze);
        put(match, target.id, 'slow', a.slow);
      }
      if (a.mark) put(match, target.id, 'mark', a.mark[1], { v: a.mark[0] });
      if (a.burn) ail(match, session, target, 'burn', a.burn);
      if (a.poison) ail(match, session, target, 'poison', a.poison);
    }
    answer(match, session, target, damage, { lasting });
    return damage;
  };

  /** What a skill gives the hunter who casts it, and a teammate who shares in it. */
  const give = (match, by, to, a) => {
    const self = a.self || {};
    for (const [k, v] of Object.entries(self)) {
      if (k === 'mend') mend(match, by, to, blow(by, to, v));
      else if (k === 'hide' || k === 'dance' || k === 'haste') put(match, to.id, k, v);
      else if (k === 'iron') put(match, to.id, k, v[1], { n: v[0] });
      else if (k === 'venom') put(match, to.id, k, v[2], { v: v[0], lasts: v[1] });
      else if (k === 'renew') put(match, to.id, k, v[1] + 0.05, { v: v[0] / v[1], next: now() + 1000 });
      else put(match, to.id, k, v[1], { v: v[0] });
    }
  };

  /* ------------------------------------------------ casting ------------------------------------------------ */

  const foesOf = (match, session) => standing(match, 1 - teamOf(match, session.id));
  /** Nothing tall between them; and in the Long Snow (src/data/battlefield.js), no further off than anyone can see. */
  const sees = (match, from, foe) => (!match.sightMost || Math.hypot(foe.x - from.x, foe.z - from.z) <= match.sightMost) && arenaSight(match.arena, from.x, from.z, foe.x, foe.z);
  /** Opponents a skill could go to from here, nearest first. */
  const inReach = (match, session, a) => foesOf(match, session)
    .filter((f) => far(f, session) <= a.range + BODY && !hiddenFrom(match, f, session) && sees(match, session, f))
    .sort((p, q) => far(p, session) - far(q, session));

  const no = (match, session, skill, message, ready_in = 0) => {
    tell(match, 'pvp_cast_no', { match_id: match.id, skill, message, ready_in: Math.max(0, Math.round(ready_in)) }, session.id);
    return false;
  };
  /** Run something once it is due; at once if that is now. */
  const later = (match, ms, run) => {
    if (ms > 0) match.due.push({ at: now() + ms, run });
    else run();
  };
  const within = (match, session, a, x, z, r) => foesOf(match, session).filter((f) => Math.hypot(f.x - x, f.z - z) <= r + BODY);

  function cast(session, match, msg) {
    if (!match || over(match)) throw new ProtocolError('pvp_state', 'You are not in a match.');
    const t = now();
    const a = arenaSkill(String(msg.skill || ''));
    if (!a || !knowsSkill(session, a)) return no(match, session, String(msg.skill || '').slice(0, 32), 'You have not learned that skill.');
    if (match.even && !maySkill(a, match.even.cap)) return no(match, session, a.id, `On even footing nobody uses skills above level ${match.even.cap}. This one is level ${levelOfSkill(a)}.`);
    if (t < match.startsAt) return no(match, session, a.id, 'Wait for the gates to open.', match.startsAt - t);
    if (session.pvpDead) return no(match, session, a.id, 'You are down.');
    if (has(match, session.id, 'stun')) return no(match, session, a.id, 'You are stunned.');
    const mine = sheet(match, session.id);
    const ready = mine.ready ||= new Map();
    if ((ready.get(a.id) || 0) - EARLY_MS > t) return no(match, session, a.id, 'Not ready.', ready.get(a.id) - t);
    if (a.calm && t - (mine.woundedAt || -Infinity) < a.calm) return no(match, session, a.id, 'Too close to a blow. Break away first.', 0);
    if (t - (mine.castAt || -Infinity) < CAST_GAP_MS - EARLY_MS) return no(match, session, a.id, 'Not ready.', 300);

    if (Number.isFinite(Number(msg.yaw))) session.yaw = ((Number(msg.yaw) % TWO_PI) + TWO_PI) % TWO_PI;
    const foes = foesOf(match, session);
    const aimed = foes.find((f) => f.id === String(msg.target_id || '')) || null;
    let targets = [];
    if (a.on === 'near') {
      const left = inReach(match, session, a).filter((f) => !a.needs || has(match, f.id, a.needs));
      // Lightning goes from one to the next only as far as it jumps.
      while (left.length && targets.length < a.count) {
        const last = targets.at(-1);
        if (last && a.jump) left.sort((p, q) => far(p, last) - far(q, last));
        if (last && a.jump && far(left[0], last) > a.jump) break;
        targets.push(left.shift());
      }
      if (!targets.length) return no(match, session, a.id, a.needs ? 'No poisoned opponent in reach.' : 'No opponent in reach and in sight.');
    } else if (a.on === 'spot') {
      targets = inReach(match, session, a);
      if (aimed && targets.includes(aimed)) targets = [aimed, ...targets.filter((f) => f !== aimed)];
      targets = targets.slice(0, a.count || 1);
    } else if (needsFoe(a)) {
      if (!aimed || hiddenFrom(match, aimed, session) || far(aimed, session) > a.range + 1 + BODY) return no(match, session, a.id, 'No opponent in reach.');
      if (a.move !== 'behind' && !sees(match, session, aimed)) return no(match, session, a.id, 'Something stands in the way.');
      targets = [aimed];
    }
    guard.lower(match, session.id);
    const ally = a.ally && standing(match, teamOf(match, session.id)).find((p) => p.id === String(msg.ally_id || '') && far(p, session) <= ALLY_REACH);
    const at = placeOf(match, session, a, targets[0], msg.at);

    mine.castAt = t;
    ready.set(a.id, t + a.cd * (1 - share(match, session.id, 'rush')));
    match.fighters.get(session.id).casts++;
    session.move = 0;
    if (a.move) session.pvpFreeStepUntil = t + FREE_STEP_MS;
    session.pvpStepReach = a.move === 'blink' ? 7 : a.move === 'behind' ? a.range + 3 : 0;
    // Everybody sees it cast the moment World 1 lets it through; who it reaches is settled when it gets there.
    tell(match, 'pvp_cast', {
      match_id: match.id, id: session.id, skill: a.id, x: session.x, y: session.y, z: session.z, yaw: session.yaw,
      targets: targets.map((f) => f.id), ...(ally ? { ally: ally.id } : {}), ...(at ? { at: [at.x, at.z] } : {}),
      ...(Number.isInteger(msg.n) ? { n: msg.n & 0xffff } : {}), cd: ready.get(a.id) - t,
    });
    heard?.(match, session, a, targets, at);
    if (a.pet) match.pets.set(session.id, { until: t + a.pet * 1000, bites: new Map(), pounceAt: -Infinity });

    const unseen = !!(has(match, session.id, 'hide') || has(match, session.id, 'dance'));
    const hits = a.hit > 0;
    resolve(match, session, a, { targets, at, unseen, yaw: session.yaw, from: { x: session.x, z: session.z } });
    if (hits) drop(match, session.id, 'hide');
    if (a.self) {
      if (!ally) give(match, session, session, a);
      else give(match, session, ally, a);
      if (a.team) for (const p of standing(match, teamOf(match, session.id))) if (p.id !== session.id && far(p, session) <= a.team) give(match, session, p, a);
    }
    if (!over(match)) judge(match);
    return true;
  }

  /** Where a skill comes down: on whoever it is aimed at, or where the hunter says, no farther off than it carries. */
  function placeOf(match, session, a, target, told) {
    if (a.on !== 'zone' && a.on !== 'spot') return null;
    if (a.ahead === 0 || a.follow) return { x: session.x, z: session.z };
    if (target && a.on === 'spot') return { x: target.x, z: target.z };
    const reach = a.ahead || a.range;
    const f = { x: Math.sin(session.yaw), z: Math.cos(session.yaw) };
    let x = Array.isArray(told) ? Number(told[0]) : NaN;
    let z = Array.isArray(told) ? Number(told[1]) : NaN;
    if (!Number.isFinite(x) || !Number.isFinite(z)) { x = session.x + f.x * Math.min(AHEAD, reach); z = session.z + f.z * Math.min(AHEAD, reach); }
    const d = Math.hypot(x - session.x, z - session.z);
    const most = reach + 1.5;
    if (d > most) { x = session.x + ((x - session.x) / d) * most; z = session.z + ((z - session.z) / d) * most; }
    return arenaInside(match.arena, x, z);
  }

  function resolve(match, session, a, { targets, at, unseen, yaw, from }) {
    const each = (foes, times = () => a.hit) => foes.forEach((f, i) => strike(match, session, a, f, times(f, i), { unseen, from: a.on === 'shot' ? from : session }));
    // A blow from their own hand is lost if they fall before it lands; what has left it is not.
    const mine = () => live(session.id) === session && session.pvpMatchId === match.id && !session.pvpDead;
    switch (a.on) {
      case 'front':
        later(match, a.lands, () => mine() && each(foesOf(match, session).filter((f) => inFront(a, session.x, session.z, yaw, f.x, f.z) && sees(match, session, f))));
        break;
      case 'around':
        later(match, a.lands, () => mine() && each(within(match, session, a, session.x, session.z, a.radius).filter((f) => sees(match, session, f))));
        break;
      case 'near':
        each(targets, (_, i) => a.hit * (a.fall ?? 1) ** i);
        if (a.needs) for (const f of targets) drop(match, f.id, a.needs);
        break;
      case 'foe':
        each(targets);
        break;
      case 'shot': {
        const [target] = targets;
        const line = Math.atan2(target.x - from.x, target.z - from.z);
        later(match, RELEASE_MS + (far(target, from) / a.speed) * 1000, () => {
          const foes = foesOf(match, session);
          const clear = (f) => arenaSight(match.arena, from.x, from.z, f.x, f.z);
          if (!target.pvpDead && target.pvpMatchId === match.id) {
            if (clear(target) && far(target, from) <= a.range + 6) each([target]);
            else land(match, session.id, target, 0, { skill: a.id, blocked: true });
          }
          for (const f of foes) {
            if (f === target) continue;
            const off = Math.cos(Math.atan2(f.x - from.x, f.z - from.z) - line);
            const reached = far(f, from) <= a.range + BODY && clear(f);
            if (a.splash && far(f, target) <= a.radius + BODY) each([f], () => a.splash);
            else if (reached && ((a.fan && off >= a.fan) || (a.pierce && off > 0 && Math.sqrt(1 - off * off) * far(f, from) < 0.9))) each([f]);
          }
        });
        break;
      }
      case 'spot': {
        const spots = targets.map((f) => ({ x: f.x, z: f.z }));
        if (!spots.length && !(a.count > 1)) spots.push(at);
        for (let i = spots.length; i < (a.count || 1); i++) spots.push(strayMeteor(i, from.x, from.z, yaw));
        // Nobody is struck twice by the same sky.
        const struck = new Set();
        spots.forEach((s, i) => later(match, a.lands + i * (a.stagger || 0), () => each(foesOf(match, session).filter((f) => {
          if (struck.has(f.id) || Math.hypot(f.x - s.x, f.z - s.z) > a.radius + BODY * 0.5) return false;
          struck.add(f.id);
          return true;
        }))));
        break;
      }
      case 'zone':
        match.zones = match.zones.filter((z) => z.by !== session.id || z.a.id !== a.id);
        match.zones.push({ a, by: session.id, x: at.x, z: at.z, until: now() + a.dur * 1000, next: now() + Math.min(a.every, 450) });
        break;
      default:
    }
  }

  /** A companion's bite, told by its hunter's screen, which moves it; World 1 counts how often and from how far. */
  function pet(session, match, msg) {
    if (!match || over(match) || session.pvpDead) return false;
    const t = now();
    const p = match.pets.get(session.id);
    const target = foesOf(match, session).find((f) => f.id === String(msg.target_id || ''));
    if (!p || p.until < t || !target || far(target, session) > PET_LEASH || hiddenFrom(match, target, session)) return false;
    const heavy = msg.big === true && t - p.pounceAt >= PET_POUNCE.gap;
    if (!heavy && t - (p.bites.get(target.id) ?? -Infinity) < PET_BITE.gap) return false;
    if (heavy) p.pounceAt = t;
    p.bites.set(target.id, t);
    const a = heavy ? PET_POUNCE : PET_BITE;
    if (target.pvpInvulnUntil > t) return false;
    const damage = Math.min(target.hp, weigh(match, session, target, blow(session, target, a.hit), heavy ? '' : `pet ${session.id}`));
    if (!damage) return true;
    land(match, session.id, target, damage, { pet: true });
    if (a.stun && target.hp > 0) stun(match, target, a.stun);
    answer(match, session, target, damage, { lasting: true });
    if (!over(match)) judge(match);
    return true;
  }

  /* ------------------------------------------------ as time passes ------------------------------------------------ */

  function tick(match, t) {
    if (over(match)) return;
    if (match.due.length) {
      const due = match.due.filter((d) => d.at <= t);
      match.due = match.due.filter((d) => d.at > t);
      for (const d of due) if (!over(match)) d.run();
    }
    for (const z of match.zones) {
      if (over(match) || z.next > t || z.until < z.next) continue;
      z.next += z.a.every;
      const by = live(z.by);
      if (!by || by.pvpMatchId !== match.id) continue;
      if (z.a.follow) {
        if (by.pvpDead) { z.until = 0; continue; }
        z.x = by.x;
        z.z = by.z;
      }
      for (const f of within(match, by, z.a, z.x, z.z, z.a.radius)) strike(match, by, z.a, f, z.a.hit, { lasting: true });
      const home = [by, ...(z.a.mend ? standing(match, teamOf(match, by.id)).filter((p) => p !== by) : [])];
      for (const p of home) {
        if (p.pvpDead || Math.hypot(p.x - z.x, p.z - z.z) > z.a.radius + BODY) continue;
        const mended = z.a.mend ? dropped(match, p, `mend ${by.id}`, blow(by, p, z.a.mend)) : 0;
        if (mended) mend(match, by, p, mended);
        // Whoever stands in their own smoke is lost to sight, but for the moment after a blow.
        if (z.a.hides && t - (match.lastHit.get(p.id) || 0) > 1200) put(match, p.id, 'hide', 0.8);
      }
    }
    match.zones = match.zones.filter((z) => z.until > t);
    for (const [id, s] of match.states) {
      for (const [kind, e] of s) {
        if (over(match)) return;
        if (e.next && e.next <= t && e.until >= e.next) {
          e.next += 1000;
          const p = live(id);
          if (p && p.pvpMatchId === match.id && !p.pvpDead) {
            if (kind === 'renew') mend(match, p, p, Math.max(1, Math.round((p.maxHp || 20) * e.v)));
            else {
              const by = live(e.by);
              const damage = by ? Math.min(p.hp, weigh(match, null, p, blow(by, p, e.v), `${kind} ${e.by}`)) : 0;
              if (damage) land(match, e.by, p, damage, { dot: kind });
            }
          }
        }
        if (e.until <= t) s.delete(kind);
      }
    }
    if (!over(match)) judge(match);
  }

  return {
    cast, pet, tick, give, has, share, weigh, answer, hiddenFrom, put, drop, stun, ail,
    /** A new match: nobody is under anything. */
    begin: (match) => Object.assign(match, { states: new Map(), due: [], zones: [], pets: new Map() }),
    /** For a hunter who is back in the match: what everybody in it is under. */
    show: (match, to) => { for (const id of match.players) if (match.states.get(id)?.size) tellState(match, id, to); },
    /** A fighter who has fallen and risen is under nothing they were under before. What they cast is no readier for it. */
    clear: (match, id) => {
      guard.clear(match, id);
      const s = match.states.get(id);
      if (!s?.size) return;
      s.clear();
      tellState(match, id);
    },
    /** Whether a fighter has just been stunned, and cannot be again for a while. */
    steady: (match, id) => (match.states.get(id)?.safeUntil || 0) > now(),
    /** Whether a stun holds a fighter where they are. */
    held: (match, id) => !!has(match, id, 'stun') && now() >= (sheet(match, id).heldFrom || 0),
  };
}

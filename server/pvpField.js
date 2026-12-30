import { ProtocolError } from './protocol.js';
import { makeChampion, measureOf } from './pvpChampions.js';
import { CHAMPIONS, championSkill } from '../src/data/champions.js';
import { arenaBlocked } from '../src/data/arenas.js';
import { goodState, valeGood } from '../src/data/valeGoods.js';
import {
  CAMPS, COMPANIES, FIELD, FIELD_CENTRE, FIELD_MODES, FIELD_OPENS_MS, RISE_WARD_MS, STANDARD_REACH, SURGE, WEATHER, WORKS, YIELD, YIELD_MS,
  campClosed, canRaise, fieldGround, fieldMode, freshWorks, holdings, normalizeFieldRecord, raiseColours, recordFieldDay, riseAt, settleClaims,
  weatherOn,
} from '../src/data/battlefield.js';

/** How long the first to sign up waits for others before the companies' own soldiers make up the numbers. */
const MUSTER_MS = 30_000;
/** The most soldiers World 1 has in the vale at once, in all its battles together. */
const SOLDIERS_MOST = 60;
/** One hunter is not sent in and out of a drill faster than this. */
const DRILL_GAP_MS = 2_000;
/** Every screen in a battle is told how it stands this often, and at once when something changes. */
const STATE_MS = 1_000;
/** The companies' soldiers are given their orders afresh this often. */
const ORDERS_MS = 3_000;
/** A hunter who falls with less than this to the next wave waits for the one after. */
const WAVE_LEAST_MS = 1_500;
/** How far a soldier looks for somebody to fight, and how near a standard counts as standing by it. */
const SOLDIER_SEES = 24;
const QUEUE = (mode) => `field:${mode}`;

/** Who fills a company out: the same ten ways of fighting as the Colosseum's champions, under the company's own names. */
const NAMES = [
  ['Garrick', 'Maud', 'Osric', 'Hilde', 'Tamsin', 'Berold', 'Edda', 'Wulfric', 'Isolde', 'Corwin', 'Brannoch', 'Ysabel', 'Aldous', 'Merewen', 'Thrain'],
  ['Marek', 'Sunniva', 'Calder', 'Brisa', 'Halvard', 'Neria', 'Tobin', 'Maren', 'Eskil', 'Lowri', 'Pell', 'Sorcha', 'Dunstan', 'Runa', 'Kestrel'],
];
const CLASS_ORDER = ['warrior', 'ranger', 'mage', 'paladin', 'rogue'];

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const local = (p) => ({ x: p.x - FIELD_CENTRE.x, z: p.z - FIELD_CENTRE.z });
const world = (p) => ({ x: p.x + FIELD_CENTRE.x, z: p.z + FIELD_CENTRE.z });

/**
 * Glassfall Vale on World 1 (src/data/battlefield.js): two companies, five works, and the gateglass they yield. The
 * fighting itself is the Colosseum's (server/pvp.js), which calls in here for everything a battle has that a coliseum
 * match has not: signing up for one, raising colours, the tally, the fallen rising at their hearthfires, the orders the
 * companies' own soldiers fight by, and what a day in the vale earns.
 *
 * `rules`: world, now, random, champions (Map), live(id), inMatch(match, id), send, tell(match, type, data, only),
 * standing(match, team), over(match), begin(mode, a, b, opts), finish(match, winner, reason), busy(p), fit(p),
 * skills (server/pvpSkills.js).
 */
export function createField(rules) {
  const { world: w, now, random, champions, live, inMatch, send, tell, standing, over, skills } = rules;
  const queues = new Map(Object.keys(FIELD_MODES).map((id) => [id, []]));
  const musterMs = rules.musterMs ?? MUSTER_MS;
  const opensMs = rules.opensMs ?? FIELD_OPENS_MS;

  /* ------------------------------------------------ signing up ------------------------------------------------ */

  const sideOf = (v) => (v === 0 || v === 1 ? v : null);
  /** A party's leader brings the party; anyone else comes alone. */
  function groupFor(mode, leader) {
    const party = w.social.parties.partyOf(leader.id);
    if (!party) return [leader];
    if (party.leader !== leader.id) throw new ProtocolError('pvp_team', 'Your party leader signs the party up.');
    if (party.members.length > mode.size) throw new ProtocolError('pvp_team', `A ${mode.name} takes ${mode.size} a side. Your party has ${party.members.length}.`);
    const members = party.members.map((m) => live(m.id));
    if (members.some((p) => !p || rules.busy(p) || !rules.fit(p))) throw new ProtocolError('pvp_team', 'Every one of your party must be online, on their feet and free to fight.');
    return members;
  }
  const soldiersOut = () => { let n = 0; for (const c of champions.values()) if (c.soldier) n++; return n; };
  /**
   * The vale keeps the Colosseum's rule on who may come and with whom (server/pvp.js): nobody below its opening level,
   * and a muster only among hunters of one tier of levels. A world without that rule has one tier for everybody.
   */
  const tierFor = (group, leader) => (rules.tierFor ? rules.tierFor(group, leader) : 0);
  const tierOf = (p) => (rules.tierOf ? rules.tierOf(p) : 0);
  /** How many wait at a muster, in one tier of it or in all. */
  const waiting = (id, tier = null) => queues.get(id).reduce((n, g) => n + (tier === null || g.tier === tier ? g.ids.length : 0), 0);
  const tellQueue = (id) => {
    const queue = queues.get(id);
    const t = now();
    for (const g of queue) for (const pid of g.ids) {
      const p = live(pid);
      const first = queue.find((x) => x.tier === g.tier);
      if (p) send(p, 'bf_queue', { mode: id, tier: g.tier, status: 'queued', waiting: waiting(id, g.tier), starts_in: Math.max(0, musterMs - (t - first.at)), side: g.side });
    }
  };

  function enqueue(session, msg = {}) {
    const mode = fieldMode(String(msg.mode || 'battle'));
    if (!mode) throw new ProtocolError('pvp_mode', 'Choose a Pitched Battle or a Skirmish.');
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to fight in Glassfall Vale.');
    if (rules.busy(session) || session.pvpQueued || session.pvpProposalId || session.pvpMatchId) throw new ProtocolError('pvp_state', 'You are already signed up or in an activity.');
    if (!rules.fit(session)) throw new ProtocolError('pvp_state', 'Recover before you sign up.');
    const members = groupFor(mode, session);
    if (members.some((p) => p.pvpQueued || p.pvpProposalId || p.pvpMatchId)) throw new ProtocolError('pvp_team', 'One of your party is already signed up or in an activity.');
    rules.notInCup?.(members, session);
    const tier = tierFor(members, session);
    const group = { ids: members.map((p) => p.id), at: now(), side: sideOf(msg.side), tier };
    queues.get(mode.id).push(group);
    for (const p of members) {
      p.pvpQueued = QUEUE(mode.id);
      p.pvpProposalId = null;
    }
    tellQueue(mode.id);
    return true;
  }
  function cancel(session, message = '') {
    let removed = false;
    for (const [id, queue] of queues) {
      const at = queue.findIndex((g) => g.ids.includes(session.id));
      if (at < 0) continue;
      const [group] = queue.splice(at, 1);
      for (const pid of group.ids) {
        const p = live(pid);
        if (!p || p.pvpQueued !== QUEUE(id)) continue;
        p.pvpQueued = null;
        send(p, 'bf_queue', { mode: id, status: 'cancelled', ...(message ? { message } : {}) });
      }
      removed = true;
      if (queue.length) tellQueue(id);
    }
    return removed;
  }

  /** Whoever is still free to come, of a list; the rest lose their place. */
  function prune(id) {
    const queue = queues.get(id);
    for (let i = queue.length - 1; i >= 0; i--) {
      const ok = rules.together(queue[i].ids, id) && queue[i].ids.every((pid) => {
        const p = live(pid);
        return p && p.pvpQueued === QUEUE(id) && !rules.busy(p) && rules.fit(p);
      });
      if (ok) continue;
      const [gone] = queue.splice(i, 1);
      for (const pid of gone.ids) {
        const p = live(pid);
        if (!p || p.pvpQueued !== QUEUE(id)) continue;
        p.pvpQueued = null;
        send(p, 'bf_queue', { mode: id, status: 'cancelled', message: 'Your party or what you were doing changed before the muster.' });
      }
    }
  }
  /** Parties are kept together and sent where they asked to go while there is room; the rest even the numbers. */
  function drawUp(groups, size) {
    const sides = [[], []];
    const ordered = [...groups].sort((a, b) => b.ids.length - a.ids.length);
    for (const g of ordered) {
      const room = (s) => size - sides[s].length >= g.ids.length;
      let side = g.side != null && room(g.side) ? g.side : null;
      if (side == null) side = sides[0].length <= sides[1].length ? (room(0) ? 0 : 1) : (room(1) ? 1 : 0);
      if (!room(side)) continue;
      sides[side].push(...g.ids);
      g.taken = true;
    }
    return sides;
  }
  function muster() {
    const t = now();
    for (const [id, queue] of queues) {
      prune(id);
      if (!queue.length) continue;
      const mode = FIELD_MODES[id];
      // Each tier of levels musters by itself, on its own clock.
      for (const tier of new Set(queue.map((g) => g.tier))) {
        const mine = queue.filter((g) => g.tier === tier);
        if (waiting(id, tier) < mode.size * 2 && t - mine[0].at < musterMs) continue;
        const sides = drawUp(mine, mode.size);
        const need = mode.size * 2 - sides[0].length - sides[1].length;
        if (soldiersOut() + need > SOLDIERS_MOST) {
          // The companies have nobody to spare: the muster waits, and says so once.
          for (const g of mine) { g.taken = false; if (!g.told) { g.told = true; for (const pid of g.ids) { const p = live(pid); if (p) send(p, 'bf_queue', { mode: id, tier, status: 'queued', waiting: waiting(id, tier), starts_in: 0, message: 'The vale is full. You go in with the next muster.' }); } } }
          continue;
        }
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].taken) queue.splice(i, 1);
        open(mode, sides.map((ids) => ids.map(live)), { weather: weatherOn(t), drill: false, difficulty: 'even' });
      }
      if (queue.length) tellQueue(id);
    }
  }

  /** A drill: the hunter, and their party if they lead one, with and against the companies' own. Straight in. */
  function drill(session, msg = {}) {
    const mode = fieldMode(String(msg.mode || 'battle'));
    if (!mode) throw new ProtocolError('pvp_mode', 'Choose a Pitched Battle or a Skirmish.');
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to fight in Glassfall Vale.');
    if (session.pvpProposalId || session.pvpMatchId || session.pvpQueued || rules.busy(session)) throw new ProtocolError('pvp_state', 'Finish what you are doing first.');
    if (!rules.fit(session)) throw new ProtocolError('pvp_state', 'Get back on your feet first.');
    const t = now();
    if (t - (session.pvpDrillAt ?? -DRILL_GAP_MS) < DRILL_GAP_MS) throw new ProtocolError('pvp_practice', 'Wait a moment before the next drill.');
    const group = groupFor(mode, session);
    tierFor(group, session);
    if (group.some((p) => p.pvpQueued || p.pvpProposalId || p.pvpMatchId)) throw new ProtocolError('pvp_team', 'Every one of your party must be free and on no list.');
    if (soldiersOut() + mode.size * 2 - group.length > SOLDIERS_MOST) throw new ProtocolError('pvp_practice', 'The companies have nobody to spare just now. Try again in a minute.');
    session.pvpDrillAt = t;
    const side = sideOf(msg.side) ?? (random() < 0.5 ? 0 : 1);
    const sides = [[], []];
    sides[side] = group;
    return open(mode, sides, { weather: WEATHER[msg.weather] ? msg.weather : 'clear', drill: true, difficulty: championSkill(msg.skill).id });
  }

  /** A company's soldiers: one of every class before a second of any. */
  function soldiers(team, n, measure, difficulty, skip = 0) {
    const names = [...NAMES[team]];
    const out = [];
    for (let i = 0; i < n; i++) {
      const cls = CLASS_ORDER[(i + skip) % CLASS_ORDER.length];
      const kinds = CHAMPIONS.filter((c) => c.cls === cls);
      const base = kinds[(Math.floor((i + skip) / CLASS_ORDER.length) + team) % kinds.length] || CHAMPIONS[i % CHAMPIONS.length];
      const [name] = names.splice(Math.floor(random() * names.length), 1);
      const spec = {
        ...base, name, title: `of ${COMPANIES[team].name}`,
        look: { ...base.look, skin: (base.look.skin + i) % 4, hair: (base.look.hair + i * 2 + team) % 6, tunic: team ? 1 : 2 },
      };
      const c = makeChampion(spec, measure, difficulty);
      c.soldier = true;
      champions.set(c.id, c);
      out.push(c);
    }
    return out;
  }

  function open(mode, sides, { weather, drill: drilled, difficulty }) {
    const hunters = [...sides[0], ...sides[1]];
    const measure = measureOf(hunters);
    const full = sides.map((side, team) => [...side, ...soldiers(team, mode.size - side.length, measure, difficulty, side.length)]);
    return rules.begin(mode.id, full[0], full[1], {
      friendly: true, practice: drilled ? { skill: difficulty, who: null } : null,
      field: { mode, weather, drill: drilled, difficulty },
    });
  }

  /* ------------------------------------------------ the battle ------------------------------------------------ */

  /** What a battle keeps that a coliseum match does not. Called as the match is made (server/pvp.js begin). */
  function start(match, { mode, weather, drill: drilled, difficulty }) {
    const t0 = match.startsAt;
    match.sightMost = WEATHER[weather].sight || 0;
    match.field = {
      mode, weather, drill: drilled, difficulty, works: freshWorks(), score: [0, 0], yieldAt: t0 + YIELD_MS, surgeAt: t0 + SURGE.everyMs, surgeWarned: false,
      waveAt: [t0 + mode.waveMs, t0 + mode.waveMs], raising: new Map(), orders: new Map(), ordersAt: 0, stateAt: 0, behind: [0, 0], surges: [0, 0], deeds: new Map(),
      nearTold: [false, false],
    };
    for (const id of match.players) match.field.deeds.set(id, { raised: 0, defended: 0, fells: 0, falls: 0, surges: 0, savedAt: new Map() });
    return match.field;
  }
  /** What a screen is told of the battle it is joining. */
  const opening = (match) => ({
    mode: match.field.mode.id, weather: match.field.weather, drill: match.field.drill, goal: match.field.mode.goal, sight: match.sightMost,
    raise_ms: match.field.mode.raiseMs, claim_ms: match.field.mode.claimMs, wave_ms: match.field.mode.waveMs, surge_ms: SURGE.everyMs,
  });

  const event = (match, kind, more = {}) => tell(match, 'bf_event', { match_id: match.id, kind, ...more });
  const nameOf = (match, id) => match.fighters.get(id)?.name || '';

  /** How the battle stands, for every screen in it: the tally, the works, who is raising what, and where a hunter's own company is. */
  function state(match, t, only = null) {
    const F = match.field;
    const works = F.works.map((x) => ({
      id: x.id, owner: x.owner, claim: x.claim,
      ...(x.claim != null ? { claim_left: Math.max(0, F.mode.claimMs - (t - x.claimAt)) } : {}),
      ...(x.sealedTo > t ? { sealed_left: x.sealedTo - t } : {}),
    }));
    const raising = [...F.raising.values()].map((r) => ({ id: r.id, work: r.work, team: r.team, left: Math.max(0, r.until - t) }));
    const base = {
      match_id: match.id, score: F.score, works, raising, started: t >= match.startsAt,
      left: Math.max(0, match.startsAt + F.mode.capMs - t), surge_in: Math.max(0, F.surgeAt - t), wave_in: F.waveAt.map((at) => Math.max(0, at - t)),
    };
    for (const id of only ? [only] : match.hunters) {
      const p = inMatch(match, id);
      if (!p) continue;
      const mates = match.teams[p.pvpTeam].map((mid) => inMatch(match, mid)).filter(Boolean)
        .map((f) => [f.id, Math.round(f.x * 10) / 10, Math.round(f.z * 10) / 10, Math.round((f.hp / (f.maxHp || 20)) * 100), f.pvpDead ? 1 : 0]);
      send(p, 'bf_state', { ...base, mates, ...(p.pvpDead ? { rise_in: Math.max(0, (p.pvpRiseAt || 0) - t) } : {}) });
    }
    F.stateAt = t;
  }

  const inCamp = (p) => {
    const camp = CAMPS[p.pvpTeam ? 1 : 0];
    return far(local(p), camp) < camp.keep;
  };
  /** Nobody is hurt inside their own camp, or in the moment after they rise. */
  const warded = (match, p) => !!match.field && inCamp(p);

  /* ---- raising colours ---- */

  function stopRaising(match, id, why) {
    const F = match.field;
    const r = F.raising.get(id);
    if (!r) return null;
    F.raising.delete(id);
    const p = live(id);
    if (p) p.pvpRaising = null;
    tell(match, 'bf_raising', { match_id: match.id, id, work: r.work, stopped: why });
    return r;
  }
  /** A hunter, or a soldier, sets about raising their company's colours on the standard they stand at. */
  function raise(session, workId) {
    const match = rules.matchOf(session);
    const F = match?.field;
    const t = now();
    if (!F || over(match)) throw new ProtocolError('pvp_state', 'You are not in a battle.');
    if (t < match.startsAt) throw new ProtocolError('pvp_wait', 'Wait for the horn.');
    if (session.pvpDead) throw new ProtocolError('pvp_dead', 'You cannot raise colours while you are down.');
    if (skills.has(match, session.id, 'stun')) throw new ProtocolError('pvp_stunned', 'You are stunned.');
    const at = WORKS.findIndex((x) => x.id === workId);
    if (at < 0) throw new ProtocolError('pvp_target', 'There is no such works.');
    if (far(local(session), WORKS[at]) > STANDARD_REACH) throw new ProtocolError('pvp_range', 'Stand at the standard to raise your colours.');
    if (F.raising.has(session.id)) return false;
    const work = F.works[at];
    if (t < work.sealedTo) throw new ProtocolError('pvp_state', 'These works were only just taken. Their colours are sealed a little longer.');
    if (!canRaise(work, session.pvpTeam, t)) throw new ProtocolError('pvp_state', 'Your colours fly here already.');
    const r = { id: session.id, team: session.pvpTeam, work: workId, at, from: t, until: t + F.mode.raiseMs, x: session.x, z: session.z };
    F.raising.set(session.id, r);
    session.pvpRaising = workId;
    session.move = 0;
    w.dirty.add(session.id);
    tell(match, 'bf_raising', { match_id: match.id, id: session.id, team: r.team, work: workId, ms: F.mode.raiseMs });
    return true;
  }
  function raised(match, r, t) {
    const F = match.field;
    F.raising.delete(r.id);
    const p = live(r.id);
    if (p) p.pvpRaising = null;
    const work = F.works[r.at];
    const did = raiseColours(work, r.team, t);
    if (!did) { tell(match, 'bf_raising', { match_id: match.id, id: r.id, work: r.work, stopped: 'late' }); return; }
    const deeds = F.deeds.get(r.id);
    if (deeds) deeds[did === 'restored' ? 'defended' : 'raised']++;
    // Whoever else was at the same standard for the same company has nothing left to do there.
    for (const o of [...F.raising.values()]) if (o.at === r.at && !canRaise(work, o.team, t)) stopRaising(match, o.id, 'done');
    tell(match, 'bf_raising', { match_id: match.id, id: r.id, work: r.work, done: did });
    event(match, did, { work: r.work, team: r.team, by: nameOf(match, r.id), by_id: r.id });
    F.ordersAt = 0;
    state(match, t);
  }

  /** A blow that got through: whoever took it loses their hold on the standard, and whoever stopped a claim is credited. */
  function struck(match, by, target, damage) {
    if (!damage) return;
    const r = stopRaising(match, target.id, 'struck');
    if (!r || by === target.id) return;
    const F = match.field;
    const work = F.works[r.at];
    const deeds = F.deeds.get(by);
    const team = match.teams[0].includes(by) ? 0 : 1;
    // Thrown off works that are theirs, or that their own colours are rising over: once for each attempt on each.
    if (!deeds || (work.owner !== team && work.claim !== team)) return;
    const key = `${target.id}:${r.at}`;
    if (now() - (deeds.savedAt.get(key) ?? -Infinity) < 15_000) return;
    deeds.savedAt.set(key, now());
    deeds.defended++;
  }

  /** A fighter is down. They rise with the next wave, at the nearest hearthfire their company holds. */
  function fell(match, p, by = null) {
    const F = match.field;
    const t = now();
    stopRaising(match, p.id, 'fell');
    const deeds = F.deeds.get(p.id);
    if (deeds) deeds.falls++;
    if (by && by !== p.id && F.deeds.get(by)) F.deeds.get(by).fells++;
    p.pvpFellAt = t;
    let at = F.waveAt[p.pvpTeam];
    while (at - t < WAVE_LEAST_MS) at += F.mode.waveMs;
    p.pvpRiseAt = at;
    if (!p.champion) send(p, 'bf_fallen', { match_id: match.id, rise_in: at - t });
  }
  function rise(match, p, t, index) {
    const F = match.field;
    const held = F.works.map((x, i) => (x.owner === p.pvpTeam && x.claim == null ? WORKS[i] : null)).filter(Boolean);
    const here = local(p);
    let work = null;
    for (const x of held) if (!work || far(here, x) < far(here, work)) work = x;
    // The camp is always theirs: nearer than any hearthfire, they rise there.
    if (work && far(here, CAMPS[p.pvpTeam]) < far(here, work)) work = null;
    Object.assign(p, riseAt(p.pvpTeam, work, index));
    p.hp = p.maxHp || 20;
    p.pvpDead = false;
    p.pvpFellAt = null;
    p.pvpRiseAt = null;
    p.pvpInvulnUntil = t + RISE_WARD_MS;
    p.pvpPlacedAt = t;
    p.move = 0;
    p.anim = 0;
    skills.clear(match, p.id);
    w.dirty.add(p.id);
    tell(match, 'bf_rise', { match_id: match.id, id: p.id, at: work?.id || null, pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }, hp: p.hp, max_hp: p.maxHp || 20, ward_ms: RISE_WARD_MS });
  }
  function waves(match, t) {
    const F = match.field;
    for (const team of [0, 1]) {
      if (t < F.waveAt[team]) continue;
      const at = F.waveAt[team];
      while (F.waveAt[team] <= t) F.waveAt[team] += F.mode.waveMs;
      let n = 0;
      for (const id of match.teams[team]) {
        const p = inMatch(match, id);
        if (p?.pvpDead && (p.pvpRiseAt || 0) <= at + 5) rise(match, p, t, n++);
      }
    }
  }

  /* ---- the tally ---- */

  function tally(match, t) {
    const F = match.field;
    let changed = false;
    for (const work of settleClaims(F.works, t, F.mode)) {
      event(match, 'taken', { work: work.id, team: work.owner });
      F.ordersAt = 0;
      changed = true;
    }
    while (t >= F.yieldAt) {
      F.yieldAt += YIELD_MS;
      const held = holdings(F.works);
      for (const team of [0, 1]) F.score[team] += YIELD[held[team]];
      for (const team of [0, 1]) F.behind[team] = Math.max(F.behind[team], F.score[1 - team] - F.score[team]);
      changed = changed || held[0] + held[1] > 0;
    }
    if (!F.surgeWarned && t >= F.surgeAt - SURGE.warnMs) {
      F.surgeWarned = true;
      event(match, 'surge_soon', { in_ms: Math.max(0, F.surgeAt - t) });
    }
    if (t >= F.surgeAt) {
      F.surgeAt += SURGE.everyMs;
      F.surgeWarned = false;
      const gate = F.works.find((x) => x.id === 'gate');
      const team = gate.claim == null ? gate.owner : null;
      if (team != null) {
        F.score[team] += SURGE.glass;
        F.surges[team]++;
        for (const id of match.teams[team]) { const d = F.deeds.get(id); if (d && inMatch(match, id)) d.surges++; }
      }
      event(match, 'surge', { team, glass: team == null ? 0 : SURGE.glass });
      changed = true;
    }
    for (const team of [0, 1]) {
      if (F.nearTold[team] || F.score[team] < F.mode.goal * 0.9) continue;
      F.nearTold[team] = true;
      event(match, 'near', { team });
    }
    return changed;
  }
  /** The day is won at the tally, or called at the cap for whoever has more. */
  function judge(match, t = now()) {
    const F = match.field;
    if (!F || over(match) || t < match.startsAt) return false;
    const [a, b] = F.score;
    const done = Math.max(a, b) >= F.mode.goal;
    const called = t - match.startsAt >= F.mode.capMs;
    if (!done && !called) return false;
    const held = holdings(F.works);
    const edge = a - b || held[0] - held[1];
    F.score = [Math.min(a, F.mode.goal), Math.min(b, F.mode.goal)];
    rules.finish(match, edge ? (edge > 0 ? 0 : 1) : random() < 0.5 ? 0 : 1, done ? 'glass' : 'time');
    return true;
  }

  /* ---- the companies' soldiers ---- */

  /** Which works each soldier is sent to: where the company is losing something first, then what it does not hold. */
  function command(match, t) {
    const F = match.field;
    F.ordersAt = t;
    for (const team of [0, 1]) {
      const mine = match.teams[team].map((id) => champions.get(id)).filter((c) => c?.mind);
      if (!mine.length) continue;
      const weights = F.works.map((x, i) => {
        const def = WORKS[i];
        if (x.owner === team && x.claim != null) return 3.2;
        if (x.claim === team) return 1.3;
        if (x.owner === team) return def.home === team ? 0.6 : 0.45;
        if (t < x.sealedTo) return 0.25;
        return def.home === team ? 2.6 : def.home === 1 - team ? 0.8 : 2 - far(CAMPS[team], def) / 400;
      });
      const total = weights.reduce((n, v) => n + v, 0);
      const want = weights.map((v) => (v / total) * mine.length);
      const count = want.map(Math.floor);
      const order = want.map((v, i) => [v - count[i], i]).sort((p, q) => q[0] - p[0]);
      for (let k = 0, left = mine.length - count.reduce((n, v) => n + v, 0); left > 0; left--, k++) count[order[k % order.length][1]]++;
      const free = new Set(mine);
      const byNeed = weights.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]);
      for (const [, i] of byNeed) {
        const at = world(WORKS[i]);
        // Whoever is there already stays: a soldier is not marched off works they are standing on for one a step nearer.
        const near = [...free].sort((p, q) => (far(p, at) - (F.orders.get(p.id) === i ? 12 : 0)) - (far(q, at) - (F.orders.get(q.id) === i ? 12 : 0)));
        for (const c of near.slice(0, count[i])) {
          free.delete(c);
          if (F.orders.get(c.id) !== i) c.fieldSpot = null;
          F.orders.set(c.id, i);
        }
      }
    }
  }
  /** Somewhere open to stand `out` metres from a standard, a different place for each soldier. */
  function spotBy(c, def, out, turn) {
    for (let k = 0; k < 8; k++) {
      const a = turn + k * 0.8;
      const at = world({ x: def.x + Math.sin(a) * out, z: def.z + Math.cos(a) * out });
      if (!arenaBlocked(FIELD, at.x, at.z, 0.7)) return at;
    }
    return world(def);
  }
  /**
   * Where a soldier with nobody to fight should be, and what to do there: { x, z, raise } (server/pvpBrain.js). At
   * works their company does not hold, one of them goes to the standard and the rest stand by; at works it holds they
   * keep watch round it.
   */
  function goal(match, c, t) {
    const F = match.field;
    const i = F.orders.get(c.id);
    if (i == null) return null;
    const def = WORKS[i];
    const todo = canRaise(F.works[i], c.pvpTeam, t);
    const others = [...F.raising.values()].some((r) => r.at === i && r.team === c.pvpTeam && r.id !== c.id);
    const seat = match.teams[c.pvpTeam].indexOf(c.id);
    if (todo && !others) {
      const first = !match.teams[c.pvpTeam].some((id) => {
        const o = champions.get(id);
        return o && o !== c && !o.pvpDead && F.orders.get(id) === i && far(o, world(def)) < far(c, world(def)) - 0.5;
      });
      if (first) {
        const at = world({ x: def.x + Math.sin(seat * 2.1) * 1.5, z: def.z + Math.cos(seat * 2.1) * 1.5 });
        return { x: at.x, z: at.z, raise: def.id, near: 0.9 };
      }
    }
    // A watch walks its round: a new place every little while, and not all at once.
    const round = Math.floor((t + seat * 1700) / 9000);
    if (!c.fieldSpot || c.fieldSpot.round !== round || c.fieldSpot.i !== i) {
      c.fieldSpot = { round, i, ...spotBy(c, def, todo ? 3.4 : 5.5 + (seat % 3), seat * 2.1 + round * 1.3) };
    }
    return { x: c.fieldSpot.x, z: c.fieldSpot.z, raise: null, near: 1.2 };
  }
  /** Whom a soldier may go for: nobody out of sight, out of the vale's weather, or safe in their own camp. */
  const foesFor = (match, c, foes) => {
    const most = Math.min(match.sightMost || Infinity, SOLDIER_SEES);
    return foes.filter((f) => far(f, c) <= most && !inCamp(f) && (f.pvpInvulnUntil || 0) <= now());
  };

  /* ---- World 1's own beat ---- */

  function tick(match, t) {
    const F = match.field;
    if (!F || over(match)) return;
    if (t < match.startsAt) {
      if (t - F.stateAt >= STATE_MS) state(match, t);
      return;
    }
    for (const r of [...F.raising.values()]) {
      const p = inMatch(match, r.id);
      if (!p || p.pvpDead) stopRaising(match, r.id, 'fell');
      else if (far(p, r) > 1.2 || far(local(p), WORKS[r.at]) > STANDARD_REACH + 0.6) stopRaising(match, r.id, 'moved');
      else if (skills.has(match, r.id, 'stun')) stopRaising(match, r.id, 'struck');
      else if (t >= r.until) raised(match, r, t);
    }
    const changed = tally(match, t);
    if (judge(match, t)) return;
    waves(match, t);
    if (t - F.ordersAt >= ORDERS_MS) command(match, t);
    if (changed || t - F.stateAt >= STATE_MS) state(match, t);
  }

  /** What World 1 makes of a step in the vale, after the Colosseum's own look at it: null lets it stand. */
  function step(match, session, pose) {
    if (campClosed(session.pvpTeam, pose.x, pose.z)) return 'pvp_bounds';
    const r = match.field.raising.get(session.id);
    if (r && Math.hypot(pose.x - r.x, pose.z - r.z) > 1.2) stopRaising(match, session.id, 'moved');
    return null;
  }
  /** A fighter does something that is not standing at a standard. */
  const acted = (match, session) => { if (match.field?.raising.has(session.id)) stopRaising(match, session.id, 'moved'); };

  /* ------------------------------------------------ what the day earns ------------------------------------------------ */

  /** Every hunter still in the vale at the end is paid and has the day written into their record. */
  function settle(match, winner) {
    const F = match.field;
    const t = now();
    const held = holdings(F.works);
    const ms = Math.max(0, t - match.startsAt);
    F.pay = new Map();
    for (const id of match.hunters) {
      const p = inMatch(match, id);
      if (!p || match.deserters.has(id)) continue;
      const team = p.pvpTeam;
      const d = F.deeds.get(id);
      const day = {
        mode: F.mode.id, weather: F.weather, drill: F.drill, won: team === winner, held: held[team], raised: d.raised, defended: d.defended, fells: d.fells,
        surges: d.surges, falls: d.falls, behind: F.behind[team], margin: F.score[team] - F.score[1 - team], ms, share: 1,
      };
      const rec = normalizeFieldRecord(p.pvpField);
      const out = recordFieldDay(rec, team, day, t);
      p.pvpField = rec;
      w.dirty.add(p.id);
      F.pay.set(id, { ...out.pay, feats: out.feats, team });
      if (w.persist && p.userId) {
        void w.persist.saveCharacter(p.charId || p.userId, { pvp: { field: rec } }, { immediate: true }).catch((err) => console.warn('vale record save', err?.message || err));
      }
    }
  }
  /** What the results say of the battle as a whole, and to each hunter of their own day. */
  const summary = (match) => ({
    mode: match.field.mode.id, weather: match.field.weather, drill: match.field.drill, score: match.field.score, goal: match.field.mode.goal,
    held: holdings(match.field.works), surges: match.field.surges,
  });
  function rewards(match) {
    for (const [id, pay] of match.field.pay || []) {
      const p = inMatch(match, id);
      if (p) send(p, 'bf_reward', { match_id: match.id, ...pay, record: p.pvpField });
    }
  }
  /** What the stats table adds for a fighter in the vale. */
  const deedsOf = (match, id) => {
    const d = match.field.deeds.get(id);
    return d ? { raised: d.raised, defended: d.defended, falls: d.falls } : {};
  };

  /** A hunter wears one of the titles they have earned, or none. */
  function wear(session, titleId) {
    const rec = normalizeFieldRecord({ ...session.pvpField, title: titleId || null });
    if (titleId && rec.title !== titleId) throw new ProtocolError('pvp_state', 'You have not earned that title.');
    session.pvpField = rec;
    // One title at a time: one from the coliseums (server/pvpGauntlet.js) comes off for it.
    const off = !!titleId && !!session.pvpGauntlet?.title;
    if (off) Object.assign(session, { pvpTitle: null, pvpGauntlet: { ...session.pvpGauntlet, title: null } });
    w.dirty.add(session.id);
    if (w.persist && session.userId) void w.persist.saveCharacter(session.charId || session.userId, { pvp: { field: rec, ...(off ? { gauntlet: session.pvpGauntlet } : {}) } }).catch?.(() => {});
    send(session, 'bf_record', { record: rec });
    return true;
  }
  /**
   * A hunter buys from a company's quartermaster. World 1 checks the standing and the price, takes the marks, and hands
   * the piece over once; a piece that cannot be handed over gives the marks back.
   */
  async function buy(session, itemId) {
    const item = valeGood(String(itemId || ''));
    const say = (ok, message) => send(session, 'bf_record', { record: normalizeFieldRecord(session.pvpField), bought: { item: item?.id || null, ok, message } });
    if (!item) return say(false, 'The quartermaster has no such thing.');
    if (!w.persist || !session.userId) throw new ProtocolError('auth', 'Sign in to buy from the quartermasters.');
    if (session.pvpBuying) return false;
    session.pvpBuying = true;
    const key = session.charId || session.userId;
    try {
      const saved = await w.persist.loadCharacter(key);
      const state = goodState(item, normalizeFieldRecord(session.pvpField), saved?.state?.crafted?.[item.id] === true);
      if (!state.ok) return say(false, state.why);
      const pay = (sign) => {
        const rec = normalizeFieldRecord(session.pvpField);
        session.pvpField = normalizeFieldRecord({ ...rec, marks: rec.marks + sign * item.marks, laurels: rec.laurels + sign * item.laurels });
        return w.persist.saveCharacter(key, { pvp: { field: session.pvpField } }, { immediate: true });
      };
      await pay(-1);
      try {
        await w.persist.grantOnce({ rewardId: `vale:${key}:${item.id}:${Math.floor(now())}`, userId: key, kind: 'gear', id: item.id, amount: 1 });
      } catch (err) {
        await pay(1).catch(() => {});
        console.warn('vale purchase', err?.message || err);
        return say(false, 'The quartermaster could not hand it over. Your marks are back in your purse.');
      }
      w.dirty.add(session.id);
      const after = await w.persist.loadCharacter(key);
      if (after?.state) {
        send(session, 'reward_snapshot', {
          gold: Number(after.state.gold ?? after.gold) || 0, xp: after.state.xp || {}, goods: after.state.goods || {},
          materials: after.state.materials || {}, crafted: after.state.crafted || {}, riftClearAt: Number(after.state.riftClearAt) || 0,
        });
      }
      return say(true, 'It is yours. Wear it where they can see it.');
    } finally {
      session.pvpBuying = false;
    }
  }
  /** How busy the vale is, for the muster board. */
  function status(session) {
    const fighting = Object.fromEntries(Object.keys(FIELD_MODES).map((id) => [id, 0]));
    for (const m of rules.matches.values()) if (m.field && !over(m) && !m.field.drill) fighting[m.field.mode.id]++;
    const queued = Object.keys(FIELD_MODES).find((id) => session.pvpQueued === QUEUE(id)) || null;
    send(session, 'bf_status', {
      waiting: Object.fromEntries(Object.keys(FIELD_MODES).map((id) => [id, waiting(id, tierOf(session))])), fighting, weather: weatherOn(now()), queued,
      record: normalizeFieldRecord(session.pvpField),
    });
    return true;
  }

  return {
    enqueue, cancel, drill, muster, start, opening, tick, step, acted, raise, struck, fell, judge, settle, summary, rewards, deedsOf, goal, foesFor, warded, inCamp, buy,
    wear, status, queues, state,
    opensMs,
    ground: fieldGround,
  };
}

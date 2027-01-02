/**
 * Groups of the Group Finder on their way through an instance (server/groupFinder.js makes them): who is in one and in
 * which role, the champions that fill its empty places (server/finderChampions.js), how far it has come, and what
 * everybody did when its work is done. World 1 runs it. All that is saved of it is each hunter's record
 * (src/data/finderRecord.js, `hooks.record`).
 *
 * A run goes on until the boss has fallen. A hunter is out of it when they leave the group, are voted out, or stay away
 * too long; one whose connection was lost comes back to their place. While champions fill places, hunters who queue can
 * take them, and in such a group a champion takes the place of a hunter who goes. Once the boss has fallen the group can
 * choose another instance and go on there together.
 */
import {
  FINDER_ROLES, FINDER_SIZE, HELP_HP, HELP_MS, HELP_REACH, IDLE_OUT_MS, ONWARD, ONWARD_MS, ROLE_EFFECTS, ROLE_SKILLS, RUN_AWAY_MS, RUN_ORDERS, RUN_OUT_MS, RUN_OVER_MS, emptyPlaces, finderInstance, finderLevel, firstRole, groupOf, ladder, rolesFor, seatsAll, votesOut,
} from '../src/data/groupFinder.js';
import { FAIR_ABOVE, OWN_SHARE } from '../src/data/finderRecord.js';
import { RAID_MAX } from '../src/data/raids.js';
import { ProtocolError } from './protocol.js';
import { castChampions, createDenChampions } from './finderChampions.js';
import { canStand, denFloor, nearestByWay, nearestSquare } from './denPaths.js';
import { DEN_WARDS, throughWard } from './denWards.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The screens are told how things stand this often, when it has changed. */
const TELL_MS = 400;
/** Champions fight beside hunters, not instead of them: none lifts a hand for a group that has not stirred this long. */
const IDLE_MS = 75_000;
/** How far from a champion a hunter may be and still have a part in what it fells. */
const PART = 40;
/** A leading champion that has not moved for this long gives up on where it was going. */
const STUCK_MS = 9000;
/** ... and tries it again after this long. */
const PASSED_MS = 45_000;
/** A leading champion waits for whoever is further off than this, or in worse health than that. */
const WAIT_FAR = 17;
const WAIT_HP = 0.5;

/** What a group has felled stays down while it is on its way, for so long at most from when it set out. */
const HOLD_MS = 90 * 60_000;
/** ... and while one of them has stirred in there within this long: a look at the bag or a lost connection is no reason to lose the way behind them. */
const HOLD_IDLE_MS = 180_000;
/** Once nothing holds them down any more they come back one by one over this long, not all at once. */
const BACK_MS = 30_000;

/** A champion goes to help up a hunter no further off than this. */
const HELP_FAR = 24;
/** Whoever gets up is not struck again before they can move. */
const RISEN_MS = 1500;

/** The group's resting place moves on with it in steps of this many metres, to where no foe stands nearer than that. */
const CAMP_MOVES = 8;
const CAMP_CLEAR = 13;

/** What an instance asks of a group: its boss, or where no single monster rules it, so many of the kind that does. */
function goalOf(place, monsters) {
  const count = monsters.filter((m) => m.type === place.boss).length;
  return { type: place.boss, need: count === 1 ? 1 : Math.min(12, Math.max(1, count)), done: 0 };
}

export function createFinderRuns(hooks) {
  const { now, send, live, monsters } = hooks;
  const random = hooks.random || Math.random;
  const runs = new Map();
  /** hunter or champion id -> its run */
  const byId = new Map();
  let seq = 0;
  let last = 0;
  const champions = createDenChampions({ ...hooks, random, mend: (c, who, amount) => mend(c, who, amount), fight: (c, monster, times) => hooks.fight(c, monster, times), helps: (run, c) => helps(run, c) });

  const runOf = (id) => byId.get(id) || null;
  const roleOf = (id) => runOf(id)?.roles.get(id) || null;
  const keyOf = (s) => s.charId || s.userId || s.id;
  const blank = () => ({ dealt: 0, mended: 0, taken: 0, falls: 0 });
  const place = (run) => finderInstance(run.place);
  const inside = (run, p) => place(run).instance.contains(p.x, p.z);
  const present = (run) => run.people.map((p) => live(p.id)).filter((s) => s && !s.gone);

  /**
   * `made`: the finder brought these hunters together, so they part when they leave. `fill`: champions take empty places.
   * `wanted`: the instances they queued for, which are the first they are asked about when they could go on.
   */
  function begin({ instance, sessions, roles, champions: places = [], hires = [], partyId = null, made = false, alone = [], fill = places.length > 0, wanted = [], barred = [] }) {
    for (const s of sessions) leave(s, true);
    const spot = finderInstance(instance);
    // They have the instance to themselves (server/denCopies.js).
    const den = hooks.reserve?.(instance, sessions) || null;
    const mine = (den ? den.monsters : monsters().filter((m) => spot.instance.contains(m.homeX ?? m.x, m.homeZ ?? m.z))).filter((m) => !m.passive);
    const run = {
      id: `fr_${(++seq).toString(36)}`, place: instance, at: now(), endedAt: null, gate: { x: spot.x, z: spot.z }, partyId, made, fill, wanted, den, monsters: mine, goal: goalOf(spot, mine), felled: 0, down: new Set(), passed: new Map(),
      people: [], champions: [], roles: new Map(), stats: new Map(), orders: 'follow', toldAt: 0, told: new Map(),
      foes: [], hunters: [], standing: [], focus: new Map(), anchor: null, leader: null, next: null, nextAt: 0, entered: false,
      camp: { x: spot.x, z: spot.z }, target: null, marked: null, alone: false, stirredAt: 0, helping: new Map(), rests: new Map(), weak: null,
      own: 0, outs: new Map(), barred: new Set(barred), strayed: new Set(), top: Math.max(0, ...sessions.map(hooks.levelOf)), onward: null,
    };
    if (den) den.run = run;
    const wards = DEN_WARDS[instance] || [];
    run.shutWards = [];
    run.wards = wards;
    run.shut = (ax, az, bx, bz) => run.shutWards.some((w) => throughWard(w, ax, az, bx, bz));
    runs.set(run.id, run);
    for (const s of sessions) seatHunter(run, s, roles[s.id]);
    // Whoever is there from the first step has a time; who comes later has only cleared it.
    for (const p of run.people) { p.whole = true; p.alone = made && alone.includes(p.id); }
    for (const who of hires) bring(run, who);
    for (const who of places) enlist(run, who, sessions);
    // A champion that holds the front knows the way; hunters who have a tank of their own go first themselves.
    if (run.champions.some((c) => c.role === 'tank')) run.orders = 'lead';
    tell(run, true);
    return run;
  }
  function seatHunter(run, s, role) {
    run.people.push({ key: keyOf(s), id: s.id, name: s.name, cls: s.classId || null, role, awayAt: 0, outAt: 0 });
    run.roles.set(s.id, role);
    run.stats.set(keyOf(s), run.stats.get(keyOf(s)) || blank());
    byId.set(s.id, run);
  }
  /** A champion joins the group, by its gate. */
  function enlist(run, who, sessions) {
    const c = champions.make(run, who, sessions);
    run.champions.push(c);
    run.roles.set(c.id, c.role);
    run.stats.set(c.id, run.stats.get(c.id) || blank());
    byId.set(c.id, run);
    return c;
  }
  /** Somebody's hired hunter comes along ({ hire, owner: session, role }), as they are on the hunter's own record. */
  function bring(run, { hire, owner, role }) {
    const record = hooks.hireOf?.(owner, hire);
    return record ? enlist(run, { hire, role, record, owner: keyOf(owner) }, [owner]) : null;
  }
  /** Those somebody hired hold their places as hunters do. The others make room for one. */
  const hiredIn = (run) => run.champions.filter((c) => c.hire);
  const standIns = (run) => run.champions.filter((c) => !c.hire);
  const cast = (places, instance) => castChampions(places, random, [...runs.values()].filter((r) => r.place === instance).flatMap((r) => r.champions.map((c) => c.champion)));
  /** Champions for the places nobody holds, beside a hunter who is in there. Returns their names. */
  function fillPlaces(run) {
    const open = emptyPlaces(rolesIn([...run.people, ...hiredIn(run)]), groupOf(run.place)).slice(0);
    for (const c of standIns(run)) { const i = open.indexOf(c.role); open.splice(i < 0 ? 0 : i, 1); }
    const hunters = present(run);
    if (!open.length || !hunters.length) return [];
    const by = hunters.find((s) => s.hp > 0 && inside(run, s));
    return cast(open.slice(0, groupOf(run.place).size - run.people.length - run.champions.length), run.place).map((who) => {
      const c = enlist(run, who, hunters);
      if (by) champions.place(run, c, by.x, by.z);
      return c.name;
    });
  }
  /** How many hunters may be in a group under way: a raid takes in everybody of the raid group who comes. */
  const mostIn = (run) => (groupOf(run.place).size > FINDER_SIZE ? RAID_MAX : FINDER_SIZE);
  const sheetOf = (run, who) => run.stats.get(who.champion ? who.id : keyOf(who));

  const rolesIn = (list) => list.map((p) => ({ id: p.id, roles: [p.role] }));
  /** The champion who makes room for a hunter in this role, or null where there is room beside them all. */
  const placeFor = (hunters, all, role, group) => (seatsAll([...rolesIn([...hunters, ...all]), { id: '', roles: [role] }], group) ? null
    : all.find((c) => c.role === role && !c.hire) || (hunters.length + all.length >= group.size ? all.filter((c) => !c.hire).at(-1) : null) || null);
  /** The champions a group keeps when hunters in these roles have joined it. */
  function staying(run, roles) {
    let left = [...run.champions];
    const with_ = [...run.people];
    for (const role of roles) { const c = placeFor(with_, left, role, groupOf(run.place)); left = left.filter((x) => x !== c); with_.push({ id: `+${with_.length}`, role }); }
    return left;
  }
  /** Hunters take the places of champions in a group under way. */
  function join(run, sessions, roles, alone = []) {
    for (const s of sessions) {
      leave(s, true);
      const c = placeFor(run.people, run.champions, roles[s.id], groupOf(run.place));
      if (c) dismiss(run, c);
      seatHunter(run, s, roles[s.id]);
      // Brought by the finder, they part from the party with the group, like those who began one together.
      run.people.at(-1).alone = alone.includes(s.id);
      run.top = Math.max(run.top, hooks.levelOf(s));
    }
    if (run.orders === 'lead' && !run.champions.length) run.orders = 'follow';
    tell(run, true, `${sessions.map((s) => s.name).join(' and ')} joined your group.`, sessions.map((s) => s.id));
  }
  /**
   * A friend who has come into the instance, being of the party of somebody in the group: one of the group from then on, in
   * a role their class can fill that is free, or in a champion's place.
   */
  function takeIn(run, within) {
    if (run.endedAt) return;
    for (const s of within) {
      if (run.people.length + hiredIn(run).length >= mostIn(run)) return;
      if (s.guest || s.hp <= 0 || runOf(s.id) || run.barred.has(keyOf(s)) || run.strayed.has(keyOf(s)) || hooks.busy(s) || hooks.queued?.(s)) continue;
      if (!hooks.partyOf(s.id)?.members.some((m) => runOf(m.id) === run)) continue;
      const can = rolesFor(s.classId);
      const mine = [firstRole(s.classId), ...can];
      const role = mine.find((r) => seatsAll([...rolesIn([...run.people, ...hiredIn(run)]), { id: s.id, roles: [r] }], groupOf(run.place))) || (can.includes('dps') ? 'dps' : mine[0]);
      join(run, [s], { [s.id]: role });
      const { id, name, x, z } = place(run);
      send(s, 'finder_enter', { instance: id, name, role, x, z, there: true, group: [...run.people.map((p) => ({ name: p.name, role: p.role, cls: p.cls, you: p.id === s.id })), ...run.champions.map((c) => ({ name: c.name, role: c.role, cls: c.classId, champion: true, ...(c.hire ? { hired: true } : {}) }))] });
    }
  }
  function dismiss(run, c) {
    run.champions = run.champions.filter((x) => x !== c);
    run.roles.delete(c.id);
    byId.delete(c.id);
  }

  /** A hunter is out of their group. `quiet`: they have another to go to, or are told of it otherwise. */
  function leave(session, quiet = false, why = '') {
    const run = runOf(session.id);
    if (!run) return false;
    part(run, run.people.find((p) => p.id === session.id), why, quiet);
    return true;
  }
  function part(run, person, why = '', quiet = false) {
    run.people = run.people.filter((p) => p !== person);
    run.roles.delete(person.id);
    byId.delete(person.id);
    const s = live(person.id);
    if (s) send(s, 'finder_run', { over: true, run_id: run.id, ...(why && !quiet ? { notice: why } : {}) });
    // Those they hired go with them.
    for (const c of hiredIn(run)) if (c.owner === person.key) dismiss(run, c);
    run.outs.delete(person.key);
    for (const votes of run.outs.values()) votes.delete(person.key);
    run.onward?.votes.delete(person.key);
    run.voteAt = 0;
    if (!run.people.length) { end(run); return; }
    const came = run.fill && !run.endedAt ? fillPlaces(run) : [];
    tell(run, true, quiet || run.endedAt ? '' : `${person.name} left your group.${came.length ? ` ${came.join(' and ')} ${came.length > 1 ? 'take' : 'takes'} the place.` : ''}`);
  }
  function end(run, silent = false) {
    // Nobody is called in for hunters who part because it is over.
    run.fill = false;
    if (silent) for (const p of run.people) { run.roles.delete(p.id); byId.delete(p.id); }
    else for (const p of [...run.people]) part(run, p);
    for (const c of [...run.champions]) dismiss(run, c);
    if (run.den) hooks.release?.(run.den, run);
    runs.delete(run.id);
  }

  /** Groups under way with champions in them that hunters could take the places of: { run, instance, members, free }. */
  function openings() {
    // Somebody must be in there and at the keys, and a party that has others in it cannot be made into another.
    const own = (run) => run.people.every((p) => (hooks.partyOf(p.id)?.members || []).every((m) => runOf(m.id) === run));
    return [...runs.values()].filter((r) => !r.endedAt && standIns(r).length && r.people.some((p) => !absent(r, p)) && own(r))
      .map((run) => ({ run, instance: run.place, members: rolesIn([...run.people, ...hiredIn(run)]), free: standIns(run).length }));
  }
  const fits = (opening, members) => members.length <= opening.free && !members.some((m) => opening.run.barred.has(keyOf(live(m.id) || m))) && seatsAll([...opening.members, ...members], groupOf(opening.instance));

  /* ---------- what happens in one ---------- */

  /** A blow of a hunter's or a champion's has landed. */
  function dealt(by, monster, amount, felled) {
    const run = runOf(by.id);
    if (!run) return;
    sheetOf(run, by).dealt += amount;
    if (monster.type === run.goal.type && run.monsters.includes(monster)) run.own += amount;
    if (felled) fell(run, monster);
  }
  function fell(run, monster) {
    if (run.endedAt || !run.monsters.includes(monster)) return;
    run.felled += 1;
    run.down.add(monster.id);
    if (monster.type === run.goal.type) run.goal.done = Math.min(run.goal.need, run.goal.done + 1);
    if (run.goal.done >= run.goal.need) {
      run.endedAt = now();
      // What everybody did to get it done: a scuffle afterwards does not count.
      run.stats = new Map([...run.stats].map(([key, s]) => [key, { ...s }]));
      run.final = run.stats;
      run.stats = new Map([...run.stats].map(([key]) => [key, blank()]));
      run.orders = 'follow';
      credit(run, monster);
      run.onward = { options: ahead(run), votes: new Map(), at: 0 };
    }
    tell(run, true);
  }
  /** The instance goes on the record of every hunter who is in it as its boss falls. */
  function credit(run, boss) {
    const own = run.goal.need > 1 || run.own >= (boss.maxHp || 0) * OWN_SHARE;
    for (const p of run.people) {
      const s = live(p.id);
      if (!s || s.gone || !inside(run, s)) continue;
      p.mark = hooks.record?.(s, run.place, { ms: own && p.whole ? run.endedAt - run.at : null, fair: run.top <= finderLevel(run.place) + FAIR_ABOVE }) || null;
    }
  }
  /**
   * Whether a monster that is due back stays down: a group felled it on its way in, is still at it, and has the instance to
   * itself. Other hunters who are in there find it as it always is.
   */
  function holdsDown(monster) {
    const t = now();
    for (const run of runs.values()) {
      if (run.endedAt || !run.down.has(monster.id) || monster.type === run.goal.type || t - run.at > HOLD_MS || !run.alone) continue;
      monster.respawnAt = t + random() * BACK_MS;
      return true;
    }
    return false;
  }
  /** Somebody outside a group fells its boss before their eyes: that was the work all the same. */
  function gone(monster, by) {
    for (const run of runs.values()) if (runOf(by.id) !== run && monster.type === run.goal.type && run.goal.need === 1 && present(run).some((s) => far(s, monster) < PART)) fell(run, monster);
  }
  function hurt(target, amount) {
    const run = runOf(target.id);
    if (!run) return;
    const sheet = sheetOf(run, target);
    sheet.taken += amount;
    if (target.champion) { if (champions.hurt(target, now())) sheet.falls += 1; } else if (target.hp <= 0 && amount > 0) sheet.falls += 1;
  }
  /** Mending somebody, as a hunter of the same group or a champion does it: what they had room for is counted, and their foes hold it against the healer. */
  function mended(by, target, amount) {
    const run = runOf(by.id);
    if (!run || runOf(target.id) !== run) return;
    const got = Math.min(amount, Math.max(0, (target.maxHp || 20) - target.hp));
    sheetOf(run, by).mended += got;
    for (const m of run.foes) if (m.threat?.has(target.id)) hooks.provoke(m, by.id, got * 0.5, roleOf(by.id));
  }
  function mend(c, who, amount) {
    mended(c, who, amount);
    if (who.champion) who.hp = Math.min(who.maxHp, who.hp + amount);
    else send(who, 'healed', { from_id: c.id, from_name: c.name, amount, champion: true });
  }

  /* ---------- a skill for each role, and helping each other up ---------- */

  /** Those of a group who lie where they fell, hunters and champions. */
  const fallen = (run) => [...present(run).filter((s) => s.hp <= 0 && s.zone === 'cave' && inside(run, s)), ...run.champions.filter((c) => c.hp <= 0)];
  /** Gets somebody up. A hunter's own screen stands them up first and says so (`finder_stand`): only then are they. */
  function raise(run, who, by, t) {
    if (who.champion) { champions.raise(who, t); who.rollUntil = t + RISEN_MS; shine(who); return; }
    const p = run.people.find((x) => x.id === who.id);
    if (p.offer) return;
    // It holds until they are up, however late their screen answers: a page of before never does, and gets up where the group rests.
    p.offer = { hp: Math.max(1, Math.round((who.maxHp || 20) * HELP_HP)) };
    send(who, 'finder_up', { by: by.name, hp: p.offer.hp });
  }
  /** Everybody near sees them get up. */
  const shine = (who) => hooks.show(who, 'finder_skill', { caster_id: who.id, role: 'up', ids: [who.id], x: who.x, y: who.y, z: who.z });
  function stand(run, session) {
    const p = run.people.find((x) => x.id === session.id);
    const t = now();
    if (!p?.offer || session.hp > 0) return;
    session.hp = Math.min(p.offer.hp, session.maxHp || 20);
    session.rollUntil = t + RISEN_MS;
    p.offer = null;
    hooks.dirty(session);
    shine(session);
    tell(run, true);
  }
  /** Whoever stands beside somebody who has fallen gets them up; where no hunter does, a champion goes to a hunter. */
  function help(run, t, dt) {
    const down = fallen(run);
    for (const p of run.people) if (p.offer && (live(p.id)?.hp > 0)) p.offer = null;
    for (const id of run.helping.keys()) if (!down.some((x) => x.id === id)) run.helping.delete(id);
    const free = run.standing.filter((c) => c.champion);
    for (const who of down) {
      // Told already that they are up, or their screen knows nothing of it.
      if (!who.champion && run.people.find((p) => p.id === who.id)?.offer) { run.helping.delete(who.id); continue; }
      let by = run.hunters.filter((s) => far(s, who) <= HELP_REACH).sort((a, b) => far(a, who) - far(b, who))[0] || null;
      let sent = null;
      if (!by && !who.champion) {
        // The one who holds the front stays there while there is a fight, and the healer goes only when nobody else is near.
        const worth = (c) => far(c, who) + (c.role === 'healer' ? 8 : c.role === 'tank' ? 16 : 0);
        sent = free.filter((c) => far(c, who) < HELP_FAR && !(c.role === 'tank' && run.foes.length)).sort((a, b) => worth(a) - worth(b))[0] || null;
        if (sent) free.splice(free.indexOf(sent), 1);
        if (sent && far(sent, who) <= HELP_REACH) by = sent;
      }
      const was = run.helping.get(who.id);
      if (!by && !sent) { run.helping.delete(who.id); continue; }
      const done = by ? (was?.by ? was.done : 0) + dt * 1000 : 0;
      if (done >= HELP_MS) { run.helping.delete(who.id); raise(run, who, by, t); continue; }
      run.helping.set(who.id, { by, sent, who, done });
    }
  }
  /** Whom a champion is on the way to, to get them up. */
  const helps = (run, c) => { for (const h of run.helping.values()) if (h.sent === c) return h.who; return null; };

  /** A hunter does what their role can do for the group. */
  function roleSkill(run, session, monsterId) {
    const t = now();
    const role = run.roles.get(session.id);
    const skill = ROLE_SKILLS[role];
    if (session.hp <= 0 || hooks.busy(session) || !inside(run, session)) throw new ProtocolError('finder', 'You cannot do that now.');
    if (run.endedAt) throw new ProtocolError('finder', 'The work is done here.');
    if (t < (run.rests.get(keyOf(session)) || 0)) return;
    const near = (o) => far(session, o) <= skill.reach;
    let ids = [];
    if (role === 'tank') {
      const foes = run.foes.filter(near);
      if (!foes.length) throw new ProtocolError('finder', 'No foe that fights your group is near you.');
      for (const m of foes) hooks.challenge(m, session.id, skill.lasts);
      ids = foes.map((m) => m.id);
    } else if (role === 'healer') {
      const hurt = run.standing.filter((p) => near(p) && p.hp < (p.maxHp || 20));
      const down = fallen(run).filter(near);
      if (!hurt.length && !down.length) throw new ProtocolError('finder', 'Nobody near you is hurt.');
      for (const p of hurt) mend(session, p, Math.max(1, Math.round((p.maxHp || 20) * skill.share)));
      for (const p of down) raise(run, p, session, t);
      ids = hurt.map((p) => p.id);
    } else {
      const foes = run.monsters.filter((m) => alive(m) && near(m));
      const foe = foes.find((m) => m.id === monsterId) || foes.find((m) => m.id === run.target) || run.foes.filter(near).sort((a, b) => far(a, session) - far(b, session))[0];
      if (!foe) throw new ProtocolError('finder', 'Choose a foe that is near enough first.');
      run.weak = { id: foe.id, until: t + skill.lasts };
      ids = [foe.id];
    }
    run.rests.set(keyOf(session), t + skill.rest);
    hooks.show(session, 'finder_skill', { caster_id: session.id, role, x: session.x, y: session.y, z: session.z, ids: ids.slice(0, 16), ...(skill.lasts ? { ms: skill.lasts } : {}) });
    tell(run, true);
  }
  /** A blow of the group's at a weak spot counts for more. */
  const weightOf = (id, monster) => { const w = runOf(id)?.weak; return w && w.id === monster.id && now() < w.until ? 1 + ROLE_SKILLS.dps.more : 1; };

  /** The hunter a champion's kill is put down to: whoever of the group did most, of those near it. Null when nobody is. */
  function patron(c, monster) {
    const run = runOf(c.id);
    if (!run) return null;
    const near = present(run).filter((s) => s.hp > 0 && s.zone === c.zone && far(s, monster) <= PART);
    return near.sort((a, b) => (monster.damageByPlayer?.get(b.id) || 0) - (monster.damageByPlayer?.get(a.id) || 0))[0] || null;
  }
  /** The champions who have a share in what a hunter's group fells there. Only the hired among them learn from it. */
  const sharers = (hunter, monster) => runOf(hunter?.id)?.champions.filter((c) => far(c, monster) <= PART) || [];

  /* ---------- the group as it goes ---------- */

  const alive = (m) => !m.dead && m.hp > 0;

  /* ---------- going on together ---------- */

  /** Whether the boss there is up for these hunters: each party has its own. */
  const bossUp = (run, id) => hooks.outlook?.(finderInstance(id), present(run))?.up !== false;
  /** Where a group could go next: what they queued for and what suits the lowest of them, bosses that are up first, and the hardest of those. */
  function ahead(run) {
    const low = Math.min(...present(run).map(hooks.levelOf), 99);
    return ladder(low).filter((i) => i.suits && i.id !== run.place)
      .map((i) => ({ id: i.id, rank: (bossUp(run, i.id) ? 1000 : 0) + (run.wanted.includes(i.id) ? 500 : 0) + (i.level <= low + 3 ? 200 + i.level : 100 - i.level) }))
      .sort((a, b) => b.rank - a.rank).slice(0, ONWARD).map((i) => i.id);
  }
  /** Those who could be asked: not whoever is down, in the Colosseum, or in line for another group already. */
  const askable = (run) => present(run).filter((s) => s.hp > 0 && !hooks.busy(s) && !hooks.queued?.(s));
  /** Whoever lies where they fell gets the time there is to stand up and say. */
  const lying = (run) => fallen(run).some((who) => !who.champion);
  function choose(run, session, id) {
    const { onward } = run;
    if (!run.endedAt || !onward?.options.includes(id)) throw new ProtocolError('finder', 'Your group cannot go there now.');
    if (session.hp <= 0 || hooks.busy(session)) throw new ProtocolError('finder', 'Get back on your feet first.');
    if (hooks.queued?.(session)) throw new ProtocolError('finder', 'You are in the queue for another group. Leave it to go on with this one.');
    onward.votes.set(keyOf(session), id);
    onward.at ||= now() + ONWARD_MS;
    if (!lying(run) && askable(run).every((s) => onward.votes.has(keyOf(s)))) moveOn(run);
    else tell(run, true);
  }
  /** Off to where most of them want to go, with the champions they had. Who has not said anything stays behind. */
  function moveOn(run) {
    const { votes } = run.onward;
    const going = askable(run).filter((s) => votes.has(keyOf(s)));
    if (!going.length) { run.onward.votes.clear(); run.onward.at = 0; tell(run, true); return; }
    const count = new Map();
    for (const s of going) { const id = votes.get(keyOf(s)); count.set(id, (count.get(id) || 0) + 1); }
    // The first of them all to be named, where as many want one thing as another.
    const instance = [...votes.values()].filter((id) => count.has(id)).sort((a, b) => count.get(b) - count.get(a))[0];
    const roles = Object.fromEntries(going.map((s) => [s.id, run.roles.get(s.id)]));
    const had = standIns(run);
    // Whoever goes on takes along those they have hired.
    const hires = hiredIn(run).map((c) => ({ hire: c.hire, role: c.role, name: c.name, cls: c.classId, owner: going.find((s) => keyOf(s) === c.owner) })).filter((h) => h.owner);
    const places = run.fill ? emptyPlaces([...going.map((s) => ({ id: s.id, roles: [roles[s.id]] })), ...hires.map((h, i) => ({ id: `h${i}`, roles: [h.role] }))], groupOf(instance)) : [];
    const taken = new Set([...runs.values()].filter((r) => r !== run && r.place === instance).flatMap((r) => r.champions.map((c) => c.champion)));
    const kept = places.map((role) => {
      const i = had.findIndex((c) => c.role === role && !taken.has(c.champion));
      const [c] = i < 0 ? [] : had.splice(i, 1);
      return c ? { id: c.champion, role, name: c.name, cls: c.classId } : null;
    });
    const fresh = castChampions(places.filter((_, i) => !kept[i]), random, [...taken, ...kept.filter(Boolean).map((c) => c.id)]);
    const company = kept.map((c) => c || fresh.shift()).filter(Boolean);
    const { made, fill, wanted, partyId, barred } = run;
    const alone = run.people.filter((p) => p.alone).map((p) => p.id);
    const spot = finderInstance(instance);
    const behind = run.people.map((p) => live(p.id)).filter((s) => s && !going.includes(s));
    // The old group is over first: whoever stays behind must hear nothing more of it.
    end(run, true);
    for (const s of behind) {
      send(s, 'finder_run', { over: true, run_id: run.id, notice: `Your group went on to ${spot.name}.` });
      // Out of the party the finder made for them, too: or they could not queue without the others.
      if (made || alone.includes(s.id)) hooks.leaveParty(s);
    }
    const next = begin({ instance, sessions: going, roles, champions: company, hires, partyId, made, alone, fill, wanted, barred });
    // One who came along on the way still parts from the others, though those began as a party of their own.
    for (const p of next.people) p.alone = alone.includes(p.id);
    const group = [...going.map((s) => ({ id: s.id, name: s.name, role: roles[s.id], cls: s.classId || null })), ...hires.map((h) => ({ name: h.name, role: h.role, cls: h.cls, champion: true, hired: true })), ...company.map((c) => ({ name: c.name, role: c.role, cls: c.cls, champion: true }))];
    for (const s of going) send(s, 'finder_enter', { instance, name: spot.name, role: roles[s.id], x: spot.x, z: spot.z, there: inside(next, s), group: group.map(({ id, ...o }) => ({ ...o, you: id === s.id })) });
  }

  /* ---------- hunters who are not there ---------- */

  /** Whether a hunter is no help to their group: gone, somewhere else, or standing about. */
  const absent = (run, p, t = now()) => { const s = live(p.id); return !s || s.gone || !inside(run, s) || t - (s.lastInput ?? t) > IDLE_OUT_MS; };
  function voteOut(run, session, id) {
    const who = run.people.find((p) => p.id === id && p.id !== session.id);
    if (!who) throw new ProtocolError('finder', 'They are not in your group.');
    const need = votesOut(run.people.length - 1, absent(run, who));
    if (!need) throw new ProtocolError('finder', 'Between two hunters, only somebody who is away can be sent out.');
    const votes = run.outs.get(who.key) || new Set();
    run.outs.set(who.key, votes);
    votes.add(keyOf(session));
    if (votes.size < need) tell(run, true);
    else sendOut(run, who);
  }
  function sendOut(run, who) {
    run.barred.add(who.key);
    const s = live(who.id);
    part(run, who, 'Your group sent you out.');
    if (s && (run.made || who.alone)) hooks.leaveParty(s);
  }
  /** Votes are counted again as the group changes: fewer may be enough once somebody has gone, or the hunter they are about is away. */
  function countVotes(run) {
    for (const [key, votes] of [...run.outs]) {
      const who = run.people.find((p) => p.key === key);
      const need = who && votes.size ? votesOut(run.people.length - 1, absent(run, who)) : null;
      if (need && votes.size >= need) sendOut(run, who);
    }
  }
  function look(run, t) {
    const ids = run.roles;
    run.hunters = present(run).filter((s) => s.hp > 0 && s.zone === 'cave' && inside(run, s));
    // Nobody of any other group is in there, and somebody of this one has stirred there lately.
    if (t >= (run.lookedAt || 0)) {
      run.lookedAt = t + 1000;
      const within = hooks.everyone().filter((s) => !s.gone && s.zone === 'cave' && inside(run, s) && (!run.den || (s.denCopy || null) === run.den.id));
      for (const s of within) if (runOf(s.id) === run) run.stirredAt = Math.max(run.stirredAt, s.lastInput ?? t);
      run.alone = t - run.stirredAt < HOLD_IDLE_MS && within.every((s) => runOf(s.id) === run);
      takeIn(run, within);
    }
    const up = run.champions.filter((c) => c.hp > 0);
    run.standing = [...run.hunters, ...up];
    const stirred = run.hunters.some((s) => t - (s.lastInput ?? t) < IDLE_MS);
    run.foes = stirred ? run.monsters.filter((m) => alive(m) && ((m.targetId && ids.has(m.targetId)) || (m.threat?.size && [...m.threat.keys()].some((id) => ids.has(id)))) && run.standing.some((p) => far(p, m) < 32)) : [];
    run.focus = new Map();
    for (const m of run.foes) for (const p of run.standing) if (!p.champion && m.lastAttacker === p.id) run.focus.set(m.id, 1.5);
    const tank = up.find((c) => c.role === 'tank');
    for (const c of up) if (c === tank && c.mind.foe) run.focus.set(c.mind.foe, Math.max(run.focus.get(c.mind.foe) || 0, 1));
    run.leader = run.orders === 'lead' && run.hunters.length ? tank || up[0] || null : null;
    const guide = run.hunters.find((s) => run.roles.get(s.id) === 'tank') || run.hunters[0] || null;
    run.anchor = run.leader && run.hunters.some((s) => far(s, run.leader) < WAIT_FAR * 1.6) ? run.leader : guide;
    run.middle = run.foes[0] || null;
    // Champions go for the marked foe once a hunter is near it, and not for a group that only stands about.
    const target = run.target && run.monsters.find((m) => m.id === run.target && alive(m));
    if (!target) run.target = null;
    run.marked = target && stirred && run.hunters.some((s) => far(s, target) < 32) ? target : null;
    rest(run);
    run.shutWards = run.wards.filter((w) => run.monsters.some((m) => alive(m) && w.crews.includes(m.crew)));
    // Whatever has turned on them is seen to before they go on, though it forgets them for a while: else a leader goes to and fro between it and the next.
    if (run.foes.length) run.loose = run.foes[0].id;
    if (!run.leader || run.foes.length || !stirred) { run.next = null; return; }
    const ready = run.hunters.every((s) => far(s, run.leader) < WAIT_FAR && s.hp > (s.maxHp || 20) * WAIT_HP) && up.length === run.champions.length && up.every((c) => c.hp > c.maxHp * 0.65);
    if (!ready || run.endedAt) { run.next = null; return; }
    if (run.next && alive(run.next)) {
      // No nearer to it for a while: there is no getting at that one.
      const d = far(run.next, run.leader);
      if (!run.nearest || run.nearest.id !== run.next.id || d < run.nearest.d - 1 || far(run.nearest, run.leader) > 3) run.nearest = { id: run.next.id, d, x: run.leader.x, z: run.leader.z, at: t };
      if (t - run.nearest.at < STUCK_MS) return;
      run.passed.set(run.next.id, t);
      run.next = null;
    }
    if (t < run.nextAt) return;
    run.nextAt = t + 900;
    for (const [id, at] of run.passed) if (t - at > PASSED_MS) run.passed.delete(id);
    const loose = !run.passed.has(run.loose) && run.monsters.find((m) => m.id === run.loose && alive(m) && far(m, run.leader) < 32);
    run.next = loose || nextFoe(run, run.leader);
    run.nearest = null;
  }

  /** Where the group last stood in peace: whoever falls stands up again there, not all the way back at the gate. */
  function rest(run) {
    const by = run.leader || run.anchor;
    if (!by || run.foes.length || run.endedAt || Math.hypot(by.x - run.camp.x, by.z - run.camp.z) < CAMP_MOVES) return;
    if (!canStand(denFloor(run.place), by.x, by.z) || run.monsters.some((m) => alive(m) && far(m, by) < CAMP_CLEAR)) return;
    run.campBefore = run.camp;
    run.camp = { x: Math.round(by.x * 10) / 10, z: Math.round(by.z * 10) / 10 };
  }
  /** Whether somebody of a group stands where it rests, or rested just before: their screen may not have heard of the new place yet. */
  function restsAt(session, x, z) {
    const run = runOf(session.id);
    return !!run && !run.endedAt && [run.camp, run.campBefore].some((c) => c && Math.hypot(c.x - x, c.z - z) < 4);
  }

  /** Where a leading champion goes next: the nearest foe by the way there. Those that have come back since the group felled them are left be, while there are others. */
  function nextFoe(run, c) {
    const f = denFloor(run.place);
    const near = run.monsters.filter(alive).map((m) => ({ m, d: far(m, c) })).sort((a, b) => a.d - b.d);
    const fresh = near.filter(({ m }) => !run.down.has(m.id) && !run.passed.has(m.id));
    // First whatever holds a ward shut, and the boss once the way is open; then anything else; then whoever has come back.
    const holds = new Set(run.shutWards.flatMap((w) => w.crews));
    for (const list of [fresh.filter(({ m }) => holds.has(m.crew) || m.type === run.goal.type), fresh, near.filter(({ m }) => run.down.has(m.id))]) {
      const at = new Map();
      for (const { m } of list) {
        const k = nearestSquare(f, m.x, m.z, m.type === run.goal.type ? 26 : 3);
        if (k >= 0 && !at.has(k)) at.set(k, m);
      }
      const k = nearestByWay(f, c.x, c.z, at, run.shut);
      if (k >= 0) return at.get(k);
    }
    return null;
  }

  function tick(t = now()) {
    const dt = Math.min(0.2, Math.max(0, (t - (last || t)) / 1000));
    last = t;
    for (const run of [...runs.values()]) {
      for (const p of [...run.people]) {
        const s = live(p.id);
        if (!s || s.gone) p.awayAt ||= t;
        else p.awayAt = 0;
        const here = !!s && inside(run, s);
        if (here) { p.outAt = 0; p.been = true; } else p.outAt ||= t;
        if (p.awayAt && t - p.awayAt > RUN_AWAY_MS) part(run, p);
        else if (!p.awayAt && t - p.outAt > (run.endedAt && p.been ? 15_000 : RUN_OUT_MS) && p.outAt) {
          part(run, p, run.endedAt ? '' : 'You were away from your group too long.');
          // Strangers do not stay in a party with nobody they are with: they could not even queue without its leader.
          if (p.alone && s) hooks.leaveParty(s);
        }
      }
      if (runs.has(run.id) && t >= (run.voteAt || 0)) { run.voteAt = t + 1000; countVotes(run); }
      if (!runs.has(run.id)) continue;
      if (run.endedAt && t - run.endedAt > RUN_OVER_MS) { end(run); continue; }
      if (run.onward?.at && t >= run.onward.at) { moveOn(run); continue; }
      look(run, t);
      help(run, t, dt);
      // With nobody of the group about, they wait where they are and mend.
      for (const c of run.champions) {
        // After a long tick they take their steps one by one all the same, or they would walk past every corner.
        const steps = Math.max(1, Math.ceil(dt / 0.07));
        for (let i = 0; i < steps; i++) champions.turn(run, c, t, dt / steps);
        hooks.dirty(c);
      }
      if (t - run.toldAt >= TELL_MS) tell(run);
    }
  }

  /* ---------- what the screens are told ---------- */

  function view(run, id) {
    const t = now();
    const boss = run.goal.need === 1 ? run.monsters.find((m) => m.type === run.goal.type) : null;
    const guards = run.monsters.filter((m) => m.type !== run.goal.type || run.goal.need > 1);
    const me = run.people.find((p) => p.id === id);
    const [ward] = run.shutWards;
    const after = (who) => run.foes.filter((m) => m.targetId === who).length;
    const help = (who) => { const h = run.helping.get(who); return h ? { help: { by: (h.by || h.sent).name, done: h.by ? Math.round((h.done / HELP_MS) * 10) / 10 : 0 } } : {}; };
    const face = (who, extra) => ({ ...extra, ...(after(extra.id) ? { on: after(extra.id) } : {}), ...help(extra.id), hp: Math.max(0, Math.round(who?.hp ?? 0)), max_hp: Math.round(who?.maxHp || 20) });
    const members = [
      ...run.people.map((p) => {
        const s = live(p.id);
        return face(s, { id: p.id, name: p.name, cls: p.cls, role: p.role, you: p.id === id, ...(s ? { level: hooks.levelOf(s), here: inside(run, s), ...(t - (s.lastInput ?? t) > IDLE_OUT_MS ? { idle: true } : {}) } : { away: true, here: false }), ...(run.outs.get(p.key)?.size ? { out: run.outs.get(p.key).size, ...(run.outs.get(p.key).has(me?.key) ? { out_you: true } : {}) } : {}) });
      }),
      ...run.champions.map((c) => face(c, { id: c.id, name: c.name, title: c.title, cls: c.classId, role: c.role, champion: true, ...(c.hire ? { hired: true } : {}), level: c.level, here: true, ...(c.hp <= 0 ? { up_in: Math.ceil(Math.max(0, c.mind.upAt - t) / 1000) } : {}) })),
    ].sort((a, b) => FINDER_ROLES.indexOf(a.role) - FINDER_ROLES.indexOf(b.role));
    return {
      run_id: run.id, instance: run.place, orders: run.orders, open: run.champions.length > 0 && !run.endedAt, members,
      ...(run.target ? { target: run.target } : {}), camp: [run.camp.x, run.camp.z],
      goal: { ...run.goal }, felled: run.felled, fighting: run.foes.length > 0, left: guards.filter(alive).length,
      boss: boss ? { up: alive(boss), hp: Math.max(0, boss.hp), max_hp: boss.maxHp, fighting: alive(boss) && run.foes.includes(boss) } : null,
      // The next ward that is shut, and how many still hold it.
      ...(ward && !run.endedAt ? { ward: run.monsters.filter((m) => alive(m) && ward.crews.includes(m.crew)).length } : {}),
      ...(run.endedAt ? { done: true, took: run.endedAt - run.at, sheet: sheetsOf(run, id), ...(me?.mark ? { mark: me.mark } : {}), ...(run.onward?.options.length ? { onward: { options: run.onward.options, votes: Object.fromEntries(run.onward.options.map((o) => [o, run.people.filter((p) => run.onward.votes.get(p.key) === o).map((p) => p.name)])), you: run.onward.votes.get(me?.key) || null } } : {}) } : {}),
    };
  }
  /** What everybody did, hunters and champions alike. */
  const sheetsOf = (run, id) => [...run.people, ...run.champions].map((who) => {
    const s = (run.final || run.stats).get(who.key || who.id) || blank();
    return { name: who.name, cls: who.cls || who.classId, role: who.role, champion: !!who.champion, ...(who.hire ? { hired: true } : {}), you: who.id === id, dealt: Math.round(s.dealt), mended: Math.round(s.mended), taken: Math.round(s.taken), falls: s.falls };
  }).sort((a, b) => FINDER_ROLES.indexOf(a.role) - FINDER_ROLES.indexOf(b.role) || b.dealt - a.dealt);

  /** The clock goes along, and does not count as something new. */
  function tell(run, force = false, notice = '', except = []) {
    run.toldAt = now();
    const t = now();
    for (const p of run.people) {
      const s = live(p.id);
      if (!s) continue;
      const data = view(run, p.id);
      const key = JSON.stringify(data);
      if (!force && run.told.get(p.id) === key) continue;
      run.told.set(p.id, key);
      const boss = run.goal.need === 1 ? run.monsters.find((m) => m.type === run.goal.type) : null;
      send(s, 'finder_run', { ...data, elapsed: (run.endedAt || t) - run.at, ...(boss && !alive(boss) && !run.endedAt ? { boss_in: Math.max(0, (boss.respawnAt || t) - t) } : {}), ...(t < (run.rests.get(p.key) || 0) ? { skill_in: run.rests.get(p.key) - t } : {}), ...(run.onward?.at ? { onward_in: Math.max(0, run.onward.at - t) } : {}), ...(notice && !except.includes(p.id) ? { notice } : {}) });
    }
  }

  /** A hunter who was in a group comes back into the world: into their place, and their party. */
  function resume(session) {
    for (const run of runs.values()) {
      const p = run.people.find((x) => x.key === keyOf(session));
      if (!p) continue;
      if (p.id !== session.id) {
        byId.delete(p.id);
        run.roles.delete(p.id);
        p.id = session.id;
        run.roles.set(p.id, p.role);
        byId.set(p.id, run);
      }
      const away = p.awayAt;
      p.offer = null;
      p.awayAt = 0;
      regroup(run);
      tell(run, true, away ? `${p.name} is back.` : '');
      return true;
    }
    return false;
  }
  /** The hunters of a group that was made by the finder are one party for as long as it lasts. */
  function regroup(run) {
    const here = present(run);
    if (here.length < 2) return;
    const parties = here.map((s) => hooks.partyOf(s.id));
    if (parties.every((p) => p && p === parties[0])) return;
    // Somebody has found a party of their own meanwhile: theirs to keep.
    if (parties.some((p) => p && p.members.some((m) => runOf(m.id) !== run))) return;
    try { run.partyId = hooks.formParty(here.map((s) => s.id), parties.find(Boolean)?.leader || here[0].id, groupOf(run.place).size > FINDER_SIZE)?.id || run.partyId; } catch { /* They go on as they are. */ }
  }

  function handle(session, msg) {
    const run = runOf(session.id);
    if (!run) throw new ProtocolError('finder', 'You are not in a group.');
    if (msg.type === 'finder_leave') {
      const me = run.people.find((p) => p.id === session.id);
      const strangers = run.made || me.alone;
      // A friend who does not want to be in it is not taken in again.
      run.strayed.add(me.key);
      leave(session);
      if (strangers) hooks.leaveParty(session);
    } else if (msg.type === 'finder_orders') {
      if (!RUN_ORDERS.includes(msg.orders) || !run.champions.length || run.endedAt) return;
      run.orders = msg.orders;
      run.next = null;
      tell(run, true, `${session.name}: ${msg.orders === 'lead' ? 'lead on' : 'stay with us'}.`);
    } else if (msg.type === 'finder_mark') {
      if (run.endedAt) return;
      const foe = run.monsters.find((m) => m.id === String(msg.monster_id || '') && alive(m));
      if (!foe) throw new ProtocolError('finder', 'Choose one of the foes in here first.');
      // The same one again takes the mark off.
      run.target = run.target === foe.id ? null : foe.id;
      run.marked = null;
      tell(run, true);
    } else if (msg.type === 'finder_role_skill') roleSkill(run, session, String(msg.monster_id || ''));
    else if (msg.type === 'finder_stand') stand(run, session);
    else if (msg.type === 'finder_next') choose(run, session, String(msg.instance || ''));
    else if (msg.type === 'finder_out') voteOut(run, session, String(msg.id || ''));
    else if (msg.type === 'finder_champions') {
      if (run.endedAt || run.people.length + run.champions.length >= groupOf(run.place).size) return;
      run.fill = true;
      const came = fillPlaces(run);
      if (came.length) tell(run, true, `${session.name} called for champions: ${came.join(' and ')}.`);
    } else if (msg.type === 'finder_return') {
      if (session.hp <= 0 || hooks.busy(session)) throw new ProtocolError('finder', 'Get back on your feet first.');
      const { id, name, x, z } = place(run);
      send(session, 'finder_enter', { instance: id, name, role: run.roles.get(session.id), x, z, there: inside(run, session), again: true, group: [] });
    }
  }

  return {
    begin, join, holdsDown, restsAt, staying, leave, openings, fits, tick, handle, resume, runOf, roleOf, dealt, hurt, mended, weightOf, gone, patron, sharers, runs, tell,
    cast,
    /** One of a hunter's hired has gained a level where they stand. */
    refit: (c, record) => { champions.refit(c, record); hooks.dirty(c); },
    /** Which of a hunter's hired are out with them. */
    hiredBy: (session) => hiredIn(runOf(session?.id) || { champions: [] }).filter((c) => c.owner === keyOf(session)),
    champion: (id) => runOf(id)?.champions.find((c) => c.id === id) || null,
    /** Every champion there is, and those that are on their feet. */
    company: () => [...runs.values()].flatMap((r) => r.champions),
    fighters: () => [...runs.values()].flatMap((r) => r.champions.filter((c) => c.hp > 0)),
    /** Less from every blow for whoever holds the front. */
    guardOf: (id) => ROLE_EFFECTS[roleOf(id)]?.guard || 0,
    mendOf: (id) => ROLE_EFFECTS[roleOf(id)]?.mend || 0,
    size: (id) => groupOf(id).size, emptyPlaces: (members, id) => emptyPlaces(members, groupOf(id)),
  };
}

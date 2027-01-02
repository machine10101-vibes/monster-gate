import { inFishingCharter } from '../src/data/fishingCharter.js';
import { INSTANCES, instanceAt } from '../src/data/instances.js';
import { isRaid, raidHealth } from '../src/data/raids.js';

/**
 * Every instance is its own for each hunter, or for each party: whoever walks into one alone has it to themselves, and only
 * those of one party (or one group of the Group Finder) are in there together. All of them stand on the same ground, so what
 * keeps them apart is a mark, `denCopy`, on every hunter, monster, rock, fire and thing on the floor (samePlace in
 * server/protocol.js). The first copy of an instance is the world's own set of monsters, whose mark is null; others are made
 * from it as they are needed, with ids of their own ("yetiking_0@d7").
 *
 * What was done in a copy stays done: who goes out and comes back finds it as they left it, with the boss due back when he
 * is due back. An empty copy goes once everything in it stands again (KEEP_MS at the soonest), so a new one gives nobody
 * anything that waiting would not.
 */
export const KEEP_MS = 180_000;
/** Parties are looked through for hunters who belong together, or no longer do, this often. */
const SORT_MS = 400;
const SWEEP_MS = 1000;

const LASTING = ['id', 'type', 'name', 'maxHp', 'rowHp', 'many', 'level', 'blowMul', 'dmg', 'speed', 'aggro', 'passive', 'zone', 'respawn', 'homeX', 'homeY', 'homeZ', 'pen', 'crew', 'roam', 'roamR', 'customSpawn', 'drops'];
const baseId = (id) => String(id).split('@')[0];
const homeOf = (m) => [m.homeX ?? m.x, m.homeZ ?? m.z];

function freshMonster(m, copy) {
  const out = { respawnAt: 0, yaw: 0 };
  for (const k of LASTING) if (m[k] !== undefined) out[k] = m[k];
  return Object.assign(out, { id: `${baseId(m.id)}@${copy}`, denCopy: copy, hp: m.maxHp, x: m.homeX ?? m.x, y: m.homeY ?? m.y, z: m.homeZ ?? m.z });
}
const freshNode = (n, copy) => ({ ...n, id: `${baseId(n.id)}@${copy}`, denCopy: copy, type: n.home || n.type, ready: true, busy: false, respawnAt: 0 });

/**
 * hooks: now(); monsters() and nodes(), the world's lists; add({ monsters, nodes }) and remove(set of both) to change them;
 * partyOf(id); live(id); runOf(id), the group of the finder a hunter is in; lying(copy id, instance), whether something of
 * somebody's lies on the floor there; moved(session, why), when a hunter who is inside has been put into another copy;
 * changed(monster), when one has more health or less than it had.
 */
export function createDenCopies(hooks) {
  const { now } = hooks;
  const partyOf = hooks.partyOf || (() => null);
  const runOf = hooks.runOf || (() => null);
  const live = hooks.live || (() => null);
  /** { id, inst, monsters, nodes, inside: Set of hunter ids, emptyAt, usedAt, run } */
  const copies = new Set();
  /** hunter id -> the copy they stand in, and since when. */
  const where = new Map();
  /** Whether a single monster rules an instance, once looked up. */
  let ruled = new Map();
  /** `${instance}|${hunter}` -> the copy they were last in. */
  const held = new Map();
  let seq = 0;
  let sortAt = 0;
  let sweepAt = 0;

  const keyOf = (s) => s.charId || s.userId || s.id;
  const heldKey = (inst, s) => `${inst.id}|${keyOf(s)}`;
  const at = (id) => where.get(id)?.copy || null;
  const own = (list, inst) => list.filter((m) => !m.denCopy && m.zone === 'cave' && inst.contains(...homeOf(m)));
  const placeOf = (s) => (s.zone !== 'cave' || inFishingCharter(s.x, s.z) ? null : at(s.id)?.inst.contains(s.x, s.z) ? at(s.id).inst : instanceAt(s.x, s.z));

  /* ---------- who belongs together ---------- */

  /** Everybody who may be in an instance with this hunter: their party, and their group of the finder if it is in there. */
  function company(id, inst) {
    const ids = new Set([id, ...(partyOf(id)?.members || []).map((m) => m.id)]);
    for (const who of [...ids]) {
      const run = runOf(who);
      if (run?.place === inst.id) for (const p of run.people) ids.add(p.id);
    }
    return ids;
  }
  const runIn = (ids, inst) => { for (const id of ids) { const run = runOf(id); if (run?.den && run.place === inst.id) return run; } return null; };

  /* ---------- the copies ---------- */

  function make(inst, from = null) {
    const bare = ![...copies].some((c) => c.inst === inst && c.id === null);
    const id = bare ? null : `d${(++seq).toString(36)}`;
    const copy = { id, inst, monsters: own(hooks.monsters(), inst), nodes: own(hooks.nodes(), inst), inside: new Set(), emptyAt: now(), usedAt: now(), run: null };
    if (id) {
      copy.monsters = copy.monsters.map((m) => freshMonster(m, id));
      copy.nodes = copy.nodes.map((n) => freshNode(n, id));
      hooks.add(copy);
    }
    copies.add(copy);
    if (from) take(copy, from);
    return copy;
  }
  /** A copy as another one stands: for whoever leaves a party in the middle of it. */
  function take(copy, from) {
    const was = new Map([...from.monsters, ...from.nodes].map((m) => [baseId(m.id), m]));
    for (const m of copy.monsters) {
      const o = was.get(baseId(m.id));
      if (!o) continue;
      if (o.rowHp) Object.assign(m, { rowHp: o.rowHp, many: o.many, maxHp: o.maxHp });
      Object.assign(m, { hp: o.hp, dead: !!o.dead, respawnAt: o.respawnAt || 0, x: o.x, y: o.y, z: o.z, yaw: o.yaw || 0, state: 'idle' });
      if (o.deathId) m.deathId = o.deathId;
      if (o.damageByPlayer instanceof Map) m.damageByPlayer = new Map(o.damageByPlayer);
    }
    for (const n of copy.nodes) {
      const o = was.get(baseId(n.id));
      if (o) Object.assign(n, { type: o.type, ready: o.ready && !o.busy, respawnAt: o.busy ? now() + (o.respawn || 12) * 1000 : o.respawnAt });
    }
  }
  /** The world's own set stands as it did on the first day, for whoever comes next. */
  function restore(copy) {
    for (const m of copy.monsters) {
      const [x, z] = homeOf(m);
      if (m.rowHp) Object.assign(m, { maxHp: m.rowHp, many: 1 });
      Object.assign(m, { hp: m.maxHp, dead: false, respawnAt: 0, x, y: m.homeY ?? m.y, z, yaw: 0, state: 'idle', controllerId: null, threat: null, targetId: null, challenged: null, special: null, felBolt: null, spikes: null, stunUntil: 0, slowUntil: 0, damageByPlayer: new Map(), arrowsByPlayer: null });
    }
  }
  const bossOf = (copy) => { const all = copy.monsters.filter((m) => m.type === copy.inst.boss); return all.length === 1 ? all[0] : null; };
  const up = (copy) => !bossOf(copy)?.dead;
  const free = (copy, ids) => !(copy.run && !copy.run.people.some((p) => ids.has(p.id))) && [...copy.inside].every((id) => ids.has(id));
  const heldOf = (inst, sessions) => sessions.map((s) => held.get(heldKey(inst, s)));
  const downOf = (list) => list.filter((c) => c && copies.has(c) && !up(c)).sort((a, b) => (bossOf(a)?.respawnAt || 0) - (bossOf(b)?.respawnAt || 0))[0] || null;

  /** The copy for hunters about to go in, from those they have been in; or null, for a new one. */
  function known(inst, sessions, ids) {
    const mine = heldOf(inst, sessions);
    const mates = [...ids].map(live).filter((s) => s && !sessions.includes(s)).map((s) => held.get(heldKey(inst, s)));
    const usable = [...new Set([...mine, ...mates])].filter((c) => c && copies.has(c) && free(c, ids)).sort((a, b) => b.usedAt - a.usedAt);
    const ready = usable.find(up);
    if (ready) return ready;
    // Somebody among them has not been in there: the boss they have not fought is there for them, and so for all.
    if (mine.some((c) => !c)) return null;
    return usable.sort((a, b) => (bossOf(a)?.respawnAt || 0) - (bossOf(b)?.respawnAt || 0))[0] || null;
  }
  /** Where the company of a hunter who is inside, or is about to be, is to be found; or null. */
  function meeting(inst, ids, leader) {
    const run = runIn(ids, inst);
    if (run) return run.den;
    const here = [...ids].filter((id) => at(id)?.inst === inst);
    if (here.includes(leader)) return at(leader);
    return here.sort((a, b) => where.get(a).since - where.get(b).since).map(at)[0] || null;
  }

  function leave(session) {
    const copy = at(session.id);
    if (!copy) return;
    where.delete(session.id);
    copy.inside.delete(session.id);
    copy.usedAt = now();
    if (!copy.inside.size) copy.emptyAt = now();
  }
  function enter(session, copy, since = now()) {
    leave(session);
    where.set(session.id, { copy, since });
    copy.inside.add(session.id);
    copy.usedAt = now();
    held.set(heldKey(copy.inst, session), copy);
    session.denCopy = copy.id;
  }
  function shift(session, copy, why) {
    enter(session, copy, where.get(session.id)?.since);
    hooks.moved?.(session, copy, why);
  }

  /** Put a hunter into the copy they belong in, by where they stand. Whether they have come into an instance, or out of one. */
  function settle(session) {
    const inst = placeOf(session);
    const cur = at(session.id);
    if ((cur?.inst || null) === inst) return false;
    if (!inst) {
      leave(session);
      session.denCopy = null;
      return true;
    }
    const ids = company(session.id, inst);
    const last = held.get(heldKey(inst, session));
    let copy = meeting(inst, ids, partyOf(session.id)?.leader) || known(inst, [session], ids);
    // Somebody they have parted from is in the one they knew: theirs goes on from there.
    copy ||= make(inst, last && copies.has(last) ? last : null);
    enter(session, copy);
    return true;
  }

  /** Who has joined a party while inside goes to them, and who has left one goes on alone. */
  function sort() {
    for (const [id, { copy }] of [...where]) {
      const session = live(id);
      if (!session) { leave({ id }); continue; }
      const ids = company(id, copy.inst);
      const with_ = meeting(copy.inst, ids, partyOf(id)?.leader);
      if (with_ && with_ !== copy) { shift(session, with_, 'joined'); continue; }
      if (copy.inside.size < 2) continue;
      // The group whose copy it is stays; else whoever has been in there longest, and theirs.
      const first = copy.run && [...copy.inside].find((who) => copy.run.people.some((p) => p.id === who));
      const [host] = first ? [first] : [...copy.inside].sort((a, b) => where.get(a).since - where.get(b).since);
      if (!company(host, copy.inst).has(id)) shift(session, make(copy.inst, copy), 'parted');
    }
  }

  /** A raid's monsters are met as the number of hunters in there calls for (src/data/raids.js): those nobody has laid a hand on yet. */
  function match(copy) {
    if (!isRaid(copy.inst.id)) return;
    const k = raidHealth(copy.inside.size);
    for (const m of copy.monsters) {
      if ((m.many || 1) === k || m.dead || m.hp !== m.maxHp || m.damageByPlayer?.size) continue;
      m.rowHp ??= m.maxHp;
      m.many = k;
      m.hp = m.maxHp = Math.round(m.rowHp * k);
      hooks.changed?.(m);
    }
  }

  function drop(copy) {
    copies.delete(copy);
    for (const [key, c] of held) if (c === copy) held.delete(key);
    if (copy.id) hooks.remove(copy);
    else restore(copy);
  }
  function sweep(t) {
    for (const copy of [...copies]) {
      if (copy.inside.size || copy.run || t - copy.emptyAt < KEEP_MS) continue;
      if (copy.monsters.some((m) => m.dead) || copy.nodes.some((n) => !n.ready) || hooks.lying?.(copy.id, copy.inst)) continue;
      drop(copy);
    }
  }

  return {
    settle, leave, sort, sweep, company,
    tick(t = now()) {
      if (t >= sortAt) { sortAt = t + SORT_MS; sort(); for (const copy of copies) if (copy.inside.size) match(copy); }
      if (t >= sweepAt) { sweepAt = t + SWEEP_MS; sweep(t); }
    },
    of: (id) => at(id),
    /** A copy for a group of the finder: theirs from when it is marked with their run until they part (`release`). */
    reserve(instance, sessions) {
      const inst = INSTANCES.find((i) => i.id === instance);
      const ids = new Set(sessions.flatMap((s) => [...company(s.id, inst)]));
      // Whoever is in there with somebody who is not coming along goes on in another.
      const mine = heldOf(inst, sessions);
      const copy = known(inst, sessions, ids) || make(inst, mine.every((c) => c && copies.has(c)) ? mine[0] : null);
      sortAt = 0;
      return copy;
    },
    release(copy, run) {
      if (copy.run !== run) return;
      copy.run = null;
      if (!copy.inside.size) copy.emptyAt = now();
    },
    /** The boss as these hunters would find him: { up, backAt }, or null where no single monster rules (the mine, the Deeps). */
    outlook(inst, sessions) {
      const real = inst.instance || inst;
      if (!ruled.has(real)) ruled.set(real, own(hooks.monsters(), real).filter((m) => m.type === real.boss).length === 1);
      if (!ruled.get(real)) return null;
      const here = sessions.length === 1 ? at(sessions[0].id) : null;
      const ids = new Set(sessions.map((s) => s.id));
      const copy = here?.inst === real ? here : sessions.length ? known(real, sessions, ids) : null;
      let boss = copy && bossOf(copy);
      // Occupied copies are not walked into, but a new one from what they held still has those kills done.
      if (!copy && sessions.length && sessions.every((s) => held.get(heldKey(real, s)))) {
        const down = downOf(heldOf(real, sessions));
        if (down) boss = bossOf(down);
      }
      return boss?.dead ? { up: false, backAt: boss.respawnAt } : { up: true, backAt: 0 };
    },
    /** The marks of the copies nobody is in: nothing stirs there. */
    sleeping() {
      const out = new Set();
      for (const c of copies) if (c.id && !c.inside.size) out.add(c.id);
      return out;
    },
    /** The guild master has changed what lives or grows in the instances: so does every copy. */
    refresh() {
      ruled = new Map();
      for (const copy of copies) {
        const gone = { monsters: [], nodes: [] };
        const come = { monsters: [], nodes: [] };
        for (const [kind, fresh] of [['monsters', freshMonster], ['nodes', freshNode]]) {
          const now_ = own(hooks[kind](), copy.inst);
          const ids = new Set(now_.map((m) => m.id));
          if (copy.id) {
            const have = new Set(copy[kind].map((m) => baseId(m.id)));
            gone[kind] = copy[kind].filter((m) => !ids.has(baseId(m.id)));
            come[kind] = now_.filter((m) => !have.has(m.id)).map((m) => fresh(m, copy.id));
            copy[kind].splice(0, copy[kind].length, ...copy[kind].filter((m) => !gone[kind].includes(m)), ...come[kind]);
          } else copy[kind].splice(0, copy[kind].length, ...now_);
        }
        if (copy.id) { hooks.remove(gone); hooks.add(come); }
      }
    },
    copies,
  };
}

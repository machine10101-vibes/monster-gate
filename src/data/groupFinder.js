import { BELLWARDEN_DEN } from './bellwardenDen.js';
import { BUDGE_NEST } from './budgeNest.js';
import { CAS_DENS } from './casindoraDens.js';
import { GRIMTHRESH_DEN } from './grimthreshDen.js';
import { INSTANCES, instanceLevel, hunterRecommendation, tieredInstances } from './instances.js';
import { MORROW_DEN } from './morrowgauntDen.js';
import { PIRATE_COVE } from './pirateCove.js';
import { DEN_LANDINGS } from './portals.js';
import { QUAGMAW_DEN } from './quagmawDen.js';
import { SKYREND_DEN } from './skyrendDen.js';
import { SOBEKAR_DEN } from './sobekarDen.js';
import { SUNLESS_COURT } from './sunlessCourt.js';
import { DAWN_THRONE, HELL_THRONE } from './throneHalls.js';
import { TIDE_DEN } from './tideDen.js';
import { VARKARN_DEN } from './varkarnDen.js';
import { RAID_SIZE, RAID_SLOTS, isRaid } from './raids.js';
import { VELTHRA_DEN } from './velthraDen.js';

/**
 * The Group Finder: hunters queue for instances, alone or as a party, and World 1 makes groups of them
 * (server/groupFinder.js). What both sides must agree on is here, with the matching itself.
 *
 * A party in the queue is one ticket, and is never split: { id, members: [{ id, roles }], instances, full, fill, queuedAt }.
 * `full` waits for four hunters in their places; `fill` lets champions (src/data/champions.js) take the places nobody
 * has come for, so that every sign-up comes to a group; with neither, two hunters are enough. Short of four, those who
 * want champions and those who want hunters only are not put together: one of them would not get what they asked for.
 *
 * `hires` are the hunters for hire somebody on the ticket brings along (src/data/hirelings.js): [{ id, roles, hire, owner,
 * name, cls }]. They hold places of their own as a member of the party would, and answer no ready check.
 */
export const FINDER_ROLES = ['tank', 'healer', 'dps'];
export const FINDER_ROLE_LABEL = { tank: 'Tank', healer: 'Healer', dps: 'Damage' };
/** A full group: one tank, one healer, two damage dealers. */
export const FINDER_SLOTS = { tank: 1, healer: 1, dps: 2 };
export const FINDER_SIZE = 4;
/** What a full group is made of in this instance: a raid (src/data/raids.js) takes ten. */
const PARTY_GROUP = { size: FINDER_SIZE, slots: FINDER_SLOTS };
const RAID_GROUP = { size: RAID_SIZE, slots: RAID_SLOTS };
export const groupOf = (instance) => (isRaid(instance) ? RAID_GROUP : PARTY_GROUP);
/** The largest group any of these instances takes, and the smallest. */
export const mostOf = (instances) => Math.max(0, ...instances.map((id) => groupOf(id).size));
export const leastOf = (instances) => Math.min(...instances.map((id) => groupOf(id).size));
/** A quick group goes at once with four, and with two or three once somebody in it has waited this long. */
export const QUICK_WAIT_MS = 30_000;
/** How long everyone has to say they are ready, and how long a party has to choose its roles. */
export const READY_MS = 40_000;
export const ROLES_MS = 45_000;
/** Turning a group down, or letting its ready check run out, keeps a hunter out of the queue this long. */
export const LOCK_MS = 60_000;
/** How long hunters wait for others before champions take the empty places: when nobody else was there to be told of the group, and when somebody was. */
export const CHAMPIONS_ALONE_MS = 10_000;
export const CHAMPIONS_MS = 30_000;
export const championsWait = (ticket) => (ticket.told?.size ? CHAMPIONS_MS : CHAMPIONS_ALONE_MS);

/**
 * What a role does in an instance (server/finderRuns.js). A tank's blows weigh `threat` times as much with a monster,
 * and one that is after somebody else turns to the tank who strikes it; a tank takes `guard` less from every blow. A
 * healer's mending of others is `mend` stronger. Damage dealers bring their blows.
 */
export const ROLE_EFFECTS = { tank: { threat: 4, guard: 0.2 }, healer: { mend: 0.25 }, dps: {} };
export const ROLE_LINE = {
  tank: 'Monsters you strike turn on you. You take 20% less damage.',
  healer: 'Your heals on others are 25% stronger.',
  dps: 'Bring them down before they bring you down.',
};
/**
 * What a hunter in a group can do for it, whatever their class: one skill for each role, with a rest after it (`rest`).
 * World 1 does it (server/finderRuns.js); every foe or hunter within `reach` counts.
 *   tank     every foe in the fight turns on them and stays with them for `lasts`
 *   healer   everybody is mended by `share` of their health, and whoever has fallen is up again
 *   dps      one foe takes `more` from every blow of the group for `lasts`
 */
export const ROLE_SKILLS = {
  tank: { name: 'Challenge', reach: 16, lasts: 5000, rest: 20_000, line: 'Every foe that fights your group turns on you, and stays on you for 5 seconds.' },
  healer: { name: 'Circle of Light', reach: 18, share: 0.25, rest: 35_000, line: 'Mends a quarter of everybody\'s health, and gets the fallen back on their feet.' },
  dps: { name: 'Weak Spot', reach: 28, more: 0.15, lasts: 8000, rest: 30_000, line: 'Your group\'s blows do 15% more to one foe for 8 seconds.' },
};
/** Helping up somebody who has fallen: from how near, how long it takes, and with how much of their health they stand. */
export const HELP_REACH = 2.6;
export const HELP_MS = 3000;
export const HELP_HP = 0.4;
/** A group under way: how long a place is kept for a hunter whose connection is lost, and for one who has left the instance. */
export const RUN_AWAY_MS = 180_000;
export const RUN_OUT_MS = 600_000;
/** How long a group stays together once its work is done. */
export const RUN_OVER_MS = 300_000;
/** Going on together once the work is done: how many instances they are shown, and how long the others have after the first has chosen. */
export const ONWARD = 3;
export const ONWARD_MS = 20_000;
/** A hunter who has done nothing for this long, has lost the connection or is somewhere else can be voted out by one alone. */
export const IDLE_OUT_MS = 60_000;
/** How many of the others it takes to vote a hunter out of a group: null when they cannot, being one against one. */
export const votesOut = (others, absent) => (absent ? 1 : others >= 2 ? 2 : null);
/** What a champion is told: to stay with the hunters, or to go on ahead. */
export const RUN_ORDERS = ['follow', 'lead'];

/** What a class can do for a group. Only a Paladin's prayers mend somebody else (src/systems/skillcast.js healTargeted). */
const CLASS_ROLES = { warrior: ['tank', 'dps'], paladin: ['tank', 'healer', 'dps'], ranger: ['dps'], mage: ['dps'], rogue: ['dps'] };
export const rolesFor = (cls) => CLASS_ROLES[cls] || FINDER_ROLES;
/** The role a hunter of this class is offered first. */
export const firstRole = (cls) => ({ warrior: 'tank', paladin: 'healer' })[cls] || 'dps';

/** Every instance a group can be taken to, with the spot just inside its gate, and the one just outside it (`out`). */
export const FINDER_INSTANCES = INSTANCES.flatMap((i) => {
  const gate = DEN_LANDINGS.find((d) => d.id.endsWith('-in') && i.contains(d.x, d.z));
  const out = gate && DEN_LANDINGS.find((d) => d.id === gate.id.replace(/-in$/, '-out'));
  return gate ? [{ id: i.id, name: i.name, land: i.land, boss: i.boss, instance: i, x: gate.x, z: gate.z, out: out ? { x: out.x, z: out.z } : null }] : [];
});
const BY_ID = new Map(FINDER_INSTANCES.map((d) => [d.id, d]));
export const finderInstance = (id) => BY_ID.get(id) || null;

/**
 * The hunter level each instance is for, as its gate says ("For hunters of level 65 and up"). Monsters' levels go far
 * past the highest a hunter reaches, so they say nothing about who can go in. Five gates name no level: the sewers and
 * the Darksycle Cave go by their boss, the Deep Mine by the Deeps, whose beetles it shares, and the first two great dens
 * by the Drowned Grotto, which comes next.
 */
const GATES = {
  budge: BUDGE_NEST, dawnthrone: DAWN_THRONE, hellthrone: HELL_THRONE, sobekar: SOBEKAR_DEN, piratecove: PIRATE_COVE, sunlesscourt: SUNLESS_COURT,
  tide: TIDE_DEN, varkarn: VARKARN_DEN, morrow: MORROW_DEN, velthra: VELTHRA_DEN, bellwarden: BELLWARDEN_DEN, skyrend: SKYREND_DEN, quagmaw: QUAGMAW_DEN, grimthresh: GRIMTHRESH_DEN,
};
const UNSAID = { sewers: 3, darksycle: 7, volcano: 55, ice: 55, mine: CAS_DENS.deeps.level };
const levelAtGate = (id) => UNSAID[id] || (GATES[id] || CAS_DENS[id]).level;
/** The highest level a hunter reaches (src/data/gathering.js MAX_LEVEL). */
const TOP = 99;
// With tiering off the original gates keep their authored recommendations.
export function finderLevel(id) {
  return hunterRecommendation(finderInstance(id).instance) ?? Math.min(TOP, levelAtGate(id));
}

/** An instance is within reach up to this many levels above the hunter; a group makes up for some. */
const REACH = 10;
/** Only the original ladder guarantees starter encounters. */
const GENTLEST = 3;
/** Every instance, the easiest first, and whether it is within reach of a hunter of this level. */
export function ladder(level) {
  const active = tieredInstances();
  return FINDER_INSTANCES.map((i) => ({ ...i, level: finderLevel(i.id), bossLevel: instanceLevel(i.instance) }))
    .sort((a, b) => a.level - b.level || a.bossLevel - b.bossLevel || a.name.localeCompare(b.name))
    .map((i, n) => {
      // Apply reach before capping. A level 89 hunter is not ten levels below a 330 boss.
      const minimum = active ? Math.min(TOP, i.bossLevel - REACH) : i.level - REACH;
      return { ...i, suits: (!active && n < GENTLEST) || minimum <= (level || 1) };
    });
}

/** Only real roles this class can fill, each once. A class World 1 does not know may be anything. */
export function cleanRoles(roles, cls = null) {
  const can = rolesFor(cls);
  return Array.isArray(roles) ? FINDER_ROLES.filter((r) => roles.includes(r) && can.includes(r)) : [];
}

/** Only real instances, each once. */
export function cleanInstances(ids) {
  return Array.isArray(ids) ? FINDER_INSTANCES.filter((d) => ids.includes(d.id)).map((d) => d.id) : [];
}

/**
 * Give each hunter a place in a full group, from the roles they said they can take. Returns { id: role } for as many
 * as can be seated at once (everyone, whenever that is possible at all).
 */
export function seat(members, { slots } = PARTY_GROUP) {
  const places = FINDER_ROLES.flatMap((role) => Array(slots[role]).fill(role));
  const taken = Array(places.length).fill(null);
  const put = (m, seen) => places.some((role, i) => {
    if (seen.has(i) || !m.roles.includes(role)) return false;
    seen.add(i);
    if (taken[i] && !put(taken[i], seen)) return false;
    taken[i] = m;
    return true;
  });
  for (const m of members) put(m, new Set());
  return Object.fromEntries(taken.flatMap((m, i) => (m ? [[m.id, places[i]]] : [])));
}

/** Whether these hunters make a group, or part of one, with nobody in a role they did not choose. */
export const seatsAll = (members, group = PARTY_GROUP) => members.length <= group.size && Object.keys(seat(members, group)).length === members.length;

/** Everyone's role: their seat in a full group, and for whoever has none (a quick group only) the first they chose. */
export function castRoles(members, group = PARTY_GROUP) {
  const seats = seat(members, group);
  return Object.fromEntries(members.map((m) => [m.id, seats[m.id] || m.roles[0] || 'dps']));
}

/** The places champions take beside these hunters, up to a full group: the tank's first, then the healer's. */
export function emptyPlaces(members, group = PARTY_GROUP) {
  const held = Object.values(seat(members, group));
  const open = FINDER_ROLES.flatMap((role) => Array(group.slots[role] - held.filter((r) => r === role).length).fill(role));
  return open.slice(0, Math.max(0, group.size - members.length));
}

/** Everybody a ticket brings: its hunters, and those they have hired. */
export const companyOf = (t) => (t.hires?.length ? [...t.members, ...t.hires] : t.members);
const hiring = (t) => !!t.hires?.length;
/** Whoever asked for hunters only is not given somebody else's hired ones, unless they chose to join that very hunter. */
export const mingles = (a, b) => a.answers === b.id || b.answers === a.id || ((!hiring(a) || b.fill || hiring(b)) && (!hiring(b) || a.fill || hiring(a)));

/** Whether two tickets, neither for a full group, want the same of the places nobody comes for. */
export const alike = (a, b) => !!a.fill === !!b.fill;

/** Tickets of one make are tried only this many deep: the ones after would give the same groups to later comers. */
const DEEP = 3;
const makeOf = (t) => companyOf(t).map((m) => FINDER_ROLES.filter((r) => m.roles.includes(r)).join('')).sort().join('|') + (t.full ? '!' : '') + (hiring(t) ? '$' : '');

/** Whether there are hunters enough for each role of a full group, whoever goes with whom. */
const canFill = (tickets, { slots }) => FINDER_ROLES.every((role) => {
  let need = slots[role];
  return tickets.some((t) => companyOf(t).some((m) => m.roles.includes(role) && --need <= 0));
});

/** The first set of tickets, longest waiting first, that holds `anchor`, comes to `size` hunters and passes `fits`. */
function gather(anchor, pool, size, fits, apart) {
  const sizeOf = (t) => companyOf(t).length;
  const walk = (picked, count, from) => {
    if (count === size) return fits(picked) ? picked : null;
    for (let i = from; i < pool.length; i++) {
      const t = pool[i];
      if (count + sizeOf(t) > size || picked.some((p) => apart(p, t) || !mingles(p, t))) continue;
      const hit = walk([...picked, t], count + sizeOf(t), i + 1);
      if (hit) return hit;
    }
    return null;
  };
  return sizeOf(anchor) > size ? null : walk([anchor], sizeOf(anchor), 0);
}

/**
 * As many of the tickets as go into a raid together with `anchor`, longest waiting first. Ten are too many to try every set of: each is taken if there
 * is still a place for everybody with it (`seated`), or, where nobody minds who does what, if there is room.
 */
function muster(anchor, pool, group, seated, apart) {
  const picked = [anchor];
  let all = [...companyOf(anchor)];
  if (all.length > group.size) return null;
  for (const t of pool) {
    const more = [...all, ...companyOf(t)];
    if (more.length > group.size || picked.some((p) => apart(p, t) || !mingles(p, t)) || (seated && !seatsAll(more, group))) continue;
    picked.push(t);
    all = more;
  }
  return picked;
}

/**
 * The next group to be made of the tickets in the queue, or null. Whoever has waited longest is served first, and
 * a full group comes before a quick one. `apart(a, b)`: two tickets that must not meet (somebody blocked somebody).
 * `order(ids)`: the order to try a ticket's instances in. `now` null tells what could be made if nobody had to wait.
 */
export function matchGroup(tickets, { now = 0, apart = () => false, order = (ids) => ids } = {}) {
  const line = [...tickets].sort((a, b) => a.queuedAt - b.queuedAt || String(a.id).localeCompare(String(b.id)));
  // Role counts depend only on this queue snapshot, not which hunter is first.
  // Recompute on the next call so a newly arrived healer is seen immediately.
  const fillable = new Map();
  for (const anchor of line) {
    for (const quick of anchor.full ? [false] : [false, true]) {
      for (const size of quick ? [4, 3, 2] : [4]) {
        for (const instance of order(anchor.instances)) {
          const raid = groupOf(instance);
          if (raid !== PARTY_GROUP) {
            // A raid goes with ten or not at all.
            if (size !== FINDER_SIZE) continue;
            if (!quick) {
              if (!fillable.has(instance)) fillable.set(instance, canFill(line.filter((t) => t.instances.includes(instance)), raid));
              if (!fillable.get(instance)) continue;
            }
            const picked = muster(anchor, line.filter((t) => t !== anchor && t.instances.includes(instance) && !(quick && t.full)), raid, !quick, apart);
            const everyone = picked?.flatMap(companyOf) || [];
            if (everyone.length === raid.size) return { instance, tickets: picked, quick, champions: [] };
            continue;
          }
          if (!quick) {
            if (!fillable.has(instance)) fillable.set(instance, canFill(line.filter(t => t.instances.includes(instance)), PARTY_GROUP));
            if (!fillable.get(instance)) continue;
          }
          const seen = new Map();
          const pool = line.filter((t) => {
            if (t === anchor || !t.instances.includes(instance) || (quick && t.full) || (size < FINDER_SIZE && !alike(t, anchor))) return false;
            // A ticket that somebody here will not meet is no stand-in for another like it.
            if (line.some((o) => o !== t && apart(o, t))) return true;
            const make = makeOf(t);
            seen.set(make, (seen.get(make) || 0) + 1);
            return seen.get(make) <= DEEP;
          });
          const everyone = (picked) => picked.flatMap(companyOf);
          const group = gather(anchor, pool, size, quick
            ? (picked) => size === FINDER_SIZE || ((picked.length > 1 || hiring(anchor)) && (now === null || picked.some((t) => now - t.queuedAt >= QUICK_WAIT_MS)))
            : (picked) => seatsAll(everyone(picked)), apart);
          if (group) return { instance, tickets: group, quick, champions: group.some((t) => t.fill) ? emptyPlaces(everyone(group)) : [] };
        }
      }
    }
  }
  return null;
}

/**
 * The next group that champions make up the number of, or null: whoever has waited long enough for hunters goes, with as
 * many of those who wait as can be seated beside them.
 */
export function fillGroup(tickets, { now = 0, apart = () => false, order = (ids) => ids } = {}) {
  const line = tickets.filter((t) => t.fill && !t.full).sort((a, b) => a.queuedAt - b.queuedAt || String(a.id).localeCompare(String(b.id)));
  const everyone = (picked) => picked.flatMap(companyOf);
  for (const anchor of line) {
    if ((now !== null && now - anchor.queuedAt < championsWait(anchor))) continue;
    const places = order(anchor.instances);
    const raids = places.filter((id) => groupOf(id) !== PARTY_GROUP);
    for (const instance of raids.length === places.length || companyOf(anchor).length > FINDER_SIZE ? raids : []) {
      const raid = groupOf(instance);
      const pool = line.filter((t) => t !== anchor && t.instances.includes(instance));
      const group = seatsAll(companyOf(anchor), raid) ? muster(anchor, pool, raid, true, apart) : companyOf(anchor).length <= raid.size ? [anchor] : null;
      if (group) return { instance, tickets: group, quick: true, champions: emptyPlaces(everyone(group), raid) };
    }
    for (let size = FINDER_SIZE; size >= companyOf(anchor).length; size--) {
      for (const instance of places) {
        if (groupOf(instance) !== PARTY_GROUP) continue;
        const pool = line.filter((t) => t !== anchor && t.instances.includes(instance)).slice(0, 12);
        // A party that chose its roles badly goes as it is.
        const group = size === companyOf(anchor).length ? [anchor] : gather(anchor, pool, size, (picked) => seatsAll(everyone(picked)), apart);
        if (group) return { instance, tickets: group, quick: true, champions: emptyPlaces(everyone(group)) };
      }
    }
  }
  return null;
}

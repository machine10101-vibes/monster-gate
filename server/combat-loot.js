import { randomInt, randomUUID } from 'node:crypto';
import { sameCopy } from './protocol.js';
import { checkClientHit, BUDGET_WINDOW_MS } from './damageCheck.js';
import { normalizeFocus, splitWhole } from '../src/data/combatStats.js';
import { isArrow, recoverArrows, tallyArrow } from '../src/data/arrowRecovery.js';
import { splitGold, splitXp } from '../src/social/rewards.js';
import { THRONE_GUARDS, THRONE_LORDS } from '../src/data/throneLords.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GREAT_MOB_TYPES } from '../src/data/greatMobs.js';
import { BOSS_SPECIALS, specialIn } from '../src/data/bossSpecials.js';
import { GRAND_HEAVY } from '../src/data/grandBosses.js';

const MAX_DAMAGE = 250;
const ATTACK_RANGE = 6;
const ATTACK_COOLDOWN_MS = 450;
const ROLL_TTL_MS = 20_000;
/** A body keeps its loot this long, and a hunter must be this close to take it. */
export const CORPSE_TTL_MS = 300_000;
export const CORPSE_LOOT_RANGE = 8;
/** Arrows are counted no faster than any bow can shoot: this many at once, then this many a second. */
const ARROW_BURST = 5;
const ARROWS_PER_SEC = 4;
const ARROW_RANGE = 34;
const LOOT_MODES = new Set(['round_robin', 'need_greed']);
/** A den, the Rift, or an arena match does not share its monsters with the ground outside. */
export function areaIsolated(zone) {
  const name = String(zone || '').toLowerCase();
  return name === 'cave' || name === 'rift' || name.startsWith('colosseum');
}
/** Monsters that keep their attack through a hit (solo: Monster.takeHit heavy types). */
/** How long the fallen of a crew wait for a fight that was abandoned before they return anyway. */
const CREW_STALE_MS = 240000;
const HEAVY = new Set(['giantrat', ...GREAT_TYPES, ...GREAT_MOB_TYPES, ...GRAND_HEAVY, 'budgedragon', 'giantbudgedragon', 'varkarn', 'tuskbeetle', 'morrowgaunt', 'gloamhound', 'bellwarden', 'shellscuttler', 'velthra', 'thornling', 'skyrend', 'stormfledgling', 'quagmaw', 'bogling', 'grimthresh', 'strawling', 'sobekar', 'sickleraptor', 'pirateking', 'drownedpirate', 'firstmate', 'darkprince', 'shadowguard', 'blackrockking', 'slagmaster', 'cyclopsking', 'herdmaster', 'stoneseer', 'cyclopsbrute', 'cyclopshurler', 'magmalord', 'furnacewarden', 'flamecaller', 'cinderthrall', 'embercaster', 'lavabudgedragon', 'darksycledragon', 'volcanum', 'snowyeti', 'yetiking', 'giantsnowwolf', 'demonknight', 'holyknight', 'keepwarden', ...THRONE_GUARDS, ...THRONE_LORDS, 'trex', 'sandworm', 'pittyrant', 'chainwarden', 'hellbrute', 'hellcaller', 'greatsphinx', 'sunvizier', 'embalmer']);

function distance(a, b) { return Math.hypot((a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0)); }
function orderedMembers(party, players, zone, runId = null, by = null) {
  return (party?.members || [])
    .slice().sort((a, b) => a.joinedAt - b.joinedAt)
    .map((m) => players.get(m.id)).filter((p) => p && p.userId && !p.guest && !p.gone && !(p.hp <= 0)
      && (!areaIsolated(zone) && !areaIsolated(p.zone) || p.zone === zone)
      && (String(zone) !== 'rift' || p.riftRunId === runId) && (!by || sameCopy(p, by)));
}

/**
 * Server-owned combat and loot resolver.
 *
 * Persistence contract:
 *   grantOnce({ rewardId, userId, kind, id, amount }) must atomically insert a
 *   unique rewardId and apply the inventory delta in one database transaction.
 *   It must return { granted: boolean }. Never substitute a non-atomic save
 *   queue in production. Tests may use the included in-memory grantOnce.
 */
export function createCombatLoot({
  monsters, players, parties, persist, now = () => Date.now(),
  random = () => randomInt(1, 101), damageFor = (player) => player.serverDamage ?? 8,
  cooldownFor = () => ATTACK_COOLDOWN_MS,
  // { weaponDmg, learned } for the client-damage check (server/damageCheck.js).
  hitProfile = () => ({ weaponDmg: 8, learned: null }),
  dropsFor = (monster) => monster.drops || [],
  rangeFor = (player) => player.held === 'bow' || player.held?.includes('bow') ? 24 : ATTACK_RANGE,
  xpFor = (monster) => Math.max(1, Math.round((monster.level || 1) * 12)),
  goldFor = (monster) => Math.max(1, Math.round((monster.level || 1) * 3)),
  // Whether the hunter holds a weapon that shoots arrows, and the roll (0 to 1) for each arrow they may get back.
  shootsArrows = (player) => !!player.held?.includes('bow'),
  arrowRandom = Math.random,
  broadcast = () => {},
  // Whether a monster that is due back is held down a while longer (a group of the finder is on its way through).
  heldDown = () => false,
  // Champions of the Group Finder (server/finderRuns.js): the hunter one of them fells a monster for (null: nobody), how
  // many have a share beside a hunter, and word of every blow that lands.
  patronOf = () => null,
  sharersOf = () => 0,
  taught = () => {},
  onHit = () => {},
  /** How many times over a blow of theirs counts with that monster. */
  weightOf = () => 1,
}) {
  const cooldowns = new Map();
  const rolls = new Map();
  const claimed = new Set();
  const cursors = new Map();
  const corpses = new Map();
  /** The record a hunter's rewards are saved to: one per character (see characterRecordId). */
  const recordOf = (player) => player.charId || player.userId;

  async function grant(reward, userId) {
    if (typeof persist?.grantOnce !== 'function') {
      throw new Error('Transactional grantOnce persistence is required.');
    }
    return persist.grantOnce({ ...reward, userId });
  }

  function partyFor(player) { return parties?.partyOf?.(player.id) || null; }
  function recipients(player) {
    const party = partyFor(player);
    const all = orderedMembers(party, players, player.zone, player.riftRunId, player)
      .filter((member) => distance(member, player) <= 40);
    return all.length ? all : (player?.gone || player?.hp <= 0 ? [] : [player]);
  }

  function contributionWinner(monster, fallback) {
    const contributions = monster.damageByPlayer;
    if (!(contributions instanceof Map) || !contributions.size) return fallback;
    let winner = fallback;
    let best = -1;
    for (const [playerId, amount] of contributions) {
      const player = players.get(playerId);
      if (!player?.userId || amount <= best) continue;
      if ((areaIsolated(player.zone) || areaIsolated(monster.zone)) && player.zone !== monster.zone) continue;
      if ((monster.zone === 'rift' && player.riftRunId !== monster.riftRunId) || !sameCopy(player, monster)) continue;
      winner = player;
      best = amount;
    }
    return winner;
  }

  async function deliver(item, winner, rewardId) {
    if (claimed.has(rewardId)) return false;
    const result = await grant({ rewardId, kind: item.kind, id: item.id, amount: item.amount }, recordOf(winner));
    if (!result?.granted) { claimed.add(rewardId); return false; }
    claimed.add(rewardId);
    const frame = { type: 'loot_awarded', reward_id: rewardId, kind: item.kind, id: item.id, amount: item.amount, winner: winner.id };
    broadcast(frame, [winner]);
    return true;
  }

  async function roundRobin(item, members, partyId, rewardId) {
    const key = partyId || members[0].id;
    const cursor = partyId ? (parties?.get?.(partyId)?.loot_turn || 0) : (cursors.get(key) || 0);
    const index = cursor % members.length;
    if (partyId && parties?.get?.(partyId)) parties.get(partyId).loot_turn = cursor + 1;
    else cursors.set(key, cursor + 1);
    const selected = members[index];
    const winner = players.get(selected.id) || selected;
    await deliver(item, winner, rewardId);
    return winner;
  }

  async function resolveRoll(roll) {
    if (roll.resolving) return;
    roll.resolving = true;
    try {
      const entries = [...roll.choices.entries()];
      // Need beats Greed; within the same choice the higher roll wins, then the earlier party member.
      const rank = (c) => (c.choice === 'need' ? 1 : 0);
      const rollers = entries.filter(([, c]) => c.choice !== 'pass')
        .sort((a, b) => rank(b[1]) - rank(a[1]) || b[1].value - a[1].value || a[1].order - b[1].order);
      const winnerId = (rollers[0] || entries[0])?.[0];
      let winner = players.get(winnerId);
      if (winner) await deliver(roll.item, winner, roll.rewardId);
      else winner = await roundRobin(roll.item, roll.members, roll.partyId, roll.rewardId);
      rolls.delete(roll.id);
      broadcast({ type: 'loot_roll_result', roll_id: roll.id, reward_id: roll.rewardId, winner: winner?.id || null, item: roll.item }, roll.members);
    } catch (err) {
      roll.resolving = false;
      throw err;
    }
  }

  /** What this hunter may take from a body: the owners' loot, and their own arrows (an item with `to`). */
  function visibleItems(corpse, playerId) {
    return corpse.items.filter((it) => (it.to ? it.to === playerId : corpse.owners.includes(playerId)));
  }

  function corpseFrame(corpse, playerId) {
    return {
      type: 'corpse', corpse_id: corpse.id, monster_id: corpse.monsterId, kind: corpse.type, name: corpse.name,
      x: corpse.x, y: corpse.y, z: corpse.z, party: !!corpse.partyId, expires_at: corpse.expiresAt,
      items: visibleItems(corpse, playerId).map((it) => ({ i: it.i, kind: it.kind, id: it.id, amount: it.amount, ...(it.to ? { own: true } : {}) })),
    };
  }

  function corpseAudience(corpse) {
    return corpse.audience.map((id) => players.get(id)).filter((p) => p && !p.gone);
  }

  function openCorpse(monster, owners, party, items) {
    const corpse = {
      id: randomUUID(), monsterId: monster.id, type: monster.type, name: monster.name || monster.type,
      zone: monster.zone, riftRunId: monster.riftRunId || null, denCopy: monster.denCopy || null, x: monster.x, y: monster.y, z: monster.z, partyId: party?.id || null,
      owners: [...new Set(owners.map((o) => o.id))],
      audience: [...new Set([...owners.map((o) => o.id), ...items.map((it) => it.to).filter(Boolean)])], items, expiresAt: now() + CORPSE_TTL_MS,
    };
    corpses.set(corpse.id, corpse);
    for (const viewer of corpseAudience(corpse)) {
      const frame = corpseFrame(corpse, viewer.id);
      if (frame.items.length) broadcast(frame, [viewer]);
    }
    return corpse;
  }

  function closeCorpse(corpse) {
    corpses.delete(corpse.id);
    broadcast({ type: 'corpse_gone', corpse_id: corpse.id }, corpseAudience(corpse));
  }

  /** Starts a party roll for one item, or returns false when the looter is the only one near. */
  function startRoll(corpse, item, rewardId) {
    const party = corpse.partyId ? parties?.get?.(corpse.partyId) : null;
    if (!party) return false;
    const members = orderedMembers(party, players, corpse.zone, corpse.riftRunId, corpse).filter((m) => distance(m, corpse) <= 40);
    if (members.length < 2) return false;
    const roll = {
      id: randomUUID(), rewardId, item: { kind: item.kind, id: item.id, amount: item.amount }, partyId: party.id,
      members, choices: new Map(), expiresAt: now() + ROLL_TTL_MS,
    };
    rolls.set(roll.id, roll);
    broadcast({ type: 'loot_roll', roll_id: roll.id, reward_id: rewardId, item: roll.item, expires_at: roll.expiresAt, members: members.map((m) => m.id) }, members);
    return true;
  }

  /**
   * A crew (monsters that share `crew`, such as the guards of one cave of Blacktide Cove) falls and returns together.
   * Nobody comes back while a crewmate still stands, so a party can take a cave one pirate at a time; once the last
   * has fallen they all return when that one is due. A fight that was walked away from does not leave a cave half
   * empty for ever: the fallen return CREW_STALE_MS after the last of them fell.
   */
  function crewReady(monster, asked) {
    if (!monster.crew) return true;
    // Judged once per crew per pass: the first of them to stand up must not hold the rest of them down.
    const key = `${monster.crew}@${monster.denCopy || ''}`;
    if (asked.has(key)) return asked.get(key);
    let last = 0;
    let standing = false;
    for (const m of monsters) {
      if (m.crew !== monster.crew || !sameCopy(m, monster)) continue;
      if (m.dead) last = Math.max(last, m.respawnAt || 0);
      else standing = true;
    }
    const ready = now() >= last + (standing ? CREW_STALE_MS : 0);
    asked.set(key, ready);
    return ready;
  }

  function fall(monster) {
    monster.hp = 0;
    monster.dead = true;
    monster.controllerId = null;
    monster.lastMoveAt = 0;
    monster.respawnAt = monster.rift ? 0 : now() + Math.max(5, monster.respawn || 30) * 1000;
    monster.deathId = randomUUID();
    monster.threat = null;
  }

  function leaveCorpse(monster, killer) {
    fall(monster);
    if (!killer) return [];
    const members = recipients(killer);
    const party = partyFor(killer);
    // Outside a party, the highest contributor owns the body. In a party every member near the kill
    // can open it, and what they take goes to a roll (see lootCorpse).
    const owners = party ? members : [contributionWinner(monster, killer)];
    const items = dropsFor(monster).map((raw, i) => ({
      i, kind: raw.kind, id: raw.id, amount: Math.max(1, Math.min(99, Math.floor(raw.amount || 1))),
    }));
    // Every hunter who shot arrows at it gets back their own, whoever owns the rest of the body.
    for (const [playerId, tally] of monster.arrowsByPlayer || []) {
      if (!players.get(playerId)?.userId) continue;
      for (const found of recoverArrows(tally, arrowRandom)) items.push({ i: items.length, ...found, to: playerId });
    }
    monster.arrowsByPlayer = null;
    if (items.length) openCorpse(monster, owners.filter((o) => o?.userId), party, items);
    return members;
  }

  async function payKillRewards(monster, members, killer) {
    const living = (members || []).filter((member) => member?.userId && !member.gone && !(member.hp <= 0));
    if (!living.length) return;
    const deathId = monster.deathId;
    let killerIndex = living.findIndex((member) => member.id === killer?.id);
    if (killerIndex < 0) killerIndex = 0;
    // Champions stand for the hunters whose places they took: they have their share of the XP and gold, and nobody gets it.
    const heads = living.length + sharersOf(killer, monster);
    const xpShares = splitXp(xpFor(monster), heads, { killerIndex }).shares;
    const goldShares = splitGold(goldFor(monster), heads, { killerIndex }).shares;
    // Except those a hunter has hired, who learn from theirs.
    if (heads > living.length) taught(killer, monster, xpShares.slice(living.length));
    for (let i = 0; i < living.length; i++) {
      const member = living[i];
      const prefix = 'kill:' + monster.id + ':' + deathId;
      if (xpShares[i] > 0) {
        try {
          await grantKillXp(member, prefix + ':xp:' + recordOf(member), xpShares[i]);
        } catch (err) {
          console.warn('kill XP grant failed', monster.type, err?.message || err);
        }
      }
      if (goldShares[i] > 0) {
        try {
          const rewardId = prefix + ':gold:' + recordOf(member);
          const result = await grant({ rewardId, kind: 'gold', id: 'gold', amount: goldShares[i] }, recordOf(member));
          if (result?.granted) broadcast({ type: 'reward_update', kind: 'gold', id: 'gold', amount: goldShares[i] }, [member]);
        } catch (err) {
          console.warn('kill gold grant failed', monster.type, err?.message || err);
        }
      }
    }
  }

  /**
   * A kill's XP, split evenly between the stats the hunter chose to train (Strength, Attack,
   * Defense; all three by default). A Strength-only hunter keeps the original reward id. A share
   * the database cannot take yet (before the attack/defense migration) goes to Strength, so gold
   * and drops always follow.
   */
  async function grantKillXp(member, baseId, total) {
    const focus = normalizeFocus(member.trainFocus);
    for (const [stat, amount] of splitWhole(total, focus)) {
      if (amount < 1) continue;
      const rewardId = focus.length === 1 && stat === 'strength' ? baseId : `${baseId}:${stat}`;
      let id = stat;
      let result;
      try {
        result = await grant({ rewardId, kind: 'xp', id: stat, amount }, recordOf(member));
      } catch (err) {
        if (stat === 'strength' || !String(err?.message || '').includes('invalid_xp_skill')) throw err;
        console.warn('kill xp fallback to strength', stat, err?.message || err);
        id = 'strength';
        result = await grant({ rewardId: `${rewardId}:strength`, kind: 'xp', id, amount }, recordOf(member));
      }
      if (result?.granted) broadcast({ type: 'reward_update', kind: 'xp', id, amount }, [member]);
    }
  }

  /** A hit staggers a light monster out of its windup, as Monster.takeHit does in solo play. */
  function flinch(monster) {
    if (monster.hp <= 0) return;
    const t = now();
    // Normal hits must not cancel a telegraphed attack every time a party swings.
    // Explicit stuns still go through the world's stunUntil handling.
    const { type, state, areaKit } = monster;
    const skill = state?.endsWith('wind') ? state.slice(0, -4) : state;
    if (monster.zone === 'cave' && (areaKit?.skills?.[skill] || specialIn(type, state))) return;
    if (!HEAVY.has(type) && !(monster.zone === 'cave' && BOSS_SPECIALS[type])) {
      monster.stunUntil = Math.max(monster.stunUntil || 0, t + 280);
      if (monster.state === 'windup') monster.state = 'chase';
    } else if (!['windup', 'attack'].includes(monster.state)) {
      monster.stunUntil = Math.max(monster.stunUntil || 0, t + 100);
    }
  }

  /**
   * A hit the hunter's client worked out exactly as in solo play, accepted inside the bounds in
   * server/damageCheck.js. One melee swing (attack id) still lands on each target only once.
   */
  async function applyClientHit(player, monster, hit, attackId) {
    const time = now();
    const kind = String(hit.kind || 'melee');
    const id = Number.isSafeInteger(attackId) && attackId > 0 ? attackId : null;
    if (kind === 'melee' && id !== null) {
      const last = cooldowns.get(player.id);
      if (last?.id === id && time - last.time <= 600) {
        if (last.targets.has(monster.id)) throw new Error('Attack already resolved.');
        last.targets.add(monster.id);
      } else cooldowns.set(player.id, { id, time, combo: 0, weapon: player.weapon, targets: new Set([monster.id]) });
    }
    if (!(monster.recentHits instanceof Map)) monster.recentHits = new Map();
    const recent = (monster.recentHits.get(player.id) || []).filter((h) => time - h.t < BUDGET_WINDOW_MS);
    const profile = hitProfile(player) || {};
    const verdict = checkClientHit({
      kind, skill: hit.skill ?? null, damage: hit.damage, weaponDmg: profile.weaponDmg,
      learned: profile.learned || null, classId: profile.classId || null, grown: profile.grown || null, dist: distance(player, monster), recent, now: time,
    });
    if (!verdict.ok) throw new Error(verdict.reason);
    recent.push({ t: time, dmg: verdict.damage });
    monster.recentHits.set(player.id, recent);
    return landHit(player, monster, verdict.damage, !!hit.crit, true);
  }

  async function landHit(player, monster, damage, crit, critKnown) {
    if (!(monster.damageByPlayer instanceof Map)) monster.damageByPlayer = new Map();
    const weight = weightOf(player, monster);
    if (weight !== 1) damage = Math.round(damage * weight);
    const dealt = Math.min(monster.hp, damage);
    monster.damageByPlayer.set(player.id, (monster.damageByPlayer.get(player.id) || 0) + dealt);
    monster.hp = Math.max(0, monster.hp - damage);
    monster.lastHurtAt = now();
    monster.hitSeq = (monster.hitSeq || 0) + 1;
    monster.lastAttacker = player.id;
    flinch(monster);
    const hp = monster.hp;
    const hitId = monster.hitSeq;
    const killed = hp === 0;
    // Clients need the corpse before the lethal frame, even if reward writes are slow.
    onHit(player, monster, dealt, killed);
    const killer = player.champion ? patronOf(player, monster) : player;
    const members = killed ? leaveCorpse(monster, killer) : [];
    broadcast({ type: 'monster_state', id: monster.id, hp, alive: !killed,
      ...(killed ? { respawn_at: monster.respawnAt } : {}),
      damage: dealt, crit, hit_id: hitId, attacker_id: player.id });
    if (killed) await payKillRewards(monster, members, killer);
    return { monster_id: monster.id, damage: dealt, hp, killed, hit_id: hitId, ...(critKnown ? { crit } : {}) };
  }

  return {
    /** A champion's blow, which World 1 has settled itself. */
    strike: (champion, monster, damage, crit) => (monster.dead || monster.hp <= 0 ? null : landHit(champion, monster, Math.max(1, Math.min(MAX_DAMAGE, Math.round(damage))), crit, true)),

    async attack(player, monsterId, rawCombo = 0, attackId = null, hit = null) {
      const livePlayer = player?.id ? players.get(player.id) : null;
      if (!livePlayer?.userId || livePlayer !== player) throw new Error('Authenticated hunter required.');
      player = livePlayer;
      if (player.hp <= 0) throw new Error('You are defeated.');
      const monster = monsters.find((m) => m.id === String(monsterId));
      if (!monster || monster.dead || monster.hp <= 0) throw new Error('Monster is not alive.');
      // Overworld zone labels describe the tile where an entity spawned. A
      // roaming monster and hunter can cross a tile seam while still adjacent.
      // Keep isolated instances (cave/Rift/Colosseum) separated, then validate
      // actual world-space distance for overworld combat.
      const playerIsolated = areaIsolated(player.zone);
      const monsterIsolated = areaIsolated(monster.zone);
      if (((playerIsolated || monsterIsolated) && monster.zone !== player.zone) || !sameCopy(player, monster)) {
        throw new Error('Monster is in another area.');
      }
      if (monster.zone === 'rift' && player.riftRunId !== monster.riftRunId) {
        throw new Error('Monster is in another area.');
      }
      if (hit && hit.damage != null) return applyClientHit(player, monster, hit, attackId);
      if (distance(player, monster) > (Number(rangeFor(player)) || ATTACK_RANGE)) {
        throw new Error('Monster is out of range.');
      }
      const combo = Number.isInteger(rawCombo) && rawCombo >= 0 && rawCombo <= 2 ? rawCombo : 0;
      const id = Number.isSafeInteger(attackId) && attackId > 0 ? attackId : null;
      const last = cooldowns.get(player.id);
      const time = now();
      // IDs group a short cleave window, not a persistent sequence: Player counters
      // restart after character changes and reconnects. Server time gates every new swing.
      const sameSwing = id !== null && last?.id === id && time - last.time <= 150;
      if (sameSwing) {
        // One cleave can hit several monsters, but never the same target twice.
        if (last.combo !== combo || last.weapon !== player.weapon
            || last.targets.has(monster.id)) throw new Error('Attack already resolved.');
        last.targets.add(monster.id);
      } else {
        if (last && time - last.time < cooldownFor(player, last.combo, combo)) throw new Error('Attack is not ready.');
        cooldowns.set(player.id, { id, time, combo, weapon: player.weapon, targets: new Set([monster.id]) });
      }
      const roll = damageFor(player, combo);
      const damage = Math.max(1, Math.min(MAX_DAMAGE, Math.floor(Number(roll?.damage ?? roll) || 1)));
      const crit = !!roll?.crit;
      return landHit(player, monster, damage, crit, typeof roll === 'object');
    },

    /**
     * One arrow shot at a living monster, hit or miss. The count is kept per hunter and rolled when it falls.
     * Returns whether it was counted.
     */
    arrowShot(player, monsterId, arrow) {
      if (!player?.userId || players.get(player.id) !== player || player.hp <= 0 || !isArrow(arrow) || !shootsArrows(player)) return false;
      const monster = monsters.find((m) => m.id === String(monsterId));
      if (!monster || monster.dead || monster.hp <= 0) return false;
      if ((areaIsolated(player.zone) || areaIsolated(monster.zone)) && monster.zone !== player.zone) return false;
      if ((monster.zone === 'rift' && player.riftRunId !== monster.riftRunId) || !sameCopy(player, monster)) return false;
      if (distance(player, monster) > ARROW_RANGE) return false;
      const time = now();
      const b = (player.arrowBudget ||= { left: ARROW_BURST, at: time });
      b.left = Math.min(ARROW_BURST, b.left + Math.max(0, time - b.at) / 1000 * ARROWS_PER_SEC);
      b.at = time;
      if (b.left < 1) return false;
      b.left -= 1;
      if (!(monster.arrowsByPlayer instanceof Map)) monster.arrowsByPlayer = new Map();
      monster.arrowsByPlayer.set(player.id, tallyArrow(monster.arrowsByPlayer.get(player.id), arrow));
      return true;
    },

    async choose(player, rollId, choice) {
      const livePlayer = player?.id ? players.get(player.id) : null;
      if (!livePlayer?.userId || livePlayer !== player) throw new Error('Authenticated hunter required.');
      player = livePlayer;
      if (player.hp <= 0) throw new Error('You cannot roll for loot while defeated.');
      const roll = rolls.get(String(rollId));
      if (!roll || now() >= roll.expiresAt) throw new Error('Loot roll expired.');
      if (!['need', 'greed', 'pass'].includes(choice)) throw new Error('Invalid loot choice.');
      if (!roll.members.some((m) => m.id === player.id)) throw new Error('Not eligible for this roll.');
      if (roll.choices.has(player.id)) throw new Error('Choice already submitted.');
      roll.choices.set(player.id, { choice, value: choice === 'pass' ? 0 : random(), order: roll.members.findIndex((m) => m.id === player.id) });
      broadcast({ type: 'loot_roll_progress', roll_id: roll.id, submitted: roll.choices.size, total: roll.members.length }, roll.members);
      if (roll.choices.size === roll.members.length) await resolveRoll(roll);
      return { ok: true };
    },

    /**
     * Takes one item (by index) or everything ('all') from a body. Alone, the item goes to the looter.
     * In a party, every item taken goes to a need/greed/pass roll among the members near the body.
     * Arrows the looter shot and gets back are theirs alone and never go to a roll.
     * room ({ [index]: amount }) is how much the looter's bag can take: the rest stays on the body.
     */
    async lootCorpse(player, corpseId, which, room = null) {
      const livePlayer = player?.id ? players.get(player.id) : null;
      if (!livePlayer?.userId || livePlayer !== player) throw new Error('Authenticated hunter required.');
      player = livePlayer;
      if (player.hp <= 0) throw new Error('You cannot loot while defeated.');
      const corpse = corpses.get(String(corpseId));
      if (!corpse || now() >= corpse.expiresAt) throw new Error('That body has nothing left to loot.');
      if (areaIsolated(corpse.zone) && corpse.zone !== player.zone) throw new Error('That body is in another place.');
      if (corpse.zone === 'rift' && corpse.riftRunId !== player.riftRunId) throw new Error('That body is in another place.');
      if (!corpse.audience.includes(player.id)) throw new Error('This loot is not yours.');
      if (distance(player, corpse) > CORPSE_LOOT_RANGE) throw new Error('Move closer to loot the body.');
      const mine = visibleItems(corpse, player.id);
      const wanted = which === 'all' ? mine.map((it) => it.i) : [Math.floor(Number(which))];
      const taken = mine.filter((it) => wanted.includes(it.i) && !it.taking);
      if (!taken.length) throw new Error('That has already been looted.');
      const fits = (item) => {
        if (!room) return item.amount;
        const n = Math.floor(Number(room[item.i]));
        return Number.isFinite(n) ? Math.max(0, Math.min(item.amount, n)) : 0;
      };
      // Reserve now and remove only after a successful grant or party roll.
      for (const item of taken) item.taking = true;
      let completed = 0;
      let left = 0;
      try {
        for (const item of taken) {
          const take = fits(item);
          if (take < item.amount) left++;
          if (take < 1) continue;
          // Each part taken of a stack gets its own reward id, so every grant is still exactly once.
          const rewardId = 'corpse:' + corpse.id + ':' + item.i + (item.splits ? ':' + item.splits : '');
          const part = take < item.amount ? { ...item, amount: take } : item;
          if (item.to || !startRoll(corpse, part, rewardId)) await deliver(part, player, rewardId);
          if (part === item) corpse.items = corpse.items.filter((it) => it !== item);
          else {
            item.amount -= take;
            item.splits = (item.splits || 0) + 1;
          }
          completed++;
        }
      } finally {
        for (const item of taken) item.taking = false;
        if (!corpse.items.length) closeCorpse(corpse);
        else if (completed) {
          for (const viewer of corpseAudience(corpse)) {
            const items = corpseFrame(corpse, viewer.id).items;
            // Nothing left on it for this hunter: the body goes from their screen while others still have loot on it.
            broadcast(items.length ? { type: 'corpse_update', corpse_id: corpse.id, items } : { type: 'corpse_gone', corpse_id: corpse.id }, [viewer]);
          }
        }
      }
      if (left) return { ok: completed > 0, taken: completed, code: 'bag_full', message: 'No inventory space' };
      return { ok: true, taken: completed };
    },

    openCorpses: () => corpses.size,

    async tick() {
      for (const corpse of [...corpses.values()]) if (now() >= corpse.expiresAt && !corpse.items.some((it) => it.taking)) closeCorpse(corpse);
      for (const roll of [...rolls.values()]) {
        if (now() >= roll.expiresAt) {
          for (const member of roll.members) if (!roll.choices.has(member.id)) roll.choices.set(member.id, { choice: 'pass', value: 0, order: roll.members.indexOf(member) });
        }
        if (roll.choices.size === roll.members.length) await resolveRoll(roll);
      }
      const crews = new Map();
      for (const monster of monsters) {
        if (monster.dead && monster.respawnAt && now() >= monster.respawnAt && !heldDown(monster) && crewReady(monster, crews)) {
          monster.hp = monster.maxHp;
          monster.dead = false;
          monster.controllerId = null;
          monster.lastMoveAt = 0;
          monster.x = monster.homeX ?? monster.x;
          monster.y = monster.homeY ?? monster.y;
          monster.z = monster.homeZ ?? monster.z;
          monster.yaw = 0;
          monster.respawnAt = 0;
          monster.damageByPlayer = new Map();
          monster.arrowsByPlayer = null;
          broadcast({
            type: 'monster_state', id: monster.id, hp: monster.hp, alive: true,
            x: monster.x, y: monster.y, z: monster.z, yaw: monster.yaw,
          });
        }
      }
    },
    async distribute(items, members, partyId, rewardPrefix) {
      const eligible = (members || []).filter((member) => member?.userId && !member.gone && !(member.hp <= 0) && players.get(member.id) === member);
      if (!eligible.length) throw new Error('No eligible hunters for this reward.');
      const party = partyId ? parties?.get?.(partyId) : null;
      const mode = LOOT_MODES.has(party?.loot) ? party.loot : 'round_robin';
      for (const [index, raw] of (items || []).entries()) {
        const item = {
          kind: raw.kind,
          id: String(raw.id || ''),
          amount: Math.max(1, Math.min(99, Math.floor(raw.amount || 1))),
        };
        if (item.kind === 'gold') {
          const shares = splitGold(item.amount, eligible.length, { killerIndex: 0 }).shares;
          for (let i = 0; i < eligible.length; i++) {
            if (shares[i] < 1) continue;
            const member = eligible[i];
            const rewardId = `${rewardPrefix}:gold:${recordOf(member)}`;
            const result = await grant({ rewardId, kind: 'gold', id: 'gold', amount: shares[i] }, recordOf(member));
            if (result?.granted) broadcast({ type: 'reward_update', kind: 'gold', id: 'gold', amount: shares[i] }, [member]);
          }
          continue;
        }
        const rewardId = `${rewardPrefix}:item:${index}`;
        if (party && eligible.length > 1) {
          const roll = {
            id: randomUUID(), rewardId, item, partyId, members: eligible,
            choices: new Map(), expiresAt: now() + ROLL_TTL_MS,
          };
          rolls.set(roll.id, roll);
          broadcast({
            type: 'loot_roll', roll_id: roll.id, reward_id: rewardId, item,
            expires_at: roll.expiresAt, members: eligible.map((member) => member.id),
          }, eligible);
        } else {
          await roundRobin(item, eligible, party?.id, rewardId);
        }
      }
      return { ok: true, items: (items || []).length };
    },
    pendingRolls: () => rolls.size,
  };
}

import { alreadyImported, conflict, invalid, nameTaken, notFound, slotLimit } from '../errors.js';
import {
  FRIEND_STATUS,
  assertCanAccept,
  assertCanRequest,
  assertNotSelf,
  decideRequest,
  emptyFriendsList,
  findPair,
  friendPeer,
  friendRequestResult,
  hunterNotFound,
  listFromRows,
  pairKey,
  parseTarget,
} from '../friends.js';
import { characterKey, characterRecordId, requireUserId } from '../ids.js';
import { requireName } from '../names.js';
import { blankState, characterView, columnsFromState, sanitizeState } from '../schema.js';
import { createMemoryMarket } from '../market.js';
import { GROUND_REWARD_PREFIX, REWARD_GEAR } from '../rewardGear.js';

const REWARD_XP = new Set(['strength', 'agility', 'stamina', 'attack', 'defense', 'mining', 'smithing', 'fishing', 'cooking', 'woodcutting', 'firemaking']);

/**
 * In-memory store for local dev and unit tests. Same contract as the
 * Supabase adapter: optimistic version, unique names, no guest rows.
 */
/** @param {{ now?: () => number }} [options] `now` drives Exchange holds and expiry in tests. */
export function createMemoryAdapter(options = {}) {
  const byUser = new Map();
  const names = new Map();
  const friendships = new Map();
  const relations = new Map();
  let writes = 0;

  function rowOf(userId) {
    return byUser.get(userId) || null;
  }

  function put(userId, next) {
    const prev = byUser.get(userId);
    if (prev && prev.name !== next.name) names.delete(prev.name.toLowerCase());
    byUser.set(userId, next);
    names.set(next.name.toLowerCase(), userId);
    writes += 1;
    return characterView(next);
  }

  const market = createMemoryMarket({
    now: options.now,
    getRow: rowOf,
    writeState(userId, state) {
      const row = rowOf(userId);
      const next = { ...row, state, gold: Number(state.gold) || 0, version: row.version + 1, updated_at: new Date().toISOString() };
      put(userId, next);
      return next.version;
    },
  });

  const claims = new Set();

  return {
    kind: 'memory',
    market,

    /**
     * grant_world_reward, step for step (supabase/migrations/20261205123126_world_reward_ground_items.sql): a reward id
     * is paid once, into the character's record, in one step.
     */
    async grantOnce({ rewardId, userId, kind, id: itemId, amount }) {
      const uid = requireUserId(userId);
      const n = Math.floor(Number(amount));
      if (typeof rewardId !== 'string' || rewardId.length < 8 || rewardId.length > 180
          || !['good', 'material', 'gold', 'xp', 'gear', 'rift_clear'].includes(kind)
          || typeof itemId !== 'string' || !itemId || itemId.length > 48 || !(n >= 1 && n <= 100000)) throw invalid('invalid_reward');
      const row = rowOf(uid);
      if (claims.has(rewardId)) return { granted: false, version: row?.version };
      if (!row) throw notFound(uid);
      const state = JSON.parse(JSON.stringify(row.state || {}));
      const bump = (bag, cap) => {
        state[bag] = { ...(state[bag] || {}) };
        state[bag][itemId] = Math.min(cap, (Number(state[bag][itemId]) || 0) + n);
      };
      if (kind === 'gold') state.gold = Math.min(Number.MAX_SAFE_INTEGER, (Number(state.gold) || 0) + n);
      else if (kind === 'xp') {
        if (!REWARD_XP.has(itemId)) throw invalid('invalid_xp_skill');
        bump('xp', 2_000_000_000);
      } else if (kind === 'good') bump('goods', 99999);
      else if (kind === 'material') bump('materials', 99999);
      else if (kind === 'rift_clear') {
        if (itemId !== 'rift' || n !== 1) throw invalid('invalid_rift_clear');
        state.riftClearAt = Date.now();
      } else if (kind === 'gear') {
        const ground = rewardId.startsWith(GROUND_REWARD_PREFIX) && /^[a-z0-9_]{1,48}$/.test(itemId);
        if (n !== 1 || !(REWARD_GEAR.has(itemId) || ground)) throw invalid('invalid_gear');
        state.crafted = { ...(state.crafted || {}), [itemId]: true };
      }
      claims.add(rewardId);
      const next = { ...row, state, gold: Number(state.gold) || 0, version: row.version + 1, updated_at: new Date().toISOString() };
      put(uid, next);
      return { granted: true, version: next.version };
    },
    async pvpStandings(limit = 200, week = '') {
      return [...byUser.values()]
        .filter((row) => !row.retired_at && ((row.state?.pvp?.wins | 0) || (row.state?.pvp?.losses | 0) || (row.state?.pvp?.cup?.rounds | 0) || (week && row.state?.pvp?.gauntlet?.week === week && row.state.pvp.gauntlet.won > 0)))
        .sort((a, b) => (b.state.pvp.rating || 0) - (a.state.pvp.rating || 0))
        .slice(0, limit)
        .map((row) => ({ key: row.user_id, name: row.name, cls: row.state?.skills?.classId || null, pvp: JSON.parse(JSON.stringify(row.state.pvp)) }));
    },

    async finderRecords(limit = 300) {
      return [...byUser.values()].filter((row) => !row.retired_at && (row.state?.pvp?.groups?.n | 0) > 0)
        .sort((a, b) => b.state.pvp.groups.n - a.state.pvp.groups.n).slice(0, limit)
        .map((row) => ({ key: row.user_id, name: row.name, cls: row.state?.skills?.classId || null, groups: JSON.parse(JSON.stringify(row.state.pvp.groups)) }));
    },

    /** Tests can set the balance overrides here: { data, version }. */
    statOverrides: null,
    async loadStatOverrides() {
      return this.statOverrides;
    },
    get writes() {
      return writes;
    },

    /** Tests may set a finite slot cap. Unset = no cap (in-memory tests create freely). */
    slotLimit: null,

    async load(userId) {
      const id = requireUserId(userId);
      const row = rowOf(id);
      return row ? characterView(row) : null;
    },

    /** Every row of the account, retired ones included (as public.characters holds them). */
    ownedRows(accountId) {
      const id = requireUserId(accountId);
      const primary = rowOf(id);
      const out = [];
      if (primary) out.push(primary);
      const primaryName = primary?.name;
      if (!primaryName) return out;
      for (const [uid, row] of byUser) {
        if (uid === id) continue;
        if (characterKey(row.name) === characterKey(primaryName)) continue;
        if (uid === characterRecordId(id, row.name, primaryName)) out.push(row);
      }
      return out;
    },

    /** The account's live World 1 rows: a retired row is neither listed nor counted toward slots. */
    async list(accountId) {
      return this.ownedRows(accountId).filter((row) => !row.retired_at).map(characterView);
    },

    /** Mirrors public.retire_world_characters: retire live rows whose names are not in `keep`. */
    async retire(accountId, keep = []) {
      const keys = new Set(keep.map((n) => characterKey(n)));
      const retired = [];
      for (const row of this.ownedRows(accountId)) {
        if (row.retired_at || keys.has(characterKey(row.name))) continue;
        row.retired_at = new Date().toISOString();
        retired.push(row.name);
      }
      return retired;
    },

    async create(userId, name, extra = {}) {
      const account = requireUserId(userId);
      const clean = requireName(name);
      const primary = rowOf(account);
      const recordId = characterRecordId(account, clean, primary?.name);
      const revive = async (row) => {
        if (row.retired_at) {
          // A retired hunter back on the roster takes a slot again, so it must fit (as create_character).
          if (Number.isFinite(this.slotLimit) && (await this.list(account)).length >= this.slotLimit) throw slotLimit({ userId: account });
          row.retired_at = null;
        }
        return characterView(row);
      };
      const existing = rowOf(recordId);
      if (existing) return revive(existing);
      if (primary && characterKey(primary.name) === characterKey(clean)) return revive(primary);
      if (names.has(clean.toLowerCase())) throw nameTaken(clean);
      if (Number.isFinite(this.slotLimit)) {
        const owned = await this.list(account);
        if (owned.length >= this.slotLimit) throw slotLimit({ userId: account });
      }
      const now = new Date().toISOString();
      const state = sanitizeState({ ...blankState(clean, extra.look), ...extra.state, name: clean });
      const cls = extra.class || extra.classId;
      if (cls) state.skills = { ...(state.skills || {}), classId: cls };
      const cols = columnsFromState(state);
      return put(recordId, {
        user_id: recordId,
        name: cols.name,
        zone: cols.zone,
        x: cols.x,
        y: cols.y,
        z: cols.z,
        gold: cols.gold,
        last_seen: cols.last_seen,
        imported_at: cols.imported_at,
        version: 1,
        state,
        created_at: now,
        updated_at: now,
      });
    },

    async save(userId, state, { expectedVersion, importedAt } = {}) {
      const id = requireUserId(userId);
      const row = rowOf(id);
      if (!row) throw notFound(id);
      if (expectedVersion != null && row.version !== expectedVersion) throw conflict(characterView(row));
      const keptName = row.name;
      const nextState = sanitizeState({ ...row.state, ...state, name: keptName });
      if (importedAt) nextState.importedAt = Date.parse(importedAt) || Date.now();
      const cols = columnsFromState(nextState);
      const now = new Date().toISOString();
      return put(id, {
        ...row,
        name: keptName,
        zone: cols.zone,
        x: cols.x,
        y: cols.y,
        z: cols.z,
        gold: cols.gold,
        last_seen: cols.last_seen || now,
        imported_at: cols.imported_at || row.imported_at,
        version: row.version + 1,
        state: nextState,
        updated_at: now,
      });
    },

    async markImported(userId, at = new Date().toISOString()) {
      const id = requireUserId(userId);
      const row = rowOf(id);
      if (!row) throw notFound(id);
      if (row.imported_at) throw alreadyImported(characterView(row));
      const now = new Date().toISOString();
      row.imported_at = at;
      row.state = { ...row.state, importedAt: Date.parse(at) || Date.now() };
      row.updated_at = now;
      writes += 1;
      return characterView(row);
    },

    reset() {
      byUser.clear();
      names.clear();
      friendships.clear();
      relations.clear();
      writes = 0;
    },

    async listRelations(userId) {
      const id = requireUserId(userId);
      return [...relations.values()].filter(r => r.actorId === id).map(r => ({ user_id: r.targetId, status: r.status }));
    },

    async setRelation(userId, targetUserId, status) {
      const id = requireUserId(userId), target = requireUserId(targetUserId);
      assertNotSelf(id, target);
      const key = `${id}:${target}`;
      if (!status) relations.delete(key);
      else {
        if (!['blocked','ignored'].includes(status)) throw invalid('Unknown social relation.');
        relations.set(key, { actorId:id, targetId:target, status, updatedAt:new Date().toISOString() });
      }
      writes += 1;
      return { ok:true, user_id:target, status:status || '' };
    },

    async listFriends(userId) {
      const id = requireUserId(userId);
      const rows = [...friendships.values()];
      if (!rows.length) return emptyFriendsList();
      return listFromRows(id, rows, (uid) => rowOf(uid)?.name || null);
    },

    async requestFriend(fromUserId, toUserIdOrName) {
      const from = requireUserId(fromUserId);
      const to = resolveHunter(toUserIdOrName);
      assertNotSelf(from, to.userId);
      const fromRow = rowOf(from);
      if (!fromRow) throw hunterNotFound(from);
      const rows = [...friendships.values()];
      const existing = findPair(rows, from, to.userId);
      const decision = decideRequest(from, to.userId, existing);
      if (decision.action === 'idempotent') {
        return friendRequestResult(FRIEND_STATUS.pending, peerOf(from), to);
      }
      if (decision.action === 'auto_accept') {
        assertCanAccept(from, to.userId, rows);
        const now = new Date().toISOString();
        const next = { ...decision.row, status: FRIEND_STATUS.accepted, updatedAt: now };
        friendships.set(pairKey(from, to.userId), next);
        writes += 1;
        return friendRequestResult(FRIEND_STATUS.accepted, to, peerOf(from));
      }
      assertCanRequest(from, to.userId, rows);
      const now = new Date().toISOString();
      friendships.set(pairKey(from, to.userId), {
        requesterId: from,
        targetId: to.userId,
        status: FRIEND_STATUS.pending,
        createdAt: now,
        updatedAt: now,
      });
      writes += 1;
      return friendRequestResult(FRIEND_STATUS.pending, peerOf(from), to);
    },

    async acceptFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const rows = [...friendships.values()];
      const existing = findPair(rows, id, other);
      if (!existing || existing.status !== FRIEND_STATUS.pending || existing.targetId !== id) {
        throw hunterNotFound(other);
      }
      assertCanAccept(id, other, rows);
      const now = new Date().toISOString();
      const next = { ...existing, status: FRIEND_STATUS.accepted, updatedAt: now };
      friendships.set(pairKey(id, other), next);
      writes += 1;
      return friendRequestResult(FRIEND_STATUS.accepted, peerOf(existing.requesterId), peerOf(existing.targetId));
    },

    async cancelFriend(userId, otherUserId) {
      const id=requireUserId(userId), other=requireUserId(otherUserId);
      assertNotSelf(id,other);
      const existing=findPair([...friendships.values()],id,other);
      if(!existing || existing.status!==FRIEND_STATUS.pending || existing.requesterId!==id)throw hunterNotFound(other);
      friendships.delete(pairKey(id,other));
      writes+=1;
      return {ok:true,userId:id,otherUserId:other};
    },

    async declineFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const existing = findPair([...friendships.values()], id, other);
      if (!existing || existing.status !== FRIEND_STATUS.pending || existing.targetId !== id) {
        throw hunterNotFound(other);
      }
      friendships.delete(pairKey(id, other));
      writes += 1;
      return { ok: true, userId: id, otherUserId: other };
    },

    async removeFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const existing = findPair([...friendships.values()], id, other);
      if (!existing || existing.status !== FRIEND_STATUS.accepted) throw hunterNotFound(other);
      friendships.delete(pairKey(id, other));
      writes += 1;
      return { ok: true, userId: id, otherUserId: other };
    },

    async isSupportStaff(userId) {
      requireUserId(userId);
      return false;
    },
  };

  function resolveHunter(toUserIdOrName) {
    const target = parseTarget(toUserIdOrName);
    if (target.kind === 'id') {
      const row = rowOf(target.value);
      if (!row) throw hunterNotFound(target.value);
      return friendPeer(target.value, row.name);
    }
    const owner = names.get(target.value.toLowerCase());
    if (!owner) throw hunterNotFound(target.value);
    return friendPeer(owner, rowOf(owner)?.name || null);
  }

  function peerOf(userId) {
    return friendPeer(userId, rowOf(userId)?.name || null);
  }
}

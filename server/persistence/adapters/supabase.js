import { createClient } from '@supabase/supabase-js';
import { createSupabaseMarket } from '../market.js';
import {
  alreadyFriends,
  alreadyImported,
  conflict,
  friendCap,
  hunterNotFound,
  invalid,
  nameInvalid,
  nameTaken,
  notFound,
  selfFriend,
  slotLimit,
  unavailable,
} from '../errors.js';
import {
  FRIEND_STATUS,
  assertNotSelf,
  emptyFriendsList,
  friendPeer,
  friendRequestResult,
  listFromRows,
  parseTarget,
} from '../friends.js';
import { requireUserId } from '../ids.js';
import { characterView, columnsFromState, sanitizeState } from '../schema.js';

const ACCEPT_URL = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i;
const LOCAL_URL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function createSupabaseAdapter({ url, serviceRoleKey, client } = {}) {
  const db = client || createRemoteClient(url, serviceRoleKey);

  return {
    kind: 'supabase',
    market: createSupabaseMarket(db),

    async grantOnce(reward) {
      const { data, error } = await db.rpc('grant_world_reward', {
        p_reward_id: reward.rewardId,
        p_user_id: requireUserId(reward.userId),
        p_kind: reward.kind,
        p_item_id: reward.id,
        p_amount: reward.amount,
      });
      if (error) throw wrap(error, { table: 'world_reward_claims', userId: reward.userId });
      const row = Array.isArray(data) ? data[0] : data;
      return { granted: !!row?.granted, version: Number(row?.version) || undefined };
    },

    /** Hunters who have fought in the Colosseum, best first. */
    async pvpStandings(limit = 200, week = '') {
      const hunters = () => db.from('characters').select('user_id, name, pvp:state->pvp, cls:state->skills->>classId').is('retired_at', null);
      const [ranked, runs, cups] = await Promise.all([
        hunters().or('state->pvp->wins.gt.0,state->pvp->losses.gt.0').order('state->pvp->rating', { ascending: false }).limit(limit),
        // This week's runs in the Gauntlet (src/data/gauntlet.js), whether or not the hunter has ever fought for Combat Points.
        week ? hunters().eq('state->pvp->gauntlet->>week', week).gt('state->pvp->gauntlet->won', 0).order('state->pvp->gauntlet->won', { ascending: false }).limit(limit) : { data: [] },
        // Whoever has won a round of the Colosseum Cup (src/data/cup.js).
        hunters().gt('state->pvp->cup->rounds', 0).order('state->pvp->cup->won', { ascending: false }).limit(limit),
      ]);
      if (ranked.error) throw wrap(ranked.error);
      if (runs.error) console.warn('gauntlet standings', runs.error.message);
      if (cups.error) console.warn('cup standings', cups.error.message);
      const rows = new Map([...(ranked.data || []), ...(runs.data || []), ...(cups.data || [])].map((row) => [row.user_id, row]));
      return [...rows.values()].map((row) => ({ key: row.user_id, name: row.name, cls: row.cls || null, pvp: row.pvp || {} }));
    },

    /** Hunters who have cleared instances with a group of the Group Finder, the most first. */
    async finderRecords(limit = 300) {
      const { data, error } = await db.from('characters').select('user_id, name, groups:state->pvp->groups, cls:state->skills->>classId')
        .is('retired_at', null).gt('state->pvp->groups->n', 0).order('state->pvp->groups->n', { ascending: false }).limit(limit);
      if (error) throw wrap(error);
      return (data || []).map((row) => ({ key: row.user_id, name: row.name, cls: row.cls || null, groups: row.groups || {} }));
    },

    /** The guild master's balance overrides ({ data, version }), or null when none were ever saved. */
    async loadStatOverrides() {
      const { data, error } = await db.from('stat_overrides').select('data, version').eq('id', 1).maybeSingle();
      if (error) throw wrap(error);
      return data ? { data: data.data || {}, version: Number(data.version) || 0 } : null;
    },

    async loadRoster(userId) {
      const { data, error } = await db.from('hunter_accounts').select('progress').eq('user_id', requireUserId(userId)).maybeSingle();
      if (error) throw wrap(error);
      return data?.progress?.roster || null;
    },

    async load(userId) {
      const id = requireUserId(userId);
      const { data, error } = await db.from('characters').select('*').eq('user_id', id).maybeSingle();
      if (error) throw wrap(error);
      return data ? characterView(data) : null;
    },

    async list(userId) {
      const id = requireUserId(userId);
      const { data, error } = await db.rpc('list_characters', { p_user: id });
      if (error) throw wrap(error, { userId: id });
      if (data?.ok === false) throw mapCreateRpcError(data?.error, { userId: id });
      return (data?.characters || []).map(characterView);
    },

    /** Retire the account's live World 1 rows whose names are not in `keep`; resolves to the names retired. */
    async retire(userId, keep = []) {
      const id = requireUserId(userId);
      const { data, error } = await db.rpc('retire_world_characters', { p_user: id, p_keep: keep.map(String) });
      if (error) throw wrap(error, { userId: id });
      return Array.isArray(data?.retired) ? data.retired.map(String) : [];
    },

    async create(userId, name, extra = {}) {
      const id = requireUserId(userId);
      const args = createCharacterArgs(id, name, extra);
      const { data, error } = await db.rpc('create_character', args);
      if (error) throw wrap(error, { name: args.p_name, userId: id });
      if (data?.ok === false) throw mapCreateRpcError(data?.error, { name: args.p_name, userId: id });
      if (!data?.character) throw unavailable('Could not create this hunter.', { userId: id });
      return characterView(data.character);
    },

    async save(userId, state, { expectedVersion, importedAt } = {}) {
      const id = requireUserId(userId);
      const current = await this.load(id);
      if (!current) throw notFound(id);
      if (expectedVersion != null && current.version !== expectedVersion) throw conflict(current);

      const keptName = current.name;
      const nextState = sanitizeState({ ...current.state, ...state, name: keptName });
      if (importedAt) nextState.importedAt = Date.parse(importedAt) || Date.now();
      const cols = columnsFromState(nextState);
      const patch = {
        zone: cols.zone,
        x: cols.x,
        y: cols.y,
        z: cols.z,
        gold: cols.gold,
        last_seen: cols.last_seen || new Date().toISOString(),
        imported_at: cols.imported_at || (current.importedAt ? new Date(current.importedAt).toISOString() : null),
        version: current.version + 1,
        state: nextState,
        updated_at: new Date().toISOString(),
      };
      if (importedAt) patch.imported_at = importedAt;

      let query = db.from('characters').update(patch).eq('user_id', id);
      if (expectedVersion != null) query = query.eq('version', expectedVersion);
      const { data, error } = await query.select('*').maybeSingle();
      if (error) throw wrap(error, { name: keptName, userId: id });
      if (!data) {
        const latest = await this.load(id);
        if (!latest) throw notFound(id);
        throw conflict(latest);
      }
      return characterView(data);
    },

    async markImported(userId, at = new Date().toISOString()) {
      const id = requireUserId(userId);
      const current = await this.load(id);
      if (!current) throw notFound(id);
      if (current.importedAt) throw alreadyImported(current);
      const state = { ...current.state, importedAt: Date.parse(at) || Date.now() };
      const { data, error } = await db
        .from('characters')
        .update({ imported_at: at, state, updated_at: new Date().toISOString() })
        .eq('user_id', id)
        .is('imported_at', null)
        .select('*')
        .maybeSingle();
      if (error) throw wrap(error);
      if (!data) throw alreadyImported(await this.load(id));
      return characterView(data);
    },

    async listFriends(userId) {
      const id = requireUserId(userId);
      const rows = await loadPairRows(db, id);
      if (!rows.length) return emptyFriendsList();
      const names = await loadNames(db, otherIds(id, rows));
      return listFromRows(id, rows, (uid) => names.get(uid) ?? null);
    },

    async listRelations(userId) {
      const id = requireUserId(userId);
      const { data, error } = await db.from('friendships')
        .select('target_id,status')
        .eq('requester_id', id)
        .in('status', ['blocked','ignored']);
      if (error) throw wrap(error, { table: 'friendships' });
      return (data || []).map(row => ({ user_id: row.target_id, status: row.status }));
    },

    async setRelation(userId, targetUserId, status) {
      const id = requireUserId(userId), target = requireUserId(targetUserId);
      assertNotSelf(id, target);
      if (status && !['blocked','ignored'].includes(status)) throw invalid('Unknown social relation.');
      const existing = await db.from('friendships').select('requester_id,target_id,status')
        .eq('requester_id', id).eq('target_id', target).in('status', ['blocked','ignored']).maybeSingle();
      if (existing.error) throw wrap(existing.error, { table: 'friendships' });
      if (!status) {
        if (existing.data) {
          const del = await db.from('friendships').delete().eq('requester_id', id).eq('target_id', target);
          if (del.error) throw wrap(del.error, { table: 'friendships' });
        }
        return { ok:true, user_id:target, status:'' };
      }
      const body = { requester_id:id, target_id:target, status, updated_at:new Date().toISOString() };
      if (existing.data) {
        const upd = await db.from('friendships').update(body).eq('requester_id',id).eq('target_id',target);
        if (upd.error) throw wrap(upd.error,{table:'friendships'});
      } else {
        const del = await db.from('friendships').delete()
          .or(`and(requester_id.eq.${id},target_id.eq.${target}),and(requester_id.eq.${target},target_id.eq.${id})`)
          .in('status',['pending','accepted']);
        if (del.error) throw wrap(del.error,{table:'friendships'});
        const ins = await db.from('friendships').insert(body);
        if (ins.error) throw wrap(ins.error,{table:'friendships',userId:id,otherUserId:target});
      }
      return { ok:true, user_id:target, status };
    },

    async requestFriend(fromUserId, toUserIdOrName) {
      const from = requireUserId(fromUserId);
      const to = await resolveHunter(db, toUserIdOrName);
      assertNotSelf(from, to.userId);
      const fromPeer = await loadPeer(db, from);
      if (!fromPeer.name) throw hunterNotFound(from);
      const row = await rpcFriendship(db, 'friend_request', { p_from: from, p_to: to.userId });
      if (row.status === FRIEND_STATUS.accepted && row.requesterId !== from) {
        return friendRequestResult(FRIEND_STATUS.accepted, to, fromPeer);
      }
      return friendRequestResult(row.status, fromPeer, to);
    },

    async acceptFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const row = await rpcFriendship(db, 'friend_accept', { p_user: id, p_other: other });
      const names = await loadNames(db, [row.requesterId, row.targetId]);
      return friendRequestResult(
        FRIEND_STATUS.accepted,
        friendPeer(row.requesterId, names.get(row.requesterId)),
        friendPeer(row.targetId, names.get(row.targetId)),
      );
    },

    async cancelFriend(userId, otherUserId) {
      const id=requireUserId(userId), other=requireUserId(otherUserId);
      assertNotSelf(id,other);
      const existing=await findPairRow(db,id,other);
      if(!existing || existing.status!=='pending' || existing.requesterId!==id)throw hunterNotFound(other);
      await deletePair(db,existing);
      return {ok:true,userId:id,otherUserId:other};
    },

    async declineFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const existing = await findPairRow(db, id, other);
      if (!existing || existing.status !== FRIEND_STATUS.pending || existing.targetId !== id) {
        throw hunterNotFound(other);
      }
      await deletePair(db, existing);
      return { ok: true, userId: id, otherUserId: other };
    },

    async removeFriend(userId, otherUserId) {
      const id = requireUserId(userId);
      const other = requireUserId(otherUserId);
      assertNotSelf(id, other);
      const existing = await findPairRow(db, id, other);
      if (!existing || existing.status !== FRIEND_STATUS.accepted) throw hunterNotFound(other);
      await deletePair(db, existing);
      return { ok: true, userId: id, otherUserId: other };
    },

    async isSupportStaff(userId) {
      const id = requireUserId(userId);
      const { data, error } = await db.from('support_staff').select('user_id').eq('user_id', id).maybeSingle();
      if (error) throw wrap(error, { table: 'support_staff' });
      return !!data;
    },
  };
}

function fromDb(row) {
  return {
    requesterId: row.requester_id,
    targetId: row.target_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function otherIds(userId, rows) {
  const ids = [];
  for (const row of rows) {
    const other = row.requesterId === userId ? row.targetId : row.requesterId;
    if (other) ids.push(other);
  }
  return ids;
}

async function loadPairRows(db, userId) {
  const { data, error } = await db
    .from('friendships')
    .select('requester_id, target_id, status, created_at, updated_at')
    .or(`requester_id.eq.${userId},target_id.eq.${userId}`)
    .in('status', [FRIEND_STATUS.pending, FRIEND_STATUS.accepted]);
  if (error) throw wrap(error, { table: 'friendships' });
  return (data || []).map(fromDb);
}

async function findPairRow(db, a, b) {
  const { data, error } = await db
    .from('friendships')
    .select('requester_id, target_id, status, created_at, updated_at')
    .or(`and(requester_id.eq.${a},target_id.eq.${b}),and(requester_id.eq.${b},target_id.eq.${a})`)
    .in('status', [FRIEND_STATUS.pending, FRIEND_STATUS.accepted])
    .maybeSingle();
  if (error) throw wrap(error, { table: 'friendships' });
  return data ? fromDb(data) : null;
}

async function loadNames(db, ids) {
  const map = new Map();
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return map;
  const { data, error } = await db.from('characters').select('user_id, name').in('user_id', unique);
  if (error) throw wrap(error);
  for (const row of data || []) map.set(row.user_id, row.name);
  return map;
}

async function loadPeer(db, userId) {
  const names = await loadNames(db, [userId]);
  return friendPeer(userId, names.get(userId) ?? null);
}

function escapeIlike(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

async function resolveHunter(db, toUserIdOrName) {
  const target = parseTarget(toUserIdOrName);
  if (target.kind === 'id') {
    const { data, error } = await db
      .from('characters')
      .select('user_id, name')
      .eq('user_id', target.value)
      .maybeSingle();
    if (error) throw wrap(error);
    if (!data) throw hunterNotFound(target.value);
    return friendPeer(data.user_id, data.name);
  }
  const { data, error } = await db
    .from('characters')
    .select('user_id, name')
    .ilike('name', escapeIlike(target.value))
    .maybeSingle();
  if (error) throw wrap(error);
  if (!data) throw hunterNotFound(target.value);
  return friendPeer(data.user_id, data.name);
}

async function rpcFriendship(db, fn, args) {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    throw wrap(error, {
      table: 'friendships',
      userId: args.p_from || args.p_user,
      otherUserId: args.p_to || args.p_other,
    });
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw hunterNotFound(args.p_to || args.p_other);
  return fromDb(row);
}

async function deletePair(db, row) {
  const { error } = await db
    .from('friendships')
    .delete()
    .eq('requester_id', row.requesterId)
    .eq('target_id', row.targetId);
  if (error) throw wrap(error, { table: 'friendships' });
}

const KNOWN_CLASSES = new Set(['warrior', 'ranger', 'mage', 'paladin', 'rogue']);

function createCharacterArgs(userId, name, extra = {}) {
  const hunter = extra.state?.hunter && typeof extra.state.hunter === 'object' ? extra.state.hunter : {};
  const cls = extra.class || extra.classId || extra.state?.skills?.classId || extra.look?.cls || null;
  const args = {
    p_user: userId,
    p_name: name == null ? '' : String(name),
  };
  if (cls && KNOWN_CLASSES.has(String(cls).toLowerCase())) args.p_class = String(cls).toLowerCase();
  if (extra.look && typeof extra.look === 'object') args.p_look = extra.look;
  const zone = extra.zone || hunter.realm;
  if (zone === 'cave' || zone === 'over') args.p_zone = zone;
  const x = extra.x ?? hunter.x;
  const y = extra.y ?? hunter.y;
  const z = extra.z ?? hunter.z;
  if (Number.isFinite(Number(x))) args.p_x = Number(x);
  if (Number.isFinite(Number(y))) args.p_y = Number(y);
  if (Number.isFinite(Number(z))) args.p_z = Number(z);
  if (extra.state && typeof extra.state === 'object') args.p_state = extra.state;
  return args;
}

function mapCreateRpcError(code, extra = {}) {
  if (code === 'name_taken') return nameTaken(extra.name);
  if (code === 'slot_limit') return slotLimit(extra);
  if (code === 'name_invalid') return nameInvalid(undefined, extra);
  return unavailable('Could not create this hunter.', extra);
}

function createRemoteClient(url, serviceRoleKey) {
  const supabaseUrl = String(url || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(serviceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !(ACCEPT_URL.test(supabaseUrl) || LOCAL_URL.test(supabaseUrl))) {
    throw invalid('SUPABASE_URL is missing or not a Supabase project URL.');
  }
  if (!key) throw invalid('SUPABASE_SERVICE_ROLE_KEY is required for character persistence.');
  return createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Map a PostgREST / Postgres error onto PersistenceError.
 * Unique name is the non-PK unique index (`characters_name_lower_idx`).
 * A bare 23505 is name_taken, not a generic persist failure.
 */
export function mapSupabaseError(error, extra = {}) {
  const code = String(error?.code || '');
  const message = error?.message || 'Supabase request failed.';
  const blob = [message, error?.details, error?.hint, error?.constraint].filter(Boolean).join(' ');
  const token = String(message).trim();

  if (code === 'P0001' || extra.table === 'friendships' || /friend_cap|already_friends|\bself\b|not_found/i.test(blob)) {
    if (token === 'friend_cap' || /\bfriend_cap\b/i.test(blob)) return friendCap(extra.userId);
    if (token === 'already_friends' || /\balready_friends\b/i.test(blob)) {
      return alreadyFriends(extra.userId, extra.otherUserId);
    }
    if (token === 'self' || (code === 'P0001' && /\bself\b/i.test(blob))) return selfFriend();
    if (token === 'not_found' || (code === 'P0001' && /\bnot_found\b/i.test(blob))) {
      return hunterNotFound(extra.query || extra.otherUserId);
    }
    if (token === 'invalid' || (code === 'P0001' && /\binvalid\b/i.test(blob))) {
      return invalid('Need a hunter name or user id.', extra);
    }
  }

  if (code === '23514' && /friendships_no_self/i.test(blob)) {
    return selfFriend();
  }
  if (code === '23505') {
    if (extra.table === 'friendships' || /friendships/i.test(blob)) {
      return alreadyFriends(extra.userId, extra.otherUserId);
    }
    const pk = /characters_pkey|\(user_id\)|\buser_id\b/i.test(blob);
    const named = /characters_name|lower\(\s*name\s*\)|\bname\b/i.test(blob);
    if (pk && !named) return invalid('This account already has a character.', extra);
    return nameTaken(extra.name);
  }
  if (code === '23503') {
    if (extra.table === 'friendships' || /friendships/i.test(blob)) {
      return hunterNotFound(extra.query);
    }
    return invalid('userId is not a known auth user.', extra);
  }
  return unavailable(message, { cause: error, ...extra });
}

function wrap(error, extra = {}) {
  return mapSupabaseError(error, extra);
}

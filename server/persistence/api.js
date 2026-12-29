import { createMemoryAdapter } from './adapters/memory.js';
import { createNoopAdapter } from './adapters/noop.js';
import { alreadyImported, PersistenceError } from './errors.js';
import { requireUserId } from './ids.js';
import { createSaveQueue } from './queue.js';
import { extractLocalHunt, mergeState, sanitizeState } from './schema.js';

/**
 * Pluggable character persistence. Pass an adapter, or let
 * `openPersistence()` pick Supabase from env / memory for local tests.
 */
export function createPersistence(options = {}) {
  const adapter = options.adapter || createMemoryAdapter();
  const versions = new Map();
  const queue = createSaveQueue({
    save: (userId, state, opts) => write(userId, state, opts),
    debounceMs: options.debounceMs ?? 2000,
    intervalMs: options.intervalMs ?? 30_000,
    retries: options.retries,
    clock: options.clock,
    onError: options.onError,
  });
  if (options.autoStart !== false) queue.start();

  const signals = [];

  async function write(userId, patch, { importedAt, debitGold = 0, debitFor = 'the charter' } = {}) {
    const id = requireUserId(userId);
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await adapter.load(id);
      if (!current) throw new PersistenceError('not_found', 'Character not found.');
      const gold = Number(current.state?.gold) || 0;
      if (gold < debitGold) throw new PersistenceError('insufficient_gold', `You need more World 1 gold for ${debitFor}.`);
      const { name: _ignoreName, ...rest } = patch && typeof patch === 'object' ? patch : {};
      void _ignoreName;
      const payload = debitGold ? { ...rest, gold: gold - debitGold } : rest;
      const next = sanitizeState(mergeState(current.state || {}, withSeen(payload)));
      try {
        const saved = await adapter.save(id, next, { expectedVersion: current.version, importedAt });
        versions.set(id, Math.max(versions.get(id) || 0, saved.version));
        return saved;
      } catch (err) {
        lastError = err;
        if (err?.code !== 'conflict' || attempt === 3) throw err;
      }
    }
    throw lastError;
  }

  function remember(row) {
    if (row?.userId) versions.set(row.userId, Math.max(versions.get(row.userId) || 0, row.version));
    return row;
  }

  return {
    adapter,
    queue,
    /** The Gilantre Exchange store, or null when this adapter has none (noop). */
    market: adapter.market || null,

    async grantOnce(reward) {
      if (typeof adapter.grantOnce !== 'function') throw new Error('Transactional reward grants require the Supabase persistence adapter.');
      const result = await adapter.grantOnce(reward);
      const id = requireUserId(reward.userId);
      if (Number.isFinite(result?.version)) {
        versions.set(id, Math.max(versions.get(id) || 0, result.version));
        const pending = queue.peek(id);
        if (pending) queue.enqueue(id, pending.state);
      }
      return result;
    },

    /** Balance overrides from the database ({ data, version }); null when the adapter has none. */
    async loadStatOverrides() {
      return typeof adapter.loadStatOverrides === 'function' ? adapter.loadStatOverrides() : null;
    },

    /** Hunters who have cleared instances with a group, the most first: [{ key, name, cls, groups }] (src/data/finderRecord.js). */
    async finderRecords(limit = 300) {
      return typeof adapter.finderRecords === 'function' ? adapter.finderRecords(limit) : [];
    },
    /** Hunters who have fought in the Colosseum, best first: [{ key, name, cls, pvp }]. Empty when the adapter keeps none. */
    async pvpStandings(limit = 200, week = '') {
      return typeof adapter.pvpStandings === 'function' ? adapter.pvpStandings(limit, week) : [];
    },

    async loadCharacter(userId) {
      return remember(await adapter.load(userId));
    },

    async listCharacters(userId) {
      const id = requireUserId(userId);
      if (typeof adapter.list === 'function') {
        return (await adapter.list(id)).map(remember);
      }
      const row = await adapter.load(id);
      return row ? [remember(row)] : [];
    },

    /**
     * Add to a character's goods and XP (each amount is added to what is saved, never written over it) and save
     * at once. `delta` is { goods: { id: n }, xp: { skill: n } }.
     */
    async addProgress(userId, delta = {}) {
      const id = requireUserId(userId);
      let lastError;
      for (let attempt = 0; attempt < 4; attempt++) {
        const current = await adapter.load(id);
        if (!current) throw new PersistenceError('not_found', 'Character not found.');
        const patch = { goods: {}, xp: {} };
        for (const [key, amount] of Object.entries(delta.goods || {})) patch.goods[key] = (Number(current.state?.goods?.[key]) || 0) + (Number(amount) || 0);
        for (const [key, amount] of Object.entries(delta.xp || {})) patch.xp[key] = (Number(current.state?.xp?.[key]) || 0) + (Number(amount) || 0);
        const next = sanitizeState(mergeState(current.state || {}, patch));
        try {
          const saved = await adapter.save(id, next, { expectedVersion: current.version });
          versions.set(id, Math.max(versions.get(id) || 0, saved.version));
          return saved;
        } catch (err) {
          lastError = err;
          if (err?.code !== 'conflict' || attempt === 3) throw err;
        }
      }
      throw lastError;
    },

    /**
     * Change several parts of a character's record in one versioned write, each going by the others: `change(state)`
     * alters a copy of what is saved, and returns false to leave all of it alone. Resolves to the state saved, or null.
     */
    async amend(userId, change) {
      const id = requireUserId(userId);
      await queue.flush(id);
      for (let attempt = 0; ; attempt++) {
        const current = await adapter.load(id);
        if (!current) throw new PersistenceError('not_found', 'Character not found.');
        const state = structuredClone(current.state || {});
        if (change(state) === false) return null;
        try {
          const saved = await adapter.save(id, sanitizeState(withSeen(state)), { expectedVersion: current.version });
          versions.set(id, Math.max(versions.get(id) || 0, saved.version));
          return saved.state;
        } catch (err) {
          if (err?.code !== 'conflict' || attempt === 3) throw err;
        }
      }
    },

    /**
     * Free the slots of World 1 rows whose hunters are no longer on the account's roster: rows whose names are not
     * in `keep` are retired (kept whole, not counted, not listed). Resolves to the names retired; [] when the
     * adapter cannot retire.
     */
    async retireCharacters(userId, keep = []) {
      const id = requireUserId(userId);
      if (typeof adapter.retire !== 'function') return [];
      return adapter.retire(id, keep);
    },

    async createCharacter(userId, name, extra = {}) {
      return remember(await adapter.create(userId, name, extra));
    },

    // Check balance and save the paid destination in one versioned character write.
    async charterTravel(userId, hunter, fare) {
      const id = requireUserId(userId);
      await queue.flush(id);
      return write(id, { hunter }, { debitGold: fare });
    },

    /**
     * Sell a character a journal tool (the fishing supplies stall): the price and the tool go in one versioned write.
     * Resolves to the gold taken, 0 when they already had it, so a reply lost on the way can safely be asked again.
     */
    async buyTool(userId, tool, price) {
      const id = requireUserId(userId);
      await queue.flush(id);
      const has = (row) => row?.state?.journal?.ownedTools?.[tool] === true;
      const current = await adapter.load(id);
      if (has(current)) return 0;
      const ownedTools = { ...(current?.state?.journal?.ownedTools || {}), [tool]: true };
      await write(id, { journal: { ownedTools } }, { debitGold: price, debitFor: 'that' });
      return price;
    },

    /**
     * Persist `state`. By default the write is coalesced. Pass
     * `{ immediate: true }` on disconnect.
     */
    async saveCharacter(userId, state, opts = {}) {
      const id = requireUserId(userId);
      const queued = queue.peek(id)?.state;
      const next = mergeState(queued || {}, state);
      queue.enqueue(id, next);
      if (opts.immediate) return queue.flush(id);
      return { ok: true, queued: true, userId: id };
    },

    /**
     * One-shot import of a browser hunt (Progress JSON or roster record).
     * Stats are clamped to game caps so a local save cannot inflate XP,
     * gold, stacks, or skill points. Guests are not persisted; the world
     * server should only call this for an authenticated userId.
     */
    async importLocalSave(userId, localSaveJson) {
      const id = requireUserId(userId);
      const hunt = extractLocalHunt(localSaveJson);
      const state = sanitizeState(hunt, { importMode: true });
      state.importedAt = Date.now();
      state.last_seen = new Date().toISOString();
      let row = await adapter.load(id);
      if (row?.importedAt) throw alreadyImported(row);
      if (!row) {
        row = await adapter.create(id, state.name || hunt.name || 'Hunter', {
          look: state.look,
          state,
        });
      } else {
        // A browser's save knows nothing of the hunters hired in World 1: those stay.
        const { hires: _none, ...hunted } = state;
        row = await adapter.save(id, hunted, {
          expectedVersion: row.version,
          importedAt: new Date(state.importedAt).toISOString(),
        });
      }
      if (adapter.markImported && !row.importedAt) {
        row = await adapter.markImported(id);
      }
      return remember(row);
    },

    flush(userId) {
      return queue.flush(userId);
    },

    flushAll() {
      return queue.flushAll();
    },

    installShutdownHandlers(proc = process) {
      const stop = async () => {
        try {
          await queue.close();
        } catch (err) {
          options.onError?.(err);
        }
      };
      for (const signal of ['SIGTERM', 'SIGINT']) {
        const handler = () => {
          void stop();
        };
        proc.on(signal, handler);
        signals.push([proc, signal, handler]);
      }
      return stop;
    },

    async close() {
      for (const [proc, signal, handler] of signals) proc.off(signal, handler);
      signals.length = 0;
      await queue.close();
    },

    async listFriends(userId) {
      return adapter.listFriends(requireUserId(userId));
    },

    async listRelations(userId) {
      if (typeof adapter.listRelations !== 'function') return [];
      return adapter.listRelations(requireUserId(userId));
    },

    async setRelation(userId, targetUserId, status) {
      if (typeof adapter.setRelation !== 'function') throw new Error('Social relations are not supported by this persistence adapter.');
      return adapter.setRelation(requireUserId(userId), requireUserId(targetUserId), status);
    },

    async requestFriend(fromUserId, toUserIdOrName) {
      requireUserId(fromUserId);
      return adapter.requestFriend(fromUserId, toUserIdOrName);
    },

    async acceptFriend(userId, otherUserId) {
      return adapter.acceptFriend(requireUserId(userId), requireUserId(otherUserId));
    },

    async declineFriend(userId, otherUserId) {
      return adapter.declineFriend(requireUserId(userId), requireUserId(otherUserId));
    },

    async cancelFriend(userId, otherUserId) {
      if (typeof adapter.cancelFriend !== 'function') throw new Error('Friend request cancellation is not supported by this persistence adapter.');
      return adapter.cancelFriend(requireUserId(userId), requireUserId(otherUserId));
    },

    async removeFriend(userId, otherUserId) {
      return adapter.removeFriend(requireUserId(userId), requireUserId(otherUserId));
    },

    async isSupportStaff(userId) {
      if (typeof adapter.isSupportStaff !== 'function') return false;
      return adapter.isSupportStaff(requireUserId(userId));
    },
  };
}

export async function openPersistence(options = {}) {
  const adapter = options.adapter || (await resolveAdapter(options));
  return createPersistence({ ...options, adapter });
}

async function resolveAdapter(options) {
  const kind = options.adapterKind || process.env.MG_PERSISTENCE_ADAPTER || '';
  if (kind === 'noop') return createNoopAdapter();
  if (kind === 'memory' || options.memory) return createMemoryAdapter();
  const url = options.supabaseUrl || process.env.SUPABASE_URL || '';
  const key = options.serviceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (url && key) {
    const { createSupabaseAdapter } = await import('./adapters/supabase.js');
    return createSupabaseAdapter({ url, serviceRoleKey: key });
  }
  return createMemoryAdapter();
}

function withSeen(state) {
  return { ...state, last_seen: state.last_seen || new Date().toISOString(), savedAt: Date.now() };
}

async function peekState(adapter, userId) {
  try {
    const row = await adapter.load(userId);
    return row?.state || {};
  } catch (err) {
    if (err instanceof PersistenceError && err.code === 'not_found') return {};
    throw err;
  }
}

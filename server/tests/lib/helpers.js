import { WebSocket } from 'ws';
import { encode } from '../../protocol.js';
import { openPersistence } from '../../store.js';
import { createWorldServer } from '../../world.js';

export const ANN = '11111111-1111-4111-8111-111111111111';
export const BEA = '22222222-2222-4222-8222-222222222222';
export const CAL = '33333333-3333-4333-8333-333333333333';

const USERS = {
  ann: { userId: ANN, name: 'Ann' },
  bea: { userId: BEA, name: 'Bea' },
  cal: { userId: CAL, name: 'Cal' },
  dan: { userId: '44444444-4444-4444-8444-444444444444', name: 'Dan' },
  eve: { userId: '55555555-5555-4555-8555-555555555555', name: 'Eve' },
  fox: { userId: '66666666-6666-4666-8666-666666666666', name: 'Fox' },
};

export async function verifyToken(token) {
  return USERS[token] || null;
}

export async function startWorld(extra = {}) {
  const persist = extra.persist || await openPersistence({ memory: true });
  // Mining and chopping need a pickaxe and a hatchet. Test hunters carry the copper ones unless a test turns that off.
  if (extra.gatherTools !== false) {
    const load = persist.loadCharacter.bind(persist);
    persist.loadCharacter = async (...args) => {
      const row = await load(...args);
      if (row?.state) row.state.crafted = { copperpickaxe: true, copperhatchet: true, ...(row.state.crafted || {}) };
      return row;
    };
  }
  const srv = await createWorldServer({
    port: 0,
    persist,
    cryptoChain: extra.cryptoChain,
    tickMs: extra.tickMs ?? 25,
    memory: true,
    verifyToken: extra.verifyToken || verifyToken,
    verifyMembership: extra.verifyMembership,
    aoi: extra.aoi,
    aoiNear: extra.aoiNear,
    farHz: extra.farHz,
    zoneCap: extra.zoneCap,
    monsters: extra.monsters,
    nodes: extra.nodes,
    allowedOrigins: extra.allowedOrigins,
    env: extra.env,
    now: extra.now,
    combatRandom: extra.combatRandom,
    arenaRandom: extra.arenaRandom,
    shrineRandom: extra.shrineRandom,
    // Matches open at once in tests, unless a test is about the countdown.
    pvpCountdownMs: extra.pvpCountdownMs ?? 0,
    pvpCup: extra.pvpCup,
    // Test hunters are of an age for the Colosseum, unless a test is about that (server/tests/pvp-tiers.test.js).
    pvpLevelOf: 'pvpLevelOf' in extra ? extra.pvpLevelOf : () => 20,
    spikeRandom: extra.spikeRandom,
    finderRandom: extra.finderRandom,
    friends: extra.friends,
    friendsCap: extra.friendsCap,
    partyMax: extra.partyMax,
    inviteTtl: extra.inviteTtl,
    maxPlayers: extra.maxPlayers,
    queueGraceMs: extra.queueGraceMs,
    idleKickMs: extra.idleKickMs,
    idleKickLegacyMs: extra.idleKickLegacyMs,
    idleWarningMs: extra.idleWarningMs,
    queueStatusThrottleMs: extra.queueStatusThrottleMs,
    maxConnPerIp: extra.maxConnPerIp ?? 0,
    isStaff: extra.isStaff,
    staffLookup: extra.staffLookup,
    staffCacheMs: extra.staffCacheMs,
  });
  srv.url = `ws://127.0.0.1:${srv.port}`;
  return srv;
}

export function once(ws, type, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${type}`)), timeoutMs);
    const onMsg = (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === type) {
        clearTimeout(timer);
        ws.off('message', onMsg);
        resolve(msg);
      }
    };
    ws.on('message', onMsg);
  });
}

export function collect(ws, into) {
  ws.on('message', (raw) => into.push(JSON.parse(String(raw))));
}

export function open(url, extra = {}) {
  return new Promise((resolve, reject) => {
    const opts = {};
    if (extra.origin) opts.origin = extra.origin;
    if (extra.headers) opts.headers = extra.headers;
    if (extra.ip) opts.headers = { ...opts.headers, 'x-forwarded-for': extra.ip };
    const ws = extra.origin || extra.headers || extra.ip ? new WebSocket(url, opts) : new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

export function waitUntil(fn, timeoutMs = 2000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      try {
        if (await fn()) return resolve();
      } catch (err) {
        return reject(err);
      }
      if (Date.now() - start > timeoutMs) return reject(new Error('waitUntil timeout'));
      setTimeout(tick, 15);
    };
    tick();
  });
}

export async function hello(ws, token, extra = {}) {
  const welcome = once(ws, 'welcome');
  const payload = { token, name: extra.name, look: extra.look, resume: extra.resume };
  if (extra.caps) payload.caps = extra.caps;
  ws.send(encode('hello', payload));
  return welcome;
}

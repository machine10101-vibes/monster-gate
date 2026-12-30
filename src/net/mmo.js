/**
 * World-server socket client. Off unless ?mmo=1 (and not ?mock=1).
 *
 *   ?mmo=1&world=ws://localhost:8080
 *   VITE_WORLD_URL at build time
 *
 * `?server=` and VITE_MMO_URL still work as aliases. Wires
 * server/PROTOCOL.md into src/net/worldView.js. No sockets run on the
 * default GitHub Pages build. Waygate / trystero is untouched.
 */

import * as worldView from './worldView.js';
import { onEnchantHurt, phoenixRebirth } from '../systems/enchanting.js';
import { showServerRiftChest } from '../world/rift.js';
import { showCeilingVolley } from '../world/volcanoSpikes.js';
import { syncWorldClock } from '../world/worldClock.js';
import { localOnlyMonster } from '../entities/monsters.js';
import { PROTOCOL, TYPES, HELLO_CAPS, encode, parseFrame, parseWorldFlags, resolveWorldUrl } from './worldProtocol.js';
import { characterCreateServerMessage } from '../content/characterCreate.js';
import { refreshStatOverrides } from './statLoad.js';
import { appliedStatVersion } from '../data/statOverrides.js';
import { Coliseum } from '../systems/coliseum.js';
import { mountColiseum } from '../ui/coliseum.js';
import { GroupFinder } from '../systems/groupFinder.js';
import { Hirelings } from '../systems/hirelings.js';
import { gateUp, onceInside } from '../ui/entering.js';
import { mountFinderOverlay } from '../ui/groupFinder.js';
import { readPvpPrefs } from '../systems/pvpPrefs.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { instanceById } from '../data/instances.js';

export { PROTOCOL, TYPES, HELLO_CAPS, encode, parseFrame, parseWorldFlags, resolveWorldUrl };

/** Min gap between move frames. 84 ms keeps a combat burst at or under MOVE_PER_SEC (12). */
export const COMBAT_MOVE_GAP_MS = 84;

// These events can only affect the match that owns them. A result for a match left early
// may still update the hunter's record while another match is in progress.
const MATCH_EVENTS = new Set([
  'pvp_hit', 'pvp_mend', 'pvp_pose', 'pvp_cast', 'pvp_cast_no', 'pvp_state', 'pvp_lesson',
  'pvp_guard', 'pvp_wind', 'pvp_push', 'pvp_shrine', 'pvp_out', 'pvp_away', 'pvp_back',
]);

const SESSION_KEY = 'monster-gate-account-session';
const ACCOUNT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isAccountId(value) {
  return ACCOUNT_ID_RE.test(String(value || '').trim());
}

const BACKOFF = [1000, 2000, 4000, 8000, 15000];

/** The party World 1 last told this game of, as `hello` names it on a reconnect: null when there is none. */
export function partyClaim(party) {
  const members = (party?.members || []).map((m) => m?.id).filter((id) => typeof id === 'string' && id);
  if (!party?.id || members.length < 2) return null;
  return { id: String(party.id), leader: String(party.leader || ''), loot: party.loot === 'need_greed' ? 'need_greed' : 'round_robin', members };
}

/** The signed-in account's session with a current access token (refreshed near expiry). */
async function defaultRefreshSession({ force = false } = {}) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
  const { readAccount, refreshAccountSession } = await import('../wallet/account.js');
  const account = readAccount();
  if (!account?.accessToken) return null;
  return refreshAccountSession(account, { force });
}
const PING_MS = 5_000;
const TOKEN_WATCH_MS = 400;
export const WAKE_ETA_SEC = 60;
export const WAKE_GIVE_UP_SEC = 75;
export const WAKE_POLL_MS = 2500;
export const WAKE_TICK_MS = 1000;
export const WAKE_INITIAL_PROBE_MS = 3000;
export const WAKE_PROBE_MS = 65_000;

/** https:// (or http://) /healthz for a wss:// or ws:// world URL. */
export function healthzUrl(worldUrl) {
  if (!worldUrl) return '';
  try {
    const u = new URL(worldUrl);
    if (u.protocol === 'wss:') u.protocol = 'https:';
    else if (u.protocol === 'ws:') u.protocol = 'http:';
    u.pathname = '/healthz';
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

export function parseMmoClientFlags(search = '') {
  return parseWorldFlags(search);
}

export function resolveServerUrl(search = '', opts = {}) {
  return resolveWorldUrl(search, opts);
}

export function readAccessToken(opts = {}) {
  const walletToken = typeof opts.wallet?.accessToken === 'string' ? opts.wallet.accessToken.trim() : '';
  if (walletToken) return walletToken;
  const explicit = typeof opts.token === 'string' ? opts.token.trim() : '';
  if (explicit) return explicit;
  const stores = [];
  if (typeof sessionStorage !== 'undefined') stores.push(sessionStorage);
  if (typeof localStorage !== 'undefined') stores.push(localStorage);
  for (const store of stores) {
    try {
      const raw = JSON.parse(store.getItem(SESSION_KEY) || 'null');
      const token = raw && typeof raw.accessToken === 'string' ? raw.accessToken.trim() : '';
      if (token) return token;
    } catch {
      /* try the other store */
    }
  }
  return '';
}

export function isGuestSession(game, opts = {}) {
  if (opts.guest === true) return true;
  if (opts.guest === false) return false;
  // A signed-in account token is authoritative even if the wallet/UI state
  // still carries a stale "guest" marker during the sign-in handoff.
  const token = readAccessToken({ ...opts, wallet: opts.wallet || game?.wallet });
  return !token;
}

function localName(game) {
  return game?.character?.name || game?.net?.name || 'Hunter';
}

function localLook(game) {
  const look = game?.character?.look;
  return look ? { ...look } : null;
}

export { localOnlyMonster };

/**
 * A join World 1 answered but refused, as the hold card shows it. The connection keeps retrying behind it, so the
 * card says so instead of "World 1 is starting up".
 */
export function joinRefusalOf(msg) {
  const code = String(msg?.code || 'error');
  const why = String(msg?.message || '').trim() || 'World 1 could not let your hunter in.';
  return { code, message: `${why} (${code}) Trying again…` };
}

function toast(game, text, ms = 3200) {
  game?.hud?.toast?.(text, ms);
}

/** What a hunter is told of the instance they are in, and of being put into another copy of it. */
export function denCopyLine(msg) {
  const name = instanceById(msg?.instance)?.name;
  if (!name) return '';
  if (msg.why === 'joined') return `You are with your party in ${name} now.`;
  if (msg.why === 'parted') return `You are on your own in ${name} now.`;
  return msg.party ? `${name}: only your party is in here with you.` : `${name}: you have it to yourself. Only your party can join you.`;
}

/** The post a monster of World 1 stands at, whichever copy of an instance it is in: "yetiking_0@d7" is "yetiking_0". */
const postOf = (id) => String(id).split('@')[0];

/** The point and strength a `monster_hit` knocks back from (a ceiling spike), or null. */
export function knockFrom(msg) {
  const x = Number(msg?.kx);
  const z = Number(msg?.kz);
  const knock = Number(msg?.kn);
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(knock) || knock <= 0) return null;
  return { x, z, knock: Math.min(knock, 20) };
}

export class MmoClient {
  constructor(game, view, opts = {}) {
    this.game = game;
    this.view = view;
    this.url = opts.url;
    this.opts = opts;
    this.Socket = opts.WebSocket || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    this.ws = null;
    this.closed = false;
    this.attempt = 0;
    this.timer = 0;
    this.pingTimer = 0;
    this.you = null;
    this.features = [];
    this.resumeToken = '';
    this.bound = false;
    this.fatal = false;
    this.fatalReason = null;
    this.authRejectedToken = null;
    this.authHold = false;
    this.rejectedToken = '';
    this.lastHelloToken = '';
    this.lastMoveAt = 0;
    this.tokenWatch = 0;
    this.entities = { monsters: [], nodes: [] };
    this.nearby = new Map();
    this.wakeGen = 0;
    this.wakePoll = 0;
    this.wakeTick = 0;
    this.retryBound = false;
    this.socialRequestSeq = 0;
    this.pendingSocial = new Map();
    this.pendingMarket = new Map();
    this.pendingGather = new Map();
    this.marketSeq = 0;
    this.spendBatch = null;
    this.spendTimer = null;
    this.lootOverlay = null;
    this.lootQueue = [];
    this.rewardSnapshot = null;
    this.monsterMoveAt = new Map();
    this.monsterMovePos = new Map();
    this.riftEnterPending = false;
    this.pvpMatchId = null;
    this.pvpTeam = null;
    this.pvpMode = null;
    this.pvpQueueMode = null;
    this.pvpProposalId = null;
    this.coliseum = new Coliseum(this);
    this.finder = new GroupFinder(this);
    /** The hunters this one has hired at the tavern (src/systems/hirelings.js). */
    this.hirelings = new Hirelings(this);
    this.party = null;
    this.pendingPartyInvite = null;
    this.pvpBoard = null;
    this.queue = null;
    this.listeners = new Map();
    this.mountPvpBoard();
  }

  /** Subscribe to a World 1 frame the UI owns (queue_status, queue_admitted, idle_warning, idle_kick). */
  on(type, handler) {
    if (typeof handler !== 'function') return () => {};
    const set = this.listeners.get(type) || new Set();
    set.add(handler);
    this.listeners.set(type, set);
    return () => set.delete(handler);
  }

  emit(type, payload) {
    try { this.view?.onWorldMessage?.(type, payload); } catch { /* view may not handle this yet */ }
    try { this.game?.onWorldMessage?.(type, payload); } catch { /* game may not handle this yet */ }
    for (const fn of this.listeners.get(type) || []) {
      try { fn(payload); } catch { /* subscriber */ }
    }
    for (const fn of this.listeners.get('*') || []) {
      try { fn(type, payload); } catch { /* subscriber */ }
    }
  }

  leaveQueue() {
    if (!this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(encode(TYPES.queue_leave, {}));
    return true;
  }

  /** The Colosseum's panels (src/ui/coliseum.js): the sign-up board, the ready check, the battle and its results. */
  mountPvpBoard() {
    if (typeof document === 'undefined' || this.pvpBoard) return;
    this.coliseum.ui = mountColiseum(this.coliseum);
    this.finderOverlay = mountFinderOverlay(this.finder);
    this.pvpBoard = this.coliseum.ui.board;
    this.updatePvpBoard();
  }

  /** `away`: opened from the hunter's own menus, not at the sign in Gilantre, so walking off does not close it. */
  showPvpPanel({ away = false, tab = 'fight' } = {}) {
    const ui = this.pvpBoard;
    if (!ui || this.you?.guest !== false) return;
    this.pvpPanelAway = away;
    ui.open?.(tab);
    ui.root.style.display = 'block';
    const panel = ui.q('[data-panel]');
    if (panel) panel.style.display = 'block';
    this.sendPvp('pvp_status');
    this.coliseum.changed();
  }

  hidePvpPanel() {
    const ui = this.pvpBoard;
    if (!ui) return;
    ui.root.style.display = 'none';
    const panel = ui.q('[data-panel]');
    if (panel) panel.style.display = 'none';
  }

  get pvpPanelOpen() { return !!this.pvpBoard && this.pvpBoard.root.style.display === 'block'; }

  updatePvpBoard(message) {
    if (this.pvpBoard && this.you?.guest !== false) this.pvpBoard.root.style.display = 'none';
    if (message) this.coliseum.notice = message;
    this.coliseum?.changed();
  }

  sendPvp(type, extra = {}) {
    if (this.ws?.readyState === 1) {
      const frame = encode(type, extra);
      try {
        this.ws.send(frame);
        return true;
      } catch { /* The socket closed between the readiness check and the send. */ }
    }
    if (!type.startsWith('finder_')) this.updatePvpBoard('World connection is not ready.');
    return false;
  }

  /** Whether this hunter may ask another to a duel at all. */
  get canDuel() { return !!this.pvpDuels && !(this.coliseum.level < PVP_LEVEL); }
  /** Ask another hunter to a duel that costs nobody anything (server/pvpCalls.js). */
  challengePvp(id, even = false) { return this.sendPvp('pvp_challenge', { target_id: String(id || '').replace(/^wv:/, ''), ...(even ? { even: true } : {}) }); }
  /** What this hunter wants to hear of the Colosseum: told on joining, and when they change it in Options. */
  sendPvpPrefs(prefs = readPvpPrefs()) { return this.ws?.readyState === 1 && this.sendPvp('pvp_prefs', prefs); }

  queuePvp(mode) { return this.sendPvp('pvp_queue', { mode }); }

  /** `wait`: not in with champions, but on the list still. */
  confirmPvp(accept, wait = false) {
    if (!this.pvpProposalId) return false;
    return this.sendPvp('pvp_confirm', { proposal_id: this.pvpProposalId, accept: !!accept, ...(wait ? { wait: true } : {}) });
  }

  /** Strike the opponent the hunter has picked, or the nearest, if one is in reach and in sight. False when nobody is. */
  pvpAttackNearest(maxRange) {
    if (!this.pvpMatchId || !this.game?.player) return false;
    const { combat } = this.coliseum;
    const target = this.coliseum.foe(maxRange ?? combat.reach());
    if (!target) return false;
    if (!this.sendPvp('pvp_attack', { target_id: target.id })) return false;
    combat.struck(target.id);
    return true;
  }

  bind() {
    if (this.bound || !this.view) return;
    this.bound = true;
    this.view.onLocalMove((pose) => this.sendMove(pose));
    this.view.onChatSend((msg) => this.sendChat(msg));
    if (!this.retryBound && typeof this.view.onRetry === 'function') {
      this.retryBound = true;
      this.view.onRetry(() => this.retry());
    }
    this.view.transport = {
      reconnect: () => this.retry(),
    };
  }

  setStatus(state, info) {
    try {
      if (typeof state === 'string') this.view?.setStatus?.(state, info);
      else this.view?.setStatus?.(state.status, state);
    } catch {
      /* view may not handle this status (e.g. waking) yet */
    }
    try {
      if (this.game?.mmo === this) this.game.exchangeConnectionChanged?.();
    } catch (err) {
      this.game?.reportFault?.(err);
    }
  }

  currentToken() {
    const stored = readAccessToken({ ...this.opts, wallet: this.game?.wallet, token: '' });
    const explicit = typeof this.opts?.token === 'string' ? this.opts.token : '';
    if (explicit) {
      if (stored && stored !== explicit) return stored;
      return explicit;
    }
    return stored;
  }

  /**
   * Clear an auth rejection so a later sign-in can join without reloading.
   * Does not clear a name_taken, name_invalid, slot_limit, or zone_full rejection.
   */
  resetAuth() {
    if (this.fatalReason && this.fatalReason !== 'auth') return;
    this.fatal = false;
    this.fatalReason = null;
    this.closed = false;
    this.authRejectedToken = null;
    this.authHold = false;
    this.stopTokenWatch();
    this.rejectedToken = '';
    clearTimeout(this.timer);
    this.timer = 0;
  }

  /**
   * Provide a sign-in token. A new/changed token after an auth rejection
   * resets the rejection and reconnects.
   */
  setToken(token) {
    const next = typeof token === 'string' ? token.trim() : '';
    this.opts = { ...this.opts, token: next };
    if (next && next !== this.authRejectedToken && (!this.fatalReason || this.fatalReason === 'auth')) {
      this.resetAuth();
      this.authHold = false;
      this.rejectedToken = '';
      this.view.authReject = false;
      this.connect();
    }
    return next;
  }

  maybeClearAuthRejection() {
    if (!this.fatal || this.fatalReason !== 'auth') return;
    const token = this.currentToken();
    if (token && token !== this.authRejectedToken) this.resetAuth();
  }

  holdForAuth() {
    if (this.closed) return;
    this.authHold = true;
    this.rejectedToken = this.lastHelloToken || this.currentToken();
    this.authRejectedToken = this.rejectedToken;
    this.stopPing();
    clearTimeout(this.timer);
    this.timer = 0;
    if (this.ws) {
      this.settleGathers();
      const ws = this.ws;
      this.ws = null;
      try { ws.close(); } catch { /* already closing */ }
    }
    if (this.view) this.view.authReject = true;
    this.watchToken();
  }

  watchToken() {
    this.stopTokenWatch();
    if (this.pollToken()) return;
    const timer = setInterval(() => {
      if (this.pollToken()) this.stopTokenWatch();
    }, TOKEN_WATCH_MS);
    timer.unref?.();
    this.tokenWatch = timer;
  }

  stopTokenWatch() {
    if (this.tokenWatch) clearInterval(this.tokenWatch);
    this.tokenWatch = 0;
  }

  pollToken() {
    if (this.closed || !this.authHold) return false;
    const token = this.currentToken();
    if (!token || token === this.rejectedToken) return false;
    this.authHold = false;
    this.rejectedToken = '';
    this.authRejectedToken = null;
    this.fatal = false;
    this.fatalReason = null;
    this.stopTokenWatch();
    this.view?.clearAuthLatch?.();
    this.attempt = 0;
    this.connect();
    return true;
  }

  connect() {
    this.maybeClearAuthRejection();
    if (this.closed || this.fatal || this.authHold || !this.url || !this.Socket) return;
    // Repeated token refreshes or connect requests must not replace a healthy socket.
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    clearTimeout(this.timer);
    this.timer = 0;
    this.bind();
    void this.wakeThenOpen();
  }

  clearWake() {
    if (this.wakePoll) clearTimeout(this.wakePoll);
    if (this.wakeTick) clearInterval(this.wakeTick);
    this.wakePoll = 0;
    this.wakeTick = 0;
  }

  async probeHealthz(timeoutMs) {
    const url = healthzUrl(this.url);
    const fetchFn = this.opts.fetch || (typeof fetch === 'function' ? fetch : null);
    if (!url || typeof fetchFn !== 'function') return false;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => { try { ac?.abort(); } catch { /* ignore */ } }, timeoutMs);
    try {
      const res = await fetchFn(url, { method: 'GET', mode: 'cors', signal: ac?.signal });
      if (!res || !res.ok) return false;
      if (typeof res.json === 'function') {
        try {
          const body = await res.json();
          if (body && body.ok === false) return false;
        } catch {
          /* a 200 with no JSON still means the process is up */
        }
      }
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async wakeThenOpen() {
    this.clearWake();
    const gen = ++this.wakeGen;
    if (gen !== this.wakeGen || this.closed || this.fatal) return;
    // Choosing World 1 starts the hunt on the socket. A health probe must not
    // hold the player on the login-queue screen.
    if (!this.joinRefusal) this.setStatus(this.attempt ? 'reconnecting' : 'connecting');
    // A sign-in token lasts about an hour. Reconnecting after a server restart or a network drop
    // with an expired token was refused as signed out, so refresh it first when it is near expiry.
    await this.freshenToken();
    if (gen !== this.wakeGen || this.closed || this.fatal) return;
    this.openSocket();
  }

  /** True when a refreshed sign-in token could be obtained (a refresher, or a stored refresh token). */
  canRefreshToken() {
    if (typeof this.opts.refreshSession === 'function') return true;
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return !!(raw && typeof raw.refreshToken === 'string' && raw.refreshToken);
    } catch {
      return false;
    }
  }

  /**
   * Refreshes the account's sign-in token when it is close to expiry (or always with force) and
   * hands the new token to the socket. Never throws and never holds a connect for long.
   */
  async freshenToken({ force = false } = {}) {
    const refresh = this.opts.refreshSession ?? defaultRefreshSession;
    if (typeof refresh !== 'function') return null;
    try {
      const session = await Promise.race([
        refresh({ force }),
        new Promise((resolve) => setTimeout(() => resolve(null), 6000)),
      ]);
      const token = typeof session?.accessToken === 'string' ? session.accessToken : '';
      if (!token) return null;
      const wallet = this.game?.wallet;
      if (wallet && typeof wallet.accessToken === 'string' && wallet.accessToken !== token) wallet.accessToken = token;
      return session;
    } catch {
      return null;
    }
  }

  openSocket() {
    this.maybeClearAuthRejection();
    if (this.closed || this.fatal || !this.url || !this.Socket) return;
    if (this.ws) {
      this.settleGathers();
      const prev = this.ws;
      this.ws = null;
      try { prev.close(); } catch { /* already closing */ }
    }
    this.you = null;
    this.forgetWorldMonsters();
    if (!this.joinRefusal) this.setStatus(this.attempt ? 'reconnecting' : 'connecting');
    let ws;
    try {
      ws = new this.Socket(this.url);
    } catch (err) {
      this.fail(err);
      return;
    }
    this.ws = ws;
    const onOpen = () => {
      if (this.ws !== ws) return;
      const token = this.currentToken();
      this.lastHelloToken = token;
      const payload = {
        token,
        name: localName(this.game),
        look: localLook(this.game),
        caps: HELLO_CAPS,
      };
      if (this.resumeToken) payload.resume = this.resumeToken;
      // World 1 forgets its parties when it restarts: name this hunter's, so it can be put back (server/social.js).
      const claim = partyClaim(this.party);
      if (claim) payload.party = claim;
      ws.send(encode(TYPES.hello, payload));
    };
    const onMessage = (ev) => { if (this.ws === ws) this.onFrame(ev?.data ?? ev); };
    const onClose = (event) => {
      if (this.ws !== ws) return;
      this.stopPing();
      this.settleGathers();
      this.settleMarket();
      this.pvpQueueMode = null;
      this.pvpProposalId = null;
      const back = !this.closed && !this.fatal && !this.authHold && !this.replacedHold;
      this.coliseum.onDrop(back);
      this.finder.onDrop();
      this.hirelings.onDrop();
      this.you = null;
      this.forgetWorldMonsters();
      console.info('World socket closed', event?.code, event?.reason || '');
      this.ws = null;
      if (!this.closed && !this.fatal && !this.authHold && !this.authRetrying && !this.replacedHold) this.schedule();
    };
    if (typeof ws.addEventListener === 'function') {
      ws.addEventListener('open', onOpen);
      ws.addEventListener('message', onMessage);
      ws.addEventListener('close', onClose);
      ws.addEventListener('error', () => {});
    } else {
      ws.onopen = onOpen;
      ws.onmessage = onMessage;
      ws.onclose = onClose;
      ws.onerror = () => {};
    }
  }

  startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(encode(TYPES.ping, { t: Date.now() }));
      }
    }, PING_MS);
  }

  stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = 0;
  }

  onFrame(raw) {
    const msg = parseFrame(raw);
    if (!msg) return;
    if (msg.type === TYPES.queue_status) {
      this.queue = { position: Number(msg.position) || 0, etaMinutes: msg.etaMinutes == null ? null : Number(msg.etaMinutes) };
      this.startPing();
      this.setStatus('queued', this.queue);
      this.emit(TYPES.queue_status, this.queue);
      return;
    }
    if (msg.type === TYPES.queue_admitted) {
      this.queue = null;
      this.emit(TYPES.queue_admitted, msg);
      this.setStatus('connecting');
      return;
    }
    if (msg.type === TYPES.idle_warning) {
      toast(this.game, 'Still there? Move or act within a minute to stay in World 1.', 6000);
      this.emit(TYPES.idle_warning, msg);
      return;
    }
    if (msg.type === TYPES.idle_kick) {
      toast(this.game, 'Left World 1 after being idle, to free a place for waiting hunters.', 8000);
      this.emit(TYPES.idle_kick, msg);
      return;
    }
    if (msg.match_id && msg.match_id !== this.pvpMatchId && MATCH_EVENTS.has(msg.type)) return;
    if (msg.type === 'pvp_queue') {
      this.pvpQueueMode = msg.status === 'queued' ? msg.mode : null;
      this.pvpProposalId = null;
      this.coliseum.onQueue(msg);
      return;
    }
    if (msg.type === 'pvp_waiting') { this.coliseum.onWaiting(msg); return; }
    // Glassfall Vale, the battlefield (src/systems/valeBattle.js).
    if (msg.type === 'bf_queue') { this.coliseum.vale.onQueue(msg); return; }
    if (msg.type === 'bf_status') { this.coliseum.vale.onStatus(msg); return; }
    if (msg.type === 'bf_record') { this.coliseum.vale.onRecord(msg); return; }
    if (msg.type === 'bf_state') { this.coliseum.vale.onState(msg); return; }
    if (msg.type === 'bf_event') { this.coliseum.vale.onEvent(msg); return; }
    if (msg.type === 'bf_raising') { this.coliseum.vale.onRaising(msg); return; }
    if (msg.type === 'bf_fallen') { this.coliseum.vale.onFallen(msg); return; }
    if (msg.type === 'bf_rise') { this.coliseum.vale.onRise(msg); return; }
    if (msg.type === 'bf_reward') { this.coliseum.vale.onReward(msg); return; }
    if (msg.type === 'pvp_status') { this.coliseum.onStatus(msg); return; }
    if (msg.type === 'pvp_gauntlet') { this.coliseum.onGauntlet(msg); return; }
    if (msg.type === 'pvp_cup') { this.mountPvpBoard(); this.coliseum.onCup(msg); return; }
    if (msg.type === 'pvp_cup_soon') { this.mountPvpBoard(); this.coliseum.onCupSoon(msg); return; }
    if (msg.type === 'pvp_cup_won') { this.coliseum.onCupWon(msg); return; }
    if (msg.type === 'pvp_away' || msg.type === 'pvp_back') { this.coliseum.onAway(msg); return; }
    if (msg.type === 'pvp_call') { this.mountPvpBoard(); this.coliseum.onCall(msg); return; }
    if (msg.type === 'pvp_on') { this.mountPvpBoard(); this.coliseum.onBegun(msg); return; }
    if (msg.type === 'pvp_watchers') { this.coliseum.onWatchers(msg); return; }
    if (msg.type === 'pvp_cheer') { this.coliseum.onCheer(msg); return; }
    if (msg.type === 'pvp_challenged') { this.mountPvpBoard(); this.coliseum.onChallenged(msg); return; }
    if (msg.type === 'pvp_challenge') { this.mountPvpBoard(); this.coliseum.onChallenge(msg); return; }
    if (msg.type === 'pvp_again') { this.coliseum.onAgain(msg); return; }
    if (msg.type === 'pvp_standings') { this.coliseum.onStandings(msg); return; }
    if (msg.type === 'pvp_roll') return;
    if (msg.type === 'pvp_match_found') {
      this.pvpProposalId = msg.proposal_id;
      this.pvpQueueMode = msg.mode;
      this.mountPvpBoard();
      this.coliseum.onFound(msg);
      return;
    }
    if (msg.type === 'pvp_match_confirmation') {
      this.coliseum.onConfirmation(msg);
      return;
    }
    if (msg.type === 'pvp_match_start') {
      // Neither practice nor watching takes a hunter off the list they are waiting on.
      if (!msg.practice && !msg.watching) this.pvpQueueMode = null;
      this.pvpProposalId = null;
      this.pvpMatchId = msg.match_id;
      this.pvpTeam = msg.team;
      this.pvpMode = msg.mode;
      this.hidePvpPanel();
      this.coliseum.onStart(msg);
      return;
    }
    if (msg.type === 'pvp_hit') {
      if (msg.target === this.you?.id) {
        const player = this.game?.player;
        // The struck hunter flushes red and the blow bursts from the attacker's side, as a monster's blow does: on
        // this screen, and (Player.hurtFx tells the world; the act carries the flush) on every screen in the arena.
        if (player?.pos && Number(msg.damage) > 0 && !msg.dot) {
          const by = this.game.remotes?.get?.(`wv:${msg.attacker}`) || this.game.remotes?.get?.(msg.attacker);
          const f = player.facing;
          if (!msg.guarded) player.hurtT = Math.max(player.hurtT || 0, 0.35);
          player.hurtFx?.(Number.isFinite(by?.x) ? by.x : player.pos.x + (f?.x || 0), Number.isFinite(by?.z) ? by.z : player.pos.z + (f?.z || 1), !!msg.guarded);
        }
        if (this.game?.player) { this.game.player.hp = msg.hp; if (msg.defeated) { this.game.player.dead = true; this.game.player.setState?.('dead', 1); } this.game.refreshHud?.(); }
      }
      const row=this.nearby.get(msg.target);
      if(row){row.hp=msg.hp;row.pvp_dead=!!msg.defeated;}
      this.coliseum?.onHit(msg);
      return;
    }
    if (msg.type === 'pvp_cast') { this.coliseum.onCast(msg); return; }
    if (msg.type === 'pvp_cast_no') { this.coliseum.skills.onRefused(msg); return; }
    if (msg.type === 'pvp_state') { this.coliseum.onState(msg); return; }
    if (msg.type === 'pvp_lesson') { this.coliseum.onLesson(msg); return; }
    if (msg.type === 'pvp_guard') { this.coliseum.onGuard(msg); return; }
    if (msg.type === 'pvp_wind') { this.coliseum.onWind(msg); return; }
    if (msg.type === 'pvp_push') { this.coliseum.onPush(msg); return; }
    if (msg.type === 'pvp_shrine') { this.coliseum.onShrine(msg); return; }
    if (msg.type === 'pvp_mend') {
      if (msg.target === this.you?.id && this.game?.player && !this.game.player.dead) { this.game.player.hp = msg.hp; this.game.refreshHud?.(); }
      const row = this.nearby.get(msg.target);
      if (row) row.hp = msg.hp;
      this.coliseum.onMend(msg);
      return;
    }
    if (msg.type === 'pvp_out') { this.coliseum.onOut(msg); return; }
    if (msg.type === 'pvp_pose') {
      // World 1 did not take the last step: stand where it has this hunter.
      const p = this.game?.player;
      if (this.pvpMatchId && p?.pos && Math.hypot(p.pos.x - msg.x, p.pos.z - msg.z) > 0.9) {
        p.pos.x = msg.x;
        p.pos.z = msg.z;
        p.syncObj?.();
      }
      return;
    }
    if (msg.type === 'pvp_result') {
      this.coliseum.onResult(msg);
      return;
    }
    if (msg.type === 'pvp_match_end') {
      const wasIn = !!this.pvpMatchId && (!msg.match_id || msg.match_id === this.pvpMatchId);
      const unseen = !this.coliseum.match?.result;
      if (wasIn) {
        this.game?.leavePvpArenaFromServer?.(msg);
        this.pvpMatchId = null;
        this.pvpTeam = null;
        this.pvpMode = null;
        this.pvpQueueMode = this.coliseum.queue?.mode || null;
        this.coliseum.onEnd();
      }
      if (this.you) { this.you.pvp_rating = msg.rating ?? this.you.pvp_rating; this.you.pvp_wins = msg.wins ?? this.you.pvp_wins; this.you.pvp_losses = msg.losses ?? this.you.pvp_losses; if (msg.log) this.you.pvp_log = msg.log; }
      this.game?.syncPvpRank?.();
      // Home before the end: how it came out reaches the hunter here, since they never see the results.
      if (!wasIn && msg.practice) toast(this.game, 'You were away too long, and the champions have gone in.', 3600);
      else if (msg.watched) { if (msg.reason === 'over' && unseen) toast(this.game, 'The hunters have gone home, and the match with them.', 3200); }
      else if (!wasIn) toast(this.game, msg.won ? 'Your team won in the Colosseum.' : 'Your team fell in the Colosseum.', 3200);
      else if (msg.reason === 'left') toast(this.game, 'You left the Colosseum. Your team is still fighting.', 3200);
      this.updatePvpBoard();
      return;
    }
    if (msg.type === 'party_state') {
      this.party = msg.party || null;
      if (this.party) this.pendingPartyInvite = null;
      this.updatePvpBoard();
      return;
    }
    if (msg.type === 'party_invite_cancelled') {
      if (this.pendingPartyInvite?.invite_id === msg.invite_id) this.pendingPartyInvite = null;
      return;
    }
    if (msg.type === 'party_invite') {
      this.pendingPartyInvite = msg;
      return;
    }
    if (this.finder.onFrame(msg) || this.hirelings.onFrame(msg)) return;
    if (msg.type === 'rift_entered') {
      this.riftEnterPending = false;
      if (this.game?.world?.realm !== 'rift') this.game?.enterRiftFromServer?.(msg);
      if (this.game?.riftRun) {
        this.game.riftRun.serverOwned = true;
        this.game.riftRun.party = msg.party_size || this.game.riftRun.party;
      }
      this.syncAuthoritativeMonsters();
      this.view?.setStatus?.('online', { message: 'Inside the Waygate Rift' });
      return;
    }
    if (msg.type === 'rift_wave') {
      if (this.game?.riftRun) this.game.riftRun.wave = Number(msg.wave) || this.game.riftRun.wave;
      this.game?.hud?.banner?.(`Wave ${msg.wave}`, `${msg.count || 0} in the tear`, 2400);
      this.syncAuthoritativeMonsters();
      return;
    }
    if (msg.type === 'rift_chest_ready') {
      showServerRiftChest(this.game);
      toast(this.game, 'The Rift chest is ready. Claim it at the centre.');
      return;
    }
    if (msg.type === 'rift_chest_result') {
      if (msg.ok && this.game?.riftRun) {
        this.game.riftRun.looted = true;
        if (this.game.world?.rift?.chest) this.game.world.rift.chest.looted = true;
        if (this.game.progress?.data) {
          this.game.progress.data.riftClearAt = Date.now();
          this.game.progress.save();
          this.game.progress.act?.('rift', 1);
        }
        toast(this.game, 'Rift rewards distributed to the party.');
      } else toast(this.game, msg.message || 'The Rift chest could not be claimed.');
      return;
    }
    if (msg.type === 'rift_expired') {
      this.game?.leaveRiftFromServer?.();
      toast(this.game, 'The Rift has collapsed.');
      return;
    }
    if (msg.type === 'rift_left') return;
    if (msg.type === 'reward_snapshot') {
      // What this game has earned less spent that World 1 has not been told yet: the snapshot is read with it.
      this.rewardSnapshot = { ...msg, pendingGold: this.unsentGold(), pendingSpend: this.unsentSpend() };
      this.applyRewardSnapshot();
      return;
    }
    if (msg.type === 'monster_state') {
      this.entities.monsters = (this.entities.monsters || []).map((entry) => entry.id === msg.id
        ? { ...entry, hp: msg.hp, alive: msg.alive, controller_id: msg.controller_id ?? entry.controller_id, x: msg.x ?? entry.x, y: msg.y ?? entry.y, z: msg.z ?? entry.z, yaw: msg.yaw ?? entry.yaw, state: msg.state ?? entry.state }
        : entry);
      for (const monster of this.game?.monsters || []) {
        if (monster.serverId !== msg.id) continue;
        monster.applyServerState?.(msg);
      }
      this.syncAuthoritativeMonsters();
      this.view?.applyMonsterState?.(msg);
      return;
    }
    if (msg.type === 'monster_hit') {
      const player = this.game?.player;
      if (player && Number.isFinite(Number(msg.hp))) {
        player.hp = Math.max(0, Number(msg.hp));
        if (!msg.evaded) player.hurtT = Math.max(player.hurtT || 0, 0.35);
        // The burst of the blow, from the monster that struck, on this screen and every screen nearby.
        const by = (this.game.monsters || []).find((m) => m?.serverId && String(m.serverId) === String(msg.monster_id));
        // A blow that comes from a point of its own (a ceiling spike) bursts and knocks back from there.
        const from = knockFrom(msg);
        if (Number(msg.damage) > 0 && player.pos) {
          // The cry of a blow taken, as Player.hurt plays it; every screen nearby hears it from this hunter's
          // 'hurt' flourish (hurtFx tells them; src/net/remoteFx.js).
          this.game?.audio?.hurt?.();
          const f = player.facing;
          if (from) player.hurtFx?.(from.x, from.z, false);
          else player.hurtFx?.(by ? by.x : player.pos.x + (f?.x || 0), by ? by.z : player.pos.z + (f?.z || 1), false);
          if (from && player.knock?.set && !player.dead) {
            const dx = player.pos.x - from.x;
            const dz = player.pos.z - from.z;
            const d = Math.hypot(dx, dz) || 1;
            player.knock.set((dx / d) * from.knock, 0, (dz / d) * from.knock);
          }
        }
        // Armour enchantments answer the blow (thorns, frost, mana shield...) and Phoenix may lift a fallen hunter,
        // as Player.hurt does off World 1; what they do to monsters goes through the world like any other strike.
        if (Number(msg.damage) > 0 && player.hp > 0 && !player.dead) onEnchantHurt(this.game, by ? by.x : player.pos.x, by ? by.z : player.pos.z);
        if (player.hp === 0 && !player.dead && !phoenixRebirth(this.game)) player.die();
        const [sx, sy] = this.game.screenOf(player.pos.x, player.pos.y + 1.9, player.pos.z);
        // Upgraded armor turned the blow aside (server/world.js hurtByMonster).
        if (msg.evaded) this.game?.hud?.floatText?.(sx, sy, 'Evaded', 'gold');
        else this.game?.hud?.floatText?.(sx, sy, `-${msg.damage}`, 'hurt');
        this.game?.refreshHud?.();
      }
      return;
    }
    if (msg.type === 'ceiling_spikes') {
      // Volcanum's and the Yeti King's ceiling spikes: World 1 rolled the volley, every screen draws the same one.
      if (this.game) showCeilingVolley(this.game, msg);
      return;
    }
    if (msg.type === 'corpse') {
      this.game?.onServerCorpse?.(msg);
      return;
    }
    if (msg.type === 'corpse_update') {
      this.game?.onServerCorpseUpdate?.(msg);
      return;
    }
    if (msg.type === 'corpse_gone') {
      this.game?.onServerCorpseGone?.(msg.corpse_id);
      return;
    }
    if (msg.type === 'loot_corpse_result') {
      // World 1 left what did not fit on the body.
      if (msg.code === 'bag_full') toast(this.game, msg.message || 'No inventory space');
      return;
    }
    // Items dropped from bags (server/ground.js): one list, shown on every screen nearby.
    if (msg.type === 'ground_item') {
      this.game?.onGroundItem?.(msg);
      return;
    }
    if (msg.type === 'ground_gone') {
      this.game?.onGroundGone?.(msg);
      return;
    }
    if (msg.type === 'ground_taken') {
      this.game?.onGroundTaken?.(msg);
      return;
    }
    if (msg.type === 'loot_roll') {
      this.showLootRoll(msg);
      return;
    }
    if (msg.type === 'loot_roll_progress') {
      const status = this.lootOverlay?.dataset.rollId === msg.roll_id
        ? this.lootOverlay.querySelector('[data-role="status"]') : null;
      if (status) status.textContent = `Choices submitted: ${msg.submitted}/${msg.total}`;
      return;
    }
    if (msg.type === 'loot_roll_result') {
      this.closeLootRoll(msg.roll_id);
      if (msg.winner === this.you?.id) toast(this.game, 'You won the loot roll!');
      else if (msg.winner) toast(this.game, 'The party loot roll is complete.');
      return;
    }
    if (msg.type === 'loot_awarded') {
      const mine = msg.winner === this.you?.id;
      const landed = this.game?.applyServerReward?.(msg);
      // applyServerReward already said "No inventory space" when nothing fit: never claim it was received.
      if (!mine) toast(this.game, 'Party loot was awarded.');
      else if (landed !== false) toast(this.game, `Loot received: ${msg.amount} ${msg.id}.`);
      return;
    }
    if (msg.type === 'market_result') {
      const pending = this.pendingMarket.get(String(msg.request_id || ''));
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingMarket.delete(String(msg.request_id));
        pending.resolve(msg);
      }
      return;
    }
    if (msg.type === 'market_notice') {
      this.game?.marketNotice?.(msg);
      return;
    }
    if (msg.type === 'den_copy') {
      // Whose the instance is that they have come into: every party has it to itself (server/denCopies.js).
      const text = denCopyLine(msg);
      // A group of the Group Finder has just been told who is with them.
      if (!text || (this.finder?.run && !msg.why)) return;
      // On the way in the instance has its own word first.
      if (gateUp()) onceInside(() => setTimeout(() => this.game?.world?.realm === 'cave' && toast(this.game, text, 4200), 3400));
      else toast(this.game, text, 4200);
      return;
    }
    if (msg.type === 'balance') {
      // The guild master saved new balance (gear stats, requirements, monsters): fetch it now, not at the next check.
      if (Number(msg.version) !== appliedStatVersion()) void refreshStatOverrides();
      return;
    }
    if (msg.type === 'reward_update') {
      this.game?.applyServerReward?.(msg);
      return;
    }
    if (msg.type === 'gather_result') {
      this.pendingGather.get(String(msg.request_id || ''))?.(msg);
      return;
    }
    if (msg.type === 'skill_cast') {
      this.view?.playRemoteSkill?.(msg);
      return;
    }
    if (msg.type === 'swing') {
      this.view?.playRemoteSwing?.(msg);
      return;
    }
    if (msg.type === 'hunter_fx') {
      this.view?.playRemoteFlourish?.(msg);
      return;
    }
    if (msg.type === 'gathered') {
      // A shared node gave up its ore, log or fish, to this hunter or another: the same flourish on every screen.
      this.game?.gather?.onGathered?.(msg, this.hunterFigure(msg.caster_id));
      return;
    }
    if (msg.type === 'resources') {
      this.game?.applyResourceEdits?.(msg);
      return;
    }
    if (msg.type === 'portals') {
      this.game?.applyPortalEdits?.(msg);
      return;
    }
    if (msg.type === 'gather_fx') {
      const who = this.hunterFigure(msg.caster_id);
      if (who && who !== this.game?.player) this.game?.gather?.onGatherFx?.(msg, who);
      return;
    }
    if (msg.type === 'inspect_result') {
      this.game?.onInspectResult?.(msg);
      return;
    }
    if (typeof msg.type === 'string' && msg.type.startsWith('trade_')) {
      this.game?.onTradeFrame?.(msg);
      return;
    }
    if (msg.type === 'healed') {
      this.game?.onHealed?.(msg);
      return;
    }
    if (msg.type === 'combat_result') {
      this.view?.applyCombatResult?.(msg);
      return;
    }
    if (msg.type === 'social_result') {
      const pending=this.pendingSocial.get(String(msg.request_id||''));
      if(pending){clearTimeout(pending.timer);this.pendingSocial.delete(String(msg.request_id));pending.resolve({ok:!!msg.ok,pending:!!msg.pending,code:msg.code||'',message:msg.message||'',...(Number.isFinite(msg.paid)?{paid:msg.paid}:{})});}
      return;
    }
    if (msg.type === TYPES.pong) {
      syncWorldClock(msg.world_ms, msg.t);
      return;
    }
    if (msg.type === TYPES.welcome) {
      syncWorldClock(msg.world_ms);
      this.joinRefusal = null;
      this.authRetried = false;
      this.attempt = 0;
      this.queue = null;
      this.you = msg.you || null;
      // A new session: the monster list is told afresh, and this browser's own monsters are culled again.
      this.forgetWorldMonsters();
      this.game?.spawner?.resetOnlineCull?.();
      // A new session: World 1 tells the ground items in view afresh.
      this.game?.clearGroundItems?.();
      this.updatePvpBoard();
      this.game?.syncPvpRank?.();
      this.pvpDuels = msg.pvp_duels === true;
      this.pvpPractice = msg.pvp_practice === true;
      this.pvpGauntlet = msg.pvp_gauntlet === true;
      this.pvpWatch = msg.pvp_watch === true;
      // Duels on even footing came with the Cup.
      this.pvpCup = msg.pvp_cup === true;
      // Strikes in threes and a guard that holds (src/data/arenaBlows.js) came after it.
      this.pvpCraft = msg.pvp_craft === true;
      // Champions take the places nobody signs up for, and one of them gives lessons.
      this.pvpFill = msg.pvp_fill === true;
      this.pvpLessons = msg.pvp_lessons === true;
      // How long World 1 keeps a fighter's place when their connection is lost, and whether it kept this hunter's.
      this.pvpSeatMs = Number(msg.pvp_seat_ms) || 0;
      const seated = this.coliseum.onWelcome(msg.pvp_seat || null, msg);
      if (this.pvpDuels) this.sendPvpPrefs();
      this.finder.onWelcome(msg);
      this.hirelings.onWelcome(msg);
      this.features = Array.isArray(msg.features) ? msg.features.slice() : [];
      this.canSaveLogoutPosition = msg.logout_position === true;
      this.canSplitMarket = msg.market_dual_prices === true;
      this.canCryptoMarket = msg.market_crypto === true;
      if (this.canCryptoMarket) setTimeout(() => this.game?.checkCryptoDeliveries?.(), 4000);
      this.startPing();
      if (this.game?.riftRun?.serverOwned && msg.pose?.zone !== 'rift') this.game.leaveRiftFromServer?.();
      this.syncAuthoritativeMonsters();
      // The guild master's added and removed rocks, trees and fishing spots (server/world.js reconcileResources).
      if (msg.resources) this.game?.applyResourceEdits?.(msg.resources);
      // The guild master's placed teleport portals (server/world.js reconcilePortals).
      if (msg.portals) this.game?.applyPortalEdits?.(msg.portals);
      if (msg.resumeToken) this.resumeToken = msg.resumeToken;
      this.setStatus('online', { online: msg.online });
      if (!seated) this.view?.applySavedPose?.(msg.pose);
    } else if (msg.type === TYPES.snapshot) {
      this.entitiesSeen = true;
      this.nearby = new Map();
      for (const p of msg.players || []) if (p?.id) this.nearby.set(p.id, { ...p });
      this.view?.applySnapshot?.(msg.players || [], { online: msg.online, zone: msg.zone });
      if (msg.online != null) this.view?.setOnlineCount?.(msg.online);
      if (msg.entities) this.entities = {
        monsters: msg.entities.monsters || [],
        nodes: msg.entities.nodes || [],
        fires: msg.entities.fires || [],
      };
      this.syncAuthoritativeNodes();
      this.game?.gather?.syncFires?.(this.entities.fires);
      this.syncAuthoritativeMonsters();
    } else if (msg.type === TYPES.delta) {
      const upsert = [];
      for (const row of msg.upsert || []) {
        if (!row?.id) continue;
        const merged = { ...(this.nearby.get(row.id) || {}), ...row };
        this.nearby.set(row.id, merged);
        upsert.push(merged);
      }
      for (const id of msg.remove || []) this.nearby.delete(id);
      this.view?.applyDelta?.({ upsert, remove: msg.remove || [] });
      if (msg.online != null) this.view?.setOnlineCount?.(msg.online);
      this.applyEntityDelta(msg.entities);
      this.syncAuthoritativeMonsters();
    } else if (msg.type === TYPES.chat) {
      this.view?.pushChat?.(msg);
    } else if (msg.type === TYPES.leave && msg.id) {
      this.nearby.delete(msg.id);
      this.view?.removePlayer?.(msg.id);
    } else if (msg.type === TYPES.error) {
      if (String(msg.code || '').startsWith('pvp')) {
        // In a match these are strikes and steps that came a moment too soon or too far off: the next one lands.
        if (this.pvpMatchId && !this.coliseum.match?.result) { this.coliseum.combat.refused(msg.code); return; }
        this.coliseum.refused(msg.message || 'The Colosseum turned that down.');
        toast(this.game, msg.message || 'The Colosseum turned that down.', 2600);
        return;
      }
      if (String(msg.code || '').startsWith('finder')) {
        this.finder.refused(msg.message);
        return;
      }
      if (this.riftEnterPending && String(msg.code || '').startsWith('rift')) {
        this.riftEnterPending = false;
        if (this.game?.riftRun) this.game.riftRun.serverOwned = false;
        toast(this.game, msg.message || 'The Rift could not be opened online.');
        return;
      }
      if (msg.code === 'replaced') {
        // The hunter logged in on another device or tab: that login wins and this one is logged out of World 1.
        // It never reconnects on its own (that would kick the new login). Pressing Reconnect is a deliberate
        // choice to play here again, which logs the other device out in turn.
        this.replacedHold = true;
        clearTimeout(this.timer);
        const message = 'Logged out: your hunter logged in on another device. Press Reconnect to play here.';
        toast(this.game, message);
        this.setStatus('offline', message);
        return;
      }
      if (msg.code === 'name_taken' || msg.code === 'name_invalid' || msg.code === 'slot_limit') {
        // Hello create/list RPC: `{ type: 'error', code: 'slot_limit'|'name_taken'|'name_invalid', message }`.
        this.fatal = true;
        this.fatalReason = msg.code;
        const message = characterCreateServerMessage(msg.code) || msg.message || characterCreateServerMessage('name_invalid');
        toast(this.game, message);
        this.dispose('error', { code: msg.code, message });
        return;
      }
      if (msg.code === 'auth') {
        // Already in World 1: the server refused an action on a connection it no longer treats as
        // this hunter's (a stale socket after a restart or a second login). Sign in again quietly
        // on a fresh connection instead of sending a signed-in hunter to the sign-in window.
        if (this.you && this.ws) {
          const ws = this.ws;
          console.info('World 1 refused an action as signed out; reconnecting', msg.message || '');
          try { ws.close(); } catch { /* the close handler reconnects */ }
          return;
        }
        // The sign-in itself was refused: the token may simply have expired. Refresh it once and
        // retry before asking the hunter to sign in.
        if (!this.authRetried && this.canRefreshToken()) {
          this.authRetried = true;
          this.authRetrying = true;
          void this.freshenToken({ force: true }).then((session) => {
            this.authRetrying = false;
            if (this.closed || this.fatal) return;
            if (session?.accessToken) {
              this.connect();
              return;
            }
            this.holdForAuth();
            toast(this.game, worldView.authCopy(msg.message) || 'Sign in to hunt online.');
            this.setStatus('error', { code: 'auth', message: worldView.authCopy(msg.message) || 'Sign in to hunt online.' });
          });
          return;
        }
        this.holdForAuth();
        toast(this.game, worldView.authCopy(msg.message) || 'Sign in to hunt online.');
        this.setStatus('error', { code: 'auth', message: worldView.authCopy(msg.message) || 'Sign in to hunt online.' });
        return;
      }
      if (msg.code === 'zone_full' && !this.you) {
        // Join-time cap: hold the hunt behind the World 1 is full card. Do not toast — the card is the UI.
        this.fatal = true;
        this.fatalReason = 'zone_full';
        this.dispose('error', { code: 'zone_full', message: msg.message || 'World 1 is at capacity right now.' });
        return;
      }
      if (this.you && this.ws && this.ws.readyState === 1) {
        toast(this.game, msg.message || 'That action could not be completed.');
        return;
      }
      // World 1 answered and refused the join (it could not load the hunter, or did not take the hello). It is up,
      // so the hold must say why, not "Waking World 1… starting up", while the reconnects keep trying.
      this.joinRefusal = joinRefusalOf(msg);
      this.setStatus('error', this.joinRefusal);
    }
  }

  applyEntityDelta(entities) {
    if (!entities) return;
    const patch = (list, next) => {
      let out = list.slice();
      for (const row of next?.upsert || []) {
        const i = out.findIndex((x) => x.id === row.id);
        if (i >= 0) out[i] = { ...out[i], ...row };
        else out.push(row);
      }
      const remove = new Set(next?.remove || []);
      if (remove.size) out = out.filter((x) => !remove.has(x.id));
      return out;
    };
    this.entities = {
      monsters: patch(this.entities.monsters, entities.monsters),
      nodes: patch(this.entities.nodes, entities.nodes),
      fires: patch(this.entities.fires || [], entities.fires),
    };
    this.syncAuthoritativeNodes();
    if (entities.fires) this.game?.gather?.syncFires?.(this.entities.fires);
  }

  syncAuthoritativeNodes() {
    const nodes = this.entities?.nodes || [];
    const world = this.game?.world;
    if (!nodes.length || !world) return;
    // An ore rock matches by its own ore (`home`): while it is a silver or gold deposit its `type` is not its own.
    const kindOf = (n) => n.home || n.type;
    // World 1 sends the few nodes near the hunter, and the world holds hundreds: look those few up, by id and by kind.
    const byId = new Map();
    const byKind = new Map();
    for (const entry of nodes) {
      if (!byId.has(entry.id)) byId.set(entry.id, entry);
      if (String(entry.id).startsWith('wt:')) continue;
      if (!byKind.has(kindOf(entry))) byKind.set(kindOf(entry), []);
      byKind.get(kindOf(entry)).push(entry);
    }
    for (const local of [...(world.rockNodes || []), ...(world.treeNodes || []), ...(world.fishSpots || []), ...(world.sheepNodes || [])]) {
      const remote = byId.get(local.serverId)
        || byKind.get(kindOf(local))?.find((entry) => Math.hypot((entry.x || 0) - local.x, (entry.z || 0) - local.z) < 1.5);
      if (!remote) continue;
      local.serverId = remote.id;
      // World 1 grew this rock back as a silver or gold deposit, or back as its own ore: redraw it.
      if (remote.kind === 'mine' && remote.type && remote.type !== local.type && local.home) world.retypeRock?.(local, remote.type);
      const ready = remote.ready !== false;
      const wasReady = local.ready !== false;
      if (local.respawnT != null) {
        // The server says when a depleted node comes back. A local countdown left at 0 respawned
        // it on the very next frame, so the rock flashed full/depleted on every server update and
        // looked minable while the server still refused it.
        if (!ready) local.respawnT = Infinity;
        else if (!wasReady) {
          local.respawnT = 0;
          local.pop = 0.0001;
        }
      }
      local.ready = ready;
      if (local.full) local.full.visible = local.ready;
      if (local.dead) local.dead.visible = !local.ready;
    }
    // World trees: World 1 only knows the ones someone has chopped, by their position id.
    const trees = world.worldTrees;
    if (!trees) return;
    for (const remote of nodes) {
      if (!String(remote.id).startsWith('wt:')) continue;
      const local = trees.byId.get(remote.id);
      if (!local) continue;
      const ready = remote.ready !== false;
      if (ready === local.ready) continue;
      if (!ready) local.respawnT = Infinity;
      else {
        local.respawnT = 0;
        local.pop = 0.0001;
      }
      local.ready = ready;
      local.full.visible = ready;
      local.dead.visible = !ready;
    }
  }

  applyRewardSnapshot() {
    if (!this.rewardSnapshot || !this.game?.player) return;
    this.game.syncServerRewardState?.(this.rewardSnapshot);
    this.rewardSnapshot = null;
  }

  /**
   * Between sessions the last session's monster list is stale: matching against it would adopt monsters this
   * browser refilled while the socket was down, and dropping by it would act before the new world has spoken.
   * Until the new session's first snapshot, nothing is adopted or dropped by it.
   */
  forgetWorldMonsters() {
    this.entitiesSeen = false;
    this.entities = { ...this.entities, monsters: [] };
  }

  syncAuthoritativeMonsters() {
    if (this.you?.guest !== false || !this.game?.monsters) return;
    const allEntries = this.entities.monsters || [];
    if (!allEntries.length) {
      this.dropLocalOnlyMonsters();
      return;
    }
    for (const entry of allEntries) {
      const existing = this.game.monsters.find((monster) => monster.serverId === entry.id);
      if (existing) existing.applyServerState?.(entry);
    }
    const available = allEntries.filter((entry) => entry.alive !== false && entry.hp > 0);
    if (!available.length) {
      this.dropLocalOnlyMonsters();
      return;
    }
    // The same post in another copy of the instance (server/denCopies.js): the model on this screen is the new one's.
    const listed = new Set(allEntries.map((entry) => entry.id));
    const spare = new Map();
    for (const monster of this.game.monsters) if (monster.serverId && monster.realm === 'cave' && !monster.dead && !listed.has(monster.serverId)) spare.set(postOf(monster.serverId), monster);
    if (spare.size) for (const entry of available) {
      const local = entry.zone === 'cave' && spare.get(postOf(entry.id));
      if (!local || local.type !== entry.type || this.game.monsters.some((monster) => monster.serverId === entry.id)) continue;
      local.serverId = entry.id;
      local.lastServerHitId = undefined;
      // It takes its new place and health without a blow or a number over its head.
      local.hp = Number(entry.hp);
      local.applyServerState?.(entry);
    }
    const used = new Set((this.game.monsters || []).map((monster) => monster.serverId).filter(Boolean));
    for (const entry of available) {
      if (used.has(entry.id)) continue;
      const realm = entry.zone === 'rift' ? 'rift' : entry.zone === 'cave' ? 'cave' : 'over';
      let local = this.game.monsters
        .filter((monster) => !monster.serverAuthoritative && !monster.dead
          && monster.type === entry.type && (monster.realm || 'over') === realm)
        .map((monster) => ({ monster, distance: Math.hypot(entry.x - monster.x, entry.z - monster.z) }))
        .sort((a, b) => a.distance - b.distance)[0]?.monster;
      if (!local || Math.hypot(entry.x - local.x, entry.z - local.z) > 18) {
        if (realm !== (this.game.world?.realm || 'over')) continue;
        // Both dens are the 'cave' realm: only the one the hunter is in is on screen.
        if (realm === 'cave' && !this.game.world?.den?.contains?.(entry.x, entry.z)) continue;
        local = this.game.spawner?.spawn?.(entry.type, entry.x, entry.z, false);
        if (!local) continue;
        local.realm = realm;
      }
      local.serverId = entry.id;
      local.serverAuthoritative = true;
      used.add(entry.id);
      local.applyServerState?.(entry);
    }
    this.dropLocalOnlyMonsters();
  }

  /**
   * On World 1 every monster on screen is one of the world's: a monster this browser made for itself (a field
   * spawn the world has not matched, because the world's one there is dead or out of sight, a den's own stock)
   * would be seen, fought and looted by this hunter alone. Once the world has told us what is around, any such
   * monster goes. A dying one finishes its fall first.
   */
  dropLocalOnlyMonsters() {
    if (!this.entitiesSeen || this.you?.guest !== false || !this.game?.monsters) return;
    const list = this.game.monsters;
    for (let i = list.length - 1; i >= 0; i--) {
      const monster = list[i];
      if (!localOnlyMonster(monster)) continue;
      monster.dispose?.();
      list.splice(i, 1);
    }
  }

  showLootRoll(msg) {
    if (typeof document === 'undefined' || !msg?.roll_id) return;
    if (this.lootOverlay) {
      this.lootQueue.push(msg);
      return;
    }
    const overlay = document.createElement('section');
    overlay.className = 'mmo-loot-roll';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Party loot roll');
    overlay.dataset.rollId = msg.roll_id;
    Object.assign(overlay.style, {
      position: 'fixed', zIndex: '10020', left: '50%', top: '18%', transform: 'translateX(-50%)',
      width: 'min(360px, calc(100vw - 32px))', padding: '16px', borderRadius: '12px',
      background: '#171522', color: '#fff', border: '1px solid #b99a52',
      boxShadow: '0 12px 40px #000a', font: '14px system-ui',
    });
    const title = document.createElement('strong');
    title.textContent = `Need / Greed: ${msg.item?.id || 'party drop'} ×${msg.item?.amount || 1}`;
    const status = document.createElement('p');
    status.dataset.role = 'status';
    status.textContent = 'Choose before the roll expires.';
    Object.assign(status.style, { margin: '10px 0', color: '#ddd' });
    const actions = document.createElement('div');
    Object.assign(actions.style, { display: 'flex', gap: '8px' });
    for (const choice of ['need', 'greed', 'pass']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice[0].toUpperCase() + choice.slice(1);
      Object.assign(button.style, {
        flex: '1', padding: '9px 5px', borderRadius: '7px', border: '1px solid #8f7b52',
        background: choice === 'need' ? '#80612a' : '#302c3b', color: '#fff', cursor: 'pointer',
      });
      button.addEventListener('click', () => {
        if (!this.chooseLoot(msg.roll_id, choice)) return;
        for (const item of actions.querySelectorAll('button')) item.disabled = true;
        status.textContent = 'Choice submitted. Waiting for party…';
      }, { once: true });
      actions.append(button);
    }
    overlay.append(title, status, actions);
    document.body.append(overlay);
    this.lootOverlay = overlay;
    const ttl = Math.max(0, Number(msg.expires_at) - Date.now());
    this.lootTimer = setTimeout(() => this.closeLootRoll(), ttl);
  }

  closeLootRoll(rollId = null, advance = true) {
    if (rollId && this.lootOverlay?.dataset.rollId !== rollId) {
      this.lootQueue = this.lootQueue.filter((roll) => roll.roll_id !== rollId);
      return;
    }
    if (this.lootTimer) clearTimeout(this.lootTimer);
    this.lootTimer = 0;
    this.lootOverlay?.remove();
    this.lootOverlay = null;
    if (advance && this.lootQueue.length) this.showLootRoll(this.lootQueue.shift());
  }

  updateMonster(monster) {
    if (!this.ws || this.ws.readyState !== 1 || this.you?.guest !== false || !monster?.serverId || monster.dead
      || monster.serverController !== true) return false;
    const now = Date.now();
    const last = this.monsterMoveAt.get(monster.serverId) || 0;
    const previous = this.monsterMovePos.get(monster.serverId);
    const yaw = monster.yaw || 0;
    if (previous && Math.hypot(monster.x - previous.x, monster.z - previous.z) < 0.25
      && Math.abs(yaw - previous.yaw) < 0.12 && monster.state === previous.state
      && now - last < 750) return false;
    if (now - last < 220) return false;
    this.monsterMoveAt.set(monster.serverId, now);
    this.monsterMovePos.set(monster.serverId, { x: monster.x, z: monster.z, yaw, state: monster.state });
    this.ws.send(encode('monster_move', {
      id: monster.serverId, x: monster.x, y: monster.y, z: monster.z, yaw, state: monster.state,
    }));
    return true;
  }

  enterRift() {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false) return false;
    this.riftEnterPending = true;
    this.ws.send(encode('rift_enter'));
    return true;
  }

  leaveRift() {
    if (this.ws?.readyState !== 1) return false;
    this.ws.send(encode('rift_leave'));
    return true;
  }

  claimRiftChest() {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false) return false;
    this.ws.send(encode('rift_chest_claim'));
    return true;
  }

  /** Hunter-to-hunter trading. The world checks distance, holdings and who is busy, and swaps both offers in one step. */
  tradeSend(type, body = {}) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false) return false;
    this.ws.send(encode(type, body));
    return true;
  }

  requestTrade(targetId) { return this.tradeSend('trade_request', { target_id: String(targetId) }); }
  respondTrade(fromId, accept) { return this.tradeSend('trade_respond', { from_id: String(fromId), accept: !!accept }); }
  tradeOffer(id, offer, free) { return this.tradeSend('trade_offer', { trade_id: id, offer, free }); }
  tradeAccept(id, stage) { return this.tradeSend('trade_accept', { trade_id: id, stage }); }
  cancelTrade(id) { return this.tradeSend('trade_cancel', { trade_id: id }); }

  /** What this hunter wears, so other hunters can inspect it. */
  sendGearReport(gear) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !gear) return false;
    this.ws.send(encode('gear_report', { weapon: gear.weapon, armor: gear.armor, cls: gear.cls || null, show: gear.show || null, ench: gear.ench || null, tal: gear.tal || [] }));
    return true;
  }

  /** Ask the world for another hunter's equipment. The answer arrives as inspect_result. */
  requestInspect(targetId) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !targetId) return false;
    this.ws.send(encode('inspect', { target_id: String(targetId) }));
    return true;
  }

  /** Cast a heal on another hunter: the world checks range and rate and tells them. */
  healHunter(target, amount) {
    // Their figure's id on this screen begins with wv:, which World 1 does not know.
    const targetId = String(target || '').replace(/^wv:/, '');
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !targetId) return false;
    this.ws.send(encode('heal_target', { target_id: targetId, amount: Math.round(amount) }));
    return true;
  }

  /** Tell nearby hunters a weapon swing or shot has started, so they play all of it. Looks only. */
  sendSwing(swing) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !swing) return false;
    this.ws.send(encode('swing', { yaw: this.game?.player?.yaw, combo: swing.combo || 0, dur: swing.dur, ...(Number.isInteger(swing.n) ? { n: swing.n & 0xffff } : {}), ...(swing.pierce ? { pierce: true } : {}) }));
    return true;
  }

  /** Tell nearby hunters about a flourish this screen drew in the world (src/net/hunterFx.js). Looks only. */
  sendHunterFx(fx) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !fx?.k) return false;
    this.ws.send(encode('hunter_fx', fx));
    return true;
  }

  /** The figure of a hunter World 1 names: this hunter's own Player, or another hunter's figure; null if not in view. */
  hunterFigure(id) {
    const key = String(id || '');
    if (!key) return null;
    if (key === String(this.you?.id || '')) return this.game?.player || null;
    return this.view?.actors?.get?.(key)?.remote?.body || null;
  }

  /** The figures of every other hunter in view. */
  hunterFigures() {
    return [...(this.view?.actors?.values?.() || [])].map((a) => a.remote?.body).filter(Boolean);
  }

  /** A level-up or a fish coming off the fire, for nearby hunters to see. Looks only. */
  sendGatherFx(k, data = {}) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false) return false;
    this.ws.send(encode('gather_fx', { k, id: String(data.id || ''), b: data.b ? 1 : 0 }));
    return true;
  }

  /** A campfire this hunter just lit: World 1 keeps it for everyone nearby until it burns out. Looks only. */
  lightFire(fire) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || !fire) return false;
    this.ws.send(encode('fire_light', { x: fire.x, y: fire.y, z: fire.z, tree: fire.tree, rot: fire.rot }));
    return true;
  }

  /** Send cosmetic active-skill event to nearby World 1 observers. */
  sendSkillCast(skill, n = null) {
    if (this.ws?.readyState !== 1 || this.you?.guest !== false || typeof skill !== 'string') return false;
    // n: the cast's number, so other screens roll the same dice for its effects (src/engine/sparkDice.js actorDice).
    this.ws.send(encode('skill_cast', { skill, yaw: this.game?.player?.yaw, ...(Number.isInteger(n) ? { n: n & 0xffff } : {}) }));
    return true;
  }

  attackMonster(monsterId, combo = 0, hit = null) {
    if (!this.ws || this.ws.readyState !== 1 || !monsterId) return false;
    this.view?.emitMove?.();
    // The swing's number goes with its own contact alone; a skill, or a blow struck back, has none.
    const p = this.game?.player;
    const attack_id = (hit ? hit.kind === 'melee' && p?.swingContact : p?.attackItem?.kind === 'melee' && p.attackId) || undefined;
    const extra = hit ? { damage: hit.damage, kind: hit.kind, crit: hit.crit === true } : {};
    this.ws.send(encode('attack', { monster_id: String(monsterId), combo, attack_id, ...extra }));
    return true;
  }

  /** Tell the server an arrow was shot at a shared monster: it may be found again on the body (server/combat-loot.js). */
  sendArrowShot(monsterId, arrow) {
    if (!this.ws || this.ws.readyState !== 1 || this.you?.guest !== false || !monsterId) return false;
    this.ws.send(encode('arrow_shot', { monster_id: String(monsterId), arrow: String(arrow) }));
    return true;
  }

  /** Tell the server a shared monster was stunned or slowed (server/world.js bounds it). */
  sendMonsterStatus(monsterId, kind, time, power = 0) {
    if (!this.ws || this.ws.readyState !== 1 || this.you?.guest !== false || !monsterId) return false;
    if (kind !== 'stun' && kind !== 'slow') return false;
    this.ws.send(encode('monster_status', { monster_id: String(monsterId), kind, time: Number(time) || 0, power: Number(power) || 0 }));
    return true;
  }

  settleGathers() {
    if (!this.pendingGather?.size) return;
    for (const finish of [...this.pendingGather.values()]) finish({ ok: false, code: 'offline' });
  }

  gatherNode(nodeId, done, catchId = null, room = null) {
    if (!this.ws || this.ws.readyState !== 1 || !nodeId) return false;
    const request_id = `gather_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const finish = (result) => {
      if (!this.pendingGather.delete(request_id)) return;
      clearTimeout(timer);
      done?.(result);
    };
    const timer = setTimeout(() => finish({ ok: false, code: 'timeout', message: 'No gathering reply from World 1.' }), 12000);
    this.pendingGather.set(request_id, finish);
    try {
      this.ws.send(encode('gather', { node_id: String(nodeId), catch_id: catchId, request_id, ...(room ? { room } : {}) }));
    } catch {
      clearTimeout(timer);
      this.pendingGather.delete(request_id);
      return false;
    }
    return true;
  }

  sendCombatPose() { this.view?.emitMove?.(); }

  /**
   * Resolves true once this hunter is signed in on World 1 again, or false after `ms`. Resolves false at once
   * while the link is held and will not come back by itself (another device logged in, sign-in refused, closed).
   */
  waitForWorld(ms = 6000) {
    if (this.marketReady) return Promise.resolve(true);
    const stuck = () => this.closed || this.fatal || this.replacedHold || this.authHold;
    if (stuck()) return Promise.resolve(false);
    return new Promise((resolve) => {
      const until = Date.now() + Math.max(0, ms);
      const tick = () => {
        if (this.marketReady) return resolve(true);
        if (stuck() || Date.now() >= until) return resolve(false);
        setTimeout(tick, 250);
      };
      setTimeout(tick, 250);
    });
  }

  async saveLogoutPosition() {
    if (!this.marketReady || !this.canSaveLogoutPosition) return { ok: false, code: 'offline' };
    const p = this.game?.player?.pos;
    if (!Number.isFinite(p?.x) || !Number.isFinite(p?.z)) return { ok: false, code: 'logout_position_stale' };
    this.view?.emitMove?.({ forLogout: true });
    return this.send('logout_position', { x: p.x, z: p.z });
  }

  /** Asks the server to give this hunter one item (by index) or everything from a slain monster's body, up to the bag's room. */
  lootCorpse(corpseId, which, room = null) {
    if (!this.ws || this.ws.readyState !== 1 || !corpseId) return false;
    const frame = { corpse_id: String(corpseId), index: which === 'all' ? 'all' : Number(which) };
    // How much of each item the bag can take (Progress.roomForBody): World 1 leaves the rest on the body.
    if (room && typeof room === 'object') frame.room = room;
    this.ws.send(encode('loot_corpse', frame));
    return true;
  }

  /** True while World 1 can keep what this hunter drops (server/ground.js). */
  get groundReady() {
    return !this.closed && this.ws?.readyState === 1 && !!this.you;
  }

  /** Ask World 1 to lay a bag stack on the ground. Resolves with { ok, code, message }. */
  dropToGround(kind, item, qty) {
    return this.send('ground_drop', { kind, item: String(item), qty: Math.max(1, Math.floor(Number(qty) || 1)) });
  }

  /** Ask World 1 for a stack lying on the ground. What arrives comes as ground_taken. */
  takeFromGround(id) {
    return this.send('ground_take', { ground_id: String(id) });
  }

  chooseLoot(rollId, choice) {
    if (!this.ws || this.ws.readyState !== 1 || !rollId || !['need', 'greed', 'pass'].includes(choice)) return false;
    this.ws.send(encode('loot_roll_choice', { roll_id: String(rollId), choice }));
    return true;
  }

  send(type, extra = {}) {
    if (!this.ws || this.ws.readyState !== 1 || !type) return Promise.resolve({ok:false,code:'offline',message:'World connection is not ready.'});
    const request_id=`social_${++this.socialRequestSeq}`;
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{this.pendingSocial.delete(request_id);resolve({ok:false,code:'timeout',message:'The world server did not confirm that action.'});},10000);
      this.pendingSocial.set(request_id,{resolve,timer});
      try{this.ws.send(encode(type,{...extra,request_id}));}
      catch{clearTimeout(timer);this.pendingSocial.delete(request_id);resolve({ok:false,code:'offline',message:'World connection was interrupted.'});}
    });
  }

  /** True while this hunter is signed in on World 1 and can use the Exchange. */
  get marketReady() {
    return !this.closed && !this.replacedHold && !this.authHold
      && this.ws?.readyState === 1 && this.you?.guest === false;
  }

  /** Answers every Exchange request still waiting when the socket goes: the outcome is unknown, not refused. */
  settleMarket() {
    for (const [id, pending] of this.pendingMarket) {
      clearTimeout(pending.timer);
      this.pendingMarket.delete(id);
      pending.resolve({ ok: false, code: 'market_unknown' });
    }
  }

  /** One Exchange request; resolves with the server's market_result (ok, code and data). */
  marketRequest(type, body = {}) {
    if (!this.marketReady) return Promise.resolve({ ok: false, code: 'market_offline' });
    const request_id = `market_${++this.marketSeq}`;
    return new Promise((resolve) => {
      // No answer in time: World 1 may still have made the trade, so say so instead of "try again".
      const timer = setTimeout(() => {
        this.pendingMarket.delete(request_id);
        resolve({ ok: false, code: 'market_unknown' });
      }, 12000);
      // Closing the panel is fine, but a different hunter must never apply this receipt to their bag or purse.
      const address = this.game?.progress?.address;
      const receipt = (result) => resolve(this.game?.progress?.address === address ? result : { ok: false, code: 'market_unknown' });
      this.pendingMarket.set(request_id, { resolve: receipt, timer });
      try {
        this.ws.send(encode(type, { ...body, request_id }));
      } catch {
        clearTimeout(timer);
        this.pendingMarket.delete(request_id);
        resolve({ ok: false, code: 'market_offline' });
      }
    });
  }

  /**
   * Mirrors something the hunter used, sold or dropped in their own game onto World 1, so the
   * Exchange never sells what is already gone. Batched; only ever lowers server counts.
   */
  reportSpend(kind, id, n) {
    if (this.you?.guest === true || !(n > 0)) return;
    const b = (this.spendBatch ||= { gold: 0, goods: {}, materials: {}, gear: [] });
    if (kind === 'gold') b.gold += n;
    else if (kind === 'good') b.goods[id] = (b.goods[id] || 0) + n;
    else if (kind === 'material') b.materials[id] = (b.materials[id] || 0) + n;
    else if (kind === 'gear' && !b.gear.includes(id)) b.gear.push(id);
    this.queueFlush();
  }

  /** Gold earned in the hunter's own game (quests, bounties, sales), told to World 1 so its record keeps the same purse. */
  reportEarn(n) {
    n = Math.floor(Number(n) || 0);
    if (this.you?.guest === true || !(n > 0)) return;
    this.earnBatch = Math.min(Number.MAX_SAFE_INTEGER, (this.earnBatch || 0) + n);
    this.queueFlush();
  }

  /** Earned less spent gold not yet sent to World 1. */
  unsentGold() {
    return (this.earnBatch || 0) - (this.spendBatch?.gold || 0);
  }

  /** Goods and materials used, sold or dropped in this game and not yet sent to World 1. */
  unsentSpend() {
    const b = this.spendBatch;
    return { goods: { ...(b?.goods || {}) }, materials: { ...(b?.materials || {}) }, ...(b?.gear?.length ? { gear: [...b.gear] } : {}) };
  }

  queueFlush(ms = 1200) {
    if (!this.spendTimer && !this.closed) this.spendTimer = setTimeout(() => this.flushSpend(), ms);
  }

  /** Sends what was spent and earned. Out of reach of World 1, it is kept and sent once the hunter is back. */
  flushSpend() {
    clearTimeout(this.spendTimer);
    this.spendTimer = null;
    if (!this.spendBatch && !this.earnBatch) return;
    if (!this.marketReady) {
      this.queueFlush(3000);
      return;
    }
    const b = this.spendBatch;
    const earn = this.earnBatch;
    // A socket may close between the two sends. Retry only the part that never left.
    try {
      if (b) {
        this.ws.send(encode('inv_spend', b));
        this.spendBatch = null;
      }
      if (earn > 0) {
        this.ws.send(encode('inv_earn', { gold: earn }));
        this.earnBatch = 0;
      }
    } catch {
      this.queueFlush(3000);
    }
  }

  friendRequest(name) {
    const value = String(name || '').trim();
    const extra = isAccountId(value) ? { user_id: value } : { name: value };
    return this.send('friend_request', extra);
  }

  friendAccept(userId) { return this.send('friend_accept', { user_id: userId }); }
  friendDecline(userId) { return this.send('friend_decline', { user_id: userId }); }
  friendRemove(userId) { return this.send('friend_remove', { user_id: userId }); }
  friendList() { return this.send('friend_list'); }
  blockPlayer(userId) { return this.send('block', { user_id: userId }); }
  unblockPlayer(userId) { return this.send('unblock', { user_id: userId }); }
  ignorePlayer(userId) { return this.send('ignore', { user_id: userId }); }
  unignorePlayer(userId) { return this.send('unignore', { user_id: userId }); }

  partyInvite(target) {
    const value = String(target || '').trim();
    const extra = value.length <= 16 && !value.includes('_') ? { name: value } : { id: value };
    return this.send('party_invite', extra);
  }

  partyAccept(inviteId) { return this.send('party_accept', { invite_id: inviteId }); }
  partyDecline(inviteId) { return this.send('party_decline', { invite_id: inviteId }); }
  partyLoot(loot) { return this.send('party_loot', { loot }); }
  partyLeave() { return this.send('party_leave'); }
  partyKick(id) { return this.send('party_kick', { id }); }
  partyPromote(id) { return this.send('party_promote', { id }); }

  sendWhisper(to, text) {
    return this.send('whisper', { to, text });
  }

  sendMove(pose) {
    if (!this.ws || this.ws.readyState !== 1 || !this.you || !pose) return false;
    const now = (this.now || Date.now)();
    // Extra combat poses (hit / swing / skill) share this gate with the 10 Hz
    // walk stream so the wire stays at or under the server's 12/s move bucket.
    if (this.lastMoveAt && now - this.lastMoveAt < COMBAT_MOVE_GAP_MS) return false;
    this.lastMoveAt = now;
    // `block` is untrusted client INTENT (shield raised or lowered). The world
    // server must validate stamina and timing; this client never assumes honour.
    this.ws.send(encode(TYPES.move, {
      x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw,
      anim: pose.anim, move: pose.move,
      combo: pose.combo, attack_u: pose.attack_u, block: !!pose.block, act: pose.act || null,
      held: pose.held, sheath: pose.sheath,
      look: pose.look, armor: pose.armor, hp: pose.hp, max_hp: pose.max_hp, zone: pose.zone,
      spirit_ratio: pose.spirit_ratio,
    }));
    return true;
  }

  /** The hunter is suddenly somewhere else (a Rogue's step): tell World 1 now, not at the next walk pose. */
  sendStep() {
    this.lastMoveAt = 0;
    this.view?.emitMove?.();
  }

  sendChat(msg) {
    if (!this.ws || this.ws.readyState !== 1 || !msg) return;
    const text = String(msg.text || '').trim();
    if (!text) return;
    const channel=['world','zone','party'].includes(msg.channel)?msg.channel:'world';
    this.ws.send(encode(TYPES.chat, { channel, text }));
  }

  fail() {
    this.setStatus('reconnecting', { message: 'World server unreachable' });
    this.schedule();
  }

  schedule() {
    if (this.closed || this.fatal) return;
    if (this.joinRefusal) this.setStatus('error', this.joinRefusal);
    else this.setStatus('reconnecting');
    const wait = BACKOFF[Math.min(this.attempt, BACKOFF.length - 1)];
    this.attempt += 1;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), wait);
  }

  retry() {
    if (this.replacedHold) {
      // A fresh login, not a resume: the server refuses a replaced device's old resume token.
      this.replacedHold = false;
      this.resumeToken = '';
    }
    if (this.authHold) {
      if (this.pollToken()) return;
      return;
    }
    this.maybeClearAuthRejection();
    if (this.fatalReason === 'zone_full') {
      this.fatal = false;
      this.fatalReason = null;
    }
    if (this.fatal) return;
    this.closed = false;
    this.attempt = 0;
    this.clearWake();
    this.wakeGen += 1;
    clearTimeout(this.timer);
    this.settleGathers();
    if (this.ws) {
      try { this.ws.close(); } catch { /* already closing */ }
      this.ws = null;
    }
    this.connect();
  }

  dispose(status = 'offline', detail) {
    this.finderOverlay?.dispose();
    this.finderOverlay = null;
    this.finder.onDrop();
    this.coliseum.onDrop();
    this.coliseum.ui?.dispose(); this.coliseum.ui = null; this.pvpBoard = null;
    // Send what was spent and earned while the socket is still open; never carry it over to another hunter.
    this.flushSpend();
    clearTimeout(this.spendTimer);
    this.spendTimer = null;
    this.spendBatch = null;
    this.earnBatch = 0;
    this.closed = true;
    this.lootQueue = [];
    this.closeLootRoll(null, false);
    this.wakeGen += 1;
    this.clearWake();
    this.stopPing();
    this.stopTokenWatch();
    clearTimeout(this.timer);
    this.settleGathers();
    this.settleMarket();
    for(const [id,pending] of this.pendingSocial){clearTimeout(pending.timer);pending.resolve({ok:false,code:'offline',message:'World connection closed before the action was confirmed.'});this.pendingSocial.delete(id);}
    if (this.ws) {
      try { this.ws.close(); } catch { /* already closing */ }
      this.ws = null;
    }
    this.setStatus(status, typeof detail === 'string' ? { message: detail } : detail);
  }
}

/**
 * Mount the socket client. No-ops unless ?mmo=1 and not ?mock=1.
 * Without a server URL, or without an account session, the view stays disconnected.
 */
export function attachMmo(game, view, opts = {}) {
  const search = opts.search ?? (typeof location !== 'undefined' ? location.search : '');
  const flags = parseMmoClientFlags(search);
  if (!flags.enabled) return null;
  const target = view || game?.worldView || worldView;
  if (isGuestSession(game, opts)) {
    target?.setStatus?.({ status: 'offline', detail: 'Sign in to hunt online.' });
    toast(game, 'Sign in to hunt online.');
    return null;
  }
  const url = resolveWorldUrl(search, opts);
  if (!url) {
    target?.setStatus?.({ status: 'offline', detail: 'No world server' });
    return null;
  }
  const client = new MmoClient(game, target, { ...opts, url });
  if (game) game.mmo = client;
  client.connect();
  if (typeof window !== 'undefined') window.__mmo = client;
  return client;
}

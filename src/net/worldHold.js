/**
 * The hunt is held whenever World 1 is not connected. Monster Gate is online-only: a dropped
 * socket, a sleeping server or a refused sign-in must never turn into a hunt played alone on the
 * device, so while this hold is up the game does not step (no kills, loot, XP, gathering or
 * crafting) and the HUD cannot be used. The hold lifts by itself when the socket is back.
 *
 * Exception: when World 1 refuses the join at capacity (`zone_full`), the hunter can wait in a
 * queue (MG Servers PR #498 `queue_status` while connected, or auto-retry with backoff on older servers)
 * or choose Play solo. Play solo is an explicit capacity escape, not a guest session — the
 * signed-in hunt and account save keep going.
 *
 * worldHoldState() is the rule (pure, tested). WorldHold paints the card and is driven once a
 * frame from Game.loop.
 */

import { idleKickTitle, WORLD_FULL } from '../content/worldFull.js';
import {
  QUEUE_EVENTS,
  admitDocumentTitle,
  applyQueueEvent,
  createQueueTabLock,
  emptyQueueUi,
  idleWarningCopy,
  queueDocumentTitle,
  queueStatusCopy,
  sendIdleHere,
  shouldPreferQueueOverFull,
} from './worldQueue.js';

export const HOLD_JOIN_TITLE = 'Joining World 1…';
export const HOLD_WAKE_TITLE = 'Waking World 1…';
export const HOLD_LOST_TITLE = 'Connection lost';
export const HOLD_DOWN_TITLE = 'World 1 is not connected';
export const HOLD_JOIN_MSG = 'Your hunt starts as soon as World 1 answers.';
export const HOLD_WAKE_MSG = 'World 1 is starting up. Your hunt starts as soon as it answers.';
export const HOLD_LOST_MSG = 'Reconnecting to World 1. Your hunt is held until you are back: nothing is gained or lost while you wait.';
export const HOLD_DOWN_MSG = 'Your hunt is held until World 1 is back: nothing is gained or lost while you wait.';
export const HOLD_RETRY_BTN = 'Reconnect now';
export const HOLD_LEAVE_BTN = 'Leave hunt';
/** Auto-retry waits while World 1 is at the player cap (servers that still close with zone_full). */
export const FULL_BACKOFF_MS = [4000, 8000, 15000, 30000, 60000];
/** Screens that keep working on a held hunt: sign-in, the hunter camp and World 1's own windows. */
export const HOLD_LIVE_IDS = ['world-hold', 'world-idle-warn', 'title', 'charselect', 'world-auth', 'world-name', 'world-wake', 'loading', 'gl-fail', 'rotate-overlay'];
/** A healthy join takes well under this, so the card does not flash on every entry. */
export const HOLD_CARD_DELAY_MS = 1200;
export const HOLD_STUCK_MSG = 'The game could not start its World 1 connection.';
/** While a hunt has no World 1 connection of its own yet, the hold asks for one this often… */
export const HOLD_MOUNT_RETRY_MS = 1500;
/** …and after this long without one it says so, with a Reconnect button, instead of "Joining". */
export const HOLD_MOUNT_LIMIT_MS = 10000;

/**
 * @param started     a hunter is in the world
 * @param local       developer-only local hunt, or an explicit Play-solo-while-full hunt
 * @param status      worldView status, or '' while the view is still mounting
 * @param authReject  World 1 refused the sign-in: the sign-in panel is on screen
 * @param code        worldView error code ('auth', 'name_taken', 'zone_full', ...)
 * @param message     server / client detail text for an offline or error state
 * @param everOnline  this hunt has been connected at least once
 * @param client      the hunt has its World 1 connection (false while the game is still starting it)
 * @param stalled     the game has gone HOLD_MOUNT_LIMIT_MS without being able to start one
 * @param queueSeen   a queue_status frame has arrived this join (wins over zone_full)
 * @param queue       { position, etaMinutes } from the last queue_status
 * @param admitted    queue_admitted received; waiting for welcome
 * @param otherTab    another tab already holds this account's place
 * @param idleKicked  idle_kick received; show Rejoin instead of the queue
 */
export function worldHoldState({
  started = false,
  local = false,
  status = '',
  authReject = false,
  code = '',
  message = '',
  everOnline = false,
  client = true,
  stalled = false,
  queueSeen = false,
  queue = null,
  admitted = false,
  otherTab = false,
  idleKicked = false,
} = {}) {
  if (!started || local) return { held: false, kind: 'none', card: false, title: '', message: '', retry: false };
  if (idleKicked) {
    return {
      held: true,
      kind: 'idlekick',
      card: true,
      title: idleKickTitle(),
      message: WORLD_FULL.idleKick,
      retry: true,
    };
  }
  if (status === 'online') return { held: false, kind: 'none', card: false, title: '', message: '', retry: false };
  // These states already put their own window on screen; the hunt is still held behind it.
  if (authReject || code === 'auth' || code === 'pass_expired') {
    return { held: true, kind: 'auth', card: false, title: '', message: '', retry: false };
  }
  if (code === 'name_taken' || code === 'name_invalid') return { held: true, kind: 'name', card: false, title: '', message: '', retry: false };
  if (code === 'slot_limit') return { held: true, kind: 'slots', card: true, title: 'No hunter slots', message: String(message || '').trim(), retry: false };

  const queuedNow = status === 'queued'
    || queueSeen
    || (queue && Number(queue.position) > 0);
  if (admitted && status !== 'online') {
    return {
      held: true,
      kind: 'admitted',
      card: true,
      title: WORLD_FULL.admit,
      message: '',
      retry: false,
    };
  }
  if (queuedNow) {
    return {
      held: true,
      kind: 'queue',
      card: true,
      title: WORLD_FULL.title,
      message: otherTab ? WORLD_FULL.otherTab : WORLD_FULL.body,
      retry: false,
    };
  }

  if (code === 'zone_full') {
    return {
      held: true,
      kind: 'full',
      card: true,
      title: WORLD_FULL.title,
      message: WORLD_FULL.body,
      retry: true,
    };
  }
  if (status === 'waking') return { held: true, kind: 'waking', card: false, title: '', message: '', retry: false };
  const detail = String(message || '').trim();
  // A hunt with no connection of its own yet has not tried World 1 at all: its view still reads
  // "offline" only because nothing has reported to it. That is joining, never "not connected".
  const unstarted = !client && !detail && (!status || status === 'offline');
  if (unstarted && stalled) return { held: true, kind: 'down', card: true, title: HOLD_DOWN_TITLE, message: `${HOLD_STUCK_MSG} ${HOLD_DOWN_MSG}`, retry: true };
  if (unstarted || !status || status === 'connecting') {
    return { held: true, kind: 'joining', card: true, title: everOnline ? HOLD_LOST_TITLE : HOLD_JOIN_TITLE, message: everOnline ? HOLD_LOST_MSG : HOLD_JOIN_MSG, retry: false };
  }
  if (status === 'reconnecting') {
    return everOnline
      ? { held: true, kind: 'reconnecting', card: true, title: HOLD_LOST_TITLE, message: HOLD_LOST_MSG, retry: true }
      : { held: true, kind: 'reconnecting', card: true, title: HOLD_WAKE_TITLE, message: HOLD_WAKE_MSG, retry: true };
  }
  return { held: true, kind: 'down', card: true, title: HOLD_DOWN_TITLE, message: detail ? `${detail} ${HOLD_DOWN_MSG}` : HOLD_DOWN_MSG, retry: true };
}

export function fullRetryWait(attempt, table = FULL_BACKOFF_MS) {
  const n = Math.max(0, Math.floor(Number(attempt) || 0));
  return table[Math.min(n, table.length - 1)];
}

/** True when the hunt has something driving its World 1 status: the socket client (or a dev mock feed). */
export function hasWorldClient(game) {
  return !!(game?.mmo || game?.worldView?.transport);
}

function readLiveQueue(game) {
  const fromMmo = game?.mmo?.queue;
  if (fromMmo && Number(fromMmo.position) > 0) return fromMmo;
  const view = game?.worldView;
  if (view?.status === 'queued') {
    const d = view.detail && typeof view.detail === 'object' ? view.detail : {};
    return { position: Number(d.position) || 0, etaMinutes: d.etaMinutes == null ? null : d.etaMinutes };
  }
  return null;
}

/** Reads the live game into worldHoldState(). `search` decides whether a dev guest hunt is local. */
export function holdStateOf(game, {
  search = '',
  everOnline = false,
  stalled = false,
  queueUi = null,
} = {}) {
  const view = game?.worldView;
  const online = /(?:^|[?&])mmo=1(?:&|$)/.test(String(search || ''));
  const ui = queueUi || emptyQueueUi();
  const live = readLiveQueue(game);
  const queueSeen = !!(ui.queueSeen || live);
  const code = view?.errorCode?.() || game?.mmo?.fatalReason || '';
  return worldHoldState({
    started: !!game?.started,
    local: !!game?.capacitySolo || (game?.wallet?.kind === 'guest' && !online),
    status: view?.status || '',
    authReject: !!view?.authReject,
    code: queueSeen && shouldPreferQueueOverFull(queueSeen, code) ? '' : code,
    message: view?.errorMessage?.() || '',
    everOnline,
    client: hasWorldClient(game),
    stalled,
    queueSeen,
    queue: live || (ui.position ? { position: ui.position, etaMinutes: ui.etaMinutes } : null),
    admitted: !!ui.admitted,
    otherTab: !!ui.otherTab,
    idleKicked: !!ui.idleKicked,
  });
}

export class WorldHold {
  constructor(game, { now } = {}) {
    this.game = game;
    this.now = now || (() => Date.now());
    this.held = false;
    this.heldAt = 0;
    this.everOnline = false;
    this.state = worldHoldState();
    this.ui = null;
    this.idleUi = null;
    /** When this hunt was first seen without a World 1 connection of its own (0 = it has one). */
    this.mountSince = 0;
    this.mountAskedAt = 0;
    this.fullAttempt = 0;
    this.fullNextAt = 0;
    this.queueUi = emptyQueueUi();
    this.boundMmo = null;
    this.unsubMmo = null;
    this.tabLock = null;
    this.idleUnsubs = [];
    this.savedTitle = '';
    this.admitCued = false;
    this.focusedKind = '';
  }

  /** Call once a frame. Returns true while the hunt must not step. */
  sync() {
    const g = this.game;
    this.bindClient();
    if (!g?.started) {
      this.everOnline = false;
      if (this.queueUi.queueSeen || this.queueUi.idleKicked) this.resetQueueUi();
    } else if (g.worldView?.status === 'online') {
      this.everOnline = true;
      if (this.queueUi.queueSeen || this.queueUi.admitted) this.onOnline();
    }
    const search = typeof location !== 'undefined' ? location.search : '';
    const client = hasWorldClient(g);
    if (!g?.started || client) this.mountSince = 0;
    else if (!this.mountSince) this.mountSince = this.now();
    const stalled = !!this.mountSince && this.now() - this.mountSince >= HOLD_MOUNT_LIMIT_MS;
    const state = holdStateOf(g, { search, everOnline: this.everOnline, stalled, queueUi: this.queueUi });
    this.state = state;
    if (state.kind === 'full') this.tickFullQueue();
    else this.resetFullQueue();
    // A held hunt must always have a connection trying to reach World 1; never wait for a click.
    // Queue-capable sockets stay connected (server pushes). Fallback full retries via tickFullQueue.
    // A second tab that is not the owner must not extra-rejoin.
    const skipMount = state.kind === 'full'
      || state.kind === 'queue'
      || state.kind === 'admitted'
      || this.queueUi.otherTab;
    if (state.held && !client && !skipMount) this.mount();
    // The rule above decides the hold. A fault while painting it must not release the hunt.
    try {
      if (state.held && !this.held) this.begin();
      else if (!state.held && this.held) this.end();
      if (state.held) this.paint(state);
      this.paintIdleWarning();
    } catch (err) {
      g?.reportFault?.(err);
    }
    return state.held;
  }

  bindClient() {
    const mmo = this.game?.mmo;
    if (mmo === this.boundMmo) return;
    try { this.unsubMmo?.(); } catch { /* previous client */ }
    this.unsubMmo = null;
    this.boundMmo = mmo || null;
    if (!mmo) return;
    const onMsg = (type, payload) => this.handleWorldMessage(type, payload);
    if (typeof mmo.on === 'function') {
      const off = [
        mmo.on(QUEUE_EVENTS.status, (p) => this.handleWorldMessage(QUEUE_EVENTS.status, p)),
        mmo.on(QUEUE_EVENTS.admitted, (p) => this.handleWorldMessage(QUEUE_EVENTS.admitted, p)),
        mmo.on(QUEUE_EVENTS.idleWarning, (p) => this.handleWorldMessage(QUEUE_EVENTS.idleWarning, p)),
        mmo.on(QUEUE_EVENTS.idleKick, (p) => this.handleWorldMessage(QUEUE_EVENTS.idleKick, p)),
        mmo.on('*', onMsg),
      ];
      this.unsubMmo = () => { for (const fn of off) try { fn?.(); } catch { /* */ } };
    }
  }

  handleWorldMessage(type, payload) {
    if (type === QUEUE_EVENTS.status || type === 'queued') {
      this.queueUi = applyQueueEvent(this.queueUi, QUEUE_EVENTS.status, payload || {});
      this.claimQueueTab();
      this.cueQueueTitle();
      return;
    }
    if (type === QUEUE_EVENTS.admitted) {
      this.queueUi = applyQueueEvent(this.queueUi, QUEUE_EVENTS.admitted, payload || {});
      this.cueAdmitted();
      return;
    }
    if (type === QUEUE_EVENTS.idleWarning) {
      this.queueUi = applyQueueEvent(this.queueUi, QUEUE_EVENTS.idleWarning, payload || {});
      this.armIdleDismiss();
      return;
    }
    if (type === QUEUE_EVENTS.idleKick) {
      this.queueUi = applyQueueEvent(this.queueUi, QUEUE_EVENTS.idleKick, payload || {});
      this.clearIdleDismiss();
      this.restoreTitle();
      return;
    }
    if (type === 'welcome' || type === 'online') {
      this.onOnline();
    }
  }

  claimQueueTab() {
    if (typeof document === 'undefined') return;
    if (!this.tabLock) {
      this.tabLock = createQueueTabLock({ now: this.now });
      this.tabLock.onChange((snap) => {
        if (snap.otherTab) this.queueUi = applyQueueEvent(this.queueUi, 'other_tab');
        if (snap.leave && this.tabLock?.isOwner?.()) this.leaveQueue();
      });
    }
    this.tabLock.claim();
    if (this.tabLock.otherTab()) this.queueUi = applyQueueEvent(this.queueUi, 'other_tab');
  }

  cueQueueTitle() {
    if (typeof document === 'undefined') return;
    if (!this.savedTitle) this.savedTitle = document.title || 'Monster Gate';
    document.title = queueDocumentTitle(this.queueUi.position);
  }

  cueAdmitted() {
    if (this.admitCued) return;
    this.admitCued = true;
    if (typeof document !== 'undefined') {
      if (!this.savedTitle) this.savedTitle = document.title || 'Monster Gate';
      document.title = admitDocumentTitle();
    }
    try {
      const audio = this.game?.audio;
      audio?.unlock?.();
      if (typeof audio?.gateOpen === 'function') audio.gateOpen();
      else audio?.quest?.();
    } catch { /* audio locked */ }
  }

  restoreTitle() {
    if (typeof document === 'undefined') return;
    if (this.savedTitle) document.title = this.savedTitle;
    this.savedTitle = '';
  }

  onOnline() {
    this.admitCued = false;
    this.resetQueueUi();
    this.restoreTitle();
    this.clearIdleDismiss();
    this.hideIdleWarning();
  }

  resetQueueUi() {
    this.queueUi = emptyQueueUi();
    this.admitCued = false;
    try { this.tabLock?.release?.(); } catch { /* */ }
  }

  resetFullQueue() {
    this.fullAttempt = 0;
    this.fullNextAt = 0;
  }

  tickFullQueue() {
    const now = this.now();
    if (!this.fullNextAt) {
      this.fullNextAt = now + fullRetryWait(0);
      return;
    }
    if (now >= this.fullNextAt) this.retryFull();
  }

  retryFull() {
    this.fullAttempt += 1;
    this.fullNextAt = this.now() + fullRetryWait(this.fullAttempt);
    this.reconnect();
  }

  begin() {
    this.held = true;
    this.heldAt = this.now();
    const g = this.game;
    // Nothing may be bought, crafted, looted or equipped on a held hunt.
    try { g?.hud?.closePanel?.(); } catch { /* panel already closed */ }
    if (typeof document === 'undefined') return;
    document.body?.classList.add('world-held');
    // Every game window (HUD, panels, dialog, trade, storage, exchange) stops taking input. The
    // sign-in screens and World 1's own windows stay live so the hunter can get back in.
    this.inerted = [];
    const app = document.getElementById('app');
    for (const el of app?.children || []) {
      if (HOLD_LIVE_IDS.includes(el.id) || el.tagName === 'CANVAS' || el.inert) continue;
      el.inert = true;
      this.inerted.push(el);
    }
    try { document.activeElement?.blur?.(); } catch { /* nothing focused */ }
  }

  end() {
    this.held = false;
    this.heldAt = 0;
    this.resetFullQueue();
    if (typeof document === 'undefined') return;
    document.body?.classList.remove('world-held');
    for (const el of this.inerted || []) el.inert = false;
    this.inerted = [];
    this.hideCard();
  }

  paint(state) {
    if (typeof document === 'undefined') return;
    const due = state.kind !== 'joining' || this.now() - this.heldAt >= HOLD_CARD_DELAY_MS;
    if (!state.card || !due) {
      this.hideCard();
      return;
    }
    this.ensureCard();
    if (!this.ui) return;
    const full = state.kind === 'full';
    const queue = state.kind === 'queue';
    const admitted = state.kind === 'admitted';
    const idleKick = state.kind === 'idlekick';
    const lined = full || queue || admitted || idleKick;
    if (this.ui.title.textContent !== state.title) this.ui.title.textContent = state.title;
    if (this.ui.msg.textContent !== state.message) this.ui.msg.textContent = state.message;
    this.ui.title.hidden = !state.title;
    this.ui.retry.textContent = idleKick
      ? WORLD_FULL.idleKickBtn
      : (full ? WORLD_FULL.retry : HOLD_RETRY_BTN);
    this.ui.retry.hidden = !state.retry;
    this.ui.leave.textContent = queue ? WORLD_FULL.leaveQueue : (WORLD_FULL.leave || HOLD_LEAVE_BTN);
    this.ui.leave.hidden = admitted || idleKick;
    this.ui.status.hidden = !(full || queue);
    this.ui.foot.hidden = !lined || admitted || idleKick;
    this.ui.hold.hidden = !lined || admitted || idleKick;
    this.ui.tip.hidden = true;
    this.ui.solo.hidden = admitted || idleKick || !WORLD_FULL.playSolo;
    if (full) {
      this.ui.status.textContent = WORLD_FULL.fallbackStatus;
      this.ui.foot.textContent = WORLD_FULL.footnote;
      this.ui.hold.textContent = WORLD_FULL.holdFootnote;
      this.ui.solo.textContent = WORLD_FULL.playSolo || '';
    } else if (queue) {
      const status = queueStatusCopy(this.queueUi);
      this.ui.status.textContent = status;
      this.ui.status.hidden = !status;
      this.ui.foot.textContent = WORLD_FULL.footnote;
      this.ui.hold.textContent = WORLD_FULL.holdFootnote;
      this.ui.solo.textContent = WORLD_FULL.playSolo || '';
    }
    const kindChanged = this.ui.root.dataset.kind !== state.kind;
    this.ui.root.dataset.kind = state.kind;
    if (kindChanged || !this.focusedKind) {
      this.focusedKind = state.kind;
      this.focusHoldCard();
    }
  }

  focusHoldCard() {
    if (typeof document === 'undefined' || !this.ui?.root) return;
    const active = document.activeElement;
    if (active && this.ui.root.contains(active)) return;
    const target = (!this.ui.retry.hidden && this.ui.retry)
      || (!this.ui.leave.hidden && this.ui.leave)
      || this.ui.root;
    try { target.focus({ preventScroll: true }); } catch { /* */ }
  }

  ensureCard() {
    if (this.ui) return;
    const root = document.createElement('div');
    root.id = 'world-hold';
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('aria-live', 'assertive');
    root.setAttribute('aria-label', 'World 1 connection');
    root.setAttribute('tabindex', '-1');
    root.innerHTML = `
      <div class="wh-card mg-frame">
        <small>${WORLD_FULL.label}</small>
        <p class="wh-title"></p>
        <div class="wh-spin" aria-hidden="true"></div>
        <p class="wh-msg"></p>
        <p class="wh-status" hidden aria-live="polite"></p>
        <button type="button" class="start wh-retry">${HOLD_RETRY_BTN}</button>
        <button type="button" class="start quiet wh-solo" hidden></button>
        <button type="button" class="start quiet wh-leave">${HOLD_LEAVE_BTN}</button>
        <p class="wh-tip" hidden></p>
        <p class="wh-foot" hidden></p>
        <p class="wh-hold" hidden></p>
      </div>`;
    (document.getElementById('app') || document.body).appendChild(root);
    const retry = root.querySelector('.wh-retry');
    const solo = root.querySelector('.wh-solo');
    const leave = root.querySelector('.wh-leave');
    retry.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.state?.kind === 'idlekick') this.rejoinAfterIdle();
      else if (this.state?.kind === 'full') this.retryFull();
      else this.reconnect();
    });
    solo.addEventListener('click', (e) => {
      e.preventDefault();
      this.playSolo();
    });
    leave.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.state?.kind === 'queue') this.leaveQueue();
      else this.leave();
    });
    this.ui = {
      root,
      title: root.querySelector('.wh-title'),
      msg: root.querySelector('.wh-msg'),
      status: root.querySelector('.wh-status'),
      tip: root.querySelector('.wh-tip'),
      foot: root.querySelector('.wh-foot'),
      hold: root.querySelector('.wh-hold'),
      retry,
      solo,
      leave,
    };
  }

  hideCard() {
    this.ui?.root?.remove();
    this.ui = null;
    this.focusedKind = '';
  }

  paintIdleWarning() {
    if (typeof document === 'undefined') return;
    const seconds = this.queueUi.idleSeconds;
    if (!seconds || this.queueUi.idleKicked) {
      this.hideIdleWarning();
      return;
    }
    this.ensureIdleWarning();
    if (!this.idleUi) return;
    this.idleUi.msg.textContent = idleWarningCopy(seconds);
    if (this.idleUi.here) this.idleUi.here.textContent = WORLD_FULL.idleHere;
    this.idleUi.root.hidden = false;
  }

  ensureIdleWarning() {
    if (this.idleUi) return;
    const root = document.createElement('div');
    root.id = 'world-idle-warn';
    root.setAttribute('role', 'alert');
    root.innerHTML = `
      <div class="wh-card mg-frame">
        <small>${WORLD_FULL.label}</small>
        <p class="wh-msg"></p>
        <button type="button" class="start wh-here">${WORLD_FULL.idleHere}</button>
        <p class="wh-foot">${WORLD_FULL.holdFootnote}</p>
      </div>`;
    (document.getElementById('app') || document.body).appendChild(root);
    const here = root.querySelector('.wh-here');
    here.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.sayHere();
    });
    this.idleUi = { root, msg: root.querySelector('.wh-msg'), here };
    try { here.focus({ preventScroll: true }); } catch { /* */ }
  }

  hideIdleWarning() {
    this.idleUi?.root?.remove();
    this.idleUi = null;
  }

  armIdleDismiss() {
    this.clearIdleDismiss();
    if (typeof window === 'undefined') return;
    const dismiss = (e) => {
      if (e?.target && this.idleUi?.here && (e.target === this.idleUi.here || this.idleUi.here.contains(e.target))) {
        return;
      }
      this.sayHere();
    };
    const opts = { capture: true };
    window.addEventListener('keydown', dismiss, opts);
    window.addEventListener('pointerdown', dismiss, opts);
    window.addEventListener('touchstart', dismiss, opts);
    this.idleUnsubs = [
      () => window.removeEventListener('keydown', dismiss, opts),
      () => window.removeEventListener('pointerdown', dismiss, opts),
      () => window.removeEventListener('touchstart', dismiss, opts),
    ];
  }

  clearIdleDismiss() {
    for (const fn of this.idleUnsubs || []) {
      try { fn(); } catch { /* */ }
    }
    this.idleUnsubs = [];
  }

  sayHere() {
    const g = this.game;
    const p = g?.player;
    const pose = p?.pos
      ? {
        x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw || 0,
        anim: 0, move: 1, held: p.held, sheath: p.sheath,
        look: p.look, armor: p.armor, hp: p.hp, max_hp: p.maxHp || p.max_hp,
        zone: g.worldView?.zone || p.zone,
      }
      : null;
    sendIdleHere(g?.mmo, { pose });
    this.dismissIdleWarning();
  }

  dismissIdleWarning() {
    this.queueUi = { ...this.queueUi, idleSeconds: 0 };
    this.hideIdleWarning();
    this.clearIdleDismiss();
  }

  rejoinAfterIdle() {
    this.queueUi = applyQueueEvent(this.queueUi, 'reset');
    this.reconnect();
  }

  /** Asks the game for this hunt's World 1 connection. Safe every frame: it is spaced out here and the game shares one attempt. */
  mount(force = false) {
    const g = this.game;
    const now = this.now();
    if (!force && this.mountAskedAt && now - this.mountAskedAt < HOLD_MOUNT_RETRY_MS) return;
    this.mountAskedAt = now;
    try {
      const pending = g?.ensureOnlineClient?.();
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch (err) {
      g?.reportFault?.(err);
    }
  }

  reconnect() {
    const g = this.game;
    if (!hasWorldClient(g)) {
      // Nothing to reconnect yet: start the connection, and show "Joining" again while it comes up.
      this.mountSince = this.now();
      this.mount(true);
      return;
    }
    if (g?.worldView?.requestReconnect) g.worldView.requestReconnect();
    else g?.mmo?.retry?.();
  }

  /** Capacity escape: keep the signed-in hunt on this device until World 1 has a seat. */
  playSolo() {
    this.sendQueueLeave();
    this.resetQueueUi();
    this.restoreTitle();
    this.game?.playSoloWhileFull?.();
  }

  leaveQueue() {
    this.sendQueueLeave();
    if (!this.tabLock?.isOwner?.()) this.tabLock?.requestLeave?.();
    this.resetQueueUi();
    this.restoreTitle();
    this.game?.leaveHeldHunt?.();
  }

  sendQueueLeave() {
    try { this.game?.mmo?.leaveQueue?.(); } catch { /* no queue client yet */ }
  }

  /** The way out of a held hunt: the hunter is saved as held and the hunter camp comes back. */
  leave() {
    this.sendQueueLeave();
    this.resetQueueUi();
    this.restoreTitle();
    this.game?.leaveHeldHunt?.();
  }
}

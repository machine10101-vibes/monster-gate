/**
 * The hunt is held whenever World 1 is not connected. Monster Gate is online-only: a dropped
 * socket, a sleeping server or a refused sign-in must never turn into a hunt played alone on the
 * device, so while this hold is up the game does not step (no kills, loot, XP, gathering or
 * crafting) and the HUD cannot be used. The hold lifts by itself when the socket is back.
 *
 * Exception: when World 1 refuses the join at capacity (`zone_full`), the hunter can wait in a
 * queue (auto-retry with backoff) or choose Play solo. Play solo is an explicit capacity escape,
 * not a guest session — the signed-in hunt and account save keep going.
 *
 * worldHoldState() is the rule (pure, tested). WorldHold paints the card and is driven once a
 * frame from Game.loop.
 */

import { interruptHuntWork } from '../ui/smithingQueue.js';
import { WORLD_FULL } from '../content/worldFull.js';

export const HOLD_JOIN_TITLE = 'Joining World 1…';
export const HOLD_WAKE_TITLE = 'Waking World 1…';
export const HOLD_LOST_TITLE = 'Connection lost';
export const HOLD_DOWN_TITLE = 'World 1 is not connected';
export const HOLD_JOIN_MSG = 'Your hunt starts as soon as World 1 answers.';
export const HOLD_WAKE_MSG = 'World 1 is starting up. Your hunt starts as soon as it answers.';
export const HOLD_LOST_MSG = 'Reconnecting to World 1. Your hunt is held until you are back: nothing is gained or lost while you wait.';
export const HOLD_DOWN_MSG = 'Your hunt is held until World 1 is back: nothing is gained or lost while you wait.';
/** In a match the others do not wait (server/pvp.js): counted down in fives, as the card is read aloud each time it changes. */
export const holdMatchMsg = (ms) => `Getting you back into the match. The fight goes on without you, and your place is kept for ${Math.max(5, Math.ceil(ms / 5000) * 5)} more seconds.`;
export const HOLD_RETRY_BTN = 'Reconnect now';
export const HOLD_LEAVE_BTN = 'Leave hunt';
/** Auto-retry waits while World 1 is at the player cap. */
export const FULL_BACKOFF_MS = [4000, 8000, 15000, 30000, 60000];
/** Screens that keep working on a held hunt: sign-in, the hunter camp and World 1's own windows. */
/** The new-version banner stays live too: reloading is a way out of a held hunt, never a hunt action. */
export const HOLD_LIVE_IDS = ['world-hold', 'title', 'charselect', 'world-auth', 'world-name', 'world-wake', 'loading', 'gl-fail', 'rotate-overlay', 'build-reload'];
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
 * @param seatMs      a match in the Colosseum still keeps this hunter's place for this long (0 = none)
 * @param stalled     the game has gone HOLD_MOUNT_LIMIT_MS without being able to start one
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
  seatMs = 0,
} = {}) {
  const lostMsg = seatMs > 0 ? holdMatchMsg(seatMs) : HOLD_LOST_MSG;
  if (!started || local || status === 'online') return { held: false, kind: 'none', card: false, title: '', message: '', retry: false };
  // These states already put their own window on screen; the hunt is still held behind it.
  if (authReject || code === 'auth') return { held: true, kind: 'auth', card: false, title: '', message: '', retry: false };
  if (code === 'name_taken' || code === 'name_invalid') return { held: true, kind: 'name', card: false, title: '', message: '', retry: false };
  if (code === 'slot_limit') return { held: true, kind: 'slots', card: true, title: 'No hunter slots', message: String(message || '').trim(), retry: false };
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
    return { held: true, kind: 'joining', card: true, title: everOnline ? HOLD_LOST_TITLE : HOLD_JOIN_TITLE, message: everOnline ? lostMsg : HOLD_JOIN_MSG, retry: false };
  }
  if (status === 'reconnecting') {
    return everOnline
      ? { held: true, kind: 'reconnecting', card: true, title: HOLD_LOST_TITLE, message: lostMsg, retry: true }
      : { held: true, kind: 'reconnecting', card: true, title: HOLD_WAKE_TITLE, message: HOLD_WAKE_MSG, retry: true };
  }
  return { held: true, kind: 'down', card: true, title: HOLD_DOWN_TITLE, message: detail ? `${detail} ${HOLD_DOWN_MSG}` : HOLD_DOWN_MSG, retry: true };
}

/** True while something is still working behind the hold card: joining, reconnecting or waiting for a seat. */
export function holdSpins(state) {
  return !!state?.held && (state.kind === 'joining' || state.kind === 'reconnecting' || state.kind === 'full');
}

export function fullRetryWait(attempt, table = FULL_BACKOFF_MS) {
  const n = Math.max(0, Math.floor(Number(attempt) || 0));
  return table[Math.min(n, table.length - 1)];
}

/** True when the hunt has something driving its World 1 status: the socket client (or a dev mock feed). */
export function hasWorldClient(game) {
  return !!(game?.mmo || game?.worldView?.transport);
}

/** Reads the live game into worldHoldState(). `search` decides whether a dev guest hunt is local. */
export function holdStateOf(game, { search = '', everOnline = false, stalled = false } = {}) {
  const view = game?.worldView;
  const online = /(?:^|[?&])mmo=1(?:&|$)/.test(String(search || ''));
  return worldHoldState({
    started: !!game?.started,
    local: !!game?.capacitySolo || (game?.wallet?.kind === 'guest' && !online),
    status: view?.status || '',
    authReject: !!view?.authReject,
    code: view?.errorCode?.() || game?.mmo?.fatalReason || '',
    message: view?.errorMessage?.() || '',
    everOnline,
    client: hasWorldClient(game),
    stalled,
    seatMs: game?.mmo?.coliseum?.seatLeft || 0,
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
    /** When this hunt was first seen without a World 1 connection of its own (0 = it has one). */
    this.mountSince = 0;
    this.mountAskedAt = 0;
    this.fullAttempt = 0;
    this.fullNextAt = 0;
  }

  /** Call once a frame. Returns true while the hunt must not step. */
  sync() {
    const g = this.game;
    if (!g?.started) this.everOnline = false;
    else if (g.worldView?.status === 'online') this.everOnline = true;
    const search = typeof location !== 'undefined' ? location.search : '';
    const client = hasWorldClient(g);
    if (!g?.started || client) this.mountSince = 0;
    else if (!this.mountSince) this.mountSince = this.now();
    const stalled = !!this.mountSince && this.now() - this.mountSince >= HOLD_MOUNT_LIMIT_MS;
    const state = holdStateOf(g, { search, everOnline: this.everOnline, stalled });
    this.state = state;
    if (state.kind === 'full') this.tickFullQueue();
    else this.resetFullQueue();
    // A held hunt must always have a connection trying to reach World 1; never wait for a click.
    if (state.held && !client && state.kind !== 'full') this.mount();
    if (state.held) this.drainInput();
    // The rule above decides the hold. A fault while painting it must not release the hunt.
    try {
      if (state.held && !this.held) this.begin();
      else if (!state.held && this.held) this.end();
      if (state.held) this.paint(state);
    } catch (err) {
      g?.reportFault?.(err);
    }
    return state.held;
  }

  /**
   * The hunt does not step while held, so nothing reads the keys. Escape still closes a window (a panel left open
   * would otherwise ignore it), and every other press is dropped: a key pressed during the hold must not fire all at
   * once when World 1 answers (a Catalog toggled open and shut, a skill cast).
   */
  drainInput() {
    const g = this.game;
    const inp = g?.input;
    if (!inp?.pressed) return;
    try {
      if (inp.pressed.has('escape') && g.hud?.panelOpen) g.hud.closePanel();
    } catch (err) {
      g?.reportFault?.(err);
    }
    inp.pressed.clear();
    inp.slotSelect = -1;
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
    interruptHuntWork(g);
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
    if (this.ui.title.textContent !== state.title) this.ui.title.textContent = state.title;
    if (this.ui.msg.textContent !== state.message) this.ui.msg.textContent = state.message;
    this.ui.retry.textContent = full ? WORLD_FULL.retry : HOLD_RETRY_BTN;
    this.ui.retry.hidden = !state.retry;
    this.ui.leave.textContent = full ? (WORLD_FULL.leave || HOLD_LEAVE_BTN) : HOLD_LEAVE_BTN;
    this.ui.status.hidden = !full;
    this.ui.foot.hidden = !full;
    this.ui.tip.hidden = !full || !WORLD_FULL.tip;
    this.ui.solo.hidden = !full || !WORLD_FULL.playSolo;
    if (full) {
      this.ui.status.textContent = WORLD_FULL.status;
      this.ui.foot.textContent = WORLD_FULL.footnote;
      this.ui.tip.textContent = WORLD_FULL.tip || '';
      this.ui.solo.textContent = WORLD_FULL.playSolo || '';
    }
    // The spinner means "still trying". A card nothing is retrying behind (no hunter slots, World 1 down) must
    // never spin forever.
    this.ui.spin.style.display = holdSpins(state) ? '' : 'none';
    this.ui.root.dataset.kind = state.kind;
  }

  ensureCard() {
    if (this.ui) return;
    const root = document.createElement('div');
    root.id = 'world-hold';
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('aria-live', 'assertive');
    root.setAttribute('aria-label', 'World 1 connection');
    root.innerHTML = `
      <div class="wh-card mg-frame">
        <small>World 1</small>
        <p class="wh-title"></p>
        <div class="wh-spin" aria-hidden="true"></div>
        <p class="wh-msg"></p>
        <p class="wh-status" hidden></p>
        <button type="button" class="start wh-retry">${HOLD_RETRY_BTN}</button>
        <button type="button" class="start quiet wh-solo" hidden></button>
        <button type="button" class="start quiet wh-leave">${HOLD_LEAVE_BTN}</button>
        <p class="wh-tip" hidden></p>
        <p class="wh-foot" hidden></p>
      </div>`;
    (document.getElementById('app') || document.body).appendChild(root);
    const retry = root.querySelector('.wh-retry');
    const solo = root.querySelector('.wh-solo');
    const leave = root.querySelector('.wh-leave');
    retry.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.state?.kind === 'full') this.retryFull();
      else this.reconnect();
    });
    solo.addEventListener('click', (e) => {
      e.preventDefault();
      this.playSolo();
    });
    leave.addEventListener('click', (e) => {
      e.preventDefault();
      this.leave();
    });
    // The game behind the card is held (its buttons do nothing). A click there nudges the card instead.
    root.addEventListener('pointerdown', (e) => {
      if (e.target !== root) return;
      const card = root.querySelector('.wh-card');
      if (!card) return;
      card.classList.remove('wh-nudge');
      void card.offsetWidth;
      card.classList.add('wh-nudge');
    });
    this.ui = {
      root,
      title: root.querySelector('.wh-title'),
      spin: root.querySelector('.wh-spin'),
      msg: root.querySelector('.wh-msg'),
      status: root.querySelector('.wh-status'),
      tip: root.querySelector('.wh-tip'),
      foot: root.querySelector('.wh-foot'),
      retry,
      solo,
      leave,
    };
  }

  hideCard() {
    this.ui?.root?.remove();
    this.ui = null;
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
    this.game?.playSoloWhileFull?.();
  }

  /** The way out of a held hunt: the hunter is saved as held and the hunter camp comes back. */
  leave() {
    this.game?.leaveHeldHunt?.();
  }
}

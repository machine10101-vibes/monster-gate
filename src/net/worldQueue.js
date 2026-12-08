/**
 * Client UI for World 1's join queue. The wire is owned by MG Servers PR #498:
 * queue_status, queue_admitted, idle_warning, idle_kick, queue_leave.
 * This file does not speak the socket — src/net/mmo.js (that PR) emits, and
 * worldHold paints.
 */

import { WORLD_FULL } from '../content/worldFull.js';

export const QUEUE_EVENTS = {
  status: 'queue_status',
  admitted: 'queue_admitted',
  leave: 'queue_leave',
  idleWarning: 'idle_warning',
  idleKick: 'idle_kick',
};

export const QUEUE_TAB_CHANNEL = 'mg-world-queue';
export const GATE_TITLE_BASE = 'Monster Gate';
/** Activity signal from the queue-screen spec. #498 also treats a non-still move as idle input. */
export const IDLE_ACTIVE_TYPE = 'active';

export function emptyQueueUi() {
  return {
    queueSeen: false,
    position: 0,
    etaMinutes: null,
    admitted: false,
    otherTab: false,
    idleSeconds: 0,
    idleKicked: false,
  };
}

/** Fill `{name}` placeholders. Unknown keys become empty strings. */
export function fillCopy(template, vars = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) => (
    vars[key] == null ? '' : String(vars[key])
  ));
}

/** #498 sends etaMinutes; older notes used etaSec. Missing/null drops the minutes clause. */
export function etaMinutesFrom(payload = {}) {
  if (payload.etaMinutes != null && payload.etaMinutes !== '') {
    const n = Number(payload.etaMinutes);
    return Number.isFinite(n) ? n : null;
  }
  if (payload.etaSec != null && payload.etaSec !== '') {
    const n = Number(payload.etaSec);
    return Number.isFinite(n) ? n / 60 : null;
  }
  return null;
}

/**
 * Tell World 1 this hunter is still here. Sends `{type:'active'}` on the open
 * socket (without the social RPC wrapper). Also forwards a non-still move when
 * #498's sendMove is present, because standing still does not clear idle.
 */
export function sendIdleHere(mmo, { pose } = {}) {
  let sent = false;
  const ws = mmo?.ws;
  if (ws && ws.readyState === 1 && typeof ws.send === 'function') {
    try {
      ws.send(JSON.stringify({ v: 1, type: IDLE_ACTIVE_TYPE }));
      sent = true;
    } catch { /* socket closed */ }
  }
  if (typeof mmo?.sendMove === 'function' && pose && Number(pose.move) > 0) {
    try { if (mmo.sendMove(pose)) sent = true; } catch { /* */ }
  }
  return sent;
}

/**
 * Place-in-line sentence. Drops the minutes clause when etaMinutes is null/missing
 * (Brandon: "You're #{position} in line. About {minutes} min to go.").
 */
export function queuePositionCopy(position, etaMinutes, copy = WORLD_FULL) {
  const n = Math.floor(Number(position));
  if (!Number.isFinite(n) || n < 1) return '';
  const eta = etaMinutes == null || etaMinutes === '' ? NaN : Number(etaMinutes);
  if (!Number.isFinite(eta)) return fillCopy(copy.position, { position: n });
  return fillCopy(copy.positionEta, { position: n, minutes: Math.max(0, Math.round(eta)) });
}

export function idleWarningCopy(seconds, copy = WORLD_FULL) {
  const n = Math.max(0, Math.floor(Number(seconds) || 0));
  return fillCopy(copy.idleWarning, { seconds: n });
}

/** Status under the body. Empty when the other-tab line is already the body (show it once). */
export function queueStatusCopy(ui, copy = WORLD_FULL) {
  if (ui?.otherTab) return '';
  return queuePositionCopy(ui?.position, ui?.etaMinutes, copy) || copy.waiting;
}

export function queueDocumentTitle(position, base = GATE_TITLE_BASE) {
  const n = Math.floor(Number(position));
  if (!Number.isFinite(n) || n < 1) return `${WORLD_FULL.title} · ${base}`;
  return `(#${n}) ${base}`;
}

export function admitDocumentTitle(base = GATE_TITLE_BASE) {
  return `${WORLD_FULL.tabAdmit} · ${base}`;
}

/**
 * Once queue_status has arrived, a transitional zone_full/full from the same
 * join must not flip the UI back to the retry card.
 */
export function shouldPreferQueueOverFull(queueSeen, code = '') {
  if (!queueSeen) return false;
  const wire = String(code || '').toLowerCase();
  return !wire || wire === 'zone_full' || wire === 'full';
}

export function applyQueueEvent(state, type, payload = {}) {
  const next = { ...(state || emptyQueueUi()) };
  if (type === QUEUE_EVENTS.status || type === 'queued') {
    next.queueSeen = true;
    next.admitted = false;
    next.idleKicked = false;
    const pos = Number(payload.position);
    next.position = Number.isFinite(pos) && pos > 0 ? Math.floor(pos) : next.position;
    next.etaMinutes = etaMinutesFrom(payload);
    if (payload.otherTab) next.otherTab = true;
    return next;
  }
  if (type === QUEUE_EVENTS.admitted) {
    next.queueSeen = true;
    next.admitted = true;
    next.otherTab = false;
    next.position = 0;
    next.etaMinutes = null;
    next.idleSeconds = 0;
    return next;
  }
  if (type === QUEUE_EVENTS.idleWarning) {
    next.idleSeconds = Math.max(0, Math.floor(Number(payload.inSeconds ?? payload.secondsLeft) || 0));
    return next;
  }
  if (type === QUEUE_EVENTS.idleKick) {
    next.idleKicked = true;
    next.idleSeconds = 0;
    next.admitted = false;
    return next;
  }
  if (type === 'other_tab') {
    next.otherTab = true;
    next.queueSeen = true;
    return next;
  }
  if (type === 'welcome' || type === 'online' || type === 'reset' || type === QUEUE_EVENTS.leave) {
    return emptyQueueUi();
  }
  return next;
}

/**
 * First-claim-wins lock so a second tab does not extra-rejoin. Server still
 * owns one spot per account; this only drives "You're waiting in another tab".
 */
export function createQueueTabLock({ channel, id, now } = {}) {
  const tabId = id || `t${Math.random().toString(36).slice(2, 10)}`;
  let owner = true;
  let otherTab = false;
  let claimedAt = 0;
  const listeners = [];
  let ch = null;
  const clock = now || (() => Date.now());

  function notify(extra = {}) {
    const snap = { owner, otherTab, tabId, ...extra };
    for (const fn of listeners) {
      try { fn(snap); } catch { /* listener */ }
    }
  }

  function post(msg) {
    try { ch?.postMessage?.({ ...msg, tabId }); } catch { /* private mode / closed */ }
  }

  function onMessage(ev) {
    const msg = ev?.data || ev;
    if (!msg || typeof msg !== 'object' || msg.tabId === tabId) return;
    if (msg.type === 'owner') {
      const theirs = Number(msg.at) || 0;
      const mine = claimedAt || Infinity;
      const theyWin = theirs < mine || (theirs === mine && String(msg.tabId) < tabId);
      if (theyWin) {
        owner = false;
        otherTab = true;
        notify({ from: msg.tabId });
      }
    } else if (msg.type === 'leave') {
      notify({ leave: true, from: msg.tabId });
    } else if (msg.type === 'release') {
      if (!owner) {
        owner = true;
        otherTab = false;
        notify({ from: msg.tabId });
      }
    }
  }

  function attach() {
    if (channel) {
      ch = channel;
    } else if (typeof BroadcastChannel !== 'undefined') {
      try { ch = new BroadcastChannel(QUEUE_TAB_CHANNEL); } catch { ch = null; }
    }
    if (!ch) return;
    if (typeof ch.addEventListener === 'function') ch.addEventListener('message', onMessage);
    else ch.onmessage = onMessage;
  }

  attach();

  return {
    tabId,
    isOwner: () => owner,
    otherTab: () => otherTab,
    onChange(fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return () => {
        const i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    claim() {
      owner = true;
      otherTab = false;
      claimedAt = clock();
      post({ type: 'owner', at: claimedAt });
      notify();
    },
    requestLeave() {
      post({ type: 'leave' });
    },
    release() {
      post({ type: 'release' });
      owner = true;
      otherTab = false;
      claimedAt = 0;
    },
    dispose() {
      try { ch?.close?.(); } catch { /* already closed */ }
      ch = null;
      listeners.length = 0;
    },
    _onMessage: onMessage,
  };
}

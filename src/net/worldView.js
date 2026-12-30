/**
 * World-view presentation layer. No sockets — src/net/mmo.js calls this.
 *
 *   import * as worldView from './worldView.js';
 *   await worldView.init(scene, { game, mock? });
 *   worldView.applySnapshot(players);
 *   worldView.applyDelta(players);          // or { upsert, remove }
 *   worldView.removePlayer(id);
 *   worldView.pushChat(msg);
 *   worldView.setStatus(state, detail?);
 *   worldView.onLocalMove(cb);
 *   worldView.onChatSend(cb);
 *   worldView.onRetry(cb);
 *
 * Full contract: docs/worldView-interface.md
 *
 * Flags: ?mmo=1 mounts this module. ?mmo=1&mock=1 also starts a local crowd.
 * ?mmo=1&mockwake=1 simulates a 30s waking queue, then online.
 * ?mmo=1&mockwake=90 waits 90 seconds (Almost there…, Retry, Leave hunt).
 * ?mmo=1&mock=1&mockerr=name_taken shows the hunter-name prompt and stays final.
 */

import { pvpTitle } from '../data/pvpTitles.js';
import { lookOptions, cleanName as rosterCleanName, nameProblem } from '../systems/roster.js';
import { CHARACTER_CREATE_COPY, characterCreateServerMessage } from '../content/characterCreate.js';
import { mountChatResize } from '../ui/chatResize.js';
import { decorateFrame } from '../ui/theme.js';
import { applyWeaponCursor } from '../ui/weaponCursor.js';
import { playRemoteFlourish, playRemoteSkillFx } from './remoteFx.js';
import { blendAct, captureAct, cleanAct, WARP_JUMP } from './hunterAct.js';
import { cleanTalents, cleanWornEnchants } from './hunterFx.js';
import { sharePet, shareZones } from '../systems/skillcast.js';
import { shareElemental } from '../systems/elementals.js';
import { MAX_HUNTER_HP } from '../data/healing.js';

export const AUTH_SIGNIN_TITLE = 'Sign in to hunt online';
export const AUTH_SIGNIN_MSG = 'Monster Gate is played online. Sign in to join World 1.';
export const AUTH_SIGNIN_BTN = 'Sign in';
export const AUTH_LEAVE_BTN = 'Leave hunt';

/**
 * World 1 still words its auth refusal for the days of solo play ("... Guests stay solo.").
 * The refusal is recognised as before; the sentence about solo play is not shown to the hunter.
 */
export function authCopy(text) {
  return String(text ?? '').replace(/\s*Guests stay solo[^.]*\.?/gi, '').trim();
}

/** Default World 1 spawn. Matches server/world.js spawnPose. */
export const WORLD_SPAWN = { x: 72, y: 3.2, z: 72.5 };

/** Move/chat/hello rejects from the world socket — not sign-in failures. */
export const WORLD_WIRE_CODES = ['rate', 'teleport', 'protocol', 'chat', 'combat', 'loot', 'zone_full'];

function bagText(bag) {
  if (bag == null || bag === '') return '';
  if (typeof bag === 'string') return bag.trim();
  if (typeof bag !== 'object') return '';
  return String(bag.code || bag.message || (typeof bag.detail === 'string' ? bag.detail : '') || '').trim();
}

/** True when the world server rejected a move, chat, or hello — not an account error. */
export function isWorldWireError(status, detail) {
  const bags = [status, detail];
  for (const bag of bags) {
    if (bag == null || bag === '') continue;
    if (typeof bag === 'object') {
      const code = String(bag.code || '').trim().toLowerCase();
      if (WORLD_WIRE_CODES.includes(code)) return code;
      const nested = typeof bag.detail === 'object' && bag.detail ? isWorldWireError(null, bag.detail) : '';
      if (nested) return nested;
    }
    const s = bagText(bag);
    if (!s) continue;
    const lower = s.toLowerCase();
    if (WORLD_WIRE_CODES.includes(lower)) return lower;
    if (/too far/i.test(s)) return 'teleport';
    if (/slow down/i.test(s)) return 'rate';
    if (/say hello/i.test(s) || /expected hello/i.test(s) || /need protocol/i.test(s)) return 'protocol';
  }
  return '';
}

/** True when the world server rejected the hunter for missing / bad auth. */
export function isAuthReject(status, detail) {
  const bags = [status, detail];
  for (const bag of bags) {
    if (bag == null || bag === '') continue;
    if (typeof bag === 'string') {
      const s = bag.trim();
      if (/^auth$/i.test(s)) return true;
      if (/sign in to hunt online/i.test(s) || /guests stay solo/i.test(s) || /sign-in is not valid/i.test(s)) return true;
      continue;
    }
    if (typeof bag === 'object') {
      const code = String(bag.code || '');
      const msg = String(bag.message || (typeof bag.detail === 'string' ? bag.detail : '') || '');
      if (code === 'auth' || /^auth$/i.test(msg)) return true;
      if (/sign in to hunt online/i.test(msg) || /guests stay solo/i.test(msg) || /sign-in is not valid/i.test(msg)) return true;
      if (bag.detail && typeof bag.detail === 'object' && isAuthReject(null, bag.detail)) return true;
    }
  }
  return false;
}

export const WORLD_VIEW = 1;
export const REMOTE_PREFIX = 'wv:';
export const CHAT_MAX = 120;
export const MOVE_HZ = 10;
export const LOCAL_BUBBLE_S = 4.2;
export const LOCAL_PIN_S = 15;
export const ROW_FIT_EPS = 0.5;

export const ANIM = { idle: 0, attack: 1, roll: 2, dead: 3, stagger: 4, use: 5 };

export const STATUS = {
  offline: 'offline',
  connecting: 'connecting',
  waking: 'waking',
  online: 'online',
  reconnecting: 'reconnecting',
  queued: 'queued',
  error: 'error',
};

/** Pill copy. Only a live socket is "Online"; a World 1 handshake is not "Offline". */
export function worldModeLabel(status, auth = false) {
  if (status === STATUS.online) return 'Online';
  if (status === STATUS.connecting) return 'Connecting';
  if (status === STATUS.waking) return 'Waking';
  if (status === STATUS.reconnecting) return 'Reconnecting';
  if (status === STATUS.queued) return 'In line';
  if (status === STATUS.error && auth) return 'Sign in';
  return 'Offline';
}

/** "#3 in line · about 2 min" from a queue_status detail ({ position, etaMinutes }). */
export function queueLine(detail) {
  const pos = Number(detail?.position) || 0;
  if (!pos) return '';
  const eta = detail?.etaMinutes == null ? null : Number(detail.etaMinutes);
  const wait = eta == null || !Number.isFinite(eta) ? '' : eta < 1 ? ' · under a minute' : ` · about ${Math.round(eta)} min`;
  return `#${pos} in line${wait}`;
}

export const WAKE_SECONDS = 60;
export const WAKE_STUCK_MS = 75000;

const ANIM_NAME = Object.fromEntries(Object.entries(ANIM).map(([k, v]) => [v, k]));

function paramsOf(search) {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  return new URLSearchParams(q);
}

/** `?mockwake=1` is 60s. `?mockwake=90` is 90 seconds. */
export function parseWakeSeconds(search = '') {
  const q = typeof search === 'string' ? paramsOf(search) : search;
  const raw = q.get?.('mockwake') ?? q.get('mockwake');
  if (raw == null || raw === '' || raw === '0' || raw === 'false') return 0;
  if (raw === '1' || raw === 'true') return WAKE_SECONDS;
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return Math.min(600, Math.max(1, Math.round(n)));
  return 0;
}

/** Parse flags. Presentation mounts on mmo=1. Mock feed needs both mmo=1 and mock=1. */
export function parseMmoFlags(search = '') {
  const q = paramsOf(search);
  const mmo = q.get('mmo') === '1';
  const mock = q.get('mock') === '1';
  const wakeSeconds = parseWakeSeconds(q);
  const mockwake = wakeSeconds > 0;
  const mockerr = q.get('mockerr') || '';
  return { mmo, mock, mockwake, mockerr, enabled: mmo, mockFeed: mmo && mock, wakeSeconds };
}

/**
 * Local countdown for the waking overlay. `secondsLeft` defaults to 60.
 * If no further setStatus updates arrive, remaining time counts down from
 * the last detail using `markedAt` → `now`.
 */
export function wakeClock(detail, markedAt = 0, now = Date.now()) {
  const d = detail && typeof detail === 'object' && !Array.isArray(detail) ? detail : {};
  const baseElapsed = Number.isFinite(Number(d.elapsedMs)) ? Math.max(0, Number(d.elapsedMs)) : 0;
  const mark = Number(markedAt);
  const extra = Number.isFinite(mark) ? Math.max(0, now - mark) : 0;
  const elapsedMs = baseElapsed + extra;
  let secondsLeft;
  if (Number.isFinite(Number(d.secondsLeft))) {
    secondsLeft = Math.max(0, Math.ceil(Number(d.secondsLeft) - extra / 1000));
  } else {
    secondsLeft = Math.max(0, Math.ceil(WAKE_SECONDS - elapsedMs / 1000));
  }
  const phase = elapsedMs >= WAKE_STUCK_MS ? 'stuck' : elapsedMs >= WAKE_SECONDS * 1000 ? 'late' : 'queue';
  return { elapsedMs, secondsLeft, phase };
}

export function isMockMmo(search) {
  const src = search ?? (typeof location !== 'undefined' ? location.search : '');
  return parseMmoFlags(src).mockFeed;
}

function clampNum(n, lo, hi, fallback = 0) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(hi, Math.max(lo, v));
}

function cleanName(raw) {
  return String(raw || 'Hunter').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Hunter';
}

function cleanText(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
}

export function animOf(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const n = Math.round(value);
    return n >= 0 && n <= 5 ? n : 0;
  }
  const key = String(value || 'idle').toLowerCase();
  return ANIM[key] ?? 0;
}

export function animName(value) {
  return ANIM_NAME[animOf(value)] || 'idle';
}

const LOOK_CLASSES = new Set(['warrior', 'ranger', 'mage', 'paladin', 'rogue']);
/** The hunter's class, so others draw the right class kit; dropped when unknown. */
function cleanClass(raw) {
  return LOOK_CLASSES.has(raw.cls) ? { cls: raw.cls } : {};
}

function cleanLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.skin == null && raw.hair == null && raw.tunic == null && raw.style == null) return null;
  if (typeof raw.skin === 'number' && raw.skin > 16) {
    return {
      skin: raw.skin,
      hair: raw.hair,
      hairStyle: raw.hairStyle || 'messy',
      tunic: raw.tunic,
      tunicLight: raw.tunicLight,
      beard: !!raw.beard,
      seed: raw.seed,
      resolved: true,
      ...cleanClass(raw),
    };
  }
  return {
    skin: clampNum(raw.skin, 0, 8, 1),
    hair: clampNum(raw.hair, 0, 8, 1),
    style: clampNum(raw.style, 0, 8, 0),
    tunic: clampNum(raw.tunic, 0, 8, 0),
    beard: !!raw.beard,
    ...cleanClass(raw),
  };
}

function cleanArmor(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'book', 'neck', 'cape', 'quiver']) {
    if (typeof raw[slot] === 'string' && raw[slot]) out[slot] = raw[slot];
  }
  return out;
}

/** Normalize a remote-player snapshot. Returns null if it has no id. */
export function normalizePlayer(raw, fallbackY = 3) {
  if (!raw || raw.id == null || raw.id === '') return null;
  const x = clampNum(raw.x, -4000, 4000, 0);
  const z = clampNum(raw.z, -4000, 4000, 0);
  const y = Number.isFinite(Number(raw.y)) ? Number(raw.y) : fallbackY;
  return {
    id: String(raw.id).slice(0, 48),
    name: cleanName(raw.name),
    x,
    y,
    z,
    yaw: clampNum(raw.yaw ?? raw.heading, -Math.PI * 8, Math.PI * 8, 0),
    move: clampNum(raw.move, 0, 1, 0),
    anim: animOf(raw.anim ?? raw.state),
    combo: clampNum(raw.combo, 0, 2, 0),
    attack_u: clampNum(raw.attack_u, 0, 1, 0),
    block: raw.block === true,
    act: cleanAct(raw.act),
    held: typeof raw.held === 'string' && raw.held ? raw.held : 'blade',
    sheath: typeof raw.sheath === 'string' ? raw.sheath : null,
    look: cleanLook(raw.look),
    armor: cleanArmor(raw.armor),
    ench: cleanWornEnchants(raw.ench),
    zone: raw.zone != null ? String(raw.zone).slice(0, 32) : '',
    hp: clampNum(raw.hp, 0, MAX_HUNTER_HP, 20),
    maxHp: clampNum(raw.max_hp ?? raw.maxHp, 1, MAX_HUNTER_HP, 20),
    // The title worn from Glassfall Vale or the coliseums: an id, or null for none. Left out of a patch that does not change it.
    title: raw.title === undefined ? undefined : pvpTitle(raw.title)?.id || null,
  };
}

/** Normalize a chat event. Returns null if there is nothing to show. */
export function normalizeChat(raw) {
  if (!raw) return null;
  const text = cleanText(raw.text);
  if (!text) return null;
  const channel = raw.channel === 'zone' ? 'zone' : raw.channel === 'whisper' ? 'whisper' : raw.channel === 'party' ? 'party' : 'world';
  const from = raw.from && typeof raw.from === 'object' ? raw.from : {};
  return {
    id: String(raw.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 48),
    channel,
    from: { id: String(from.id || ''), name: cleanName(from.name || raw.name) },
    text,
    at: Number(raw.at) || Date.now(),
    zone: raw.zone != null ? String(raw.zone).slice(0, 32) : '',
    to: raw.to && typeof raw.to === 'object' ? { id: String(raw.to.id || ''), name: cleanName(raw.to.name) } : null,
  };
}

/** Rows whose box sits fully inside the log's visible inner band. */
export function fullyVisibleRows(viewTop, viewBottom, rows, eps = ROW_FIT_EPS) {
  return (rows || []).filter((r) => r.top >= viewTop - eps && r.bottom <= viewBottom + eps);
}

/** Index of the log row that must stay while the pin is up (skip the pinned echo). */
export function newestKeepIndex(rows, keepNewest = false) {
  const list = rows || [];
  if (!keepNewest || !list.length) return -1;
  for (let i = list.length - 1; i >= 0; i--) {
    if (!list[i].pinned) return i;
  }
  return list.length - 1;
}

/**
 * Decide which log rows to hide vs clamp. While the pin shows, the newest
 * non-pin row stays; if it cannot fully fit it is clamped, not hidden.
 * Older rows that only half-fit are hidden whole.
 */
export function planLogCull(rows, viewTop, viewBottom, { keepNewest = false, eps = ROW_FIT_EPS } = {}) {
  const list = rows || [];
  const keepIndex = newestKeepIndex(list, keepNewest);
  const hide = [];
  for (let i = 0; i < list.length; i++) {
    if (i === keepIndex) continue;
    const r = list[i];
    if (keepNewest && r.pinned) {
      hide.push(i);
      continue;
    }
    const fits = r.top >= viewTop - eps && r.bottom <= viewBottom + eps;
    if (!fits) hide.push(i);
  }
  return { hide, keepIndex, clampNewest: keepIndex >= 0 };
}

function rowMatchesPin(row, pin) {
  if (!pin || !row) return false;
  if (!row.classList?.contains?.('wc-you')) return false;
  const t = String(row.textContent || '').replace(/\s+/g, ' ').trim();
  const name = String(pin.name || '');
  const text = String(pin.text || '');
  return !!text && t.includes(text) && (!name || t.includes(name));
}

/** Hide any log row that would render only partially. Scrolls to the bottom first. */
export function cullChatLogRows(log, { keepNewest = false, pin = null } = {}) {
  if (!log || typeof log.getBoundingClientRect !== 'function') return 0;
  const rows = [...(log.querySelectorAll?.(':scope > p') || log.children || [])];
  for (const row of rows) {
    row.hidden = false;
    row.classList?.remove?.('wc-clamp');
  }
  const flags = rows.map((row) => ({ pinned: rowMatchesPin(row, pin) }));
  const keepIndex = newestKeepIndex(flags, keepNewest);
  const keepRow = keepIndex >= 0 ? rows[keepIndex] : null;
  if (keepNewest) {
    for (let i = 0; i < rows.length; i++) {
      if (flags[i].pinned && i !== keepIndex) rows[i].hidden = true;
    }
  }
  if (keepRow) keepRow.classList?.add?.('wc-clamp');
  log.scrollTop = Math.max(0, (log.scrollHeight || 0) - (log.clientHeight || 0));
  const box = log.getBoundingClientRect();
  if (!box.height) return 0;
  let padTop = 0;
  let padBot = 0;
  if (typeof getComputedStyle === 'function') {
    const cs = getComputedStyle(log);
    padTop = parseFloat(cs.paddingTop) || 0;
    padBot = parseFloat(cs.paddingBottom) || 0;
  }
  const viewTop = box.top + padTop;
  const viewBottom = box.bottom - padBot;
  const rects = rows.map((row, i) => {
    const r = row.getBoundingClientRect?.() || { top: 0, bottom: 0 };
    return { row, top: r.top, bottom: r.bottom, pinned: flags[i].pinned };
  });
  const plan = planLogCull(rects, viewTop, viewBottom, { keepNewest });
  let hidden = 0;
  for (const i of plan.hide) {
    const row = rows[i];
    if (!row) continue;
    row.hidden = true;
    row.classList?.remove?.('wc-clamp');
    hidden += 1;
  }
  if (keepRow && plan.clampNewest) keepRow.classList?.add?.('wc-clamp');
  else if (keepRow) keepRow.classList?.remove?.('wc-clamp');
  log.scrollTop = Math.max(0, (log.scrollHeight || 0) - (log.clientHeight || 0));
  return hidden;
}

export function angLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function isActionAnim(anim) {
  return anim === ANIM.attack || anim === ANIM.roll || anim === ANIM.stagger || anim === ANIM.use;
}

/** Keep a brief attack/roll from being dropped while interpolating toward idle. */
export function stickyAnim(a, b, u) {
  if (isActionAnim(a)) return a;
  if (isActionAnim(b)) return b;
  return u < 0.5 ? a : b;
}

/**
 * Time-buffered snapshot interpolation. Render at `now - delay` so the
 * client always has a next pose to blend toward.
 */
export class SnapshotBuffer {
  constructor({ delay = 0.12, keep = 1.2 } = {}) {
    this.delay = delay;
    this.keep = keep;
    this.frames = [];
  }

  push(time, pose) {
    const t = Number(time);
    if (!Number.isFinite(t) || !pose) return;
    const last = this.frames[this.frames.length - 1];
    if (last && t < last.time) return;
    this.frames.push({ time: t, pose });
    const cut = t - this.keep;
    while (this.frames.length > 2 && this.frames[0].time < cut) this.frames.shift();
  }

  sample(now) {
    const t = now - this.delay;
    const f = this.frames;
    if (!f.length) return null;
    if (f.length === 1 || t <= f[0].time) return { ...f[0].pose, snapped: true };
    let i = 1;
    while (i < f.length && f[i].time < t) i += 1;
    if (i >= f.length) return { ...f[f.length - 1].pose, snapped: true };
    const a = f[i - 1];
    const b = f[i];
    const span = b.time - a.time;
    const u = span <= 1e-6 ? 1 : Math.min(1, Math.max(0, (t - a.time) / span));
    // A waygate, a den door, a voyage or a respawn moves the hunter in one step on their own screen: show the
    // same step here rather than a streak across the map.
    if (Math.hypot(b.pose.x - a.pose.x, b.pose.z - a.pose.z) > WARP_JUMP) {
      const pose = u < 0.5 ? a.pose : b.pose;
      return { ...pose, act: pose.act || null, snapped: true };
    }
    const anim = stickyAnim(a.pose.anim, b.pose.anim, u);
    const action = anim === a.pose.anim ? a.pose : anim === b.pose.anim ? b.pose : (u < 0.5 ? a.pose : b.pose);
    return {
      x: a.pose.x + (b.pose.x - a.pose.x) * u,
      y: a.pose.y + (b.pose.y - a.pose.y) * u,
      z: a.pose.z + (b.pose.z - a.pose.z) * u,
      yaw: angLerp(a.pose.yaw, b.pose.yaw, u),
      move: a.pose.move + (b.pose.move - a.pose.move) * u,
      anim,
      combo: action.combo,
      block: !!(u < 0.5 ? a.pose : b.pose).block,
      act: blendAct(a.pose.act, b.pose.act, u),
      attack_u: a.pose.anim === ANIM.attack && b.pose.anim === ANIM.attack && a.pose.combo === b.pose.combo
        ? (a.pose.attack_u || 0) + ((b.pose.attack_u || 0) - (a.pose.attack_u || 0)) * u
        : (action.attack_u || 0),
      snapped: false,
    };
  }
}

function zoneOf(game) {
  if (game?.world?.realm === 'cave') return 'cave';
  const z = game?.zone;
  if (z == null || z === -1) return '';
  return String(z);
}

function localLook(game) {
  const look = game?.character?.look;
  return look ? { ...look } : null;
}

function localArmor(game) {
  try {
    return game?.progress?.armorLook?.() || {};
  } catch {
    return {};
  }
}

/**
 * Client presentation: remotes, chat, status. Drive it with a transport
 * (mmo.js) or the bundled mock feed.
 */
export class WorldView {
  constructor(game, opts = {}) {
    this.game = game;
    this.spawnRemote = opts.spawnRemote || ((id, name) => {
      throw new Error('WorldView needs spawnRemote from attachWorldView or mmo.js');
    });
    this.search = opts.search ?? (typeof location !== 'undefined' ? location.search : '');
    this.actors = new Map();
    this.chat = [];
    this.mutedPlayers = new Set();
    this.channel = 'world';
    this.status = STATUS.offline;
    this.detail = '';
    this.wakeDetail = null;
    this.wakeMarkedAt = 0;
    this.wakeDismissed = false;
    this.wakeUi = null;
    this.wakeTick = 0;
    this.nameUi = null;
    this.nameTakenOpen = false;
    this.authUi = null;
    this.authReject = false;
    this.authOpen = false;
    this.online = 0;
    this.intents = [];
    this.onIntent = null;
    this._onLocalMove = null;
    this._onChatSend = null;
    this._onRetry = null;
    this.transport = null;
    this.moveAcc = 0;
    this.zone = '';
    this.ui = null;
    this.unsubs = [];
    this.wrapped = null;
    this.live = false;
    this.spawnSnapped = false;
    this.savedPose = null;
    this.collapsed = false;
    this.localHeld = null;
    this.localSay = '';
    this.localSayT = 0;
    this.localPin = null;
    this.localPinUntil = 0;
    this._pinTimer = 0;
  }

  localPlayerId() {
    const you = this.game?.mmo?.you;
    if (you == null) return '';
    if (typeof you === 'string' || typeof you === 'number') return String(you);
    return you.id != null ? String(you.id) : '';
  }

  isLocalId(id) {
    const mine = this.localPlayerId();
    return !!mine && String(id) === mine;
  }

  noteLocalHeld(held) {
    this.localHeld = typeof held === 'string' && held ? held : null;
    try {
      applyWeaponCursor(this.game);
    } catch {
      /* node tests have no canvas */
    }
  }

  applyCombatResult(result) {
    const id = String(result?.monster_id || '');
    if (!id) return false;
    const monster = (this.game?.monsters || []).find((entry) => String(entry.serverId || '') === id);
    if (monster) {
      if (Number.isFinite(Number(result.hp))) monster.hp = Number(result.hp);
      const hitId = result.hit_id;
      const already = hitId != null && monster.lastServerHitId === hitId;
      if (hitId != null) monster.lastServerHitId = hitId;
      const point = this.game?.screenOf?.(monster.x, (monster.y || 0) + 2.2, monster.z, true);
      const dealt = Number(result.damage);
      if (!already && point?.length >= 2 && point[2] !== false && Number.isFinite(dealt)) {
        this.game?.hud?.floatText?.(point[0], point[1], String(Math.max(0, Math.floor(dealt))), '');
      }
      // Sparks/impact/flinch play once per hit_id from whichever frame arrives first, pointing away from this hunter.
      if (!already) monster.faceBlowFrom?.(this.game?.mmo?.you?.id);
      if (dealt > 0) monster.playServerHitFx?.(this.game?.mmo?.you?.id);
    }
    return !!monster;
  }

  bindTransport(transport) {
    this.transport = transport || null;
    if (!transport?.on) return this;
    const on = (ev, fn) => {
      transport.on(ev, fn);
      this.unsubs.push(() => transport.on?.(ev, fn, true));
    };
    on('snapshot', (players, meta) => this.applySnapshot(players, meta));
    on('delta', (delta) => this.applyDelta(delta));
    on('chat', (msg) => this.pushChat(msg));
    on('status', (info) => {
      if (info && typeof info === 'object') this.setStatus(info.status, info.detail);
      else this.setStatus(info);
    });
    on('online', (n) => this.setOnlineCount(n));
    return this;
  }

  setIntentHandler(fn) {
    this.onIntent = typeof fn === 'function' ? fn : null;
  }

  onLocalMove(cb) {
    this._onLocalMove = typeof cb === 'function' ? cb : null;
    return this;
  }

  onChatSend(cb) {
    this._onChatSend = typeof cb === 'function' ? cb : null;
    return this;
  }

  onRetry(cb) {
    this._onRetry = typeof cb === 'function' ? cb : null;
    return this;
  }

  emit(intent) {
    if (!intent) return;
    this.intents.push(intent);
    if (this.intents.length > 32) this.intents.shift();
    this.onIntent?.(intent);
    this.transport?.send?.(intent);
  }

  pollIntent() {
    return this.intents.shift() || null;
  }

  applySnapshot(players, meta = {}) {
    const seen = new Set();
    const list = Array.isArray(players) ? players : [];
    const y0 = this.game?.world?.heightAt ? null : 3;
    for (const raw of list) {
      const fallbackY = y0 == null ? this.game.world.heightAt(Number(raw?.x) || 0, Number(raw?.z) || 0) : y0;
      const p = normalizePlayer(raw, fallbackY);
      if (!p) continue;
      seen.add(p.id);
      if (this.isLocalId(p.id)) {
        this.noteLocalHeld(p.held);
        if (this.actors.has(p.id)) this.drop(p.id);
        continue;
      }
      this.upsert(p);
    }
    for (const id of [...this.actors.keys()]) {
      if (!seen.has(id)) this.drop(id);
    }
    if (meta && typeof meta === 'object') {
      if (meta.online != null) this.setOnlineCount(meta.online);
      if (meta.zone) this.zone = String(meta.zone);
      if (meta.status) this.setStatus(meta.status, meta.detail);
    }
    this.paintHud();
  }

  applyDelta(players) {
    const delta = players && typeof players === 'object' && !Array.isArray(players)
      ? players
      : { upsert: players, remove: [] };
    const upsert = Array.isArray(delta.upsert) ? delta.upsert : Array.isArray(players) ? players : [];
    const remove = Array.isArray(delta.remove) ? delta.remove : [];
    for (const raw of upsert) {
      const p = normalizePlayer(raw, 3);
      if (!p) continue;
      if (this.isLocalId(p.id)) {
        this.noteLocalHeld(p.held);
        if (this.actors.has(p.id)) this.drop(p.id);
        continue;
      }
      this.upsert(p);
    }
    for (const id of remove) {
      if (!this.isLocalId(id)) this.drop(String(id));
    }
    this.paintHud();
  }

  /** Show the direction at the instant of the action until the delayed movement stream catches up. */
  faceAction(row, yaw) {
    if (!row?.remote || !Number.isFinite(yaw)) return;
    row.actionYaw = yaw;
    row.faceUntil = (this.game?.time ?? 0) + (row.buffer?.delay ?? 0);
    row.remote.yaw = yaw;
  }

  /** Another hunter started a swing or a shot: their figure plays all of it, at the speed they see it. */
  playRemoteSwing(msg) {
    const row = this.actors.get(String(msg?.caster_id || ''));
    this.faceAction(row, msg?.yaw);
    if (row?.remote) row.remote.pierce = msg.pierce === true;
    // The swing's number, for the shared dice of its sparks (src/net/remoteFx.js playRemoteSwingFx).
    if (row?.remote && Number.isInteger(msg?.n)) row.remote.swingN = msg.n;
    row?.remote?.playSwing?.(msg.combo, msg.dur, msg.held, msg.yaw);
  }

  /** Render an incoming skill cast without changing combat or monster health. */
  playRemoteSkill(msg) {
    const id = String(msg?.caster_id || '');
    const row = this.actors.get(id);
    const v = this.game?.vfx;
    if (!row || typeof msg?.skill !== 'string') return;
    const p = row.remote;
    const x = Number.isFinite(p?.x) ? p.x : Number(msg.x);
    const y = Number.isFinite(p?.y) ? p.y : Number(msg.y);
    const z = Number.isFinite(p?.z) ? p.z : Number(msg.z);
    if (![x, y, z].every(Number.isFinite)) return;
    const yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : (Number.isFinite(p?.yaw) ? p.yaw : 0);
    if (Array.isArray(msg.tal)) p.talents = new Set(cleanTalents(msg.tal));
    this.faceAction(row, msg.yaw);
    p.playSkill?.(msg.skill, yaw);
    // The skill's own effects, played for looks only; a plain flare covers anything that has none to show.
    if (playRemoteSkillFx(this.game, p, msg.skill, msg.n)) return;
    const color = msg.skill === 'fireball' || msg.skill === 'meteor' || msg.skill === 'flamewave' ? 0xff8a1e
      : msg.skill.includes('frost') || msg.skill.includes('ice') ? 0x65cfff
      : msg.skill.includes('lightning') || msg.skill === 'spark' ? 0xb4aaff : 0xffd67a;
    v?.glow?.(x, y + 1.3, z, color, 2.3, 0.4, { grow: 0.6 });
    v?.ring?.(x, y + 1.3, z, { axis: 'cam', color, r0: 0.15, r1: 1.0, life: 0.35, thick: 0.15 });
    v?.sparks?.(x, y + 1.3, z, [0xffffff, color], 12, 3, 0.07, 0.45, 2);
  }

  /** A flourish another hunter's screen drew in the world (an enchantment proc, a guard, a blow taken): draw it here too. */
  playRemoteFlourish(msg) {
    const row = this.actors.get(String(msg?.caster_id || ''));
    if (!row?.remote?.ready) return false;
    return playRemoteFlourish(this.game, row.remote, msg);
  }

  removePlayer(id) {
    this.drop(String(id || ''));
    this.paintHud();
  }

  upsert(p) {
    const key = p.id;
    const rid = REMOTE_PREFIX + key;
    let row = this.actors.get(key);
    if (!row) {
      const remote = this.spawnRemote(rid, p.name);
      remote.driven = true;
      this.game?.remotes?.set(rid, remote);
      row = { remote, buffer: new SnapshotBuffer(), name: p.name, say: '', sayT: 0, last: p };
      this.actors.set(key, row);
    }
    row.name = p.name;
    if (p.title !== undefined) row.title = p.title;
    row.last = p;
    row.remote.name = p.name;
    row.remote.setAppearance?.({
      name: p.name,
      look: p.look,
      armor: p.armor,
      held: p.held,
      sheath: p.sheath,
    });
    row.remote.setEnchants?.(p.ench);
    row.remote.hp = p.hp;
    row.remote.maxHp = Math.max(p.maxHp || 20, p.hp || 0);
    const t = this.game?.time ?? 0;
    row.buffer.push(t, {
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      move: p.move,
      anim: p.anim,
      combo: p.combo,
      attack_u: p.attack_u,
      block: p.block,
      act: p.act,
    });
    if (!row.remote.ready) {
      row.remote.present?.({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, move: p.move, anim: p.anim, combo: p.combo, attack_u: p.attack_u, block: p.block, act: p.act, hp: p.hp });
    }
  }

  drop(id) {
    const row = this.actors.get(id);
    if (!row) return;
    const rid = REMOTE_PREFIX + id;
    row.remote.dispose?.();
    this.game?.remotes?.delete(rid);
    this.actors.delete(id);
  }

  applyChat(raw) {
    return this.pushChat(raw);
  }

  pushChat(raw) {
    const msg = normalizeChat(raw);
    if (!msg) return;
    if (this.mutedPlayers.has(String(msg.from.id)) || this.mutedPlayers.has(`name:${String(msg.from.name || '').toLowerCase()}`)) return;
    this.chat.push(msg);
    if (this.chat.length > 80) this.chat.shift();
    const row = this.actors.get(msg.from.id);
    if (row) {
      row.say = msg.text;
      row.sayT = 4.2;
    }
    if (msg.from.id === 'you' || this.isLocalId(msg.from.id)) {
      this.localSay = msg.text;
      this.localSayT = LOCAL_BUBBLE_S;
      this.localPin = { id: msg.from.id, name: msg.from.name || 'You', text: msg.text };
      this.armPinTimer();
    }
    this.paintChat();
  }

  toggleMutePlayer(id, name = '') {
    const key = String(id || '') || `name:${String(name).toLowerCase()}`;
    if (!key) return false;
    const muted = this.mutedPlayers.has(key);
    if (muted) this.mutedPlayers.delete(key);
    else this.mutedPlayers.add(key);
    return !muted;
  }

  isPlayerMuted(id, name = '') {
    return this.mutedPlayers.has(String(id || ''))
      || this.mutedPlayers.has(`name:${String(name || '').toLowerCase()}`);
  }

  setStatus(status, detail = '') {
    let next = status;
    let extra = detail;
    if (status && typeof status === 'object') {
      next = status.status || status.state || STATUS.offline;
      extra = status.detail != null ? status.detail : '';
      if (status.online != null) this.setOnlineCount(status.online);
      if (extra && typeof extra !== 'object' && (status.secondsLeft != null || status.elapsedMs != null)) {
        extra = { secondsLeft: status.secondsLeft, elapsedMs: status.elapsedMs };
      } else if (extra && typeof extra === 'object') {
        extra = {
          ...extra,
          secondsLeft: extra.secondsLeft ?? status.secondsLeft,
          elapsedMs: extra.elapsedMs ?? status.elapsedMs,
        };
      }
      if (status.code || status.message) {
        extra = extra && typeof extra === 'object'
          ? { ...extra, code: extra.code || status.code, message: extra.message || status.message }
          : { code: status.code, message: status.message || extra };
      }
    }
    const incoming = STATUS[next] || next || STATUS.offline;
    if (isAuthReject(status, extra) || isAuthReject(status, detail)) {
      this.latchAuthReject(extra);
      return;
    }
    const wire = isWorldWireError(status, extra) || isWorldWireError(status, detail);
    if (wire) {
      if (wire === 'teleport') this.snapToWorldSpawn();
      // In-game zone_full (already welcomed) stays a toast on a live socket.
      // Join-time zone_full must paint so the World 1 is full card can show.
      const swallow = this.status === STATUS.online
        || (wire !== 'zone_full' && (this.status === STATUS.connecting || this.status === STATUS.reconnecting));
      if (swallow) return;
    }
    if (this.authReject && incoming !== STATUS.online) {
      this.syncAuthPanel();
      return;
    }
    if (this.authReject && incoming === STATUS.online) this.clearAuthLatch();
    if (incoming === STATUS.connecting || incoming === STATUS.online) this.spawnSnapped = false;
    this.status = incoming;
    if (this.status === STATUS.waking) {
      this.wakeDetail = extra && typeof extra === 'object' ? extra : {};
      this.wakeMarkedAt = this.now();
      this.wakeDismissed = false;
      this.detail = this.wakeDetail;
      this.nameTakenOpen = false;
    } else {
      this.wakeDetail = null;
      this.wakeMarkedAt = 0;
      this.detail = extra == null ? '' : extra;
      if (this.status === STATUS.online) this.wakeDismissed = false;
      this.nameTakenOpen = this.status === STATUS.error && this.errorCode() === 'name_taken';
    }
    this.paintHud();
    this.syncWakeOverlay();
    this.syncQueueOverlay();
    this.syncNamePrompt();
    this.syncAuthPanel();
  }

  /** World 1 is full: the hunter waits in line (server join queue) with their place shown, and may leave. */
  syncQueueOverlay() {
    if (this.status !== STATUS.queued || typeof document === 'undefined') {
      this.queueUi?.root?.remove();
      this.queueUi = null;
      return;
    }
    if (!this.queueUi) {
      const root = document.createElement('div');
      root.id = 'world-queue';
      root.className = 'world-queue';
      root.innerHTML = `
        <div class="ww-card mg-frame">
          <small>World 1</small>
          <h1>MONSTER <em>GATE</em></h1>
          <div class="ww-spin" aria-hidden="true"></div>
          <p class="ww-msg">World 1 is full. You're in line to join.</p>
          <b class="ww-count"></b>
          <div class="ww-actions">
            <button type="button" class="start quiet ww-leave">${AUTH_LEAVE_BTN}</button>
          </div>
        </div>`;
      (document.getElementById('app') || document.body).appendChild(root);
      root.querySelector('.ww-leave').addEventListener('click', (e) => {
        e.preventDefault();
        try { (this.game?.mmo || globalThis.window?.__mmo)?.leaveQueue?.(); } catch { /* socket already gone */ }
        this.queueUi?.root?.remove();
        this.queueUi = null;
        this.leaveHunt();
      });
      decorateFrame(root.querySelector('.ww-card'));
      this.queueUi = { root, count: root.querySelector('.ww-count') };
      this.unsubs.push(() => { this.queueUi?.root?.remove(); this.queueUi = null; });
    }
    this.queueUi.count.textContent = queueLine(this.detail);
  }

  latchAuthReject(extra) {
    const raw = extra && typeof extra === 'object'
      ? String(extra.message || extra.detail || AUTH_SIGNIN_TITLE)
      : (String(extra || '').trim() || AUTH_SIGNIN_TITLE);
    const msg = authCopy(raw) || AUTH_SIGNIN_TITLE;
    this.authReject = true;
    this.authOpen = true;
    this.status = STATUS.error;
    this.detail = {
      code: 'auth',
      message: /sign in|guest/i.test(msg) ? msg : AUTH_SIGNIN_TITLE,
    };
    this.nameTakenOpen = false;
    this.stopMmoTransport();
    this.paintHud();
    this.syncWakeOverlay();
    this.syncNamePrompt();
    this.syncAuthPanel();
  }

  clearAuthLatch() {
    this.authReject = false;
    this.authOpen = false;
    this.hideAuthPanel();
  }

  /** Pause the socket on auth. A client that can wait for a new token stays open. */
  stopMmoTransport() {
    const mmo = this.game?.mmo || (typeof window !== 'undefined' ? window.__mmo : null);
    if (!mmo) return;
    if (typeof mmo.holdForAuth === 'function') {
      try {
        mmo.holdForAuth();
        return;
      } catch {
        /* fall through and close the socket */
      }
    }
    const stop = mmo.dispose || mmo.close || mmo.disconnect || mmo.stop;
    if (typeof stop !== 'function') return;
    try {
      stop.call(mmo);
    } catch {
      /* transport already down */
    }
  }

  errorCode() {
    const d = this.detail;
    if (d && typeof d === 'object') return String(d.code || '');
    return '';
  }

  errorMessage() {
    const mapped = characterCreateServerMessage(this.errorCode());
    if (mapped) return mapped;
    const d = this.detail;
    if (d && typeof d === 'object') return String(d.message || '');
    return typeof d === 'string' ? d : '';
  }

  nameTakenActive() {
    return this.mmoEnabled() && this.status === STATUS.error && this.errorCode() === 'name_taken' && this.nameTakenOpen;
  }

  now() {
    return this._now ? this._now() : Date.now();
  }

  clearPinTimer() {
    if (this._pinTimer) {
      clearTimeout(this._pinTimer);
      this._pinTimer = 0;
    }
  }

  armPinTimer() {
    this.clearPinTimer();
    const delay = LOCAL_PIN_S * 1000;
    this.localPinUntil = this.now() + delay;
    this._pinTimer = setTimeout(() => {
      this._pinTimer = 0;
      this.clearOwnPin();
    }, delay);
  }

  /** Hide the pinned own line. Does not rebuild the chat log. */
  clearOwnPin() {
    this.clearPinTimer();
    this.localPin = null;
    this.localPinUntil = 0;
    this.paintPin();
  }

  expireOwnPin() {
    if (!this.localPin || !this.localPinUntil) return false;
    if (this.now() < this.localPinUntil) return false;
    this.clearPinTimer();
    this.localPin = null;
    this.localPinUntil = 0;
    return true;
  }

  mmoEnabled() {
    return parseMmoFlags(this.search).mmo;
  }

  /** True when the login-queue overlay should be on screen. */
  wakeActive() {
    return this.mmoEnabled() && this.status === STATUS.waking && !this.wakeDismissed;
  }

  pollWake(now = this.now()) {
    if (this.status !== STATUS.waking) return null;
    return wakeClock(this.wakeDetail, this.wakeMarkedAt, now);
  }

  syncWakeOverlay() {
    if (!this.wakeActive()) {
      this.hideWakeOverlay();
      this.stopWakeTick();
      return;
    }
    this.ensureWakeOverlay();
    this.startWakeTick();
    this.paintWakeOverlay();
  }

  ensureWakeOverlay() {
    if (this.wakeUi || typeof document === 'undefined') return;
    const root = document.createElement('div');
    root.id = 'world-wake';
    root.innerHTML = `
      <div class="ww-card mg-frame">
        <small>World 1</small>
        <h1>MONSTER <em>GATE</em></h1>
        <div class="ww-spin" aria-hidden="true"></div>
        <p class="ww-msg"></p>
        <b class="ww-count"></b>
        <div class="load-bar ww-bar"><i></i></div>
        <div class="ww-actions">
          <button type="button" class="start ww-retry">Retry</button>
          <button type="button" class="start quiet ww-leave">${AUTH_LEAVE_BTN}</button>
        </div>
      </div>`;
    (document.getElementById('app') || document.body).appendChild(root);
    root.querySelector('.ww-retry').addEventListener('click', (e) => {
      e.preventDefault();
      this.retryWake();
    });
    root.querySelector('.ww-leave').addEventListener('click', (e) => {
      e.preventDefault();
      this.leaveHunt();
    });
    this.wakeUi = {
      root,
      msg: root.querySelector('.ww-msg'),
      count: root.querySelector('.ww-count'),
      fill: root.querySelector('.ww-bar i'),
      actions: root.querySelector('.ww-actions'),
    };
    decorateFrame(root.querySelector('.ww-card'));
    this.unsubs.push(() => this.hideWakeOverlay());
  }

  hideWakeOverlay() {
    if (this.wakeUi?.root) this.wakeUi.root.remove();
    this.wakeUi = null;
  }

  startWakeTick() {
    if (this.wakeTick || typeof setInterval === 'undefined') return;
    this.wakeTick = setInterval(() => this.paintWakeOverlay(), 250);
  }

  stopWakeTick() {
    if (this.wakeTick) clearInterval(this.wakeTick);
    this.wakeTick = 0;
  }

  paintWakeOverlay() {
    const clock = this.pollWake();
    if (!clock || !this.wakeActive()) {
      this.hideWakeOverlay();
      return;
    }
    if (!this.wakeUi) return;
    const stuck = clock.phase === 'stuck';
    const late = clock.phase === 'late' || stuck;
    this.wakeUi.msg.textContent = late
      ? 'Almost there…'
      : "Server starting, you're in the login queue";
    this.wakeUi.count.textContent = late ? '' : `${clock.secondsLeft}s`;
    const frac = Math.min(1, clock.elapsedMs / (WAKE_SECONDS * 1000));
    this.wakeUi.fill.style.width = `${Math.round(frac * 100)}%`;
    this.wakeUi.root.dataset.phase = clock.phase;
    this.wakeUi.actions.hidden = !stuck;
  }

  retryWake() {
    this.wakeDismissed = false;
    this.requestReconnect();
  }

  /** Leave a hunt World 1 cannot carry right now. Back to the title screens; there is no offline play. */
  leaveHunt() {
    this.wakeDismissed = true;
    this.hideWakeOverlay();
    this.stopWakeTick();
    const g = this.game;
    if (typeof g?.onWorldAuthLeave === 'function') g.onWorldAuthLeave();
    else this.clearAuthLatch();
  }

  syncNamePrompt() {
    if (!this.nameTakenActive()) {
      this.hideNamePrompt();
      return;
    }
    this.ensureNamePrompt();
    this.paintNamePrompt();
  }

  ensureNamePrompt() {
    if (this.nameUi || typeof document === 'undefined') return;
    const root = document.createElement('div');
    root.id = 'world-name';
    root.innerHTML = `
      <form class="wn-card mg-frame">
        <small>World 1</small>
        <h2>Name taken</h2>
        <p class="wn-msg">${CHARACTER_CREATE_COPY.name_taken}</p>
        <label class="wg-label" for="world-name-input">Hunter name</label>
        <input id="world-name-input" class="wn-in" type="text" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" />
        <p class="wn-err" role="alert"></p>
        <button type="submit" class="start wn-go" disabled>Use this name</button>
      </form>`;
    (document.getElementById('app') || document.body).appendChild(root);
    decorateFrame(root.querySelector('.wn-card'));
    const input = root.querySelector('.wn-in');
    const err = root.querySelector('.wn-err');
    const msg = root.querySelector('.wn-msg');
    const go = root.querySelector('.wn-go');
    const sync = () => {
      const problem = nameProblem(input.value, this.game?.roster, this.game?.character?.id);
      err.textContent = problem;
      if (go) go.disabled = !!problem;
      input.setAttribute('aria-invalid', problem ? 'true' : 'false');
    };
    input.addEventListener('input', sync);
    root.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const problem = this.submitHunterName(input.value);
      if (problem) {
        err.textContent = problem;
        if (go) go.disabled = true;
        return;
      }
    });
    this.nameUi = { root, input, err, msg, go, sync };
    this.unsubs.push(() => this.hideNamePrompt());
  }

  paintNamePrompt() {
    if (!this.nameUi) return;
    const current = this.game?.character?.name || this.game?.net?.name || '';
    const custom = this.errorMessage();
    this.nameUi.msg.textContent = custom || CHARACTER_CREATE_COPY.name_taken;
    if (!this.nameUi.input.value) this.nameUi.input.value = current;
    this.nameUi.sync?.();
    const focus = () => {
      this.nameUi?.input?.focus?.();
      this.nameUi?.input?.select?.();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focus);
    else focus();
  }

  hideNamePrompt() {
    this.nameUi?.root?.remove();
    this.nameUi = null;
  }

  syncAuthPanel() {
    if (!this.authReject || !this.authOpen) {
      this.hideAuthPanel();
      return;
    }
    this.ensureAuthPanel();
    this.paintAuthPanel();
  }

  ensureAuthPanel() {
    if (typeof document === 'undefined') return;
    if (this.authUi) return;
    let root = document.getElementById('world-auth');
    let created = false;
    if (!root) {
      root = document.createElement('div');
      root.id = 'world-auth';
      root.innerHTML = `
        <div class="wa-card mg-frame">
          <small>World 1</small>
          <p class="wa-title">${AUTH_SIGNIN_TITLE}</p>
          <p class="wa-msg">${AUTH_SIGNIN_MSG}</p>
          <button type="button" class="start" id="world-auth-signin">${AUTH_SIGNIN_BTN}</button>
          <button type="button" class="start quiet" id="world-auth-leave">${AUTH_LEAVE_BTN}</button>
        </div>`;
      (document.getElementById('app') || document.body).appendChild(root);
      created = true;
    }
    root.classList.remove('hidden');
    root.hidden = false;
    const sign = root.querySelector('#world-auth-signin');
    const leave = root.querySelector('#world-auth-leave');
    if (sign && !sign.dataset.wvBound) {
      sign.dataset.wvBound = '1';
      sign.addEventListener('click', (e) => {
        e.preventDefault();
        this.onAuthSignIn();
      });
    }
    if (leave && !leave.dataset.wvBound) {
      leave.dataset.wvBound = '1';
      leave.addEventListener('click', (e) => {
        e.preventDefault();
        this.onAuthLeave();
      });
    }
    if (created) decorateFrame(root.querySelector('.wa-card'));
    this.authUi = { root, sign, leave, created };
    this.unsubs.push(() => this.hideAuthPanel());
  }

  paintAuthPanel() {
    const root = this.authUi?.root || (typeof document !== 'undefined' ? document.getElementById('world-auth') : null);
    if (!root) return;
    root.classList.remove('hidden');
    root.hidden = false;
    const title = root.querySelector('.wa-title');
    const msg = root.querySelector('.wa-msg');
    if (title) title.textContent = AUTH_SIGNIN_TITLE;
    if (msg) msg.textContent = this.errorMessage() || AUTH_SIGNIN_MSG;
  }

  hideAuthPanel() {
    const root = this.authUi?.root;
    if (root) {
      root.classList.add('hidden');
      root.hidden = true;
      if (this.authUi?.created) root.remove();
    }
    this.authUi = null;
  }

  onAuthSignIn() {
    const title = typeof document !== 'undefined' ? document.getElementById('title') : null;
    title?.classList.remove('hidden');
    this.game?.openAccount?.('signin');
  }

  onAuthLeave() {
    this.leaveHunt();
  }

  applyHunterName(raw) {
    const name = rosterCleanName(raw);
    const g = this.game;
    if (g?.character) g.character.name = name;
    if (g?.net) g.net.name = name;
    const roster = g?.roster;
    const id = g?.character?.id;
    const char = roster?.get?.(id) || roster?.chars?.find?.((c) => c.id === id) || roster?.chars?.[0];
    if (char) char.name = name;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem('mg-name', name);
    } catch { /* ignore */ }
    return name;
  }

  submitHunterName(raw) {
    const name = rosterCleanName(raw);
    const problem = nameProblem(name, this.game?.roster, this.game?.character?.id);
    if (problem) return problem;
    const taken = String(this.game?.character?.name || this.game?.net?.name || '').toLowerCase();
    if (name.toLowerCase() === taken) return CHARACTER_CREATE_COPY.name_taken;
    this.applyHunterName(name);
    this.nameTakenOpen = false;
    this.hideNamePrompt();
    this.emit({ type: 'rename', name });
    this.paintHud();
    return '';
  }

  setOnlineCount(n) {
    this.online = Math.max(0, Math.round(Number(n) || 0));
    this.paintHud();
  }

  nearbyCount() {
    return this.actors.size;
  }

  onHuntStart() {
    this.live = true;
    this.mountUi();
    this.zone = zoneOf(this.game);
    this.transport?.start?.(this);
    this.collapsed = !!(this.game?.input?.touch);
    this.paintHud();
    this.paintChat();
  }

  preStep() {
    if (!this.live) return;
    const t = this.game?.time ?? 0;
    for (const row of this.actors.values()) {
      const pose = row.buffer.sample(t);
      if (!pose) continue;
      row.remote.driven = true;
      if (t < row.faceUntil) pose.yaw = row.actionYaw;
      row.remote.present?.(pose);
    }
  }

  update(dt) {
    if (!this.live) return;
    this.transport?.update?.(dt);
    this.moveAcc += dt;
    if (this.moveAcc >= 1 / MOVE_HZ) {
      this.moveAcc = 0;
      this.emitMove();
    }
    const z = zoneOf(this.game);
    if (z && z !== this.zone) {
      this.zone = z;
      this.emit({ type: 'zone', zone: z });
      this.paintChat();
    }
    if (this.localSayT > 0) {
      this.localSayT -= dt;
      if (this.localSayT <= 0) this.localSay = '';
    }
    if (this.expireOwnPin()) this.paintPin();
    const tags = [];
    for (const row of this.actors.values()) {
      if (row.sayT > 0) {
        row.sayT -= dt;
        if (row.sayT <= 0) row.say = '';
      }
      const tag = this.placeTag(row);
      if (tag) tags.push(tag);
    }
    this.layoutHunterTags(tags);
  }

  placeTag(row) {
    const g = this.game;
    if (!g?.hud || !row.remote?.ready) return null;
    const r = row.remote;
    let [sx, sy, vis] = g.screenOf(r.x, r.y + 2.2, r.z, true);
    // From the stands of the Colosseum names go by where the picture is, not by a hunter who is not on the sand.
    const eye = (g.mmo?.coliseum?.spectating && g.mmo.coliseum.watching()) || g.player.pos;
    const d = Math.hypot(r.x - eye.x, r.z - eye.z);
    const bubble = row.say && row.sayT > 0 ? `<i class="say">${escapeHtml(row.say)}</i>` : '';
    const mate = g.social?.isPartyMember?.(r.id, row.name);
    // In a match the name carries its team's colour and the health World 1 counts.
    const id = String(r.id).startsWith(REMOTE_PREFIX) ? String(r.id).slice(REMOTE_PREFIX.length) : String(r.id);
    const fighter = g.mmo?.coliseum?.fighter?.(id);
    // An opponent lost to sight is not given away by their name.
    if (fighter && g.mmo.coliseum.skills.hidden(id)) vis = false;
    const life = fighter && !fighter.out ? `<i class="col-plate"><em style="width:${Math.round(Math.max(0, Math.min(1, fighter.hp / (fighter.maxHp || 1))) * 100)}%"></em></i>` : '';
    const worn = row.title && !fighter ? `<small>${escapeHtml(pvpTitle(row.title)?.name || '')}</small>` : '';
    const plate = g.hud.plate(r.id, `${escapeHtml(row.name)}${worn}${life}${bubble}`, fighter ? `hunter col-t${fighter.team}` : mate ? 'hunter party' : 'hunter');
    if (plate) plate.dataset.pname = row.name;
    return { id: r.id, sx, sy, vis, d };
  }

  layoutHunterTags(tags) {
    const g = this.game;
    if (!g?.hud) return;
    const p = g.player?.pos;
    if (this.localSay && this.localSayT > 0 && p && g.screenOf) {
      const [sx, sy, vis] = g.screenOf(p.x, p.y + 2.35, p.z, true);
      g.hud.plate('local-chat', `<i class="say">${escapeHtml(this.localSay)}</i>`, 'hunter you');
      g.hud.placePlate('local-chat', sx, sy, !!vis, { dist: 0.2, zIndex: 92 });
    } else {
      g.hud.removePlate?.('local-chat');
    }
    const rows = tags.slice().sort((a, b) => a.d - b.d);
    for (const t of rows) {
      const fade = t.d >= 26 ? 0 : t.d <= 10 ? 1 : 1 - (t.d - 10) / 16;
      if (!t.vis || fade < 0.18) {
        g.hud.placePlate(t.id, t.sx, t.sy, false);
        continue;
      }
      g.hud.placePlate(t.id, t.sx, t.sy, true, {
        dist: t.d,
        opacity: Math.max(0.35, fade),
        zIndex: Math.max(1, 80 - Math.floor(t.d)),
      });
    }
    g.hud.layoutInteractPlates?.();
  }

  /**
   * Restore the authoritative World 1 position sent in `welcome`. Applying it
   * before the first movement frame prevents a valid saved position from being
   * rejected as a teleport and incorrectly replaced by the default spawn.
   */
  applySavedPose(pose) {
    const x = Number(pose?.x);
    const z = Number(pose?.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const g = this.game;
    const p = g?.player;
    if (!p?.pos) return false;
    const world = g.world;
    const zone = String(pose?.zone || 'Oakhollow');
    const cave = zone === 'cave';
    const yRaw = Number(pose?.y);
    const ground = world?.heightAt?.(x, z);
    const y = Number.isFinite(yRaw) ? yRaw : Number.isFinite(ground) ? ground : WORLD_SPAWN.y;
    const yaw = Number.isFinite(Number(pose?.yaw)) ? Number(pose.yaw) : 0;
    this.savedPose = { x, y, z, yaw, zone };
    if (typeof p.pos.set === 'function') p.pos.set(x, y, z);
    else Object.assign(p.pos, { x, y, z });
    p.yaw = yaw;
    if (world) {
      world.realm = cave ? 'cave' : 'over';
      if (world.group) world.group.visible = !cave;
      world.hideDens?.();
      if (cave) world.showDen?.(world.denAt?.(x, z) || world.den);
      if (world.rift?.group) world.rift.group.visible = false;
    }
    if (g.sky) g.sky.indoors = cave && !world?.den?.outdoor;
    g.zone = zone;
    p.syncObj?.();
    g.cam && (g.cam.targetYaw = yaw);
    g.hud?.setArea?.(cave ? (world?.den?.name || 'Darksycle Den') : zone);
    g.snapCamera?.();
    g.captureHunter?.();
    this.spawnSnapped = true;
    return true;
  }

  /** Fall back only when the server could not provide a usable saved pose. */
  snapToWorldSpawn() {
    if (this.spawnSnapped || !this.live) return;
    if (this.savedPose && this.applySavedPose(this.savedPose)) return;
    const p = this.game?.player;
    if (!p?.pos) return;
    const dist = Math.hypot(p.pos.x - WORLD_SPAWN.x, p.pos.z - WORLD_SPAWN.z);
    if (dist <= 40) return;
    this.spawnSnapped = true;
    const y = this.game?.world?.heightAt?.(WORLD_SPAWN.x, WORLD_SPAWN.z);
    const nextY = Number.isFinite(y) ? y : WORLD_SPAWN.y;
    if (typeof p.pos.set === 'function') p.pos.set(WORLD_SPAWN.x, nextY, WORLD_SPAWN.z);
    else {
      p.pos.x = WORLD_SPAWN.x;
      p.pos.y = nextY;
      p.pos.z = WORLD_SPAWN.z;
    }
    p.syncObj?.();
    this.game?.snapCamera?.();
  }

  emitMove({ forLogout = false } = {}) {
    if (this.status !== STATUS.online || (this.game?.logoutPosePending && !forLogout)) return;
    // On the charter's crossing World 1 has the hunter at the far shore already; the old shore's steps would be refused.
    if (this.game?.voyage?.dest?.startsWith('fishing_') && !forLogout) return;
    // On the way through a gate (src/world/cave.js goThrough) World 1 may have them inside already.
    if (this.game?.world?.entering && !forLogout) return;
    const p = this.game?.player;
    if (!p?.pos) return;
    // On even footing the hunter shows other health than their own (src/data/evenFooting.js): that stays in the match.
    const own = this.game.evenFooting?.maxHp ?? (Number.isFinite(p.maxHp) ? p.maxHp : 20);
    const pose = {
      x: p.pos.x,
      y: p.pos.y,
      z: p.pos.z,
      yaw: p.yaw,
      anim: animOf(p.state),
      combo: p.state === 'attack' ? p.combo : 0,
      attack_u: p.state === 'attack' ? Math.min(1, p.stateT / Math.max(0.01, p.stateDur)) : 0,
      // Untrusted shield-up INTENT only. Remotes must not treat this as a confirmed block.
      block: !!p.shielding,
      act: captureAct(p, { line: this.game?.gather?.shareLine?.(), pet: sharePet(this.game), elemental: shareElemental(this.game), zones: shareZones(this.game), crate: !!this.game?.crateInUse }),
      move: p.moveAmt || 0,
      held: p.heldKind || 'blade',
      sheath: p.sheathKind || null,
      look: localLook(this.game),
      armor: localArmor(this.game),
      hp: Number.isFinite(p.hp) ? Math.min(p.hp, own) : 20,
      max_hp: own,
      spirit_ratio: Number.isFinite(p.mana) && p.maxMana > 0 ? p.mana / p.maxMana : null,
      zone: zoneOf(this.game),
    };
    this._onLocalMove?.(pose);
    this.emit({ type: 'move', ...pose });
  }

  sendChat(text, channel = this.channel) {
    const msg = cleanText(text);
    if (!msg) return false;
    const whisper = msg.match(/^\/w(?:hisper)?\s+(\S+)\s+(.+)$/i);
    if (whisper || channel === 'whisper') {
      if (whisper && this.game?.social?.caps?.whisper) {
        Promise.resolve(this.game.social.whisper(whisper[1], whisper[2])).then((result) => {
          if (result && !result.ok) this.game?.hud?.toast?.(result.message || 'Whisper could not be delivered.', 2200);
        }).catch(() => this.game?.hud?.toast?.('Whisper could not be delivered.', 2200));
      }
      else this.game?.hud?.toast?.(this.game?.social?.caps?.whisper ? 'Use /w Hunter message to send a private message.' : 'Private whispers are unavailable on this connection.', 2200);
      return true;
    }
    const allowed = ['world','zone','party'];
    const payload = { channel: allowed.includes(channel) ? channel : 'world', text: msg };
    this._onChatSend?.(payload);
    this.emit({ type: 'chat', ...payload });
    return true;
  }

  requestReconnect() {
    if (this.nameTakenActive() || (this.status === STATUS.error && this.errorCode() === 'name_taken')) return;
    this.emit({ type: 'reconnect' });
    if (typeof this.transport?.reconnect === 'function') this.transport.reconnect();
    else this._onRetry?.();
  }

  mountUi() {
    if (this.ui || typeof document === 'undefined') return;
    const hud = document.getElementById('hud');
    if (!hud) return;
    const status = document.createElement('div');
    status.id = 'world-status';
    status.className = 'pe';
    const slot = document.getElementById('world-status-slot');
    const top = document.getElementById('top-right');
    if (slot) slot.appendChild(status);
    else if (top) top.insertBefore(status, top.firstChild);
    else hud.appendChild(status);

    const chat = document.createElement('div');
    chat.id = 'world-chat';
    chat.className = 'pe';
    chat.innerHTML = `
      <button type="button" class="wc-toggle" aria-label="Chat">Chat</button>
      <div class="wc-body mg-frame">
        <div class="wc-tabs">
          <button type="button" data-ch="world">World</button>
          <button type="button" data-ch="zone">Zone</button>
          <button type="button" data-ch="party">Party</button>
          <button type="button" data-ch="whisper">Whisper</button>
        </div>
        <div class="wc-stack">
          <div class="wc-log" role="log" aria-live="polite"></div>
          <div class="wc-pin" hidden></div>
        </div>
        <form class="wc-form">
          <input class="wc-in" type="text" maxlength="${CHAT_MAX}" autocomplete="off" autocapitalize="sentences" spellcheck="true" placeholder="Say something" />
          <button type="submit" class="wc-send">Send</button>
        </form>
      </div>`;
    hud.appendChild(chat);
    decorateFrame(chat.querySelector('.wc-body'));
    const stopResize = mountChatResize(chat, {
      store: typeof localStorage !== 'undefined' ? localStorage : null,
      onSized: () => this.cullLog(),
    });
    this.unsubs.push(stopResize);

    this.ui = {
      status,
      chat,
      log: chat.querySelector('.wc-log'),
      pin: chat.querySelector('.wc-pin'),
      input: chat.querySelector('.wc-in'),
    };
    const onVis = () => { if (this.expireOwnPin()) this.paintPin(); };
    document.addEventListener('visibilitychange', onVis);
    this.unsubs.push(() => document.removeEventListener('visibilitychange', onVis));

    chat.querySelector('.wc-toggle').addEventListener('click', (e) => {
      e.preventDefault();
      this.collapsed = !this.collapsed;
      this.paintHud();
      if (!this.collapsed && !this.game?.input?.touch) this.ui.input?.focus();
    });
    chat.querySelectorAll('.wc-tabs button').forEach((b) => {
      b.addEventListener('click', () => {
        this.channel = ['world','zone','party','whisper'].includes(b.dataset.ch) ? b.dataset.ch : 'world';
        this.paintChat();
        this.ui.input?.focus();
      });
    });
    chat.querySelector('.wc-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = this.ui.input.value;
      if (this.sendChat(v)) this.ui.input.value = '';
    });

    const onKey = (e) => {
      if (!this.live) return;
      const tag = e.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      if (e.code === 'Enter' && !typing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.collapsed = false;
        this.paintHud();
        this.ui.input?.focus();
      } else if (e.code === 'Slash' && !typing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.collapsed = false;
        this.paintHud();
        this.ui.input?.focus();
      } else if (e.code === 'Escape' && typing) {
        this.ui.input.blur();
        if (this.game?.input?.touch) {
          this.collapsed = true;
          this.paintHud();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    this.unsubs.push(() => window.removeEventListener('keydown', onKey, true));
    document.body.classList.add('mmo-view');
  }

  paintHud() {
    const st = this.status;
    const modePill = typeof document !== 'undefined'
      ? document.getElementById('world-mode-pill')
      : null;
    if (modePill) {
      const label = worldModeLabel(st, this.authReject || this.errorCode() === 'auth');
      const connected = st === STATUS.online;
      const pending = st === STATUS.connecting || st === STATUS.waking || st === STATUS.reconnecting;
      modePill.hidden = false;
      modePill.dataset.mode = connected ? 'online' : (pending ? st : 'offline');
      modePill.dataset.connectionState = st;
      modePill.textContent = '';
      modePill.setAttribute(
        'aria-label',
        connected ? 'Connected to online play' : pending ? 'Connecting to online play' : 'Not connected to online play',
      );
      modePill.title = connected
        ? 'Connected to World 1 online play'
        : pending
          ? 'Connecting to World 1 online play'
          : 'Not connected to World 1 online play';
      modePill.title = label + ': ' + modePill.title;
    }
    if (!this.ui) return;
    const canRetry = (st === STATUS.offline || st === STATUS.reconnecting)
      && this.errorCode() !== 'name_taken';
    this.ui.status.dataset.state = st;
    this.ui.status.hidden = st === STATUS.online || !canRetry;
    this.ui.status.innerHTML = canRetry
      ? '<button type="button" class="wc-retry" aria-label="Reconnect to World 1" title="Reconnect to World 1">↻</button>'
      : '';
    const retry = this.ui.status.querySelector('.wc-retry');
    if (retry) retry.onclick = () => this.requestReconnect();
    this.ui.chat.classList.toggle('collapsed', this.collapsed);
    this.ui.chat.dataset.channel = this.channel;
    const tog = this.ui.chat.querySelector('.wc-toggle');
    if (tog) {
      tog.textContent = this.collapsed ? 'Chat' : 'Close';
      tog.setAttribute('aria-label', this.collapsed ? 'Open chat' : 'Close chat');
    }
    this.ui.chat.querySelectorAll('.wc-tabs button').forEach((b) => {
      b.classList.toggle('on', b.dataset.ch === this.channel);
    });
  }

  paintChat() {
    if (!this.ui?.log) return;
    const zone = this.zone;
    const rows = this.chat.filter((m) => {
      if (m.channel === 'whisper') return this.channel === 'whisper';
      if (this.channel === 'world') return m.channel === 'world';
      if (this.channel === 'party') return m.channel === 'party';
      if (this.channel === 'whisper') return m.channel === 'whisper';
      return m.channel === 'zone' && (!m.zone || !zone || m.zone === zone);
    });
    this.ui.log.innerHTML = rows.slice(-40).map((m) => {
      const who = escapeHtml(m.from.name);
      const text = escapeHtml(m.text);
      const pid = escapeHtml(m.from.id);
      const mine = m.from.id === 'you' || this.isLocalId(m.from.id);
      const tag = m.channel === 'whisper' ? '<i class="wc-wh">whisper</i> ' : '';
      const stamp = Number.isFinite(Number(m.at)) ? new Date(Number(m.at)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const cls = mine ? ' class="wc-you"' : '';
      return `<p${cls}>${tag}<b class="wc-name" data-pid="${pid}" data-pname="${who}">${who}</b> ${text} <small class="wc-time" title="Message time">${escapeHtml(stamp)}</small></p>`;
    }).join('');
    this.ui.log.scrollTop = this.ui.log.scrollHeight;
    this.paintPin();
    this.paintHud();
  }

  paintPin() {
    this.expireOwnPin();
    const el = this.ui?.pin;
    if (!el) {
      this.cullLog();
      return;
    }
    const pin = this.localPin;
    if (!pin) {
      el.hidden = true;
      el.innerHTML = '';
      this.cullLog();
      return;
    }
    const who = escapeHtml(pin.name);
    const text = escapeHtml(pin.text);
    const pid = escapeHtml(pin.id);
    el.hidden = false;
    el.innerHTML = `<p class="wc-you"><span class="wc-pin-mark" aria-label="Pinned">📌</span><b class="wc-name" data-pid="${pid}" data-pname="${who}">${who}</b> ${text}</p>`;
    this.cullLog();
  }

  cullLog() {
    const pinOn = !!(this.ui?.pin && !this.ui.pin.hidden && this.localPin);
    cullChatLogRows(this.ui?.log, { keepNewest: pinOn, pin: pinOn ? this.localPin : null });
  }

  wrapGame() {
    const g = this.game;
    if (!g || this.wrapped) return this;
    const step = g.step.bind(g);
    const start = g.start.bind(g);
    const clear = g.clearRemotes?.bind(g);
    g.step = (dt, rawDt) => {
      this.preStep();
      step(dt, rawDt);
      this.update(dt);
    };
    g.start = (...args) => {
      start(...args);
      if (g.started) this.onHuntStart();
    };
    if (clear) {
      g.clearRemotes = () => {
        const keep = [];
        for (const [id, r] of [...g.remotes]) {
          if (String(id).startsWith(REMOTE_PREFIX)) {
            keep.push([id, r]);
            g.remotes.delete(id);
          }
        }
        clear();
        for (const [id, r] of keep) g.remotes.set(id, r);
      };
    }
    const player = g.player;
    if (player && typeof player.setState === 'function' && !player._wvAnimHook) {
      player._wvAnimHook = true;
      const inner = player.setState.bind(player);
      player.setState = (s, dur) => {
        const prev = player.state;
        const out = inner(s, dur);
        if (this.status === STATUS.online && animOf(s) !== animOf(prev) && animOf(s) !== ANIM.idle) {
          this.moveAcc = 0;
          this.emitMove();
        }
        return out;
      };
    }
    this.wrapped = { step, start, clear };
    if (g.started) this.onHuntStart();
    return this;
  }

  dispose() {
    this.live = false;
    this.clearPinTimer();
    this.transport?.stop?.();
    for (const id of [...this.actors.keys()]) this.drop(id);
    for (const off of this.unsubs) {
      try { off(); } catch { /* already gone */ }
    }
    this.unsubs = [];
    this.ui?.status?.remove();
    this.ui?.chat?.remove();
    this.ui = null;
    this.hideWakeOverlay();
    this.hideNamePrompt();
    this.stopWakeTick();
    if (typeof document !== 'undefined') document.body?.classList.remove('mmo-view');
    const g = this.game;
    if (this.wrapped && g) {
      g.step = this.wrapped.step;
      g.start = this.wrapped.start;
      if (this.wrapped.clear) g.clearRemotes = this.wrapped.clear;
    }
    this.wrapped = null;
    if (instance === this) instance = null;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let instance = null;

function resolveGame(scene, opts) {
  if (opts.game) {
    if (scene && !opts.game.scene) opts.game.scene = scene;
    return opts.game;
  }
  if (scene && (scene.step || scene.player || scene.remotes || scene.scene)) return scene;
  return { scene, remotes: new Map(), ...opts };
}

async function attachMock(view, game, extra = {}) {
  if (view.transport) return view;
  const { MockWorld } = await import('./worldMock.js');
  const search = extra.search ?? view.search ?? '';
  const flags = parseMmoFlags(search);
  const feed = new MockWorld(view, {
    game,
    mockwake: extra.mockwake ?? flags.mockwake,
    mockerr: extra.mockerr ?? flags.mockerr,
    wakeMs: extra.wakeMs ?? (flags.wakeSeconds ? flags.wakeSeconds * 1000 : undefined),
  });
  view.bindTransport(feed);
  if (feed.mockwake) feed.start();
  return view;
}

/**
 * Mount the presentation layer. Idempotent.
 * `scene` may be a THREE.Scene or the Game. Pass `{ game }` when using a scene.
 * `{ mock: true }` (or ?mmo=1&mock=1) starts the local crowd feed.
 */
export async function init(scene, opts = {}) {
  const search = opts.search ?? (typeof location !== 'undefined' ? location.search : '');
  const flags = parseMmoFlags(search);
  const wantMock = opts.mock === true || (opts.mock !== false && (flags.mockFeed || flags.mockwake));
  const game = resolveGame(scene, opts);
  if (instance) {
    if (wantMock) await attachMock(instance, game, { search, mockwake: flags.mockwake, wakeMs: opts.wakeMs });
    return instance;
  }
  const { RemoteHunter } = await import('../entities/remote.js');
  const view = new WorldView(game, {
    ...opts,
    search,
    spawnRemote: opts.spawnRemote || ((id, name) => new RemoteHunter(game, id, name)),
  });
  view.wrapGame();
  if (wantMock) await attachMock(view, game, { search, mockwake: flags.mockwake, wakeMs: opts.wakeMs });
  instance = view;
  game.worldView = view;
  if (typeof window !== 'undefined') window.__worldView = view;
  return view;
}

/** @deprecated use init() */
export const attachWorldView = init;

function current() {
  return instance;
}

export function applySnapshot(players, meta) {
  return current()?.applySnapshot(players, meta);
}
export function applyDelta(players) {
  return current()?.applyDelta(players);
}
export function removePlayer(id) {
  return current()?.removePlayer(id);
}
export function pushChat(msg) {
  return current()?.pushChat(msg);
}
export function setStatus(state, detail) {
  return current()?.setStatus(state, detail);
}
export function onLocalMove(cb) {
  return current()?.onLocalMove(cb);
}
export function onChatSend(cb) {
  return current()?.onChatSend(cb);
}
export function onRetry(cb) {
  return current()?.onRetry(cb);
}

export const worldView = {
  init, applySnapshot, applyDelta, removePlayer, pushChat, setStatus, onLocalMove, onChatSend, onRetry,
};

/** Tests: drop the module singleton. */
export function resetWorldView() {
  instance?.dispose();
  instance = null;
}

/** lookOptions helper so transports can reuse hunter creation looks. */
export { lookOptions };

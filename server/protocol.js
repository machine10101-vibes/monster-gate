import { cleanAct } from '../src/net/hunterAct.js';
import { RAID_MAX } from '../src/data/raids.js';
import { specialIn } from '../src/data/bossSpecials.js';
/** Protocol v1 helpers. See server/PROTOCOL.md. */

/** Highest health a hunter can have: 20 base, 10 per Stamina level to 99, gear and talents on top. */
export const MAX_HUNTER_HP = 5000;

export const PROTOCOL = 1;
export const TICK_HZ = 15;
export const CHAT_MAX = 120;
export const NAME_MAX = 16;
export const MAX_PAYLOAD = 8192;
export const HELLO_MS = 5000;
export const IDLE_MS = 90_000;
export const PING_MS = 15_000;
export const RESUME_MS = 60_000;

/** Messages allowed before a successful hello. Excess is error `rate` + close 1008. */
export const PRE_AUTH_PER_SEC = 2;
export const PRE_AUTH_BURST = 5;
/** Capabilities a current client advertises on `hello`. Unknown values are ignored. */
export const HELLO_CAPS = ['queue', 'idle'];
/** WebSocket close: policy violation (pre-auth rate limit). */
export const CLOSE_POLICY = 1008;
/** WebSocket close: message too large (over MAX_PAYLOAD). */
export const CLOSE_TOO_LARGE = 1009;
export const AOI_RADIUS = 96;
export const AOI_NEAR = 32;
export const AOI_FAR_HZ = 4;
export const QUANT_POS = 0.1;
export const QUANT_YAW = 0.05;
export const QUANT_MOVE = 0.05;
export const SAVE_MS = 15_000;
export const DEFAULT_ZONE_CAP = 150;

export const SPEED_MAX = 16;
export const TELEPORT_MAX = 40;
/** Near edge for x (west): Noreldin and the sea round it. */
export const WORLD_MIN = -800;
/** Near edge for z (north): Gidra lies north of both, from z = -2304 to -864 (src/data/gidra.js), with the sea beyond it. */
export const WORLD_MIN_Z = -2500;
/** Far edge for z (south): Noreldin and the den maps below it. */
export const WORLD_MAX = 1700;
/**
 * Far edge for x (east). Casindora runs from x = 1152 to 4032, with Falenstine, its castle and its
 * instance doors all east of 1700. Its instances' own maps go on past its east shore: Castle Sangrave ends at 4894
 * (src/data/grandDens.js) and the Loomdeep, short of 5800 (src/data/greatDens.js); Gidra's three raids follow,
 * the last of them ending at 6960 (src/data/gidraDens.js). A hunter who leaves
 * inside an instance is saved where they stand: WORLD_BOUNDS in persistence/schema.js keeps the same edges.
 */
export const WORLD_MAX_X = 7060;

export const MOVE_PER_SEC = 12;
export const CHAT_PER_SEC = 2;
export const CHAT_PER_10S = 6;

export const ANIM = { idle: 0, attack: 1, roll: 2, dead: 3, stagger: 4, use: 5 };

export const TYPES = {
  hello: 'hello',
  welcome: 'welcome',
  snapshot: 'snapshot',
  delta: 'delta',
  move: 'move',
  chat: 'chat',
  leave: 'leave',
  ping: 'ping',
  pong: 'pong',
  error: 'error',
  gather: 'gather',
  friend_request: 'friend_request',
  friend_accept: 'friend_accept',
  friend_decline: 'friend_decline',
  friend_cancel: 'friend_cancel',
  friend_remove: 'friend_remove',
  friend_list: 'friend_list',
  friend_presence: 'friend_presence',
  block: 'block',
  unblock: 'unblock',
  ignore: 'ignore',
  unignore: 'unignore',
  party_invite: 'party_invite',
  party_accept: 'party_accept',
  party_decline: 'party_decline',
  party_leave: 'party_leave',
  party_kick: 'party_kick',
  party_promote: 'party_promote',
  party_loot: 'party_loot',
  party_raid: 'party_raid',
  party_state: 'party_state',
  whisper: 'whisper',
  queue_status: 'queue_status',
  queue_admitted: 'queue_admitted',
  queue_leave: 'queue_leave',
  idle_warning: 'idle_warning',
  idle_kick: 'idle_kick',
};

export class ProtocolError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = 'ProtocolError';
  }
}

function clampNum(n, lo, hi, fallback = 0) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(hi, Math.max(lo, v));
}

export function cleanName(raw) {
  return String(raw || 'Hunter').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Hunter';
}

/** Trim a social *target* name. Empty or whitespace-only input stays empty; never defaults to Hunter. */
export function cleanTargetName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

export function cleanText(raw) {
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

const LOOK_CLASSES = new Set(['warrior', 'ranger', 'mage', 'paladin', 'rogue']);
/** The hunter's class, so others draw the right class kit; dropped when unknown. */
function cleanClass(raw) {
  return LOOK_CLASSES.has(raw.cls) ? { cls: raw.cls } : {};
}

export function cleanLook(raw) {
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

export function cleanArmor(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'book', 'neck', 'cape', 'quiver']) {
    if (typeof raw[slot] === 'string' && raw[slot]) out[slot] = String(raw[slot]).slice(0, 24);
  }
  return out;
}

export function cleanZone(raw) {
  const z = String(raw || 'Oakhollow').replace(/\s+/g, ' ').trim().slice(0, 32);
  return z || 'Oakhollow';
}

export function encode(type, extra = {}) {
  return JSON.stringify({ v: PROTOCOL, type, ...extra });
}

export function parseMessage(raw) {
  if (raw == null) throw new ProtocolError('protocol', 'Empty frame.');
  const text = typeof raw === 'string' ? raw : Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
  if (text.length > MAX_PAYLOAD) throw new ProtocolError('protocol', 'Frame too large.');
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    throw new ProtocolError('protocol', 'Not JSON.');
  }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) throw new ProtocolError('protocol', 'Not an object.');
  if (msg.v !== PROTOCOL) throw new ProtocolError('protocol', `Need protocol ${PROTOCOL}.`);
  if (typeof msg.type !== 'string' || !msg.type) throw new ProtocolError('protocol', 'Missing type.');
  assertNoClientFlags(msg);
  return msg;
}

/** Client debug/unlock flags are never accepted on the world socket. */
export function assertNoClientFlags(msg) {
  if (!msg || typeof msg !== 'object') return;
  const flagged = (obj) => obj && typeof obj === 'object'
    && ['debug', 'unlock'].some((k) => {
      const v = obj[k];
      return v !== undefined && v !== null && v !== false && v !== 0 && v !== '0' && v !== '';
    });
  if (flagged(msg) || flagged(msg.flags)) {
    throw new ProtocolError('debug', 'Debug and unlock flags are not accepted.');
  }
}

export function readCaps(raw) {
  const caps = { queue: false, idle: false };
  if (!Array.isArray(raw)) return caps;
  for (const item of raw) {
    const cap = String(item || '').trim().toLowerCase();
    if (cap === 'queue' || cap === 'idle') caps[cap] = true;
  }
  return caps;
}

/**
 * The party a reconnecting hunter says they were in: its id, its members' ids, its leader and its loot rule. Used
 * only to put a party back together after World 1 restarted (server/social.js reunite), never to make a new one.
 */
export function readPartyClaim(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 32) : '';
  const members = Array.isArray(raw.members)
    ? [...new Set(raw.members.filter((m) => typeof m === 'string' && m).map((m) => m.slice(0, 64)))]
    : [];
  if (!id || members.length < 2 || members.length > RAID_MAX) return null;
  return {
    id,
    members,
    leader: typeof raw.leader === 'string' ? raw.leader.slice(0, 64) : '',
    loot: raw.loot === 'need_greed' ? 'need_greed' : 'round_robin',
  };
}

export function readHello(msg) {
  if (msg.type !== TYPES.hello) throw new ProtocolError('protocol', 'Expected hello.');
  const token = typeof msg.token === 'string' ? msg.token.trim() : '';
  const resume = typeof msg.resume === 'string' ? msg.resume.trim().slice(0, 128)
    : typeof msg.resumeToken === 'string' ? msg.resumeToken.trim().slice(0, 128) : '';
  return {
    token: token.slice(0, 4096),
    resume,
    name: cleanName(msg.name),
    look: cleanLook(msg.look),
    armor: cleanArmor(msg.armor),
    zone: cleanZone(msg.zone),
    caps: readCaps(msg.caps),
    party: readPartyClaim(msg.party),
  };
}

export function readMove(msg) {
  if (msg.type !== TYPES.move) throw new ProtocolError('protocol', 'Expected move.');
  return {
    x: clampNum(msg.x, WORLD_MIN, WORLD_MAX_X, 72),
    y: clampNum(msg.y, -20, 80, 3.2),
    z: clampNum(msg.z, WORLD_MIN_Z, WORLD_MAX, 72.5),
    yaw: clampNum(msg.yaw, -Math.PI * 8, Math.PI * 8, 0),
    move: clampNum(msg.move, 0, 1, 0),
    anim: animOf(msg.anim ?? msg.state),
    combo: clampNum(msg.combo, 0, 2, 0),
    attack_u: clampNum(msg.attack_u, 0, 1, 0),
    // Shield raised. Shown to others; the server never treats it as a confirmed block.
    block: msg.block === true,
    // What the hunter is doing as their own screen draws it (src/net/hunterAct.js). Looks only.
    act: cleanAct(msg.act),
    held: typeof msg.held === 'string' && msg.held ? String(msg.held).slice(0, 24) : 'blade',
    sheath: typeof msg.sheath === 'string' ? String(msg.sheath).slice(0, 24) : null,
    look: cleanLook(msg.look),
    armor: cleanArmor(msg.armor),
    zone: cleanZone(msg.zone),
    hp: Number.isFinite(Number(msg.hp)) ? clampNum(msg.hp, 0, MAX_HUNTER_HP, 20) : undefined,
    maxHp: Number.isFinite(Number(msg.max_hp)) ? clampNum(msg.max_hp, 1, MAX_HUNTER_HP, 20) : undefined,
    spiritRatio: typeof msg.spirit_ratio === 'number' && Number.isFinite(msg.spirit_ratio)
      ? clampNum(msg.spirit_ratio, 0, 1, 0) : null,
    resume: msg.resume === true,
  };
}

export function readChat(msg) {
  if (msg.type !== TYPES.chat) throw new ProtocolError('protocol', 'Expected chat.');
  const channel = ['world','zone','party'].includes(msg.channel) ? msg.channel : '';
  if (!channel) throw new ProtocolError('chat', 'Channel must be world, zone, or party.');
  const text = cleanText(msg.text);
  if (!text) throw new ProtocolError('chat', 'Empty chat.');
  return { channel, text };
}

export function readGather(msg) {
  if (msg.type !== TYPES.gather) throw new ProtocolError('protocol', 'Expected gather.');
  const rawId = typeof msg.id === 'string' ? msg.id : msg.node_id;
  const id = typeof rawId === 'string' ? rawId.trim().slice(0, 40) : '';
  if (!id) throw new ProtocolError('gather', 'Missing node id.');
  return { id };
}

/**
 * What other hunters see a hunter wearing. The hunter's own live gear report (liveVisual, checked against
 * the catalog) comes first: the saved account roster (rosterVisual) can be minutes or hours behind, and a
 * hunter who changes gear must change on everyone's screen at once. The roster and the saved row follow.
 */
export function visualOf(p) {
  const look = p.rosterVisual?.look ?? p.look ?? null;
  const cls = p.liveVisual?.cls;
  return {
    held: p.liveVisual?.held ?? p.rosterVisual?.held ?? p.held,
    look: cls && look?.cls !== cls ? { ...(look || {}), cls } : look,
    armor: p.liveVisual?.armor ?? p.rosterVisual?.armor ?? p.armor ?? {},
    // The enchantments the hunter wears (its own gear report, checked): every screen draws the same aura.
    ench: p.liveVisual?.ench ?? null,
  };
}

export function playerView(p, extra = {}) {
  return {
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    move: p.move,
    anim: p.anim,
    combo: p.combo ?? 0,
    attack_u: p.attack_u ?? 0,
    block: !!p.block,
    act: p.act ?? null,
    ...visualOf(p),
    sheath: p.sheath,
    zone: p.zone,
    hp: p.hp,
    max_hp: p.maxHp,
    pvp_team: p.pvpTeam ?? null,
    pvp_dead: !!p.pvpDead,
    // The title they wear from Glassfall Vale or the coliseums (src/data/pvpTitles.js), under their name on every screen.
    title: p.pvpField?.title || p.pvpTitle || null,
    ...extra,
  };
}

/**
 * A monster's count of state changes, as every hunter is told it: each screen keys the dice of what the monster
 * shows in that state (a strike's spray, a windup's dust, its fall) on it (src/entities/monsterDice.js), so all
 * of them draw the same. Counted here, where every change a hunter can see passes.
 */
export function stateCount(m, now = null) {
  const state = m.state || 'idle';
  if (m.viewState !== state) {
    m.viewState = state;
    m.stateSeq = ((m.stateSeq || 0) + 1) % 1000000;
    // When the state began on World 1's clock (world_ms), so every screen poses a windup or strike at the same moment.
    m.stateAt = Number.isFinite(now) ? now : null;
  }
  return m.stateSeq;
}

export function monsterView(m, now = null) {
  const sq = stateCount(m, now);
  return {
    sq,
    ...(Number.isFinite(m.stateAt) ? { sa: m.stateAt } : {}),
    id: m.id,
    type: m.type,
    name: m.name,
    x: m.x,
    y: m.y,
    z: m.z,
    yaw: m.yaw || 0,
    state: m.state || 'idle',
    hp: m.hp,
    maxHp: m.maxHp,
    level: m.level,
    dmg: m.dmg,
    controller_id: m.controllerId || null,
    zone: m.zone,
    alive: m.hp > 0,
    // Where a thrown attack was aimed, while it is being thrown (the Orc Warlock's fel bolt, src/data/orcWarband.js).
    ...(Array.isArray(m.aim) && m.state === 'attack' ? { aim: m.aim } : {}),
    // A boss in its signature attack (src/data/bossSpecials.js): where it began and faced, where it aims, and which cast
    // of it this is. Every screen lays the same marks from it.
    ...(m.special && specialIn(m.type, m.state) ? { sp: [m.special.x, m.special.z, m.special.yaw, m.special.ax, m.special.az, m.special.n] } : {}),
  };
}

export function nodeView(n) {
  return {
    id: n.id,
    kind: n.kind,
    type: n.type,
    x: n.x,
    y: n.y,
    z: n.z,
    zone: n.zone,
    ready: !!n.ready,
    respawnAt: n.respawnAt || 0,
    // An ore rock's own ore: `type` is silver or gold while it is a precious deposit.
    ...(n.home ? { home: n.home } : {}),
  };
}

export function errorFrame(code, message) {
  return encode(TYPES.error, { code, message: String(message || code) });
}


export function quant(n, step) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round((Math.round(v / step) * step) * 1e6) / 1e6;
}

export function quantizedPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    x: quant(p.x, QUANT_POS),
    y: quant(p.y, QUANT_POS),
    z: quant(p.z, QUANT_POS),
    yaw: quant(p.yaw, QUANT_YAW),
    move: quant(p.move, QUANT_MOVE),
    anim: p.anim,
    combo: p.combo ?? 0,
    attack_u: quant(p.attack_u ?? 0, 0.05),
    block: !!p.block,
    act: p.act ?? null,
    ...visualOf(p),
    sheath: p.sheath,
    zone: p.zone,
    hp: p.hp,
    max_hp: p.maxHp,
    pvp_team: p.pvpTeam ?? null,
    pvp_dead: !!p.pvpDead,
    title: p.pvpField?.title || p.pvpTitle || null,
  };
}

const POSE_KEYS = ['name', 'x', 'y', 'z', 'yaw', 'move', 'anim', 'combo', 'attack_u', 'block', 'held', 'sheath', 'zone', 'hp', 'max_hp', 'pvp_team', 'pvp_dead', 'title'];

function sameLook(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function sameArmor(a, b) {
  return JSON.stringify(a || {}) === JSON.stringify(b || {});
}

/**
 * Sparse pose patch. First sighting (`full` or no `prev`) is a complete
 * quantized view. Later ticks only include id + fields that changed.
 * Clients must merge patches onto the last known player.
 */
export function playerPatch(prev, next, { full = false } = {}) {
  if (full || !prev) {
    return { ...next };
  }
  const patch = { id: next.id };
  let changed = false;
  for (const key of POSE_KEYS) {
    if (prev[key] !== next[key]) {
      patch[key] = next[key];
      changed = true;
    }
  }
  if (!sameLook(prev.look, next.look)) {
    patch.look = next.look;
    changed = true;
  }
  if (!sameArmor(prev.armor, next.armor)) {
    patch.armor = next.armor;
    changed = true;
  }
  if (!sameLook(prev.act, next.act)) {
    patch.act = next.act;
    changed = true;
  }
  if (!sameLook(prev.ench, next.ench)) {
    patch.ench = next.ench;
    changed = true;
  }
  return changed ? patch : null;
}

export function parseZoneCap(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  const raw = env?.ZONE_CAP;
  if (raw === undefined || raw === '') return DEFAULT_ZONE_CAP;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return DEFAULT_ZONE_CAP;
  return Math.floor(n);
}

/** Every party has its instances to itself, all on the same ground (server/denCopies.js). */
export const sameCopy = (a, b) => (a?.denCopy || null) === (b?.denCopy || null);

export function inAoi(observer, other, radius = AOI_RADIUS) {
  if (!observer || !other) return false;
  // Whoever watches a match in the Colosseum is seen by nobody (server/pvpWatch.js).
  if (other.pvpWatching) return false;
  const arenaA = String(observer.zone || '').startsWith('colosseum:');
  const arenaB = String(other.zone || '').startsWith('colosseum:');
  if (arenaA || arenaB) {
    if (!arenaA || !arenaB || observer.zone !== other.zone) return false;
  }
  const caveA = observer.zone === 'cave';
  const caveB = other.zone === 'cave';
  if (caveA !== caveB) return false;
  if ((observer.zone === 'rift') !== (other.zone === 'rift')) return false;
  // Every Rift run stands on the same coordinates. Sight, ground, and fires stay inside the run.
  if (observer.zone === 'rift' && other.zone === 'rift' && (!observer.riftRunId || observer.riftRunId !== other.riftRunId)) return false;
  if (!sameCopy(observer, other)) return false;
  const dx = (other.x ?? 0) - (observer.x ?? 0);
  const dz = (other.z ?? 0) - (observer.z ?? 0);
  return Math.hypot(dx, dz) <= radius;
}

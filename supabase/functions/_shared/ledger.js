/**
 * Guild ledger. Turns hunter_accounts and hunters rows into the numbers
 * the guild master reads. The password is never part of this record.
 * Guest hunts stay on the device and never arrive here.
 */

import { MONSTERS } from '../../../src/data/catalog.js';
import { hunterLevel } from '../../../src/data/hunterLevel.js';
import { SKILL_IDS, BUILT_IN_XP, cleanSkills, skillXpTable } from './statBounds.js';

export const ADMIN_EMAIL = 'monstergateonline@gmail.com';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_LEVEL = 99;
const DAY = 86_400_000;
const CAP = Number.MAX_SAFE_INTEGER;

/** Every class a hunter can swear to, in the order the game lists them (src/data/skills.js CLASS_LIST). */
export const CLASS_DEFS = {
  warrior: { name: 'Warrior', color: '#e23b3b' },
  ranger: { name: 'Ranger', color: '#7dce4a' },
  mage: { name: 'Mage', color: '#4aa0ff' },
  paladin: { name: 'Paladin', color: '#f0d48a' },
  rogue: { name: 'Rogue', color: '#a98bff' },
};

export const SKILL_DEFS = SKILL_IDS.map(id => [id, id[0].toUpperCase() + id.slice(1)]);

/**
 * Each class's three talent paths and the talents in them, as src/data/skills.js has them
 * (tests/admin-ledger.test.js keeps the two in step). A hunter's path is the one holding most of their talents.
 */
export const PATHS = [
  { classId: 'warrior', id: 'tank', name: 'Tank', skills: ['fortify', 'ironskin', 'brace', 'stalwart', 'unbreakable', 'retaliation', 'bedrock', 'vengefulguard', 'titansguard'] },
  { classId: 'warrior', id: 'fury', name: 'Fury', skills: ['bloodlust', 'keenedge', 'rampage', 'ferocity', 'berserker', 'bloodthirst', 'unrelenting', 'ragingblood', 'avatarofrage'] },
  { classId: 'warrior', id: 'barbarian', name: 'Barbarian', skills: ['savage', 'brawn', 'thickhide', 'crushingblows', 'warlord', 'colossus', 'primal', 'wartorn', 'worldsplitter'] },
  { classId: 'ranger', id: 'companion', name: 'Companion', skills: ['bond', 'beastlore', 'alpha', 'thickfur', 'packleader', 'loyalcompanion', 'feralbond', 'kinship', 'wildhunt'] },
  { classId: 'ranger', id: 'poison', name: 'Poison', skills: ['venom', 'envenom', 'concentrated', 'noxious', 'virulence', 'paralytic', 'pandemic', 'antidote', 'blightstorm'] },
  { classId: 'ranger', id: 'sniper', name: 'Sniper', skills: ['deadeye', 'steadyhand', 'killshot', 'sharpsight', 'eagleeye', 'piercingshots', 'lethality', 'fieldcraft', 'heartseeker'] },
  { classId: 'mage', id: 'fire', name: 'Fire', skills: ['kindle', 'searing', 'immolate', 'pyromania', 'combustion', 'phoenixheart', 'wildfire', 'emberward', 'cataclysm'] },
  { classId: 'mage', id: 'ice', name: 'Ice', skills: ['hoarfrost', 'wintersbite', 'deepfreeze', 'frostfocus', 'shatter', 'icebarrier', 'permafrost', 'glacialskin', 'absolutezero'] },
  { classId: 'mage', id: 'lightning', name: 'Lightning', skills: ['static', 'quickcast', 'overcharge', 'voltage', 'conductor', 'surge', 'stormborn', 'grounding', 'tempest'] },
  { classId: 'paladin', id: 'holy', name: 'Holy', skills: ['devotion', 'purity', 'beacon', 'mercy', 'radiance', 'wrathoflight', 'sanctified', 'martyr', 'divineascension'] },
  { classId: 'paladin', id: 'juggernaut', name: 'Juggernaut', skills: ['zeal', 'heavyhand', 'reckoning', 'crusade', 'righteousfury', 'templar', 'vindication', 'steadfast', 'lightbringer'] },
  { classId: 'paladin', id: 'defender', name: 'Defender', skills: ['aegis', 'plate', 'sanctuary', 'ward', 'bastion', 'lightsward', 'bulwarkoffaith', 'zealotsward', 'guardianoflight'] },
  { classId: 'rogue', id: 'assassin', name: 'Assassin', skills: ['coldblood', 'honededge', 'opportunist', 'cutthroat', 'murderousintent', 'sealfate', 'viletoxins', 'ruthless', 'deathmark'] },
  { classId: 'rogue', id: 'swiftblade', name: 'Swiftblade', skills: ['quickness', 'fleetfooted', 'adrenaline', 'nimble', 'relentless', 'acrobat', 'lightningreflexes', 'secondwind', 'thousandcuts'] },
  { classId: 'rogue', id: 'shadow', name: 'Shadow', skills: ['shadowcloak', 'softstep', 'premeditation', 'elusive', 'nightstalker', 'cheatdeath', 'dirtytricks', 'shadowveil', 'shadowdance'] },
];

export const CREATURES = Object.fromEntries(MONSTERS.map(({ id, name }) => [id, name]));

export const BANDS = [
  { id: '1', label: '1–9' },
  { id: '10', label: '10–19' },
  { id: '20', label: '20–29' },
  { id: '30', label: '30–49' },
  { id: '50', label: '50–98' },
  { id: '99', label: '99' },
];

export const WINDOWS = [
  { id: 'all', label: 'All', ms: 0 },
  { id: '1', label: '24h', ms: DAY },
  { id: '7', label: '7d', ms: 7 * DAY },
  { id: '30', label: '30d', ms: 30 * DAY },
];

export const GOLD_BUCKETS = [
  { id: '0', label: '0' },
  { id: '1', label: '1–99' },
  { id: '100', label: '100–999' },
  { id: '1k', label: '1k–9k' },
  { id: '10k', label: '10k+' },
];

const RANK = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The game's own curve, and any table the guild master set for a skill (the Skills tab): setLedgerSkills.
let TABLES = {};

/** Work out hunters' levels with the guild master's skill tables (the balance document's `skills`). */
export function setLedgerSkills(skills) {
  TABLES = {};
  for (const [id, row] of Object.entries(cleanSkills(skills))) if (row.xp) TABLES[id] = skillXpTable(BUILT_IN_XP, row.xp);
}

export function isAdminEmail(email) {
  return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

export function creatureName(id) {
  const key = String(id || '').toLowerCase();
  if (Object.hasOwn(CREATURES, key)) return CREATURES[key];
  const spaced = key.replace(/[_-]+/g, ' ');
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Unknown';
}

export function formatCount(value) {
  const n = countOf(value);
  return n.toLocaleString('en-US');
}

export function ago(ms, now) {
  if (!ms) return '—';
  const minutes = Math.floor(Math.max(0, now - ms) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 36) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(ms).toISOString().slice(0, 10);
}

function countOf(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(CAP, Math.floor(n));
}

// A save editor keeps the same curves throughout an edit, even if the dashboard refreshes.
export function ledgerLevels() {
  const tables = TABLES;
  return {
    levelForXp: (xp, skill) => levelForXp(xp, skill, tables),
    xpForLevel: (level, skill) => (tables[skill] || BUILT_IN_XP)[Math.max(1, Math.min(MAX_LEVEL, level)) - 1],
  };
}

function levelForXp(xp, skill, tables = TABLES) {
  const n = Number(xp);
  if (!Number.isFinite(n) || n <= 0) return 1;
  const table = tables[skill] || BUILT_IN_XP;
  let level = 1;
  while (level < MAX_LEVEL && n >= table[level]) level++;
  return level;
}

function levelBand(level) {
  if (level >= 99) return '99';
  if (level >= 50) return '50';
  if (level >= 30) return '30';
  if (level >= 20) return '20';
  if (level >= 10) return '10';
  return '1';
}

function goldBucket(gold) {
  if (gold <= 0) return '0';
  if (gold < 100) return '1';
  if (gold < 1000) return '100';
  if (gold < 10000) return '1k';
  return '10k';
}

function classOf(id) {
  if (Object.hasOwn(CLASS_DEFS, id)) return { id, name: CLASS_DEFS[id].name, color: CLASS_DEFS[id].color };
  return { id: '', name: 'Unsworn', color: '#8ea0b5' };
}

function cleanName(value, fallback) {
  const name = String(value || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14);
  return name || fallback;
}

function learnedOf(raw) {
  const learned = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return learned;
  for (const path of PATHS) {
    for (const id of path.skills) if (raw[id]) learned[id] = true;
  }
  return learned;
}

function pathOf(classId, learned) {
  let best = null;
  let depth = 0;
  for (const path of PATHS) {
    if (path.classId !== classId) continue;
    let n = 0;
    for (const id of path.skills) if (learned[id]) n++;
    if (n > depth) {
      best = path;
      depth = n;
    }
  }
  return best
    ? { pathId: best.id, pathName: best.name, pathDepth: depth }
    : { pathId: '', pathName: '', pathDepth: 0 };
}

function slainOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const out = [];
  for (const [id, value] of Object.entries(raw)) {
    if (!/^[a-z0-9_-]{1,40}$/i.test(id)) continue;
    const n = countOf(value);
    if (n > 0) out.push({ id: id.toLowerCase(), name: creatureName(id), n });
  }
  out.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return out;
}

function skillsOf(xp) {
  return SKILL_DEFS.map(([id, name]) => ({ id, name, level: levelForXp(xp?.[id], id) }));
}

function stamp(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

function realmOf(value) {
  return typeof value === 'string' && /^[\w-]{1,50}$/.test(value) ? value : 'unknown';
}

export function realmName(id) {
  if (id === 'cave') return 'Darksycle Den';
  if (id === 'over') return 'Overworld';
  return id && id !== 'unknown' ? id.replace(/[_-]/g, ' ') : 'Unrecorded';
}

function characterFrom(entry, hunt) {
  const source = hunt && typeof hunt === 'object' ? hunt : {};
  const name = cleanName(entry?.name, '');
  if (!name) return null;
  const id = typeof entry?.id === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(entry.id) ? entry.id : 'hunt';
  const cls = classOf(typeof source.skills?.classId === 'string' ? source.skills.classId : '');
  const learned = learnedOf(source.skills?.learned);
  const slain = slainOf(source.kills);
  const skills = skillsOf(source.xp);
  const level = hunterLevel(id => levelForXp(source.xp?.[id], id));
  const rank = Math.max(0, Math.min(6, source.hunter?.rank | 0));
  const quest = String(source.hunter?.quest?.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
  return {
    id,
    name,
    classId: cls.id,
    className: cls.name,
    color: cls.color,
    ...pathOf(cls.id, learned),
    level,
    band: levelBand(level),
    gold: countOf(source.gold),
    kills: slain.reduce((sum, row) => sum + row.n, 0),
    realm: realmOf(source.hunter?.realm),
    rank,
    rankLetter: RANK[rank],
    playedAt: stamp(entry?.playedAt),
    createdAt: stamp(entry?.createdAt),
    quest,
    skills,
    slain,
  };
}

function rosterFrom(progress) {
  const characters = [];
  const retired = [];
  if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
    return { characters, retired };
  }
  const roster = progress.roster;
  if (roster && Array.isArray(roster.chars)) {
    for (const entry of roster.chars) {
      const character = characterFrom(entry, entry?.hunt);
      if (character && !characters.some((row) => row.id === character.id)) characters.push(character);
    }
    if (Array.isArray(roster.deleted)) {
      for (const entry of roster.deleted) {
        const name = cleanName(entry?.name, '');
        if (!name) continue;
        retired.push({ name, deletedAt: stamp(entry?.deletedAt) });
      }
    }
    return { characters, retired };
  }
  const legacy = characterFrom({ id: 'hunt', name: 'Hunter', playedAt: progress.savedAt }, progress);
  if (legacy && (legacy.gold || legacy.kills || legacy.classId || legacy.level > 1)) characters.push(legacy);
  return { characters, retired };
}

function pickLead(characters) {
  let lead = null;
  for (const character of characters) {
    if (!lead || character.level > lead.level || (character.level === lead.level && character.kills > lead.kills)) {
      lead = character;
    }
  }
  return lead;
}

function hasDate(row, key) {
  return Object.hasOwn(row, key) && (row[key] === null || stamp(row[key]) > 0);
}

function playerFrom(row, kind) {
  const progress = row?.facts && typeof row.facts === 'object' ? row.facts : row?.progress;
  const { characters, retired } = rosterFrom(progress);
  const lead = pickLead(characters);
  const creatureIds = [];
  for (const character of characters) {
    for (const slain of character.slain) {
      if (!creatureIds.includes(slain.id)) creatureIds.push(slain.id);
    }
  }
  const email = kind === 'account' ? String(row.email || '').trim().toLowerCase() : '';
  const address = kind === 'wallet' ? String(row.address || '') : '';
  const id = kind === 'account' ? `acct:${row.user_id}` : `wallet:${address}`;
  const userId = kind === 'account' ? String(row.user_id || '') : '';
  const updatedAt = stamp(row.updated_at || row.updatedAt) || Math.max(0, ...characters.map((c) => c.playedAt), stamp(progress?.savedAt));
  const createdAt = stamp(row.created_at || row.createdAt);
  return {
    id,
    userId,
    kind,
    role: '',
    name: lead?.name || (email || shortAddress(address) || 'Hunter'),
    email,
    address,
    walletKnown: kind === 'wallet' || Object.hasOwn(row, 'klever_address'),
    passKnown: hasDate(row, 'membership_expires_at'),
    paidKnown: hasDate(row, 'paid_expires_at'),
    trialKnown: hasDate(row, 'trial_pass_expires_at'),
    walletAddress: kind === 'account' ? String(row.klever_address || '') : address,
    membershipExpiresAt: kind === 'account' ? stamp(row.membership_expires_at) : 0,
    paidExpiresAt: kind === 'account' ? stamp(row.paid_expires_at) : 0,
    trialPassExpiresAt: kind === 'account' ? stamp(row.trial_pass_expires_at) : 0,
    sub: kind === 'account' ? email : 'Wallet',
    updatedAt,
    createdAt,
    revision: countOf(row.revision) || 0,
    characters: characters.length,
    classId: lead?.classId || '',
    className: lead?.className || 'Unsworn',
    color: lead?.color || '#8ea0b5',
    pathId: lead?.pathId || '',
    pathName: lead?.pathName || '',
    level: lead?.level || 0,
    gold: characters.reduce((sum, character) => sum + character.gold, 0),
    kills: characters.reduce((sum, character) => sum + character.kills, 0),
    realm: lead?.realm || '',
    rankLetter: lead?.rankLetter || '',
    creatureIds,
    roster: characters,
    retired,
  };
}

function shortAddress(address) {
  if (!address) return '';
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function staffRows(staff) {
  const rows = [];
  const seen = new Set();
  for (const row of Array.isArray(staff) ? staff : []) {
    const email = String(row?.email || '').trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    const role = String(row?.role || '').trim().toLowerCase() === 'moderator' ? 'moderator' : 'master';
    rows.push({ email, role });
  }
  rows.sort((a, b) => a.email.localeCompare(b.email));
  return rows;
}

export function buildLedger({ accounts = [], wallets = [], staff = [] } = {}, now = Date.now()) {
  const staffList = staffRows(staff);
  const masters = new Set(staffList.filter((row) => row.role === 'master').map((row) => row.email));
  const roles = new Map(staffList.map((row) => [row.email, row.role]));
  const players = [];
  for (const row of accounts) {
    if (!row || !UUID_RE.test(String(row.user_id || ''))) continue;
    const email = String(row.email || '').trim().toLowerCase();
    if (isAdminEmail(email) || masters.has(email)) continue;
    const player = playerFrom(row, 'account');
    player.role = roles.get(player.email) || '';
    players.push(player);
  }
  for (const row of wallets) {
    const address = String(row?.address || '');
    if (!address || address.length > 120) continue;
    players.push(playerFrom(row, 'wallet'));
  }
  players.sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
  return {
    at: now,
    scanned: {
      accounts: accounts.length,
      wallets: wallets.length,
      players: players.length,
    },
    staff: staffList,
    players,
  };
}

function dayKey(ms) {
  const date = new Date(ms);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function recentCounts(list, now) {
  const counts = { h24: 0, d7: 0, d30: 0 };
  for (const player of list) {
    if (!(player.updatedAt > 0 && player.updatedAt <= now)) continue;
    const age = now - player.updatedAt;
    if (age <= DAY) counts.h24++;
    if (age <= 7 * DAY) counts.d7++;
    if (age <= 30 * DAY) counts.d30++;
  }
  return counts;
}

export function derive(players, now = Date.now()) {
  const list = Array.isArray(players) ? players : [];
  const characters = [];
  for (const player of list) for (const character of player.roster) characters.push(character);
  const classRows = [
    ...Object.entries(CLASS_DEFS).map(([id, def]) => ({ id, name: def.name, color: def.color })),
    { id: 'unsworn', name: 'Unsworn', color: '#8ea0b5' },
  ].map((row) => ({
    ...row,
    n: characters.filter((character) => (character.classId || 'unsworn') === row.id).length,
  }));
  const levels = BANDS.map((band) => ({
    ...band,
    n: characters.filter((character) => character.band === band.id).length,
  }));
  const creatureMap = new Map();
  for (const character of characters) {
    for (const slain of character.slain) {
      const row = creatureMap.get(slain.id) || { id: slain.id, name: slain.name, kills: 0, hunters: 0, seen: new Set() };
      row.kills += slain.n;
      row.seen.add(character);
      creatureMap.set(slain.id, row);
    }
  }
  const creatures = [...creatureMap.values()]
    .map((row) => ({ id: row.id, name: row.name, kills: row.kills, hunters: row.seen.size }))
    .sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name));
  const realmCounts = new Map();
  for (const { realm } of characters) realmCounts.set(realm, (realmCounts.get(realm) || 0) + 1);
  const realms = [...realmCounts].map(([id, n]) => ({ id, name: realmName(id), n }));
  const golds = list.map((player) => player.gold);
  const buckets = GOLD_BUCKETS.map((bucket) => ({
    ...bucket,
    n: list.filter((player) => goldBucket(player.gold) === bucket.id).length,
  }));
  const skills = SKILL_DEFS.map(([id, name]) => {
    let gained = 0;
    let trained = 0;
    for (const character of characters) {
      const level = character.skills.find((skill) => skill.id === id)?.level || 1;
      gained += level - 1;
      if (level > 1) trained++;
    }
    return { id, name, gained, trained };
  });
  const paths = PATHS.map((path) => {
    const members = characters.filter((character) => character.pathId === path.id);
    const depth = members.reduce((sum, character) => sum + character.pathDepth, 0);
    return {
      id: path.id,
      classId: path.classId,
      name: path.name,
      className: CLASS_DEFS[path.classId].name,
      color: CLASS_DEFS[path.classId].color,
      n: members.length,
      depth: members.length ? Math.round((depth / members.length) * 10) / 10 : 0,
      size: path.skills.length,
    };
  });
  const today = dayKey(now);
  const activity = [];
  for (let i = 13; i >= 0; i--) {
    const day = today - i * DAY;
    const date = new Date(day);
    activity.push({ day, label: String(date.getUTCDate()), month: MONTHS[date.getUTCMonth()], active: 0, joined: 0 });
  }
  // Each record contributes once to each series, even across a UTC month boundary.
  for (const player of list) {
    const update = activity[Math.floor((player.updatedAt - activity[0].day) / DAY)];
    const creation = activity[Math.floor((player.createdAt - activity[0].day) / DAY)];
    if (update && player.updatedAt > 0 && player.updatedAt <= now) update.active++;
    if (creation && player.createdAt > 0 && player.createdAt <= now) creation.joined++;
  }
  const gold = golds.reduce((sum, n) => sum + n, 0);
  const kills = list.reduce((sum, player) => sum + player.kills, 0);
  return {
    accounts: list.filter((player) => player.kind === 'account').length,
    wallets: list.filter((player) => player.kind === 'wallet').length,
    hunters: characters.length,
    retired: list.reduce((sum, player) => sum + player.retired.length, 0),
    gold,
    kills,
    mean: list.length ? Math.round(gold / list.length) : 0,
    median: median(golds),
    active: recentCounts(list, now),
    classes: classRows,
    levels,
    creatures,
    realms,
    buckets,
    skills,
    paths,
    activity,
  };
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

// Keep the displayed and sorted character in sync with the search. Gold and kills stay account totals.
function matchHunter(player, query, q) {
  const { classId, creature, band, pathId, realm } = query;
  const scoped = classId || creature || band || pathId || realm;
  if (!q && !scoped) return player;
  const eligible = scoped ? player.roster.filter(c =>
    (!classId || (c.classId || 'unsworn') === classId) &&
    (!creature || c.slain.some(row => row.id === creature)) &&
    (!band || c.band === band) && (!pathId || c.pathId === pathId) && (!realm || c.realm === realm)
  ) : player.roster;
  if (scoped && !eligible.length) return null;
  const named = q ? eligible.filter(c => c.name.toLowerCase().includes(q)) : [];
  if (q && !named.length && ![player.email, player.address, player.walletAddress, player.userId, player.sub, !player.roster.length && player.name]
    .some(value => value && value.toLowerCase().includes(q))) return null;
  const lead = named.find(c => c.name.toLowerCase() === q) || pickLead(named.length ? named : eligible);
  if (!lead) return player;
  const { name, className, classId: id, color, pathName, pathId: path, level, rankLetter, realm: location } = lead;
  return { ...player, name, className, classId: id, color, pathName, pathId: path, level, rankLetter, realm: location,
    matchIndex: player.roster.indexOf(lead) };
}

export function accountAccess(player, now) {
  if (!player.passKnown) return 'unknown';
  if (player.membershipExpiresAt <= now) return player.membershipExpiresAt ? 'expired' : 'inactive';
  if (player.paidKnown && player.paidExpiresAt > now) return 'paid';
  return player.paidKnown ? 'free' : 'active';
}

export function endsSoon(player, now) {
  return player.passKnown && player.membershipExpiresAt > now && player.membershipExpiresAt <= now + 7 * 86400000;
}

function matchesAccount(player, filter, now) {
  if (player.kind !== 'account') return false;
  if (!filter) return true;
  if (filter === 'linked') return !!player.walletAddress;
  if (filter === 'unlinked') return player.walletKnown && !player.walletAddress;
  if (filter === 'soon') return endsSoon(player, now);
  if (filter === 'active') return player.passKnown && player.membershipExpiresAt > now;
  const access = accountAccess(player, now);
  return access === filter || (filter === 'inactive' && access === 'expired');
}

export function filterPlayers(players, query = {}) {
  const q = String(query.query || '').trim().toLowerCase();
  const windowMs = WINDOWS.find((item) => item.id === query.window)?.ms || 0;
  const now = query.now || Date.now();
  const rows = (players || []).filter(player => {
    if (query.tab === 'accounts' && !matchesAccount(player, query.access, now)) return false;
    if (Number.isFinite(query.recordDay)) {
      const stamp = query.dayField === 'created' ? player.createdAt : player.updatedAt;
      if (!(stamp > 0 && stamp <= now) || dayKey(stamp) !== query.recordDay) return false;
    }
    if (windowMs && (!player.updatedAt || player.updatedAt > now || player.updatedAt < now - windowMs)) return false;
    return !query.bucket || goldBucket(player.gold) === query.bucket;
  });
  return rows.map(player => matchHunter(player, query, q)).filter(Boolean);
}

const SORTERS = {
  name: (player) => player.name.toLowerCase(),
  email: (player) => (player.email || player.address || '').toLowerCase(),
  characters: (player) => player.characters,
  class: (player) => player.className.toLowerCase(),
  level: (player) => player.level,
  gold: (player) => player.gold,
  kills: (player) => player.kills,
  updated: (player) => player.updatedAt,
  created: (player) => player.createdAt,
};

export function sortPlayers(players, key, dir) {
  const read = SORTERS[key] || SORTERS.updated;
  const sign = dir === 'asc' ? 1 : -1;
  return [...(players || [])].sort((a, b) => {
    const left = read(a);
    const right = read(b);
    if (left < right) return -1 * sign;
    if (left > right) return 1 * sign;
    return a.name.localeCompare(b.name);
  });
}

export function present(ledger, ui = {}) {
  const players = Array.isArray(ledger?.players) ? ledger.players : [];
  const now = ui.now || ledger?.at || Date.now();
  const filtered = sortPlayers(
    filterPlayers(players, { ...ui, now }),
    ui.sort || 'updated',
    ui.dir || 'desc',
  );
  // Counts on the time buttons respect search and character filters, independent of the selected period.
  const view = derive(filtered, now);
  let periods;
  if (ui.tab === 'ledger') {
    const scoped = Number.isFinite(ui.recordDay) || (ui.window && ui.window !== 'all')
      ? filterPlayers(players, { ...ui, now, window: 'all', recordDay: null }) : filtered;
    periods = { all: scoped.length, ...(scoped === filtered ? view.active : recentCounts(scoped, now)) };
  }
  return {
    now,
    at: ledger?.at || now,
    scanned: ledger?.scanned || { accounts: 0, wallets: 0, players: players.length },
    pulse: derive(players, now),
    view, periods,
    players: filtered,
    total: players.length,
    staff: Array.isArray(ledger?.staff) ? ledger.staff : [],
    selected: filtered.find((player) => player.id === ui.selected) || null,
  };
}

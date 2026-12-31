/**
 * Every piece of game content, sorted into the categories the admin Content tab browses: instances, monsters,
 * weapons, tools, armor, materials, resources, and mounts and pets. Pure data, read from the game's own tables
 * (nothing here is a second copy), so a new monster, den or sword shows up without touching this file.
 *
 * Each entry: { key, cat, id, name, group, sub, level, thumb, desc, facts: [[label, value]], links: [{ title, rows }], text }
 *   key    'cat:id', unique across the whole catalog; links point at keys.
 *   thumb  a spec for the game's renderer (src/ui/catalog.js): { kind, id }.
 *   text   lower-case words the search box matches.
 */
import { DROPS, GEAR, ALL_GEAR_DROPS as GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, SETS, SLOT_LABEL, TIER_LABEL, WEAPON_LABEL, WEAPON_ORDER, dropsOf, isToolGear } from '../data/catalog.js';
import { DEFS } from '../entities/monsters.js';
import { applyStatOverrides, boostedXp, clearStatOverrides } from '../data/statOverrides.js';
import { sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { instanceById, instanceLevel, hintOf, bestiaryTuning } from '../data/instances.js';
import { monsterHitDamage, monsterHp } from '../data/combatStats.js';
import { itemBound, tradeInfo } from '../data/market.js';
import { harmlessPay, killPay } from '../data/skillXp.js';
import { relicSource } from '../data/instanceRelicLoot.js';
import { craftSkillLabel } from '../data/bowyer.js';
import { activityPlace, applySpawnEdits, createMonsters, STATS } from '../../server/content.js';
import { GOODS, GOODS_ORDER, TOOLS } from '../data/gathering.js';
import { ITEMS } from '../data/items.js';
import { gearReqs, reqText } from '../data/gearReq.js';
import { MOUNTS, MOUNT_ORDER } from '../data/mounts.js';
import { ELEMENTALS, ELEMENTAL_ORDER } from '../data/elementals.js';
import { PETS, PET_ORDER } from '../data/pets.js';
import { CLASSES, SKILLS } from '../data/skills.js';
import { RIFT_COOLDOWN_MS, RIFT_MAX_PARTY, RIFT_WAVES } from '../data/rift.js';
import { CAS_DENS } from '../data/casindoraDens.js';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER } from '../data/fishingCharter.js';
import { inDarksycleDen } from '../data/darksycleDen.js';
import { VOLCANO_DEN } from '../data/volcanoDen.js';
import { ICE_DEN } from '../data/iceDen.js';
import { BUDGE_NEST } from '../data/budgeNest.js';
import { VARKARN_DEN } from '../data/varkarnDen.js';
import { MORROW_DEN } from '../data/morrowgauntDen.js';
import { BELLWARDEN_DEN } from '../data/bellwardenDen.js';
import { VELTHRA_DEN } from '../data/velthraDen.js';
import { SKYREND_DEN } from '../data/skyrendDen.js';
import { QUAGMAW_DEN } from '../data/quagmawDen.js';
import { GRIMTHRESH_DEN } from '../data/grimthreshDen.js';
import { SOBEKAR_DEN } from '../data/sobekarDen.js';
import { PIRATE_COVE } from '../data/pirateCove.js';
import { SUNLESS_COURT } from '../data/sunlessCourt.js';
import { DAWN_THRONE, HELL_THRONE } from '../data/throneHalls.js';
import { TIDE_DEN } from '../data/tideDen.js';

export const CATEGORIES = [
  ['instances', 'Instances'],
  ['monsters', 'Monsters'],
  ['weapons', 'Weapons'],
  ['tools', 'Tools'],
  ['armor', 'Armor'],
  ['materials', 'Materials'],
  ['resources', 'Resources'],
  ['mounts', 'Mounts & pets'],
];

/** The boss dens, keyed by the place name World 1 gives them (server/content.js activityPlace). */
const BOSS_DENS = [
  ['volcano', VOLCANO_DEN, 'Noreldin'],
  ['ice', ICE_DEN, 'Noreldin'],
  ['budge', BUDGE_NEST, 'Noreldin'],
  ['varkarn', VARKARN_DEN, 'Noreldin'],
  ['tide', TIDE_DEN, 'Noreldin'],
  ['sobekar', SOBEKAR_DEN, 'Noreldin'],
  ['piratecove', PIRATE_COVE, 'Noreldin'],
  ['sunlesscourt', SUNLESS_COURT, 'Noreldin'],
  ['dawnthrone', DAWN_THRONE, 'Noreldin'],
  ['hellthrone', HELL_THRONE, 'Noreldin'],
  ['darksycle', { name: 'The Darksycle Den', banner: ['Southford', 'The Darksycle Den'] }, 'Noreldin'],
  ['morrow', MORROW_DEN, 'Casindora'],
  ['bellwarden', BELLWARDEN_DEN, 'Casindora'],
  ['velthra', VELTHRA_DEN, 'Casindora'],
  ['skyrend', SKYREND_DEN, 'Casindora'],
  ['quagmaw', QUAGMAW_DEN, 'Casindora'],
  ['grimthresh', GRIMTHRESH_DEN, 'Casindora'],
];

const ARMOR_SLOT_ORDER = ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'book', 'quiver', 'neck', 'ring', 'cape', 'mount'];
const GOODS_GROUPS = [
  ['ore', 'Ores'], ['bar', 'Bars'], ['plate', 'Metal plates'], ['log', 'Logs'], ['fish', 'Fish'], ['arrow', 'Arrows'], ['part', 'Fletching parts'], ['textile', 'Wool, cloth and fur'], ['leather', 'Leather'],
  ['potion', 'Potions'], ['essence', 'Essences'], ['bones', 'Bones'],
];
const STARTER_TOOLS = new Set(['pick', 'axe', 'torch', 'stone']);
const STARTER_POTIONS = new Set(['potion', 'manapotion']);

const pct = (chance) => {
  const n = Number(chance) * 100;
  if (!Number.isFinite(n)) return '';
  if (n === 0) return '0% (disabled)';
  return n < 0.0001 ? '<0.0001%' : `${Number(n.toFixed(4))}%`;
};
const gearChance = drop => [pct(drop.chance), drop.instance && relicSource(drop)].filter(Boolean).join(' · ');
const qtyText = (qty) => (Array.isArray(qty) ? (qty[0] === qty[1] ? `×${qty[0]}` : `×${qty[0]}–${qty[1]}`) : '');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const words = (...parts) => parts.flat().filter((p) => p != null && p !== '').join(' ').toLowerCase();

let built = null;

/** The whole catalog, built once: { items, byKey, counts, groups } where groups[cat] is the group names in order. */
export function contentCatalog() {
  if (!built) built = build();
  return built;
}

// Admin editors need pristine defaults. Take a synchronous, value-only snapshot using the
// same reversible changes as the game. Never yield to rendering or another editor in this block.
export function savedCatalog(data) {
  const doc = sanitizeStatOverrides(data);
  try {
    applyStatOverrides(doc, { defs: DEFS, stats: STATS });
    return build(doc);
  } finally {
    clearStatOverrides();
  }
}

function build(doc) {
  const monsterName = new Map(MONSTERS.map((m) => [m.id, m.name]));
  for (const [id, d] of Object.entries(DEFS)) if (!monsterName.has(id)) monsterName.set(id, d.name || id);
  const nameOf = (id) => monsterName.get(id) || id;

  // Where every World 1 monster stands at boot, bucketed by place: overworld zones, dens, Casindora instances.
  const spawns = applySpawnEdits(createMonsters(), doc?.spawns);
  const placeOf = (m) => {
    const p = activityPlace(m);
    if (p === 'cave' && inDarksycleDen(m.x, m.z)) return 'darksycle';
    return p;
  };
  const posts = new Map();
  const roster = new Map(); // place -> Map(type -> count)
  const spawnCount = new Map(); // type -> count
  for (const m of spawns) {
    const p = placeOf(m);
    if (!roster.has(p)) {
      roster.set(p, new Map());
      posts.set(p, new Map());
    }
    const levels = posts.get(p).get(m.type) || new Map();
    levels.set(m.level, (levels.get(m.level) || 0) + 1);
    posts.get(p).set(m.type, levels);
    const r = roster.get(p);
    r.set(m.type, (r.get(m.type) || 0) + 1);
    spawnCount.set(m.type, (spawnCount.get(m.type) || 0) + 1);
  }
  const levelOf = (id) => bestiaryTuning(id)?.level ?? STATS[id]?.level ?? MONSTERS.find((m) => m.id === id)?.level ?? null;

  const items = [];
  const add = (entry) => {
    const kind = { weapons: 'gear', tools: 'gear', armor: 'gear', materials: 'material', resources: 'good' }[entry.cat];
    if (kind && tradeInfo(kind, entry.id)) entry.facts.push(['Trade', itemBound(kind, entry.id) ? 'Bound' : 'Tradeable']);
    entry.key = `${entry.cat}:${entry.id}`;
    entry.facts = (entry.facts || []).filter(([, v]) => v != null && v !== '');
    entry.links = (entry.links || []).filter((l) => l.rows.length);
    entry.text = words(entry.name, entry.id, entry.group, entry.sub, entry.desc, entry.facts.map(([, v]) => String(v)));
    items.push(entry);
    return entry;
  };
  const monsterRow = (id, note) => ({ key: `monsters:${id}`, name: nameOf(id), note, thumb: { kind: 'monster', id } });
  const rosterRows = (r, place) => {
    return [...r].flatMap(([id, count]) => {
      // Rift waves have counts but no permanent posts. Use their catalog level.
      const levels = posts.get(place)?.get(id);
      if (!levels) return [{ id, level: levelOf(id), n: count }];
      return [...levels].map(([level, n]) => ({ id, level, n }));
    }).sort((a, b) => b.level - a.level)
      .map(({ id, level, n }) => monsterRow(id, `×${n}${level != null ? ` · Lv ${level}` : ''}`));
  };
  const rosterText = (r) => [...r.entries()].map(([id, n]) => `${n} ${nameOf(id)}`).join(', ');

  /* ------------------------------- instances ------------------------------- */
  const bossOf = new Map(); // monster id -> instance key, for the monsters' "Boss of" link
  const instanceOf = new Map(); // monster id -> [instance key]
  const noteInstance = (r, key) => {
    for (const id of r.keys()) {
      if (!instanceOf.has(id)) instanceOf.set(id, []);
      instanceOf.get(id).push(key);
    }
  };
  for (const [place, den, land] of BOSS_DENS) {
    const r = roster.get(place) || new Map();
    const boss = instanceById(place)?.boss;
    const top = instanceById(place) ? instanceLevel(instanceById(place)) : den.level;
    const bossMon = MONSTERS.find((m) => m.id === boss);
    const e = add({
      cat: 'instances', id: place, name: den.name, group: 'Boss dens', thumb: boss ? { kind: 'monster', id: boss } : null,
      level: top ?? null,
      note: top != null ? `Lv ${top}` : '',
      sub: `${land} · ${den.banner?.[0] || ''}`,
      desc: bossMon?.habitat ? `Way in: ${bossMon.habitat.replace(/\.$/, '')}.` : '',
      facts: [['Continent', land], ['Area', den.banner?.[0]], ['Level', top], ['Boss', boss ? nameOf(boss) : ''], ['Monsters', rosterText(r)]],
      links: [{ title: 'Monsters inside', rows: rosterRows(r, place) }],
    });
    if (boss) bossOf.set(boss, e.key);
    noteInstance(r, e.key);
  }
  for (const [name, den] of Object.entries(CAS_DENS)) {
    const place = `cas:${name}`;
    const r = roster.get(place) || new Map();
    const instance = instanceById(name);
    const lead = instance?.boss;
    const top = instance ? instanceLevel(instance) : den.level;
    const e = add({
      cat: 'instances', id: place, name: den.name, group: `${den.land || 'Casindora'} instances`, thumb: lead ? { kind: 'monster', id: lead } : null,
      level: top ?? null,
      note: top != null ? `Lv ${top}` : '',
      sub: `${den.land || 'Casindora'} · ${den.banner?.[0] || ''}`,
      desc: [den.enterNote, hintOf(instance, den.hint)].filter(Boolean).join(' '),
      facts: [['Continent', den.land || 'Casindora'], ['Area', den.banner?.[0]], ['Level', top], ['Boss', lead ? nameOf(lead) : ''], ['Monsters', rosterText(r)]],
      links: [{ title: 'Monsters inside', rows: rosterRows(r, place) }],
    });
    noteInstance(r, e.key);
  }
  {
    const r = new Map();
    for (const wave of RIFT_WAVES) for (const [id, n] of wave.spawn) r.set(id, (r.get(id) || 0) + n);
    const champion = RIFT_WAVES[RIFT_WAVES.length - 1]?.spawn?.[0]?.[0];
    const e = add({
      cat: 'instances', id: 'rift', name: 'The Gate Rift', group: 'Gate Rift', thumb: champion ? { kind: 'monster', id: champion } : null,
      note: plural(RIFT_WAVES.length, 'wave'),
      sub: `Party of up to ${RIFT_MAX_PARTY} · ${plural(RIFT_WAVES.length, 'wave')}`,
      desc: 'A tear behind the Monster Gate. A party fights wave after wave, then opens the rift chest. Monsters grow with the size of the party.',
      facts: [['Party', `1–${RIFT_MAX_PARTY} hunters`], ['Waves', RIFT_WAVES.map((w) => `${w.id}. ${w.title}: ${w.spawn.map(([id, n]) => `${n} ${nameOf(id)}`).join(', ')}`).join(' · ')], ['Cooldown', `${Math.round(RIFT_COOLDOWN_MS / 60000)} min`]],
      links: [{ title: 'Monsters in the waves', rows: rosterRows(r) }],
    });
    noteInstance(r, e.key);
  }
  {
    const catches = [...new Set(CHARTER_FISH_SPOTS.flatMap((s) => s.catches || []))].filter((id) => GOODS[id]);
    add({
      cat: 'instances', id: 'charter', name: FISHING_CHARTER.name, group: 'Activities', thumb: catches[0] ? { kind: 'good', id: catches[0] } : null,
      note: `${FISHING_CHARTER.fare} gold`,
      sub: `Boat from ${FISHING_CHARTER.village} · ${FISHING_CHARTER.fare} gold`,
      desc: `A fishing charter. The captain at ${FISHING_CHARTER.village} sails hunters out to deep water for sea turtles and giant squid, which no shore spot gives.`,
      facts: [['Leaves from', FISHING_CHARTER.village], ['Fare', `${FISHING_CHARTER.fare} gold`], ['Crossing', `${FISHING_CHARTER.crossingSeconds} s`], ['Spots', CHARTER_FISH_SPOTS.length]],
      links: [{ title: 'Catches', rows: catches.map((id) => ({ key: `resources:${id}`, name: GOODS[id].name, thumb: { kind: 'good', id } })) }],
    });
  }

  /* -------------------------------- monsters -------------------------------- */
  const gearDroppers = new Map(); // gear id -> [{ monster, note }]
  for (const [mid, list] of Object.entries(GEAR_DROPS)) {
    for (const d of list) {
      if (!gearDroppers.has(d.id)) gearDroppers.set(d.id, []);
      gearDroppers.get(d.id).push({ monster: mid, note: gearChance(d) });
    }
  }
  const matDroppers = new Map(); // material id -> [{ monster, chance, qty }]
  for (const [mid, list] of Object.entries(DROPS)) {
    for (const d of list) {
      if (!matDroppers.has(d.id)) matDroppers.set(d.id, []);
      matDroppers.get(d.id).push({ monster: mid, chance: d.chance, qty: d.qty });
    }
  }
  const gearById = new Map(GEAR.map((g) => [g.id, g]));
  const partRow = (id, note) => {
    if (MATERIALS[id]) return { key: `materials:${id}`, name: MATERIALS[id].name, note, thumb: { kind: 'material', id } };
    if (GOODS[id]) return { key: `resources:${id}`, name: GOODS[id].name, note, thumb: { kind: 'good', id } };
    return { key: '', name: id, note, thumb: null };
  };
  const gearRow = (id, note) => {
    const g = gearById.get(id);
    if (!g) return { key: '', name: id, note, thumb: null };
    return { key: `${gearCat(g)}:${id}`, name: g.name, note, thumb: gearThumb(g) };
  };
  const monsterIds = [...MONSTERS.map((m) => m.id), ...Object.keys(DEFS).filter((id) => !MONSTERS.some((m) => m.id === id))];
  for (const id of monsterIds) {
    const m = MONSTERS.find((x) => x.id === id) || { id, name: nameOf(id) };
    const d = DEFS[id] || {};
    const stats = STATS[id] || d;
    const tuning = bestiaryTuning(id);
    const level = levelOf(id);
    const pay = killPay(level, tuning);
    const hp = stats.hp == null ? null : monsterHp(tuning?.hp ?? stats.hp);
    const hit = stats.dmg == null ? null : monsterHitDamage(tuning?.dmg ?? stats.dmg, level);
    const inside = instanceOf.get(id) || [];
    const insideSpawns = inside.reduce((n, key) => n + (roster.get(key.slice('instances:'.length))?.get(id) || 0), 0);
    const total = spawnCount.get(id) || 0;
    const group = bossOf.has(id) ? 'Den bosses' : total && insideSpawns * 2 > total ? 'Den & instance monsters' : 'Overworld';
    const gold = Array.isArray(d.gold) ? (d.gold[0] === d.gold[1] ? `${d.gold[0]}` : `${d.gold[0]}–${d.gold[1]}`) : '';
    add({
      cat: 'monsters', id, name: m.name, group, thumb: { kind: 'monster', id }, level,
      sub: [level != null ? `Lv ${level}` : '', m.style, m.temper].filter(Boolean).join(' · '),
      desc: [m.desc, m.lore].filter(Boolean).join('\n\n'),
      facts: [['Level', level], ['Health', hp], ['Hit before defense', hit], ['Base damage', tuning ? Math.round(tuning.dmg * 10) / 10 : stats.dmg],
        ['Speed', stats.speed || 2.8], ['Respawn timer', `${Math.max(5, stats.respawn || 30)} s`],
        ['World 1 gold', stats.passive ? harmlessPay(id).gold.join('–') : pay.gold],
        ['World 1 kill XP', Math.round(boostedXp(stats.passive ? harmlessPay(id).xp : pay.xp))],
        ['Solo gold', id === 'orcscout' ? gold + ' (72%)' : gold], ['Temper', m.temper], ['Style', m.style], ['Habitat', m.habitat], ['Spawn points', total]],
      links: [
        { title: 'Drops', rows: dropsOf(id).map((x) => partRow(x.id, [pct(x.chance), qtyText(x.qty)].filter(Boolean).join(' '))) },
        { title: 'Rare gear drops', rows: (GEAR_DROPS[id] || []).map((x) => gearRow(x.id, gearChance(x))) },
        { title: 'Found in', rows: inside.map((key) => { const e = items.find((x) => x.key === key); return { key, name: e?.name || key, note: '', thumb: e?.thumb || null }; }) },
      ],
    });
  }

  /* ------------------------------ weapons, tools ----------------------------- */
  const setName = new Map(SETS.map((s) => [s.id, s.name]));
  const setOf = new Map(SETS.map((s) => [s.id, s]));
  function gearFacts(g) {
    const facts = [];
    const reqs = reqText(g, gearReqs(g));
    if (g.type === 'weapon') {
      facts.push(['Type', WEAPON_LABEL[g.wtype] || g.wtype]);
      if (g.item) {
        facts.push(['Damage', g.item.dmg], ['Reach', g.item.reach], ['Swing', g.item.dur != null ? `${g.item.dur} s` : ''], ['Stamina', g.item.stam]);
      }
    } else {
      facts.push(['Slot', SLOT_LABEL[g.slot] || g.slot]);
      if (g.set) facts.push(['Set', setName.get(g.set) || g.set], ['Tier', TIER_LABEL[setOf.get(g.set)?.tier] || '']);
      facts.push(['Defense', g.def]);
    }
    const bonus = Object.entries(g.bonus || {}).filter(([, v]) => Number(v)).map(([k, v]) => `+${v} ${k}`).join(', ');
    facts.push(['Bonus', bonus], ['Requires', reqs || 'Nothing']);
    const forged = !g.found && Object.keys(g.recipe || {}).length > 0;
    if (forged) facts.push([craftSkillLabel(g), g.reqSmith || 1]);
    const droppers = gearDroppers.get(g.id) || [];
    facts.push(['Source', g.starter ? 'Starter gear' : forged ? 'Forged' : droppers.length ? 'Monster drop' : g.found ? 'Found' : '']);
    return facts;
  }
  function gearLinks(g) {
    const forged = !g.found && Object.keys(g.recipe || {}).length > 0;
    return [
      { title: 'Recipe', rows: forged ? Object.entries(g.recipe).map(([id, n]) => partRow(id, `×${n}`)) : [] },
      { title: 'Dropped by', rows: (gearDroppers.get(g.id) || []).map((x) => monsterRow(x.monster, x.note)) },
      { title: 'Made from', rows: g.monster && DEFS[g.monster] && !(gearDroppers.get(g.id) || []).some((x) => x.monster === g.monster) ? [monsterRow(g.monster, 'parts')] : [] },
    ];
  }
  for (const g of GEAR) {
    if (String(g.id).startsWith('__')) continue;
    const cat = gearCat(g);
    const isWeapon = g.type === 'weapon';
    const group = cat === 'tools'
      ? (g.wtype === 'pickaxe' ? 'Pickaxes' : 'Hatchets')
      : isWeapon ? (WEAPON_LABEL[g.wtype] || g.wtype || 'Other') : (SLOT_LABEL[g.slot] || g.slot || 'Other');
    const top = isWeapon ? (g.item?.dmg != null ? `${g.item.dmg} dmg` : '') : (g.def != null ? `${g.def} def` : '');
    add({
      cat, id: g.id, name: g.name, group, thumb: gearThumb(g),
      level: gearReqs(g).reduce((n, r) => Math.max(n, r.level), 0) || null,
      sub: [group, top, g.set && !isWeapon ? setName.get(g.set) : ''].filter(Boolean).join(' · '),
      desc: g.desc || '',
      facts: gearFacts(g),
      links: gearLinks(g),
      set: g.set || '',
    });
  }
  for (const it of ITEMS) {
    if (it.kind === 'none') continue;
    const cat = STARTER_TOOLS.has(it.id) ? 'tools' : STARTER_POTIONS.has(it.id) ? 'resources' : 'weapons';
    const group = cat === 'tools' ? 'Starter tools' : cat === 'resources' ? 'Potions' : 'Starter weapons';
    add({
      cat, id: `item_${it.id}`, name: it.name, group, thumb: it.held ? { kind: 'held', id: it.held } : null,
      sub: [group, it.dmg != null ? `${it.dmg} dmg` : '', it.count ? `stack of ${it.count}` : ''].filter(Boolean).join(' · '),
      desc: it.desc || '',
      facts: [['Kind', it.kind], ['Damage', it.dmg], ['Reach', it.reach], ['Heals', it.heal != null ? `${it.heal}%` : ''], ['Spirit', it.mana], ['Starts with', it.count]],
    });
  }
  const kit = [...TOOLS.filter((t) => t.id !== 'pickaxe'), { id: 'knife', held: 'knife', name: 'Carving knife', desc: 'Shaves logs into arrow shafts at the Fletching menu. Earned from Dalla at the Oakhollow market.' }];
  for (const t of kit) {
    add({ cat: 'tools', id: t.id, name: t.name, group: 'Fishing & kit tools', thumb: { kind: 'held', id: t.held }, sub: 'Kit tool · stays in the bag', desc: t.desc || '', facts: [['Kind', 'Kit tool']] });
  }

  /* -------------------------------- materials -------------------------------- */
  for (const id of MATERIAL_ORDER) {
    const mat = MATERIALS[id];
    if (!mat) continue;
    const droppers = matDroppers.get(id) || [];
    const first = droppers[0]?.monster;
    const usedIn = GEAR.filter((g) => !g.found && g.recipe && g.recipe[id]);
    add({
      cat: 'materials', id, name: mat.name, group: first ? nameOf(first) : 'Other', thumb: { kind: 'material', id },
      sub: [first ? `From ${nameOf(first)}` : '', usedIn.length ? `in ${plural(usedIn.length, 'recipe')}` : ''].filter(Boolean).join(' · '),
      desc: mat.desc || '',
      facts: [['Dropped by', droppers.map((x) => nameOf(x.monster)).join(', ')], ['Used in', usedIn.length ? plural(usedIn.length, 'recipe') : 'No recipe']],
      links: [
        { title: 'Dropped by', rows: droppers.map((x) => monsterRow(x.monster, [pct(x.chance), qtyText(x.qty)].filter(Boolean).join(' '))) },
        { title: 'Used in', rows: usedIn.map((g) => gearRow(g.id, `×${g.recipe[id]}`)) },
      ],
    });
  }

  /* -------------------------------- resources -------------------------------- */
  const goodsGroup = new Map(GOODS_GROUPS);
  for (const id of GOODS_ORDER) {
    const good = GOODS[id];
    if (!good || String(id).startsWith('__')) continue;
    const group = goodsGroup.get(good.kind) || 'Other';
    const usedIn = GEAR.filter((g) => !g.found && g.recipe && g.recipe[id]);
    add({
      cat: 'resources', id, name: good.name, group, thumb: { kind: 'good', id },
      sub: [group, good.price != null ? `${good.price} gold` : '', good.heal ? `heals ${good.heal}%` : ''].filter(Boolean).join(' · '),
      desc: good.desc || '',
      facts: [['Kind', good.kind], ['Price', good.price != null ? `${good.price} gold` : ''], ['Heals', good.heal ? `${good.heal}%` : ''], ['Used in', usedIn.length ? plural(usedIn.length, 'recipe') : '']],
      links: [{ title: 'Used in', rows: usedIn.map((g) => gearRow(g.id, `×${g.recipe[id]}`)) }],
    });
  }

  /* ------------------------------ mounts and pets ----------------------------- */
  for (const id of MOUNT_ORDER) {
    const m = MOUNTS[id];
    const gold = m.gold == null ? '' : Number(m.gold).toLocaleString('en-US');
    const price = m.usd == null ? '' : `$${m.usd}${m.token ? ' in ' + m.token : ''}`;
    add({
      cat: 'mounts', id, name: m.name, group: 'Mounts', thumb: { kind: 'mount', id }, level: m.level ?? null,
      sub: m.drop || `Riding ${m.level} · ${gold ? gold + ' gold' : price}`,
      desc: m.blurb || '',
      facts: [['Gear piece', `${id}mount (Mount slot)`], ['Riding level', m.level], ['Speed', m.speed], m.drop ? ['Drop', m.drop] : ['Gold', gold], ['Crypto price', price], ['Total supply', m.supply]],
    });
  }
  for (const id of PET_ORDER) {
    const p = PETS[id];
    add({
      cat: 'mounts', id: `pet_${id}`, name: p.name, group: 'Ranger pets', thumb: { kind: 'pet', id }, level: p.level ?? null,
      sub: `Ranger pet · level ${p.level}${p.gold ? ` · ${p.gold} gold` : ''}`,
      desc: p.blurb || '',
      facts: [['Level', p.level], ['Gold', p.gold || 'Free'], ['Bite', p.bite], ['Bite interval', `${p.biteGap} s`], ['Speed', p.speed], ['Toughness', p.tough], ['Skill', p.pounce?.name]],
    });
  }
  const summon = SKILLS.summonelemental;
  for (const id of ELEMENTAL_ORDER) {
    const e = ELEMENTALS[id];
    const tree = CLASSES.mage.paths.find((q) => q.id === e.path).name;
    add({
      cat: 'mounts', id: `elemental_${id}`, name: e.name, group: 'Mage elementals', thumb: { kind: 'elemental', id }, level: summon.level,
      sub: `Mage elemental · ${tree} tree`,
      desc: e.blurb,
      facts: [['Talent tree', tree], ['Called by', `${summon.name} (level ${summon.level}, ${summon.dur} s)`], ['Attack', `${e.basic.name}: ${e.basic.desc}`], ...e.skills.map((a) => [a.name, `${a.desc} Every ${a.cd} s.`])],
    });
  }

  const byKey = new Map(items.map((e) => [e.key, e]));
  const counts = Object.fromEntries(CATEGORIES.map(([c]) => [c, items.filter((e) => e.cat === c).length]));
  const groups = {};
  for (const [c] of CATEGORIES) {
    const seen = [...new Set(items.filter((e) => e.cat === c).map((e) => e.group))];
    groups[c] = sortGroups(c, seen);
  }
  return { items, byKey, counts, groups };
}

function gearCat(g) {
  if (g.type === 'weapon') return isToolGear(g) ? 'tools' : 'weapons';
  return 'armor';
}

function gearThumb(g) {
  return { kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id };
}

function sortGroups(cat, names) {
  const order = cat === 'weapons' ? ['Starter weapons', ...WEAPON_ORDER.map((w) => WEAPON_LABEL[w])]
    : cat === 'armor' ? ARMOR_SLOT_ORDER.map((s) => SLOT_LABEL[s])
      : cat === 'tools' ? ['Starter tools', 'Pickaxes', 'Hatchets', 'Fishing & kit tools']
        : cat === 'resources' ? GOODS_GROUPS.map(([, label]) => label)
          : cat === 'instances' ? ['Boss dens', 'Noreldin instances', 'Casindora instances', 'Gate Rift', 'Activities']
            : cat === 'monsters' ? ['Den bosses', 'Den & instance monsters', 'Overworld']
              : cat === 'mounts' ? ['Mounts', 'Ranger pets', 'Mage elementals'] : [];
  const rank = (n) => {
    const i = order.indexOf(n);
    return i < 0 ? order.length : i;
  };
  return [...names].sort((a, b) => rank(a) - rank(b) || (cat === 'materials' ? 0 : a.localeCompare(b)));
}

/** True when every word of the search is somewhere in the entry. */
export function matchesSearch(entry, q) {
  const terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return terms.every((t) => entry.text.includes(t));
}

/**
 * The entries a view shows: one category ('all' for every one), optionally one group, filtered by a search and
 * sorted. sort: '' (game order), 'name', 'level'.
 */
export function filterContent(catalog, { cat = 'monsters', group = '', q = '', sort = '' } = {}) {
  let list = catalog.items.filter((e) => (cat === 'all' || e.cat === cat) && (cat === 'all' || !group || e.group === group) && matchesSearch(e, q));
  if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'level') list = [...list].sort((a, b) => (b.level ?? -1) - (a.level ?? -1) || a.name.localeCompare(b.name));
  return list;
}

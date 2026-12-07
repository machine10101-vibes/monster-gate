/**
 * Everything the balance sheet should be able to say about a monster, a drop, and a piece of gear,
 * plus the holes: a creature with no parts, a part no recipe uses, a recipe part nothing drops,
 * a whole-gear drop that is not a real piece, a combat creature missing from the catalog.
 * Pure data. The sheet draws it; it does not change the game.
 */
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS, SETS, SLOT_LABEL, WEAPON_LABEL, gearById, monsterById, setById } from '../data/catalog.js';
import { GOODS } from '../data/gathering.js';

/** Not a creature. Forge and class kits use these as the gear's "monster". */
const NOT_CREATURES = new Set(['smith', 'warrior', 'paladin', 'ranger', 'mage', 'starter', 'legend']);

/** Rings, necklaces, capes, and spell books. Worn with armor, not part of a plate set. */
export const TRINKET_SLOTS = new Set(['ring', 'neck', 'cape', 'book']);

/** Which balance tab a piece belongs on: weapon, armor, or trinket. */
export function gearGroup(piece) {
  if (piece?.type === 'weapon') return 'weapon';
  if (TRINKET_SLOTS.has(piece?.slot)) return 'trinket';
  return 'armor';
}

/** Level band for the monster and drop tabs: 1 (1–10), 11 (11–40), 41 (41–120), 121 (121+). */
export function levelBand(level) {
  const n = Number(level) || 0;
  if (n <= 10) return '1';
  if (n <= 40) return '11';
  if (n <= 120) return '41';
  return '121';
}

/**
 * Drops that exist in code but not on the editable gear-drop table.
 * The balance sheet still has to show them.
 */
const SPECIAL_GEAR = {
  orcblade: 'Orc scouts drop the Orc Scout Blade once, at 40%, until the hunter already has it. That roll is not on the editable gear-drop table.',
};

const nameOf = (id) => MATERIALS[id]?.name || GOODS[id]?.name || id;
const knownPart = (id) => !!(MATERIALS[id] || GOODS[id]);

function qtyText(qty) {
  if (!Array.isArray(qty) || qty.length < 2) return '';
  return qty[0] === qty[1] ? String(qty[0]) : `${qty[0]}–${qty[1]}`;
}

/** Average number of this part a kill is expected to leave. */
function expectedCount(drop) {
  const qty = drop.qty;
  if (!Array.isArray(qty) || qty.length < 2 || drop.chance == null) return null;
  return drop.chance * (Number(qty[0]) + Number(qty[1])) / 2;
}

function median(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Who drops each part, and which pieces consume it. */
function indexes() {
  const droppedBy = new Map();
  for (const [type, list] of Object.entries(DROPS)) {
    for (const d of list) {
      if (!droppedBy.has(d.id)) droppedBy.set(d.id, []);
      droppedBy.get(d.id).push({ type, name: monsterById(type)?.name || type, chance: d.chance, qty: d.qty, rate: d.rate || '' });
    }
  }
  const usedBy = new Map();
  for (const g of GEAR) {
    for (const [id, qty] of Object.entries(g.recipe || {})) {
      if (!usedBy.has(id)) usedBy.set(id, []);
      usedBy.get(id).push({ id: g.id, name: g.name, qty });
    }
  }
  const gearDropOf = new Map();
  for (const [type, list] of Object.entries(GEAR_DROPS)) {
    for (const d of list) {
      if (!gearDropOf.has(d.id)) gearDropOf.set(d.id, []);
      gearDropOf.get(d.id).push({ type, name: monsterById(type)?.name || type, chance: d.chance });
    }
  }
  return { droppedBy, usedBy, gearDropOf };
}

function partNote(id, droppedBy, usedBy) {
  const drops = droppedBy.get(id) || [];
  const uses = usedBy.get(id) || [];
  const bits = [];
  if (!drops.length) bits.push('nothing drops this');
  else bits.push(`dropped by ${drops.map((d) => d.name).join(', ')}`);
  if (!uses.length) bits.push('no recipe uses it');
  else bits.push(`used in ${uses.map((u) => `${u.name} ×${u.qty}`).join(', ')}`);
  return bits.join(' · ');
}

/**
 * @param {Record<string, { name?: string, hp?: number, dmg?: number, speed?: number, aggro?: number, radius?: number, gold?: number[] }>} [defs]
 * Combat definitions. Omit them and the audit still covers the catalog.
 */
export function describeBalance(defs = {}) {
  const { droppedBy, usedBy, gearDropOf } = indexes();
  const catalogIds = new Set(MONSTERS.map((m) => m.id));
  const gaps = [];
  const push = (section, id, text) => gaps.push({ section, id, text });

  const monsters = {};
  for (const m of MONSTERS) {
    const d = defs[m.id];
    const parts = DROPS[m.id] || [];
    const whole = GEAR_DROPS[m.id] || [];
    const made = GEAR.filter((g) => g.monster === m.id);
    const rowGaps = [];
    if (defs && Object.keys(defs).length && !d) {
      rowGaps.push('In the hunter catalog, but it has no combat stats.');
    }
    if (!parts.length && !whole.length) {
      rowGaps.push('No unique parts and no whole-gear drops. A kill still leaves bones.');
    }
    if (!m.habitat) rowGaps.push('No habitat.');
    if (m.level == null) rowGaps.push('No level.');
    for (const part of parts) {
      if (!knownPart(part.id)) rowGaps.push(`Drops “${part.id}”, which is not a material or a gathered good.`);
    }
    for (const drop of whole) {
      if (!gearById(drop.id)) rowGaps.push(`Gear drop “${drop.id}” is not a piece of gear.`);
    }
    const lines = [];
    lines.push([m.temper, m.style].filter(Boolean).join(' · ') || 'No temper or style.');
    if (m.habitat) lines.push(m.habitat);
    if (m.desc) lines.push(m.desc);
    if (m.lore) lines.push(m.lore);
    if (d) {
      const [lo, hi] = d.gold || [0, 0];
      lines.push(`Built-in combat: ${d.hp} health, ${d.dmg} damage, speed ${d.speed}, aggro ${d.aggro}, gold ${lo}–${hi}, radius ${d.radius}.`);
    }
    if (parts.length) {
      lines.push(`Parts: ${parts.map((p) => `${nameOf(p.id)} ${Math.round(p.chance * 1000) / 10}% ×${qtyText(p.qty) || '?'}${p.rate ? ` (${p.rate})` : ''}`).join('; ')}.`);
    } else {
      lines.push('Parts: none.');
    }
    if (whole.length) {
      lines.push(`Whole gear: ${whole.map((g) => `${gearById(g.id)?.name || g.id} ${Math.round(g.chance * 1000) / 10}%`).join('; ')}.`);
    } else {
      lines.push('Whole gear: none.');
    }
    if (made.length) lines.push(`Gear attributed to it: ${made.map((g) => g.name).join(', ')}.`);
    else lines.push('Gear attributed to it: none.');
    for (const g of made) {
      if (SPECIAL_GEAR[g.id]) lines.push(SPECIAL_GEAR[g.id]);
    }
    const [goldLo, goldHi] = d?.gold || [];
    const scan = [
      d ? `${d.hp} hp` : '',
      d ? `${d.dmg} dmg` : '',
      d && goldLo != null ? `${goldLo}–${goldHi} gold` : '',
      `${parts.length} part${parts.length === 1 ? '' : 's'}`,
    ].filter(Boolean).join(' · ');
    const links = [{ section: 'drops', id: m.id, label: 'Drop table' }];
    for (const g of made) links.push({ section: 'gear', id: g.id, label: g.name });
    for (const text of rowGaps) push('monsters', m.id, `${m.name}: ${text}`);
    monsters[m.id] = { lines, gaps: rowGaps, parts, whole, made: made.map((g) => g.id), scan, links };
  }

  for (const [id, d] of Object.entries(defs)) {
    if (catalogIds.has(id)) continue;
    const text = 'Has combat stats, but it is missing from the hunter catalog.';
    push('monsters', id, `${d.name || id}: ${text}`);
    monsters[id] = {
      lines: [`Built-in combat: ${d.hp} health, ${d.dmg} damage, speed ${d.speed}, aggro ${d.aggro}.`, text],
      gaps: [text],
      parts: [],
      whole: [],
      made: [],
      scan: `${d.hp} hp · ${d.dmg} dmg`,
      links: [],
    };
  }

  // Health against creatures of a similar level, so a boss that is merely high level is not called out
  // and one that is far tougher than its neighbors is.
  const ranked = MONSTERS.filter((m) => defs[m.id] && m.level != null).map((m) => ({
    id: m.id, name: m.name, level: m.level, hp: defs[m.id].hp, dmg: defs[m.id].dmg,
  }));
  for (const row of ranked) {
    let peers = ranked.filter((p) => p.id !== row.id && p.level >= row.level * 0.6 && p.level <= row.level * 1.6);
    if (peers.length < 3) {
      peers = ranked.filter((p) => p.id !== row.id)
        .sort((a, b) => Math.abs(a.level - row.level) - Math.abs(b.level - row.level) || a.level - b.level)
        .slice(0, 5);
    }
    if (peers.length < 3 || !median(peers.map((p) => p.hp))) continue;
    const ratio = row.hp / median(peers.map((p) => p.hp));
    const lo = Math.min(...peers.map((p) => p.level));
    const hi = Math.max(...peers.map((p) => p.level));
    const line = `Health is ${Math.round(ratio * 10) / 10}× the median of ${peers.length} creatures from level ${lo} to ${hi}.`;
    monsters[row.id].lines.push(line);
    if (row.dmg > 0 && (ratio >= 2.5 || ratio <= 0.4)) {
      monsters[row.id].gaps.push(line);
      push('monsters', row.id, `${row.name}: ${line}`);
    }
  }

  const gear = {};
  for (const g of GEAR) {
    const rowGaps = [];
    const recipe = Object.entries(g.recipe || {});
    const set = g.set ? setById(g.set) : null;
    const drops = gearDropOf.get(g.id) || [];
    const lines = [];
    if (g.desc) lines.push(g.desc);
    const kind = g.type === 'weapon'
      ? (WEAPON_LABEL[g.wtype] || g.wtype || 'Weapon')
      : (SLOT_LABEL[g.slot] || g.slot || 'Armor');
    lines.push(kind + (set ? ` · set ${set.name}` : '') + (g.found ? ' · found, not forged' : ''));
    if (set?.bonus) lines.push(set.bonus);
    if (g.stats?.length) lines.push(g.stats.map(([k, v]) => `${k} ${v}`).join(' · '));
    if (recipe.length) {
      lines.push(`Recipe: ${recipe.map(([id, qty]) => `${nameOf(id)} ×${qty} (${partNote(id, droppedBy, usedBy)})`).join('; ')}.`);
      for (const [id] of recipe) {
        if (!knownPart(id)) rowGaps.push(`Recipe asks for “${id}”, which is not a material or a gathered good.`);
        else if (!droppedBy.has(id) && !GOODS[id]) rowGaps.push(`Recipe asks for ${nameOf(id)}, and nothing drops it.`);
      }
    } else if (!g.found) {
      rowGaps.push('No recipe, and it is not marked as a found piece.');
    }
    if (drops.length) {
      lines.push(`Drops whole from ${drops.map((d) => `${d.name} at ${Math.round(d.chance * 1000) / 10}%`).join('; ')}.`);
    } else if (SPECIAL_GEAR[g.id]) {
      lines.push(SPECIAL_GEAR[g.id]);
    } else if (g.found && g.monster && !NOT_CREATURES.has(g.monster) && monsterById(g.monster) && !recipe.length) {
      rowGaps.push(`Marked as a drop from ${monsterById(g.monster).name}, but it is not on that creature's gear-drop table.`);
    }
    if (g.monster && !NOT_CREATURES.has(g.monster) && !monsterById(g.monster)) {
      rowGaps.push(`Attributed to “${g.monster}”, which is not a catalog monster.`);
    }
    const links = [];
    const source = g.monster && monsterById(g.monster);
    if (source) links.push({ section: 'monsters', id: source.id, label: source.name });
    if (drops[0]) links.push({ section: 'drops', id: drops[0].type, label: `Drops from ${drops[0].name}` });
    const scan = g.type === 'weapon' && typeof g.item?.dmg === 'number'
      ? `${g.item.dmg} dmg`
      : (typeof g.def === 'number' ? `${g.def} def` : '');
    for (const text of rowGaps) push('gear', g.id, `${g.name}: ${text}`);
    gear[g.id] = { lines, gaps: rowGaps, recipe, drops, links, scan };
  }

  for (const [id, mat] of Object.entries(MATERIALS)) {
    const drops = droppedBy.get(id) || [];
    const uses = usedBy.get(id) || [];
    if (!drops.length) push('drops', id, `${mat.name}: a material that no monster drops.`);
    else if (!uses.length) push('drops', id, `${mat.name}: drops, but no recipe uses it.`);
  }

  const dropNotes = {};
  for (const [type, list] of Object.entries(DROPS)) {
    dropNotes[type] = {};
    for (const d of list) {
      const qty = qtyText(d.qty);
      const uses = usedBy.get(d.id) || [];
      const each = expectedCount(d);
      dropNotes[type][d.id] = [
        qty ? `×${qty}` : '',
        d.rate || '',
        each == null ? '' : `~${Math.round(each * 10) / 10} a kill`,
        uses.length ? `used in ${uses.length} recipe${uses.length === 1 ? '' : 's'}` : 'no recipe uses it',
      ].filter(Boolean).join(' · ');
    }
  }

  const dropUses = Object.fromEntries([...usedBy].map(([id, uses]) => [id, uses.map((u) => ({ id: u.id, name: u.name }))]));
  return { monsters, gear, dropNotes, dropUses, gaps, sets: SETS.length };
}

/** Which kind of hole a gap line is, so the sheet and the dashboard can group them. */
export function gapKind(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('median')) return 'outlier';
  if (t.includes('no unique parts') || t.includes('no recipe') || t.includes('nothing drops') || t.includes('no monster drops')) return 'empty';
  if (t.includes('missing from') || t.includes('not a catalog') || t.includes('not a material') || t.includes('not a piece') || t.includes('not on that creature')) return 'broken';
  return 'other';
}

/** Counts and the first holes a guild master should open, outliers and broken links first. */
export function summarizeBalance(sheet) {
  const counts = { outlier: 0, empty: 0, broken: 0, other: 0 };
  for (const g of sheet?.gaps || []) counts[gapKind(g.text)] = (counts[gapKind(g.text)] || 0) + 1;
  const rank = { outlier: 0, broken: 1, empty: 2, other: 3 };
  const top = [...(sheet?.gaps || [])]
    .sort((a, b) => rank[gapKind(a.text)] - rank[gapKind(b.text)] || a.text.localeCompare(b.text))
    .slice(0, 6)
    .map((g) => ({ section: g.section, id: g.id, text: g.text, kind: gapKind(g.text) }));
  return { total: (sheet?.gaps || []).length, counts, top };
}

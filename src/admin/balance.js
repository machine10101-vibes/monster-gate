/**
 * The Balance tab of the guild ledger (guild master only): change the stats of every monster and every piece
 * of gear, and the drop chances, without a release. The built-in numbers come from the game's own data; what
 * the master types is saved as an override document (supabase/functions/_shared/statBounds.js) that the game
 * and World 1 apply over them. A blank box means "the built-in value".
 *
 * Layout: a list of cards, each with the item's own 3D render (the game's catalog thumbnails), and an editor for
 * the one that is selected. Wide screens show both side by side; phones show one at a time with a Back button.
 * Drops are grouped under the monster that drops them. A save bar stays at the bottom.
 *
 * Every piece of gear can ask for a level in Attack, Strength, Defense, Agility and Spirit. The guild master can
 * also make the current numbers the new defaults: they are kept in the document's `defaults` layer and a reset goes
 * back to them. There is no separate "original": the default is the only number to go back to.
 *
 * The "Bound or tradeable" sheet lists every item that could change hands (gear, monster parts, bag goods) with a
 * check box: ticked, the item is bound to its hunter (never traded, listed on the Exchange or shared on the ground);
 * clear, it is tradeable. An item left alone keeps the game's own rule (mounts and starter gear bound, the rest
 * tradeable). The choice is saved in the document's `bound` section (statBounds.js cleanBound) and applied by the game
 * and World 1 (src/data/statOverrides.js, src/data/market.js itemBound).
 *
 * This screen owns its own DOM (it is never redrawn behind the master's back), so an edit in progress survives
 * the ledger's live refresh.
 */
import { watchPreviews } from './previews.js';
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { GEAR_BONUS_FIELDS, GEAR_FIELDS, GEAR_REQ_FIELDS, MONSTER_FIELDS, RECIPE_MAX_ITEMS, RECIPE_QTY, cleanXpRate, describeStatChanges, sanitizeStatOverrides, countStatOverrides, countStatDefaults } from '../../supabase/functions/_shared/statBounds.js';
import { describeBalance, gearGroup, levelBand } from './balanceAudit.js';
import { esc } from './view.js';
import { craftSkillOf } from '../data/bowyer.js';

/** The craft that makes a piece, and where: its level is the one kept in `reqSmith`. */
const CRAFTS = { smithing: ['Smithing', 'the forge'], leatherworking: ['Leatherworking', 'the leather table'], weaving: ['Weaving', 'the loom'], fletching: ['Fletching', 'the fletching bench'] };

const PAGE = 60;
const SECTIONS = [
  ['monsters', 'Monsters'],
  ['gear', 'Gear'],
  ['drops', 'Drops'],
  ['trade', 'Bound or tradeable'],
  ['gaps', 'Gaps'],
];
const NOUN = { monsters: 'monster', gear: 'gear', drops: 'monster', trade: 'item' };
/** The kinds of item on the Bound or tradeable sheet, as the guild master reads them. */
const TRADE_KIND = { gear: 'Gear', material: 'Monster part', good: 'Bag good', stock: 'Belt potion' };

let catalogPromise = null;
function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      import('../data/catalog.js'),
      import('../entities/monsters.js'),
      import('../../server/content.js'),
      import('../data/gathering.js'),
      import('../data/statOverrides.js'),
      import('../data/market.js'),
      import('./balanceInstances.js'),
      // The game's own thumbnails. Without them the cards keep a letter, so the sheet still works.
      import('../ui/catalog.js').catch((err) => {
        console.warn('balance: 3D thumbnails unavailable', err);
        return null;
      }),
    ]).then(([cat, mon, srv, gathering, overrides, market, instances, thumbs]) => {
      const defs = mon.DEFS;
      const sheet = describeBalance(defs);
      const monsters = cat.MONSTERS.map((m) => {
        const d = defs[m.id];
        const server = srv.STATS[m.id];
        const base = d
          ? { hp: d.hp, dmg: d.dmg, speed: d.speed, aggro: d.aggro, level: m.level, goldMin: d.gold?.[0], goldMax: d.gold?.[1] }
          : { level: m.level };
        if (server?.respawn != null) base.respawn = server.respawn;
        return { id: m.id, name: m.name, sub: m.level == null ? '' : `Lv ${m.level}`, thumb: { kind: 'monster', id: m.id }, base, dossier: sheet.monsters[m.id] };
      });
      for (const [id, d] of Object.entries(defs)) {
        if (monsters.some((m) => m.id === id)) continue;
        const base = { hp: d.hp, dmg: d.dmg, speed: d.speed, aggro: d.aggro, goldMin: d.gold?.[0], goldMax: d.gold?.[1] };
        const server = srv.STATS[id];
        if (server?.respawn != null) base.respawn = server.respawn;
        monsters.push({ id, name: d.name || id, sub: 'Missing from the catalog', thumb: { kind: 'monster', id }, base, dossier: sheet.monsters[id] });
      }
      const thumbOfGear = (g) => ({ kind: g?.type === 'weapon' ? 'weapon' : 'armor', id: g?.id });
      const gear = cat.GEAR.map((g) => {
        const base = {};
        if (g.type === 'weapon' && g.item) for (const f of ['dmg', 'reach', 'arc', 'dur', 'hit', 'stam', 'knock']) if (typeof g.item[f] === 'number') base[f] = g.item[f];
        if (g.type === 'armor' && typeof g.def === 'number') base.def = g.def;
        // Every piece can carry stat bonuses: armor, weapons, necklaces, rings and capes alike.
        for (const { field, key } of GEAR_BONUS_FIELDS) base[field] = Number(g.bonus?.[key]) || 0;
        for (const { field } of GEAR_REQ_FIELDS) base[field] = Number(g[field]) || 0;
        // The level to see and make it, in the craft that makes it (Smithing, Leatherworking, Weaving): only crafted pieces have one.
        const forged = !g.found && Object.keys(g.recipe || {}).length > 0;
        if (forged) base.reqSmith = Number(g.reqSmith) || 1;
        const group = gearGroup(g);
        return { id: g.id, name: g.name, type: group, set: g.set || null, craft: forged ? craftSkillOf(g) : null, recipe: forged ? { ...g.recipe } : null, sub: g.type === 'weapon' ? (cat.WEAPON_LABEL[g.wtype] || g.wtype) : `${g.slot || 'armor'}`, thumb: thumbOfGear(g), base, dossier: sheet.gear[g.id] };
      });
      const names = new Map(cat.MONSTERS.map((m) => [m.id, m.name]));
      const monsterThumb = new Map(monsters.map((m) => [m.id, m.thumb]));
      const groups = new Map();
      const group = (type) => {
        if (!groups.has(type)) groups.set(type, { id: type, name: names.get(type) || type, sub: '', thumb: monsterThumb.get(type) || { kind: 'monster', id: type }, rows: [] });
        return groups.get(type);
      };
      for (const m of cat.MONSTERS) group(m.id);
      for (const id of Object.keys(defs)) group(id);
      for (const [type, list] of Object.entries(cat.DROPS)) {
        for (const d of list) {
          const known = cat.MATERIALS[d.id];
          const note = sheet.dropNotes[type]?.[d.id] || '';
          group(type).rows.push({ section: 'drops', item: d.id, name: known?.name || d.id, kind: 'Part', note, uses: sheet.dropUses[d.id] || [], thumb: { kind: known ? 'material' : 'good', id: d.id }, base: d.chance });
        }
      }
      for (const [type, list] of Object.entries(cat.GEAR_DROPS)) {
        for (const d of list) {
          const g = cat.gearById(d.id);
          group(type).rows.push({ section: 'gearDrops', item: d.id, name: g?.name || d.id, kind: 'Gear', thumb: thumbOfGear(g || { id: d.id }), base: d.chance });
        }
      }
      const drops = [...groups.values()].map((g) => ({
        ...g,
        level: monsters.find((m) => m.id === g.id)?.base?.level,
        sub: `${g.rows.length} drop${g.rows.length === 1 ? '' : 's'}`,
        dossier: sheet.monsters[g.id],
      }));
      const setNames = Object.fromEntries((cat.SETS || []).map((x) => [x.id, x.name]));
      // Everything a recipe may ask for, grouped the way a smith thinks of it: monster parts, then bag goods.
      const rawItems = [];
      for (const [id, m] of Object.entries(cat.MATERIALS)) {
        if (overrides.isRecipeItem(id)) rawItems.push({ id, name: m.name || id, group: 'Monster parts', thumb: { kind: 'material', id } });
      }
      for (const kind of overrides.RECIPE_GOOD_KINDS) {
        const list = Object.entries(gathering.GOODS).filter(([id, g]) => g.kind === kind && overrides.isRecipeItem(id));
        list.sort((a, b) => (a[1].grade || 0) - (b[1].grade || 0) || a[1].name.localeCompare(b[1].name));
        for (const [id, g] of list) rawItems.push({ id, name: g.name || id, group: GOOD_GROUP[kind] || kind, thumb: { kind: 'good', id } });
      }
      const itemNames = Object.fromEntries(rawItems.map((r) => [r.id, r.name]));
      // Everything that could change hands. `base` is the game's own rule: true = bound to its hunter.
      const trade = market.TRADE_ITEMS.map((t) => ({
        id: `${t.kind}:${t.id}`,
        kind: t.kind,
        item: t.id,
        name: t.name,
        sub: [TRADE_KIND[t.kind], t.subLabel].filter(Boolean).join(' · '),
        mount: t.kind === 'gear' && cat.gearById(t.id)?.slot === 'mount',
        thumb: t.kind === 'gear' ? thumbOfGear(cat.gearById(t.id)) : t.kind === 'stock' ? { kind: 'held', id: t.id } : { kind: t.kind, id: t.id },
        base: market.boundByDefault(t.kind, t.id),
      }));
      return { monsters, gear, drops, trade, gaps: sheet.gaps, instanceView: instances.instanceView, thumbs, setNames, rawItems, itemNames };
    });
  }
  return catalogPromise;
}

/**
 * What each gear box is called on this screen. The shared labels (statBounds.js) are short because the game also
 * shows the requirement ones ("Requires Strength 30"); here a box says what it is and in which unit.
 */
const GEAR_LABEL = {
  dmg: 'Damage',
  reach: 'Reach (m)',
  arc: 'Swing arc (radians; 3.14 = half circle)',
  dur: 'Swing time (s)',
  hit: 'Hit delay (s)',
  stam: 'Stamina cost per swing',
  knock: 'Knockback',
  def: 'Armor defense',
  reqSmith: 'Crafting level',
};
/** The picker's group names for each kind of bag good a recipe may use. */
const GOOD_GROUP = { bar: 'Bars', ore: 'Ores', log: 'Logs', part: 'Fletching parts', textile: 'Wool, cloth and fur', leather: 'Leather', plate: 'Metal plates', essence: 'Essences', bones: 'Bones' };
const REQ_SHORT = { reqAttack: 'Att', reqLevel: 'Str', reqDefense: 'Def', reqAgility: 'Agi', reqSpirit: 'Spi' };

/** A box's label: gear stats with their unit, requirements as "<Stat> level", monsters as they are. */
function labelOf(sec, f, spec) {
  if (sec === 'monsters') {
    const labels = { hp: 'Base health', dmg: 'Base damage', goldMin: 'Solo gold min', goldMax: 'Solo gold max' };
    return labels[f] || spec?.label || f;
  }
  if (sec !== 'gear') return spec?.label || f;
  if (spec?.req) return `${spec.label} level`;
  return GEAR_LABEL[f] || spec?.label || f;
}

const clone = (doc) => JSON.parse(JSON.stringify(doc));
const fmt = (n) => (n == null ? '' : String(Math.round(n * 10000) / 10000));
const cssId = (id) => String(id).replace(/["\\]/g, '\\$&');

export async function mountBalance(stage, session) {
  // A delayed import may finish after switching pages or signing out.
  if (!session || stage.dataset.page !== 'balance' || stage.querySelector('.balance-root')) return;
  stage.innerHTML = '<div class="balance-root"><p class="empty">Opening the balance sheet…</p></div>';
  const root = stage.querySelector('.balance-root');
  let cat;
  let server;
  try {
    [cat, server] = await Promise.all([loadCatalog(), loadStats(session)]);
  } catch (err) {
    root.innerHTML = `<p class="empty">${esc(err.message || 'The balance could not be loaded.')}</p>`;
    return;
  }
  if (!root.isConnected) return;
  const focusId = stage.dataset.balanceFocus || '';
  delete stage.dataset.balanceFocus;
  const ui = { section: 'monsters', tradeKind: 'all', tradeShow: 'all', q: '', type: 'all', kind: 'all', sort: 'level', band: 'all', changedOnly: false, gapsOnly: false, shown: PAGE, sel: {}, pane: 'list', saving: false, message: '', error: '', recPick: '', recQ: '' };
  let saved = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  reportEditorVersion(root, version);
  let log = server.log || [];
  let draft = clone(saved);

  /** The levels saved on the Instances page, laid over the sheet: each card's `at` names the instance it follows. */
  function followInstances() {
    const view = cat.instanceView(saved);
    for (const c of cat.monsters) {
      c.at = view.monsters.get(c.id) || null;
      c.encounter = view.encounters.get(c.id);
    }
    for (const c of cat.gear) {
      c.built = c.built || c.base;
      c.at = view.gear.get(c.id) || null;
      c.base = { ...c.built, ...c.at?.base };
    }
    for (const sec of ['monsters', 'gear', 'drops']) {
      const sheet = view.sheet[sec === 'gear' ? 'gear' : 'monsters'];
      for (const c of cat[sec]) c.dossier = sheet[c.id];
    }
    cat.gaps = view.sheet.gaps;
  }
  followInstances();

  const dirty = () => describeStatChanges(saved, sanitizeStatOverrides(draft)).length;
  const rowDraft = (sec, id) => draft[sec]?.[id] || {};
  const rowDefault = (sec, id) => draft.defaults?.[sec]?.[id] || {};
  const sectionsOf = () => (ui.section === 'drops' ? ['drops', 'gearDrops'] : [ui.section]);
  const defaultsOf = (card) => sectionsOf().reduce((n, sec) => n + Object.keys(rowDefault(sec, card.id)).length, 0)
    + (ui.section === 'gear' && draft.defaults?.recipes?.[card.id] ? 1 : 0);

  /** The built-in number for one value of a card (drops: the drop chance). */
  function builtIn(sec, card, f) {
    if (sec === 'drops' || sec === 'gearDrops') return card.rows.find((r) => r.section === sec && r.item === f)?.base;
    return card.base[f];
  }

  /**
   * What the other tabs hold: monster posts, gathering nodes, portals and instance levels. They share this
   * document but are not numbers, so resetting or restoring the numbers here must keep them.
   */
  /** How many numbers and recipes a document overrides, leaving placements out. */
  const numbersIn = (doc) => countStatOverrides({ ...sanitizeStatOverrides(doc), spawns: null, resources: null, portals: null, instances: null, xpRate: null, skills: null, bound: null });
  const placedOf = (doc) => Object.fromEntries(['spawns', 'resources', 'portals', 'instances', 'xpRate', 'skills', 'bound'].filter((k) => doc?.[k]).map((k) => [k, clone(doc[k])]));

  /* ---------------------------- bound or tradeable ---------------------------- */
  /** Whether an item will be bound after a save: the guild master's choice, else the game's own rule. */
  const boundNow = (c) => draft.bound?.[c.kind]?.[c.item] ?? c.base;
  const boundEdited = (c) => typeof draft.bound?.[c.kind]?.[c.item] === 'boolean';
  const boundWord = (on) => (on ? 'Bound to the hunter' : 'Tradeable');
  /** Bind an item or make it tradeable. A choice equal to the game's own rule is no edit. */
  function setBound(c, on) {
    draft.bound = draft.bound || {};
    const row = (draft.bound[c.kind] = draft.bound[c.kind] || {});
    if (on === c.base) delete row[c.item];
    else row[c.item] = on;
    if (!Object.keys(row).length) delete draft.bound[c.kind];
  }
  const tradeCard = (key) => cat.trade.find((c) => c.id === key);

  /* -------------------------------- recipes -------------------------------- */
  const itemName = (id) => cat.itemNames[id] || cat.drops.flatMap((d) => d.rows).find((r) => r.item === id)?.name || id;
  /** The recipe a reset goes back to: the guild master's default, else the built-in one. */
  const recipeDefault = (c) => draft.defaults?.recipes?.[c.id] || c.recipe || {};
  /** The recipe hunters will see after a save. */
  const recipeNow = (c) => draft.recipes?.[c.id] || recipeDefault(c);
  const recipeKey = (r) => Object.entries(r || {}).sort(([a], [b]) => a.localeCompare(b)).map(([id, n]) => `${id}:${n}`).join(',');
  const recipeList = (r) => Object.entries(r || {}).map(([id, n]) => `${itemName(id)} ×${n}`).join(', ');
  /** Keep a new recipe for this piece. A recipe equal to its default is no edit; an empty one is never kept. */
  function setRecipe(c, next) {
    if (!c?.recipe || !Object.keys(next).length) return false;
    draft.recipes = draft.recipes || {};
    if (recipeKey(next) === recipeKey(recipeDefault(c))) delete draft.recipes[c.id];
    else draft.recipes[c.id] = next;
    return true;
  }

  /** Make a card's current numbers its new defaults: the overrides move into the defaults layer. */
  function makeDefault(card) {
    draft.defaults = draft.defaults || {};
    if (ui.section === 'gear' && draft.recipes?.[card.id]) {
      const layer = (draft.defaults.recipes = draft.defaults.recipes || {});
      if (recipeKey(draft.recipes[card.id]) === recipeKey(card.recipe)) delete layer[card.id];
      else layer[card.id] = draft.recipes[card.id];
      delete draft.recipes[card.id];
    }
    for (const sec of sectionsOf()) {
      const over = draft[sec]?.[card.id];
      if (!over) continue;
      const layer = (draft.defaults[sec] = draft.defaults[sec] || {});
      const next = { ...(layer[card.id] || {}), ...over };
      // A default equal to the built-in number is no default at all.
      for (const [f, v] of Object.entries(next)) if (v === builtIn(sec, card, f)) delete next[f];
      if (Object.keys(next).length) layer[card.id] = next;
      else delete layer[card.id];
      delete draft[sec][card.id];
    }
  }

  /** How many numbers of this card are edited right now. */
  function editsOf(card) {
    if (ui.section === 'trade') return boundEdited(card) ? 1 : 0;
    if (ui.section === 'drops') return Object.keys(draft.drops?.[card.id] || {}).length + Object.keys(draft.gearDrops?.[card.id] || {}).length;
    const recipe = ui.section === 'gear' && draft.recipes?.[card.id] ? 1 : 0;
    return Object.keys(rowDraft(ui.section, card.id)).length + recipe;
  }

  /** A monster's level as the game will use it: its instance's when that has one, else the edit, its custom default or the built-in level. */
  const levelOf = (c) => c.at?.level || Number(rowDraft('monsters', c.id).level ?? rowDefault('monsters', c.id).level ?? c.base.level) || 0;
  const bandOf = (c) => {
    if (ui.section === 'monsters') return levelBand(levelOf(c));
    const monster = cat.monsters.find((m) => m.id === c.id);
    return levelBand(monster ? levelOf(monster) : c.level);
  };
  /** The card's subtitle: monsters show their current level, not the built-in one. */
  /** A forged piece's Smithing level as the game will use it, the same way. */
  const smithOf = (c) => Number(rowDraft('gear', c.id).reqSmith ?? rowDefault('gear', c.id).reqSmith ?? c.base.reqSmith) || 0;
  /** A gear value as the game will use it: the edit, else its custom default, else the built-in number. */
  const gearNow = (c, f) => Number(rowDraft('gear', c.id)[f] ?? rowDefault('gear', c.id)[f] ?? c.base[f]) || 0;
  /** The level requirements a piece will ask for, in the order the game shows them. */
  const reqsOf = (c) => GEAR_REQ_FIELDS.map((r) => ({ ...r, level: gearNow(c, r.field) })).filter((r) => r.level > 0);
  const reqLine = (c) => {
    const list = reqsOf(c);
    return list.length
      ? `Hunters see: Requires ${list.map((r) => `${r.label} ${r.level}`).join(', ')}`
      : 'Hunters see: no requirements. Anyone can use it.';
  };
  /** A monster value as the game will use it: the edit, else its custom default, else the built-in number. */
  const monsterNow = (c, f) => rowDraft('monsters', c.id)[f] ?? rowDefault('monsters', c.id)[f] ?? c.base[f];
  /** The card's stat line, from the numbers in force now (edit, else default), never the built-in ones. */
  const scanOf = (c) => {
    if (ui.section === 'trade') return `${boundWord(boundNow(c))}${boundEdited(c) ? '' : ' (default)'}`;
    if (ui.section === 'gear') {
      if (c.base.dmg != null) return `${fmt(gearNow(c, 'dmg'))} dmg`;
      if (c.base.def != null) return `${fmt(gearNow(c, 'def'))} def`;
      return '';
    }
    if (ui.section === 'monsters') {
      if (c.base.hp == null) return c.dossier?.scan || '';
      if (c.encounter) return `${fmt(c.encounter.hp)} HP · ${fmt(c.encounter.blow)} per hit · saved encounter`;
      const lo = monsterNow(c, 'goldMin');
      const hi = monsterNow(c, 'goldMax');
      const parts = c.dossier?.parts?.length || 0;
      return [`${fmt(monsterNow(c, 'hp'))} base HP`, `${fmt(monsterNow(c, 'dmg'))} base damage`, lo != null ? `${fmt(lo)}–${fmt(hi)} solo gold` : '',
        `${parts} part${parts === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
    }
    return c.dossier?.scan || '';
  };
  const setPeers = (c) => (c?.set ? cat.gear.filter((g) => g.set === c.set && g.id !== c.id) : []);
  const subOf = (c) => {
    if (ui.section === 'monsters') return `Lv ${levelOf(c)}`;
    if (ui.section !== 'gear') return c.sub || '';
    const needs = reqsOf(c).map((r) => `${REQ_SHORT[r.field] || r.label} ${r.level}`).join(' ');
    return [c.sub || '', c.base.reqSmith != null ? `${(CRAFTS[c.craft] || CRAFTS.smithing)[0]} ${smithOf(c)}` : '', needs ? `Needs ${needs}` : ''].filter(Boolean).join(' · ');
  };

  /** Give every other piece of a set the requirements this piece has now. Returns how many pieces changed. */
  function reqsToSet(card) {
    let n = 0;
    draft.gear = draft.gear || {};
    for (const peer of setPeers(card)) {
      let touched = false;
      for (const { field } of GEAR_REQ_FIELDS) {
        const want = gearNow(card, field);
        const dflt = Number(rowDefault('gear', peer.id)[field] ?? peer.base[field]) || 0;
        const row = (draft.gear[peer.id] = draft.gear[peer.id] || {});
        const had = row[field];
        if (want === dflt) delete row[field];
        else row[field] = want;
        if (row[field] !== had) touched = true;
        if (!Object.keys(row).length) delete draft.gear[peer.id];
      }
      if (touched) n++;
    }
    return n;
  }

  function blobOf(c) {
    const rows = (c.rows || []).map((r) => `${r.name} ${r.item || ''} ${r.note || ''}`).join(' ');
    const d = c.dossier;
    const recipe = c.recipe ? recipeList(recipeNow(c)) : '';
    return `${c.name} ${c.id} ${subOf(c)} ${rows} ${recipe} ${(d?.lines || []).join(' ')} ${(d?.gaps || []).join(' ')}`;
  }

  function cards() {
    const q = ui.q.trim().toLowerCase();
    const list = (cat[ui.section] || []).filter((c) => {
      if (ui.section === 'gear' && ui.type !== 'all' && c.type !== ui.type) return false;
      if (ui.section === 'gear' && ui.kind !== 'all' && c.sub !== ui.kind) return false;
      if (ui.section === 'trade' && ui.tradeKind !== 'all' && c.kind !== ui.tradeKind) return false;
      if (ui.section === 'trade' && ui.tradeShow !== 'all' && boundNow(c) !== (ui.tradeShow === 'bound')) return false;
      if ((ui.section === 'monsters' || ui.section === 'drops') && ui.band !== 'all' && bandOf(c) !== ui.band) return false;
      if (q && !blobOf(c).toLowerCase().includes(q)) return false;
      if (ui.changedOnly && !editsOf(c) && !defaultsOf(c)) return false;
      if (ui.gapsOnly && !c.dossier?.gaps?.length) return false;
      return true;
    });
    const numOf = (c, field) => Number(rowDraft(ui.section, c.id)[field] ?? rowDefault(ui.section, c.id)[field] ?? c.base[field]) || 0;
    // Monsters run from the lowest level to the highest.
    if (ui.section === 'monsters') list.sort((a, b) => levelOf(a) - levelOf(b) || a.name.localeCompare(b.name));
    if (ui.section === 'monsters' && ui.sort && ui.sort !== 'level') {
      list.sort((a, b) => {
        if (ui.sort === 'name') return a.name.localeCompare(b.name);
        if (ui.sort === 'gold') return numOf(a, 'goldMax') - numOf(b, 'goldMax') || a.name.localeCompare(b.name);
        return numOf(a, ui.sort) - numOf(b, ui.sort) || a.name.localeCompare(b.name);
      });
    }
    if (ui.section === 'gear' && ui.sort === 'power') {
      list.sort((a, b) => (numOf(b, 'dmg') || numOf(b, 'def')) - (numOf(a, 'dmg') || numOf(a, 'def')) || a.name.localeCompare(b.name));
    } else if (ui.section === 'gear' && ui.sort === 'smith') {
      list.sort((a, b) => smithOf(a) - smithOf(b) || a.name.localeCompare(b.name));
    } else if (ui.section === 'gear' && ui.sort === 'req') {
      const top = (c) => Math.max(0, ...reqsOf(c).map((r) => r.level));
      list.sort((a, b) => top(a) - top(b) || a.name.localeCompare(b.name));
    } else if (ui.section === 'gear' && ui.sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }

  const hydrate = watchPreviews(root, () => cat.thumbs);

  const thumbHtml = (thumb, name, px, big = false) => `<span class="bal-thumb${big ? ' big' : ''}" data-k="${esc(thumb.kind)}" data-i="${esc(thumb.id)}" data-px="${px}" aria-hidden="true">${esc(String(name || '?').charAt(0))}</span>`;

  /* ---------------------------------- list ---------------------------------- */
  function ensureSel(list) {
    const cur = ui.sel[ui.section];
    if (!list.length) return null;
    return list.find((c) => c.id === cur) || list[0];
  }

  function gapsHtml() {
    const q = ui.q.trim().toLowerCase();
    const list = cat.gaps.filter((g) => !q || `${g.section} ${g.id} ${g.text}`.toLowerCase().includes(q));
    if (!list.length) return '<p class="empty">Nothing is missing.</p>';
    const body = list.slice(0, ui.shown).map((g) => `<button type="button" class="bal-card" data-bal="goto" data-v="${esc(g.section)}" data-id="${esc(g.id)}">
        <span class="bal-card-text"><b>${esc(g.section)}</b><small>${esc(g.text)}</small></span>
      </button>`).join('');
    const more = list.length > ui.shown ? `<button type="button" class="act bal-more-btn" data-bal="more">Show more (${list.length - ui.shown} left)</button>` : '';
    return `${body}${more}<p class="bal-count">${Math.min(ui.shown, list.length)} of ${list.length}</p>`;
  }

  function listHtml() {
    if (ui.section === 'gaps') return gapsHtml();
    const list = cards();
    const sel = ensureSel(list);
    ui.sel[ui.section] = sel?.id;
    if (!list.length) return `<p class="empty">${ui.changedOnly ? 'Nothing is changed here yet.' : 'Nothing matches.'}</p>`;
    const body = list.slice(0, ui.shown).map((c) => {
      const n = editsOf(c);
      if (ui.section === 'trade') return tradeRowHtml(c, c.id === sel.id, n);
      return `<button type="button" class="bal-card${c.id === sel.id ? ' on' : ''}" data-bal="pick" data-id="${esc(c.id)}">
        ${thumbHtml(c.thumb, c.name, 96)}
        <span class="bal-card-text"><b>${esc(c.name)}</b><small>${esc(subOf(c))}</small>${scanOf(c) ? `<small class="bal-scan">${esc(scanOf(c))}</small>` : ''}</span>
        <span class="bal-badge" ${n ? '' : 'hidden'}>${n ? `${n} edited` : ''}</span>
        ${defaultsOf(c) ? '<span class="bal-def" title="Has its own defaults">default set</span>' : ''}
      </button>`;
    }).join('');
    const more = list.length > ui.shown ? `<button type="button" class="act bal-more-btn" data-bal="more">Show more (${list.length - ui.shown} left)</button>` : '';
    return `${body}${more}<p class="bal-count">${Math.min(ui.shown, list.length)} of ${list.length}</p>`;
  }

  /** A row of the Bound or tradeable sheet: the card, and its check box beside it (ticked = bound). */
  function tradeRowHtml(c, on, n) {
    const bound = boundNow(c);
    return `<div class="bal-bound-row${bound ? ' is-bound' : ''}">
        <button type="button" class="bal-card${on ? ' on' : ''}" data-bal="pick" data-id="${esc(c.id)}">
          ${thumbHtml(c.thumb, c.name, 96)}
          <span class="bal-card-text"><b>${esc(c.name)}</b><small>${esc(c.sub)}</small><small class="bal-scan">${esc(scanOf(c))}</small></span>
          <span class="bal-badge" ${n ? '' : 'hidden'}>${n ? 'edited' : ''}</span>
        </button>
        <label class="bal-bound-wrap" title="Ticked: bound to the hunter. Clear: tradeable."><input type="checkbox" class="bal-bound" data-id="${esc(c.id)}" ${bound ? 'checked' : ''} aria-label="${esc(c.name)} bound to the hunter" /><span>Bound</span></label>
      </div>`;
  }

  /** After a check box changes: that item's row, the editor if it is open on it, and the save bar. */
  function refreshTrade(c) {
    const box = root.querySelector(`.bal-bound[data-id="${cssId(c.id)}"]`);
    const row = box?.closest('.bal-bound-row');
    if (row) {
      row.classList.toggle('is-bound', boundNow(c));
      const scan = row.querySelector('.bal-scan');
      if (scan) scan.textContent = scanOf(c);
    }
    for (const el of root.querySelectorAll(`.bal-bound[data-id="${cssId(c.id)}"]`)) el.checked = boundNow(c);
    if (ui.sel.trade === c.id) drawDetail();
    refreshBadges(c);
    drawSave();
  }

  /* --------------------------------- editor --------------------------------- */
  /** The default a value goes back to: the guild master's own default if there is one, else the built-in number. */
  function defaultLine(def, base, unit = '') {
    return `default ${esc(fmt(def ?? base))}${unit}`;
  }

  function fieldHtml(sec, id, f, spec, base) {
    if (base == null) return '';
    const at = sec === 'monsters' && f === 'level' ? cat.monsters.find((c) => c.id === id)?.at : null;
    if (at) {
      return `<div class="bal-field bal-follows"><b>Level ${at.level}</b><small class="bal-built">Set for ${esc(at.name)}</small>
        <button type="button" class="act quiet" data-tab="instances">Open Instances</button></div>`;
    }
    const v = rowDraft(sec, id)[f];
    const def = rowDefault(sec, id)[f];
    const dflt = def ?? base;
    const changed = v != null && v !== dflt;
    return `<div class="bal-field${changed ? ' changed' : ''}${def != null ? ' has-default' : ''}">
      <label for="bal-${esc(f)}">${esc(labelOf(sec, f, spec))}</label>
      <div class="bal-field-row">
        <input id="bal-${esc(f)}" class="bal-in${changed ? ' changed' : ''}" type="number" inputmode="decimal" min="${spec.min}" max="${spec.max}" step="${spec.step || 1}" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" data-base="${dflt}" value="${v == null ? '' : esc(fmt(v))}" placeholder="${esc(fmt(dflt))}" />
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" title="Back to the default" aria-label="Reset ${esc(labelOf(sec, f, spec))}">↺</button>
      </div>
      <small class="bal-built">${defaultLine(def, base)}</small>
    </div>`;
  }

  function dropRowHtml(card, r) {
    const v = draft[r.section]?.[card.id]?.[r.item];
    const def = rowDefault(r.section, card.id)[r.item];
    const dflt = def ?? r.base;
    const changed = v != null && v !== dflt;
    return `<div class="bal-drop${changed ? ' changed' : ''}">
      ${thumbHtml(r.thumb, r.name, 96)}
      <span class="bal-drop-text"><b>${esc(r.name)}</b><small>${esc(r.kind)}${r.note ? ` · ${esc(r.note)}` : ''} · ${defaultLine(def == null ? null : def * 100, r.base * 100, '%')}</small></span>
      <span class="bal-field-row">
        <input class="bal-in${changed ? ' changed' : ''}" type="number" inputmode="decimal" min="0" max="100" step="0.1" data-sec="${r.section}" data-id="${esc(card.id)}" data-f="${esc(r.item)}" data-pct="1" data-base="${dflt}" value="${v == null ? '' : esc(fmt(v * 100))}" placeholder="${esc(fmt(dflt * 100))}" aria-label="${esc(r.name)} drop chance percent" />
        <span class="bal-unit">%</span>
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${r.section}" data-id="${esc(card.id)}" data-f="${esc(r.item)}" title="Back to the default" aria-label="Reset ${esc(r.name)}">↺</button>
      </span>
      ${(r.uses || []).slice(0, 3).map((u) => `<button type="button" class="chip" data-bal="goto" data-v="gear" data-id="${esc(u.id)}">${esc(u.name)}</button>`).join('')}
    </div>`;
  }

  function dossierHtml(card) {
    const d = card?.dossier;
    if (!d?.lines?.length && !d?.gaps?.length && !d?.links?.length) return '';
    const lines = (d.lines || []).map((line) => `<p class="bal-lore">${esc(line)}</p>`).join('');
    const holes = (d.gaps || []).length ? `<ul class="bal-gaps">${d.gaps.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : '';
    const links = (d.links || []).map((link) => `<button type="button" class="chip" data-bal="goto" data-v="${esc(link.section)}" data-id="${esc(link.id)}">${esc(link.label)}</button>`).join('');
    return `<div class="bal-dossier">${lines}${holes}${links ? `<div class="bal-links">${links}</div>` : ''}</div>`;
  }

  /** The forged piece's recipe: each item with its count, a ✕ to take it out, and "Add new item". */
  function recipeHtml(card) {
    if (!card.recipe) return '';
    const now = recipeNow(card);
    const dflt = recipeDefault(card);
    const n = Object.keys(now).length;
    const rows = Object.entries(now).map(([id, qty]) => {
      const was = dflt[id];
      const changed = was !== qty;
      const note = was == null ? 'new' : changed ? `was ×${was}` : '';
      const thumb = cat.rawItems.find((r) => r.id === id)?.thumb || { kind: 'material', id };
      return `<div class="bal-rec-row${changed ? ' changed' : ''}" data-item="${esc(id)}">
        ${thumbHtml(thumb, itemName(id), 40)}
        <span class="bal-rec-name"><b>${esc(itemName(id))}</b>${note ? `<small>${esc(note)}</small>` : ''}</span>
        <span class="bal-rec-qty"><span aria-hidden="true">×</span><input class="bal-rec-in" type="number" inputmode="numeric" min="${RECIPE_QTY.min}" max="${RECIPE_QTY.max}" step="1" data-id="${esc(card.id)}" data-item="${esc(id)}" value="${qty}" aria-label="How many ${esc(itemName(id))}" /></span>
        <button type="button" class="bal-undo bal-rec-del" data-bal="rec-remove" data-item="${esc(id)}" ${n <= 1 ? 'disabled title="A recipe needs at least one item"' : `title="Take ${esc(itemName(id))} out of the recipe"`} aria-label="Remove ${esc(itemName(id))}">✕</button>
      </div>`;
    }).join('');
    const gone = Object.entries(dflt).filter(([id]) => now[id] == null);
    const goneLine = gone.length ? `<p class="bal-rec-gone">Taken out of the default recipe: ${esc(recipeList(Object.fromEntries(gone)))}</p>` : '';
    const full = n >= RECIPE_MAX_ITEMS;
    return `<h4>Recipe <small>the items a hunter spends to make it. Change a number, take an item out with ✕, or add one.</small></h4>
      <div class="bal-recipe" id="bal-recipe">${rows}</div>
      ${goneLine}
      <div class="bal-rec-acts">
        <button type="button" class="act quiet" data-bal="rec-reset" ${draft.recipes?.[card.id] ? '' : 'disabled'}>Back to the default recipe</button>
        <button type="button" class="act" data-bal="rec-add-open" aria-expanded="${ui.recPick === card.id ? 'true' : 'false'}" ${full ? `disabled title="A recipe can list up to ${RECIPE_MAX_ITEMS} items"` : ''}>+ Add new item</button>
      </div>
      ${ui.recPick === card.id && !full ? pickerHtml(card) : ''}
      <p class="bal-reqline" id="bal-recline">${esc(`Hunters need: ${recipeList(now)}`)}</p>`;
  }

  /** "Add new item": a search box over every raw material, grouped; tapping one adds it with a count of 1. */
  function pickerHtml(card) {
    return `<div class="bal-rec-pick" id="bal-rec-pick" role="dialog" aria-label="Add an item to the recipe">
        <div class="bal-rec-pick-top">
          <input id="bal-rec-q" type="search" placeholder="Search materials: scale, iron bar, logs…" value="${esc(ui.recQ)}" autocomplete="off" spellcheck="false" aria-label="Search materials" />
          <button type="button" class="act quiet" data-bal="rec-add-close">Cancel</button>
        </div>
        <div class="bal-rec-options" id="bal-rec-options" role="listbox">${optionsHtml(card)}</div>
      </div>`;
  }

  /** The materials that match the search and are not in the recipe yet. */
  function pickMatches(card) {
    const q = ui.recQ.trim().toLowerCase();
    const have = recipeNow(card);
    return cat.rawItems.filter((r) => have[r.id] == null && (!q || `${r.name} ${r.id} ${r.group}`.toLowerCase().includes(q)));
  }

  function optionsHtml(card) {
    const list = pickMatches(card);
    if (!list.length) return '<p class="empty">No material matches that search.</p>';
    let group = '';
    return list.map((r) => {
      const head = r.group !== group ? `<div class="bal-rec-group">${esc((group = r.group))}</div>` : '';
      return `${head}<button type="button" class="bal-rec-opt" role="option" data-bal="rec-add" data-item="${esc(r.id)}">${thumbHtml(r.thumb, r.name, 32)}<span>${esc(r.name)}</span></button>`;
    }).join('');
  }

  function tradeDetailHtml(card, head) {
    const bound = boundNow(card);
    const mountNote = card.mount ? '<p class="bal-lore">A mount is never sold to a merchant, dropped or disenchanted, whichever you choose here.</p>' : '';
    return `${head}
      <label class="bal-bound-big${bound ? ' is-bound' : ''}"><input type="checkbox" class="bal-bound" data-id="${esc(card.id)}" ${bound ? 'checked' : ''} /> <b>Bound to the hunter</b></label>
      <p class="bal-reqline">${esc(bound
        ? 'Bound: it stays with the hunter who has it. It cannot be traded, listed on the Exchange, or picked up by another hunter when dropped.'
        : 'Tradeable: hunters can trade it, list it on the Exchange, and drop it for another hunter to pick up.')}</p>
      <p class="bal-built">Default: ${esc(boundWord(card.base))} (the game's own rule).${boundEdited(card) ? ' Changed here.' : ''}</p>
      ${mountNote}
      <p class="empty">Saved changes reach World 1 and every game within about a minute. Listings already on the Exchange for an item you bind can no longer be bought; their sellers can cancel them to take the item back.</p>`;
  }

  function detailHtml() {
    if (ui.section === 'gaps') return '<p class="empty">Each line is something the catalog does not finish. Open it to see that creature, drop, or piece.</p>';
    const card = (cat[ui.section] || []).find((c) => c.id === ui.sel[ui.section]);
    if (!card) return '<p class="empty">Pick one from the list.</p>';
    const n = editsOf(card);
    const order = cards();
    const at = order.findIndex((c) => c.id === card.id);
    const head = `<div class="bal-hero">
        <button type="button" class="act quiet bal-back" data-bal="back">← Back</button>
        ${thumbHtml(card.thumb, card.name, 192, true)}
        <div class="bal-hero-text"><h3>${esc(card.name)}</h3><small>${esc(card.id)} · ${esc(subOf(card))}</small>
          <div class="bal-hero-acts">
            <button type="button" class="act quiet" data-bal="step" data-v="-1" ${at <= 0 ? 'disabled' : ''}>Previous</button>
            <button type="button" class="act quiet" data-bal="step" data-v="1" ${at < 0 || at >= order.length - 1 ? 'disabled' : ''}>Next</button>
            ${ui.section === 'trade' ? '' : `<button type="button" class="act" data-bal="make-default" ${n ? '' : 'disabled'} title="Keep these numbers as this ${NOUN[ui.section]}'s defaults">Make these the new default</button>`}
            <button type="button" class="act quiet" data-bal="reset-row" ${n ? '' : 'disabled'}>Reset to default</button>
          </div></div>
      </div>`;
    if (ui.section === 'trade') return tradeDetailHtml(card, head);
    if (ui.section === 'drops') {
      const parts = card.rows.filter((r) => r.section === 'drops');
      const gearRows = card.rows.filter((r) => r.section === 'gearDrops');
      const block = (title, rows) => (rows.length ? `<h4>${title}</h4><div class="bal-drops">${rows.map((r) => dropRowHtml(card, r)).join('')}</div>` : '');
      const empty = !parts.length && !gearRows.length ? '<p class="empty">No parts and no whole-gear drops. A kill still leaves bones.</p>' : '';
      return `${head}${dossierHtml(card)}${block('Parts', parts)}${block('Gear', gearRows)}${empty}`;
    }
    const fields = ui.section === 'monsters' ? MONSTER_FIELDS : GEAR_FIELDS;
    const inputs = Object.entries(fields).filter(([, spec]) => !spec.req && !spec.bonus && !spec.smith).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    const goldMin = ui.section === 'monsters' ? Number(rowDraft('monsters', card.id).goldMin ?? rowDefault('monsters', card.id).goldMin ?? card.base.goldMin) : NaN;
    const goldMax = ui.section === 'monsters' ? Number(rowDraft('monsters', card.id).goldMax ?? rowDefault('monsters', card.id).goldMax ?? card.base.goldMax) : NaN;
    const goldWarn = Number.isFinite(goldMin) && Number.isFinite(goldMax) && goldMin > goldMax
      ? '<p class="bal-warn">Gold min is above gold max. A save raises the max to the min.</p>'
      : '';
    if (ui.section !== 'gear') {
      const fight = card.encounter;
      const note = fight ? `<p class="bal-reqline">${esc(fight.name)} currently gives ${fmt(fight.hp)} HP and ${fmt(fight.blow)} damage before defense. Instance levels replace default health and damage. Explicit edits below scale with the instance.</p>` : '';
      return `${head}${note}${dossierHtml(card)}<div class="bal-fields">${inputs}</div>${goldWarn}`;
    }
    const reqs = Object.entries(fields).filter(([, spec]) => spec.req).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    const bonuses = Object.entries(fields).filter(([, spec]) => spec.bonus).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    const smith = card.base.reqSmith != null
      ? `<h4>Crafting <small>${(CRAFTS[card.craft] || CRAFTS.smithing)[0]} level a hunter needs to see this piece at ${(CRAFTS[card.craft] || CRAFTS.smithing)[1]} and make it (1–99)</small></h4>
      <div class="bal-fields bal-smith">${fieldHtml(ui.section, card.id, 'reqSmith', fields.reqSmith, card.base.reqSmith)}</div>`
      : '<h4>Crafting <small>not crafted (a drop or starter piece), so it has no crafting level</small></h4>';
    const peers = setPeers(card);
    const setBtn = peers.length
      ? `<button type="button" class="act quiet bal-set-reqs" data-bal="reqs-to-set" title="Every other piece of this set gets the same five requirement levels">Use these requirements for the whole ${esc(cat.setNames?.[card.set] || card.set)} set (${peers.length} other piece${peers.length === 1 ? '' : 's'})</button>`
      : '';
    const follows = card.at ? `<p class="bal-reqline">${esc(`From ${card.at.name}, level ${card.at.level}: the defaults below are its stats at that level. A number you type here is used instead.`)}</p>` : '';
    const statsTitle = card.type === 'weapon' ? 'Weapon stats' : 'Stats';
    return `${head}
      <h4>${statsTitle} <small>what it does in a fight; blank = the default shown under the box</small></h4>
      ${follows}
      <div class="bal-fields">${inputs}</div>
      <h4>Requirements <small>level a hunter needs in each stat to wear or wield it (0 = none). Hunters below it cannot put it on, and anyone wearing it takes it off when it is raised.</small></h4>
      <div class="bal-fields bal-reqs">${reqs}</div>
      <p class="bal-reqline" id="bal-reqline">${esc(reqLine(card))}</p>
      ${setBtn}
      ${smith}
      ${recipeHtml(card)}
      <h4>Bonuses <small>added to the wearer's stats while it is worn (0 = none)</small></h4>
      <div class="bal-fields bal-bonus">${bonuses}</div>
      ${dossierHtml(card) ? `<details class="bal-about"><summary>About this piece: description, set and drops</summary>${dossierHtml(card)}</details>` : ''}`;
  }

  /**
   * A change line as a person reads it: "Orc Scout Blade · Strength level: 0 → 30" instead of
   * "gear.orcblade.reqLevel: default -> 30". Lines it does not know (spawns, resources, portals) stay as they are.
   */
  function readable(line) {
    const bd = /^bound\.(gear|material|good|stock)\.([a-z0-9_]+): (\w+) -> (\w+)$/.exec(String(line));
    if (bd) {
      const card = tradeCard(`${bd[1]}:${bd[2]}`);
      const word = (w) => (w === 'default' ? `${boundWord(card?.base ?? false)} (default)` : w === 'bound' ? 'Bound to the hunter' : 'Tradeable');
      return `${card?.name || bd[2]} (${TRADE_KIND[bd[1]]}) · ${word(bd[3])} → ${word(bd[4])}`;
    }
    const x = /^xpRate: (.+)x -> (.+)x$/.exec(String(line));
    if (x) return `Skill XP rate: ${x[1]}× → ${x[2]}×${Number(x[2]) > 1 ? ' (double XP on)' : ' (double XP off)'}`;
    const r = /^(defaults\.)?recipes\.([a-z0-9_]+): (.+) -> (.+)$/.exec(String(line));
    if (r) {
      const [, def, id, a, b] = r;
      const card = cat.gear.find((c) => c.id === id);
      const named = (text) => (text === 'default'
        ? `${recipeList(def ? card?.recipe : (draft.defaults?.recipes?.[id] || card?.recipe)) || 'none'} (default)`
        : text.split(', ').map((part) => {
          const [item, n] = part.split('×');
          return `${itemName(item)} ×${n}`;
        }).join(', '));
      return `${def ? 'New default · ' : ''}${card?.name || id} · Recipe: ${named(a)} → ${named(b)}`;
    }
    const m = /^(defaults\.)?(monsters|gear|drops|gearDrops)\.([a-z0-9_]+)\.([A-Za-z0-9_]+): (.+) -> (.+)$/.exec(String(line));
    if (!m) return String(line);
    const [, def, sec, id, f, a, b] = m;
    const prefix = def ? 'New default · ' : '';
    if (sec === 'drops' || sec === 'gearDrops') {
      const card = cat.drops.find((c) => c.id === id);
      const row = card?.rows.find((r) => r.section === sec && r.item === f);
      const pct = (v) => (v === 'default' ? `${fmt((row?.base ?? 0) * 100)}%` : `${fmt(Number(v) * 100)}%`);
      return `${prefix}${card?.name || id} drops ${row?.name || f}: ${pct(a)} → ${pct(b)}`;
    }
    const card = cat[sec].find((c) => c.id === id);
    const spec = (sec === 'monsters' ? MONSTER_FIELDS : GEAR_FIELDS)[f];
    const before = (v) => (v === 'default' ? fmt(rowDefault(sec, id)[f] ?? card?.base?.[f] ?? 0) : v);
    return `${prefix}${card?.name || id} · ${labelOf(sec, f, spec)}: ${before(a)} → ${before(b)}`;
  }

  function logHtml() {
    if (!log.length) return '<p class="empty">No balance changes yet.</p>';
    return log.slice(0, 12).map((e) => `<div class="recent pass-code-row"><b>v${esc(e.version)} · ${esc(e.by_email)}</b><span>${esc(new Date(e.at).toLocaleString())}</span><em>${esc((e.changes || []).slice(0, 3).map(readable).join('; '))}${(e.changes || []).length > 3 ? ' …' : ''}</em></div>`).join('');
  }

  /* ---------------------------------- shell --------------------------------- */
  function saveBarHtml() {
    const n = dirty();
    return `<span class="bal-count-now">${n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'No unsaved changes'}</span>
      <button type="button" class="act" data-bal="save" ${n && !ui.saving ? '' : 'disabled'}>${ui.saving ? 'Saving…' : 'Save'}</button>
      <button type="button" class="act quiet" data-bal="discard" ${n ? '' : 'disabled'}>Discard</button>
      <span class="bal-msg ${ui.error ? 'bad' : ''}" role="status">${esc(ui.error || ui.message)}</span>`;
  }

  /** The double XP switch: saved on its own the moment it is flipped, whatever else is being edited. */
  function xpHtml() {
    const on = cleanXpRate(saved.xpRate) > 1;
    return `<div class="bal-xp-text"><b>2× XP is ${on ? 'ON' : 'off'}</b><span>${on
      ? 'Every hunter earns double skill XP (gathering, crafting, combat, quests) on World 1 and in solo play.'
      : 'Turn it on to give every hunter double skill XP. It goes live within about a minute, no release needed.'}</span></div>
      <button type="button" class="act${on ? ' warn' : ''}" data-bal="xp-toggle" aria-pressed="${on ? 'true' : 'false'}" ${ui.saving ? 'disabled' : ''}>${on ? 'Turn 2× XP off' : 'Turn 2× XP on'}</button>`;
  }

  /** A drop-down that does what a row of chips did: `act` is the same data-bal action the chips carried. */
  function pick(act, label, options, value) {
    return `<label class="bal-pick"><span>${esc(label)}</span><select class="pick" data-bal="${act}" aria-label="${esc(label)}">${options.map(([id, text]) => `<option value="${esc(id)}"${value === id ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  }

  function topHtml() {
    const tabs = pick('section', 'Sheet', SECTIONS.map(([id, label]) => [id, id === 'gaps' ? `Gaps (${cat.gaps.length})` : label]), ui.section);
    const bandTabs = ui.section === 'monsters' || ui.section === 'drops'
      ? pick('band', 'Level', [['all', 'All levels'], ['1', '1–10'], ['11', '11–40'], ['41', '41–120'], ['121', '121+']].map(([id, label]) => {
        const n = (cat[ui.section] || []).filter((c) => id === 'all' || bandOf(c) === id).length;
        return [id, `${label} (${n})`];
      }), ui.band)
      : '';
    const gearTabs = ui.section === 'gear'
      ? pick('gear-tab', 'Gear', [['all', 'All'], ['weapon', 'Weapons'], ['armor', 'Armor'], ['trinket', 'Trinkets']].map(([id, label]) => {
        const n = id === 'all' ? cat.gear.length : cat.gear.filter((g) => g.type === id).length;
        return [id, `${label} (${n})`];
      }), ui.type)
      : '';
    const pool = ui.section === 'gear' ? cat.gear.filter((g) => ui.type === 'all' || g.type === ui.type) : [];
    const kinds = pool.length
      ? [...new Set(pool.map((g) => g.sub).filter(Boolean))].sort((a, b) => a.localeCompare(b))
      : [];
    const kind = kinds.length
      ? `<select id="bal-kind" aria-label="Gear kind"><option value="all"${ui.kind === 'all' ? ' selected' : ''}>All kinds</option>${kinds.map((k) => `<option value="${esc(k)}"${ui.kind === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>`
      : '';
    const tradeTabs = ui.section === 'trade'
      ? pick('trade-kind', 'Items', [['all', 'All'], ['gear', 'Gear'], ['material', 'Monster parts'], ['good', 'Bag goods'], ['stock', 'Potions']].map(([id, label]) => {
        const n = id === 'all' ? cat.trade.length : cat.trade.filter((c) => c.kind === id).length;
        return [id, `${label} (${n})`];
      }), ui.tradeKind)
        + pick('trade-show', 'Show', [['all', 'Bound and tradeable'], ['bound', 'Bound only'], ['tradeable', 'Tradeable only']], ui.tradeShow)
      : '';
    const tradeBulk = ui.section === 'trade'
      ? `<span class="bal-bulk"><button type="button" class="act quiet" data-bal="bound-all" data-v="1">Bind all shown</button>
        <button type="button" class="act quiet" data-bal="bound-all" data-v="0">Make all shown tradeable</button></span>`
      : '';
    const sort = ui.section === 'monsters' || ui.section === 'gear'
      ? `<select id="bal-sort" aria-label="Sort">${(ui.section === 'monsters'
        ? [['level', 'Level'], ['hp', 'Health'], ['dmg', 'Damage'], ['gold', 'Gold'], ['name', 'Name']]
        : [['', 'Catalog order'], ['name', 'Name'], ['power', 'Power'], ['smith', 'Smithing'], ['req', 'Requirement level']]
      ).map(([id, label]) => `<option value="${id}"${ui.sort === id ? ' selected' : ''}>${label}</option>`).join('')}</select>`
      : '';
    return `<div class="bal-seg">${tabs}${bandTabs}${gearTabs}${tradeTabs}</div>
      <input id="bal-q" type="search" placeholder="Search name, part, habitat…" value="${esc(ui.q)}" autocomplete="off" spellcheck="false" aria-label="Search" />
      ${kind}
      ${sort}
      <label class="bal-check"><input id="bal-changed" type="checkbox" ${ui.changedOnly ? 'checked' : ''} /> Changed only</label>
      ${ui.section === 'trade' ? tradeBulk : `<label class="bal-check"><input id="bal-gaps" type="checkbox" ${ui.gapsOnly ? 'checked' : ''} /> Missing only</label>`}`;
  }

  function draw() {
    root.className = `balance-root pane-${ui.pane}`;
    root.innerHTML = `<div class="bal-xp mg-frame${cleanXpRate(saved.xpRate) > 1 ? ' on' : ''}" id="bal-xp">${xpHtml()}</div>
      <div class="bal-top mg-frame">${topHtml()}</div>
      <div class="bal-main">
        <div class="bal-list-col"><div class="bal-list" id="bal-list">${listHtml()}</div></div>
        <div class="bal-detail-col"><div class="bal-detail mg-frame" id="bal-detail">${detailHtml()}</div></div>
      </div>
      <div class="bal-save mg-frame" id="bal-save">${saveBarHtml()}</div>
      <details class="bal-extra mg-frame"><summary>More: audit log and reset</summary>
        <p class="empty">Change a number to override its default; clear the box (or tap ↺) to go back to the default. "Make these the new default" keeps the current numbers as the defaults, so a reset comes back to them. Saved changes reach World 1 and every hunter in the game within about a minute. Right now: ${countStatOverrides(sanitizeStatOverrides(saved))} overrides and ${countStatDefaults(sanitizeStatOverrides(saved))} custom defaults (version ${version}).</p>
        <div class="bal-extra-acts">
          <button type="button" class="act" data-bal="make-default-all" ${numbersIn(draft) ? '' : 'disabled'}>Make all current numbers the new defaults</button>
          <button type="button" class="act quiet" data-bal="reset-all" ${numbersIn(draft) ? '' : 'disabled'}>Reset every override to its default</button>
        </div>
        <div class="recents">${logHtml()}</div>
      </details>`;
    hydrate(root);
  }

  function drawList() {
    const el = root.querySelector('#bal-list');
    if (el) {
      el.innerHTML = listHtml();
      hydrate(el);
    }
  }
  function drawDetail() {
    const el = root.querySelector('#bal-detail');
    if (el) {
      el.innerHTML = detailHtml();
      hydrate(el);
    }
  }
  function drawSave() {
    const el = root.querySelector('#bal-save');
    if (el) el.innerHTML = saveBarHtml();
  }
  function drawSelection() {
    drawList();
    drawDetail();
    root.className = `balance-root pane-${ui.pane}`;
  }

  /** After an edit that does not redraw the screen: the card's "N edited" badge and the row buttons. */
  function refreshBadges(card) {
    const badge = root.querySelector(`.bal-card[data-id="${cssId(card.id)}"] .bal-badge`);
    if (badge) {
      const n = editsOf(card);
      badge.hidden = !n;
      badge.textContent = n ? `${n} edited` : '';
    }
    for (const key of ['reset-row', 'make-default']) root.querySelector(`[data-bal="${key}"]`)?.toggleAttribute('disabled', !editsOf(card));
  }

  /* --------------------------------- events --------------------------------- */
  /** Section, level band or gear type, from its drop-down. */
  function choose(act, value) {
    if (act === 'band') {
      if (!['all', '1', '11', '41', '121'].includes(value)) return;
      ui.band = value;
    } else if (act === 'gear-tab') {
      if (!['all', 'weapon', 'armor', 'trinket'].includes(value)) return;
      ui.type = value;
      const still = ui.type === 'all' || cat.gear.some((g) => g.type === ui.type && g.sub === ui.kind);
      if (!still) ui.kind = 'all';
    } else if (act === 'trade-kind') {
      if (!['all', 'gear', 'material', 'good', 'stock'].includes(value)) return;
      ui.tradeKind = value;
    } else if (act === 'trade-show') {
      if (!['all', 'bound', 'tradeable'].includes(value)) return;
      ui.tradeShow = value;
    } else if (act === 'section') {
      if (!SECTIONS.some(([id]) => id === value)) return;
      ui.section = value;
      if (ui.section === 'monsters' && !['level', 'hp', 'dmg', 'gold', 'name'].includes(ui.sort)) ui.sort = 'level';
      if (ui.section === 'gear' && !['', 'name', 'power', 'smith', 'req'].includes(ui.sort)) ui.sort = '';
    } else return;
    ui.shown = PAGE;
    ui.pane = 'list';
    draw();
  }

  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el.tagName === 'SELECT' && el.dataset.bal) {
      choose(el.dataset.bal, el.value);
      return;
    }
    if (el.classList.contains('bal-bound')) {
      const card = tradeCard(el.dataset.id);
      if (!card) return;
      setBound(card, el.checked);
      ui.message = '';
      ui.error = '';
      refreshTrade(card);
      return;
    }
    if (el.id === 'bal-q') {
      ui.q = el.value;
      ui.shown = PAGE;
      clearTimeout(root._balSearch);
      root._balSearch = setTimeout(() => drawSelection(), 80);
      return;
    }
    if (el.id === 'bal-sort' || el.id === 'bal-kind') {
      if (el.id === 'bal-sort') ui.sort = el.value;
      else ui.kind = el.value;
      ui.shown = PAGE;
      drawSelection();
      return;
    }
    if (el.id === 'bal-changed') {
      ui.changedOnly = el.checked;
      ui.shown = PAGE;
      drawSelection();
      return;
    }
    if (el.id === 'bal-gaps') {
      ui.gapsOnly = el.checked;
      ui.shown = PAGE;
      drawSelection();
      return;
    }
    if (el.id === 'bal-rec-q') {
      ui.recQ = el.value;
      const card = cat.gear.find((c) => c.id === ui.sel.gear);
      const box = root.querySelector('#bal-rec-options');
      if (card && box) {
        box.innerHTML = optionsHtml(card);
        hydrate(box);
      }
      return;
    }
    if (el.classList.contains('bal-rec-in')) {
      const card = cat.gear.find((c) => c.id === el.dataset.id);
      const n = Number(el.value);
      // A half-typed or out-of-range number waits; the box keeps what was typed until it is a whole 1–999.
      if (!card || el.value.trim() === '' || !Number.isInteger(n) || n < RECIPE_QTY.min || n > RECIPE_QTY.max) {
        el.closest('.bal-rec-row')?.classList.add('bad');
        return;
      }
      el.closest('.bal-rec-row')?.classList.remove('bad');
      const next = { ...recipeNow(card), [el.dataset.item]: n };
      setRecipe(card, next);
      const was = recipeDefault(card)[el.dataset.item];
      const row = el.closest('.bal-rec-row');
      row?.classList.toggle('changed', was !== n);
      const note = row?.querySelector('.bal-rec-name small');
      const text = was == null ? 'new' : was !== n ? `was ×${was}` : '';
      if (note) note.textContent = text;
      else if (text && row) row.querySelector('.bal-rec-name')?.insertAdjacentHTML('beforeend', `<small>${esc(text)}</small>`);
      const line = root.querySelector('#bal-recline');
      if (line) line.textContent = `Hunters need: ${recipeList(recipeNow(card))}`;
      root.querySelector('[data-bal="rec-reset"]')?.toggleAttribute('disabled', !draft.recipes?.[card.id]);
      ui.message = '';
      ui.error = '';
      drawSave();
      refreshBadges(card);
      return;
    }
    if (!el.classList.contains('bal-in')) return;
    const { sec, id, f } = el.dataset;
    const base = Number(el.dataset.base);
    const raw = el.value.trim();
    const scale = el.dataset.pct ? 100 : 1;
    const value = raw === '' ? null : Number(raw) / scale;
    draft[sec] = draft[sec] || {};
    const row = (draft[sec][id] = draft[sec][id] || {});
    if (value == null || !Number.isFinite(value) || Math.abs(value - base) < 1e-9) delete row[f];
    else row[f] = value;
    if (!Object.keys(row).length) delete draft[sec][id];
    const changed = value != null && Number.isFinite(value) && Math.abs(value - base) >= 1e-9;
    el.classList.toggle('changed', changed);
    el.closest('.bal-field, .bal-drop')?.classList.toggle('changed', changed);
    ui.message = '';
    ui.error = '';
    // Only the counters change, so typing is never interrupted.
    drawSave();
    const card = cat[ui.section].find((c) => c.id === id);
    const badge = root.querySelector(`.bal-card[data-id="${cssId(id)}"] .bal-badge`);
    if (card && badge) {
      const n = editsOf(card);
      badge.hidden = !n;
      badge.textContent = n ? `${n} edited` : '';
    }
    // The card's stat line follows the box too.
    const scan = card && root.querySelector(`.bal-card[data-id="${cssId(id)}"] .bal-scan`);
    if (scan) scan.textContent = scanOf(card);
    // The level (or a piece's Smithing level) in the card and the header follows the box; the list re-sorts on its next redraw.
    if (card && (ui.section === 'monsters' || (ui.section === 'gear' && f === 'reqSmith'))) {
      const sub = root.querySelector(`.bal-card[data-id="${cssId(id)}"] .bal-card-text small`);
      if (sub) sub.textContent = subOf(card);
      const head = root.querySelector('.bal-hero-text small');
      if (head) head.textContent = `${card.id} · ${subOf(card)}`;
    }
    if (card && ui.section === 'gear') {
      const line = root.querySelector('#bal-reqline');
      if (line) line.textContent = reqLine(card);
      const sub = root.querySelector(`.bal-card[data-id="${cssId(id)}"] .bal-card-text small`);
      if (sub) sub.textContent = subOf(card);
    }
    for (const key of ['reset-row', 'make-default']) root.querySelector(`[data-bal="${key}"]`)?.toggleAttribute('disabled', !(card && editsOf(card)));
  });

  root.addEventListener('click', async (event) => {
    // A Bound check box toggles on its own (the input handler keeps the draft); it never opens the card.
    if (event.target.closest('.bal-bound-wrap, .bal-bound-big')) return;
    const btn = event.target.closest('[data-bal]');
    if (!btn || btn.tagName === 'SELECT') return;
    event.stopPropagation();
    const act = btn.dataset.bal;
    if (act === 'xp-toggle') {
      if (ui.saving) return;
      const turnOn = cleanXpRate(saved.xpRate) <= 1;
      if (!confirm(turnOn
        ? 'Turn on 2× XP for every hunter? World 1 and every game pick it up within about a minute.'
        : 'Turn 2× XP off? Hunters go back to normal skill XP within about a minute.')) return;
      // Only the switch is saved: what was last saved, with the new rate. Other edits in progress stay unsaved.
      const next = sanitizeStatOverrides({ ...clone(saved), xpRate: turnOn ? 2 : 1 });
      ui.saving = true;
      ui.error = '';
      drawSave();
      try {
        const result = await saveStats(session, next, version);
        saved = sanitizeStatOverrides(result.overrides);
        followInstances();
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        if (cleanXpRate(saved.xpRate) !== cleanXpRate(next.xpRate)) {
          ui.error = 'The server did not keep the 2× XP switch. The admin service needs updating (deploy the admin function) before it can be saved.';
        } else {
          ui.message = turnOn ? `2× XP is on (version ${version}). Live within about a minute.` : `2× XP is off (version ${version}). Live within about a minute.`;
        }
        if (cleanXpRate(saved.xpRate) > 1) draft.xpRate = saved.xpRate;
        else delete draft.xpRate;
        const fresh = await loadStats(session).catch(() => null);
        if (fresh) log = fresh.log || log;
      } catch (err) {
        ui.error = err.message || 'The 2× XP switch could not be saved.';
      }
      ui.saving = false;
      draw();
    } else if (act === 'step') {
      const list = cards();
      const i = list.findIndex((c) => c.id === ui.sel[ui.section]);
      const next = list[i + Number(btn.dataset.v)];
      if (!next) return;
      ui.sel[ui.section] = next.id;
      ui.pane = 'detail';
      drawSelection();
    } else if (act === 'goto') {
      const section = btn.dataset.v === 'drops' ? 'drops' : btn.dataset.v;
      const id = btn.dataset.id;
      ui.shown = PAGE;
      if (cat[section]?.some((c) => c.id === id)) {
        ui.section = section;
        ui.sel[section] = id;
        ui.pane = 'detail';
      } else {
        ui.section = 'drops';
        ui.q = id;
        ui.pane = 'list';
      }
      draw();
    } else if (act === 'band' || act === 'gear-tab' || act === 'section') {
      choose(act, btn.dataset.v);
    } else if (act === 'pick') {
      ui.sel[ui.section] = btn.dataset.id;
      ui.pane = 'detail';
      drawSelection();
      root.querySelector('#bal-detail')?.scrollIntoView?.({ block: 'nearest' });
    } else if (act === 'back') {
      ui.pane = 'list';
      root.className = `balance-root pane-${ui.pane}`;
    } else if (act === 'more') {
      ui.shown += PAGE;
      drawList();
    } else if (act === 'reset-field') {
      const { sec, id, f } = btn.dataset;
      if (draft[sec]?.[id]) {
        delete draft[sec][id][f];
        if (!Object.keys(draft[sec][id]).length) delete draft[sec][id];
      }
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'bound-all') {
      const on = btn.dataset.v === '1';
      const list = cards();
      if (!list.length) return;
      if (!confirm(`${on ? 'Bind' : 'Make tradeable'} all ${list.length} item${list.length === 1 ? '' : 's'} shown? Save to make it live.`)) return;
      for (const c of list) setBound(c, on);
      ui.message = `${list.length} item${list.length === 1 ? '' : 's'} ${on ? 'bound to the hunter' : 'made tradeable'}. Save to make it live.`;
      ui.error = '';
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'reset-row' && ui.section === 'trade') {
      const card = tradeCard(ui.sel.trade);
      if (!card) return;
      setBound(card, card.base);
      refreshTrade(card);
      drawList();
    } else if (act === 'reset-row') {
      const id = ui.sel[ui.section];
      for (const sec of sectionsOf()) if (draft[sec]) delete draft[sec][id];
      if (ui.section === 'gear' && draft.recipes) delete draft.recipes[id];
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'rec-add-open' || act === 'rec-add-close') {
      ui.recPick = act === 'rec-add-open' && ui.recPick !== ui.sel.gear ? ui.sel.gear : '';
      ui.recQ = '';
      drawDetail();
      if (ui.recPick) {
        root.querySelector('#bal-rec-pick')?.scrollIntoView?.({ block: 'center' });
        root.querySelector('#bal-rec-q')?.focus({ preventScroll: true });
      }
      else root.querySelector('[data-bal="rec-add-open"]')?.focus();
    } else if (act === 'rec-add' || act === 'rec-remove' || act === 'rec-reset') {
      const card = cat.gear.find((c) => c.id === ui.sel.gear);
      if (!card?.recipe) return;
      const item = btn.dataset.item;
      if (act === 'rec-reset') {
        if (draft.recipes) delete draft.recipes[card.id];
      } else if (act === 'rec-add') {
        setRecipe(card, { ...recipeNow(card), [item]: recipeDefault(card)[item] || 1 });
        ui.recPick = '';
        ui.recQ = '';
      } else {
        const next = { ...recipeNow(card) };
        delete next[item];
        setRecipe(card, next);
      }
      ui.message = act === 'rec-add' ? `${itemName(item)} added to the recipe. Set how many, then save.` : '';
      ui.error = '';
      drawList();
      drawDetail();
      drawSave();
      if (act === 'rec-add') root.querySelector(`.bal-rec-in[data-item="${cssId(item)}"]`)?.select();
    } else if (act === 'reqs-to-set') {
      const card = cat.gear.find((c) => c.id === ui.sel.gear);
      if (!card) return;
      const n = reqsToSet(card);
      const name = cat.setNames?.[card.set] || card.set;
      ui.message = n ? `${n} other piece${n === 1 ? '' : 's'} of ${name} now ask${n === 1 ? 's' : ''} for the same levels. Save to make it live.` : `Every piece of ${name} already asks for these levels.`;
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'make-default') {
      const card = cat[ui.section].find((c) => c.id === ui.sel[ui.section]);
      if (!card) return;
      makeDefault(card);
      ui.message = 'Kept as the new default. Save to make it live.';
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'make-default-all') {
      if (!confirm('Make every changed number the new default? A reset will then come back to these numbers. Save to make it live.')) return;
      const keep = ui.section;
      for (const sec of ['monsters', 'gear', 'drops']) {
        ui.section = sec;
        for (const card of cat[sec]) makeDefault(card);
      }
      ui.section = keep;
      ui.message = 'All current numbers kept as the new defaults. Save to make it live.';
      draw();
    } else if (act === 'discard') {
      draft = clone(saved);
      ui.message = '';
      draw();
    } else if (act === 'reset-all') {
      if (!confirm('Clear every override, so each number and recipe goes back to its default? Placed spawn points, resource nodes, portals, instance levels and the bound or tradeable choices are kept. Save to make it live.')) return;
      draft = { ...placedOf(draft), monsters: {}, gear: {}, drops: {}, gearDrops: {}, recipes: {}, defaults: draft.defaults || {} };
      draw();
    } else if (act === 'save') {
      const next = sanitizeStatOverrides(draft);
      const lines = describeStatChanges(saved, next);
      if (!lines.length || ui.saving) return;
      if (!confirm(`Save ${lines.length}${lines.length >= 40 ? '+' : ''} change(s) to the live game?\n\n${lines.slice(0, 12).map(readable).join('\n')}${lines.length > 12 ? '\n…' : ''}\n\nWorld 1 and every hunter in the game pick it up within about a minute.`)) return;
      ui.saving = true;
      ui.error = '';
      drawSave();
      try {
        const result = await saveStats(session, next, version);
        saved = sanitizeStatOverrides(result.overrides);
        followInstances();
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        // What the server kept, against what was sent: an older admin service drops a section it does not know.
        const lost = describeStatChanges(saved, next);
        draft = lost.length ? clone(next) : clone(saved);
        ui.message = result.unchanged ? 'Nothing had changed.' : `Saved as version ${version}. World 1 and every hunter in the game pick it up within about a minute.`;
        if (lost.length) ui.error = `Saved as version ${version}, but the server did not keep ${lost.length} change${lost.length === 1 ? '' : 's'} (${lost.slice(0, 2).map(readable).join('; ')}). The admin service needs updating before these can be saved; they are still here, unsaved.`;
        const fresh = await loadStats(session).catch(() => null);
        if (fresh) log = fresh.log || log;
      } catch (err) {
        ui.error = err.message || 'The balance could not be saved.';
        if (err.code === 'denied') ui.error = err.message;
      }
      ui.saving = false;
      draw();
    }
  });

  // The material search: Enter adds the first match, Escape closes it.
  root.addEventListener('keydown', (event) => {
    if (event.target?.id !== 'bal-rec-q') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      root.querySelector('[data-bal="rec-add-close"]')?.click();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      root.querySelector('#bal-rec-options .bal-rec-opt')?.click();
    }
  });

  root.addEventListener('bal-key', (event) => {
    const key = event.detail;
    if (key === 'Escape') {
      if (ui.pane === 'detail') {
        ui.pane = 'list';
        root.className = `balance-root pane-${ui.pane}`;
      }
      return;
    }
    const dir = key === 'j' || key === 'J' || key === 'ArrowDown' ? 1 : key === 'k' || key === 'K' || key === 'ArrowUp' ? -1 : 0;
    if (!dir || ui.section === 'gaps') return;
    const list = cards();
    if (!list.length) return;
    const i = list.findIndex((c) => c.id === ui.sel[ui.section]);
    const next = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i) + dir))];
    if (!next || next.id === ui.sel[ui.section]) return;
    ui.sel[ui.section] = next.id;
    drawSelection();
    root.querySelector('.bal-card.on')?.scrollIntoView?.({ block: 'nearest' });
  });
  root.addEventListener('bal-focus', (event) => focusMonster(event.detail));

  function focusMonster(id) {
    if (!id || !cat.monsters.some((m) => m.id === id)) return;
    ui.section = 'monsters';
    ui.band = 'all';
    ui.q = '';
    ui.sel.monsters = id;
    ui.pane = 'detail';
    ui.shown = PAGE;
    draw();
  }

  draw();
  if (focusId) focusMonster(focusId);
}

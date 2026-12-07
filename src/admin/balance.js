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
 * also make the current numbers the new defaults: they are kept in the document's `defaults` layer, a reset goes
 * back to them, and "Restore original" goes back to the built-in numbers.
 *
 * This screen owns its own DOM (it is never redrawn behind the master's back), so an edit in progress survives
 * the ledger's live refresh.
 */
import { loadStats, saveStats } from './api.js';
import { GEAR_BONUS_FIELDS, GEAR_FIELDS, GEAR_REQ_FIELDS, MONSTER_FIELDS, describeStatChanges, sanitizeStatOverrides, countStatOverrides, countStatDefaults } from '../../supabase/functions/_shared/statBounds.js';
import { describeBalance, gapKind, gearGroup, levelBand } from './balanceAudit.js';
import { esc } from './view.js';

const PAGE = 60;
const SECTIONS = [
  ['monsters', 'Monsters'],
  ['gear', 'Gear'],
  ['drops', 'Drops'],
  ['gaps', 'Gaps'],
];
const NOUN = { monsters: 'monster', gear: 'gear', drops: 'monster' };

let catalogPromise = null;
function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      import('../data/catalog.js'),
      import('../entities/monsters.js'),
      import('../../server/content.js'),
      // The game's own thumbnails. Without them the cards keep a letter, so the sheet still works.
      import('../ui/catalog.js').catch((err) => {
        console.warn('balance: 3D thumbnails unavailable', err);
        return null;
      }),
    ]).then(([cat, mon, srv, thumbs]) => {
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
        // The Smithing level to see and forge it: only pieces the forge makes have one.
        const forged = !g.found && Object.keys(g.recipe || {}).length > 0;
        if (forged) base.reqSmith = Number(g.reqSmith) || 1;
        const group = gearGroup(g);
        return { id: g.id, name: g.name, type: group, sub: g.type === 'weapon' ? (cat.WEAPON_LABEL[g.wtype] || g.wtype) : `${g.slot || 'armor'}`, thumb: thumbOfGear(g), base, dossier: sheet.gear[g.id] };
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
      return { monsters, gear, drops, gaps: sheet.gaps, thumbs };
    });
  }
  return catalogPromise;
}

const clone = (doc) => JSON.parse(JSON.stringify(doc));
const fmt = (n) => (n == null ? '' : String(Math.round(n * 10000) / 10000));
const cssId = (id) => String(id).replace(/["\\]/g, '\\$&');

export async function mountBalance(stage, session) {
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
  const focusId = stage.dataset.balanceFocus || '';
  const focusSection = stage.dataset.balanceSection || 'monsters';
  delete stage.dataset.balanceFocus;
  delete stage.dataset.balanceSection;
  const ui = { section: 'monsters', q: '', type: 'all', kind: 'all', sort: 'level', band: 'all', gapKind: 'all', changedOnly: false, gapsOnly: false, shown: PAGE, sel: {}, pane: 'list', saving: false, message: '', error: '' };
  let saved = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  let log = server.log || [];
  let draft = clone(saved);

  const dirty = () => describeStatChanges(saved, sanitizeStatOverrides(draft)).length;
  const rowDraft = (sec, id) => draft[sec]?.[id] || {};
  const rowDefault = (sec, id) => draft.defaults?.[sec]?.[id] || {};
  const sectionsOf = () => (ui.section === 'drops' ? ['drops', 'gearDrops'] : [ui.section]);
  const defaultsOf = (card, section = ui.section) => {
    const secs = section === 'drops' ? ['drops', 'gearDrops'] : [section];
    return secs.reduce((n, sec) => n + Object.keys(rowDefault(sec, card.id)).length, 0);
  };

  /** The built-in number for one value of a card (drops: the drop chance). */
  function builtIn(sec, card, f) {
    if (sec === 'drops' || sec === 'gearDrops') return card.rows.find((r) => r.section === sec && r.item === f)?.base;
    return card.base[f];
  }

  /** Make a card's current numbers its new defaults: the overrides move into the defaults layer. */
  function makeDefault(card) {
    draft.defaults = draft.defaults || {};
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
  function restoreOriginal(card) {
    for (const sec of sectionsOf()) {
      if (draft.defaults?.[sec]) delete draft.defaults[sec][card.id];
      if (draft[sec]) delete draft[sec][card.id];
    }
  }

  /** How many numbers of this card are edited right now. */
  function editsOf(card, section = ui.section) {
    if (section === 'drops') return Object.keys(draft.drops?.[card.id] || {}).length + Object.keys(draft.gearDrops?.[card.id] || {}).length;
    return Object.keys(rowDraft(section, card.id)).length;
  }

  /** A monster's level as the game will use it: the edit, else its custom default, else the built-in level. */
  const levelOf = (c) => Number(rowDraft('monsters', c.id).level ?? rowDefault('monsters', c.id).level ?? c.base.level) || 0;
  const bandOf = (c) => {
    if (ui.section === 'monsters') return levelBand(levelOf(c));
    const monster = cat.monsters.find((m) => m.id === c.id);
    return levelBand(monster ? levelOf(monster) : c.level);
  };
  /** The card's subtitle: monsters show their current level, not the built-in one. */
  /** A forged piece's Smithing level as the game will use it, the same way. */
  const smithOf = (c) => Number(rowDraft('gear', c.id).reqSmith ?? rowDefault('gear', c.id).reqSmith ?? c.base.reqSmith) || 0;
  const subOf = (c) => {
    if (ui.section === 'monsters') return `Lv ${levelOf(c)}`;
    if (ui.section === 'gear' && c.base.reqSmith != null) return `${c.sub || ''} · Smithing ${smithOf(c)}`;
    return c.sub || '';
  };

  function blobOf(c) {
    const rows = (c.rows || []).map((r) => `${r.name} ${r.item || ''} ${r.note || ''}`).join(' ');
    const d = c.dossier;
    return `${c.name} ${c.id} ${subOf(c)} ${rows} ${(d?.lines || []).join(' ')} ${(d?.gaps || []).join(' ')}`;
  }

  function matches(c, section) {
    const q = ui.q.trim().toLowerCase();
    if (section === 'gear' && ui.type !== 'all' && c.type !== ui.type) return false;
    if (section === 'gear' && ui.kind !== 'all' && c.sub !== ui.kind) return false;
    if ((section === 'monsters' || section === 'drops') && ui.band !== 'all' && bandOf(c) !== ui.band) return false;
    if (q && !blobOf(c).toLowerCase().includes(q)) return false;
    if (ui.changedOnly && !editsOf(c, section) && !defaultsOf(c, section)) return false;
    if (ui.gapsOnly && !c.dossier?.gaps?.length) return false;
    return true;
  }

  function cards() {
    const list = (cat[ui.section] || []).filter((c) => matches(c, ui.section));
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
    } else if (ui.section === 'gear' && ui.sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (ui.section === 'drops') list.sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0) || a.name.localeCompare(b.name));
    return list;
  }

  /** Unsaved rows in a section, for the tab label. */
  function dirtyRows(section) {
    const secs = section === 'drops' ? ['drops', 'gearDrops'] : [section];
    return secs.reduce((n, sec) => n + Object.keys(draft[sec] || {}).length, 0);
  }

  function holes() {
    return cat.gaps.filter((g) => ui.gapKind === 'all' || gapKind(g.text) === ui.gapKind);
  }

  /** Put each card's 3D render in its place. The thumbnails are cached, so redrawing a list is cheap. */
  function hydrate(scope) {
    const t = cat.thumbs;
    for (const el of scope.querySelectorAll('.bal-thumb:not([data-done])')) {
      el.dataset.done = '1';
      if (!t?.renderThumb) continue;
      try {
        const canvas = t.renderThumb({ kind: el.dataset.k, id: el.dataset.i }, Number(el.dataset.px) || 96);
        el.textContent = '';
        el.appendChild(canvas);
      } catch (err) {
        console.warn('balance thumb', el.dataset.i, err);
      }
    }
    try {
      t?.flushThumbs?.(40);
    } catch (err) {
      console.warn('balance thumbs', err);
    }
  }

  const thumbHtml = (thumb, name, px, big = false) => `<span class="bal-thumb${big ? ' big' : ''}" data-k="${esc(thumb.kind)}" data-i="${esc(thumb.id)}" data-px="${px}" aria-hidden="true">${esc(String(name || '?').charAt(0))}</span>`;

  /* ---------------------------------- list ---------------------------------- */
  function ensureSel(list) {
    const cur = ui.sel[ui.section];
    if (!list.length) return null;
    return list.find((c) => c.id === cur) || list[0];
  }

  function gapsHtml() {
    const q = ui.q.trim().toLowerCase();
    const list = holes().filter((g) => !q || `${g.section} ${g.id} ${g.text}`.toLowerCase().includes(q));
    if (!list.length) return '<p class="empty">Nothing is missing.</p>';
    const body = list.slice(0, ui.shown).map((g) => `<button type="button" class="bal-card" data-bal="goto" data-v="${esc(g.section)}" data-id="${esc(g.id)}">
        <span class="bal-card-text"><b>${esc(g.section)}</b><small>${esc(g.text)}</small></span>
      </button>`).join('');
    const left = list.length - ui.shown;
    const more = left > 0
      ? `<button type="button" class="act bal-more-btn" data-bal="more">Show ${Math.min(PAGE, left)} more</button><button type="button" class="act quiet bal-more-btn" data-bal="all">Show all ${list.length}</button>`
      : '';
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
      return `<button type="button" class="bal-card${c.id === sel.id ? ' on' : ''}" data-bal="pick" data-id="${esc(c.id)}">
        ${thumbHtml(c.thumb, c.name, 96)}
        <span class="bal-card-text"><b>${esc(c.name)}</b><small>${esc(subOf(c))}</small>${c.dossier?.scan ? `<small class="bal-scan">${esc(c.dossier.scan)}</small>` : ''}</span>
        <span class="bal-badge" ${n ? '' : 'hidden'}>${n ? `${n} edited` : ''}</span>
        ${defaultsOf(c) ? '<span class="bal-def" title="Has its own defaults">default set</span>' : ''}
      </button>`;
    }).join('');
    const left = list.length - ui.shown;
    const more = left > 0
      ? `<button type="button" class="act bal-more-btn" data-bal="more">Show ${Math.min(PAGE, left)} more</button><button type="button" class="act quiet bal-more-btn" data-bal="all">Show all ${list.length}</button>`
      : '';
    return `${body}${more}<p class="bal-count">${Math.min(ui.shown, list.length)} of ${list.length}</p>`;
  }

  /* --------------------------------- editor --------------------------------- */
  /** The default a value goes back to: the guild master's own default if there is one, else the built-in number. */
  function defaultLine(def, base, unit = '') {
    if (def != null && def !== base) return `default ${esc(fmt(def))}${unit} · original ${esc(fmt(base))}${unit}`;
    return `default ${esc(fmt(base))}${unit}`;
  }

  function fieldHtml(sec, id, f, spec, base) {
    if (base == null) return '';
    const v = rowDraft(sec, id)[f];
    const def = rowDefault(sec, id)[f];
    const dflt = def ?? base;
    const changed = v != null && v !== dflt;
    return `<div class="bal-field${changed ? ' changed' : ''}${def != null ? ' has-default' : ''}">
      <label for="bal-${esc(f)}">${esc(spec.label)}</label>
      <div class="bal-field-row">
        <input id="bal-${esc(f)}" class="bal-in${changed ? ' changed' : ''}" type="number" inputmode="decimal" min="${spec.min}" max="${spec.max}" step="${spec.step || 1}" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" data-base="${dflt}" value="${v == null ? '' : esc(fmt(v))}" placeholder="${esc(fmt(dflt))}" />
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" title="Back to the default" aria-label="Reset ${esc(spec.label)}">↺</button>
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
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${r.section}" data-id="${esc(card.id)}" data-f="${esc(r.item)}" title="Back to the built-in value" aria-label="Reset ${esc(r.name)}">↺</button>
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

  function detailHtml() {
    if (ui.section === 'gaps') return '<p class="empty">Each line is something the catalog does not finish. Open it to see that creature, drop, or piece.</p>';
    const card = (cat[ui.section] || []).find((c) => c.id === ui.sel[ui.section]);
    if (!card) return '<p class="empty">Pick one from the list.</p>';
    const n = editsOf(card);
    const d = defaultsOf(card);
    const order = cards();
    const at = order.findIndex((c) => c.id === card.id);
    const head = `<div class="bal-hero">
        <button type="button" class="act quiet bal-back" data-bal="back">← Back</button>
        ${thumbHtml(card.thumb, card.name, 192, true)}
        <div class="bal-hero-text"><h3>${esc(card.name)}</h3><small>${esc(card.id)} · ${esc(subOf(card))}</small>
          <div class="bal-hero-acts">
            <button type="button" class="act quiet" data-bal="step" data-v="-1" ${at <= 0 ? 'disabled' : ''}>Previous</button>
            <button type="button" class="act quiet" data-bal="step" data-v="1" ${at < 0 || at >= order.length - 1 ? 'disabled' : ''}>Next</button>
            <button type="button" class="act quiet" data-bal="hole" data-v="1" ${holes().some((g) => g.section === ui.section) ? '' : 'disabled'} title="Next hole in this list (n)">Next hole</button>
            <button type="button" class="act" data-bal="make-default" ${n ? '' : 'disabled'} title="Keep these numbers as this ${NOUN[ui.section]}'s defaults">Make these the new default</button>
            <button type="button" class="act quiet" data-bal="reset-row" ${n ? '' : 'disabled'}>Reset to default</button>
            <button type="button" class="act quiet" data-bal="restore-row" ${d || n ? '' : 'disabled'}>Restore original</button>
          </div></div>
      </div>`;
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
    if (ui.section !== 'gear') return `${head}${dossierHtml(card)}<div class="bal-fields">${inputs}</div>${goldWarn}`;
    const reqs = Object.entries(fields).filter(([, spec]) => spec.req).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    const bonuses = Object.entries(fields).filter(([, spec]) => spec.bonus).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    const smith = card.base.reqSmith != null
      ? `<h4>Forging <small>Smithing level a hunter needs to see this piece at the forge and make it (1–99)</small></h4>
      <div class="bal-fields bal-smith">${fieldHtml(ui.section, card.id, 'reqSmith', fields.reqSmith, card.base.reqSmith)}</div>`
      : '<h4>Forging <small>not made at the forge (a drop or starter piece), so it has no Smithing level</small></h4>';
    return `${head}${dossierHtml(card)}<div class="bal-fields">${inputs}</div>
      ${smith}
      <h4>Bonuses <small>added to the wearer's stats while it is worn (0 = none)</small></h4>
      <div class="bal-fields bal-bonus">${bonuses}</div>
      <h4>Requirements <small>level needed in each stat to use it (0 = none)</small></h4>
      <div class="bal-fields bal-reqs">${reqs}</div>`;
  }

  function logHtml() {
    if (!log.length) return '<p class="empty">No balance changes yet.</p>';
    return log.slice(0, 12).map((e) => `<div class="recent pass-code-row"><b>v${esc(e.version)} · ${esc(e.by_email)}</b><span>${esc(new Date(e.at).toLocaleString())}</span><em>${esc((e.changes || []).slice(0, 3).join('; '))}${(e.changes || []).length > 3 ? ' …' : ''}</em></div>`).join('');
  }

  /* ---------------------------------- shell --------------------------------- */
  function saveBarHtml() {
    const n = dirty();
    const lines = n ? describeStatChanges(saved, sanitizeStatOverrides(draft)) : [];
    const preview = lines[0] ? `<span class="bal-preview" title="${esc(lines.join('\n'))}">${esc(lines[0])}${lines.length > 1 ? ` · +${lines.length - 1}` : ''}</span>` : '';
    return `<span class="bal-count-now">${n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'No unsaved changes'}</span>
      ${preview}
      <button type="button" class="act" data-bal="save" ${n && !ui.saving ? '' : 'disabled'}>${ui.saving ? 'Saving…' : 'Save'}</button>
      <button type="button" class="act quiet" data-bal="discard" ${n ? '' : 'disabled'}>Discard</button>
      <span class="bal-msg ${ui.error ? 'bad' : ''}" role="status">${esc(ui.error || ui.message)}</span>`;
  }

  function topHtml() {
    const tabs = SECTIONS.map(([id, label]) => {
      const edited = id === 'gaps' ? 0 : dirtyRows(id);
      const name = id === 'gaps' ? `Gaps (${holes().length})` : label;
      return `<button type="button" class="chip${ui.section === id ? ' on' : ''}" data-bal="section" data-v="${id}">${name}${edited ? ` · ${edited}` : ''}</button>`;
    }).join('');
    const gapTabs = ui.section === 'gaps'
      ? `<div class="bal-seg bal-gear-tabs" role="tablist" aria-label="Hole kind">${[['all', 'All holes'], ['outlier', 'Outliers'], ['broken', 'Broken'], ['empty', 'Empty'], ['other', 'Other']].map(([id, label]) => {
        const n = id === 'all' ? cat.gaps.length : cat.gaps.filter((g) => gapKind(g.text) === id).length;
        return `<button type="button" class="chip${ui.gapKind === id ? ' on' : ''}" role="tab" aria-selected="${ui.gapKind === id ? 'true' : 'false'}" data-bal="gap-kind" data-v="${id}">${label} (${n})</button>`;
      }).join('')}</div>`
      : '';
    const elsewhere = ui.q.trim() && ui.section !== 'gaps'
      ? SECTIONS.filter(([id]) => id !== 'gaps' && id !== ui.section).map(([id, label]) => {
        const n = (cat[id] || []).filter((c) => matches(c, id)).length;
        return n ? `<button type="button" class="chip" data-bal="section" data-v="${id}">${label} ${n}</button>` : '';
      }).join('')
      : '';
    const bandTabs = ui.section === 'monsters' || ui.section === 'drops'
      ? `<div class="bal-seg bal-gear-tabs" role="tablist" aria-label="Level">${[['all', 'All levels'], ['1', '1–10'], ['11', '11–40'], ['41', '41–120'], ['121', '121+']].map(([id, label]) => {
        const n = (cat[ui.section] || []).filter((c) => id === 'all' || bandOf(c) === id).length;
        return `<button type="button" class="chip${ui.band === id ? ' on' : ''}" role="tab" aria-selected="${ui.band === id ? 'true' : 'false'}" data-bal="band" data-v="${id}">${label} (${n})</button>`;
      }).join('')}</div>`
      : '';
    const gearTabs = ui.section === 'gear'
      ? `<div class="bal-seg bal-gear-tabs" role="tablist" aria-label="Gear">${[['all', 'All'], ['weapon', 'Weapons'], ['armor', 'Armor'], ['trinket', 'Trinkets']].map(([id, label]) => {
        const n = id === 'all' ? cat.gear.length : cat.gear.filter((g) => g.type === id).length;
        return `<button type="button" class="chip${ui.type === id ? ' on' : ''}" role="tab" aria-selected="${ui.type === id ? 'true' : 'false'}" data-bal="gear-tab" data-v="${id}">${label} (${n})</button>`;
      }).join('')}</div>`
      : '';
    const pool = ui.section === 'gear' ? cat.gear.filter((g) => ui.type === 'all' || g.type === ui.type) : [];
    const kinds = pool.length
      ? [...new Set(pool.map((g) => g.sub).filter(Boolean))].sort((a, b) => a.localeCompare(b))
      : [];
    const kind = kinds.length
      ? `<select id="bal-kind" aria-label="Gear kind"><option value="all"${ui.kind === 'all' ? ' selected' : ''}>All kinds</option>${kinds.map((k) => `<option value="${esc(k)}"${ui.kind === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>`
      : '';
    const sort = ui.section === 'monsters' || ui.section === 'gear'
      ? `<select id="bal-sort" aria-label="Sort">${(ui.section === 'monsters'
        ? [['level', 'Level'], ['hp', 'Health'], ['dmg', 'Damage'], ['gold', 'Gold'], ['name', 'Name']]
        : [['', 'Catalog order'], ['name', 'Name'], ['power', 'Power'], ['smith', 'Smithing']]
      ).map(([id, label]) => `<option value="${id}"${ui.sort === id ? ' selected' : ''}>${label}</option>`).join('')}</select>`
      : '';
    return `<div class="bal-seg">${tabs}</div>
      ${bandTabs}
      ${gearTabs}
      ${gapTabs}
      ${elsewhere ? `<div class="bal-hits">Also in ${elsewhere}</div>` : ''}
      <input id="bal-q" type="search" placeholder="Search name, part, habitat…" value="${esc(ui.q)}" autocomplete="off" spellcheck="false" aria-label="Search" />
      ${kind}
      ${sort}
      <label class="bal-check"><input id="bal-changed" type="checkbox" ${ui.changedOnly ? 'checked' : ''} /> Changed only</label>
      <label class="bal-check"><input id="bal-gaps" type="checkbox" ${ui.gapsOnly ? 'checked' : ''} /> Missing only</label>`;
  }

  function draw() {
    root.className = `balance-root pane-${ui.pane}`;
    root.innerHTML = `<div class="bal-top mg-frame">${topHtml()}</div>
      <div class="bal-main">
        <div class="bal-list-col"><div class="bal-list" id="bal-list">${listHtml()}</div></div>
        <div class="bal-detail-col"><div class="bal-detail mg-frame" id="bal-detail">${detailHtml()}</div></div>
      </div>
      <div class="bal-save mg-frame" id="bal-save">${saveBarHtml()}</div>
      <details class="bal-extra mg-frame"><summary>More: audit log and reset</summary>
        <p class="empty">Change a number to override its default; clear the box (or tap ↺) to go back to the default. "Make these the new default" keeps the current numbers as the defaults, so a reset comes back to them; "Restore original" goes back to the game's built-in numbers. Saved changes reach World 1 within a minute and the game within ten. Right now: ${countStatOverrides(sanitizeStatOverrides(saved))} overrides and ${countStatDefaults(sanitizeStatOverrides(saved))} custom defaults (version ${version}).</p>
        <div class="bal-extra-acts">
          <button type="button" class="act" data-bal="make-default-all" ${countStatOverrides(sanitizeStatOverrides(draft)) ? '' : 'disabled'}>Make all current numbers the new defaults</button>
          <button type="button" class="act quiet" data-bal="reset-all" ${countStatOverrides(sanitizeStatOverrides(draft)) ? '' : 'disabled'}>Reset every override to its default</button>
          <button type="button" class="act warn" data-bal="restore-all" ${countStatOverrides(sanitizeStatOverrides(draft)) + countStatDefaults(sanitizeStatOverrides(draft)) ? '' : 'disabled'}>Restore every original built-in number</button>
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

  /* --------------------------------- events --------------------------------- */
  root.addEventListener('input', (event) => {
    const el = event.target;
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
    // The level (or a piece's Smithing level) in the card and the header follows the box; the list re-sorts on its next redraw.
    if (card && (ui.section === 'monsters' || (ui.section === 'gear' && f === 'reqSmith'))) {
      const sub = root.querySelector(`.bal-card[data-id="${cssId(id)}"] .bal-card-text small`);
      if (sub) sub.textContent = subOf(card);
      const head = root.querySelector('.bal-hero-text small');
      if (head) head.textContent = `${card.id} · ${subOf(card)}`;
    }
    for (const key of ['reset-row', 'make-default']) root.querySelector(`[data-bal="${key}"]`)?.toggleAttribute('disabled', !(card && editsOf(card)));
    root.querySelector('[data-bal="restore-row"]')?.toggleAttribute('disabled', !(card && (editsOf(card) || defaultsOf(card))));
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-bal]');
    if (!btn) return;
    event.stopPropagation();
    const act = btn.dataset.bal;
    if (act === 'step') {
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
    } else if (act === 'gap-kind') {
      ui.gapKind = btn.dataset.v;
      ui.shown = PAGE;
      ui.pane = 'list';
      draw();
    } else if (act === 'hole') {
      openHole(Number(btn.dataset.v) || 1);
    } else if (act === 'band') {
      ui.band = btn.dataset.v;
      ui.shown = PAGE;
      ui.pane = 'list';
      draw();
    } else if (act === 'gear-tab') {
      ui.type = btn.dataset.v;
      const still = ui.type === 'all' || cat.gear.some((g) => g.type === ui.type && g.sub === ui.kind);
      if (!still) ui.kind = 'all';
      ui.shown = PAGE;
      ui.pane = 'list';
      draw();
    } else if (act === 'section') {
      ui.section = btn.dataset.v;
      if (ui.section === 'monsters' && !['level', 'hp', 'dmg', 'gold', 'name'].includes(ui.sort)) ui.sort = 'level';
      if (ui.section === 'gear' && !['', 'name', 'power', 'smith'].includes(ui.sort)) ui.sort = '';
      ui.shown = PAGE;
      ui.pane = 'list';
      draw();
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
    } else if (act === 'all') {
      const n = ui.section === 'gaps' ? holes().length : cards().length;
      ui.shown = Math.max(ui.shown, n);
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
    } else if (act === 'reset-row') {
      const id = ui.sel[ui.section];
      for (const sec of sectionsOf()) if (draft[sec]) delete draft[sec][id];
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'make-default' || act === 'restore-row') {
      const card = cat[ui.section].find((c) => c.id === ui.sel[ui.section]);
      if (!card) return;
      if (act === 'make-default') makeDefault(card);
      else restoreOriginal(card);
      ui.message = act === 'make-default' ? 'Kept as the new default. Save to make it live.' : 'Back to the original numbers. Save to make it live.';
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
    } else if (act === 'restore-all') {
      if (!confirm('Put every monster, gear and drop number back to the game\'s original built-in value, and forget the custom defaults? Save to make it live.')) return;
      draft = { monsters: {}, gear: {}, drops: {}, gearDrops: {}, defaults: { monsters: {}, gear: {}, drops: {}, gearDrops: {} } };
      draw();
    } else if (act === 'discard') {
      draft = clone(saved);
      ui.message = '';
      draw();
    } else if (act === 'reset-all') {
      if (!confirm('Clear every override, so each number goes back to its default? Save to make it live.')) return;
      draft = { monsters: {}, gear: {}, drops: {}, gearDrops: {}, defaults: draft.defaults || {} };
      draw();
    } else if (act === 'save') {
      const next = sanitizeStatOverrides(draft);
      const lines = describeStatChanges(saved, next);
      if (!lines.length || ui.saving) return;
      if (!confirm(`Save ${lines.length}${lines.length >= 40 ? '+' : ''} change(s) to the live game?\n\n${lines.slice(0, 8).join('\n')}${lines.length > 8 ? '\n…' : ''}`)) return;
      ui.saving = true;
      ui.error = '';
      drawSave();
      try {
        const result = await saveStats(session, next, version);
        saved = sanitizeStatOverrides(result.overrides);
        version = Number(result.version) || version;
        draft = clone(saved);
        ui.message = result.unchanged ? 'Nothing had changed.' : `Saved as version ${version}. World 1 picks it up within a minute.`;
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

  root.addEventListener('bal-key', (event) => {
    const key = event.detail;
    if (key === 'Escape') {
      if (ui.pane === 'detail') {
        ui.pane = 'list';
        root.className = `balance-root pane-${ui.pane}`;
      }
      return;
    }
    if (key === 'n' || key === 'N' || key === 'p' || key === 'P') {
      openHole(key === 'p' || key === 'P' ? -1 : 1);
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
  root.addEventListener('bal-focus', (event) => {
    const detail = event.detail;
    const id = typeof detail === 'string' ? detail : detail?.id;
    const section = typeof detail === 'string' ? 'monsters' : (detail?.section || 'monsters');
    focusItem(id, section);
  });

  /** Open the next hole in this section. Drops and broken links that are not a card become a search. */
  function openHole(dir) {
    const list = holes().filter((g) => ui.section === 'gaps' || g.section === ui.section);
    if (!list.length) return;
    const cur = ui.section === 'gaps' ? ui.q : ui.sel[ui.section];
    const i = list.findIndex((g) => g.id === cur);
    const next = list[(i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length)];
    if (!next || (list.length === 1 && next.id === cur)) return;
    focusItem(next.id, next.section);
  }

  function focusItem(id, section = 'monsters') {
    if (!id) return;
    const sec = section === 'gear' || section === 'drops' || section === 'gaps' ? section : 'monsters';
    ui.q = '';
    ui.band = 'all';
    ui.shown = PAGE;
    if (sec === 'monsters' && cat.monsters.some((m) => m.id === id)) {
      ui.section = 'monsters';
      ui.sel.monsters = id;
      ui.pane = 'detail';
    } else if (sec === 'gear' && cat.gear.some((g) => g.id === id)) {
      ui.section = 'gear';
      ui.type = 'all';
      ui.sel.gear = id;
      ui.pane = 'detail';
    } else if (sec === 'drops' && cat.drops.some((d) => d.id === id)) {
      ui.section = 'drops';
      ui.sel.drops = id;
      ui.pane = 'detail';
    } else {
      ui.section = sec === 'gear' ? 'gear' : sec === 'drops' ? 'drops' : 'gaps';
      ui.q = id;
      ui.pane = 'list';
    }
    draw();
  }

  draw();
  if (focusId) focusItem(focusId, focusSection);
}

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
 * This screen owns its own DOM (it is never redrawn behind the master's back), so an edit in progress survives
 * the ledger's live refresh.
 */
import { loadStats, saveStats } from './api.js';
import { GEAR_FIELDS, MONSTER_FIELDS, describeStatChanges, sanitizeStatOverrides, countStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { esc } from './view.js';

const PAGE = 60;
const SECTIONS = [
  ['monsters', 'Monsters'],
  ['gear', 'Gear'],
  ['drops', 'Drops'],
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
      const monsters = cat.MONSTERS.filter((m) => defs[m.id]).map((m) => {
        const d = defs[m.id];
        const server = srv.STATS[m.id];
        const base = { hp: d.hp, dmg: d.dmg, speed: d.speed, aggro: d.aggro, level: m.level, goldMin: d.gold?.[0], goldMax: d.gold?.[1] };
        if (server?.respawn != null) base.respawn = server.respawn;
        return { id: m.id, name: m.name, sub: `Lv ${m.level}`, thumb: { kind: 'monster', id: m.id }, base };
      });
      const thumbOfGear = (g) => ({ kind: g?.type === 'weapon' ? 'weapon' : 'armor', id: g?.id });
      const gear = cat.GEAR.map((g) => {
        const base = {};
        if (g.type === 'weapon' && g.item) for (const f of ['dmg', 'reach', 'arc', 'dur', 'hit', 'stam', 'knock']) if (typeof g.item[f] === 'number') base[f] = g.item[f];
        if (g.type === 'armor' && typeof g.def === 'number') base.def = g.def;
        base.reqLevel = g.reqLevel || 0;
        return { id: g.id, name: g.name, type: g.type === 'weapon' ? 'weapon' : 'armor', sub: g.type === 'weapon' ? (cat.WEAPON_LABEL[g.wtype] || g.wtype) : `${g.slot || 'armor'}`, thumb: thumbOfGear(g), base };
      });
      const names = new Map(cat.MONSTERS.map((m) => [m.id, m.name]));
      const monsterThumb = new Map(monsters.map((m) => [m.id, m.thumb]));
      const groups = new Map();
      const group = (type) => {
        if (!groups.has(type)) groups.set(type, { id: type, name: names.get(type) || type, sub: '', thumb: monsterThumb.get(type) || { kind: 'monster', id: type }, rows: [] });
        return groups.get(type);
      };
      for (const [type, list] of Object.entries(cat.DROPS)) {
        for (const d of list) {
          const known = cat.MATERIALS[d.id];
          group(type).rows.push({ section: 'drops', item: d.id, name: known?.name || d.id, kind: 'Part', thumb: { kind: known ? 'material' : 'good', id: d.id }, base: d.chance });
        }
      }
      for (const [type, list] of Object.entries(cat.GEAR_DROPS)) {
        for (const d of list) {
          const g = cat.gearById(d.id);
          group(type).rows.push({ section: 'gearDrops', item: d.id, name: g?.name || d.id, kind: 'Gear', thumb: thumbOfGear(g || { id: d.id }), base: d.chance });
        }
      }
      const drops = [...groups.values()].map((g) => ({ ...g, sub: `${g.rows.length} drop${g.rows.length === 1 ? '' : 's'}` }));
      return { monsters, gear, drops, thumbs };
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
  const ui = { section: 'monsters', q: '', type: 'all', changedOnly: false, shown: PAGE, sel: {}, pane: 'list', saving: false, message: '', error: '' };
  let saved = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  let log = server.log || [];
  let draft = clone(saved);

  const dirty = () => describeStatChanges(saved, sanitizeStatOverrides(draft)).length;
  const rowDraft = (sec, id) => draft[sec]?.[id] || {};

  /** How many numbers of this card are edited right now. */
  function editsOf(card) {
    if (ui.section === 'drops') return Object.keys(draft.drops?.[card.id] || {}).length + Object.keys(draft.gearDrops?.[card.id] || {}).length;
    return Object.keys(rowDraft(ui.section, card.id)).length;
  }

  function cards() {
    const q = ui.q.trim().toLowerCase();
    return cat[ui.section].filter((c) => {
      if (ui.section === 'gear' && ui.type !== 'all' && c.type !== ui.type) return false;
      if (q && !`${c.name} ${c.id} ${c.sub || ''}`.toLowerCase().includes(q)) return false;
      if (ui.changedOnly && !editsOf(c)) return false;
      return true;
    });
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

  function listHtml() {
    const list = cards();
    const sel = ensureSel(list);
    ui.sel[ui.section] = sel?.id;
    if (!list.length) return `<p class="empty">${ui.changedOnly ? 'Nothing is changed here yet.' : 'Nothing matches.'}</p>`;
    const body = list.slice(0, ui.shown).map((c) => {
      const n = editsOf(c);
      return `<button type="button" class="bal-card${c.id === sel.id ? ' on' : ''}" data-bal="pick" data-id="${esc(c.id)}">
        ${thumbHtml(c.thumb, c.name, 96)}
        <span class="bal-card-text"><b>${esc(c.name)}</b><small>${esc(c.sub || '')}</small></span>
        <span class="bal-badge" ${n ? '' : 'hidden'}>${n ? `${n} edited` : ''}</span>
      </button>`;
    }).join('');
    const more = list.length > ui.shown ? `<button type="button" class="act bal-more-btn" data-bal="more">Show more (${list.length - ui.shown} left)</button>` : '';
    return `${body}${more}<p class="bal-count">${Math.min(ui.shown, list.length)} of ${list.length}</p>`;
  }

  /* --------------------------------- editor --------------------------------- */
  function fieldHtml(sec, id, f, spec, base) {
    if (base == null) return '';
    const v = rowDraft(sec, id)[f];
    const changed = v != null && v !== base;
    return `<div class="bal-field${changed ? ' changed' : ''}">
      <label for="bal-${esc(f)}">${esc(spec.label)}</label>
      <div class="bal-field-row">
        <input id="bal-${esc(f)}" class="bal-in${changed ? ' changed' : ''}" type="number" inputmode="decimal" min="${spec.min}" max="${spec.max}" step="${spec.step || 1}" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" data-base="${base}" value="${v == null ? '' : esc(fmt(v))}" placeholder="${esc(fmt(base))}" />
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${sec}" data-id="${esc(id)}" data-f="${esc(f)}" title="Back to the built-in value" aria-label="Reset ${esc(spec.label)}">↺</button>
      </div>
      <small class="bal-built">built-in ${esc(fmt(base))}</small>
    </div>`;
  }

  function dropRowHtml(card, r) {
    const v = draft[r.section]?.[card.id]?.[r.item];
    const changed = v != null && v !== r.base;
    return `<div class="bal-drop${changed ? ' changed' : ''}">
      ${thumbHtml(r.thumb, r.name, 96)}
      <span class="bal-drop-text"><b>${esc(r.name)}</b><small>${esc(r.kind)} · built-in ${esc(fmt(r.base * 100))}%</small></span>
      <span class="bal-field-row">
        <input class="bal-in${changed ? ' changed' : ''}" type="number" inputmode="decimal" min="0" max="100" step="0.1" data-sec="${r.section}" data-id="${esc(card.id)}" data-f="${esc(r.item)}" data-pct="1" data-base="${r.base}" value="${v == null ? '' : esc(fmt(v * 100))}" placeholder="${esc(fmt(r.base * 100))}" aria-label="${esc(r.name)} drop chance percent" />
        <span class="bal-unit">%</span>
        <button type="button" class="bal-undo" data-bal="reset-field" data-sec="${r.section}" data-id="${esc(card.id)}" data-f="${esc(r.item)}" title="Back to the built-in value" aria-label="Reset ${esc(r.name)}">↺</button>
      </span>
    </div>`;
  }

  function detailHtml() {
    const card = cat[ui.section].find((c) => c.id === ui.sel[ui.section]);
    if (!card) return '<p class="empty">Pick one from the list.</p>';
    const n = editsOf(card);
    const head = `<div class="bal-hero">
        <button type="button" class="act quiet bal-back" data-bal="back">← Back</button>
        ${thumbHtml(card.thumb, card.name, 192, true)}
        <div class="bal-hero-text"><h3>${esc(card.name)}</h3><small>${esc(card.id)} · ${esc(card.sub || '')}</small>
          <button type="button" class="act quiet" data-bal="reset-row" ${n ? '' : 'disabled'}>Reset ${NOUN[ui.section]} to built-in</button></div>
      </div>`;
    if (ui.section === 'drops') {
      const parts = card.rows.filter((r) => r.section === 'drops');
      const gearRows = card.rows.filter((r) => r.section === 'gearDrops');
      const block = (title, rows) => (rows.length ? `<h4>${title}</h4><div class="bal-drops">${rows.map((r) => dropRowHtml(card, r)).join('')}</div>` : '');
      return `${head}${block('Parts', parts)}${block('Gear', gearRows)}`;
    }
    const fields = ui.section === 'monsters' ? MONSTER_FIELDS : GEAR_FIELDS;
    const inputs = Object.entries(fields).map(([f, spec]) => fieldHtml(ui.section, card.id, f, spec, card.base[f])).join('');
    return `${head}<div class="bal-fields">${inputs}</div>`;
  }

  function logHtml() {
    if (!log.length) return '<p class="empty">No balance changes yet.</p>';
    return log.slice(0, 12).map((e) => `<div class="recent pass-code-row"><b>v${esc(e.version)} · ${esc(e.by_email)}</b><span>${esc(new Date(e.at).toLocaleString())}</span><em>${esc((e.changes || []).slice(0, 3).join('; '))}${(e.changes || []).length > 3 ? ' …' : ''}</em></div>`).join('');
  }

  /* ---------------------------------- shell --------------------------------- */
  function saveBarHtml() {
    const n = dirty();
    return `<span class="bal-count-now">${n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'No unsaved changes'}</span>
      <button type="button" class="act" data-bal="save" ${n && !ui.saving ? '' : 'disabled'}>${ui.saving ? 'Saving…' : 'Save'}</button>
      <button type="button" class="act quiet" data-bal="discard" ${n ? '' : 'disabled'}>Discard</button>
      <span class="bal-msg ${ui.error ? 'bad' : ''}" role="status">${esc(ui.error || ui.message)}</span>`;
  }

  function topHtml() {
    const tabs = SECTIONS.map(([id, label]) => `<button type="button" class="chip${ui.section === id ? ' on' : ''}" data-bal="section" data-v="${id}">${label}</button>`).join('');
    const type = ui.section === 'gear'
      ? `<select id="bal-type" aria-label="Gear type"><option value="all"${ui.type === 'all' ? ' selected' : ''}>All gear</option><option value="weapon"${ui.type === 'weapon' ? ' selected' : ''}>Weapons</option><option value="armor"${ui.type === 'armor' ? ' selected' : ''}>Armor</option></select>`
      : '';
    return `<div class="bal-seg">${tabs}</div>
      <input id="bal-q" type="search" placeholder="Search…" value="${esc(ui.q)}" autocomplete="off" spellcheck="false" aria-label="Search" />
      ${type}
      <label class="bal-check"><input id="bal-changed" type="checkbox" ${ui.changedOnly ? 'checked' : ''} /> Changed only</label>`;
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
        <p class="empty">Change a number to override the built-in value; clear the box (or tap ↺) to go back to the built-in value. Saved changes reach World 1 within a minute and the game within ten. ${countStatOverrides(sanitizeStatOverrides(saved))} values are overridden right now (version ${version}).</p>
        <button type="button" class="act warn" data-bal="reset-all" ${countStatOverrides(sanitizeStatOverrides(draft)) ? '' : 'disabled'}>Reset everything to built-in</button>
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
      drawSelection();
      return;
    }
    if (el.id === 'bal-changed') {
      ui.changedOnly = el.checked;
      ui.shown = PAGE;
      drawSelection();
      return;
    }
    if (el.id === 'bal-type') {
      ui.type = el.value;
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
    root.querySelector('[data-bal="reset-row"]')?.toggleAttribute('disabled', !(card && editsOf(card)));
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-bal]');
    if (!btn) return;
    event.stopPropagation();
    const act = btn.dataset.bal;
    if (act === 'section') {
      ui.section = btn.dataset.v;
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
      for (const sec of ui.section === 'drops' ? ['drops', 'gearDrops'] : [ui.section]) if (draft[sec]) delete draft[sec][id];
      drawList();
      drawDetail();
      drawSave();
    } else if (act === 'discard') {
      draft = clone(saved);
      ui.message = '';
      draw();
    } else if (act === 'reset-all') {
      if (!confirm('Put every monster, gear and drop number back to the built-in value? Save to make it live.')) return;
      draft = { monsters: {}, gear: {}, drops: {}, gearDrops: {} };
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

  draw();
}

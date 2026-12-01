/**
 * The Balance tab of the guild ledger (guild master only): change the stats of every monster and every piece
 * of gear, and the drop chances, without a release. The built-in numbers come from the game's own data; what
 * the master types is saved as an override document (supabase/functions/_shared/statBounds.js) that the game
 * and World 1 apply over them. A blank box means "the built-in value".
 *
 * This screen owns its own DOM (it is never redrawn behind the master's back), so an edit in progress survives
 * the ledger's live refresh.
 */
import { loadStats, saveStats } from './api.js';
import { GEAR_FIELDS, MONSTER_FIELDS, describeStatChanges, sanitizeStatOverrides, countStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { esc } from './view.js';

const PAGE = 120;
const SECTIONS = [
  ['monsters', 'Monsters'],
  ['gear', 'Gear'],
  ['drops', 'Drops'],
];

let catalogPromise = null;
function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([import('../data/catalog.js'), import('../entities/monsters.js'), import('../../server/content.js')]).then(([cat, mon, srv]) => {
      const defs = mon.DEFS;
      const monsters = cat.MONSTERS.filter((m) => defs[m.id]).map((m) => {
        const d = defs[m.id];
        const server = srv.STATS[m.id];
        const base = { hp: d.hp, dmg: d.dmg, speed: d.speed, aggro: d.aggro, level: m.level, goldMin: d.gold?.[0], goldMax: d.gold?.[1] };
        if (server?.respawn != null) base.respawn = server.respawn;
        return { id: m.id, name: m.name, sub: `Lv ${m.level}`, base };
      });
      const gear = cat.GEAR.map((g) => {
        const base = {};
        if (g.type === 'weapon' && g.item) for (const f of ['dmg', 'reach', 'arc', 'dur', 'hit', 'stam', 'knock']) if (typeof g.item[f] === 'number') base[f] = g.item[f];
        if (g.type === 'armor' && typeof g.def === 'number') base.def = g.def;
        base.reqLevel = g.reqLevel || 0;
        return { id: g.id, name: g.name, sub: g.type === 'weapon' ? (cat.WEAPON_LABEL[g.wtype] || g.wtype) : `${g.slot || 'armor'}`, base };
      });
      const names = new Map(cat.MONSTERS.map((m) => [m.id, m.name]));
      const drops = [];
      for (const [type, list] of Object.entries(cat.DROPS)) {
        for (const d of list) drops.push({ section: 'drops', monster: type, item: d.id, id: `${type}:${d.id}`, name: `${names.get(type) || type} → ${cat.MATERIALS[d.id]?.name || d.id}`, base: d.chance });
      }
      for (const [type, list] of Object.entries(cat.GEAR_DROPS)) {
        for (const d of list) drops.push({ section: 'gearDrops', monster: type, item: d.id, id: `${type}:${d.id}`, name: `${names.get(type) || type} → ${cat.gearById(d.id)?.name || d.id} (gear)`, base: d.chance });
      }
      return { monsters, gear, drops };
    });
  }
  return catalogPromise;
}

const clone = (doc) => JSON.parse(JSON.stringify(doc));
const fmt = (n) => (n == null ? '' : String(Math.round(n * 10000) / 10000));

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
  const ui = { section: 'monsters', q: '', changedOnly: false, shown: PAGE, saving: false, message: '', error: '' };
  let saved = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  let log = server.log || [];
  let draft = clone(saved);

  const dirty = () => describeStatChanges(saved, sanitizeStatOverrides(draft)).length;
  const rowDraft = (sec, id) => draft[sec]?.[id] || {};

  function cell(sec, id, f, spec, base) {
    if (base == null) return '<td></td>';
    const v = rowDraft(sec, id)[f];
    const step = spec.step || 1;
    const changed = v != null && v !== base ? ' changed' : '';
    return `<td><input class="bal-in${changed}" type="number" inputmode="decimal" min="${spec.min}" max="${spec.max}" step="${step}" data-sec="${sec}" data-id="${esc(id)}" data-f="${f}" data-base="${base}" value="${v == null ? '' : esc(fmt(v))}" placeholder="${esc(fmt(base))}" aria-label="${esc(id)} ${esc(spec.label)}" /></td>`;
  }

  function match(row) {
    const q = ui.q.trim().toLowerCase();
    if (q && !`${row.name} ${row.id} ${row.sub || ''}`.toLowerCase().includes(q)) return false;
    if (ui.changedOnly) {
      if (row.section) return draft[row.section]?.[row.monster]?.[row.item] != null;
      return Object.keys(rowDraft(ui.section, row.id)).length > 0;
    }
    return true;
  }

  function tableHtml() {
    const sec = ui.section;
    if (sec === 'drops') {
      const rows = cat.drops.filter(match);
      const body = rows.slice(0, ui.shown).map((r) => {
        const v = draft[r.section]?.[r.monster]?.[r.item];
        const changed = v != null && v !== r.base ? ' changed' : '';
        return `<tr><th scope="row"><b>${esc(r.name)}</b><small>${esc(r.monster)} · ${esc(r.item)}</small></th>
          <td><input class="bal-in${changed}" type="number" inputmode="decimal" min="0" max="100" step="0.1" data-sec="${r.section}" data-id="${esc(r.monster)}" data-f="${esc(r.item)}" data-pct="1" data-base="${r.base}" value="${v == null ? '' : esc(fmt(v * 100))}" placeholder="${esc(fmt(r.base * 100))}" aria-label="${esc(r.name)} drop chance percent" /> <span class="bal-unit">%</span></td></tr>`;
      }).join('');
      return `<div class="table-wrap mg-frame"><table class="hunters balance-table"><thead><tr><th>Drop</th><th>Chance</th></tr></thead><tbody>${body}</tbody></table></div>${more(rows.length)}`;
    }
    const fields = sec === 'monsters' ? MONSTER_FIELDS : GEAR_FIELDS;
    const list = (sec === 'monsters' ? cat.monsters : cat.gear).filter(match);
    const head = Object.values(fields).map((s) => `<th>${esc(s.label)}</th>`).join('');
    const body = list.slice(0, ui.shown).map((r) => {
      const cells = Object.entries(fields).map(([f, spec]) => cell(sec, r.id, f, spec, r.base[f])).join('');
      return `<tr><th scope="row"><b>${esc(r.name)}</b><small>${esc(r.id)} · ${esc(r.sub)}</small></th>${cells}<td><button type="button" class="act quiet" data-bal="reset-row" data-sec="${sec}" data-id="${esc(r.id)}">Reset</button></td></tr>`;
    }).join('');
    return `<div class="table-wrap mg-frame"><table class="hunters balance-table"><thead><tr><th>${sec === 'monsters' ? 'Monster' : 'Gear'}</th>${head}<th></th></tr></thead><tbody>${body}</tbody></table></div>${more(list.length)}`;
  }

  const more = (total) => (total > ui.shown
    ? `<p class="empty">Showing ${ui.shown} of ${total}. <button type="button" class="act" data-bal="more">Show more</button> or search above.</p>`
    : `<p class="empty">${total} shown.</p>`);

  function logHtml() {
    if (!log.length) return '<p class="empty">No balance changes yet.</p>';
    return log.slice(0, 12).map((e) => `<div class="recent pass-code-row"><b>v${esc(e.version)} · ${esc(e.by_email)}</b><span>${esc(new Date(e.at).toLocaleString())}</span><em>${esc((e.changes || []).slice(0, 3).join('; '))}${(e.changes || []).length > 3 ? ' …' : ''}</em></div>`).join('');
  }

  function draw() {
    const n = dirty();
    const tabs = SECTIONS.map(([id, label]) => `<button type="button" class="chip${ui.section === id ? ' on' : ''}" data-bal="section" data-v="${id}">${label}</button>`).join('');
    root.innerHTML = `<section class="sheet mg-frame balance-head">
        <header><span>Guild master tools</span><h2>Balance</h2></header>
        <p class="empty">Change a number to override the built-in value; clear the box to go back to the built-in value. Saved changes reach World 1 within a minute and the game within ten. ${countStatOverrides(sanitizeStatOverrides(saved))} values are overridden right now (version ${version}).</p>
        <div class="bal-bar">${tabs}
          <input id="bal-q" type="search" placeholder="Search by name or id…" value="${esc(ui.q)}" autocomplete="off" spellcheck="false" />
          <label class="bal-check"><input id="bal-changed" type="checkbox" ${ui.changedOnly ? 'checked' : ''} /> Changed only</label>
        </div>
        <div class="bal-actions">
          <button type="button" class="act" data-bal="save" ${n && !ui.saving ? '' : 'disabled'}>${ui.saving ? 'Saving…' : `Save ${n || 'no'} change${n === 1 ? '' : 's'}`}</button>
          <button type="button" class="act quiet" data-bal="discard" ${n ? '' : 'disabled'}>Discard edits</button>
          <button type="button" class="act warn" data-bal="reset-all" ${countStatOverrides(sanitizeStatOverrides(draft)) ? '' : 'disabled'}>Reset everything to built-in</button>
          <span class="bal-msg ${ui.error ? 'bad' : ''}" role="status">${esc(ui.error || ui.message)}</span>
        </div>
      </section>
      <div id="bal-table">${tableHtml()}</div>
      <section class="sheet mg-frame"><header><span>Audit</span><h2>Recent changes</h2></header><div class="recents">${logHtml()}</div></section>`;
  }

  function redrawTable() {
    root.querySelector('#bal-table').innerHTML = tableHtml();
  }
  function refreshBar() {
    const keep = root.querySelector('#bal-q');
    const pos = keep?.selectionStart;
    const hadFocus = document.activeElement === keep;
    draw();
    if (hadFocus) {
      const q = root.querySelector('#bal-q');
      q.focus();
      if (pos != null) q.setSelectionRange(pos, pos);
    }
  }

  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el.id === 'bal-q') {
      ui.q = el.value;
      ui.shown = PAGE;
      redrawTable();
      return;
    }
    if (el.id === 'bal-changed') {
      ui.changedOnly = el.checked;
      redrawTable();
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
    el.classList.toggle('changed', value != null && Number.isFinite(value) && Math.abs(value - base) >= 1e-9);
    ui.message = '';
    ui.error = '';
    // Only the buttons and the counter change, so typing is never interrupted.
    const n = dirty();
    const saveBtn = root.querySelector('[data-bal="save"]');
    if (saveBtn) {
      saveBtn.disabled = !n || ui.saving;
      saveBtn.textContent = `Save ${n || 'no'} change${n === 1 ? '' : 's'}`;
    }
    root.querySelector('[data-bal="discard"]')?.toggleAttribute('disabled', !n);
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-bal]');
    if (!btn) return;
    event.stopPropagation();
    const act = btn.dataset.bal;
    if (act === 'section') {
      ui.section = btn.dataset.v;
      ui.shown = PAGE;
      refreshBar();
    } else if (act === 'more') {
      ui.shown += PAGE;
      redrawTable();
    } else if (act === 'reset-row') {
      if (draft[btn.dataset.sec]) delete draft[btn.dataset.sec][btn.dataset.id];
      refreshBar();
    } else if (act === 'discard') {
      draft = clone(saved);
      ui.message = '';
      refreshBar();
    } else if (act === 'reset-all') {
      if (!confirm('Put every monster, gear and drop number back to the built-in value? Save to make it live.')) return;
      draft = { monsters: {}, gear: {}, drops: {}, gearDrops: {} };
      refreshBar();
    } else if (act === 'save') {
      const next = sanitizeStatOverrides(draft);
      const lines = describeStatChanges(saved, next);
      if (!lines.length || ui.saving) return;
      if (!confirm(`Save ${lines.length}${lines.length >= 40 ? '+' : ''} change(s) to the live game?\n\n${lines.slice(0, 8).join('\n')}${lines.length > 8 ? '\n…' : ''}`)) return;
      ui.saving = true;
      ui.error = '';
      refreshBar();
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

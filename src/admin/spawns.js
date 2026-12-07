/**
 * World 1 spawn points for the guild master: every post the server places, on a map.
 * Removing a built-in post and adding a new one are saved in the balance document (`spawns`)
 * and World 1 applies them on its next balance read. Solo play still fills regions as the hunter walks.
 */
import { loadStats, saveStats } from './api.js';
import { cleanSpawns, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { esc } from './view.js';

const PAGE = 80;

let postsPromise = null;
function loadPosts() {
  if (!postsPromise) {
    postsPromise = import('../../server/content.js').then((srv) => {
      const types = Object.entries(srv.STATS).map(([id, s]) => ({ id, name: s.name || id })).sort((a, b) => a.name.localeCompare(b.name));
      const posts = srv.createMonsters().map((m) => ({
        id: m.id, type: m.type, name: m.name || types.find((t) => t.id === m.type)?.name || m.type,
        x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10, y: Math.round((m.y ?? 3) * 10) / 10, zone: m.zone || '',
      }));
      return { posts, types, zoneAt: srv.zoneAt };
    });
  }
  return postsPromise;
}

const r1 = (n) => Math.round(Number(n) * 10) / 10;
const newId = () => `custom_${Math.random().toString(36).slice(2, 10)}`;

export async function mountSpawns(stage, session, stamp) {
  const current = () => !stamp || stage.dataset.spawns === stamp;
  stage.innerHTML = '<div class="spawns-root"><p class="empty">Opening spawn points…</p></div>';
  const root = stage.querySelector('.spawns-root');
  let book;
  let server;
  try {
    [book, server] = await Promise.all([loadPosts(), loadStats(session)]);
  } catch (err) {
    if (!current() || !root.isConnected) return;
    root.innerHTML = `<p class="empty">${esc(err.message || 'Spawn points could not be loaded.')}</p>`;
    return;
  }
  if (!current() || !root.isConnected) return;
  const savedDoc = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  let draft = { remove: [...(savedDoc.spawns?.remove || [])], add: (savedDoc.spawns?.add || []).map((row) => ({ ...row })) };
  const savedKey = () => JSON.stringify(cleanSpawns(savedDoc.spawns));
  const ui = {
    q: '', zone: 'all', type: 'all', sel: '', shown: PAGE, saving: false, message: '', error: '',
    place: null, addType: 'slime', addY: 3,
  };

  const dirty = () => savedKey() !== JSON.stringify(cleanSpawns(draft));
  const removed = () => new Set(draft.remove);
  const nameOf = (type) => book.types.find((t) => t.id === type)?.name || type;

  function live() {
    const gone = removed();
    const rows = [];
    for (const post of book.posts) {
      if (gone.has(post.id)) continue;
      rows.push({ ...post, kind: 'built' });
    }
    for (const add of draft.add) {
      rows.push({ ...add, name: nameOf(add.type), zone: book.zoneAt(add.x, add.z), kind: 'added' });
    }
    return rows;
  }

  function filtered() {
    const q = ui.q.trim().toLowerCase();
    return live().filter((row) => {
      if (ui.zone !== 'all' && row.zone !== ui.zone) return false;
      if (ui.type !== 'all' && row.type !== ui.type) return false;
      if (q && !`${row.name} ${row.type} ${row.id} ${row.zone}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => String(a.zone).localeCompare(String(b.zone)) || a.name.localeCompare(b.name) || a.x - b.x);
  }

  function boundsOf(rows) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const row of rows) {
      minX = Math.min(minX, row.x); maxX = Math.max(maxX, row.x);
      minZ = Math.min(minZ, row.z); maxZ = Math.max(maxZ, row.z);
    }
    const pad = 40;
    if (maxX - minX < 80) { const mid = (minX + maxX) / 2; minX = mid - 40; maxX = mid + 40; }
    if (maxZ - minZ < 80) { const mid = (minZ + maxZ) / 2; minZ = mid - 40; maxZ = mid + 40; }
    return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
  }

  function mapHtml(rows) {
    const shown = rows.length ? rows : live();
    if (!shown.length) return '<p class="empty">No spawn points.</p>';
    const box = boundsOf(shown);
    const spot = (x, z) => {
      const left = ((x - box.minX) / (box.maxX - box.minX)) * 100;
      const top = ((box.maxZ - z) / (box.maxZ - box.minZ)) * 100;
      return `left:${left}%;top:${top}%`;
    };
    const dots = rows.map((row) => {
      const on = row.id === ui.sel ? ' on' : '';
      const added = row.kind === 'added' ? ' added' : '';
      return `<button type="button" class="sp-dot${on}${added}" style="${spot(row.x, row.z)}" data-sp="pick" data-id="${esc(row.id)}" title="${esc(row.name)} · ${esc(row.zone)} (${row.x}, ${row.z})" aria-label="${esc(row.name)}"></button>`;
    }).join('');
    const mark = ui.place ? `<span class="sp-place" style="${spot(ui.place.x, ui.place.z)}"></span>` : '';
    return `<div class="sp-map" data-sp="map" data-min-x="${box.minX}" data-max-x="${box.maxX}" data-min-z="${box.minZ}" data-max-z="${box.maxZ}" role="img" aria-label="Spawn map. Click empty ground to choose a new point. Choose a zone when posts sit on top of each other.">${dots}${mark}</div>`;
  }

  function listHtml(rows) {
    const body = rows.slice(0, ui.shown).map((row) => `<button type="button" class="bal-card${row.id === ui.sel ? ' on' : ''}" data-sp="pick" data-id="${esc(row.id)}">
      <span class="bal-card-text"><b>${esc(row.name)}</b><small>${esc(row.zone || '—')} · ${row.x}, ${row.z}${row.kind === 'added' ? ' · added' : ''}</small></span>
    </button>`).join('');
    const left = rows.length - ui.shown;
    const more = left > 0 ? `<button type="button" class="act" data-sp="more">Show ${Math.min(PAGE, left)} more</button>` : '';
    return `${body || '<p class="empty">Nothing matches.</p>'}${more}<p class="bal-count">${Math.min(ui.shown, rows.length)} of ${rows.length}</p>`;
  }

  function detailHtml() {
    const row = live().find((item) => item.id === ui.sel);
    const place = ui.place;
    const zones = [...new Set(live().map((item) => item.zone).filter(Boolean))].sort();
    const typeOpts = book.types.map((t) => `<option value="${esc(t.id)}"${ui.addType === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
    const form = `<form class="sp-form" data-sp="form">
      <h3>${place ? `New point at ${place.x}, ${place.z}` : 'New spawn point'}</h3>
      <p class="empty">Click the map to choose the ground, then add the monster. World 1 places it within a minute. Solo hunts still fill regions as you walk.</p>
      <label>Monster <select id="sp-type">${typeOpts}</select></label>
      <label>X <input id="sp-x" type="number" step="0.1" value="${place ? place.x : ''}" /></label>
      <label>Z <input id="sp-z" type="number" step="0.1" value="${place ? place.z : ''}" /></label>
      <label>Height <input id="sp-y" type="number" step="0.1" min="0" max="40" value="${ui.addY}" /></label>
      <button type="submit" class="act">Add spawn point</button>
    </form>`;
    if (!row) return form;
    const gone = draft.remove.includes(row.id);
    const acts = row.kind === 'added'
      ? `<button type="button" class="act warn" data-sp="drop-add" data-id="${esc(row.id)}">Delete this point</button>`
      : `<button type="button" class="act warn" data-sp="remove" data-id="${esc(row.id)}">Delete this point</button>`;
    return `<div class="sp-detail">
      <h3>${esc(row.name)}</h3>
      <p>${esc(row.id)} · ${esc(row.zone || 'no zone')} · ${row.x}, ${row.z}, height ${row.y}${row.kind === 'added' ? ' · added by the guild' : ' · built in'}</p>
      ${gone ? '' : acts}
    </div>${form}`;
  }

  function removedHtml() {
    const rows = book.posts.filter((post) => removed().has(post.id));
    if (!rows.length) return '';
    return `<div class="sp-removed"><h4>Removed (${rows.length})</h4>${rows.map((post) => `<button type="button" class="chip" data-sp="undo" data-id="${esc(post.id)}">Undo ${esc(post.name)}</button>`).join('')}</div>`;
  }

  function saveHtml() {
    const n = dirty();
    return `<span class="bal-count-now">${n ? 'Unsaved spawn changes' : 'No unsaved changes'}</span>
      <button type="button" class="act" data-sp="save" ${n && !ui.saving ? '' : 'disabled'}>${ui.saving ? 'Saving…' : 'Save'}</button>
      <button type="button" class="act quiet" data-sp="discard" ${n ? '' : 'disabled'}>Discard</button>
      <span class="bal-msg ${ui.error ? 'bad' : ''}" role="status">${esc(ui.error || ui.message)}</span>`;
  }

  function draw() {
    const rows = filtered();
    if (ui.sel && !live().some((row) => row.id === ui.sel)) ui.sel = rows[0]?.id || '';
    const zones = [...new Set(book.posts.map((post) => post.zone).concat(draft.add.map((row) => book.zoneAt(row.x, row.z))).filter(Boolean))].sort();
    root.innerHTML = `<div class="sp-top mg-frame">
        <input id="sp-q" type="search" placeholder="Search name, zone, id…" value="${esc(ui.q)}" aria-label="Search spawn points" />
        <select id="sp-zone" aria-label="Zone"><option value="all"${ui.zone === 'all' ? ' selected' : ''}>All zones</option>${zones.map((z) => `<option value="${esc(z)}"${ui.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select>
        <select id="sp-filter-type" aria-label="Monster"><option value="all"${ui.type === 'all' ? ' selected' : ''}>All monsters</option>${book.types.map((t) => `<option value="${esc(t.id)}"${ui.type === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        <span class="bal-count">${live().length} points</span>
      </div>
      <div class="sp-main">
        <div class="sp-map-wrap mg-frame">${mapHtml(rows)}</div>
        <div class="sp-side">
          <div class="sp-list">${listHtml(rows)}</div>
          <div class="mg-frame sp-panel">${detailHtml()}${removedHtml()}</div>
        </div>
      </div>
      <div class="bal-save mg-frame" id="sp-save">${saveHtml()}</div>`;
  }

  function readPlace() {
    const x = r1(root.querySelector('#sp-x')?.value);
    const z = r1(root.querySelector('#sp-z')?.value);
    const y = r1(root.querySelector('#sp-y')?.value);
    ui.addType = root.querySelector('#sp-type')?.value || ui.addType;
    if (Number.isFinite(y)) ui.addY = y;
    if (Number.isFinite(x) && Number.isFinite(z)) ui.place = { x, z };
  }

  root.addEventListener('input', (event) => {
    if (event.target.id !== 'sp-q') return;
    const caret = event.target.selectionStart;
    ui.q = event.target.value;
    ui.shown = PAGE;
    draw();
    const next = root.querySelector('#sp-q');
    next?.focus();
    if (caret != null) next?.setSelectionRange(caret, caret);
  });
  root.addEventListener('change', (event) => {
    const el = event.target;
    if (el.id === 'sp-zone') { ui.zone = el.value; ui.shown = PAGE; draw(); }
    if (el.id === 'sp-filter-type') { ui.type = el.value; ui.shown = PAGE; draw(); }
  });

  root.addEventListener('click', async (event) => {
    const map = event.target.closest('.sp-map');
    if (map && event.target === map) {
      const rect = map.getBoundingClientRect();
      const minX = Number(map.dataset.minX);
      const maxX = Number(map.dataset.maxX);
      const minZ = Number(map.dataset.minZ);
      const maxZ = Number(map.dataset.maxZ);
      const x = minX + ((event.clientX - rect.left) / rect.width) * (maxX - minX);
      const z = maxZ - ((event.clientY - rect.top) / rect.height) * (maxZ - minZ);
      ui.place = { x: r1(x), z: r1(z) };
      ui.sel = '';
      draw();
      return;
    }
    const btn = event.target.closest('[data-sp]');
    if (!btn) return;
    const act = btn.dataset.sp;
    if (act === 'pick') {
      ui.sel = btn.dataset.id;
      ui.place = null;
      draw();
    } else if (act === 'more') {
      ui.shown += PAGE;
      draw();
    } else if (act === 'remove') {
      const id = btn.dataset.id;
      const row = live().find((item) => item.id === id);
      const alone = row && live().filter((item) => item.type === row.type).length === 1;
      if (alone && !confirm(`Remove the only ${row.name} spawn from World 1?`)) return;
      if (!draft.remove.includes(id)) draft.remove.push(id);
      ui.sel = '';
      ui.message = 'Removed. Save to take it off World 1.';
      draw();
    } else if (act === 'undo') {
      draft.remove = draft.remove.filter((id) => id !== btn.dataset.id);
      draw();
    } else if (act === 'drop-add') {
      draft.add = draft.add.filter((row) => row.id !== btn.dataset.id);
      ui.sel = '';
      draw();
    } else if (act === 'discard') {
      draft = { remove: [...(savedDoc.spawns?.remove || [])], add: (savedDoc.spawns?.add || []).map((row) => ({ ...row })) };
      ui.message = '';
      ui.error = '';
      draw();
    } else if (act === 'save') {
      readPlace();
      const nextDoc = sanitizeStatOverrides({ ...savedDoc, spawns: draft });
      const lines = describeStatChanges(savedDoc, nextDoc);
      if (!lines.length || ui.saving) return;
      if (!confirm(`Save spawn changes to World 1?\n\n${lines.slice(0, 8).join('\n')}`)) return;
      ui.saving = true;
      ui.error = '';
      draw();
      try {
        const result = await saveStats(session, nextDoc, version);
        const fresh = sanitizeStatOverrides(result.overrides);
        savedDoc.spawns = fresh.spawns;
        version = Number(result.version) || version;
        draft = { remove: [...(fresh.spawns?.remove || [])], add: (fresh.spawns?.add || []).map((row) => ({ ...row })) };
        ui.message = `Saved as version ${version}. World 1 picks it up within a minute.`;
      } catch (err) {
        ui.error = err.message || 'Spawn points could not be saved.';
      }
      ui.saving = false;
      draw();
    }
  });

  root.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-sp="form"]');
    if (!form) return;
    event.preventDefault();
    readPlace();
    const x = ui.place?.x;
    const z = ui.place?.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      ui.error = 'Click the map or type X and Z.';
      draw();
      return;
    }
    const id = newId();
    draft.add.push({ id, type: ui.addType, x, z, y: ui.addY });
    ui.sel = id;
    ui.place = null;
    ui.error = '';
    ui.message = 'Point added. Save to put it on World 1.';
    draw();
  });

  draw();
}

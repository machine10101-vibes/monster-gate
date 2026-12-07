/**
 * World 1 spawn points for the guild master: every post the server places, on a map.
 * Removing a built-in post and adding a new one are saved in the balance document (`spawns`)
 * and World 1 applies them on its next balance read. Solo play still fills regions as the hunter walks.
 */
import { loadStats, saveStats } from './api.js';
import { cleanSpawns, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { esc } from './view.js';
import { chartLabels, loadCasGround, loadSpawnChart, paintSpawnDetail } from './spawnChart.js';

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

/** Closest the map will zoom: 16 world units across, so a click lands on the ground you are looking at. */
export const SPAWN_VIEW_MIN = 16;

/** A box around the posts, with enough padding that a single point is not a speck. */
export function spawnBounds(rows) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const row of rows) {
    minX = Math.min(minX, row.x);
    maxX = Math.max(maxX, row.x);
    minZ = Math.min(minZ, row.z);
    maxZ = Math.max(maxZ, row.z);
  }
  if (!Number.isFinite(minX)) return { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };
  const pad = 40;
  if (maxX - minX < 80) {
    const mid = (minX + maxX) / 2;
    minX = mid - 40;
    maxX = mid + 40;
  }
  if (maxZ - minZ < 80) {
    const mid = (minZ + maxZ) / 2;
    minZ = mid - 40;
    maxZ = mid + 40;
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

/** The view that frames these posts. `w` and `h` are the world width and depth on screen. */
export function fitSpawnView(rows) {
  const box = spawnBounds(rows);
  return {
    cx: (box.minX + box.maxX) / 2,
    cz: (box.minZ + box.maxZ) / 2,
    w: box.maxX - box.minX,
    h: box.maxZ - box.minZ,
  };
}

export function clampSpawnView(view) {
  return {
    cx: view.cx,
    cz: view.cz,
    w: Math.min(6400, Math.max(SPAWN_VIEW_MIN, view.w)),
    h: Math.min(4000, Math.max(SPAWN_VIEW_MIN, view.h)),
  };
}

/** One world unit is the same number of pixels across and down, matching the map panel. */
export function squareSpawnView(view, panelW, panelH) {
  const aspect = Math.max(panelW, 1) / Math.max(panelH, 1);
  let w = view.w;
  let h = view.h;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  let next = clampSpawnView({ cx: view.cx, cz: view.cz, w, h });
  if (next.w < w - 0.01) next = clampSpawnView({ ...next, h: next.w / aspect });
  else if (next.h < h - 0.01) next = clampSpawnView({ ...next, w: next.h * aspect });
  return next;
}

/**
 * Zoom toward a world point. The point stays under the cursor.
 * A factor below 1 moves closer.
 */
export function zoomSpawnView(view, factor, ax, az) {
  const kx = (ax - (view.cx - view.w / 2)) / view.w;
  const kz = (az - (view.cz - view.h / 2)) / view.h;
  const next = clampSpawnView({ cx: view.cx, cz: view.cz, w: view.w * factor, h: view.h * factor });
  return {
    ...next,
    cx: ax - kx * next.w + next.w / 2,
    cz: az - kz * next.h + next.h / 2,
  };
}

export function panSpawnView(view, dx, dz) {
  return { ...view, cx: view.cx + dx, cz: view.cz + dz };
}

/** `u` and `v` are 0..1 across the map, from the left and from the top. North is up, so the top is the low world z. */
export function pointInSpawnView(view, u, v) {
  return {
    x: r1(view.cx - view.w / 2 + u * view.w),
    z: r1(view.cz - view.h / 2 + v * view.h),
  };
}

export function spawnViewBox(view) {
  return {
    minX: view.cx - view.w / 2,
    maxX: view.cx + view.w / 2,
    minZ: view.cz - view.h / 2,
    maxZ: view.cz + view.h / 2,
  };
}

/** A grid step that puts about ten lines across the view. */
export function spawnGridStep(width) {
  const raw = Math.max(width, 1) / 10;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return nice * pow;
}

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
    place: null, addType: 'slime', addY: 3, view: null, skipMapClick: false, reading: false, sharp: false,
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

  function frameRows(rows) {
    return rows.length ? rows : live();
  }

  function gridStep(view) {
    return view.w <= 40 ? 1 : spawnGridStep(view.w);
  }

  function gridCss(view) {
    const step = gridStep(view);
    const box = spawnViewBox(view);
    const ox = ((Math.ceil(box.minX / step) * step - box.minX) / view.w) * 100;
    const oy = ((Math.ceil(box.minZ / step) * step - box.minZ) / view.h) * 100;
    const sx = (step / view.w) * 100;
    const sy = (step / view.h) * 100;
    return `linear-gradient(to right, rgba(240,212,138,.35) 1px, transparent 1px) ${ox}% 0 / ${sx}% 100%, linear-gradient(to bottom, rgba(240,212,138,.35) 1px, transparent 1px) 0 ${oy}% / 100% ${sy}%`;
  }

  function viewCaption() {
    const step = gridStep(ui.view);
    const land = ui.reading ? 'Reading this ground…'
      : ui.sharp ? 'Close ground · North is up'
        : ui.chart ? 'Land map · North is up'
          : 'Drawing the land…';
    return `${land} · View ${Math.round(ui.view.w)} by ${Math.round(ui.view.h)} · grid every ${step}`;
  }

  function mapHtml(rows) {
    if (!frameRows(rows).length) return '<p class="empty">No spawn points.</p>';
    const box = spawnViewBox(ui.view);
    const spot = (x, z) => {
      const left = ((x - box.minX) / ui.view.w) * 100;
      const top = ((z - box.minZ) / ui.view.h) * 100;
      return `left:${left}%;top:${top}%`;
    };
    const dots = rows.map((row) => {
      const on = row.id === ui.sel ? ' on' : '';
      const added = row.kind === 'added' ? ' added' : '';
      return `<button type="button" class="sp-dot${on}${added}" style="${spot(row.x, row.z)}" data-sp="pick" data-id="${esc(row.id)}" data-x="${row.x}" data-z="${row.z}" title="${esc(row.name)} · ${esc(row.zone)} (${row.x}, ${row.z})" aria-label="${esc(row.name)} at ${row.x}, ${row.z}"></button>`;
    }).join('');
    const mark = ui.place ? `<span class="sp-place" style="${spot(ui.place.x, ui.place.z)}" data-x="${ui.place.x}" data-z="${ui.place.z}"></span>` : '';
    return `<div class="sp-map" data-sp="map" data-min-x="${box.minX}" data-max-x="${box.maxX}" data-min-z="${box.minZ}" data-max-z="${box.maxZ}" role="application" aria-label="Land map. North is up. Scroll to zoom in, drag to move, click empty ground to place a point."><canvas class="sp-chart" data-sp="chart"></canvas><div class="sp-grid" style="background:${gridCss(ui.view)}"></div>${dots}${mark}</div>`;
  }

  function frameRect(map) {
    const canvas = map?.querySelector?.('.sp-chart') || root.querySelector('.sp-chart');
    return (canvas || map).getBoundingClientRect();
  }

  function drawLabels(ctx, w, h) {
    if (!ui.view || ui.view.w < 700) return;
    const box = spawnViewBox(ui.view);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.imageSmoothingEnabled = false;
    ctx.font = `${Math.max(13, Math.round(15 * dpr))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = Math.max(3, 4 * dpr);
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.88)';
    ctx.fillStyle = '#f4efe4';
    for (const label of chartLabels()) {
      const px = ((label.x - box.minX) / ui.view.w) * w;
      const py = ((label.z - box.minZ) / ui.view.h) * h;
      if (px < 8 || py < 8 || px > w - 8 || py > h - 8) continue;
      ctx.strokeText(label.name, px, py);
      ctx.fillText(label.name, px, py);
    }
  }

  let detailToken = 0;

  function scheduleSharpen() {
    const token = ++detailToken;
    clearTimeout(ui.detailTimer);
    ui.detailTimer = setTimeout(() => { void sharpen(token); }, 200);
  }

  async function sharpen(token) {
    const canvas = root.querySelector('.sp-chart');
    const chart = ui.chart;
    if (!canvas || !chart || !ui.view || token !== detailToken) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 8 || ui.view.w / rect.width >= chart.scale) {
      ui.sharp = false;
      return;
    }
    const box = spawnViewBox(ui.view);
    const long = 320;
    const dw = ui.view.w >= ui.view.h ? long : Math.max(8, Math.round(long * (ui.view.w / ui.view.h)));
    const dh = ui.view.h >= ui.view.w ? long : Math.max(8, Math.round(long * (ui.view.h / ui.view.w)));
    ui.reading = true;
    const read = root.querySelector('[data-sp="readout"]');
    if (read && !gesture) read.textContent = viewCaption();
    let casTiles = new Map();
    try {
      casTiles = await loadCasGround(box.minX, box.minZ, ui.view.w, ui.view.h);
    } catch {
      ui.reading = false;
      return;
    }
    if (token !== detailToken || !canvas.isConnected || !ui.view) {
      ui.reading = false;
      return;
    }
    const pixels = paintSpawnDetail({
      width: dw,
      height: dh,
      minX: box.minX,
      minZ: box.minZ,
      worldW: ui.view.w,
      worldH: ui.view.h,
      casTiles,
    });
    if (token !== detailToken || !canvas.isConnected) {
      ui.reading = false;
      return;
    }
    const layer = document.createElement('canvas');
    layer.width = dw;
    layer.height = dh;
    layer.getContext('2d').putImageData(new ImageData(pixels, dw, dh), 0, 0);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = ui.view.w > 64;
    ctx.drawImage(layer, 0, 0, canvas.width, canvas.height);
    drawLabels(ctx, canvas.width, canvas.height);
    ui.reading = false;
    ui.sharp = true;
    if (read && !gesture) read.textContent = viewCaption();
  }

  function paintLand() {
    const canvas = root.querySelector('.sp-chart');
    const chart = ui.chart;
    if (!canvas || !chart?.canvas || !ui.view) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor((rect.width || canvas.parentElement.clientWidth) * dpr));
    const h = Math.max(1, Math.floor((rect.height || canvas.parentElement.clientHeight) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    const box = spawnViewBox(ui.view);
    const sx = (box.minX - chart.minX) / chart.scale;
    const sy = (box.minZ - chart.minZ) / chart.scale;
    const sw = ui.view.w / chart.scale;
    const sh = ui.view.h / chart.scale;
    ctx.imageSmoothingEnabled = sw >= w;
    ctx.fillStyle = '#1d4e86';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(chart.canvas, sx, sy, sw, sh, 0, 0, w, h);
    drawLabels(ctx, w, h);
    ui.sharp = false;
    scheduleSharpen();
  }

  function matchPanel() {
    const canvas = root.querySelector('.sp-chart');
    if (!canvas || !ui.view) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    const next = squareSpawnView(ui.view, rect.width, rect.height);
    if (Math.abs(next.w - ui.view.w) < 0.5 && Math.abs(next.h - ui.view.h) < 0.5) return;
    ui.view = next;
    positionMap();
  }

  function positionMap() {
    const map = root.querySelector('.sp-map');
    if (!map || !ui.view) return;
    const box = spawnViewBox(ui.view);
    map.dataset.minX = String(box.minX);
    map.dataset.maxX = String(box.maxX);
    map.dataset.minZ = String(box.minZ);
    map.dataset.maxZ = String(box.maxZ);
    const grid = map.querySelector('.sp-grid');
    if (grid) grid.style.background = gridCss(ui.view);
    for (const dot of map.querySelectorAll('.sp-dot, .sp-place')) {
      const x = Number(dot.dataset.x);
      const z = Number(dot.dataset.z);
      dot.style.left = `${((x - box.minX) / ui.view.w) * 100}%`;
      dot.style.top = `${((z - box.minZ) / ui.view.h) * 100}%`;
    }
    paintLand();
    const read = root.querySelector('[data-sp="readout"]');
    if (read) read.textContent = viewCaption();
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
      <p class="empty">This is the land: Noreldin to the west, Casindora to the east, and the dens south of the sea. North is up. Scroll to zoom in until the ground cells appear, drag to move, then click to place. The cursor line is the exact point, and one step on the map is one step in the world. World 1 places it within a minute. Solo hunts still fill regions as you walk.</p>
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

  function draw(opts = {}) {
    const rows = filtered();
    if (opts.refit || !ui.view) ui.view = fitSpawnView(frameRows(rows));
    if (ui.sel && !live().some((row) => row.id === ui.sel)) ui.sel = rows[0]?.id || '';
    const zones = [...new Set(book.posts.map((post) => post.zone).concat(draft.add.map((row) => book.zoneAt(row.x, row.z))).filter(Boolean))].sort();
    root.innerHTML = `<div class="sp-top mg-frame">
        <input id="sp-q" type="search" placeholder="Search name, zone, id…" value="${esc(ui.q)}" aria-label="Search spawn points" />
        <select id="sp-zone" aria-label="Zone"><option value="all"${ui.zone === 'all' ? ' selected' : ''}>All zones</option>${zones.map((z) => `<option value="${esc(z)}"${ui.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select>
        <select id="sp-filter-type" aria-label="Monster"><option value="all"${ui.type === 'all' ? ' selected' : ''}>All monsters</option>${book.types.map((t) => `<option value="${esc(t.id)}"${ui.type === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        <span class="bal-count">${live().length} points</span>
      </div>
      <div class="sp-main">
        <div class="sp-map-wrap mg-frame">
          <div class="sp-tools">
            <button type="button" class="act" data-sp="zin">Zoom in</button>
            <button type="button" class="act" data-sp="zout">Zoom out</button>
            <button type="button" class="act quiet" data-sp="zfit">Fit</button>
            <span class="sp-readout" data-sp="readout">${esc(viewCaption())}</span>
          </div>
          ${mapHtml(rows)}
        </div>
        <div class="sp-side">
          <div class="sp-list">${listHtml(rows)}</div>
          <div class="mg-frame sp-panel">${detailHtml()}${removedHtml()}</div>
        </div>
      </div>
      <div class="bal-save mg-frame" id="sp-save">${saveHtml()}</div>`;
    paintLand();
    requestAnimationFrame(() => { if (root.isConnected) matchPanel(); });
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
    draw({ refit: true });
    const next = root.querySelector('#sp-q');
    next?.focus();
    if (caret != null) next?.setSelectionRange(caret, caret);
  });
  root.addEventListener('change', (event) => {
    const el = event.target;
    if (el.id === 'sp-zone') { ui.zone = el.value; ui.shown = PAGE; draw({ refit: true }); }
    if (el.id === 'sp-filter-type') { ui.type = el.value; ui.shown = PAGE; draw({ refit: true }); }
  });

  root.addEventListener('click', async (event) => {
    const map = event.target.closest('.sp-map');
    if (map && !event.target.closest('.sp-dot')) {
      if (ui.skipMapClick) {
        ui.skipMapClick = false;
        return;
      }
      const rect = frameRect(map);
      const u = (event.clientX - rect.left) / rect.width;
      const v = (event.clientY - rect.top) / rect.height;
      ui.place = pointInSpawnView(ui.view, u, v);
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
      const row = live().find((item) => item.id === ui.sel);
      if (row && ui.view) {
        const box = spawnViewBox(ui.view);
        const inside = row.x > box.minX && row.x < box.maxX && row.z > box.minZ && row.z < box.maxZ;
        if (!inside) {
          const w = Math.min(ui.view.w, 480);
          ui.view = clampSpawnView({ cx: row.x, cz: row.z, w, h: w * (ui.view.h / ui.view.w) });
        }
      }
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
    } else if (act === 'zin' || act === 'zout' || act === 'zfit') {
      if (act === 'zfit') ui.view = fitSpawnView(frameRows(filtered()));
      else ui.view = zoomSpawnView(ui.view, act === 'zin' ? 1 / 1.4 : 1.4, ui.view.cx, ui.view.cz);
      positionMap();
      if (act === 'zfit') requestAnimationFrame(() => { if (root.isConnected) matchPanel(); });
      return;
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

  root.addEventListener('wheel', (event) => {
    const map = event.target.closest('.sp-map');
    if (!map || !ui.view) return;
    event.preventDefault();
    const rect = frameRect(map);
    const u = (event.clientX - rect.left) / rect.width;
    const v = (event.clientY - rect.top) / rect.height;
    const at = pointInSpawnView(ui.view, u, v);
    ui.view = zoomSpawnView(ui.view, event.deltaY > 0 ? 1.18 : 1 / 1.18, at.x, at.z);
    positionMap();
  }, { passive: false });

  let gesture = null;
  root.addEventListener('pointerdown', (event) => {
    const map = event.target.closest('.sp-map');
    if (!map || event.button !== 0 || event.target.closest('.sp-dot')) return;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      cx: ui.view.cx, cz: ui.view.cz, moved: false, map,
    };
    map.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove', (event) => {
    const map = root.querySelector('.sp-map');
    const read = root.querySelector('[data-sp="readout"]');
    if (map && read && ui.view) {
      const rect = frameRect(map);
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (inside) {
        const u = (event.clientX - rect.left) / rect.width;
        const v = (event.clientY - rect.top) / rect.height;
        const p = pointInSpawnView(ui.view, u, v);
        read.textContent = `Cursor ${p.x}, ${p.z} · ${viewCaption()}`;
      } else if (!gesture) read.textContent = viewCaption();
    }
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.hypot(dx, dy) > 4) gesture.moved = true;
    const rect = frameRect(gesture.map);
    const w = ui.view.w;
    const h = ui.view.h;
    ui.view = panSpawnView(
      { cx: gesture.cx, cz: gesture.cz, w, h },
      (-dx / rect.width) * w,
      (-dy / rect.height) * h,
    );
    positionMap();
  });
  root.addEventListener('pointerup', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (gesture.moved) ui.skipMapClick = true;
    gesture = null;
  });
  root.addEventListener('pointercancel', () => { gesture = null; });

  loadSpawnChart((chart) => {
    if (!current() || !root.isConnected) return;
    ui.chart = chart;
    paintLand();
    const read = root.querySelector('[data-sp="readout"]');
    if (read) read.textContent = viewCaption();
  }).catch((err) => {
    if (!current() || !root.isConnected) return;
    ui.error = err.message || 'The land map could not be drawn.';
    const read = root.querySelector('[data-sp="readout"]');
    if (read) read.textContent = ui.error;
  });
  const onResize = () => {
    if (!root.isConnected) {
      window.removeEventListener('resize', onResize);
      return;
    }
    paintLand();
    requestAnimationFrame(() => { if (root.isConnected) matchPanel(); });
  };
  window.addEventListener('resize', onResize);

  draw({ refit: true });
}

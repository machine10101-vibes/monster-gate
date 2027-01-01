/**
 * World 1 spawn points for the guild master: every post the server places, on a map.
 * Removing a built-in post and adding a new one are saved in the balance document (`spawns`)
 * and World 1 applies them on its next balance read. Solo play still fills regions as the hunter walks.
 */
import { connectMap, loadGameMap, mapPrompt, mountGameMap } from './gameMap.js';
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { cleanResources, cleanSpawns, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { FISH_PRESETS, RESOURCE_KIND_NAMES, fishPreset, fishSiteAt, groundAt, loadCasWater, oreChoices, presetForWater, sheepChoices, treeChoices } from './resourcePlace.js';
import { esc } from './view.js';
import { chartLabels, loadCasGround, loadSpawnChart, paintSpawnDetail } from './spawnChart.js';
import { bindFolds, foldHtml } from './fold.js';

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
      // Gathering points World 1 keeps: ore rocks, grove trees and fishing spots and sheep (not the world's scenery trees).
      const nodes = srv.createNodes().map((n) => ({
        id: n.id, kind: n.kind === 'mine' ? 'ore' : n.kind === 'chop' ? 'tree' : n.kind === 'shear' ? 'sheep' : 'fish', type: n.type, tool: n.kind === 'net' || n.kind === 'rod' ? n.kind : '',
        catches: n.catches || (n.kind === 'net' || n.kind === 'rod' ? [n.type] : []),
        x: Math.round(n.x * 10) / 10, z: Math.round(n.z * 10) / 10, zone: n.zone || '',
      }));
      return { posts, types, nodes, zoneAt: srv.zoneAt };
    });
  }
  return postsPromise;
}

const r1 = (n) => Math.round(Number(n) * 10) / 10;
/** A typed number, or NaN for an empty box (Number('') is 0, which would put a point on the axis). */
const typed = (v) => (v == null || String(v).trim() === '' ? NaN : r1(v));
const newId = () => `custom_${Math.random().toString(36).slice(2, 10)}`;
const newResId = () => `res_${Math.random().toString(36).slice(2, 10)}`;
const title = (id) => String(id || '').charAt(0).toUpperCase() + String(id || '').slice(1).replace(/_/g, ' ');

/** A steady hue (0..359) for a monster kind, so its pins read apart from its neighbours'. */
export function typeHue(type) {
  let h = 0;
  for (const ch of String(type || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

/** One ground line for the form: where a point is and what it stands on. */
export function groundLine(g) {
  if (!g) return '';
  if (!g.land) return g.note;
  const where = g.land === 'casindora' ? 'Casindora' : g.land === 'gidra' ? 'Gidra' : g.land === 'area' ? (g.area || 'Den or hall') : 'Noreldin';
  return `${where} · ground height ${g.y}${g.note ? ` · ${g.note}` : ''}`;
}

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
  stage.innerHTML = '<div class="spawns-root" data-own-folds><p class="empty">Opening spawn points…</p></div>';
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
  reportEditorVersion(root, version);
  let draft = { remove: [...(savedDoc.spawns?.remove || [])], add: (savedDoc.spawns?.add || []).map((row) => ({ ...row })) };
  const resDraftOf = (doc) => ({ remove: [...(doc.resources?.remove || [])], add: (doc.resources?.add || []).map((row) => ({ ...row, ...(row.catches ? { catches: [...row.catches] } : {}) })) });
  let resDraft = resDraftOf(savedDoc);
  const savedKey = () => JSON.stringify(cleanSpawns(savedDoc.spawns)) + JSON.stringify(cleanResources(savedDoc.resources));
  const ores = oreChoices();
  const trees = treeChoices();
  const flocks = sheepChoices();
  const ui = {
    q: '', zone: 'all', type: 'all', sel: '', shown: PAGE, saving: false, message: '', error: '',
    place: null, addType: 'slime', addY: 3, view: null, skipMapClick: false, reading: false, sharp: false,
    mode: 'monsters', resKind: 'ore', oreType: 'iron', treeType: 'oak', sheepType: 'meadow', fishKey: FISH_PRESETS[0].key, fishSite: null,
    game: null, gm: null, gmWrap: null, gmStatus: 'Building the game world for the map…', gmFailed: false, cursor: null,
    ground: null, cas: null, dragAt: null,
  };

  const dirty = () => savedKey() !== JSON.stringify(cleanSpawns(draft)) + JSON.stringify(cleanResources(resDraft));
  const removed = () => new Set(ui.mode === 'resources' ? resDraft.remove : draft.remove);
  const nameOf = (type) => book.types.find((t) => t.id === type)?.name || type;
  /** The ground under a point, once the game world is built (null before: the land map has no heights). */
  const ground = (x, z) => (ui.game ? groundAt(ui.game.world, x, z, ui.cas) : null);
  /** Choose a spot: its ground is read, and a monster's height follows the ground. */
  function setPlace(at) {
    ui.place = at;
    ui.ground = at ? ground(at.x, at.z) : null;
    if (ui.ground && Number.isFinite(ui.ground.y) && !ui.ground.water) ui.addY = Math.max(0, Math.min(40, ui.ground.y));
  }
  const groundHtml = (g) => (g ? `<p class="sp-ground${g.note && !/^Frozen|^High/.test(g.note) ? ' warn' : ''}" data-sp="ground">${esc(groundLine(g))}</p>` : '');
  /** The draft row the guild added with this id, in the current mode, or null. */
  const addedRow = (id) => (ui.mode === 'resources' ? resDraft.add : draft.add).find((row) => row.id === id) || null;
  /**
   * Move a point the guild added. A monster's height follows the ground; a fishing spot finds its water and bank
   * again (and stays put if the new spot has none). Returns an error message, or ''.
   */
  function moveAdded(id, at) {
    const row = addedRow(id);
    if (!row) return 'Only points the guild added can be moved. Use Move this point on a built-in one first.';
    const x = r1(at.x);
    const z = r1(at.z);
    if (ui.mode === 'resources' && row.kind === 'fish') {
      const site = fishSiteAt(ui.game?.world, x, z, ui.cas);
      if (!site) return 'No open water with a bank within reach there: the fishing spot stays where it was.';
      Object.assign(row, { x, z }, site);
      delete row.water;
      return '';
    }
    row.x = x;
    row.z = z;
    if (ui.mode !== 'resources') {
      const g = ground(x, z);
      if (g && Number.isFinite(g.y) && !g.water) row.y = Math.max(0, Math.min(40, g.y));
    }
    return '';
  }
  const resName = (row) => row.kind === 'fish'
    ? `${row.tool === 'net' ? 'Net' : 'Pole'} fishing spot · ${(row.catches || [row.type]).map(title).join(', ')}`
    : `${title(row.type)} ${row.kind === 'ore' ? 'rock' : row.kind === 'sheep' ? 'sheep' : 'tree'}`;

  function liveResources() {
    const gone = new Set(resDraft.remove);
    const rows = [];
    for (const n of book.nodes) if (!gone.has(n.id)) rows.push({ ...n, name: resName(n), built: 'built' });
    for (const add of resDraft.add) rows.push({ ...add, name: resName(add), zone: book.zoneAt(add.x, add.z), kind2: 'added' });
    return rows.map((row) => ({ ...row, kind: row.kind2 === 'added' ? 'added' : 'built', res: row.kind2 === 'added' ? row.kind : row.kind }));
  }

  function live() {
    if (ui.mode === 'resources') return liveResources();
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
      if (ui.type !== 'all') {
        if (ui.type.startsWith('kind:') ? row.res !== ui.type.slice(5) : row.type !== ui.type) return false;
      }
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

  function resourceFormHtml() {
    const place = ui.place;
    const kindOpts = Object.entries(RESOURCE_KIND_NAMES).map(([k, name]) => `<option value="${k}"${ui.resKind === k ? ' selected' : ''}>${esc(name)}</option>`).join('');
    let typeField = '';
    if (ui.resKind === 'ore') typeField = `<label>Ore <select id="sp-res-type">${ores.map((o) => `<option value="${esc(o.id)}"${ui.oreType === o.id ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`;
    else if (ui.resKind === 'tree') typeField = `<label>Tree <select id="sp-res-type">${trees.map((t) => `<option value="${esc(t.id)}"${ui.treeType === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>`;
    else if (ui.resKind === 'sheep') typeField = `<label>Breed <select id="sp-res-type">${flocks.map((t) => `<option value="${esc(t.id)}"${ui.sheepType === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>`;
    else typeField = `<label>Water and catch <select id="sp-res-fish">${FISH_PRESETS.map((f) => `<option value="${esc(f.key)}"${ui.fishKey === f.key ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>`;
    const site = ui.resKind === 'fish' && place ? ui.fishSite : null;
    const fishNote = ui.resKind !== 'fish' ? ''
      : !place ? '<p class="empty">Click open water on the map. The bank a hunter fishes from is found beside it.</p>'
        : site ? `<p class="empty">Water at ${site.y} (${esc(site.water)}). Hunters stand on the bank at ${site.standX}, ${site.standZ}.</p>`
          : '<p class="bal-msg bad">No open water with a bank within reach here. Pick a spot in the water, near its edge.</p>';
    return `<form class="sp-form" data-sp="form">
      <h3>${place ? `New ${esc(RESOURCE_KIND_NAMES[ui.resKind].toLowerCase())} at ${place.x}, ${place.z}` : 'New resource point'}</h3>
      <details class="sp-help"><summary>How to place</summary><p class="empty">Ore rocks, trees and sheep go on open ground; fishing spots go on water. Zoom in until you see the ground itself, then click where it should be. Drag the cross to fine-tune it, or focus the map and use the arrow keys (0.1 a step, Shift for 1). World 1 adds it within a minute, and every hunter sees it and can gather from it.</p></details>
      <label>Kind <select id="sp-res-kind">${kindOpts}</select></label>
      ${typeField}
      <label>X <input id="sp-x" type="number" step="0.1" value="${place ? place.x : ''}" /></label>
      <label>Z <input id="sp-z" type="number" step="0.1" value="${place ? place.z : ''}" /></label>
      ${ui.resKind === 'fish' ? '' : groundHtml(place && ui.ground)}
      ${fishNote}
      <button type="submit" class="act">Add ${esc(RESOURCE_KIND_NAMES[ui.resKind].toLowerCase())}</button>
    </form>`;
  }

  /** Exact position boxes for a point the guild added, and the built-in's way to become one. */
  function editHtml(row) {
    if (row.kind !== 'added') {
      return `<button type="button" class="act quiet" data-sp="move-built" data-id="${esc(row.id)}" title="Replace this built-in point with an editable copy you can drag, nudge or type a position for">Move this point</button>`;
    }
    const mon = ui.mode !== 'resources';
    const g = ground(row.x, row.z);
    return `<div class="sp-edit" data-sp="edit">
      <p class="empty">Drag its pin on the map, or focus the map and use the arrow keys (0.1 a step, Shift for 1), or type the exact spot.</p>
      <label>X <input id="sp-ex" type="number" step="0.1" value="${row.x}" /></label>
      <label>Z <input id="sp-ez" type="number" step="0.1" value="${row.z}" /></label>
      ${mon ? `<label>Height <input id="sp-ey" type="number" step="0.1" min="0" max="40" value="${row.y}" /></label>` : ''}
      ${groundHtml(g)}
      <button type="button" class="act" data-sp="edit-apply" data-id="${esc(row.id)}">Update point</button>
    </div>`;
  }

  function resourceDetailHtml() {
    const row = live().find((item) => item.id === ui.sel);
    if (!row) return resourceFormHtml();
    const gone = resDraft.remove.includes(row.id);
    const acts = row.kind === 'added'
      ? `<button type="button" class="act warn" data-sp="res-drop" data-id="${esc(row.id)}">Delete this point</button>`
      : `<button type="button" class="act warn" data-sp="res-remove" data-id="${esc(row.id)}">Delete this point</button>`;
    return `<div class="sp-detail">
      <h3>${esc(row.name)}</h3>
      <p>${esc(row.id)} · ${esc(row.zone || 'no zone')} · ${row.x}, ${row.z}${row.kind === 'added' ? ' · added by the guild' : ' · built in'}</p>
      ${gone ? '' : `${editHtml(row)}${acts}`}
    </div>${resourceFormHtml()}`;
  }

  function detailHtml() {
    if (ui.mode === 'resources') return resourceDetailHtml();
    const row = live().find((item) => item.id === ui.sel);
    const place = ui.place;
    const zones = [...new Set(live().map((item) => item.zone).filter(Boolean))].sort();
    const typeOpts = book.types.map((t) => `<option value="${esc(t.id)}"${ui.addType === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
    const form = `<form class="sp-form" data-sp="form">
      <h3>${place ? `New point at ${place.x}, ${place.z}` : 'New spawn point'}</h3>
      <details class="sp-help"><summary>How to place</summary><p class="empty">This is the land: Noreldin to the west, Casindora to the east, Gidra to the north, and the dens south of the sea. North is up. Scroll or pinch to zoom in until you see the ground itself, drag to move, then click to place. Drag the cross to fine-tune it, or focus the map and use the arrow keys (0.1 a step, Shift for 1). The height follows the ground under the point: World 1 only moves a monster that stays within 3 of its post's height. World 1 places it within a minute. Solo hunts still fill regions as you walk.</p></details>
      <label>Monster <select id="sp-type">${typeOpts}</select></label>
      <label>X <input id="sp-x" type="number" step="0.1" value="${place ? place.x : ''}" /></label>
      <label>Z <input id="sp-z" type="number" step="0.1" value="${place ? place.z : ''}" /></label>
      <label>Height <input id="sp-y" type="number" step="0.1" min="0" max="40" value="${ui.addY}" /></label>
      ${groundHtml(place && ui.ground)}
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
      ${gone ? '' : `${editHtml(row)}${acts}`}
    </div>${form}`;
  }

  function removedHtml() {
    if (ui.mode === 'resources') {
      const gone = book.nodes.filter((n) => resDraft.remove.includes(n.id));
      if (!gone.length) return '';
      return `<div class="sp-removed"><h4>Removed (${gone.length})</h4>${gone.map((n) => `<button type="button" class="chip" data-sp="res-undo" data-id="${esc(n.id)}">Undo ${esc(resName(n))}</button>`).join('')}</div>`;
    }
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
    const res = ui.mode === 'resources';
    const zones = [...new Set(live().map((row) => row.zone).filter(Boolean))].sort();
    const typeOpts = res
      ? [['kind:ore', 'All ore rocks'], ['kind:tree', 'All trees'], ['kind:fish', 'All fishing spots'], ['kind:sheep', 'All sheep'],
        ...[...new Set(live().map((row) => row.type))].sort().map((t) => [t, title(t)])]
      : book.types.map((t) => [t.id, t.name]);
    const useGame = !ui.gmFailed;
    const caves = res ? 0 : rows.filter(row => row.zone === 'cave').length;
    const focusId = root.contains(document.activeElement) ? document.activeElement.id : '';
    queueMicrotask(() => { if (focusId && !root.contains(document.activeElement)) root.querySelector(`#${focusId}`)?.focus({ preventScroll: true }); });
    root.innerHTML = `<div class="sp-top mg-frame">
        <div class="sp-modes" role="tablist" aria-label="What to place">
          <button type="button" role="tab" class="chip${res ? '' : ' on'}" aria-selected="${res ? 'false' : 'true'}" data-sp="mode" data-mode="monsters">Monsters</button>
          <button type="button" role="tab" class="chip${res ? ' on' : ''}" aria-selected="${res ? 'true' : 'false'}" data-sp="mode" data-mode="resources">Resources</button>
        </div>
        <input id="sp-q" type="search" placeholder="Search name, zone, id…" value="${esc(ui.q)}" aria-label="Search spawn points" />
        <select id="sp-zone" aria-label="Zone"><option value="all"${ui.zone === 'all' ? ' selected' : ''}>All zones</option>${zones.map((z) => `<option value="${esc(z)}"${ui.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select>
        <select id="sp-filter-type" aria-label="${res ? 'Resource' : 'Monster'}"><option value="all"${ui.type === 'all' ? ' selected' : ''}>${res ? 'All resources' : 'All monsters'}</option>${typeOpts.map(([id, name]) => `<option value="${esc(id)}"${ui.type === id ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>
        <span class="bal-count">${caves ? `${rows.length - caves} surface · ${caves} cave (list only)` : `${rows.length} points`}</span>
      </div>
      <div class="sp-main">
        <div class="sp-map-wrap mg-frame">
          ${mapPrompt()}
          <div class="sp-tools">
            ${useGame ? `<button type="button" class="act quiet" data-sp="gfocus">Go to selected</button>` : `<button type="button" class="act" data-sp="zin">Zoom in</button>
            <button type="button" class="act" data-sp="zout">Zoom out</button>
            <button type="button" class="act quiet" data-sp="zfit">Fit</button>`}
            <span class="sp-readout" data-sp="readout">${esc(useGame ? gameCaption() : viewCaption())}</span>
          </div>
          ${useGame ? '<div class="sp-gm-slot" data-sp="gm-slot"></div>' : mapHtml(rows)}
        </div>
        <div class="sp-side">
          ${foldHtml({ id: `sp-list-${ui.mode}`, title: res ? 'Resource points' : 'Spawn points', kicker: 'Pick one to edit', meta: `${rows.length} of ${live().length}`, cls: 'sp-list-fold', body: () => `<div class="sp-list">${listHtml(rows)}</div>` })}
          <div class="mg-frame sp-panel">${detailHtml()}${removedHtml()}</div>
        </div>
      </div>
      <div class="bal-save mg-frame" id="sp-save">${saveHtml()}</div>`;
    if (useGame) {
      const slot = root.querySelector('[data-sp="gm-slot"]');
      if (!ui.gmWrap) {
        ui.gmWrap = document.createElement('div');
        ui.gmWrap.className = 'sp-gm';
      }
      if (!ui.gm) ui.gmWrap.innerHTML = `<div class="sp-gm-wait"><p>${esc(ui.gmStatus)}</p><div class="sp-gm-bar"><i style="width:${Math.round((ui.gmProgress || 0) * 100)}%"></i></div><small>The map is the game's own world, built here the way the game builds it. Keep this tab open until the map is ready.</small></div>`;
      slot.appendChild(ui.gmWrap);
      ui.gm?.refresh();
    } else {
      paintLand();
      requestAnimationFrame(() => { if (root.isConnected) matchPanel(); });
    }
  }

  function gameCaption() {
    if (!ui.gm) return ui.gmStatus;
    const p = ui.dragAt || ui.cursor;
    if (p) {
      const g = ground(p.x, p.z);
      const h = g && Number.isFinite(g.y) ? ` · ground ${g.y}${g.water ? ' (water)' : g.walkable ? '' : ' (not walkable)'}` : g ? ' · off the land' : '';
      return `${ui.dragAt ? 'Moving to' : 'Cursor'} ${p.x}, ${p.z}${h}`;
    }
    return "The game's world map · North is up · Scroll or pinch to zoom in to the ground itself, drag to move, click to place, N hides names";
  }

  /** The map pins: every point in the current list, coloured by what it is. */
  function gmPins() {
    return filtered().map((row) => ({
      id: row.id, x: row.x, z: row.z,
      cls: `${row.kind === 'added' ? 'added ' : ''}${ui.mode === 'resources' ? `res-${row.res}` : 'mon'}`,
      title: `${row.name} · ${row.zone || 'no zone'} (${row.x}, ${row.z})${row.kind === 'added' ? ' · drag to move when selected' : ''}`,
      name: row.name,
      hue: ui.mode === 'resources' ? undefined : typeHue(row.type),
      movable: row.kind === 'added',
    }));
  }

  async function startGameMap() {
    let game;
    try {
      game = await loadGameMap((p, text) => {
        ui.gmProgress = p;
        ui.gmStatus = `Building the game world for the map: ${text || ''} ${Math.round(p * 100)}%`;
        if (!ui.gm && ui.gmWrap?.isConnected) {
          const bar = ui.gmWrap.querySelector('.sp-gm-bar i');
          const msg = ui.gmWrap.querySelector('p');
          if (bar) bar.style.width = `${Math.round(p * 100)}%`;
          if (msg) msg.textContent = ui.gmStatus;
        }
      });
      if (!current() || !root.isConnected) return;
      ui.game = game;
      ui.cas = await loadCasWater().catch(() => null);
      if (!current() || !root.isConnected) return;
      if (ui.place) setPlace(ui.place);
      ui.gmWrap.innerHTML = '';
      ui.gm = await mountGameMap(ui.gmWrap, game, {
        pins: gmPins,
        selected: () => ui.sel,
        place: () => ui.place,
        onPick: (id) => {
          ui.sel = id;
          ui.place = null;
          draw();
        },
        onPlace: (at) => {
          readPlace();
          ui.dragAt = null;
          setPlace(at);
          ui.sel = '';
          ui.fishSite = null;
          ui.error = '';
          draw();
          void updateFishSite();
        },
        onMove: (id, at) => {
          ui.dragAt = null;
          const err = moveAdded(id, at);
          ui.error = err;
          if (!err) ui.message = 'Point moved. Save to put it on World 1.';
          draw();
        },
        onDrag: (at) => {
          ui.dragAt = at;
          const read = root.querySelector('[data-sp="readout"]');
          if (read) read.textContent = gameCaption();
        },
        onNudge: (dx, dz) => {
          const row = addedRow(ui.sel);
          let at = null;
          if (row) {
            const err = moveAdded(row.id, { x: row.x + dx, z: row.z + dz });
            ui.error = err;
            at = row;
          } else if (ui.place) {
            readPlace();
            setPlace({ x: r1(ui.place.x + dx), z: r1(ui.place.z + dz) });
            ui.fishSite = null;
            at = ui.place;
            void updateFishSite();
          } else return;
          draw();
          ui.gm?.keepInView(at.x, at.z);
        },
        onCursor: (at) => {
          ui.cursor = at;
          const read = root.querySelector('[data-sp="readout"]');
          if (read) read.textContent = gameCaption();
        },
      });
      if (!current() || !root.isConnected) {
        ui.gm?.destroy();
        return;
      }
      // Do not rebuild the form over coordinates typed during loading.
      ui.gmStatus = '';
      root.querySelector('[data-sp="readout"]').textContent = gameCaption();
      ui.gm.refresh();
    } catch (err) {
      console.warn('spawn map', err);
      if (!current() || !root.isConnected) return;
      // No WebGL here (or the build failed): the painted land map instead.
      ui.gmFailed = true;
      startLandMap();
      ui.message = `The game map could not be built here (${err?.message || err}); showing the land map instead.`;
      draw({ refit: true });
    }
  }

  /** Where a fishing spot at the chosen point would have its water and bank (needs the built world). */
  async function updateFishSite() {
    if (ui.mode !== 'resources' || ui.resKind !== 'fish' || !ui.place) return;
    const at = ui.place;
    const cas = await loadCasWater().catch(() => null);
    if (ui.place !== at) return;
    ui.fishSite = fishSiteAt(ui.game?.world, at.x, at.z, cas);
    if (ui.fishSite) {
      const preset = fishPreset(ui.fishKey);
      // The catch follows the water it was put in, unless it already fits.
      if (!preset || (ui.fishSite.water !== 'water' && preset.water !== ui.fishSite.water)) ui.fishKey = presetForWater(ui.fishSite.water).key;
    }
    draw();
  }

  function readPlace() {
    const x = typed(root.querySelector('#sp-x')?.value);
    const z = typed(root.querySelector('#sp-z')?.value);
    const y = typed(root.querySelector('#sp-y')?.value);
    ui.addType = root.querySelector('#sp-type')?.value || ui.addType;
    const resType = root.querySelector('#sp-res-type')?.value;
    if (resType && ui.resKind === 'ore') ui.oreType = resType;
    if (resType && ui.resKind === 'tree') ui.treeType = resType;
    if (resType && ui.resKind === 'sheep') ui.sheepType = resType;
    ui.fishKey = root.querySelector('#sp-res-fish')?.value || ui.fishKey;
    if (Number.isFinite(y)) ui.addY = y;
    if (Number.isFinite(x) && Number.isFinite(z) && (x !== ui.place?.x || z !== ui.place?.z)) {
      const height = ui.addY;
      setPlace({ x, z });
      // A height typed in the box is kept; only a new spot picks up the ground's.
      if (Number.isFinite(y) && y !== height) ui.addY = y;
    }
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
    if (el.id === 'sp-res-kind') { readPlace(); ui.resKind = el.value; ui.fishSite = null; draw(); void updateFishSite(); }
    if (el.id === 'sp-res-type' || el.id === 'sp-res-fish') readPlace();
    if (el.id === 'sp-x' || el.id === 'sp-z') {
      // Wait for both numbers: redrawing after X alone would wipe the Z still being typed.
      if (!Number.isFinite(typed(root.querySelector('#sp-x')?.value)) || !Number.isFinite(typed(root.querySelector('#sp-z')?.value))) return;
      readPlace(); ui.fishSite = null; draw(); void updateFishSite();
      // Show the typed point on the map, close enough to see the ground there.
      if (ui.place) ui.gm?.focus(ui.place.x, ui.place.z, 120);
    }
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
      ui.fishSite = null;
      draw();
      void updateFishSite();
      return;
    }
    const btn = event.target.closest('[data-sp]');
    if (!btn) return;
    const act = btn.dataset.sp;
    if (act === 'mode') {
      const mode = btn.dataset.mode === 'resources' ? 'resources' : 'monsters';
      if (mode === ui.mode) return;
      ui.mode = mode;
      ui.sel = '';
      ui.type = 'all';
      ui.zone = 'all';
      ui.shown = PAGE;
      ui.fishSite = null;
      draw({ refit: true });
      void updateFishSite();
      return;
    }
    if (act === 'gfocus') {
      const row = live().find((item) => item.id === ui.sel) || ui.place;
      if (row && ui.gm) ui.gm.focus(row.x, row.z, 120);
      return;
    }
    if (act === 'move-built') {
      const id = btn.dataset.id;
      const row = live().find((item) => item.id === id);
      if (!row) return;
      let copy;
      if (ui.mode === 'resources') {
        copy = { id: newResId(), kind: row.res, type: row.type, x: row.x, z: row.z };
        if (row.res === 'fish') {
          const site = fishSiteAt(ui.game?.world, row.x, row.z, ui.cas);
          if (!site) {
            ui.error = 'This fishing spot cannot be copied until the game map has loaded the water around it.';
            draw();
            return;
          }
          Object.assign(copy, { tool: row.tool || 'rod', catches: [...(row.catches || [row.type])] }, site);
          delete copy.water;
        }
        if (!resDraft.remove.includes(id)) resDraft.remove.push(id);
        resDraft.add.push(copy);
      } else {
        const g = ground(row.x, row.z);
        copy = { id: newId(), type: row.type, x: row.x, z: row.z, y: g && Number.isFinite(g.y) && !g.water ? g.y : row.y };
        if (!draft.remove.includes(id)) draft.remove.push(id);
        draft.add.push(copy);
      }
      ui.sel = copy.id;
      ui.place = null;
      ui.error = '';
      ui.message = 'Replaced with a copy you can move: drag its pin, nudge it with the arrow keys, or type the spot. Save to put it on World 1.';
      draw();
      return;
    }
    if (act === 'edit-apply') {
      const row = addedRow(btn.dataset.id);
      if (!row) return;
      const x = typed(root.querySelector('#sp-ex')?.value);
      const z = typed(root.querySelector('#sp-ez')?.value);
      const y = typed(root.querySelector('#sp-ey')?.value);
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        ui.error = 'Type both X and Z.';
        draw();
        return;
      }
      const before = row.y;
      const moved = x !== row.x || z !== row.z;
      const err = moved ? moveAdded(row.id, { x, z }) : '';
      // A moved point takes the ground's height, unless the Height box was changed by hand too.
      if (!err && ui.mode !== 'resources' && Number.isFinite(y) && (!moved || y !== before)) row.y = Math.max(0, Math.min(40, y));
      ui.error = err;
      if (!err) ui.message = 'Point updated. Save to put it on World 1.';
      draw();
      if (!err) ui.gm?.focus(row.x, row.z, 120);
      return;
    }
    if (act === 'res-remove') {
      const id = btn.dataset.id;
      if (!resDraft.remove.includes(id)) resDraft.remove.push(id);
      ui.sel = '';
      ui.message = 'Removed. Save to take it off World 1.';
      draw();
      return;
    }
    if (act === 'res-undo') {
      resDraft.remove = resDraft.remove.filter((id) => id !== btn.dataset.id);
      draw();
      return;
    }
    if (act === 'res-drop') {
      resDraft.add = resDraft.add.filter((row) => row.id !== btn.dataset.id);
      ui.sel = '';
      draw();
      return;
    }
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
      resDraft = resDraftOf(savedDoc);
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
      const nextDoc = sanitizeStatOverrides({ ...savedDoc, spawns: draft, resources: resDraft });
      const lines = describeStatChanges(savedDoc, nextDoc);
      if (!lines.length || ui.saving) return;
      const warning = ui.game ? '' : 'The map has not checked terrain or heights.\n\n';
      if (!confirm(`${warning}Save spawn changes to World 1?\n\n${lines.slice(0, 8).join('\n')}`)) return;
      ui.saving = true;
      ui.error = '';
      draw();
      try {
        const result = await saveStats(session, nextDoc, version);
        const fresh = sanitizeStatOverrides(result.overrides);
        const wanted = JSON.stringify(cleanResources(nextDoc.resources));
        savedDoc.spawns = fresh.spawns;
        savedDoc.resources = fresh.resources;
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        draft = { remove: [...(fresh.spawns?.remove || [])], add: (fresh.spawns?.add || []).map((row) => ({ ...row })) };
        const kept = JSON.stringify(cleanResources(fresh.resources)) === wanted;
        if (!kept) {
          // An admin service older than this page drops the resource section: say so rather than lose it quietly.
          ui.error = 'Saved, but the admin service did not keep the resource points: it needs updating before they can be saved. Your resource changes are still here, unsaved.';
        } else {
          resDraft = resDraftOf(fresh);
          ui.message = `Saved as version ${version}. World 1 picks it up within a minute.`;
        }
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
    if (ui.mode === 'resources') {
      const id = newResId();
      let row;
      if (ui.resKind === 'fish') {
        const site = ui.fishSite;
        const preset = fishPreset(ui.fishKey);
        if (!site || !preset) {
          ui.error = 'A fishing spot needs open water with a bank beside it. Click the water near its edge.';
          draw();
          return;
        }
        row = { id, kind: 'fish', type: preset.catches[0], tool: preset.tool, catches: [...preset.catches], x, z, ...site };
        delete row.water;
      } else {
        row = { id, kind: ui.resKind, type: ui.resKind === 'ore' ? ui.oreType : ui.resKind === 'sheep' ? ui.sheepType : ui.treeType, x, z };
      }
      resDraft.add.push(row);
      ui.sel = id;
      ui.place = null;
      ui.fishSite = null;
      ui.error = '';
      ui.message = 'Point added. Save to put it on World 1.';
      draw();
      return;
    }
    const id = newId();
    const g = ui.ground;
    draft.add.push({ id, type: ui.addType, x, z, y: Math.max(0, Math.min(40, ui.addY)) });
    ui.sel = id;
    ui.place = null;
    ui.ground = null;
    ui.error = '';
    ui.message = g && g.note && !/^Frozen|^High/.test(g.note) ? `Point added, but check it: ${g.note}` : 'Point added. Save to put it on World 1.';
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

  function startLandMap() {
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
  }
  const onResize = () => {
    if (!root.isConnected) {
      window.removeEventListener('resize', onResize);
      return;
    }
    paintLand();
    requestAnimationFrame(() => { if (root.isConnected) matchPanel(); });
  };
  window.addEventListener('resize', onResize);
  // The point list is a drop-down (closed on a phone); opening it draws the page again with the list.
  bindFolds(root, () => draw());

  draw({ refit: true });
  connectMap(stage, root, startGameMap, () => {
    window.removeEventListener('resize', onResize);
    ui.gm?.destroy();
    ui.gm = ui.game = ui.gmWrap = null;
  });
}

/**
 * Teleport portals the guild master places from the dashboard. They are saved in the balance document's `portals`
 * (cleanPortals in supabase/functions/_shared/statBounds.js); World 1 picks the document up within a minute, accepts
 * arrivals at them and tells every hunter, whose game builds the same arch (src/world/teleport.js syncPlacedPortals).
 * Hunters attune and use a placed portal exactly as a built-in one.
 *
 * The map is the game's own world map (./gameMap.js), as on the Spawns page: tap open ground to choose a spot, drag
 * the selected portal to move it, arrow keys nudge.
 */
import { connectMap, loadGameMap, mapPrompt, mountGameMap } from './gameMap.js';
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { PORTALS, arrivalOf } from '../data/portals.js';
import { groundAt, loadCasWater } from './resourcePlace.js';
import { cleanPortals, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { bindFolds, foldHtml } from './fold.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = (n) => Math.round(n * 10) / 10;

/** Which way the arch opens: hunters step out of it on that side. Yaw as the game uses it (0 opens to the south, +z). */
export const PORTAL_FACINGS = [
  { id: 's', name: 'Opens south', yaw: 0 },
  { id: 'e', name: 'Opens east', yaw: 1.57 },
  { id: 'n', name: 'Opens north', yaw: 3.14 },
  { id: 'w', name: 'Opens west', yaw: -1.57 },
];

export function facingOf(yaw) {
  let best = PORTAL_FACINGS[0];
  for (const f of PORTAL_FACINGS) {
    const d = Math.abs(Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)));
    if (d < Math.abs(Math.atan2(Math.sin(yaw - best.yaw), Math.cos(yaw - best.yaw)))) best = f;
  }
  return best;
}

/** A new placed-portal id the guild has not used yet. */
export function newPortalId(taken = new Set()) {
  for (;;) {
    const id = `tp_${Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '')}`;
    if (/^tp_[a-z0-9]{4,24}$/.test(id) && !taken.has(id)) return id;
  }
}

/** Half the room a hunter needs to stand, and how high above the arch's ground its arrival spot may lie. */
const BODY = 0.35;
const STEP = 1.01;

/** True when something solid (a tree, a wall, a rock) covers (x, z) for a hunter-sized circle. */
function solidAt(world, x, z, r = BODY) {
  for (let bz = Math.floor((z - r) / 4); bz <= Math.floor((z + r) / 4); bz++) {
    for (let bx = Math.floor((x - r) / 4); bx <= Math.floor((x + r) / 4); bx++) {
      for (const c of world.buckets?.get(`${bx},${bz}`) || []) {
        if (c.type === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r + r : Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return true;
      }
    }
  }
  return false;
}

/**
 * What is wrong with a portal's spot, or '' when hunters can use it: the arch and the step in front of it (where
 * everyone arrives) both have to be dry ground a hunter can stand on, on one level, with nothing solid in the way.
 * `world` is the built game world and `cas` Casindora's terrain (loadCasWater); without the world nothing can be
 * checked and the spot is taken as it is.
 */
export function portalSpotProblem(world, portal, cas) {
  if (!world || !Number.isFinite(portal?.x) || !Number.isFinite(portal?.z)) return '';
  const arch = groundAt(world, portal.x, portal.z, cas);
  const out = arrivalOf(portal);
  const step = groundAt(world, out.x, out.z, cas);
  if (!arch?.land || !step?.land) return 'That spot is off the land.';
  if (arch.water || step.water) return arch.water ? 'That spot is in the water.' : 'Hunters would arrive in the water: move it back, or change which way it opens.';
  if (!arch.walkable) return 'Hunters cannot walk there.';
  if (!step.walkable) return 'Hunters cannot stand where they would arrive: move it, or change which way it opens.';
  if (Math.abs(arch.y - step.y) > STEP) return 'It opens onto a ledge: move it to level ground, or change which way it opens.';
  if (solidAt(world, portal.x, portal.z)) return 'Something solid stands there (a tree, a rock or a wall): move it a few steps.';
  if (solidAt(world, out.x, out.z)) return 'Something solid stands where hunters would arrive: move it, or change which way it opens.';
  return '';
}

export async function mountPortals(stage, session, stamp) {
  const current = () => !stamp || stage.dataset.portals === stamp;
  stage.innerHTML = '<div class="portals-root" data-own-folds><p class="empty">Opening teleport portals…</p></div>';
  const root = stage.querySelector('.portals-root');
  bindFolds(root, () => draw());
  let server;
  try {
    server = await loadStats(session);
  } catch (err) {
    if (!current() || !root.isConnected) return;
    root.innerHTML = `<p class="empty">${esc(err.message || 'Teleport portals could not be loaded.')}</p>`;
    return;
  }
  if (!current() || !root.isConnected) return;
  let savedDoc = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  reportEditorVersion(root, version);
  const copy = (doc) => cleanPortals(doc.portals).add.map((row) => ({ ...row }));
  let draft = copy(savedDoc);
  const ui = { sel: '', place: null, name: '', where: '', facing: 's', saving: false, message: '', error: '', gm: null, world: null, cas: null, gmWrap: null, gmStatus: 'Building the game world for the map…', gmFailed: false };

  const dirty = () => JSON.stringify(cleanPortals({ add: draft }).add) !== JSON.stringify(cleanPortals(savedDoc.portals).add);
  /** The problem with a portal's spot, once the game world is built to check it against. */
  const spotProblem = (p) => (p ? portalSpotProblem(ui.world, p, ui.cas || undefined) : '');
  const selected = () => draft.find((p) => p.id === ui.sel) || null;

  const pins = () => [
    ...PORTALS.map((p) => ({ id: `built:${p.id}`, x: p.x, z: p.z, cls: 'portal-built', title: `${p.name} (built-in) · ${r1(p.x)}, ${r1(p.z)}`, name: p.name })),
    ...draft.map((p) => ({ id: p.id, x: p.x, z: p.z, cls: 'portal-added added', title: `${p.name} · ${p.x}, ${p.z} · drag to move when selected`, name: p.name, movable: true })),
  ];

  function readForm() {
    const v = (id) => root.querySelector(`#${id}`)?.value ?? '';
    ui.name = v('pt-name');
    ui.where = v('pt-place');
    ui.facing = v('pt-facing') || ui.facing;
    const x = Number(v('pt-x'));
    const z = Number(v('pt-z'));
    if (v('pt-x') !== '' && v('pt-z') !== '' && Number.isFinite(x) && Number.isFinite(z)) ui.place = { x: r1(x), z: r1(z) };
  }

  function formHtml() {
    const row = selected();
    const at = row || ui.place;
    const facing = row ? facingOf(row.yaw).id : ui.facing;
    const bad = at && spotProblem({ x: at.x, z: at.z, yaw: PORTAL_FACINGS.find((f) => f.id === facing).yaw });
    const ground = at && ui.world ? `<p class="sp-ground${bad ? ' warn' : ''}">${esc(bad || 'Open ground: hunters can arrive here.')}</p>` : '';
    return `<form class="pt-form" data-pt="form">
      <h3>${row ? `Edit ${esc(row.name)}` : 'Place a portal'}</h3>
      <p class="sp-note">${row ? 'Change it, or drag it on the map. Save to put it on World 1.' : 'Tap open ground on the map (or type X and Z), name it, then Add.'}</p>
      <label>Name <input id="pt-name" maxlength="32" required value="${esc(row ? row.name : ui.name)}" placeholder="e.g. Ridge Portal" /></label>
      <label>Place <input id="pt-place" maxlength="48" value="${esc(row ? row.place : ui.where)}" placeholder="Shown under the name in the portal list" /></label>
      <div class="pt-xy">
        <label>X <input id="pt-x" type="number" step="0.1" value="${at ? esc(at.x) : ''}" /></label>
        <label>Z <input id="pt-z" type="number" step="0.1" value="${at ? esc(at.z) : ''}" /></label>
      </div>
      ${ground}
      <label>Facing <select id="pt-facing">${PORTAL_FACINGS.map((f) => `<option value="${f.id}"${f.id === facing ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
      <div class="pt-actions">
        ${row
    ? '<button type="submit" class="act">Update portal</button><button type="button" class="act quiet" data-pt="remove">Remove portal</button><button type="button" class="act quiet" data-pt="new">New portal</button>'
    : '<button type="submit" class="act">Add portal</button>'}
      </div>
    </form>`;
  }

  function listHtml() {
    if (!draft.length) return `<p class="empty">No placed portals yet. The ${PORTALS.length} built-in portals show on the map in blue.</p>`;
    return `<ul class="pt-list">${draft.map((p) => `<li><button type="button" class="pt-item${p.id === ui.sel ? ' on' : ''}" data-pt="pick" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(p.place || '')} · ${p.x}, ${p.z} · ${esc(facingOf(p.yaw).name.toLowerCase())}</small></button></li>`).join('')}</ul>`;
  }

  function saveHtml() {
    const lines = describeStatChanges(savedDoc, sanitizeStatOverrides({ ...savedDoc, portals: { add: draft } })).filter((l) => l.startsWith('portals.'));
    return `<div class="pt-save">
      <span>${ui.error ? `<b class="warn">${esc(ui.error)}</b>` : ui.message ? esc(ui.message) : dirty() ? `${lines.length} unsaved change${lines.length === 1 ? '' : 's'}` : `Saved · version ${version}`}</span>
      <button type="button" class="act quiet" data-pt="discard"${dirty() && !ui.saving ? '' : ' disabled'}>Discard</button>
      <button type="button" class="act" data-pt="save"${dirty() && !ui.saving ? '' : ' disabled'}>${ui.saving ? 'Saving…' : 'Save to World 1'}</button>
    </div>`;
  }

  const mapHelp = 'Tap open ground to choose a spot. Blue: built-in portals. Green ring: placed by the guild.';
  function draw() {
    if (!root.isConnected) return;
    root.innerHTML = `<div class="sp-top mg-frame"><b>Teleport portals</b><span class="bal-count">${PORTALS.length} built-in · ${draft.length} placed</span></div>
      <div class="sp-main">
        <div class="sp-map-wrap mg-frame">
          ${mapPrompt()}
          <div class="pt-built"><h3>Built-in portals</h3>${PORTALS.map(p =>
            `<div><span>${esc(p.name)}</span><small>X ${r1(p.x)} · Z ${r1(p.z)}</small></div>`).join('')}</div>
          <div class="sp-tools"><span class="sp-readout">${esc(ui.gm ? mapHelp : ui.gmStatus)}</span></div>
          <div class="sp-gm-slot" data-pt="gm-slot"></div>
        </div>
        <div class="sp-side">
          ${foldHtml({ id: 'pt-list', title: 'Placed portals', kicker: 'Pick one to edit', meta: `${draft.length} placed`, cls: 'sp-list-fold', body: () => `<div class="sp-list">${listHtml()}</div>` })}
          <div class="mg-frame sp-panel">${formHtml()}</div>
        </div>
      </div>
      <div class="bal-save mg-frame">${saveHtml()}</div>`;
    const slot = root.querySelector('[data-pt="gm-slot"]');
    if (!ui.gmWrap) {
      ui.gmWrap = document.createElement('div');
      ui.gmWrap.className = 'sp-gm';
      ui.gmWrap.innerHTML = `<div class="sp-gm-wait"><p>${esc(ui.gmStatus)}</p></div>`;
    }
    if (ui.gmFailed) ui.gmWrap.innerHTML = '<p class="empty">The game map could not be built here. Type X and Z instead.</p>';
    slot.appendChild(ui.gmWrap);
    ui.gm?.refresh();
  }

  async function startMap() {
    try {
      const game = await loadGameMap((p, text) => {
        ui.gmStatus = `Building the game world for the map: ${text || ''} ${Math.round(p * 100)}%`;
        const msg = ui.gmWrap?.querySelector('.sp-gm-wait p');
        if (msg) msg.textContent = ui.gmStatus;
      });
      if (!current() || !root.isConnected) return;
      ui.cas = await loadCasWater().catch(() => null);
      if (!current() || !root.isConnected) return;
      ui.gmWrap.innerHTML = '';
      ui.world = game.world;
      ui.gm = await mountGameMap(ui.gmWrap, game, {
        pins,
        selected: () => ui.sel,
        place: () => (ui.sel ? null : ui.place),
        onPick: (id) => {
          readForm();
          if (id.startsWith('built:')) {
            ui.message = 'Built-in portals cannot be moved or removed here.';
            draw();
            return;
          }
          ui.sel = id;
          ui.place = null;
          ui.message = '';
          draw();
        },
        onPlace: (at) => {
          readForm();
          ui.sel = '';
          ui.place = { x: r1(at.x), z: r1(at.z) };
          ui.error = '';
          draw();
        },
        onMove: (id, at) => {
          const row = draft.find((p) => p.id === id);
          if (!row) return;
          row.x = r1(at.x);
          row.z = r1(at.z);
          ui.message = 'Portal moved. Save to put it on World 1.';
          draw();
        },
        onNudge: (dx, dz) => {
          readForm();
          const row = selected();
          const at = row || ui.place;
          if (!at) return;
          at.x = r1(at.x + dx);
          at.z = r1(at.z + dz);
          draw();
          ui.gm?.keepInView?.(at.x, at.z);
        },
      });
      if (!current() || !root.isConnected) {
        ui.gm?.destroy();
        return;
      }
      // Keep all fields intact, including partially typed coordinates.
      ui.gmStatus = '';
      root.querySelector('.sp-readout').textContent = mapHelp;
      ui.gm.refresh();
    } catch (err) {
      console.warn('portal map', err);
      if (!current() || !root.isConnected) return;
      ui.gmFailed = true;
      ui.gmStatus = 'Terrain checks unavailable.';
      root.querySelector('.sp-readout').textContent = ui.gmStatus;
      ui.gmWrap.innerHTML = '<p class="empty">The game map could not be built here. Type X and Z instead.</p>';
    }
  }

  root.addEventListener('submit', (event) => {
    if (!event.target.closest('[data-pt="form"]')) return;
    event.preventDefault();
    readForm();
    const row = selected();
    const at = ui.place || row;
    const name = ui.name.replace(/\s+/g, ' ').trim();
    const yaw = PORTAL_FACINGS.find((f) => f.id === ui.facing)?.yaw ?? 0;
    const next = { id: row?.id || newPortalId(new Set(draft.map((p) => p.id))), name, place: ui.where.replace(/\s+/g, ' ').trim(), x: at?.x, z: at?.z, yaw };
    const ok = cleanPortals({ add: [next] }).add[0];
    if (!ok) {
      ui.error = !Number.isFinite(next.x) || !Number.isFinite(next.z)
        ? 'Tap the map or type X and Z.'
        : 'Name it (up to 32 letters, digits, spaces and \' , . & -), with a place of up to 48.';
      draw();
      return;
    }
    const bad = spotProblem(ok);
    if (bad) {
      ui.error = bad;
      draw();
      return;
    }
    if (row) Object.assign(row, ok);
    else draft.push(ok);
    ui.sel = ok.id;
    ui.place = null;
    ui.name = '';
    ui.where = '';
    ui.error = '';
    ui.message = row ? 'Portal updated. Save to put it on World 1.' : 'Portal added. Save to put it on World 1.';
    draw();
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-pt]');
    if (!btn || btn.tagName === 'FORM') return;
    const act = btn.dataset.pt;
    if (act === 'pick') {
      ui.sel = btn.dataset.id;
      ui.place = null;
      ui.message = '';
      const row = selected();
      if (row) ui.gm?.focus(row.x, row.z, 120);
      draw();
    } else if (act === 'new') {
      ui.sel = '';
      ui.message = '';
      draw();
    } else if (act === 'remove') {
      const row = selected();
      if (!row || !confirm(`Remove ${row.name}? Hunters who attuned it keep it in their save, but it leaves every list once this is saved.`)) return;
      draft = draft.filter((p) => p.id !== row.id);
      ui.sel = '';
      ui.message = 'Portal removed. Save to take it off World 1.';
      draw();
    } else if (act === 'discard') {
      draft = copy(savedDoc);
      ui.sel = '';
      ui.message = '';
      ui.error = '';
      draw();
    } else if (act === 'save') {
      const nextDoc = sanitizeStatOverrides({ ...savedDoc, portals: { add: draft } });
      const lines = describeStatChanges(savedDoc, nextDoc).filter((l) => l.startsWith('portals.'));
      if (!lines.length || ui.saving) return;
      // A portal dragged or nudged since it was added: only spots that changed are checked.
      const was = new Map(copy(savedDoc).map((p) => [p.id, p]));
      const wrong = draft.find((p) => {
        const old = was.get(p.id);
        return (!old || old.x !== p.x || old.z !== p.z || old.yaw !== p.yaw) && spotProblem(p);
      });
      if (wrong) {
        ui.sel = wrong.id;
        ui.error = `${wrong.name}: ${spotProblem(wrong)}`;
        draw();
        return;
      }
      const warning = ui.world ? '' : 'The map has not checked the arrival spots.\n\n';
      if (!confirm(`${warning}Save teleport portals to World 1?\n\n${lines.slice(0, 10).join('\n')}`)) return;
      ui.saving = true;
      ui.error = '';
      draw();
      try {
        const result = await saveStats(session, nextDoc, version);
        const fresh = sanitizeStatOverrides(result.overrides);
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        const wanted = JSON.stringify(cleanPortals(nextDoc.portals).add);
        if (JSON.stringify(cleanPortals(fresh.portals).add) !== wanted) {
          // An admin service older than this page drops the portals section: say so rather than lose the edits quietly.
          ui.error = 'Saved, but the admin service did not keep the portals: it needs updating first. Your portal changes are still here, unsaved.';
          savedDoc = { ...fresh };
        } else {
          savedDoc = fresh;
          draft = copy(fresh);
          ui.message = `Saved as version ${version}. World 1 picks it up within a minute.`;
        }
      } catch (err) {
        ui.error = err.message || 'Teleport portals could not be saved.';
      }
      ui.saving = false;
      draw();
    }
  });

  draw();
  connectMap(stage, root, startMap, () => {
    ui.gm?.destroy();
    ui.gm = ui.world = ui.gmWrap = null;
  });
}

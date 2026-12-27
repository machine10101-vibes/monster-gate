/**
 * The game's own world map in the guild master's dashboard. The world is built here as the game builds it
 * (src/world/world.js), off screen, and shown the way the hunter's map shows it (src/ui/hud.js, 'map'): the world's
 * map picture with its place names, and, zoomed in, the world itself photographed from straight above
 * (src/ui/mapDetail.js). Spawn points sit on it as pins; a click on open ground picks a spot.
 *
 * The two editors share a world. Release it after a short gap outside both editors.
 */
import { layoutPlaymapLabels } from '../ui/hudLayout.js';

/** One step (×1.6) closer than the hunter's world map (48), for placing spawn points precisely. */
const MAX_ZOOM = 80;
/** The renderer only takes photos: one square at a time, up to this many pixels across. */
const PHOTO_PX = 512;

let loading = null;
let viewers = 0;
let releaseTimer;

function releaseIdleWorld() {
  const pending = loading;
  if (!pending || viewers) return;
  // Wait for a cold build to settle. A return during that time can still reuse the same world.
  pending.then(game => {
    if (viewers || pending !== loading) return;
    loading = null;
    game.mapDetailStep = null;
    game.clearDetail?.();
    // Parked chunks are detached from the scene, and the terrain painter can
    // still own a timer. Release both along with the private editor scene.
    const world = game.world;
    clearTimeout(world.casMapJob);
    world.parked = [];
    world.group.clear();
    for (const den of world.dens || []) den.group.clear();
    game.world = null;
    game.renderer.dispose();
    game.renderer.forceContextLoss();
    game.scene.clear();
    game.sky = null;
  }, () => {});
}

// Building the 3D world can block navigation on a slow device. Keep the lists
// immediately usable and share one requested map across the two editors.
export function mapPrompt() {
  return `<div class="sp-map-prompt">
    <button type="button" class="act" data-open-map>Open world map</button>
    <small>Check terrain in 3D. The map takes a minute or more to load and closes 30 seconds after leaving both editors.</small>
  </div>`;
}

export function connectMap(stage, root, start, dispose) {
  let opened = false;
  function open() {
    clearTimeout(releaseTimer);
    opened = true;
    viewers++;
    root.classList.remove('map-closed');
    root.removeEventListener('click', onClick);
    void start();
  }
  function onClick(event) {
    if (event.target.closest('[data-open-map]')) open();
  }
  if (loading) open();
  else {
    root.classList.add('map-closed');
    root.addEventListener('click', onClick);
  }
  const observer = new MutationObserver(() => {
    if (root.isConnected) return;
    observer.disconnect();
    root.removeEventListener('click', onClick);
    dispose();
    if (opened && --viewers === 0 && loading) releaseTimer = setTimeout(releaseIdleWorld, 30000);
  });
  observer.observe(stage, { childList: true });
}

/**
 * Build (once) everything the map needs: the world, a renderer, the scene and the sky. `onProgress(p, text)` follows
 * the build. Resolves to a small stand-in for the game: { world, renderer, scene, sky, mapDetailStep }.
 */
export function loadGameMap(onProgress) {
  if (!loading) {
    loading = (async () => {
      const [THREE, { World }, { Sky }, { defaultQuality }] = await Promise.all([
        import('three'),
        import('../world/world.js'),
        import('../world/sky.js'),
        import('../engine/quality.js'),
      ]);
      const canvas = document.createElement('canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.setPixelRatio(1);
      renderer.setSize(PHOTO_PX, PHOTO_PX, false);
      const quality = defaultQuality();
      const scene = new THREE.Scene();
      const world = new World(quality);
      await world.build((p, text) => listeners.forEach((fn) => fn(p, text)), { both: true });
      scene.add(world.group);
      for (const den of world.dens || []) scene.add(den.group);
      const sky = new Sky(scene, quality);
      if (sky.sun) sky.sun.castShadow = !!quality.shadows;
      // Like the game after loading: land far from the middle is parked, and each photo puts back what it shows.
      world.parkBeyond?.(72, 73, 96);
      const game = { world, renderer, scene, sky, mapDetailStep: null, quality };
      return game;
    })();
    loading.catch(() => { loading = null; });
  }
  if (onProgress) listeners.add(onProgress);
  return loading.finally(() => listeners.delete(onProgress));
}

const listeners = new Set();

/** At or above this zoom each pin carries its name, so points that sit close together can be told apart. */
export const PIN_NAME_ZOOM = 20;
/** How far a press may move (px) and still count as a tap: a mouse is steadier than a finger. */
const TAP_SLOP = { mouse: 4, pen: 6, touch: 10 };

/**
 * Mount the map in `host`. It handles like the hunter's World Map (src/ui/hud.js, 'map'): wheel, pinch or the
 * buttons zoom about the pointer, a drag or one finger moves, a double click zooms in (and back out from the
 * closest zoom), the same landmarks and place names, and N (or the Names button) hides the names. On top of that:
 *   pins()             -> [{ id, x, z, cls, title, name?, hue?, movable? }]: the points to show; again on refresh().
 *   selected()         -> id of the selected pin, or ''.
 *   place()            -> { x, z } of a chosen spot to mark, or null.
 *   onPick(id)         a pin was tapped.
 *   onPlace({x, z})    open ground was tapped, or the chosen-spot marker was dragged and let go.
 *   onMove(id, {x, z}) a movable pin (the selected point the guild added) was dragged and let go.
 *   onDrag({x, z})     the marker or a pin is being dragged: where it is now.
 *   onNudge(dx, dz)    an arrow key with the map focused: one step is 0.1 (Shift: 1).
 *   onCursor({x, z})   the pointer moved over the map.
 * Returns { refresh(), focus(x, z, width), destroy(), view }.
 */
export async function mountGameMap(host, game, opts = {}) {
  const { mountMapDetail, clearMapDetail } = await import('../ui/mapDetail.js');
  const { landMapLabels } = await import('../ui/mapLabels.js');
  const { paintWorldMapMarks } = await import('../ui/mapMarks.js');
  const { visibleMonsterGates } = await import('../ui/gateMarkers.js');
  if (!host.isConnected) return null;
  const world = game.world;
  const src = world.minimapCanvas;
  const ox = world.minimapOrigin?.x || 0;
  const oz = world.minimapOrigin?.z || 0;
  const mapScale = world.minimapScale || 1;
  const mapW = src.width / mapScale;
  const mapH = src.height / mapScale;

  const frame = document.createElement('div');
  frame.className = 'playmap gm-map';
  frame.tabIndex = 0;
  // An id, so the dashboard can give the map its focus back after it redraws around it (arrow-key nudges).
  frame.id = 'gm-map';
  frame.setAttribute('role', 'application');
  frame.setAttribute('aria-label', 'World map. Wheel or pinch to zoom, drag to move, tap open ground to place a point, arrow keys to nudge it, N hides names.');
  frame.style.setProperty('--map-w', String(src.width));
  frame.style.setProperty('--map-h', String(src.height));
  const fit = document.createElement('div');
  fit.className = 'playmap-fit';
  const c = document.createElement('canvas');
  c.className = 'bigmap';
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0);
  // The same landmarks the hunter's map paints: Gate, Guild, waygate, portals, smithy, mine and lake.
  paintWorldMapMarks(ctx, world, ox, oz, mapScale);
  fit.appendChild(c);
  frame.appendChild(fit);
  const pct = (x, z) => ({ l: ((x - ox) / mapW) * 100, t: ((z - oz) / mapH) * 100 });
  for (const gate of visibleMonsterGates(world)) {
    const p = pct(gate.x, gate.z);
    if (p.l < 0 || p.t < 0 || p.l > 100 || p.t > 100) continue;
    const marker = document.createElement('i');
    marker.className = 'playmap-gate-pin';
    marker.title = gate.name || 'Monster Gate';
    marker.style.left = `${p.l.toFixed(3)}%`;
    marker.style.top = `${p.t.toFixed(3)}%`;
    fit.appendChild(marker);
  }
  const leads = document.createElement('canvas');
  leads.className = 'playmap-leads';
  leads.width = 720;
  leads.height = Math.max(1, Math.round(720 * (src.height / src.width)));
  fit.appendChild(leads);
  const pinLayer = document.createElement('div');
  pinLayer.className = 'gm-pins';
  fit.appendChild(pinLayer);
  const zoomControls = document.createElement('div');
  zoomControls.className = 'playmap-zoom-controls';
  const names = document.createElement('button');
  names.type = 'button';
  names.className = 'gm-names';
  names.textContent = 'Names';
  names.setAttribute('aria-pressed', 'true');
  names.title = 'Show or hide place names (N)';
  const zoomOut = document.createElement('button');
  zoomOut.type = 'button';
  zoomOut.textContent = '−';
  zoomOut.setAttribute('aria-label', 'Zoom map out');
  const zoomIn = document.createElement('button');
  zoomIn.type = 'button';
  zoomIn.textContent = '+';
  zoomIn.setAttribute('aria-label', 'Zoom map in');
  zoomControls.append(names, zoomOut, zoomIn);
  frame.appendChild(zoomControls);
  host.innerHTML = '';
  host.appendChild(frame);

  // Place names, laid out for the map's size on screen as the game lays them out, with the game's leader lines.
  const labelPins = landMapLabels(world).map((label) => ({ ...label, nx: pct(label.x, label.z).l, ny: pct(label.x, label.z).t }));
  let labelEls = [];
  let labelScale = 0;
  const placeLabels = (scale) => {
    labelScale = scale;
    const r = fit.getBoundingClientRect();
    const placed = layoutPlaymapLabels(labelPins, { mapW: (r.width / (view.scale || 1) || 720) * scale, mapH: (r.height / (view.scale || 1) || 560) * scale });
    const lctx = leads.getContext('2d');
    lctx.clearRect(0, 0, leads.width, leads.height);
    lctx.strokeStyle = 'rgba(255, 248, 232, 0.55)';
    lctx.lineWidth = 1.2 / scale;
    for (const label of placed) {
      if (!label.visible || !label.lead) continue;
      lctx.beginPath();
      lctx.moveTo(label.ax / 100 * leads.width, label.ay / 100 * leads.height);
      lctx.lineTo(label.x / 100 * leads.width, label.y / 100 * leads.height);
      lctx.stroke();
    }
    for (const el of labelEls) el.remove();
    labelEls = [];
    for (const label of placed) {
      if (!label.visible) continue;
      const b = document.createElement('b');
      b.className = 'playmap-label' + (label.kind === 'continent' ? ' continent' : label.city ? ' city' : label.kind === 'uncharted' ? ' uncharted' : label.kind === 'minor' ? ' minor' : ' landmark') + (label.side ? ' side-' + label.side : '');
      b.textContent = label.name;
      b.style.left = (label.side ? label.ax : label.x).toFixed(3) + '%';
      b.style.top = (label.side ? label.ay : label.y).toFixed(3) + '%';
      fit.appendChild(b);
      labelEls.push(b);
    }
  };
  const setNames = (on) => {
    frame.classList.toggle('labels-off', !on);
    names.setAttribute('aria-pressed', on ? 'true' : 'false');
  };

  const view = { scale: 1, x: 0, y: 0 };
  game.clearDetail = clearMapDetail;
  const detail = mountMapDetail({ game, fit, frame, mapW, mapH, ox, oz });
  let labelTimer = 0;

  const drawPins = () => {
    const sel = opts.selected?.() || '';
    const rows = opts.pins?.() || [];
    const html = [];
    for (const row of rows) {
      const p = pct(row.x, row.z);
      if (p.l < -1 || p.t < -1 || p.l > 101 || p.t > 101) continue;
      const on = row.id === sel;
      const hue = Number.isFinite(row.hue) ? `--pin-h:${Math.round(row.hue)};` : '';
      const name = row.name ? `<span class="gm-pin-name">${escAttr(row.name)}</span>` : '';
      html.push(`<button type="button" class="gm-pin ${row.cls || ''}${on ? ' on' : ''}${on && row.movable ? ' movable' : ''}" style="${hue}left:${p.l.toFixed(4)}%;top:${p.t.toFixed(4)}%" data-id="${escAttr(row.id)}" title="${escAttr(row.title || row.id)}" aria-label="${escAttr(row.title || row.id)}">${name}</button>`);
    }
    const place = opts.place?.();
    if (place) {
      const p = pct(place.x, place.z);
      html.push(`<span class="gm-place" style="left:${p.l.toFixed(4)}%;top:${p.t.toFixed(4)}%" title="Drag to move this spot"></span>`);
    }
    pinLayer.innerHTML = html.join('');
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const apply = () => {
    const maxX = Math.max(0, fit.offsetWidth * (view.scale - 1) / 2);
    const maxY = Math.max(0, fit.offsetHeight * (view.scale - 1) / 2);
    view.x = clamp(view.x, -maxX, maxX);
    view.y = clamp(view.y, -maxY, maxY);
    fit.style.transform = `translate3d(${view.x.toFixed(1)}px, ${view.y.toFixed(1)}px, 0) scale(${view.scale.toFixed(3)})`;
    fit.style.setProperty('--map-marker-scale', (1 / view.scale).toFixed(4));
    frame.classList.toggle('is-zoomed', view.scale > 1.001);
    frame.classList.toggle('pin-names', view.scale >= PIN_NAME_ZOOM);
    zoomOut.disabled = view.scale <= 1.001;
    zoomIn.disabled = view.scale >= MAX_ZOOM - 0.001;
    if (Math.abs(Math.log(view.scale / (labelScale || 1))) >= 0.18) {
      clearTimeout(labelTimer);
      labelTimer = setTimeout(() => { if (fit.isConnected) placeLabels(view.scale); }, 90);
    }
    detail.update(view);
  };
  const zoom = (next, clientX = null, clientY = null) => {
    const previous = view.scale;
    next = clamp(next, 1, MAX_ZOOM);
    if (Math.abs(next - previous) < 0.0001) return;
    if (clientX != null) {
      const rect = frame.getBoundingClientRect();
      const px = clientX - (rect.left + rect.width / 2) - view.x;
      const py = clientY - (rect.top + rect.height / 2) - view.y;
      const ratio = next / previous;
      view.x -= px * (ratio - 1);
      view.y -= py * (ratio - 1);
    }
    view.scale = next;
    apply();
  };
  /** The world point under a screen point. */
  const worldAt = (clientX, clientY) => {
    const r = fit.getBoundingClientRect();
    const u = (clientX - r.left) / r.width;
    const v = (clientY - r.top) / r.height;
    return { x: Math.round((ox + u * mapW) * 10) / 10, z: Math.round((oz + v * mapH) * 10) / 10, inside: u >= 0 && v >= 0 && u <= 1 && v <= 1 };
  };
  const moveMarker = (el, at) => {
    const p = pct(at.x, at.z);
    el.style.left = `${p.l.toFixed(4)}%`;
    el.style.top = `${p.t.toFixed(4)}%`;
  };

  /**
   * The pin or chosen-spot marker under a screen point. Measured from where each one is drawn rather than asked of
   * the browser: zoomed far in, the map layer is scaled tens of times and Chromium's hit test then misses the pins
   * on it. The marker wins over a pin; among pins, the closest.
   */
  const hitAt = (clientX, clientY) => {
    let best = null;
    let bestD = Infinity;
    for (const el of pinLayer.children) {
      const r = el.getBoundingClientRect();
      const reach = Math.max(8, r.width / 2 + 3);
      const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
      if (d > reach) continue;
      const rank = el.classList.contains('gm-place') ? -1 : d;
      if (rank < bestD) {
        best = el;
        bestD = rank;
      }
    }
    return best;
  };
  zoomIn.onclick = () => zoom(view.scale * 1.6);
  zoomOut.onclick = () => zoom(view.scale / 1.6);
  names.onclick = () => setNames(frame.classList.contains('labels-off'));
  frame.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoom(view.scale * Math.exp(-event.deltaY * 0.0018), event.clientX, event.clientY);
  }, { passive: false });

  // Pointers: one moves the map (or drags the marker or a movable pin), two pinch and move it, a tap picks or places.
  const pointers = new Map();
  let press = null;
  let pinch = null;
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : null;
  };
  frame.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.playmap-zoom-controls')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { frame.setPointerCapture(event.pointerId); } catch { /* optional */ }
    if (pointers.size >= 2) {
      // A second finger: no tap or drag any more, just pinch and move.
      press = null;
      const p = pair();
      pinch = { x: p.x, y: p.y, d: p.d };
      return;
    }
    const hit = hitAt(event.clientX, event.clientY);
    const pin = hit?.classList.contains('gm-pin') ? hit : null;
    const marker = hit?.classList.contains('gm-place') ? hit : null;
    press = {
      id: event.pointerId, x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, moved: false,
      slop: TAP_SLOP[event.pointerType] ?? 6,
      kind: marker ? 'place' : pin?.classList.contains('movable') ? 'pin' : 'pan',
      el: marker || pin || null, pinId: pin?.dataset.id || '',
    };
    event.preventDefault();
  });
  frame.addEventListener('pointermove', (event) => {
    const at = worldAt(event.clientX, event.clientY);
    if (at.inside && event.pointerType === 'mouse' && !press) opts.onCursor?.(at);
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      const p = pair();
      if (!p) return;
      if (pinch.d > 0) zoom(view.scale * (p.d / pinch.d), pinch.x, pinch.y);
      view.x += p.x - pinch.x;
      view.y += p.y - pinch.y;
      pinch = { x: p.x, y: p.y, d: p.d };
      apply();
      return;
    }
    if (!press || press.id !== event.pointerId) return;
    if (!press.moved && Math.hypot(event.clientX - press.sx, event.clientY - press.sy) <= press.slop) return;
    press.moved = true;
    if (press.kind === 'pan') {
      view.x += event.clientX - press.x;
      view.y += event.clientY - press.y;
      press.x = event.clientX;
      press.y = event.clientY;
      apply();
      return;
    }
    // Dragging the chosen spot or a movable pin: it follows the pointer and the readout follows it.
    if (press.el?.isConnected) moveMarker(press.el, at);
    press.at = at;
    opts.onDrag?.(at);
  });
  const end = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      return;
    }
    const was = press;
    if (!was || was.id !== event.pointerId) return;
    press = null;
    if (event.type !== 'pointerup') return;
    const at = worldAt(event.clientX, event.clientY);
    if (was.moved) {
      if (!at.inside) return;
      if (was.kind === 'place') opts.onPlace?.({ x: at.x, z: at.z });
      else if (was.kind === 'pin') opts.onMove?.(was.pinId, { x: at.x, z: at.z });
      return;
    }
    if (was.pinId) opts.onPick?.(was.pinId);
    else if (was.kind === 'place') return;
    else if (at.inside) opts.onPlace?.({ x: at.x, z: at.z });
  };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);
  frame.addEventListener('lostpointercapture', end);
  frame.addEventListener('dblclick', (event) => {
    // Not on a pin (a double tap there picks it). The cross the first click just put down does not count.
    if (event.target.closest('.playmap-zoom-controls') || hitAt(event.clientX, event.clientY)?.classList.contains('gm-pin')) return;
    // As on the hunter's map: in, and from the closest zoom back out to the whole world.
    zoom(view.scale >= MAX_ZOOM - 0.01 ? 1 : view.scale * 2, event.clientX, event.clientY);
  });
  // A pin chosen from the keyboard (Enter or Space on the focused pin) is picked too.
  pinLayer.addEventListener('click', (event) => {
    const pin = event.target.closest('.gm-pin');
    if (pin && event.detail === 0) opts.onPick?.(pin.dataset.id);
  });
  frame.addEventListener('keydown', (event) => {
    if (event.target.closest('input, select, textarea')) return;
    const step = event.shiftKey ? 1 : 0.1;
    const nudge = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (nudge && opts.onNudge) {
      event.preventDefault();
      opts.onNudge(nudge[0], nudge[1]);
    } else if (event.key === 'n' || event.key === 'N') setNames(frame.classList.contains('labels-off'));
    else if (event.key === '+' || event.key === '=') zoom(view.scale * 1.6);
    else if (event.key === '-' || event.key === '_') zoom(view.scale / 1.6);
  });
  // Only the currently mounted map should keep photographing terrain.
  let photoFrame;
  function tick() {
    if (!frame.isConnected) return;
    try {
      game.mapDetailStep?.();
    } catch (err) {
      console.warn('spawn map photo', err);
    }
    photoFrame = requestAnimationFrame(tick);
  }
  photoFrame = requestAnimationFrame(tick);
  const onResize = () => { if (frame.isConnected) { placeLabels(view.scale); apply(); } };
  window.addEventListener('resize', onResize);

  requestAnimationFrame(() => {
    if (!frame.isConnected) return;
    placeLabels(1);
    drawPins();
    apply();
  });

  return {
    refresh() {
      drawPins();
    },
    /** Centre the map on a world point, zoomed so about `width` world units fit across. */
    focus(x, z, width = 160) {
      const r = frame.getBoundingClientRect();
      const fr = fit.getBoundingClientRect();
      const baseW = fr.width / view.scale || r.width || 1;
      const scale = clamp(mapW / width, 1, MAX_ZOOM);
      view.scale = scale;
      // The fit is centred in the frame and scaled about its own middle.
      view.x = -(((x - ox) / mapW) - 0.5) * baseW * scale;
      view.y = -(((z - oz) / mapH) - 0.5) * (fr.height / (fr.width || 1)) * baseW * scale;
      apply();
    },
    /** Keep a world point on screen without changing the zoom (after a nudge walks it toward the edge). */
    keepInView(x, z) {
      const r = frame.getBoundingClientRect();
      const fr = fit.getBoundingClientRect();
      const p = { x: fr.left + ((x - ox) / mapW) * fr.width, y: fr.top + ((z - oz) / mapH) * fr.height };
      const pad = 40;
      let dx = 0;
      let dy = 0;
      if (p.x < r.left + pad) dx = r.left + pad - p.x;
      else if (p.x > r.right - pad) dx = r.right - pad - p.x;
      if (p.y < r.top + pad) dy = r.top + pad - p.y;
      else if (p.y > r.bottom - pad) dy = r.bottom - pad - p.y;
      if (!dx && !dy) return;
      view.x += dx;
      view.y += dy;
      apply();
    },
    get view() {
      return { ...view };
    },
    destroy() {
      cancelAnimationFrame(photoFrame);
      clearTimeout(labelTimer);
      window.removeEventListener('resize', onResize);
      detail.destroy();
      frame.remove();
    },
  };
}

function escAttr(v) {
  return String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

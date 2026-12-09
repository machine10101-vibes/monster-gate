/**
 * The game's own world map in the guild master's dashboard. The world is built here as the game builds it
 * (src/world/world.js), off screen, and shown the way the hunter's map shows it (src/ui/hud.js, 'map'): the world's
 * map picture with its place names, and, zoomed in, the world itself photographed from straight above
 * (src/ui/mapDetail.js). Spawn points sit on it as pins; a click on open ground picks a spot.
 *
 * The world is built once per dashboard visit (it takes about as long as the game's loading screen) and kept for
 * every later visit to the tab.
 */
import { layoutPlaymapLabels } from '../ui/hudLayout.js';

const MAX_ZOOM = 48;
/** The renderer only takes photos: one square at a time, up to this many pixels across. */
const PHOTO_PX = 512;

let loading = null;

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
      await world.build((p, text) => listeners.forEach((fn) => fn(p, text)));
      scene.add(world.group);
      for (const den of world.dens || []) scene.add(den.group);
      const sky = new Sky(scene, quality);
      if (sky.sun) sky.sun.castShadow = !!quality.shadows;
      // Like the game after loading: land far from the middle is parked, and each photo puts back what it shows.
      world.parkBeyond?.(72, 73, 96);
      const game = { world, renderer, scene, sky, mapDetailStep: null, quality };
      // The photos are taken a square per frame, as the game takes them between its own frames.
      const tick = () => {
        try {
          game.mapDetailStep?.();
        } catch (err) {
          console.warn('spawn map photo', err);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return game;
    })();
    loading.catch(() => { loading = null; });
  }
  if (onProgress) listeners.add(onProgress);
  return loading.finally(() => listeners.delete(onProgress));
}

const listeners = new Set();

/**
 * Mount the map in `host`. Options:
 *   pins()          -> [{ id, x, z, cls, title }]: the points to show; called again on refresh().
 *   selected()      -> id of the selected pin, or ''.
 *   place()         -> { x, z } of a chosen spot to mark, or null.
 *   onPick(id)      a pin was clicked.
 *   onPlace({x, z}) open ground was clicked (not dragged).
 *   onCursor({x, z}) the pointer moved over the map.
 * Returns { refresh(), focus(x, z, width), destroy() }.
 */
export async function mountGameMap(host, game, opts = {}) {
  const { mountMapDetail } = await import('../ui/mapDetail.js');
  const { landMapLabels } = await import('../ui/mapLabels.js');
  const world = game.world;
  const src = world.minimapCanvas;
  const ox = world.minimapOrigin?.x || 0;
  const oz = world.minimapOrigin?.z || 0;
  const mapScale = world.minimapScale || 1;
  const mapW = src.width / mapScale;
  const mapH = src.height / mapScale;

  const frame = document.createElement('div');
  frame.className = 'playmap gm-map';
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
  fit.appendChild(c);
  frame.appendChild(fit);
  const pinLayer = document.createElement('div');
  pinLayer.className = 'gm-pins';
  fit.appendChild(pinLayer);
  const zoomControls = document.createElement('div');
  zoomControls.className = 'playmap-zoom-controls';
  const zoomOut = document.createElement('button');
  zoomOut.type = 'button';
  zoomOut.textContent = '−';
  zoomOut.setAttribute('aria-label', 'Zoom map out');
  const zoomIn = document.createElement('button');
  zoomIn.type = 'button';
  zoomIn.textContent = '+';
  zoomIn.setAttribute('aria-label', 'Zoom map in');
  zoomControls.append(zoomOut, zoomIn);
  frame.appendChild(zoomControls);
  host.innerHTML = '';
  host.appendChild(frame);

  const pct = (x, z) => ({ l: ((x - ox) / mapW) * 100, t: ((z - oz) / mapH) * 100 });

  // Place names, laid out for the map's size on screen as the game lays them out.
  const pins = landMapLabels(world).map((label) => ({ ...label, nx: pct(label.x, label.z).l, ny: pct(label.x, label.z).t }));
  let labelEls = [];
  let labelScale = 0;
  const placeLabels = (scale) => {
    labelScale = scale;
    const r = fit.getBoundingClientRect();
    const placed = layoutPlaymapLabels(pins, { mapW: (r.width / (view.scale || 1) || 720) * scale, mapH: (r.height / (view.scale || 1) || 560) * scale });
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

  const view = { scale: 1, x: 0, y: 0 };
  const detail = mountMapDetail({ game, fit, frame, mapW, mapH, ox, oz });
  let labelTimer = 0;

  const drawPins = () => {
    const sel = opts.selected?.() || '';
    const rows = opts.pins?.() || [];
    const html = [];
    for (const row of rows) {
      const p = pct(row.x, row.z);
      if (p.l < -1 || p.t < -1 || p.l > 101 || p.t > 101) continue;
      html.push(`<button type="button" class="gm-pin ${row.cls || ''}${row.id === sel ? ' on' : ''}" style="left:${p.l.toFixed(4)}%;top:${p.t.toFixed(4)}%" data-id="${escAttr(row.id)}" title="${escAttr(row.title || row.id)}" aria-label="${escAttr(row.title || row.id)}"></button>`);
    }
    const place = opts.place?.();
    if (place) {
      const p = pct(place.x, place.z);
      html.push(`<span class="gm-place" style="left:${p.l.toFixed(4)}%;top:${p.t.toFixed(4)}%"></span>`);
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

  zoomIn.onclick = () => zoom(view.scale * 1.6);
  zoomOut.onclick = () => zoom(view.scale / 1.6);
  frame.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoom(view.scale * Math.exp(-event.deltaY * 0.0018), event.clientX, event.clientY);
  }, { passive: false });
  let drag = null;
  frame.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('.playmap-zoom-controls, .gm-pin')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    try { frame.setPointerCapture(event.pointerId); } catch { /* optional */ }
  });
  frame.addEventListener('pointermove', (event) => {
    const at = worldAt(event.clientX, event.clientY);
    if (at.inside) opts.onCursor?.(at);
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    view.x += dx;
    view.y += dy;
    drag.x = event.clientX;
    drag.y = event.clientY;
    apply();
  });
  const end = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const was = drag;
    drag = null;
    if (was.moved || event.type !== 'pointerup') return;
    const pin = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.gm-pin');
    if (pin) return;
    const at = worldAt(event.clientX, event.clientY);
    if (at.inside) opts.onPlace?.({ x: at.x, z: at.z });
  };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);
  frame.addEventListener('dblclick', (event) => {
    if (event.target.closest('.playmap-zoom-controls, .gm-pin')) return;
    zoom(view.scale * 2, event.clientX, event.clientY);
  });
  pinLayer.addEventListener('click', (event) => {
    const pin = event.target.closest('.gm-pin');
    if (pin) opts.onPick?.(pin.dataset.id);
  });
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
    get view() {
      return { ...view };
    },
    destroy() {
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

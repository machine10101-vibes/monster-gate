/**
 * The Content tab of the guild ledger: every instance, monster, weapon, tool, piece of armor, material, resource,
 * mount and pet in the game, each shown by its own 3D render. One bar of drop-downs (category, group, sort) and a
 * search box; a dense grid of tiles in collapsible groups; and a detail panel with a turning 3D view, the numbers,
 * and links to what it drops, what drops it, what it is made from and where it lives.
 *
 * Read-only. Refresh facts when the saved version changes, keeping the current search and selection.
 */
import { watchPreviews } from './previews.js';
import { CATEGORIES, contentCatalog, filterContent, matchesSearch, savedCatalog } from './contentCatalog.js';
import { BUILD_ID } from '../ui/buildId.js';
import { esc } from './view.js';

const THUMB_PX = 144;
const ROW_PX = 64;
const OPEN_ALL_UNDER = 48;

export async function mountContent(stage, session, stamp, opts = {}) {
  const current = () => stage.dataset.content === stamp;
  stage.innerHTML = '<div class="content-root"><p class="empty">Opening the content catalog…</p></div>';
  let catalog;
  const thumbs = await import('../ui/catalog.js').catch((err) => {
    console.warn('content: 3D renders unavailable', err);
    return null;
  });
  if (!current()) return;
  const root = stage.querySelector('.content-root');
  const canBalance = typeof opts.canBalance === 'function' ? opts.canBalance : () => false;

  const ui = { cat: 'monsters', group: '', q: '', sort: '', sel: '', open: new Map(), sheet: false };
  let stopViewer = null;
  let viewer = null;
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let zoom = 1;
  let shownKey = '';
  let allowed = canBalance();
  let version = null;
  let catalogError = false;

  function syncCatalog() {
    const row = opts.balance?.();
    if (catalog && (!row || row.version === version) && allowed === canBalance()) {
      drawSource();
      return;
    }
    allowed = canBalance();
    try {
      catalog = row ? savedCatalog(row.data) : contentCatalog();
      version = row?.version ?? null;
      catalogError = false;
    } catch (error) {
      console.warn('content: could not apply balance', error);
      catalogError = true;
      catalog ??= contentCatalog();
    }
    if (!root.querySelector('.ct-bar')) return;
    syncSearch();
    if (!catalog.groups[ui.cat]?.includes(ui.group)) ui.group = '';
    drawBar();
    drawList();
    const detail = root.querySelector('#ct-detail');
    const top = detail.scrollTop;
    drawDetail(true);
    detail.scrollTop = top;
    drawSource();
  }
  function drawSource() {
    const status = root.querySelector('.ct-source');
    const source = version == null ? 'Built-in values' : 'Saved balance v' + version;
    status.textContent = [source, 'Models ' + BUILD_ID, opts.stale?.() && 'Refresh failed · Last known values', catalogError && 'Update failed', !thumbs && '3D preview unavailable'].filter(Boolean).join(' · ');
    status.classList.toggle('warn', opts.stale?.() || catalogError || version == null || !thumbs);
  }

  /* -------------------------------- thumbnails -------------------------------- */
  // Share IntersectionObserver scheduling with Balance and Instances.
  const watch = watchPreviews(root, () => thumbs);
  const thumbHtml = (thumb, name, px, cls = '') => thumb
    ? `<span class="ct-thumb${cls}" data-k="${esc(thumb.kind)}" data-i="${esc(thumb.id)}" data-px="${px}" aria-hidden="true">${esc(String(name || '?').charAt(0))}</span>`
    : `<span class="ct-thumb${cls}" data-done="1" aria-hidden="true">${esc(String(name || '?').charAt(0))}</span>`;

  /* ----------------------------------- bar ----------------------------------- */
  const catLabel = (c) => (c === 'all' ? 'All content' : CATEGORIES.find(([id]) => id === c)?.[1] || c);
  function barHtml() {
    const total = catalog.items.length;
    const cats = [['all', 'All content', total], ...CATEGORIES.map(([id, label]) => [id, label, catalog.counts[id]])];
    const groups = ui.cat === 'all' ? [] : catalog.groups[ui.cat] || [];
    return `<label class="ct-field ct-cat"><span>Category</span><select id="ct-cat" aria-label="Category">${cats.map(([id, label, n]) => `<option value="${id}"${ui.cat === id ? ' selected' : ''}>${esc(label)} (${n})</option>`).join('')}</select></label>
      <label class="ct-field ct-group"${groups.length > 1 ? '' : ' hidden'}><span>Group</span><select id="ct-group" aria-label="Group"><option value="">All groups</option>${groups.map((g) => `<option value="${esc(g)}"${ui.group === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
      <label class="ct-field ct-q"><span>Search</span><input id="ct-q" type="search" placeholder="Name, set, place, drop…" value="${esc(ui.q)}" autocomplete="off" spellcheck="false" aria-label="Search content" /></label>
      <label class="ct-field ct-sort"><span>Sort</span><select id="ct-sort" aria-label="Sort"><option value=""${ui.sort === '' ? ' selected' : ''}>Game order</option><option value="name"${ui.sort === 'name' ? ' selected' : ''}>Name</option><option value="level"${ui.sort === 'level' ? ' selected' : ''}>Level</option></select></label>`;
  }

  /* ----------------------------------- list ----------------------------------- */
  function sections(list) {
    // Sorted lists keep their groups; "All content" groups by category instead.
    const by = new Map();
    for (const e of list) {
      const g = ui.cat === 'all' ? catLabel(e.cat) : e.group;
      if (!by.has(g)) by.set(g, []);
      by.get(g).push(e);
    }
    const order = ui.cat === 'all' ? CATEGORIES.map(([, label]) => label) : catalog.groups[ui.cat] || [];
    return [...by.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }
  function isOpen(name, index, count, shown) {
    const key = `${ui.cat}|${name}`;
    if (ui.open.has(key)) return ui.open.get(key);
    // A search, one chosen group, or a short list opens everything; otherwise only the first group starts open.
    return !!ui.q || !!ui.group || count === 1 || shown <= OPEN_ALL_UNDER || index === 0;
  }
  function cardHtml(e) {
    return `<button type="button" class="ct-card${ui.sel === e.key ? ' on' : ''}" data-ct-key="${esc(e.key)}" title="${esc(e.name)}">
      ${thumbHtml(e.thumb, e.name, THUMB_PX)}
      <span class="ct-card-name">${esc(e.name)}</span>
      <small>${esc(cardNote(e))}</small>
    </button>`;
  }
  function cardNote(e) {
    if (e.note) return e.note;
    if (e.level != null && e.cat === 'monsters') return `Lv ${e.level}`;
    if (ui.cat === 'all') return catLabel(e.cat);
    return e.sub.split(' · ').filter((s) => s !== e.group)[0] || e.group;
  }
  function listHtml() {
    const list = filterContent(catalog, ui);
    if (!list.length) {
      const elsewhere = ui.q && ui.cat !== 'all' ? catalog.items.filter((e) => matchesSearch(e, ui.q)).length : 0;
      return `<p class="empty">Nothing matches${ui.q ? ` “${esc(ui.q)}”` : ''} in ${esc(catLabel(ui.cat))}${ui.group ? ` · ${esc(ui.group)}` : ''}.</p>
        ${elsewhere ? `<button type="button" class="act ct-wide" data-ct-all="1">Search all content (${elsewhere} found)</button>` : ''}`;
    }
    const secs = sections(list);
    return secs.map(([name, rows], i) => {
      const open = isOpen(name, i, secs.length, list.length);
      return `<details class="ct-sec" data-ct-sec="${esc(name)}"${open ? ' open' : ''}>
        <summary><span>${esc(name)}</span><small>${rows.length}</small></summary>
        <div class="ct-grid">${open ? rows.map(cardHtml).join('') : ''}</div>
      </details>`;
    }).join('');
  }
  function countText() {
    const n = filterContent(catalog, ui).length;
    return `${n} of ${ui.cat === 'all' ? catalog.items.length : catalog.counts[ui.cat]}`;
  }

  /* ---------------------------------- detail ---------------------------------- */
  function controlsHtml() {
    return `<div class="ct-controls" role="group" aria-label="3D model controls">
      <button type="button" data-view="pause">${paused ? 'Rotate' : 'Pause'}</button>
      <button type="button" data-view="out" aria-label="Zoom out">−</button>
      <button type="button" data-view="reset" title="Reset zoom and angle">100%</button>
      <button type="button" data-view="in" aria-label="Zoom in">+</button>
    </div>`;
  }
  function updateViewer(reset = false) {
    if (!viewer?.update) return;
    viewer.update({ paused, zoom, reset });
    root.querySelector('[data-view="pause"]').textContent = paused ? 'Rotate' : 'Pause';
    root.querySelector('[data-view="reset"]').textContent = Math.round(zoom * 100) + '%';
    root.querySelector('[data-view="out"]').disabled = zoom <= 0.75;
    root.querySelector('[data-view="in"]').disabled = zoom >= 2;
  }
  function detailHtml() {
    const e = catalog.byKey.get(ui.sel);
    if (!e) {
      return `<div class="ct-blank"><b>Pick anything to see it turn in 3D.</b><span>${catalog.items.length} entries: ${CATEGORIES.map(([id, label]) => `${catalog.counts[id]} ${esc(label.toLowerCase())}`).join(', ')}.</span></div>`;
    }
    const balance = e.cat === 'monsters' && canBalance()
      ? `<button type="button" class="act quiet" data-balance="${esc(e.id)}">Edit in Balance</button>`
      : '';
    const links = e.links.map((l) => `<div class="ct-links"><h4>${esc(l.title)} <small>${l.rows.length}</small></h4>
      <div class="ct-rows">${l.rows.map((r) => (r.key
        ? `<button type="button" class="ct-row" data-ct-key="${esc(r.key)}">${thumbHtml(r.thumb, r.name, ROW_PX, ' sm')}<span>${esc(r.name)}</span>${r.note ? `<small>${esc(r.note)}</small>` : ''}</button>`
        : `<span class="ct-row">${thumbHtml(r.thumb, r.name, ROW_PX, ' sm')}<span>${esc(r.name)}</span>${r.note ? `<small>${esc(r.note)}</small>` : ''}</span>`)).join('')}</div></div>`).join('');
    return `<button type="button" class="act quiet ct-close" data-ct-close="1" aria-label="Close">✕</button>
      <div class="ct-view">${e.thumb ? '<canvas class="ct-spin" aria-label="3D view: drag to turn"></canvas>' : thumbHtml(null, e.name, 0, ' big')}</div>
      ${e.thumb ? controlsHtml() : ''}
      <div class="ct-head">
        <h3>${esc(e.name)}</h3>
        <span class="ct-path">${esc(catLabel(e.cat))} · ${esc(e.group)}</span>
        ${balance}
      </div>
      <dl class="ct-facts">${e.facts.map(([k, v]) => `<div${String(v).length > 24 ? ' class="w"' : ''}><dt>${esc(k)}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>
      ${e.desc ? `<p class="ct-desc">${esc(e.desc).replace(/\n\n/g, '<br><br>')}</p>` : ''}
      ${links}
      <p class="ct-id">id <code>${esc(e.id)}</code></p>`;
  }
  function startViewer() {
    stopViewer?.();
    stopViewer = null;
    viewer = null;
    if (shownKey !== ui.sel) zoom = 1;
    shownKey = ui.sel;
    const e = catalog.byKey.get(ui.sel);
    const cv = root.querySelector('.ct-spin');
    if (!e?.thumb || !cv) return;
    try {
      if (!thumbs?.spinViewer) throw new Error('3D renderer unavailable');
      viewer = {};
      stopViewer = thumbs.spinViewer(cv, e.thumb, false, viewer);
      updateViewer();
    } catch (err) {
      root.querySelector('.ct-controls')?.remove();
      console.warn('content viewer', e.key, err);
      cv.replaceWith(Object.assign(document.createElement('span'), { className: 'empty', textContent: '3D preview unavailable' }));
    }
  }

  /* ----------------------------------- draw ----------------------------------- */
  function draw() {
    root.innerHTML = `<div class="ct-source" role="status"></div><div class="ct-bar mg-frame">${barHtml()}<span class="ct-count" id="ct-count">${countText()}</span></div>
      <div class="ct-main">
        <div class="ct-list" id="ct-list">${listHtml()}</div>
        <aside class="ct-detail mg-frame" id="ct-detail" aria-live="polite">${detailHtml()}</aside>
      </div>`;
    root.classList.toggle('sheet', ui.sheet && !!ui.sel);
    drawSource();
    watch(root);
    startViewer();
  }
  function drawBar() {
    const bar = root.querySelector('.ct-bar');
    const focused = document.activeElement?.id;
    if (bar) bar.innerHTML = `${barHtml()}<span class="ct-count" id="ct-count">${countText()}</span>`;
    if (focused === 'ct-q') {
      const q = root.querySelector('#ct-q');
      q?.focus();
      q?.setSelectionRange?.(q.value.length, q.value.length);
    }
  }
  function drawList() {
    if (ui.sel && !filterContent(catalog, ui).some(entry => entry.key === ui.sel)) {
      ui.sel = '';
      ui.sheet = false;
      drawDetail();
    }
    const el = root.querySelector('#ct-list');
    if (el) {
      el.innerHTML = listHtml();
      watch(el);
    }
    const count = root.querySelector('#ct-count');
    if (count) count.textContent = countText();
  }
  function drawDetail(keep = false) {
    const canvas = keep && shownKey === ui.sel && stopViewer && root.querySelector('.ct-spin');
    const el = root.querySelector('#ct-detail');
    if (el) {
      el.innerHTML = detailHtml();
      el.scrollTop = 0;
      watch(el);
    }
    root.querySelectorAll('.ct-card').forEach((c) => c.classList.toggle('on', c.dataset.ctKey === ui.sel));
    root.classList.toggle('sheet', ui.sheet && !!ui.sel);
    if (canvas && el.querySelector('.ct-spin')) {
      el.querySelector('.ct-spin').replaceWith(canvas);
      updateViewer();
    } else startViewer();
  }

  /** Show one entry: switch to its category and group, open its group, select it and scroll it into view. */
  function go(key) {
    const e = catalog.byKey.get(key);
    if (!e) return;
    const inView = filterContent(catalog, ui).some((x) => x.key === key);
    if (!inView) {
      ui.cat = e.cat;
      ui.group = '';
      ui.q = '';
    }
    ui.open.set(`${ui.cat}|${ui.cat === 'all' ? catLabel(e.cat) : e.group}`, true);
    ui.sel = key;
    ui.sheet = narrow();
    if (!inView) drawBar();
    if (!root.querySelector(`.ct-card[data-ct-key="${CSS.escape(key)}"]`)?.closest('details[open]')) drawList();
    drawDetail();
    root.querySelector(`.ct-card[data-ct-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  const narrow = () => window.matchMedia('(max-width: 899px)').matches;

  /* ---------------------------------- events ---------------------------------- */
  let typing = 0;
  // A drop-down changed while a search was still settling: take the box as it reads now.
  const syncSearch = () => {
    clearTimeout(typing);
    const box = root.querySelector('#ct-q');
    if (box) ui.q = box.value.trim();
  };
  // On a phone the detail is a sheet over the list: any new filter puts it away so the list shows.
  const closeSheet = () => {
    if (!ui.sheet) return;
    ui.sheet = false;
    ui.sel = '';
    drawDetail();
  };
  root.addEventListener('change', (event) => {
    const t = event.target;
    if (t.id === 'ct-cat' || t.id === 'ct-group' || t.id === 'ct-sort') {
      syncSearch();
      closeSheet();
    }
    if (t.id === 'ct-cat') {
      ui.cat = t.value;
      ui.group = '';
      drawBar();
      drawList();
    } else if (t.id === 'ct-group') {
      ui.group = t.value;
      drawList();
    } else if (t.id === 'ct-sort') {
      ui.sort = t.value;
      drawList();
    }
  });
  root.addEventListener('input', (event) => {
    if (event.target.id !== 'ct-q') return;
    closeSheet();
    clearTimeout(typing);
    const value = event.target.value;
    typing = setTimeout(() => {
      ui.q = value.trim();
      drawList();
    }, 120);
  });
  root.addEventListener('toggle', (event) => {
    const sec = event.target.closest?.('.ct-sec');
    if (!sec) return;
    const name = sec.dataset.ctSec;
    ui.open.set(`${ui.cat}|${name}`, sec.open);
    const grid = sec.querySelector('.ct-grid');
    if (sec.open && grid && !grid.children.length) {
      const list = filterContent(catalog, ui).filter((e) => (ui.cat === 'all' ? catLabel(e.cat) : e.group) === name);
      grid.innerHTML = list.map(cardHtml).join('');
      watch(grid);
    }
  }, true);
  root.addEventListener('click', (event) => {
    const control = event.target.closest('[data-view]')?.dataset.view;
    if (control) {
      if (control === 'pause') paused = !paused;
      if (control === 'in') zoom = Math.min(2, zoom + 0.25);
      if (control === 'out') zoom = Math.max(0.75, zoom - 0.25);
      if (control === 'reset') zoom = 1;
      updateViewer(control === 'reset');
      return;
    }
    // The dimmed backdrop behind the phone sheet is the root itself.
    if (event.target === root && ui.sheet) {
      closeSheet();
      return;
    }
    const t = event.target.closest('[data-ct-key], [data-ct-close], [data-ct-all]');
    if (!t) return;
    if (t.dataset.ctClose) {
      closeSheet();
      return;
    }
    if (t.dataset.ctAll) {
      ui.cat = 'all';
      ui.group = '';
      drawBar();
      drawList();
      return;
    }
    go(t.dataset.ctKey);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ui.sheet) {
      closeSheet();
    }
  });

  // The ledger swaps the stage's contents when another tab opens: stop the 3D view and the watcher then.
  const alive = new MutationObserver(() => {
    if (root.isConnected && current()) return;
    alive.disconnect();
    clearTimeout(typing);
    stopViewer?.();
    stopViewer = null;
  });
  alive.observe(stage, { childList: true });

  try {
    syncCatalog();
    draw();
    if (opts.previewMonster) {
      const key = 'monsters:' + opts.previewMonster;
      if (catalog.byKey.has(key)) go(key);
      else {
        ui.q = opts.previewMonster;
        drawBar();
        drawList();
      }
    }
    root.addEventListener('catalog-sync', syncCatalog);
  } catch (err) {
    root.innerHTML = `<p class="empty">${esc(err.message || 'The content catalog could not be built.')}</p>`;
  }
}

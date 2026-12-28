import { GEAR, MATERIAL_ORDER, MATERIALS, isToolGear } from '../data/catalog.js';
import { GOODS, GOODS_ORDER } from '../data/gathering.js';
import { STORAGE_PAGE_SLOTS, STORAGE_TABS, STORAGE_TAB_NAME_MAX } from '../systems/progress.js';
import { splitStacks, stackMaxOf } from '../systems/stacks.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { amountEntries, closeItemMenu, itemMenuOpen, openItemMenu } from './itemMenu.js';
import { bindItemTip, hideItemTip, plainTip, specTip } from './itemTip.js';
import { iconCanvas } from './icons.js';
import { keptInBag } from '../systems/bagKit.js';
import { watchBag } from './liveBag.js';

const POTIONS = [
  { id: 'potion', name: 'Small Health Potion', held: 'potion' },
  { id: 'manapotion', name: 'Spirit Philter', held: 'manapotion' },
];

/** Auto-filters, the same for the bag and the box. */
const TYPES = [
  ['all', 'All'],
  ['good', 'Gathered'],
  ['part', 'Parts'],
  ['gear', 'Gear'],
  ['potion', 'Potions'],
];
/** The carried side also lists kit the box cannot take, so it shows everything the bag shows. */
const BAG_TYPES = [...TYPES, ['kit', 'Kept']];
const KEPT_NOTE = 'Stays in your bag. The storage box takes gathered goods, parts, gear and potions.';

const THUMB = 64;
/** The stack being dragged: { from: 'bag' | 'box', k, id, n, src? }. Read by every drop target. */
let drag = null;

function isTouch() {
  return document.body.classList.contains('touch') || window.matchMedia('(pointer: coarse)').matches;
}

function thumbOf(s) {
  if (s.k === 'kit') return s.icon ? { icon: s.icon } : { kind: 'held', id: s.held };
  if (s.k === 'good') return { kind: 'good', id: s.id };
  if (s.k === 'part') return { kind: 'material', id: s.id };
  if (s.k === 'potion') return { kind: 'held', id: s.id === 'manapotion' ? 'manapotion' : 'potion' };
  const g = GEAR.find((x) => x.id === s.id);
  return { kind: g?.type === 'weapon' ? 'weapon' : 'armor', id: s.id };
}

function labelOf(s) {
  if (s.k === 'kit') return s.name;
  if (s.k === 'good') return GOODS[s.id]?.name || s.id;
  if (s.k === 'part') return MATERIALS[s.id]?.name || s.id;
  if (s.k === 'potion') return POTIONS.find((i) => i.id === s.id)?.name || s.id;
  return GEAR.find((g) => g.id === s.id)?.name || s.id;
}

/** A thumbnail canvas, or a menu icon for kit drawn as an icon (the Tome). */
function thumbCanvas(spec, px) {
  if (!spec.icon) return renderThumb(spec, px);
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(iconCanvas(spec.icon), px / 6, px / 6, (px * 2) / 3, (px * 2) / 3);
  return c;
}

/** What the hunter carries, one entry per visible stack (logs, fish and ore one each; other goods 20; arrows and feathers 99), with the item's whole count in `total`. */
function collect(game) {
  const pr = game.progress;
  const out = [];
  const stacks = (k, id, total) => splitStacks(total, k === 'good' ? stackMaxOf(id) : undefined).forEach((n) => out.push({ k, id, n, total, name: labelOf({ k, id }) }));
  for (const id of GOODS_ORDER) if (pr.good(id)) stacks('good', id, pr.good(id));
  for (const id of MATERIAL_ORDER) if (pr.count(id)) stacks('part', id, pr.count(id));
  for (const g of GEAR) {
    if (!pr.crafted(g.id) || pr.storedGear(g.id) || isToolGear(g)) continue;
    out.push({ k: 'gear', id: g.id, n: 1, total: 1, name: g.name, worn: pr.worn(g.id) });
  }
  for (const it of POTIONS) {
    const total = game.items.find((i) => i.id === it.id)?.count | 0;
    if (total) stacks('potion', it.id, total);
  }
  // Everything else the bag lists (weapons, tools, torches, stones, the Tome) stays in the bag.
  for (const it of keptInBag(game)) out.push({ k: 'kit', id: it.id, n: it.n, total: it.n, name: it.name, held: it.held, icon: it.icon, kept: true });
  return out;
}

/** The stacks in the open tab, one per slot (null where the slot is empty), or every stored stack for "All". */
function boxCells(pr, tab) {
  const storage = pr.data.storage;
  if (tab === 'all') {
    const [lo, hi] = pr.storageRange(null);
    const list = [];
    for (let i = lo; i < hi; i++) if (storage[i]) list.push({ ...storage[i], src: i });
    return list;
  }
  const [lo] = pr.storageRange(tab);
  return Array.from({ length: STORAGE_PAGE_SLOTS }, (_, i) => (storage[lo + i] ? { ...storage[lo + i], src: lo + i } : null));
}

function matchesQuery(s, query) {
  return !query || labelOf(s).toLowerCase().includes(query);
}

function dropTarget(el, accepts, run) {
  el.addEventListener('dragover', (e) => {
    if (!drag || !accepts(drag)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    el.classList.add('drop-on');
  });
  el.addEventListener('dragleave', (e) => {
    if (!el.contains(e.relatedTarget)) el.classList.remove('drop-on');
  });
  el.addEventListener('drop', (e) => {
    el.classList.remove('drop-on');
    if (!drag || !accepts(drag)) return;
    e.preventDefault();
    e.stopPropagation();
    const d = drag;
    drag = null;
    run(d);
  });
}

/** The town storage box: what you carry on the left, the box (up to ten labelled tabs) on the right. */
export function mountStorage(body, game) {
  const pr = game.progress;
  const touch = isTouch();
  let tab = 'all';
  let bagType = 'all';
  let boxType = 'all';
  let query = '';
  let focusSearch = false;
  let renaming = -1;
  let live = null;

  const repaint = () => paint();

  const deposit = (it, n, page = tab === 'all' ? null : tab) => {
    game.storeInCrate(it.k, it.id, n, page);
    repaint();
  };
  const withdraw = (src, n) => {
    game.takeFromCrate(src, n);
    repaint();
  };
  const moveToTab = (src, to, n = null) => {
    if (!pr.moveStorage(src, to, n)) game.hud.toast('That tab is full', 1400);
    repaint();
  };

  /** One free-floating item: a render with its count in the corner, in an invisible fixed cell. */
  function itemCell(spec, { n, name, extra, payload, primary, entries, kept }) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fl-cell' + (kept ? ' kept' : '');
    const tip = () => (kept ? plainTip({ name, sub: KEPT_NOTE }) : specTip(spec, name, n, pr));
    bindItemTip(b, tip);
    b.setAttribute('aria-label', n > 1 ? `${name}, ${n}` : name);
    const canvas = thumbCanvas(spec, THUMB);
    b.appendChild(canvas);
    if (n > 1) {
      const i = document.createElement('i');
      i.className = 'fl-n';
      i.textContent = String(n);
      b.appendChild(i);
    }
    if (extra) {
      const e = document.createElement('i');
      e.className = 'fl-tag';
      e.textContent = extra;
      b.appendChild(e);
    }
    const menu = (x, y) => { hideItemTip(); openItemMenu(x, y, entries(), 'Choose Option', tip()); };
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      menu(e.clientX, e.clientY);
    });
    b.addEventListener('click', (e) => {
      if (touch || e.pointerType === 'touch') {
        const r = b.getBoundingClientRect();
        menu(r.left + r.width / 2, r.bottom - 6);
      } else primary();
    });
    if (!touch && !kept) {
      b.draggable = true;
      b.addEventListener('dragstart', (e) => {
        closeItemMenu();
        drag = payload;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', name);
        e.dataTransfer.setDragImage(canvas, 20, 20);
        b.classList.add('dragging');
      });
      b.addEventListener('dragend', () => {
        drag = null;
        b.classList.remove('dragging');
        for (const el of body.querySelectorAll('.drop-on')) el.classList.remove('drop-on');
      });
    }
    return b;
  }

  function typeChips(items, active, pick, types = TYPES) {
    const row = document.createElement('div');
    row.className = 'fl-types';
    for (const [id, label] of types) {
      const of = id === 'all' ? items : items.filter((s) => s.k === id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fl-chip' + (id === active ? ' on' : '');
      b.title = `Show ${label.toLowerCase()}`;
      if (of[0]) {
        const c = thumbCanvas(thumbOf(of[0]), THUMB);
        c.className = 'fl-chip-pic';
        b.appendChild(c);
      } else if (id === 'all') {
        const g = document.createElement('span');
        g.className = 'fl-chip-all';
        g.textContent = '∞';
        b.appendChild(g);
      }
      const t = document.createElement('span');
      t.textContent = `${label} ${of.length}`;
      b.appendChild(t);
      b.onclick = () => {
        pick(id);
        repaint();
      };
      row.appendChild(b);
    }
    return row;
  }

  function tabStrip() {
    const strip = document.createElement('div');
    strip.className = 'fl-tabs';
    const count = pr.storageTabCount();
    const make = (id, label, first) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fl-tab' + (tab === id ? ' on' : '');
      b.dataset.tab = String(id);
      if (id === 'all') {
        const g = document.createElement('span');
        g.className = 'fl-tab-all';
        g.textContent = '∞';
        b.appendChild(g);
      } else if (first) {
        const c = renderThumb(thumbOf(first), THUMB);
        c.className = 'fl-tab-pic';
        b.appendChild(c);
      } else {
        const e = document.createElement('span');
        e.className = 'fl-tab-empty';
        e.textContent = '◌';
        b.appendChild(e);
      }
      if (renaming === id) {
        const input = document.createElement('input');
        input.className = 'fl-tab-input';
        input.maxLength = STORAGE_TAB_NAME_MAX;
        input.value = pr.data.storageTabs[id]?.name || '';
        input.placeholder = `Tab ${id + 1}`;
        input.setAttribute('aria-label', 'Tab name');
        const done = (save) => {
          if (renaming !== id) return;
          renaming = -1;
          if (save) pr.renameStorageTab(id, input.value);
          repaint();
        };
        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') done(true);
          if (e.key === 'Escape') done(false);
        });
        input.addEventListener('blur', () => done(true));
        b.appendChild(input);
        setTimeout(() => {
          input.focus();
          input.select();
        }, 0);
      } else {
        const n = document.createElement('span');
        n.className = 'fl-tab-name';
        n.textContent = label;
        b.appendChild(n);
      }
      b.title = id === 'all' ? 'Everything in the box' : `${label} — right-click to rename or close`;
      b.onclick = () => {
        if (renaming !== -1) return;
        tab = id;
        repaint();
      };
      if (id !== 'all') {
        b.addEventListener('dblclick', () => {
          renaming = id;
          repaint();
        });
        b.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          const entries = [{ verb: 'Rename', item: label, run: () => { renaming = id; repaint(); } }];
          if (pr.storageTabCount() < STORAGE_TABS) {
            entries.push({ verb: 'New tab', run: () => { const at = pr.addStorageTab(); if (at >= 0) tab = at; repaint(); } });
          }
          if (pr.storageTabCount() > 1) {
            entries.push(pr.storageTabEmpty(id)
              ? { verb: 'Close tab', item: label, run: () => { pr.removeStorageTab(id); tab = 'all'; repaint(); } }
              : { verb: 'Close tab (empty it first)', muted: true });
          }
          openItemMenu(e.clientX, e.clientY, entries, label);
        });
      }
      // Drop a stack on a tab: carried items are stored in it, stored items move to it.
      dropTarget(b, (d) => id !== 'all' || d.from === 'bag', (d) => {
        if (d.from === 'bag') deposit(d, d.n, id === 'all' ? null : id);
        else moveToTab(d.src, id);
      });
      return b;
    };
    strip.appendChild(make('all', 'All', null));
    for (let i = 0; i < count; i++) strip.appendChild(make(i, pr.storageTabName(i), pr.storageTabFirst(i)));
    if (count < STORAGE_TABS) {
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'fl-tab fl-tab-add';
      add.title = `New tab (${count}/${STORAGE_TABS})`;
      add.innerHTML = '<span class="fl-tab-all">+</span><span class="fl-tab-name">New</span>';
      add.onclick = () => {
        const at = pr.addStorageTab();
        if (at >= 0) {
          tab = at;
          renaming = at;
        }
        repaint();
      };
      strip.appendChild(add);
    }
    return strip;
  }

  /** `fresh`: what the hunter carries changed under the open window, so only the two lists are swapped. */
  function paint(fresh = false) {
    closeItemMenu();
    if (fresh) hideItemTip();
    live?.drawn();
    const count = pr.storageTabCount();
    if (tab !== 'all' && tab >= count) tab = 'all';
    const scroll = body.scrollTop;
    const oldCols = fresh ? body.querySelector(':scope > .stash > .stash-cols') : null;
    if (!oldCols) body.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'stash fl';

    const help = document.createElement('p');
    help.className = 'stash-help';
    help.textContent = touch
      ? 'Tap an item for its options. Pick a tab first: what you store goes into the open tab.'
      : 'Click an item to move one. Right-click for 10, 20, 30, 50, a number of your choice, or all. Drag items between your bag and the tabs.';
    root.appendChild(help);

    const bar = document.createElement('div');
    bar.className = 'fl-bar';
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Search items';
    search.value = query;
    search.setAttribute('aria-label', 'Search items');
    search.addEventListener('input', () => {
      query = search.value.trim().toLowerCase();
      focusSearch = true;
      repaint();
    });
    bar.appendChild(search);
    root.appendChild(bar);

    const cols = document.createElement('div');
    cols.className = 'stash-cols';

    /* ---------------------------- carried ---------------------------- */
    const carried = collect(game);
    const left = document.createElement('section');
    left.className = 'stash-bag fl-panel';
    const lh = document.createElement('h4');
    lh.className = 'fl-title';
    lh.textContent = `Carried · ${pr.bagSlotsUsed()} slots`;
    left.appendChild(lh);
    left.appendChild(typeChips(carried, bagType, (id) => { bagType = id; }, BAG_TYPES));
    const bagGrid = document.createElement('div');
    bagGrid.className = 'fl-grid bag';
    const shownBag = carried.filter((s) => (bagType === 'all' || s.k === bagType) && matchesQuery(s, query));
    if (!shownBag.length) {
      const p = document.createElement('p');
      p.className = 'bag-empty';
      p.textContent = carried.length ? 'Nothing here matches.' : 'You are carrying nothing.';
      bagGrid.appendChild(p);
    }
    for (const it of shownBag) {
      if (it.kept) {
        const keep = () => game.hud.toast(`${it.name} stays in your bag`, 1600);
        bagGrid.appendChild(itemCell(thumbOf(it), {
          n: it.n,
          name: it.name,
          extra: 'Kept',
          kept: true,
          primary: keep,
          entries: () => [{ verb: 'Stays in your bag', item: it.name, muted: true }],
        }));
        continue;
      }
      bagGrid.appendChild(itemCell(thumbOf(it), {
        n: it.n,
        name: it.name,
        extra: it.worn ? 'Worn' : '',
        payload: { from: 'bag', k: it.k, id: it.id, n: it.n },
        primary: () => deposit(it, 1),
        entries: () => amountEntries({ verb: 'Deposit', name: it.name, max: it.total, run: (n) => deposit(it, n) }),
      }));
    }
    left.appendChild(bagGrid);
    // Dropping a stored stack anywhere on the bag takes it out of the box.
    dropTarget(left, (d) => d.from === 'box', (d) => withdraw(d.src, d.n));

    /* ------------------------------ box ------------------------------ */
    const right = document.createElement('section');
    right.className = 'stash-hold fl-panel';
    const rh = document.createElement('h4');
    rh.className = 'fl-title';
    rh.textContent = `Storage box · ${pr.storageUsed()} / ${count * STORAGE_PAGE_SLOTS} slots · ${count}/${STORAGE_TABS} tabs`;
    right.appendChild(rh);
    right.appendChild(tabStrip());
    const cells = boxCells(pr, tab);
    right.appendChild(typeChips(cells.filter(Boolean), boxType, (id) => { boxType = id; }));
    const grid = document.createElement('div');
    grid.className = 'fl-grid box';
    const filtering = boxType !== 'all' || !!query;
    const visible = tab === 'all' || filtering ? cells.filter((s) => s && (boxType === 'all' || s.k === boxType) && matchesQuery(s, query)) : cells;
    if (!visible.some(Boolean)) {
      const p = document.createElement('p');
      p.className = 'bag-empty';
      p.textContent = filtering ? 'Nothing here matches.' : tab === 'all' ? 'The box is empty.' : 'This tab is empty. Drag items here, or store them while it is open.';
      grid.appendChild(p);
    }
    visible.forEach((s, i) => {
      if (!s) {
        // An empty slot: invisible, but it holds the grid in place and takes a dropped stack.
        const e = document.createElement('div');
        e.className = 'fl-cell empty';
        const slot = tab === 'all' ? null : pr.storageRange(tab)[0] + i;
        dropTarget(e, () => slot != null, (d) => {
          if (d.from === 'bag') deposit(d, d.n);
          else if (pr.arrangeStorage(d.src, slot)) repaint();
        });
        grid.appendChild(e);
        return;
      }
      const name = labelOf(s);
      const cell = itemCell(thumbOf(s), {
        n: s.k === 'gear' ? 1 : s.n,
        name,
        payload: { from: 'box', k: s.k, id: s.id, n: s.n, src: s.src },
        primary: () => withdraw(s.src, 1),
        entries: () => {
          const list = amountEntries({ verb: 'Withdraw', name, max: s.n, run: (n) => withdraw(s.src, n) });
          const here = Math.floor(s.src / STORAGE_PAGE_SLOTS);
          for (let t = 0; t < count; t++) {
            if (t !== here) list.push({ verb: 'Move to', item: pr.storageTabName(t), run: () => moveToTab(s.src, t) });
          }
          return list;
        },
      });
      // Drop another stack onto this one: stored stacks swap or merge, carried ones are stored in this tab.
      dropTarget(cell, () => tab !== 'all', (d) => {
        if (d.from === 'bag') deposit(d, d.n);
        else if (pr.arrangeStorage(d.src, s.src)) repaint();
      });
      grid.appendChild(cell);
    });
    right.appendChild(grid);
    dropTarget(right, (d) => d.from === 'bag', (d) => deposit(d, d.n));

    cols.append(left, right);
    if (oldCols) oldCols.replaceWith(cols);
    else {
      root.appendChild(cols);
      body.appendChild(root);
    }
    if (body.scrollTop !== scroll) body.scrollTop = scroll;
    flushThumbs(240);
    if (focusSearch) {
      focusSearch = false;
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  }

  paint();
  live = watchBag(game, () => paint(true), () => !!drag || renaming !== -1 || itemMenuOpen());
  return () => {
    live.stop();
    drag = null;
    closeItemMenu();
  };
}

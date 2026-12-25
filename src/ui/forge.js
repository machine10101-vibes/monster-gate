import { GEAR, SETS, SLOT_LABEL, WEAPON_LABEL, monsterById } from '../data/catalog.js';
import { METALS } from '../data/metals.js';
import { GOODS, HEADS_PER_BAR, xpForLevel } from '../data/gathering.js';
import { headIdFor } from '../data/fletching.js';
import { PLATES_PER_BAR, plateIdFor } from '../data/plates.js';
import { madeAtForge } from '../data/bowyer.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { smithingDurationMs } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill } from './craft.js';
import { MAX_UPGRADE, UPGRADE_CRIT, UPGRADE_EVADE, UPGRADES, upgradeable, upgradedName } from '../data/preciousMetals.js';

/**
 * The blacksmith's forge: one list of everything the hunter's Smithing can make, with filters on top and the chosen
 * piece on the right. Every piece has its own Smithing level (`reqSmith`, which the guild master can change in the
 * admin Balance tool): every piece at or below the hunter's level shows and can be forged, metal and monster gear
 * alike, whether or not the hunter has met the monster yet. Pieces above it stay hidden; a card at the end of the
 * list counts them and names the level of the next one.
 *
 * The Upgrade tab lists the weapons and armor the hunter owns: silver bars take a piece to +1 and +2, a gold bar to
 * +3. Each step adds 0.5% crit to a weapon, or 1% evade to a piece of armor.
 *
 * Filters: a search box; Category (all, armor, weapons, arrowheads, metal plates); kind chips once Armor or Weapons is chosen;
 * the source (metal bars, monster gear, one monster, or the legendary swords); a Ready now chip plus Show (everything
 * the hunter can make, only what they can forge right now, or what they have not forged yet); and the order. Arrow
 * keys move through the cards. The choices are kept while the game runs, and the list stays scrolled when a card is
 * chosen or more cards are shown.
 */

/** Next card in the forge grid. `index` -1 means nothing is chosen yet, so the first arrow lands on the first card. */
export function forgeGridIndex(index, count, cols, dir) {
  if (count < 1) return -1;
  if (index < 0) return 0;
  const i = Math.min(count - 1, index | 0);
  const c = Math.max(1, cols | 0);
  let n = i;
  if (dir === 'left') n = i - 1;
  else if (dir === 'right') n = i + 1;
  else if (dir === 'up') n = i - c;
  else if (dir === 'down') n = i + c;
  else return i;
  if (n < 0 || n >= count) return i;
  return n;
}

/** Forging time of a legendary sword, in the units other pieces count their parts and bars in (36 seconds). */
const LEGEND_FORGE_UNITS = 20;
const CATEGORIES = [['all', 'All'], ['armor', 'Armor'], ['weapons', 'Weapons'], ['heads', 'Arrowheads'], ['plates', 'Plates'], ['upgrade', 'Upgrade']];
const ARMOR_TYPES = [['helm', 'Helms'], ['chest', 'Chest'], ['arms', 'Gloves'], ['legs', 'Legs'], ['boots', 'Boots'], ['shield', 'Shields'], ['book', 'Spell Books'], ['cape', 'Capes'], ['quiver', 'Quivers']];
const WEAPON_TYPES = [['onesword', 'One-Hand Swords'], ['dagger', 'Daggers'], ['twosword', 'Two-Hand Swords'], ['dual', 'Dual Swords'], ['hammer', 'One-Hand Hammers'], ['twohammer', 'Two-Hand Hammers'], ['twoaxe', 'Two-Hand Axes'], ['spear', 'Spears'], ['staff', 'Staves'], ['wand', 'Wands'], ['crossbow', 'Crossbows'], ['scythe', 'Scythes'], ['pickaxe', 'Pickaxes'], ['hatchet', 'Hatchets']];
const SOURCES = [['all', 'Any source'], ['metal', 'Metal bars'], ['monster', 'Monster Gear'], ['legend', 'Legendary']];
const SHOWS = [['can', 'All I can make'], ['ready', 'Ready to forge'], ['new', 'Not forged yet']];
const SORTS = [['best', 'Ready first'], ['level', 'Level: high to low'], ['levelUp', 'Level: low to high'], ['power', 'Damage / Defense'], ['name', 'Name']];
/** How many cards to draw at a time; more come with "Show more". */
const PAGE = 48;
const forgeable = (g) => !g.found && Object.keys(g.recipe || {}).length > 0;

/** Every forgeable piece, plus each metal's arrowheads and plates, with what the filters need to know about it. */
function allPieces() {
  const out = [];
  for (const g of GEAR) {
    // Short and long bows are made at the Fletching menu and clothes at the Weaving menu, light armor at the Leatherworking menu, not here.
    if (!forgeable(g) || !madeAtForge(g)) continue;
    const source = g.legend ? 'legend' : g.monster === 'smith' ? 'metal' : 'monster';
    out.push({ g, cat: g.type === 'weapon' ? 'weapons' : 'armor', kind: g.type === 'weapon' ? g.wtype : g.slot, source, need: g.reqSmith | 0, power: g.type === 'weapon' ? Number(g.item?.dmg) || 0 : Number(g.def) || 0 });
  }
  for (const m of METALS) out.push({ g: { id: `head:${m.id}`, head: true, metal: m, name: `${m.name} arrowheads` }, cat: 'heads', kind: 'heads', source: 'metal', need: m.smith | 0, power: 0 });
  for (const m of METALS) out.push({ g: { id: `plate:${m.id}`, head: true, plate: true, metal: m, name: `${m.name} plate` }, cat: 'plates', kind: 'plates', source: 'metal', need: m.smith | 0, power: 0 });
  return out;
}

/** What an upgrade does to a piece at a given step, e.g. "+1.0% crit" or "+2% evade". */
export function upgradeBonusText(g, n) {
  if (!n) return 'None';
  return g.type === 'weapon' ? `+${(n * UPGRADE_CRIT * 100).toFixed(1)}% crit` : `+${Math.round(n * UPGRADE_EVADE * 100)}% evade`;
}

/** What a card for a metal's arrowheads or plates (`head`) makes: the good, and how many a bar gives. */
const goodOf = (g) => (g.plate ? plateIdFor(g.metal.id) : headIdFor(g.metal.id));
const perBar = (g) => (g.plate ? PLATES_PER_BAR : HEADS_PER_BAR);
const kindLabel = (g) => (g.plate ? 'Metal plates' : g.head ? 'Arrowheads' : g.type === 'weapon' ? WEAPON_LABEL[g.wtype] || g.wtype : SLOT_LABEL[g.slot] || g.slot);
const sourceLabel = (p) => (p.g.head ? 'Metal bars' : p.source === 'legend' ? 'Legendary' : p.source === 'metal' ? `${p.g.metal ? METALS.find((m) => m.id === p.g.metal)?.name || 'Metal' : SETS.find((s) => s.id === p.g.set)?.name || 'Metal'}` : monsterById(p.g.monster)?.name || 'Monster');

export function mountForge(body, game) {
  const pr = game.progress;
  const PIECES = allPieces();
  // Filter choices last while the game runs, so reopening the forge comes back to the same list.
  const st = (game._forgeView ||= { q: '', cat: 'all', kind: 'all', source: 'all', monster: 'all', show: 'can', sort: 'best', pick: null, limit: PAGE });
  let stopView = null;
  // Card picks and "Show more" rebuild the panel. Keep the list scrolled unless the filters themselves changed.
  let keepScroll = false;

  const stopAll = () => {
    stopView?.();
    stopView = null;
  };

  const status = (g) => {
    if (g.head) {
      const locked = pr.level('smithing') < g.metal.smith;
      if (locked) return { cls: 'locked', label: `Smithing ${g.metal.smith}` };
      return pr.good(g.metal.barId) >= 1 ? { cls: 'ready', label: 'Ready to forge' } : { cls: '', label: 'Need a bar' };
    }
    if (pr.worn(g.id)) return { cls: 'worn', label: 'Equipped' };
    if (pr.crafted(g.id)) return { cls: 'done', label: 'Forged' };
    const lock = pr.craftLock(g);
    if (!lock) return { cls: 'ready', label: 'Ready to forge' };
    if (lock.startsWith('smith:')) return { cls: 'locked', label: `Smithing ${lock.slice(6)}` };
    return { cls: '', label: lock === 'full' ? 'Bag full' : g.monster === 'smith' ? 'Need bars' : 'Need parts and bars' };
  };

  /** Whether the hunter's Smithing lets them see a piece (or a metal's arrowheads) at all. */
  const visible = (p) => (p.g.head ? pr.level('smithing') >= p.need : pr.smithKnown(p.g));
  const specOf = (g) => (g.head ? { kind: 'good', id: goodOf(g) } : { kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id });

  /** Category, kind, source and monster: what the list is about, before Show and search narrow it. */
  const inScope = (p) => (st.cat === 'all' || p.cat === st.cat)
    && (st.kind === 'all' || p.kind === st.kind)
    && (st.source === 'all' || p.source === st.source)
    && (st.source !== 'monster' || st.monster === 'all' || p.g.monster === st.monster);
  const matches = (p) => {
    if (st.show === 'ready' && status(p.g).cls !== 'ready') return false;
    if (st.show === 'new' && !p.g.head && pr.crafted(p.g.id)) return false;
    const q = st.q.trim().toLowerCase();
    if (!q) return true;
    return `${p.g.name} ${kindLabel(p.g)} ${sourceLabel(p)}`.toLowerCase().includes(q);
  };
  const order = (a, b) => {
    if (st.sort === 'name') return a.g.name.localeCompare(b.g.name);
    if (st.sort === 'power') return b.power - a.power || b.need - a.need;
    if (st.sort === 'levelUp') return a.need - b.need || a.power - b.power;
    if (st.sort === 'best') {
      // What can be forged now first, then what is still to forge, then what is already made; best piece first in each.
      const rank = (p) => { const c = status(p.g).cls; return c === 'ready' ? 0 : c === 'done' || c === 'worn' ? 2 : 1; };
      return rank(a) - rank(b) || b.need - a.need || b.power - a.power;
    }
    return b.need - a.need || b.power - a.power;
  };

  const select = (cls, label, defs, value, onPick) => {
    const wrap = el('label', `cf-filter ${cls}`);
    wrap.appendChild(el('small', null, esc(label)));
    const sel = document.createElement('select');
    for (const [id, text] of defs) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = text;
      if (id === value) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = () => onPick(sel.value);
    wrap.appendChild(sel);
    return wrap;
  };

  const refilter = (patch) => {
    Object.assign(st, patch, { limit: PAGE });
    keepScroll = false;
    game.audio?.select?.();
    paint();
  };

  const filtersDirty = () => !!(st.q.trim() || st.cat !== 'all' || st.kind !== 'all' || st.source !== 'all' || st.monster !== 'all' || st.show !== 'can' || st.sort !== 'best');
  const clearFilters = () => refilter({ q: '', cat: 'all', kind: 'all', source: 'all', monster: 'all', show: 'can', sort: 'best' });

  const revealSelected = (col) => {
    const sel = col.querySelector('.cf-card.sel');
    if (!sel) return;
    const c = col.getBoundingClientRect();
    const r = sel.getBoundingClientRect();
    if (r.top < c.top) col.scrollTop -= c.top - r.top + 4;
    else if (r.bottom > c.bottom) col.scrollTop += r.bottom - c.bottom + 4;
  };

  const paint = () => {
    const savedScroll = keepScroll ? (body.querySelector('.cf-listcol')?.scrollTop || 0) : 0;
    const restoreScroll = keepScroll;
    keepScroll = true;
    stopAll();
    body.innerHTML = '';
    const root = el('div', 'cf cf-forge');
    const lvl = pr.level('smithing');
    const xp = pr.xp('smithing');
    const lo = xpForLevel(lvl, 'smithing');
    const hi = xpForLevel(lvl + 1, 'smithing');
    const pct = hi > lo ? Math.max(0, Math.min(100, ((xp - lo) / (hi - lo)) * 100)) : 100;
    const canAll = PIECES.filter(visible);
    const readyAll = canAll.filter((p) => status(p.g).cls === 'ready').length;
    const hiddenAll = PIECES.filter((p) => !visible(p));
    const nextAll = hiddenAll.reduce((m, p) => Math.min(m, p.need), Infinity);
    const nextCount = hiddenAll.filter((p) => p.need === nextAll).length;
    root.appendChild(el('div', 'cf-head cf-forge-head', `<div><b>Bram the Blacksmith</b><span>${canAll.length} pieces you can make · <em class="cf-ready-n">${readyAll} ready to forge now</em>${Number.isFinite(nextAll) ? ` · ${nextCount} more at Smithing ${nextAll}` : ''}</span></div>`
      + `<div class="cf-lvl"><small>Smithing</small><b>${lvl}</b><i class="cf-xp" title="${Math.floor(xp - lo)} / ${Math.floor(hi - lo)} XP to level ${lvl + 1}"><i style="width:${pct.toFixed(1)}%"></i></i></div>`));

    // Category chips: one tap, with how many of each the hunter can forge right now.
    const chips = el('div', 'cf-cats');
    chips.setAttribute('role', 'tablist');
    for (const [id, label] of CATEGORIES) {
      const n = id === 'upgrade'
        ? ownedUpgradeable().filter((g) => upgradeStatus(g).cls === 'ready').length
        : canAll.filter((p) => (id === 'all' || p.cat === id) && status(p.g).cls === 'ready').length;
      const b = el('button', `cf-cat${st.cat === id ? ' on' : ''}`, `${esc(label)}${n ? `<span class="cf-dot">${n}</span>` : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', st.cat === id ? 'true' : 'false');
      b.onclick = () => refilter({ cat: id, kind: 'all' });
      chips.appendChild(b);
    }
    const readyOn = st.show === 'ready';
    const readyBtn = el('button', `cf-cat cf-ready${readyOn ? ' on' : ''}`, `Ready now${readyAll ? `<span class="cf-dot">${readyAll}</span>` : ''}`);
    readyBtn.type = 'button';
    readyBtn.title = readyOn ? 'Show everything you can make' : 'Show only what you can forge right now';
    readyBtn.setAttribute('aria-pressed', readyOn ? 'true' : 'false');
    readyBtn.onclick = () => refilter({ show: readyOn ? 'can' : 'ready', ...(st.cat === 'upgrade' ? { cat: 'all' } : {}) });
    chips.appendChild(readyBtn);
    root.appendChild(chips);

    // The Upgrade tab is its own list: the pieces the hunter owns, not the pieces they could forge.
    if (st.cat === 'upgrade') {
      root.appendChild(upgradeView());
      body.appendChild(root);
      if (restoreScroll) {
        const col = body.querySelector('.cf-listcol');
        if (col) {
          col.scrollTop = savedScroll;
          revealSelected(col);
        }
      }
      flushThumbs(240);
      return;
    }

    // Kind is a row of chips once a category is chosen, so the hunter is not scrolling a long dropdown.
    if (st.cat === 'armor' || st.cat === 'weapons') {
      const kinds = st.cat === 'armor' ? ARMOR_TYPES : WEAPON_TYPES;
      const row = el('div', 'cf-kind');
      row.setAttribute('role', 'tablist');
      row.setAttribute('aria-label', 'Kind');
      const kindDefs = [['all', 'Every kind'], ...kinds.filter(([k]) => canAll.some((p) => p.kind === k))];
      for (const [id, label] of kindDefs) {
        const n = canAll.filter((p) => (id === 'all' ? p.cat === st.cat : p.kind === id) && status(p.g).cls === 'ready').length;
        const b = el('button', `cf-cat${st.kind === id ? ' on' : ''}`, `${esc(label)}${n ? `<span class="cf-dot">${n}</span>` : ''}`);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', st.kind === id ? 'true' : 'false');
        b.onclick = () => refilter({ kind: id });
        row.appendChild(b);
      }
      root.appendChild(row);
    }

    // The filter bar.
    const bar = el('div', 'cf-filters');
    const search = el('label', 'cf-filter cf-search');
    search.appendChild(el('small', null, 'Search'));
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'Name, kind or monster';
    input.value = st.q;
    let t = 0;
    input.oninput = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        st.q = input.value;
        st.limit = PAGE;
        keepScroll = false;
        const pos = input.selectionStart;
        paint();
        const again = body.querySelector('.cf-search input');
        again?.focus();
        again?.setSelectionRange?.(pos, pos);
      }, 160);
    };
    search.appendChild(input);
    bar.appendChild(search);
    const metalOnly = st.cat === 'heads' || st.cat === 'plates';
    if (!metalOnly) bar.appendChild(select('cf-source', 'Source', SOURCES, st.source, (v) => refilter({ source: v, monster: 'all' })));
    if (st.source === 'monster' && !metalOnly) {
      const mons = [...new Set(canAll.filter((p) => p.source === 'monster').map((p) => p.g.monster))]
        .map((id) => [id, monsterById(id)?.name || id]).sort((a, b) => a[1].localeCompare(b[1]));
      bar.appendChild(select('cf-monster', 'Monster', [['all', 'Every monster'], ...mons], st.monster, (v) => refilter({ monster: v })));
    }
    bar.appendChild(select('cf-show', 'Show', SHOWS, st.show, (v) => refilter({ show: v })));
    bar.appendChild(select('cf-sort', 'Order', SORTS, st.sort, (v) => refilter({ sort: v })));
    if (filtersDirty()) bar.appendChild(button('Clear', { cls: 'cf-clear', onClick: clearFilters }));
    root.appendChild(bar);

    const scope = PIECES.filter(inScope);
    const list = scope.filter((p) => visible(p) && matches(p)).sort(order);
    const hidden = scope.filter((p) => !visible(p));
    const next = hidden.reduce((m, p) => Math.min(m, p.need), Infinity);
    let pick = list.find((p) => p.g.id === st.pick);
    if (!pick) pick = list.find((p) => status(p.g).cls === 'ready') || list[0];
    st.pick = pick?.g.id || null;

    const main = el('div', 'cf-main');
    const left = el('div', 'cf-listcol');
    const viewBits = [];
    if (st.cat !== 'all') viewBits.push(CATEGORIES.find((c) => c[0] === st.cat)?.[1] || st.cat);
    if (st.kind !== 'all') {
      const kinds = [...ARMOR_TYPES, ...WEAPON_TYPES];
      viewBits.push(kinds.find((k) => k[0] === st.kind)?.[1] || st.kind);
    }
    if (st.source !== 'all') viewBits.push(SOURCES.find((s) => s[0] === st.source)?.[1] || st.source);
    if (st.monster !== 'all') viewBits.push(monsterById(st.monster)?.name || st.monster);
    if (st.show !== 'can') viewBits.push(SHOWS.find((s) => s[0] === st.show)?.[1] || st.show);
    const shown = list.length ? (list.length > st.limit ? `${st.limit} of ${list.length}` : `${list.length} shown`) : 'Nothing shown';
    left.appendChild(el('div', 'cf-count', esc(viewBits.length ? `${viewBits.join(' · ')} · ${shown}` : shown)));
    const grid = el('div', 'cf-grid');
    for (const p of list.slice(0, st.limit)) {
      const g = p.g;
      const s = status(g);
      const card = el('button', `cf-card ${s.cls}${g.id === pick?.g.id ? ' sel' : ''}`);
      card.type = 'button';
      card.title = g.name;
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb(specOf(g), 96));
      card.appendChild(img);
      card.appendChild(el('span', 'cf-card-lvl', String(p.need || 1)));
      card.appendChild(el('b', null, esc(g.head && !g.plate ? g.metal.name : g.name)));
      card.appendChild(el('small', null, g.head ? `${perBar(g)} per bar` : g.type === 'weapon' ? `${esc(kindLabel(g))} · Dmg ${g.item.dmg}` : `${esc(kindLabel(g))} · Def +${g.def}`));
      card.appendChild(el('span', 'cf-state', esc(s.label)));
      card.onclick = () => {
        st.pick = g.id;
        game.audio?.select?.();
        paint();
      };
      grid.appendChild(card);
    }
    if (list.length > st.limit) {
      const more = button(`Show ${Math.min(PAGE, list.length - st.limit)} more`, { cls: 'cf-showmore' });
      more.onclick = () => {
        st.limit += PAGE;
        paint();
      };
      grid.appendChild(more);
    }
    // What is still to come in this part of the forge: how many more pieces, and the level of the next one.
    if (hidden.length && !st.q.trim()) {
      const more = el('div', 'cf-card locked cf-more');
      more.appendChild(el('div', 'cf-card-img cf-more-img', '?'));
      more.appendChild(el('b', null, `${hidden.length} more`));
      more.appendChild(el('small', null, `Next at Smithing ${next}`));
      more.appendChild(el('span', 'cf-state', 'Raise your Smithing'));
      grid.appendChild(more);
    }
    if (!list.length) left.appendChild(emptyNote(scope, next));
    left.appendChild(grid);
    main.appendChild(left);
    if (pick) main.appendChild(pick.g.head ? headDetail(pick.g) : gearDetail(pick.g));
    else if (scope.some(visible)) main.appendChild(filteredDetail());
    else main.appendChild(lockedDetail(Number.isFinite(next) ? next : 0));
    root.appendChild(main);
    body.appendChild(root);
    if (restoreScroll) {
      const col = body.querySelector('.cf-listcol');
      if (col) {
        col.scrollTop = savedScroll;
        revealSelected(col);
      }
    }
    flushThumbs(240);
  };

  /** Weapons and armor in the bag (worn or not) that take a silver or gold upgrade. */
  function ownedUpgradeable() {
    return GEAR.filter((g) => upgradeable(g) && pr.crafted(g.id) && !pr.storedGear?.(g.id));
  }

  function upgradeStatus(g) {
    const n = pr.upgradeOf(g.id);
    if (n >= MAX_UPGRADE) return { cls: 'done', label: `Fully upgraded` };
    const block = pr.upgradeBlock(g.id);
    if (!block) return { cls: 'ready', label: `Ready for +${n + 1}` };
    if (block.startsWith('Needs Smithing')) return { cls: 'locked', label: block.replace('Needs ', '') };
    return { cls: '', label: UPGRADES[n + 1].bar === 'gold_bar' ? 'Need a gold bar' : 'Need silver bars' };
  }

  function upgradeView() {
    const main = el('div', 'cf-main');
    const left = el('div', 'cf-listcol');
    const rank = (g) => (pr.worn(g.id) ? 0 : 1);
    const list = ownedUpgradeable().sort((a, b) => rank(a) - rank(b)
      || (upgradeStatus(a).cls === 'ready' ? 0 : 1) - (upgradeStatus(b).cls === 'ready' ? 0 : 1)
      || (a.type === b.type ? 0 : a.type === 'weapon' ? -1 : 1)
      || a.name.localeCompare(b.name));
    let pick = list.find((g) => g.id === st.upPick) || list[0] || null;
    st.upPick = pick?.id || null;
    left.appendChild(el('div', 'cf-count', esc(list.length ? `Upgrade · ${list.length} piece${list.length === 1 ? '' : 's'} you own` : 'Upgrade')));
    const grid = el('div', 'cf-grid');
    for (const g of list) {
      const s = upgradeStatus(g);
      const n = pr.upgradeOf(g.id);
      const card = el('button', `cf-card ${s.cls}${g.id === pick?.id ? ' sel' : ''}`);
      card.type = 'button';
      card.title = upgradedName(g.name, n);
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb(specOf(g), 96));
      card.appendChild(img);
      card.appendChild(el('span', 'cf-card-lvl', n ? `+${n}` : '+0'));
      card.appendChild(el('b', null, esc(upgradedName(g.name, n))));
      card.appendChild(el('small', null, `${esc(kindLabel(g))} · ${esc(upgradeBonusText(g, n))}${pr.worn(g.id) ? ' · Worn' : ''}`));
      card.appendChild(el('span', 'cf-state', esc(s.label)));
      card.onclick = () => {
        st.upPick = g.id;
        game.audio?.select?.();
        paint();
      };
      grid.appendChild(card);
    }
    if (!list.length) {
      const d = el('div', 'cf-empty');
      d.appendChild(el('p', null, 'You have no weapons or armor to upgrade yet. Forge or find a piece, then bring silver or gold bars.'));
      left.appendChild(d);
    }
    left.appendChild(grid);
    main.appendChild(left);
    main.appendChild(pick ? upgradeDetail(pick) : upgradeHelp());
    return main;
  }

  function upgradeHelp() {
    const d = el('div', 'cf-detail');
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, 'Silver and gold upgrades'));
    info.appendChild(el('p', 'cf-desc', 'Silver bars take a weapon or a piece of armor to +1 and +2, and a gold bar takes it to +3. Each step adds 0.5% crit to a weapon, or 1% evade to armor. Smelt silver and gold ore at the smithy: an ore rock above copper sometimes grows back as a silver or gold deposit.'));
    d.appendChild(info);
    return d;
  }

  function upgradeDetail(g) {
    const d = el('div', 'cf-detail');
    d.appendChild(viewer(g));
    const info = el('div', 'cf-info');
    const n = pr.upgradeOf(g.id);
    const step = n < MAX_UPGRADE ? UPGRADES[n + 1] : null;
    info.appendChild(el('h3', null, esc(upgradedName(g.name, n))));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(kindLabel(g))));
    tags.appendChild(el('span', 'cf-pill', `Upgrade +${n} of ${MAX_UPGRADE}`));
    if (pr.worn(g.id)) tags.appendChild(el('span', 'cf-pill', g.type === 'weapon' ? 'In hand' : 'Worn'));
    if (step) tags.appendChild(reqPill(`Smithing ${step.smith}`, pr.level('smithing') >= step.smith));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', g.type === 'weapon'
      ? 'Each upgrade adds 0.5% crit chance while this weapon is in hand. +1 and +2 take silver bars; +3 takes a gold bar.'
      : 'Each upgrade adds 1% chance to evade a monster\'s blow while this piece is worn; every upgraded piece you wear adds up. +1 and +2 take silver bars; +3 takes a gold bar.'));
    const stats = el('div', 'cf-stats');
    stats.appendChild(el('div', null, `<small>Now</small><b>${esc(upgradeBonusText(g, n))}</b>`));
    if (step) stats.appendChild(el('div', null, `<small>At +${step.level}</small><b>${esc(upgradeBonusText(g, step.level))}</b>`));
    if (g.type === 'weapon') stats.appendChild(el('div', null, `<small>Damage</small><b>${esc(g.item?.dmg ?? '')}</b>`));
    else stats.appendChild(el('div', null, `<small>Defense</small><b>+${g.def}</b>`));
    info.appendChild(stats);
    const acts = el('div', 'cf-acts');
    if (step) {
      info.appendChild(el('h4', null, `Needs for +${step.level}`));
      const rec = el('div', 'cf-recipe');
      rec.appendChild(goodChip(step.bar, { need: step.bars, have: pr.good(step.bar) }));
      info.appendChild(rec);
      const block = pr.upgradeBlock(g.id);
      const b = button(block || `Upgrade to +${step.level}`, { go: !block, disabled: !!block });
      b.onclick = () => {
        if (game.stationJob || pr.upgradeBlock(g.id)) return;
        const before = pr.level('smithing');
        runQueue(acts, `Upgrading ${g.name} to +${step.level}`, 1, step.bars + 1, [b], () => pr.upgradeGear(g.id), (done) => {
          if (!done) return;
          game.audio.quest();
          game.hud.toast(`${upgradedName(g.name, pr.upgradeOf(g.id))}: ${upgradeBonusText(g, pr.upgradeOf(g.id))}`, 2000);
          if (pr.level('smithing') > before) game.gather?.levelUp('smithing', pr.level('smithing'));
          const f = game._forgeSpot || game.world.forge;
          if (f) game.fx.ring(f.x + 0.6, f.y + 0.6, f.z, step.bar === 'gold_bar' ? 0xffd34a : 0xdfe8f2, 14, 2.5, 0.09, 0.5);
          game.refreshHud?.();
          paint();
        });
      };
      acts.appendChild(b);
    } else {
      acts.appendChild(button(`Fully upgraded (+${MAX_UPGRADE})`, { disabled: true }));
    }
    info.appendChild(acts);
    d.appendChild(info);
    return d;
  }

  /** The list is empty because of search or filters, not because Smithing is too low. */
  function filteredDetail() {
    const d = el('div', 'cf-detail');
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, 'Nothing in this list'));
    info.appendChild(el('p', 'cf-desc', 'Nothing here matches the search and filters. Clear them to see what you can make.'));
    d.appendChild(info);
    return d;
  }

  /** Why the list is empty, and a way out. */
  function emptyNote(scope, next) {
    const d = el('div', 'cf-empty');
    const filtered = scope.some(visible);
    d.appendChild(el('p', null, filtered
      ? (st.show === 'ready' ? 'Nothing here is ready to forge. Smelt bars or hunt for parts, or show everything you can make.' : 'Nothing matches the search and filters.')
      : Number.isFinite(next) ? `Nothing here opens until Smithing ${next}.` : 'Nothing to forge here.'));
    d.appendChild(button('Clear filters', { onClick: clearFilters }));
    return d;
  }

  const spark = () => {
    const f = game._forgeSpot || game.world.forge;
    if (f) game.fx.burst(f.x + 0.4, f.y + 1.1, f.z, [0xff8a1e, 0xffd27a, 0xffffff], 16, 3.5, 0.09, 0.8, 6, 2);
  };

  // The work runs on the hunter at the anvil, not in this menu: closing the menu leaves it going (Game.runStationJob).
  const runQueue = (container, label, count, units, buttons, processOne, onDone) => {
    if (game.player?.dead) return;
    if (game.stationJob || !count) return;
    game.runStationJob({
      kind: 'smith',
      spot: game._forgeSpot || game.world.forge,
      label,
      count,
      durationMs: smithingDurationMs(units),
      buttons,
      processOne,
      onStep: spark,
      onDone: (done) => {
        if (done) onDone?.(done);
        else {
          game.hud.toast('Forging could not finish. Check bars, Smithing level and bag space.', 3200);
          paint();
        }
      },
    });
  };

  const viewer = (g) => {
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, specOf(g), false);
    });
    return box;
  };

  function gearDetail(g) {
    const d = el('div', 'cf-detail');
    d.appendChild(viewer(g));
    const info = el('div', 'cf-info');
    const lvl = pr.level('smithing');
    const set = SETS.find((s) => s.id === g.set);
    info.appendChild(el('h3', null, esc(upgradedName(g.name, pr.upgradeOf(g.id)))));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(kindLabel(g))));
    const src = PIECES.find((p) => p.g === g);
    if (src) tags.appendChild(el('span', 'cf-pill', esc(sourceLabel(src))));
    if (g.reqSmith) tags.appendChild(reqPill(`Smithing ${g.reqSmith}`, lvl >= g.reqSmith));
    for (const r of gearReqs(g)) tags.appendChild(reqPill(`${r.label} ${r.level}`, (Number(pr.level(r.stat)) || 1) >= r.level));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', esc(g.desc)));
    const stats = el('div', 'cf-stats');
    if (g.type === 'weapon') for (const [k, v] of g.stats) stats.appendChild(el('div', null, `<small>${esc(k)}</small><b>${esc(v)}</b>`));
    else {
      stats.appendChild(el('div', null, `<small>Defense</small><b>+${g.def}</b>`));
      if (set) stats.appendChild(el('div', null, `<small>Set</small><b>${esc(set.name)}</b>`));
    }
    info.appendChild(stats);
    if (!pr.crafted(g.id)) {
      info.appendChild(el('h4', null, 'Needs'));
      const rec = el('div', 'cf-recipe');
      for (const [id, need] of Object.entries(g.recipe)) rec.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
      info.appendChild(rec);
    }
    const acts = el('div', 'cf-acts');
    if (!pr.crafted(g.id)) {
      const s = status(g);
      const lock = pr.craftLock(g);
      const b = button(lock ? s.label : `Forge ${g.name}`, { go: !lock, disabled: !!lock });
      b.onclick = () => {
        if (game.stationJob) return;
        const before = pr.level('smithing');
        // A legendary sword takes a whole hoard of parts: its forging is long, but not counted out part by part.
        const bars = g.legend ? LEGEND_FORGE_UNITS : Object.values(g.recipe).reduce((n, a) => n + (a | 0), 0);
        runQueue(acts, `Forging ${g.name}`, 1, bars, [b], () => pr.craft(g.id), (done) => {
          if (!done) return;
          game.applyGear();
          if (g.type === 'weapon') game.selectSlot(game.sel, true);
          game.audio.quest();
          game.hud.toast(`Forged ${g.name}`, 1800);
          if (pr.level('smithing') > before) game.gather?.levelUp('smithing', pr.level('smithing'));
          const f = game._forgeSpot || game.world.forge;
          if (f) game.fx.ring(f.x + 0.6, f.y + 0.6, f.z, 0xffb347, 14, 2.5, 0.09, 0.5);
          paint();
        });
      };
      acts.appendChild(b);
    } else {
      const worn = pr.worn(g.id);
      const missing = worn ? [] : unmetReqs(g, (stat) => pr.level(stat));
      const b = button(worn ? 'Unequip' : missing.length ? `Need ${reqText(g, missing)}` : g.type === 'weapon' ? 'Equip' : 'Wear', { go: !missing.length, disabled: missing.length > 0 });
      b.onclick = () => {
        game.wearPiece(g.id);
        paint();
      };
      acts.appendChild(b);
      if (upgradeable(g)) {
        const n = pr.upgradeOf(g.id);
        acts.appendChild(button(n >= MAX_UPGRADE ? `Upgraded +${n}` : `Upgrade (+${n})`, { onClick: () => {
          st.upPick = g.id;
          refilter({ cat: 'upgrade', kind: 'all' });
        } }));
      }
    }
    info.appendChild(acts);
    d.appendChild(info);
    return d;
  }

  /** A kind of piece the hunter's Smithing cannot make yet: nothing of it shows but the level that opens it. */
  function lockedDetail(level) {
    const d = el('div', 'cf-detail');
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, 'Not yet'));
    info.appendChild(el('p', 'cf-desc', level
      ? `Your Smithing is ${pr.level('smithing')}. The first of these opens at Smithing ${level}. Smelt bars and forge what you can to raise it.`
      : 'Nothing to forge here.'));
    d.appendChild(info);
    return d;
  }

  function headDetail(h) {
    const d = el('div', 'cf-detail');
    d.appendChild(viewer(h));
    const info = el('div', 'cf-info');
    const bars = pr.good(h.metal.barId);
    const lvl = pr.level('smithing');
    const locked = lvl < h.metal.smith;
    const metal = h.metal.name.toLowerCase();
    const n = perBar(h);
    const what = (count) => (h.plate ? `${metal} plate${count === 1 ? '' : 's'}` : `${metal} arrowheads`);
    info.appendChild(el('h3', null, `${esc(h.metal.name)} ${h.plate ? 'plate' : 'arrowheads'}`));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', kindLabel(h)));
    tags.appendChild(reqPill(`Smithing ${h.metal.smith}`, !locked));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', h.plate
      ? `One ${metal} bar hammers into one plate. Leatherworkers stitch plates onto leather to make light armor for rangers and rogues, at the Leatherworking menu in the Skill Tree.`
      : `One ${metal} bar makes ${HEADS_PER_BAR} arrowheads. Fletch them into arrows at the Fletching menu in the Skill Tree.`));
    info.appendChild(el('h4', null, 'Needs'));
    const rec = el('div', 'cf-recipe');
    rec.appendChild(goodChip(h.metal.barId, { need: 1, have: bars }));
    rec.appendChild(el('div', 'cf-arrow', '&rarr;'));
    rec.appendChild(goodChip(goodOf(h), { label: h.plate ? 'Plate' : `${HEADS_PER_BAR} heads`, have: pr.good(goodOf(h)) }));
    info.appendChild(rec);
    const acts = el('div', 'cf-acts');
    const make = (all) => {
      if (game.stationJob) return;
      const count = all ? bars : Math.min(1, bars);
      runQueue(acts, `${h.plate ? 'Hammering' : 'Forging'} ${what(count)}`, count, 1, [...acts.querySelectorAll('button')], () => (h.plate ? pr.forgePlates(h.metal.id, false) : pr.forgeHeads(h.metal.id, false)), (done) => {
        game.audio.quest();
        game.hud.toast(`${h.plate ? 'Hammered' : 'Forged'} ${done * n} ${what(done * n)}`, 1600);
        paint();
      });
    };
    const ok = !locked && bars >= 1;
    acts.append(
      button(locked ? `Need Smithing ${h.metal.smith}` : `Forge ${n}`, { go: ok, disabled: !ok, onClick: () => make(false) }),
      button(bars > 1 ? `Forge all (${bars})` : 'Forge all', { go: ok, disabled: !ok, onClick: () => make(true) }),
    );
    info.appendChild(acts);
    d.appendChild(info);
    void GOODS;
    return d;
  }

  const onForgeKey = (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight' && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
    const cards = [...body.querySelectorAll('.cf-grid .cf-card:not(.cf-more)')];
    if (!cards.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const dir = e.code === 'ArrowLeft' ? 'left' : e.code === 'ArrowRight' ? 'right' : e.code === 'ArrowUp' ? 'up' : 'down';
    let cols = 1;
    if (cards.length > 1) {
      const top = cards[0].offsetTop;
      for (let i = 1; i < cards.length; i++) {
        if (cards[i].offsetTop !== top) break;
        cols++;
      }
    }
    const i = cards.findIndex((c) => c.classList.contains('sel'));
    const next = forgeGridIndex(i, cards.length, cols, dir);
    if (next !== i && cards[next]) cards[next].click();
  };
  window.addEventListener('keydown', onForgeKey, true);

  paint();
  return () => {
    window.removeEventListener('keydown', onForgeKey, true);
    stopAll();
  };
}

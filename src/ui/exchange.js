import { MARKET, CATEGORIES, FAMILIES, SORTS, feeFor, payoutFor, subsFor, tradeInfo, marketMessage, listingProblem, tradeableItems } from '../data/market.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { isWorldOnline } from '../net/worldPlay.js';
import { createCryptoUi } from './exchangeCrypto.js';

/**
 * The Gilantre Exchange panel. Three tabs:
 *   Browse       search box, category chips, type, monster and level filters, price range, sort, pages
 *   Sell         what both this hunter and World 1 hold, quantity, price with the going rate and fee
 *   My listings  a collect bar for gold from sales (less the fee) and expired lots, then open, sold and
 *                expired listings with cancel
 *
 * Every trade asks the World 1 server; the local save follows the server's answer.
 */

const TABS = [
  ['browse', 'Browse'],
  ['sell', 'Sell'],
  ['mine', 'My listings'],
];

const blankFilters = () => ({ q: '', category: 'all', sub: '', family: '', minLevel: 0, maxLevel: 0, minPrice: 0, maxPrice: 0, sort: 'price' });
// Which detailed filters each category shows; a filter the panel hides must not keep narrowing the search.
const showsFamily = (category) => category !== 'good';
const showsLevel = (category) => category === 'all' || category === 'weapon' || category === 'armor';

const fmt = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
const thumbSpec = (t) => (t.kind === 'gear' ? { kind: t.category === 'weapon' ? 'weapon' : 'armor', id: t.id } : t.kind === 'stock' ? { kind: 'held', id: t.id } : { kind: t.kind, id: t.id });

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function button(label, cls, onclick) {
  const b = el('button', 'mg-btn ' + (cls || ''), label);
  b.type = 'button';
  b.onclick = onclick;
  return b;
}

function timeLeft(ms) {
  if (ms <= 0) return 'Expired';
  const h = Math.floor(ms / 3600_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

/** Whether the hunter stands at the Exchange (the server checks too). */
export function atExchange(game) {
  const p = game.player?.pos;
  return !!p && Math.hypot(p.x - MARKET.plaza.x, p.z - MARKET.plaza.z) <= MARKET.reach - 1;
}

/** What this hunter could list: held in their own bag and on World 1. */
export function sellable(game, vault) {
  const pr = game.progress;
  const out = [];
  for (const t of tradeableItems()) {
    let local = 0;
    let server = 0;
    if (t.kind === 'good') {
      local = pr.good(t.id);
      server = vault?.goods?.[t.id] || 0;
    } else if (t.kind === 'material') {
      local = pr.count(t.id);
      server = vault?.materials?.[t.id] || 0;
    } else if (t.kind === 'stock') {
      // Belt potions: what the hotbar shows, which is what the save holds once one has been drunk, bought or sold.
      local = (game.baseItems || []).find((i) => i.id === t.id && i.kind === 'use')?.count ?? pr.stock(t.id);
      server = vault?.stock?.[t.id] || 0;
    } else {
      local = pr.crafted(t.id) && !pr.storedGear?.(t.id) ? 1 : 0;
      server = vault?.gear?.includes(t.id) ? 1 : 0;
    }
    const max = Math.min(local, server);
    if (local > 0) out.push({ t, local, server, max });
  }
  return out.sort((a, b) => b.max - a.max || a.t.name.localeCompare(b.t.name));
}

export function exchangeStatus(mmo, search = '') {
  if (mmo?.marketReady) return 'ready';
  if (mmo?.replacedHold) return 'replaced';
  if (mmo?.authHold || mmo?.you?.guest === true) return 'signin';
  if (isWorldOnline(search) || (mmo && !mmo.closed)) return mmo?.fatal ? 'unavailable' : 'connecting';
  return 'solo';
}

const OFFLINE_COPY = {
  solo: ['The Exchange trades on World 1', 'It opens when your hunter is connected to World 1.'],
  connecting: ['Connecting to World 1', 'The Exchange will open automatically when your World 1 connection is ready.'],
  signin: ['World 1 sign-in required', 'Sign in again to use your World 1 gold and listings.'],
  replaced: ['World 1 is open on another device', 'Use the World 1 reconnect control if you want to play here instead.'],
  unavailable: ['World 1 is unavailable', 'Reconnect to World 1 when it is available to use the Exchange.'],
};

export function mountExchange(body, game) {
  const state = {
    tab: 'browse',
    filters: blankFilters(),
    page: 0,
    results: null,
    loading: false,
    mine: null,
    sellPick: null,
    sellQty: 1,
    sellPrice: 0,
    sellUnitPrice: 0,
    bulkEdited: false,
    going: null,
    busy: false,
    note: '',
  };
  let alive = true;
  let asking = null;
  let searchTimer = 0;
  let seq = 0;

  const root = el('div', 'ex');
  body.appendChild(root);

  const online = () => !!game.mmo?.marketReady;
  const splitPricing = () => game.mmo?.canSplitMarket === true;
  const request = (type, body) => game.mmo?.marketRequest?.(type, body)
    ?? Promise.resolve({ ok: false, code: 'market_offline' });
  const mode = () => exchangeStatus(game.mmo, globalThis.location?.search);
  let connectionEpoch = 0;
  let lastMode;
  let lastClient;
  let lastSocket;
  let lastIdentity;
  const say = (text, bad = false) => {
    state.note = text;
    state.noteBad = bad;
    paintNote();
  };
  const fail = (r) => say(marketMessage(r?.code), true);
  const cryptoUi = createCryptoUi({
    game, state, root, request, say, fail, paint: () => paint(), loadMine: () => loadMine(), search: () => search(), alive: () => alive, at: () => at(),
  });

  async function loadMine() {
    if (!online()) return;
    const epoch = connectionEpoch;
    const r = await request('market_mine');
    if (!alive || epoch !== connectionEpoch) return;
    if (r.ok) {
      state.mine = r;
      // Crypto purchases paid while this hunter was away (or whose notice was missed) arrive now.
      for (const o of r.cryptoOrders || []) if (o.status === 'paid' && !o.delivered) game.deliverCryptoPurchase?.(o);
    } else fail(r);
    paint();
  }

  async function search(resetPage = false) {
    if (!online()) return;
    if (resetPage) state.page = 0;
    const mySeq = ++seq;
    state.loading = true;
    paintResults();
    const r = await request('market_search', { ...state.filters, page: state.page });
    if (!alive || mySeq !== seq) return;
    state.loading = false;
    // The last listings on this page sold or expired: show the last page that still has some.
    if (r.ok && !r.listings.length && state.page > 0) {
      state.page = r.total ? Math.max(0, Math.ceil(r.total / r.pageSize) - 1) : 0;
      return search();
    }
    if (r.ok) state.results = r;
    else fail(r);
    paintResults();
  }

  const searchSoon = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => search(true), 260);
  };

  /* ------------------------------ frame ------------------------------ */

  function paint() {
    if (!alive) return;
    root.innerHTML = '';
    const head = el('div', 'ex-head');
    const crest = el('div', 'ex-crest');
    crest.append(el('b', null, 'Trade with every hunter on World 1'), el('small', null, at() ? 'You are at the Exchange.' : 'Browse anywhere. Trade at the Exchange, outside Gilantre\'s east gate.'));
    const purse = el('div', 'ex-purse');
    const vault = state.mine?.vault;
    purse.append(el('span', 'ex-coin', vault ? fmt(vault.gold) : '—'), el('small', null, 'World 1 gold'));
    head.append(crest, purse);
    root.appendChild(head);

    const availability = mode();
    if (availability !== 'ready') {
      const off = el('div', 'ex-offline');
      off.setAttribute('role', 'status');
      const [title, description] = OFFLINE_COPY[availability];
      off.append(el('b', null, title), el('p', null, description));
      root.appendChild(off);
      return;
    }

    if (!TABS.some(([id]) => id === state.tab)) state.tab = 'mine';
    const tabs = el('div', 'ex-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of TABS) {
      const t = el('button', 'mg-tab' + (state.tab === id ? ' on' : ''), label);
      t.type = 'button';
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', String(state.tab === id));
      if (id === 'mine') {
        const open = state.mine?.listings?.filter((l) => l.status === 'active' && l.expiresAt > Date.now()).length || 0;
        if (open) t.appendChild(el('i', 'ex-badge', String(open)));
        const due = state.mine?.due || 0;
        const back = state.mine?.expired || 0;
        if (due || back) {
          const b = el('i', 'ex-badge due', due ? fmt(due) + 'g' : `${back} back`);
          b.title = 'Ready to collect';
          t.appendChild(b);
        }
      }
      t.onclick = () => {
        state.tab = id;
        state.note = '';
        paint();
        if (id === 'browse' && !state.results) search(true);
      };
      tabs.appendChild(t);
    }
    root.appendChild(tabs);
    const note = el('div', 'ex-note');
    note.dataset.role = 'note';
    note.setAttribute('aria-live', 'polite');
    root.appendChild(note);
    paintNote();

    if (state.tab === 'browse') paintBrowse();
    else if (state.tab === 'sell') paintSell();
    else paintMine();
    cryptoUi.reattach();
    if (asking && !asking.isConnected) root.appendChild(asking);
    flushThumbs(60);
  }

  function paintNote() {
    const n = root.querySelector('[data-role="note"]');
    if (!n) return;
    n.textContent = state.note || '';
    n.classList.toggle('bad', !!state.noteBad);
    n.hidden = !state.note;
  }

  const at = () => atExchange(game);

  /* ------------------------------ browse ------------------------------ */

  function paintBrowse() {
    const wrap = el('div', 'ex-browse');
    const side = el('div', 'ex-filters');
    const f = state.filters;

    const q = el('input', 'mg-input ex-search');
    q.type = 'search';
    q.placeholder = 'Search items or monsters';
    q.value = f.q;
    q.oninput = () => {
      f.q = q.value;
      searchSoon();
    };
    q.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') search(true);
    };
    side.appendChild(q);

    const chips = el('div', 'ex-chips');
    for (const c of CATEGORIES) {
      const b = el('button', 'ex-chip' + (f.category === c.id ? ' on' : ''), c.label);
      b.type = 'button';
      b.onclick = () => {
        f.category = c.id;
        f.sub = '';
        if (!showsFamily(c.id)) f.family = '';
        if (!showsLevel(c.id)) f.minLevel = f.maxLevel = 0;
        paint();
        search(true);
      };
      chips.appendChild(b);
    }
    side.appendChild(chips);
    // On narrow screens the detailed filters fold behind one toggle, so results stay in view.
    const active = [f.sub, f.family, f.minLevel, f.maxLevel, f.minPrice, f.maxPrice].filter(Boolean).length + (f.sort !== 'price' ? 1 : 0);
    const more = el('button', 'mg-btn quiet ex-more', active ? `Filters (${active})` : 'Filters');
    more.type = 'button';
    more.onclick = () => {
      state.filtersOpen = !state.filtersOpen;
      side.classList.toggle('open', state.filtersOpen);
    };
    side.classList.toggle('open', !!state.filtersOpen);
    side.appendChild(more);

    const field = (label, input) => {
      const row = el('label', 'ex-field');
      row.append(el('span', null, label), input);
      side.appendChild(row);
      return input;
    };
    const select = (opts, value, on) => {
      const s = el('select', 'mg-input');
      for (const o of opts) {
        const op = el('option', null, o.label);
        op.value = o.id;
        s.appendChild(op);
      }
      s.value = value;
      s.onchange = () => on(s.value);
      return s;
    };
    if (f.category !== 'all') {
      const label = { weapon: 'Weapon type', armor: 'Slot', material: 'From', good: 'Kind' }[f.category];
      field(label, select([{ id: '', label: 'Any' }, ...subsFor(f.category)], f.sub, (v) => {
        f.sub = v;
        search(true);
      }));
    }
    if (showsFamily(f.category)) {
      field('Monster', select([{ id: '', label: 'Any monster' }, ...FAMILIES], f.family, (v) => {
        f.family = v;
        search(true);
      }));
    }
    const num = (value, on, ph) => {
      const i = el('input', 'mg-input ex-num');
      i.type = 'number';
      i.min = '0';
      i.inputMode = 'numeric';
      i.placeholder = ph;
      i.value = value || '';
      i.onkeydown = (e) => e.stopPropagation();
      i.onchange = () => {
        on(Math.max(0, Math.floor(Number(i.value) || 0)));
        search(true);
      };
      return i;
    };
    if (showsLevel(f.category)) {
      const lv = el('div', 'ex-range');
      lv.append(num(f.minLevel, (v) => (f.minLevel = v), 'Min'), el('span', null, 'to'), num(f.maxLevel, (v) => (f.maxLevel = v), 'Max'));
      field('Level', lv);
    }
    const pr = el('div', 'ex-range');
    pr.append(num(f.minPrice, (v) => (f.minPrice = v), 'Min'), el('span', null, 'to'), num(f.maxPrice, (v) => (f.maxPrice = v), 'Max'));
    field('Price', pr);
    field('Sort', select(SORTS, f.sort, (v) => {
      f.sort = v;
      search(true);
    }));
    side.appendChild(button('Clear filters', 'quiet', () => {
      state.filters = blankFilters();
      paint();
      search(true);
    }));

    const list = el('div', 'ex-results');
    list.dataset.role = 'results';
    wrap.append(side, list);
    root.appendChild(wrap);
    paintResults();
  }

  function paintResults() {
    const list = root.querySelector('[data-role="results"]');
    if (!list) return;
    list.innerHTML = '';
    const r = state.results;
    const top = el('div', 'ex-results-top');
    const count = r ? (r.total ? `${fmt(r.page * r.pageSize + 1)}-${fmt(Math.min(r.total, (r.page + 1) * r.pageSize))} of ${fmt(r.total)}` : 'No listings match') : '';
    top.append(el('span', 'ex-count', state.loading ? 'Searching...' : count));
    const pager = el('div', 'ex-pager');
    const prev = button('Prev', 'quiet', () => {
      state.page = Math.max(0, state.page - 1);
      search();
    });
    const next = button('Next', 'quiet', () => {
      state.page += 1;
      search();
    });
    prev.disabled = !r || state.loading || state.page === 0;
    next.disabled = !r || state.loading || (state.page + 1) * r.pageSize >= r.total;
    pager.append(prev, next);
    top.appendChild(pager);
    list.appendChild(top);
    if (!r) return;
    if (!r.listings.length) {
      const empty = el('div', 'ex-empty');
      empty.append(el('b', null, 'Nothing for sale that matches.'), el('p', null, 'Loosen a filter, or be the first: list one from the Sell tab.'));
      list.appendChild(empty);
      return;
    }
    const grid = el('div', 'ex-grid');
    const now = Date.now();
    const gold = state.mine?.vault?.gold ?? 0;
    for (const l of r.listings) grid.appendChild(card(l, now, gold));
    list.appendChild(grid);
    flushThumbs(60);
  }

  /**
   * One listing: picture and name on top, then a full-width strip with the price on the left and the
   * buy buttons on the right, so a long name or seller never gets squeezed by the buttons.
   */
  function card(l, now, gold) {
    const t = tradeInfo(l.kind, l.itemId);
    const c = el('div', 'ex-card' + (l.mine ? ' mine' : ''));
    const pic = el('div', 'ex-pic');
    if (t) pic.appendChild(renderThumb(thumbSpec(t), 64));
    if (l.qty > 1) pic.appendChild(el('i', 'ex-qty', 'x' + fmt(l.qty)));
    const info = el('div', 'ex-info');
    const name = el('b', null, l.name);
    name.title = l.name;
    info.append(name, el('small', null, t ? [...new Set([t.subLabel, t.familyLabel, t.kind === 'gear' && t.level > 1 ? 'Lv ' + t.level : ''].filter(Boolean))].join(' · ') : ''));
    const meta = el('div', 'ex-meta');
    const seller = el('span', 'ex-seller', l.mine ? 'Your listing' : l.seller);
    seller.title = l.mine ? '' : l.seller;
    meta.append(seller, el('span', 'ex-left', timeLeft(l.expiresAt - now)));
    info.appendChild(meta);

    const buy = el('div', 'ex-buy');
    const split = splitPricing() && l.unitPrice != null && l.qty > 1;
    // Price on the left in two short lines; the buttons stay short so nothing is cut off on a phone.
    const price = el('div', 'ex-price');
    const line = (big, small) => {
      const row = el('span');
      row.append(el('b', null, big), el('small', null, small));
      return row;
    };
    if (split) price.append(line(fmt(l.unitPrice) + 'g', ' each'), el('small', null, `${fmt(l.price)}g for all ${fmt(l.qty)}`));
    else price.append(line(fmt(l.price) + 'g', l.qty > 1 ? ` for all ${fmt(l.qty)}` : ''));
    buy.appendChild(price);
    if (!l.mine) {
      const held = !!l.reserved;
      const buyButton = (label, purchase, cost) => {
        const b = button(label, purchase === 'one' ? 'quiet' : '', () => confirmBuy(l, t, purchase));
        b.disabled = state.busy || cost > gold || held;
        if (held) b.title = marketMessage('market_reserved');
        else if (cost > gold) b.title = 'Not enough World 1 gold';
        return b;
      };
      const acts = el('div', 'ex-acts');
      if (split) acts.append(buyButton('Buy 1', 'one', l.unitPrice), buyButton('Buy all', 'lot', l.price));
      else acts.append(buyButton(l.qty > 1 ? 'Buy all' : 'Buy', 'lot', l.price));
      buy.appendChild(acts);
    }
    c.append(pic, info, buy);
    const cr = cryptoUi.cardBits(l, t);
    if (cr) {
      c.classList.add('crypto');
      c.appendChild(cr);
    }
    return c;
  }

  function confirmBuy(l, t, purchase) {
    if (!at()) {
      say(marketMessage('market_far'), true);
      return;
    }
    const gold = state.mine?.vault?.gold ?? 0;
    const qty = purchase === 'one' ? 1 : l.qty;
    const price = purchase === 'one' ? l.unitPrice : l.price;
    ask(`Buy ${fmt(qty)} × ${l.name}?`, `${fmt(price)} gold from ${l.seller}. You will have ${fmt(gold - price)} World 1 gold left.`, 'Buy', async () => {
      if (state.busy) return;
      state.busy = true;
      paintResults();
      const quote = splitPricing() ? { purchase, expectedQty: qty, expectedPrice: price } : {};
      const r = await request('market_buy', { listingId: l.id, ...quote });
      state.busy = false;
      // World 1 already moved the gold and the item: the local save follows even if the panel closed meanwhile.
      if (r.ok) {
        game.marketGold(-r.price);
        game.marketGive(r.kind, r.itemId, r.qty);
        game.progress?.act?.('market-buy', 1, r.itemId);
        game.audio?.coin?.();
      }
      if (!alive) return;
      if (!r.ok) {
        fail(r);
        if (r.code === 'market_unknown') await loadMine();
        search();
        return;
      }
      say(`Bought ${t?.name || r.itemId}${r.qty > 1 ? ' x' + r.qty : ''} for ${fmt(r.price)} gold.`);
      await loadMine();
      search();
    });
  }

  /* ------------------------------ sell ------------------------------ */

  function paintSell() {
    const vault = state.mine?.vault;
    const items = sellable(game, vault);
    const wrap = el('div', 'ex-sell');
    const pick = el('div', 'ex-pick');
    if (!items.length) {
      const empty = el('div', 'ex-empty');
      empty.append(el('b', null, 'Nothing to sell yet.'), el('p', null, 'Gear, monster parts and goods you hold appear here.'));
      pick.appendChild(empty);
    }
    for (const it of items) {
      const row = el('button', 'ex-pick-row' + (state.sellPick === it.t.kind + ':' + it.t.id ? ' on' : '') + (it.max < 1 ? ' off' : ''));
      row.type = 'button';
      const pic = el('div', 'ex-pic sm');
      pic.appendChild(renderThumb(thumbSpec(it.t), 48));
      const txt = el('div', 'ex-info');
      txt.append(el('b', null, it.t.name), el('small', null, it.max < 1 ? 'Not on World 1 yet' : it.t.stack ? `${fmt(it.max)} you can list` : 'Ready to list'));
      row.append(pic, txt);
      row.onclick = () => {
        state.sellPick = it.t.kind + ':' + it.t.id;
        state.sellQty = it.t.stack ? Math.max(1, Math.min(MARKET.maxQty, it.max)) : 1;
        state.going = null;
        state.sellUnitPrice = Math.max(1, Math.min(MARKET.maxPrice, it.t.value));
        state.sellPrice = Math.min(MARKET.maxPrice, state.sellUnitPrice * state.sellQty);
        state.bulkEdited = false;
        paint();
        // On a phone the form sits under the list: bring it into view.
        if (globalThis.matchMedia?.('(max-width: 720px)').matches) root.querySelector('.ex-form')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
        goingRate(it.t);
      };
      pick.appendChild(row);
    }
    const form = el('div', 'ex-form');
    const it = items.find((x) => x.t.kind + ':' + x.t.id === state.sellPick);
    if (!it) {
      form.append(el('p', 'ex-help', 'Pick something on the left to list it. It leaves your bag and waits on World 1 until it sells, you cancel it, or 3 days pass.'));
    } else {
      const t = it.t;
      const hero = el('div', 'ex-hero');
      const pic = el('div', 'ex-pic lg');
      pic.appendChild(renderThumb(thumbSpec(t), 96));
      const txt = el('div', 'ex-info');
      txt.append(el('b', null, t.name), el('small', null, [t.subLabel, t.familyLabel].filter(Boolean).join(' · ')), el('p', 'ex-desc', t.desc));
      hero.append(pic, txt);
      form.appendChild(hero);
      if (it.max < 1) {
        form.appendChild(el('p', 'ex-help bad', 'World 1 does not hold this one. Anything you gather, loot or buy on World 1 can be sold here.'));
      } else {
        if (t.stack) {
          const qrow = el('div', 'ex-qtyrow');
          const qn = el('input', 'mg-input ex-num');
          qn.type = 'number';
          qn.min = '1';
          const maxQty = Math.min(MARKET.maxQty, it.max);
          qn.max = String(maxQty);
          qn.value = String(state.sellQty);
          qn.onkeydown = (e) => e.stopPropagation();
          const setQ = (v) => {
            const old = state.sellQty;
            const qty = Math.max(1, Math.min(maxQty, Math.floor(Number(v) || 1)));
            if (qty === old) return paint();
            state.sellQty = qty;
            setLotPrice(old);
            paint();
          };
          qn.onchange = () => setQ(qn.value);
          qrow.append(el('span', null, 'Quantity'), button('-', 'quiet', () => setQ(state.sellQty - 1)), qn, button('+', 'quiet', () => setQ(state.sellQty + 1)), button('All', 'quiet', () => setQ(maxQty)));
          form.appendChild(qrow);
        }
        const dual = splitPricing() && t.stack && state.sellQty > 1;
        if (dual) {
          const unit = el('input', 'mg-input ex-num ex-price-in');
          unit.type = 'number';
          unit.min = '1';
          unit.max = String(MARKET.maxPrice);
          unit.value = String(state.sellUnitPrice);
          unit.onkeydown = e => e.stopPropagation();
          unit.oninput = () => {
            state.sellUnitPrice = priceValue(unit.value);
            // Until the seller types their own bulk total it follows the per-item price.
            if (!state.bulkEdited && state.sellUnitPrice > 0) {
              state.sellPrice = Math.min(MARKET.maxPrice, state.sellUnitPrice * state.sellQty);
              const bulk = root.querySelector('[data-role="bulk"]');
              if (bulk) bulk.value = String(state.sellPrice);
            }
            paintFee();
          };
          const unitRow = el('label', 'ex-qtyrow');
          unitRow.append(el('span', null, 'Per item'), unit, el('span', 'ex-coin-s', 'gold'));
          form.append(unitRow);
        }
        const prow = el('label', 'ex-qtyrow');
        const pn = el('input', 'mg-input ex-num ex-price-in');
        pn.type = 'number';
        pn.min = '1';
        pn.max = String(MARKET.maxPrice);
        pn.value = String(state.sellPrice);
        pn.dataset.role = 'bulk';
        pn.onkeydown = (e) => e.stopPropagation();
        pn.oninput = () => {
          // A blank or bad price stays as typed and blocks listing; it never quietly becomes 1 gold.
          state.sellPrice = priceValue(pn.value);
          if (dual) state.bulkEdited = true;
          paintFee();
        };
        prow.append(el('span', null, t.stack && state.sellQty > 1 ? 'Bulk total' : 'Price'), pn, el('span', 'ex-coin-s', 'gold'));
        form.appendChild(prow);
        if (dual) form.append(el('p', 'ex-help', 'Buyers can take one item or buy the remaining lot. The bulk total drops as items sell.'));
        const going = el('div', 'ex-going');
        going.dataset.role = 'going';
        form.appendChild(going);
        const fee = el('div', 'ex-fee');
        fee.dataset.role = 'fee';
        form.appendChild(fee);
        const cs = cryptoUi.sellSection();
        if (cs) form.appendChild(cs);
        const go = button('List for sale', 'ex-go', () => listIt(t));
        go.dataset.role = 'list';
        go.disabled = state.busy || !at();
        form.appendChild(go);
        if (!at()) form.appendChild(el('p', 'ex-help', marketMessage('market_far')));
      }
    }
    wrap.append(pick, form);
    root.appendChild(wrap);
    paintFee();
    paintGoing();
  }

  /** A typed price: whole gold, or 0 when blank or not a number (listingProblem refuses 0). */
  function priceValue(raw) {
    const n = Number(raw);
    return String(raw).trim() === '' || !Number.isFinite(n) ? 0 : Math.floor(n);
  }

  /** Quantity changed from `old`: keep the bulk total in step with the per-item price. */
  function setLotPrice(old) {
    const qty = state.sellQty;
    const typed = state.sellPrice > 0;
    // Going from one item to a lot: the price the seller set for one becomes the per-item price.
    if (old === 1 && typed) state.sellUnitPrice = state.sellPrice;
    if (qty === 1 || old === 1) state.bulkEdited = false;
    // A bulk total the seller typed keeps its discount per item; otherwise the total is per-item x quantity.
    let each = state.sellUnitPrice;
    if (typed && old > 1 && (!splitPricing() || state.bulkEdited)) each = state.sellPrice / old;
    if (!(each > 0)) return;
    let total = Math.round(each * qty);
    if (splitPricing() && state.sellUnitPrice > 0) total = Math.min(total, state.sellUnitPrice * qty);
    state.sellPrice = Math.max(1, Math.min(MARKET.maxPrice, total));
  }

  function sellTerms(t) {
    const qty = t.stack ? state.sellQty : 1;
    const unitPrice = splitPricing() && qty > 1 ? state.sellUnitPrice : null;
    return { qty, unitPrice, problem: listingProblem({ kind: t.kind, id: t.id, qty, price: state.sellPrice, unitPrice }) };
  }

  function paintFee() {
    const f = root.querySelector('[data-role="fee"]');
    if (!f) return;
    f.innerHTML = '';
    const it = sellable(game, state.mine?.vault).find((x) => x.t.kind + ':' + x.t.id === state.sellPick);
    const problem = it ? sellTerms(it.t).problem : null;
    if (splitPricing() && state.sellQty > 1) {
      f.append(el('span', null, `You receive ${fmt(payoutFor(state.sellUnitPrice))}g per single sale`),
        el('b', null, `or ${fmt(payoutFor(state.sellPrice))}g if the full lot sells together`));
    } else {
      f.append(el('span', null, `Exchange fee ${MARKET.feeBp / 100}%: ${fmt(feeFor(state.sellPrice))}`),
        el('b', null, `You receive ${fmt(payoutFor(state.sellPrice))} gold`));
    }
    if (problem) f.append(el('span', 'bad', marketMessage(problem)));
    const go = root.querySelector('[data-role="list"]');
    if (go) go.disabled = state.busy || !at() || !!problem;
  }

  function paintGoing() {
    const g = root.querySelector('[data-role="going"]');
    if (!g) return;
    const r = state.going;
    if (!r) {
      g.textContent = 'Checking the going rate...';
      return;
    }
    if (r.failed) {
      g.textContent = 'The going rate could not be checked. You can still set a price.';
      return;
    }
    if (!r.total) {
      g.textContent = 'Nobody else is selling this right now. You set the price.';
      return;
    }
    const low = r.listings[0];
    g.innerHTML = '';
    const each = low.qty > 1 ? (low.unitPrice ?? Math.ceil(low.price / low.qty)) : low.price;
    g.append(el('span', null, `${fmt(r.total)} on sale. Lowest listed rate: ${fmt(each)}g each${low.unitPrice == null && low.qty > 1 ? ' in a lot' : ''}.`));
    const match = button('Match rate', 'quiet', () => {
      state.sellUnitPrice = each;
      state.sellPrice = Math.max(1, Math.min(MARKET.maxPrice, each * state.sellQty));
      state.bulkEdited = false;
      paint();
    });
    g.appendChild(match);
  }

  async function goingRate(t) {
    const epoch = connectionEpoch;
    const r = await request('market_search', { q: t.name, category: t.category, sort: 'unit', page: 0 });
    if (!alive || epoch !== connectionEpoch || state.sellPick !== t.kind + ':' + t.id) return;
    const same = r.ok ? r.listings.filter((l) => l.itemId === t.id && l.kind === t.kind && !l.mine) : [];
    state.going = r.ok ? { total: same.length, listings: same } : { failed: true, total: 0, listings: [] };
    paintGoing();
  }

  async function listIt(t) {
    if (state.busy) return;
    const { qty, unitPrice, problem } = sellTerms(t);
    if (problem) { fail({ code: problem }); return; }
    const terms = cryptoUi.listingTerms();
    if (terms.problem) { fail({ code: terms.problem }); return; }
    state.busy = true;
    paintFee();
    const r = await request('market_list', { kind: t.kind, itemId: t.id, qty, price: state.sellPrice, unitPrice, ...(terms.crypto ? { crypto: terms.crypto } : {}) });
    state.busy = false;
    // The item is already on World 1's Exchange: take it from the local bag even if the panel closed meanwhile.
    if (r.ok) {
      game.marketTake(r.kind, r.itemId, r.qty);
      game.progress?.act?.('market-list', 1, r.itemId);
    }
    if (!alive) return;
    if (!r.ok) {
      fail(r);
      if (r.code === 'market_unknown') {
        state.sellPick = null;
        state.tab = 'mine';
        await loadMine();
        return;
      }
      paint();
      return;
    }
    say(`Listed ${t.name}${r.qty > 1 ? ' x' + r.qty : ''} for ${fmt(r.price)} gold${r.cryptoUsdCents ? ' or $' + (r.cryptoUsdCents / 100).toFixed(2) + ' in crypto' : ''}.`);
    if (cryptoUi.enabled()) state.crypto.usd = '';
    state.sellPick = null;
    state.results = null;
    await loadMine();
  }

  /* ------------------------------ my listings ------------------------------ */

  function paintMine() {
    const rows = state.mine?.listings || [];
    const wrap = el('div', 'ex-mine');
    wrap.appendChild(collectBar());
    const others = otherCharacters();
    if (!rows.length) {
      const empty = el('div', 'ex-empty');
      empty.append(el('b', null, 'No listings yet.'), el('p', null, `List up to ${MARKET.maxActive} things at once from the Sell tab.`));
      wrap.appendChild(empty);
    }
    if (others) wrap.appendChild(others);
    const now = Date.now();
    for (const l of rows) {
      const t = tradeInfo(l.kind, l.itemId);
      const expired = l.status === 'active' && l.expiresAt <= now;
      const row = el('div', 'ex-mine-row ' + (expired ? 'expired' : l.status));
      const pic = el('div', 'ex-pic sm');
      if (t) pic.appendChild(renderThumb(thumbSpec(t), 48));
      const info = el('div', 'ex-info');
      const status = l.status === 'sold'
        ? (l.settled ? `Sold to ${l.buyer || 'a hunter'}` : `Sold to ${l.buyer || 'a hunter'} · ${fmt(l.price - l.fee)}g to collect`)
        : l.status === 'cancelled' ? 'Cancelled'
          : l.status !== 'active' || expired ? 'Expired · collect to get it back' : timeLeft(l.expiresAt - now);
      const pricing = l.unitPrice != null && l.status === 'active' && l.qty > 1
        ? `${fmt(l.unitPrice)}g each · ${fmt(l.price)}g for the rest`
        : `${fmt(l.price)}g`;
      const name = el('b', null, `${l.name}${l.qty > 1 ? ' x' + l.qty : ''}`);
      name.title = l.name;
      info.append(name, el('small', null, `${pricing} · ${status}`));
      if (l.pendingPayout > 0) info.append(el('small', 'ex-ready', `${fmt(l.pendingPayout)}g from sales ready to collect`));
      const cn = cryptoUi.listingNote(l);
      if (cn) info.append(el('small', 'ex-cnote', cn));
      row.append(pic, info);
      if (l.status === 'active' && !expired) {
        const c = button('Cancel', 'quiet', () => cancel(l, c));
        c.disabled = state.busy || !!l.reserved;
        if (l.reserved) c.title = marketMessage('market_reserved');
        row.appendChild(c);
      }
      wrap.appendChild(row);
    }
    const cm = cryptoUi.mineSection();
    if (cm) wrap.appendChild(cm);
    root.appendChild(wrap);
  }

  /**
   * Listings belong to the character that made them. Lots another character of this account listed (open, expired
   * or sold) are named here, so the hunter knows to switch to that character to collect them.
   */
  function otherCharacters() {
    const list = (state.mine?.others || []).filter((o) => o && (o.open || o.expired || o.due));
    if (!list.length) return null;
    const box = el('div', 'ex-others');
    box.appendChild(el('b', null, 'Your other characters'));
    for (const o of list) {
      const bits = [
        o.open ? `${o.open} listed` : '',
        o.expired ? `${o.expired} expired to take back` : '',
        o.due ? `${fmt(o.due)}g from sales to collect` : '',
      ].filter(Boolean).join(' · ');
      const row = el('div', 'ex-other');
      row.append(el('span', 'ex-other-name', o.name), el('small', null, bits));
      box.appendChild(row);
    }
    box.appendChild(el('p', null, 'Listings stay with the character that made them. Switch to that character and open My listings to collect.'));
    return box;
  }

  /** Gold from sales and expired lots, collected in one press. Only shown when there is something to collect. */
  function collectBar() {
    const due = state.mine?.due || 0;
    const expired = state.mine?.expired || 0;
    const bar = el('div', 'ex-collect' + (due || expired ? ' on' : ''));
    if (!due && !expired) {
      bar.appendChild(el('small', null, 'Gold from sales (less the 5% fee) and expired listings wait here to collect.'));
      return bar;
    }
    const what = el('div', 'ex-collect-what');
    what.append(el('span', 'ex-coin', fmt(due)), el('small', null,
      [due ? 'gold from sales, after the fee' : '', expired ? `${expired} expired listing${expired > 1 ? 's' : ''} to take back` : ''].filter(Boolean).join(' · ')));
    const go = button(due ? `Collect ${fmt(due)}g` : 'Collect', 'ex-go', () => collect(go));
    go.disabled = state.busy || !at();
    if (!at()) go.title = marketMessage('market_far');
    bar.append(what, go);
    return bar;
  }

  async function cancel(l, b) {
    if (state.busy) return;
    if (!at()) {
      say(marketMessage('market_far'), true);
      return;
    }
    state.busy = true;
    b.disabled = true;
    const r = await request('market_cancel', { listingId: l.id });
    state.busy = false;
    if (r.ok) game.marketGive(r.kind, r.itemId, r.qty);
    if (!alive) return;
    if (!r.ok) fail(r);
    else say(`${l.name} is back in your bag.`);
    await loadMine();
  }

  async function collect(b) {
    if (state.busy) return;
    if (!at()) {
      say(marketMessage('market_far'), true);
      return;
    }
    const due = state.mine?.due || 0;
    const expired = state.mine?.expired || 0;
    state.busy = true;
    b.disabled = true;
    const r = await request('market_collect');
    state.busy = false;
    if (r.ok) {
      if (r.gold) game.marketGold(r.gold);
      for (const it of r.items || []) game.marketGive(it.kind, it.id, it.qty);
      if (r.gold || r.items?.length) game.audio?.coin?.();
    }
    if (!alive) return;
    if (!r.ok) fail(r);
    else if (!r.gold && !r.items?.length && (due || expired)) fail({ code: 'market_collect_full' });
    else say(r.gold || r.items?.length ? `Collected ${fmt(r.gold)} gold${r.items?.length ? ` and ${r.items.length} returned listing${r.items.length > 1 ? 's' : ''}` : ''}.` : 'Nothing to collect.');
    await loadMine();
  }

  /* ------------------------------ confirm ------------------------------ */

  function ask(title, text, verb, run) {
    asking?.remove();
    const back = el('div', 'ex-ask-back');
    const close = () => {
      back.remove();
      if (asking === back) asking = null;
    };
    const card = el('div', 'ex-ask');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', title);
    card.append(el('b', null, title), el('p', null, text));
    const row = el('div', 'ex-ask-row');
    const yes = button(verb, '', () => {
      close();
      run();
    });
    row.append(button('Cancel', 'quiet', close), yes);
    card.appendChild(row);
    back.appendChild(card);
    back.onclick = (e) => {
      if (e.target === back) close();
    };
    back.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
    };
    asking = back;
    root.appendChild(back);
    yes.focus();
  }

  // A socket being open is not enough: wait for the authenticated welcome.
  // On reconnect, only re-read the vault and listings. Never replay a trade.
  function syncConnection() {
    if (!alive) return false;
    const client = game.mmo;
    const now = mode();
    const socket = now === 'ready' ? client.ws : null;
    const identity = now === 'ready' ? client.you?.id : null;
    if (now === lastMode && client === lastClient && socket === lastSocket && identity === lastIdentity) return false;
    [lastMode, lastClient, lastSocket, lastIdentity] = [now, client, socket, identity];
    connectionEpoch++;
    seq++;
    clearTimeout(searchTimer);
    state.mine = state.results = state.going = null;
    state.loading = false;
    state.note = '';
    state.sellPick = null;
    // A confirm built from the old connection's listings must not run on the new one.
    asking?.remove();
    asking = null;
    paint();
    if (now === 'ready') {
      void loadMine();
      if (state.tab === 'browse') void search();
    }
    return true;
  }

  const refresh = () => {
    if (!alive || syncConnection()) return;
    void loadMine();
    if (state.tab === 'browse') void search();
  };
  game.exchangeConnectionChanged = syncConnection;
  game.exchangeRefresh = refresh;
  syncConnection();
  return () => {
    alive = false;
    cryptoUi.closePay();
    clearTimeout(searchTimer);
    if (game.exchangeConnectionChanged === syncConnection) game.exchangeConnectionChanged = null;
    if (game.exchangeRefresh === refresh) game.exchangeRefresh = null;
  };
}

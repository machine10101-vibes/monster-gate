import { MARKET, CATEGORIES, FAMILIES, SORTS, feeFor, payoutFor, subsFor, tradeable, marketMessage, listingProblem, TRADEABLE } from '../data/market.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { isWorldOnline } from '../net/worldPlay.js';
import { createCryptoUi } from './exchangeCrypto.js';

/**
 * The Gilantre Exchange panel. Four tabs:
 *   Browse   search box, category chips, type, monster and level filters, price range, sort, pages
 *   Sell     what both this hunter and World 1 hold, quantity, price with the going rate and fee
 *   Listings open, sold and expired listings with cancel
 *   Collect  gold from sales (less the fee) and expired lots, in one press
 *
 * Every trade asks the World 1 server; the local save follows the server's answer.
 */

const TABS = [
  ['browse', 'Browse'],
  ['sell', 'Sell'],
  ['mine', 'My listings'],
  ['collect', 'Collect'],
];

const fmt = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
const thumbSpec = (t) => (t.kind === 'gear' ? { kind: t.category === 'weapon' ? 'weapon' : 'armor', id: t.id } : { kind: t.kind, id: t.id });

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
  for (const t of TRADEABLE) {
    let local = 0;
    let server = 0;
    if (t.kind === 'good') {
      local = pr.good(t.id);
      server = vault?.goods?.[t.id] || 0;
    } else if (t.kind === 'material') {
      local = pr.count(t.id);
      server = vault?.materials?.[t.id] || 0;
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
    filters: { q: '', category: 'all', sub: '', family: '', minLevel: 0, maxLevel: 0, minPrice: 0, maxPrice: 0, sort: 'price' },
    page: 0,
    results: null,
    loading: false,
    mine: null,
    sellPick: null,
    sellQty: 1,
    sellPrice: 0,
    sellUnitPrice: 0,
    going: null,
    busy: false,
    note: '',
  };
  let alive = true;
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

    const tabs = el('div', 'ex-tabs');
    for (const [id, label] of TABS) {
      const t = el('button', 'mg-tab' + (state.tab === id ? ' on' : ''), label);
      t.type = 'button';
      const badge = id === 'collect' ? (state.mine?.due || 0) + (state.mine?.expired || 0) : id === 'mine' ? (state.mine?.listings?.filter((l) => l.status === 'active').length || 0) : 0;
      if (badge) t.appendChild(el('i', 'ex-badge', id === 'collect' && state.mine?.due ? fmt(state.mine.due) + 'g' : String(badge)));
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
    root.appendChild(note);
    paintNote();

    if (state.tab === 'browse') paintBrowse();
    else if (state.tab === 'sell') paintSell();
    else if (state.tab === 'mine') paintMine();
    else paintCollect();
    cryptoUi.reattach();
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
    if (f.category !== 'good') {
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
    if (f.category === 'weapon' || f.category === 'armor' || f.category === 'all') {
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
      state.filters = { q: '', category: 'all', sub: '', family: '', minLevel: 0, maxLevel: 0, minPrice: 0, maxPrice: 0, sort: 'price' };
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
    prev.disabled = !r || state.page === 0;
    next.disabled = !r || (state.page + 1) * r.pageSize >= r.total;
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
    for (const l of r.listings) {
      const t = tradeable(l.kind, l.itemId);
      const card = el('div', 'ex-card' + (l.mine ? ' mine' : ''));
      const pic = el('div', 'ex-pic');
      if (t) pic.appendChild(renderThumb(thumbSpec(t), 64));
      if (l.qty > 1) pic.appendChild(el('i', 'ex-qty', 'x' + fmt(l.qty)));
      const info = el('div', 'ex-info');
      info.append(el('b', null, l.name), el('small', null, t ? [t.subLabel, t.familyLabel, t.kind === 'gear' && t.level > 1 ? 'Lv ' + t.level : ''].filter(Boolean).join(' · ') : ''));
      const meta = el('div', 'ex-meta');
      meta.append(el('span', 'ex-seller', l.mine ? 'Your listing' : l.seller), el('span', null, timeLeft(l.expiresAt - now)));
      info.appendChild(meta);
      const buy = el('div', 'ex-buy');
      const partial = splitPricing() && l.unitPrice != null && l.qty > 1;
      const buyButton = (label, purchase, price) => {
        const b = button(label, purchase === 'one' ? 'quiet' : '', () => confirmBuy(l, t, purchase));
        b.disabled = l.mine || state.busy || price > gold || held;
        if (!l.mine && price > gold) b.title = 'Not enough World 1 gold';
        if (held) b.title = marketMessage('market_reserved');
        return b;
      };
      const held = l.reserved && !l.mine;
      if (partial && !l.mine) {
        buy.append(buyButton(`Buy 1 · ${fmt(l.unitPrice)}g`, 'one', l.unitPrice),
          buyButton(`Buy all ${fmt(l.qty)} · ${fmt(l.price)}g`, 'lot', l.price));
      } else {
        buy.append(el('span', 'ex-price', fmt(l.price)), el('small', null, l.qty > 1 ? 'gold for the lot' : 'gold'),
          buyButton(l.mine ? 'Yours' : l.qty > 1 ? 'Buy lot' : 'Buy', 'lot', l.price));
      }
      const cr = cryptoUi.cardBits(l, t);
      if (cr) {
        card.classList.add('crypto');
        buy.appendChild(cr);
      }
      card.append(pic, info, buy);
      grid.appendChild(card);
    }
    list.appendChild(grid);
    flushThumbs(60);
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
      const quote = splitPricing() ? { purchase, expectedQty: qty, expectedPrice: price } : {};
      const r = await request('market_buy', { listingId: l.id, ...quote });
      state.busy = false;
      if (!alive) return;
      if (!r.ok) {
        fail(r);
        search();
        return;
      }
      game.marketGold(-r.price);
      game.marketGive(r.kind, r.itemId, r.qty);
      game.progress?.act?.('market-buy', 1, r.itemId);
      say(`Bought ${t?.name || r.itemId}${r.qty > 1 ? ' x' + r.qty : ''} for ${fmt(r.price)} gold.`);
      game.audio?.coin?.();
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
        paint();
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
            state.sellQty = Math.max(1, Math.min(maxQty, Math.floor(Number(v) || 1)));
            if (old > 0) state.sellPrice = Math.min(MARKET.maxPrice, Math.max(1, Math.round((state.sellPrice / old) * state.sellQty)));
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
          unit.oninput = () => { state.sellUnitPrice = Number(unit.value); paintFee(); };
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
        pn.onkeydown = (e) => e.stopPropagation();
        pn.oninput = () => {
          state.sellPrice = Math.max(1, Math.min(MARKET.maxPrice, Math.floor(Number(pn.value) || 1)));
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

  function paintFee() {
    const f = root.querySelector('[data-role="fee"]');
    if (!f) return;
    f.innerHTML = '';
    if (splitPricing() && state.sellQty > 1) {
      f.append(el('span', null, `You receive ${fmt(payoutFor(state.sellUnitPrice))}g per single sale`),
        el('b', null, `or ${fmt(payoutFor(state.sellPrice))}g if the full lot sells together`));
      if (!Number.isInteger(state.sellUnitPrice) || state.sellUnitPrice < 1 || state.sellUnitPrice > MARKET.maxPrice
        || state.sellPrice > state.sellUnitPrice * state.sellQty) f.append(el('span', 'bad', marketMessage('market_unit_price')));
    } else {
      f.append(el('span', null, `Exchange fee ${MARKET.feeBp / 100}%: ${fmt(feeFor(state.sellPrice))}`),
        el('b', null, `You receive ${fmt(payoutFor(state.sellPrice))} gold`));
    }
  }

  function paintGoing() {
    const g = root.querySelector('[data-role="going"]');
    if (!g) return;
    const r = state.going;
    if (!r) {
      g.textContent = 'Checking the going rate...';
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
      paint();
    });
    g.appendChild(match);
  }

  async function goingRate(t) {
    const epoch = connectionEpoch;
    const r = await request('market_search', { q: t.name, category: t.category, sort: 'unit', page: 0 });
    if (!alive || epoch !== connectionEpoch || state.sellPick !== t.kind + ':' + t.id) return;
    state.going = r.ok ? { total: r.listings.filter((l) => l.itemId === t.id).length, listings: r.listings.filter((l) => l.itemId === t.id) } : { total: 0, listings: [] };
    paintGoing();
  }

  async function listIt(t) {
    if (state.busy) return;
    const qty = t.stack ? state.sellQty : 1;
    const unitPrice = splitPricing() && qty > 1 ? state.sellUnitPrice : null;
    const problem = listingProblem({ kind: t.kind, id: t.id, qty, price: state.sellPrice, unitPrice });
    if (problem) { fail({ code: problem }); return; }
    const terms = cryptoUi.listingTerms();
    if (terms.problem) { fail({ code: terms.problem }); return; }
    state.busy = true;
    const r = await request('market_list', { kind: t.kind, itemId: t.id, qty, price: state.sellPrice, unitPrice, ...(terms.crypto ? { crypto: terms.crypto } : {}) });
    state.busy = false;
    if (!alive) return;
    if (!r.ok) {
      fail(r);
      paint();
      return;
    }
    game.marketTake(r.kind, r.itemId, r.qty);
    game.progress?.act?.('market-list', 1, r.itemId);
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
    if (!rows.length && !cryptoUi.enabled()) {
      const empty = el('div', 'ex-empty');
      empty.append(el('b', null, 'No listings yet.'), el('p', null, `List up to ${MARKET.maxActive} things at once from the Sell tab.`));
      wrap.appendChild(empty);
    }
    const now = Date.now();
    for (const l of rows) {
      const t = tradeable(l.kind, l.itemId);
      const row = el('div', 'ex-mine-row ' + l.status);
      const pic = el('div', 'ex-pic sm');
      if (t) pic.appendChild(renderThumb(thumbSpec(t), 48));
      const info = el('div', 'ex-info');
      const status = l.status === 'sold' ? `Sold to ${l.buyer || 'a hunter'}. Collect ${fmt(l.price - l.fee)} gold.` : l.expiresAt <= now ? 'Expired. Collect to get it back.' : timeLeft(l.expiresAt - now);
      const pricing = l.unitPrice != null && l.status === 'active' && l.qty > 1
        ? `${fmt(l.unitPrice)}g each · ${fmt(l.price)}g for the rest`
        : `${fmt(l.price)} gold`;
      info.append(el('b', null, `${l.name}${l.qty > 1 ? ' x' + l.qty : ''}`), el('small', null, `${pricing} · ${status}`));
      if (l.pendingPayout > 0) info.append(el('small', null, `${fmt(l.pendingPayout)}g from sales ready to collect`));
      const cn = cryptoUi.listingNote(l);
      if (cn) info.append(el('small', 'ex-cnote', cn));
      row.append(pic, info);
      if (l.status === 'active' && l.expiresAt > now) {
        const c = button('Cancel', 'quiet', async () => {
          if (!at()) {
            say(marketMessage('market_far'), true);
            return;
          }
          state.busy = true;
          const r = await request('market_cancel', { listingId: l.id });
          state.busy = false;
          if (!alive) return;
          if (!r.ok) {
            fail(r);
            return;
          }
          game.marketGive(r.kind, r.itemId, r.qty);
          say(`${l.name} is back in your bag.`);
          await loadMine();
        });
        c.disabled = state.busy;
        row.appendChild(c);
      }
      wrap.appendChild(row);
    }
    if (!rows.length && cryptoUi.enabled()) wrap.appendChild(el('p', 'ex-help', `No listings yet. List up to ${MARKET.maxActive} things at once from the Sell tab.`));
    const cm = cryptoUi.mineSection();
    if (cm) wrap.appendChild(cm);
    root.appendChild(wrap);
  }

  /* ------------------------------ collect ------------------------------ */

  function paintCollect() {
    const due = state.mine?.due || 0;
    const expired = state.mine?.expired || 0;
    const wrap = el('div', 'ex-collect');
    const chest = el('div', 'ex-chest');
    chest.append(el('span', 'ex-coin big', fmt(due)), el('small', null, 'gold from sales, after the fee'));
    wrap.appendChild(chest);
    wrap.appendChild(el('p', 'ex-help', expired ? `${expired} expired listing${expired > 1 ? 's' : ''} will come back to your bag.` : 'Expired listings come back here too.'));
    const go = button(due || expired ? 'Collect everything' : 'Nothing to collect', 'ex-go', async () => {
      if (!at()) {
        say(marketMessage('market_far'), true);
        return;
      }
      state.busy = true;
      const r = await request('market_collect');
      state.busy = false;
      if (!alive) return;
      if (!r.ok) {
        fail(r);
        return;
      }
      if (r.gold) game.marketGold(r.gold);
      for (const it of r.items || []) game.marketGive(it.kind, it.id, it.qty);
      if (!r.gold && !r.items?.length && (due || expired)) fail({ code: 'market_collect_full' });
      else say(r.gold || r.items?.length ? `Collected ${fmt(r.gold)} gold${r.items?.length ? ` and ${r.items.length} returned listing${r.items.length > 1 ? 's' : ''}` : ''}.` : 'Nothing to collect.');
      game.audio?.coin?.();
      await loadMine();
    });
    go.disabled = state.busy || (!due && !expired);
    wrap.appendChild(go);
    if (!at()) wrap.appendChild(el('p', 'ex-help', marketMessage('market_far')));
    root.appendChild(wrap);
  }

  /* ------------------------------ confirm ------------------------------ */

  function ask(title, text, verb, run) {
    root.querySelector('.ex-ask-back')?.remove();
    const back = el('div', 'ex-ask-back');
    const card = el('div', 'ex-ask');
    card.append(el('b', null, title), el('p', null, text));
    const row = el('div', 'ex-ask-row');
    row.append(button('Cancel', 'quiet', () => back.remove()), button(verb, '', () => {
      back.remove();
      run();
    }));
    card.appendChild(row);
    back.appendChild(card);
    back.onclick = (e) => {
      if (e.target === back) back.remove();
    };
    root.appendChild(back);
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

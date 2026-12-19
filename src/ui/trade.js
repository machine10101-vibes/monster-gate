import { TRADE, cleanOffer, offerText } from '../data/trade.js';
import { tradeable } from '../data/market.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { sellable } from './exchange.js';

/**
 * The trade window: "Your Offer" on the left, the other hunter's on the right, a notice box and Accept / Decline
 * between them. Gold sits under each offer. Below is a picker of what this hunter can offer (what both their own
 * bag and World 1's record hold). Changing the offer clears both acceptances; both accepting leads to a confirm
 * screen that lists exactly what changes hands. Closing the window declines.
 */

const SLOTS = TRADE.maxRows;
const fmt = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
const thumbSpec = (t) => (t.kind === 'gear' ? { kind: t.category === 'weapon' ? 'weapon' : 'armor', id: t.id } : t.kind === 'stock' ? { kind: 'held', id: t.id } : { kind: t.kind, id: t.id });

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function mountTrade(body, game) {
  let qtyMode = 1;
  let goldDraft = null;
  let alive = true;

  const state = () => game.tradeState;

  const slotGrid = (offer, mine) => {
    const grid = el('div', 'tw-grid');
    for (let i = 0; i < SLOTS; i++) {
      const it = offer.items[i];
      const cell = el('div', `tw-slot${it ? ' filled' : ''}`);
      if (it) {
        const t = tradeable(it.kind, it.id);
        cell.title = `${t?.name || it.id}${it.qty > 1 ? ` x${it.qty}` : ''}${mine ? '\nClick to take it back' : ''}`;
        if (t) cell.appendChild(renderThumb(thumbSpec(t), 64));
        if (it.qty > 1) cell.appendChild(el('b', 'tw-qty', it.qty >= 1e6 ? `${Math.floor(it.qty / 1e6)}M` : it.qty >= 1e4 ? `${Math.floor(it.qty / 1e3)}K` : String(it.qty)));
        if (mine) {
          cell.classList.add('mine');
          cell.onclick = () => change((o) => { o.items = o.items.filter((x) => !(x.kind === it.kind && x.id === it.id)); });
        }
      }
      grid.appendChild(cell);
    }
    return grid;
  };

  /** Sends a changed offer to the world; the answer redraws the window. */
  const change = (fn) => {
    const st = state();
    if (!st || st.stage !== 1) return;
    const next = { gold: st.mine.gold, items: st.mine.items.map((x) => ({ ...x })) };
    fn(next);
    const offer = cleanOffer(next);
    goldDraft = null;
    game.mmo?.tradeOffer(st.id, offer, game.freeSlots());
  };

  const paintOffer = (st) => {
    const left = el('section', 'tw-side');
    left.appendChild(el('h4', null, 'Your Offer'));
    left.appendChild(slotGrid(st.mine, true));
    const gold = el('label', 'tw-gold');
    gold.appendChild(el('span', 'tw-coin'));
    const input = el('input');
    input.type = 'number';
    input.min = '0';
    input.max = String(Math.min(TRADE.maxGold, st.vault?.gold ?? TRADE.maxGold));
    input.value = String(goldDraft ?? st.mine.gold);
    input.setAttribute('aria-label', 'Gold to offer');
    input.onchange = () => {
      const v = Math.max(0, Math.min(Number(input.max) || 0, Math.floor(Number(input.value) || 0)));
      change((o) => { o.gold = v; });
    };
    gold.append(el('small', null, 'Gold'), input);
    left.appendChild(gold);

    const right = el('section', 'tw-side');
    right.appendChild(el('h4', null, `${st.partner.name}'s Offer`));
    right.appendChild(slotGrid(st.theirs, false));
    const rg = el('div', 'tw-gold ro');
    rg.append(el('span', 'tw-coin'), el('small', null, 'Gold'), el('b', null, fmt(st.theirs.gold)));
    right.appendChild(rg);
    return [left, right];
  };

  const paintConfirm = (st) => {
    const box = el('section', 'tw-confirm');
    box.appendChild(el('h4', null, 'Are you sure you want to make this trade?'));
    const give = el('div', 'tw-sum');
    give.append(el('small', null, 'You will give'), el('p', null, offerText(st.mine)));
    const get = el('div', 'tw-sum');
    get.append(el('small', null, `You will receive from ${st.partner.name}`), el('p', null, offerText(st.theirs)));
    box.append(give, get);
    return box;
  };

  const paintPicker = (st) => {
    const wrap = el('section', 'tw-picker');
    const head = el('div', 'tw-picker-head');
    head.appendChild(el('b', null, 'Your items'));
    const qty = el('div', 'tw-qtys');
    for (const [label, v] of [['1', 1], ['5', 5], ['10', 10], ['All', Infinity]]) {
      const b = el('button', `tw-q${qtyMode === v ? ' on' : ''}`, label);
      b.type = 'button';
      b.onclick = () => { qtyMode = v; paint(); };
      qty.appendChild(b);
    }
    head.appendChild(qty);
    wrap.appendChild(head);
    const grid = el('div', 'tw-items');
    const inOffer = new Map(st.mine.items.map((x) => [`${x.kind}:${x.id}`, x.qty]));
    const rows = sellable(game, st.vault).filter((r) => r.max > 0);
    if (!st.vault) grid.appendChild(el('p', 'tw-hint', 'Checking what World 1 holds for you...'));
    else if (!rows.length) grid.appendChild(el('p', 'tw-hint', 'Nothing to offer. Only items World 1 holds for you can be traded.'));
    for (const r of rows) {
      const used = inOffer.get(`${r.t.kind}:${r.t.id}`) || 0;
      const left = r.max - used;
      const cell = el('button', `tw-item${left <= 0 ? ' spent' : ''}`);
      cell.type = 'button';
      cell.title = `${r.t.name}${r.t.stack ? ` (${left} left to offer)` : ''}`;
      cell.appendChild(renderThumb(thumbSpec(r.t), 64));
      cell.appendChild(el('b', 'tw-qty', r.t.stack ? String(left) : ''));
      cell.disabled = left <= 0 || st.mine.items.length >= SLOTS && used === 0;
      cell.onclick = () => change((o) => {
        const add = r.t.stack ? Math.min(left, qtyMode === Infinity ? left : qtyMode) : 1;
        const row = o.items.find((x) => x.kind === r.t.kind && x.id === r.t.id);
        if (row) row.qty += add;
        else o.items.push({ kind: r.t.kind, id: r.t.id, qty: add });
      });
      grid.appendChild(cell);
    }
    wrap.appendChild(grid);
    return wrap;
  };

  const paint = () => {
    if (!alive) return;
    const st = state();
    if (!st) return;
    const keepFocus = document.activeElement?.tagName === 'INPUT' && body.contains(document.activeElement);
    void keepFocus;
    body.innerHTML = '';
    const root = el('div', 'tw');
    const stage = el('div', 'tw-stage');
    if (st.stage === 1) {
      const [l, r] = paintOffer(st);
      const mid = el('section', 'tw-mid');
      const notice = el('div', 'tw-notice');
      const free = st.theirs.free;
      notice.textContent = st.note || (st.mine.accepted ? 'Waiting for the other hunter...' : st.theirs.accepted ? `${st.partner.name} has accepted.` : `${st.partner.name} has ${free} free inventory slots.`);
      mid.appendChild(notice);
      stage.append(l, mid, r);
      mid.append(...actions(st));
    } else {
      const mid = el('section', 'tw-mid wide');
      mid.appendChild(paintConfirm(st));
      const notice = el('div', 'tw-notice');
      notice.textContent = st.mine.accepted ? 'Waiting for the other hunter...' : st.theirs.accepted ? `${st.partner.name} has accepted.` : 'Check the offers carefully.';
      mid.append(notice, ...actions(st));
      stage.append(mid);
    }
    root.appendChild(stage);
    if (st.stage === 1) root.appendChild(paintPicker(st));
    root.appendChild(el('p', 'tw-foot', 'Both hunters accept twice. Changing an offer starts over. Walking away or closing this window cancels.'));
    body.appendChild(root);
    flushThumbs(200);
  };

  function actions(st) {
    const accept = el('button', `tw-btn ok${st.mine.accepted ? ' waiting' : ''}`, st.mine.accepted ? 'Accepted' : 'Accept');
    accept.type = 'button';
    accept.disabled = !!st.mine.accepted;
    accept.onclick = () => { st.note = ''; game.mmo?.tradeAccept(st.id, st.stage); };
    const decline = el('button', 'tw-btn no', 'Decline');
    decline.type = 'button';
    decline.onclick = () => game.hud.closePanel();
    return [accept, decline];
  }

  game.tradeView = paint;
  paint();
  return () => {
    alive = false;
    if (game.tradeView === paint) game.tradeView = null;
    const st = game.tradeState;
    // Closing the window while a trade is live declines it.
    if (st && !st.finished) {
      game.mmo?.cancelTrade(st.id);
      game.tradeState = null;
    }
  };
}

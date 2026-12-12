import { CRYPTO, CRYPTO_COINS, coinById, cryptoOfferProblem, parseUsd, splitAtomic, usdLabel } from '../data/cryptoMarket.js';
import { marketMessage } from '../data/market.js';

/**
 * Crypto on the Gilantre Exchange (the panel itself is src/ui/exchange.js):
 *   Sell      "Also accept crypto": one US dollar price, the coins taken, a payout wallet for each
 *   Browse    a dollar price and coin dots on the card, and "Pay in crypto": coin, live quote, wallet, done
 *   Listings  payout wallets, crypto sales with explorer links, and the hunter's own open crypto purchases
 *
 * The buyer's wallet pays the seller (95%) and the Monster Gate treasury (5%) directly. World 1 reads both
 * payments on-chain and only then hands the item over (server/market.js).
 */

const PREFS_KEY = 'mg.exchange.crypto';
const short = (a) => (a && a.length > 16 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a || '');
const trimAmount = (s) => String(s || '').replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
const coinsOf = (ids) => CRYPTO_COINS.filter((c) => (ids || []).includes(c.id));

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

function coinDot(c) {
  const d = el('i', 'ex-cdot');
  d.style.setProperty('--c', c.color);
  d.title = c.name;
  return d;
}

/** "$12.50 · ●●" — a listing's crypto price as a compact badge. */
export function cryptoBadge(l) {
  const b = el('span', 'ex-cbadge');
  b.append(el('b', null, usdLabel(l.cryptoUsdCents)));
  const dots = el('span', 'ex-cdots');
  for (const c of coinsOf(l.cryptoChains)) dots.appendChild(coinDot(c));
  b.appendChild(dots);
  b.title = `Also for sale for ${usdLabel(l.cryptoUsdCents)} in ${coinsOf(l.cryptoChains).map((c) => c.symbol).join(', ')}`;
  return b;
}

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return { on: p.on === true, usd: '', coins: Array.isArray(p.coins) ? p.coins.filter((c) => coinById(c)) : [] };
  } catch {
    return { on: false, usd: '', coins: [] };
  }
}

function savePrefs(c) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify({ on: c.on, coins: c.coins })); } catch { /* private mode */ }
}

/**
 * The crypto add-on of the Exchange panel. `ctx` = { game, state, root, request, say, fail, paint, loadMine, search,
 * alive }. Everything here is shown only when World 1 says it takes crypto (welcome.market_crypto).
 */
export function createCryptoUi(ctx) {
  const { game, state, request } = ctx;
  const enabled = () => game.mmo?.canCryptoMarket === true;
  state.crypto ||= loadPrefs();
  const drafts = {};
  const editing = new Set();

  /* ------------------------------ payout wallets ------------------------------ */

  async function useWallet(chain, input) {
    try {
      const { connectPayer } = await import('../wallet/exchangePay.js');
      const address = await connectPayer(chain);
      if (address) {
        input.value = address;
        drafts[chain] = address;
      }
    } catch (error) {
      ctx.say(error.message || 'Your wallet could not be connected.', true);
    }
  }

  async function saveWallet(chain, address, after) {
    const r = await request('market_wallets', { chain, address });
    if (!ctx.alive()) return;
    if (!r.ok) {
      ctx.fail(r);
      return;
    }
    if (state.mine) state.mine.wallets = r.wallets;
    editing.delete(chain);
    delete drafts[chain];
    ctx.say(address ? `${coinById(chain).symbol} payouts go to ${short(r.wallets[chain])}.` : `${coinById(chain).symbol} payout wallet removed.`);
    after?.();
  }

  /** One coin's payout wallet: shown, or an editor with "Use my wallet" and "Save". */
  function walletRow(chain, after) {
    const c = coinById(chain);
    const saved = state.mine?.wallets?.[chain] || '';
    const row = el('div', 'ex-wallet');
    const tag = el('span', 'ex-wallet-coin');
    tag.append(coinDot(c), el('b', null, c.symbol));
    row.appendChild(tag);
    if (saved && !editing.has(chain)) {
      const addr = el('code', 'ex-wallet-addr', short(saved));
      addr.title = saved;
      row.append(addr, button('Change', 'quiet', () => {
        editing.add(chain);
        ctx.paint();
      }));
      return row;
    }
    const input = el('input', 'mg-input ex-wallet-in');
    input.type = 'text';
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.placeholder = `Your ${c.symbol} wallet address`;
    input.value = drafts[chain] ?? (chain === 'klv' ? game.wallet?.kleverAddress || '' : saved);
    input.onkeydown = (e) => e.stopPropagation();
    input.oninput = () => { drafts[chain] = input.value.trim(); };
    row.appendChild(input);
    if (chain !== 'dash') row.appendChild(button('Use my wallet', 'quiet', () => useWallet(chain, input)));
    const save = button('Save', '', () => saveWallet(chain, input.value.trim(), after));
    row.appendChild(save);
    if (saved) row.appendChild(button('Keep', 'quiet', () => { editing.delete(chain); ctx.paint(); }));
    return row;
  }

  /* ------------------------------ sell ------------------------------ */

  function sellSection() {
    if (!enabled()) return null;
    const c = state.crypto;
    const box = el('div', 'ex-crypto' + (c.on ? ' on' : ''));
    const head = el('label', 'ex-crypto-head');
    const toggle = el('input');
    toggle.type = 'checkbox';
    toggle.checked = c.on;
    toggle.onchange = () => {
      c.on = toggle.checked;
      savePrefs(c);
      ctx.paint();
    };
    const title = el('span');
    title.append(el('b', null, 'Also accept crypto'), el('small', null, 'Buyers can pay a dollar price in KLV, SOL, CRO or DASH. It goes straight to your wallet.'));
    head.append(toggle, title);
    box.appendChild(head);
    if (!c.on) return box;

    const usdRow = el('label', 'ex-qtyrow');
    const usd = el('input', 'mg-input ex-num ex-price-in');
    usd.type = 'text';
    usd.inputMode = 'decimal';
    usd.placeholder = '12.50';
    usd.value = c.usd;
    usd.onkeydown = (e) => e.stopPropagation();
    usd.oninput = () => {
      c.usd = usd.value;
      paintSplit();
    };
    const dollar = el('span', 'ex-usd');
    dollar.append(el('i', null, '$'), usd);
    usdRow.append(el('span', null, 'Crypto price'), dollar, el('span', 'ex-coin-s', 'USD, for the whole lot'));
    box.appendChild(usdRow);

    const tiles = el('div', 'ex-coins');
    tiles.setAttribute('role', 'group');
    tiles.setAttribute('aria-label', 'Coins you accept');
    for (const coin of CRYPTO_COINS) {
      const on = c.coins.includes(coin.id);
      const t = el('button', 'ex-coin-tile' + (on ? ' on' : ''));
      t.type = 'button';
      t.style.setProperty('--c', coin.color);
      t.setAttribute('aria-pressed', String(on));
      t.append(coinDot(coin), el('b', null, coin.symbol), el('small', null, coin.name));
      if (on && !state.mine?.wallets?.[coin.id]) t.appendChild(el('em', null, 'needs wallet'));
      t.onclick = () => {
        c.coins = on ? c.coins.filter((x) => x !== coin.id) : COIN_ORDER(c.coins.concat(coin.id));
        savePrefs(c);
        ctx.paint();
      };
      tiles.appendChild(t);
    }
    box.appendChild(tiles);
    if (c.coins.length) {
      const wallets = el('div', 'ex-wallets');
      wallets.appendChild(el('small', 'ex-help', 'Payouts go to these wallets. Saved to your account for next time.'));
      for (const chain of c.coins) wallets.appendChild(walletRow(chain, ctx.paint));
      box.appendChild(wallets);
    }
    const split = el('div', 'ex-fee');
    split.dataset.role = 'crypto-split';
    box.appendChild(split);
    queueMicrotask(paintSplit);
    return box;
  }

  function paintSplit() {
    const f = ctx.root.querySelector('[data-role="crypto-split"]');
    if (!f) return;
    f.innerHTML = '';
    const cents = parseUsd(state.crypto.usd);
    if (!Number.isFinite(cents)) {
      f.append(el('span', null, `Set a price from ${usdLabel(CRYPTO.minUsdCents)} to ${usdLabel(CRYPTO.maxUsdCents)}.`));
      return;
    }
    const { fee, seller } = splitAtomic(BigInt(cents), CRYPTO.feeBp);
    f.append(el('span', null, `Exchange fee ${CRYPTO.feeBp / 100}%: ${usdLabel(Number(fee))} in the buyer’s coin`),
      el('b', null, `You receive ${usdLabel(Number(seller))} worth of the coin they pick`));
    const problem = offerProblem();
    if (problem && problem !== 'crypto_wallet') f.append(el('span', 'bad', marketMessage(problem)));
  }

  function offerProblem() {
    const c = state.crypto;
    return cryptoOfferProblem({ usdCents: parseUsd(c.usd), coins: c.coins, wallets: state.mine?.wallets || {} });
  }

  /** The crypto terms to send with market_list, or { problem }. */
  function listingTerms() {
    const c = state.crypto;
    if (!enabled() || !c?.on) return { crypto: null };
    const problem = offerProblem();
    if (problem) return { problem };
    return { crypto: { usdCents: parseUsd(c.usd), chains: c.coins.slice() } };
  }

  /* ------------------------------ browse ------------------------------ */

  /** The crypto part of a browse card: badge and "Pay in crypto". */
  function cardBits(l, t) {
    if (!enabled() || !l.cryptoUsdCents || !l.cryptoChains?.length) return null;
    const wrap = el('div', 'ex-cbuy');
    wrap.appendChild(cryptoBadge(l));
    if (!l.mine) {
      const b = button(l.reserved ? 'Being paid for' : 'Pay in crypto', 'quiet ex-cpay', () => openPay(l, t));
      b.disabled = l.reserved;
      if (l.reserved) b.title = marketMessage('crypto_reserved');
      wrap.appendChild(b);
    }
    return wrap;
  }

  /* ------------------------------ pay dialog ------------------------------ */

  let pay = null;
  let walletsOpen = null;

  function closePay(drop = true) {
    if (!pay) return;
    const p = pay;
    pay = null;
    clearInterval(p.tick);
    clearTimeout(p.poll);
    p.back.remove();
    // An unpaid quote frees the listing at once instead of holding it for 15 minutes.
    if (drop && p.order?.status === 'pending' && !p.sent && !p.order.sellerTx && !p.order.feeTx) {
      void request('market_crypto_drop', { orderId: p.order.orderId }).then(() => ctx.search?.());
    }
  }

  function openPay(listing, t, order = null) {
    if (pay) closePay();
    if (!order && !ctx.at()) {
      ctx.say(marketMessage('market_far'), true);
      return;
    }
    const back = el('div', 'ex-ask-back ex-pay-back');
    back.onclick = (e) => {
      if (e.target === back && !pay?.busy) closePay();
    };
    const card = el('div', 'ex-pay');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    back.appendChild(card);
    ctx.root.appendChild(back);
    pay = { listing, t, order, back, card, step: order ? (order.sellerTx || order.feeTx || order.chain === 'dash' ? 'paying' : 'quote') : 'pick', busy: false, error: '', check: null };
    renderPay();
    if (pay.step === 'paying') schedulePoll(0);
    if (pay.step !== 'pick') startTick();
  }

  function setError(text) {
    if (!pay) return;
    pay.busy = false;
    pay.error = text;
    renderPay();
  }

  function itemTitle() {
    const o = pay.order;
    const l = pay.listing;
    const name = o?.name || l?.name || pay.t?.name || 'this listing';
    const qty = o?.qty ?? l?.qty ?? 1;
    return `${name}${qty > 1 ? ' x' + qty : ''}`;
  }

  function renderPay() {
    if (!pay) return;
    const { card } = pay;
    card.innerHTML = '';
    const head = el('div', 'ex-pay-head');
    const usd = pay.order?.usdCents ?? pay.listing?.cryptoUsdCents;
    head.append(el('b', null, `Pay for ${itemTitle()}`), el('small', null, `${usdLabel(usd)} from ${pay.order?.seller || pay.listing?.seller || 'a hunter'}`));
    const x = button('×', 'quiet ex-pay-x', () => closePay());
    x.setAttribute('aria-label', 'Close');
    x.disabled = pay.busy;
    head.appendChild(x);
    card.appendChild(head);
    if (pay.error) {
      const e = el('p', 'ex-help bad ex-pay-err', pay.error);
      e.setAttribute('role', 'alert');
      card.appendChild(e);
    }
    if (pay.step === 'pick') renderPick();
    else if (pay.step === 'quote') renderQuote();
    else if (pay.step === 'paying') renderPaying();
    else renderDone();
  }

  function renderPick() {
    const { card, listing } = pay;
    card.appendChild(el('p', 'ex-help', 'Pick a coin. You get a live quote held for 15 minutes, then approve it in your wallet.'));
    const grid = el('div', 'ex-pay-coins');
    for (const c of coinsOf(listing.cryptoChains)) {
      const tile = el('button', 'ex-coin-tile big');
      tile.type = 'button';
      tile.style.setProperty('--c', c.color);
      tile.append(coinDot(c), el('b', null, c.symbol), el('small', null, c.id === 'dash' ? 'DashPay: scan or tap' : c.wallet));
      tile.disabled = pay.busy;
      if (pay.busy && pay.chain === c.id) tile.classList.add('wait');
      tile.onclick = () => quote(c.id);
      grid.appendChild(tile);
    }
    card.appendChild(grid);
    card.appendChild(el('p', 'ex-help', `95% goes straight to the seller and ${CRYPTO.feeBp / 100}% to the Exchange. You get the item as soon as both payments confirm on-chain.`));
  }

  async function quote(chain) {
    if (!pay || pay.busy) return;
    pay.busy = true;
    pay.chain = chain;
    pay.error = '';
    renderPay();
    let payerAddress = '';
    if (chain !== 'dash') {
      try {
        const { connectPayer } = await import('../wallet/exchangePay.js');
        payerAddress = await connectPayer(chain);
      } catch (error) {
        setError(error.message || 'Your wallet could not be connected.');
        return;
      }
    }
    if (!pay) return;
    const r = await request('market_crypto_quote', { listingId: pay.listing.id, chain, payerAddress });
    if (!pay) return;
    if (!r.ok) {
      setError(marketMessage(r.code));
      if (['market_gone', 'crypto_reserved', 'market_reserved'].includes(r.code)) ctx.search?.();
      return;
    }
    pay.order = r.order;
    pay.busy = false;
    pay.step = 'quote';
    startTick();
    renderPay();
  }

  function startTick() {
    clearInterval(pay.tick);
    pay.tick = setInterval(showLeft, 1000);
  }

  const quoteOver = () => !!pay?.order && Date.parse(pay.order.expiresAt) <= Date.now();

  function showLeft() {
    // A quote that runs out while it is on screen can no longer be paid from the wallet: repaint once.
    if (pay?.step === 'quote' && !pay.busy && !pay.over && quoteOver()) {
      pay.over = true;
      renderPay();
      return;
    }
    const span = pay?.card.querySelector('[data-role="left"]');
    if (!pay?.order || !span) return;
    const ms = Date.parse(pay.order.expiresAt) - Date.now();
    span.textContent = ms > 0 ? `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}` : 'expired';
    span.classList.toggle('bad', ms < 120000);
  }

  function amountLine(label, amount, sym, sub) {
    const row = el('div', 'ex-pay-row');
    const left = el('span');
    left.append(el('span', null, label));
    if (sub) left.append(el('small', null, sub));
    row.append(left, el('b', null, `${trimAmount(amount)} ${sym}`));
    return row;
  }

  function copyable(text) {
    const b = el('button', 'ex-copy');
    b.type = 'button';
    b.append(el('code', null, short(text)), el('i', null, 'Copy'));
    b.title = text;
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        b.lastChild.textContent = 'Copied';
      } catch {
        b.lastChild.textContent = text;
      }
    };
    return b;
  }

  function renderQuote() {
    const { card, order } = pay;
    const c = coinById(order.chain);
    const total = el('div', 'ex-pay-total');
    total.style.setProperty('--c', c.color);
    total.append(el('b', null, `${trimAmount(order.totalAmount)} ${c.symbol}`),
      el('small', null, `${usdLabel(order.usdCents)} at 1 ${c.symbol} = $${order.usdPrice < 1 ? order.usdPrice.toFixed(6) : order.usdPrice.toFixed(2)}${order.priceSource ? ' (' + order.priceSource + ')' : ''}`));
    card.appendChild(total);
    card.appendChild(amountLine(`To ${order.seller}`, order.sellerAmount, c.symbol, `95% · ${short(order.sellerAddress)}`));
    card.appendChild(amountLine('Exchange fee', order.feeAmount, c.symbol, `${CRYPTO.feeBp / 100}% · Monster Gate treasury`));
    const left = el('p', 'ex-help ex-pay-left');
    left.append(el('span', null, 'Price held for '), el('b', null, '…'));
    left.lastChild.dataset.role = 'left';
    card.appendChild(left);
    showLeft();
    if (order.chain === 'dash') {
      renderDashLegs();
      const go = button('I have sent both payments', 'ex-go', () => {
        pay.sent = true;
        pay.step = 'paying';
        renderPay();
        schedulePoll(0);
      });
      card.appendChild(go);
    } else {
      card.appendChild(el('p', 'ex-help', c.oneTx
        ? `One approval in ${c.wallet} sends both payments.`
        : `${c.wallet} asks you twice: first the ${CRYPTO.feeBp / 100}% fee, then the seller’s share.`));
      if (quoteOver() && !pay.busy) {
        card.appendChild(el('p', 'ex-help bad', 'This quote ran out. Coin prices move, so ask for a new one before paying.'));
        if (pay.listing) card.appendChild(button('Get a new quote', 'ex-go', () => requote()));
      } else {
        const go = button(pay.busy ? 'Waiting for your wallet…' : `Pay ${trimAmount(order.totalAmount)} ${c.symbol}`, 'ex-go', () => sendPayment());
        go.disabled = pay.busy;
        card.appendChild(go);
      }
    }
    const row = el('div', 'ex-ask-row');
    const cancel = button('Cancel', 'quiet', () => closePay());
    cancel.disabled = pay.busy;
    row.appendChild(cancel);
    card.appendChild(row);
  }

  function requote() {
    if (!pay?.listing || pay.busy) return;
    const chain = pay.order?.chain;
    pay.over = false;
    pay.order = null;
    pay.error = '';
    pay.step = 'pick';
    clearInterval(pay.tick);
    if (chain) void quote(chain);
    else renderPay();
  }

  function renderDashLegs() {
    const { card, order } = pay;
    card.appendChild(el('p', 'ex-help', 'Send both exact amounts from DashPay. Payments are matched by amount, so do not round them.'));
    const legs = el('div', 'ex-dash-legs');
    for (const [leg, label] of [['seller', `1 · To ${order.seller}`], ['fee', '2 · Exchange fee']]) {
      const box = el('div', 'ex-dash-leg');
      const amount = leg === 'seller' ? order.sellerAmount : order.feeAmount;
      const address = leg === 'seller' ? order.sellerAddress : order.treasury;
      box.append(el('small', null, label), el('b', null, `${amount} DASH`), copyable(address));
      const qr = el('div', 'ex-dash-qr');
      box.appendChild(qr);
      if (pay.dashFailed) {
        legs.appendChild(box);
        continue;
      }
      import('../wallet/exchangePay.js').then(async ({ dashLegUri }) => {
        const uri = dashLegUri(order, leg);
        const open = el('a', 'mg-btn quiet', 'Open DashPay');
        open.href = uri;
        box.appendChild(open);
        const { dashQrImage } = await import('../wallet/dashPay.js');
        const img = await dashQrImage(uri, 132);
        if (img) qr.appendChild(img);
      }).catch((error) => {
        // Show the failure once; the repaint then skips the QR codes instead of failing again forever.
        if (!pay || pay.dashFailed) return;
        pay.dashFailed = true;
        setError(error.message || 'The DashPay links could not be loaded. Send to the addresses above.');
      });
      legs.appendChild(box);
    }
    card.appendChild(legs);
  }

  async function sendPayment() {
    if (!pay || pay.busy) return;
    pay.busy = true;
    pay.error = '';
    renderPay();
    const order = pay.order;
    try {
      const { payExchangeOrder } = await import('../wallet/exchangePay.js');
      await payExchangeOrder(order, {
        onStep: (s) => {
          if (!pay) return;
          pay.walletStep = s;
          const go = pay.card.querySelector('.ex-go');
          if (go) go.textContent = s === 'fee' ? 'Approve the fee in your wallet…' : 'Approve the seller’s share in your wallet…';
        },
        onTx: async (tx) => {
          if (pay) pay.sent = true;
          const r = await request('market_crypto_paid', { orderId: order.orderId, ...tx });
          if (!pay) return;
          if (r.ok) {
            pay.order = r.order;
            pay.check = r.check;
          } else if (r.code !== 'market_busy' && r.code !== 'market_unknown') {
            pay.error = marketMessage(r.code);
          }
        },
        getBlockhash: async () => {
          const { membershipRequest } = await import('../wallet/membership.js');
          const r = await membershipRequest(game.wallet, { op: 'blockhash', chain: 'sol' });
          return r.data;
        },
      });
    } catch (error) {
      if (!pay) return;
      // A wallet that sent one CRO leg and then failed still needs the other: stay on the quote unless one is out.
      pay.busy = false;
      if (pay.sent) {
        pay.step = 'paying';
        pay.error = error.message || 'The payment could not be sent.';
        renderPay();
        schedulePoll(0);
      } else setError(error.message || 'The payment could not be sent.');
      return;
    }
    if (!pay) return;
    pay.busy = false;
    pay.step = pay.order?.status === 'paid' ? 'done' : 'paying';
    renderPay();
    if (pay.step === 'done') delivered(pay.order);
    else schedulePoll(3000);
  }

  function schedulePoll(ms) {
    if (!pay) return;
    clearTimeout(pay.poll);
    pay.poll = setTimeout(pollStatus, ms);
  }

  const payState = () => JSON.stringify([pay.order?.status, pay.order?.sellerTx, pay.order?.feeTx, pay.check, pay.error]);

  async function pollStatus() {
    if (!pay?.order) return;
    const before = payState();
    const r = await request('market_crypto_status', { orderId: pay.order.orderId });
    if (!pay) return;
    if (r.ok) {
      pay.order = r.order;
      if (r.check) pay.check = r.check;
      if (r.order.status === 'paid') {
        pay.step = 'done';
        renderPay();
        delivered(r.order);
        return;
      }
      if (r.order.status !== 'pending') {
        pay.step = 'done';
        renderPay();
        return;
      }
    }
    // Repaint only when something changed, so a half-typed transaction id or an open section survives.
    if (pay.step === 'paying' && payState() !== before) renderPay();
    schedulePoll(5000);
  }

  function legLine(label, leg, txHash, chain) {
    const row = el('div', 'ex-leg ' + (leg?.ok ? 'ok' : leg && !leg.pending && leg.reason ? 'bad' : 'wait'));
    row.append(el('i', 'ex-leg-dot'), el('span', null, label));
    const status = leg?.ok ? 'Confirmed' : leg && !leg.pending && leg.reason ? leg.reason : txHash ? 'Waiting for the network…' : 'Waiting for this payment…';
    row.appendChild(el('small', null, status));
    if (txHash) {
      const a = el('a', null, 'View');
      a.href = coinById(chain).explorer + txHash;
      a.target = '_blank';
      a.rel = 'noopener';
      row.appendChild(a);
    }
    return row;
  }

  function renderPaying() {
    const { card, order } = pay;
    const c = coinById(order.chain);
    card.appendChild(el('p', 'ex-help', `Checking the ${c.name} network. This window can close: the item arrives in your bag when both payments confirm.`));
    const legs = el('div', 'ex-legs');
    legs.append(legLine(`Exchange fee · ${trimAmount(order.feeAmount)} ${c.symbol}`, pay.check?.fee, order.feeTx, order.chain),
      legLine(`To ${order.seller} · ${trimAmount(order.sellerAmount)} ${c.symbol}`, pay.check?.seller, order.sellerTx, order.chain));
    card.appendChild(legs);
    if (order.chain === 'dash' && !(pay.check?.seller?.ok && pay.check?.fee?.ok)) renderDashLegs();
    // Two-step coins (CRO): the fee went out but the seller's share did not. Let the buyer send the rest.
    const half = !c.oneTx && order.chain !== 'dash' && order.status === 'pending' && !!order.feeTx !== !!order.sellerTx;
    if (half) {
      card.appendChild(el('p', 'ex-help bad', order.feeTx
        ? `Only the fee was sent. Send ${trimAmount(order.sellerAmount)} ${c.symbol} to ${order.seller} to finish.`
        : `Only the seller’s share was sent. Send the ${trimAmount(order.feeAmount)} ${c.symbol} fee to finish.`));
      const go = button(pay.busy ? 'Waiting for your wallet…' : order.feeTx ? 'Send the seller’s share' : 'Send the fee', 'ex-go', () => sendPayment());
      go.disabled = pay.busy;
      card.appendChild(go);
    }
    // A wallet that lost the hash, or a payment sent from another device: paste the transaction id.
    const more = el('details', 'ex-paste');
    more.appendChild(el('summary', null, 'Paid but nothing shows? Add a transaction id'));
    const input = el('input', 'mg-input');
    input.placeholder = c.oneTx ? 'Transaction id' : 'Transaction id of one payment';
    input.spellcheck = false;
    input.onkeydown = (e) => e.stopPropagation();
    const legPick = el('select', 'mg-input');
    if (!c.oneTx) {
      for (const [v, label] of [['sellerTx', 'Payment to the seller'], ['feeTx', 'Exchange fee']]) {
        const op = el('option', null, label);
        op.value = v;
        legPick.appendChild(op);
      }
    }
    const add = button('Add', 'quiet', async () => {
      const id = input.value.trim();
      if (!id) return;
      const body = c.oneTx ? { sellerTx: id } : { [legPick.value]: id };
      const r = await request('market_crypto_paid', { orderId: order.orderId, ...body });
      if (!pay) return;
      if (!r.ok) {
        setError(marketMessage(r.code));
        return;
      }
      pay.order = r.order;
      pay.check = r.check || pay.check;
      pay.error = '';
      renderPay();
    });
    const row = el('div', 'ex-paste-row');
    row.append(input);
    if (!c.oneTx) row.append(legPick);
    row.append(add);
    more.appendChild(row);
    card.appendChild(more);
    const close = el('div', 'ex-ask-row');
    close.appendChild(button('Close', 'quiet', () => closePay(false)));
    card.appendChild(close);
  }

  function renderDone() {
    const { card, order } = pay;
    const box = el('div', 'ex-pay-done ' + order.status);
    if (order.status === 'paid') {
      box.append(el('b', null, 'Paid. It is yours.'), el('p', null, `${itemTitle()} is in your bag. ${order.seller} has been paid and the Exchange fee is settled.`));
    } else if (order.status === 'unfilled') {
      box.append(el('b', null, 'Paid after the listing closed'), el('p', null, `Your payment arrived after this listing was sold or withdrawn. Contact support with order ${order.orderId} to have it put right.`));
    } else {
      box.append(el('b', null, 'This quote has closed'), el('p', null, 'No payment arrived before the quote ran out, so nothing was taken. You can ask for a new quote.'));
    }
    card.appendChild(box);
    const row = el('div', 'ex-ask-row');
    row.appendChild(button('Done', '', () => closePay(false)));
    card.appendChild(row);
  }

  function delivered(order) {
    game.deliverCryptoPurchase?.(order);
    ctx.loadMine?.();
    ctx.search?.();
  }

  /* ------------------------------ my listings ------------------------------ */

  function mineSection() {
    if (!enabled() || !state.mine) return null;
    const wrap = el('div', 'ex-cmine');
    const orders = state.mine.cryptoOrders || [];
    const open = orders.filter((o) => o.status === 'pending' || o.status === 'unfilled');
    if (open.length) {
      wrap.appendChild(el('h4', 'ex-sub', 'Your crypto purchases'));
      for (const o of open) {
        const c = coinById(o.chain);
        const row = el('div', 'ex-mine-row crypto');
        row.append(coinDot(c));
        const info = el('div', 'ex-info');
        info.append(el('b', null, `${o.name}${o.qty > 1 ? ' x' + o.qty : ''}`),
          el('small', null, o.status === 'unfilled'
            ? `Paid after the listing closed. Contact support with order ${o.orderId}.`
            : `${trimAmount(o.totalAmount)} ${c.symbol} · ${o.sellerTx || o.feeTx ? 'checking payment' : 'waiting for payment'}`));
        row.appendChild(info);
        if (o.status === 'pending') row.appendChild(button('Open', 'quiet', () => openPay(null, null, o)));
        wrap.appendChild(row);
      }
    }
    const sales = state.mine.cryptoSales || [];
    if (sales.length) wrap.appendChild(el('h4', 'ex-sub', 'Crypto sales'));
    for (const s of sales) {
      const c = coinById(s.chain);
      const row = el('div', 'ex-mine-row crypto sold');
      row.append(coinDot(c));
      const info = el('div', 'ex-info');
      info.append(el('b', null, `${s.name}${s.qty > 1 ? ' x' + s.qty : ''} · +${trimAmount(s.sellerAmount)} ${c.symbol}`),
        el('small', null, `Sold to ${s.buyer || 'a hunter'} for ${usdLabel(s.usdCents)}${s.settledAt ? ' · ' + new Date(s.settledAt).toLocaleDateString() : ''}`));
      row.appendChild(info);
      if (s.sellerTx) {
        const a = el('a', 'mg-btn quiet', 'View payment');
        a.href = c.explorer + s.sellerTx;
        a.target = '_blank';
        a.rel = 'noopener';
        row.appendChild(a);
      }
      wrap.appendChild(row);
    }
    // Payout wallets fold away once set up; the panel repaints often, so the open state is kept here.
    const set = CRYPTO_COINS.filter((coin) => state.mine.wallets?.[coin.id]).length;
    const box = el('details', 'ex-wallet-box');
    box.open = walletsOpen ?? false;
    box.ontoggle = () => { walletsOpen = box.open; };
    const sum = el('summary', 'ex-sub');
    sum.append(el('span', null, 'Payout wallets'), el('small', null, `${set} of ${CRYPTO_COINS.length} set`));
    box.appendChild(sum);
    const wallets = el('div', 'ex-wallets');
    for (const coin of CRYPTO_COINS) wallets.appendChild(walletRow(coin.id, ctx.paint));
    box.appendChild(wallets);
    wrap.appendChild(box);
    return wrap;
  }

  /** A note for a listing row in My listings. */
  function listingNote(l) {
    if (!l.cryptoUsdCents) return '';
    if (l.reserved) return 'A buyer is paying in crypto right now.';
    if (l.paidCrypto) return 'Sold for crypto.';
    return `Or ${usdLabel(l.cryptoUsdCents)} in ${coinsOf(l.cryptoChains).map((c) => c.symbol).join(', ')}`;
  }

  /** The panel repaints by clearing itself: put an open payment window back on top. */
  function reattach() {
    if (pay && !pay.back.isConnected) ctx.root.appendChild(pay.back);
  }

  return { enabled, sellSection, listingTerms, cardBits, mineSection, listingNote, openPay, reattach, closePay: () => closePay(false) };
}

const COIN_ORDER = (ids) => CRYPTO_COINS.map((c) => c.id).filter((id) => ids.includes(id));

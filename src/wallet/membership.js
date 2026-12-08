import './membership.css';
import { loadCloudConfig } from './cloud.js';
import { refreshAccountSession, saveAccount } from './account.js';
import { linkKleverWallet } from './link.js';
import { klvLogoImg } from '../ui/klvLogo.js';
import { TOKENS, tokenLogoImg } from '../ui/tokenLogos.js';
import { connectCronosWallet, connectSolanaWallet, sendCronosPayment, sendSolanaPayment } from './chainPay.js';
import { clearPendingReferral, normalizeCode, pendingReferralCode } from '../referral/capture.js';
import { consumeGateIntent } from '../prelaunch.js';
import { gatePassAccountCopy } from './gatePassCopy.js';

/** How each payment token is described in the Gate Pass window. */
const CHAIN_UI = {
  klv: { symbol: 'KLV', name: 'Klever', wallet: 'Klever Wallet', source: 'Swopus live pool · KLV/USDT' },
  cro: { symbol: 'CRO', name: 'Cronos', wallet: 'your Cronos wallet', source: 'Crypto.com · CRO/USD' },
  sol: { symbol: 'SOL', name: 'Solana', wallet: 'your Solana wallet', source: 'Crypto.com · SOL/USD' },
};
const PAY_CHAIN_KEY = 'mg-gatepass-chain';
const PENDING_KEY = 'mg-gatepass-pending';

function readPayChain() {
  try {
    const value = localStorage.getItem(PAY_CHAIN_KEY);
    return CHAIN_UI[value] ? value : 'klv';
  } catch {
    return 'klv';
  }
}
function storePayChain(chain) {
  try { localStorage.setItem(PAY_CHAIN_KEY, chain); } catch { /* private mode */ }
}
/** A CRO/SOL payment sent but not yet confirmed, so reopening the Gate Pass picks the check back up. */
function readPending(session, product = 'gatepass') {
  try {
    const value = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    if (!value || value.account !== (session?.userId || '') || !['cro', 'sol'].includes(value.chain)) return null;
    if ((value.product || 'gatepass') !== product) return null;
    if (!(Date.now() - Number(value.at) < 7 * 86_400_000)) return null;
    return typeof value.txHash === 'string' && value.txHash ? value : null;
  } catch {
    return null;
  }
}
function rememberPending(session, chain, txHash, product = 'gatepass') {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ account: session?.userId || '', chain, txHash, product, at: Date.now() })); } catch { /* ignore */ }
}
function forgetPending() {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}
const priceText = (price) => (price < 1 ? price.toFixed(6) : price.toFixed(4));
const shortWallet = (address) => (address && address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address || '');

async function post(session, body) {
  const cfg = await loadCloudConfig();
  if (!cfg.url || !cfg.key) throw new Error('The membership service is not configured.');
  const current = await refreshAccountSession(session);
  if (!current?.accessToken) throw new Error('Sign in to your game account again.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${cfg.url}/functions/v1/membership`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        apikey: cfg.key,
        authorization: `Bearer ${current.accessToken}`,
      },
      body: JSON.stringify({ ...body, accessToken: current.accessToken }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'The membership service could not be reached.');
    return { data, session: current };
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('The membership service took too long to respond. Please refresh the quote and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Signed request to the membership service (also used by the referral page). Resolves to { data, session }. */
export function membershipRequest(session, body) {
  return post(session, body);
}

/**
 * Send a referral code kept from a ?ref= link. Best-effort: never blocks entering the world. The code is
 * dropped once the server has answered (attached, or refused for good — self, already referred, already paid).
 */
/** A code from a ?ref= link that the server just accepted, so the Gate Pass window can say so. */
let linkReferral = '';

async function claimPendingReferral(session) {
  const code = pendingReferralCode();
  if (!code) return session;
  try {
    const result = await post(session, { op: 'referral-claim', code });
    clearPendingReferral();
    if (result.data?.ok) linkReferral = code;
    return result.session;
  } catch {
    return session;
  }
}

export async function membershipStatus(session) {
  const result = await post(session, { op: 'status' });
  if (result.data.walletAddress && result.session.kleverAddress !== result.data.walletAddress) {
    saveAccount({ ...result.session, kleverAddress: result.data.walletAddress });
  }
  return result.data;
}

function node(tag, cls, value) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value != null) el.textContent = value;
  return el;
}


let kleverPaymentModules;
// Payment SDK loading is retried across independent ESM hosts; do not regress to a single CDN import.
async function loadKleverPaymentModules() {
  if (!kleverPaymentModules) {
    // esm.sh can intermittently fail to serve browser modules. Retry through
    // jsDelivr's ESM endpoint before reporting a wallet integration failure.
    const sources = [
      'https://esm.sh/@klever/connect@0.1.9?bundle&target=es2022',
      'https://cdn.jsdelivr.net/npm/@klever/connect@0.1.9/+esm',
    ];
    kleverPaymentModules = (async () => {
      let lastError;
      for (const source of sources) {
        try {
          return await import(/* @vite-ignore */ source);
        } catch (error) {
          lastError = error;
        }
      }
      const error = new Error('Klever Wallet payment support could not be loaded. Check your connection or browser content blocker, then try again.');
      error.cause = lastError;
      throw error;
    })();
  }
  try {
    return await kleverPaymentModules;
  } catch (error) {
    // Do not cache a rejected import: the player can retry after the network recovers.
    kleverPaymentModules = null;
    throw error;
  }
}

async function sendSignedKlvTransfer(quote, expectedAddress) {
  // Payment uses Klever's supported BrowserWallet SDK in extension mode.
  // The existing account-link/connectWallet implementation is intentionally left unchanged.
  const { BrowserWallet, KleverProvider } = await loadKleverPaymentModules();
  const provider = new KleverProvider({ network: 'mainnet' });
  const wallet = new BrowserWallet(provider);
  await wallet.connect();
  if (!wallet.address || wallet.address !== expectedAddress) {
    throw new Error('The wallet approved for payment does not match the Klever wallet linked to this game account.');
  }
  const atomic = BigInt(Math.round(Number(quote.klvAmount) * 1_000_000));
  if (atomic <= 0n) throw new Error('The KLV quote is invalid. Refresh the quote and try again.');
  const result = await wallet.transfer({
    receiver: quote.receiverAddress || 'klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv',
    amount: atomic.toString(),
  });
  const hash = String(result?.hash?.hash || result?.hash || result?.txHash || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) {
    throw new Error('Klever Wallet did not return a valid transaction hash. Check your wallet before trying again.');
  }
  return hash;
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : String(value || '');
}

export async function ensureMembership(session, game, opts = {}) {
  const forceOpen = !!opts.forceOpen;
  let currentSession = await claimPendingReferral(session);
  let status;
  try {
    const checked = await post(currentSession, { op: 'status' });
    currentSession = checked.session;
    status = checked.data;
    if (status.walletAddress && currentSession.kleverAddress !== status.walletAddress) {
      currentSession = saveAccount({ ...currentSession, kleverAddress: status.walletAddress });
    }
  } catch (error) {
    game.charSelect?.note?.(error.message || 'Could not check membership.', true, true);
    return false;
  }
  const intent = consumeGateIntent();
  const openAnyway = forceOpen || intent === 'extend';
  if (status.active && !openAnyway) return true;
  const allowed = await openPayWindow(currentSession, game, status, 'gatepass');
  if (allowed) return true;
  if (status.active || openAnyway) {
    try {
      const again = await post(currentSession, { op: 'status' });
      return !!again.data?.active;
    } catch {
      return !!status.active;
    }
  }
  return false;
}

/** Open the Gate Pass window even when a pass is still active, so hunters can extend. */
export function extendMembership(session, game) {
  return ensureMembership(session, game, { forceOpen: true });
}

/**
 * Buy one extra character slot ($3) with KLV, CRO or SOL in the same pay window as the Gate Pass.
 * Resolves to the account's new slot record ({ limit, purchased, canBuy, ... }) or false if closed.
 */
export async function buyCharacterSlot(session, game) {
  let currentSession = session;
  let status;
  try {
    const checked = await post(currentSession, { op: 'status' });
    currentSession = checked.session;
    status = checked.data;
  } catch (error) {
    game?.charSelect?.note?.(error.message || 'Could not open the slot purchase.', true, true);
    return false;
  }
  return openPayWindow(currentSession, game, status, 'slot');
}

/** The account's character slots: { limit, base, purchased, max, canBuy }. */
export async function characterSlots(session) {
  const result = await post(session, { op: 'slots' });
  return result.data?.slots || null;
}

/**
 * World 1 hunter names are unique. op 'name-check' asks whether a name is free, 'name-reserve' holds it for the
 * character being made, 'name-release' gives it back when that character is deleted. Resolves to
 * { name, available, reason, error }.
 */
export async function hunterNameRequest(session, name, op = 'name-check') {
  const result = await post(session, { op, name });
  return result.data || {};
}

/** What a newcomer reads after entering a referral code, by the server's answer. */
export function referralClaimText(data) {
  if (data?.ok) return 'Referral code applied. Thank you, and good hunting!';
  switch (data?.reason) {
    case 'self': return 'That is your own referral code. Enter the code of the player who invited you.';
    case 'already_referred': return 'This account is already linked to a referrer. Only one code can be used.';
    case 'circular': return 'You referred that player yourself, so their code cannot be used here.';
    case 'already_subscribed': return 'Referral codes can only be added before your first paid Gate Pass.';
    default: return 'That referral code was not found. Check it and try again.';
  }
}

function openPayWindow(session, game, status, product) {
  let currentSession = session;
  const isSlot = product === 'slot';
  let liveStatus = status;
  const startedActive = !!(status && status.active);
  const membershipBuyLabel = () => (isSlot ? 'Buy Slot' : gatePassAccountCopy(liveStatus).buyLabel);
  const BUY = isSlot ? 'Buy Slot' : 'Buy Membership';
  /** Did this server answer settle the purchase? Returns the line to show, or ''. */
  const activatedText = (data) => {
    if (!data?.ok) return '';
    if (isSlot) return data.product === 'slot' ? `You now have ${data.slots?.limit || 'one more'} character slots.` : '';
    return data.expiresAt ? `Your membership is active until ${dateLabel(data.expiresAt)}.` : '';
  };
  const ACTIVATED = isSlot ? 'Character slot unlocked!' : 'Gate Pass activated!';
  const settledValue = (data) => (isSlot ? (data?.slots || true) : true);
  return new Promise((resolve) => {
    let settled = false;
    let quote = null;
    let estimatedKlvAmount = '';
    let liveKlvUsdPrice = 0;
    let selectedPlanId = isSlot ? 'slot' : 'monthly';
    let pollTimer = null;
    let pollInFlight = false;
    let quoteLoading = false;
    let rateLoading = false;
    let paymentInFlight = false;
    let paymentHash = '';
    let pollCount = 0;
    let payChain = readPayChain();
    const chainRates = {};
    const chainWallets = { cro: '', sol: '' };
    let chainQuoteLoading = false;
    const pendingPayment = readPending(currentSession, product);
    if (pendingPayment) {
      payChain = pendingPayment.chain;
      paymentHash = pendingPayment.txHash;
    }
    const plans = isSlot ? [
      { id: 'slot', days: 0, total: 3, title: '1 character slot', rate: '$3.00' },
    ] : [
      { id: 'monthly', days: 30, total: 5, title: '30 days', rate: '$5.00 / month' },
      { id: 'six-month', days: 180, total: 27, title: '6 months', rate: '$4.50 / month' },
      { id: 'annual', days: 365, total: 48, title: '12 months', rate: '$4.00 / month' },
    ];
    const selectedPlan = () => plans.find((plan) => plan.id === selectedPlanId) || plans[0];

    const overlay = node('div', 'mg-gatepass-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'mg-gatepass-title');
    const card = node('section', 'mg-gatepass-card');
    const close = node('button', 'mg-gatepass-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', isSlot ? 'Close character slot purchase' : 'Close Gate Pass');
    const head = node('div', 'mg-gatepass-head');
    const mark = node('div', 'mg-gatepass-mark', 'MG');
    mark.setAttribute('aria-hidden', 'true');
    const brandcopy = node('div');
    brandcopy.append(
      node('p', 'mg-gatepass-kicker', isSlot ? 'MONSTER GATE' : 'MONSTER GATE MEMBERSHIP'),
      node('p', 'mg-gatepass-brand', isSlot ? 'EXTRA CHARACTER SLOT' : 'OFFICIAL WORLD ACCESS'),
    );
    head.append(mark, brandcopy);
    const accountCopy = () => gatePassAccountCopy(liveStatus);
    const title = node('h2', 'mg-gatepass-title', isSlot ? 'Character Slot' : accountCopy().title);
    title.id = 'mg-gatepass-title';
    const statusBox = node('aside', 'mg-gatepass-status');
    statusBox.setAttribute('aria-live', 'polite');
    const intro = node('p', 'mg-gatepass-lede', isSlot
      ? 'Unlock room for one more hunter on this account. $3 per slot, up to 5 characters.'
      : accountCopy().lede);
    const paintAccountStatus = () => {
      if (isSlot) return;
      const copy = accountCopy();
      statusBox.dataset.kind = copy.kind;
      statusBox.replaceChildren(
        node('strong', 'mg-gatepass-status-kicker', copy.status),
        node('p', 'mg-gatepass-status-lede', copy.daysLine),
      );
      title.textContent = copy.title;
      intro.textContent = copy.lede;
      codeHeading.textContent = copy.codeLabel;
      if (typeof payNow !== 'undefined' && payNow) payNow.textContent = copy.buyLabel;
    };
    // Code box stays open so expired and never-had-a-pass accounts reach it after login.
    const codePanel = node('section', 'mg-gatepass-code-panel open');
    const codeHeading = node('button', 'mg-gatepass-sectionlabel mg-gatepass-code-toggle', isSlot ? 'Have a 10-day free pass code?' : accountCopy().codeLabel);
    codeHeading.type = 'button';
    codeHeading.setAttribute('aria-expanded', 'true');
    const codeBody = node('div', 'mg-gatepass-code-body');
    codeBody.id = 'mg-gatepass-code-body';
    codeBody.hidden = false;
    codeHeading.setAttribute('aria-controls', codeBody.id);
    codeHeading.addEventListener('click', () => {
      const open = codeBody.hidden;
      codeBody.hidden = !open;
      codePanel.classList.toggle('open', open);
      codeHeading.setAttribute('aria-expanded', String(open));
      if (open) codeInput.focus({ preventScroll: true });
    });
    const codeRow = node('div', 'mg-gatepass-code-row');
    const codeInput = node('input', 'mg-gatepass-code-input');
    codeInput.type = 'text';
    codeInput.placeholder = 'MG-XXXX-XXXX-XXXX-XXXX';
    codeInput.autocomplete = 'off';
    codeInput.autocapitalize = 'characters';
    codeInput.spellcheck = false;
    codeInput.maxLength = 23;
    codeInput.setAttribute('aria-label', '10-day free pass code');
    const redeemButton = node('button', 'mg-gatepass-redeem', 'Redeem code');
    redeemButton.type = 'button';
    const codeFeedback = node('p', 'mg-gatepass-code-feedback', status.walletAddress ? 'Each code can be used once.' : 'You can redeem a free pass without connecting a Klever wallet.');
    codeRow.append(codeInput, redeemButton);
    codeBody.append(codeRow, codeFeedback);
    codePanel.append(codeHeading, codeBody);
    // Referral code: a newcomer names the player who invited them, before their first paid Gate Pass.
    const referPanel = node('section', 'mg-gatepass-code-panel mg-gatepass-refer-panel');
    const referHeading = node('button', 'mg-gatepass-sectionlabel mg-gatepass-code-toggle', 'Invited by a player? Enter their referral code');
    referHeading.type = 'button';
    referHeading.setAttribute('aria-expanded', 'false');
    const referBody = node('div', 'mg-gatepass-code-body');
    referBody.id = 'mg-gatepass-refer-body';
    referBody.hidden = true;
    referHeading.setAttribute('aria-controls', referBody.id);
    const referRow = node('div', 'mg-gatepass-code-row');
    const referInput = node('input', 'mg-gatepass-code-input');
    referInput.type = 'text';
    referInput.placeholder = 'ABCD2345';
    referInput.autocomplete = 'off';
    referInput.autocapitalize = 'characters';
    referInput.spellcheck = false;
    referInput.maxLength = 20;
    referInput.setAttribute('aria-label', 'Referral code');
    const referButton = node('button', 'mg-gatepass-redeem', 'Apply code');
    referButton.type = 'button';
    const referFeedback = node('p', 'mg-gatepass-code-feedback', 'The code from the player who invited you. One code per account.');
    referFeedback.setAttribute('aria-live', 'polite');
    referRow.append(referInput, referButton);
    referBody.append(referRow, referFeedback);
    referPanel.append(referHeading, referBody);
    const lockReferral = (code, text) => {
      referInput.value = code;
      referInput.disabled = true;
      referButton.disabled = true;
      referButton.textContent = 'Applied';
      referFeedback.textContent = text;
    };
    if (linkReferral) lockReferral(linkReferral, 'Referral code from your invite link applied.');
    referHeading.addEventListener('click', () => {
      const open = referBody.hidden;
      referBody.hidden = !open;
      referPanel.classList.toggle('open', open);
      referHeading.setAttribute('aria-expanded', String(open));
      if (open && !referInput.disabled) referInput.focus({ preventScroll: true });
    });
    const applyReferral = async () => {
      if (settled || referButton.disabled) return;
      const code = normalizeCode(referInput.value);
      if (!code) {
        referFeedback.textContent = referInput.value.trim()
          ? 'Referral codes are 4 to 16 letters and numbers, like ABCD2345.'
          : 'Enter the referral code you were given.';
        referInput.focus();
        return;
      }
      referButton.disabled = true;
      referButton.textContent = 'Checking…';
      referFeedback.textContent = 'Checking the code…';
      try {
        const result = await post(currentSession, { op: 'referral-claim', code });
        currentSession = result.session;
        if (result.data?.ok) {
          linkReferral = code;
          lockReferral(code, referralClaimText(result.data));
          return;
        }
        referFeedback.textContent = referralClaimText(result.data);
        if (result.data?.reason === 'already_referred' || result.data?.reason === 'already_subscribed') {
          referInput.disabled = true;
          referButton.textContent = 'Apply code';
          return;
        }
      } catch (error) {
        referFeedback.textContent = error.message || 'The referral code could not be checked. Try again.';
      }
      if (!settled) {
        referButton.disabled = false;
        referButton.textContent = 'Apply code';
      }
    };
    referButton.addEventListener('click', applyReferral);
    referInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyReferral();
      }
    });
    const paymentPanel = node('div', 'mg-gatepass-payment-panel');
    paymentPanel.hidden = false;
    const priceGrid = node('div', 'mg-gatepass-pricegrid');
    const planButtons = new Map();
    const renderPlans = () => plans.forEach((plan) => {
      const button = planButtons.get(plan.id);
      const active = plan.id === selectedPlanId;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
    });
    for (const plan of plans) {
      const button = node('button', 'mg-gatepass-plan', '');
      button.type = 'button';
      button.append(node('span', 'mg-gatepass-plan-title', plan.title),
        node('strong', 'mg-gatepass-plan-rate', plan.rate),
        node('span', 'mg-gatepass-plan-total', `$${plan.total.toFixed(2)} total`));
      button.setAttribute('aria-label', `${plan.title}, ${plan.rate}, ${plan.total.toFixed(2)} dollars total`);
      button.addEventListener('click', () => {
        if (selectedPlanId === plan.id || settled || paymentInFlight) return;
        if (payChain !== 'klv' && paymentHash) return;
        selectedPlanId = plan.id;
        renderPlans();
        quote = null;
        if (payChain !== 'klv') {
          showChainEstimate();
          if (chainWallets[payChain]) loadChainQuote();
          return;
        }
        if (liveKlvUsdPrice > 0) {
          const atomic = Math.ceil((selectedPlan().total / liveKlvUsdPrice) * 1_000_000);
          estimatedKlvAmount = (atomic / 1_000_000).toFixed(6);
          amount.textContent = `${estimatedKlvAmount} KLV`;
          amountLabel.textContent = 'Estimated payment amount';
        }
        if (status.walletAddress) loadQuote();
      });
      planButtons.set(plan.id, button);
      priceGrid.append(button);
    }
    renderPlans();
    const tokenLine = node('div', 'mg-gatepass-tokenline');
    const livePrice = node('strong', '', 'Fetching live KLV price…');
    const quoteExpiry = node('span', '', 'Swopus live pool · KLV/USDT');
    const tokenHead = node('span', 'mg-gatepass-tokenhead');
    const headLogo = node('span', 'mg-gatepass-logoslot');
    headLogo.append(klvLogoImg(22, 'mg-gatepass-klv'));
    tokenHead.append(headLogo, livePrice);
    tokenLine.append(tokenHead, quoteExpiry);
    const amountLabel = node('span', 'mg-gatepass-sectionlabel', 'Estimated KLV payment');
    const amountRow = node('div', 'mg-gatepass-amountrow');
    const amount = node('code', 'mg-gatepass-amount', '— KLV');
    const amountLogo = node('span', 'mg-gatepass-logoslot');
    amountLogo.append(klvLogoImg(30, 'mg-gatepass-klv lg'));
    amountRow.append(amountLogo, amount);

    const watch = node('div', 'mg-gatepass-watch');
    const watchIcon = node('span', 'mg-gatepass-watchicon');
    watchIcon.setAttribute('aria-hidden', 'true');
    const watchCopy = node('div', 'mg-gatepass-watchcopy');
    const watchTitle = node('p', 'mg-gatepass-watchtitle', 'Waiting for your KLV transfer');
    const watchText = node('p', 'mg-gatepass-watchtext', 'This window will update automatically when KleverScan indexes a matching payment.');
    watchCopy.append(watchTitle, watchText);
    watch.append(watchIcon, watchCopy);

    const actions = node('div', 'mg-gatepass-actions');
    const payNow = node('button', 'mg-gatepass-pay', membershipBuyLabel());
    payNow.type = 'button';
    const checkNow = node('button', 'mg-gatepass-check', 'Check for payment now');
    checkNow.type = 'button';
    const refresh = node('button', 'mg-gatepass-refresh', 'Refresh quote');
    refresh.type = 'button';
    actions.append(payNow, checkNow, refresh);

    const footnote = node('p', 'mg-gatepass-footnote', isSlot ? 'One-time purchase · The slot is yours to keep · Network fees are paid separately.' : 'Manual renewal · No recurring wallet charge · Network fees are paid separately.');

    // CRO / SOL: check a transaction by id. Its on-chain memo names the quote, so the id alone is enough.

    // Pay with: the token logos are the buttons that switch the window to that payment option.
    const payWith = node('section', 'mg-gatepass-paywith');
    const payWithLabel = node('span', 'mg-gatepass-sectionlabel', 'Pay with');
    const payWithRow = node('div', 'mg-gatepass-paywith-row');
    payWithRow.setAttribute('role', 'radiogroup');
    payWithRow.setAttribute('aria-label', 'Payment token');
    const chainButtons = new Map();
    for (const id of ['klv', 'cro', 'sol']) {
      const token = TOKENS[id];
      const button = node('button', `mg-gatepass-paychip mg-gatepass-paychip-${id}`);
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-label', `Pay with ${token.symbol} on ${token.name}`);
      button.title = `Pay with ${token.symbol} (${token.name})`;
      button.append(tokenLogoImg(id, 34, 'mg-gatepass-paylogo'), node('span', 'mg-gatepass-paychip-label', token.symbol));
      button.addEventListener('click', () => switchChain(id));
      chainButtons.set(id, button);
      payWithRow.append(button);
    }
    payWith.append(payWithLabel, payWithRow);


    const setWatch = (heading, message, isError = false) => {
      watch.classList.toggle('error', isError);
      watchTitle.textContent = heading;
      watchText.textContent = message;
    };
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (pollTimer) clearTimeout(pollTimer);
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      resolve(value);
    };
    const redeemPass = async () => {
      if (settled || redeemButton.disabled) return;
      const code = codeInput.value.trim().toUpperCase();
      if (!code) {
        codeFeedback.textContent = 'Enter your free pass code.';
        codeInput.focus();
        return;
      }
      redeemButton.disabled = true;
      redeemButton.textContent = 'Redeeming…';
      codeFeedback.textContent = 'Checking your code…';
      try {
        const result = await post(currentSession, { op: 'redeem', code });
        currentSession = result.session;
        try {
          const checked = await post(currentSession, { op: 'status' });
          currentSession = checked.session;
          liveStatus = checked.data;
          paintAccountStatus();
        } catch {
          if (result.data?.expiresAt) liveStatus = { ...liveStatus, active: true, expiresAt: result.data.expiresAt };
        }
        codeFeedback.textContent = liveStatus.expiresAt
          ? `10 days added. Your Gate Pass is active until ${dateLabel(liveStatus.expiresAt)}.`
          : 'Free pass activated — 10 days added to your Gate Pass.';
        if (liveStatus.active && !startedActive) setTimeout(() => finish(true), 1400);
      } catch (error) {
        codeFeedback.textContent = error.message || 'That code could not be redeemed.';
      } finally {
        if (!settled) {
          redeemButton.disabled = false;
          redeemButton.textContent = 'Redeem code';
        }
      }
    };
    redeemButton.addEventListener('click', redeemPass);
    codeInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        redeemPass();
      }
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') finish(false);
    };
    const schedulePoll = (delay = 5000) => {
      if (settled || !quote) return;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(checkPayment, delay);
    };
    const checkPayment = async () => {
      if (payChain !== 'klv') return checkChainPayment();
      if (settled || !quote || pollInFlight) return;
      pollInFlight = true;
      pollCount += 1;
      checkNow.disabled = true;
      checkNow.textContent = 'Checking KleverScan…';
      try {
        const result = await post(currentSession, { op: 'watch', quoteId: quote.quoteId, txHash: paymentHash || undefined });
        currentSession = result.session;
        if (payChain !== 'klv') return;
        if (activatedText(result.data)) {
          try {
            const checked = await post(currentSession, { op: 'status' });
            currentSession = checked.session;
            liveStatus = checked.data;
            paintAccountStatus();
          } catch { /* keep liveStatus */ }
          setWatch(ACTIVATED, liveStatus.expiresAt
            ? `Your membership is active until ${dateLabel(liveStatus.expiresAt)}.`
            : activatedText(result.data));
          checkNow.textContent = 'Payment confirmed';
          if (!startedActive) setTimeout(() => finish(settledValue(result.data)), 1400);
          return;
        }
        setWatch(
          'Watching the Klever chain',
          pollCount > 1
            ? 'No matching transfer yet. We’ll keep checking in the background.'
            : 'Your payment has not appeared yet. You can leave this open while we keep watching.',
        );
      } catch (error) {
        const message = error.message || 'The chain could not be checked just now.';
        if (/quote expired|wallet changed|already been used|could not be found/i.test(message)) {
          quote = null;
          setWatch('Refresh your quote', message, true);
          return;
        }
        setWatch('Still watching for your payment', 'Klever mainnet is taking a moment to respond. We’ll retry automatically.', true);
      } finally {
        pollInFlight = false;
        // The player switched to CRO or SOL while this KLV check was in flight: leave that view alone.
        if (payChain !== 'klv') return;
        checkNow.disabled = false;
        if (!quote) {
          payNow.disabled = true;
          checkNow.disabled = true;
          checkNow.textContent = 'Refresh quote to continue';
        } else if (checkNow.textContent !== 'Payment confirmed') {
          checkNow.disabled = false;
          checkNow.textContent = 'Check for payment now';
        }
        schedulePoll();
      }
    };
    const loadRate = async () => {
      if (settled || rateLoading) return;
      rateLoading = true;
      livePrice.textContent = 'Loading current KLV rate…';
      quoteExpiry.textContent = 'Swopus live pool · KLV/USDT';
      try {
        const result = await post(currentSession, { op: 'rate' });
        currentSession = result.session;
        if (payChain !== 'klv') return;
        const price = Number(result.data.usdPrice);
        if (!Number.isFinite(price) || price <= 0) throw new Error('Swopus returned an invalid KLV price.');
        liveKlvUsdPrice = price;
        const atomic = Math.ceil((selectedPlan().total / price) * 1_000_000);
        estimatedKlvAmount = (atomic / 1_000_000).toFixed(6);
        livePrice.textContent = `1 KLV = ${price.toFixed(8)} USDT`;
        quoteExpiry.textContent = `Live estimate · ${result.data.priceSource || 'Swopus'} KLV/USDT`;
        amountLabel.textContent = 'Estimated payment amount';
        amount.textContent = `${estimatedKlvAmount} KLV`;
      } catch (error) {
        if (payChain !== 'klv') return;
        livePrice.textContent = 'KLV rate temporarily unavailable';
        quoteExpiry.textContent = 'Swopus live pool · retry shortly';
        amount.textContent = 'Rate unavailable';
      } finally {
        rateLoading = false;
      }
    };
    const loadQuote = async () => {
      if (settled || quoteLoading) return;
      if (pollTimer) clearTimeout(pollTimer);
      quote = null;
      quoteLoading = true;
      payNow.disabled = true;
      payNow.textContent = 'Preparing KLV quote…';
      payNow.title = 'A fresh, wallet-bound KLV quote is being prepared.';
      refresh.disabled = true;
      checkNow.disabled = true;
      livePrice.textContent = 'Fetching live KLV price…';
      quoteExpiry.textContent = 'Swopus live pool · KLV/USDT';
      if (!estimatedKlvAmount) amount.textContent = 'Calculating…';
      setWatch((isSlot ? 'Preparing your character slot' : 'Preparing your Gate Pass'), 'Getting a fresh KLV/USDT quote before you send anything.');
      const requestedPlanId = selectedPlanId;
      try {
        const result = await post(currentSession, { op: 'quote', product, plan: requestedPlanId });
        currentSession = result.session;
        if (payChain !== 'klv') return;
        if (requestedPlanId !== selectedPlanId) {
          quoteLoading = false;
          return loadQuote();
        }
        quote = result.data;
        livePrice.textContent = `1 KLV = $${Number(quote.usdPrice).toFixed(8)} USDT`;
        quoteExpiry.textContent = `${quote.priceSource || 'Swopus'} · Quote valid until ${dateLabel(quote.expiresAt)}`;
        amount.textContent = `${quote.klvAmount} KLV`;
        amountLabel.textContent = `Exact KLV amount · ${Number(quote.usdAmount).toFixed(2)} total`;
        payNow.disabled = false;
        payNow.textContent = membershipBuyLabel();
        payNow.title = 'Approve the exact quoted KLV amount in Klever Wallet.';
        setWatch('Waiting for your KLV transfer', 'Once you send the exact amount from your linked wallet, we’ll detect it and activate your pass automatically.');
        checkNow.disabled = false;
        schedulePoll(2500);
      } catch (error) {
        if (payChain !== 'klv') return;
        quote = null;
        livePrice.textContent = 'Live KLV price unavailable';
        quoteExpiry.textContent = 'Tap Refresh quote to retry';
        payNow.disabled = true;
        payNow.textContent = membershipBuyLabel();
        payNow.disabled = false;
        payNow.title = `Select ${BUY} to retry the live payment quote. No payment has been requested.`;
        setWatch('Could not load a live quote', error.message || 'The live KLV price service is temporarily unavailable. No payment has been requested.', true);
        checkNow.disabled = true;
      } finally {
        quoteLoading = false;
        refresh.disabled = false;
      }
    };
    // ---- CRO and SOL ------------------------------------------------------------------------------
    const showChainEstimate = () => {
      const price = chainRates[payChain];
      if (!price) return;
      const units = Math.ceil((selectedPlan().total / price) * 1_000_000) / 1_000_000;
      amount.textContent = `${units.toFixed(6)} ${CHAIN_UI[payChain].symbol}`;
      amountLabel.textContent = 'Estimated payment amount';
    };
    const loadChainRate = async () => {
      const chain = payChain;
      const ui = CHAIN_UI[chain];
      livePrice.textContent = `Loading current ${ui.symbol} rate…`;
      quoteExpiry.textContent = ui.source;
      try {
        const result = await post(currentSession, { op: 'rate', chain });
        currentSession = result.session;
        if (payChain !== chain) return;
        const price = Number(result.data.usdPrice);
        if (!Number.isFinite(price) || price <= 0) throw new Error(`The ${ui.symbol} price is invalid.`);
        chainRates[chain] = price;
        livePrice.textContent = `1 ${ui.symbol} = $${priceText(price)} USD`;
        quoteExpiry.textContent = `Live estimate · ${result.data.priceSource || 'Crypto.com'} ${ui.symbol}/USD`;
        if (!quote) showChainEstimate();
      } catch {
        if (payChain !== chain) return;
        livePrice.textContent = `${ui.symbol} rate temporarily unavailable`;
        quoteExpiry.textContent = `${ui.source} · retry shortly`;
        amount.textContent = 'Rate unavailable';
      }
    };
    const loadChainQuote = async () => {
      const chain = payChain;
      const ui = CHAIN_UI[chain];
      if (settled || chainQuoteLoading || !chainWallets[chain]) return;
      if (pollTimer) clearTimeout(pollTimer);
      quote = null;
      chainQuoteLoading = true;
      payNow.disabled = true;
      payNow.textContent = `Preparing ${ui.symbol} quote…`;
      refresh.disabled = true;
      checkNow.disabled = true;
      setWatch((isSlot ? 'Preparing your character slot' : 'Preparing your Gate Pass'), `Getting a fresh ${ui.symbol}/USD quote before you send anything.`);
      const requestedPlanId = selectedPlanId;
      try {
        const result = await post(currentSession, { op: 'quote', product, chain, plan: requestedPlanId, payerAddress: chainWallets[chain] });
        currentSession = result.session;
        if (payChain !== chain) return;
        if (requestedPlanId !== selectedPlanId) {
          chainQuoteLoading = false;
          return loadChainQuote();
        }
        quote = result.data;
        chainRates[chain] = Number(quote.usdPrice) || chainRates[chain];
        livePrice.textContent = `1 ${ui.symbol} = $${priceText(Number(quote.usdPrice))} USD`;
        quoteExpiry.textContent = `${quote.priceSource || 'Crypto.com'} · Quote valid until ${dateLabel(quote.expiresAt)}`;
        amount.textContent = `${quote.amount} ${ui.symbol}`;
        amountLabel.textContent = `Exact ${ui.symbol} amount · $${Number(quote.usdAmount).toFixed(2)} total`;
        payNow.disabled = false;
        payNow.textContent = membershipBuyLabel();
        payNow.title = `Approve the exact quoted ${ui.symbol} amount in ${ui.wallet}.`;
        setWatch(`Ready to send ${ui.symbol}`, `Paying from ${shortWallet(chainWallets[chain])}. Select ${BUY} and approve the transfer — the payment reference is attached so your pass activates automatically.`);
      } catch (error) {
        if (payChain !== chain) return;
        quote = null;
        payNow.disabled = false;
        payNow.textContent = membershipBuyLabel();
        setWatch('Could not load a live quote', error.message || `The live ${ui.symbol} price service is temporarily unavailable. No payment has been requested.`, true);
      } finally {
        chainQuoteLoading = false;
        refresh.disabled = false;
      }
    };
    const scheduleChainPoll = (delay) => {
      if (settled || !paymentHash) return;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(checkPayment, delay);
    };
    const checkChainPayment = async () => {
      const chain = payChain;
      const ui = CHAIN_UI[chain];
      if (settled || pollInFlight || !paymentHash) return;
      pollInFlight = true;
      pollCount += 1;
      checkNow.disabled = true;
      checkNow.textContent = `Checking ${ui.name}…`;
      let again = true;
      try {
        const result = await post(currentSession, { op: 'watch', chain, txHash: paymentHash });
        currentSession = result.session;
        if (payChain !== chain) { again = false; return; }
        if (activatedText(result.data)) {
          again = false;
          forgetPending();
          try {
            const checked = await post(currentSession, { op: 'status' });
            currentSession = checked.session;
            liveStatus = checked.data;
            paintAccountStatus();
          } catch { /* keep liveStatus */ }
          setWatch(ACTIVATED, liveStatus.expiresAt
            ? `Your membership is active until ${dateLabel(liveStatus.expiresAt)}.`
            : activatedText(result.data));
          checkNow.textContent = 'Payment confirmed';
          if (!startedActive) setTimeout(() => finish(settledValue(result.data)), 1400);
          return;
        }
        setWatch(
          `Watching the ${ui.name} chain`,
          pollCount > 1
            ? 'Your transfer is not confirmed yet. We’ll keep checking in the background.'
            : 'Waiting for the network to confirm your transfer. You can leave this open while we keep watching.',
        );
      } catch (error) {
        if (payChain !== chain) { again = false; return; }
        const message = error.message || '';
        if (/taking a moment|took too long|could not be reached|temporarily/i.test(message)) {
          setWatch('Still watching for your payment', `${ui.name} is taking a moment to respond. We’ll retry automatically.`, true);
        } else {
          again = false;
          forgetPending();
          paymentHash = '';
          setWatch('Payment could not be matched', message || 'This transaction does not pay a quote for this account.', true);
          payNow.textContent = membershipBuyLabel();
          payNow.disabled = false;
        }
      } finally {
        pollInFlight = false;
        if (checkNow.textContent !== 'Payment confirmed') {
          checkNow.disabled = !paymentHash;
          checkNow.textContent = 'Check for payment now';
        }
        if (again) scheduleChainPoll(pollCount > 24 ? 15000 : 5000);
      }
    };
    const payWithChain = async () => {
      const chain = payChain;
      const ui = CHAIN_UI[chain];
      paymentInFlight = true;
      payNow.disabled = true;
      refresh.disabled = true;
      checkNow.disabled = true;
      try {
        if (!chainWallets[chain]) {
          payNow.textContent = 'Connecting wallet…';
          setWatch(`Connect ${ui.wallet}`, `Approve the connection in ${ui.wallet}. Nothing is sent yet — you will see the exact ${ui.symbol} amount first.`);
          chainWallets[chain] = chain === 'cro' ? await connectCronosWallet() : await connectSolanaWallet();
          paymentInFlight = false;
          await loadChainQuote();
          return;
        }
        if (!quote || quote.chain !== chain) {
          paymentInFlight = false;
          await loadChainQuote();
          return;
        }
        payNow.textContent = 'Approve in your wallet…';
        setWatch(`Approve your payment in ${ui.wallet}`, `Review the ${quote.amount} ${ui.symbol} transfer to the Monster Gate membership vault. Your wallet will ask you to sign it.`);
        paymentHash = chain === 'cro'
          ? await sendCronosPayment(quote, chainWallets.cro)
          : await sendSolanaPayment(quote, chainWallets.sol, async () => (await post(currentSession, { op: 'blockhash', chain: 'sol' })).data);
        rememberPending(currentSession, chain, paymentHash, product);
        payNow.textContent = 'Payment sent';
        setWatch('Transfer broadcast — verifying', `Your signed transaction was submitted. We are waiting for ${ui.name} confirmation before activating access.`);
        scheduleChainPoll(2000);
      } catch (error) {
        setWatch('Payment not sent', error?.message || 'The payment could not be signed.', true);
        payNow.textContent = membershipBuyLabel();
      } finally {
        paymentInFlight = false;
        if (!settled && !paymentHash && payNow.textContent !== `Preparing ${ui.symbol} quote…`) payNow.disabled = false;
        refresh.disabled = false;
        checkNow.disabled = !paymentHash;
      }
    };

    const renderChain = () => {
      const ui = CHAIN_UI[payChain];
      chainButtons.forEach((button, id) => {
        const on = id === payChain;
        button.classList.toggle('selected', on);
        button.setAttribute('aria-checked', String(on));
      });
      card.dataset.chain = payChain;
      headLogo.replaceChildren(payChain === 'klv' ? klvLogoImg(22, 'mg-gatepass-klv') : tokenLogoImg(payChain, 22, 'mg-gatepass-klv'));
      amountLogo.replaceChildren(payChain === 'klv' ? klvLogoImg(30, 'mg-gatepass-klv lg') : tokenLogoImg(payChain, 30, 'mg-gatepass-klv lg'));
      amount.textContent = `— ${ui.symbol}`;
      amountLabel.textContent = `Estimated ${ui.symbol} payment`;
      livePrice.textContent = `Fetching live ${ui.symbol} price…`;
      quoteExpiry.textContent = ui.source;
    };
    const startKlv = () => {
      if (status.walletAddress) {
        loadQuote();
      } else {
        loadRate();
        payNow.disabled = false;
        payNow.textContent = membershipBuyLabel();
        payNow.title = `View the live KLV estimate above, then select ${BUY} to connect your wallet and pay.`;
        checkNow.disabled = true;
        refresh.disabled = false;
        setWatch(isSlot ? 'Ready to buy a slot' : 'Ready to buy membership', `Your live KLV amount is shown above. Select ${BUY} when you are ready to connect Klever Wallet and approve payment.`);
      }
    };
    const startChain = () => {
      renderChain();
      if (payChain === 'klv') return startKlv();
      const ui = CHAIN_UI[payChain];
      loadChainRate();
      if (paymentHash) {
        payNow.disabled = true;
        payNow.textContent = 'Payment sent';
        checkNow.disabled = false;
        setWatch('Checking your earlier payment', `We found a ${ui.symbol} payment you sent from this device and are confirming it on ${ui.name}.`);
        checkChainPayment();
        return;
      }
      payNow.disabled = false;
      payNow.textContent = membershipBuyLabel();
      payNow.title = `See the live ${ui.symbol} estimate above, then select ${BUY} to connect ${ui.wallet} and pay.`;
      checkNow.disabled = true;
      refresh.disabled = false;
      setWatch(`Ready to pay in ${ui.symbol}`, `Your live ${ui.symbol} amount is shown above. Select ${BUY} to connect ${ui.wallet} and approve the payment on ${ui.name}.`);
      if (chainWallets[payChain]) loadChainQuote();
    };
    const switchChain = (id) => {
      if (id === payChain || settled || paymentInFlight || !CHAIN_UI[id]) return;
      if (pollTimer) clearTimeout(pollTimer);
      payChain = id;
      storePayChain(id);
      quote = null;
      paymentHash = '';
      pollCount = 0;
      estimatedKlvAmount = '';
      startChain();
    };

    payNow.addEventListener('click', async () => {
      if (settled || paymentInFlight) return;
      if (payChain !== 'klv') {
        await payWithChain();
        return;
      }
      if (!status.walletAddress) {
        paymentInFlight = true;
        payNow.disabled = true;
        payNow.textContent = 'Connecting wallet…';
        setWatch('Connect your Klever wallet to pay', 'Your live KLV amount is already shown above. Klever Wallet will ask you to approve linking this wallet to your game account before payment.');
        try {
          currentSession = await linkKleverWallet(currentSession);
          const refreshed = await post(currentSession, { op: 'status' });
          currentSession = refreshed.session;
          status.walletAddress = refreshed.data.walletAddress || currentSession.kleverAddress || '';
          if (!status.walletAddress) throw new Error('The wallet was not linked to this game account. Please try again.');
          currentSession = saveAccount({ ...currentSession, kleverAddress: status.walletAddress });
          setWatch('Wallet linked', `Preparing your exact KLV payment amount. Select ${BUY} again to approve the transfer.`);
          await loadQuote();
        } catch (error) {
          setWatch('Wallet not linked', error.message || 'Klever Wallet could not be linked. Please try again.', true);
        } finally {
          paymentInFlight = false;
          if (!settled) {
            payNow.disabled = false;
            payNow.textContent = membershipBuyLabel();
          }
        }
        return;
      }
      if (!quote) {
        await loadQuote();
        return;
      }
      paymentInFlight = true;
      payNow.disabled = true;
      refresh.disabled = true;
      checkNow.disabled = true;
      payNow.textContent = 'Approve in Klever Wallet…';
      setWatch('Approve your payment in Klever Wallet', `Review the ${quote.klvAmount} KLV transfer to the Monster Gate membership vault. Your wallet will ask you to sign it.`);
      try {
        paymentHash = await sendSignedKlvTransfer(quote, status.walletAddress);
        payNow.textContent = 'Payment sent';
        setWatch('Transfer broadcast — verifying', 'Your signed transaction was submitted. We are waiting for Klever mainnet confirmation before activating access.');
        schedulePoll(1000);
        checkPayment();
      } catch (error) {
        const message = error?.message || 'The payment could not be signed.';
        setWatch('Payment not sent', message, true);
        payNow.textContent = membershipBuyLabel();
        payNow.disabled = false;
      } finally {
        paymentInFlight = false;
        refresh.disabled = false;
        if (quote && !paymentHash) checkNow.disabled = false;
      }
    });
    checkNow.addEventListener('click', () => {
      if (pollTimer) clearTimeout(pollTimer);
      checkPayment();
    });
    refresh.addEventListener('click', () => {
      if (payChain !== 'klv') return chainWallets[payChain] ? loadChainQuote() : loadChainRate();
      return status.walletAddress ? loadQuote() : loadRate();
    });
    close.addEventListener('click', () => finish(false));
    overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(false); });

    paymentPanel.append(priceGrid, tokenLine, amountLabel, amountRow, watch, actions, footnote, payWith);
    card.append(close, head, title, ...(isSlot ? [] : [statusBox]), intro, ...(isSlot ? [] : [codePanel, referPanel]), paymentPanel);
    if (isSlot) priceGrid.classList.add('single');
    overlay.append(card);
    document.body.append(overlay);
    paintAccountStatus();
    document.addEventListener('keydown', onKeyDown);
    startChain();
  });
}

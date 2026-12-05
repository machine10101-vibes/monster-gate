/**
 * Referral page (Settings → Refer & Earn).
 *
 * Shows the player's referral link, the hunters who joined through it, what they have earned, and the
 * payout wallets the 5% is sent to. A fee is paid in the token the referred player used, and only when a
 * payout wallet for that token is connected at the moment the payment confirms.
 */
import './referral.css';
import { membershipRequest } from '../wallet/membership.js';
import { connectCronosWallet, connectSolanaWallet } from '../wallet/chainPay.js';
import { connectWallet as connectKleverExtension } from '../wallet/klever.js';
import { TOKENS, tokenLogoImg } from '../ui/tokenLogos.js';
import { referralLink } from './capture.js';

const CHAINS = ['klv', 'cro', 'sol'];
const WALLET_HINT = {
  klv: 'Klever Wallet extension or app',
  cro: 'MetaMask, Crypto.com Onchain or any Cronos (EVM) wallet',
  sol: 'Phantom, Solflare or any Solana wallet',
};
const ADDRESS_HINT = { klv: 'klv1…', cro: '0x…', sol: 'Solana address' };

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}
function button(text, className = 'mg-btn') {
  const b = el('button', className, text);
  b.type = 'button';
  return b;
}
const usd = (n) => `$${(Number(n) || 0).toFixed(2)}`;
const short = (a) => (a && a.length > 16 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a || '');
const day = (v) => {
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString() : '';
};

async function connectPayoutWallet(chain) {
  if (chain === 'cro') return connectCronosWallet({ switchChain: false });
  if (chain === 'sol') return connectSolanaWallet();
  const { address } = await connectKleverExtension();
  return address;
}

export function mountReferralPage(body, game) {
  const root = el('div', 'mg-referral');
  body.appendChild(root);
  let data = null;
  let session = game.wallet;
  let busy = false;

  const request = async (payload) => {
    const result = await membershipRequest(session, payload);
    session = result.session;
    return result.data;
  };

  const status = el('p', 'mg-referral-status', 'Loading your referrals…');
  root.append(status);

  const render = () => {
    root.replaceChildren();
    const intro = el('section', 'mg-referral-intro mg-frame');
    intro.append(
      el('h3', 'mg-title', `Refer hunters · earn ${data.rate}%`),
      el('p', '', `Share your link. When a hunter who joins through it buys a Gate Pass, you earn ${data.rate}% of their payment, in the token they paid with.`),
      el('p', 'mg-referral-warn', 'Fees go to your payout wallet for that token. If no wallet is connected for the token they pay in, that fee is missed.'),
    );
    const linkRow = el('div', 'mg-referral-linkrow');
    const link = el('input', 'mg-referral-link');
    link.type = 'text';
    link.readOnly = true;
    link.value = referralLink(data.code);
    link.setAttribute('aria-label', 'Your referral link');
    link.addEventListener('focus', () => link.select());
    const copy = button('Copy link');
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link.value);
        game.hud?.toast?.('Referral link copied.', 1600);
      } catch {
        link.select();
        game.hud?.toast?.('Select the link and copy it.', 2000);
      }
    };
    linkRow.append(link, copy);
    if (typeof navigator !== 'undefined' && navigator.share) {
      const share = button('Share', 'mg-btn quiet');
      share.onclick = () => navigator.share({ title: 'Monster Gate', text: 'Join me in Monster Gate!', url: link.value }).catch(() => {});
      linkRow.append(share);
    }
    intro.append(linkRow, el('small', 'mg-referral-code', `Code ${data.code}`));

    // Totals
    const t = data.totals;
    const stats = el('section', 'mg-referral-stats');
    const stat = (label, value, hint) => {
      const card = el('div', 'mg-referral-stat');
      card.append(el('span', '', label), el('b', '', value));
      if (hint) card.append(el('small', '', hint));
      return card;
    };
    stats.append(
      stat('Hunters referred', String(t.referees), `${t.activeReferees} with an active Gate Pass`),
      stat('Total earned', usd(t.earnedUsd), `${t.payments} referral payments`),
      stat('Received', usd(t.paidUsd), 'Sent to your wallets'),
      stat('Awaiting payout', usd(t.pendingUsd), 'Sent by the guild in batches'),
    );
    if (t.forfeitedUsd > 0) stats.append(stat('Missed', usd(t.forfeitedUsd), 'No payout wallet for that token'));
    const tokens = el('div', 'mg-referral-tokens');
    for (const chain of CHAINS) {
      const row = el('div', 'mg-referral-token');
      const sums = t.byChain[chain];
      row.append(tokenLogoImg(chain, 22, 'mg-referral-logo'),
        el('b', '', TOKENS[chain].symbol),
        el('span', '', `Received ${sums.paid} · Pending ${sums.pending}`));
      tokens.append(row);
    }
    stats.append(tokens);

    // Payout wallets
    const wallets = el('section', 'mg-referral-wallets mg-frame');
    wallets.append(el('h3', 'mg-title', 'Payout wallets'),
      el('p', 'mg-referral-note', 'Connect the wallet you want each token’s referral fees sent to. You can change it any time.'));
    for (const chain of CHAINS) wallets.append(walletRow(chain));

    // Referees
    const people = el('section', 'mg-referral-people mg-frame');
    people.append(el('h3', 'mg-title', `Your referrals (${data.referees.length})`));
    if (!data.referees.length) {
      people.append(el('p', 'mg-referral-note', 'No one has joined through your link yet. Share it with friends and guildmates.'));
    } else {
      const list = el('ul', 'mg-referral-list');
      for (const r of data.referees) {
        const li = el('li');
        const who = el('div', 'mg-referral-who');
        who.append(el('b', '', r.name), el('small', '', `Joined ${day(r.joinedAt)}`));
        const pass = el('span', `mg-referral-pass ${r.active ? 'on' : 'off'}`, r.active ? 'Gate Pass active' : 'No Gate Pass');
        const earnedText = r.earnedUsd > 0 ? `${usd(r.earnedUsd)} earned` : r.forfeitedUsd > 0 ? `${usd(r.forfeitedUsd)} missed` : 'No payments yet';
        const earned = el('span', `mg-referral-earned${r.earnedUsd > 0 ? '' : ' none'}`, earnedText);
        if (r.forfeitedUsd > 0) earned.title = `${usd(r.forfeitedUsd)} missed (no payout wallet for that token)`;
        li.append(who, pass, earned);
        list.append(li);
      }
      people.append(list);
    }

    // History
    const sections = [intro, stats, wallets, people];
    if (data.history.length) {
      const hist = el('section', 'mg-referral-history mg-frame');
      hist.append(el('h3', 'mg-title', 'Referral payments'));
      const list = el('ul', 'mg-referral-list');
      for (const h of data.history) {
        const li = el('li');
        const what = el('div', 'mg-referral-who');
        what.append(el('b', '', `${h.amount} ${h.symbol}`), el('small', '', `${usd(h.usd)} · from ${h.from} · ${day(h.at)}`));
        const label = h.status === 'paid' ? 'Received' : h.status === 'pending' ? 'Awaiting payout' : `Missed — connect a ${h.symbol} wallet`;
        li.append(tokenLogoImg(h.chain, 20, 'mg-referral-logo'), what, el('span', `mg-referral-pass ${h.status}`, label));
        list.append(li);
      }
      hist.append(list);
      sections.push(hist);
    }
    root.append(...sections);
  };

  const walletRow = (chain) => {
    const token = TOKENS[chain];
    const row = el('div', 'mg-referral-wallet');
    const current = data.payout[chain];
    const info = el('div', 'mg-referral-who');
    info.append(el('b', '', `${token.symbol} · ${token.name}`),
      el('small', current ? 'mg-referral-addr' : 'mg-referral-missing', current ? short(current) : 'Not connected — fees paid in ' + token.symbol + ' would be missed'));
    if (current) info.lastChild.title = current;
    const actions = el('div', 'mg-referral-actions');
    const err = el('p', 'account-error');
    err.setAttribute('role', 'alert');
    const save = async (address) => {
      if (busy) return;
      busy = true;
      err.textContent = '';
      try {
        const result = await request({ op: 'referral-payout', payout: { [chain]: address } });
        data.payout = result.payout;
        game.hud?.toast?.(address ? `${token.symbol} payout wallet saved.` : `${token.symbol} payout wallet removed.`, 2000);
        render();
      } catch (e) {
        err.textContent = e.message || 'The wallet could not be saved.';
      } finally {
        busy = false;
      }
    };
    const connect = button(current ? 'Change' : 'Connect wallet');
    connect.title = `Connect ${WALLET_HINT[chain]}`;
    connect.onclick = async () => {
      if (busy) return;
      err.textContent = '';
      connect.disabled = true;
      try {
        const address = await connectPayoutWallet(chain);
        await save(address);
      } catch (e) {
        err.textContent = e.message || 'The wallet could not be connected.';
      } finally {
        connect.disabled = false;
      }
    };
    actions.append(connect);
    if (chain === 'klv' && data.linkedKlever && data.linkedKlever !== current) {
      const linked = button('Use linked wallet', 'mg-btn quiet');
      linked.onclick = () => save(data.linkedKlever);
      actions.append(linked);
    }
    const paste = button('Enter address', 'mg-btn quiet');
    const pasteRow = el('div', 'mg-referral-paste hidden');
    const input = el('input', 'mg-referral-input');
    input.type = 'text';
    input.placeholder = ADDRESS_HINT[chain];
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', `${token.symbol} payout address`);
    const ok = button('Save');
    ok.onclick = () => input.value.trim() && save(input.value.trim());
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok.click(); });
    pasteRow.append(input, ok);
    paste.onclick = () => {
      pasteRow.classList.toggle('hidden');
      if (!pasteRow.classList.contains('hidden')) input.focus();
    };
    actions.append(paste);
    if (current) {
      const remove = button('Remove', 'mg-btn quiet');
      remove.onclick = () => save(null);
      actions.append(remove);
    }
    row.append(tokenLogoImg(chain, 30, 'mg-referral-logo'), info, actions, pasteRow, err);
    return row;
  };

  const load = async () => {
    try {
      data = await request({ op: 'referral' });
      render();
    } catch (e) {
      status.textContent = e.message || 'Your referrals could not be loaded.';
      const retry = button('Retry');
      retry.onclick = () => {
        retry.remove();
        status.textContent = 'Loading your referrals…';
        load();
      };
      root.append(retry);
    }
  };
  if (game.wallet?.kind !== 'email' || !game.wallet?.userId) {
    status.textContent = 'Sign in with your game account to get your referral link.';
  } else {
    load();
  }
}

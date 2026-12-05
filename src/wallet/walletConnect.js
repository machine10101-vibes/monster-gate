/**
 * Mobile wallets for CRO and SOL payments.
 *
 * A desktop browser has the wallet as an extension (window.ethereum / window.solana). A phone browser does not, so:
 *  - CRO: WalletConnect opens the Crypto.com Onchain (or MetaMask) app to approve the connection and the payment,
 *    then the player comes back to the game. Needs a free WalletConnect (Reown) project id below.
 *  - Both chains: "Open in <wallet> app" links load Monster Gate inside the wallet app's own browser, where the
 *    wallet is injected like an extension.
 */
import './walletSheet.css';

/** Free project id from cloud.reown.com (allowed domains: monstergate.online). Public by design. Empty = off. */
export const WALLETCONNECT_PROJECT_ID = '061ef467ee29d0de5b79dbb83ca2f6bb';

const WC_VERSION = '2.17.0';
const WC_SOURCES = [
  `https://esm.sh/@walletconnect/ethereum-provider@${WC_VERSION}?bundle&target=es2022`,
  `https://cdn.jsdelivr.net/npm/@walletconnect/ethereum-provider@${WC_VERSION}/+esm`,
];
const CRONOS_RPC = 'https://evm.cronos.org';
const LAST_WALLET_KEY = 'mg-wc-wallet';

/** Wallet apps that take a WalletConnect link on a phone. `open` brings the app forward to approve a request. */
export const WC_WALLETS = Object.freeze([
  // Links from the WalletConnect wallet directory: Crypto.com Onchain is dfw:// and https://wallet.crypto.com/deeplink.
  // The web (universal) link opens the app on iOS and Android, or its store page when it is not installed.
  Object.freeze({ id: 'onchain', name: 'Crypto.com Onchain', link: (uri) => `https://wallet.crypto.com/deeplink/wc?uri=${encodeURIComponent(uri)}`, open: 'dfw://' }),
  Object.freeze({ id: 'metamask', name: 'MetaMask', link: (uri) => `https://metamask.app.link/wc?uri=${encodeURIComponent(uri)}`, open: 'metamask://' }),
]);

export function isMobileDevice(nav = typeof navigator === 'undefined' ? null : navigator) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  // iPadOS reports a desktop Safari user agent.
  return /Macintosh/i.test(ua) && Number(nav.maxTouchPoints) > 1;
}

export const walletConnectEnabled = () => /^[0-9a-f]{32}$/i.test(WALLETCONNECT_PROJECT_ID);

/** Links that open this page inside a wallet app's browser. */
export function openInWalletLinks(chain, href = typeof location === 'undefined' ? '' : location.href) {
  const url = String(href || '');
  const bare = url.replace(/^https?:\/\//i, '');
  const origin = (() => { try { return new URL(url).origin; } catch { return url; } })();
  if (chain === 'sol') {
    return [
      { label: 'Open in Phantom', href: `https://phantom.app/ul/browse/${encodeURIComponent(url)}?ref=${encodeURIComponent(origin)}` },
      { label: 'Open in Solflare', href: `https://solflare.com/ul/v1/browse/${encodeURIComponent(url)}?ref=${encodeURIComponent(origin)}` },
    ];
  }
  return [{ label: 'Open in MetaMask', href: `https://link.metamask.io/dapp/${bare}` }];
}

// ---------------------------------------------------------------------------------------------------
// A small bottom sheet with tap targets. Wallet links must be real taps (anchors), or mobile Safari blocks them.

export function walletSheet({ title, text, buttons = [], note = '', onCancel } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'mg-wsheet-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  const card = document.createElement('div');
  card.className = 'mg-wsheet';
  const h = document.createElement('h3');
  h.textContent = title || 'Open your wallet';
  const p = document.createElement('p');
  p.textContent = text || '';
  card.append(h, p);
  const list = document.createElement('div');
  list.className = 'mg-wsheet-list';
  for (const b of buttons) {
    if (b.copy) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mg-wsheet-btn quiet';
      btn.textContent = b.label;
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(b.copy); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy failed'; }
      });
      list.append(btn);
      continue;
    }
    const a = document.createElement('a');
    a.className = 'mg-wsheet-btn';
    a.href = b.href;
    a.rel = 'noopener';
    a.textContent = b.label;
    if (b.onTap) a.addEventListener('click', () => b.onTap());
    list.append(a);
  }
  card.append(list);
  if (note) {
    const n = document.createElement('p');
    n.className = 'mg-wsheet-note';
    n.textContent = note;
    card.append(n);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'mg-wsheet-cancel';
  cancel.textContent = 'Cancel';
  card.append(cancel);
  overlay.append(card);
  let open = true;
  const close = () => { if (open) { open = false; overlay.remove(); } };
  cancel.addEventListener('click', () => { close(); onCancel?.(); });
  document.body.append(overlay);
  return { close };
}

/** Phone with no injected wallet: offer to open Monster Gate in a wallet app's browser. */
export function showOpenInWallet(chain) {
  const crypto = chain !== 'sol';
  walletSheet({
    title: crypto ? 'Pay with your Cronos wallet' : 'Pay with your Solana wallet',
    text: crypto
      ? 'Your phone browser has no wallet built in. Open Monster Gate inside your wallet app to pay.'
      : 'Your phone browser has no wallet built in. Open Monster Gate inside Phantom or Solflare to pay.',
    buttons: openInWalletLinks(chain),
    note: crypto
      ? 'Crypto.com Onchain: open the app, tap the Dapps browser, enter monstergate.online and sign in there.'
      : 'You will sign in to Monster Gate again inside the wallet app.',
  });
}

// ---------------------------------------------------------------------------------------------------
// WalletConnect (CRO on phones)

let wcModule;
async function loadWalletConnect() {
  if (!wcModule) {
    wcModule = (async () => {
      let lastError;
      for (const source of WC_SOURCES) {
        try {
          const mod = await import(/* @vite-ignore */ source);
          const EthereumProvider = mod.EthereumProvider || mod.default?.EthereumProvider || mod.default;
          if (EthereumProvider?.init) return EthereumProvider;
        } catch (error) {
          lastError = error;
        }
      }
      const error = new Error('Mobile wallet support could not be loaded. Check your connection or content blocker, then try again.');
      error.cause = lastError;
      throw error;
    })();
  }
  try {
    return await wcModule;
  } catch (error) {
    wcModule = null;
    throw error;
  }
}

let wcProvider = null;
async function walletConnectProvider() {
  if (wcProvider) return wcProvider;
  const EthereumProvider = await loadWalletConnect();
  const origin = typeof location === 'undefined' ? 'https://monstergate.online' : location.origin;
  wcProvider = await EthereumProvider.init({
    projectId: WALLETCONNECT_PROJECT_ID,
    chains: [25],
    showQrModal: false,
    rpcMap: { 25: CRONOS_RPC },
    methods: ['eth_sendTransaction', 'personal_sign'],
    events: ['accountsChanged', 'chainChanged'],
    metadata: {
      name: 'Monster Gate',
      description: 'Gate Pass and character slots for Monster Gate',
      url: origin,
      icons: [`${origin}/brand/icon-192.png`],
    },
  });
  return wcProvider;
}

const lastWallet = () => {
  try { return WC_WALLETS.find((w) => w.id === localStorage.getItem(LAST_WALLET_KEY)) || WC_WALLETS[0]; } catch { return WC_WALLETS[0]; }
};
const rememberWallet = (id) => { try { localStorage.setItem(LAST_WALLET_KEY, id); } catch { /* private mode */ } };

const cancelled = () => Object.assign(new Error('The request was cancelled in your wallet. Nothing was sent.'), { code: 4001 });

/** Connect a phone wallet over WalletConnect. Resolves to an EIP-1193 provider on Cronos. */
export async function connectWalletConnect() {
  const provider = await walletConnectProvider();
  if (provider.session && Array.isArray(provider.accounts) && provider.accounts.length) return provider;
  let sheet = null;
  let stop;
  const stopped = new Promise((_, reject) => { stop = () => reject(cancelled()); });
  const onUri = (uri) => {
    sheet?.close();
    sheet = walletSheet({
      title: 'Connect your Cronos wallet',
      text: 'Tap your wallet app and approve the connection, then come back to Monster Gate.',
      buttons: [
        ...WC_WALLETS.map((w) => ({ label: `Open ${w.name}`, href: w.link(uri), onTap: () => rememberWallet(w.id) })),
        { label: 'Copy connection link', copy: uri },
      ],
      onCancel: stop,
    });
  };
  provider.on('display_uri', onUri);
  try {
    await Promise.race([provider.connect(), stopped]);
  } finally {
    provider.removeListener?.('display_uri', onUri);
    sheet?.close();
  }
  return provider;
}

/** Run a wallet request over WalletConnect with a button that brings the wallet app forward to approve it. */
export async function walletConnectRequest(provider, args, { title = 'Approve in your wallet', text = 'Open your wallet app to approve, then come back here.' } = {}) {
  const w = lastWallet();
  let stop;
  const stopped = new Promise((_, reject) => { stop = () => reject(cancelled()); });
  const sheet = walletSheet({ title, text, buttons: [{ label: `Open ${w.name}`, href: w.open }], onCancel: stop });
  try {
    return await Promise.race([provider.request(args), stopped]);
  } finally {
    sheet.close();
  }
}

export function isWalletConnect(provider) {
  return !!provider && provider === wcProvider;
}

/**
 * DASH payments from the DashPay mobile wallet.
 *
 * DashPay cannot be connected to a web page and cannot attach a memo, so a DASH payment works like a shop till:
 * the server gives an exact amount no other open quote has (see create_dash_quote), the player sends that amount
 * to the vault from DashPay (a dash: link opens DashPay on the phone; on a computer they scan the QR code), and
 * the server watches the vault for an output of exactly that amount. The player never has to copy a transaction id.
 */
export const DASH_VAULT = 'XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB';
const DASH_TXID = /^[0-9a-f]{64}$/i;

/** Does a DASH quote from the server pay the vault this client knows, with a usable payment link? */
export function checkDashQuote(quote) {
  if (quote?.receiverAddress !== DASH_VAULT) throw new Error('The DASH quote names an unknown vault. Refresh the quote.');
  if (!/^\d+\.\d{8}$/.test(String(quote?.amount || ''))) throw new Error('The DASH quote is invalid. Refresh the quote and try again.');
  const uri = String(quote?.paymentUri || '');
  if (uri !== `dash:${DASH_VAULT}?amount=${quote.amount}`) throw new Error('The DASH quote is invalid. Refresh the quote and try again.');
  return uri;
}

/** A pasted DashPay transaction id, lowercased, or '' when it is not one. */
export function cleanDashTxid(value) {
  const text = String(value ?? '').trim();
  return DASH_TXID.test(text) ? text.toLowerCase() : '';
}

/**
 * Is this a phone or tablet, where a dash: link opens DashPay? Same test as walletConnect.js isMobileDevice, kept
 * here so this module loads without the WalletConnect sheet's stylesheet.
 */
export function dashOnPhone(nav = typeof navigator === 'undefined' ? null : navigator) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && Number(nav.maxTouchPoints) > 1;
}

let qrModule;
/** Loaded only when a player pays in DASH on a computer. Retries across two ESM hosts, like the other wallets. */
async function loadQr() {
  if (!qrModule) {
    const sources = [
      'https://esm.sh/qrcode-generator@1.4.4',
      'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm',
    ];
    qrModule = (async () => {
      let lastError;
      for (const source of sources) {
        try {
          const mod = await import(/* @vite-ignore */ source);
          const make = mod.default || mod.qrcode || mod;
          if (typeof make === 'function') return make;
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError || new Error('QR code support could not be loaded.');
    })();
  }
  try {
    return await qrModule;
  } catch (error) {
    qrModule = null;
    throw error;
  }
}

/**
 * An <img> QR code of the payment link for DashPay's scanner, or null when the QR library could not load (the
 * address and amount are always shown beside it, so the player can still pay).
 */
export async function dashQrImage(uri, size = 168) {
  try {
    const qrcode = await loadQr();
    const qr = qrcode(0, 'M');
    qr.addData(uri);
    qr.make();
    const cells = qr.getModuleCount() + 8;
    const img = document.createElement('img');
    img.src = qr.createDataURL(Math.max(2, Math.floor(size / cells)), 4);
    img.width = size;
    img.height = size;
    img.alt = 'QR code: scan with DashPay to pay';
    img.className = 'mg-gatepass-dashqr-img';
    return img;
  } catch {
    return null;
  }
}

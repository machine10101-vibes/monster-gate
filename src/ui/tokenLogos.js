/**
 * Payment token logos for the Gate Pass "Pay with" buttons and the referral page.
 *
 * KLV uses the real KleverScan logo (public/brand/klv-logo.png). DASH loads public/brand/dash-logo.png. CRO and SOL load the official token logos
 * from public/brand/cro-logo.png and public/brand/sol-logo.png — drop the files from the Cronos and Solana
 * brand kits there. Until a file is present the button shows a plain token badge instead of a broken image.
 */
import './tokenLogos.css';
import { klvLogoImg } from './klvLogo.js';

export const TOKENS = Object.freeze({
  klv: Object.freeze({ id: 'klv', symbol: 'KLV', name: 'Klever', file: 'klv-logo.png' }),
  cro: Object.freeze({ id: 'cro', symbol: 'CRO', name: 'Cronos', file: 'cro-logo.png' }),
  sol: Object.freeze({ id: 'sol', symbol: 'SOL', name: 'Solana', file: 'sol-logo.png' }),
  dash: Object.freeze({ id: 'dash', symbol: 'DASH', name: 'Dash', file: 'dash-logo.png' }),
});

function brandBase() {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  return `${base.endsWith('/') ? base : `${base}/`}brand/`;
}

export function tokenLogoSrc(chain) {
  const token = TOKENS[chain] || TOKENS.klv;
  return `${brandBase()}${token.file}`;
}

function badge(token, size, cls) {
  const el = document.createElement('span');
  el.className = `${cls} mg-token-badge mg-token-badge-${token.id}`;
  el.textContent = token.symbol;
  el.setAttribute('aria-label', token.symbol);
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.fontSize = `${Math.max(7, Math.round(size * 0.32))}px`;
  return el;
}

/** An <img> of the token logo (or a token badge if the logo file is missing). */
export function tokenLogoImg(chain, size = 22, cls = 'mg-token-logo') {
  const token = TOKENS[chain] || TOKENS.klv;
  if (token.id === 'klv') return klvLogoImg(size, cls);
  const img = document.createElement('img');
  img.className = cls;
  img.src = tokenLogoSrc(token.id);
  img.alt = token.symbol;
  img.width = size;
  img.height = size;
  img.decoding = 'async';
  img.addEventListener('error', () => img.replaceWith(badge(token, size, cls)), { once: true });
  return img;
}

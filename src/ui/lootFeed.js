/**
 * "Loot received" entries: a 3D picture, item name and explicit quantity, stacked on the left
 * above the chat window. Entries have no panel, box or background and fade after a few seconds.
 */
import { renderThumbNow, sharp } from './catalog.js';
import { MATERIALS, gearById } from '../data/catalog.js';
import { GOODS } from '../data/gathering.js';

const LIFE_MS = 4200;
const MAX_CARDS = 4;
const FALLBACK_BOTTOM = 190;

let host = null;

/** Thumbnail spec for an item the hunter can receive, or null if it is not a known item. */
export function lootSpec(kind, id) {
  if (kind === 'gear') {
    const g = gearById(id);
    if (!g) return null;
    return { kind: g.type === 'weapon' ? 'weapon' : 'armor', id };
  }
  if (kind === 'good' && GOODS[id]) return { kind: 'good', id };
  if (kind === 'material' && MATERIALS[id]) return { kind: 'material', id };
  return null;
}

function nameOf(kind, id) {
  if (kind === 'gear') return gearById(id)?.name || id;
  if (kind === 'good') return GOODS[id]?.name || id;
  return MATERIALS[id]?.name || id;
}

function ensureHost() {
  if (host || typeof document === 'undefined') return host;
  host = document.createElement('div');
  host.id = 'loot-feed';
  host.className = 'pe';
  host.setAttribute('aria-live', 'polite');
  // Inside the HUD so it shares the chat's stacking order (the chat sits in #hud at z-index 19).
  (document.getElementById('hud') || document.body).appendChild(host);
  return host;
}

/**
 * Puts the on-screen notice line (#toast) in the same lower-left column as the received items, so
 * both read as plain text in one spot above the chat. Called whenever a notice is shown.
 */
export function mountToast() {
  const el = ensureHost();
  const toast = typeof document === 'undefined' ? null : document.getElementById('toast');
  if (!el || !toast) return;
  if (toast.parentElement !== el) el.appendChild(toast);
  placeAboveChat();
}

/** Keeps the stack directly above the chat window, wherever the layout put it. */
function placeAboveChat() {
  const el = ensureHost();
  if (!el) return;
  const chat = document.getElementById('world-chat');
  const r = chat?.getBoundingClientRect?.();
  if (r && r.width > 0) {
    el.style.left = `${Math.max(8, Math.round(r.left))}px`;
    el.style.bottom = `${Math.round(window.innerHeight - r.top + 8)}px`;
  } else {
    el.style.left = '8px';
    el.style.bottom = `${FALLBACK_BOTTOM}px`;
  }
}

/**
 * Shows an unboxed entry for an item just received. The amount is always shown as `x N`.
 * Never throws: a failed render still shows the name.
 */
export function noteLoot(kind, id, amount = 1) {
  if (typeof document === 'undefined') return;
  const el = ensureHost();
  const card = document.createElement('div');
  card.className = 'loot-card';
  const pic = document.createElement('div');
  pic.className = 'loot-pic';
  try {
    const spec = lootSpec(kind, id);
    const canvas = spec ? renderThumbNow(spec, sharp(112)) : null;
    if (canvas) {
      canvas.className = 'loot-canvas';
      pic.appendChild(canvas);
    }
  } catch {
    /* the name below still tells the hunter what arrived */
  }
  const label = document.createElement('div');
  label.className = 'loot-name';
  const n = Math.max(1, Math.floor(Number(amount) || 1));
  label.textContent = `${nameOf(kind, id)} x ${n}`;
  card.append(pic, label);
  el.appendChild(card);
  while (el.querySelectorAll('.loot-card').length > MAX_CARDS) el.querySelector('.loot-card').remove();
  placeAboveChat();
  setTimeout(() => card.classList.add('out'), LIFE_MS - 500);
  setTimeout(() => card.remove(), LIFE_MS);
}

/** Keep the stack above the chat when the window or the layout changes. */
if (typeof window !== 'undefined') window.addEventListener('resize', () => { if (host?.children.length) placeAboveChat(); });

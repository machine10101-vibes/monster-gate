import { GOODS } from '../data/gathering.js';
import { MATERIALS } from '../data/catalog.js';
import { renderThumb } from './catalog.js';

/** Small DOM helpers shared by the crafting menus (Forge, Fletching, Smithy). */

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

export function button(label, { go = false, disabled = false, cls = '', onClick } = {}) {
  const b = el('button', `cf-btn${go ? ' go' : ''}${cls ? ` ${cls}` : ''}`, esc(label));
  b.type = 'button';
  b.disabled = !!disabled;
  if (onClick) b.onclick = onClick;
  return b;
}

/** A row of big tabs. `defs` is [id, label, small]. */
export function tabRow(defs, active, onPick) {
  const row = el('div', 'cf-tabs');
  row.setAttribute('role', 'tablist');
  for (const [id, label, small] of defs) {
    const b = el('button', `cf-tab${id === active ? ' on' : ''}`, `<b>${esc(label)}</b>${small ? `<small>${esc(small)}</small>` : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === active ? 'true' : 'false');
    b.onclick = () => onPick(id);
    row.appendChild(b);
  }
  return row;
}

/** An ingredient or result chip: a 3D render, a name and a have/need count that turns red when short. */
export function goodChip(id, { need = null, have = null, label = '' } = {}) {
  // A recipe mixes bag goods (bars, logs) with monster parts; each draws its own model and name.
  const part = !GOODS[id] && MATERIALS[id];
  const c = el('div', 'cf-chip');
  c.title = (part || GOODS[id])?.desc || '';
  const t = el('div', 'cf-chip-img');
  t.appendChild(renderThumb({ kind: part ? 'material' : 'good', id }, 96));
  c.appendChild(t);
  c.appendChild(el('b', null, esc(label || (part || GOODS[id])?.name || id)));
  if (need !== null && have !== null) c.appendChild(el('em', have >= need ? 'ok' : 'short', `${have}/${need}`));
  else if (have !== null) c.appendChild(el('em', null, `x${have}`));
  return c;
}

/** A requirement pill: green when met, red when not. */
export function reqPill(text, met) {
  return el('span', `cf-pill ${met ? 'met' : 'unmet'}`, esc(text));
}

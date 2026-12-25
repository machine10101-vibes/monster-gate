import { relicSource } from '../data/instanceRelicLoot.js';
import { ALL_GEAR_DROPS as GEAR_DROPS, MATERIALS, MONSTERS, SLOT_LABEL, WEAPON_LABEL, gearById, gearSalePrice, setById } from '../data/catalog.js';
import { WEAVER } from '../data/weaving.js';
import { TANNER } from '../data/leather.js';
import { GOODS } from '../data/gathering.js';
import { healText } from '../data/healing.js';
import { STYLE_LABEL } from '../data/skills.js';
import { gearReqs } from '../data/gearReq.js';
import { PROC_MONSTER, procLine } from '../data/rareProcs.js';
import { enchantLine } from '../data/enchanting.js';
import { mountFacts } from '../data/mounts.js';
import { boundLine } from '../data/market.js';

/**
 * The hover card for an item: name in its quality colour, then one fact per line, the way a
 * hunter reads it at a glance. Gear builds its lines from the catalog; other bag items show
 * their name, what they do and any numbers they carry.
 */
let tipEl = null;

const line = (text, cls = '', right = null) => ({ text, cls, right });
const monsterName = (id) => MONSTERS.find((m) => m.id === id)?.name || null;

/** legend (forged of several bosses), rare (dropped whole), monster (forged from parts), metal, plain. */
export function gearQuality(g) {
  if (g.legend) return 'legend';
  if (PROC_MONSTER[g.id]) return 'rare';
  if (g.starter) return 'plain';
  if (g.monster && g.monster !== 'smith' && g.monster !== WEAVER && g.monster !== TANNER) return 'monster';
  return 'metal';
}

/** Lines for a catalog gear piece. progress (optional) marks unmet requirements and set state. */
export function gearTipLines(g, progress = null) {
  const out = [];
  if (g.type === 'weapon') {
    const it = g.item || {};
    const hands = it.style === 'twohand' || it.kind === 'ranged' ? 'Two-Hand' : it.style === 'dual' ? 'Dual Wield' : 'One-Hand';
    out.push(line(hands, '', WEAPON_LABEL[g.wtype] || STYLE_LABEL[it.style] || 'Weapon'));
    if (it.dmg != null) out.push(line(`${it.dmg} Damage`, '', it.dur ? `Speed ${Number(it.dur).toFixed(2)}` : null));
    if (it.dmg != null && it.dur) out.push(line(`(${(it.dmg / it.dur).toFixed(1)} damage per second)`));
    if (it.reach != null) out.push(line(`Reach ${Number(it.reach).toFixed(1)}`));
    if (it.knock) out.push(line(`Knockback ${it.knock}`));
  } else {
    out.push(line(SLOT_LABEL[g.slot] || g.slot || 'Armor', '', g.set ? setById(g.set)?.name || null : null));
    if (g.def) out.push(line(`${g.def} Defense`));
    // A mount: how fast it carries its rider, and the level it takes to ride.
    for (const [k, v] of g.mount ? mountFacts(g.mount) : []) out.push(line(`${k}: ${v}`, k === 'Pace' ? 'good' : ''));
  }
  // Stat bonuses, in green like a WoW card: flat ones as numbers, the rest as percentages.
  const b = g.bonus || {};
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  for (const [k, label, asPct] of [['hp', 'Health', false], ['mana', 'Spirit', false], ['stamina', 'Stamina', false], ['melee', 'Melee Power', true], ['ranged', 'Ranged Power', true], ['spell', 'Spell Power', true], ['crit', 'Critical Chance', true]]) {
    if (Number(b[k]) > 0) out.push(line(`+${asPct ? pct(b[k]) : b[k]} ${label}`, 'good'));
  }
  const proc = procLine(g.id, g.type === 'weapon').trim();
  if (proc) out.push(line(`Chance on hit: ${proc.replace(/^On hit, /, '')}`, 'good'));
  const ench = progress?.enchantOf?.(g.id);
  if (ench) out.push(line(enchantLine(ench), 'good'));
  const set = g.type !== 'weapon' && g.set ? setById(g.set) : null;
  if (set?.bonus) out.push(line(`Set: ${set.bonus}${progress?.setComplete?.(set.id) ? ' (active)' : ''}`, progress?.setComplete?.(set.id) ? 'good' : 'dim'));
  for (const r of gearReqs(g)) {
    const unmet = progress ? (progress.level?.(r.stat) || 1) < r.level : false;
    out.push(line(`Requires ${r.label} ${r.level}`, unmet ? 'bad' : ''));
  }
  const flavour = String(g.desc || '').replace(procLine(g.id, g.type === 'weapon'), '').trim();
  if (flavour) out.push(line(`"${flavour}"`, 'lore'));
  const drop = (GEAR_DROPS[g.monster] || []).find((d) => d.id === g.id);
  const from = monsterName(g.monster);
  if (drop) {
    out.push(line(`Drop: ${from || g.monster}`, 'src'));
    if (drop.instance) out.push(line(relicSource(drop), 'src'));
    out.push(line(`Drop Chance: ${Math.round(drop.chance * 1000) / 10}%`, 'src'));
  }
  if (g.bosses) out.push(line(`Forged from: ${g.bosses.map((id) => monsterName(id) || id).join(', ')}`, 'src'));
  else if (Object.keys(g.recipe || {}).length) out.push(line(from ? `Forged from: ${from}` : 'Forged by a smith', 'src'));
  const bound = boundLine('gear', g.id);
  if (bound) out.push(line(bound, 'src'));
  if (g.slot === 'mount') {
    out.push(line('A mount is never sold, dropped or disenchanted.', 'src'));
    return out;
  }
  const price = gearSalePrice(g);
  if (price > 0) out.push(line(`Sell Price: ${price} gold`));
  return out;
}

/** Builds the card element for { name, quality, lines }. */
export function tipCard({ name, quality = 'plain', lines = [] }) {
  const card = document.createElement('div');
  card.className = 'item-tip';
  const h = document.createElement('b');
  h.className = `item-tip-name q-${quality}`;
  h.textContent = name;
  card.appendChild(h);
  for (const l of lines) {
    const row = document.createElement('div');
    row.className = 'item-tip-line' + (l.cls ? ` ${l.cls}` : '');
    const a = document.createElement('span');
    a.textContent = l.text;
    row.appendChild(a);
    if (l.right) {
      const b = document.createElement('span');
      b.className = 'item-tip-right';
      b.textContent = l.right;
      row.appendChild(b);
    }
    card.appendChild(row);
  }
  return card;
}

export const gearTip = (g, progress = null) => ({ name: g.name, quality: gearQuality(g), lines: gearTipLines(g, progress) });

/** A plain item (part, good, tool): what it is and any stat rows. */
export function plainTip({ name, sub, stats, setNote }) {
  const lines = [];
  for (const [k, v] of stats || []) lines.push(line(`${k}: ${v}`));
  if (sub) lines.push(line(sub, 'dim'));
  if (setNote) lines.push(line(setNote, 'good'));
  return { name, quality: 'plain', lines };
}

/** The card for a thumbnail spec ({ kind, id }) as the storage box and menus know items. */
export function specTip(spec, name, n = 1, progress = null) {
  const g = spec && (spec.kind === 'weapon' || spec.kind === 'armor') ? gearById(spec.id) : null;
  if (g) return gearTip(g, progress);
  const info = spec?.kind === 'material' ? MATERIALS[spec.id] : spec?.kind === 'good' ? GOODS[spec.id] : null;
  const lines = [];
  if (spec?.kind === 'material') lines.push(line('Monster part'));
  if (info?.heal) lines.push(line(`Restores ${healText(info.heal)}`, 'good'));
  if (info?.desc) lines.push(line(`"${info.desc}"`, 'lore'));
  const bound = spec?.kind === 'material' || spec?.kind === 'good' ? boundLine(spec.kind, spec.id) : '';
  if (bound) lines.push(line(bound, 'src'));
  if (n > 1) lines.push(line(`You have ${n}`, 'dim'));
  if (info?.price) lines.push(line(`Sell Price: ${info.price} gold`));
  return { name: name || info?.name || 'Item', quality: 'plain', lines };
}

/** Whether a hover card is on screen. */
export const itemTipOpen = () => !!tipEl;

export function hideItemTip() {
  tipEl?.remove();
  tipEl = null;
}

/** Shows the card beside anchor, kept on screen. */
export function showItemTip(anchor, spec) {
  hideItemTip();
  tipEl = tipCard(spec);
  tipEl.classList.add('floating');
  document.body.appendChild(tipEl);
  const r = anchor.getBoundingClientRect();
  const c = tipEl.getBoundingClientRect();
  let left = r.right + 10;
  if (left + c.width > window.innerWidth - 8) left = r.left - c.width - 10;
  left = Math.max(8, Math.min(left, window.innerWidth - c.width - 8));
  const top = Math.max(8, Math.min(r.top, window.innerHeight - c.height - 8));
  tipEl.style.left = `${left}px`;
  tipEl.style.top = `${top}px`;
}

/** Mouse hover (and keyboard focus) on el shows the card that make() describes. */
export function bindItemTip(el, make) {
  const show = () => { const spec = make(); if (spec) showItemTip(el, spec); };
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(); });
  el.addEventListener('pointerleave', hideItemTip);
  el.addEventListener('pointerdown', hideItemTip);
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(); });
  el.addEventListener('blur', hideItemTip);
}

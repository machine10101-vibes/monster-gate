import { SLOT_LABEL, TIER_LABEL, WEAPON_LABEL, gearById, setById } from '../data/catalog.js';
import { gearReqs } from '../data/gearReq.js';
import { STYLE_LABEL } from '../data/skills.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';

/**
 * Inspecting another hunter: their character window with equipment only, no stats. Every slot can be hovered for a
 * tooltip or clicked to read the piece's stats. The equipment comes from the world server (gear_report).
 */

const LEFT = ['helm', 'neck', 'chest', 'arms'];
const RIGHT = ['legs', 'boots', 'ring', 'quiver'];
const BOTTOM = ['weapon', 'shield', 'book'];
const TIER_COLOR = { metal: '#aab4c4', leather: '#c88a4a', cloth: '#b98aff' };
const slotLabel = (slot) => (slot === 'weapon' ? 'Weapon' : SLOT_LABEL[slot]);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function colorOf(gear) {
  if (gear.type === 'weapon') return '#ffd23f';
  if (gear.slot === 'book') return '#b98aff';
  if (gear.slot === 'neck') return '#ff8a24';
  if (gear.slot === 'ring') return '#5ad8e6';
  return TIER_COLOR[setById(gear.set)?.tier] || '#aab4c4';
}

function bonusText(gear) {
  const b = gear.bonus || {};
  const bits = [];
  if (b.mana) bits.push(`+${b.mana} spirit`);
  if (b.spell) bits.push(`+${Math.round(b.spell * 100)}% spells`);
  if (b.hp) bits.push(`+${b.hp} health`);
  if (b.stamina) bits.push(`+${b.stamina} stamina`);
  if (b.ranged) bits.push(`+${Math.round(b.ranged * 100)}% ranged`);
  if (b.crit) bits.push(`+${Math.round(b.crit * 100)}% crit`);
  return bits.join(', ');
}

/** A short line for the hover tooltip. */
export function tooltipLine(gear) {
  if (gear.type === 'weapon') return `${WEAPON_LABEL[gear.wtype] || 'Weapon'} · Damage ${gear.item?.dmg ?? '?'}`;
  const bonus = bonusText(gear);
  return [`${SLOT_LABEL[gear.slot]}`, gear.def != null ? `Defense ${gear.def}` : '', bonus].filter(Boolean).join(' · ');
}

/** The full stat rows for the detail card. */
export function statRows(gear) {
  const rows = [];
  if (gear.type === 'weapon') {
    rows.push(['Type', WEAPON_LABEL[gear.wtype] || 'Weapon']);
    for (const [k, v] of gear.stats || []) rows.push([k, v]);
    if (gear.item?.style) rows.push(['Style', STYLE_LABEL[gear.item.style] || gear.item.style]);
  } else {
    rows.push(['Slot', SLOT_LABEL[gear.slot]]);
    if (gear.def != null) rows.push(['Defense', `+${gear.def}`]);
    const bonus = bonusText(gear);
    if (bonus) rows.push(['Bonus', bonus]);
    const set = setById(gear.set);
    if (set) rows.push(['Set', `${set.name} (${TIER_LABEL[set.tier] || ''})`.trim()]);
  }
  for (const r of gearReqs(gear)) rows.push([`Needs ${r.label}`, r.level]);
  return rows;
}

export function mountInspect(body, game, data) {
  let stopView = null;
  let picked = null;
  const gear = data?.gear || { weapon: null, armor: {} };
  const idOf = (slot) => (slot === 'weapon' ? gear.weapon : gear.armor?.[slot]);

  const paint = () => {
    stopView?.();
    stopView = null;
    body.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'cg ins';
    const main = document.createElement('div');
    main.className = 'cg-main';

    const bar = document.createElement('div');
    bar.className = 'cg-title';
    const weapon = gearById(gear.weapon);
    bar.innerHTML = `<b>${esc(data?.name || 'Hunter')}</b><span>${weapon ? `Wielding ${esc(weapon.name)}` : 'Bare-handed'}</span>`;
    main.appendChild(bar);

    const stage = document.createElement('div');
    stage.className = 'cg-stage';
    const col = (slots) => {
      const c = document.createElement('div');
      c.className = 'cg-col';
      for (const slot of slots) c.appendChild(slotButton(slot));
      return c;
    };
    const cv = document.createElement('canvas');
    cv.className = 'cg-view';
    const row = document.createElement('div');
    row.className = 'cg-weapons';
    for (const slot of BOTTOM) row.appendChild(slotButton(slot));
    const mid = document.createElement('div');
    mid.className = 'cg-mid';
    mid.append(cv, row);
    stage.append(col(LEFT), mid, col(RIGHT));
    main.appendChild(stage);

    const info = document.createElement('aside');
    info.className = 'cg-info ins-info';
    paintInfo(info);
    root.append(main, info);
    body.appendChild(root);
    flushThumbs(200);

    const look = {};
    for (const [slot, id] of Object.entries(gear.armor || {})) {
      const g = gearById(id);
      if (!g || slot === 'quiver' || slot === 'ring') continue;
      look[slot] = slot === 'neck' ? g.id : g.set;
    }
    requestAnimationFrame(() => {
      if (!cv.isConnected) return;
      stopView = spinViewer(cv, { kind: 'hunter', armor: look, held: weapon?.held || null }, false);
    });

    function slotButton(slot) {
      const g = gearById(idOf(slot));
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.slot = slot;
      b.className = `cg-slot${g ? ' filled' : ''}${picked === slot ? ' open' : ''}`;
      b.title = g ? `${g.name}\n${tooltipLine(g)}` : `${slotLabel(slot)}: empty`;
      b.setAttribute('aria-label', g ? `${slotLabel(slot)}: ${g.name}` : `${slotLabel(slot)}: empty`);
      if (g) {
        b.style.setProperty('--rc', colorOf(g));
        b.appendChild(renderThumb({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, 96));
      } else {
        const lab = document.createElement('span');
        lab.textContent = slotLabel(slot);
        b.appendChild(lab);
      }
      b.onclick = () => {
        picked = picked === slot ? null : slot;
        stage.querySelectorAll('.cg-slot').forEach((s) => s.classList.toggle('open', s.dataset.slot === picked));
        paintInfo(info);
      };
      return b;
    }
  };

  function paintInfo(info) {
    info.replaceChildren();
    const g = picked ? gearById(idOf(picked)) : null;
    if (!g) {
      const p = document.createElement('p');
      p.className = 'ins-hint';
      p.textContent = picked ? `${slotLabel(picked)} is empty.` : 'Hover or click a piece of equipment to read its stats.';
      info.appendChild(p);
      return;
    }
    const h = document.createElement('h3');
    h.textContent = g.name;
    h.style.color = colorOf(g);
    info.appendChild(h);
    const desc = document.createElement('p');
    desc.className = 'ins-desc';
    desc.textContent = g.desc || '';
    info.appendChild(desc);
    for (const [k, v] of statRows(g)) {
      const r = document.createElement('div');
      r.className = 'cg-row';
      const l = document.createElement('span');
      l.textContent = k;
      const val = document.createElement('b');
      val.textContent = String(v);
      r.append(l, val);
      info.appendChild(r);
    }
  }

  paint();
  return () => {
    stopView?.();
    stopView = null;
  };
}

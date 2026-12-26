import { SLOT_LABEL, TIER_LABEL, WEAPON_LABEL, gearById, setById } from '../data/catalog.js';
import { gearReqs } from '../data/gearReq.js';
import { STYLE_LABEL } from '../data/skills.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { lookFrom } from '../entities/remote.js';
import { bindItemTip, gearTip, tipCard } from './itemTip.js';
import { mountFacts } from '../data/mounts.js';
import { RANK_LETTERS, rankIndex } from '../data/pvpRank.js';

/**
 * Inspecting another hunter: their character window with equipment only, no stats. Every slot can be hovered or
 * clicked for the piece's item card (itemTip.js). The equipment comes from the world server (gear_report).
 */

const LEFT = ['helm', 'neck', 'cape', 'chest', 'arms'];
const RIGHT = ['legs', 'boots', 'ring', 'quiver', 'mount'];
const BOTTOM = ['weapon', 'shield', 'book'];
const TIER_COLOR = { metal: '#aab4c4', leather: '#c88a4a', cloth: '#b98aff' };
const slotLabel = (slot) => (slot === 'weapon' ? 'Weapon' : SLOT_LABEL[slot]);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function colorOf(gear) {
  if (gear.type === 'weapon') return '#ffd23f';
  if (gear.slot === 'book') return '#b98aff';
  if (gear.slot === 'neck') return '#ff8a24';
  if (gear.slot === 'ring') return '#5ad8e6';
  if (gear.slot === 'cape') return '#d0607a';
  if (gear.slot === 'mount') return '#e0b25a';
  return TIER_COLOR[setById(gear.set)?.tier] || '#aab4c4';
}

function bonusText(gear) {
  const b = gear.bonus || {};
  const bits = [];
  if (b.mana) bits.push(`+${b.mana} spirit`);
  if (b.spell) bits.push(`+${Math.round(b.spell * 100)}% spells`);
  if (b.hp) bits.push(`+${b.hp} health`);
  if (b.stamina) bits.push(`+${b.stamina} stamina`);
  if (b.melee) bits.push(`+${Math.round(b.melee * 100)}% melee`);
  if (b.ranged) bits.push(`+${Math.round(b.ranged * 100)}% ranged`);
  if (b.crit) bits.push(`+${Math.round(b.crit * 100)}% crit`);
  return bits.join(', ');
}

/** A short line for the hover tooltip. */
export function tooltipLine(gear) {
  if (gear.type === 'weapon') return `${WEAPON_LABEL[gear.wtype] || 'Weapon'} · Damage ${gear.item?.dmg ?? '?'}`;
  if (gear.slot === 'mount') return ['Mount', ...mountFacts(gear.mount).map(([k, v]) => `${k} ${v}`)].join(' · ');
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
    if (gear.mount) rows.push(...mountFacts(gear.mount));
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
    if (data?.pvp) main.appendChild(standing());
    root.append(main, info);
    body.appendChild(root);
    flushThumbs(200);

    const look = {};
    for (const [slot, id] of Object.entries(gear.armor || {})) {
      const g = gearById(id);
      // A ring is too small to see and a mount is not on the body.
      if (!g || slot === 'ring' || slot === 'mount') continue;
      look[slot] = slot === 'neck' || slot === 'cape' || slot === 'quiver' ? g.id : g.set;
    }
    requestAnimationFrame(() => {
      if (!cv.isConnected) return;
      // The other hunter as the world draws them: their face, hair and class outfit (remote.js lookFrom).
      const seen = game.remotes?.get?.(data?.id)?.look || (data?.look ? lookFrom(data.id, data.look) : null);
      stopView = spinViewer(cv, { kind: 'hunter', look: seen, armor: look, held: weapon?.held || null }, false);
    });

    function slotButton(slot) {
      const g = gearById(idOf(slot));
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.slot = slot;
      b.className = `cg-slot${g ? ' filled' : ''}${picked === slot ? ' open' : ''}`;
      if (g) bindItemTip(b, () => gearTip(g)); else b.title = `${slotLabel(slot)}: empty`;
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

  /** Their Colosseum standing, and a duel for the asking. */
  function standing() {
    const { rating, wins, losses } = data.pvp;
    const r = rankIndex(rating);
    const box = document.createElement('div');
    box.className = 'ins-pvp';
    box.innerHTML = `<em class="pvp-letter r${r}">${RANK_LETTERS[r]}</em><div><b>${Math.round(rating).toLocaleString('en-US')} Combat Points</b><small>${wins || losses ? `${wins} won, ${losses} lost in the Colosseum` : 'Has not fought in the Colosseum yet'}</small></div>`;
    if (game.mmo?.canDuel && data.id && data.id !== game.mmo.you?.id) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pvp-link';
      b.textContent = 'Challenge to a duel';
      b.onclick = () => {
        game.hud.closePanel();
        game.mmo.coliseum.askDuel(data.id, data.name);
      };
      box.appendChild(b);
    }
    return box;
  }

  function paintInfo(info) {
    info.replaceChildren();
    const g = picked ? gearById(idOf(picked)) : null;
    if (!g) {
      const p = document.createElement('p');
      p.className = 'ins-hint';
      p.textContent = picked ? `${slotLabel(picked)} is empty.` : `${document.body.classList.contains('touch') ? 'Tap' : 'Hover or click'} a piece of equipment to read its stats.`;
      info.appendChild(p);
      return;
    }
    // The clicked piece's card, the same one a hover shows (touch players have no hover).
    info.appendChild(tipCard(gearTip(g)));
  }

  paint();
  return () => {
    stopView?.();
    stopView = null;
  };
}

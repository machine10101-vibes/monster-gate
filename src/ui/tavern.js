import { SLOT_LABEL, WEAPON_LABEL, gearById } from '../data/catalog.js';
import { armorDefense } from '../data/combatStats.js';
import { firstRole } from '../data/groupFinder.js';
import { HIRELINGS, HIRE_PRICE, hireLevel, hireWorn, hirelingById, newHire, slotsOf } from '../data/hirelings.js';
import { upgradedName } from '../data/preciousMetals.js';
import { worth } from '../systems/hirelings.js';
import { bonusText, flushThumbs, renderThumb } from './catalog.js';
import { className, el, esc, num, put } from './coliseumBits.js';
import { button, hireFace, icon } from './finderBits.js';
import { openFinder } from './groupFinder.js';

const slotName = (slot) => (slot === 'weapon' ? 'Weapon' : SLOT_LABEL[slot]);
const does = (cls) => ({ tank: 'Tank', healer: 'Healer', dps: 'Damage' })[firstRole(cls)];
const statsOf = (g) => (g.type === 'weapon' ? `Damage ${num(g.item?.dmg)}` : g.def ? `Defense ${num(g.def)}` : bonusText(g) || 'No defense');
const against = (g, now) => (now && worth(now) !== worth(g) ? ` · now ${num(worth(now))}` : '');
const picture = (gear) => {
  const box = el('hire-pic');
  if (gear) box.append(renderThumb({ kind: gear.type === 'weapon' ? 'weapon' : 'armor', id: gear.id }, 96));
  return box;
};

/**
 * The book of the tavern: the five hunters for hire, and for each who has been hired their level, what they wear, and
 * the pieces in the bag they could wear instead. `options.hire` opens it at one of them.
 */
export function mountTavern(body, game, { hire = null } = {}) {
  const book = game.mmo.hirelings;
  let at = hirelingById(hire)?.id || book.hired[0]?.id || HIRELINGS[0].id;
  let slot = null;
  const root = el('hire');
  const list = el('hire-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Hunters for hire');
  const page = el('hire-page');
  root.append(list, page);
  body.append(root);

  const cards = HIRELINGS.map((h) => {
    const b = button('hire-card', `<span class="hunter-portrait"></span><span class="hire-who"><b>${h.name}</b><small data-line></small></span>${icon(firstRole(h.cls))}`, () => {
      at = h.id;
      slot = null;
      paint();
    });
    list.append(b);
    return [h, b];
  });

  /** What they have on in a slot: a piece they were given, or a thing of their own. */
  function slotRow(spec, record, worn, id) {
    const own = id === 'weapon' ? worn.weapon : worn.armor[id];
    const lent = record.gear[id];
    const gear = gearById(lent?.id || own);
    const b = button(`hire-slot${slot === id ? ' on' : ''}${lent ? ' given' : ''}`, '', () => { slot = slot === id ? null : id; paint(); });
    b.append(picture(gear));
    const words = el('hire-words', `<small>${slotName(id)}</small><b>${gear ? esc(upgradedName(gear.name, lent?.up || 0)) : 'Empty'}</b>`, 'span');
    b.append(words);
    b.setAttribute('aria-pressed', String(slot === id));
    return b;
  }

  /** What could go in the chosen slot. */
  function choices(spec, record, worn) {
    const box = el('hire-choices');
    const lent = record.gear[slot];
    box.append(el('', `<b>${slotName(slot)}</b> from your bag`, 'h4'));
    if (lent) {
      const gear = gearById(lent.id);
      const row = el('hire-choice');
      row.append(picture(gear), el('hire-words', `<b>${esc(upgradedName(gear?.name || lent.id, lent.up || 0))}</b><small>${esc(gear ? statsOf(gear) : '')}</small>`, 'span'));
      const back = button('mg-btn quiet', 'Take back', () => book.equip(spec.id, slot, null));
      back.disabled = book.asking;
      row.append(back);
      box.append(row);
    }
    const rows = book.fitting(spec.id, slot);
    // What they have there now, to set a piece against: what they were given, or their own.
    const now = gearById(lent?.id || (slot === 'weapon' ? worn.weapon : worn.armor[slot]));
    for (const { gear, why, worn: on, up } of rows) {
      const row = el(`hire-choice${why ? ' cannot' : ''}`);
      row.append(picture(gear), el('hire-words', `<b>${esc(upgradedName(gear.name, up))}</b><small>${esc(why || `${statsOf(gear)}${against(gear, now)}${on ? ' · you are wearing it' : ''}`)}</small>`, 'span'));
      if (!why) {
        const give = button('mg-btn', 'Give', () => book.equip(spec.id, slot, gear.id));
        give.disabled = book.asking;
        row.append(give);
      }
      box.append(row);
    }
    if (!rows.length) box.append(el('hire-none', slot === 'weapon' ? `Nothing${lent ? ' else' : ''} in your bag for ${spec.name}. They fight with ${spec.arms.map((a) => WEAPON_LABEL[a]).join(', ')}.` : `Nothing${lent ? ' else' : ''} in your bag for ${spec.name}${['helm', 'chest', 'arms', 'legs', 'boots'].includes(slot) ? `, who wears ${spec.wears === 'metal' ? 'metal armor' : spec.wears}` : ''}.`, 'p'));
    return box;
  }

  function paint() {
    const top = body.scrollTop;
    for (const [h, b] of cards) {
      const mine = book.of(h.id);
      b.classList.toggle('on', h.id === at);
      b.classList.toggle('hired', !!mine);
      b.setAttribute('aria-pressed', String(h.id === at));
      put(b.querySelector('[data-line]'), mine ? `<em>${className(h.cls)} · </em>level ${hireLevel(mine)}` : `${className(h.cls)}<em> · ${HIRE_PRICE} gold</em>`);
      hireFace(b.querySelector('.hunter-portrait'), h);
    }
    const spec = hirelingById(at);
    const mine = book.of(at);
    const record = mine || newHire(game.progress.hunterLevel);
    const worn = hireWorn(spec, record);
    const { level, into, need, share } = mine ? book.progress(at) : { level: hireLevel(record) };
    const weapon = gearById(worn.weapon)?.item;
    page.replaceChildren();
    page.append(el('hire-head', `<div><h3>${spec.name} <small>${spec.title}</small></h3><p>“${spec.line}”</p></div>`));
    page.append(el('hire-facts', [['Level', level], ['In a group', does(spec.cls)], ['Damage', num(weapon?.dmg)], ['Defense', num(armorDefense(worn.armor, weapon))]].map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')));
    if (mine) {
      page.append(el('hire-xp', `<i style="width:${(share * 100).toFixed(1)}%"></i><span>${need ? `${num(into)} / ${num(need)} XP to level ${level + 1}` : 'As high as a hunter goes'}</span>`));
      const cols = el('hire-gear');
      const slots = el('hire-slots');
      for (const id of slotsOf(spec)) slots.append(slotRow(spec, mine, worn, id));
      cols.append(slots);
      // Beside the slots where there is room; on a narrow screen under the row that was pressed.
      if (slot) {
        const pick = choices(spec, mine, worn);
        cols.classList.add('picking');
        cols.append(pick);
      } else cols.append(el('hire-none', `Choose a slot to give ${spec.name} something from your bag, or take it back. Upgrades count. An enchantment stays on the piece but does not work for them. What nobody has given them, they bring themselves.`, 'p'));
      page.append(cols);
      const foot = el('hire-foot', '<p>Take them into an instance through the Group Finder. They earn XP from everything the group fells.</p>');
      foot.append(button('mg-btn', 'Open the Group Finder', () => openFinder(game)));
      page.append(foot);
    } else {
      page.append(el('hire-pitch', `<p>Pay once and ${spec.name} is this hunter's for good. They start at level ${level}, half of yours, and learn faster while they are behind you. Their levels and gear belong to this hunter alone.</p>`));
      const foot = el('hire-foot', `<p>Your gold: ${num(game.gold)}</p>`);
      const pay = button('mg-btn', `Hire for ${HIRE_PRICE} gold`, () => book.hire(spec.id));
      pay.disabled = book.asking || game.gold < HIRE_PRICE;
      foot.append(pay);
      page.append(foot);
    }
    body.scrollTop = top;
    flushThumbs?.();
  }
  const off = book.subscribe(paint);
  // Gold, and what is in the bag, change while the book is open.
  let was = '';
  const timer = setInterval(() => {
    const now = `${game.gold}|${Object.keys(game.progress.data.crafted || {}).length}|${game.progress.hunterLevel}`;
    if (was && now !== was && !book.asking) paint();
    was = now;
  }, 700);
  paint();
  return () => { off(); clearInterval(timer); };
}

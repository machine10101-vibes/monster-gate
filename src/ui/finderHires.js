import { HIRELINGS, TAVERN } from '../data/hirelings.js';
import { firstRole } from '../data/groupFinder.js';
import { className, el, put, text } from './coliseumBits.js';
import { button, hireFace, icon } from './finderBits.js';

/**
 * The hunters this one has hired at the tavern, to bring along: one press each. In the choices of the Group Finder, where
 * those who have hired nobody are told where to. Returns { root, paint }.
 */
export function hiredRow(finder) {
  const root = el('gf-hired');
  const head = el('gf-hired-head', '<span class="mg-social-h">Hired hunters</span><small data-room></small>');
  const row = el('gf-hires');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Hired hunters to bring');
  const none = el('gf-hint', `Hire hunters at ${TAVERN.name}, the tavern inside Gilantre's west gate, and bring them along here.`, 'p');
  root.append(head, row, none);
  const { game } = finder;
  const book = finder.mmo.hirelings;
  const cards = HIRELINGS.map((h) => {
    const cell = el('gf-hire');
    const b = button('gf-hire-on', `<span class="hunter-portrait"></span><span><b>${h.name}</b><small data-line></small></span>${icon(firstRole(h.cls))}<i class="gf-tick"></i>`, () => finder.bring(h.id));
    const gear = button('gf-info', 'Gear', () => game.hud.openPanel('tavern', game, { hire: h.id }));
    gear.setAttribute('aria-label', `${h.name}'s gear`);
    cell.append(b, gear);
    row.append(cell);
    return [h, cell, b];
  });
  return {
    root,
    paint() {
      root.hidden = !book?.available || finder.follows;
      if (root.hidden) return;
      const { hires } = finder.chosen();
      const have = book.hired;
      none.hidden = have.length > 0;
      text(head.querySelector('[data-room]'), !have.length ? '' : finder.spare ? `${hires.length} of ${finder.spare} ${finder.spare === 1 ? 'place' : 'places'}` : 'Your party is full');
      for (const [h, cell, b] of cards) {
        const mine = book.of(h.id);
        cell.hidden = !mine;
        if (!mine) continue;
        const on = hires.includes(h.id);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        put(b.querySelector('[data-line]'), `${className(h.cls)} · level ${book.level(h.id)}`);
        hireFace(b.querySelector('.hunter-portrait'), h);
      }
    },
  };
}

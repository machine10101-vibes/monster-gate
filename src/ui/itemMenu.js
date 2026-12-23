import { tipCard } from './itemTip.js';

/**
 * The small "Choose Option" list used for item and tab actions (right-click on desktop, tap on touch), and the
 * "how many?" box. Deposit and withdraw build the same list, so they always look alike.
 */
export const PRESET_AMOUNTS = [10, 20, 30, 50];

let menuEl = null;
let promptEl = null;
let offs = [];

function cleanup() {
  for (const off of offs) off();
  offs = [];
}

/** Whether the list or the "how many?" box is open. */
export const itemMenuOpen = () => !!(menuEl || promptEl);

export function closeItemMenu() {
  menuEl?.remove();
  menuEl = null;
  promptEl?.remove();
  promptEl = null;
  cleanup();
}

function place(el, x, y) {
  const r = el.getBoundingClientRect();
  el.style.left = Math.max(6, Math.min(x, window.innerWidth - r.width - 6)) + 'px';
  el.style.top = Math.max(6, Math.min(y, window.innerHeight - r.height - 6)) + 'px';
}

function armClose(el) {
  const down = (e) => {
    if (!el.contains(e.target)) closeItemMenu();
  };
  const key = (e) => {
    if (e.key !== 'Escape') return;
    // Close just the menu: the storage window behind it stays open.
    e.stopPropagation();
    e.preventDefault();
    closeItemMenu();
  };
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('keydown', key, true);
  window.addEventListener('resize', closeItemMenu);
  window.addEventListener('wheel', closeItemMenu, { passive: true, once: true });
  offs.push(() => {
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', closeItemMenu);
  });
}

/**
 * Open the list at the pointer. `entries`: [{ verb, item?, run, muted? }]. A "Cancel" line is always last.
 * `verb` is the action text ("Deposit 10"); `item` is the item name, drawn in the item colour.
 * `tip` ({ name, quality, lines } from itemTip.js) replaces the title with the item's card.
 */
export function openItemMenu(x, y, entries, title = 'Choose Option', tip = null) {
  closeItemMenu();
  const menu = document.createElement('div');
  menu.className = 'im-menu';
  menu.setAttribute('role', 'menu');
  const head = document.createElement('div');
  head.className = 'im-head';
  head.textContent = title;
  // An item's menu is headed by the item's own card, the same one a hover shows.
  if (tip) menu.appendChild(tipCard(tip));
  else menu.appendChild(head);
  const add = (e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'im-row' + (e.muted ? ' muted' : '');
    b.setAttribute('role', 'menuitem');
    const v = document.createElement('span');
    v.className = 'im-verb';
    v.textContent = e.verb;
    b.appendChild(v);
    if (e.item) {
      const it = document.createElement('span');
      it.className = 'im-item';
      it.textContent = ' ' + e.item;
      b.appendChild(it);
    }
    b.onclick = () => {
      const at = { x: menu.getBoundingClientRect().left, y: menu.getBoundingClientRect().top };
      closeItemMenu();
      e.run?.(at);
    };
    if (e.muted && !e.run) b.disabled = true;
    menu.appendChild(b);
  };
  for (const e of entries) add(e);
  add({ verb: 'Cancel', muted: true, run: null });
  menu.lastChild.disabled = false;
  menu.lastChild.onclick = () => closeItemMenu();
  document.body.appendChild(menu);
  menuEl = menu;
  place(menu, x, y);
  armClose(menu);
  return menu;
}

/**
 * The amount entries for one stack: 1, the presets that fit (10, 20, 30, 50), X, and All. `run(n)` does the move.
 * Used for Deposit and Withdraw alike.
 */
export function amountEntries({ verb, name, max, run }) {
  const out = [{ verb: `${verb} 1`, item: name, run: () => run(1) }];
  if (max > 1) {
    for (const n of PRESET_AMOUNTS) if (n < max) out.push({ verb: `${verb} ${n}`, item: name, run: () => run(n) });
    out.push({
      verb: `${verb} X…`,
      item: name,
      run: (at) => promptAmount(at.x + 8, at.y + 8, { verb, name, max, run }),
    });
    out.push({ verb: `${verb} All`, item: name, run: () => run(max) });
  }
  return out;
}

/** A small box asking for a number between 1 and `max`. Enter confirms, Escape cancels. */
export function promptAmount(x, y, { verb, name, max, run }) {
  closeItemMenu();
  const box = document.createElement('form');
  box.className = 'im-menu im-prompt';
  const head = document.createElement('div');
  head.className = 'im-head';
  head.textContent = `${verb} how many ${name}?`;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '1';
  input.max = String(max);
  input.step = '1';
  input.inputMode = 'numeric';
  input.placeholder = `1 to ${max}`;
  input.setAttribute('aria-label', `${verb} amount`);
  const go = document.createElement('button');
  go.type = 'submit';
  go.className = 'im-go';
  go.textContent = verb;
  box.append(head, input, go);
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = Math.floor(input.valueAsNumber);
    if (!Number.isFinite(n) || n < 1) return;
    closeItemMenu();
    run(Math.min(max, n));
  });
  document.body.appendChild(box);
  promptEl = box;
  menuEl = box;
  place(box, x, y);
  armClose(box);
  input.focus();
}

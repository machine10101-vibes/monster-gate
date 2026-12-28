/**
 * The loot window for a slain monster's body: every item on it with a Take button, plus Loot all.
 * In a party the buttons read "Roll", because what is taken goes to a roll among the members.
 */
import { renderThumbNow, sharp } from './catalog.js';
import { lootSpec } from './lootFeed.js';
import { MATERIALS, gearById } from '../data/catalog.js';
import { GOODS } from '../data/gathering.js';

let root = null;
let target = null;
let handlers = null;

export function lootItemName(it) {
  if (it.kind === 'gold') return 'Gold';
  if (it.kind === 'gear') return gearById(it.id)?.name || it.id;
  if (it.kind === 'good') return GOODS[it.id]?.name || it.id;
  return MATERIALS[it.id]?.name || it.id;
}

export function lootWindowTarget() {
  return target;
}

function picture(it) {
  const pic = document.createElement('div');
  pic.className = 'lw-pic';
  if (it.kind === 'gold') {
    pic.classList.add('lw-coin');
    return pic;
  }
  try {
    const spec = lootSpec(it.kind, it.id);
    const canvas = spec ? renderThumbNow(spec, sharp(64)) : null;
    if (canvas) {
      canvas.className = 'lw-canvas';
      pic.appendChild(canvas);
    }
  } catch {
    /* the name still says what it is */
  }
  return pic;
}

function holdButton(btn) {
  btn.disabled = true;
  // The window is rebuilt when the server confirms; if it never does, let the hunter try again.
  setTimeout(() => { btn.disabled = false; }, 1500);
}

function render() {
  if (!root || !target?.loot) return;
  const loot = target.loot;
  root.textContent = '';
  const head = document.createElement('div');
  head.className = 'lw-head';
  const title = document.createElement('b');
  title.textContent = `Slain ${target.name || 'monster'}`;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lw-close';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  close.addEventListener('click', () => handlers?.onClose?.());
  head.append(title, close);
  root.appendChild(head);
  // Arrows a hunter gets back are theirs alone: they never go to a party roll.
  const rolls = (it) => loot.party && !it.own;
  if (loot.items.some(rolls)) {
    const note = document.createElement('p');
    note.className = 'lw-note';
    note.textContent = 'Party loot: what you take goes to a roll.';
    root.appendChild(note);
  }
  const list = document.createElement('div');
  list.className = 'lw-list';
  for (const it of loot.items) {
    const row = document.createElement('div');
    row.className = 'lw-row';
    const name = document.createElement('span');
    name.className = 'lw-name';
    name.textContent = `${lootItemName(it)}${it.amount > 1 ? ` ×${it.amount}` : ''}${it.own ? ' (your arrows)' : ''}`;
    const take = document.createElement('button');
    take.type = 'button';
    take.className = 'lw-take';
    take.textContent = rolls(it) ? 'Roll' : 'Take';
    take.addEventListener('click', () => {
      holdButton(take);
      handlers?.onTake?.(it.i);
    });
    row.append(picture(it), name, take);
    list.appendChild(row);
  }
  root.appendChild(list);
  const foot = document.createElement('div');
  foot.className = 'lw-foot';
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'lw-all';
  all.textContent = loot.items.some(rolls) ? 'Roll for all' : 'Loot all';
  all.addEventListener('click', () => {
    holdButton(all);
    handlers?.onTakeAll?.();
  });
  foot.appendChild(all);
  root.appendChild(foot);
}

/** Opens the window for a body that has `loot`. handlers: { onTake(index), onTakeAll(), onClose() }. */
export function showLootWindow(corpse, h) {
  if (typeof document === 'undefined' || !corpse?.loot) return;
  target = corpse;
  handlers = h;
  if (!root) {
    root = document.createElement('div');
    root.id = 'loot-window';
    root.className = 'pe mg-frame';
    (document.getElementById('hud') || document.body).appendChild(root);
  }
  render();
}

/** Repaints the window if it is showing this body (after an item was taken or the server updated it). */
export function refreshLootWindow(corpse) {
  if (root && target === corpse) render();
}

export function hideLootWindow() {
  root?.remove();
  root = null;
  target = null;
  handlers = null;
}

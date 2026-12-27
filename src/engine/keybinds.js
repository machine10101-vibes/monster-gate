/**
 * Keyboard bindings: every command a key can trigger, its default keys, and the hunter's own changes.
 *
 * Each command has two key slots (Key 1 and Key 2). Changes are kept in localStorage as the difference
 * from the defaults, so a later default for a command the hunter never touched still applies.
 * Escape and Tab are not bindable: Escape always backs out, Tab has its own camera setting.
 */
import { SKILL_SLOTS } from '../data/skillSlots.js';

export const KEYBINDS_STORAGE_KEY = 'mg-keybinds';

/** Keys that cannot be bound: they back out of menus or have their own setting. */
export const RESERVED_CODES = new Set(['Escape', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu']);

const SKILL_NAMES = { bolt: 'Skill 1 (Spirit Bolt)', skill: 'Skill 2', fury: 'Skill 3 (Fury)', skill4: 'Skill 4', skill5: 'Skill 5' };

/**
 * `id` is what the input layer presses (or holds, for movement and shield). `hold` commands are read
 * every frame while down; the rest fire once per key press.
 */
export const BIND_ACTIONS = [
  { id: 'moveForward', label: 'Move forward', group: 'Movement', keys: ['KeyW', 'ArrowUp'], hold: true },
  { id: 'moveBack', label: 'Move back', group: 'Movement', keys: ['KeyS', 'ArrowDown'], hold: true },
  { id: 'moveLeft', label: 'Move left', group: 'Movement', keys: ['KeyA', 'ArrowLeft'], hold: true },
  { id: 'moveRight', label: 'Move right', group: 'Movement', keys: ['KeyD', 'ArrowRight'], hold: true },
  { id: 'evade', label: 'Evade (roll)', group: 'Movement', keys: ['Space', null] },
  { id: 'mount', label: 'Ride or dismount', group: 'Movement', keys: ['KeyY', null] },
  { id: 'attack', label: 'Attack', group: 'Combat', keys: ['KeyJ', 'Enter'] },
  { id: 'shield', label: 'Raise shield', group: 'Combat', keys: ['ShiftLeft', 'ShiftRight'], hold: true },
  { id: 'talk', label: 'Talk, mine, fish or chop', group: 'Combat', keys: ['KeyF', null] },
  { id: 'role', label: 'Role skill, in a group', group: 'Combat', keys: ['KeyO', null] },
  ...SKILL_SLOTS.map(({ key, action }) => ({ id: action, label: SKILL_NAMES[action] || action, group: 'Skills', keys: ['Key' + key, null] })),
  ...Array.from({ length: 10 }, (_, i) => ({
    id: 'slot' + (i + 1),
    label: 'Item hotbar ' + (i + 1),
    group: 'Item hotbar',
    keys: ['Digit' + ((i + 1) % 10), null],
  })),
  { id: 'rotateR', label: 'Turn camera right', group: 'Camera', keys: ['KeyR', 'BracketRight'] },
  { id: 'rotateL', label: 'Turn camera left', group: 'Camera', keys: ['BracketLeft', null] },
  { id: 'photo', label: 'Photo mode', group: 'Camera', keys: ['KeyH', null] },
  { id: 'panel:gear', label: 'Character', group: 'Interface panels', keys: ['KeyE', null] },
  { id: 'panel:bag', label: 'Inventory', group: 'Interface panels', keys: ['KeyB', null] },
  { id: 'panel:spellbook', label: 'Skill book', group: 'Interface panels', keys: ['KeyG', null] },
  { id: 'panel:skills', label: 'Talent tree', group: 'Interface panels', keys: ['KeyK', null] },
  { id: 'panel:catalog', label: 'Catalog', group: 'Interface panels', keys: ['KeyC', null] },
  { id: 'panel:quest', label: 'Quest log', group: 'Interface panels', keys: ['KeyQ', null] },
  { id: 'panel:map', label: 'World map', group: 'Interface panels', keys: ['KeyM', null] },
  { id: 'maplabels', label: 'Map labels', group: 'Interface panels', keys: ['KeyL', null] },
  { id: 'panel:tome', label: 'Teleportation tome', group: 'Interface panels', keys: ['KeyN', null] },
  { id: 'panel:friends', label: 'Friends and party', group: 'Interface panels', keys: ['KeyP', null] },
  { id: 'panel:settings', label: 'Game menu', group: 'Interface panels', keys: ['KeyT', null] },
];

const BY_ID = new Map(BIND_ACTIONS.map((a) => [a.id, a]));

export const bindAction = (id) => BY_ID.get(id) || null;

/** A fresh copy of the default keys: { id: [key1, key2] }. */
export function defaultBindings() {
  const out = {};
  for (const a of BIND_ACTIONS) out[a.id] = [a.keys[0] ?? null, a.keys[1] ?? null];
  return out;
}

export const cloneBindings = (binds) => Object.fromEntries(Object.entries(binds).map(([id, keys]) => [id, [...keys]]));

const validCode = (code) => typeof code === 'string' && /^[A-Za-z0-9]{1,24}$/.test(code) && !RESERVED_CODES.has(code);

/** The defaults with the hunter's saved changes laid over them. Bad or duplicate saved keys are dropped. */
export function readBindings(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  const binds = defaultBindings();
  let saved = null;
  try { saved = JSON.parse(store?.getItem(KEYBINDS_STORAGE_KEY) || 'null'); } catch { saved = null; }
  if (!saved || typeof saved !== 'object') return binds;
  for (const [id, keys] of Object.entries(saved)) {
    if (!BY_ID.has(id) || !Array.isArray(keys)) continue;
    binds[id] = [0, 1].map((slot) => (validCode(keys[slot]) ? keys[slot] : null));
  }
  // A key does one thing: a saved key wins over a default one it now collides with.
  const owner = new Map();
  for (const id of Object.keys(saved)) {
    if (!BY_ID.has(id)) continue;
    for (const code of binds[id]) if (code) owner.set(code, id);
  }
  for (const [id, keys] of Object.entries(binds)) {
    binds[id] = keys.map((code) => (code && owner.has(code) && owner.get(code) !== id ? null : code));
  }
  return binds;
}

/** Save only what differs from the defaults. */
export function writeBindings(binds, store = typeof localStorage !== 'undefined' ? localStorage : null) {
  const defaults = defaultBindings();
  const diff = {};
  for (const [id, keys] of Object.entries(binds)) {
    const d = defaults[id];
    if (!d) continue;
    if (keys[0] !== d[0] || keys[1] !== d[1]) diff[id] = [keys[0] ?? null, keys[1] ?? null];
  }
  try {
    if (Object.keys(diff).length) store?.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(diff));
    else store?.removeItem(KEYBINDS_STORAGE_KEY);
  } catch { /* private mode */ }
  return binds;
}

/**
 * Put `code` on a command's key slot. Any other command using that key loses it.
 * Returns the commands that lost it as [{ id, slot }].
 */
export function assignKey(binds, id, slot, code) {
  if (!BY_ID.has(id) || (slot !== 0 && slot !== 1)) throw new Error('Unknown command.');
  if (!validCode(code)) throw new Error('That key cannot be bound.');
  const displaced = [];
  for (const [other, keys] of Object.entries(binds)) {
    keys.forEach((k, s) => {
      if (k === code && !(other === id && s === slot)) {
        keys[s] = null;
        displaced.push({ id: other, slot: s });
      }
    });
  }
  binds[id][slot] = code;
  return displaced;
}

export function unbindKey(binds, id, slot) {
  if (binds[id]) binds[id][slot] = null;
  return binds;
}

/** Fast lookups for the input layer. */
export class KeyMap {
  constructor(binds = defaultBindings()) {
    this.binds = binds;
    this.byCode = new Map();
    for (const [id, keys] of Object.entries(binds)) for (const code of keys) if (code) this.byCode.set(code, id);
  }

  actionFor(code) {
    return this.byCode.get(code) || null;
  }

  keysFor(id) {
    return (this.binds[id] || []).filter(Boolean);
  }

  /** True while any key bound to `id` is down. */
  held(down, id) {
    const keys = this.binds[id];
    return !!keys && keys.some((code) => code && down.has(code));
  }
}

const NAMED = {
  Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
  PageUp: 'Page Up', PageDown: 'Page Down', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps Lock',
};

/** A short label for a key code: "KeyW" → "W", "Digit1" → "1", "ShiftLeft" → "Shift". */
export function keyLabel(code) {
  if (!code) return '';
  if (NAMED[code]) return NAMED[code];
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code);
  if (m) return 'Num ' + m[1];
  if (/^F\d{1,2}$/.test(code)) return code;
  return code;
}

/**
 * Drop-down sections for the guild ledger. A section is a <details> whose body is drawn only while it is open, so
 * a closed one costs nothing to build and the page stays short. Which ones are open is remembered per browser
 * (a convenience only: without storage every section falls back to its default), and survives the ledger's
 * 30-second redraw. On a phone only the first section of a page starts open.
 */

const KEY = 'mg-ledger-folds';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let store = null;

function load() {
  if (store) return store;
  store = {};
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (typeof v === 'boolean') store[k] = v;
  } catch {
    /* private mode or cleared storage: defaults */
  }
  return store;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store || {}));
  } catch {
    /* not kept: defaults next visit */
  }
}

/** True on a phone-width screen (the width the ledger switches to one column). */
export function isNarrow() {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 760px)').matches;
  } catch {
    return false;
  }
}

/**
 * Whether a section is open: what the viewer chose last, else its default. `open` is the wide-screen default and
 * `phone` the phone default (closed unless said otherwise).
 */
export function isOpen(id, { open = true, phone = false } = {}, narrow = isNarrow()) {
  const s = typeof localStorage === 'undefined' ? (store || {}) : load();
  if (Object.prototype.hasOwnProperty.call(s, id)) return s[id];
  return narrow ? phone : open;
}

export function setOpen(id, value) {
  load();
  store[id] = !!value;
  save();
}

/**
 * One drop-down section. `body` is a string or a function; a function is only called when the section is open.
 * `meta` is a short summary shown on the closed bar (a count, a total). Title, kicker and meta are plain text.
 * The frame is a <section> around the <details>, so its corner ornaments stay on screen while it is closed.
 * `style` is an inline style for the frame (a CSS custom property such as a class colour).
 */
export function foldHtml({ id, title, kicker = '', body, meta = '', cls = '', style = '', open = true, phone = false, narrow }) {
  const shown = isOpen(id, { open, phone }, narrow ?? isNarrow());
  const inner = shown ? (typeof body === 'function' ? body() : body) : '';
  return `<section class="sheet fold mg-frame${cls ? ` ${cls}` : ''}"${style ? ` style="${esc(style)}"` : ''}>
    <details data-fold="${esc(id)}" data-shown="${shown ? 1 : 0}"${shown ? ' open' : ''}>
      <summary><header>${kicker ? `<span>${esc(kicker)}</span>` : ''}<h2>${esc(title)}</h2></header>${meta !== '' && meta != null ? `<em class="fold-meta">${esc(meta)}</em>` : ''}</summary>
      <div class="fold-body">${inner}</div>
    </details>
  </section>`;
}

/**
 * Remembers each section the viewer opens or closes inside `root`, and calls `redraw(id)` when one opens empty so
 * its body is drawn then. A section drawn already open also fires "toggle"; that one is not a choice and is not
 * kept, so a phone still gets the phone defaults. Sections inside a self-drawn page (data-own-folds) are left to
 * that page's own binding. Returns a function that stops listening.
 */
export function bindFolds(root, redraw) {
  const onToggle = (event) => {
    const el = event.target;
    if (!(el instanceof HTMLElement) || !el.matches('details[data-fold]')) return;
    // A page that draws itself (marked data-own-folds) binds its own sections.
    const owner = el.closest('[data-own-folds]');
    if (owner && owner !== root && root.contains(owner)) return;
    const now = el.open ? '1' : '0';
    if (el.dataset.shown === now) return;
    el.dataset.shown = now;
    setOpen(el.dataset.fold, el.open);
    const body = el.querySelector(':scope > .fold-body');
    if (el.open && body && !body.childElementCount && !body.textContent.trim()) redraw(el.dataset.fold);
  };
  root.addEventListener('toggle', onToggle, true);
  return () => root.removeEventListener('toggle', onToggle, true);
}

/** A drop-down <select> for a small choice that used to be a row of chips. `attr` is its data attribute (trusted). */
export function pickHtml(attr, options, value, label) {
  return `<select class="pick" ${attr} aria-label="${esc(label)}">${options.map(([v, text]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
}

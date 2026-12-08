// Desktop chat box: drag the top-right corner to make the log wider and taller.
// The box is anchored at the bottom left, so that corner is the one that moves.
// Phones keep the fixed layout (body.touch); a saved size is not applied there.

export const CHAT_SIZE_KEY = 'mg-chat-size';
export const CHAT_MIN_W = 200;
export const CHAT_MIN_H = 112;
export const CHAT_MAX_W = 720;
export const CHAT_MAX_H = 520;

export function desktopChatPointer(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.body) return false;
  if (doc.body.classList.contains('touch')) return false;
  if (typeof matchMedia !== 'function') return true;
  const fine = matchMedia('(pointer: fine)');
  const coarse = matchMedia('(pointer: coarse)');
  if (fine && fine.matches === false && coarse?.matches) return false;
  return true;
}

/** Keep a dragged size inside the window and the smallest usable log. */
export function clampChatSize(width, height, view = { w: 1280, h: 800 }) {
  const vw = Math.max(320, Number(view?.w) || 1280);
  const vh = Math.max(320, Number(view?.h) || 800);
  const maxW = Math.max(CHAT_MIN_W, Math.min(CHAT_MAX_W, Math.floor(vw - 32)));
  const maxH = Math.max(CHAT_MIN_H, Math.min(CHAT_MAX_H, Math.floor(vh - 180)));
  const w = Math.round(Math.min(maxW, Math.max(CHAT_MIN_W, Number(width) || CHAT_MIN_W)));
  const h = Math.round(Math.min(maxH, Math.max(CHAT_MIN_H, Number(height) || CHAT_MIN_H)));
  return { w, h };
}

/**
 * Top-right corner drag. Moving the pointer right or up grows the box.
 * `origin` is the pointer position when the drag started; `start` is the size then.
 */
export function chatSizeFromCorner(start, pointer, origin, view) {
  const dx = (Number(pointer?.x) || 0) - (Number(origin?.x) || 0);
  const dy = (Number(origin?.y) || 0) - (Number(pointer?.y) || 0);
  return clampChatSize((Number(start?.w) || 0) + dx, (Number(start?.h) || 0) + dy, view);
}

export function readChatSize(store, view) {
  try {
    const raw = store?.getItem?.(CHAT_SIZE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Number.isFinite(Number(parsed?.w)) || !Number.isFinite(Number(parsed?.h))) return null;
    return clampChatSize(parsed.w, parsed.h, view);
  } catch {
    return null;
  }
}

export function writeChatSize(store, size) {
  try {
    store?.setItem?.(CHAT_SIZE_KEY, JSON.stringify({ w: size.w, h: size.h }));
  } catch { /* private mode */ }
}

function viewSize() {
  return {
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  };
}

function applySize(chat, stack, size) {
  chat.style.width = `${size.w}px`;
  stack.style.height = `${size.h}px`;
}

function clearSize(chat, stack) {
  chat.style.width = '';
  stack.style.height = '';
}

/**
 * Add the corner grip and restore a saved size. Returns a cleanup function.
 * No-ops on a phone layout.
 */
export function mountChatResize(chat, { store = null, onSized = null, desktop = null } = {}) {
  const isDesktop = desktop || (() => desktopChatPointer());
  if (!chat || !isDesktop()) return () => {};
  const body = chat.querySelector('.wc-body');
  const stack = chat.querySelector('.wc-stack');
  if (!body || !stack) return () => {};

  const grip = document.createElement('button');
  grip.type = 'button';
  grip.className = 'wc-resize';
  grip.setAttribute('aria-label', 'Resize chat');
  grip.title = 'Drag to resize chat';
  body.appendChild(grip);

  let preferred = readChatSize(store, viewSize());
  if (preferred) applySize(chat, stack, preferred);

  let drag = null;

  const onDown = (e) => {
    if (!isDesktop()) return;
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const box = chat.getBoundingClientRect();
    const log = stack.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      w: box.width,
      h: log.height,
    };
    try { grip.setPointerCapture(e.pointerId); } catch { /* capture is best-effort */ }
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    const next = chatSizeFromCorner(
      { w: drag.w, h: drag.h },
      { x: e.clientX, y: e.clientY },
      { x: drag.x, y: drag.y },
      viewSize(),
    );
    preferred = next;
    applySize(chat, stack, next);
    onSized?.();
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    if (preferred) writeChatSize(store, preferred);
    onSized?.();
  };
  grip.addEventListener('pointerdown', onDown);
  grip.addEventListener('pointermove', onMove);
  grip.addEventListener('pointerup', onUp);
  grip.addEventListener('pointercancel', onUp);

  const onWindow = () => {
    if (!isDesktop()) {
      clearSize(chat, stack);
      return;
    }
    if (!preferred) return;
    applySize(chat, stack, clampChatSize(preferred.w, preferred.h, viewSize()));
    onSized?.();
  };
  window.addEventListener('resize', onWindow);

  let watch = null;
  if (typeof MutationObserver === 'function') {
    watch = new MutationObserver(onWindow);
    watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  return () => {
    grip.removeEventListener('pointerdown', onDown);
    grip.removeEventListener('pointermove', onMove);
    grip.removeEventListener('pointerup', onUp);
    grip.removeEventListener('pointercancel', onUp);
    window.removeEventListener('resize', onWindow);
    watch?.disconnect();
    grip.remove();
    clearSize(chat, stack);
  };
}

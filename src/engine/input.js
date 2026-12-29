import { SKILL_SLOTS } from '../data/skillSlots.js';
import { BIND_ACTIONS, KeyMap, readBindings } from './keybinds.js';
import { readCameraMode } from './cameraMode.js';
/** Commands read every frame while their key is down, rather than pressed once. */
const HOLD_ACTIONS = new Set(BIND_ACTIONS.filter((a) => a.hold).map((a) => a.id));
const SKILL_ACTIONS = new Set(SKILL_SLOTS.map(({ action }) => action));
const DEFAULT_KEYS = new KeyMap();
/** 180° of yaw per full-width one-finger swipe on touch / coarse pointers. */
export const LOOK_SWIPE_RAD = Math.PI;
export const MOUSE_LOOK_GAIN = 0.006;
/** A right-button press that moves less than this (px) is a click (evade or loot), not a camera drag. */
export const RIGHT_DRAG_SLOP = 6;
export const TAB_CAMERA_KEY = 'mg-tab-camera';
export function readTabCamera(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { return store?.getItem(TAB_CAMERA_KEY) !== '0'; } catch { return true; }
}
export function writeTabCamera(enabled, store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { store?.setItem(TAB_CAMERA_KEY, enabled ? '1' : '0'); } catch { /* private mode */ }
  return !!enabled;
}
export const STRAFE_STORAGE_KEY = 'mg-strafe';

export function readStrafeSetting(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { return store?.getItem(STRAFE_STORAGE_KEY) === '1'; } catch { return false; }
}

export function writeStrafeSetting(enabled, store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { store?.setItem(STRAFE_STORAGE_KEY, enabled ? '1' : '0'); } catch { /* private mode */ }
  return !!enabled;
}

export function lookRadiansPerPixel(width, { touch = false } = {}) {
  const w = Math.max(1, Number(width) || 1);
  if (touch) return LOOK_SWIPE_RAD / w;
  return MOUSE_LOOK_GAIN;
}

/** Bottom-left well where a press spawns the move stick. Empty screen elsewhere looks. */
export function inStickZone(x, y, vp) {
  const w = Math.max(1, Number(vp?.w) || 1);
  const h = Math.max(1, Number(vp?.h) || 1);
  const wellW = Math.min(220, w * 0.28);
  return x >= 0 && x < wellW && y > h * 0.45 && y <= h;
}

/** When a press happened by the screen's own clock: on a slow frame the page only hears of it later. */
const pressTime = (e) => (e.timeStamp > 0 ? e.timeStamp : performance.now());

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.attackHeld = false;
    this.shieldBtn = false;
    this.pressed = new Set();
    this.rotateDelta = 0;
    this.zoomDelta = 0;
    // Free camera only: tilt from vertical drags, and a right-button drag or two-finger pinch.
    this.pitchDelta = 0;
    this.freeCam = readCameraMode() === 'free';
    this.rdrag = null;
    this.pinch = null;
    this.aim = { x: 0, y: 0, has: false };
    this.touch = false;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, moved: 0, startT: 0 };
    this.look = { id: null, x: 0, y: 0 };
    this.btnTouch = {};
    this.slotSelect = -1;
    this.enabled = true;
    this.strafe = readStrafeSetting();
    this.tabCamera = readTabCamera();
    this.binds = new KeyMap(readBindings());

    this.detectTouch();
    this.bind();
  }

  detectTouch() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    this.touch = coarse || 'ontouchstart' in window;
    document.body.classList.toggle('touch', this.touch);
  }

  /** Use a new set of key bindings (from Options → Keybindings). */
  setBindings(binds) {
    this.binds = new KeyMap(binds);
    this.keys.clear();
  }

  press(name) {
    this.pressed.add(name);
  }
  take(name) {
    if (this.pressed.has(name)) {
      this.pressed.delete(name);
      return true;
    }
    return false;
  }

  releaseControls() {
    this.keys.clear();
    this.pressed.clear();
    this.attackHeld = false;
    this.shieldBtn = false;
    this.drag = false;
    this.stick.id = null;
    this.stick.x = this.stick.y = 0;
    this.look.id = null;
    this.moveX = this.moveY = 0;
    this.rotateDelta = this.zoomDelta = this.pitchDelta = 0;
    this.rdrag = null;
    this.pinch = null;
    this.slotSelect = -1;
    this.btnTouch = {};
    if (typeof document !== 'undefined') document.querySelectorAll('.tbtn.active').forEach(b => b.classList.remove('active'));
    this.resetStick();
  }

  /**
   * Reconciles held mouse actions with the buttons the browser says are down. A button released
   * outside the window (or over another app) never sends this page a pointerup, so without this
   * the attack or camera drag would stay held until the next click.
   */
  syncMouseButtons(buttons) {
    const b = Number(buttons) | 0;
    if (this.attackHeld && !(b & 1)) this.attackHeld = false;
    if (this.drag && !(b & 4)) this.drag = false;
    if (this.rdrag && !(b & 2)) this.rdrag = null;
  }

  /** Free camera: turn and tilt by a mouse movement in pixels. */
  orbitMouse(dx, dy) {
    const gain = lookRadiansPerPixel(window.innerWidth, { touch: false });
    this.rotateDelta += dx * gain;
    if (this.freeCam) this.pitchDelta += dy * gain;
  }

  bind() {
    const k = this.keys;
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      if (e.code === 'Tab') {
        if (!this.tabCamera || this.touch || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.target?.closest?.('button, select, a, [contenteditable], #panel, #dialog, #title, #char-select') || !this.canTabCamera?.()) return;
        e.preventDefault();
        if (!e.repeat) this.press('rotateR');
        return;
      }
      if (e.repeat) {
        if (e.code === 'Space') e.preventDefault();
        return;
      }
      k.add(e.code);
      // Escape always backs out; every other key does what the hunter's bindings say.
      if (e.code === 'Escape') {
        this.press('escape');
        return;
      }
      const action = (this.binds || DEFAULT_KEYS).actionFor(e.code);
      if (e.code === 'Space') e.preventDefault();
      if (!action || HOLD_ACTIONS.has(action)) return;
      const slot = /^slot(\d+)$/.exec(action);
      if (slot) this.slotSelect = Number(slot[1]) - 1;
      else this.press(action);
    });
    window.addEventListener('keyup', (e) => k.delete(e.code), true);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!e.shiftKey) { k.delete('ShiftLeft'); k.delete('ShiftRight'); }
      if (!this.touch) this.syncMouseButtons(e.buttons);
    }, true);
    window.addEventListener('blur', () => this.releaseControls());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseControls();
    });

    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        this.aim.x = e.clientX;
        this.aim.y = e.clientY;
        this.aim.has = true;
        if (this.drag && !this.touch) this.orbitMouse(e.movementX, e.movementY);
        if (this.rdrag && !this.touch) {
          // A right-button drag orbits the free camera once it has moved past a click's slop.
          this.rdrag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
          if (this.rdrag.moved > RIGHT_DRAG_SLOP) this.orbitMouse(e.movementX, e.movementY);
        }
      }
    });
    c.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (this.touch) return;
      this.aim.x = e.clientX;
      this.aim.y = e.clientY;
      this.aim.has = true;
      if (e.button === 0) {
        this.onPrimary?.(e.clientX, e.clientY);
        this.attackHeld = true;
        this.press('attack');
      } else if (e.button === 2) {
        // With the free camera a right-button drag orbits; a right click still loots or evades, on release.
        if (this.freeCam) this.rdrag = { moved: 0 };
        // The game may claim a right-click (a slain monster's body opens its loot); otherwise it evades.
        else if (!this.onSecondary?.(e.clientX, e.clientY)) this.press('evade');
      } else if (e.button === 1) {
        this.drag = true;
        e.preventDefault();
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0) this.attackHeld = false;
      if (e.button === 1) this.drag = false;
      if (e.button === 2 && this.rdrag) {
        const click = this.rdrag.moved <= RIGHT_DRAG_SLOP;
        this.rdrag = null;
        if (click && this.enabled && !this.touch && e.target === this.canvas && !this.onSecondary?.(e.clientX, e.clientY)) this.press('evade');
      }
    });
    window.addEventListener('pointercancel', (e) => {
      if (e.pointerType === 'mouse') this.syncMouseButtons(0);
    });
    const onWheel = (e) => {
      if (!this.enabled) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.target?.closest?.('#panel, #dialog, #title, #world-chat, #loading, #finder-ui, #charselect, .skill-hotbar-picker')) return;
      e.preventDefault();
      const step = Math.sign(e.deltaY) * Math.min(2.4, Math.max(0.35, Math.abs(e.deltaY) / 100));
      this.zoomDelta += step;
    };
    window.addEventListener('wheel', onWheel, { passive: false });

    window.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse' && !this.touch) return;
      this.touch = true;
      document.body.classList.add('touch');
      const t = e.target;
      // Native text focus and character preview gestures belong to the UI, not gameplay.
      if (t.closest?.('#charselect, input, textarea, select, [contenteditable]')) return;
      if (t.closest && t.closest('.tbtn, .slot, .mbtn, .mini, #panel, #dialog, #title, #loading, #rotate-overlay, #hunter-frame, #party-frame, #run-frame, #social-invite, #social-menu, #world-chat, #clock, #quest, #menu-col, #minimap-wrap, #center-bottom, #hotbar, .skill-hotbar-picker, #coliseum-ui, #finder-ui, #first-run, #loot-window, button, a')) return;
      e.preventDefault();
      try { t.setPointerCapture?.(e.pointerId); } catch { /* capture is best-effort */ }
      const vp = { w: window.innerWidth, h: window.innerHeight };
      if (this.stick.id === null && inStickZone(e.clientX, e.clientY, vp)) {
        this.stick.id = e.pointerId;
        this.stick.ox = e.clientX;
        this.stick.oy = e.clientY;
        this.stick.x = 0;
        this.stick.y = 0;
        this.stick.moved = 0;
        this.stick.startT = pressTime(e);
        this.showStick(e.clientX, e.clientY, 0, 0);
      } else if (this.look.id === null) {
        this.look.id = e.pointerId;
        this.look.x = e.clientX;
        this.look.y = e.clientY;
        this.look.moved = 0;
        this.look.startT = pressTime(e);
      } else if (this.freeCam && this.pinch === null) {
        // A second finger on open screen pinches the free camera in and out.
        this.pinch = { id: e.pointerId, x: e.clientX, y: e.clientY, d: Math.hypot(e.clientX - this.look.x, e.clientY - this.look.y) };
        this.look.moved += 99;
      }
    }, { passive: false });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !this.touch) return;
      if (e.pointerId === this.stick.id) {
        let dx = e.clientX - this.stick.ox;
        let dy = e.clientY - this.stick.oy;
        const max = 54;
        const d = Math.hypot(dx, dy);
        this.stick.moved = Math.max(this.stick.moved, d);
        if (d > max) {
          dx = (dx / d) * max;
          dy = (dy / d) * max;
        }
        this.stick.x = dx / max;
        this.stick.y = dy / max;
        this.showStick(this.stick.ox, this.stick.oy, dx, dy);
      } else if (e.pointerId === this.look.id) {
        const dx = e.clientX - this.look.x;
        const dy = e.clientY - this.look.y;
        this.look.x = e.clientX;
        this.look.y = e.clientY;
        // A vertical swipe in follow mode does not tilt the camera, but is still not a tap.
        this.look.moved += Math.abs(dx) + Math.abs(dy);
        if (this.pinch) this.pinchMoved();
        else {
          this.rotateDelta += dx * lookRadiansPerPixel(window.innerWidth, { touch: true });
          // The free camera also tilts with an up or down swipe.
          if (this.freeCam) this.pitchDelta += dy * (LOOK_SWIPE_RAD * 0.6) / Math.max(1, window.innerHeight);
        }
      } else if (this.pinch && e.pointerId === this.pinch.id) {
        this.pinch.x = e.clientX;
        this.pinch.y = e.clientY;
        this.pinchMoved();
      }
    });
    // A short press that barely moved is a tap on what is under the finger, in the stick's corner as anywhere else.
    const tapped = (e, press) => e.type === 'pointerup' && press.moved < 10 && pressTime(e) - press.startT < 350;
    const end = (e) => {
      if (e.pointerId === this.stick.id) {
        if (tapped(e, this.stick)) this.onPrimary?.(e.clientX, e.clientY, true);
        this.stick.id = null;
        this.stick.x = 0;
        this.stick.y = 0;
        this.resetStick();
      }
      if (this.pinch && (e.pointerId === this.pinch.id || e.pointerId === this.look.id)) this.pinch = null;
      if (e.pointerId === this.look.id) {
        if (tapped(e, this.look)) this.onPrimary?.(e.clientX, e.clientY, true);
        this.look.id = null;
      }
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    const releaseButton = (e) => {
      for (const [act, id] of Object.entries(this.btnTouch)) {
        if (id !== e.pointerId) continue;
        // At capture time leave the owning button to handle its own release. Clean up stray releases here.
        if (e.target?.closest?.('.tbtn')?.dataset.act === act) continue;
        delete this.btnTouch[act];
        if (act === 'shield') this.shieldBtn = false;
        if (act === 'attack') this.attackHeld = false;
        document.querySelectorAll('.tbtn').forEach(b => { if (b.dataset.act === act) b.classList.remove('active'); });
      }
    };
    window.addEventListener('pointerup', releaseButton, true);
    window.addEventListener('pointercancel', releaseButton, true);

    document.querySelectorAll('.tbtn').forEach((b) => {
      const act = b.dataset.act;
      const down = (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (this.btnTouch[act] != null) return;
        this.btnTouch[act] = e.pointerId;
        try { b.setPointerCapture?.(e.pointerId); } catch { /* synthetic / DevTools pointers */ }
        b.classList.add('active');
        if (act === 'shield') this.shieldBtn = true;
        else if (act === 'attack') {
          this.attackHeld = true;
          this.press('attack');
        } else if (!SKILL_ACTIONS.has(act) && act !== 'talk') this.press(act);
      };
      const up = (e) => {
        if (this.btnTouch[act] !== e.pointerId) return;
        delete this.btnTouch[act];
        b.classList.remove('active');
        if (act === 'shield') this.shieldBtn = false;
        if (act === 'attack') this.attackHeld = false;
        else if (this.enabled && e.type === 'pointerup' && act === 'talk') {
          e.preventDefault();
          e.stopPropagation();
          this.press('talk');
        } else if (this.enabled && e.type === 'pointerup' && SKILL_ACTIONS.has(act) && b.dataset.skillPickerConsumed !== '1') this.press(act);
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
    });

    document.querySelectorAll('[data-panel]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.press('panel:' + b.dataset.panel);
      })
    );
    // Desktop: the horseshoe in the menu column rides or dismounts, as the Mount key does (touch has #tb-mount).
    document.querySelectorAll('[data-action="mount"]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.press('mount');
      })
    );
    document.querySelectorAll('[data-action="rotate"]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.press('rotateR');
      })
    );
    document.getElementById('dialog').addEventListener('pointerdown', (e) => {
      if (e.target.closest('.dlg-choice')) return;
      e.stopPropagation();
      this.press('talk');
    });
  }

  /** Two fingers apart zoom the free camera in; together, out. */
  pinchMoved() {
    const p = this.pinch;
    const d = Math.hypot(p.x - this.look.x, p.y - this.look.y);
    this.zoomDelta += (p.d - d) / 28;
    p.d = d;
  }

  showStick(ox, oy, dx, dy) {
    const s = document.getElementById('stick');
    const knob = document.getElementById('stick-knob');
    s.style.left = ox - 59 + 'px';
    s.style.top = oy - 59 + 'px';
    s.style.bottom = 'auto';
    s.style.transformOrigin = 'center';
    s.style.transform = 'scale(1)';
    s.style.opacity = '1';
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  resetStick() {
    const s = document.getElementById('stick');
    s.style.left = '';
    s.style.top = '';
    s.style.bottom = '';
    s.style.transformOrigin = '';
    s.style.transform = '';
    s.style.opacity = '';
    document.getElementById('stick-knob').style.transform = '';
  }

  get shieldHeld() {
    return this.shieldBtn || (this.binds || DEFAULT_KEYS).held(this.keys, 'shield');
  }

  update() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    const b = this.binds || DEFAULT_KEYS;
    if (b.held(k, 'moveLeft')) x -= 1;
    if (b.held(k, 'moveRight')) x += 1;
    if (b.held(k, 'moveForward')) y -= 1;
    if (b.held(k, 'moveBack')) y += 1;
    if (this.stick.id !== null) {
      x += this.stick.x;
      y += this.stick.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const dead = 0.12;
    this.moveX = Math.abs(x) < dead && Math.abs(y) < dead ? 0 : x;
    this.moveY = Math.abs(x) < dead && Math.abs(y) < dead ? 0 : y;
    if (k.has('ArrowLeft') && k.has('ControlLeft')) this.rotateDelta -= 0.03;
    if (this.freeCam && k.has('ControlLeft')) {
      if (k.has('ArrowRight')) this.rotateDelta += 0.03;
      if (k.has('ArrowUp')) this.pitchDelta -= 0.02;
      if (k.has('ArrowDown')) this.pitchDelta += 0.02;
    }
  }
}

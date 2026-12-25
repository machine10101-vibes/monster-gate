/**
 * First-run tutorial: five short steps (move, attack, evade, open the bag, talk) shown once per
 * device to a hunter entering the world for the first time. Every step advances on the real action,
 * and the card has a Skip button. Nothing here pauses the game or touches the hunt's save.
 */
import { keyLabel } from '../engine/keybinds.js';

export const FIRST_RUN_KEY = 'mg-first-run-v1';

/** How far (world units) the hunter must walk for the move step. */
export const MOVE_DISTANCE = 4;

export const keyFor = (game, id, fallback) => {
  try {
    const code = game?.input?.binds?.keysFor?.(id)?.[0];
    return code ? keyLabel(code) : fallback;
  } catch {
    return fallback;
  }
};

/** The steps, with text for keyboard or touch. `done(game, run)` reads live game state. */
export function firstRunSteps(game, touch = !!game?.input?.touch) {
  const k = (id, fb) => keyFor(game, id, fb);
  const moveKeys = [k('moveForward', 'W'), k('moveLeft', 'A'), k('moveBack', 'S'), k('moveRight', 'D')].join(' ');
  return [
    {
      id: 'move',
      title: 'Move',
      text: touch ? 'Drag the stick on the left side of the screen to walk.' : `Walk with ${moveKeys} or the arrow keys.`,
      done: (g, run) => {
        const p = g?.player?.pos;
        if (!p || !run.origin) return false;
        return Math.hypot(p.x - run.origin.x, p.z - run.origin.z) >= MOVE_DISTANCE;
      },
    },
    {
      id: 'attack',
      title: 'Attack',
      text: touch ? 'Tap the big sword button to swing.' : `Press ${k('attack', 'J')} or left-click to swing your weapon.`,
      done: (g, run) => run.seen.has('attack'),
    },
    {
      id: 'evade',
      title: 'Evade',
      text: touch ? 'Tap the roll button to dodge out of harm.' : `Press ${k('evade', 'Space')} or right-click to roll out of harm.`,
      done: (g, run) => run.seen.has('evade'),
    },
    {
      id: 'bag',
      title: 'Inventory',
      text: touch ? 'Open your bag from the menu buttons to see your gear and loot.' : `Press ${k('panel:bag', 'B')} to open your bag, where your gear and loot go.`,
      done: (g, run) => run.seen.has('bag') || (g?.hud?.panelOpen && g?.hud?.panelId === 'bag'),
    },
    {
      id: 'talk',
      title: 'Talk',
      text: touch
        ? 'Walk up to a villager in Oakhollow and tap the talk button. They hand out quests and training.'
        : `Walk up to a villager in Oakhollow and press ${k('talk', 'F')}. They hand out quests and training.`,
      done: (g, run) => run.seen.has('talk') || !!g?.talkNpc,
    },
  ];
}

export function firstRunDone(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    return storage?.getItem?.(FIRST_RUN_KEY) === 'done';
  } catch {
    return true;
  }
}

function markDone(storage) {
  try {
    storage?.setItem?.(FIRST_RUN_KEY, 'done');
  } catch {
    /* private mode: the tutorial may show again next time */
  }
}

/**
 * The running tutorial. `note(action)` records an action the game performed; `update()` runs each
 * frame and advances the card. `doc` and `storage` are injectable for tests.
 */
export class FirstRun {
  constructor(game, { doc = typeof document !== 'undefined' ? document : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}) {
    this.game = game;
    this.doc = doc;
    this.storage = storage;
    this.steps = firstRunSteps(game);
    this.index = 0;
    this.seen = new Set();
    this.origin = null;
    this.active = false;
    this.finished = false;
    this.holdT = 0;
    this.el = null;
  }

  /** Show the tutorial if this device has not finished or skipped it. Returns whether it started. */
  start() {
    if (this.active || firstRunDone(this.storage)) return false;
    this.active = true;
    this.index = 0;
    this.seen.clear();
    this.origin = this.game?.player?.pos ? { x: this.game.player.pos.x, z: this.game.player.pos.z } : null;
    this.render();
    return true;
  }

  note(action) {
    if (this.active) this.seen.add(action);
  }

  /** Per-frame check. Waits for the step's action, then a short beat so the tick is visible. */
  update(dt = 0) {
    if (!this.active) return;
    if (!this.origin && this.game?.player?.pos) this.origin = { x: this.game.player.pos.x, z: this.game.player.pos.z };
    const step = this.steps[this.index];
    if (!step) return this.finish(false);
    // Stay out of the way of open menus, except for the beat that shows a finished step.
    if (this.el) this.el.hidden = !!this.game?.hud?.panelOpen && this.holdT <= 0 && step.id !== 'bag';
    if (this.holdT > 0) {
      this.holdT -= dt;
      if (this.holdT <= 0) this.advance();
      return;
    }
    let ok = false;
    try {
      ok = !!step.done(this.game, this);
    } catch {
      ok = false;
    }
    if (ok) {
      this.holdT = 0.6;
      this.el?.classList.add('fr-ok');
    }
  }

  advance() {
    this.holdT = 0;
    this.index += 1;
    if (this.index >= this.steps.length) return this.finish(false);
    // The move step measures from where the hunter stood when it was shown; later steps do not care.
    this.render();
  }

  skip() {
    this.finish(true);
  }

  finish(skipped) {
    if (!this.active) return;
    this.active = false;
    this.finished = true;
    markDone(this.storage);
    this.el?.remove();
    this.el = null;
    if (!skipped) this.game?.hud?.toast?.('You are ready, hunter. Villagers with a marker overhead have quests for you.', 4200);
  }

  render() {
    const doc = this.doc;
    if (!doc?.createElement) return;
    const step = this.steps[this.index];
    if (!step) return;
    if (!this.el) {
      this.el = doc.createElement('div');
      this.el.id = 'first-run';
      this.el.setAttribute('role', 'status');
      this.el.setAttribute('aria-live', 'polite');
      (doc.getElementById?.('hud') || doc.body)?.appendChild(this.el);
    }
    this.el.classList.remove('fr-ok');
    const dots = this.steps.map((_, i) => `<i class="${i < this.index ? 'on' : i === this.index ? 'now' : ''}"></i>`).join('');
    this.el.innerHTML =
      `<div class="fr-head"><b>Tutorial · ${step.title}</b><span class="fr-n">${this.index + 1}/${this.steps.length}</span></div>` +
      `<p class="fr-text"></p>` +
      `<div class="fr-foot"><span class="fr-dots">${dots}</span><button type="button" class="fr-skip">Skip tutorial</button></div>`;
    // Step text comes from key labels, so set it as text rather than markup.
    const p = this.el.querySelector?.('.fr-text');
    if (p) p.textContent = step.text;
    const btn = this.el.querySelector?.('.fr-skip');
    btn?.addEventListener?.('click', (e) => {
      e.preventDefault?.();
      e.stopPropagation?.();
      this.skip();
    });
  }
}

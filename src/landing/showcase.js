/**
 * The landing showcase: the site's first page. A guided, interactive tour of the live game world that announces
 * the beta. The camera flies between staged scenes; every figure in them is the game's own model, drawn by the
 * game's own renderer: display-only hunters (RemoteHunter, as the voyage cutscene uses them) and puppet monsters
 * (Monster with `puppet`, which animates but runs no AI, deals no damage and earns nothing).
 *
 * It never signs in, saves, or opens a World 1 socket. "Enter the Gate" closes it and shows the title card (Play, then the login).
 */
import { RemoteHunter } from '../entities/remote.js';
import { Monster } from '../entities/monsters.js';
import { noteSpecial } from '../entities/bossSpecials.js';
import { BOSS_SPECIALS, inMark, specialWind } from '../data/bossSpecials.js';
import { playRemoteSkillFx } from '../net/remoteFx.js';
import { SKILLS } from '../data/skills.js';
import { METALS } from '../data/metals.js';
import { GATE, MINE, TOWN } from '../world/terrain.js';
import { AUTO_ADVANCE_S, SCENES, sceneIndex, shouldShowShowcase, tourTick, wrapIndex } from './showcaseScenes.js';
import { CATCH_TIME } from '../systems/catchHaul.js';

/** What the fishing scene pulls up, in turn. */
const LANDED = ['trout', 'salmon', 'tuna'];

export { AUTO_ADVANCE_S, IDLE_RESUME_S, VEIL_MAX_S } from './showcaseScenes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** The layout where the caption is a sheet under the world (see showcase.css). */
const PHONE_QUERY = '(max-width: 760px), (orientation: portrait)';

const FAR_CUT = 160;
/** Keys that scroll the landing page when the tour is its hero (left and right still turn the tour's pages). */
const PAGE_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']);
const SKY_DEFAULT_HOUR = 10.2;

const full = (set, extra = {}) => ({ helm: set, chest: set, arms: set, legs: set, boots: set, ...extra });

/** What each class wears and wields on the tour, and the skills a click casts, in order. */
const CLASS_KIT = {
  warrior: { name: 'Warrior', armor: full('volcanumset'), held: 'volcgreatsword', skills: ['whirlwind', 'earthquake', 'cleave', 'bloodstorm', 'worldsplitter'] },
  ranger: { name: 'Ranger', armor: full('darkleather', { quiver: 'quiver' }), held: 'darkbow', skills: ['multishot', 'rainofarrows', 'poisonvolley', 'aimedshot', 'blightstorm'] },
  mage: { name: 'Mage', armor: full('grandiosecloth'), held: 'grandiosestaff', skills: ['fireball', 'meteor', 'chainlightning', 'blizzard', 'icenova', 'cataclysm'] },
  paladin: { name: 'Paladin', armor: full('holyset', { shield: 'dragonite' }), held: 'holyhammer', skills: ['smite', 'holynova', 'consecration', 'divinestorm', 'hammerofwrath'] },
  rogue: { name: 'Rogue', armor: full('darkleather'), held: 'darkdagger', skills: ['fanofknives', 'eviscerate', 'smokebomb', 'bladeflurry', 'thousandcuts'] },
};

const GATE_BROOD = ['slime', 'voidslime', 'boar', 'wraith', 'timberwolf', 'orcscout', 'budgedragon', 'tiger', 'raptor', 'gloamhound', 'snowyeti'];

const BOSSES = {
  darksycle: { type: 'darksycledragon', name: 'Darksycle Dragon', back: 11, moves: [['windup', 'slash'], ['ascend'], ['windup', 'sickle'], ['windup', 'gloom']] },
  volcanum: { type: 'volcanum', name: 'Volcanum', back: 13, moves: [['windup', 'breath'], ['windup', 'slash'], ['ascend'], ['windup', 'tail']] },
  yeti: { type: 'yetiking', name: 'Ravenous Snow Yeti King', back: 9, moves: [['roar'], ['rakewind'], ['slamwind'], ['breathwind']] },
  budge: { type: 'giantbudgedragon', name: 'Giant Budge Dragon', back: 11, moves: [['slamwind'], ['sweepwind'], ['gustwind']] },
};
/** Bosses that take to the air. */
const FLYERS = new Set(['darksycledragon', 'volcanum']);
const AIR_STATES = new Set(['ascend', 'air', 'descend']);
/** The follow-up a wind-up state turns into, so a told attack plays through (only if a monster's own AI fails). */
const FOLLOW = { windup: 'recover', rakewind: 'rake1', slamwind: 'slam', breathwind: 'breath', sweepwind: 'sweep', gustwind: 'gust', ascend: 'air', air: 'descend', descend: 'idle', roar: 'idle', rake1: 'recover', slam: 'recover', breath: 'recover', sweep: 'recover', gust: 'recover', recover: 'idle' };
const FOLLOW_AT = { windup: 1.1, rakewind: 0.7, slamwind: 0.9, breathwind: 0.9, sweepwind: 0.9, gustwind: 0.9, ascend: 1.6, air: 3.2, descend: 1.4, roar: 1.8, rake1: 0.6, slam: 0.8, breath: 1.6, sweep: 0.9, gust: 1.2, recover: 0.7 };

const ARMORY_SETS = {
  dragonite: { name: 'Dragonite Plate', armor: full('dragonite', { shield: 'dragonite' }), cls: 'warrior' },
  rune: { name: 'Rune Plate', armor: full('rune', { shield: 'rune' }), cls: 'paladin' },
  volcanum: { name: 'Volcanum Plate', armor: full('volcanumset', { cape: 'volcanumcape' }), cls: 'warrior' },
  yeti: { name: 'Yeti Leathers', armor: full('yetileather', { cape: 'yeticape' }), cls: 'ranger' },
  dusk: { name: 'Gloomweave Robes', armor: full('darkcloth', { cape: 'duskcape' }), cls: 'mage' },
  tide: { name: 'Tidescale Plate', armor: full('grandioseset', { cape: 'tidecape' }), cls: 'warrior' },
};
const ARMORY_WEAPONS = [
  ['ninegates', 'Nine Gates'], ['wintereclipse', 'Winter Eclipse'], ['stormcinder', 'Stormcinder'], ['skyrendglaive', 'Skyrend Glaive'],
  ['grimthreshscythe', 'Grimthresh Scythe'], ['grandiosestaff', 'Grandiose Staff'], ['volcanumwing', 'Volcanum Wing'], ['yetikingaxe', 'Yeti King Axe'],
  ['darkbow', 'Duskfang Bow'], ['dragonitesword', 'Dragonite Sword'],
];

const TOOL_OF = { mine: 'pickaxe', chop: 'hatchet' };

/** Paces and timings of a tour fighter, in metres and seconds. */
const RUN = 5.4;
const STRAFE = 3.6;
const ROLL = { len: 3.4, d: 0.42 };
const MELEE = new Set(['warrior', 'paladin', 'rogue']);
/** How the game's floating-text kinds read in the tour's own layer. */
const FLOAT_CLS = { crit: 'warn', gold: 'gold', heal: 'soft', miss: 'soft' };
const WIND_STATES = new Set(['windup', 'rakewind', 'slamwind', 'breathwind', 'sweepwind', 'gustwind']);
const HUNT_FOES = ['budgedragon', 'tiger', 'orcscout', 'timberwolf', 'raptor', 'boar'];
const rnd = (a, b) => a + Math.random() * (b - a);
const turn = (from, to, k) => from + angDiff(from, to) * Math.min(1, k);

export class Showcase {
  constructor(game, doc = typeof document !== 'undefined' ? document : null) {
    this.game = game;
    this.doc = doc;
    this.active = false;
    this.root = doc?.getElementById('showcase') || null;
    this.index = 0;
    this.clock = 0;
    this.hunters = [];
    this.monsters = [];
    this.timers = [];
    this.bars = new Map();
    this.sceneState = {};
    this.cam = null;
    this.user = { yaw: 0, pitch: 0 };
    this.idle = 0;
    this.hold = 0;
    this.seq = 0;
    this.shake = 0;
    this.pointer = null;
    this.hover = null;
    this.post = null;
    this.reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.bound = false;
  }

  /** True inside the landing page's frame (/play/?embed=tour): the tour is the site's hero there. */
  static embedded(loc = globalThis.location, win = globalThis.window) {
    const q = new URLSearchParams(String(loc?.search || '').replace(/^\?/, ''));
    return q.get('embed') === 'tour' && !!win && win.parent !== win;
  }

  /**
   * The light tour (/play/?embed=tour&lite=1): the landing asks for it after its last load ended while the tour ran,
   * which is how iPad Safari and Brave restart a tab whose memory peaks. Low quality, no multisampling, fewer extras.
   */
  static liteTour(loc = globalThis.location, win = globalThis.window) {
    const q = new URLSearchParams(String(loc?.search || '').replace(/^\?/, ''));
    return Showcase.embedded(loc, win) && q.get('lite') === '1';
  }

  /** Whether the tour opens on this load (see shouldShowShowcase). */
  static wanted(loc = globalThis.location) {
    return shouldShowShowcase({ search: loc?.search || '', embedded: Showcase.embedded(loc) });
  }

  get lite() {
    // On the landing page the tour always runs at full quality on every device (the glow is the one exception on
    // phones and tablets: see loadPost).
    if (Showcase.embedded()) return Showcase.liteTour();
    return !!(this.game.input?.touch || this.game.quality?.id === 'low');
  }

  open(at = null) {
    if (this.active || !this.root || !this.game.world) return false;
    this.active = true;
    this.bind();
    if (import.meta.env?.DEV) globalThis.__mgTour = this;
    this.doc.body.classList.add('mg-showcase');
    this.root.hidden = false;
    this.root.classList.remove('hidden');
    this.embedded = Showcase.embedded();
    if (this.embedded) {
      this.doc.body.classList.add('mg-embed');
      try { window.parent.postMessage({ type: 'mg-tour-ready' }, location.origin); } catch { /* standalone */ }
      window.addEventListener('message', (e) => {
        if (e.origin !== location.origin || e.data?.type !== 'mg-tour-visible') return;
        this.game.embedPaused = !e.data.visible;
      });
    }
    this.prevPlayerVisible = this.game.player?.obj?.visible;
    if (this.game.player?.obj) this.game.player.obj.visible = false;
    const fromUrl = sceneIndex(new URLSearchParams(globalThis.location?.search || '').get('scene'));
    this.cam = null;
    this.go(at ?? fromUrl ?? 0, true);
    this.loadPost();
    return true;
  }

  /**
   * Glow on the Gate, spells and torches: loaded after the tour is on screen. Never on phones or tablets, even on
   * the landing page: its multisampled full-screen buffers cost a phone's GPU enough to lose the WebGL context,
   * which shows as the tour flashing black until the GPU comes back.
   */
  loadPost() {
    if (this.post || this.lite || this.game.input?.touch || this.reduced || new URLSearchParams(globalThis.location?.search || '').get('glow') === '0') return;
    import('./showcasePost.js')
      .then(({ createTourPost }) => {
        if (this.active && !this.post) this.post = createTourPost(this.game);
      })
      .catch((err) => console.warn('MG showcase glow skipped', err));
  }

  /** Leave the tour for the login card (or because a hunt or the character screen took over). */
  close() {
    if (!this.active) return;
    this.active = false;
    this.clearStage();
    this.post?.dispose?.();
    this.post = null;
    this.doc.body.classList.remove('mg-showcase');
    this.root.hidden = true;
    this.root.classList.add('hidden');
    this.setMarker(null);
    if (this.game.player?.obj && this.prevPlayerVisible != null) this.game.player.obj.visible = this.prevPlayerVisible;
    try {
      this.game.sky?.setHour?.(SKY_DEFAULT_HOUR);
    } catch { /* the sky keeps its hour */ }
  }

  enterLogin() {
    if (this.embedded) {
      // On the landing page the tour is the hero: Enter leaves for the game's title card (Play opens the login).
      try {
        window.top.location.assign('/play/');
      } catch {
        window.location.assign('/play/');
      }
      return;
    }
    this.close();
    const title = this.doc.getElementById('title');
    if (title && !this.game.started && !this.game.charSelect?.active) title.classList.remove('hidden');
    this.doc.getElementById('btn-play')?.focus?.({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ */
  /* DOM                                                                */
  /* ------------------------------------------------------------------ */

  el(id) {
    return this.doc.getElementById(id);
  }

  bind() {
    if (this.bound) return;
    this.bound = true;
    const stage = this.el('sc-stage');
    const rail = this.el('sc-rail');
    rail.innerHTML = '';
    SCENES.forEach((s, i) => {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'sc-stop';
      b.dataset.i = String(i);
      b.setAttribute('aria-label', `${s.rail}: ${s.title}`);
      b.innerHTML = `<i aria-hidden="true"></i><span>${s.rail}</span>`;
      b.addEventListener('click', () => this.go(i));
      rail.appendChild(b);
    });
    // Damage numbers and health bars, pinned over the world.
    this.layer = this.doc.createElement('div');
    this.layer.className = 'sc-floats';
    this.layer.setAttribute('aria-hidden', 'true');
    stage.after(this.layer);

    for (const id of ['sc-enter', 'sc-enter-2']) this.el(id)?.addEventListener('click', () => this.enterLogin());
    this.el('sc-prev')?.addEventListener('click', () => this.step(-1));
    this.el('sc-next')?.addEventListener('click', () => this.step(1));
    this.el('sc-act')?.addEventListener('click', () => {
      this.touched();
      this.act();
    });

    // Drag the world to look around (or, in the armory, to turn the hunter); a press without a drag acts on
    // exactly what is under the pointer.
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, sy: e.screenY, sy0: e.screenY, moved: 0, id: e.pointerId, axis: '', touch: e.pointerType !== 'mouse' };
      stage.setPointerCapture?.(e.pointerId);
      this.touched();
    });
    stage.addEventListener('pointermove', (e) => {
      this.pointer = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      // On the landing page an upright swipe scrolls the page below the tour; a sideways one still looks around.
      // Measured on the screen: the frame itself moves under the finger as the page scrolls.
      if (this.embedded && drag.touch) {
        const sdy = e.screenY - drag.sy;
        drag.sy = e.screenY;
        if (!drag.axis && drag.moved >= 8) {
          drag.axis = Math.abs(e.clientY - drag.y0) > Math.abs(e.clientX - drag.x0) ? 'y' : 'x';
          // The first few pixels, held back while the direction was unclear.
          if (drag.axis === 'y') this.scrollPage(-(drag.sy - drag.sy0));
          if (drag.axis === 'y') return;
        } else if (drag.axis === 'y') {
          this.scrollPage(-sdy);
          return;
        }
        if (!drag.axis) return;
      }
      const model = SCENES[this.index].id === 'armory' ? this.sceneState.model : null;
      if (model) {
        model.yaw += dx * 0.012;
        this.sceneState.spinHold = 2.5;
      } else this.user.yaw -= dx * 0.006;
      this.user.pitch = clamp(this.user.pitch + dy * 0.004, -0.3, 0.55);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation();
      const tap = drag.moved < 8;
      drag = null;
      if (tap && e.type === 'pointerup') this.tap(e.clientX, e.clientY);
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('pointerleave', () => { this.pointer = null; });
    stage.addEventListener('click', (e) => e.stopPropagation());

    // The wheel turns the page: each notch of scroll is the next or the previous scene.
    // (Not in the landing page's frame: there the wheel scrolls the landing page below the tour. It is caught here,
    // ahead of the game's own wheel zoom, and handed to the page, since a frame cannot scroll its parent itself.)
    globalThis.addEventListener?.('wheel', (e) => {
      if (!this.embedded) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (globalThis.innerHeight || 800) : 1;
      this.scrollPage(e.deltaY * unit);
    }, { capture: true, passive: false });
    let wheelAt = 0;
    this.root.addEventListener('wheel', (e) => {
      if (this.embedded) return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - wheelAt < 650 || Math.abs(e.deltaY) < 4) return;
      wheelAt = now;
      this.step(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    // A sideways swipe on the caption turns the page on a phone.
    const cap = this.el('sc-caption');
    // On a phone the caption is a drop-down: shut, it is one line and the world keeps the screen.
    const fold = this.el('sc-fold');
    const setFold = (shut) => {
      cap.classList.toggle('folded', shut);
      fold.setAttribute('aria-expanded', String(!shut));
      fold.setAttribute('aria-label', shut ? 'Show details' : 'Hide details');
    };
    setFold(!!globalThis.matchMedia?.(PHONE_QUERY)?.matches);
    fold.addEventListener('click', () => {
      this.touched();
      setFold(!cap.classList.contains('folded'));
    });
    let sw = null;
    cap.addEventListener('touchstart', (e) => { sw = e.touches[0] ? { x: e.touches[0].clientX } : null; }, { passive: true });
    cap.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      if (sw && t && Math.abs(t.clientX - sw.x) > 44) this.step(t.clientX < sw.x ? 1 : -1);
      sw = null;
    }, { passive: true });

    this.onKey = (e) => {
      if (!this.active || e.target?.closest?.('input, textarea, select')) return;
      const k = e.key;
      // On the landing page the up and down keys scroll the page, as they would anywhere else on it.
      if (this.embedded && PAGE_KEYS.has(k)) {
        this.post2Page({ type: 'mg-tour-key', key: k });
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') this.step(1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') this.step(-1);
      else if (k === ' ') this.act();
      else if (k === 'Enter' && !e.target?.closest?.('button, a')) this.enterLogin();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    globalThis.addEventListener?.('keydown', this.onKey, true);
  }

  touched() {
    this.idle = 0;
  }

  /** Tell the landing page around the frame something (only ever the page this frame was served with). */
  post2Page(msg) {
    try {
      globalThis.parent?.postMessage(msg, globalThis.location.origin);
    } catch { /* standalone */ }
  }

  /** Scroll the landing page by dy pixels (embedded only). */
  scrollPage(dy) {
    const n = Math.round(Number(dy) || 0);
    if (this.embedded && n) this.post2Page({ type: 'mg-tour-scroll', dy: n });
  }

  step(d) {
    this.touched();
    this.go(wrapIndex(this.index + d, SCENES.length));
  }

  paintCaption() {
    const s = SCENES[this.index];
    this.el('sc-kicker').textContent = `${String(this.index + 1).padStart(2, '0')} / ${String(SCENES.length).padStart(2, '0')} · ${s.kicker}`;
    this.el('sc-title').textContent = s.title;
    this.el('sc-text').textContent = s.text;
    const list = this.el('sc-points');
    list.innerHTML = '';
    for (const p of s.points || []) {
      const li = this.doc.createElement('li');
      li.textContent = p;
      list.appendChild(li);
    }
    const chips = this.el('sc-chips');
    chips.innerHTML = '';
    for (const [id, label] of s.chips || []) {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'sc-chip';
      b.dataset.id = id;
      b.textContent = label;
      b.addEventListener('click', () => {
        this.touched();
        this.chip(id);
      });
      chips.appendChild(b);
    }
    this.el('sc-act-label').textContent = s.action;
    this.root.dataset.scene = s.id;
    this.setNote('');
    const cap = this.el('sc-caption');
    cap.classList.remove('in');
    void cap.offsetWidth;
    cap.classList.add('in');
    const rail = this.el('sc-rail');
    for (const b of rail.children) {
      const on = Number(b.dataset.i) === this.index;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'step' : 'false');
      // Scroll the rail itself: asking the browser to bring the button into view would also drag the landing
      // page back up to the frame.
      if (on) rail.scrollLeft = Math.max(0, b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2);
    }
  }

  markChip(id) {
    for (const b of this.el('sc-chips').children) b.classList.toggle('on', b.dataset.id === id);
  }

  setNote(text) {
    const n = this.el('sc-note');
    if (!n) return;
    n.textContent = text || '';
    n.classList.toggle('show', !!text);
    if (text) {
      n.classList.remove('pop');
      void n.offsetWidth;
      n.classList.add('pop');
    }
  }

  /** A pulsing ring pinned to a spot in the world, naming what a click does there. */
  setMarker(spot) {
    this.marker = spot;
    const m = this.el('sc-marker');
    if (m && !spot) m.classList.remove('show');
  }

  /** A number or word that rises from a point in the world and fades: a hit, a block, a catch. */
  float(x, y, z, text, cls = '') {
    if (!this.layer || this.layer.childElementCount > 40) return;
    const [sx, sy, vis] = this.game.screenOf(x, y, z, true);
    if (!vis) return;
    const d = this.doc.createElement('b');
    d.className = `sc-float ${cls}`;
    d.textContent = text;
    d.style.left = `${(sx + rnd(-14, 14)).toFixed(0)}px`;
    d.style.top = `${(sy + rnd(-8, 8)).toFixed(0)}px`;
    this.layer.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }

  /* ------------------------------------------------------------------ */
  /* scenes                                                             */
  /* ------------------------------------------------------------------ */

  go(i, instant = false) {
    const n = wrapIndex(i, SCENES.length);
    if (!instant && n === this.index && this.cam) return;
    // Already cutting to this scene: let that cut land rather than start it over.
    if (!instant && n === this.cutTo && this.el('sc-veil')?.classList.contains('on')) return;
    const s = SCENES[n];
    const to = this.sceneCam(s);
    const far = !this.cam || Math.hypot(to.x - this.cam.x, to.z - this.cam.z) > FAR_CUT;
    const swap = () => {
      this.clearStage();
      this.index = n;
      this.hold = 0;
      this.user.yaw = 0;
      this.user.pitch = 0;
      this.dodge = 0;
      this.dodgeWant = 0;
      this.target = to;
      // A cut arrives a little wide and settles in.
      if (far || this.reduced || !this.cam) this.cam = { ...to, dist: to.dist * (this.reduced ? 1 : 1.3) };
      this.sceneState = {};
      this.paintCaption();
      try {
        this.enterScene(s);
      } catch (err) {
        console.warn('MG showcase scene', s.id, err);
      }
    };
    if (far && this.cam && !instant) {
      // Too far to fly: a flash of the Gate covers the cut while the land streams in. The flash always lifts, even
      // if the scene throws or the tour closed meanwhile (frame() also lifts one left on too long).
      const veil = this.el('sc-veil');
      veil?.classList.add('on');
      this.veilAt = this.clock;
      this.cutTo = n;
      const my = ++this.seq;
      setTimeout(() => {
        if (my !== this.seq) return;
        if (!this.active) {
          veil?.classList.remove('on');
          return;
        }
        try {
          swap();
        } catch (err) {
          console.warn('MG showcase cut', s.id, err);
        } finally {
          setTimeout(() => { if (my === this.seq) veil?.classList.remove('on'); }, 900);
        }
      }, 380);
    } else {
      this.seq++;
      this.el('sc-veil')?.classList.remove('on');
      swap();
    }
  }

  get narrow() {
    const w = globalThis.innerWidth || 1280;
    return w < (globalThis.innerHeight || 720) || w <= 760;
  }

  /** A scene's camera, resolved against the live world (some places are only known once the world is built). */
  sceneCam(s) {
    const w = this.game.world;
    let { x, z } = s.cam;
    if (s.id === 'arena') {
      const a = arenaSpot(w);
      x = a.x;
      z = a.z;
    }
    const y = (Number(w.heightAt(x, z)) || 0) + (s.cam.lift || 0);
    // Held upright a phone sees a narrow slice: stand further back so the whole scene fits.
    const dist = s.cam.dist * (this.narrow ? s.cam.narrow ?? 1.55 : 1);
    const yaw = s.cam.clear ? this.clearYaw(x, z, s.cam.yaw, dist * Math.cos(s.cam.pitch), s.cam.spread) : s.cam.yaw;
    return { x, y, z, yaw, pitch: s.cam.pitch, dist };
  }

  /**
   * The side nearest `yaw` from which the camera sees (x, z) with no tree, rock or building in the way.
   * The land is dense, so a fixed bearing would often put a trunk between the visitor and the scene.
   */
  clearYaw(x, z, yaw, reach, spread = 1.5) {
    const w = this.game.world;
    if (typeof w.free !== 'function') return yaw;
    let best = yaw;
    let bestRun = -1;
    for (let i = 0; i <= 16; i++) {
      const off = Math.ceil(i / 2) * 0.2 * (i % 2 ? 1 : -1);
      if (Math.abs(off) > spread) break;
      const a = yaw + off;
      let run = 0;
      for (let r = 2; r <= reach + 2; r += 1.25) {
        if (!w.free(x + Math.sin(a) * r, z + Math.cos(a) * r, 1.3)) break;
        run = r;
      }
      if (run >= reach + 0.75) return a;
      if (run > bestRun) {
        bestRun = run;
        best = a;
      }
    }
    return best;
  }

  ground(x, z) {
    return Number(this.game.world.heightAt(x, z)) || 0;
  }

  /** Run `fn` in `sec` seconds of tour time, unless the scene changes first. */
  after(sec, fn) {
    this.timers.push({ t: sec, fn });
  }

  /* ------------------------------------------------------------------ */
  /* figures                                                            */
  /* ------------------------------------------------------------------ */

  addHunter(spec, x, z, yaw) {
    const g = this.game;
    const id = `tour:${this.hunters.length}:${Math.random().toString(36).slice(2, 7)}`;
    try {
      const h = new RemoteHunter(g, id, spec.name || 'Hunter');
      h.driven = true;
      h.setAppearance({ look: { cls: spec.cls || 'warrior' }, armor: spec.armor || {}, held: spec.held || 'blade', sheath: null });
      const a = {
        kind: 'hunter', h, x, z, yaw, act: null, spec, n: this.hunters.length, hp: 100, maxHp: 100, barT: 0,
        // The fighter's own state: see tickFighter.
        f: { cool: rnd(0.2, 0.9), combo: 0, shots: 0, roll: null, stun: 0, block: 0, spot: null, moveTo: null, cast: null, deadT: 0, skill: 0, skillCd: rnd(1.4, 3.6) },
        target: null, foes: null, leash: null, fights: false, mortal: false,
      };
      this.hunters.push(a);
      return a;
    } catch (err) {
      console.warn('MG showcase hunter skipped', err);
      return null;
    }
  }

  dress(a, spec) {
    if (!a) return;
    a.spec = { ...a.spec, ...spec };
    try {
      a.h.look = { ...(a.h.look || {}), cls: a.spec.cls || a.h.look?.cls };
      a.h.setAppearance({ look: { cls: a.spec.cls || 'warrior' }, armor: a.spec.armor || {}, held: a.spec.held || 'blade', sheath: null });
    } catch (err) {
      console.warn('MG showcase dress', err);
    }
  }

  addMonster(type, x, z, yaw = 0, hp = 120) {
    const g = this.game;
    try {
      const m = new Monster(g, type, x, z);
      m.puppet = true;
      m.tour = true;
      m.yaw = yaw;
      m.home = { x, z };
      g.monsters.push(m);
      const a = {
        kind: 'monster', m, t: 0, walk: null, hp, maxHp: hp, barT: 0, name: m.name || type,
        // The beast's own state: see tickBeast.
        b: { cd: rnd(1.2, 2.6), phase: null, pt: 0, reach: 1.5, turn: 5, speed: Math.min(3.4, (m.def?.speed || 2.6)) },
        target: null, fights: false, boss: false, leash: null, driven: true, aiOff: false,
      };
      this.monsters.push(a);
      m.drive = (dt) => this.runAI(a, dt);
      return a;
    } catch (err) {
      console.warn('MG showcase monster skipped', type, err);
      return null;
    }
  }

  dropMonster(a, burst = false) {
    if (!a || a.gone) return;
    a.gone = true;
    const g = this.game;
    const m = a.m;
    if (burst) g.fx?.burst?.(m.x, m.y + 0.6 + (m.hover || 0), m.z, [0xc27bff, 0xff3b3b, 0xffffff], 14, 3.2, 0.1, 0.55);
    const i = g.monsters.indexOf(m);
    if (i >= 0) g.monsters.splice(i, 1);
    try {
      m.dispose();
    } catch { /* already gone */ }
    this.monsters = this.monsters.filter((x) => x !== a);
    this.dropBar(a);
  }

  dropHunters() {
    for (const a of this.hunters) {
      a.gone = true;
      this.dropBar(a);
      try {
        a.h.dispose();
      } catch { /* never finished building */ }
    }
    this.hunters = [];
  }

  /**
   * The Colosseum is its own stage, kept hidden far from the map: show it in place of the land, as a match
   * does, without changing realm (the tour is still the title screen).
   */
  showArena(on) {
    const w = this.game.world;
    const arena = w?.colosseum;
    if (!arena?.group || !w.group || !!this.arenaShown === on) return;
    this.arenaShown = on;
    if (on) arena.raise('grand');
    else arena.lower?.(); // it gives its memory back: a phone shows this tour too
    arena.group.visible = on;
    w.group.visible = !on;
    if (this.game.sky) this.game.sky.indoors = on;
  }

  clearStage() {
    this.showArena(false);
    this.timers = [];
    for (const a of [...this.monsters]) this.dropMonster(a);
    this.dropHunters();
    this.monsters = [];
    for (const el of this.bars.values()) el.remove();
    this.bars.clear();
    if (this.layer) this.layer.textContent = '';
    this.hover = null;
    this.setMarker(null);
  }

  posOf(a) {
    return a.kind === 'hunter' ? a : a.m;
  }

  /** How far from a figure's centre its body reaches, for standing next to it and for picking it. */
  radOf(a) {
    if (a.kind === 'hunter') return 0.45;
    return Math.max(0.5, (a.m.radius || 0.7) * (a.boss ? 1 : 1));
  }

  headOf(a) {
    if (a.kind === 'hunter') return (a.y != null ? a.y : this.ground(a.x, a.z)) + 2.1;
    const m = a.m;
    return m.y + (m.hover || 0) + Math.max(1.3, this.radOf(a) * 1.7 + 0.7);
  }

  /** Move a figure, keeping it on the scene's ground. */
  shift(a, dx, dz) {
    const p = this.posOf(a);
    let x = p.x + dx;
    let z = p.z + dz;
    const L = a.leash;
    if (L) {
      const ox = x - L.x;
      const oz = z - L.z;
      const d = Math.hypot(ox, oz);
      if (d > L.r) {
        x = L.x + (ox / d) * L.r;
        z = L.z + (oz / d) * L.r;
      }
    }
    p.x = x;
    p.z = z;
  }

  /** Run a hunter toward a point, turning into the run. True once there. */
  runTo(a, gx, gz, speed, dt) {
    const dx = gx - a.x;
    const dz = gz - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) return true;
    const v = Math.min(d, speed * dt);
    this.shift(a, (dx / d) * v, (dz / d) * v);
    a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 12);
    return false;
  }

  /** The nearest living figure of the other side. */
  nearestFoe(a) {
    const pool = a.foes || (a.kind === 'hunter' ? this.monsters : this.hunters);
    const p = this.posOf(a);
    let best = null;
    let bd = Infinity;
    for (const o of pool) {
      if (o === a || o.gone || o.dead || (o.kind === 'monster' && !o.fights)) continue;
      const q = this.posOf(o);
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  /* ---- hunters ---- */

  /**
   * One fighter's moment-to-moment choices. Blade and hammer run in, swing a three-hit string, step round their
   * foe and roll (or raise a shield) out of a telegraphed blow; bow and staff hold their range and keep moving.
   */
  tickFighter(a, dt) {
    const f = a.f;
    f.cool = Math.max(0, f.cool - dt);
    f.block = Math.max(0, f.block - dt);
    const base = { s: 'idle', t: 0, d: 0, c: 0, hk: a.spec.held, sh: f.block > 0 ? 1 : 0, h: a.hurtPulse || 0 };
    a.hurtPulse = 0;
    a.act = base;
    if (a.dead) {
      f.deadT += dt;
      a.act = { ...base, s: 'dead', t: f.deadT, d: 1, sh: 0 };
      return;
    }
    if (!a.mortal && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + dt * 9);
    if (f.roll) {
      const r = f.roll;
      r.t += dt;
      const v = (r.len / r.d) * dt;
      this.shift(a, r.dx * v, r.dz * v);
      a.yaw = turn(a.yaw, Math.atan2(r.dx, r.dz), dt * 20);
      a.act = { ...base, s: 'roll', t: r.t, d: r.d, sh: 0 };
      if (r.t >= r.d) f.roll = null;
      return;
    }
    if (f.stun > 0) {
      f.stun -= dt;
      a.act = { ...base, s: 'stagger', t: 0.35 - f.stun, d: 0.35 };
      return;
    }
    if (f.moveTo) {
      if (this.runTo(a, f.moveTo.x, f.moveTo.z, RUN, dt) || (f.moveTo.t -= dt) <= 0) f.moveTo = null;
      return;
    }
    if (!a.fights) return;
    let T = a.target;
    if (!T || T.gone || T.dead) T = a.target = this.nearestFoe(a);
    if (!T) return;
    const tp = this.posOf(T);
    const dx = tp.x - a.x;
    const dz = tp.z - a.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const edge = d - this.radOf(T);
    const toT = Math.atan2(dx, dz);
    const melee = MELEE.has(a.spec.cls);
    const busy = !!a.h.swing;

    // Class skills are part of every fighter's rotation: the next one of their class goes off when it is ready
    // (or at once, when the visitor asked for it) and the fighter is in place for it.
    f.skillCd -= dt;
    if (!f.cast && f.skillCd <= 0) f.cast = { id: this.nextSkill(a), T };
    if (f.cast && !busy && (!melee || edge < 3.2)) {
      const c = f.cast;
      f.cast = null;
      f.skillCd = rnd(3.4, 5.2);
      f.cool = 1.05;
      this.useSkill(a, c.id, c.T && !c.T.gone && !c.T.dead ? c.T : T);
      return;
    }

    if (melee) {
      if (f.spot) {
        // Stepping round the foe between strings.
        if (this.runTo(a, f.spot.x, f.spot.z, STRAFE, dt) || (f.spot.t -= dt) <= 0) f.spot = null;
        return;
      }
      if (edge > 2 && !busy) {
        this.runTo(a, tp.x - (dx / d) * (this.radOf(T) + 1.5), tp.z - (dz / d) * (this.radOf(T) + 1.5), f.cast ? RUN * 1.15 : RUN, dt);
        return;
      }
      a.yaw = turn(a.yaw, toT, dt * 12);
      if (f.cool <= 0 && !busy && f.block <= 0) {
        const combo = f.combo;
        const dur = combo === 2 ? 0.62 : 0.48;
        this.swing(a, combo, dur);
        f.combo = (combo + 1) % 3;
        f.cool = dur + (combo === 2 ? 0.75 : 0.1);
        this.after(dur * 0.5, () => this.hit(a, T, rnd(16, 27) * (combo === 2 ? 1.5 : 1), { reach: 3.1 }));
        // An arena opponent sees the blade coming and sometimes rolls clear.
        if (T.kind === 'hunter' && !MELEE.has(T.spec.cls) && Math.random() < 0.45) this.rollAway(T, a, 0.12);
        if (combo === 2) {
          const ang = Math.atan2(a.x - tp.x, a.z - tp.z) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.7, 1.2);
          const r = this.radOf(T) + 1.7;
          this.after(dur + 0.05, () => { if (!a.dead) f.spot = { x: tp.x + Math.sin(ang) * r, z: tp.z + Math.cos(ang) * r, t: 1.1 }; });
        }
      }
      return;
    }

    // Bow and staff: keep the range, keep moving.
    if (f.spot) {
      const close = edge < 4.2;
      if (this.runTo(a, f.spot.x, f.spot.z, close ? RUN : STRAFE, dt) || (f.spot.t -= dt) <= 0) f.spot = null;
      return;
    }
    if ((edge < 4.6 || edge > 11.5 || f.shots >= 2) && !busy) {
      f.shots = 0;
      const ang = Math.atan2(a.x - tp.x, a.z - tp.z) + rnd(-0.75, 0.75);
      const r = this.radOf(T) + rnd(6.8, 8.6);
      f.spot = { x: tp.x + Math.sin(ang) * r, z: tp.z + Math.cos(ang) * r, t: 2.2 };
      return;
    }
    a.yaw = turn(a.yaw, toT, dt * 12);
    if (f.cool <= 0 && !busy && Math.abs(angDiff(a.yaw, toT)) < 0.25) {
      const dur = 0.6;
      this.swing(a, f.combo, dur);
      f.combo = (f.combo + 1) % 3;
      f.shots++;
      f.cool = dur + rnd(0.35, 0.7);
      this.after(dur * 0.55 + d / 26, () => this.hit(a, T, rnd(13, 21), { reach: 99 }));
    }
  }

  /** Roll a hunter clear of `from`, after `wait` seconds. */
  rollAway(a, from, wait = 0) {
    this.after(wait, () => {
      if (a.gone || a.dead || a.f.roll) return;
      const p = this.posOf(from);
      const away = Math.atan2(a.x - p.x, a.z - p.z) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1.1);
      a.f.roll = { t: 0, d: ROLL.d, len: ROLL.len, dx: Math.sin(away), dz: Math.cos(away) };
      a.f.spot = null;
    });
  }

  swing(a, combo = 0, dur = 0.5) {
    try {
      a.h.swingN = (a.h.swingN || 0) + 1;
      a.h.playSwing(combo, dur, a.spec.held);
    } catch { /* a figure mid-rebuild */ }
  }

  cast(a, id, at = null) {
    if (!a) return false;
    const yaw = at ? Math.atan2(at.x - a.x, at.z - a.z) : a.yaw;
    a.yaw = yaw;
    try {
      a.h.yaw = yaw;
      a.h.playSkill(id, yaw);
      return playRemoteSkillFx(this.game, a.h, id) !== false;
    } catch (err) {
      console.warn('MG showcase cast', id, err);
      return false;
    }
  }

  /** The next skill of a hunter's class, in the order the class kit lists them. */
  nextSkill(a) {
    const kit = CLASS_KIT[a.spec.cls] || CLASS_KIT.warrior;
    return kit.skills[a.f.skill++ % kit.skills.length];
  }

  /**
   * A hunter uses one of their class's own skills (data/skills.js) on a target: the game's cast pose and effect,
   * the skill's name over their head, and its blow on the target and on every foe inside the skill's area.
   */
  useSkill(a, id, T) {
    const sk = SKILLS[id] || {};
    const tp = T ? this.posOf(T) : null;
    this.cast(a, id, tp);
    this.float(a.x, this.headOf(a) + 0.5, a.z, sk.name || id, 'skill');
    if (!T) return;
    const melee = MELEE.has(a.spec.cls);
    const dmg = 30 + (sk.power || 14) * 2;
    const area = sk.radius || (sk.reach ? sk.reach + 0.6 : 0);
    // Around the caster for blade and hammer, around the target for bow and staff.
    const at = melee ? { x: a.x, z: a.z } : { x: tp.x, z: tp.z };
    const pool = a.foes || this.monsters;
    this.after(melee ? 0.34 : 0.5, () => {
      this.hit(a, T, dmg * rnd(0.9, 1.15), { crit: true, reach: melee ? 4.6 : 99 });
      if (!area) return;
      for (const o of [...pool]) {
        if (o === T || o.gone || o.dead) continue;
        const q = this.posOf(o);
        if (Math.hypot(q.x - at.x, q.z - at.z) - this.radOf(o) < area) this.hit(a, o, dmg * 0.6, { reach: 99 });
      }
    });
  }

  /** The visitor asks a hunter for their next skill, on a target. */
  order(a, T = null) {
    if (!a || a.dead) return null;
    const kit = CLASS_KIT[a.spec.cls];
    const id = this.nextSkill(a);
    if (T) a.target = T;
    if (a.fights) a.f.cast = { id, T };
    else this.useSkill(a, id, T);
    return `${kit.name}: ${SKILLS[id]?.name || id}`;
  }

  /* ---- hits ---- */

  /** A blow lands (if its target is still there, in reach, and not rolling through it). True if it did. */
  hit(from, T, dmg, { crit = false, reach = 3 } = {}) {
    if (!T || T.gone || T.dead || from.gone || (from.kind === 'hunter' && from.dead)) return false;
    const p = this.posOf(from);
    const q = this.posOf(T);
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d - this.radOf(T) > reach) return false;
    const n = Math.max(1, Math.round(dmg));
    const g = this.game;
    if (T.kind === 'monster') {
      const m = T.m;
      // The white hit flash at most a few times a second: four hunters at once would otherwise keep a boss white.
      if (this.clock - (T.flashAt ?? -9) > (T.boss ? 0.7 : 0.3)) {
        T.flashAt = this.clock;
        m.flashDir = { x: dx / d, z: dz / d };
        m.lastServerHitId = null;
        try {
          m.playServerHitFx(null);
        } catch { /* a model mid-build */ }
      }
      T.hp -= n;
      T.barT = 5;
      this.float(m.x, this.headOf(T), m.z, String(n), crit ? 'crit' : '');
      if (T.boss) {
        if (crit) this.shake = Math.max(this.shake, 0.18);
        // Below half health a boss flies into its own frenzy, as in a real fight; it never falls on the tour.
        if (T.hp <= T.maxHp * 0.5 && !m.enraged && T.driven && !T.aiOff) this.guarded(T, () => m.enrage());
        if (T.hp <= T.maxHp * 0.12) {
          T.hp = T.maxHp * 0.6;
          if (!T.driven || T.aiOff) {
            this.float(m.x, this.headOf(T) + 1, m.z, 'Enraged!', 'warn');
            g.fx?.shockwave?.(m.x, m.y + 0.2, m.z, 0xff3b3b, 7);
          }
        }
      } else if (T.hp <= 0) this.slay(T);
      return true;
    }
    // A hunter is struck: unless they are mid-roll, or have a shield up.
    if (T.f.roll) {
      this.float(T.x, this.headOf(T), T.z, 'Dodged', 'soft');
      return false;
    }
    if (T.f.block > 0) {
      this.float(T.x, this.headOf(T), T.z, 'Blocked', 'soft');
      g.vfx?.sparks?.(T.x, this.ground(T.x, T.z) + 1.2, T.z, [0xffffff, 0xffd67a], 8, 2, 0.06, 0.3, 1);
      return false;
    }
    T.hp -= n;
    T.barT = 5;
    T.hurtPulse = 0.35;
    T.f.stun = 0.35;
    T.f.spot = null;
    this.shift(T, (dx / d) * 0.8, (dz / d) * 0.8);
    this.float(T.x, this.headOf(T), T.z, `-${n}`, 'hurt');
    g.fx?.burst?.(T.x, this.ground(T.x, T.z) + 1.2, T.z, [0xff5a46, 0xffffff], 5, 1.4, 0.05, 0.3);
    if (T.mortal && T.hp <= 0) {
      T.hp = 0;
      T.dead = true;
      T.f.deadT = 0;
      this.float(T.x, this.headOf(T) + 0.5, T.z, 'Defeated', 'warn');
    } else if (!T.mortal) T.hp = Math.max(22, T.hp);
    return true;
  }

  slay(a) {
    const m = a.m;
    const g = this.game;
    const y = m.y + 0.8;
    g.fx?.burst?.(m.x, y, m.z, [0xffffff, 0xfff2c0, 0xff5a46], 18, 3.4, 0.11, 0.6);
    g.fx?.burst?.(m.x, y, m.z, [0xedc874, 0xfff2c0], 10, 2.2, 0.07, 0.9);
    g.fx?.ring?.(m.x, m.y + 0.1, m.z, 0xedc874, 18, 3.4, 0.08, 0.5);
    this.float(m.x, this.headOf(a) + 0.4, m.z, `${a.name} slain`, 'gold');
    this.sceneState.slain = (this.sceneState.slain || 0) + 1;
    this.dropMonster(a);
    this.onSlain?.(a);
  }

  /* ---- monsters ---- */

  /**
   * One beast's choices: turn on its hunter, close in, rear back (the tell every fighter can read), lunge,
   * recover. A boss stands its ground and plays its own attacks through instead (see provoke).
   */
  tickBeast(a, dt) {
    const m = a.m;
    const b = a.b;
    a.t += dt;
    if (!m.hover) m.y = this.ground(m.x, m.z);
    if (a.walk) {
      // On its way somewhere first (out of the Gate, into the clearing).
      const dx = a.walk.x - m.x;
      const dz = a.walk.z - m.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) a.walk = null;
      else {
        const v = Math.min(d, a.walk.speed * dt);
        m.x += (dx / d) * v;
        m.z += (dz / d) * v;
        m.yaw = turn(m.yaw, Math.atan2(dx, dz), dt * 6);
        if (m.state !== 'chase') {
          m.state = 'chase';
          m.t = 0;
        }
        return;
      }
    }
    // From here on a monster's own AI moves it (see drive), unless it could not run.
    if (a.driven && !a.aiOff) return;
    if (a.boss) {
      this.tickBoss(a, dt);
      return;
    }
    if (!a.fights) {
      if (m.state === 'chase') {
        m.state = 'idle';
        m.t = 0;
      }
      return;
    }
    let T = a.target;
    if (!T || T.gone || T.dead) T = a.target = this.nearestFoe(a);
    if (!T) {
      if (m.state === 'chase') m.state = 'idle';
      return;
    }
    const dx = T.x - m.x;
    const dz = T.z - m.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const edge = d - this.radOf(a) - 0.4;
    const toT = Math.atan2(dx, dz);
    b.cd -= dt;
    if (b.phase) {
      b.pt += dt;
      if (b.phase === 'windup') {
        m.yaw = turn(m.yaw, toT, dt * 3);
        if (b.pt >= 0.62) {
          b.phase = 'attack';
          b.pt = 0;
          m.applyServerAnimState?.('attack');
          // The lunge itself.
          const step = Math.min(0.9, Math.max(0, edge - 0.2));
          this.shift(a, Math.sin(m.yaw) * step, Math.cos(m.yaw) * step);
          m.kick = Math.max(m.kick || 0, 0.5);
          for (const h of this.hunters) {
            if (h.dead || h.gone) continue;
            const hx = h.x - m.x;
            const hz = h.z - m.z;
            const hd = Math.hypot(hx, hz);
            if (hd - this.radOf(a) < b.reach + 0.7 && Math.abs(angDiff(m.yaw, Math.atan2(hx, hz))) < 1.1) this.hit(a, h, rnd(9, 16), { reach: 99 });
          }
        }
      } else if (b.phase === 'attack' && b.pt >= 0.4) {
        b.phase = 'recover';
        b.pt = 0;
        m.applyServerAnimState?.('recover');
      } else if (b.phase === 'recover' && b.pt >= 0.55) {
        b.phase = null;
        b.cd = rnd(1.5, 2.8);
        m.applyServerAnimState?.('idle');
      }
      return;
    }
    m.yaw = turn(m.yaw, toT, dt * b.turn);
    if (edge > b.reach) {
      const v = Math.min(edge - b.reach + 0.1, b.speed * dt);
      this.shift(a, (dx / d) * v, (dz / d) * v);
      if (m.state !== 'chase') {
        m.state = 'chase';
        m.t = 0;
      }
      return;
    }
    if (m.state === 'chase') {
      m.state = 'idle';
      m.t = 0;
    }
    if (b.cd <= 0) {
      b.phase = 'windup';
      b.pt = 0;
      m.applyServerAnimState?.('windup');
      this.warn(a, 0.62, b.reach + 1.4);
    }
  }

  /** A blow is coming in `sec` seconds: fighters in its way roll clear or raise a shield (most of the time). */
  warn(a, sec, radius) {
    const m = a.m;
    for (const h of this.hunters) {
      if (h.dead || h.gone || !h.fights) continue;
      if (Math.hypot(h.x - m.x, h.z - m.z) - this.radOf(a) > radius) continue;
      if (h.spec.cls === 'paladin') {
        if (Math.random() < 0.8) this.after(Math.max(0, sec - 0.35), () => { h.f.block = 0.8; });
      } else if (Math.random() < 0.72) this.rollAway(h, a, Math.max(0, sec - 0.26));
    }
  }

  /** A boss turns on its hunters and plays a told attack through its states; the strike lands on the turn. */
  tickBoss(a, dt) {
    const m = a.m;
    const st = this.sceneState;
    let T = a.target;
    if (!T || T.gone || T.dead || a.t > (a.retarget || 0)) {
      const pool = this.hunters.filter((h) => !h.dead && !h.gone);
      T = a.target = pool[Math.floor(Math.random() * pool.length)] || null;
      a.retarget = a.t + rnd(3, 5);
    }
    const flying = m.state === 'ascend' || m.state === 'air' || m.state === 'descend';
    if (T && !a.chain) m.yaw = turn(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 1.6);
    if (a.chain) {
      a.ct += dt;
      const at = FOLLOW_AT[m.state];
      if (at && a.ct >= at) {
        const was = m.state;
        const next = FOLLOW[was] || 'idle';
        m.state = next;
        m.t = 0;
        a.ct = 0;
        if (WIND_STATES.has(was)) this.bossStrike(a);
        if (was === 'descend') this.bossStrike(a, 0.7);
        if (next === 'idle') a.chain = false;
      }
    } else if (!flying) {
      st.bossT = (st.bossT ?? 4) - dt;
      if (st.bossT <= 0) this.provoke(a);
    }
  }

  provoke(a) {
    const st = this.sceneState;
    const def = BOSSES[st.bossId];
    if (!def || !a) return false;
    if (a.driven && !a.aiOff) {
      // The boss's own AI picks the attack; a provoke only makes it act now, and every other one (for a dragon)
      // sends it into the air.
      const m = a.m;
      if (AIR_STATES.has(m.state) || /wind|windup|breath/.test(m.state)) return false;
      st.move++;
      m.cd = 0;
      if (FLYERS.has(m.type) && st.move % 2) m.skyCd = 0;
      return true;
    }
    if (a.chain) return false;
    const [state, atk] = def.moves[st.move % def.moves.length];
    st.move++;
    st.bossT = rnd(4.5, 6.5);
    const m = a.m;
    m.state = state;
    m.t = 0;
    if (atk) m.atk = atk;
    a.chain = true;
    a.ct = 0;
    if (WIND_STATES.has(state)) {
      this.warn(a, FOLLOW_AT[state] || 1, 7.5);
      this.game.fx?.ring?.(m.x, m.y + 0.15, m.z, 0xff3b3b, 30, 7, 0.12, FOLLOW_AT[state] || 1);
    }
    return true;
  }

  bossStrike(a, scale = 1) {
    const m = a.m;
    const g = this.game;
    this.shake = Math.max(this.shake, 0.55 * scale);
    g.fx?.shockwave?.(m.x, m.y + 0.2, m.z, 0xff5a12, 7 * scale);
    g.fx?.dust?.(m.x, m.y, m.z, 10, 3);
    for (const h of this.hunters) {
      if (h.dead || h.gone) continue;
      if (Math.hypot(h.x - m.x, h.z - m.z) - this.radOf(a) < 6.2 * scale) this.hit(a, h, rnd(18, 30), { reach: 99 });
    }
  }

  /* ---- the monsters' own AI ---- */

  /**
   * Runs a tour monster's own AI for this frame: its real chase, telegraphs and attacks (a dragon's sickles,
   * gloom orbs, flight and dive, Volcanum's breath, the Yeti King's rakes and hurls). Called from the puppet
   * branch of Monster.update. The monster stays a puppet everywhere else, and while its AI runs it sees the game
   * through guardGame: its quarry is a stand-in for a tour fighter, its shots are drawn for show and land through
   * the tour's own hit, and nothing reaches a player, a save or a server. False lets the plain puppet run.
   */
  runAI(a, dt) {
    if (!this.active || a.gone || a.aiOff || a.walk || !a.fights) return false;
    const T = a.target && !a.target.gone && !a.target.dead ? a.target : (a.target = this.nearestFoe(a));
    if (!T) return false;
    const m = a.m;
    const P = a.stand || (a.stand = this.standIn(a));
    P.bind(T, dt);
    const real = m.game;
    m.game = a.guard || (a.guard = this.guardGame(a));
    m.puppet = false;
    try {
      if (a.boss) a.sigIn = (a.sigIn ?? rnd(5, 8)) - dt;
      if (m.dead) a.sig = null;
      if (a.sig || (a.sigIn <= 0 && this.startSignature(a, T))) this.runSignature(a, dt);
      else m.update(dt);
    } catch (err) {
      a.aiOff = true;
      console.warn('MG showcase monster AI off', m.type, err);
    } finally {
      m.puppet = true;
      m.game = real;
    }
    // A telegraph going up is the tell every fighter reads: they roll clear or raise a shield.
    if (m.teleSlot && m.teleSlot !== a.tele) this.warn(a, 0.5, a.boss ? 9 : 4.5);
    a.tele = m.teleSlot;
    return !a.aiOff;
  }

  /** A boss begins its signature attack (src/data/bossSpecials.js): what World 1 does in the game, done here for show. */
  startSignature(a, T) {
    const m = a.m;
    const sp = BOSS_SPECIALS[m.type];
    if (!sp || m.dead || (m.state !== 'chase' && m.state !== 'idle') || (m.hover || 0) > 0.5 || Math.hypot(T.x - m.x, T.z - m.z) > sp.range[1]) return false;
    const yaw = Math.atan2(T.x - m.x, T.z - m.z);
    const wind = specialWind(sp, m.enraged || m.hp < m.maxHp / 2);
    a.sig = { sp, s: -wind, left: sp.marks({ x: m.x, z: m.z, yaw, ax: T.x, az: T.z }) };
    m.serverSp = [m.x, m.z, yaw, T.x, T.z, (a.sigs = (a.sigs || 0) + 1)];
    m.yaw = yaw;
    m.vx = m.vz = 0;
    m.clearWarn();
    this.setSignature(m, `${sp.name}wind`);
    this.warn(a, wind + a.sig.left[0].at, 9);
    return true;
  }

  setSignature(m, state) {
    m.state = state;
    m.t = 0;
    noteSpecial(m, state);
  }

  /** One frame of it: the boss moves through it, and each mark strikes whoever stands in it as it lands. */
  runSignature(a, dt) {
    const m = a.m;
    const g = a.sig;
    const before = g.s;
    g.s += dt;
    m.t += dt;
    m.flash = Math.max(0, m.flash - dt);
    m.hitT = Math.max(0, m.hitT - dt);
    if (before < 0 && g.s >= 0) this.setSignature(m, g.sp.name);
    const due = g.left.filter((k) => k.at <= g.s);
    g.left = g.left.filter((k) => k.at > g.s);
    for (const h of due.length ? this.hunters : []) {
      if (!h.dead && !h.gone && due.some((k) => inMark(k, h.x, h.z))) this.hit(a, h, rnd(18, 30), { reach: 99 });
    }
    if (g.s >= g.sp.strike) {
      a.sig = null;
      a.sigIn = rnd(11, 16);
      this.setSignature(m, 'idle');
      m.cd = 1.4;
    }
    m.animate(dt, 99);
  }

  /** Run `fn` on a tour monster while it sees the guarded game (for the game's own methods that act through it). */
  guarded(a, fn) {
    const m = a.m;
    const real = m.game;
    m.game = a.guard || (a.guard = this.guardGame(a));
    try {
      fn();
    } catch (err) {
      console.warn('MG showcase', err);
    } finally {
      m.game = real;
    }
  }

  /** The tour fighter a monster's AI hunts, in the shape the AI reads a hunter in. Its hurt is the tour's hit. */
  standIn(a) {
    const tour = this;
    const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
    const P = {
      pos: vec(), vel: vec(), knock: vec(), x: 0, z: 0, dead: false, invuln: 0, chillT: 0, T: null, game: null,
      hurt: (dmg) => this.hit(a, P.T, Number(dmg) || 6, { reach: 99 }),
      chill() {},
      push() {},
      bind(T, dt) {
        const px = P.pos.x;
        const pz = P.pos.z;
        const fresh = P.T !== T;
        P.T = T;
        P.pos.x = P.x = T.x;
        P.pos.z = P.z = T.z;
        P.pos.y = T.y != null ? T.y : tour.ground(T.x, T.z);
        P.vel.x = fresh || !(dt > 0) ? 0 : (T.x - px) / dt;
        P.vel.z = fresh || !(dt > 0) ? 0 : (T.z - pz) / dt;
        P.dead = !!T.dead;
        P.invuln = T.f?.roll ? 1 : 0;
      },
    };
    return P;
  }

  /**
   * The game as a tour monster's AI sees it: the same world, effects and camera, but its quarry is the stand-in,
   * there is no network or World 1 link (so it runs here, not on a server), its projectiles are for show,
   * its camera shake is the tour's, and its floating words come up in the tour's own layer.
   */
  guardGame(a) {
    const game = this.game;
    const tour = this;
    const hud = new Proxy(game.hud || {}, {
      get: (t, k) => (k === 'floatText' ? (sx, sy, text, cls) => tour.floatScreen(sx, sy, text, cls) : Reflect.get(t, k)),
    });
    const over = {
      player: a.stand || (a.stand = this.standIn(a)),
      net: null,
      remotes: null,
      mmo: null,
      hud,
      spawnProjectile: (o) => tour.enemyShot(a, o),
      shake: (k) => { tour.shake = Math.max(tour.shake, Math.min(0.7, (Number(k) || 0) * 1.3)); },
      punch: () => {},
    };
    const g = new Proxy(game, {
      get: (t, k) => (Object.prototype.hasOwnProperty.call(over, k) ? over[k] : Reflect.get(t, k)),
    });
    over.player.game = g;
    return g;
  }

  /**
   * A monster's shot: drawn as the game draws it, but for show (it hurts no one by itself); the tour lands it on
   * the first fighter in its path, when it gets there.
   */
  enemyShot(a, o) {
    try {
      this.game.spawnProjectile({ ...o, owner: 'enemy', cosmetic: true, homing: 0, dmg: 0 });
    } catch (err) {
      console.warn('MG showcase shot', err);
    }
    const vx = Number(o.vx) || 0;
    const vz = Number(o.vz) || 0;
    const v2 = vx * vx + vz * vz;
    if (!(v2 > 0)) return;
    const life = Number(o.life) || 2;
    let best = null;
    let bt = Infinity;
    for (const h of this.hunters) {
      if (h.dead || h.gone) continue;
      const t = ((h.x - o.x) * vx + (h.z - o.z) * vz) / v2;
      if (t < 0 || t > life || t >= bt) continue;
      if (Math.hypot(o.x + vx * t - h.x, o.z + vz * t - h.z) < (Number(o.r) || 0.5) + 0.6) {
        bt = t;
        best = h;
      }
    }
    if (best) this.after(bt, () => this.hit(a, best, Number(o.dmg) || 8, { reach: 99 }));
  }

  /** A word from the game (a monster's "Takes flight!") at a point of the screen, in the tour's layer. */
  floatScreen(sx, sy, text, cls = '') {
    if (!this.layer || this.layer.childElementCount > 40 || !Number.isFinite(sx) || !Number.isFinite(sy)) return;
    const d = this.doc.createElement('b');
    d.className = `sc-float ${FLOAT_CLS[cls] || 'gold'}`;
    d.textContent = String(text);
    d.style.left = `${sx.toFixed(0)}px`;
    d.style.top = `${sy.toFixed(0)}px`;
    this.layer.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }

  /* ------------------------------------------------------------------ */
  /* scene set-up                                                       */
  /* ------------------------------------------------------------------ */

  enterScene(s) {
    const st = this.sceneState;
    this.onSlain = null;
    if (s.id === 'gate') {
      st.loosed = 0;
      st.next = 0.8;
      // The guards hold a line a few strides out; what comes through has to walk to them.
      const leash = { x: GATE.x, z: GATE.z + 13, r: 6.5 };
      st.leash = leash;
      const guards = [['warrior', -2.6, 10], ['ranger', 3.4, 15]];
      if (!this.lite) guards.push(['paladin', 2.2, 9.5]);
      for (const [cls, dx, dz] of guards) {
        const a = this.addHunter({ cls, ...CLASS_KIT[cls] }, GATE.x + dx, GATE.z + dz, Math.PI);
        if (a) {
          a.fights = true;
          a.leash = leash;
        }
      }
      this.onSlain = () => this.setNote(`Monsters slain: ${st.slain} · loosed: ${st.loosed}`);
      this.setMarker({ x: GATE.x, y: this.ground(GATE.x, GATE.z + 1) + 3.2, z: GATE.z + 1, label: 'Open the Gate' });
    } else if (s.id === 'hunt') {
      const { x, z } = s.cam;
      st.cls = 'warrior';
      st.foeN = 0;
      st.leash = { x, z, r: 7.5 };
      st.hero = this.addHunter({ cls: 'warrior', ...CLASS_KIT.warrior }, x - 2.4, z, Math.PI / 2);
      if (st.hero) {
        st.hero.fights = true;
        st.hero.leash = st.leash;
      }
      this.spawnFoe(true);
      this.onSlain = () => this.after(1.1, () => this.spawnFoe(false));
      this.markChip('warrior');
    } else if (s.id === 'boss') {
      const { x, z } = s.cam;
      st.leash = { x, z: z + 1, r: 10 };
      st.party = [
        this.addHunter({ cls: 'paladin', ...CLASS_KIT.paladin }, x + 0.5, z + 2.6, Math.PI),
        this.addHunter({ cls: 'mage', ...CLASS_KIT.mage }, x + 4, z + 6.8, Math.PI),
        this.addHunter({ cls: 'warrior', ...CLASS_KIT.warrior }, x - 2.6, z + 3, Math.PI),
        this.lite ? null : this.addHunter({ cls: 'ranger', ...CLASS_KIT.ranger }, x - 5, z + 7, Math.PI),
      ].filter(Boolean);
      for (const a of st.party) {
        a.fights = true;
        a.leash = st.leash;
      }
      st.move = 0;
      this.setBoss('darksycle');
    } else if (s.id === 'gather') {
      st.metal = 0;
      this.setGather('mine');
    } else if (s.id === 'armory') {
      const { x, z } = s.cam;
      st.weapon = 0;
      st.model = this.addHunter({ cls: 'warrior', ...ARMORY_SETS.dragonite, held: ARMORY_WEAPONS[0][0] }, x, z, 0);
      st.set = 'dragonite';
      st.flourish = 3;
      this.markChip('dragonite');
      this.setNote(`${ARMORY_SETS.dragonite.name} · ${ARMORY_WEAPONS[0][1]}`);
    } else if (s.id === 'arena') {
      this.showArena(true);
      this.setArena('1v1');
    } else if (s.id === 'beta') {
      st.fire = 0.8;
    }
  }

  /** The next monster of the hunt walks into the clearing. */
  spawnFoe(first) {
    const st = this.sceneState;
    const s = SCENES[this.index];
    if (s.id !== 'hunt') return;
    const { x, z } = s.cam;
    const type = HUNT_FOES[st.foeN % HUNT_FOES.length];
    st.foeN++;
    const ang = first ? Math.PI / 2 : rnd(0, TAU);
    const r = first ? 3 : 8.5;
    const a = this.addMonster(type, x + Math.sin(ang) * r, z + Math.cos(ang) * r, ang + Math.PI, 150);
    if (!a) return;
    a.fights = true;
    a.leash = st.leash;
    st.foe = a;
    if (!first) {
      a.walk = { x: x + Math.sin(ang) * 3.5, z: z + Math.cos(ang) * 3.5, speed: 3 };
      this.game.fx?.ring?.(a.m.x, a.m.y + 0.15, a.m.z, 0xff3b3b, 16, 3, 0.08, 0.5);
      this.setNote(`A ${a.name} appears`);
    }
  }

  setBoss(id) {
    const st = this.sceneState;
    const s = SCENES[this.index];
    const def = BOSSES[id];
    if (!def) return;
    if (st.boss) this.dropMonster(st.boss, true);
    const { x, z } = s.cam;
    st.bossId = id;
    st.boss = this.addMonster(def.type, x, z - def.back + 3.5, 0, 4000);
    st.move = 0;
    st.bossT = 3;
    this.markChip(id);
    this.setNote(def.name);
    if (st.boss) {
      const a = st.boss;
      a.boss = true;
      a.fights = true;
      a.name = def.name;
      a.barT = 1e9;
      // A dragon takes to the air within the first few seconds of the scene (its own AI decides when exactly).
      if (FLYERS.has(a.m.type)) a.m.skyCd = rnd(2.5, 4);
      for (const h of st.party || []) h.target = a;
      this.game.fx?.ring?.(a.m.x, a.m.y + 0.2, a.m.z, 0xff3b3b, 26, 6, 0.12, 0.7);
    }
  }

  setGather(kind) {
    const st = this.sceneState;
    const w = this.game.world;
    this.dropHunters();
    st.kind = kind;
    st.u = 0;
    let stand = null;
    let face = null;
    if (kind === 'mine') {
      const n = (w.rockNodes || []).find((r) => r.type === 'copper') || (w.rockNodes || [])[0];
      if (n) {
        stand = { x: n.standX, z: n.standZ };
        face = { x: n.x, z: n.z };
      } else {
        stand = { x: MINE.x - 3, z: MINE.z };
        face = { x: MINE.x, z: MINE.z };
      }
    } else if (kind === 'chop') {
      const n = (w.treeNodes || []).find((t) => t.type === 'birch') || (w.treeNodes || [])[0];
      stand = n ? { x: n.standX, z: n.standZ } : { x: 51, z: 75 };
      face = n ? { x: n.x, z: n.z } : { x: 50, z: 74 };
    } else {
      const n = (w.fishSpots || []).find((f) => f.kind === 'rod') || (w.fishSpots || [])[0];
      stand = n ? { x: n.standX, z: n.standZ, y: n.standY } : { x: 57, z: 101, y: 1 };
      face = n ? { x: n.x, z: n.z, y: n.y } : { x: 52, z: 101, y: 0.35 };
    }
    st.face = face;
    const yaw = Math.atan2(face.x - stand.x, face.z - stand.z);
    const held = kind === 'fish' ? 'fishrod' : `${METALS[st.metal].id}${TOOL_OF[kind]}`;
    st.worker = this.addHunter({ cls: 'ranger', armor: full('budgeleather'), held }, stand.x, stand.z, yaw);
    if (st.worker && stand.y != null) st.worker.y = stand.y;
    // From the side the worker stands on, which is open ground, a little round so the tool shows.
    const y = stand.y != null ? stand.y : this.ground(stand.x, stand.z);
    const base = SCENES[this.index].cam;
    this.target = { x: (stand.x + face.x) / 2, y: y + (base.lift || 0), z: (stand.z + face.z) / 2, yaw: this.clearYaw(stand.x, stand.z, yaw + Math.PI + 0.75, 7, 0.9), pitch: base.pitch, dist: base.dist * (this.narrow ? 1.4 : 1) };
    this.user.yaw = 0;
    this.user.pitch = 0;
    this.markChip(kind);
    this.setNote(kind === 'fish' ? 'Fishing pole' : this.toolName(kind));
    this.setMarker({ x: face.x, y: y + 2.2, z: face.z, label: kind === 'fish' ? 'Strike the line' : 'Forge a better tool' });
  }

  toolName(kind) {
    const m = METALS[this.sceneState.metal] || METALS[0];
    return `${m.name} ${kind === 'mine' ? 'Pickaxe' : 'Hatchet'}`;
  }

  setArena(mode) {
    const st = this.sceneState;
    this.dropHunters();
    const size = Math.min(this.lite ? 2 : 3, Number(mode[0]) || 1);
    const c = this.sceneCam(SCENES[this.index]);
    const leash = { x: c.x, z: c.z, r: 5 };
    const order = [['warrior', 'mage', 'paladin'], ['paladin', 'ranger', 'warrior']];
    st.teams = [[], []];
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < size; i++) {
        const cls = order[side][i % 3];
        const dx = side ? 4.4 : -4.4;
        const dz = (i - (size - 1) / 2) * 2.8;
        const a = this.addHunter({ cls, ...CLASS_KIT[cls] }, c.x + dx, c.z + dz, side ? -Math.PI / 2 : Math.PI / 2);
        if (!a) continue;
        a.side = side;
        a.fights = true;
        a.mortal = true;
        a.leash = leash;
        a.barT = 1e9;
        st.teams[side].push(a);
      }
    }
    for (let side = 0; side < 2; side++) for (const a of st.teams[side]) a.foes = st.teams[side ? 0 : 1];
    st.mode = mode;
    st.over = 0;
    this.markChip(mode);
    this.setNote(`${mode} bracket · fight!`);
  }

  chip(id) {
    const s = SCENES[this.index];
    const st = this.sceneState;
    if (s.id === 'hunt' && CLASS_KIT[id]) {
      st.cls = id;
      const h = st.hero;
      if (h) {
        h.f.skill = 0;
        h.f.spot = null;
        this.dress(h, { cls: id, ...CLASS_KIT[id] });
        this.game.fx?.ring?.(h.x, this.ground(h.x, h.z) + 0.2, h.z, 0xedc874, 18, 4, 0.1, 0.5);
      }
      this.markChip(id);
      this.setNote(CLASS_KIT[id].name);
    } else if (s.id === 'boss') this.setBoss(id);
    else if (s.id === 'gather') this.setGather(id);
    else if (s.id === 'armory' && ARMORY_SETS[id]) {
      st.set = id;
      const set = ARMORY_SETS[id];
      this.dress(st.model, { cls: set.cls, armor: set.armor });
      this.markChip(id);
      this.setNote(`${set.name} · ${ARMORY_WEAPONS[st.weapon][1]}`);
      const h = st.model;
      if (h) this.game.fx?.burst?.(h.x, this.ground(h.x, h.z) + 1.2, h.z, [0xedc874, 0xffffff, 0xff8a74], 14, 2.6, 0.09, 0.6);
    } else if (s.id === 'arena') this.setArena(id);
  }

  /* ------------------------------------------------------------------ */
  /* the visitor's hand                                                 */
  /* ------------------------------------------------------------------ */

  /** The figure under a point of the screen, by its projected size; null over open ground. */
  pick(cx, cy) {
    const g = this.game;
    const cam = g.camera;
    const focal = (globalThis.innerHeight || 720) / 2 / Math.tan(((cam.fov || 40) * Math.PI) / 360);
    let best = null;
    let score = 1.2;
    for (const a of [...this.monsters, ...this.hunters]) {
      if (a.gone) continue;
      const p = this.posOf(a);
      const half = a.kind === 'hunter' ? 1 : Math.max(0.8, this.radOf(a) * 1.25);
      const y = a.kind === 'hunter' ? (a.y != null ? a.y : this.ground(a.x, a.z)) + 1 : a.m.y + (a.m.hover || 0) + half;
      const [sx, sy, vis] = g.screenOf(p.x, y, p.z, true);
      if (!vis) continue;
      const dist = Math.hypot(cam.position.x - p.x, cam.position.y - y, cam.position.z - p.z) || 1;
      const r = Math.max(26, (half * focal) / dist);
      const k = Math.hypot(sx - cx, sy - cy) / r;
      if (k < score) {
        score = k;
        best = a;
      }
    }
    return best;
  }

  /** Where a point of the screen meets the ground, or null (sky, or too far). */
  groundAt(cx, cy) {
    const cam = this.game.camera;
    const V = cam.position.constructor;
    const w = globalThis.innerWidth || 1280;
    const h = globalThis.innerHeight || 720;
    const dir = new V((cx / w) * 2 - 1, -(cy / h) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    if (dir.y > -0.02) return null;
    let prev = 0;
    for (let t = 1; t < 140; t += 0.6) {
      const x = cam.position.x + dir.x * t;
      const y = cam.position.y + dir.y * t;
      const z = cam.position.z + dir.z * t;
      if (y <= this.ground(x, z)) {
        const m = (prev + t) / 2;
        return { x: cam.position.x + dir.x * m, z: cam.position.z + dir.z * m };
      }
      prev = t;
    }
    return null;
  }

  /** What a click on a figure would do here, for the hover label. */
  hoverLabel(a) {
    const id = SCENES[this.index].id;
    if (a.kind === 'monster') {
      if (id === 'boss') return `${a.name} · provoke it`;
      if (id === 'gate') return `${a.name} · mark it`;
      return `${a.name} · strike it`;
    }
    if (id === 'gather') return null;
    if (id === 'armory') return 'Drag to turn · click for the next weapon';
    return `${CLASS_KIT[a.spec.cls]?.name || 'Hunter'} · cast a skill`;
  }

  /** A press on the world: it acts on exactly what is under it. */
  tap(cx, cy) {
    if (!this.active) return;
    this.touched();
    const s = SCENES[this.index];
    const st = this.sceneState;
    const g = this.game;
    const a = this.pick(cx, cy);
    if (s.id === 'gate') {
      if (a?.kind === 'monster') {
        // Every guard turns on the marked monster, and the nearest answers with a skill.
        let near = null;
        for (const h of this.hunters) {
          h.target = a;
          if (!near || Math.hypot(h.x - a.m.x, h.z - a.m.z) < Math.hypot(near.x - a.m.x, near.z - a.m.z)) near = h;
        }
        g.fx?.ring?.(a.m.x, a.m.y + 0.15, a.m.z, 0xffd978, 16, 3, 0.08, 0.5);
        this.setNote(this.order(near, a) || `${a.name} marked`);
      } else if (a?.kind === 'hunter') this.setNote(this.order(a, a.target));
      else this.looseMonster();
    } else if (s.id === 'hunt') {
      const hero = st.hero;
      if (!hero) return;
      if (a?.kind === 'monster' || a === hero) this.setNote(this.order(hero, a?.kind === 'monster' ? a : st.foe));
      else {
        const p = this.groundAt(cx, cy);
        if (p && Math.hypot(p.x - st.leash.x, p.z - st.leash.z) < st.leash.r + 1) {
          hero.f.moveTo = { x: p.x, z: p.z, t: 2.5 };
          hero.f.spot = null;
          g.fx?.ring?.(p.x, this.ground(p.x, p.z) + 0.12, p.z, 0xedc874, 14, 2.2, 0.07, 0.45);
          this.setNote('Moving');
        } else this.setNote(this.order(hero, st.foe));
      }
    } else if (s.id === 'boss') {
      if (a?.kind === 'hunter') this.setNote(this.order(a, st.boss));
      else this.act();
    } else if (s.id === 'arena') {
      if (a?.kind === 'hunter' && !a.dead) this.setNote(this.order(a, a.target));
      else this.act();
    } else if (s.id === 'beta') {
      const p = this.groundAt(cx, cy);
      this.firework(p);
    } else this.act();
  }

  /** The scene's own action: the action button, Space, or a press on nothing in particular. */
  act() {
    if (!this.active) return;
    const s = SCENES[this.index];
    const st = this.sceneState;
    const g = this.game;
    if (s.id === 'gate') this.looseMonster();
    else if (s.id === 'hunt') this.setNote(this.order(st.hero, st.foe));
    else if (s.id === 'boss') {
      if (st.boss && this.provoke(st.boss)) this.setNote(`${st.boss.name} attacks!`);
    } else if (s.id === 'gather') {
      if (st.kind === 'fish') {
        if (st.land) return;
        st.bite = 1.2;
        st.hooked = true;
        const f = st.face;
        g.fx?.burst?.(f.x, (f.y ?? 0.35) + 0.2, f.z, [0x9fdcff, 0xffffff, 0x5aa9e6], 16, 3.2, 0.09, 0.6);
        g.fx?.ring?.(f.x, (f.y ?? 0.35) + 0.05, f.z, 0xffffff, 14, 2.4, 0.07, 0.5);
        this.float(f.x, (f.y ?? 0.35) + 1.2, f.z, 'A bite!', 'gold');
        this.setNote('A bite! Trout, salmon, tuna and more.');
      } else {
        st.metal = (st.metal + 1) % METALS.length;
        const held = `${METALS[st.metal].id}${TOOL_OF[st.kind]}`;
        this.dress(st.worker, { held });
        const a = st.worker;
        if (a) g.fx?.burst?.(a.x, this.ground(a.x, a.z) + 1.4, a.z, [0xffffff, 0xedc874], 14, 2.8, 0.09, 0.6);
        this.setNote(this.toolName(st.kind));
      }
    } else if (s.id === 'armory') {
      st.weapon = (st.weapon + 1) % ARMORY_WEAPONS.length;
      const [held, name] = ARMORY_WEAPONS[st.weapon];
      this.dress(st.model, { held });
      this.swing(st.model, st.weapon % 3, 0.55);
      st.flourish = 4;
      this.setNote(`${ARMORY_SETS[st.set].name} · ${name}`);
    } else if (s.id === 'arena') {
      for (const a of this.hunters) if (!a.dead) this.order(a, a.target);
      this.setNote('The horn sounds!');
    } else if (s.id === 'beta') this.firework();
  }

  looseMonster() {
    const st = this.sceneState;
    const g = this.game;
    const cap = this.lite ? 4 : 7;
    if (this.monsters.length >= cap) {
      this.setNote('The guards have their hands full');
      return;
    }
    const type = GATE_BROOD[st.loosed % GATE_BROOD.length];
    st.loosed++;
    const x = GATE.x + (Math.random() - 0.5) * 1.6;
    const z = GATE.z + 2.6;
    const a = this.addMonster(type, x, z, 0, type === 'snowyeti' ? 320 : 170);
    if (!a) return;
    const y = a.m.y;
    g.fx?.burst?.(x, y + 1, z, [0xc27bff, 0xff3b3b, 0xffffff], 22, 4.2, 0.12, 0.7);
    g.fx?.ring?.(x, y + 0.15, z, 0xff3b3b, 22, 5, 0.1, 0.6);
    g.vfx?.flash?.(x, y + 1.6, z, 0xff5030, 3, 0.3);
    a.fights = true;
    a.walk = { x: GATE.x + rnd(-2.5, 2.5), z: GATE.z + 8.5, speed: 2.6 + Math.random() };
    a.m.state = 'chase';
    this.setNote(`Monsters slain: ${st.slain || 0} · loosed: ${st.loosed}`);
  }

  firework(at = null) {
    const g = this.game;
    const c = this.cam;
    if (!c) return;
    const x = at ? at.x : c.x + (Math.random() - 0.5) * 34;
    const z = at ? at.z : c.z + (Math.random() - 0.5) * 34;
    const y = this.ground(x, z) + 10 + Math.random() * 8;
    const pal = [[0xff3b3b, 0xff8a74, 0xffffff], [0xedc874, 0xfff2c0, 0xffffff], [0xc27bff, 0x6af4ff, 0xffffff]][Math.floor(Math.random() * 3)];
    g.fx?.burst?.(x, y, z, pal, 34, 6, 0.14, 1.1, 4, 0.6);
    g.vfx?.flash?.(x, y, z, pal[0], 3, 0.35);
    if (at) g.fx?.burst?.(x, y - 4, z, pal, 12, 2, 0.1, 0.8);
  }

  /* ------------------------------------------------------------------ */
  /* per frame                                                          */
  /* ------------------------------------------------------------------ */

  /** Called from Game.positionCamera in place of the title flyover while the tour is open. */
  frame(dt) {
    const g = this.game;
    if (!this.active) return;
    const step = Math.min(0.1, Math.max(0, dt));
    this.clock += step;
    this.idle += step;
    const s = SCENES[this.index];
    try {
      this.tickScene(s, step);
    } catch (err) {
      if (!this.warned) console.warn('MG showcase tick', err);
      this.warned = true;
    }

    // Auto-advance: a visitor who is not touching anything is shown the whole tour, and then shown it again
    // (the last scene wraps to the first). See tourTick: the red flash of a far cut never stays up.
    const veil = this.el('sc-veil');
    const veiled = !!veil?.classList.contains('on');
    const tick = tourTick({
      hold: this.hold, idle: this.idle, step, reduced: this.reduced, veiled, veilFor: this.clock - (this.veilAt ?? this.clock),
    });
    if (tick.liftVeil) veil.classList.remove('on');
    const bar = this.el('sc-rail')?.children[this.index]?.firstElementChild;
    if (bar) bar.style.transform = `scaleX(${clamp((tick.advance ? AUTO_ADVANCE_S : tick.hold) / AUTO_ADVANCE_S, 0, 1).toFixed(3)})`;
    this.hold = tick.hold;
    if (tick.advance) this.go(this.index + 1);

    // Camera: ease toward the scene, a slow sway, and wherever the visitor dragged it.
    const t = this.target;
    const c = this.cam;
    const k = this.reduced ? 1 : Math.min(1, step * 2.4);
    c.x = lerp(c.x, t.x, k);
    c.y = lerp(c.y, t.y, k);
    c.z = lerp(c.z, t.z, k);
    c.pitch = lerp(c.pitch, t.pitch, k);
    c.dist = lerp(c.dist, t.dist, Math.min(1, step * 1.4));
    c.yaw += angDiff(c.yaw, t.yaw) * k;
    const sway = this.reduced ? 0 : Math.sin(this.clock * 0.22) * (s.cam.sway ?? 0.22) + (s.cam.spin ? this.clock * s.cam.spin : 0);
    const pitch = clamp(c.pitch + this.user.pitch, 0.06, 1.35);
    // Never look through a tree or a wall: the view swings round whatever comes between it and the scene.
    const yaw = c.yaw + sway + this.user.yaw + this.dodgeYaw(c, c.yaw + sway + this.user.yaw, pitch, step);
    const cx = c.x + Math.sin(yaw) * Math.cos(pitch) * c.dist;
    const cz = c.z + Math.cos(yaw) * Math.cos(pitch) * c.dist;
    let cy = c.y + Math.sin(pitch) * c.dist;
    const floor = this.ground(cx, cz) + 1.1;
    if (cy < floor) cy = floor;
    // The caption covers one side of the screen (the bottom on a phone held upright): pan so the scene's
    // subject sits in the clear part.
    const narrow = this.narrow;
    const pan = narrow ? 0 : c.dist * 0.16;
    const px = -Math.cos(yaw) * pan;
    const pz = Math.sin(yaw) * pan;
    const py = narrow ? -c.dist * 0.2 : 0;
    // A heavy blow shakes the view.
    this.shake = Math.max(0, this.shake - step * 1.8);
    const sh = this.reduced ? 0 : this.shake * this.shake;
    const jx = (Math.random() - 0.5) * sh;
    const jy = (Math.random() - 0.5) * sh;
    g.camera.position.set(cx + px + jx, Math.max(cy + py, floor) + jy, cz + pz);
    g.cam.look.set(c.x + px, c.y + py, c.z + pz);
    g.camera.lookAt(c.x + px + jx * 0.5, c.y + py + jy * 0.5, c.z + pz);
    // The land keeps streaming round Oakhollow while the Colosseum stands in for it.
    if (this.arenaShown) g.world.colosseum.update(step, g);
    g.flyFocus = this.arenaShown ? { x: TOWN.x, z: TOWN.z } : { x: c.x, z: c.z };

    // The hour of day belongs to the scene.
    const sky = g.sky;
    if (sky?.setHour && Number.isFinite(s.hour)) {
      const cur = Number.isFinite(sky.hour) ? sky.hour : SKY_DEFAULT_HOUR;
      let d = s.hour - cur;
      if (d > 12) d -= 24;
      if (d < -12) d += 24;
      sky.setHour((cur + d * Math.min(1, step * 0.9) + 24) % 24);
    }

    // Figures.
    for (const a of this.hunters) {
      const y = a.y != null ? a.y : this.ground(a.x, a.z);
      a.h.present({ x: a.x, y, z: a.z, yaw: a.yaw, move: 0, anim: 0, hp: a.dead ? 0 : 20, act: a.act });
      try {
        a.h.update(Math.max(step, 1e-3));
      } catch (err) {
        if (!a.warned) console.warn('MG showcase figure', err);
        a.warned = true;
      }
    }
    this.placeBars(step);
    this.placeMarker();
  }

  /** True when nothing solid (a tree, a rock, a building) stands on the camera's line to the scene. */
  viewClear(c, yaw, pitch, lift) {
    const w = this.game.world;
    const ch = Math.cos(pitch);
    const sh = Math.sin(pitch);
    const pan = this.narrow ? 0 : c.dist * 0.16;
    const ox = c.x - Math.cos(yaw) * pan;
    const oz = c.z + Math.sin(yaw) * pan;
    for (let r = 2.5; r <= c.dist + 1.5; r += 1) {
      // High enough, the line is over the canopies and the roofs.
      if (lift + sh * r > 9) break;
      if (!w.free(ox + Math.sin(yaw) * ch * r, oz + Math.cos(yaw) * ch * r, 0.9)) return false;
    }
    return true;
  }

  /**
   * How far to swing the view aside (radians, eased) so that it does not pass through a tree's leaves or a
   * building as it sways or follows a fight: from inside one the whole screen goes dark.
   */
  dodgeYaw(c, yaw, pitch, dt) {
    const w = this.game.world;
    if (this.arenaShown || typeof w.free !== 'function') return 0;
    const lift = c.y - this.ground(c.x, c.z);
    let want = this.dodgeWant || 0;
    if (this.viewClear(c, yaw, pitch, lift)) want = 0;
    else if (!want || !this.viewClear(c, yaw + want, pitch, lift)) {
      want = 0;
      for (let i = 1; i <= 16; i++) {
        const off = Math.ceil(i / 2) * 0.14 * (i % 2 ? 1 : -1);
        if (this.viewClear(c, yaw + off, pitch, lift)) {
          want = off;
          break;
        }
      }
    }
    this.dodgeWant = want;
    const cur = this.dodge || 0;
    this.dodge = cur + (want - cur) * Math.min(1, dt * (want ? 6 : 1.2));
    return this.dodge;
  }

  /** Health bars over figures that are in a fight. */
  placeBars(dt) {
    if (!this.layer) return;
    for (const a of [...this.monsters, ...this.hunters]) {
      a.barT = Math.max(0, (a.barT || 0) - dt);
      let el = this.bars.get(a);
      if (a.barT <= 0 || a.gone) {
        if (el) this.dropBar(a);
        continue;
      }
      if (!el) {
        el = this.doc.createElement('div');
        el.className = `sc-hp${a.boss ? ' boss' : ''}${a.kind === 'hunter' ? (a.side ? ' foe' : ' ally') : ''}`;
        el.innerHTML = a.boss ? `<span></span><i><u></u></i>` : '<i><u></u></i>';
        if (a.boss) el.firstChild.textContent = a.name;
        this.layer.appendChild(el);
        this.bars.set(a, el);
      }
      const p = this.posOf(a);
      const [sx, sy, vis] = this.game.screenOf(p.x, this.headOf(a) + 0.25, p.z, true);
      el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      const fill = el.querySelector('u');
      const w = `${Math.round(clamp(a.hp / a.maxHp, 0, 1) * 100)}%`;
      if (fill.style.width !== w) fill.style.width = w;
    }
  }

  dropBar(a) {
    const el = this.bars.get(a);
    if (el) el.remove();
    this.bars.delete(a);
  }

  placeMarker() {
    const el = this.el('sc-marker');
    if (!el) return;
    // The figure under the mouse says what a click on it does; otherwise the scene's own hint.
    let spot = this.marker;
    let hot = false;
    const a = this.pointer ? this.pick(this.pointer.x, this.pointer.y) : null;
    const label = a ? this.hoverLabel(a) : null;
    if (a && label) {
      const p = this.posOf(a);
      spot = { x: p.x, y: this.headOf(a) - 0.9, z: p.z, label };
      hot = true;
    }
    const stage = this.el('sc-stage');
    if (stage && stage.dataset.hot !== String(hot)) {
      stage.dataset.hot = String(hot);
      stage.style.cursor = hot ? 'pointer' : '';
    }
    if (!spot) {
      el.classList.remove('show');
      return;
    }
    const [sx, sy, vis] = this.game.screenOf(spot.x, spot.y, spot.z, true);
    el.classList.toggle('show', !!vis);
    el.classList.toggle('hot', hot);
    if (!vis) return;
    el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    if (el.dataset.label !== spot.label) {
      el.dataset.label = spot.label;
      el.lastElementChild.textContent = spot.label;
    }
  }

  tickScene(s, dt) {
    const st = this.sceneState;
    // Things promised for later in this scene.
    if (this.timers.length) {
      const due = [];
      for (const t of this.timers) if ((t.t -= dt) <= 0) due.push(t);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.t > 0);
        for (const t of due) {
          try {
            t.fn();
          } catch (err) {
            console.warn('MG showcase timer', err);
          }
        }
      }
    }
    for (const a of [...this.monsters]) if (!a.gone) this.tickBeast(a, dt);
    for (const a of this.hunters) if (a.fights || a.f.roll || a.f.moveTo) this.tickFighter(a, dt);

    if (s.id === 'gate') {
      st.next -= dt;
      if (st.next <= 0) {
        st.next = 3.6;
        if (this.monsters.length < (this.lite ? 2 : 3)) this.looseMonster();
      }
    } else if (s.id === 'hunt') {
      // The camera keeps the fight in frame.
      const h = st.hero;
      const f = st.foe && !st.foe.gone ? st.foe.m : null;
      if (h && this.target) {
        const base = this.sceneCam(s);
        const mx = f ? (h.x + f.x) / 2 : h.x;
        const mz = f ? (h.z + f.z) / 2 : h.z;
        this.target.x = lerp(this.target.x, clamp(mx, base.x - 4, base.x + 4), Math.min(1, dt * 2));
        this.target.z = lerp(this.target.z, clamp(mz, base.z - 4, base.z + 4), Math.min(1, dt * 2));
      }
    } else if (s.id === 'boss') {
      // A boss fights on the move (a dragon circles and flies): keep it and its party in frame.
      const b = st.boss && !st.boss.gone ? st.boss.m : null;
      if (b && this.target && st.party?.length) {
        const base = this.sceneCam(s);
        let sx = b.x * 2;
        let sz = b.z * 2;
        for (const h of st.party) {
          sx += h.x;
          sz += h.z;
        }
        const n = st.party.length + 2;
        this.target.x = lerp(this.target.x, clamp(sx / n, base.x - 7, base.x + 7), Math.min(1, dt * 1.5));
        this.target.z = lerp(this.target.z, clamp(sz / n, base.z - 7, base.z + 7), Math.min(1, dt * 1.5));
      }
    } else if (s.id === 'gather') {
      const a = st.worker;
      if (a) {
        if (st.kind === 'fish') {
          st.bite = Math.max(0, (st.bite || 0) - dt);
          const f = st.face;
          const dip = st.bite > 0 ? Math.sin(st.bite * 22) * 0.5 + 0.5 : 0;
          // Out it comes, held up and put away in the bag, as in the game (src/systems/catchHaul.js).
          if (st.hooked && st.bite <= 0) {
            st.hooked = false;
            st.land = 0.001;
            st.fishN = ((st.fishN ?? -1) + 1) % LANDED.length;
          }
          if (st.land) st.land = st.land + dt / CATCH_TIME >= 1 ? 0 : st.land + dt / CATCH_TIME;
          a.act = { s: 'gather', t: this.clock, d: 1e9, c: 0, hk: 'fishrod', g: st.land ? ['catch', st.land, 0] : st.bite > 0 ? ['bite', 1 - st.bite / 1.2, dip] : ['wait', (this.clock * 0.5) % 1, dip], ...(st.land ? { fi: LANDED[st.fishN] } : {}), gr: 1, fl: [f.x, (f.y ?? 0.35) - dip * 0.12, f.z] };
        } else {
          const speed = 0.62 + st.metal * 0.05;
          const was = st.u;
          st.u = (st.u + dt * speed) % 1;
          a.act = { s: 'gather', t: this.clock, d: 1e9, c: 0, hk: a.spec.held, g: [st.kind, st.u, 0], gr: 1 };
          // Every few strokes something comes loose.
          if (was < 0.56 && st.u >= 0.56 && (st.strokes = (st.strokes || 0) + 1) % 3 === 0) {
            const f = st.face;
            this.float(f.x, this.ground(f.x, f.z) + 2, f.z, st.kind === 'mine' ? `+1 ${METALS[0].name} ore` : '+1 Birch log', 'gold');
          }
        }
      }
    } else if (s.id === 'armory') {
      const a = st.model;
      if (a) {
        st.spinHold = Math.max(0, (st.spinHold || 0) - dt);
        if (st.spinHold <= 0) a.yaw = (a.yaw + dt * 0.5) % TAU;
        // Now and then the hunter tries the weapon.
        st.flourish -= dt;
        if (st.flourish <= 0) {
          st.flourish = rnd(3.5, 5.5);
          st.combo = ((st.combo || 0) + 1) % 3;
          this.swing(a, st.combo, 0.55);
        }
      }
    } else if (s.id === 'arena') {
      // A team with nobody standing has lost: a moment to see it, then the next bout.
      if (st.teams && !st.over) {
        const down = st.teams.findIndex((team) => team.length && team.every((a) => a.dead));
        if (down >= 0) {
          st.over = 3.6;
          this.setNote(`${down ? 'Left' : 'Right'} side wins the bout!`);
          for (const a of st.teams[down ? 0 : 1]) {
            a.fights = false;
            this.game.fx?.ring?.(a.x, this.ground(a.x, a.z) + 0.15, a.z, 0xedc874, 18, 3, 0.09, 0.8);
          }
        }
      } else if (st.over) {
        st.over -= dt;
        if (st.over <= 0) this.setArena(st.mode);
      }
    } else if (s.id === 'beta') {
      st.fire -= dt;
      if (st.fire <= 0 && !this.reduced) {
        st.fire = 0.7 + Math.random() * 1.1;
        this.firework();
      }
    }
  }
}

/** The open sand before the Champion's statue in the Colosseum, or the Oakhollow square when it is not there. */
function arenaSpot(world) {
  const a = world?.colosseum?.arena;
  if (a && Number.isFinite(a.x) && Number.isFinite(a.z)) return { x: a.x, z: a.z + 5.4 };
  return { x: TOWN.x, z: TOWN.z };
}

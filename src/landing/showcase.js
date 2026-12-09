/**
 * The landing showcase: the site's first page. A guided, interactive tour of the live game world that announces
 * the beta. The camera flies between staged scenes; every figure in them is the game's own model, drawn by the
 * game's own renderer: display-only hunters (RemoteHunter, as the voyage cutscene uses them) and puppet monsters
 * (Monster with `puppet`, which animates but runs no AI, deals no damage and earns nothing).
 *
 * It never signs in, saves, or opens a World 1 socket. "Enter the Gate" closes it and shows the login card.
 */
import { RemoteHunter } from '../entities/remote.js';
import { Monster } from '../entities/monsters.js';
import { playRemoteSkillFx } from '../net/remoteFx.js';
import { SKILLS } from '../data/skills.js';
import { METALS } from '../data/metals.js';
import { GATE, MINE, TOWN } from '../world/terrain.js';
import { SCENES, sceneIndex, shouldShowShowcase, wrapIndex } from './showcaseScenes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** Seconds a scene holds before the tour moves on by itself, and how long a visitor's touch pauses that. */
export const AUTO_ADVANCE_S = 16;
export const IDLE_RESUME_S = 24;
const FAR_CUT = 160;
const SKY_DEFAULT_HOUR = 10.2;

const full = (set, extra = {}) => ({ helm: set, chest: set, arms: set, legs: set, boots: set, ...extra });

/** What each class wears and wields on the tour, and the skills a click casts, in order. */
const CLASS_KIT = {
  warrior: { name: 'Warrior', armor: full('volcanumset'), held: 'volcgreatsword', skills: ['whirlwind', 'earthquake', 'cleave', 'bloodstorm', 'worldsplitter'] },
  ranger: { name: 'Ranger', armor: full('darkleather'), held: 'darkbow', skills: ['multishot', 'rainofarrows', 'poisonvolley', 'aimedshot', 'blightstorm'] },
  mage: { name: 'Mage', armor: full('grandiosecloth'), held: 'grandiosestaff', skills: ['fireball', 'meteor', 'chainlightning', 'blizzard', 'icenova', 'cataclysm'] },
  paladin: { name: 'Paladin', armor: full('holyset', { shield: 'dragonite' }), held: 'holyhammer', skills: ['smite', 'holynova', 'consecration', 'divinestorm', 'hammerofwrath'] },
};

const GATE_BROOD = ['slime', 'voidslime', 'boar', 'wraith', 'timberwolf', 'orcscout', 'budgedragon', 'tiger', 'raptor', 'gloamhound', 'snowyeti'];

const BOSSES = {
  darksycle: { type: 'darksycledragon', name: 'Darksycle Dragon', back: 11, moves: [['windup', 'slash'], ['windup', 'breath'], ['ascend'], ['windup', 'sickle']] },
  volcanum: { type: 'volcanum', name: 'Volcanum', back: 13, moves: [['windup', 'breath'], ['windup', 'slash'], ['ascend'], ['windup', 'tail']] },
  yeti: { type: 'yetiking', name: 'Ravenous Snow Yeti King', back: 9, moves: [['roar'], ['rakewind'], ['slamwind'], ['breathwind']] },
  budge: { type: 'giantbudgedragon', name: 'Giant Budge Dragon', back: 11, moves: [['slamwind'], ['sweepwind'], ['gustwind']] },
};
/** The follow-up a wind-up state turns into, so a told attack plays through. */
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
    this.sceneState = {};
    this.cam = null;
    this.user = { yaw: 0, pitch: 0 };
    this.idle = 0;
    this.hold = 0;
    this.seq = 0;
    this.reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.bound = false;
  }

  /** True inside the landing page's frame (/play/?embed=tour): the tour is the site's hero there. */
  static embedded(loc = globalThis.location, win = globalThis.window) {
    const q = new URLSearchParams(String(loc?.search || '').replace(/^\?/, ''));
    return q.get('embed') === 'tour' && !!win && win.parent !== win;
  }

  /** Whether the tour opens on this load (see shouldShowShowcase). */
  static wanted(loc = globalThis.location) {
    return shouldShowShowcase({ search: loc?.search || '', embedded: Showcase.embedded(loc) });
  }

  get lite() {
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
    return true;
  }

  /** Leave the tour for the login card (or because a hunt or the character screen took over). */
  close() {
    if (!this.active) return;
    this.active = false;
    this.clearStage();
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
      // On the landing page the tour is the hero: Enter leaves for the game's sign-in form.
      try {
        window.top.location.assign('/play/?signin=1');
      } catch {
        window.location.assign('/play/?signin=1');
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
    for (const id of ['sc-enter', 'sc-enter-2']) this.el(id)?.addEventListener('click', () => this.enterLogin());
    this.el('sc-prev')?.addEventListener('click', () => this.step(-1));
    this.el('sc-next')?.addEventListener('click', () => this.step(1));
    this.el('sc-act')?.addEventListener('click', () => this.act());

    // Drag the world to look around; a press without a drag is the scene's action.
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
      stage.setPointerCapture?.(e.pointerId);
      this.touched();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      this.user.yaw -= dx * 0.006;
      this.user.pitch = clamp(this.user.pitch + dy * 0.004, -0.3, 0.55);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation();
      const tap = drag.moved < 8;
      drag = null;
      if (tap && e.type === 'pointerup') this.act();
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('click', (e) => e.stopPropagation());

    // The wheel turns the page: each notch of scroll is the next or the previous scene.
    let wheelAt = 0;
    // (Not in the landing page's frame: there the wheel scrolls the page.)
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
    for (const b of this.el('sc-rail').children) {
      const on = Number(b.dataset.i) === this.index;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'step' : 'false');
      if (on) b.scrollIntoView?.({ block: 'nearest', inline: 'center' });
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

  /* ------------------------------------------------------------------ */
  /* scenes                                                             */
  /* ------------------------------------------------------------------ */

  go(i, instant = false) {
    const n = wrapIndex(i, SCENES.length);
    if (!instant && n === this.index && this.cam) return;
    const s = SCENES[n];
    const to = this.sceneCam(s);
    const far = !this.cam || Math.hypot(to.x - this.cam.x, to.z - this.cam.z) > FAR_CUT;
    const swap = () => {
      this.clearStage();
      this.index = n;
      this.hold = 0;
      this.user.yaw = 0;
      this.user.pitch = 0;
      this.target = to;
      if (far || this.reduced || !this.cam) this.cam = { ...to };
      this.sceneState = {};
      this.paintCaption();
      try {
        this.enterScene(s);
      } catch (err) {
        console.warn('MG showcase scene', s.id, err);
      }
    };
    if (far && this.cam && !instant) {
      // Too far to fly: a flash of the Gate covers the cut while the land streams in.
      const veil = this.el('sc-veil');
      veil.classList.add('on');
      const my = ++this.seq;
      setTimeout(() => {
        if (my !== this.seq || !this.active) return;
        swap();
        setTimeout(() => { if (my === this.seq) veil.classList.remove('on'); }, 900);
      }, 380);
    } else {
      this.seq++;
      this.el('sc-veil')?.classList.remove('on');
      swap();
    }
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
    const narrow = (globalThis.innerWidth || 1280) < (globalThis.innerHeight || 720);
    // Held upright a phone sees a narrow slice: stand further back so the whole scene fits.
    const dist = s.cam.dist * (narrow ? s.cam.narrow ?? 1.55 : 1);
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

  addHunter(spec, x, z, yaw) {
    const g = this.game;
    const id = `tour:${this.hunters.length}:${Math.random().toString(36).slice(2, 7)}`;
    try {
      const h = new RemoteHunter(g, id, spec.name || 'Hunter');
      h.driven = true;
      h.setAppearance({ look: { cls: spec.cls || 'warrior' }, armor: spec.armor || {}, held: spec.held || 'blade', sheath: null });
      const a = { h, x, z, yaw, act: null, spec, t: 0, n: this.hunters.length };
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

  addMonster(type, x, z, yaw = 0) {
    const g = this.game;
    try {
      const m = new Monster(g, type, x, z);
      m.puppet = true;
      m.tour = true;
      m.yaw = yaw;
      m.home = { x, z };
      g.monsters.push(m);
      const a = { m, t: 0, walk: null };
      this.monsters.push(a);
      return a;
    } catch (err) {
      console.warn('MG showcase monster skipped', type, err);
      return null;
    }
  }

  dropMonster(a, burst = false) {
    if (!a) return;
    const g = this.game;
    const m = a.m;
    if (burst) g.fx?.burst?.(m.x, m.y + 0.6, m.z, [0xc27bff, 0xff3b3b, 0xffffff], 12, 3, 0.1, 0.5);
    const i = g.monsters.indexOf(m);
    if (i >= 0) g.monsters.splice(i, 1);
    try {
      m.dispose();
    } catch { /* already gone */ }
    this.monsters = this.monsters.filter((x) => x !== a);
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
    arena.group.visible = on;
    w.group.visible = !on;
  }

  clearStage() {
    this.showArena(false);
    for (const a of [...this.monsters]) this.dropMonster(a);
    for (const a of this.hunters) {
      try {
        a.h.dispose();
      } catch { /* never finished building */ }
    }
    this.hunters = [];
    this.monsters = [];
    this.setMarker(null);
  }

  monsterState(a, state, atk = null) {
    if (!a) return;
    const m = a.m;
    m.state = state;
    m.t = 0;
    if (atk) m.atk = atk;
    a.t = 0;
  }

  enterScene(s) {
    const st = this.sceneState;
    const w = this.game.world;
    if (s.id === 'gate') {
      st.loosed = 0;
      st.next = 1.2;
      for (const [type, dx, dz] of [['voidslime', -4, 8], ['wraith', 4, 9], ['boar', 0, 12]]) {
        const a = this.addMonster(type, GATE.x + dx, GATE.z + dz, 0);
        if (a) a.wander = true;
      }
      this.setMarker({ x: GATE.x, y: this.ground(GATE.x, GATE.z + 1) + 3.2, z: GATE.z + 1, label: 'Open the Gate' });
    } else if (s.id === 'hunt') {
      const { x, z } = s.cam;
      st.cls = 'warrior';
      st.skill = 0;
      st.swing = 0.6;
      st.hero = this.addHunter({ cls: 'warrior', ...CLASS_KIT.warrior }, x - 2.2, z, Math.PI / 2);
      st.foe = this.addMonster('budgedragon', x + 2.6, z, -Math.PI / 2);
      st.foeT = 1.5;
      this.markChip('warrior');
      this.setMarker({ x: x + 2.6, y: this.ground(x + 2.6, z) + 2.6, z, label: 'Cast a skill' });
    } else if (s.id === 'boss') {
      const { x, z } = s.cam;
      st.party = [
        this.addHunter({ cls: 'paladin', ...CLASS_KIT.paladin }, x + 0.5, z + 2.6, Math.PI),
        this.addHunter({ cls: 'mage', ...CLASS_KIT.mage }, x + 4, z + 4.8, Math.PI),
        this.lite ? null : this.addHunter({ cls: 'ranger', ...CLASS_KIT.ranger }, x + 6.6, z + 2.2, Math.PI),
      ].filter(Boolean);
      st.move = 0;
      st.partyT = 1;
      this.setBoss('darksycle');
    } else if (s.id === 'gather') {
      st.metal = 0;
      this.setGather('mine');
    } else if (s.id === 'armory') {
      const { x, z } = s.cam;
      st.weapon = 0;
      st.spin = 0;
      st.model = this.addHunter({ cls: 'warrior', ...ARMORY_SETS.dragonite, held: ARMORY_WEAPONS[0][0] }, x, z, 0);
      st.set = 'dragonite';
      this.markChip('dragonite');
      this.setNote(`${ARMORY_SETS.dragonite.name} · ${ARMORY_WEAPONS[0][1]}`);
    } else if (s.id === 'arena') {
      this.showArena(true);
      this.setArena('1v1');
    } else if (s.id === 'beta') {
      st.fire = 0.8;
    }
    void w;
  }

  setBoss(id) {
    const st = this.sceneState;
    const s = SCENES[this.index];
    const def = BOSSES[id];
    if (!def) return;
    if (st.boss) this.dropMonster(st.boss, true);
    const { x, z } = s.cam;
    st.bossId = id;
    st.boss = this.addMonster(def.type, x, z - def.back + 3.5, 0);
    st.move = 0;
    this.markChip(id);
    this.setNote(def.name);
    if (st.boss) {
      const m = st.boss.m;
      this.game.fx?.ring?.(m.x, m.y + 0.2, m.z, 0xff3b3b, 26, 6, 0.12, 0.7);
      this.setMarker({ x: m.x, y: m.y + 4.6, z: m.z, label: 'Provoke it' });
    }
  }

  setGather(kind) {
    const st = this.sceneState;
    const w = this.game.world;
    for (const a of this.hunters) {
      try {
        a.h.dispose();
      } catch { /* gone */ }
    }
    this.hunters = [];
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
    // The camera swings round to whichever trade is showing.
    const y = stand.y != null ? stand.y : this.ground(stand.x, stand.z);
    const base = SCENES[this.index].cam;
    // From the side the worker stands on, which is open ground, a little round so the tool shows.
    this.target = { x: (stand.x + face.x) / 2, y: y + (base.lift || 0), z: (stand.z + face.z) / 2, yaw: this.clearYaw(stand.x, stand.z, yaw + Math.PI + 0.75, 7, 0.9), pitch: base.pitch, dist: base.dist * ((globalThis.innerWidth || 1280) < (globalThis.innerHeight || 720) ? 1.4 : 1) };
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
    for (const a of this.hunters) {
      try {
        a.h.dispose();
      } catch { /* gone */ }
    }
    this.hunters = [];
    const size = Math.min(this.lite ? 2 : 3, Number(mode[0]) || 1);
    const c = this.target || this.sceneCam(SCENES[this.index]);
    const order = ['warrior', 'mage', 'ranger', 'paladin'];
    st.teams = [[], []];
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < size; i++) {
        const cls = order[(i + side * 2) % order.length];
        const dx = side ? 3.6 : -3.6;
        const dz = (i - (size - 1) / 2) * 3.2;
        const a = this.addHunter({ cls, ...CLASS_KIT[cls] }, c.x + dx + (i % 2) * (side ? 1.2 : -1.2), c.z + dz, side ? -Math.PI / 2 : Math.PI / 2);
        if (a) {
          a.t = 0.5 + i * 0.45 + side * 0.3;
          a.side = side;
          st.teams[side].push(a);
        }
      }
    }
    st.mode = mode;
    this.markChip(mode);
    this.setNote(`${mode} bracket`);
  }

  chip(id) {
    const s = SCENES[this.index];
    const st = this.sceneState;
    if (s.id === 'hunt' && CLASS_KIT[id]) {
      st.cls = id;
      st.skill = 0;
      this.dress(st.hero, { cls: id, ...CLASS_KIT[id] });
      this.markChip(id);
      this.setNote(CLASS_KIT[id].name);
      const h = st.hero;
      if (h) this.game.fx?.ring?.(h.x, this.ground(h.x, h.z) + 0.2, h.z, 0xedc874, 18, 4, 0.1, 0.5);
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

  cast(a, id, foe = null) {
    if (!a) return false;
    const yaw = foe ? Math.atan2(foe.x - a.x, foe.z - a.z) : a.yaw;
    try {
      a.h.playSkill(id, yaw);
      return playRemoteSkillFx(this.game, a.h, id) !== false;
    } catch (err) {
      console.warn('MG showcase cast', id, err);
      return false;
    }
  }

  swing(a, combo = 0) {
    if (!a) return;
    try {
      a.h.swingN = (a.h.swingN || 0) + 1;
      a.h.playSwing(combo, a.spec.cls === 'mage' || a.spec.cls === 'ranger' ? 0.6 : 0.5, a.spec.held);
    } catch { /* a figure mid-rebuild */ }
  }

  /** The scene's own action: a click or tap on the world, the action button, or Space. */
  act() {
    if (!this.active) return;
    this.touched();
    const s = SCENES[this.index];
    const st = this.sceneState;
    const g = this.game;
    if (s.id === 'gate') this.looseMonster();
    else if (s.id === 'hunt') {
      const kit = CLASS_KIT[st.cls];
      const id = kit.skills[st.skill % kit.skills.length];
      st.skill++;
      st.swing = 1.4;
      this.cast(st.hero, id, st.foe?.m);
      this.setNote(`${kit.name}: ${SKILLS[id]?.name || id}`);
      if (st.foe) {
        setTimeout(() => {
          if (this.active && st.foe?.m && this.sceneState === st) st.foe.m.playServerHitFx?.(null);
        }, 320);
      }
    } else if (s.id === 'boss') {
      const def = BOSSES[st.bossId];
      if (!def || !st.boss) return;
      const [state, atk] = def.moves[st.move % def.moves.length];
      st.move++;
      this.monsterState(st.boss, state, atk);
      st.boss.chain = true;
      g.fx?.shockwave?.(st.boss.m.x, st.boss.m.y + 0.2, st.boss.m.z, 0xff3b3b, 5);
    } else if (s.id === 'gather') {
      if (st.kind === 'fish') {
        st.bite = 1.2;
        const f = st.face;
        g.fx?.burst?.(f.x, (f.y ?? 0.35) + 0.2, f.z, [0x9fdcff, 0xffffff, 0x5aa9e6], 16, 3.2, 0.09, 0.6);
        g.fx?.ring?.(f.x, (f.y ?? 0.35) + 0.05, f.z, 0xffffff, 14, 2.4, 0.07, 0.5);
        this.setNote('A bite! Trout, salmon, tuna and more.');
      } else {
        st.metal = (st.metal + 1) % METALS.length;
        const held = `${METALS[st.metal].id}${TOOL_OF[st.kind]}`;
        this.dress(st.worker, { held });
        const a = st.worker;
        if (a) g.fx?.burst?.(a.x, this.ground(a.x, a.z) + 1.4, a.z, [METALS[st.metal].theme?.plateHi || 0xffffff, 0xffffff, 0xedc874], 14, 2.8, 0.09, 0.6);
        this.setNote(this.toolName(st.kind));
      }
    } else if (s.id === 'armory') {
      st.weapon = (st.weapon + 1) % ARMORY_WEAPONS.length;
      const [held, name] = ARMORY_WEAPONS[st.weapon];
      this.dress(st.model, { held });
      this.swing(st.model, st.weapon % 3);
      this.setNote(`${ARMORY_SETS[st.set].name} · ${name}`);
    } else if (s.id === 'arena') {
      for (const a of this.hunters) {
        const foes = st.teams?.[a.side ? 0 : 1] || [];
        const foe = foes[a.n % Math.max(1, foes.length)];
        const kit = CLASS_KIT[a.spec.cls];
        this.cast(a, kit.skills[(st.round || 0) % kit.skills.length], foe);
        a.t = 1.6;
      }
      st.round = (st.round || 0) + 1;
      this.setNote('The horn sounds!');
    } else if (s.id === 'beta') this.firework();
  }

  looseMonster() {
    const st = this.sceneState;
    const g = this.game;
    const cap = this.lite ? 5 : 9;
    const type = GATE_BROOD[st.loosed % GATE_BROOD.length];
    st.loosed++;
    while (this.monsters.length >= cap) this.dropMonster(this.monsters[0], true);
    const x = GATE.x + (Math.random() - 0.5) * 1.6;
    const z = GATE.z + 2.6;
    const a = this.addMonster(type, x, z, 0);
    if (!a) return;
    const y = a.m.y;
    g.fx?.burst?.(x, y + 1, z, [0xc27bff, 0xff3b3b, 0xffffff], 22, 4.2, 0.12, 0.7);
    g.fx?.ring?.(x, y + 0.15, z, 0xff3b3b, 22, 5, 0.1, 0.6);
    g.vfx?.flash?.(x, y + 1.6, z, 0xff5030, 3, 0.3);
    const ang = (Math.random() - 0.5) * 1.5;
    const far = 6 + Math.random() * 9;
    a.walk = { x: GATE.x + Math.sin(ang) * far, z: GATE.z + 3 + Math.cos(ang) * far, speed: 2.2 + Math.random() * 1.4 };
    a.m.state = 'chase';
    this.setNote(`Monsters loosed: ${st.loosed}`);
  }

  firework() {
    const g = this.game;
    const c = this.cam;
    if (!c) return;
    const x = c.x + (Math.random() - 0.5) * 34;
    const z = c.z + (Math.random() - 0.5) * 34;
    const y = c.y + 9 + Math.random() * 8;
    const pal = [[0xff3b3b, 0xff8a74, 0xffffff], [0xedc874, 0xfff2c0, 0xffffff], [0xc27bff, 0x6af4ff, 0xffffff]][Math.floor(Math.random() * 3)];
    g.fx?.burst?.(x, y, z, pal, 34, 6, 0.14, 1.1, 4, 0.6);
    g.vfx?.flash?.(x, y, z, pal[0], 3, 0.35);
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

    // Auto-advance: a visitor who is not touching anything is shown the whole tour.
    const veiled = this.el('sc-veil')?.classList.contains('on');
    if (!this.reduced && this.idle > 1.5 && !veiled) this.hold += step;
    if (this.idle < 1.5 && this.hold > AUTO_ADVANCE_S - 3) this.hold = Math.max(0, AUTO_ADVANCE_S - IDLE_RESUME_S);
    const bar = this.el('sc-rail')?.children[this.index]?.firstElementChild;
    if (bar) bar.style.transform = `scaleX(${clamp(this.hold / AUTO_ADVANCE_S, 0, 1).toFixed(3)})`;
    if (this.hold >= AUTO_ADVANCE_S) this.go(this.index + 1);

    // Camera: ease toward the scene, a slow sway, and wherever the visitor dragged it.
    const t = this.target;
    const c = this.cam;
    const k = this.reduced ? 1 : Math.min(1, step * 2.4);
    c.x = lerp(c.x, t.x, k);
    c.y = lerp(c.y, t.y, k);
    c.z = lerp(c.z, t.z, k);
    c.pitch = lerp(c.pitch, t.pitch, k);
    c.dist = lerp(c.dist, t.dist, k);
    c.yaw += angDiff(c.yaw, t.yaw) * k;
    const sway = this.reduced ? 0 : Math.sin(this.clock * 0.22) * (s.cam.sway ?? 0.22) + (s.cam.spin ? this.clock * s.cam.spin : 0);
    const yaw = c.yaw + sway + this.user.yaw;
    const pitch = clamp(c.pitch + this.user.pitch, 0.06, 1.35);
    const cx = c.x + Math.sin(yaw) * Math.cos(pitch) * c.dist;
    const cz = c.z + Math.cos(yaw) * Math.cos(pitch) * c.dist;
    let cy = c.y + Math.sin(pitch) * c.dist;
    const floor = this.ground(cx, cz) + 1.1;
    if (cy < floor) cy = floor;
    // The caption covers one side of the screen (the bottom on a phone held upright): pan so the scene's
    // subject sits in the clear part.
    const narrow = (globalThis.innerWidth || 1280) < (globalThis.innerHeight || 720) || (globalThis.innerWidth || 1280) <= 760;
    const pan = narrow ? 0 : c.dist * 0.16;
    const px = -Math.cos(yaw) * pan;
    const pz = Math.sin(yaw) * pan;
    const py = narrow ? -c.dist * 0.2 : 0;
    g.camera.position.set(cx + px, Math.max(cy + py, floor), cz + pz);
    g.cam.look.set(c.x + px, c.y + py, c.z + pz);
    g.camera.lookAt(c.x + px, c.y + py, c.z + pz);
    // The land keeps streaming round Oakhollow while the Colosseum stands in for it.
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
      a.h.present({ x: a.x, y, z: a.z, yaw: a.yaw, move: 0, anim: 0, hp: 20, act: a.act });
      try {
        a.h.update(Math.max(step, 1e-3));
      } catch (err) {
        if (!a.warned) console.warn('MG showcase figure', err);
        a.warned = true;
      }
    }
    this.placeMarker();
  }

  placeMarker() {
    const el = this.el('sc-marker');
    const spot = this.marker;
    if (!el) return;
    if (!spot) {
      el.classList.remove('show');
      return;
    }
    const [sx, sy, vis] = this.game.screenOf(spot.x, spot.y, spot.z, true);
    el.classList.toggle('show', !!vis);
    if (!vis) return;
    el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    if (el.dataset.label !== spot.label) {
      el.dataset.label = spot.label;
      el.lastElementChild.textContent = spot.label;
    }
  }

  tickScene(s, dt) {
    const st = this.sceneState;
    // Puppets that were told to walk somewhere, or to play an attack through.
    for (const a of this.monsters) {
      const m = a.m;
      a.t += dt;
      if (a.walk) {
        const dx = a.walk.x - m.x;
        const dz = a.walk.z - m.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) {
          a.walk = null;
          a.wander = true;
          a.rest = 1.5 + Math.random() * 3;
          m.state = 'idle';
          m.t = 0;
        } else {
          const v = Math.min(d, a.walk.speed * dt);
          m.x += (dx / d) * v;
          m.z += (dz / d) * v;
          m.yaw += angDiff(m.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
          if (m.state !== 'chase') {
            m.state = 'chase';
            m.t = 0;
          }
        }
        m.y = this.ground(m.x, m.z);
      } else if (a.wander) {
        a.rest = (a.rest ?? 2) - dt;
        if (a.rest <= 0) {
          const ang = Math.random() * TAU;
          const r = 2 + Math.random() * 3.5;
          a.walk = { x: clamp(m.home.x + Math.sin(ang) * r, GATE.x - 12, GATE.x + 12), z: clamp(m.home.z + Math.cos(ang) * r, GATE.z + 3, GATE.z + 20), speed: 1.1 };
        }
      } else if (a.chain) {
        const at = FOLLOW_AT[m.state];
        if (at && a.t >= at) {
          const next = FOLLOW[m.state] || 'idle';
          m.state = next;
          m.t = 0;
          a.t = 0;
          if (next === 'idle') a.chain = false;
        }
      }
    }

    if (s.id === 'gate') {
      st.next -= dt;
      if (st.next <= 0) {
        st.next = 4.5;
        if (this.idle > 2.5) this.looseMonster();
      }
    } else if (s.id === 'hunt') {
      st.swing -= dt;
      if (st.swing <= 0 && st.hero) {
        st.swing = 1.5;
        st.combo = ((st.combo || 0) + 1) % 3;
        this.swing(st.hero, st.combo);
        if (st.foe && st.hero.spec.cls !== 'ranger' && st.hero.spec.cls !== 'mage') setTimeout(() => { if (this.sceneState === st) st.foe?.m?.playServerHitFx?.(null); }, 260);
      }
      st.foeT -= dt;
      if (st.foe && st.foeT <= 0) {
        st.foeT = 3.4;
        st.foe.m.applyServerAnimState?.('windup');
        setTimeout(() => { if (this.sceneState === st) st.foe?.m?.applyServerAnimState?.('attack'); }, 620);
        setTimeout(() => { if (this.sceneState === st) st.foe?.m?.applyServerAnimState?.('recover'); }, 1150);
        setTimeout(() => { if (this.sceneState === st) st.foe?.m?.applyServerAnimState?.('idle'); }, 1750);
      }
    } else if (s.id === 'boss') {
      st.partyT -= dt;
      if (st.partyT <= 0 && st.party?.length) {
        st.partyT = 1.1;
        const a = st.party[(st.turn = ((st.turn || 0) + 1)) % st.party.length];
        const kit = CLASS_KIT[a.spec.cls];
        if (st.turn % 4 === 0 && st.boss) this.cast(a, kit.skills[st.turn % kit.skills.length], st.boss.m);
        else this.swing(a, st.turn % 3);
      }
      if (st.boss && !st.boss.chain) {
        st.bossT = (st.bossT ?? 5) - dt;
        if (st.bossT <= 0) {
          st.bossT = 6;
          const def = BOSSES[st.bossId];
          const [state, atk] = def.moves[st.move % def.moves.length];
          st.move++;
          this.monsterState(st.boss, state, atk);
          st.boss.chain = true;
        }
      }
    } else if (s.id === 'gather') {
      const a = st.worker;
      if (a) {
        if (st.kind === 'fish') {
          st.bite = Math.max(0, (st.bite || 0) - dt);
          const f = st.face;
          const dip = st.bite > 0 ? Math.sin(st.bite * 22) * 0.5 + 0.5 : 0;
          a.act = { s: 'gather', t: this.clock, d: 1e9, c: 0, hk: 'fishrod', g: [st.bite > 0 ? 'bite' : 'wait', (this.clock * 0.5) % 1, dip], gr: 1, fl: [f.x, (f.y ?? 0.35) - dip * 0.12, f.z] };
        } else {
          const speed = 0.62 + st.metal * 0.05;
          st.u = (st.u + dt * speed) % 1;
          a.act = { s: 'gather', t: this.clock, d: 1e9, c: 0, hk: a.spec.held, g: [st.kind, st.u, 0], gr: 1 };
        }
      }
    } else if (s.id === 'armory') {
      const a = st.model;
      if (a) a.yaw = (a.yaw + dt * 0.5) % TAU;
    } else if (s.id === 'arena') {
      for (const a of this.hunters) {
        a.t -= dt;
        if (a.t > 0) continue;
        a.t = 1.3 + Math.random() * 0.9;
        a.k = (a.k || 0) + 1;
        const foes = st.teams?.[a.side ? 0 : 1] || [];
        const foe = foes[a.k % Math.max(1, foes.length)];
        if (foe) a.yaw = Math.atan2(foe.x - a.x, foe.z - a.z);
        const kit = CLASS_KIT[a.spec.cls];
        if (a.k % 3 === 0) this.cast(a, kit.skills[a.k % kit.skills.length], foe);
        else this.swing(a, a.k % 3);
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

/** Where the Colosseum floor is, from the built world, or the Oakhollow square when it is not there. */
function arenaSpot(world) {
  const a = world?.colosseum?.arena;
  if (a && Number.isFinite(a.x) && Number.isFinite(a.z)) return { x: a.x, z: a.z };
  return { x: TOWN.x, z: TOWN.z };
}


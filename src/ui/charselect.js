import { CLASS_LIST, CLASSES, RESOURCE_NAME } from '../data/skills.js';
import {
  DEFAULT_LOOK,
  HAIR_COLORS,
  HAIR_STYLES,
  FREE_SLOTS,
  MAX_SLOTS,
  RANK_LETTERS,
  SKINS,
  TUNICS,
  cleanName,
  nameProblem,
  canEditRoster,
  lookOptions,
} from '../systems/roster.js';
import { CampStage } from '../world/camp.js';
import { CLASS_STARTER_ARMOR, CLASS_STARTER_WEAPON, GEAR, starterLook, starterHeld } from '../data/catalog.js';
import { classCrest } from './classCrest.js';
import { renderThumbNow, sharp } from './catalog.js';
import { paintHunterPortrait } from './hunterPortrait.js';
import { shortAddress } from '../wallet/klever.js';
import { readAccount } from '../wallet/account.js';
import { buyCharacterSlot, characterSlots, hunterNameRequest } from '../wallet/membership.js';
import { CHARACTER_CREATE_COPY, characterCreateServerMessage, nameServiceErrorMessage } from '../content/characterCreate.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const $ = (id) => document.getElementById(id);

const LOOK_ROWS = [
  { key: 'skin', label: 'Skin', list: SKINS, swatch: true },
  { key: 'style', label: 'Hair', list: HAIR_STYLES, text: (v) => v.name },
  { key: 'hair', label: 'Hair colour', list: HAIR_COLORS, swatch: true },
  { key: 'tunic', label: 'Tunic', list: TUNICS, swatch: true },
  { key: 'beard', label: 'Beard', toggle: true },
];

/** Suggested names for the dice button. Each passes the roster's name rules. */
const NAME_IDEAS = [
  'Aldric', 'Brynn', 'Corvin', 'Dagny', 'Edrin', 'Fenna', 'Garrick', 'Hilde', 'Ivo', 'Jora',
  'Kael', 'Liora', 'Magnus', 'Nyra', 'Orin', 'Petra', 'Quill', 'Rowan', 'Sable', 'Torvin',
  'Ulla', 'Varek', 'Wren', 'Yara', 'Zane', 'Bram', 'Elka', 'Thane', 'Mira', 'Rook',
  'Astrid', 'Cassian', 'Dorin', 'Isolde', 'Lucan', 'Maren', 'Osric', 'Rhea', 'Soren', 'Talia',
];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/** The screen between signing in and entering the world: the camp, the lineup and the character list. */
export class CharacterSelect {
  constructor(game) {
    this.game = game;
    this.stage = null;
    this.active = false;
    this.mode = 'list';
    this.selectedId = null;
    this.filter = '';
    this.collapsed = {};
    this.info = new Map();
    this.draft = null;
    this.hourWas = null;
    this.noteTimer = 0;
    this.plates = new Map();
    // Small pictures still to draw, one a frame, and the faces already drawn once (redrawn from the cache).
    this.pictures = [];
    this.faced = new Set();
    this.worldsOpen = false;
    this.root = $('charselect');
    this.bind();
  }

  get roster() {
    return this.game.roster;
  }

  /* ------------------------------- open / close ------------------------------- */

  open() {
    const g = this.game;
    if (!this.roster || !this.root) return;
    this.stage ??= new CampStage(g);
    $('title')?.classList.add('hidden');
    this.root.classList.remove('hidden');
    document.body.classList.add('selecting');
    this.active = true;
    // Size the camp to the screen as it is now: a rotation or toolbar change on the title page went unseen.
    g.scheduleResize?.();
    this.mode = 'list';
    this.draft = null;
    g.hud?.clearPlates?.();
    if (this.hourWas == null) this.hourWas = g.sky.hour;
    g.sky.setHour(19.55);
    g.sky.camp = true;
    try {
      this.stage.show();
      $('cs-account').textContent = g.wallet?.kind === 'guest'
        ? 'Developer local hunt'
        : (g.wallet?.email || shortAddress(g.wallet?.address || ''));
      this.loadSlots();
      g.paintCloudStatus?.();
      this.filter = '';
      this.root.classList.remove('list-off');
      $('cs-list-toggle').setAttribute('aria-pressed', 'true');
      $('cs-search').value = '';
      this.refresh();
    } catch (err) {
      this.note(err?.message || 'The camp could not be opened.', true, true);
      throw err;
    } finally {
      if (this.active) g.parkWorld?.();
    }
  }

  /** Email accounts: how many character slots they hold, from the server. Until it answers, no new slot. */
  loadSlots() {
    const session = readAccount();
    if (!(session?.kind === 'email' && session.userId) || this.game.wallet?.kind === 'guest') {
      this.slots = null;
      this.roster.slotLimit = null;
      return;
    }
    if (!this.slots) this.roster.slotLimit = Math.max(FREE_SLOTS, this.roster.chars.length);
    characterSlots(session).then((slots) => {
      if (!slots || !this.roster) return;
      this.slots = slots;
      this.roster.slotLimit = Number(slots.limit) || FREE_SLOTS;
      if (this.active) this.syncChrome();
    }).catch(() => {});
  }

  /** Create Character, or (when every slot is in use) buy one more slot. */
  async createOrBuy() {
    if (!this.roster.full) return this.showForm();
    if (!this.slots?.canBuy || this.buyingSlot) return;
    this.buyingSlot = true;
    try {
      const slots = await buyCharacterSlot(readAccount(), this.game);
      if (slots && typeof slots === 'object') {
        this.slots = slots;
        this.roster.slotLimit = Number(slots.limit) || this.roster.slotLimit;
        this.note(`Character slot unlocked. You can now hold ${this.roster.limit} characters.`);
      } else if (slots === true) {
        this.loadSlots();
      }
    } finally {
      this.buyingSlot = false;
      if (this.active) this.syncChrome();
    }
  }

  close() {
    const g = this.game;
    g.unparkWorld?.();
    g.hud?.clearPlates?.();
    this.active = false;
    this.root?.classList.add('hidden');
    document.body.classList.remove('selecting');
    this.stage?.hide();
    this.clearPlates();
    this.pictures.length = 0;
    $('cs-confirm')?.classList.add('hidden');
    this.hideWorldMenu();
    g.sky.camp = false;
    if (this.hourWas != null) {
      g.sky.setHour(this.hourWas);
      this.hourWas = null;
    }
  }

  /* --------------------------------- data views --------------------------------- */

  refresh(selectId = null) {
    const roster = this.roster;
    this.info.clear();
    for (const c of roster.chars) this.info.set(c.id, roster.summary(c.id));
    const canEdit = canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState });
    const syncError = $('cs-sync-error');
    if (syncError) syncError.hidden = canEdit;
    // Background account saves must not dismiss or reset an open creation draft.
    if (selectId == null && this.mode === 'create' && this.draft) {
      this.syncChrome();
      return;
    }
    if (!roster.chars.length) {
      this.root?.classList.remove('single-character');
      if (!canEdit) {
        this.mode = 'list';
        this.selectedId = null;
        $('cs-form').classList.add('hidden');
        $('cs-panel').classList.remove('hidden');
        $('cs-search').classList.add('hidden');
        $('cs-list').classList.add('hidden');
        $('cs-panel').querySelector('.cs-foot')?.classList.add('hidden');
        $('cs-enter-wrap').classList.add('hidden');
        $('cs-toggle').classList.add('hidden');
        this.root.classList.remove('creating');
        return;
      }
      this.showForm();
      return;
    }
    $('cs-search').classList.remove('hidden');
    $('cs-list').classList.remove('hidden');
    $('cs-panel').querySelector('.cs-foot')?.classList.remove('hidden');
    this.mode = 'list';
    this.stage.frame = null;
    this.listAt = 0;
    this.root.classList.remove('list-off');
    $('cs-list-toggle').setAttribute('aria-pressed', 'true');
    if (selectId != null) this.togglePanelMinimized(false);
    this.root?.classList.toggle('single-character', roster.chars.length === 1);
    $('cs-form').classList.add('hidden');
    $('cs-panel').classList.remove('hidden');
    $('cs-enter-wrap').classList.remove('hidden');
    $('cs-toggle').classList.remove('hidden');
    this.root.classList.remove('creating');
    const want = selectId || (roster.get(this.selectedId) ? this.selectedId : roster.last);
    this.selectedId = roster.get(want) ? want : roster.chars[0].id;
    this.stage.setLineup(roster.chars.map((char) => ({ char, info: this.info.get(char.id) })), this.selectedId);
    this.buildPlates();
    this.syncChrome();
    this.renderList(true);
  }

  select(id, scroll = true) {
    if (this.mode !== 'list' || !this.roster.get(id)) return;
    this.selectedId = id;
    this.roster.setLast(id);
    this.stage.select(id);
    this.syncChrome();
    this.renderList(scroll);
  }

  syncChrome() {
    const c = this.roster.get(this.selectedId);
    const listMode = this.mode === 'list';
    $('cs-name').textContent = c?.name || '';
    const sub = $('cs-sub');
    if (sub) {
      const i = c && listMode ? this.info.get(c.id) : null;
      sub.replaceChildren();
      if (i) {
        sub.style.setProperty('--c', i.color);
        sub.append(classCrest(i.classId), el('span', null, `Level ${i.level}`), el('i'), el('b', null, i.className), el('i'), el('span', null, `Rank ${RANK_LETTERS[i.rank]}`));
      }
    }
    const canEnter = !!c && listMode;
    const choose = $('cs-choose-world');
    if (choose) choose.disabled = !canEnter;
    $('cs-delete').disabled = !c;
    $('cs-restore').disabled = !this.roster.canRestore();
    const canEdit = canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState });
    const full = this.roster.full;
    const canBuy = full && !!this.slots?.canBuy;
    const create = $('cs-create');
    create.disabled = (full && !canBuy) || !canEdit || !!this.buyingSlot;
    create.textContent = canBuy ? 'Unlock Slot · $5' : (full && this.slots ? 'All Slots Used' : 'Create Character');
    create.classList.toggle('buy-slot', canBuy);
    $('cs-delete').disabled = !c || !canEdit;
    $('cs-restore').disabled = !this.roster.canRestore() || !canEdit;
    create.title = !canEdit
      ? 'Account sync is unavailable. Retry account sync before changing characters.'
      : canBuy
        ? `Every slot is in use. Buy one more character slot for $5 (KLV, CRO or SOL), up to ${MAX_SLOTS}.`
        : (full ? `This account holds ${this.roster.limit} characters.` : '');
    const count = $('cs-slots');
    if (count) {
      count.classList.toggle('hidden', !this.slots);
      if (this.slots) count.textContent = `${this.roster.chars.length} / ${this.roster.limit} character slots${this.slots.canBuy ? ` · more for $5, up to ${MAX_SLOTS}` : ''}`;
    }
    $('cs-rotate').classList.toggle('hidden', !c && listMode);
    for (const [id, p] of this.plates) p.classList.toggle('selected', id === this.selectedId || id === 'preview');
  }

  renderList(scroll = false) {
    const list = $('cs-list');
    const q = this.filter.trim().toLowerCase();
    const keep = list.scrollTop;
    list.replaceChildren();
    const chars = this.roster.chars.filter((c) => {
      if (!q) return true;
      const i = this.info.get(c.id);
      return c.name.toLowerCase().includes(q) || (i?.className || '').toLowerCase().includes(q);
    });
    const favs = chars.filter((c) => c.fav);
    const rest = chars.filter((c) => !c.fav);
    const group = (key, title, items) => {
      const head = el('button', 'cs-group' + (this.collapsed[key] ? ' closed' : ''));
      head.type = 'button';
      head.append(el('i', 'cs-caret'), el('span', null, title), el('em', null, String(items.length)));
      head.addEventListener('click', () => {
        this.collapsed[key] = !this.collapsed[key];
        this.renderList();
      });
      list.append(head);
      if (this.collapsed[key]) return;
      for (const c of items) list.append(this.row(c));
    };
    if (favs.length) group('fav', 'Favorites', favs);
    if (rest.length || !favs.length) group('all', 'Characters', rest);
    if (!chars.length && q) list.append(el('p', 'cs-empty', 'No hunter matches that search.'));
    list.scrollTop = keep;
    if (scroll) list.querySelector('.cs-row.selected')?.scrollIntoView({ block: 'nearest' });
  }

  row(c) {
    const i = this.info.get(c.id);
    const row = el('div', 'cs-row' + (c.id === this.selectedId ? ' selected' : ''));
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(c.id === this.selectedId));
    row.tabIndex = 0;
    row.dataset.id = c.id;
    row.style.setProperty('--c', i.color);
    const emblem = el('span', 'cs-emblem cs-face');
    emblem.append(el('span', 'cs-face-art'), classCrest(i.classId));
    this.paintFace(emblem.firstChild, c, i);
    const text = el('span', 'cs-info');
    const lv = el('span', 'cs-lv', `Level ${i.level} `);
    const cls = el('i', null, i.className);
    cls.style.color = i.color;
    lv.append(cls);
    // The rank stands on its seal at the right.
    const sub = el('small', null, i.realm === 'cave' ? 'Darksycle Den' : 'Oakhollow');
    if (i.kills) sub.append(el('em', 'cs-kills', ` · ${i.kills.toLocaleString('en-US')} slain`));
    text.append(el('b', null, c.name), lv, sub);
    const star = el('span', 'cs-star' + (c.fav ? ' on' : ''));
    star.setAttribute('role', 'button');
    star.setAttribute('aria-label', c.fav ? 'Remove from favorites' : 'Add to favorites');
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      this.roster.setFav(c.id, !c.fav);
      this.game.pushRoster();
      this.renderList();
    });
    const rank = el('span', 'cs-rank', RANK_LETTERS[i.rank]);
    rank.title = `Rank ${RANK_LETTERS[i.rank]}`;
    rank.setAttribute('aria-label', rank.title);
    rank.dataset.rank = RANK_LETTERS[i.rank];
    row.append(emblem, text, star, rank);
    row.addEventListener('click', () => this.select(c.id, false));
    row.addEventListener('dblclick', () => this.enter());
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.select(c.id, false);
      }
    });
    return row;
  }

  /** Draw a small picture on a later frame, one each frame, so opening the page never stalls on them. */
  drawSoon(node, draw) {
    this.pictures.push({ node, draw });
  }

  drawPictures() {
    while (this.pictures.length) {
      const { node, draw } = this.pictures.shift();
      // The list is rebuilt on every choice: a picture whose place is gone is not drawn.
      if (!node.isConnected) continue;
      draw();
      return;
    }
  }

  /** A hunter's face in the gear they wear. The crest beside it stands alone until it is drawn. */
  paintFace(node, c, i) {
    const key = JSON.stringify([c.look, i.armor?.helm, i.armor?.chest, i.classId]);
    const draw = () => {
      paintHunterPortrait(node, c.name, lookOptions(c.look), i.armor || {}, i.classId);
      this.faced.add(key);
    };
    if (this.faced.has(key)) draw();
    else this.drawSoon(node, draw);
  }

  /* --------------------------------- nameplates --------------------------------- */

  clearPlates() {
    for (const p of this.plates.values()) p.remove();
    this.plates.clear();
  }

  buildPlates() {
    this.clearPlates();
    const host = $('cs-plates');
    for (const c of this.roster.chars) {
      const i = this.info.get(c.id);
      const p = el('button', 'cs-plate' + (c.id === this.selectedId ? ' selected' : ''));
      p.type = 'button';
      p.tabIndex = -1;
      p.style.setProperty('--c', i.color);
      const lv = el('span', null, `Level ${i.level}`);
      lv.prepend(classCrest(i.classId));
      p.append(el('b', null, c.name), lv);
      p.addEventListener('click', () => this.select(c.id));
      p.style.display = 'none';
      host.append(p);
      this.plates.set(c.id, p);
    }
  }

  place(node, pos, dx = 0) {
    if (!node) return;
    if (!pos || !pos[2]) {
      node.style.display = 'none';
      return;
    }
    node.style.display = '';
    node.style.left = Math.round(pos[0] + dx) + 'px';
    node.style.top = Math.round(pos[1]) + 'px';
  }

  update(dt, t) {
    if (!this.active || !this.stage) return;
    this.drawPictures();
    this.stage.update(dt, t);
    // In portrait CSS gives the stage its own row. Read it before positioning the camera,
    // including the first frame after rotation or a change to the browser toolbar.
    const resized = this.listWidth !== window.innerWidth || this.listHeight !== window.innerHeight;
    if (this.mode === 'list') {
      this.listAt = (this.listAt || 0) - dt;
      if (resized || this.listAt <= 0) {
        this.listWidth = window.innerWidth;
        this.listHeight = window.innerHeight;
        this.listAt = 0.25;
        this.stage.listLeft = this.measureListLeft();
        const stage = $('cs-stage').getBoundingClientRect();
        this.stage.lineupFrame = stage.top > 0 ? stage : null;
      }
    }
    this.stage.placeCamera(dt);
    if (this.mode === 'list') {
      // In a short portrait opening even the adjacent hunters may stand less than one label apart.
      const chosen = this.stage.screenAt(this.selectedId, 2.5);
      const portrait = this.stage.lineupFrame;
      for (const [id, p] of this.plates) {
        const selected = id === this.selectedId;
        const pos = selected ? chosen : this.stage.screenAt(id, 2.3);
        const clipped = !selected && portrait && pos && (pos[0] < 54 || pos[0] > this.listWidth - 54
          || (chosen && Math.abs(pos[0] - chosen[0]) < Math.min(110, this.listWidth * 0.28)));
        this.place(p, clipped ? null : pos);
      }
      const turn = this.stage.screenAt(this.selectedId, 0.05);
      if (turn && this.stage.listLeft) {
        // In a side-by-side layout the end hunter may stand closer than half the controls' width to the edge.
        const side = this.listWidth <= 900 ? 66 : 74;
        turn[0] = Math.max(side, Math.min(this.stage.listLeft - side, turn[0]));
      }
      this.place($('cs-rotate'), turn);
    } else if (this.stage.preview) {
      this.frameAt = (this.frameAt || 0) - dt;
      if (this.frameAt <= 0) {
        this.frameAt = 0.25;
        this.stage.frame = this.measureFrame();
      }
      const p = this.plates.get('preview');
      if (p) this.place(p, this.stage.screenAt('preview', 2.45));
      this.place($('cs-rotate'), this.stage.screenAt('preview', 0.05));
    }
  }

  /* ----------------------------------- actions ----------------------------------- */

  async retryAccountSync() {
    const button = $('cs-sync-retry');
    const session = readAccount();
    if (!button || !session || this.game.cloudSyncing) return;
    button.disabled = true;
    button.textContent = 'Retrying…';
    try {
      await this.game.applyWallet(session);
    } catch (error) {
      this.note(error?.message || 'Account sync failed. Your saved characters have not been changed.', true, true);
    } finally {
      button.disabled = false;
      button.textContent = 'Retry account sync';
    }
  }

  note(text, bad = false, hold = false) {
    let n = $('cs-note');
    if (!n) {
      n = el('div', 'cs-note');
      n.id = 'cs-note';
      this.root.append(n);
    }
    n.textContent = text;
    n.classList.toggle('bad', bad);
    n.classList.add('show');
    clearTimeout(this.noteTimer);
    if (!hold) this.noteTimer = setTimeout(() => n.classList.remove('show'), 2800);
  }

  enter() {
    this.chooseWorld();
  }

  chooseWorld() {
    if (!this.active || this.mode !== 'list' || !this.roster.get(this.selectedId)) return;
    this.worldsOpen = true;
    const root = $('cs-worlds');
    if (!root) return;
    root.classList.remove('hidden');
    root.hidden = false;
    this.game.refreshWorldHealth?.();
    this.paintHunterCard($('cs-worlds-hunter'), this.roster.get(this.selectedId));
    this.paintWorldMenu();
  }

  hideWorldMenu() {
    this.worldsOpen = false;
    const root = $('cs-worlds');
    if (!root) return;
    root.classList.add('hidden');
    root.hidden = true;
  }

  /** Who a box is about: face, crest, name, level and class. */
  paintHunterCard(host, c) {
    const i = c && this.info.get(c.id);
    if (!host) return;
    host.replaceChildren();
    host.hidden = !i;
    if (!i) return;
    host.style.setProperty('--c', i.color);
    const face = el('span', 'cs-emblem cs-face');
    face.append(el('span', 'cs-face-art'), classCrest(i.classId));
    const text = el('span', 'cs-card-text');
    const line = el('small', null, `Level ${i.level} `);
    line.append(el('i', null, i.className));
    text.append(el('b', null, c.name), line);
    host.append(face, text);
    this.paintFace(face.firstChild, c, i);
  }

  paintWorldMenu() {
    const btn = $('cs-world-1');
    const status = $('cs-world-1-status');
    // A guest session exists on the vite dev server only (developer local hunt).
    const guest = this.game.wallet?.kind === 'guest';
    const ready = guest || this.game.worldOneReady?.() !== false;
    if (btn) {
      btn.disabled = !ready;
      // The lamp beside the world's name: lit when it answers, amber while it wakes.
      btn.dataset.state = !ready ? 'off' : guest || this.game.worldHealth?.live ? 'live' : 'wait';
    }
    if (status) status.textContent = guest ? 'Local hunt (dev server)' : ready ? (this.game.worldHealth?.label || 'Checking…') : 'Coming soon';
  }

  pickWorld1() {
    if (!this.worldsOpen || $('cs-world-1')?.disabled) return;
    const c = this.roster.get(this.selectedId);
    if (c) this.game.enterWorldOneHunt?.(c);
  }

  back() {
    if (this.mode === 'create' && this.roster.chars.length) {
      this.hideForm();
      return;
    }
    this.game.leaveCharacterSelect();
  }

  askDelete() {
    const c = this.roster.get(this.selectedId);
    if (!c) return;
    const text = $('cs-confirm-text');
    text.replaceChildren('Delete ', el('b', null, c.name), '? You can bring this character back with the restore button for 30 days.');
    this.paintHunterCard($('cs-confirm-hunter'), c);
    $('cs-confirm').classList.remove('hidden');
    $('cs-confirm-no').focus();
    this.pendingDelete = c.id;
  }

  doDelete() {
    if (!canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState })) return;
    const id = this.pendingDelete;
    this.pendingDelete = null;
    $('cs-confirm').classList.add('hidden');
    const c = this.roster.get(id);
    if (!c || !this.roster.remove(id)) return;
    const session = this.nameSession();
    if (session) hunterNameRequest(session, c.name, 'name-release').catch(() => {});
    this.game.pushRoster();
    this.note(`${c.name} was deleted.`);
    this.refresh();
  }

  doRestore() {
    if (!canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState })) return;
    const c = this.roster.restore();
    if (!c) {
      this.note(this.roster.full ? `Every character slot is in use (${this.roster.limit}). Free one or unlock another slot to restore.` : 'Nothing to restore.', true);
      return;
    }
    this.game.pushRoster();
    this.note(`${c.name} was restored.`);
    this.refresh(c.id);
  }

  /* ---------------------------------- creation ---------------------------------- */

  showForm() {
    if (!canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState })) {
      this.note('Your saved characters could not be loaded. Retry account sync before creating a character.', true, true);
      return;
    }
    if (this.mode === 'create' && this.draft) { this.toggleFormMinimized(false); return; }
    this.mode = 'create';
    this.root.classList.remove('list-off');
    this.root.classList.add('creating');
    $('cs-panel').classList.add('hidden');
    $('cs-form').classList.remove('hidden', 'minimized');
    this.toggleFormMinimized(false);
    $('cs-enter-wrap').classList.add('hidden');
    $('cs-toggle').classList.add('hidden');
    this.clearPlates();
    this.draft = { look: { ...DEFAULT_LOOK }, classId: null };
    this.setTab('class');
    this.frameAt = 0;
    $('cs-name-input').value = '';
    $('cs-form-error').textContent = '';
    clearTimeout(this.nameTimer);
    this.nameTicket = (this.nameTicket || 0) + 1;
    this.nameStatus('');
    this.syncCreateButton();
    $('cs-form-cancel').textContent = this.roster.chars.length ? 'Cancel' : 'Back';
    this.stage.setPreview(this.draft.look, {}, 'blade');
    const host = $('cs-plates');
    const p = el('button', 'cs-plate selected');
    p.type = 'button';
    p.tabIndex = -1;
    p.append(el('b', null, 'New Hunter'), el('span', null, 'Level 1'));
    host.append(p);
    this.plates.set('preview', p);
    this.buildClasses();
    this.buildLooks();
    $('cs-rotate').classList.remove('hidden');
    this.syncChrome();
    if (!matchMedia('(pointer: coarse)').matches) $('cs-name-input').focus();
  }

  togglePanelMinimized(force) {
    const panel = $('cs-panel');
    if (!panel || this.mode !== 'list') return;
    const minimized = typeof force === 'boolean' ? force : !panel.classList.contains('minimized');
    panel.classList.toggle('minimized', minimized);
    this.listAt = 0;
    const button = $('cs-panel-minimize');
    if (button) {
      button.setAttribute('aria-expanded', String(!minimized));
      button.setAttribute('aria-label', minimized ? 'Expand character list' : 'Minimize character list');
      button.textContent = minimized ? '＋' : '−';
    }
  }

  toggleFormMinimized(force) {
    const form = $('cs-form');
    if (!form || this.mode !== 'create') return;
    const minimized = typeof force === 'boolean' ? force : !form.classList.contains('minimized');
    form.classList.toggle('minimized', minimized);
    this.frameAt = 0;
    if (minimized && form.contains(document.activeElement)) document.activeElement.blur();
    const button = $('cs-form-minimize');
    if (button) {
      button.setAttribute('aria-expanded', String(!minimized));
      button.setAttribute('aria-label', minimized ? 'Expand character creation' : 'Minimize character creation');
      button.textContent = minimized ? '＋' : '−';
    }
  }

  hideForm() {
    this.mode = 'list';
    this.draft = null;
    this.togglePanelMinimized(false);
    this.stage.frame = null;
    this.stage.endPreview();
    this.refresh();
  }

  buildClasses() {
    const host = $('cs-classes');
    host.replaceChildren();
    for (const def of CLASS_LIST) {
      const on = def.id === this.draft.classId;
      const b = el('button', 'cs-class' + (on ? ' on' : ''));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.type = 'button';
      b.dataset.id = def.id;
      b.style.setProperty('--c', def.color);
      const paths = def.paths.map((p) => p.name);
      const text = el('span', 'cs-class-text');
      const tags = el('span', 'cs-class-paths');
      for (const name of paths) tags.append(el('i', null, name));
      text.append(el('b', null, def.name), tags);
      const emblem = el('span', 'cs-emblem');
      emblem.append(classCrest(def.id));
      b.append(emblem, text);
      b.title = `${def.name}. ${paths.join(', ')}.`;
      b.addEventListener('click', () => {
        this.draft.classId = def.id;
        this.buildClasses();
        this.redraw();
      });
      host.append(b);
    }
    const def = CLASSES[this.draft.classId];
    const blurb = $('cs-class-blurb');
    blurb.textContent = def?.blurb || 'Choose a class to determine this hunter’s starting path.';
    blurb.style.setProperty('--c', def?.color || 'var(--rs-gold)');
    this.paintClassDetail(def);
    const plate = this.plates.get('preview');
    if (plate) {
      const lv = plate.querySelector(':scope > span');
      lv.textContent = def ? `Level 1 ${def.name}` : 'Level 1';
      if (def) {
        plate.style.setProperty('--c', def.color);
        lv.prepend(classCrest(def.id));
      }
    }
  }

  /** What the chosen class plays like: its resource, weapon masteries, and each path's signature skills. */
  paintClassDetail(def) {
    const host = $('cs-class-detail');
    if (!host) return;
    host.replaceChildren();
    if (!def) return;
    host.style.setProperty('--c', def.color);
    const facts = el('dl', 'cs-class-facts');
    const fact = (label, text) => {
      const row = el('div');
      row.append(el('dt', null, label), el('dd', null, text));
      facts.append(row);
    };
    const res = String(def.resource || '');
    // The same name the HUD bar, trainer and skill book use (mana is shown as Spirit).
    if (res) fact('Resource', RESOURCE_NAME[res] || res.charAt(0).toUpperCase() + res.slice(1));
    if (def.weapons?.length) fact('Masteries', def.weapons.map((w) => w.name).join(' · '));
    // What the class has from its first day, before any skill is bought (the Rogue's Backstab).
    if (def.passive) fact(def.passive.name, def.passive.desc);
    host.append(facts);
    const list = el('ul', 'cs-path-list');
    for (const path of def.paths) {
      const li = el('li');
      const name = el('b', null, path.name);
      if (path.color) name.style.color = path.color;
      const skills = (path.skills || []).slice(0, 2).map((k) => k.name).join(', ');
      li.append(name, el('span', null, skills));
      list.append(li);
    }
    host.append(list);
    // What a new hunter of this class walks out with.
    const kit = [CLASS_STARTER_WEAPON[def.id], ...(CLASS_STARTER_ARMOR[def.id] || [])]
      .map((id) => GEAR.find((g) => g.id === id)).filter(Boolean);
    if (!kit.length) return;
    const row = el('div', 'cs-kit');
    row.append(el('span', 'cs-kit-title', 'Starts with'));
    const slots = el('div', 'cs-kit-slots');
    for (const g of kit) {
      const cell = el('span', 'cs-kit-slot');
      cell.title = g.name;
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', g.name);
      slots.append(cell);
      this.drawSoon(cell, () => {
        try {
          cell.replaceChildren(renderThumbNow({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, sharp(80)));
        } catch {
          cell.hidden = true;
        }
      });
    }
    row.append(slots);
    host.append(row);
  }

  buildLooks() {
    const host = $('cs-looks');
    host.replaceChildren();
    const rnd = el('button', 'cs-random', 'Randomize look');
    rnd.type = 'button';
    rnd.addEventListener('click', () => {
      const pick = (n) => Math.floor(Math.random() * n);
      this.draft.look = { skin: pick(SKINS.length), hair: pick(HAIR_COLORS.length), style: pick(HAIR_STYLES.length), tunic: pick(TUNICS.length), beard: Math.random() < 0.35 };
      this.buildLooks();
      this.redraw();
    });
    for (const row of LOOK_ROWS) {
      const line = el('div', 'cs-opt');
      line.append(el('span', 'cs-opt-label', row.label));
      const picks = el('div', row.swatch ? 'cs-swatches' : 'cs-chips');
      picks.setAttribute('role', 'radiogroup');
      picks.setAttribute('aria-label', row.label);
      const choices = row.toggle
        ? [{ value: false, label: 'None' }, { value: true, label: 'Beard' }]
        : row.list.map((v, i) => ({ value: i, label: row.swatch ? `${row.label} ${i + 1}` : row.text(v), color: row.swatch ? hex(v) : null }));
      const buttons = [];
      const paint = () => {
        const cur = this.draft.look[row.key];
        for (const { b, value } of buttons) {
          const on = row.toggle ? !!cur === value : cur === value;
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', String(on));
        }
      };
      for (const c of choices) {
        const b = el('button', row.swatch ? 'cs-sw' : 'cs-chip', row.swatch ? null : c.label);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-label', c.label);
        if (c.color) b.style.setProperty('--sw', c.color);
        b.addEventListener('click', () => {
          this.draft.look[row.key] = c.value;
          paint();
          this.redraw();
        });
        buttons.push({ b, value: c.value });
        picks.append(b);
      }
      paint();
      line.append(picks);
      host.append(line);
    }
    host.append(rnd);
  }

  setTab(tab) {
    const form = $('cs-form');
    if (!form) return;
    form.dataset.tab = tab;
    for (const b of form.querySelectorAll('.cs-tab')) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    }
  }

  rollName() {
    const input = $('cs-name-input');
    const taken = (n) => !!nameProblem(n, this.roster);
    const open = NAME_IDEAS.filter((n) => !taken(n) && n !== input.value);
    if (!open.length) return;
    input.value = open[Math.floor(Math.random() * open.length)];
    this.onName();
  }

  /** Left edge of the character list when it stands at the right of the screen, open or folded; else null. */
  measureListLeft() {
    const panel = $('cs-panel');
    if (!panel || panel.offsetParent === null) return null;
    const r = panel.getBoundingClientRect();
    const W = window.innerWidth;
    if (r.width < 4 || r.height < 4 || r.left < W * 0.45 || r.top > window.innerHeight * 0.5) return null;
    return r.left;
  }

  /** The part of the screen the panels leave open, so the camera can stand the hunter there. */
  measureFrame() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const f = { l: 0, t: 0, r: W, b: H, W, H };
    const whole = () => ({ l: 0, t: 0, r: W, b: H, W, H });
    const top = this.root.querySelector('.cs-top');
    if ($('cs-form')?.classList.contains('minimized')) return whole();
    const form = $('cs-form');
    // Wide screens stand the panes apart, so each counts; elsewhere the sheet is one block.
    const panes = form && getComputedStyle(form).display === 'grid';
    // Room over a phone's sheet for the hunter's name.
    if (!panes) f.t = 34;
    const blocks = [top, ...(panes ? this.root.querySelectorAll('#cs-form .cs-sec, #cs-form .cs-name-block, #cs-form .cs-form-foot, #cs-form .cs-form-title') : [form])];
    for (const node of blocks) {
      if (!node) continue;
      // By its box, not offsetParent: that is null for the fixed sheet too. A hidden node's box is empty.
      const r = node.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cx = (r.left + r.right) / 2;
      // A phone's sheet docked at the right is wider than a pane, but still leaves the hunter the left.
      if (node === form && r.height > H * 0.6 && r.left > W * 0.25) {
        f.r = Math.min(f.r, r.left);
        // Past the fullscreen button in the corner.
        f.l = Math.max(f.l, 40);
      }
      else if (r.width < W * 0.6 && cx < W / 3) f.l = Math.max(f.l, r.right);
      else if (r.width < W * 0.6 && cx > (W * 2) / 3) f.r = Math.min(f.r, r.left);
      else if (r.bottom <= H * 0.35) f.t = Math.max(f.t, r.bottom);
      else f.b = Math.min(f.b, r.top);
    }
    if (f.r - f.l < 120 || f.b - f.t < 120) return whole();
    return f;
  }

  redraw() {
    // The preview wears the outfit the chosen class starts in.
    this.stage.setPreview(this.draft.look, starterLook(this.draft.classId), starterHeld(this.draft.classId), this.draft.classId);
  }

  onName() {
    const input = $('cs-name-input');
    const name = cleanName(input.value);
    const plate = this.plates.get('preview');
    if (plate) plate.querySelector('b').textContent = name || 'New Hunter';
    const problem = nameProblem(input.value, this.roster);
    $('cs-form-error').textContent = problem;
    this.syncCreateButton();
    this.queueNameCheck(name);
  }

  /** Disable Create Hunter until the name passes the same rules as create_character. */
  syncCreateButton() {
    const submit = $('cs-form-submit');
    if (!submit) return;
    const problem = nameProblem($('cs-name-input')?.value, this.roster);
    const remoteBad = $('cs-name-status')?.classList.contains('bad');
    submit.disabled = !!problem || !!remoteBad || this.creating;
    const input = $('cs-name-input');
    if (input) input.setAttribute('aria-invalid', problem || remoteBad ? 'true' : 'false');
  }

  /** Signed-in accounts: World 1 names are unique, so the name is looked up shortly after the player stops typing. */
  nameSession() {
    const session = readAccount();
    return session?.kind === 'email' && session.userId && this.game.wallet?.kind !== 'guest' ? session : null;
  }

  nameStatus(text = '', state = '') {
    const n = $('cs-name-status');
    if (!n) return;
    n.textContent = text;
    n.className = `cs-name-status${state ? ` ${state}` : ''}`;
  }

  queueNameCheck(name) {
    clearTimeout(this.nameTimer);
    const ticket = (this.nameTicket = (this.nameTicket || 0) + 1);
    const session = this.nameSession();
    if (!session || !name || nameProblem(name, this.roster)) {
      this.nameStatus('');
      this.syncCreateButton();
      return;
    }
    this.nameStatus('Checking name…', 'busy');
    this.nameTimer = setTimeout(async () => {
      try {
        const result = await hunterNameRequest(session, name, 'name-check');
        if (ticket !== this.nameTicket) return;
        if (result.available) this.nameStatus(`${name} is available.`, 'ok');
        else this.nameStatus(nameServiceErrorMessage(result), 'bad');
        this.syncCreateButton();
      } catch {
        if (ticket === this.nameTicket) {
          this.nameStatus('');
          this.syncCreateButton();
        }
      }
    }, 300);
  }

  /** Hold the name in World 1 for the character being made. false when another hunter has it. */
  async reserveName(name) {
    const session = this.nameSession();
    if (!session) return true;
    try {
      const result = await hunterNameRequest(session, name, 'name-reserve');
      if (result.available) return true;
      $('cs-form-error').textContent = nameServiceErrorMessage(result);
      this.nameStatus('');
      this.syncCreateButton();
      return false;
    } catch {
      // The service is unreachable: World 1 still refuses a duplicate name when the hunter enters.
      return true;
    }
  }

  async submitForm(event) {
    event.preventDefault();
    if (this.creating) return;
    if (!canEditRoster({ kind: this.game.wallet?.kind, cloudState: this.game.cloudState })) {
      $('cs-form-error').textContent = 'Account sync is unavailable. Your characters are safe; retry sync before creating.';
      return;
    }
    if (!this.draft?.classId || !CLASSES[this.draft.classId]) {
      $('cs-form-error').textContent = CHARACTER_CREATE_COPY.needClass;
      this.setTab('class');
      $('cs-classes')?.querySelector('.cs-class')?.focus();
      return;
    }
    const name = $('cs-name-input').value;
    const problem = nameProblem(name, this.roster);
    if (problem) {
      $('cs-form-error').textContent = problem;
      this.syncCreateButton();
      $('cs-name-input').focus();
      return;
    }
    this.creating = true;
    this.syncCreateButton();
    try {
      if (this.nameSession()) this.nameStatus('Checking name…', 'busy');
      if (!(await this.reserveName(cleanName(name)))) {
        $('cs-name-input').focus();
        return;
      }
      if (!this.draft) return;
      const c = this.roster.create({ name, look: this.draft.look, classId: this.draft.classId });
      clearTimeout(this.nameTimer);
      this.nameTicket = (this.nameTicket || 0) + 1;
      this.nameStatus('');
      this.mode = 'list';
      this.draft = null;
      this.stage.endPreview();
      this.game.pushRoster();
      this.refresh(c.id);
      this.note(`${c.name} joins the guild.`);
    } catch (err) {
      $('cs-form-error').textContent = characterCreateServerMessage(err.code)
        || err.message
        || CHARACTER_CREATE_COPY.name_invalid;
    } finally {
      this.creating = false;
      this.syncCreateButton();
    }
  }

  /* ---------------------------------- wiring ---------------------------------- */

  bind() {
    if (!this.root) return;
    $('cs-choose-world')?.addEventListener('click', () => this.chooseWorld());
    $('cs-world-1')?.addEventListener('click', () => this.pickWorld1());
    $('cs-worlds-back')?.addEventListener('click', () => this.hideWorldMenu());
    $('cs-worlds')?.addEventListener('click', (e) => {
      if (e.target === $('cs-worlds')) this.hideWorldMenu();
    });
    $('cs-back').addEventListener('click', () => this.back());
    $('cs-create').addEventListener('click', () => this.createOrBuy());
    $('cs-sync-retry')?.addEventListener('click', () => this.retryAccountSync());
    $('cs-delete').addEventListener('click', () => this.askDelete());
    $('cs-restore').addEventListener('click', () => this.doRestore());
    $('cs-confirm-no').addEventListener('click', () => $('cs-confirm').classList.add('hidden'));
    $('cs-confirm-yes').addEventListener('click', () => this.doDelete());
    $('cs-form-minimize')?.addEventListener('click', () => this.toggleFormMinimized());
    $('cs-panel-minimize')?.addEventListener('click', () => this.togglePanelMinimized());
    $('cs-form').addEventListener('submit', (e) => this.submitForm(e));
    $('cs-form-cancel').addEventListener('click', () => this.back());
    $('cs-name-input').addEventListener('input', () => this.onName());
    $('cs-name-roll')?.addEventListener('click', () => this.rollName());
    for (const b of this.root.querySelectorAll('#cs-form .cs-tab')) b.addEventListener('click', () => this.setTab(b.dataset.tab));
    $('cs-search').addEventListener('input', (e) => {
      this.filter = e.target.value;
      this.renderList(!this.filter.trim());
    });
    $('cs-list-toggle').addEventListener('click', () => {
      const off = this.root.classList.toggle('list-off');
      $('cs-list-toggle').setAttribute('aria-pressed', String(!off));
    });

    for (const [id, dir] of [['cs-rot-left', -1], ['cs-rot-right', 1]]) {
      const b = $(id);
      const stop = () => this.spin(0);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        this.spin(dir);
      });
      b.addEventListener('pointerup', stop);
      b.addEventListener('pointercancel', stop);
      b.addEventListener('lostpointercapture', stop);
    }

    const stage = $('cs-stage');
    const pointers = new Map();
    let pinchStart = null;
    let pinching = false;
    let drag = null;
    const pointerDistance = () => {
      const values = [...pointers.values()];
      return values.length >= 2 ? Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y) : 0;
    };
    stage.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stage.setPointerCapture?.(e.pointerId);
      if (this.mode === 'create' && pointers.size >= 2) {
        const distance = pointerDistance();
        if (distance > 0) pinchStart = { distance, zoom: this.stage?.createZoom || 1 };
        pinching = true;
        drag = null;
        e.preventDefault();
        return;
      }
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: 0 };
    });
    stage.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinching && pinchStart && pointers.size >= 2 && this.mode === 'create') {
        const distance = pointerDistance();
        if (distance > 0) this.stage.setCreateZoom(pinchStart.zoom * pinchStart.distance / distance);
        e.preventDefault();
        return;
      }
      if (!drag || pointers.size !== 1) return;
      if (!pointers.has(e.pointerId)) return;
      const dx = e.clientX - drag.last;
      drag.last = e.clientX;
      drag.moved += Math.abs(dx);
      if (drag.moved > 8) this.turn(dx * 0.012);
    });
    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pinching) {
        if (pointers.size === 0) {
          pinchStart = null;
          pinching = false;
          drag = null;
        }
        return;
      }
      if (!drag) return;
      const tap = e.type === 'pointerup' && drag.moved <= 8;
      drag = null;
      if (tap && this.mode === 'list') {
        const id = this.stage.pick(e.clientX, e.clientY);
        if (id) this.select(id);
      }
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('lostpointercapture', (e) => { if (pointers.has(e.pointerId)) end(e); });
    window.addEventListener('blur', () => { pointers.clear(); drag = null; pinchStart = null; pinching = false; });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const typing = e.target?.closest?.('input, textarea');
      if (e.key === 'Escape') {
        if (!$('cs-confirm').classList.contains('hidden')) $('cs-confirm').classList.add('hidden');
        else if (this.worldsOpen) this.hideWorldMenu();
        else if (this.mode === 'create') this.back();
        else return;
        e.preventDefault();
        return;
      }
      if (this.worldsOpen) return;
      if (typing || this.mode !== 'list' || !$('cs-confirm').classList.contains('hidden')) return;
      if (e.key === 'Enter') {
        if (e.target?.closest?.('button, .cs-row')) return;
        e.preventDefault();
        this.enter();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const ids = this.roster.chars.map((c) => c.id);
        const at = ids.indexOf(this.selectedId);
        const next = ids[(at + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
        if (next) this.select(next);
        e.preventDefault();
      }
    });
  }

  spin(dir) {
    if (this.mode === 'create') {
      if (this.stage.preview) this.stage.preview.spinV = dir * 2.4;
    } else this.stage?.spinSelected(dir);
  }

  turn(rad) {
    if (this.mode === 'create') {
      if (this.stage.preview) this.stage.preview.spin += rad;
    } else this.stage?.nudgeSelected(rad);
  }
}

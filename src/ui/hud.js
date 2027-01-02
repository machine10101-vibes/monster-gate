import { mountTrainer } from './trainer.js';
import { mountRidingStable } from './ridingStable.js';
import { mountTackleShop } from './tackleShop.js';
import { mountTavern } from './tavern.js';
import { mountMapDetail } from './mapDetail.js';
import { SKILL_SLOTS, slotFallback, slotLabel, usesFury } from '../data/skillSlots.js';
import { paintHunterPortrait, paintMonsterPortrait, repaintPortraits } from './hunterPortrait.js';
import { keepCanvas } from '../engine/graphicsLoss.js';
import { MATERIALS } from '../data/catalog.js';
import { iconURL, placeIcon, uiIconURL } from './icons.js';
import { gearById, GEAR, gearSalePrice } from '../data/catalog.js';
import { GOODS } from '../data/gathering.js';
import { THRONE_HALLS } from '../data/throneHalls.js';
import { isUnsellableGood } from '../debug/transient.js';
import { mountStats } from './stats.js';
import { mountToast } from './lootFeed.js';
import { mountWorldMap } from './worldmap.js';
import { clamp } from '../engine/voxel.js';
import { edgeBearing, lowHealth, placeFloat, toastHold } from '../systems/huntFeel.js';
import { GATE, GUILD, LAKE, MINE, TOWN } from '../world/terrain.js';
import { SKILLS } from '../data/skills.js';
import { mountSkillTree, paintSkillIcon } from './skilltree.js';
import { HOTBAR_HOLD_MS, availableHotbarSkills, readHotbarLocked, writeHotbarLocked } from './skillHotbar.js';
import { mountGear } from './gear.js';
import { mountBag } from './bag.js';
import { mountStorage } from './storage.js';
import { flushThumbs, renderThumb, renderThumbNow, sharp } from './catalog.js';
import { mountSpellbook } from './spellbook.js';
import { mountPvp } from './pvp.js';
import { mountPet } from './pet.js';
import { paintSkillArt, repaintSkillArt } from './skillIcons.js';
import { mountPortalList, mountTeleport } from './teleport.js';
import { mountCarve, mountSmithy } from './smithy.js';
import { mountFletching } from './fletching.js';
import { mountCooking } from './cooking.js';
import { mountEnchanting, mountEnchantTrainer } from './enchanting.js';
import { mountWeaveTrainer, mountWeaving } from './weaving.js';
import { mountLeatherTrainer, mountLeatherworking } from './leatherworking.js';
import { mountForge } from './forge.js';
import { mountInspect } from './inspect.js';
import { mountTrade } from './trade.js';
import { mountJournal } from './journal.js';
import { decorateAllFrames, decorateFrame } from './theme.js';
import { mountFriends } from '../social/ui.js';
import { mountExchange } from './exchange.js';
import { applyHudLayout, layoutPlaymapLabels, measureHudSafeRects, measurePlateSize, nameplateHitsHud, nameplateOutsideViewport, nudgeAnchorOffRects, readQuestOpen, stackNameplates, writeQuestOpen } from './hudLayout.js';
import { onWorldPlayClick, paintWorldModePill, paintWorldPlayButton } from '../net/worldPlay.js';
import { QUALITIES } from '../engine/quality.js';
import { canCreateWorld } from '../admin/gate.js';
import { renderGameMenu, renderOptions } from './options.js';
import { SUPPORT_COPY } from '../content/support.js';
import { keyLabel } from '../engine/keybinds.js';
import { paintMonsterGateMarker, visibleMonsterGates } from './gateMarkers.js';
import { paintWorldMapMarks } from './mapMarks.js';
import { stampMapSign } from './mapSigns.js';

import { ITEMS } from '../data/items.js';
export { ITEMS };

export const POTION_SHOP = {
  potion: { price: 6, max: 20 },
  manapotion: { price: 8, max: 20 },
  // The larger health potions are bag goods rather than hotbar items; assign them to a slot from the bag.
  potion_medium: { price: 18, max: 20, good: true },
  potion_large: { price: 48, max: 15, good: true },
  potion_great: { price: 120, max: 10, good: true },
};

const ITEM_HOTBAR_LOCK_KEY = 'mg-hotbar-items-locked';
/** Instanced maps (dens, rifts) are small; the world map zooms far enough to see the world itself (mapDetail.js). */
const PLAYMAP_MAX_ZOOM = 10;
const WORLDMAP_MAX_ZOOM = 48;
function readItemHotbarLocked() {
  try { return globalThis.localStorage?.getItem(ITEM_HOTBAR_LOCK_KEY) === '1'; }
  catch { return false; }
}
function writeItemHotbarLocked(locked) {
  try {
    if (locked) globalThis.localStorage?.setItem(ITEM_HOTBAR_LOCK_KEY, '1');
    else globalThis.localStorage?.removeItem(ITEM_HOTBAR_LOCK_KEY);
    return true;
  } catch { return false; }
}

function isPartyRemote(r, partyOf) {
  if (!r || !partyOf) return false;
  if (typeof partyOf.isPartyMember === 'function') return !!partyOf.isPartyMember(r.id, r.name);
  if (typeof partyOf === 'function') return !!partyOf(r);
  if (partyOf.has) return partyOf.has(r.id) || partyOf.has(r.name);
  return false;
}

/**
 * Area and city names for the map the player opens (also drawn on the guild master's spawn map). Imported, not
 * only re-exported: `export { x } from` binds no local name, and openPanel('map') calls it here.
 */
import { landMapLabels } from './mapLabels.js';
export { landMapLabels };

function caveMapLabels(cave) {
  if (cave.kind === 'falenstine') {
    const o = cave.origin;
    const at = (name, x, z) => ({ name, x: o.x + (x - 270), z: o.z + z, city: true });
    return [at('Great Hall', 340, 60), at('Throne Room', 340, 150), at('Royal Gallery', 340, 240)];
  }
  if (cave.kind === 'bellwarden') {
    return [
      { name: 'Bellwarden, the Drowned Belfry', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Sunken Belfry', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'varkarn') {
    return [
      { name: 'Varkarn the Unbreakable', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Ironhide Hollow', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'morrowgaunt') {
    return [
      { name: 'Morrowgaunt', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Antlered Barrow', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'velthra') {
    return [
      { name: 'Velthra, the Briar Queen', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Briarheart Hollow', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'skyrend') {
    return [
      { name: 'Skyrend, the Tempest Gryphon', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Thunderhold Aerie', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'quagmaw') {
    return [
      { name: 'Quagmaw, the Mire Hydra', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Drowned Fen', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'grimthresh') {
    return [
      { name: 'Grimthresh, the Wicker Harvester', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Last Sheaf', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'sobekar') {
    return [
      { name: 'Sobekar, the River King', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Primeval Basin', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'piratecove') {
    return [
      { name: 'Captain Blacktide, the Pirate King', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'Blacktide Cove', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'blackdelve') {
    return [
      { name: 'Black Rock, the Dark Dwarf King', x: cave.nest.x, z: cave.nest.z - 3 },
      ...(cave.rooms || []).filter((r) => r.r > 8).map((r) => ({ name: r.name, x: r.x, z: r.z })),
    ];
  }
  const keeper = { titanfold: 'Urgoth, the Cyclops King', emberdeep: 'Kharzul, the Magma Lord', hellmaw: 'Malzagoth, the Pit Tyrant', riddletomb: 'Ankharet, the Great Sphinx', orrery: 'Auronax, the Sunwound Wyrm', sangrave: 'Lord Vorkhail Sangrave, the Undying', hollowmere: 'Duke Valdric Corvane, the Sunless', loomdeep: 'Ysmera, the Loom-Mother', rimewake: 'Jarl Hrodvar, the Icebound', drycistern: 'Nazreth, the Viper Queen', undercap: 'Grandfather Bolete, the Reeve of Mossbury', squibworks: 'Grand Fusemaster Bangbottle', carnival: 'Mister Midnight, the Ringmaster', storybook: 'The Unfinished Author', prismvault: 'Vaelith, the Dream of the First Head', jadecourt: 'Oruyen, the Dream of the Second Head', bonechoir: 'Karthoum, the Dream of the Fourth Head' }[cave.kind];
  if (keeper) {
    return [
      { name: keeper, x: cave.nest.x, z: cave.nest.z - 3 },
      ...(cave.rooms || []).filter((r) => r.r > 12).map((r) => ({ name: r.name, x: r.x, z: r.z })),
    ];
  }
  const throne = THRONE_HALLS.find((h) => h.kind === cave.kind);
  if (throne) {
    return [
      { name: throne.kind === 'dawnthrone' ? 'The Holy Juggernaut' : 'The Shadow King', x: throne.nest.x, z: throne.nest.z - 3 },
      ...throne.halls.filter((h) => h.crew).map((h) => ({ name: h.name, x: h.x, z: h.z })),
    ];
  }
  if (cave.kind === 'sunlesscourt') {
    return [
      { name: 'Prince Noctyr, the Dark Prince', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Sunless Court', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'budge') {
    return [
      { name: 'Giant Budge Dragon', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Budge Nest', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'ice') {
    return [
      { name: 'Yeti King', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'The Frozen Throne', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  if (cave.kind === 'volcano') {
    return [
      { name: 'Volcanum', x: cave.nest.x, z: cave.nest.z - 3 },
      { name: 'Volcano Den', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.9, city: true },
    ];
  }
  return [
    { name: "Dragon's Nest", x: cave.nest.x, z: cave.nest.z - 3 },
    ...(cave.rooms || []).map((r) => ({ name: r.name, x: r.x, z: r.z })),
    { name: 'Darksycle Den', x: cave.origin.x + cave.w / 2, z: cave.origin.z + cave.d * 0.91, city: true },
  ];
}

/**
 * Canvas rotate for a north-up minimap.
 * World +Z is down on the map, -Z is up (Oakhollow's gate sits at lower Z).
 * Character yaw 0 faces +Z. The arrow sprite's tip is local -Y (canvas up at 0).
 * A rotating minimap would subtract camera yaw; this game is north-up only.
 */
export function minimapArrowAngle(yaw, opts = {}) {
  let a = -Number(yaw || 0) + Math.PI;
  if (opts.rotateMap) a -= Number(opts.cameraYaw || 0);
  return a;
}

/** The game frame's size when it is pinned (iPad, phone landscape), so the HUD fits what is drawn. */
function appSize() {
  const app = typeof document !== 'undefined' && document.getElementById?.('app');
  if (!app?.style?.width) return { w: 0, h: 0 };
  return { w: app.clientWidth || 0, h: app.clientHeight || 0 };
}

export class HUD {
  constructor() {
    const $ = (id) => document.getElementById(id);
    /** The den maps whose pixels are kept (drawMinimap). */
    this.keptMaps = new WeakSet();
    this.el = {
      hud: $('hud'), stamina: $('stamina-fill'), hotbar: $('hotbar'),
      hunterFrame: $('hunter-frame'), hunterName: $('hunter-name'), hunterPortrait: $('hunter-portrait'),
      toast: $('toast'),
      banner: $('banner'), bannerMain: $('banner-main'), bannerSub: $('banner-sub'),
      minimap: $('minimap'), nameplates: $('nameplates'), damage: $('damage-layer'),
      qText: $('q-text'), qCount: $('q-count'), qFill: $('q-fill'), gold: $('gold'), rank: $('rank'),
      dialog: $('dialog'), dlgName: $('dlg-name'), dlgText: $('dlg-text'), dlgChoices: $('dlg-choices'),
      panel: $('panel'), panelTitle: $('panel-title'), panelBody: $('panel-body'),
      hurt: $('hurt-flash'), faint: $('faint'), area: $('area-label'), talk: $('tb-talk'),
    };
    this.mctx = this.el.minimap.getContext('2d');
    this.mctx.imageSmoothingEnabled = false;
    this.slots = [];
    this.toastT = 0;
    this.plates = new Map();
    this.sunKind = '';
    this.mapLabels = true;
    this.hotbarLocked = readHotbarLocked();
    this.itemHotbarLocked = readItemHotbarLocked();

    document.querySelectorAll('.mbtn .ico').forEach((n) => {
      const cls = [...n.classList].find((c) => c !== 'ico');
      if (cls) n.style.backgroundImage = `url(${uiIconURL(cls)})`;
    });
    document.querySelectorAll('.tbtn .ico').forEach((n) => {
      const cls = [...n.classList].find((c) => c !== 'ico');
      if (cls) n.style.backgroundImage = `url(${iconURL(cls)})`;
    });
    $('btn-fs').style.backgroundImage = `url(${uiIconURL('fs')})`;
    const campFs = $('cs-fs');
    if (campFs) campFs.style.backgroundImage = `url(${uiIconURL('fs')})`;
    $('btn-snd').style.backgroundImage = `url(${uiIconURL('snd')})`;
    decorateAllFrames();
    this.bindQuestToggle();
    this.bindPanelClose();
    this.syncWindows();
    this.layoutHud();
    paintWorldModePill(document.getElementById('world-mode-pill'));
  }

  bindPanelClose() {
    bindPanelClose(this.el.panel?.querySelector('#panel-close') || document.getElementById('panel-close'), () => this.closePanel());
  }

  layoutHud() {
    const touch = document.body.classList.contains('touch');
    applyHudLayout(document.documentElement, {
      w: appSize().w || window.innerWidth || 1280,
      h: appSize().h || window.innerHeight || 800,
      touch,
      // Below 1 only on landscape phones smaller than the Android reference (see phoneHudScale).
      ui: parseFloat(document.documentElement.style.getPropertyValue('--ui')) || 1,
    });
    // The layout model sizes the hotbar at --ui 1; on a tall portrait iPad it is scaled up and runs
    // under the menu column. Measure the real boxes and lift the column clear of the hotbar.
    // Lift it now, in the same pass: waiting a frame let the column drop and jump back each time the
    // hotbar resized (a landscape iPhone SE flickered between two places and taps missed the buttons).
    // The frame after checks again once fonts and slots have settled.
    this.clearMenuOfHotbar();
    this.hangMenuUnderMinimap();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { this.clearMenuOfHotbar(); this.hangMenuUnderMinimap(); });
    // The hotbar grows when its slots fill in after the hunt starts: check again whenever it changes size.
    const bar = typeof document !== 'undefined' && document.getElementById('center-bottom');
    if (bar && !this.hotbarWatch && typeof ResizeObserver === 'function') {
      this.hotbarWatch = new ResizeObserver(() => this.layoutHud());
      this.hotbarWatch.observe(bar);
    }
  }

  /** A phone on its side has its menu buttons in two rows right under the minimap: say where that ends. */
  hangMenuUnderMinimap() {
    const corner = document.getElementById('hud-corner-right');
    if (!corner || corner.offsetParent === null) return;
    const bottom = corner.getBoundingClientRect().bottom;
    const app = document.getElementById('app')?.getBoundingClientRect();
    if (bottom > 0) document.documentElement.style.setProperty('--hud-menu-top', `${Math.ceil(bottom - (app?.top || 0) + 3)}px`);
  }

  clearMenuOfHotbar() {
    const menu = document.getElementById('menu-col');
    const bar = document.getElementById('center-bottom');
    if (!menu || !bar || menu.offsetParent === null || bar.offsetParent === null) return;
    const m = menu.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    if (!m.height || !b.height) return;
    const sideBySide = m.left >= b.right - 1 || m.right <= b.left + 1;
    if (sideBySide || m.bottom <= b.top + 1) return;
    const root = document.documentElement;
    const now = parseFloat(getComputedStyle(root).getPropertyValue('--hud-menu-bottom')) || 6;
    const lift = Math.ceil(m.bottom - b.top + 6);
    if (m.top - lift < 4) return; // no room above: leave the column where it is
    root.style.setProperty('--hud-menu-bottom', `${now + lift}px`);
  }

  bindQuestToggle() {
    const box = document.getElementById('quest');
    const btn = document.getElementById('quest-toggle');
    if (!box || !btn) return;
    const apply = (open) => {
      box.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    apply(readQuestOpen());
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const open = !box.classList.contains('open');
      apply(open);
      writeQuestOpen(open);
    });
  }

  syncWindows() {
    const panel = this.panelOpen;
    const dialog = this.dialogOpen;
    const picker = !!this.skillPicker;
    const open = panel || dialog || picker;
    document.documentElement.classList.toggle('skill-picker-open', picker);
    document.documentElement.classList.toggle('windows-open', !!open);
    document.documentElement.classList.toggle('panel-open', !!panel);
    document.documentElement.classList.toggle('dialog-open', !!dialog);
  }

  buildHotbar(items, onSelect, onHold) {
    this.el.hotbar.innerHTML = '';
    this.slots = [];
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = 'slot';
      b.setAttribute('aria-label', it.name);
      const cv = document.createElement('canvas');
      cv.width = 16;
      cv.height = 16;
      const gear = gearById(it.id);
      // Hotbar icons must be ready on the first paint; catalog thumbnails can wait in the queue.
      let renderedGear = false;
      if (gear) {
        try {
          b.appendChild(renderThumbNow({ kind: gear.type === 'weapon' ? 'weapon' : 'armor', id: gear.id }, sharp(64)));
          renderedGear = true;
        } catch {
          // A lost secondary WebGL context must not leave the whole hotbar blank.
        }
      }
      // A pinned stack of goods or parts (cooked shrimp, ore, a monster part) draws its own 3D render.
      const ref = it.bagRef;
      if (!renderedGear && (ref?.k === 'good' || ref?.k === 'part')) {
        try {
          b.appendChild(renderThumbNow({ kind: ref.k === 'good' ? 'good' : 'material', id: ref.id }, sharp(64)));
          renderedGear = true;
        } catch {
          // Fall back to the plain icon below.
        }
      }
      if (!renderedGear) {
        placeIcon(cv, gear ? (gear.type === 'weapon' ? 'blade' : 'shield') : it.icon);
        b.appendChild(cv);
      }
      const key = document.createElement('span');
      key.className = 'key';
      key.textContent = i > 9 ? '' : i === 9 ? '0' : String(i + 1);
      b.appendChild(key);
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      b.appendChild(cnt);
      let holdTimer = 0;
      let held = false;
      let suppressClick = false;
      b.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.stopPropagation();
        held = false;
        suppressClick = false;
        if (this.itemHotbarLocked || !onHold) return;
        b.classList.add('hold-arming');
        holdTimer = setTimeout(() => {
          holdTimer = 0;
          b.classList.remove('hold-arming');
          if (this.itemHotbarLocked || this.panelOpen || this.skillPicker || !b.isConnected) return;
          held = true;
          suppressClick = true;
          onHold(i);
        }, HOTBAR_HOLD_MS);
      });
      const cancelHold = () => {
        if (holdTimer) clearTimeout(holdTimer);
        holdTimer = 0;
        b.classList.remove('hold-arming');
      };
      b.addEventListener('pointerup', cancelHold);
      b.addEventListener('pointercancel', cancelHold);
      b.addEventListener('pointerleave', cancelHold);
      b.addEventListener('contextmenu', (e) => {
        if (held || holdTimer) e.preventDefault();
      });
      b.addEventListener('click', (e) => {
        if (suppressClick && e.detail !== 0) {
          suppressClick = false;
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        onSelect(i);
      });
      this.el.hotbar.appendChild(b);
      b.classList.toggle('hotbar-locked', this.itemHotbarLocked);
      this.slots.push({ b, cnt });
    });
  }

  updateSlots(items, sel) {
    items.forEach((it, i) => {
      const s = this.slots[i];
      const selected = i === sel;
      if (s.selected === selected && s.kind === it.kind && s.count === it.count) return;
      s.selected = selected;
      s.kind = it.kind;
      s.count = it.count;
      s.b.classList.toggle('sel', selected);
      // What the Colosseum does not allow is dimmed there (coliseum.css).
      s.b.classList.toggle('no-arena', it.kind !== 'melee' && it.kind !== 'ranged');
      const count = it.count !== undefined ? String(it.count) : '';
      if (s.cnt.textContent !== count) s.cnt.textContent = count;
    });
  }

  /**
   * Paint the HUD's pictures again: the browser wipes every one of them when it loses its graphics for a moment
   * (engine/graphicsLoss.js). The hot bar is not done here: the game builds it, from the items it holds
   * (Game.repaintPictures). Gives how many pictures were painted.
   */
  repaintPictures() {
    // The skill bar paints a slot only when its skill changes: forget what each shows, so the next frame paints it.
    this.skillPaint = null;
    for (const canvas of document.querySelectorAll('canvas[data-sid]')) delete canvas.dataset.sid;
    return repaintPortraits() + repaintSkillArt();
  }

  updateHunter(player, name) {
    const frame = this.el.hunterFrame;
    const kit = player.game?.progress?.classId || 'warrior';
    if (this.hunterLook !== player.lookOpts || this.hunterArmor !== player.armorWorn || this.hunterName !== name || this.hunterKit !== kit) {
      this.hunterLook = player.lookOpts;
      this.hunterArmor = player.armorWorn;
      this.hunterName = name;
      this.hunterKit = kit;
      this.el.hunterName.textContent = name;
      paintHunterPortrait(this.el.hunterPortrait, name, player.lookOpts || {}, player.armorWorn, kit);
    }
    // Fury is the third meter, for Warriors only: no other class builds or spends it (Rangers and Rogues pay
    // with stamina, shown above the hotbar; Mages and Paladins with Spirit), so their frame has two meters.
    const fury = frame.querySelector('.fury');
    const showFury = usesFury(kit);
    if (fury && fury.hidden === showFury) fury.hidden = !showFury;
    for (const [kind, value, max] of [
      ['health', player.hp, player.maxHp],
      ['spirit', player.mana, player.maxMana],
      ...(showFury ? [['fury', player.fury, 100]] : []),
    ]) {
      const meter = frame.querySelector('.' + kind);
      const current = Math.max(0, Math.round(value));
      const label = current + ' / ' + max;
      if (kind === 'health') {
        const low = lowHealth(value, max);
        if (meter.classList.contains('low') !== low) meter.classList.toggle('low', low);
      }
      if (meter.dataset.value === label) continue;
      meter.dataset.value = label;
      meter.style.setProperty('--meter-fill', clamp(value / (max || 1), 0, 1) * 100 + '%');
      meter.querySelector('b').textContent = label;
      meter.setAttribute('aria-valuenow', String(current));
      meter.setAttribute('aria-valuemax', String(max));
    }
  }

  /**
   * The companion command bar above the stamina line: shown while a pet is out. `pet` is petStatus() (null hides
   * the bar); `game` wires the buttons once.
   */
  updatePet(pet, game) {
    let bar = this.petBar;
    if (!bar) {
      bar = this.petBar = document.getElementById('pet-bar');
      if (!bar) return;
      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
      bar.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = e.target.closest('[data-pet]');
        if (!btn) return;
        const what = btn.dataset.pet;
        if (what === 'skill') game.petCommand?.('skill', Number(btn.dataset.n) || 1);
        else game.petCommand?.(what);
        game.audio?.select?.();
      });
      this.petBtns = [...bar.querySelectorAll('[data-pet]')];
    }
    const show = !!pet;
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) return;
    if (this.petShown !== pet.kind) this.dressPetBar(bar, pet);
    for (const b of this.petBtns) {
      const what = b.dataset.pet;
      if (what === 'skill') {
        const cd = pet.skills ? pet.skills[(Number(b.dataset.n) || 1) - 1].cd : pet.skillCd;
        b.classList.toggle('cooling', cd > 0);
        const label = cd > 0 ? String(Math.ceil(cd)) : '';
        const em = b.querySelector('em');
        if (em.textContent !== label) em.textContent = label;
      } else b.classList.toggle('on', pet.mode === what);
      b.setAttribute('aria-pressed', what !== 'skill' && pet.mode === what ? 'true' : 'false');
    }
    // An elemental is only here for a while: how much of it is left.
    if (pet.lifeMax) {
      const w = `${Math.round(Math.max(0, Math.min(1, pet.life / pet.lifeMax)) * 100)}%`;
      const fill = bar.querySelector('.pet-time i');
      if (fill && fill.style.width !== w) fill.style.width = w;
    }
  }

  /** The companion bar made up for whoever is out: a Ranger's pet and its one skill, or a Mage's elemental and its three. */
  dressPetBar(bar, pet) {
    this.petShown = pet.kind;
    bar.classList.toggle('elemental', !!pet.elemental);
    bar.style.setProperty('--el', pet.color || '#edc874');
    const name = bar.querySelector('.pet-name');
    if (name) name.textContent = pet.petName;
    const time = bar.querySelector('.pet-time');
    const own = bar.querySelector('[data-pet="skill"]:not([data-n])');
    for (const b of bar.querySelectorAll('.pet-btn[data-n]')) b.remove();
    if (own) own.hidden = !!pet.skills;
    if (own && !pet.skills) {
      own.querySelector('b').textContent = pet.skillName;
      own.title = `${pet.skillName}: your pet leaps on its foe and stuns it`;
    }
    (pet.skills || []).forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pet-btn pet-skill pet-power';
      b.dataset.pet = 'skill';
      b.dataset.n = String(i + 1);
      b.title = `${s.name}: ${s.desc}`;
      b.setAttribute('aria-label', s.name);
      const canvas = document.createElement('canvas');
      paintSkillArt(canvas, { id: s.id, pathId: pet.path });
      const label = document.createElement('b');
      label.textContent = s.name;
      b.append(canvas, label, document.createElement('em'));
      bar.insertBefore(b, time);
    });
    this.petBtns = [...bar.querySelectorAll('[data-pet]')].filter((b) => !b.hidden);
  }

  setStamina(v, max) {
    if (this.staminaValue === v && this.staminaMax === max && this.staminaNode === this.el.stamina) return;
    this.staminaValue = v;
    this.staminaMax = max;
    this.staminaNode = this.el.stamina;
    this.el.stamina.style.width = (clamp(v / max, 0, 1) * 100).toFixed(1) + '%';
    this.el.stamina.parentElement.setAttribute('aria-valuenow', String(Math.round(v)));
    this.el.stamina.parentElement.setAttribute('aria-valuemax', String(max));
  }

  setQuest(text, n, total) {
    this.el.qText.textContent = text;
    this.el.qCount.textContent = `${n}/${total}`;
    this.el.qFill.style.width = clamp(n / total, 0, 1) * 100 + '%';
  }
  setGold(g) {
    this.el.gold.textContent = g;
  }
  setRank(r) {
    this.el.rank.textContent = r;
  }

  /** Help text that must be read (how to go fullscreen): the toast line, held long enough to read. */
  notice(msg, ms = 9000) {
    this.el.toast.textContent = msg;
    mountToast();
    this.el.toast.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => this.el.toast.classList.remove('show'), Math.min(12000, Math.max(1500, Number(ms) || 9000)));
  }

  toast(msg, ms = 1500) {
    this.el.toast.textContent = msg;
    mountToast();
    this.el.toast.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => this.el.toast.classList.remove('show'), toastHold(ms));
  }

  banner(sub, main, ms = 3200) {
    this.el.bannerSub.textContent = sub;
    this.el.bannerMain.textContent = main;
    this.el.banner.classList.add('show');
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => this.el.banner.classList.remove('show'), ms);
  }

  hurtFlash() {
    const h = this.el.hurt;
    h.classList.add('show');
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('show')));
  }

  floatText(x, y, text, cls = '') {
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const placed = placeFloat(x, y, this.floatRecent, now);
    this.floatRecent = placed.recent;
    const d = document.createElement('div');
    d.className = 'dmg ' + cls;
    d.textContent = text;
    d.style.left = placed.x + 'px';
    d.style.top = placed.y + 'px';
    d.style.transform = 'translate(-50%,-50%)';
    this.el.damage.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }

  showDialog(name, text) {
    this.el.dlgName.textContent = name;
    this.el.dlgText.textContent = text;
    this.clearChoices();
    this.el.dialog.classList.remove('hidden');
    this.syncWindows();
  }
  hideDialog() {
    this.clearChoices();
    this.el.dialog.classList.add('hidden');
    this.syncWindows();
  }
  showChoices(choices, onPick) {
    const box = this.el.dlgChoices;
    if (!box) return;
    box.innerHTML = '';
    box.classList.remove('hidden');
    const hint = this.el.dialog.querySelector('small');
    if (hint) hint.textContent = 'Choose a reply';
    for (const c of choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dlg-choice';
      b.textContent = c.label;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        onPick(c.id);
      });
      box.appendChild(b);
    }
  }
  clearChoices() {
    const box = this.el.dlgChoices;
    if (box) {
      box.innerHTML = '';
      box.classList.add('hidden');
    }
    const hint = this.el.dialog?.querySelector('small');
    if (hint) hint.textContent = 'Tap or press F to continue';
  }
  get dialogOpen() {
    return !this.el.dialog.classList.contains('hidden');
  }

  setTalkVisible(v) {
    this.el.talk.classList.toggle('hidden', !v);
  }

  /**
   * The horseshoe buttons: #tb-mount on a touch screen, #mb-mount in the desktop menu column. Shown once the
   * hunter owns a horse, lit while they ride.
   */
  setMountButton(owned, riding) {
    const key = (owned ? 1 : 0) + (riding ? 2 : 0);
    if (this.mountBtnKey === key) return;
    this.mountBtnKey = key;
    for (const id of ['tb-mount', 'mb-mount']) {
      const b = document.getElementById(id);
      if (!b) continue;
      b.classList.toggle('hidden', !owned);
      b.classList.toggle('riding', !!riding);
      if (id === 'mb-mount') b.setAttribute('aria-pressed', riding ? 'true' : 'false');
    }
    this.clearMenuOfHotbar?.();
  }

  plate(id, html, cls = '') {
    let p = this.plates.get(id);
    if (!p) {
      p = document.createElement('div');
      this.el.nameplates.appendChild(p);
      p.dataset.h = '';
      this.plates.set(id, p);
    }
    const nextCls = ('nameplate ' + cls).trim();
    if (p.className !== nextCls) p.className = nextCls;
    p.dataset.pid = String(id);
    if (p.dataset.h !== html) {
      p.innerHTML = html;
      p.dataset.h = html;
      const name = p.childNodes[0]?.textContent || '';
      if (name) p.dataset.pname = name.trim();
    }
    return p;
  }
  monsterPlate(monster, hpDetails = '') {
    const { id, name, type, level, hp, maxHp } = monster;
    let p = this.plates.get(id);
    if (!p?.classList.contains('monster-frame')) {
      p = this.plate(id, '<div class="hunter-portrait monster-portrait" aria-hidden="true"></div>'
        + '<div class="monster-vitals"><div class="mon-caption"></div><small class="mon-details"></small>'
        + '<span class="hpbar"><i></i></span></div>', 'mon monster-frame');
      p.querySelector('.mon-caption').textContent = name + ' · Lv ' + level;
      paintMonsterPortrait(p.querySelector('.monster-portrait'), type);
    }
    p.querySelector('.mon-details').textContent = hpDetails;
    p.querySelector('.hpbar i').style.width = clamp(hp / (maxHp || 1), 0, 1) * 100 + '%';
    return p;
  }
  removePlate(id) {
    const p = this.plates.get(id);
    if (p) {
      p.remove();
      this.plates.delete(id);
    }
  }
  clearPlates() {
    for (const id of [...this.plates.keys()]) this.removePlate(id);
  }
  placePlate(id, x, y, visible, opts = {}) {
    const p = this.plates.get(id);
    if (!p) return;
    if (!visible) {
      if (p.style.display !== 'none') p.style.display = 'none';
      return;
    }
    p.style.display = '';
    p.style.left = x.toFixed(0) + 'px';
    p.style.top = y.toFixed(0) + 'px';
    p.dataset.sx = String(x);
    p.dataset.sy = String(y);
    if (opts.dist != null) p.dataset.dist = String(opts.dist);
    if (opts.opacity != null) p.style.opacity = String(opts.opacity);
    else p.style.opacity = '';
    if (opts.zIndex != null) p.style.zIndex = String(opts.zIndex);
    else p.style.zIndex = '';
  }

  layoutInteractPlates() {
    const rows = [];
    for (const [id, el] of this.plates) {
      if (el.style.display === 'none') continue;
      if (el.classList.contains('mon')) continue;
      const size = measurePlateSize(el);
      rows.push({
        id,
        el,
        x: parseFloat(el.dataset.sx) || parseFloat(el.style.left) || 0,
        y: parseFloat(el.dataset.sy) || parseFloat(el.style.top) || 0,
        w: size.w,
        h: size.h,
        d: Number(el.dataset.dist) || 999,
      });
    }
    for (const t of stackNameplates(rows)) {
      if (!t.visible && !t.el.classList.contains('you')) {
        t.el.style.display = 'none';
        t.el.classList.remove('hud-occluded');
        continue;
      }
      t.el.style.display = '';
      t.el.style.top = t.y.toFixed(0) + 'px';
      t.el.style.zIndex = String(Math.max(1, 90 - Math.floor(t.d)));
    }
    this.cullPlatesOverHud();
  }

  cullPlatesOverHud() {
    const safe = measureHudSafeRects();
    const vp = {
      w: appSize().w || window.innerWidth || document.documentElement?.clientWidth || 0,
      h: appSize().h || window.innerHeight || document.documentElement?.clientHeight || 0,
    };
    for (const el of this.plates.values()) {
      if (el.style.display === 'none') {
        el.classList.remove('hud-occluded');
        continue;
      }
      const box = el.getBoundingClientRect?.();
      const size = measurePlateSize(el, { w: box?.width || 0, h: box?.height || 0 });
      if (!box || size.w < 2 || size.h < 2) {
        el.classList.remove('hud-occluded');
        continue;
      }
      const own = el.classList.contains('you') || el.dataset.pid === 'local-chat';
      if (own) {
        const ax = parseFloat(el.dataset.sx) || parseFloat(el.style.left) || 0;
        const ay = parseFloat(el.dataset.sy) || parseFloat(el.style.top) || 0;
        const nudged = nudgeAnchorOffRects(ax, ay, size.w, size.h, safe, vp);
        el.style.left = nudged.x.toFixed(0) + 'px';
        el.style.top = nudged.y.toFixed(0) + 'px';
        el.classList.remove('hud-occluded');
        continue;
      }
      const plate = { x: box.x, y: box.y, w: size.w, h: size.h };
      const hit = nameplateHitsHud(plate, safe) || nameplateOutsideViewport(plate, vp);
      el.classList.toggle('hud-occluded', hit);
    }
  }

  drawMinimap(world, px, pz, yaw, monsters, npcs, time, remotes = null, partyOf = null, mark = null) {
    const ctx = this.mctx;
    const cv = this.el.minimap;
    const N = 44;
    const sc = cv.width / N;
    ctx.fillStyle = '#0d1116';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const cave = world.realm === 'cave' ? world.den : world.realm === 'rift' ? world.rift : null;
    const origin = cave ? cave.origin : (world.minimapOrigin || { x: 0, z: 0 });
    const sx = Math.round(px - origin.x - N / 2);
    const sz = Math.round(pz - origin.z - N / 2);
    const mapScale = cave ? 1 : (world.minimapScale || 1);
    const mapSrc = cave ? cave.minimap : world.minimapCanvas;
    // drawImage throws on a missing source, which stopped the whole frame; draw the blank backing instead.
    if (!mapSrc) return;
    // A den's map is painted once. Its pixels are kept from the first time it is shown, to put back when the browser
    // wipes it (engine/graphicsLoss.js); the open world's map is painted again instead (World.repaintMaps).
    if (cave && !this.keptMaps.has(mapSrc)) {
      this.keptMaps.add(mapSrc);
      keepCanvas(mapSrc);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      mapSrc,
      sx * mapScale,
      sz * mapScale,
      N * mapScale,
      N * mapScale,
      0,
      0,
      cv.width,
      cv.height,
    );
    const toX = (x) => (x - origin.x - sx) * sc;
    const toZ = (z) => (z - origin.z - sz) * sc;
    const inView = (x, z) => {
      const X = toX(x);
      const Z = toZ(z);
      return X > 0 && Z > 0 && X < cv.width && Z < cv.height;
    };
    // One step of the old 150-wide map, so the marks keep their size however sharp the canvas is.
    const u = cv.width / 150;
    const sign = (kind, x, z, size, turn) => inView(x, z) && stampMapSign(ctx, kind, toX(x), toZ(z), size * u, turn);
    sign('guild', GUILD.x, GUILD.z, 14);
    sign('gate', GATE.x, GATE.z, 13 + Math.sin(time * 4) * 0.8);
    for (const gate of visibleMonsterGates(world)) {
      if (inView(gate.x, gate.z)) {
        paintMonsterGateMarker(ctx, toX(gate.x), toZ(gate.z), 5 * u, time);
      }
    }
    if (world.waygate) sign('waygate', world.waygate.x, world.waygate.z, 11 + Math.sin(time * 5) * 0.8);
    for (const p of world.teleports || []) sign('portal', p.x, p.z, 9);
    // The Gilantre Exchange: a gold coin on the market square.
    if (world.exchange) sign('exchange', world.exchange.x, world.exchange.z, 13);
    if (world.smithy) sign('smithy', world.smithy.x, world.smithy.z, 12);
    for (const n of npcs) sign('npc', n.x, n.z, 6.5);
    if (remotes) {
      for (const r of remotes) {
        if (!r.ready) continue;
        const mate = isPartyRemote(r, partyOf);
        sign(mate ? 'party' : 'hunter', r.x, r.z, mate ? 12 : 9.5, minimapArrowAngle(r.yaw));
      }
    }
    for (const m of monsters) {
      if (m.dead || (m.realm || 'over') !== (world.realm || 'over')) continue;
      sign('monster', m.x, m.z, 7.5);
    }
    sign('you', px, pz, 15, minimapArrowAngle(yaw));
    if (mark && Number.isFinite(mark.x) && Number.isFinite(mark.z)) {
      const bear = edgeBearing(px, pz, mark.x, mark.z, N);
      if (bear && bear.dist > (mark.r || 8)) stampMapSign(ctx, 'goal', toX(bear.x), toZ(bear.z), 12 * u);
    }
    const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.width * 0.35, cv.width / 2, cv.height / 2, cv.width * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cv.width, cv.height);
  }

  setArea(name) {
    if (this.el.area.textContent !== name) this.el.area.textContent = name;
  }

  openPanel(name, game, options = {}) {
    if (name === 'world' && !canCreateWorld(game.staffRole)) {
      this.toast('World Creator is for moderators.', 1800);
      return;
    }
    this.runCleanup();
    this.panelId = name;
    this.el.panel.classList.toggle('map-open', name === 'map');
    this.el.panel.classList.toggle('labels-off', name === 'map' && !this.mapLabels);
    const card = this.el.panel.querySelector('.panel-card');
    const wide = name === 'catalog' || name === 'forge' || name === 'skills' || name === 'gear' || name === 'pvp' || name === 'pet' || name === 'bag' || name === 'spellbook' || name === 'stats' || name === 'market' || name === 'world' || name === 'map' || name === 'storage' || name === 'smithy' || name === 'carve' || name === 'fletching' || name === 'cooking' || name === 'quest' || name === 'exchange' || name === 'inspect' || name === 'trade' || name === 'trainer' || name === 'ridingStable' || name === 'tackleShop' || name === 'tavern' || name === 'enchanting' || name === 'enchantTrainer' || name === 'weaving' || name === 'weaveTrainer' || name === 'leatherworking' || name === 'leatherTrainer' || name === 'options' || name === 'support';
    card?.classList.toggle('wide', wide);
    card?.classList.toggle('adventures', name === 'quest');
    card?.classList.toggle('game-menu', name === 'settings');
    card?.classList.toggle('options-card', name === 'options');
    card?.querySelectorAll(':scope > .mg-corner').forEach((n) => n.remove());
    if (name !== 'quest') decorateFrame(card);
    const body = this.el.panelBody;
    const title = this.el.panelTitle;
    body.innerHTML = '';
    const add = (html) => {
      const d = document.createElement('div');
      d.innerHTML = html;
      body.appendChild(d);
      return d;
    };
    if (name === 'map') {
      const inCave = game.world.realm === 'cave';
      const inRift = game.world.realm === 'rift';
      const instanced = inCave || inRift;
      title.textContent = inCave ? game.world.den.name : inRift ? 'Waygate Rift' : 'Map';
      const c = document.createElement('canvas');
      c.className = 'bigmap';
      const src = inCave ? game.world.den.minimap : inRift ? game.world.rift.minimap : game.world.minimapCanvas;
      c.width = instanced ? 240 : src.width;
      c.height = instanced ? 192 : src.height;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 0, 0, c.width, c.height);
      const p = game.player;
      const ox = inCave ? game.world.den.origin.x : inRift ? game.world.rift.origin.x : (game.world.minimapOrigin?.x || 0);
      const oz = inCave ? game.world.den.origin.z : inRift ? game.world.rift.origin.z : (game.world.minimapOrigin?.z || 0);
      const mapScale = instanced ? 1 : (game.world.minimapScale || 1);
      const mx = (p.pos.x - ox) * mapScale * (c.width / src.width);
      const mz = (p.pos.z - oz) * mapScale * (c.height / src.height);
      // The landmarks: the same marks the guild master's spawn map shows (src/ui/mapMarks.js).
      if (!instanced) paintWorldMapMarks(ctx, game.world, ox, oz, mapScale);
      const frame = document.createElement('div');
      frame.className = 'playmap' + (!this.mapLabels ? ' labels-off' : '');
      frame.style.setProperty('--map-w', String(c.width));
      frame.style.setProperty('--map-h', String(c.height));
      const fit = document.createElement('div');
      fit.className = 'playmap-fit';
      fit.appendChild(c);
      frame.appendChild(fit);
      body.appendChild(frame);
      this.el.panel.classList.remove('hidden');
      const playerPin = document.createElement('i');
      playerPin.className = 'playmap-player-pin';
      playerPin.title = 'Your position';
      playerPin.setAttribute('aria-label', 'Your position');
      playerPin.style.left = (mx / c.width * 100).toFixed(3) + '%';
      playerPin.style.top = (mz / c.height * 100).toFixed(3) + '%';
      fit.appendChild(playerPin);
      const mapPxX = mapScale * (c.width / src.width);
      const mapPxZ = mapScale * (c.height / src.height);
      for (const gate of visibleMonsterGates(game.world)) {
        const x = (gate.x - ox) * mapPxX;
        const z = (gate.z - oz) * mapPxZ;
        if (x < 0 || z < 0 || x > c.width || z > c.height) continue;
        const marker = document.createElement('i');
        marker.className = 'playmap-gate-pin';
        marker.title = gate.name || 'Monster Gate';
        marker.setAttribute('aria-label', gate.name || 'Monster Gate');
        marker.style.left = (x / c.width * 100).toFixed(3) + '%';
        marker.style.top = (z / c.height * 100).toFixed(3) + '%';
        fit.appendChild(marker);
      }
      const raw = inCave ? caveMapLabels(game.world.den) : inRift ? [{ name: 'Tear', x: game.world.rift.arena.x, z: game.world.rift.arena.z }] : landMapLabels(game.world);
      const pins = raw.map((label) => ({
        ...label,
        nx: ((label.x - ox) * mapScale / src.width) * 100,
        ny: ((label.z - oz) * mapScale / src.height) * 100,
      }));
      const baseRect = fit.getBoundingClientRect();
      const baseW = baseRect.width || 720;
      const baseH = baseRect.height || 560;
      const leads = document.createElement('canvas');
      leads.className = 'playmap-leads';
      leads.width = 720;
      leads.height = Math.max(1, Math.round(720 * (src.height / src.width)));
      fit.appendChild(leads);
      let labelEls = [];
      let labelScale = 0;
      // Names are laid out for the map's size on screen, so zooming in frees
      // room for the ones crowded out of the full view and every name sits
      // beside its own place rather than where the full view nudged it.
      const placeLabels = (scale) => {
        labelScale = scale;
        const placed = layoutPlaymapLabels(pins, { mapW: baseW * scale, mapH: baseH * scale });
        const lctx = leads.getContext('2d');
        lctx.clearRect(0, 0, leads.width, leads.height);
        lctx.strokeStyle = 'rgba(255, 248, 232, 0.55)';
        lctx.lineWidth = 1.2 / scale;
        for (const label of placed) {
          if (!label.visible || !label.lead) continue;
          lctx.beginPath();
          lctx.moveTo(label.ax / 100 * leads.width, label.ay / 100 * leads.height);
          lctx.lineTo(label.x / 100 * leads.width, label.y / 100 * leads.height);
          lctx.stroke();
        }
        for (const el of labelEls) el.remove();
        labelEls = [];
        for (const label of placed) {
          if (!label.visible) continue;
          const b = document.createElement('b');
          b.className = 'playmap-label' + (label.kind === 'continent' ? ' continent' : label.city ? ' city' : label.kind === 'uncharted' ? ' uncharted' : label.kind === 'minor' ? ' minor' : ' landmark') + (label.side ? ' side-' + label.side : '');
          b.textContent = label.name;
          const atPin = !!label.side;
          b.style.left = (atPin ? label.ax : label.x).toFixed(3) + '%';
          b.style.top = (atPin ? label.ay : label.y).toFixed(3) + '%';
          fit.appendChild(b);
          labelEls.push(b);
        }
      };
      placeLabels(1);
      let labelTimer = 0;
      const relayoutLabels = (scale) => {
        // Only when the zoom has moved enough to change what fits.
        if (Math.abs(Math.log(scale / labelScale)) < 0.18) return;
        clearTimeout(labelTimer);
        labelTimer = setTimeout(() => { if (fit.isConnected) placeLabels(view.scale); }, 90);
      };
      const zoomControls = document.createElement('div');
      zoomControls.className = 'playmap-zoom-controls';
      zoomControls.setAttribute('aria-label', 'Map zoom controls');
      const zoomOut = document.createElement('button');
      zoomOut.type = 'button';
      zoomOut.textContent = '\u2212';
      zoomOut.setAttribute('aria-label', 'Zoom map out');
      const zoomIn = document.createElement('button');
      zoomIn.type = 'button';
      zoomIn.textContent = '+';
      zoomIn.setAttribute('aria-label', 'Zoom map in');
      zoomControls.append(zoomOut, zoomIn);
      frame.appendChild(zoomControls);

      const view = { scale: 1, x: 0, y: 0 };
      const maxZoom = instanced ? PLAYMAP_MAX_ZOOM : WORLDMAP_MAX_ZOOM;
      // Close in, the painted map gives way to the world itself seen from above.
      const detail = instanced ? null : mountMapDetail({
        game,
        fit,
        frame,
        mapW: src.width / mapScale,
        mapH: src.height / mapScale,
        ox,
        oz,
        onFrame: () => {
          // The hunter's pin follows them while the map is open.
          const q = game.player?.pos;
          if (!q) return;
          playerPin.style.left = (((q.x - ox) * mapScale) / src.width * 100).toFixed(3) + '%';
          playerPin.style.top = (((q.z - oz) * mapScale) / src.height * 100).toFixed(3) + '%';
        },
      });
      this.cleanup = () => { clearTimeout(labelTimer); detail?.destroy(); };
      const pointers = new Map();
      let gestureCenter = null;
      let gestureDistance = 0;
      const applyMapView = () => {
        const maxX = Math.max(0, fit.offsetWidth * (view.scale - 1) / 2);
        const maxY = Math.max(0, fit.offsetHeight * (view.scale - 1) / 2);
        view.x = clamp(view.x, -maxX, maxX);
        view.y = clamp(view.y, -maxY, maxY);
        fit.style.transform = `translate3d(${view.x.toFixed(1)}px, ${view.y.toFixed(1)}px, 0) scale(${view.scale.toFixed(3)})`;
        fit.style.setProperty('--map-marker-scale', (1 / view.scale).toFixed(4));
        frame.classList.toggle('is-zoomed', view.scale > 1.001);
        zoomOut.disabled = view.scale <= 1.001;
        zoomIn.disabled = view.scale >= maxZoom - 0.001;
        relayoutLabels(view.scale);
        detail?.update(view);
      };
      const zoomMap = (nextScale, clientX = null, clientY = null) => {
        const previous = view.scale;
        const next = clamp(nextScale, 1, maxZoom);
        if (Math.abs(next - previous) < 0.0001) return;
        if (clientX != null && clientY != null) {
          const rect = frame.getBoundingClientRect();
          const px = clientX - (rect.left + rect.width / 2) - view.x;
          const py = clientY - (rect.top + rect.height / 2) - view.y;
          const ratio = next / previous;
          view.x -= px * (ratio - 1);
          view.y -= py * (ratio - 1);
        }
        view.scale = next;
        applyMapView();
      };
      const pointPair = () => {
        const [a, b] = [...pointers.values()];
        if (!a || !b) return null;
        return {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          distance: Math.hypot(a.x - b.x, a.y - b.y),
        };
      };
      frame.addEventListener('wheel', (event) => {
        event.preventDefault();
        zoomMap(view.scale * Math.exp(-event.deltaY * 0.0018), event.clientX, event.clientY);
      }, { passive: false });
      frame.addEventListener('dblclick', (event) => {
        if (event.target.closest('.playmap-zoom-controls')) return;
        zoomMap(view.scale >= maxZoom - 0.01 ? 1 : view.scale * 2, event.clientX, event.clientY);
      });
      frame.addEventListener('pointerdown', (event) => {
        if (event.target.closest('.playmap-zoom-controls')) return;
        if (event.pointerType === 'touch') return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        try { frame.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
        const pair = pointPair();
        gestureCenter = pair ? { x: pair.x, y: pair.y } : { x: event.clientX, y: event.clientY };
        gestureDistance = pair?.distance || 0;
        event.preventDefault();
      });
      frame.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        const previous = pointers.get(event.pointerId);
        if (!previous) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const pair = pointPair();
        if (pair) {
          if (gestureDistance > 0) {
            zoomMap(
              view.scale * (pair.distance / gestureDistance),
              gestureCenter?.x ?? pair.x,
              gestureCenter?.y ?? pair.y,
            );
          }
          if (gestureCenter) {
            view.x += pair.x - gestureCenter.x;
            view.y += pair.y - gestureCenter.y;
          }
          gestureCenter = { x: pair.x, y: pair.y };
          gestureDistance = pair.distance;
          applyMapView();
        } else if (view.scale > 1.001) {
          view.x += event.clientX - previous.x;
          view.y += event.clientY - previous.y;
          gestureCenter = { x: event.clientX, y: event.clientY };
          applyMapView();
        }
        event.preventDefault();
      });
      const endMapPointer = (event) => {
        pointers.delete(event.pointerId);
        const pair = pointPair();
        if (pair) {
          gestureCenter = { x: pair.x, y: pair.y };
          gestureDistance = pair.distance;
        } else {
          const remaining = [...pointers.values()][0];
          gestureCenter = remaining ? { ...remaining } : null;
          gestureDistance = 0;
        }
      };
      frame.addEventListener('pointerup', endMapPointer);
      frame.addEventListener('pointercancel', endMapPointer);
      frame.addEventListener('lostpointercapture', endMapPointer);
      let touchCenter = null;
      let touchDistance = 0;
      const touchPair = (touches) => {
        if (touches.length < 2) return null;
        const a = touches[0];
        const b = touches[1];
        return {
          x: (a.clientX + b.clientX) / 2,
          y: (a.clientY + b.clientY) / 2,
          distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        };
      };
      frame.addEventListener('touchstart', (event) => {
        if (event.target.closest('.playmap-zoom-controls')) return;
        const pair = touchPair(event.touches);
        touchCenter = pair
          ? { x: pair.x, y: pair.y }
          : event.touches[0] ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
        touchDistance = pair?.distance || 0;
        event.preventDefault();
      }, { passive: false });
      frame.addEventListener('touchmove', (event) => {
        const pair = touchPair(event.touches);
        if (pair) {
          if (touchDistance > 0) {
            zoomMap(
              view.scale * (pair.distance / touchDistance),
              touchCenter?.x ?? pair.x,
              touchCenter?.y ?? pair.y,
            );
          }
          if (touchCenter) {
            view.x += pair.x - touchCenter.x;
            view.y += pair.y - touchCenter.y;
          }
          touchCenter = { x: pair.x, y: pair.y };
          touchDistance = pair.distance;
          applyMapView();
        } else if (event.touches.length === 1 && touchCenter && view.scale > 1.001) {
          const next = { x: event.touches[0].clientX, y: event.touches[0].clientY };
          view.x += next.x - touchCenter.x;
          view.y += next.y - touchCenter.y;
          touchCenter = next;
          applyMapView();
        }
        event.preventDefault();
      }, { passive: false });
      const endMapTouch = (event) => {
        const pair = touchPair(event.touches);
        touchCenter = pair
          ? { x: pair.x, y: pair.y }
          : event.touches[0] ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
        touchDistance = pair?.distance || 0;
      };
      frame.addEventListener('touchend', endMapTouch, { passive: false });
      frame.addEventListener('touchcancel', endMapTouch, { passive: false });
      zoomOut.addEventListener('click', () => zoomMap(view.scale / 1.6));
      zoomIn.addEventListener('click', () => zoomMap(view.scale * 1.6));
      applyMapView();
      body.appendChild(frame);
      add(inCave
        ? '<p style="margin:10px 0 0;font-size:13px;color:#aab">The Darksycle Den, under the bluff in Southford. Walk back down the tunnel to return to the vale. Green pulse: you.</p>'
        : inRift
          ? '<p style="margin:10px 0 0;font-size:13px;color:#aab">A waygate tear. Clear the waves, open the chest in the middle, then walk south to leave. Green pulse: you.</p>'
          : '<p class="playmap-hint" style="margin:10px 0 0;font-size:13px;color:#aab">Wheel or pinch to zoom; drag to move. Green pulse: you. Gold names are towns and cities. Crossed swords: Hunter Guild. Violet arch: the great Monster Gate. Red pulse: a monster gate. Blue swirl: a teleportation portal. Anvil: a smithy. L hides names.</p>');
    } else if (name === 'quest') {
      title.textContent = '';
      this.cleanup = mountJournal(body, game);
    } else if (name === 'bag') {
      title.textContent = options.assignSlot == null ? 'Inventory' : `Choose Item · Hotbar ${options.assignSlot + 1}`;
      this.cleanup = mountBag(body, game, {
        assignSlot: options.assignSlot,
        onAssign: (item, sourceSlot) => {
          if (!game.assignHotbarItem(options.assignSlot, item, sourceSlot)) return;
          this.closePanel();
          this.toast(`${item.name} assigned to hotbar slot ${options.assignSlot + 1}.`);
        },
      });
    } else if (name === 'exchange') {
      title.textContent = 'Gilantre Exchange';
      this.cleanup = mountExchange(body, game);
    } else if (name === 'storage') {
      title.textContent = 'Storage Crate';
      this.cleanup = mountStorage(body, game);
    } else if (name === 'trade') {
      title.textContent = `Trading With: ${game.tradeState?.partner?.name || ''}`;
      this.cleanup = mountTrade(body, game);
    } else if (name === 'inspect') {
      title.textContent = options.inspect?.name ? `${options.inspect.name}` : 'Inspect';
      this.cleanup = mountInspect(body, game, options.inspect);
    } else if (name === 'gear') {
      title.textContent = 'Character';
      this.cleanup = mountGear(body, game);
    } else if (name === 'tome') {
      title.textContent = 'Teleportation Tome';
      this.cleanup = mountTeleport(body, game);
    } else if (name === 'portals') {
      title.textContent = 'Teleportation Portal';
      this.cleanup = mountPortalList(body, game, game.portalHere);
    } else if (name === 'spellbook') {
      title.textContent = 'Skill & Spell Book';
      this.cleanup = mountSpellbook(body, game);
    } else if (name === 'world') {
      title.textContent = 'World Creator';
      this.cleanup = mountWorldMap(body, game);
    } else if (name === 'friends') {
      title.textContent = 'Friends';
      this.cleanup = mountFriends(body, game);
    } else if (name === 'stats') {
      title.textContent = 'Hunter Stats';
      this.cleanup = mountStats(body, game, game.statsFocus);
      game.statsFocus = null;
    } else if (name === 'market') {
      title.textContent = (game.marketName || "Dalla") + " — Item Merchant";
      this.cleanup = mountMarket(body, game);
    } else if (name === 'catalog') {
      title.textContent = 'Hunter Catalog';
      this.cleanup = game.catalog.mount(body);
    } else if (name === 'forge') {
      title.textContent = 'The Forge';
      this.cleanup = mountForge(body, game);
    } else if (name === 'smithy') {
      title.textContent = 'The Smithy';
      this.cleanup = mountSmithy(body, game);
    } else if (name === 'carve') {
      title.textContent = 'Carving Knife';
      this.cleanup = mountCarve(body, game);
    } else if (name === 'fletching') {
      title.textContent = 'Fletching';
      this.cleanup = mountFletching(body, game);
    } else if (name === 'cooking') {
      title.textContent = 'Cooking';
      this.cleanup = mountCooking(body, game);
    } else if (name === 'enchanting') {
      title.textContent = 'Enchanting';
      this.cleanup = mountEnchanting(body, game);
    } else if (name === 'enchantTrainer') {
      title.textContent = 'Enchanting Trainer';
      this.cleanup = mountEnchantTrainer(body, game, options.trainer || game.trainerOpen || {});
    } else if (name === 'weaving') {
      title.textContent = 'Weaving';
      this.cleanup = mountWeaving(body, game);
    } else if (name === 'weaveTrainer') {
      title.textContent = 'Weaving Trainer';
      this.cleanup = mountWeaveTrainer(body, game, options.trainer || game.trainerOpen || {});
    } else if (name === 'leatherworking') {
      title.textContent = 'Leatherworking';
      this.cleanup = mountLeatherworking(body, game);
    } else if (name === 'leatherTrainer') {
      title.textContent = 'Leatherman Trainer';
      this.cleanup = mountLeatherTrainer(body, game, options.trainer || game.trainerOpen || {});
    } else if (name === 'trainer') {
      const t = options.trainer || game.trainerOpen || {};
      title.textContent = t.stable ? 'Trainer & Stable' : 'Class Trainer';
      this.cleanup = mountTrainer(body, game, t);
    } else if (name === 'ridingStable') {
      const st = options.stable || game.stableMaster || {};
      title.textContent = 'Riding Stable';
      this.cleanup = mountRidingStable(body, game, st);
    } else if (name === 'tackleShop') {
      title.textContent = 'Fishing Supplies';
      this.cleanup = mountTackleShop(body, game, options);
    } else if (name === 'tavern') {
      title.textContent = 'Hunters for Hire';
      this.cleanup = mountTavern(body, game, options);
    } else if (name === 'pvp') {
      title.textContent = 'PvP · Arena Standing';
      this.cleanup = mountPvp(body, game);
    } else if (name === 'pet') {
      title.textContent = game.progress?.classId === 'mage' ? 'Elemental' : 'Pet';
      this.cleanup = mountPet(body, game);
    } else if (name === 'skills') {
      title.textContent = 'Talent Tree';
      this.cleanup = mountSkillTree(body, game);
    } else if (name === 'alchemy') {
      title.textContent = "Lira's Alchemy";
      const paint = () => {
        body.innerHTML = '';
        const shop = document.createElement('div');
        shop.className = 'alc-shop';
        body.appendChild(shop);
        const intro = document.createElement('p');
        intro.className = 'alc-intro';
        intro.innerHTML = '<b>Lira the Alchemist</b>Healing draughts for the cuts, spirit philters for the bolt. Gold on the counter.';
        shop.appendChild(intro);
        const gold = document.createElement('p');
        gold.className = 'alc-gold';
        gold.textContent = `Your gold: ${game.gold}`;
        shop.appendChild(gold);
        // The hotbar potions first, then the larger health potions that live in the bag.
        const hot = game.baseItems.filter((it) => POTION_SHOP[it.id] && !POTION_SHOP[it.id].good);
        const wares = [
          ...hot.filter((it) => it.id === 'potion'),
          ...Object.keys(POTION_SHOP).filter((id) => POTION_SHOP[id].good).map((id) => ({ id, icon: id, name: GOODS[id].name, desc: GOODS[id].desc, count: game.progress.good(id) })),
          ...hot.filter((it) => it.id !== 'potion'),
        ];
        for (const it of wares) {
          const offer = POTION_SHOP[it.id];
          if (!offer) continue;
          const row = document.createElement('div');
          row.className = 'alc-row';
          const cv = document.createElement('canvas');
          placeIcon(cv, it.icon);
          row.appendChild(cv);
          const info = document.createElement('div');
          info.className = 'alc-info';
          const have = it.count | 0;
          const full = have >= offer.max;
          info.innerHTML = `<b>${it.name}</b><span>${it.desc}</span><small>Carried ${have}/${offer.max}</small>`;
          row.appendChild(info);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'alc-buy';
          b.textContent = full ? 'Full' : `Buy  ${offer.price}g`;
          b.disabled = full || game.gold < offer.price;
          b.onclick = () => {
            if (game.buyPotion(it.id)) paint();
          };
          row.appendChild(b);
          shop.appendChild(row);
        }
      };
      paint();
    } else if (name === 'waygate') {
      title.textContent = 'Waygate';
      const saved = (localStorage.getItem('mg-name') || 'Hunter').replace(/[<>"&]/g, '').slice(0, 16);
      add(`<p id="wg-status" style="color:#cfe"></p>
        <div id="wg-rift">
          <button id="wg-rift-enter" class="wg-btn" type="button">Enter a rift</button>
          <p id="wg-rift-note" style="color:#99a;font-size:13px">A short instanced hunt. Waves scale with the party.</p>
        </div>
        <div id="wg-lobby">
          <label class="wg-label">Your name</label>
          <input id="wg-name" class="wg-input" maxlength="16" value="${saved.replace(/"/g, '')}" />
          <button id="wg-host" class="wg-btn" type="button">Host a world</button>
          <label class="wg-label">Friend's code</label>
          <div class="wg-row">
            <input id="wg-join-code" class="wg-input" maxlength="4" placeholder="CODE" />
            <button id="wg-join" class="wg-btn" type="button">Join</button>
          </div>
          <p style="color:#99a;font-size:13px">The host's browser runs the world. Up to 6 hunters. Share the code with friends at their own waygate. Sign in with an account to host or join.</p>
        </div>
        <div id="wg-session" class="hidden">
          <div class="wg-label">World code</div>
          <b id="wg-code" class="wg-code"></b>
          <div class="wg-row">
            <button id="wg-copy" class="wg-btn" type="button">Copy code</button>
            <button id="wg-leave" class="wg-btn" type="button">Close waygate</button>
          </div>
          <div class="wg-label" id="wg-count"></div>
          <ul id="wg-players"></ul>
        </div>`);
      const nameInput = document.getElementById('wg-name');
      nameInput?.addEventListener('change', () => localStorage.setItem('mg-name', nameInput.value.slice(0, 16)));
      document.getElementById('wg-rift-enter').onclick = () => game.enterRiftFromGate();
      document.getElementById('wg-host').onclick = () => game.net.host(document.getElementById('wg-name').value);
      document.getElementById('wg-join').onclick = () => game.net.join(document.getElementById('wg-name').value, document.getElementById('wg-join-code').value);
      document.getElementById('wg-copy').onclick = () => {
        const code = game.net.code;
        if (!code) return;
        navigator.clipboard?.writeText(code).then(
          () => game.hud.toast('Code copied', 1200),
          () => game.hud.toast(code, 2000)
        );
      };
      document.getElementById('wg-leave').onclick = () => game.net.leave();
      game.refreshWaygate();
    } else if (name === 'support') {
      title.textContent = SUPPORT_COPY.title;
      this.el.panel.querySelector('.panel-card')?.classList.add('wide');
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'set-jump set-back';
      back.innerHTML = '<b>← Game Menu</b>';
      back.onclick = () => this.openPanel('settings', game);
      body.appendChild(back);
      const holder = document.createElement('div');
      body.appendChild(holder);
      import('../support/panel.js')
        .then(({ mountSupportPanel }) => mountSupportPanel(holder, game))
        .catch(() => { holder.textContent = SUPPORT_COPY.unavailable; });
    } else if (name === 'referral') {
      title.textContent = 'Refer & Earn';
      this.el.panel.querySelector('.panel-card')?.classList.add('wide');
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'set-jump set-back';
      back.innerHTML = '<b>← Game Menu</b>';
      back.onclick = () => this.openPanel('settings', game);
      body.appendChild(back);
      const holder = document.createElement('div');
      body.appendChild(holder);
      import('../referral/page.js')
        .then(({ mountReferralPage }) => mountReferralPage(holder, game))
        .catch(() => { holder.textContent = 'The referral page could not be loaded. Check your connection and try again.'; });
    } else if (name === 'settings') {
      // The Game Menu: a short list. Every setting lives in Options.
      title.textContent = 'Game Menu';
      renderGameMenu(this, game, body);
    } else if (name === 'options') {
      title.textContent = 'Options';
      renderOptions(this, game, body, options);
    }
    this.el.panel.classList.remove('hidden');
    this.syncWindows();
  }
  /** Lock or unlock the skill bubbles (Options → Interface). */
  setSkillHotbarLocked(game, locked) {
    this.hotbarLocked = !!locked;
    writeHotbarLocked(this.hotbarLocked);
    this.updateSkillbar(game);
    this.toast(this.hotbarLocked ? 'Skill hot buttons locked.' : 'Skill hot buttons unlocked.', 1400);
  }

  /** Lock or unlock the item hotbar (Options → Interface). */
  setItemHotbarLocked(locked) {
    this.itemHotbarLocked = !!locked;
    writeItemHotbarLocked(this.itemHotbarLocked);
    this.slots.forEach(({ b }) => b.classList.toggle('hotbar-locked', this.itemHotbarLocked));
    this.toast(this.itemHotbarLocked ? 'Item hotbar locked.' : 'Item hotbar unlocked.', 1400);
  }

  /** Show each menu button's current key (from Options → Keybindings). */
  paintKeyLabels(game) {
    const binds = game?.input?.binds;
    if (!binds || typeof document === 'undefined') return;
    document.querySelectorAll('#menu-col .mbtn[data-panel], #menu-col .mbtn[data-action="mount"]').forEach((btn) => {
      const code = binds.keysFor(btn.dataset.panel ? 'panel:' + btn.dataset.panel : 'mount')[0];
      let kbd = btn.querySelector('kbd');
      if (!code) {
        kbd?.remove();
        return;
      }
      if (!kbd) {
        kbd = document.createElement('kbd');
        btn.appendChild(kbd);
      }
      kbd.textContent = keyLabel(code);
    });
  }

  runCleanup() {
    const fn = this.cleanup;
    this.cleanup = null;
    if (fn) fn();
  }
  closePanel() {
    this.runCleanup();
    this.panelId = null;
    this.journalRefresh = null;
    this.el.panel.querySelector('.panel-card')?.classList.remove('adventures', 'wide', 'game-menu', 'options-card');
    this.el.panel.classList.remove('map-open', 'labels-off');
    this.el.panel.classList.add('hidden');
    this.syncWindows();
  }
  get panelOpen() {
    return !this.el.panel.classList.contains('hidden');
  }

  setMapLabels(on) {
    this.mapLabels = !!on;
    this.el.panel?.classList.toggle('labels-off', this.panelId === 'map' && !this.mapLabels);
    this.el.panel?.querySelector('.playmap')?.classList.toggle('labels-off', !this.mapLabels);
    document.body.classList.toggle('map-labels-off', !this.mapLabels);
  }

  openSkillPicker(game, slot) {
    if (this.hotbarLocked || this.panelOpen || this.dialogOpen || this.skillPicker || !game?.progress) return false;
    const skills = availableHotbarSkills(game.progress);
    const overlay = document.createElement('div');
    overlay.className = 'skill-hotbar-picker';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', `Choose skill for button ${slot + 1}`);
    const card = document.createElement('div');
    card.className = 'skill-hotbar-picker-card';
    const heading = document.createElement('div');
    heading.className = 'skill-hotbar-picker-heading';
    const title = document.createElement('b');
    title.textContent = `Assign skill · Button ${slot + 1}`;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'skill-hotbar-picker-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Close skill picker');
    close.addEventListener('click', () => this.closeSkillPicker());
    heading.append(title, close);
    const hint = document.createElement('p');
    hint.textContent = skills.length ? 'Choose an unlocked active or special skill.' : 'Learn a skill from your class trainer in Gilantre or Falenstine first.';
    const list = document.createElement('div');
    list.className = 'skill-hotbar-picker-list';
    const addChoice = (skill) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'skill-hotbar-choice';
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      paintSkillIcon(canvas, skill.color, skill);
      const copy = document.createElement('span');
      const name = document.createElement('b');
      name.textContent = skill.name;
      const detail = document.createElement('small');
      detail.textContent = `${skill.pathName} · ${skill.kind === 'special' ? 'Special' : 'Active'} · ${skill.res}`;
      copy.append(name, detail);
      button.append(canvas, copy);
      button.addEventListener('click', () => {
        if (game.equipSkill(slot, skill.id)) {
          this.closeSkillPicker();
          this.toast(`${skill.name} assigned to button ${slot + 1}.`, 1400);
        }
      });
      list.appendChild(button);
    };
    for (const skill of skills) addChoice(skill);
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'skill-hotbar-clear';
    clear.textContent = 'Clear this button';
    clear.addEventListener('click', () => {
      game.equipSkill(slot, null);
      this.closeSkillPicker();
    });
    card.append(heading, hint, list, clear);
    overlay.appendChild(card);
    overlay.addEventListener('pointerdown', (event) => {
      if (event.target === overlay) this.closeSkillPicker();
    });
    this.skillPicker = overlay;
    document.body.appendChild(overlay);
    close.focus();
    this.syncWindows();
    return true;
  }

  closeSkillPicker() {
    this.skillPicker?.remove();
    this.skillPicker = null;
    this.syncWindows();
  }

  updateSkillbar(game) {
    if (!game?.progress || !game.player) return;
    const eq = game.progress.equipped();
    const locked = this.hotbarLocked;
    const keys = SKILL_SLOTS.map(({ key }) => key);
    const classId = game.progress.classId;
    const fallback = SKILL_SLOTS.map((_, i) => slotLabel(i, classId));
    const rightIds = SKILL_SLOTS.map(({ action }) => 'tb-' + action);
    const casts = [...document.querySelectorAll('#cast-buttons .cast')];
    // Keep handlers bound once, but refresh their references when the game/HUD is recreated.
    if (this.pickerContext?.game !== game) this.pickerContext = { hud: this, game };
    const context = this.pickerContext;
    for (const el of casts) el._skillPickerContext = context;
    const touches = rightIds.map((id) => document.getElementById(id));
    for (const el of touches) if (el) el._skillPickerContext = context;
    if (!document.body.dataset.skillsWired) {
      document.body.dataset.skillsWired = '1';
      const armLongPress = (el, i) => {
        let holdTimer = 0;
        let held = false;
        let pointerId = null;
        let startX = 0;
        let startY = 0;
        const cancel = (event) => {
          if (pointerId != null && event?.pointerId != null && event.pointerId !== pointerId) return;
          if (holdTimer) clearTimeout(holdTimer);
          holdTimer = 0;
          el.classList.remove('hold-arming');
          if (pointerId != null && el.hasPointerCapture?.(pointerId)) {
            try { el.releasePointerCapture(pointerId); } catch { /* pointer already ended */ }
          }
          pointerId = null;
        };
        el.addEventListener('pointerdown', (event) => {
          if (event.button !== undefined && event.button !== 0) return;
          if (pointerId != null) return;
          held = false;
          delete el.dataset.skillPickerConsumed;
          const context = el._skillPickerContext;
          if (!context || context.hud.hotbarLocked) return;
          pointerId = event.pointerId;
          startX = event.clientX;
          startY = event.clientY;
          try { el.setPointerCapture(pointerId); } catch { /* capture is optional */ }
          el.classList.add('hold-arming');
          el.style.setProperty('--hold-ms', `${HOTBAR_HOLD_MS}ms`);
          holdTimer = setTimeout(() => {
            holdTimer = 0;
            el.classList.remove('hold-arming');
            const current = el._skillPickerContext;
            if (current?.game !== context.game || current?.hud !== context.hud || !el.isConnected) return;
            held = current.hud.openSkillPicker(current.game, i);
            if (held) el.dataset.skillPickerConsumed = '1';
          }, HOTBAR_HOLD_MS);
        });
        el.addEventListener('pointermove', (event) => {
          if (holdTimer && pointerId === event.pointerId
            && Math.hypot(event.clientX - startX, event.clientY - startY) > 18) cancel(event);
        });
        el.addEventListener('pointerup', cancel);
        el.addEventListener('pointercancel', cancel);
        el.addEventListener('lostpointercapture', cancel);
        el.addEventListener('contextmenu', (event) => {
          if (held || holdTimer) event.preventDefault();
        });
        el.addEventListener('click', (event) => {
          if (el.dataset.skillPickerConsumed === '1' && event.detail !== 0) {
            delete el.dataset.skillPickerConsumed;
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        }, true);
      };
      const accept = (el, i) => {
        el.addEventListener('dragover', (e) => e.preventDefault());
        el.addEventListener('drop', (e) => {
          e.preventDefault();
          const context = el._skillPickerContext;
          if (!context) return;
          const { game: currentGame } = context;
          const id = (e.dataTransfer.getData('text/plain') || '').replace(/^skill:/, '');
          if (SKILLS[id]) currentGame.equipSkill(i, id);
          if (currentGame.hud.panelId === 'spellbook' || currentGame.hud.panelId === 'skills') currentGame.hud.openPanel(currentGame.hud.panelId, currentGame);
        });
      };
      casts.forEach((b, i) => {
        b.addEventListener('click', () => {
          const context = b._skillPickerContext;
          if (context && !context.hud.skillPicker) context.game.castSlot(i);
        });
        armLongPress(b, i);
        accept(b, i);
      });
      rightIds.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el) { armLongPress(el, i); accept(el, i); }
      });
    }
    const paintCanvas = (canvas, skill, i) => {
      if (!canvas) return;
      const fb = skill ? '' : slotFallback(i, classId) ? (i === 0 ? 'bolt' : i === 2 ? 'fury' : '') : '';
      const id = eq[i] || (fb ? `fallback:${fb}` : '');
      if (canvas.dataset.sid === id) return;
      canvas.dataset.sid = id;
      if (skill) paintSkillIcon(canvas, skill.color, skill);
      else placeIcon(canvas, fb);
    };
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      const skill = eq[i] && SKILLS[eq[i]];
      const cd = skill ? game.player.cds[skill.id] || 0 : 0;
      const max = skill?.cd || 1;
      const frac = cd > 0 ? Math.min(1, cd / max) : 0;
      const title = skill ? `${skill.name} (${keys[i]})` : `${fallback[i]} (${keys[i]})`;
      // On even footing a skill above the match's level stays out of it (coliseum.css).
      const over = !!skill && !!game.mmo?.coliseum?.overCap(skill.id);
      const cast = casts[i];
      const touch = touches[i];
      // A cooldown ring still moves every frame. Labels and icons belong to the slot, not its clock.
      const old = (this.skillPaint ||= [])[i];
      const changed = !old || old.cast !== cast || old.touch !== touch || old.id !== eq[i] ||
        old.classId !== classId || old.locked !== locked || old.over !== over;
      if (changed) {
        this.skillPaint[i] = { cast, touch, id: eq[i], classId, locked, over };
        if (cast) {
          cast.classList.toggle('skill-locked', locked);
          paintCanvas(cast.querySelector('canvas'), skill, i);
          cast.classList.toggle('on', !!skill);
          cast.classList.toggle('over-cap', over);
          cast.style.borderColor = skill ? skill.color : '';
          cast.title = title;
          const small = cast.querySelector('small');
          if (small) small.textContent = keys[i];
        }
        if (touch) {
          touch.classList.toggle('skill-locked', locked);
          let cv = touch.querySelector('canvas');
          if (!cv) {
            cv = document.createElement('canvas');
            cv.className = 'skico';
            touch.appendChild(cv);
          }
          paintCanvas(cv, skill, i);
          touch.classList.toggle('has-skill', !!skill);
          touch.classList.toggle('over-cap', over);
          touch.style.borderColor = skill ? skill.color : '';
          touch.title = title;
          touch.setAttribute('aria-label', skill ? skill.name : 'Skill ' + (i + 1) + ': ' + fallback[i]);
        }
      }
      const left = cd > 0 ? Math.ceil(cd) : '';
      if (!changed && old.frac === frac && old.left === left) continue;
      for (const el of [cast, touch]) {
        if (!el) continue;
        if (changed || (old.frac > 0) !== (frac > 0)) el.classList.toggle('cd', frac > 0);
        if (changed || old.frac !== frac) el.style.setProperty('--cd', String(frac));
        if (changed || old.left !== left) el.dataset.left = left;
      }
      this.skillPaint[i].frac = frac;
      this.skillPaint[i].left = left;
    }
  }
}

export { TOWN, stackNameplates };

/** Close inventory, bank, shop, and every other #panel overlay. */
export function bindPanelClose(btn, onClose) {
  if (!btn || btn.dataset.closeBound === '1' || typeof onClose !== 'function') return btn;
  btn.dataset.closeBound = '1';
  const go = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    onClose(e);
  };
  btn.addEventListener('pointerup', go);
  btn.addEventListener('click', go);
  btn.addEventListener('touchend', go, { passive: false });
  return btn;
}


function mountMarket(body, game) {
  const pr = game.progress;
  let query = '';
  let category = 'all';
  const paint = () => {
    const scroll = body.scrollTop;
    body.innerHTML = '';
    // Its own wrapper, so the phone layout (style.css .merchant-shop) reaches only this window.
    const shop = document.createElement('div');
    shop.className = 'merchant-shop';
    body.appendChild(shop);
    const gold = document.createElement('p');
    gold.className = 'alc-gold';
    gold.textContent = 'Your gold: ' + game.gold;
    // Dalla offers the same starter draught as Lira for A Hunter's Kit.
    if (game.marketName === 'Dalla') {
      const { price, max } = POTION_SHOP.potion;
      const potion = game.baseItems.find((it) => it.id === 'potion');
      const buy = document.createElement('button');
      buy.type = 'button';
      buy.className = 'alc-buy';
      buy.textContent = `Buy potion · ${price}g`;
      buy.disabled = !potion || potion.count >= max || game.gold < price;
      buy.onclick = () => { if (game.buyPotion('potion')) paint(); };
      gold.append(' ', buy);
    }
    shop.appendChild(gold);
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'mg-input';
    search.placeholder = 'Find items to sell';
    search.value = query;
    search.setAttribute('aria-label', 'Search merchant inventory');
    const toolbar = document.createElement('div');
    toolbar.className = 'merchant-toolbar';
    const filter = document.createElement('select');
    filter.className = 'mg-input';
    filter.setAttribute('aria-label','Item category');
    for (const [id,name] of [['all','All'],['good','Goods'],['material','Parts'],['weapon','Weapons'],['armor','Armor']]) {
      const o = document.createElement('option'); o.value=id; o.textContent=name; filter.appendChild(o);
    }
    filter.value=category;
    toolbar.append(search,filter);
    shop.appendChild(toolbar);
    const list = document.createElement('div');
    list.className = 'merchant-list';
    shop.appendChild(list);
    const draw = () => {
      list.innerHTML = '';
      const offers = [
        ...Object.values(GOODS).filter(g => !isUnsellableGood(g) && g.price > 0).map(g => ({...g, n:pr.good(g.id), kind:'good', sell:n=>game.sellGood(g.id,n)})),
        ...Object.entries(MATERIALS).map(([id,g]) => ({...g,id,n:pr.count(id),price:5,kind:'material',sell:n=>game.sellPart(id,n)})),
        ...GEAR.filter(g=>g.id !== 'knife' && g.slot !== 'mount' && !g.id.startsWith('__') && !pr.data.debugGranted?.items?.includes(g.id) && pr.data.debugGranted?.weapon !== g.id && pr.crafted(g.id) && !pr.storedGear(g.id) && !pr.worn(g.id)).map(g=>({...g,n:1,price:gearSalePrice(g),kind:g.type,sell:()=>game.sellGear(g.id)})),
      ].filter(g=>g.n>0 && (category==='all'||category===g.kind) && g.name.toLowerCase().includes(query.toLowerCase()));
      for (const g of offers) {
        const row = document.createElement('div');
        row.className = 'merchant-row' + (g.n > 1 ? '' : ' single');
        row.appendChild(renderThumb({kind:g.kind,id:g.id},40));
        const info = document.createElement('div');
        info.className = 'alc-info';
        const what = document.createElement('b');
        what.textContent = g.name;
        const held = document.createElement('span');
        held.textContent = g.n + ' carried · ' + g.price + 'g each';
        info.append(what, held);
        const qty = document.createElement('input');
        qty.type='number'; qty.className='mg-input'; qty.min='1'; qty.max=String(g.n); qty.value='1'; qty.step='1';
        qty.setAttribute('aria-label','Quantity of '+g.name);
        qty.style.width='5em';
        const all = document.createElement('button');
        all.type='button'; all.className='mg-btn quiet'; all.textContent='Max';
        const sell = document.createElement('button');
        sell.type='button'; sell.className='alc-buy';
        const amount=()=>Math.max(1,Math.min(g.n,Math.floor(Number(qty.value)||1)));
        const label=()=>{sell.textContent='Sell for '+amount()*g.price+'g';};
        qty.oninput=label;
        all.onclick=()=>{qty.value=String(g.n);label();};
        sell.onclick=()=>{if(g.sell(amount())) paint();};
        label();
        row.append(info);
        if(g.n>1) row.append(qty,all);
        else { const spacer=document.createElement('span'); spacer.className='merchant-spacer'; row.append(spacer); }
        row.append(sell);
        list.appendChild(row);
      }
      if(!offers.length) list.textContent='No matching sellable items.';
      flushThumbs(240);
    };
    search.oninput=()=>{query=search.value;draw();};
    filter.onchange=()=>{category=filter.value;draw();};
    draw();
    body.scrollTop=scroll;
  };
  paint();
  return () => {};
}

import { METALS, hatchetPower, pickaxePower } from '../data/metals.js';
import * as THREE from 'three';
import { lamp } from '../engine/lamps.js';
import { FISH, GOODS, LEVEL_SKILLS, ROCKS, TREES, TREE_RARES, burnChance, burnXp, burntGoodId, chopChance, cookLevel, chopSwingTime, cookTime, fishChance, fishTickTime, isFishGood, lightChance, lightTime, mineChance, mineSwingTime, oreStrikeSucceeds, pickFish, treeByLog } from '../data/gathering.js';
import { NEED_SHEARS, SHEEP, fleeceId, shearChance, shearSwingTime } from '../data/weaving.js';
import { shearStand } from '../world/gatherSite.js';
import { animateCampfire, campfireFlame } from '../world/campfireFx.js';
import { buildHunterFire, goodsMesh, poseFishingCatch } from '../world/gatherModels.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { WATER_Y, ZONE } from '../world/terrain.js';
import { INVENTORY_FULL } from './stacks.js';
import { noteLoot } from '../ui/lootFeed.js';
import { splitTraining } from '../data/combatStats.js';
import { boostedXp } from '../data/statOverrides.js';
import { voiceAt } from '../net/hunterSound.js';
import { clockEvents, sparkDice } from '../engine/sparkDice.js';
import { worldSeconds } from '../world/worldClock.js';
import { FishingLine, LIGHT_AT, lineFits, NET_DIP_AT, NET_LIFT_AT, NIBBLE_AT, SNIP_AT, STRIKE_AT, gatherSound, gotFx, levelUpFx, lineShape, nodeByServerId, playGatherFx, rodTip, strokeEvents } from './gatherFx.js';
import { CATCH_TIME, SERVE_TIME, cooksByHand, landsByHand } from './catchHaul.js';
import { SPOT_CLICK_RANGE, SPOT_INFO_RANGE, fishingStatus, nextCast, spotInfo, spotLine, spotUnderRay, staysOnSpot } from './fishFeel.js';
import { chopStand } from './chopStand.js';
import { shapeUnderRay } from './tapTargets.js';

/** The best smithed tool of a kind ('pickaxe' or 'hatchet') the hunter carries: owned and not left in storage. */
function bestTool(pr, kind, power) {
  if (!pr?.crafted) return null;
  for (let i = METALS.length - 1; i >= 0; i--) {
    const m = METALS[i];
    const id = `${m.id}${kind}`;
    if (pr.crafted(id) && !pr.storedGear?.(id)) return { metal: m, id, held: id, power: power(m) };
  }
  return null;
}

/** The best pickaxe the hunter carries, or null: mining needs one (Bram in Oakhollow gives the first). */
export function bestPickaxe(pr) {
  return bestTool(pr, 'pickaxe', pickaxePower);
}

/** The best hatchet the hunter carries, or null: woodcutting needs one (Bram in Oakhollow gives the first). */
export function bestHatchet(pr) {
  return bestTool(pr, 'hatchet', hatchetPower);
}

export const NEED_PICKAXE = 'You need a pickaxe to mine. Bram the blacksmith in Oakhollow will give you your first one.';
export const NEED_HATCHET = 'You need a hatchet to chop trees. Bram the blacksmith in Oakhollow will give you your first one.';

const TOOL_HELD = { mine: 'pick', net: 'fishnet', rod: 'fishrod', chop: 'axe', light: 'tinder', shear: 'shears' };

/** How high over its foot each thing's text floats. */
const LABEL_Y = { mine: 1.5, chop: 2.4, shear: 1.7 };
/** The upright shape that takes a click for each: h tall, r to either side. */
const CLICK_SHAPE = { mine: { h: 1, r: 1.05 }, chop: { h: 3.4, r: 1.1 }, shear: { h: 0.9, r: 0.85 } };
const SPENT = { mine: 'Mined out · back soon', chop: 'Cut down · growing back', shear: 'Shorn · wool growing back' };
const WORK = { mine: (n) => `mine ${n.type}`, chop: () => 'chop', shear: () => 'shear' };

function workLine(kind, node, reach) {
  if (!node.ready) return SPENT[kind];
  return reach ? `F · ${WORK[kind](node)}` : 'Walk closer';
}

/** A net or pot is held up here for the catch, and a haul waits this long (seconds) for World 1's answer. */
const NET_HOLD_AT = 0.86;
const REPLY_HOLD = 3;
/** How far from the middle of a campfire its cook stands. */
const COOK_STAND = 1;
/** From farther than this the hands do not reach the rotisserie over it: something stood in the way. */
const COOK_REACH = 1.7;

const rand = (a, b) => a + Math.random() * (b - a);
const fmtXp = (n) => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1));

/** Count a fresh harvest once, whether kept in the bag or dropped at the hunter's feet. */
export function creditGather(game, id, amount) {
  if (!(amount > 0)) return;
  game.applyJournal?.(game.journal?.onGather(id, amount));
  if (game.bounties?.onGather(id, amount) && game.hud?.panelId === 'quest') game.hud.journalRefresh?.();
}

/** Levels, XP drops and the mining and fishing routines. */
export class Gathering {
  constructor(game) {
    this.game = game;
    this.session = null;
    this.near = null;
    /** What the hunter clicked, { kind, node }: a fishing hole (which shows no text until then), a rock, a tree or a sheep. */
    this.picked = null;
    this.drops = {};
    this.flyers = [];
    this.fires = [];
    this.woodHinted = false;
    this.mat = withSkins(toonMaterial({ vertexColors: true }));
    this.models = {};

    // The fishing line and float: the same drawing every other screen makes of this hunter's line (gatherFx.js).
    this.fline = new FishingLine(game.scene);
    this.bobber = this.fline.bobber;
    this.line = this.fline.line;
    this.tip = new THREE.Vector3();
  }

  get active() {
    return !!this.session;
  }

  /* ------------------------------- training ------------------------------- */
  train(id, xp, now = false) {
    const game = this.game;
    if (!game.progress || !(xp > 0)) return;
    const hunterBefore = game.progress.hunterLevel;
    const up = game.progress.addXp(id, xp);
    const hunterAfter = game.progress.hunterLevel;
    const d = this.drops[id] || (this.drops[id] = { xp: 0, t: 0 });
    d.xp += boostedXp(xp);
    if (now) d.t = 9;
    if (up) this.levelUp(id, up);
    if (hunterAfter > hunterBefore) {
      game.hud.banner('Hunter level', `Level ${hunterAfter}`, 3000);
      game.hud.toast(`Your hunter is now level ${hunterAfter}.`, 3200);
      // Talent points come from Hunter levels (src/data/talents.js skillPointsEarned).
      if (game.progress.classId) game.hud.toast('Talent point earned. Press K.', 2600);
    }
    if (game.hud.panelId === 'stats') game.onStatsChange?.();
  }

  /** XP from attacking a monster, split evenly between the stats selected for training. */
  trainCombat(xp) {
    for (const [id, share] of splitTraining(xp, this.game.progress?.trainFocus)) this.train(id, share);
  }

  levelUp(id, level) {
    const g = this.game;
    const def = LEVEL_SKILLS[id];
    g.syncVitals();
    g.hud.banner('Level up', `${def.name} ${level}`, 2600);
    g.hud.toast(`Congratulations! Your ${def.name} level is now ${level}.`, 3200);
    g.audio.quest();
    // The burst is in the world, so every hunter nearby sees it as well (onGatherFx on their screens).
    levelUpFx(g, g.player.pos, def.color);
    g.mmo?.sendGatherFx?.('lvl', { id });
  }

  flushDrops(dt) {
    const g = this.game;
    let row = 0;
    for (const id of Object.keys(this.drops)) {
      const d = this.drops[id];
      d.t += dt;
      if (d.t < 1.3 || !g.started) continue;
      const def = LEVEL_SKILLS[id];
      if (d.xp >= 0.5) {
        const P = g.player.pos;
        const [sx, sy] = g.screenOf(P.x, P.y + 2.2 + row * 0.5, P.z);
        g.hud.floatText(sx, sy, `+${fmtXp(d.xp)} ${def.name} XP`, 'xp');
        row++;
      }
      delete this.drops[id];
    }
  }

  /* ------------------------------- targeting ------------------------------- */
  /** What F works from here: the thing the hunter clicked when it is in reach, else the closest. */
  findTarget() {
    const w = this.game.world;
    const P = this.game.player.pos;
    let best = null;
    let bd = 99;
    const consider = (kind, n) => {
      const d = this.reachOf(kind, n);
      if (d === null || d >= bd) return;
      bd = d;
      best = { kind, n };
    };
    if (this.picked) consider(this.picked.kind, this.picked.node);
    if (!best) {
      for (const n of w.rockNodes || []) consider('mine', n);
      for (const n of w.treeNodes || []) consider('chop', n);
      for (const n of w.sheepNodes || []) consider('shear', n);
      // Every other tree in the world: the hunter chops it from whichever side they walked up on.
      for (const n of w.worldTrees?.near(P.x, P.z, 5.5) || []) consider('chop', n);
      // A lit campfire: F opens the Cooking window beside it.
      for (const f of this.fires) consider('fire', f);
      for (const s of w.fishSpots || []) consider(s.kind, s);
    }
    return best && this.targetOf(best.kind, best.n);
  }

  /**
   * True when a person `d` metres off answers F before the work in reach does: they stand nearer than the fishing
   * hole, rock or tree. Aboard the charter every spot of deck beside Captain Mera is in reach of a hole, so without
   * this F could only fish there and nobody could sail home. Work under way, or a thing the hunter clicked, keeps F.
   */
  yieldsTo(d) {
    if (this.session) return false;
    const t = this.near || this.findTarget();
    if (!t) return true;
    const n = t.node || t.fire;
    if (this.picked && this.picked.node === n) return false;
    const P = this.game.player.pos;
    return d < (staysOnSpot(t.kind) ? Math.hypot(n.standX - P.x, n.standZ - P.z) : Math.hypot(n.x - P.x, n.z - P.z));
  }

  /** How far the hunter is from working this, or null when it is out of reach or not ready. */
  reachOf(kind, n) {
    const P = this.game.player.pos;
    if (staysOnSpot(kind)) return this.spotReach(n);
    const d = Math.hypot(n.x - P.x, n.z - P.z);
    if (kind === 'fire') return n.life >= 2 && d < 2.6 ? d : null;
    if (!n.ready) return null;
    if (kind === 'mine') return d < 3.1 ? d : null;
    if (kind === 'shear') return d < 3 && Math.abs(P.y - n.y) < 2 ? d : null;
    if (!this.isWorldTree(n)) return d < 3.3 ? d : null;
    const wd = d - n.reach + 1.4;
    return TREES[n.type] && wd < 3.3 ? wd : null;
  }

  isWorldTree(n) {
    return this.game.world.worldTrees?.byId?.get(n.id) === n;
  }

  /** The target as F and the labels use it: where its text floats, and a tree turned to the hunter's side. */
  targetOf(kind, n) {
    const P = this.game.player.pos;
    if (kind === 'fire') return { kind, fire: n, x: n.x, y: n.y + 1.6, z: n.z };
    if (kind === 'chop' && this.isWorldTree(n)) this.game.world.worldTrees.aim(n, P.x, P.z);
    return { kind, node: n, x: n.x, y: n.y + (LABEL_Y[kind] || 1.2), z: n.z };
  }

  /** How far the hunter is from fishing this hole, or null when it cannot be fished from here or is fished out. */
  spotReach(s) {
    const w = this.game.world;
    const P = this.game.player.pos;
    if (s.ready === false || !this.spotHere(s)) return null;
    if (s.site === 'lake') {
      const d = Math.hypot(s.x - P.x, s.z - P.z);
      return d < 5.2 && w.onDock(P.x, P.z, 0.5) ? d : null;
    }
    const d = Math.hypot(s.standX - P.x, s.standZ - P.z);
    return d < (s.reach || 3.2) && Math.abs(P.y - s.standY) <= 1.6 ? d : null;
  }

  /** Captain Mera's charter waters are only there while the hunter is aboard. */
  spotHere(s) {
    const w = this.game.world;
    return s.site !== 'charter' || w.den === w.fishingCharter;
  }

  /**
   * A click or tap on a fishing hole, a rock, a tree or a sheep makes it the one F works, and shows its text from
   * farther off than walking up does. Returns 'fish', 'node' or null.
   */
  clickTarget(ray, { fishOnly = false } = {}) {
    const g = this.game;
    const w = g.world;
    const P = g.player.pos;
    if (this.session || g.player.dead) return null;
    const hole = spotUnderRay((w.fishSpots || []).filter((f) => this.spotHere(f)), ray, P);
    if (hole) return this.pickNode(hole.kind, hole, 'fish');
    if (fishOnly) return null;
    const rows = [];
    const add = (kind, n) => {
      if (Math.hypot(n.x - P.x, n.z - P.z) <= SPOT_CLICK_RANGE) rows.push({ kind, node: n, x: n.x, y: n.y, z: n.z, ...CLICK_SHAPE[kind] });
    };
    for (const n of w.rockNodes || []) add('mine', n);
    for (const n of w.treeNodes || []) add('chop', n);
    for (const n of w.sheepNodes || []) add('shear', n);
    for (const n of w.worldTrees?.near(P.x, P.z, SPOT_CLICK_RANGE) || []) if (TREES[n.type]) add('chop', n);
    const row = shapeUnderRay(rows, ray);
    return row && this.pickNode(row.kind, row.node, 'node');
  }

  pickNode(kind, node, said) {
    if (this.picked?.node !== node) this.game.audio.select();
    this.picked = { kind, node };
    return said;
  }

  /** The clicked thing's text, until the hunter sets to work or walks off. */
  updatePicked() {
    const g = this.game;
    const t = this.picked;
    const P = g.player.pos;
    const d = t ? Math.hypot(P.x - t.node.x, P.z - t.node.z) : 0;
    if (t && (this.session || g.player.dead || d > SPOT_INFO_RANGE || !this.stillThere(t))) this.picked = null;
    // In reach, a rock, tree or sheep shows its walk-up text; a fishing hole has only this one.
    const told = !staysOnSpot(t?.kind) && this.near?.node === t?.node;
    if (!this.picked || told || !g.started || g.uiBlocking) {
      g.hud.removePlate('picked');
      return;
    }
    const at = this.targetOf(t.kind, t.node);
    const [sx, sy, vis] = g.screenOf(at.x, at.y, at.z, true);
    g.hud.plate('picked', staysOnSpot(t.kind) ? this.spotLabel(t.node) : this.label(at, false));
    g.hud.placePlate('picked', sx, sy, vis, { dist: d });
  }

  /** The guild master can take a point away, and land streams out, while its text is up. */
  stillThere({ kind, node }) {
    const w = this.game.world;
    if (staysOnSpot(kind)) return this.spotHere(node) && w.fishSpots.includes(node);
    if (kind === 'chop' && this.isWorldTree(node)) return true;
    return (w[{ mine: 'rockNodes', chop: 'treeNodes', shear: 'sheepNodes' }[kind]] || []).includes(node);
  }

  spotLabel(s) {
    const line = spotLine(s.catches, this.game.progress.level('fishing'), (id) => FISH[id], (fish) => this.canUseFishingTool(fish));
    return `${s.title}<small>${spotInfo(line, { ready: s.ready !== false, reach: this.spotReach(s) !== null })}</small>`;
  }

  /** The text over a target. `reach` is false for one the hunter clicked from too far off to work. */
  label(t, reach = true) {
    const pr = this.game.progress;
    if (t.kind === 'mine') {
      const r = ROCKS[t.node.type];
      const ok = pr.level('mining') >= r.level;
      if (!bestPickaxe(pr)) return `${r.name}<small>Needs a pickaxe</small>`;
      return `${r.name}<small>${ok ? workLine('mine', t.node, reach) : `Needs Mining Lv ${r.level}`}</small>`;
    }
    if (t.kind === 'chop') {
      const tree = TREES[t.node.type];
      const ok = pr.level('woodcutting') >= tree.level;
      if (!bestHatchet(pr)) return `${tree.name} tree<small>Needs a hatchet</small>`;
      return `${tree.name} tree<small>${ok ? workLine('chop', t.node, reach) : `Needs Woodcutting Lv ${tree.level}`}</small>`;
    }
    if (t.kind === 'shear') {
      const sheep = SHEEP[t.node.type];
      if (!this.hasShears()) return `${sheep.name}<small>Needs shears</small>`;
      return `${sheep.name}<small>${pr.level('weaving') >= sheep.level ? workLine('shear', t.node, reach) : `Needs Weaving Lv ${sheep.level}`}</small>`;
    }
    if (t.kind === 'fire') return 'Campfire<small>F · cook</small>';
    return this.spotLabel(t.node);
  }

  hasShears() {
    return this.game.journal?.hasTool?.('shears') === true;
  }

  spotLevel(node) {
    return Math.min(...node.catches.map((id) => FISH[id].level));
  }

  fishingTool(fish) {
    return fish.requiredTool || TOOL_HELD[fish.tool];
  }

  canUseFishingTool(fish) {
    const tool = this.fishingTool(fish);
    return this.game.journal?.hasTool(tool) === true;
  }

  usableFish(node, level) {
    return node.catches.filter((id) => FISH[id]?.level <= level && this.canUseFishingTool(FISH[id]));
  }

  /* -------------------------------- sessions -------------------------------- */
  begin(t) {
    const g = this.game;
    const p = g.player;
    if (!t || p.dead || this.session) return false;
    if (['roll', 'stagger', 'attack', 'use', 'dead'].includes(p.state)) return false;
    if (t.kind === 'fire') {
      g.openCooking?.();
      return true;
    }
    const pr = g.progress;
    let spec;
    if (t.kind === 'mine') {
      const rock = ROCKS[t.node.type];
      if (pr.level('mining') < rock.level) {
        g.hud.toast(`You need Mining level ${rock.level} to mine ${t.node.type}.`, 2000);
        return false;
      }
      if (!bestPickaxe(pr)) {
        g.hud.toast(NEED_PICKAXE, 2800);
        return false;
      }
      spec = { kind: 'mine', node: t.node, go: { x: t.node.standX, z: t.node.standZ }, face: Math.atan2(t.node.x - t.node.standX, t.node.z - t.node.standZ) };
    } else if (t.kind === 'chop') {
      const tree = TREES[t.node.type];
      if (pr.level('woodcutting') < tree.level) {
        g.hud.toast(`You need Woodcutting level ${tree.level} to chop ${tree.name.toLowerCase()}.`, 2200);
        return false;
      }
      if (!bestHatchet(pr)) {
        g.hud.toast(NEED_HATCHET, 2800);
        return false;
      }
      const at = new THREE.Vector3();
      const go = chopStand(t.node, (x, z) => {
        g.world.resolve(at.set(x, g.player.pos.y, z), 0.36);
        return Math.hypot(at.x - x, at.z - z) < 0.05 && g.world.canStep(x, z, g.player.pos.y);
      });
      spec = { kind: 'chop', node: t.node, tree, go, face: Math.atan2(t.node.x - go.x, t.node.z - go.z) };
    } else if (t.kind === 'shear') {
      const sheep = SHEEP[t.node.type];
      if (pr.level('weaving') < sheep.level) {
        g.hud.toast(`You need Weaving level ${sheep.level} to shear a ${sheep.name.toLowerCase()}.`, 2200);
        return false;
      }
      if (!this.hasShears()) {
        g.hud.toast(NEED_SHEARS, 3200);
        return false;
      }
      const go = shearStand(g.world, t.node, p.pos.x, p.pos.z);
      spec = { kind: 'shear', node: t.node, sheep, go, face: Math.atan2(t.node.x - go.x, t.node.z - go.z) };
    } else {
      const need = this.spotLevel(t.node);
      if (pr.level('fishing') < need) {
        const first = t.node.catches.map((id) => FISH[id]).sort((a, b) => a.level - b.level)[0];
        g.hud.toast(`You need Fishing level ${need} to catch ${first.name.toLowerCase()}.`, 2200);
        return false;
      }
      const s = t.node;
      const fish = pickFish(this.usableFish(s, pr.level('fishing')), pr.level('fishing'));
      if (!fish) {
        const available = s.catches.map((id) => FISH[id]).find((entry) => entry.level <= pr.level('fishing'));
        const want = available && this.fishingTool(available);
        g.hud.toast(want === 'fishnet'
          ? 'Ask Mira in Oak Hallow for your first small net.'
          : want === 'fishrod'
          ? 'You need a fishing pole. Pip in the Oakhollow square has a spare.'
          : `You need a ${available?.toolName || 'fishing tool'}. Marlo Finch sells one at Windward Haven, or follow the Tide Ledger.`, 2800);
        return false;
      }
      spec = { kind: t.kind, node: s, fish, go: { x: s.standX, z: s.standZ }, face: Math.atan2(s.x - s.standX, s.z - s.standZ) };
    }
    // A full bag still gathers: what it cannot take lands on the ground under the hunter (gatherRoom, server/ground.js).
    spec.tool = spec.kind === 'mine' ? (bestPickaxe(pr)?.held || TOOL_HELD.mine) : spec.kind === 'chop' ? (bestHatchet(pr)?.held || TOOL_HELD.chop) : spec.fish ? this.fishingTool(spec.fish) : TOOL_HELD[spec.kind];
    spec.ready = false;
    spec.u = 0;
    spec.prevU = 0;
    spec.phase = spec.kind === 'rod' ? 'cast' : 'work';
    spec.t = 0;
    spec.wait = 0;
    spec.struck = false;
    this.session = spec;
    p.setHeld(spec.tool);
    p.beginGather(spec.kind, spec.go.x, spec.go.z, spec.face);
    g.audio.select();
    return true;
  }

  cancel(silent = true) {
    const s = this.session;
    if (!s) {
      // Kneeling over a grave (Game.buryBones) and working at the anvil or forge (Game.runStationJob) are gather
      // poses without a gather session: moving, rolling or a hit stops them the same way.
      const pose = this.game.player?.gAnim?.name;
      if (pose === 'bury' || pose === 'smith' || pose === 'smelt') this.game.cancelPoseJob?.();
      return;
    }
    this.session = null;
    this.bobber.visible = false;
    this.line.visible = false;
    const g = this.game;
    const p = g.player;
    if (p.state === 'gather') p.endGather();
    p.gAnim = null;
    const it = g.items[g.sel];
    if (p.heldKind === s.tool) p.setHeld(it?.held || null);
    if (!silent) g.hud.toast('You stop.', 800);
  }

  update(dt) {
    const g = this.game;
    this.flushDrops(dt);
    this.updateFlyers(dt);
    this.updateFires(dt);
    const p = g.player;

    if (this.session) {
      const s = this.session;
      const bad = p.dead || p.state !== 'gather' || p.heldKind !== s.tool;
      if (bad) {
        this.cancel();
      } else {
        this.run(s, dt);
      }
    }

    if (!this.session && g.started && !g.uiBlocking) {
      this.near = this.findTarget();
    } else if (!this.session) this.near = null;

    if (this.near && !this.session && this.near.kind === 'chop' && !this.woodHinted) {
      this.woodHinted = true;
      g.hud.toast(bestHatchet(g.progress) ? 'Whispering Wood — press F to chop. Light the logs from your inventory.' : NEED_HATCHET, 3200);
    }

    this.updatePicked();
    // A fishing hole in reach can be fished, but shows its text only once clicked (updatePicked).
    if (this.near && !this.session && !staysOnSpot(this.near.kind)) {
      const t = this.near;
      const [sx, sy, vis] = g.screenOf(t.x, t.y, t.z, true);
      g.hud.plate('gather', this.label(t));
      g.hud.placePlate('gather', sx, sy, vis, { dist: Math.hypot(g.player.pos.x - t.x, g.player.pos.z - t.z) });
    } else if (this.session) {
      const s = this.session;
      const [sx, sy, vis] = g.screenOf(s.node.x, (s.node.y || WATER_Y) + 1.6, s.node.z, true);
      let what;
      let note = s.ready ? 'Move to stop' : 'Walking over…';
      if (s.kind === 'mine') what = `Mining ${s.node.type}`;
      else if (s.kind === 'chop') what = `Chopping ${s.tree.name.toLowerCase()}`;
      else if (s.kind === 'shear') what = `Shearing a ${s.sheep.name.toLowerCase()}`;
      else if (s.kind === 'light') what = `Lighting ${GOODS[s.log].name.toLowerCase()}`;
      else if (s.kind === 'cook') {
        what = `Cooking ${s.fish.name.toLowerCase()}`;
        if (s.phase === 'serve') {
          what = GOODS[s.made.id].name;
          note = s.made.spill ? 'No room in the bag' : 'Into the bag';
        } else if (s.ready) note = `${Math.round(burnChance(s.fish, g.progress.level('cooking')) * 100)}% chance to burn · move to stop`;
        else note = 'Walking to the fire…';
      } else {
        const st = fishingStatus({
          kind: s.kind,
          phase: s.phase,
          name: s.fish?.name,
          waitQ: s.wait > 0 ? s.t / s.wait : 0,
          slip: s.slip,
          site: s.node.site,
          netU: s.u,
          liftAt: NET_LIFT_AT,
          spill: s.landed?.spill,
        });
        what = st.what;
        if (s.ready) note = st.note;
      }
      g.hud.plate('gather', `${what}<small>${note}</small>`);
      g.hud.placePlate('gather', sx, sy, vis, { dist: Math.hypot(g.player.pos.x - s.node.x, g.player.pos.z - s.node.z) });
    } else g.hud.removePlate('gather');
  }

  interact() {
    if (this.session) {
      this.cancel(false);
      return true;
    }
    const t = this.near || this.findTarget();
    if (!t) return false;
    this.begin(t);
    return true;
  }

  run(s, dt) {
    const g = this.game;
    const p = g.player;
    s.t += dt;
    if (!s.ready) {
      if (p.gatherReady) {
        s.ready = true;
        s.t = 0;
        s.u = 0;
        s.prevU = 0;
      } else return;
    }
    const skill = s.kind === 'mine' ? 'mining' : s.kind === 'chop' ? 'woodcutting' : s.kind === 'shear' ? 'weaving' : s.kind === 'light' ? 'firemaking' : s.kind === 'cook' ? 'cooking' : 'fishing';
    const lvl = g.progress.level(skill);
    if (s.kind === 'mine') this.runMine(s, dt, lvl);
    else if (s.kind === 'chop') this.runChop(s, dt, lvl);
    else if (s.kind === 'shear') this.runShear(s, dt, lvl);
    else if (s.kind === 'light') this.runLight(s, dt, lvl);
    else if (s.kind === 'net') this.runNet(s, dt, lvl);
    else if (s.kind === 'cook') this.runCook(s, dt, lvl);
    else this.runRod(s, dt, lvl);
  }

  /* --------------------------------- mining --------------------------------- */
  runMine(s, dt, lvl) {
    const g = this.game;
    const p = g.player;
    const dur = mineSwingTime() / (bestPickaxe(g.progress)?.power || 1);
    s.prevU = s.u;
    s.u += dt / dur;
    if (s.prevU < STRIKE_AT && s.u >= STRIKE_AT) this.strike(s, lvl);
    if (s.u >= 1) {
      s.u -= 1;
      s.prevU = 0;
      // Swings alternate: straight up over the shoulder, then a swoop up the right side (minePose.js).
      s.swing = ((s.swing || 0) + 1) % 2;
    }
    // `dip` carries which swing this is, so other screens draw the same one (hunterAct.js sends it).
    p.gAnim = { name: 'mine', u: s.u, dip: s.swing || 0 };
  }

  strike(s, lvl) {
    const g = this.game;
    const rock = ROCKS[s.node.type];
    const n = s.node;
    if (!n.ready) {
      this.cancel();
      return;
    }
    // The sparks and the rock's flinch: other screens play the same from this hunter's stroke (gatherFx.js).
    playGatherFx(g, 'mine', g.player, { node: n });
    g.shake(0.06);
    gatherSound(g.audio, 'mine');
    // Every visible impact is one ore roll. World 1 rolls on the server; only the developer-only local hunt rolls here.
    const mode = this.gatherMode();
    if (mode === 'online') {
      this.gatherOnline(s);
      return;
    }
    if (mode !== 'local') return;
    if (!oreStrikeSucceeds(rock.base, lvl)) {
      if (Math.random() < 0.35) g.hud.toast('You swing your pick at the rock.', 700);
      return;
    }
    this.mined(s, rock, n);
  }

  /**
   * Who settles a stroke: 'online' (World 1 rolls it, grants it with its loot card, and holds the node down for its
   * respawn time on every screen), 'local' (the developer-only local hunt), or 'wait' (a signed-in hunt whose World 1
   * link is not ready). A hunt never grants a gathered good on its own screen: that gave the good with no loot card
   * and left World 1's node full, so the next update put the rock or tree straight back.
   */
  gatherMode() {
    const g = this.game;
    if (g.mmo?.marketReady) return 'online';
    if (g.localHunt?.()) return 'local';
    const now = Date.now();
    if (now - (this.waitToastAt || 0) > 2500) {
      this.waitToastAt = now;
      g.hud.toast('Reconnecting to World 1…', 1600);
    }
    return 'wait';
  }

  /** The good a session yields: ore, log or the fish on the line. */
  yieldOf(s) {
    if (s?.kind === 'mine') return ROCKS[s.node?.type]?.ore || null;
    if (s?.kind === 'shear') return SHEEP[s.node?.type] ? fleeceId(s.node.type) : null;
    if (s?.kind === 'chop') return s.tree?.log || TREES[s.node?.type]?.log || null;
    return s?.fish?.id || null;
  }

  gatherOnline(s, catchId = null) {
    const g = this.game;
    const n = s.node;
    const nodeId = n.serverId || (g.mmo.entities?.nodes || []).find((entry) =>
      entry.type === n.type && Math.hypot(entry.x - n.x, entry.z - n.z) < 1.5)?.id;
    if (!nodeId || s.serverPending || (s.serverRetryAt || 0) > Date.now()) return;
    const address = g.progress?.address;
    s.serverPending = true;
    if (!g.mmo.gatherNode(nodeId, (result) => {
      s.serverPending = false;
      if (address !== g.progress?.address || result?.code === 'offline') return;
      if (result?.ok && Array.isArray(result.spilled) && result.spilled.length) this.onSpilled(result.spilled);
      // A harvest can land after walking away. Only its own action may be stopped or retried.
      if (this.session !== s) return;
      if (result?.ok) {
        // The flourish and the prize flying home come with World 1's 'gathered' word, on every screen at once (onGathered).
        // A rock or a tree is gone. A fishing spot comes back, so the hunter stays and casts again.
        if (staysOnSpot(s.kind) && this.landCatch(s, result.reward_id || catchId, !!result.spilled?.length)) return;
        if (staysOnSpot(s.kind)) this.settleSpot(s);
        else this.cancel();
      } else if (result?.miss) {
        if (staysOnSpot(s.kind)) s.slip = 'Nothing takes it';
        else if (Math.random() < 0.35) g.hud.toast(s.kind === 'shear' ? 'The sheep wriggles. The fleece holds on.' : 'Your pickaxe did not uncover ore.', 700);
      } else if (/^Requires .* \(your saved level is \d+\)/.test(result?.message || '') && this.localLevelMeets(n, catchId) && (s.syncTries = (s.syncTries || 0) + 1) <= 2) {
        // The hunter's screen is ahead of the saved account: save now, then the next try is judged on the new level.
        g.hud.toast('Saving your progress to World 1…', 1800);
        g.scheduleAccountSave?.({ force: true });
        s.serverRetryAt = Date.now() + 3500;
      } else {
        g.hud.toast(result?.message || 'That resource is unavailable in World 1.', 1600);
        s.serverRetryAt = Date.now() + 1500;
        if (!n.ready) this.cancel();
      }
    }, catchId, this.gatherRoom(s, catchId))) s.serverPending = false;
  }

  /**
   * How many of each thing this gather can yield the bag still takes, told to World 1 with the gather: what does
   * not fit lands on the ground under the hunter (server/ground.js spill) instead of being lost.
   */
  gatherRoom(s, catchId = null) {
    const p = this.game.progress;
    if (!p?.roomFor) return null;
    const n = s.node;
    const main = catchId && FISH[catchId] ? catchId : this.yieldOf(s) || FISH[n?.type]?.id || null;
    if (!main || !GOODS[main]) return null;
    const room = { [main]: Math.max(0, p.roomFor('good', main) | 0) };
    const rare = s.kind === 'chop' ? TREE_RARES[n?.type]?.id : null;
    // The rare comes on top of the log: it fits only if both do.
    if (rare && GOODS[rare] && rare !== main) {
      const goods = { [rare]: 1 };
      if (room[main] > 0) goods[main] = 1;
      room[rare] = p.wouldFit({ goods }) ? 1 : 0;
    }
    return room;
  }

  /** World 1 laid what the full bag could not take on the ground under this hunter. */
  onSpilled(spilled) {
    const g = this.game;
    const names = spilled.map(({ id, qty }) => `${(qty | 0) > 1 ? `${qty | 0} ` : ''}${GOODS[id]?.name || id}`).join(', ');
    g.hud.toast(`${INVENTORY_FULL}: ${names} dropped at your feet. Only you can see it for 5 minutes.`, 3200);
    // It was gathered all the same: quests that count gathering count it.
    for (const { id, qty } of spilled) if (GOODS[id] && (qty | 0) > 0) creditGather(g, id, qty | 0);
  }

  /** The server account save may be a little behind the local skill level. */
  localLevelMeets(n, catchId) {
    const fish = FISH[catchId];
    if (fish) return this.game.progress.level('fishing') >= fish.level;
    if (n.kind === 'shear') return this.game.progress.level('weaving') >= (SHEEP[n.type]?.level || 1);
    const rock = ROCKS[n.type];
    return !!rock && this.game.progress.level('mining') >= rock.level;
  }

  bagGood(id, n, x, y, z) {
    const g = this.game;
    const added = g.progress.addGood(id, n);
    if (added < n) {
      // On World 1 what spills from a full bag lies on the world's ground, where every hunter nearby sees it
      // (server/ground.js); only off-line would it be this screen's own.
      if (g.mmo?.groundReady) g.mmo.dropToGround('good', id, n - added);
      else g.dropStack('good', id, n - added, x, y, z);
      g.hud.toast(INVENTORY_FULL, 1800);
    }
    return added;
  }

  mined(s, rock, n) {
    const g = this.game;
    const P = g.player.pos;
    const added = this.bagGood(rock.ore, 1, n.x, n.y + 0.9, n.z);
    creditGather(g, rock.ore, 1);
    if (added) {
      noteLoot('good', rock.ore, added);
      g.hud.toast(`You manage to mine some ${n.type}.`, 1800);
      g.hud.floatText(...g.screenOf(P.x, P.y + 3.7, P.z), `+1 ${GOODS[rock.ore].name}`, 'gold');
    }
    this.train('mining', rock.xp, true);
    g.audio.coin();
    this.showGot('mine', n, g.player, added ? rock.ore : null);
    g.shake(0.14);
    n.ready = false;
    n.respawnT = rock.respawn || ROCKS[n.home]?.respawn || 12;
    n.full.visible = false;
    n.dead.visible = true;
    this.cancel();
  }

  /* ------------------------------- woodcutting ------------------------------ */
  runChop(s, dt, lvl) {
    const dur = chopSwingTime(lvl) / (bestHatchet(this.game.progress)?.power || 1);
    s.prevU = s.u;
    s.u += dt / dur;
    if (s.prevU < STRIKE_AT && s.u >= STRIKE_AT) this.chopStrike(s, lvl);
    if (s.u >= 1) {
      s.u -= 1;
      s.prevU = 0;
      // Swings alternate: a cut from one side, then one from the other (chopPose.js).
      s.swing = ((s.swing || 0) + 1) % 2;
    }
    // `dip` carries which side this one comes from, so other screens draw the same swing (hunterAct.js sends it).
    this.game.player.gAnim = { name: 'chop', u: s.u, dip: s.swing || 0 };
  }

  chopStrike(s, lvl) {
    const g = this.game;
    const tree = s.tree;
    const n = s.node;
    if (!n.ready) {
      this.cancel();
      return;
    }
    // The chips and the tree's shudder: other screens play the same from this hunter's stroke (gatherFx.js).
    playGatherFx(g, 'chop', g.player, { node: n });
    g.shake(0.05);
    gatherSound(g.audio, 'chop');
    const mode = this.gatherMode();
    if (mode === 'online') {
      if (Math.random() <= chopChance(tree, lvl)) this.gatherOnline(s);
      return;
    }
    if (mode !== 'local') return;
    if (Math.random() > chopChance(tree, lvl)) {
      if (Math.random() < 0.35) g.hud.toast(`You swing your axe at the ${tree.name.toLowerCase()}.`, 700);
      return;
    }
    this.felled(s, tree, n);
  }

  felled(s, tree, n) {
    const g = this.game;
    const P = g.player.pos;
    const added = this.bagGood(tree.log, 1, n.x, n.y + 1.2, n.z);
    creditGather(g, tree.log, 1);
    if (added) {
      noteLoot('good', tree.log, added);
      g.hud.toast(`You get some ${GOODS[tree.log].name.toLowerCase()}.`, 1800);
      g.hud.floatText(...g.screenOf(P.x, P.y + 3.7, P.z), `+1 ${GOODS[tree.log].name}`, 'gold');
    }
    this.train('woodcutting', tree.xp, true);
    const rare = TREE_RARES[n.type];
    let bonus = null;
    if (rare && Math.random() < rare.chance && this.bagGood(rare.id, 1, n.x, n.y + 1.2, n.z)) {
      g.hud.toast(`Rare! The ${tree.name.toLowerCase()} weeps ${GOODS[rare.id].name.toLowerCase()}.`, 2400);
      bonus = rare.id;
    }
    g.audio.tone(140, 0.14, 'triangle', 0.18, -40);
    g.audio.coin();
    this.showGot('chop', n, g.player, added ? tree.log : null, bonus);
    g.shake(0.12);
    n.ready = false;
    n.respawnT = tree.respawn;
    n.full.visible = false;
    n.full.rotation.z = 0;
    n.dead.visible = true;
    this.cancel();
  }

  /* -------------------------------- shearing -------------------------------- */
  runShear(s, dt, lvl) {
    const g = this.game;
    s.prevU = s.u;
    s.u += dt / shearSwingTime(lvl);
    for (const at of SNIP_AT) if (s.prevU < at && s.u >= at) this.snip(s, lvl, at === SNIP_AT[SNIP_AT.length - 1]);
    if (s.u >= 1) {
      s.u -= 1;
      s.prevU = 0;
    }
    g.player.gAnim = { name: 'shear', u: s.u };
  }

  /** One close of the shears. The last of each stroke is the one that can bring the fleece away. */
  snip(s, lvl, last) {
    const g = this.game;
    const n = s.node;
    if (this.session !== s) return;
    if (!n.ready) {
      this.cancel();
      return;
    }
    playGatherFx(g, 'shear', g.player, { node: n });
    gatherSound(g.audio, 'shear');
    if (!last) return;
    const mode = this.gatherMode();
    // World 1 rolls the clip, as it does a pickaxe's.
    if (mode === 'online') {
      this.gatherOnline(s);
      return;
    }
    if (mode !== 'local') return;
    if (Math.random() >= shearChance(s.sheep, lvl)) {
      if (Math.random() < 0.35) g.hud.toast('The sheep wriggles. The fleece holds on.', 700);
      return;
    }
    this.shorn(s, s.sheep, n);
  }

  shorn(s, sheep, n) {
    const g = this.game;
    const P = g.player.pos;
    const id = fleeceId(sheep.id);
    const added = this.bagGood(id, 1, n.x, n.y + 1, n.z);
    creditGather(g, id, 1);
    if (added) {
      noteLoot('good', id, added);
      g.hud.toast(`You shear a ${GOODS[id].name.toLowerCase()}.`, 1800);
      g.hud.floatText(...g.screenOf(P.x, P.y + 3.7, P.z), `+1 ${GOODS[id].name}`, 'gold');
    }
    this.train('weaving', sheep.xp, true);
    g.audio.coin();
    gatherSound(g.audio, 'bleat');
    this.showGot('shear', n, g.player, added ? id : null);
    n.ready = false;
    n.respawnT = sheep.respawn;
    n.full.visible = false;
    n.dead.visible = true;
    this.cancel();
  }

  /* ------------------------------- firemaking ------------------------------- */
  /** Start lighting `id`, or the best log the hunter can burn. */
  light(id) {
    const g = this.game;
    const p = g.player;
    if (p.dead || this.session) return false;
    if (['roll', 'stagger', 'attack', 'use', 'dead'].includes(p.state)) return false;
    if (!g.journal?.hasTool?.('tinderbox')) {
      g.hud.toast('You need a tinderbox. Old Tobin at the Oakhollow farm has a spare.', 2600);
      return false;
    }
    const lvl = g.progress.level('firemaking');
    let tree = id ? treeByLog(id) : null;
    if (!id) {
      const owned = Object.values(TREES).filter((t) => g.progress.good(t.log) > 0 && lvl >= t.fireLevel);
      owned.sort((a, b) => b.fireXp - a.fireXp);
      tree = owned[0] || null;
      if (!tree) {
        const any = Object.values(TREES).some((t) => g.progress.good(t.log) > 0);
        g.hud.toast(any ? 'Those logs need a higher Firemaking level.' : 'You need logs. Every tree in the world can be chopped with an axe.', 2400);
        return false;
      }
    }
    if (!tree) return false;
    if (lvl < tree.fireLevel) {
      g.hud.toast(`You need Firemaking level ${tree.fireLevel} to light ${GOODS[tree.log].name.toLowerCase()}.`, 2200);
      return false;
    }
    if (g.progress.good(tree.log) < 1) {
      g.hud.toast(`You have no ${GOODS[tree.log].name.toLowerCase()}.`, 1600);
      return false;
    }
    if (this.fires.filter((f) => f.mine).length >= 6) {
      g.hud.toast('There are too many fires burning.', 1600);
      return false;
    }
    const spot = this.fireSpot();
    if (!spot) {
      g.hud.toast("You can't light a fire here.", 1600);
      return false;
    }
    const spec = {
      kind: 'light',
      tree,
      log: tree.log,
      node: { x: spot.x, y: spot.y + 0.6, z: spot.z },
      go: { x: spot.x, z: spot.z },
      face: Math.atan2(p.facing.x, p.facing.z),
      tool: 'tinder',
      ready: false,
      u: 0,
      prevU: 0,
      phase: 'work',
      t: 0,
      struck: false,
    };
    this.session = spec;
    p.setHeld('tinder');
    p.beginGather('light', spot.x, spot.z, spec.face);
    g.audio.select();
    return true;
  }

  fireSpot() {
    const g = this.game;
    const p = g.player.pos;
    const tries = [[0, 0]];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      tries.push([Math.cos(a) * 1.15, Math.sin(a) * 1.15]);
    }
    for (const [dx, dz] of tries) {
      const x = p.x + dx;
      const z = p.z + dz;
      if (this.clearForFire(x, z, p.y)) return { x, z, y: g.world.heightAt(x, z) };
    }
    return null;
  }

  clearForFire(x, z, fromY) {
    const w = this.game.world;
    if (!w.canStep(x, z, fromY) || w.isWater(x, z) || w.onDock(x, z, 0.3)) return false;
    const zn = w.zoneAt(x, z);
    if (zn === ZONE.WATER || zn === ZONE.LAKE) return false;
    if (this.fires.some((f) => f.life > 0 && Math.hypot(f.x - x, f.z - z) < 1.8)) return false;
    if ((w.treeNodes || []).some((n) => Math.hypot(n.x - x, n.z - z) < 1.4)) return false;
    if ((w.rockNodes || []).some((n) => Math.hypot(n.x - x, n.z - z) < 1.5)) return false;
    return true;
  }

  runLight(s, dt, lvl) {
    const g = this.game;
    const dur = lightTime(lvl);
    s.prevU = s.u;
    s.u += dt / dur;
    const n = s.node;
    if (s.prevU < LIGHT_AT && s.u >= LIGHT_AT) {
      playGatherFx(g, 'light', g.player, { at: [n.x, n.y, n.z] });
      gatherSound(g.audio, 'light');
      if (g.progress.good(s.log) < 1) {
        g.hud.toast('You have no logs left.', 1400);
        this.cancel();
        return;
      }
      if (Math.random() <= lightChance(s.tree, lvl)) this.lit(s);
      else if (Math.random() < 0.7) g.hud.toast('The fire fails to light.', 800);
    }
    if (s.u >= 1) {
      s.u -= 1;
      s.prevU = 0;
    }
    g.player.gAnim = { name: 'light', u: Math.min(0.99, s.u) };
  }

  lit(s) {
    const g = this.game;
    if (!g.progress.takeGood(s.log, 1)) {
      this.cancel();
      return;
    }
    this.train('firemaking', s.tree.fireXp, true);
    g.progress.act('light', 1, s.log);
    const n = s.node;
    const fire = this.spawnFire(n.x, n.y - 0.6, n.z, s.tree, { mine: true });
    // World 1 keeps the fire for everyone nearby, and for whoever comes by while it burns (syncFires).
    g.mmo?.lightFire?.({ x: fire.x, y: fire.y, z: fire.z, tree: s.tree.id, rot: fire.root.rotation.y });
    g.hud.toast('The fire catches.', 1600);
    gatherSound(g.audio, 'lit');
    this.stepOffFire(n.x, n.z);
    this.cancel();
  }

  stepOffFire(x, z) {
    const g = this.game;
    const p = g.player;
    const dirs = [[0, -1.25], [1.25, 0], [-1.25, 0], [0, 1.25], [0.9, 0.9], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9]];
    for (const [dx, dz] of dirs) {
      const nx = x + dx;
      const nz = z + dz;
      if (!g.world.canStep(nx, nz, p.pos.y) || g.world.isWater(nx, nz)) continue;
      if (Math.hypot(nx - x, nz - z) < 0.8) continue;
      p.pos.x = nx;
      p.pos.z = nz;
      p.pos.y = g.world.heightAt(nx, nz);
      return;
    }
  }

  /**
   * A campfire in the world. `opts.mine` marks the hunter's own; `serverId`, `life`, `age` and `rot` come with
   * a fire World 1 tells about (another hunter's, or one already burning when this hunter came by).
   */
  spawnFire(x, y, z, tree, opts = {}) {
    const g = this.game;
    const built = buildHunterFire(tree.id);
    const logs = this.fireGroup(built.logs);
    const flame = campfireFlame();
    const root = new THREE.Group();
    root.add(logs, flame);
    root.position.set(x, y, z);
    root.rotation.y = Number.isFinite(opts.rot) ? opts.rot : Math.random() * Math.PI * 2;
    g.scene.add(root);
    const light = lamp(0xff7a22, 2.2, 8, 1.8);
    light.position.set(x, y + 0.62, z);
    g.scene.add(light);
    const age = Math.max(0, Number(opts.age) || 0);
    // The flare of the fire catching, unless it was lit well before this hunter saw it.
    if (age < 1.5) g.fx.burst(x, y + 0.5, z, [0xfff2a0, 0xff8a22, 0xfff6e0], 16, 2.8, 0.08, 0.7, 3, 2);
    const fire = {
      root, flame, light, x, y, z, tree,
      life: Number.isFinite(opts.life) ? opts.life : tree.burn,
      t: age,
      mine: !!opts.mine,
      serverId: opts.serverId || null,
    };
    animateCampfire(fire, worldSeconds());
    this.fires.push(fire);
    return fire;
  }

  removeFire(f, smoke = true) {
    const g = this.game;
    const i = this.fires.indexOf(f);
    if (i < 0) return;
    if (smoke) g.fx.burst(f.x, f.y + 0.3, f.z, [0x6a6a6a, 0x3a3a3a, 0xffe0b0], 10, 1.6, 0.08, 0.7, 1, 1.2);
    g.scene.remove(f.root);
    g.scene.remove(f.light);
    // Fuel and wisp geometry belong to this fire. World materials are shared.
    f.root.traverse((obj) => obj.geometry?.dispose());
    f.flame.material.dispose();
    this.fires.splice(i, 1);
  }

  /**
   * The campfires World 1 says burn near this hunter: their own and everyone else's. A new one is lit; the
   * hunter's own, lit a moment ago, is matched rather than drawn twice; one that has left view goes. A fire whose
   * time is up burns out on its own clock, as it does on the lighter's screen.
   */
  syncFires(list) {
    const rows = Array.isArray(list) ? list : [];
    const seen = new Set();
    for (const row of rows) {
      const id = String(row?.id || '');
      const tree = TREES[row?.tree];
      if (!id || !tree || ![row.x, row.y, row.z].every(Number.isFinite)) continue;
      seen.add(id);
      if (this.fires.some((f) => f.serverId === id)) continue;
      const life = Number(row.life);
      const own = this.fires.find((f) => f.mine && !f.serverId && Math.hypot(f.x - row.x, f.z - row.z) < 0.75);
      if (own) {
        own.serverId = id;
        if (life > 0) own.until = Date.now() + life * 1000;
        continue;
      }
      if (!(life > 0)) continue;
      const fire = this.spawnFire(row.x, row.y, row.z, tree, { serverId: id, life, age: Number(row.age) || 0, rot: Number(row.rot) });
      fire.until = Date.now() + life * 1000;
      // Another hunter's fire catching: the sound their screen plays (lit), heard from the fire by distance.
      if ((Number(row.age) || 0) < 1.5) gatherSound(voiceAt(this.game, () => fire), 'lit');
    }
    // World 1 keeps the clock: a fire it no longer lists has burnt out (smoke, on every screen alike) or left view.
    for (const f of [...this.fires]) {
      if (f.serverId && !seen.has(f.serverId)) this.removeFire(f, f.life <= 1.5 || Date.now() >= (f.until || Infinity) - 2000);
    }
  }

  fireGroup(parts) {
    const g = new THREE.Group();
    const mats = this.game.world.mats;
    for (const p of parts) {
      const mesh = new THREE.Mesh(p.geo, p.kind === 'glow' ? mats.glow : mats.solid);
      mesh.castShadow = p.kind === 'solid';
      g.add(mesh);
    }
    return g;
  }

  updateFires(dt) {
    const g = this.game;
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.t += dt;
      f.life -= dt;
      // The flicker and the embers go by World 1's clock and the fire's spot: the same fire burns the same everywhere.
      animateCampfire(f, worldSeconds());
      if (g.started && f.life > 0 && g.fx.puff && Math.hypot(g.player.pos.x - f.x, g.player.pos.z - f.z) < 22) {
        for (const { R } of clockEvents((f.emberEv ||= {}), 2, `fire:${Math.round(f.x * 2)}:${Math.round(f.z * 2)}`)) {
          g.fx.puff(f.x + .18 * (R() - .5), f.y + .57, f.z + .18 * (R() - .5),
            .09 + R() * .09, .46 + R() * .22, .04, 0x82766b, .28, 1.9,
            { alpha: f.life < 3 ? .29 : .14, grow: 2.8, hot: .2, lift: .38, drag: .45, curl: .19 });
        }
      }
      if (f.life > 0) continue;
      this.removeFire(f);
    }
  }

  /* -------------------------------- cooking -------------------------------- */
  nearestFire(max = 3.8) {
    const p = this.game.player.pos;
    let best = null;
    let bd = max;
    for (const f of this.fires) {
      if (f.life < 2) continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /**
   * Where to stand to cook on a fire: near enough for the hands to reach the rotisserie over it (cookSpit.js), a short
   * step from here with nothing in the way, not with the hunter's own back between the camera and the spit, and across
   * the fire from anyone already cooking there, so their spits do not cross.
   */
  standByFire(fire) {
    const g = this.game;
    const p = g.player;
    const others = (g.mmo?.hunterFigures?.() || []).filter((b) => b !== p && cooksByHand(b) && Math.hypot(b.pos.x - fire.x, b.pos.z - fire.z) < 2);
    const base = Math.atan2(p.pos.z - fire.z, p.pos.x - fire.x);
    const cam = g.camera?.position;
    const look = cam ? Math.atan2(cam.z - fire.z, cam.x - fire.x) : null;
    let best = null;
    let least = Infinity;
    for (const i of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = base + (i * Math.PI) / 4;
      const x = fire.x + Math.cos(a) * COOK_STAND;
      const z = fire.z + Math.sin(a) * COOK_STAND;
      if (!g.world.canStep(x, z, p.pos.y) || g.world.isWater(x, z)) continue;
      let cost = Math.abs(i) * 0.3 + (this.clearWalk(x, z) ? 0 : 8);
      if (look != null) cost += 4 * Math.max(0, Math.cos(a - look) - 0.45);
      for (const b of others) cost += 6 * Math.max(0, 1.7 - Math.hypot(b.pos.x - x, b.pos.z - z));
      if (cost < least - 1e-6) {
        least = cost;
        best = { x, z, face: Math.atan2(fire.x - x, fire.z - z) };
      }
    }
    return best;
  }

  /** Whether the hunter can walk straight to (x, z), with no wall, stall or drop on the way. */
  clearWalk(x, z) {
    const w = this.game.world;
    const p = this.game.player.pos;
    const n = Math.max(1, Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.3));
    for (let i = 1; i <= n; i++) {
      const at = { x: p.x + ((x - p.x) * i) / n, z: p.z + ((z - p.z) * i) / n };
      if (!w.canStep(at.x, at.z, p.y) || w.resolve?.(at, 0.3)) return false;
    }
    return true;
  }

  /** Cook a raw fish on the nearest campfire. Keeps going until `count` are done, or the fish or the fire runs out. */
  cook(id, count = Infinity) {
    const g = this.game;
    const p = g.player;
    const fish = FISH[id];
    if (!fish?.cooked || this.session) return false;
    if (p.dead || ['roll', 'stagger', 'attack', 'use', 'dead'].includes(p.state)) return false;
    if (g.progress.good(id) < 1) {
      g.hud.toast(`You have no ${fish.name.toLowerCase()} to cook.`, 1600);
      return false;
    }
    // Every catch cooks from level 1 unless the guild master set a Cooking level for it (ledger Skills tab).
    if (g.progress.level('cooking') < cookLevel(fish)) {
      g.hud.toast(`You need Cooking level ${cookLevel(fish)} to cook ${fish.name.toLowerCase()}.`, 2200);
      return false;
    }
    const fire = this.nearestFire();
    if (!fire) {
      g.hud.toast('Light a campfire, then cook beside it.', 2200);
      return false;
    }
    const stand = this.standByFire(fire);
    if (!stand) {
      g.hud.toast('There is no room beside the fire.', 1600);
      return false;
    }
    this.session = {
      kind: 'cook',
      fish,
      raw: id,
      fire,
      node: { x: fire.x, y: fire.y + 0.9, z: fire.z },
      go: { x: stand.x, z: stand.z },
      face: stand.face,
      tool: null,
      ready: false,
      u: 0,
      prevU: 0,
      phase: 'work',
      t: 0,
      left: Math.max(1, count),
    };
    p.setHeld(null);
    p.beginGather('cook', stand.x, stand.z, stand.face);
    g.audio.select();
    return true;
  }

  /** The fish on the spit, turned until it is done (src/systems/cookSpit.js); then taken off by hand (runServe). */
  runCook(s, dt, lvl) {
    if (s.phase === 'serve') {
      this.runServe(s, dt);
      return;
    }
    const g = this.game;
    if (s.u === 0 && Math.hypot(g.player.pos.x - s.fire.x, g.player.pos.z - s.fire.z) > COOK_REACH) {
      g.hud.toast("You can't get to the fire from here.", 1800);
      this.cancel();
      return;
    }
    s.u += dt / cookTime(lvl);
    this.cookStroke(s, 'cook', s.raw);
    if (!this.fires.includes(s.fire) || s.fire.life <= 0) {
      g.hud.toast('The fire goes out.', 1400);
      this.cancel();
      return;
    }
    if (s.u < 1) return;
    s.u = 0;
    this.finishCook(s, lvl);
  }

  /** The cooked fish pulled off the spit, held up and put in the bag. It is the hunter's already: this is how it looks. */
  runServe(s, dt) {
    const g = this.game;
    s.u += dt / SERVE_TIME;
    this.cookStroke(s, 'serve', s.made.id, s.made.spill ? 1 : 0);
    if (s.u < 1) return;
    s.phase = 'work';
    s.u = 0;
    if (g.progress.good(s.raw) < 1 || s.left <= 0) this.cancel(true);
  }

  /** The cook's stroke this frame, for their own screen and everyone else's, with its sounds and sparks. */
  cookStroke(s, name, fish, dip = 0) {
    const p = this.game.player;
    const prev = p.gAnim;
    p.gAnim = { name, u: Math.min(1, s.u), dip, fish, at: [s.fire.x, s.fire.y, s.fire.z] };
    this.playStrokes(prev, p, s.node);
  }

  finishCook(s, lvl) {
    const g = this.game;
    const fish = s.fish;
    if (g.progress.good(s.raw) < 1) {
      this.cancel(true);
      return;
    }
    if (!g.progress.takeGood(s.raw, 1)) {
      this.cancel(true);
      return;
    }
    s.left -= 1;
    const burnt = Math.random() < burnChance(fish, lvl);
    const made = burnt ? burntGoodId(fish.id) : fish.cooked;
    const added = this.bagGood(made, 1, s.fire.x, s.fire.y + 0.6, s.fire.z);
    const P = g.player.pos;
    this.train('cooking', burnt ? burnXp(fish) : fish.cookXp, true);
    if (!burnt) g.progress.act('cook', 1, fish.id);
    if (added) {
      if (burnt) {
        g.hud.toast(`You burn the ${fish.name.toLowerCase()}.`, 1600);
        g.hud.floatText(...g.screenOf(P.x, P.y + 3.4, P.z), `+1 ${GOODS[made].name}`, '');
      } else {
        g.hud.toast(`You cook the ${fish.name.toLowerCase()}.`, 1600);
        g.hud.floatText(...g.screenOf(P.x, P.y + 3.4, P.z), `+1 ${GOODS[made].name}`, 'gold');
      }
    }
    // Off the spit by hand, puff and all: the stroke itself shows it on every screen nearby (runServe). The word to
    // World 1 is for a screen that does not know the stroke yet (onGatherFx).
    if (added) g.mmo?.sendGatherFx?.('cook', { id: made, b: burnt ? 1 : 0 });
    s.made = { id: made, spill: !added };
    s.phase = 'serve';
  }

  /* -------------------------------- fishing -------------------------------- */
  runNet(s, dt, lvl) {
    const g = this.game;
    const p = g.player;
    const sp = s.node;
    // The net is lifted clear before the hand goes in for the fish (or it has long been up, if word came late).
    if (s.phase === 'catch' || (s.got && (s.u >= NET_HOLD_AT || s.u < NET_DIP_AT))) {
      this.runCatch(s, dt);
      return;
    }
    if (s.phase === 'settle') {
      const next = nextCast(s, dt, sp.ready);
      s.phase = next.phase;
      s.sawDown = next.sawDown;
      s.settleT = next.settleT;
      if (s.phase === 'settle') {
        p.gAnim = { name: 'wait', u: 0, dip: 0 };
        this.hideLine();
        return;
      }
      s.u = 0;
      s.prevU = 0;
      s.slip = '';
    }
    const dur = fishTickTime(lvl) * 0.95;
    s.prevU = s.u;
    s.u += dt / dur;
    // Something is in the net and World 1 has not answered yet: hold it up, dripping, a moment longer.
    if (s.serverPending && s.u > NET_HOLD_AT && s.prevU <= NET_HOLD_AT && (s.held = (s.held || 0) + dt) < REPLY_HOLD) s.u = Math.min(s.u, NET_HOLD_AT);
    else if (s.u < NET_LIFT_AT) s.held = 0;
    const wy = sp.y;
    const f = p.facing;
    const tx = p.pos.x + f.x * 1.55;
    const tz = p.pos.z + f.z * 1.55;
    if (s.prevU < NET_DIP_AT && s.u >= NET_DIP_AT) {
      playGatherFx(g, 'netDip', p, { at: [sp.x, wy, sp.z] });
      gatherSound(g.audio, 'netDip');
    }
    if (s.prevU < NET_LIFT_AT && s.u >= NET_LIFT_AT) {
      playGatherFx(g, 'netLift', p, { at: [sp.x, wy, sp.z] });
      s.fish = pickFish(this.usableFish(sp, lvl), lvl) || s.fish;
      const tool = this.fishingTool(s.fish);
      if (s.tool !== tool) { s.tool = tool; p.setHeld(tool); }
      if (Math.random() <= fishChance(s.fish, lvl)) {
        s.slip = '';
        this.caught(s, sp, tx, tz);
      } else s.slip = 'The net comes up empty';
    }
    if (s.u >= 1) {
      s.u -= 1;
      s.prevU = 0;
    }
    p.gAnim = { name: 'net', u: s.u };
    this.hideLine();
  }

  /** A fishing spot was just taken. Stay put until it is ready for another cast. */
  settleSpot(s) {
    s.phase = 'settle';
    s.sawDown = s.node?.ready === false;
    s.settleT = 0;
    s.u = 0;
    s.prevU = 0;
    s.t = 0;
    s.slip = '';
    // The next bite asks World 1 for its own fish.
    s.struck = false;
    s.got = null;
    s.landed = null;
    this.hideLine();
  }

  /**
   * The fish is the hunter's: once the haul in hand has played out, it is lifted from the water by hand and put in
   * the bag (src/systems/catchHaul.js). Returns false when there is no fish to show.
   */
  landCatch(s, fishId, spill = false) {
    if (!FISH[fishId]) return false;
    s.got = { id: fishId, spill };
    // The spot goes down while the fish is still being landed: remember seeing it.
    s.sawDown = s.node?.ready === false;
    return true;
  }

  /** The catch by hand, then on to the next cast. Runs for a rod, a net or a pot alike. */
  runCatch(s, dt) {
    const p = this.game.player;
    const sp = s.node;
    if (s.phase !== 'catch') {
      s.phase = 'catch';
      s.landed = s.got;
      s.got = null;
      s.u = 0;
      s.prevU = 0;
      s.slip = '';
      s.struck = false;
    }
    if (sp.ready === false) s.sawDown = true;
    s.u += dt / CATCH_TIME;
    const prev = p.gAnim;
    p.gAnim = { name: 'catch', u: Math.min(1, s.u), dip: s.landed.spill ? 1 : 0, fish: s.landed.id, at: [sp.x, sp.y, sp.z] };
    this.playStrokes(prev, p, sp);
    if (p.haul?.hooked) this.fline.haul(this.tipWorld(), p.haul.hook);
    else this.hideLine();
    if (s.u < 1) return;
    const sawDown = s.sawDown;
    const online = s.landed.online !== false;
    this.settleSpot(s);
    if (online) {
      // The time spent landing it counts toward the wait for the spot.
      s.sawDown = sawDown;
      s.settleT = CATCH_TIME;
    } else s.phase = s.kind === 'rod' ? 'cast' : 'work';
  }

  /** The splashes and sounds between two frames of a haul or a catch, the same ones other screens play. */
  playStrokes(prev, p, sp) {
    for (const ev of strokeEvents(prev, p.gAnim)) {
      // The bite itself is played where it is rolled (runRod).
      if (ev !== 'bite' && playGatherFx(this.game, ev, p, { at: [sp.x, sp.y, sp.z] })) gatherSound(this.game.audio, ev);
    }
  }

  hideLine() {
    this.fline.hide();
  }

  /**
   * What another screen needs to draw this hunter's line and splashes, or their rotisserie (the act's `fl`): the water
   * spot fished, or the fire cooked on, [x, y, z].
   */
  shareLine() {
    const s = this.session;
    if (!s || !s.ready || (s.kind !== 'rod' && s.kind !== 'net' && s.kind !== 'cook')) return null;
    const n = s.kind === 'cook' ? s.fire : s.node;
    return [n.x, n.y, n.z].every(Number.isFinite) ? [n.x, n.y, n.z] : null;
  }

  runRod(s, dt, lvl) {
    const g = this.game;
    const p = g.player;
    const sp = s.node;
    const bx = sp.x;
    const bz = sp.z;
    const wy = sp.y;
    if (s.phase === 'catch' || (s.got && (s.phase !== 'bite' || s.u >= 1))) {
      this.runCatch(s, dt);
      return;
    }
    if (s.phase === 'settle') {
      const next = nextCast(s, dt, sp.ready);
      s.phase = next.phase;
      s.sawDown = next.sawDown;
      s.settleT = next.settleT;
      if (s.phase === 'settle') {
        p.gAnim = { name: 'wait', u: 0, dip: 0 };
        this.hideLine();
        return;
      }
      s.u = 0;
      s.slip = '';
    }
    if (s.phase === 'cast') {
      s.u += dt / 1.05;
      p.gAnim = { name: 'cast', u: Math.min(1, s.u) };
      this.drawLine(s, bx, bz);
      if (s.u >= 1) {
        s.phase = 'wait';
        s.t = 0;
        s.wait = fishTickTime(lvl) * rand(0.8, 1.3);
        s.nibbled = false;
        playGatherFx(g, 'land', p, { at: [bx, wy, bz] });
        gatherSound(g.audio, 'land');
      }
    } else if (s.phase === 'wait') {
      const q = s.t / s.wait;
      let dip = 0;
      if (q > 0.55 && q < 0.95) dip = Math.max(0, Math.sin((q - 0.55) * 38)) * 0.6 * (q < 0.8 ? 0.5 : 1);
      if (q > NIBBLE_AT && !s.nibbled) {
        s.nibbled = true;
        playGatherFx(g, 'nibble', p, { at: [bx, wy, bz] });
        gatherSound(g.audio, 'nibble');
      }
      p.gAnim = { name: 'wait', u: q, dip };
      this.drawLine(s, bx, bz);
      if (s.t >= s.wait) {
        s.fish = pickFish(this.usableFish(sp, lvl), lvl) || s.fish;
        const tool = this.fishingTool(s.fish);
        if (s.tool !== tool) { s.tool = tool; p.setHeld(tool); }
        if (Math.random() <= fishChance(s.fish, lvl)) {
          s.phase = 'bite';
          s.struck = false;
          s.t = 0;
          s.u = 0;
          s.slip = '';
          playGatherFx(g, 'bite', p, { at: [bx, wy, bz] });
          gatherSound(g.audio, 'bite');
          g.punch?.(0.1);
        } else {
          s.t = 0;
          s.wait = fishTickTime(lvl) * rand(0.8, 1.3);
          s.nibbled = false;
          s.slip = 'It slips the hook';
        }
      }
    } else if (s.phase === 'bite') {
      s.u += dt / 1.05;
      const u = Math.min(1, s.u);
      const prev = p.gAnim;
      // The fish pulls against the rod, two or three times a second.
      p.gAnim = { name: 'bite', u, dip: Math.sin(s.t * 13) * Math.min(1, s.t * 1.6) };
      this.playStrokes(prev, p, sp);
      this.drawLine(s, bx, bz);
      if (s.u >= 0.45 && !s.struck) {
        s.struck = true;
        this.caught(s, sp, bx, bz);
      }
      // Landed, or World 1 has still to answer: keep hold of it rather than let go and be pulled back.
      const hold = s.got || (s.serverPending && s.t < 1.05 + REPLY_HOLD);
      if (s.u >= 1 && s.phase === 'bite' && !hold) {
        s.struck = false;
        s.phase = 'cast';
        s.u = 0;
        this.hideLine();
      }
    }
  }

  tipWorld() {
    return rodTip(this.game.player, this.tip);
  }

  /** The line as the stroke has it now (lineShape): the very drawing other screens make of this hunter's line. */
  drawLine(s, bx, bz) {
    const shape = lineShape(this.game.player.gAnim);
    const tip = shape ? this.tipWorld() : null;
    if (!shape || !lineFits(tip, [bx, s.node.y, bz])) {
      this.hideLine();
      return;
    }
    this.fline.draw(tip, bx, s.node.y, bz, shape.k, shape.dip, this.game.time);
  }

  caught(s, sp, tx, tz) {
    const g = this.game;
    const mode = this.gatherMode();
    if (mode === 'online') {
      // The spot is down after a catch. Stay for the next one instead of putting the rod away.
      if (!sp.ready) {
        if (staysOnSpot(s.kind)) this.settleSpot(s);
        else this.cancel();
        return;
      }
      this.gatherOnline(s, s.fish?.id);
      return;
    }
    if (mode !== 'local') return;
    const P = g.player.pos;
    const fish = s.fish;
    const added = this.bagGood(fish.id, 1, tx, sp.y + 0.3, tz);
    creditGather(g, fish.id, 1);
    if (added) {
      noteLoot('good', fish.id, added);
      g.hud.toast(fish.catchText, 1800);
      g.hud.floatText(...g.screenOf(P.x, P.y + 3.7, P.z), `+1 ${GOODS[fish.id].name}`, 'gold');
    }
    this.train('fishing', fish.xp, true);
    g.audio.coin();
    this.showGot(s.kind, sp, g.player, added ? fish.id : null);
    if (this.landCatch(s, fish.id, !added)) s.got.online = false;
  }

  /* ------------------------- what every screen nearby sees ------------------------- */

  /**
   * A hunter (`actor`: the local Player or another hunter's figure) won something at node `n`: the flourish at
   * the node, then the prize (and a rare bonus) flying into them.
   */
  showGot(kind, n, actor, id, bonus = null) {
    // A fish is landed by hand, splash and all, from the hunter's own stroke (src/systems/catchHaul.js).
    if ((kind === 'rod' || kind === 'net') && landsByHand(actor)) return;
    const from = gotFx(this.game, kind, n, actor);
    if (!from || !actor?.pos) return;
    const fishy = kind === 'rod' || kind === 'net';
    const to = actor === this.game.player ? null : actor.pos;
    const P = actor.pos;
    if (id && GOODS[id]) this.flyGood(id, from[0], from[1], from[2], P.x, P.y + (fishy ? 1.4 : 1.3), P.z, fishy ? 0.8 : 0.75, to);
    if (bonus && GOODS[bonus]) this.flyGood(bonus, from[0], from[1], from[2], P.x, P.y + 1.3, P.z, 0.9, to);
  }

  /** The puff over the fire as a fish comes off it, cooked or burnt, and the fish flying to the cook. */
  cookFx(fire, made, burnt, actor) {
    const g = this.game;
    if (!fire || !actor?.pos) return;
    g.fx.burst(fire.x, fire.y + 0.6, fire.z, burnt ? [0x2a2a2a, 0x6a6a6a, 0xffe0b0] : [0xfff2a0, 0xff8a22, 0xffe0b0], 10, 1.8, burnt ? 0.07 : 0.06, 0.6, 2, 1.4);
    const P = actor.pos;
    if (GOODS[made]) this.flyGood(made, fire.x, fire.y + 0.7, fire.z, P.x, P.y + 1.3, P.z, 0.7, actor === g.player ? null : P);
  }

  /** World 1 says a hunter (this one or another, `actor`) gathered from a shared node: every screen nearby plays it. */
  onGathered(msg, actor) {
    if (!msg || !actor?.pos) return;
    const w = this.game.world;
    const local = nodeByServerId(w, msg.node_id);
    const x = Number(local?.x ?? msg.x);
    const z = Number(local?.z ?? msg.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    // A world tree's node on the server has no height of its own; this screen's world has.
    const y = Number.isFinite(local?.y) ? local.y : (w?.heightAt?.(x, z) ?? (Number.isFinite(Number(msg.y)) ? Number(msg.y) : 0));
    const kind = ['mine', 'chop', 'shear', 'rod', 'net'].includes(msg.kind) ? msg.kind : 'mine';
    if (kind === 'shear') gatherSound(actor === this.game.player ? this.game.audio : actor.game?.audio, 'bleat');
    this.showGot(kind, { x, y, z, type: local?.type || msg.node_type }, actor, msg.id, msg.bonus || null);
  }

  /** Another hunter's level-up or cooking, told by World 1: played on their figure with the same effects. */
  onGatherFx(msg, actor) {
    if (!msg || !actor?.pos) return;
    if (msg.k === 'lvl') {
      const def = LEVEL_SKILLS[msg.id];
      if (def) levelUpFx(this.game, actor.pos, def.color);
    } else if (msg.k === 'cook') {
      // Taken off the rotisserie by hand, from the hunter's own stroke (src/systems/cookSpit.js).
      if (cooksByHand(actor)) return;
      const P = actor.pos;
      let fire = null;
      let bd = 3.8;
      for (const f of this.fires) {
        const d = Math.hypot(f.x - P.x, f.z - P.z);
        if (d < bd) {
          bd = d;
          fire = f;
        }
      }
      if (!fire) {
        // The fire is out of this screen's view: the puff goes just in front of the cook, where it would be.
        const f = actor.facing;
        const x = P.x + (f?.x || 0) * 1.35;
        const z = P.z + (f?.z || 0) * 1.35;
        fire = { x, z, y: this.game.world?.heightAt?.(x, z) ?? P.y };
      }
      this.cookFx(fire, String(msg.id || ''), !!msg.b, actor);
      // The sizzle (or the burn) the cook hears, from their figure's voice (finishCook).
      gatherSound(actor.game?.audio, msg.b ? 'burnt' : 'cooked');
    }
  }

  /* ---------------------------- flying catch visuals ---------------------------- */
  /** A prize flying from where it was won into the hunter (`to`: that hunter's position; the local hunter by default). */
  flyGood(id, x0, y0, z0, x1, y1, z1, dur, to = null) {
    const g = this.game;
    this.models[id] ||= goodsMesh(id, this.mat);
    const mesh = this.models[id].clone();
    const fishish = isFishGood(id);
    mesh.scale.setScalar(fishish ? (id.endsWith('sturgeon') || id.endsWith('tigershark') ? 0.7 : 0.9) : id.endsWith('_logs') ? 0.62 : 0.75);
    g.scene.add(mesh);
    // Its tumble from the spot it was won at, so it turns the same on every screen that sees it fly.
    this.flyers.push({ mesh, x0, y0, z0, x1, y1, z1, t: 0, dur, spin: 4 + 5 * sparkDice(x0, z0, id, 9)(), id, to });
  }

  updateFlyers(dt) {
    const g = this.game;
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      const P = f.to || g.player.pos;
      const ex = P.x;
      const ez = P.z;
      const ey = P.y + 1.3;
      const e = u * u * (3 - 2 * u);
      f.mesh.position.set(f.x0 + (ex - f.x0) * e, f.y0 + (ey - f.y0) * e + Math.sin(u * Math.PI) * 1.5, f.z0 + (ez - f.z0) * e);
      const fishish = isFishGood(f.id);
      f.mesh.rotation.set(u * f.spin * 0.5, u * f.spin, fishish ? Math.sin(u * 14) * 0.6 : 0);
      if (fishish) poseFishingCatch(f.mesh, f.id, u, f.t);
      if (u >= 1) {
        g.fx.burst(ex, ey, ez, f.id.endsWith('ore') ? [0xffd9a0, 0xffffff] : [0xbfeaff, 0xffffff], 7, 2, 0.06, 0.5, -1, 0.8);
        g.scene.remove(f.mesh);
        this.flyers.splice(i, 1);
      }
    }
  }
}

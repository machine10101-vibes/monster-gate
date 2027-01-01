import { RigPass } from './engine/rigPass.js';
import { DEFAULT_PVP_RATING, rankIndex, rankLetter } from './data/pvpRank.js';
import { arrowMark, recoverArrows, tallyArrow } from './data/arrowRecovery.js';
import { buryXp } from './data/skillXp.js';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './style.css';
import './ui/theme.css';
import { gateUp, readyGate } from './ui/entering.js';
import './ui/skin.css';
import './ui/glass.css';
import './ui/charselect.css';
import './ui/hunterHud.css';
import './ui/options.css';
import './ui/coliseum.css';
import './ui/groupFinder.css';
import './ui/tavern.css';
import './ui/vale.css';
import './ui/loginCard.css';
import { SKILL_SLOTS, slotFallback } from './data/skillSlots.js';
import { placedPortals, setPlacedPortals, tomeTownOfNpc } from './data/portals.js';
import { syncPlacedPortals } from './world/teleport.js';
import * as THREE from 'three';
import { World, DETAIL_RADIUS } from './world/world.js';
import { SHADE_LAYER } from './world/copyCull.js';
import { OPEN_GROUND_LOW, reachOf } from './engine/shadowReach.js';
import { Lamps } from './engine/lamps.js';
import { keep, prepare, watchShaders } from './engine/shaderWatch.js';
import { Rehearsal } from './engine/rehearsal.js';
import { Sky } from './world/sky.js';
import { Snowfall } from './world/snowfall.js';
import { Ashfall } from './world/ashfall.js';
import { FX } from './engine/fx.js';
import { clockEvents } from './engine/sparkDice.js';
import { QUALITIES, QUALITY_CHOICE_KEY, QUALITY_KEY, chooseBootQuality, defaultQuality, qualityById, readSavedQuality } from './engine/quality.js';
import { VFX } from './engine/vfx.js';
import { Audio8 } from './engine/audio.js';
import { Input } from './engine/input.js';
import { hideRadiusPx, hideUniforms } from './engine/materials.js';
import { Player } from './entities/player.js';
import { buildHeld } from './entities/humanoid.js';
import { groundArmorMesh, groundItemMesh } from './world/groundItemModel.js';
import { Spawner } from './entities/monsters.js';
import { startStatOverrides } from './net/statLoad.js';
import { RemoteHunter } from './entities/remote.js';
import { Session } from './net/session.js';
import { WorldHold } from './net/worldHold.js';
import { placeReloadBanner } from './ui/buildReload.js';
// World 1 is the game: its view and socket client ship inside the main bundle. Loaded on demand
// they were two more files a join had to wait for (and could fail to fetch after a new publish),
// and until they arrived the hunt read as "World 1 is not connected".
import * as worldViewMod from './net/worldView.js';
import { attachMmo } from './net/mmo.js';
import { acquireAutoAttackTarget, attachDebug, debugToolsAllowed, grantDebugTankLoot, parseCloudShadowFlag, parseMapLabelsFlag, parsePhotoFlag, setDebugAutoAttack, tickDebugAutoAttack, tickDebugTank } from './debug/flags.js';
import { DEBUG_LOOT_ID, isUnsellableGood, markDebugGranted } from './debug/transient.js';
import { oasisAreaName } from './world/desert.js';
import { exchangeAreaName } from './world/exchange.js';
import { attachSocial } from './social/index.js';
import { createAmbient, fillAmbient, npcDetail } from './entities/ambient.js';
import { Crossing, lastContinent } from './world/crossing.js';
import { continentAt } from './world/continents.js';
import { farFolk } from './data/farPlaces.js';
import { HUD, ITEMS, POTION_SHOP } from './ui/hud.js';
import { phoneHudScale } from './ui/hudLayout.js';
import { FirstRun } from './ui/firstRun.js';
import { installRuntimeFaults } from './net/runtimeFaults.js';
import { UNOWNED_STARTER, startingHotbar } from './data/items.js';
import {
  campSearch,
  consumeWorldAuth,
  consumeWorldJoin,
  devLocalHuntAllowed,
  disposeMmoClient,
  enterOnlineWorld,
  fetchWorldHealth,
  hasWorldSessionToken,
  healthzUrl,
  hrefWithSearch,
  isWorldOnline,
  lastWorldMode,
  markWorldJoin,
  onlineSearch,
  paintWorldModePill,
  paintWorldPicker,
  rememberWorldMode,
  remountMmoClient,
  shouldForceWorldPick,
  shouldFreshMmoClient,
  shouldMountOnline,
  signedInWorldContinue,
  worldEntryRoute,
  worldJoinContinue,
  worldPickerState,
  worldServerConfigured,
  worldWsUrl,
} from './net/worldPlay.js';
import { BUILD_ID } from './ui/buildId.js';
import { keptStats, onGraphicsRestored, watchPage } from './engine/graphicsLoss.js';
import { cancelSmithingQueues, interruptHuntWork, smithingDurationMs, startSmithingQueue } from './ui/smithingQueue.js';
import { mountLoading } from './ui/boot.js';
import {
  GL_RESTORE_MS,
  armContextLost,
  defaultGlProbe,
  isWebGLFailure,
  probeWebGL,
  shouldForceNoGL,
  showGlFailIfNeeded,
  showGlFailPanel,
} from './ui/glFail.js';
import { applyWeaponCursor } from './ui/weaponCursor.js';
import { BAG_SLOTS, Progress, goldAmount } from './systems/progress.js';
import { BAG_TOSS_SIT, takeGearForDrop, takeStackForDrop, tossFrom } from './systems/bagDrop.js';
import { GROUND, groundPhase, groundToss } from './data/groundItems.js';
import { Journal } from './systems/journal.js';
import { uuid } from './engine/uuid.js';
import { PAGE_ALIVE_LATE_MS, PLAY_RUN_REFRESH_MS, answerPageAlive, askPageAlive, clearLowOffer, clearPlayRun, markPlayRun, notePlayRunHidden, offerLowerGraphics, pendingLowOffer, playRestartNote, readPlayRun, rememberLowOffer, restartCause } from './systems/playRun.js';
import { askLowGraphics } from './ui/lowGraphicsPrompt.js';
import { killCreditsHunter } from './systems/killCredit.js';
import { Bounties } from './systems/bounties.js';
import { Roster, lookOptions } from './systems/roster.js';
import { cloudClock, sceneClock, worldHour, worldSeconds } from './world/worldClock.js';
import { clockPuffs, seededBurst, seededEmit, seededRng, spotSeed } from './world/ambientClock.js';
import { blocksShield } from './entities/weaponCombat.js';
import { CharacterSelect } from './ui/charselect.js';
import { CLASSES, SKILLS, attrDef, weaponDef } from './data/skills.js';
import { buildProjectileMesh, endProjectile, initProjectile, tickProjectile } from './systems/skillfx.js';
import { rollRareProcs } from './systems/rareProcs.js';
import { onEnchantHit, refreshEnchants, tickEnchants } from './systems/enchanting.js';
import { DISENCHANT_MS, DISENCHANT_POSE_S, gearLevel } from './data/disenchant.js';
import { ESSENCE_BY_ID, essenceGrade } from './data/enchanting.js';
import { disenchantAnim, disenchantBurst, disenchantGradeOf } from './systems/disenchantFx.js';
import { isWorkAnim, workAnim } from './systems/craftWork.js';
import { wornEnchantIds } from './net/hunterFx.js';
import { defeatLine, itemRefs, preference, queueTap, revealBudget, takeTap, validLayout } from './systems/huntPrep.js';
import { castSkill, clearSkillWorld, noteProjectileEnd, petSkill, petStatus, rogueStrike, scaleDmg, setPetMode, skillMods, swapActivePet, skillOnHit, updateSkillWorld } from './systems/skillcast.js';
import { PETS } from './data/pets.js';
import { MOUNTS, mountGearId, rideLevelBlock } from './data/mounts.js';
import { horseReady, warmHorse } from './world/horseModels.js';
import { keyLabel } from './engine/keybinds.js';
import { Catalog } from './ui/catalog.js';
import { Gathering, creditGather } from './systems/gather.js';
import { tickBuryGraves } from './systems/buryFx.js';
import { GOODS, LEVEL_SKILLS } from './data/gathering.js';
import { squareBagWithRecord } from './systems/rewardSync.js';
import { boostedXp } from './data/statOverrides.js';
import { applyResourcePoints, updateGatherSites } from './world/gatherSite.js';
import { rollInstanceRelic } from './data/instanceRelicLoot.js';
import { MONSTERS, MATERIALS, GEAR_DROPS, gearById, gearSalePrice, isMountGear } from './data/catalog.js';
import { boneOf } from './data/bones.js';
import { questSpots } from './data/questPlaces.js';
import { LOOT_MAGNET, PICKUP_REACH, cameraClearDist, objectiveMark } from './systems/huntFeel.js';
import { reqText, unmetReqs } from './data/gearReq.js';
import { ZONE, GATE, GUILD, MINE, TOWN } from './world/terrain.js';
import { OASIS } from './world/desert.js';
import { FALENSTINE } from './data/falenstine.js';
import { MARKET, STOCK_MAX } from './data/market.js';
import { updateCaveTravel, tendCaveDragon, restoreOverworld, enterCave, tendExitGate } from './world/cave.js';
import { updateFalenstine } from './world/falenstineTravel.js';
import { offerVoyage } from './ui/voyage.js';
import { updateCeilingSpikes } from './world/volcanoSpikes.js';
import { updateRift, enterRift, lootRiftChest, leaveRift, tryEnterRift, riftReady, syncRiftFollow } from './world/rift.js';
import {
  accountAddress,
  checkDevice,
  clearAccount,
  markLedgerHandoff,
  consumeTakenNotice,
  createAccount,
  legacyUserId,
  markTakenNotice,
  readAccount,
  SESSION_EXPIRED,
  SESSION_TAKEN,
  signInAccount,
} from './wallet/account.js';
import {
  PASSWORD_UPDATED,
  consumePasswordResetNotice,
  dedicatedResetPasswordHref,
  passwordResetCooldownRemaining,
  requestPasswordReset,
  shouldRedirectBareResetPasswordPath,
} from './wallet/passwordReset.js';
import {
  dedicatedSupportAdminHref,
  shouldRedirectBareSupportAdminPath,
} from './support/routes.js';
import { adminHref, isAdminAccount } from './admin/gate.js';
import { clearSession, inKleverHandoff, isMobile, launchKleverApp, markPrompt, promptIsCooling, shortAddress, showWalletHelp } from './wallet/klever.js';
import { completeKleverHandoff, loginWithKlever, pollKleverHandoff, startKleverHandoff } from './wallet/link.js';
import { UNLINKED_CODE, UNLINKED_HINT } from '../supabase/functions/_shared/linkAuth.js';
import { installMockWallet } from './wallet/mock.js';
import { clearCloudToken, flushCloud, forgetRefusedPrint, huntGuardPrint, isAccountProgressRegressed, logoutCloudFinished, markSaveRefused, readRefusedCopy, resetRefusedSave, SAVE_REFUSED_MSG, SAVE_REGRESSED_MSG, schedulePush, syncHunt } from './wallet/cloud.js';
import { writePendingSave } from './wallet/pendingSave.js';
import { clamp, lerp } from './engine/voxel.js';
import { monsterAudible, shakeFalloff } from './engine/shakeFalloff.js';
import { noteLoot } from './ui/lootFeed.js';
import { hideLootWindow, lootWindowTarget, refreshLootWindow, showLootWindow } from './ui/lootWindow.js';
import { Targeting } from './systems/targeting.js';
import { dropGhostClick, placeUnderRay, pressWorld } from './systems/tapTargets.js';
import { tradeMessage } from './data/trade.js';
import { mountTargetFrame } from './ui/targetFrame.js';
import { armoredDamage, hitChance, splitWhole } from './data/combatStats.js';
import { EVEN_HEALTH, EVEN_SPIRIT, EVEN_STAMINA } from './data/evenFooting.js';
import { exitGameFullscreen, fullscreenSupported, guardTouchZoom, isFullscreen, isIOS, isLandscape as landscapeNow, isTablet, requestGameFullscreen } from './engine/immersive.js';
import { clearRotationRecovery, consumeRotationRecovery, isRotationRecoveryPending, rememberRotationRecovery, screenOrientation } from './engine/rotationRecovery.js';
import { openLegacyBridge, runLegacySaveBridge } from './systems/savebridge.js';
import { INVENTORY_FULL } from './systems/stacks.js';
import { accountMounts, buyMountWithCrypto, ensureMembership, mountStock } from './wallet/membership.js';
import { captureReferralFromUrl } from './referral/capture.js';
import { healCap, scaleHeal } from './data/healing.js';
import './landing/portal.css';
import './landing/showcase.css';
import { Showcase } from './landing/showcase.js';
import { trackVisit } from './site/visit.js';
import { FREE_CAM, clampFreePitch, freeCameraPose, readCameraMode, writeCameraMode, zoomFreeDist } from './engine/cameraMode.js';

// Keep a ?ref= referral code from a shared link before anything else rewrites the address bar.
captureReferralFromUrl();
if (shouldRedirectBareResetPasswordPath()) location.replace(dedicatedResetPasswordHref());
if (shouldRedirectBareSupportAdminPath()) location.replace(dedicatedSupportAdminHref());

/** How long the hunter is seen falling before the faint card, and how long it counts down home. */
const FAINT_FALL_MS = 1600;
/** The fall animation lands at about 1.05s of game time (Player 'dead' pose); never wait past 4s for it. */
const FAINT_FALL_GAME_S = 1.1;
const FAINT_FALL_MAX_MS = 4000;
const FAINT_COUNTDOWN_S = 10;
/** ... and among the others of a Group Finder group, who can help them up. */
const FAINT_GROUP_S = 20;
const CLOUD_AUTOSAVE_MS = 30000;
const CLOUD_PUSH_MIN_MS = 30000;
/** A plain 409 (another save landed first) is merged and resent this many times before giving up. */
const CLOUD_CONFLICT_RETRIES = 2;
const LEAVE_UNSAVED_MSG = 'Your latest progress is not saved to your account. It stays on this device and is offered back when you sign in here again. Press Log out anyway to leave.';
const DEVICE_CHECK_MS = 60000;
/** Bodies stay this long, up to this many at once, and can be looted from this close. */
const BODY_TTL_MS = 300000;
const MAX_BODIES = 20;
const BODY_RANGE = 6;

/** Inside the landing page's tour frame: never leave for the ledger, and report a failed start to the page. */
const inTourFrame = (() => { try { return Showcase.embedded(); } catch { return false; } })();
function tellTourFailed() {
  if (!inTourFrame) return;
  try { window.parent.postMessage({ type: 'mg-tour-failed' }, location.origin); } catch { /* standalone */ }
}
/** The landing draws the tour's loader: the game code has arrived. */
if (inTourFrame) {
  try { window.parent.postMessage({ type: 'mg-tour-progress', p: 0.08, t: 'Waking the world' }, location.origin); } catch { /* standalone */ }
}
let rotationPending = false;
try {
  rotationPending = !inTourFrame && typeof window !== 'undefined'
    && isRotationRecoveryPending(
      globalThis.localStorage,
      screenOrientation(window.innerWidth, window.innerHeight),
    );
} catch { /* unavailable storage means show the normal launch splash */ }
// No page load signs anyone in: an email session saved on an earlier visit is dropped here, so
// every account, the guild master's included, types its email and password again. Kept only when
// Klever rebuilt the page mid-rotation moments after Enter World, and never touched by the tour frame.
if (typeof location !== 'undefined' && !inTourFrame && !rotationPending) clearAccount();
const sendingToLedger = typeof location !== 'undefined' && !inTourFrame && isAdminAccount(readAccount());
if (sendingToLedger) location.replace(adminHref());
const rotationReload = !sendingToLedger && rotationPending;
const loadingScreen = !sendingToLedger && typeof document !== 'undefined'
  ? mountLoading(document, { skip: rotationReload || inTourFrame })
  : null;
/** Paint the WebGL fallback before Game/save-bridge so a hung hop cannot hide it. */
const glDeadAtBoot = !sendingToLedger && typeof document !== 'undefined' && showGlFailIfNeeded({
  probe: defaultGlProbe,
  onSuccess: resumeAfterGlFail,
});
if (glDeadAtBoot) tellTourFailed();

/** sessionStorage, or null where it cannot be used. */
function tabStorage() {
  try { return sessionStorage; } catch { return null; }
}

/** This page's id in its play mark, so a duplicated tab can ask whether the page it was copied from still runs. */
const PAGE_ID = uuid();

/**
 * What the last page on this tab left behind, read once before the game is built: { run, alive, late }. `late`
 * resolves if the page named in the mark answers after the wait (alive then turns true).
 */
let bootRestart = null;
async function readBootRestart() {
  if (bootRestart) return bootRestart;
  const run = inTourFrame ? null : readPlayRun(tabStorage());
  let lateAnswer = () => {};
  const late = new Promise((resolve) => { lateAnswer = resolve; });
  const alive = run?.pid ? await askPageAlive(run.pid, {
    late: PAGE_ALIVE_LATE_MS,
    onLate: () => { if (bootRestart) bootRestart.alive = true; lateAnswer(); },
  }) : false;
  bootRestart = { run, alive, late };
  return bootRestart;
}

/** Chrome unloaded this tab itself (Memory Saver) and reloaded it now: not a crash. */
function pageWasDiscarded() {
  try { return document.wasDiscarded === true; } catch { return false; }
}

/** A PC or laptop, not a phone or tablet: a page that ended here is no sign of a crash (see systems/playRun.js). */
function onComputer() {
  return isDesktopGraphics() && !isIOS() && !isTablet();
}

/** How this page was loaded: navigate, reload, back_forward or prerender ('' where the browser does not say). */
function navigationType() {
  try { return String(performance.getEntriesByType('navigation')?.[0]?.type || ''); } catch { return ''; }
}

/** Set while a boot is in progress. A reload that finds it still set is the iPad crash-restart. */
const BOOT_KEY = 'mg-boot-v2';
function bootWasKilled() {
  try {
    return sessionStorage.getItem(BOOT_KEY) === '1';
  } catch {
    return false;
  }
}

function markBoot() {
  try {
    sessionStorage.setItem(BOOT_KEY, '1');
  } catch {
    /* private mode */
  }
}

function clearBoot() {
  try {
    sessionStorage.removeItem(BOOT_KEY);
  } catch {
    /* private mode */
  }
}

const ZONE_NAMES = {
  [ZONE.TOWN]: ['Village', 'Oakhollow'],
  [ZONE.FIELD]: ['Open Fields', 'Goldenmeadow'],
  [ZONE.FOREST]: ['Fairy Forest', 'Whispering Wood'],
  [ZONE.MOUNTAIN]: ['Mountain Pass', 'Greystone Peaks'],
  [ZONE.WATER]: ['Waters', 'Silverrun River'],
  [ZONE.FARM]: ['Farmland', "Tobin's Farm"],
  [ZONE.GATE]: ['Danger', 'The Monster Gate'],
  [ZONE.MINE]: ['Mine', 'Greyrock Pit'],
  [ZONE.LAKE]: ['Lake', 'Mirrormere'],
  [ZONE.SOUTH]: ['River Vale', 'Southford'],
};


function isDesktopGraphics() {
  try {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches
      && !window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return true;
  }
}

function graphicsSize() {
  try {
    return {
      screenW: window.screen?.width || 0,
      screenH: window.screen?.height || 0,
      innerW: window.innerWidth || 1,
      innerH: window.innerHeight || 1,
    };
  } catch {
    return {};
  }
}

/** Running from the home screen, where the browser bar is already gone. */
function isStandalone() {
  return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || navigator.standalone);
}

/** What to do when this browser cannot go fullscreen (Brave and most iPad browsers other than Safari). */
function fullscreenHelp() {
  if (isIOS() || isTablet())
    return /CriOS|FxiOS|EdgiOS|Brave/i.test(navigator.userAgent) || !/Safari/i.test(navigator.userAgent)
      ? 'This browser cannot go fullscreen on iPad. Open monstergate.online in Safari, tap Share, then Add to Home Screen to play fullscreen.'
      : 'For true fullscreen on iPad: tap Share, then Add to Home Screen, and open Monster Gate from there.';
  return 'This browser would not go fullscreen. Try your browser menu, or press F11.';
}

/** The panels that hold painted pictures and can simply be opened again, after the browser wiped them (Game.repaintPictures). */
const REPAINT_PANELS = ['bag', 'gear', 'forge', 'catalog', 'fletching', 'weaving', 'leatherworking', 'stats', 'map'];

/** A one-off note about this device to the World 1 log (what fullscreen did, for example). */
function sendClientNote(kind, data) {
  try {
    const url = healthzUrl(worldWsUrl(location.search));
    if (!url || sendClientNote[kind]) return;
    sendClientNote[kind] = true;
    const body = JSON.stringify({ note: kind, ...data, ua: navigator.userAgent });
    fetch(url.replace(/\/healthz$/, '/client-error'), { method: 'POST', body, mode: 'cors', keepalive: true }).catch(() => {});
  } catch {
    /* notes must never break the page */
  }
}

/** Send a load failure's stack to the World 1 server log, once, so a device we cannot test on can be traced. */
function sendLoadFault(err) {
  try {
    if (sendLoadFault.sent) return;
    sendLoadFault.sent = true;
    const url = healthzUrl(worldWsUrl(location.search));
    if (!url) return;
    const body = JSON.stringify({
      message: String(err?.message || err).slice(0, 300),
      stack: String(err?.stack || '').slice(0, 2500),
      ua: navigator.userAgent,
      build: document.querySelector('script[type=module][src*="assets/index-"]')?.getAttribute('src') || '',
    });
    fetch(url.replace(/\/healthz$/, '/client-error'), { method: 'POST', body, mode: 'cors', keepalive: true }).catch(() => {});
  } catch {
    /* reporting must never break the page */
  }
}

/** Where an error came from (first stack frame's file and line), so a player's report pinpoints it. */
function faultWhere(err) {
  const line = String(err?.stack || '').split('\n').find((l) => /\.js:\d+/.test(l));
  const m = line && /([\w.-]+\.js):(\d+)(?::(\d+))?/.exec(line);
  return m ? ` (${m[1]}:${m[2]}${m[3] ? ':' + m[3] : ''})` : '';
}

/** How often an open page asks Pages for a newer build, and how soon it retries while the hunter is typing. */
const BUILD_CHECK_MS = 3 * 60 * 1000;
const BUILD_RETRY_MS = 20 * 1000;

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    const killed = bootWasKilled();
    markBoot();
    // The last game page on this tab ended without being left (see systems/playRun.js). Not in the landing's frame.
    this.lastRun = inTourFrame ? null : (bootRestart ? bootRestart.run : readPlayRun(tabStorage()));
    this.runMarkAt = 0;
    if (!inTourFrame) {
      markPlayRun(tabStorage(), 'boot', { hidden: document.hidden, pid: PAGE_ID });
      // Kept on the game: a channel nothing refers to can be collected, and would stop answering.
      this.stopAliveAnswer = answerPageAlive(PAGE_ID);
      window.addEventListener('pagehide', () => clearPlayRun(tabStorage()));
      document.addEventListener('visibilitychange', () => notePlayRunHidden(tabStorage(), document.hidden));
      // Back from the back/forward cache: pagehide cleared the mark, so set it again.
      window.addEventListener('pageshow', (e) => { if (e.persisted) this.markRun(this.started ? 'world' : 'title'); });
      if (this.lastRun) {
        const cause = restartCause(this.lastRun, { discarded: pageWasDiscarded(), alive: !!bootRestart?.alive, computer: onComputer() });
        sendClientNote('play-restart', { ...playRestartNote(this.lastRun), cause, nav: navigationType(), build: BUILD_ID });
      }
    }
    // High until the player picks another preset. A reload does not drop to Low.
    this.safeBoot = isIOS() || isTablet() || !isDesktopGraphics() || killed;
    const savedQuality = readSavedQuality(typeof localStorage !== 'undefined' ? localStorage : null);
    const bootQuality = chooseBootQuality({
      saved: savedQuality,
      safeBoot: this.safeBoot,
      killed,
      size: graphicsSize(),
    });
    // The landing page's 3D tour is the site's showcase: it always draws at full High quality.
    // Gameplay stays on the player's preset, or High, and never drops the picture on its own.
    // The light tour (see Showcase.liteTour) is the one exception: Low, and the light renderer.
    this.tourLite = Showcase.liteTour();
    this.showcaseHigh = Showcase.embedded() && !this.tourLite;
    this.heavyBoot = this.showcaseHigh ? false : (this.tourLite || bootQuality.light);
    this.lightBoot = this.showcaseHigh ? false : (this.tourLite || bootQuality.light);
    this.quality = this.showcaseHigh ? defaultQuality() : (this.tourLite ? { ...qualityById('low') } : bootQuality.quality);
    this.bootFrames = 0;
    this.hud = new HUD();
    this.audio = new Audio8();
    this.input = new Input(this.canvas);
    this.hud.paintKeyLabels(this);
    this.input.canTabCamera = () => this.started && !this.uiBlocking && !this.hud?.panelOpen;
    // Right-click on a slain monster's body opens its loot; anywhere else it is still the evade.
    this.input.onSecondary = (x, y) => this.started && !this.uiBlocking && (this.rightClickBody(x, y) || this.rightClickStation(x, y) || this.targeting.rightClick(x, y));
    // Clicking a monster, a townsperson or a hunter targets it (portrait and health bar beside the hunter's own).
    this.targeting = new Targeting(this);
    this.targetFrame = mountTargetFrame(this);
    // A click or a tap reaches everything that can be targeted or used (src/systems/tapTargets.js).
    this.input.onPrimary = (x, y, tap = false) => {
      this.spotClicked = false;
      if (!this.started || this.uiBlocking) return;
      const got = pressWorld(this, x, y, tap);
      if (tap && this.uiBlocking) dropGhostClick();
      this.spotClicked = !tap && got === 'fish';
    };
    this.hud.layoutHud();
    this.syncPublishedBuild();
    this.watchPublishedBuild();
    this.time = 0;
    this.hitstopT = 0;
    this.worldHold = new WorldHold(this);
    this.capacitySolo = false;
    this.punchAmt = 0;
    this.slowT = 0;
    this.slowK = 1;
    this.shakeAmt = 0;
    this.monsters = [];
    // Bodies of slain monsters that still have loot on them, and World 1 bodies announced before the monster dies.
    this.corpses = [];
    this.serverCorpses = new Map();
    this.projectiles = [];
    this.pickups = [];
    this.gold = 0;
    this.kills = 0;
    // The Gate hunt ladder: how many hunts are done (0-6). It is not Hunter rank, which is PvP-only (pvpRank).
    this.huntStep = 0;
    this.quest = { text: 'Slay 5 Gate monsters', n: 0, total: 5 };
    this.baseItems = startingHotbar();
    this.items = this.baseItems.slice();
    this.progress = new Progress();
    // Mirror what this hunter uses, sells or drops onto World 1, so the Exchange never sells what is gone.
    this.progress.onLevel = () => this.syncVitals();
    this.progress.onSpend = (kind, id, n) => {
      if (!this.marketApplying && !this.worldGoldApplying) this.mmo?.reportSpend?.(kind, id, n);
    };
    // Gold earned in this game (quests, bounties, sales, pickups) is told to World 1 as well, so its record
    // of this hunter holds the same purse. Gold World 1 itself paid or took is not told back (worldGold).
    this.progress.onEarn = (n) => {
      if (!this.marketApplying && !this.worldGoldApplying) this.mmo?.reportEarn?.(n);
    };
    this.journal = new Journal(this.progress);
    // Forging, enchanting, lighting a fire and the like can each be a quest step (src/data/questActs.js).
    this.progress.onAct = (name, n, detail) => { if (this.started) this.applyJournal(this.journal.onAct(name, n, detail)); };
    this.bounties = new Bounties(this.progress);
    this.journalT = 0;
    this.talkScript = null;
    this.talkQuest = false;
    this.gold = this.progress.gold;
    for (const it of this.items) if (it.kind === 'use' && this.progress.hasStock(it.id)) it.count = this.progress.stock(it.id);
    this.catalog = new Catalog(this);
    this.discoverT = 0;
    this.sel = 0;
    this.started = false;
    this.photoMode = false;
    this.zone = -1;
    this.forestAmt = 0;
    this.resScale = 1;
    this.talkNpc = null;
    this.remotes = new Map();
    this.net = new Session(this);
    this.net.onChange = () => this.refreshWaygate();
    this.waygateNear = false;
    this.waygateHinted = false;
    this.portalNear = false;
    this.portalHinted = false;
    this.guestBound = false;
    this.parkedHunt = null;
    this.wallet = null;
    this.roster = null;
    this.character = null;
    this.walletBusy = false;
    this.walletNote = '';
    this.cloudState = 'off';
    this.cloudSyncing = false;
    this.cloudConflict = false;
    this.cloudGate = null;
    this.autosaveTimer = 0;
    this.deviceTimer = 0;
    this.autosaveMs = CLOUD_AUTOSAVE_MS;
    this.lastCloudPushAt = 0;
    this.cloudPushTimer = 0;
    this.cloudFailAt = 0;
    this.cloudSavedAt = 0;
    this.cloudReachable = false;
    this.staffRole = '';
    this.saveAcc = 0;
    this.accountWatch = false;
    this.cam = {
      yaw: Math.PI * 0.08, targetYaw: Math.PI * 0.08, pitch: 0.92, dist: 20, targetDist: 20, pos: new THREE.Vector3(), look: new THREE.Vector3(),
      // The free orbit camera (Options -> Controls -> Camera): its own distance and tilt; the yaw is shared.
      freeDist: FREE_CAM.defaultDist, targetFreeDist: FREE_CAM.defaultDist, freePitch: FREE_CAM.defaultPitch, targetFreePitch: FREE_CAM.defaultPitch,
    };
    this.cameraMode = readCameraMode();
    this.camFirstPerson = false;
    this.uiBlocking = false;

    if (!this.initRenderer()) {
      this.glFailed = true;
      return;
    }
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.3, 240);
    this.tmpV = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.bindImmersive();
    this.charSelect = new CharacterSelect(this);
  }

  initRenderer() {
    // iPad Safari and Brave reload the tab when the framebuffer peaks at the end of loading.
    // No multisample buffer, and no preserved backbuffer, on that browser.
    const scratch = typeof document !== 'undefined' ? document.createElement('canvas') : this.canvas;
    const probe = probeWebGL(scratch, { force: shouldForceNoGL() });
    if (!probe.ok) {
      showBootGlFail();
      return false;
    }
    try {
      const lite = this.lightBoot;
      const debugShot = typeof location !== 'undefined' && /(?:^|[?&])debug=1(?:&|$)/.test(location.search);
      const r = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !lite,
        alpha: false,
        powerPreference: lite ? 'default' : 'high-performance',
        preserveDrawingBuffer: debugShot,
      });
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.toneMapping = THREE.AgXToneMapping;
      r.toneMappingExposure = 1.05;
      r.setClearColor(0x0b0d10, 1);
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFShadowMap;
      const draw = r.renderBufferDirect.bind(r);
      r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
        if (!material || typeof material.onBeforeCompile !== 'function') {
          if (!this._loggedMissingMat) {
            this._loggedMissingMat = true;
            console.warn('MG missing material error', object?.type, object?.name || '', object?.parent?.name || '');
          }
          return;
        }
        try {
          return draw(camera, scene, geometry, material, object, group);
        } catch (err) {
          if (!this._loggedMissingMat) {
            this._loggedMissingMat = true;
            console.warn('MG rbd throw error', object?.type, object?.name || '', object?.parent?.name || '', material?.type || '', err?.message || err);
          }
          return;
        }
      };
      this.renderer = r;
      r.debug.checkShaderErrors = true;
      const gl = r.getContext();
      const watch = watchShaders(gl);
      if (typeof window !== 'undefined') {
        Object.defineProperty(window, '__mgShaderErrors', { configurable: true, get: () => watch.errors });
        Object.defineProperty(window, '__mgShaderStatus', { configurable: true, get: () => watch.status });
      }
      r.debug.onShaderError = (ctx, program, vs, fs) => {
        watch.report({
          kind: 'three',
          vsOk: ctx.getShaderParameter(vs, ctx.COMPILE_STATUS),
          fsOk: ctx.getShaderParameter(fs, ctx.COMPILE_STATUS),
          linked: ctx.getProgramParameter(program, ctx.LINK_STATUS),
          vs: ctx.getShaderInfoLog(vs),
          fs: ctx.getShaderInfoLog(fs),
          prog: ctx.getProgramInfoLog(program),
        });
      };
      this.glWatch = armContextLost(this.canvas, {
        onFail: () => showBootGlFail(),
      });
      this.watchGraphics();
      return true;
    } catch {
      showBootGlFail();
      return false;
    }
  }

  /** Meshes built with a missing material crash WebGLProgram on onBeforeCompile. */
  hideBrokenMeshes() {
    const fallback = this._missingMat || (this._missingMat = new THREE.MeshBasicMaterial({ visible: false, fog: true }));
    const ok = (m) => !!(m && typeof m.onBeforeCompile === 'function');
    let fixed = 0;
    const visit = (o) => {
      if (o.customDepthMaterial === null) o.customDepthMaterial = undefined;
      if (o.customDistanceMaterial === null) o.customDistanceMaterial = undefined;
      if (!(o.isMesh || o.isInstancedMesh || o.isPoints || o.isLine || o.isSprite)) return;
      const m = o.material;
      if (Array.isArray(m)) {
        for (let i = 0; i < m.length; i++) {
          if (!ok(m[i])) {
            m[i] = fallback;
            fixed++;
            o.visible = false;
          }
        }
      } else if (!ok(m)) {
        o.material = fallback;
        o.visible = false;
        fixed++;
        console.warn('MG missing material error', o.type, o.name || '', o.parent?.name || '');
      }
    };
    this.scene?.traverse(visit);
    this.world?.group?.traverse(visit);
    for (const den of this.world?.dens || []) den.group.traverse(visit);
    this.world?.rift?.group?.traverse(visit);
    this.world?.colosseum?.group?.traverse(visit);
    for (const row of this.world?.parked || []) row.obj?.traverse?.(visit);
    if (fixed) console.warn('MG missing material error fixed', fixed);
    return fixed;
  }

  /** Say what broke, once, on the loading screen or the character camp. */
  reportFault(err) {
    const message = (err && err.message) || String(err || 'The game hit an error.');
    if (this.faultText === message) return;
    this.faultText = message;
    console.error(err);
    const loading = document.getElementById('loading');
    const text = document.getElementById('load-text');
    if (loading && text && !loading.classList.contains('hidden')) {
      text.textContent = 'Failed to load: ' + message + faultWhere(err);
      sendLoadFault(err);
    }
    if (this.charSelect?.active) this.charSelect.note(message, true, true);
    else this.hud?.toast?.(message, 6000);
  }

  /** Hide the live world while the character camp is on screen so a phone draws one scene. */
  parkWorld() {
    if (this.campParked || !this.world?.group) return;
    const hide = (obj) => {
      if (!obj) return null;
      const visible = obj.visible;
      obj.visible = false;
      return { obj, visible };
    };
    const hideEach = (list) => (list || []).map((item) => hide(item?.obj)).filter(Boolean);
    const quiet = !!(this.input?.touch || this.quality?.id === 'low');
    const shadows = !!this.renderer?.shadowMap.enabled;
    if (quiet && this.renderer) {
      this.renderer.shadowMap.enabled = false;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.campParked = {
      quiet,
      shadows,
      singles: [
        hide(this.world.group),
        ...(this.world.dens || []).map((den) => hide(den.group)),
        hide(this.player?.obj),
        hide(this.snowfall?.points),
        hide(this.ashfall?.points),
        hide(this.fx?.motes),
        hide(this.fx?.gateMotes),
      ].filter(Boolean),
      crowds: [
        ...hideEach(this.monsters),
        ...hideEach(this.ambient?.npcs),
        ...hideEach(this.ambient?.fowl),
        ...hideEach(this.ambient?.butterflies),
      ],
    };
  }

  /** Before each picture of the world, for whichever camera takes it: leave out the props and shadows it cannot show. */
  drawWhatShows() {
    const sun = this.sky.sun;
    const reach = reachOf(sun);
    const view = new THREE.Frustum();
    const seen = new THREE.Matrix4();
    const lamps = new Lamps();
    sun.shadow.camera.layers.enable(SHADE_LAYER);
    this.scene.onBeforeRender = (renderer, scene, camera) => {
      view.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
      lamps.follow(scene, view);
      // Only the open world's lowest ground is known; a den may lie at any height.
      reach.floor = this.world.realm === 'over' ? OPEN_GROUND_LOW : -Infinity;
      const shadows = renderer.shadowMap.enabled && sun.castShadow && sun.visible;
      if (shadows) sun.shadow.updateMatrices(sun, camera);
      if (this.world.group.visible) this.world.copies.follow(scene, camera, view, shadows ? reach : null);
    };
  }

  /** Get every skill's effects ready, a little per frame, while the hunter signs in. */
  rehearse() {
    try {
      this.rehearsal = new Rehearsal(this);
    } catch (err) {
      // It is only a head start: a skill cast without it is made ready when it is first seen.
      console.warn('skills were not rehearsed', err);
    }
  }

  /** Have the graphics card make ready whatever the scene now holds, while a loading page is up. */
  async prepareLook(patience) {
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    // The lamps as they will be: the materials are made for their number.
    this.scene.onBeforeRender(this.renderer, this.scene, this.camera);
    await prepare(this.renderer, [this.scene, ...(this.world.parked || []).map((row) => row.obj)], this.camera, this.scene, patience);
  }

  /** Have these made ready before they are first seen (Player.shades). */
  readyLook(objects) {
    prepare(this.renderer, objects, this.camera, this.scene);
  }

  unparkWorld() {
    const held = this.campParked;
    if (!held) return;
    this.campParked = null;
    for (const row of held.singles) if (row.obj) row.obj.visible = row.visible;
    for (const row of held.crowds) if (row.obj) row.obj.visible = row.visible;
    if (held.quiet && this.renderer) {
      this.renderer.shadowMap.enabled = held.shadows;
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  async load() {
    const fill = document.getElementById('load-fill');
    const text = document.getElementById('load-text');
    const embedTour = Showcase.embedded();
    const progress = (p, t) => {
      // On the landing page's frame the parent draws the loader.
      if (embedTour) {
        try { window.parent.postMessage({ type: 'mg-tour-progress', p, t }, location.origin); } catch { /* standalone */ }
      }
      if (loadingScreen) loadingScreen.setProgress(p, t);
      else {
        if (fill) fill.style.width = Math.round(p * 100) + '%';
        if (text) text.textContent = t;
      }
    };
    // Paint a visible loading state before synchronous world setup begins.
    // Klever's Android WebView can otherwise leave the bar looking idle until
    // the first generation milestone several frames into the build.
    progress(0.06, 'Preparing the world');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    this.world = new World(this.quality);
    // The world's own steps fill the bar to 90%; waking the villagers and the first frame finish it (never back down).
    // Only the continent the hunter was last on; the other is made when they go there (crossing.js). The tour is of Noreldin.
    this.crossing = new Crossing(this);
    await this.world.build((p, t) => progress(Math.min(0.9, p), t), { first: Showcase.embedded() ? 'noreldin' : lastContinent() });
    this.scene.add(this.world.group);
    for (const den of this.world.dens) this.scene.add(den.group);
    if (this.world.rift) this.scene.add(this.world.rift.group);
    if (this.world.colosseum) this.scene.add(this.world.colosseum.group);
    this.sky = new Sky(this.scene, this.quality);
    this.drawWhatShows();
    this.rigPass = new RigPass();
    this.sky.cloudShadowStrong = parseCloudShadowFlag(location.search, this);
    this.snowfall = new Snowfall(this.scene);
    this.ashfall = new Ashfall(this.scene);
    this.chill = 0;
    this.ember = 0;
    this.fx = new FX(this.scene, this.quality);
    this.vfx = new VFX(this);
    this.fx.vfx = this.vfx;
    this.gather = new Gathering(this);
    this.player = new Player(this);
    this.spawner = new Spawner(this);
    if (this.safeBoot) {
      this.syncViewDistance();
      this.world.parkBeyond(this.player.pos.x, this.player.pos.z, Math.min(96, this.viewDistance()));
      this.world.streamRadius = this.viewDistance();
      this.ambient = { npcs: [], fowl: [], butterflies: [] };
      this.wakeWorld = true;
    }
    progress(0.95, 'Waking the villagers');
    await new Promise((r) => requestAnimationFrame(r));
    if (!this.safeBoot) {
      this.ambient = createAmbient(this);
      this.spawner.populate();
    }

    this.takeOffUnmetGear();
    this.applyGear(true);
    this.restoreItemHotbar();
    this.hud.buildHotbar(this.items, (i) => this.onHotbar(i), (i) => this.hud.openPanel('bag', this, { assignSlot: i }));
    this.selectInitialHotbarSlot();
    this.refreshHud(true);
    this.syncViewDistance();
    const startX = this.player?.pos?.x ?? 72;
    const startZ = this.player?.pos?.z ?? 73;
    this.world.parkBeyond(startX, startZ, this.viewDistance());
    this.world.streamRadius = this.viewDistance();

    this.snapCamera();
    this.hud.drawMinimap(this.world, this.player.pos.x, this.player.pos.z, this.player.yaw, [], [], 0);
    this.bindUI();
    progress(0.98, 'Ready');
    // Every fresh page boot returns to the login gate. Do not silently restore
    // a saved email session here: that skips the required login step and can
    // drop returning players straight into the character/world flow.
    // (Not in the landing page's frame: a visitor there has not asked to sign out of anything.)
    if (!Showcase.embedded()) clearSession();
    this.refreshWalletUi();
    const resetNotice = consumePasswordResetNotice();
    const resetOk = typeof location !== 'undefined' && new URLSearchParams(location.search).get('reset') === 'ok';
    const taken = consumeTakenNotice();
    if ((resetNotice || resetOk) && !this.wallet) {
      this.openAccount('signin');
      const status = document.getElementById('wallet-status');
      if (status) status.textContent = resetNotice || PASSWORD_UPDATED;
      if (resetOk && typeof history !== 'undefined') {
        try {
          const next = new URL(location.href);
          next.searchParams.delete('reset');
          const search = next.searchParams.toString();
          history.replaceState(null, '', `${next.pathname}${search ? `?${search}` : ''}${next.hash}`);
        } catch { /* keep ?reset=ok */ }
      }
    } else if (taken && !this.wallet) {
      const status = document.getElementById('wallet-status');
      if (status) status.textContent = taken;
    }
    this.applyQuality();
    this.hideBrokenMeshes();
    await this.prepareLook();
    progress(1, 'Ready');

    if (loadingScreen) await loadingScreen.dismiss();
    else document.getElementById('loading')?.classList.add('hidden');
    // The landing page's frame shows the world and casts nothing.
    if (!Showcase.embedded()) this.rehearse();

    // Klever can recreate its Android WebView during a physical rotation. Only
    // restore a hunt when Enter World was tapped moments earlier and the
    // orientation actually changed; ordinary launches still stop at login.
    const rotationRecovery = Showcase.embedded() ? null : consumeRotationRecovery(
      localStorage,
      screenOrientation(window.innerWidth, window.innerHeight),
    );
    if (rotationRecovery) {
      const account = readAccount();
      if (account) {
        await this.applyWallet(account);
        const selected = this.roster?.get(rotationRecovery.characterId);
        if (selected) this.enterWorld(selected);
      }
    }
    consumeWorldAuth();
    if (shouldForceWorldPick() && !this.started) this.showWorldPicker({ force: true });
    this.showcase = new Showcase(this);
    if (this.started) document.getElementById('title')?.classList.add('hidden');
    else if (!this.charSelect.active) {
      // The beta tour greets a plain visit; "Enter the Gate" lands on the title card (Play, Create an account); Play opens the login.
      // A ?signin=1 link (the landing's "Already have an account? Sign in") skips straight to the sign-in form.
      const params = new URLSearchParams(location.search);
      const wantsSignin = params.has('signin');
      if (!(Showcase.wanted() && this.world?.realm === 'over' && this.showcase.open())) document.getElementById('title').classList.remove('hidden');
      if (Showcase.embedded() && !this.showcase.active) tellTourFailed();
      if (wantsSignin) {
        this.openAccount('signin');
        params.delete('signin');
        const search = params.toString();
        try { history.replaceState({}, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`); }
        catch { /* the sign-in panel is already open */ }
      }
    }
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  async start() {
    if (this.started) return;
    if (!this.wallet?.address || this.cloudSyncing || !this.character) return;
    if (this.wallet.kind !== 'guest' && !this.membershipGatePassed) {
      if (this.membershipChecking) return;
      this.membershipChecking = true;
      try {
        const account = readAccount();
        if ((this.wallet?.kind !== 'email' || !account?.userId || this.wallet.userId !== account.userId || !account?.accessToken)) {
          this.openSocialSignIn();
          return;
        }
        const allowed = await ensureMembership(account, this);
        if (!allowed || this.started) return;
        this.membershipGatePassed = true;
      } finally {
        this.membershipChecking = false;
      }
    }
    // Online-only: a hunt is always on World 1. The one exception is the developer-only local
    // hunt, which a production build can never start.
    if (!this.requireWorldOne()) return;
    if (this.wallet.kind === 'guest') this.cloudState = 'off';
    document.body.classList.add('hunting');
    // `selecting` hides the damage numbers and nameplates; it belongs to the character camp only.
    if (!this.charSelect?.active) document.body.classList.remove('selecting');
    if (this.input.touch && (this.isLandscape() || isTablet())) {
      // Avoid requesting a native orientation lock during the first world entry.
      // Some Android in-app WebViews restart their renderer while changing orientation.
      this.enterImmersive({ gesture: false, lock: false });
    }
    this.started = true;
    readyGate();
    if (typeof window !== 'undefined') {
      window.__mgHuntStarted = true;
      if (window.__mgPendingBuild) this.offerBuildReload(window.__mgPendingBuild);
    }
    this.ensureWorldConnection?.();
    if (!this.localHunt()) void this.ensureOnlineClient();
    // Keep the one-shot splash marker for this tab so auth/session reloads do not replay it.
    if (this.wakeWorld) {
      this.wakeWorld = false;
      this.ambient = createAmbient(this);
      this.spawner.populate(true);
    }
    this.audio.unlock();
    this.cam.targetDist = 18;
    document.getElementById('title').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    const returning = this.restoreHunter(true);
    if (this.world.realm === 'cave') this.hud.banner(this.world.den.banner[0], this.world.den.banner[1], 3200);
    else if (returning) this.hud.banner('Welcome back', this.character.name, 3200);
    else {
      this.hud.banner('Village', 'Oakhollow', 3600);
      setTimeout(() => this.hud.toast('A Monster Gate has opened in the northern forest!', 4200), 3700);
      // A new hunter's first time in the world on this device: a short, skippable tutorial.
      if (!this.firstRun) this.firstRun = new FirstRun(this);
      this.firstRun.start();
    }
    this.audio.select();
    this.watchAccount();
  }

  rebindFromProgress() {
    this.journal?.rebind();
    this.bounties?.rebind();
    // Every hunter comes into the world on foot: a horse ridden by the last one does not carry over.
    if (this.player?.mountKind) this.player.setMount(null, true);
    this.horseWarm = null;
    this.gold = this.progress.gold;
    this.baseItems = startingHotbar();
    this.items = this.baseItems.slice();
    for (const it of this.items) if (it.kind === 'use' && this.progress.hasStock(it.id)) it.count = this.progress.stock(it.id);
    this.takeOffUnmetGear();
    this.applyGear(true);
    this.restoreItemHotbar();
    this.hud.buildHotbar(this.items, (i) => this.onHotbar(i), (i) => this.hud.openPanel('bag', this, { assignSlot: i }));
    this.selectInitialHotbarSlot();
    this.refreshHud(true);
  }

  onPushed(result, session = this.wallet) {
    if (!result || (session && this.wallet !== session)) return;
    if (result.taken) {
      this.dropTakenAccount(result.message);
      return;
    }
    if (result.expired) {
      this.dropExpiredAccount();
      return;
    }
    // A newer snapshot replaced this one in the queue and reports for itself.
    if (result.superseded) return;
    if (result.conflict) {
      const regressed = isAccountProgressRegressed(result);
      if (regressed) {
        // Keep sending later once the hunt actually changes. Do not retry the same payload.
        this.cloudReachable = false;
        this.cloudConflict = false;
        if (!result.refused && !this.saveRegressedTold) {
          this.saveRegressedTold = true;
          this.hud?.toast(SAVE_REGRESSED_MSG, 6200);
        }
      } else if ((Number(result.conflictRetry) || 0) < CLOUD_CONFLICT_RETRIES && this.roster && this.wallet === session) {
        // Another save landed first (another tab, device or World 1). Fold it in and send again.
        const tries = (Number(result.conflictRetry) || 0) + 1;
        this.mergeStoredHunt(result.progress);
        const pushTicket = this.pendingPush;
        schedulePush(session, this.roster.data, (next) => this.onPushed({ ...next, conflictRetry: tries, pushTicket }, session));
        flushCloud();
        return;
      } else {
        this.cloudReachable = false;
        this.cloudConflict = true;
        if (this.roster) markSaveRefused(session, this.roster.data);
        this.hud?.toast(SAVE_REFUSED_MSG, 5200);
      }
      this.paintCloudStatus();
      return;
    }
    if (result.error) {
      this.cloudReachable = false;
      this.noteCloudFailure();
      this.paintCloudStatus();
      return;
    }
    if (result.revision && this.roster) this.roster.revision = result.revision;
    // A confirmed account-save response is stronger evidence than a previous
    // transient sync failure; keep the account-save indicator in sync.
    this.cloudState = 'on';
    this.cloudReachable = true;
    this.cloudSavedAt = Number(result.savedAt) || Date.now();
    this.lastConfirmedPush = Date.now();
    if (result.pushTicket === this.pendingPush) this.pendingPush = null;
    this.cloudRevision = Number(result.revision) || this.cloudRevision || 0;
    if (result.progress && this.roster?.mergeFrom) {
      const outcome = this.roster.mergeFrom(result.progress);
      const activeReplaced = !!(this.character && outcome.replacedIds?.includes(this.character.id));
      if (activeReplaced && this.started) this.adoptActiveHunt();
      else if (this.charSelect?.active) this.charSelect.refresh();
      if (outcome.push && !result.retried && this.wallet && this.cloudState === 'on' && !activeReplaced) {
        const session = this.wallet;
        const pushTicket = this.pendingPush = {};
        schedulePush(session, this.roster.data, (next) => this.onPushed({ ...next, retried: true, pushTicket }, session));
        flushCloud();
      }
    }
    this.paintCloudStatus();
  }

  /**
   * A plain 409: the account holds a save this device has not seen. Each character keeps its newer
   * hunt, then the roster is stamped now so the merged hunt can be sent again.
   */
  mergeStoredHunt(stored) {
    if (!this.roster) return;
    if (stored && typeof stored === 'object' && this.roster.mergeFrom) {
      const outcome = this.roster.mergeFrom(stored);
      const activeReplaced = !!(this.character && outcome.replacedIds?.includes(this.character.id));
      if (activeReplaced && this.started) this.adoptActiveHunt();
      else if (this.charSelect?.active) this.charSelect.refresh();
    }
    this.roster.touch(Date.now());
    this.roster.save();
  }

  /**
   * The account refused a hunt from this device earlier and the copy was kept here. Offer it once
   * after sign-in. Loading it puts it back on this device (the account guard may still refuse it);
   * declining drops the device copy and keeps the account's hunt.
   */
  offerRefusedCopy(session, copy) {
    if (!copy?.data || !this.roster || this.wallet !== session) return;
    // The roster on this device already is that hunt: nothing to offer. The copy stays as the refusal mark.
    if (copy.print && huntGuardPrint(this.roster.data) === copy.print) return;
    const when = copy.at ? new Date(copy.at).toLocaleString() : 'earlier';
    const ask = 'This device kept a hunt that your account refused to save (' + when + ').\n\n'
      + 'OK: load the hunt kept on this device.\n'
      + 'Cancel: keep the hunt saved to your account and delete the device copy.';
    let load = null;
    try {
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') load = !!window.confirm(ask);
    } catch { load = null; }
    // No dialog here: keep the copy for the next sign-in rather than decide for the player.
    if (load === null) return;
    if (!load) {
      resetRefusedSave(session);
      return;
    }
    // Stamp the kept hunts now, so merging with the account's copy does not swap them straight back.
    const now = Date.now();
    const data = JSON.parse(JSON.stringify(copy.data));
    data.savedAt = now;
    for (const c of Array.isArray(data.roster?.chars) ? data.roster.chars : []) {
      if (c?.hunt && typeof c.hunt === 'object') c.hunt.savedAt = now;
    }
    this.roster.loadRaw(data);
    this.roster.save();
    if (this.charSelect?.active) this.charSelect.refresh();
    this.hud?.toast('Loaded the hunt kept on this device. It is not saved to your account yet.', 6200);
  }

  cloudStatusText() {
    if (!this.wallet) return '';
    if (this.wallet.kind === 'guest') return 'Developer local hunt. Saved on this device only.';
    if (this.cloudSyncing) return 'Opening the hunt saved to your account…';
    if (this.cloudConflict) return 'Save conflict · device copy pending';
    if (this.cloudState === 'on' && this.cloudReachable) {
      const stamp = this.lastConfirmedPush ? ' · ' + new Date(this.lastConfirmedPush).toLocaleTimeString() : '';
      return this.pendingPush ? 'Account save pending' + (stamp ? ' · last confirmed' + stamp : '') : 'Saved to your account' + stamp;
    }
    return 'Saved on this device — awaiting database sync';
  }

  paintCloudStatus() {
    const el = document.getElementById('cs-save');
    if (el) el.textContent = this.cloudStatusText();
    const row = document.getElementById('set-cloud');
    if (row) row.textContent = this.cloudStatusText();
  }

  /** The guild record has a newer copy of the hunter who is in the world. Use it. */
  adoptActiveHunt() {
    if (!this.character || !this.roster) return;
    const hunt = this.roster.hunt(this.character.id);
    if (!hunt) return;
    this.progress.loadRaw(hunt);
    this.progress.save(false);
    this.rebindFromProgress();
    this.restoreHunter();
    const noun = this.wallet?.kind === 'email' ? 'account' : 'wallet';
    this.hud?.toast(`Loaded the newer hunt saved to this ${noun}.`, 3600);
  }

  noteCloudFailure() {
    if (!this.started) return;
    const now = Date.now();
    if (now - this.cloudFailAt < 60000) return;
    this.cloudFailAt = now;
    const noun = this.wallet?.kind === 'email' ? 'account' : 'wallet';
    this.hud?.toast(`Progress is saved on this device. It could not reach the ${noun} just now.`, 3600);
  }

  bindCloudPush() {
    if (this.wallet?.kind === 'guest') {
      this.progress.onCloud = null;
      this.stopAutosave();
      return;
    }
    this.progress.onCloud = (data) => {
      if (!this.roster || !this.wallet) return;
      this.roster.touch(data.savedAt);
      this.roster.save();
      this.scheduleAccountSave();
    };
    this.startAutosave();
  }

  /** Change-driven account saves, at most once per CLOUD_PUSH_MIN_MS. Logout / hide pass force. */
  scheduleAccountSave({ force = false, keepalive = false } = {}) {
    if (!this.wallet || this.wallet.kind === 'guest' || !this.roster) return;
    if (this.cloudSyncing || this.cloudConflict || this.cloudState !== 'on') return;
    const session = this.wallet;
    const now = Date.now();
    this.pendingPush = {};
    if (typeof document !== 'undefined') this.paintCloudStatus?.();
    const wait = force ? 0 : Math.max(0, CLOUD_PUSH_MIN_MS - (now - (this.lastCloudPushAt || 0)));
    if (!force && wait > 0) {
      if (!this.cloudPushTimer) {
        this.cloudPushTimer = setTimeout(() => {
          this.cloudPushTimer = 0;
          this.scheduleAccountSave({ force: true, keepalive });
        }, wait);
      }
      return;
    }
    if (this.cloudPushTimer) {
      clearTimeout(this.cloudPushTimer);
      this.cloudPushTimer = 0;
    }
    this.lastCloudPushAt = now;
    const pushTicket = this.pendingPush;
    schedulePush(session, this.roster.data, (result) => this.onPushed(result && { ...result, pushTicket }, session));
    flushCloud({ keepalive: keepalive === true });
  }

  /**
   * Tab hide / close: write the hunt locally first (tagged with the last accepted
   * cloud revision/savedAt), then try a keepalive upload. The local copy is not
   * trusted on the next login unless that cloud base is unchanged.
   */
  checkpointTabClose() {
    if (this.started) this.captureHunter();
    this.roster?.save();
    if (this.wallet?.kind === 'email' && this.roster) {
      writePendingSave(this.wallet, this.roster.data, {
        base: {
          revision: this.cloudRevision || this.roster.revision || 0,
          savedAt: this.cloudSavedAt || 0,
        },
        buildId: BUILD_ID,
      });
    }
    this.scheduleAccountSave({ force: true, keepalive: true });
  }

  startAutosave() {
    this.stopAutosave();
    this.autosaveTimer = setInterval(() => {
      this.autosaveCloud();
    }, this.autosaveMs);
    this.startDeviceWatch();
  }

  stopAutosave() {
    if (this.autosaveTimer) clearInterval(this.autosaveTimer);
    this.autosaveTimer = 0;
    if (this.cloudPushTimer) clearTimeout(this.cloudPushTimer);
    this.cloudPushTimer = 0;
    this.stopDeviceWatch();
  }

  startDeviceWatch() {
    this.stopDeviceWatch();
    if (this.wallet?.kind !== 'email' || !this.wallet.accessToken) return;
    this.deviceTimer = setInterval(() => {
      this.watchDevice();
    }, DEVICE_CHECK_MS);
    this.onDeviceFocus = () => this.watchDevice();
    this.onDeviceVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') this.watchDevice();
    };
    if (typeof window !== 'undefined') window.addEventListener('focus', this.onDeviceFocus);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onDeviceVisible);
    this.watchDevice();
  }

  stopDeviceWatch() {
    if (this.deviceTimer) clearInterval(this.deviceTimer);
    this.deviceTimer = 0;
    if (this.onDeviceFocus && typeof window !== 'undefined') {
      window.removeEventListener('focus', this.onDeviceFocus);
    }
    if (this.onDeviceVisible && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onDeviceVisible);
    }
    this.onDeviceFocus = null;
    this.onDeviceVisible = null;
  }

  async watchDevice() {
    if (!this.wallet || this.wallet.kind !== 'email' || this.cloudSyncing) return;
    try {
      await checkDevice(this.wallet);
    } catch (err) {
      if (err?.code === 'taken') this.dropTakenAccount(err.message);
      else if (err?.expired) this.dropExpiredAccount();
    }
  }

  /**
   * The auth server revoked or expired this browser's sign-in (usually a sign-in on
   * another device). Keep the hunt on this device and send the hunter back to sign in,
   * instead of retrying a dead token forever behind "awaiting database sync".
   */
  dropExpiredAccount() {
    if (this.sessionEnding) return;
    this.sessionEnding = true;
    try {
      if (this.started) this.captureHunter();
      this.roster?.save();
    } catch {
      /* the last autosave checkpoint stands */
    }
    this.dropTakenAccount(SESSION_EXPIRED);
  }

  dropTakenAccount(message) {
    if (this.cloudGate) this.cloudGate.open = false;
    this.stopAutosave();
    this.stopDeviceWatch();
    markTakenNotice(message || SESSION_TAKEN);
    clearAccount();
    clearCloudToken();
    location.reload();
  }

  /** Write the roster, hunts included, to the guild record. */
  autosaveCloud() {
    if (!this.wallet || this.wallet.kind === 'guest' || !this.roster) return;
    // Always checkpoint the active hunt locally, even during an outage or conflict.
    if (this.started) this.captureHunter();
    this.roster.save();
    if (this.cloudSyncing || this.cloudConflict) return;
    if (this.cloudState === 'error') {
      this.applyWallet(this.wallet);
      return;
    }
    if (this.cloudState !== 'on') return;
    this.scheduleAccountSave({ force: true });
  }

  /** Send the character list to the guild record after it changes. */
  pushRoster() {
    if (!this.roster || !this.wallet) return;
    this.roster.touch(Date.now());
    this.roster.save();
    if (this.wallet.kind === 'guest' || this.cloudState !== 'on' || this.cloudConflict) return;
    this.scheduleAccountSave({ force: true });
  }

  async applyWallet(session) {
    if (session !== this.wallet) { this.pendingPush = null; this.lastConfirmedPush = 0; }
    if (isAdminAccount(session)) {
      markLedgerHandoff();
      location.replace(adminHref());
      return;
    }
    if (this.cloudSyncing && this.wallet === session) return;
    if (this.cloudGate) this.cloudGate.open = false;
    const gate = { open: true };
    this.cloudGate = gate;
    this.wallet = session;
    this.cloudConflict = false;
    this.saveRegressedTold = false;
    this.leaveUnsavedArmed = null;
    this.skipLogoutPoseArmed = null;
    // A hunt the account refused stays on this device until the player chooses (offered after sync).
    forgetRefusedPrint();
    const refusedCopy = session.kind === 'email' ? readRefusedCopy(session) : null;
    this.stopAutosave();
    this.progress.onCloud = null;
    this.character = null;
    this.charSelect.close();
    this.roster = new Roster(session.address, session.email || '');
    if (session.kind === 'email' && session.email) {
      const oldId = legacyUserId(session.email);
      const oldOwner = oldId ? accountAddress(oldId) : '';
      if (oldOwner && oldOwner !== session.address) this.roster.absorbOwner(oldOwner);
    }
    this.walletNote = this.roster.chars.length ? 'loaded' : 'new';
    this.cloudSyncing = true;
    this.cloudState = 'off';
    this.refreshWalletUi();
    let result = { state: 'error', replaced: false };
    try {
      for (let attempt = 0; attempt < 2 && gate.open && this.wallet === session; attempt++) {
        try {
          result = await syncHunt(session, this.roster, gate);
          if (result?.state !== 'error') break;
        } catch (err) {
          if (err?.code === 'taken') {
            this.dropTakenAccount(err.message);
            return;
          }
          if (err?.expired) {
            this.dropExpiredAccount();
            return;
          }
          result = { state: 'error', replaced: false };
        }
        if (attempt === 0 && gate.open && this.wallet === session) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    } finally {
      if (this.cloudGate === gate) this.cloudSyncing = false;
    }
    if (this.cloudGate !== gate || this.wallet !== session || !gate.open) return;
    this.cloudState = result?.abandoned ? 'off' : (result?.state || 'error');
    this.staffRole = result?.staff === 'moderator' ? 'moderator' : '';
    // The Game Menu shows moderator-only entries; Options' account status is repainted by paintCloudStatus below.
    if (this.hud && this.hud.panelId === 'settings') {
      this.hud.openPanel(this.hud.panelId, this);
    }
    if (result?.replaced) this.walletNote = 'loaded';
    if (refusedCopy && this.cloudState !== 'off') this.offerRefusedCopy(session, refusedCopy);
    if (this.cloudState === 'on') {
      this.cloudReachable = true;
      this.cloudSavedAt = this.roster?.savedAt || Date.now();
      this.cloudRevision = Number(this.roster?.revision) || 0;
      this.bindCloudPush();
    } else if (this.cloudState === 'error') this.startAutosave();
    this.paintCloudStatus();
    this.refreshWalletUi();
    if (shouldFreshMmoClient({
      search: typeof location !== 'undefined' ? location.search : '',
      signedIn: !!(session && session.kind !== 'guest'),
      authReject: !!this.worldView?.authReject,
      mmo: this.mmo,
    })) {
      await this.remountOnlineClient();
      return;
    }
    if (!this.started) this.continueAfterAccount();
  }

  async remountOnlineClient() {
    const view = this.worldView;
    const search = typeof location !== 'undefined' ? location.search : '';
    if (!view || !isWorldOnline(search)) {
      enterOnlineWorld();
      return null;
    }
    view.clearAuthLatch?.();
    this.hideWorldAuth();
    const next = remountMmoClient({ game: this, view, attach: attachMmo, search });
    if (!this.started) this.continueSignedInHunt();
    return next;
  }

  continueAfterAccount() {
    if (this.started) return;
    // Always restore the hunter camp first. Auto-entering a saved character here
    // can close character selection before cloud sync/world startup is ready,
    // leaving Klever's recreated WebView on a blank or inaccessible screen.
    const signed = !!(this.wallet && this.wallet.kind === 'email');
    // Email authentication returns to the hunter camp, unless World 1 was the
    // button that opened sign-in. That choice keeps ?mmo=1 across the reload.
    if (signed) {
      const join = consumeWorldJoin();
      const search = typeof location !== 'undefined' ? location.search : '';
      if (signedInWorldContinue({
        join,
        search,
        hasToken: hasWorldSessionToken(),
      }) === 'enter-online') {
        enterOnlineWorld();
        return;
      }
      this.openCharacterSelect();
      return;
    }
    if (shouldForceWorldPick()) {
      this.showWorldPicker({ force: true });
      return;
    }
    const join = consumeWorldJoin();
    const next = worldJoinContinue({
      signedIn: false,
      join,
      hasCharacter: !!this.roster?.chars?.length,
    });
    if (next === 'select') {
      this.openCharacterSelect();
      return;
    }
    if (next === 'signin') {
      this.openSocialSignIn();
      return;
    }
    if (this.wallet) this.openCharacterSelect();
  }
  continueSignedInHunt() {
    // Signing in restores the account, not the previous character selection.
    // Always let the hunter choose a character before entering the world.
    this.hideWorldPicker();
    this.hideWorldAuth();
    this.openCharacterSelect();
  }

  showWorldPicker({ force = false } = {}) {
    if (this.started) return;
    this.worldPickOpen = true;
    this.worldJoining = false;
    this.hideWorldAuth();
    this.charSelect?.close?.();
    document.getElementById('title')?.classList.remove('hidden');
    document.getElementById('account-choices')?.classList.add('hidden');
    const root = document.getElementById('world-picker');
    if (root) {
      root.hidden = false;
      root.classList.remove('hidden');
    }
    this.paintWorldPickerUi({ force });
    this.refreshWorldHealth();
  }

  hideWorldPicker() {
    this.worldPickOpen = false;
    this.worldJoining = false;
    const root = document.getElementById('world-picker');
    if (root) {
      root.hidden = true;
      root.classList.add('hidden');
    }
  }

  paintWorldPickerUi({ force = false } = {}) {
    const signed = !!(this.wallet && this.wallet.kind !== 'guest');
    const state = worldPickerState({
      search: typeof location !== 'undefined' ? location.search : '',
      last: lastWorldMode(),
      health: this.worldHealth,
      joining: !!this.worldJoining,
      signedIn: signed,
      force: force || shouldForceWorldPick() || this.worldPickOpen,
    });
    paintWorldPicker(document.getElementById('world-picker'), state);
    return state;
  }

  refreshWorldHealth() {
    const url = healthzUrl(worldWsUrl(typeof location !== 'undefined' ? location.search : ''));
    const gen = (this.worldHealthGen = (this.worldHealthGen || 0) + 1);
    fetchWorldHealth(url).then((health) => {
      if (gen !== this.worldHealthGen) return;
      this.worldHealth = health;
      if (this.worldPickOpen) this.paintWorldPickerUi();
      if (this.charSelect?.worldsOpen) this.charSelect.paintWorldMenu();
    }).catch(() => {
      if (gen !== this.worldHealthGen) return;
      this.worldHealth = { live: false, label: 'Waking…', players: null };
      if (this.worldPickOpen) this.paintWorldPickerUi();
      if (this.charSelect?.worldsOpen) this.charSelect.paintWorldMenu();
    });
  }

  worldOneReady() {
    return worldServerConfigured(typeof location !== 'undefined' ? location.search : '');
  }

  /** Drop a live World 1 socket without reloading, for the hunter camp. The next hunter joins World 1 again. */
  leaveOnlineInPlace() {
    const search = typeof location !== 'undefined' ? location.search : '';
    if (isWorldOnline(search) && typeof history !== 'undefined' && history.replaceState) {
      try { history.replaceState({}, '', hrefWithSearch(campSearch(search), location)); } catch { /* ignore */ }
    }
    // Detach the presentation before closing the socket: an intentional exit
    // must not paint the reconnect/error UI or reopen an auth overlay.
    const client = this.mmo;
    const view = this.worldView;
    if (client) client.view = null;
    if (client) disposeMmoClient(client, this);
    view?.dispose?.();
    this.worldView = null;
    const pill = typeof document !== 'undefined' ? document.getElementById('world-mode-pill') : null;
    if (pill?.dataset) delete pill.dataset.connectionState;
    paintWorldModePill(pill, { search: typeof location !== 'undefined' ? location.search : '' });
  }

  /** The developer-only local hunt (vite dev server). Every other hunt is on World 1. */
  localHunt() {
    return this.wallet?.kind === 'guest'
      && !isWorldOnline(typeof location !== 'undefined' ? location.search : '');
  }

  /**
   * Online-only gate for entering the world. True when the hunt may start: World 1 is configured
   * and the account session can join it (the URL is marked ?mmo=1), or this is the developer-only
   * local hunt. Otherwise the hunter is sent to sign-in; nothing starts a hunt without World 1.
   */
  requireWorldOne() {
    const search = typeof location !== 'undefined' ? location.search : '';
    const guest = this.wallet?.kind === 'guest';
    const route = worldEntryRoute({
      guest,
      dev: devLocalHuntAllowed(),
      configured: worldServerConfigured(search),
      hasToken: hasWorldSessionToken(),
    });
    if (route === 'local') return true;
    if (route === 'closed') {
      this.charSelect?.note?.('World 1 is not open on this build.', true, true);
      return false;
    }
    if (route === 'signin') {
      this.charSelect?.hideWorldMenu?.();
      rememberWorldMode('online');
      markWorldJoin('online');
      this.openSocialSignIn();
      return false;
    }
    rememberWorldMode('online');
    // Mark the URL for World 1. Outside the dev server this also drops mock / debug flags, so no
    // query string can stand in for the real server.
    const next = devLocalHuntAllowed() && isWorldOnline(search) ? search : onlineSearch(search);
    if (next !== search && typeof history !== 'undefined' && history.replaceState) {
      try { history.replaceState({}, '', hrefWithSearch(next, location)); } catch { /* ignore */ }
    }
    return true;
  }

  /** Leave a hunt that is held because World 1 is not connected. Saves the hunter as held and opens the camp. */
  leaveHeldHunt() {
    if (!this.started) return false;
    this.capacitySolo = false;
    return this.returnToCharacterSelect();
  }

  /**
   * World 1 refused the join at capacity. Keep the signed-in hunt on this device (not a guest
   * session) until the hunter leaves camp or World 1 has a seat again.
   */
  playSoloWhileFull() {
    if (!this.started) return false;
    this.capacitySolo = true;
    try { this.mmo?.dispose?.('offline'); } catch { /* already down */ }
    this.mmo = null;
    return true;
  }

  /**
   * Gives the hunt its World 1 connection. One attempt runs at a time and it never rejects: a
   * failure is logged and resolves null, and WorldHold asks again while the hunt is held.
   */
  ensureOnlineClient() {
    if (this.capacitySolo) return null;
    if (this.onlineClientPending) return this.onlineClientPending;
    const pending = this.mountOnlineClient().catch((err) => {
      console.warn('world connection', err);
      // Logged once to World 1 so it can be traced; the hold card is what tells the hunter.
      sendClientNote('world-mount', { message: String(err?.message || err).slice(0, 300), stack: String(err?.stack || '').slice(0, 1500) });
      return null;
    }).finally(() => {
      if (this.onlineClientPending === pending) this.onlineClientPending = null;
    });
    this.onlineClientPending = pending;
    return pending;
  }

  async mountOnlineClient() {
    // A page that booted on ?mmo=1 is already mounting its view; never build a second one beside it.
    if (this.worldViewReady) await this.worldViewReady;
    const search = typeof location !== 'undefined' ? location.search : '';
    if (!shouldMountOnline({ search })) return null;
    let view = this.worldView;
    if (!view) view = await worldViewMod.init(this.scene, { game: this, search });
    // Checked and attached in one step (nothing awaited between), so two callers cannot both attach.
    if (!this.mmo || this.mmo.closed) attachMmo(this, view, { search });
    return view;
  }

  async enterWorldOneHunt(char) {
    if (this.started || this.worldJoining || !char) return;
    if (this.wallet?.kind === 'guest') {
      // Developer-only local hunt; enterWorld refuses it outside the vite dev server.
      this.charSelect?.hideWorldMenu?.();
      return this.enterWorld(char);
    }
    const search = typeof location !== 'undefined' ? location.search : '';
    if (!worldServerConfigured(search)) {
      this.charSelect?.note?.('World 1 is not open on this build.', true);
      return;
    }
    if (!hasWorldSessionToken()) {
      this.charSelect?.hideWorldMenu?.();
      rememberWorldMode('online');
      markWorldJoin('online');
      this.openSocialSignIn();
      return;
    }
    rememberWorldMode('online');
    // Character Select's World 1 shortcut enters in-place (unlike the title
    // picker, which navigates). Mark the URL first so the MMO client is mounted
    // by both start() and ensureOnlineClient().
    if (!isWorldOnline(search) && typeof history !== 'undefined' && history.replaceState) {
      try { history.replaceState({}, '', hrefWithSearch(onlineSearch(search), location)); } catch { /* ignore */ }
    }
    this.hideWorldPicker();
    this.charSelect?.hideWorldMenu?.();
    await this.enterWorld(char);
    if (!this.started) return;
    await this.ensureOnlineClient();
  }

  async pickWorldOnline() {
    if (this.started || this.worldJoining) return;
    const search = typeof location !== 'undefined' ? location.search : '';
    if (!worldServerConfigured(search)) return;

    // Resolve the signed-in account and Gate Pass before asking for the
    // separate World 1 session token. Otherwise an account with no world
    // token is sent straight back to sign-in and never sees membership.
    const account = readAccount();
    if (this.wallet?.kind !== 'email' || !account?.userId
      || this.wallet.userId !== account.userId || !account?.accessToken) {
      rememberWorldMode('online');
      markWorldJoin('online');
      this.openSocialSignIn();
      return;
    }

    this.worldJoining = true;
    this.paintWorldPickerUi();
    try {
      const allowed = await ensureMembership(account, this);
      if (!allowed) {
        // ensureMembership may ask the player to link a Klever wallet. The
        // world picker hides the character camp, so expose that screen and
        // its existing, unchanged wallet-connect control.
        this.hideWorldPicker();
        if (!this.charSelect?.active) this.charSelect?.open?.();
        return;
      }
      this.membershipGatePassed = true;

      // Membership can now be purchased/verified even when the multiplayer
      // session token needs to be refreshed. Continue the existing sign-in
      // flow only after the Gate Pass UI has had a chance to run.
      if (!hasWorldSessionToken()) {
        rememberWorldMode('online');
        markWorldJoin('online');
        this.openSocialSignIn();
        return;
      }

      rememberWorldMode('online');
      markWorldJoin('online');
      enterOnlineWorld();
    } catch (error) {
      const message = error?.message || 'Could not verify your Gate Pass.';
      this.charSelect?.note?.(message, true, true);
      this.hud?.toast?.(message, 4200);
      this.hideWorldPicker();
      if (!this.charSelect?.active) this.charSelect?.open?.();
    } finally {
      this.worldJoining = false;
      if (!this.started) this.paintWorldPickerUi();
    }
  }

  showWorldAuth() {
    this.hideWorldPicker();
    const root = document.getElementById('world-auth');
    if (root) {
      root.hidden = false;
      root.classList.remove('hidden');
    }
    this.worldView?.latchAuthReject?.('Sign in to hunt online.');
    document.getElementById('title')?.classList.remove('hidden');
  }

  hideWorldAuth() {
    const root = document.getElementById('world-auth');
    if (root) {
      root.hidden = true;
      root.classList.add('hidden');
    }
    if (this.worldView?.authReject) this.worldView.clearAuthLatch();
  }

  onWorldAuthSignIn() {
    this.hideWorldAuth();
    document.getElementById('title')?.classList.remove('hidden');
    this.openAccount('signin');
  }

  /** "Leave hunt" on the World 1 sign-in window: back to the title screens, never to a solo hunt. */
  onWorldAuthLeave() {
    this.hideWorldAuth();
    if (this.started && this.returnToCharacterSelect()) return;
    document.getElementById('title')?.classList.remove('hidden');
    this.refreshWalletUi();
  }

  openSocialSignIn() {
    document.getElementById('title')?.classList.remove('hidden');
    this.openAccount('signin');
  }

  joinWorld1() {
    const search = typeof location !== 'undefined' ? location.search : '';
    if (!hasWorldSessionToken()) {
      this.openSocialSignIn();
      return;
    }
    if (shouldFreshMmoClient({
      search,
      signedIn: true,
      authReject: !!this.worldView?.authReject,
      mmo: this.mmo,
    })) {
      this.remountOnlineClient();
      return;
    }
    // Friends/social prompts can ask to join while the hunter is already in
    // World 1. Keep the live socket and pose; re-entering here reloads the
    // page and makes an existing player appear to join a second time.
    if (this.started && isWorldOnline(search)) return;
    if (!this.started && !isWorldOnline(search)) {
      this.showWorldPicker();
      return;
    }
    enterOnlineWorld();
  }

  openCharacterSelect() {
    if (this.started || !this.wallet?.address || !this.roster || this.cloudSyncing) return;
    this.charSelect.open();
  }

  /** Open the github.io bridge so this device can re-read the old-origin saves. */
  async importOldSaves() {
    const ok = await openLegacyBridge();
    if (!ok) this.hud?.toast('The old-site restore page is not up yet.', 3200);
  }

  /**
   * Developer-only local hunt for automated checks and tooling under the vite dev server
   * (`window.__game.playAsGuest()`, usually with ?debug=1). Players cannot reach it: there is no
   * button, and a production build (import.meta.env.DEV === false) refuses here and again in
   * start() / enterWorld(). No guild record, and the waygate stays closed.
   */
  playAsGuest() {
    if (!devLocalHuntAllowed()) return false;
    if (this.started || this.walletBusy) return false;
    if (this.wallet?.address) return false;
    if (isWorldOnline(location.search)) return false;
    this.closeAccount();
    this.hideWorldPicker();
    this.hideWorldAuth();
    this.wallet = { kind: 'guest', address: 'guest:local' };
    this.cloudState = 'off';
    this.cloudSyncing = false;
    this.cloudConflict = false;
    this.cloudReachable = false;
    this.staffRole = '';
    this.progress.onCloud = null;
    this.stopAutosave();
    this.roster = new Roster(this.wallet.address, 'Guest');
    this.walletNote = this.roster.chars.length ? 'loaded' : 'new';
    this.refreshWalletUi();
    this.openCharacterSelect();
    return true;
  }

  leaveCharacterSelect() {
    this.signOut(false);
  }

  /** Save the active hunter and return to camp without signing out. */
  returnToCharacterSelect() {
    if (!this.started || !this.character || !this.wallet?.address || !this.roster) return false;
    this.captureHunter();
    this.progress?.save?.();
    this.roster.touch(Date.now());
    this.roster.save();
    // Local progress is already safe; finish the cloud push in the background.
    this.pushRoster();
    Promise.resolve(flushCloud()).catch(() => {});
    this.started = false;
    clearRotationRecovery(localStorage);
    this.hud?.closePanel?.();
    document.getElementById('hud')?.classList.add('hidden');
    this.leaveOnlineInPlace();
    // Keep the preferred world and account session for the next hunter.
    if (this.net?.role) this.net.leave();
    if (typeof window !== 'undefined') window.__mgHuntStarted = false;
    document.body.classList.remove('hunting', 'landscape-full');
    document.documentElement.classList.remove('landscape-full');
    this.hud?.closePanel?.();
    this.hud?.hideDialog?.();
    this.hud?.closeSkillPicker?.();
    document.getElementById('hud')?.classList.add('hidden');
    this.hideWorldPicker();
    this.hideWorldAuth();
    this.clearHuntWorld();
    this.character = null;
    this.charSelect?.open?.();
    // A build published during the hunt loads now, so the lineup is drawn with the newest armor.
    this.syncPublishedBuild();
    return !!this.charSelect?.active;
  }

  /**
   * Takes down what the leaving hunter's skills left in the scene: companion pets, toxic clouds, Blightstorm,
   * Rain of Arrows and other ground zones, arrows still in flight and casts waiting on their release beat.
   */
  clearHuntWorld() {
    interruptHuntWork(this);
    this.input.releaseControls();
    this.clearFaint();
    this.huntCooldowns ??= new Map();
    this.player.recentBlows = [];
    this.waitingTap = null;
    this.huntCooldowns.set(this.character.id, this.player.cds);
    this.player.leaveHunt();
    this.huntStep = 0;
    this.quest = { text: 'Slay 5 Gate monsters', n: 0, total: 5 };
    if (this.world.realm === 'cave' || this.world.realm === 'rift') restoreOverworld(this);
    // A cast queued on its release beat belongs to this hunt: bump the epoch so it never fires on the next hunter.
    this.huntEpoch = (this.huntEpoch || 0) + 1;
    clearSkillWorld(this);
    for (const p of this.projectiles || []) {
      if (p.dead) continue;
      // Leaving is not an impact: no splash damage, no burst.
      p.splashed = true;
      this.killProjectile(p, false);
    }
    this.projectiles = [];
    this.dropTarget();
  }

  /** Put the chosen character in the world. Runs inside the tap so phones can go fullscreen. */
  async enterWorld(char) {
    if (this.started || !this.roster?.get(char.id) || this.membershipChecking) return;
    if (this.wallet?.kind === 'guest' && (!devLocalHuntAllowed() || isWorldOnline(location.search))) return;
    if (this.wallet?.kind !== 'guest') {
    this.membershipChecking = true;
    try {
      const account = readAccount();
      if (this.wallet?.kind !== 'email' || !account?.userId || this.wallet.userId !== account.userId || !account?.accessToken) {
        this.charSelect?.note?.('Sign in with an account and connect Klever to play.', true, true);
        this.openSocialSignIn();
        return;
      }
      const allowed = await ensureMembership(account, this);
      if (!allowed || this.started || !this.roster?.get(char.id)) return;
      this.membershipGatePassed = true;
    } finally {
      this.membershipChecking = false;
    }
    }
    if (!this.requireWorldOne()) return;
    this.markRun('entering');
    rememberRotationRecovery(
      localStorage,
      char.id,
      screenOrientation(window.innerWidth, window.innerHeight),
    );
    this.character = char;
    // Re-selecting the same hunter keeps their cooldowns. Another hunter has their own.
    this.player.cds = this.huntCooldowns?.get(char.id) ?? {};
    this.roster.played(char.id);
    this.progress.useCharacter(this.roster.charKey(char.id));
    const warn = this.progress.saveWarning || this.roster.saveWarning;
    if (warn) {
      this.progress.saveWarning = null;
      this.roster.saveWarning = null;
      queueMicrotask(() => this.hud?.toast('A hunt save was damaged. A backup was kept. Starting a fresh hunt.', 5200));
    }
    if (this.cloudState === 'on' && !this.cloudConflict) this.bindCloudPush();
    this.player.lookOpts = lookOptions(char.look);
    this.player.armorKey = null;
    this.rebindFromProgress();
    this.syncAccountMounts();
    if (!this.progress.data.hunter) {
      // restoreHunter has no snapshot to apply to a brand new hunter.
      this.standAt({ x: 72, z: 72.5, yaw: 0 });
      this.player.hp = this.player.maxHp;
      this.player.mana = Math.min(32, this.player.maxMana);
      this.player.stamina = this.player.maxStamina;
      this.snapCamera();
    }
    this.net.name = char.name;
    try {
      localStorage.setItem('mg-name', char.name);
    } catch {
      /* the name just will not prefill */
    }
    this.charSelect.close();
    this.start();
    this.pushRoster();
  }

  refreshWalletUi() {
    const status = document.getElementById('wallet-status');
    const start = document.getElementById('btn-start');
    const play = document.getElementById('btn-play');
    const swap = document.getElementById('btn-wallet-switch');
    const help = document.getElementById('wallet-help');
    if (!status || !start || !swap) return;
    const choices = document.getElementById('account-choices');
    const panel = document.getElementById('account-panel');
    const forming = !!panel && !panel.classList.contains('hidden');
    const unlinkedOpen = !!document.getElementById('wallet-unlinked') && !document.getElementById('wallet-unlinked').classList.contains('hidden');
    const picking = !!this.worldPickOpen;
    const signed = !!this.wallet?.address;
    const email = this.wallet?.kind === 'email';
    const guest = this.wallet?.kind === 'guest';
    choices?.classList.toggle('hidden', signed || forming || unlinkedOpen || picking);
    const picker = document.getElementById('world-picker');
    if (picker && !picking) {
      picker.hidden = true;
      picker.classList.add('hidden');
    }
    play?.classList.toggle('hidden', signed || forming || unlinkedOpen || picking);
    start.classList.add('hidden');
    start.textContent = 'Begin the hunt';
    swap.classList.toggle('hidden', !signed);
    if (!signed) {
      help?.classList.add('hidden');
      if (!forming) {
        if (!unlinkedOpen) {
          status.textContent = 'Sign in to hunt on World 1. Your progress is saved to your account.';
        }
      }
      return;
    }
    if (guest) {
      if (!forming) {
        panel?.classList.add('hidden');
        status.textContent = 'Developer local hunt. The hunt stays on this device.';
      }
      help?.classList.add('hidden');
      swap.textContent = 'Leave local hunt';
      return;
    }
    panel?.classList.add('hidden');
    help?.classList.add('hidden');
    swap.textContent = 'Sign out';
    if (this.cloudState === 'error' && !this.cloudSyncing && !this.started) {
      status.replaceChildren();
      const noun = email ? 'account' : 'wallet';
      status.append(`The characters saved to this ${noun} could not be opened. `);
      const who = document.createElement('b');
      if (email) who.className = 'account-email';
      who.textContent = this.wallet.email || shortAddress(this.wallet.address);
      status.append(who, ' is signed in.');
      start.textContent = 'Try again';
      start.classList.remove('hidden');
      return;
    }
    status.replaceChildren();
    const who = document.createElement('b');
    if (email) who.className = 'account-email';
    who.textContent = this.wallet.email || shortAddress(this.wallet.address);
    const noun = email ? 'account' : 'wallet';
    status.append(
      this.cloudSyncing ? `Opening the characters saved to this ${noun}, ` : 'Signed in as ',
      who,
      this.cloudSyncing ? '…' : '.'
    );
  }

  stopResetCooldownTick() {
    if (this._resetCooldownTimer) {
      clearInterval(this._resetCooldownTimer);
      this._resetCooldownTimer = null;
    }
  }

  syncResetCooldown() {
    const submit = document.getElementById('account-submit');
    const panel = document.getElementById('account-panel');
    if (!submit || panel?.dataset.mode !== 'reset') {
      this.stopResetCooldownTick();
      return;
    }
    const remaining = passwordResetCooldownRemaining();
    if (remaining <= 0) {
      submit.disabled = !!this.walletBusy;
      submit.textContent = 'Send reset link';
      this.stopResetCooldownTick();
      return;
    }
    submit.disabled = true;
    submit.textContent = `Send reset link (${Math.ceil(remaining / 1000)}s)`;
  }

  startResetCooldownTick() {
    this.stopResetCooldownTick();
    this.syncResetCooldown();
    if (document.getElementById('account-panel')?.dataset.mode !== 'reset') return;
    if (passwordResetCooldownRemaining() <= 0) return;
    this._resetCooldownTimer = setInterval(() => this.syncResetCooldown(), 250);
  }

  openAccount(mode) {
    const panel = document.getElementById('account-panel');
    const status = document.getElementById('wallet-status');
    const confirm = document.getElementById('account-confirm');
    const confirmLabel = document.getElementById('account-confirm-label');
    const submit = document.getElementById('account-submit');
    const password = document.getElementById('account-password');
    const passwordLabel = document.getElementById('account-password-label');
    const error = document.getElementById('account-error');
    if (!panel) return;
    this.hideWalletUnlinked();
    this.hideWorldPicker();
    this.hideWorldAuth();
    panel.dataset.mode = mode;
    panel.classList.remove('hidden');
    const isCreate = mode === 'create';
    const isReset = mode === 'reset';
    confirm?.classList.toggle('hidden', !isCreate);
    confirmLabel?.classList.toggle('hidden', !isCreate);
    password?.classList.toggle('hidden', isReset);
    passwordLabel?.classList.toggle('hidden', isReset);
    password?.toggleAttribute('required', !isReset);
    document.getElementById('account-forgot')?.classList.toggle('hidden', mode !== 'signin');
    document.getElementById('account-pass-hint')?.classList.toggle('hidden', !isCreate);
    document.getElementById('account-reset-hint')?.classList.toggle('hidden', !isReset);
    if (submit) {
      submit.textContent = isCreate ? 'Create account' : isReset ? 'Send reset link' : 'Sign in';
      submit.disabled = false;
    }
    if (password) password.setAttribute('autocomplete', isCreate || isReset ? 'new-password' : 'current-password');
    document.getElementById('account-retry')?.classList.add('hidden');
    if (error) error.textContent = '';
    if (status) {
      status.textContent = isCreate
        ? 'Choose an email and a password of 8 to 72 characters. This account signs in on any device.'
        : isReset
          ? 'Enter the email for your account to receive a reset link.'
          : 'Sign in with the email and password for your account.';
    }
    this.refreshWalletUi();
    if (isReset) this.startResetCooldownTick();
    else this.stopResetCooldownTick();
    document.getElementById('account-email')?.focus();
  }

  closeAccount() {
    const panel = document.getElementById('account-panel');
    panel?.reset();
    panel?.classList.add('hidden');
    const error = document.getElementById('account-error');
    if (error) error.textContent = '';
    document.getElementById('account-retry')?.classList.add('hidden');
    this.stopResetCooldownTick();
    this.hideWalletUnlinked();
  }

  async onAccountSubmit(event) {
    event.preventDefault();
    if (this.walletBusy) return;
    const panel = document.getElementById('account-panel');
    const mode = panel?.dataset.mode || 'create';
    const email = document.getElementById('account-email')?.value || '';
    const password = document.getElementById('account-password')?.value || '';
    const confirm = document.getElementById('account-confirm')?.value || '';
    const error = document.getElementById('account-error');
    const submit = document.getElementById('account-submit');
    this.walletBusy = true;
    if (submit) submit.disabled = true;
    if (error) error.textContent = '';
    document.getElementById('account-retry')?.classList.add('hidden');
    if (mode === 'reset') {
      try {
        const result = await requestPasswordReset(email);
        if (error) error.textContent = result.message;
        this.startResetCooldownTick();
      } catch (err) {
        if (error) error.textContent = err.message || 'Enter the email address for this account.';
      } finally {
        this.walletBusy = false;
        this.syncResetCooldown();
        if (submit && passwordResetCooldownRemaining() <= 0) submit.disabled = false;
      }
      return;
    }
    try {
      const session = mode === 'create'
        ? await createAccount(email, password, confirm)
        : await signInAccount(email, password);
      if (isAdminAccount(session)) {
        markLedgerHandoff();
        location.replace(adminHref());
        return;
      }
      this.closeAccount();
      await this.applyWallet(session);
      this.watchAccount();
      // Say that it worked: the camp opening on its own read as if nothing had happened.
      if (mode === 'create') this.hud?.toast?.(`Account created. Signed in as ${session.email || email}.`, 4200);
    } catch (err) {
      if (error) error.textContent = err.message || 'The account could not be created.';
      document.getElementById('account-retry')?.classList.toggle('hidden', err.code !== 'unavailable');
    } finally {
      this.walletBusy = false;
      if (submit) submit.disabled = false;
    }
  }

  async signOut(repromptKlever) {
    if (this.logoutSaving) return;
    const leaveWorld = this.started;
    const session = this.wallet;
    if (leaveWorld && session && this.roster) {
      this.logoutSaving = true;
      interruptHuntWork(this);
      const button = document.getElementById('set-out');
      if (button) { button.disabled = true; button.textContent = 'Saving progress…'; }
      const onCloud = this.progress.onCloud;
      this.stopAutosave();
      this.progress.onCloud = null;
      let confirmed = false;
      let positionIssue = '';
      let unsaved = false;
      let deadline;
      try {
        // Drain any older in-flight autosave before capturing the final logout snapshot.
        // Otherwise flushCloud() can return the older request while the logout
        // callback waits for a newer queued save that has not started yet.
        if (session.kind === 'email') {
          const drained = await Promise.race([
            Promise.resolve(flushCloud()).then(() => true, () => false),
            new Promise(resolve => { deadline = setTimeout(() => resolve(false), 15000); }),
          ]);
          clearTimeout(deadline);
          if (!drained) throw new Error('Previous cloud save did not finish');
        }
        this.captureHunter();
        this.progress.save(false);
        this.roster.touch(Date.now());
        this.roster.save();
        const online = session.kind !== 'guest' && (
          this.mmo?.marketReady || isWorldOnline(typeof location !== 'undefined' ? location.search : '')
        );
        // World 1 refused the logout spot on the last press: this press leaves without it (World 1 keeps the
        // last place it saved, and saves again when the link closes). The account save below still runs.
        const skipPose = this.skipLogoutPoseArmed === session;
        this.skipLogoutPoseArmed = null;
        if (online && !skipPose) {
          // Confirm the logout spot with World 1 while it is reachable. When the link is down (and does not come
          // back within a few seconds), World 1 already kept the last place it saw this hunter when the link
          // dropped, so logout goes on: a lost connection must never trap a hunter in the game.
          this.logoutPosePending = true;
          if (button) button.textContent = 'Saving location…';
          const reachable = !!this.mmo && (this.mmo.marketReady || await this.mmo.waitForWorld?.(6000));
          if (reachable) {
            const result = await this.mmo?.saveLogoutPosition?.();
            if (!result?.ok && result?.code !== 'offline' && this.mmo?.marketReady) {
              positionIssue = result?.code === 'logout_position_failed'
                ? 'World 1 could not save your location. Your progress is still on this device. Press again to log out without it.'
                : 'World 1 did not confirm your location. Press again to log out without it.';
              this.skipLogoutPoseArmed = session;
              throw new Error('World 1 location save not confirmed');
            }
          }
          if (button) button.textContent = 'Saving progress…';
        }
        if (session.kind === 'guest') confirmed = true;
        else if (session.kind === 'email') {
          // Always try the final save, even after an earlier refusal: the hunt may have changed since.
          // A plain 409 is merged and resent; only the guard's own refusal counts as "not saved".
          let outcome = null;
          for (let attempt = 0; attempt <= CLOUD_CONFLICT_RETRIES; attempt++) {
            outcome = await Promise.race([
              new Promise(resolve => {
                schedulePush(session, this.roster.data, result => {
                  resolve(result || { error: true });
                });
                flushCloud();
              }),
              new Promise(resolve => { deadline = setTimeout(() => resolve({ timeout: true, error: true }), 15000); }),
            ]);
            clearTimeout(deadline);
            if (!outcome?.conflict || outcome.refused || isAccountProgressRegressed(outcome)) break;
            if (attempt < CLOUD_CONFLICT_RETRIES) this.mergeStoredHunt(outcome.progress);
          }
          const regressed = !!(outcome?.refused || isAccountProgressRegressed(outcome));
          const stillConflict = !!(outcome?.conflict && !regressed);
          if (stillConflict) {
            // Still conflicting after merging: keep this hunt on the device like a refused one.
            this.cloudConflict = true;
            markSaveRefused(session, this.roster.data);
          }
          if (regressed || stillConflict) {
            unsaved = true;
            // The first press explains; a second press leaves. The hunt stays on this device either way.
            confirmed = this.leaveUnsavedArmed === session;
            this.leaveUnsavedArmed = session;
          } else confirmed = logoutCloudFinished(outcome);
        }
      } catch { /* keep the account open for retry */ }
      finally { clearTimeout(deadline); this.logoutPosePending = false; this.logoutSaving = false; }
      if (!confirmed || this.wallet !== session) {
        if (this.wallet === session) {
          this.progress.onCloud = onCloud;
          if (session.kind !== 'guest') this.startAutosave();
          if (button) {
            button.disabled = false;
            button.textContent = (unsaved && !positionIssue) || this.skipLogoutPoseArmed === session
              ? 'Log out anyway' : 'Retry save & log out';
          }
          this.hud?.toast(
            positionIssue || (unsaved ? LEAVE_UNSAVED_MSG
              : 'Save not confirmed. Progress is still on this device.'),
            unsaved ? 8000 : 5000,
          );
        }
        return;
      }
    }
    clearRotationRecovery(localStorage);
    if (this.cloudGate) this.cloudGate.open = false;
    this.stopAutosave();
    this.stopDeviceWatch();
    // Keep a refused hunt on this device; the next sign-in here offers it back.
    forgetRefusedPrint();
    this.leaveUnsavedArmed = null;
    this.skipLogoutPoseArmed = null;
    clearSession();
    clearAccount();
    clearCloudToken();
    this.progress.onCloud = null;
    this.wallet = null;
    this.roster = null;
    this.character = null;
    this.walletNote = '';
    this.cloudState = 'off';
    this.cloudReachable = false;
    this.staffRole = '';
    this.cloudSavedAt = 0;
    this.pendingPush = null;
    this.lastConfirmedPush = 0;
    if (leaveWorld) {
      location.reload();
      return;
    }
    this.charSelect.close();
    this.hideWorldPicker();
    this.hideWorldAuth();
    document.getElementById('title').classList.remove('hidden');
    this.closeAccount();
    this.refreshWalletUi();
  }

  async handOffToWallet() {
    const sign = document.getElementById('btn-wallet');
    const status = document.getElementById('wallet-status');
    if (sign) sign.disabled = true;
    if (status) status.textContent = 'Preparing secure Klever sign-in…';
    document.getElementById('account-choices')?.classList.add('hidden');
    try {
      const handoff = await startKleverHandoff();
      if (status) status.textContent = 'Opening Klever Wallet… approve the sign-in there, then return here.';
      launchKleverApp(handoff.id);
      const deadline = Date.now() + 5 * 60 * 1000;
      while (Date.now() < deadline && !this.wallet?.address) {
        await new Promise((resolve) => window.setTimeout(resolve, 1800));
        const session = await pollKleverHandoff(handoff);
        if (session) {
          this.hideWalletUnlinked();
          await this.applyWallet(session);
          this.watchAccount();
          if (status) status.textContent = 'Klever sign-in complete.';
          return;
        }
      }
      if (!this.wallet?.address && status) status.textContent = 'Still waiting for Klever. Approve the request in Klever Wallet, then return to this browser.';
    } catch (err) {
      if (status) status.textContent = err.message || 'Klever sign-in could not be completed.';
    } finally {
      this.walletBusy = false;
      if (sign) sign.disabled = false;
      if (!this.wallet?.address) document.getElementById('account-choices')?.classList.remove('hidden');
    }
  }

  async onWallet(automatic = false) {
    if (this.walletBusy) return;
    const handoffId = new URLSearchParams(location.search).get('handoff');
    if (handoffId && inKleverHandoff()) {
      this.walletBusy = true;
      const sign = document.getElementById('btn-wallet');
      const status = document.getElementById('wallet-status');
      if (sign) sign.disabled = true;
      if (status) status.textContent = 'Approve the sign-in request in Klever Wallet…';
      document.getElementById('account-choices')?.classList.add('hidden');
      try {
        await completeKleverHandoff(handoffId);
        if (status) status.textContent = 'Sign-in complete — return to your original browser.';
        if (sign) sign.textContent = 'Sign-in complete';
      } catch (err) {
        if (status) status.textContent = err.message || 'Klever sign-in could not be completed.';
        document.getElementById('account-choices')?.classList.remove('hidden');
      } finally {
        this.walletBusy = false;
        if (sign && !sign.textContent.includes('complete')) sign.disabled = false;
      }
      return;
    }
    if (automatic && (this.wallet?.address || promptIsCooling())) return;
    if (isMobile() && !window.kleverWeb && !inKleverHandoff()) {
      markPrompt();
      this.walletBusy = true;
      this.handOffToWallet();
      return;
    }
    markPrompt();
    this.walletBusy = true;
    document.getElementById('account-choices')?.classList.add('hidden');
    this.closeAccount();
    const sign = document.getElementById('btn-wallet');
    const status = document.getElementById('wallet-status');
    if (sign) sign.disabled = true;
    if (status) status.textContent = isMobile()
      ? 'Confirm the signature in the Klever Wallet app…'
      : 'Confirm the signature in the Klever extension…';
    try {
      const session = await loginWithKlever();
      this.hideWalletUnlinked();
      await this.applyWallet(session);
      this.watchAccount();
    } catch (err) {
      const help = document.getElementById('wallet-help');
      if (help && (err.code === 'mobile-app' || err.code === 'extension')) showWalletHelp(help, err.code);
      if (err.code === UNLINKED_CODE) {
        this.showWalletUnlinked();
      } else if (status) {
        status.textContent = err.message || 'Klever sign-in failed.';
      }
    } finally {
      this.walletBusy = false;
      if (sign) sign.disabled = false;
      if (!this.wallet?.address && document.getElementById('wallet-unlinked')?.classList.contains('hidden')) {
        document.getElementById('account-choices')?.classList.remove('hidden');
      }
    }
  }

  watchAccount() {
    const hub = window.kleverHub;
    if (this.accountWatch || !hub || typeof hub.onAccountChanged !== 'function') return;
    this.accountWatch = true;
    hub.onAccountChanged((event) => {
      if (this.wallet?.kind === 'email') return;
      const next = event?.address;
      if (!next || next === this.wallet?.address) return;
        this.captureHunter();
      clearSession();
      this.wallet = null;
      if (this.started) location.reload();
      else {
        this.roster = null;
        this.charSelect.close();
        document.getElementById('title').classList.remove('hidden');
        this.refreshWalletUi();
      }
    });
  }

  hideWalletUnlinked() {
    document.getElementById('wallet-unlinked')?.classList.add('hidden');
  }

  showWalletUnlinked() {
    const panel = document.getElementById('wallet-unlinked');
    const status = document.getElementById('wallet-status');
    const text = document.getElementById('wallet-unlinked-text');
    if (text) text.textContent = UNLINKED_HINT;
    panel?.classList.remove('hidden');
    document.getElementById('account-choices')?.classList.add('hidden');
    document.getElementById('wallet-help')?.classList.add('hidden');
    if (status) status.textContent = '';
    document.getElementById('wallet-unlinked-email')?.focus();
  }

  /**
   * Asks Pages which build is published. A page left open (a tab, the installed app) checks again every few
   * minutes and whenever it comes back into view, so title and character select never keep drawing the
   * hunters, armor and world with an older build's code. A hunt is never interrupted: it gets the reload button.
   */
  syncPublishedBuild() {
    // The landing's tour frame never reloads itself: it would show a blank world in the hero. The landing's next
    // visit brings the new build.
    if (this.buildCheckBusy || inTourFrame) return;
    this.buildCheckBusy = true;
    const href = new URL('version.json', new URL(import.meta.env.BASE_URL || '/', location.origin));
    href.searchParams.set('t', String(Date.now()));
    fetch(href.toString(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => {
      const remote = String(v?.build || '').trim();
      if (!remote || remote === BUILD_ID) return;
      const hunting = !!(window.__mgHuntStarted || document.body?.classList.contains('hunting') || this.started);
      // A signed-in hunter is offered the reload, never sent through one: every load of /play/ signs out (nobody is
      // signed back in automatically), so a reload by itself dropped a new account or a fresh hunter back to the
      // title screen with no word of what had happened.
      if (hunting || this.signedInForBuild()) {
        window.__mgPendingBuild = remote;
        this.offerBuildReload(remote);
        return;
      }
      this.applyPublishedBuild(remote);
    }).catch(() => {}).finally(() => { this.buildCheckBusy = false; });
  }

  /** Title or character select: load the published build now, unless the hunter is typing or making a character. */
  applyPublishedBuild(remote) {
    if (!this.canAutoUpdateBuild()) {
      // Try again shortly rather than throw away what is being typed.
      clearTimeout(this.buildRetryTimer);
      this.buildRetryTimer = setTimeout(() => this.syncPublishedBuild(), BUILD_RETRY_MS);
      return;
    }
    const u = new URL(location.href);
    // Fastly ignores ?mgb=, so a replace for this same build may land on the same stale page.
    // Stay put and wait (MG-SYS-11). A newer build than the one already asked for still loads.
    if (u.searchParams.get('mgb') === remote) {
      this.showStaleBuildNotice();
      return;
    }
    const go = () => {
      if (typeof window.__mgApplyBuildReload === 'function') window.__mgApplyBuildReload(remote);
      else {
        u.searchParams.set('mgb', remote);
        location.replace(u.toString());
      }
    };
    if (this.charSelect?.active && this.roster) {
      // Every hunter on the roster is kept on this device and sent to the account first.
      try { this.roster.save(); } catch { /* the local copy is already saved */ }
      Promise.resolve(flushCloud()).catch(() => {}).finally(go);
      return;
    }
    go();
  }

  /** An account is signed in on this page (email or wallet), or a sign-in or account creation is under way. */
  signedInForBuild() {
    if (this.walletBusy) return true;
    const kind = this.wallet?.kind;
    return !!this.wallet && kind !== 'guest';
  }

  canAutoUpdateBuild() {
    if (this.walletBusy || this.signedInForBuild()) return false;
    if (this.charSelect?.active && this.charSelect.mode === 'create') return false;
    const el = typeof document !== 'undefined' ? document.activeElement : null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return false;
    return true;
  }

  /** Re-check the published build while the page stays open. */
  watchPublishedBuild() {
    if (this.buildWatchTimer || typeof window === 'undefined' || inTourFrame) return;
    let last = Date.now();
    const check = (minGap) => {
      if (document.visibilityState === 'hidden' || Date.now() - last < minGap) return;
      last = Date.now();
      this.syncPublishedBuild();
    };
    this.buildWatchTimer = setInterval(() => check(0), BUILD_CHECK_MS);
    // Coming back to the tab or the installed app asks at once (at most every 30 seconds).
    document.addEventListener('visibilitychange', () => check(30_000));
    window.addEventListener('focus', () => check(30_000));
  }

  /** Note in sessionStorage what the page is doing, with the renderer's size and counts (see systems/playRun.js). */
  markRun(stage) {
    if (inTourFrame) return;
    this.runMarkAt = performance.now();
    const r = this.renderer;
    const info = r?.info;
    markPlayRun(tabStorage(), stage, {
      q: this.quality?.id || '',
      dpr: r?.getPixelRatio?.() || 0,
      px: r?.domElement ? `${r.domElement.width}x${r.domElement.height}` : '',
      tex: info?.memory?.textures || 0,
      geo: info?.memory?.geometries || 0,
      calls: info?.render?.calls || 0,
      hidden: document.hidden,
      pid: PAGE_ID,
    });
  }

  showStaleBuildNotice() {
    const el = document.getElementById('build-stale');
    if (el) el.classList.remove('hidden');
  }

  offerBuildReload(build) {
    const tag = String(build || '').trim();
    if (!tag) return;
    const btn = document.getElementById('build-reload');
    if (!btn) return;
    btn.classList.remove('hidden');
    btn.disabled = false;
    const place = () => placeReloadBanner(btn, { hunting: !!this.started });
    place();
    if (!this.reloadBannerPlaced) {
      this.reloadBannerPlaced = true;
      // A hunt that returns to the camp (or the camp that enters a hunt) moves the banner with it.
      setInterval(() => { if (!btn.classList.contains('hidden')) place(); }, 2000);
    }
    btn.onclick = (e) => {
      e?.preventDefault?.();
      btn.disabled = true;
      btn.textContent = 'Reloading…';
      // Saving first is best effort: a fault in a save must never stop the reload the hunter asked for.
      try { this.captureHunter(); } catch (err) { this.reportFault?.(err); }
      try { this.progress?.save?.(false); } catch (err) { this.reportFault?.(err); }
      try {
        if (typeof window.__mgForceBuildReload === 'function') window.__mgForceBuildReload(tag);
        else if (typeof window.__mgApplyBuildReload === 'function') window.__mgApplyBuildReload(tag);
        else location.reload();
      } catch {
        location.reload();
      }
    };
  }

  /** Local pose checkpoint only. echo=false so a 5s tick cannot resend a refused account save. */
  captureHunter() {
    if (!this.started || !this.wallet || !this.player) return;
    const p = this.player;
    const rifted = this.world?.realm === 'rift';
    // A match is fought off the map: what is kept is where the hunter was when it began, and in what health.
    const duel = this.world?.realm === 'colosseum' ? this.pvpHome : null;
    const park = rifted ? this.world.rift?.outside : duel;
    this.progress.rememberHunter({
      x: park ? park.x : p.pos.x,
      z: park ? park.z : p.pos.z,
      yaw: p.yaw,
      hp: duel ? duel.hp : p.hp,
      mana: p.mana,
      stamina: p.stamina,
      // Saved in the old `rank` field so no save change is needed; it is the hunt ladder step.
      rank: this.huntStep,
      quest: this.quest,
      realm: rifted ? 'over' : duel ? (duel.zone === 'cave' ? 'cave' : 'over') : this.world?.realm,
    }, false);
  }

  /**
   * Puts the saved hunter back where they stood. `rested` (entering the world from camp or sign-in) starts them at
   * full health: health does not mend on its own, and a save from before Stamina added health could hold a hunter
   * at a fraction of their max for good.
   */
  restoreHunter(rested = false) {
    const h = this.progress.data.hunter;
    if (!h) return false;
    this.huntStep = Math.max(0, Math.min(6, h.rank | 0));
    if (h.quest?.text) this.quest = { text: h.quest.text, n: h.quest.n, total: h.quest.total };
    if (h.realm === 'cave' && this.world.cave) enterCave(this, this.world.denAt(h.x, h.z) || this.world.cave);
    else if (h.realm === 'rift' && this.world.rift) {
      const o = this.world.rift.outside;
      const y = this.world.heightAt(o.x, o.z);
      this.player.pos.set(o.x, y, o.z);
      this.player.syncObj();
    }
    else if (!this.crossing || this.crossing.ready(continentAt(h.x, h.z))) this.standAt(h);
    else {
      // Their continent is not made yet. They are there all the same, so nothing saves or sends another place meanwhile.
      const from = this.player.pos.clone();
      this.player.pos.set(h.x, Number.isFinite(h.y) ? h.y : from.y, h.z);
      this.player.yaw = h.yaw;
      this.cam.yaw = h.yaw;
      this.cam.targetYaw = h.yaw;
      this.crossing.onArrive = () => {
        // World 1 may have put them somewhere else in the meantime, and its word stands.
        if (this.player.pos.x === h.x && this.player.pos.z === h.z && !this.world.playable(h.x, h.z)) this.player.pos.copy(from);
      };
    }
    this.syncVitals();
    const p = this.player;
    if (rested) p.hp = p.maxHp;
    else if (h.hp > 0) p.hp = Math.min(p.maxHp, h.hp);
    p.mana = Math.min(p.maxMana, h.mana);
    p.stamina = Math.min(p.maxStamina, h.stamina);
    this.refreshHud(true);
    this.snapCamera();
    if (this.safeBoot) this.world?.revealAround?.(this.player.pos.x, this.player.pos.z, 48);
    return true;
  }

  /** Stand the hunter on a saved spot, facing as they did. False when nobody can stand there. */
  standAt(h) {
    if (!this.world.playable(h.x, h.z)) return false;
    const y = this.world.heightAt(h.x, h.z);
    this.player.pos.set(h.x, y, h.z);
    this.player.yaw = h.yaw;
    this.cam.yaw = h.yaw;
    this.cam.targetYaw = h.yaw;
    this.player.syncObj();
    this.snapCamera();
    return true;
  }

  /** A continent has been made (crossing.js): its people, the guild master's edits and World 1's node states go onto it. */
  continentRaised() {
    if (this.ambient) fillAmbient(this, this.ambient);
    syncPlacedPortals(this.world, placedPortals());
    if (this.resourceEdits) applyResourcePoints(this.world, this.resourceEdits);
    this.mmo?.syncAuthoritativeNodes?.();
    this._flyStops = null;
    this._streamX = null;
  }

  bindUI() {
    const start = document.getElementById('btn-start');
    const swap = document.getElementById('btn-wallet-switch');
    start.addEventListener('click', () => {
      if (this.cloudState === 'error' && this.wallet && !this.started) {
        this.applyWallet(this.wallet);
        return;
      }
      this.start();
    });
    document.getElementById('btn-play')?.addEventListener('click', () => this.openAccount('signin'));
    document.getElementById('pick-world1')?.addEventListener('click', () => this.pickWorldOnline());
    document.getElementById('world-auth-signin')?.addEventListener('click', () => this.onWorldAuthSignIn());
    document.getElementById('world-auth-leave')?.addEventListener('click', () => this.onWorldAuthLeave());
    paintWorldModePill(document.getElementById('world-mode-pill'), {
      search: typeof location !== 'undefined' ? location.search : '',
    });
    if (typeof window !== 'undefined') {
      window.__mgShowWorldPicker = () => this.showWorldPicker({ force: true });
      window.__mgOfferBuildReload = (build) => this.offerBuildReload(build);
      if (window.__mgPendingBuild) this.offerBuildReload(window.__mgPendingBuild);
    }
    document.getElementById('btn-account-create')?.addEventListener('click', () => this.openAccount('create'));
    document.getElementById('account-forgot')?.addEventListener('click', () => this.openAccount('reset'));
    document.getElementById('account-cancel')?.addEventListener('click', () => {
      if (document.getElementById('account-panel')?.dataset.mode === 'reset') {
        this.openAccount('signin');
        return;
      }
      this.closeAccount();
      this.refreshWalletUi();
      if (this.charSelect?.active) document.getElementById('title')?.classList.add('hidden');
    });
    document.getElementById('account-retry')?.addEventListener('click', () => {
      document.getElementById('account-panel')?.requestSubmit();
    });
    document.getElementById('account-panel')?.addEventListener('submit', (event) => this.onAccountSubmit(event));
    swap.addEventListener('click', () => this.signOut(false));
    document.getElementById('wallet-unlinked-email')?.addEventListener('click', () => {
      this.hideWalletUnlinked();
      this.openAccount('signin');
    });
    window.addEventListener('keydown', (e) => {
      if (this.started || this.charSelect.active || (e.code !== 'Enter' && e.code !== 'Space')) return;
      if (e.target?.closest?.('input, textarea, #account-panel, #world-picker, #world-auth')) return;
      if (!document.getElementById('account-panel')?.classList.contains('hidden')) return;
      if (this.worldPickOpen) return;
      if (this.wallet) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
    });
    this.hud.bindPanelClose();
    document.getElementById('btn-fs').addEventListener('click', () => this.toggleFullscreen());
    // The hunter camp has its own fullscreen button: the HUD one is hidden until the hunt starts.
    document.getElementById('cs-fs')?.addEventListener('click', () => this.toggleFullscreen());
    document.getElementById('btn-snd').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.toggle();
    });
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now();
      if (document.hidden) this.checkpointTabClose();
      else if (this.audio.ctx) this.audio.unlock();
    });
    window.addEventListener('online', () => {
      this.autosaveCloud();
      flushCloud();
    });
    window.addEventListener('offline', () => {
      if (this.started) this.captureHunter();
      this.roster?.save();
      this.cloudReachable = false;
      this.paintCloudStatus();
    });
    window.addEventListener('pagehide', () => {
      this.checkpointTabClose();
    });
    // Every touch, not only the first: iOS suspends sound on lock and app switch, and only a gesture resumes it.
    for (const ev of ['pointerdown', 'touchend', 'keydown']) {
      document.addEventListener(ev, () => this.audio.unlock(), { passive: true });
    }
  }

  toggleFullscreen() {
    if (isFullscreen()) {
      exitGameFullscreen();
      return;
    }
    const supported = fullscreenSupported();
    this.enterImmersive({ gesture: true, lock: false, explicit: true });
    const started = performance.now();
    const check = () => {
      if (isFullscreen()) return;
      if (this.fsPending && performance.now() - started < 1500) {
        setTimeout(check, 150);
        return;
      }
      // The browser would not go fullscreen. Say how to get there instead of doing nothing.
      if (this.charSelect?.active) this.charSelect.note(fullscreenHelp());
      else this.hud?.notice?.(fullscreenHelp(), 9000);
      sendClientNote('fullscreen', { supported, standalone: isStandalone(), fsEnabled: document.fullscreenEnabled, webkitEnabled: document.webkitFullscreenEnabled, hasReq: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) });
    };
    setTimeout(check, supported ? 300 : 0);
  }

  /* ------------------------- landscape fullscreen ------------------------- */
  bindImmersive() {
    if (isTablet()) document.body.classList.add('tablet');
    if (isIOS()) document.body.classList.add('ios');
    // iOS ignores user-scalable=no: block pinch and double-tap zoom, and undo any zoom that slips through.
    guardTouchZoom(document, () => this.scheduleResize());
    const onFullscreen = () => {
      if (isFullscreen()) this.wasFullscreen = true;
      else if (this.wasFullscreen) {
        // The player closed fullscreen: respect it until they press the fullscreen button.
        this.wasFullscreen = false;
        this.fsDeclined = true;
      }
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen);
    // Keep the login and account forms sized to the actually visible phone
    // viewport, including rotations and the on-screen keyboard, before a hunt
    // has started (syncImmersive intentionally only manages active gameplay).
    const syncViewport = () => {
      const root = document.documentElement;
      const viewport = window.visualViewport;
      const height = Math.max(1, viewport?.height || window.innerHeight || 1);
      const width = Math.max(1, viewport?.width || window.innerWidth || 1);
      root.style.setProperty('--mg-viewport-height', `${height}px`);
      root.style.setProperty('--mg-viewport-width', `${width}px`);
    };
    const sync = () => {
      syncViewport();
      this.syncImmersive();
    };
    syncViewport();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', () => {
      this.tucked = false;
      syncViewport();
      setTimeout(sync, 120);
      setTimeout(syncViewport, 320);
    });
    screen.orientation?.addEventListener?.('change', () => {
      this.tucked = false;
      sync();
      setTimeout(syncViewport, 320);
    });
    window.visualViewport?.addEventListener?.('resize', syncViewport);
    const onViewport = () => {
      // A Klever confirm sheet resizes the page. Resizing back dismisses that sheet.
      // The hunter camp also follows the toolbar, or a black band stays where it was.
      if (this.walletBusy || !(this.started || this.charSelect?.active)) return;
      this.scheduleResize();
    };
    window.visualViewport?.addEventListener('resize', onViewport);
    window.visualViewport?.addEventListener('scroll', onViewport);
    document.addEventListener('fullscreenchange', onViewport);
    document.addEventListener('webkitfullscreenchange', onViewport);
    // Safari counts a tap as touchend or click. pointerdown is too early, so iPad keeps its toolbar.
    const ask = (e) => {
      if (!this.started || this.walletBusy || this.fsPending) return;
      if (e.target.closest?.('input, textarea, select, #btn-fs, #cs-fs, #title, #wallet-help, #loading, #account-panel')) return;
      const tablet = isTablet();
      if (!this.input.touch && !tablet) return;
      if (this.isLandscape() || tablet) this.enterImmersive({ gesture: true, lock: false });
      else if (e.target.closest?.('#rotate-overlay')) this.enterImmersive({ gesture: false, lock: false });
    };
    window.addEventListener('touchend', ask, { capture: true });
    window.addEventListener('click', ask, { capture: true });
    sync();
  }

  isLandscape() {
    return landscapeNow();
  }

  syncImmersive() {
    if (this.walletBusy) return;
    if (!this.started) {
      // Before the hunt only the stage size follows rotation and the toolbar: no fullscreen prompt.
      if (this.charSelect?.active) this.scheduleResize();
      return;
    }
    if (!this.input.touch) {
      this.scheduleResize();
      return;
    }
    if (this.isLandscape() || isTablet()) this.enterImmersive();
    else {
      document.documentElement.classList.remove('landscape-full');
      this.tucked = false;
      this.clearTuck();
      this.scheduleResize();
    }
  }

  /**
   * Landscape phones: adapt the game viewport without forcing page scroll or toolbar hacks.
   * `gesture` is set when this runs inside a tap, which is when browsers allow fullscreen.
   */
  enterImmersive({ gesture = false, lock = false, explicit = false } = {}) {
    document.documentElement.classList.add('landscape-full');
    const now = performance.now();
    const tablet = isTablet();
    // Fullscreen only from a real tap. Orientation change must not prompt on its own.
    // Ask from a tap, and only until it fails or the player leaves fullscreen. Asking on every tap made
    // iPad Brave jump between sizes each time the hunter touched the screen.
    if (!isFullscreen() && !this.fsPending && gesture && (explicit || !this.fsDeclined) && fullscreenSupported()) {
      this.fsTriedAt = now;
      this.fsPending = true;
      requestGameFullscreen(lock && gesture).then((ok) => {
        this.fsPending = false;
        if (!ok) this.fsDeclined = true;
        if (ok) this.clearTuck();
        // If fullscreen is unavailable, keep the browser chrome as-is. Scrolling
        // the Klever WebView during rotation can trigger another renderer reset.
        this.scheduleResize();
      });
    }
    // Do not change document height or scroll position on orientation changes.
    // Klever's Android WebView emits several viewport events while rotating; page
    // scrolling here causes repeated canvas reallocations during the transition.
    this.scheduleResize();
  }

  /** Scroll the mobile URL bar off, then pin the game to the visible screen. */
  tuckChrome() {
    if (isFullscreen() || this.tuckTimer) return;
    const html = document.documentElement;
    const tall = window.innerHeight + 120 + 'px';
    html.style.height = 'auto';
    html.style.minHeight = tall;
    html.style.overflow = 'auto';
    document.body.style.minHeight = tall;
    const kick = () => window.scrollTo(0, 80);
    kick();
    setTimeout(kick, 40);
    this.tuckTimer = setTimeout(() => {
      this.tuckTimer = 0;
      if (!document.documentElement.classList.contains('landscape-full')) return;
      if (isFullscreen()) this.clearTuck();
      else window.scrollTo(0, 1);
      document.documentElement.style.overflow = 'hidden';
      this.resize();
    }, 280);
  }

  clearTuck() {
    if (this.tuckTimer) {
      clearTimeout(this.tuckTimer);
      this.tuckTimer = 0;
    }
    const html = document.documentElement;
    html.style.overflow = '';
    html.style.height = '';
    html.style.minHeight = '';
    document.body.style.minHeight = '';
  }

  /* ------------------------------ quality ------------------------------ */
  setQuality(id) {
    const next = qualityById(id);
    if (!next) return false;
    const changed = this.quality.id !== next.id
      || this.quality.dpr !== next.dpr
      || this.quality.shadowSize !== next.shadowSize
      || this.quality.density !== next.density
      || this.quality.shadows !== next.shadows;
    Object.assign(this.quality, next);
    try {
      localStorage.setItem('mg-quality', next.id);
      localStorage.setItem(QUALITY_CHOICE_KEY, '1');
    } catch { /* private mode */ }
    if (!changed) return false;
    this.applyQuality();
    if (this.fx) this.fx.quality = this.quality;
    this.hud?.toast?.(`Graphics: ${this.quality.label}. Foliage density applies on reload.`, 2600);
    return true;
  }

  cycleQuality() {
    const i = Math.max(0, QUALITIES.findIndex((q) => q.id === this.quality.id));
    const next = QUALITIES[(i + 1) % QUALITIES.length];
    this.setQuality(next.id);
  }

  viewDistance() {
    const fogFar = this.sky?.fog?.far;
    const qFar = this.quality?.viewFar || 150;
    return Math.max(72, Number.isFinite(fogFar) ? fogFar : qFar);
  }

  syncViewDistance() {
    const far = this.viewDistance() + 8;
    if (this.camera && Math.abs(this.camera.far - far) > 0.5) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
    if (this.world) this.world.streamRadius = this.viewDistance();
  }

  drawStats() {
    const info = this.renderer?.info?.render || {};
    const mem = this.renderer?.info?.memory || {};
    return {
      triangles: info.triangles | 0,
      calls: info.calls | 0,
      fogFar: this.sky?.fog?.far ?? 0,
      camFar: this.camera?.far ?? 0,
      streamRadius: this.world?.streamRadius ?? 0,
      parked: this.world?.parked?.length | 0,
      geometries: mem.geometries | 0,
      textures: mem.textures | 0,
      heap: (typeof performance !== 'undefined' && performance.memory && performance.memory.usedJSHeapSize) || 0,
    };
  }

  applyQuality() {
    const q = this.quality;
    if (this.vfx) this.vfx.density = q.density;
    this.syncViewDistance();
    this.renderer.shadowMap.enabled = !!q.shadows;
    if (this.sky?.sun) this.sky.sun.castShadow = !!q.shadows;
    const sh = this.sky.sun.shadow;
    if (sh.mapSize.x !== q.shadowSize) {
      sh.mapSize.set(q.shadowSize, q.shadowSize);
      sh.map?.dispose();
      sh.map = null;
    }
    if (this.world?.haloMat?.uniforms?.uGlow) this.world.haloMat.uniforms.uGlow.value = q.glow ?? 1;
    this.sky.shadowExtent = q.shadowExtent;
    const cam = sh.camera;
    cam.left = -q.shadowExtent;
    cam.right = q.shadowExtent;
    cam.top = q.shadowExtent;
    cam.bottom = -q.shadowExtent;
    cam.updateProjectionMatrix();
    this.resScale = 1;
    this.resize();
  }

  scheduleResize() {
    if (this.resizeFrame) cancelAnimationFrame(this.resizeFrame);
    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = 0;
      this.resize();
    });
    // One more pass once a burst of viewport events (rotation, toolbar, keyboard) has settled.
    // iPad browsers finish a rotation late, so look again a little later too.
    for (const t of this.resizeSettle || []) clearTimeout(t);
    this.resizeSettle = [350, 800, 1500].map((ms) => setTimeout(() => this.resize(), ms));
  }

  resize() {
    const app = document.getElementById('app');
    const vv = window.visualViewport;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const tablet = isTablet();
    // A pinch or an input zoom leaves the visual viewport smaller than the page: never size the game to it.
    const zoomed = !!vv && Math.abs((vv.scale || 1) - 1) > 0.01;
    if (this.input?.touch && (this.isLandscape?.() || tablet)) {
      let top = 0;
      if (isFullscreen()) {
        w = window.innerWidth;
        h = window.innerHeight;
      } else if (tablet || zoomed) {
        // iPad: the toolbar does not slide away, so the layout viewport is the screen. The visual viewport
        // also shrinks for the on-screen keyboard and for zoom, which squashed the whole game on iPad Brave.
        // After a rotation iOS can report one of the two stale for a while: take the smaller, so nothing
        // hangs below the toolbar, and the settle passes pick up the final size.
        const cw = document.documentElement.clientWidth || window.innerWidth;
        const ch = document.documentElement.clientHeight || window.innerHeight;
        w = Math.min(cw, window.innerWidth || cw);
        h = Math.min(ch, window.innerHeight || ch);
      } else if (vv) {
        w = vv.width;
        h = vv.height;
        top = Math.round(vv.offsetTop || 0);
      }
      if (app) {
        app.style.left = '0px';
        app.style.top = top + 'px';
        app.style.width = Math.round(w) + 'px';
        app.style.height = Math.round(h) + 'px';
      }
    } else if (app) {
      app.style.left = '';
      app.style.top = '';
      app.style.width = '';
      app.style.height = '';
    }
    w = Math.round(w);
    h = Math.round(h);
    if (w < 2 || h < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dpr) * this.resScale;
    const key = w + 'x' + h + '@' + dpr + ':' + this.camera.fov;
    // Viewport events arrive in bursts (rotation, toolbar, keyboard). Reallocating the canvas for an
    // unchanged size flickers and, on iPad, can cost the tab its GPU memory.
    if (key === this.sizeKey && this.renderer.domElement.width > 1) {
      this.hud?.layoutHud?.();
      return;
    }
    this.sizeKey = key;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.2 ? 46 : 38;
    this.camera.updateProjectionMatrix();
    this.pxScale = this.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const cw = this.renderer.domElement.width;
    const ch = this.renderer.domElement.height;
    hideUniforms.uHideRadius.value = hideRadiusPx(cw, ch);
    // Big screens scale the HUD up; a landscape phone smaller than a typical Android phone scales it
    // down, so an iPhone in Safari shows the same HUD as Android instead of a squeezed one.
    const phone = phoneHudScale({ w, h, touch: !!this.input?.touch });
    const ui = phone < 1 ? phone : Math.max(1, Math.min(1.5, h / 820));
    document.documentElement.style.setProperty('--ui', ui.toFixed(3));
    this.hud?.layoutHud?.();
  }

  /* ------------------------------ helpers ------------------------------ */
  shake(a) {
    // A monster's shake fades with its distance from the hunter (see engine/shakeFalloff.js).
    const src = this.shakeFrom;
    if (src && this.player) a *= shakeFalloff(Math.hypot(src.x - this.player.pos.x, src.z - this.player.pos.z));
    this.shakeAmt = Math.max(this.shakeAmt, a);
  }

  hitstop(t) {
    if (this.debug?.autoAttack) return;
    this.hitstopT = Math.max(this.hitstopT, t);
  }

  punch(a) {
    this.punchAmt = Math.max(this.punchAmt, a);
  }

  slowmo(t, k = 0.3) {
    this.slowT = Math.max(this.slowT, t);
    this.slowK = k;
  }

  screenOf(x, y, z, withVis = false) {
    this.tmpV.set(x, y, z).project(this.camera);
    const sx = (this.tmpV.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-this.tmpV.y * 0.5 + 0.5) * window.innerHeight;
    if (withVis) return [sx, sy, this.tmpV.z < 1 && Math.abs(this.tmpV.x) < 1.15 && Math.abs(this.tmpV.y) < 1.15];
    return [sx, sy];
  }

  itemsChanged() {
    this.catalog?.checkPin?.();
    this.syncHotbarCounts();
    this.hud.updateSlots(this.items, this.sel);
  }

  /** A hotbar slot pinned to a stack of goods or parts shows how many the bag holds. */
  syncHotbarCounts() {
    const pr = this.progress;
    for (const it of this.items) {
      const ref = it?.bagRef;
      if (!ref) continue;
      if (ref.k === 'good') it.count = pr.good(ref.id);
      else if (ref.k === 'part') it.count = pr.count(ref.id);
    }
  }

  /* ------------------------------ trading ------------------------------ */

  tradeRequest(player) {
    if (!player?.id) return false;
    if (this.tradeState) {
      this.hud.toast('You are already trading.', 1400);
      return false;
    }
    if (!this.mmo?.requestTrade?.(player.id)) {
      this.hud.toast(tradeMessage('trade_offline'), 1800);
      return false;
    }
    return true;
  }

  /** How many bag slots are free, told to the trading partner. */
  freeSlots() {
    try {
      return Math.max(0, BAG_SLOTS - this.progress.bagSlotsUsed());
    } catch {
      return 28;
    }
  }

  repaintTrade() {
    this.tradeView?.();
  }

  hideTradeInvite() {
    document.getElementById('trade-invite')?.remove();
    clearInterval(this.tradeInviteTimer);
  }

  showTradeInvite(msg) {
    this.hideTradeInvite();
    const hud = document.getElementById('hud');
    if (!hud) return;
    const box = document.createElement('div');
    box.id = 'trade-invite';
    box.className = 'mg-frame pe';
    box.setAttribute('role', 'dialog');
    const name = String(msg.from_name || 'A hunter').slice(0, 24);
    box.innerHTML = `<small>Trade request</small><p><b></b> wants to trade with you.</p><p class="mg-social-count"></p>
      <div class="mg-social-btns"><button type="button" class="mg-btn" data-act="yes">Accept</button><button type="button" class="mg-btn quiet" data-act="no">Decline</button></div>`;
    box.querySelector('b').textContent = name;
    hud.appendChild(box);
    const count = box.querySelector('.mg-social-count');
    const tick = () => {
      const left = Math.max(0, Math.ceil(((msg.expires_at || 0) - Date.now()) / 1000));
      count.textContent = left ? `Expires in ${left}s` : '';
      if (!left && (msg.expires_at || 0) < Date.now() - 2000) this.hideTradeInvite();
    };
    tick();
    this.tradeInviteTimer = setInterval(tick, 500);
    box.querySelector('[data-act="yes"]').onclick = () => { this.mmo?.respondTrade(msg.from_id, true); this.hideTradeInvite(); };
    box.querySelector('[data-act="no"]').onclick = () => { this.mmo?.respondTrade(msg.from_id, false); this.hideTradeInvite(); };
    this.audio.select?.();
  }

  /** Every trade_* frame from the world. */
  onTradeFrame(msg) {
    const t = msg.type;
    if (t === 'trade_request') return this.showTradeInvite(msg);
    if (t === 'trade_pending') {
      this.hud.toast(`Trade request sent to ${msg.to_name || 'that hunter'}.`, 1800);
      return;
    }
    if (t === 'trade_open') {
      this.hideTradeInvite();
      this.tradeState = {
        id: msg.trade_id,
        partner: msg.partner,
        stage: 1,
        mine: { gold: 0, items: [], accepted: false },
        theirs: { gold: 0, items: [], accepted: false, free: 28 },
        vault: null,
        note: '',
      };
      this.hud.openPanel('trade', this);
      this.hud.panelId = 'trade';
      this.audio.select();
      this.mmo?.marketRequest?.('market_mine').then((r) => {
        if (this.tradeState && r?.ok) {
          this.tradeState.vault = r.vault || null;
          this.repaintTrade();
        }
      });
      return;
    }
    const st = this.tradeState;
    if (t === 'trade_state') {
      if (!st || st.id !== msg.trade_id) return;
      st.stage = msg.stage;
      st.mine = msg.mine;
      st.theirs = msg.theirs;
      st.partner = msg.partner || st.partner;
      this.repaintTrade();
      return;
    }
    if (t === 'trade_error') {
      this.hud.toast(tradeMessage(msg.code), 2200);
      if (st) { st.note = tradeMessage(msg.code); this.repaintTrade(); }
      return;
    }
    if (t === 'trade_cancel') {
      this.hideTradeInvite();
      this.hud.toast(tradeMessage(msg.reason), 2400);
      this.endTrade();
      return;
    }
    if (t === 'trade_done') {
      if (!st) return;
      // What left this hunter's bag, then what arrived. The server already moved it in its own record.
      for (const it of msg.gave?.items || []) this.marketTake(it.kind, it.id, it.qty);
      if (msg.gave?.gold) this.marketGold(-msg.gave.gold);
      for (const it of msg.got?.items || []) this.marketGive(it.kind, it.id, it.qty);
      if (msg.got?.gold) this.marketGold(msg.got.gold);
      this.hud.toast('Trade complete.', 2200);
      this.audio.quest?.();
      st.finished = true;
      this.endTrade();
    }
  }

  /** Closes the trade window and forgets the trade. */
  endTrade() {
    const st = this.tradeState;
    if (!st) return;
    st.finished = true;
    this.tradeState = null;
    this.tradeView = null;
    if (this.hud.panelOpen && this.hud.panelId === 'trade') this.hud.closePanel();
  }

  /** Asks the world for another hunter's equipment; the answer opens their inspect window. */
  inspectHunter(player) {
    if (!player?.id) return false;
    if (!this.mmo?.requestInspect?.(player.id)) {
      this.hud.toast('Inspecting needs the online world.', 1600);
      return false;
    }
    return true;
  }

  onInspectResult(msg) {
    if (!msg?.ok) {
      this.hud.toast(msg?.message || 'Could not inspect that hunter.', 1800);
      return;
    }
    this.hud.openPanel('inspect', this, { inspect: msg });
    this.hud.panelId = 'inspect';
    this.audio.select();
  }

  /** Another hunter healed this one: the mending is applied to this hunter's own health. */
  onHealed(msg) {
    const p = this.player;
    if (!p || p.dead) return;
    const n = Math.max(0, Math.min(healCap(p.maxHp), Math.round(Number(msg?.amount) || 0)));
    if (!n) return;
    const before = p.hp;
    p.heal(n);
    const got = Math.max(0, Math.round(p.hp - before));
    if (got > 0) this.hud.floatText(...this.screenOf(p.pos.x, p.pos.y + 2.2, p.pos.z), '+' + got, 'gold');
    // A champion of the group mends as it goes (server/finderChampions.js): the number says enough.
    if (msg.champion) return;
    this.hud.toast(`${String(msg.from_name || 'A hunter').slice(0, 24)} healed you`, 1400);
    this.audio.select();
  }

  /** What this hunter wears, as ids. Sent to the world whenever it changes so others can inspect it. */
  gearReport() {
    const d = this.progress.data;
    const armor = {};
    for (const [slot, id] of Object.entries(d.armor || {})) if (id) armor[slot] = id;
    // `show` is how each piece looks on this screen. The world uses its own catalog for gear it knows and
    // falls back to this for anything newer than the server, so others never see a plain blade instead.
    const show = { held: gearById(d.weapon)?.item?.held || null, armor: this.progress.armorLook?.() || {} };
    // The enchantments worn (every screen draws their aura) and the skills held (casts play at the same size).
    const ench = wornEnchantIds(this.progress.wornEnchants);
    const sk = d.skills || {};
    const tal = [...Object.keys(sk.trained || {}).filter((id) => sk.trained[id]), ...Object.keys(sk.learned || {}).filter((id) => (sk.learned[id] | 0) > 0)];
    return { weapon: d.weapon || null, armor, cls: d.skills?.classId || null, show, ench, tal };
  }

  syncGearReport(dt) {
    this.gearReportT = (this.gearReportT || 0) - dt;
    if (this.gearReportT > 0 || !this.mmo) return;
    this.gearReportT = 0.5;
    const report = this.gearReport();
    const key = JSON.stringify(report);
    if (key === this.gearReportKey && this.gearReportConn === this.mmo.ws) return;
    if (this.mmo.sendGearReport?.(report)) {
      this.gearReportKey = key;
      this.gearReportConn = this.mmo.ws;
    }
  }

  /** Hotbar taps select gear. Potions and philters are drunk on the tap. */
  onHotbar(i) {
    if (this.player?.dead) return;
    const it = this.items[i];
    if (!it) return;
    if (it.bagRef) {
      const ref = it.bagRef;
      if (ref.k === 'gear') { if (!this.progress.worn(ref.id)) this.wearPiece(ref.id); }
      else if (ref.k === 'good') {
        if (!this.progress.good(ref.id)) this.hud.toast(`No ${it.name.toLowerCase()} left`, 1200);
        else if (boneOf(ref.id)) this.buryBones(1, null, ref.id);
        else if (!GOODS[ref.id]?.heal) this.hud.toast(it.name, 900);
        else this.eatGood(ref.id);
        this.itemsChanged();
      } else if (ref.k === 'part' && boneOf(ref.id)) {
        if (!this.progress.count(ref.id)) this.hud.toast(`No ${it.name.toLowerCase()} left`, 1200);
        else this.buryBones(1, null, ref.id);
        this.itemsChanged();
      } else this.hud.toast(it.name, 900);
      return;
    }
    if (it.kind === 'use') {
      this.player?.tryAttack(it);
      return;
    }
    this.selectSlot(i);
  }

  restoreItemHotbar() {
    const saved = this.progress.data.itemHotbar;
    if (!Array.isArray(saved) || saved.length !== this.items.length) return;
    const defaults = this.items.slice();
    const restored = saved.map((ref, i) => {
      if (!ref || typeof ref.id !== 'string') return defaults[i];
      if (ref.equipped) return defaults.find(it => it._equippedWeapon) || defaults[i];
      // A starter tool saved on an old layout is not owned: its slot stays empty, never another item's copy.
      if (!ref.bagRef && UNOWNED_STARTER.has(ref.id)) return { ...ITEMS[7] };
      const base = defaults.find(it => it.id === ref.id);
      if (base && !ref.bagRef) return base;
      if (!ref.bagRef && ref.id === 'blade') return { ...ITEMS[0] };
      const gear = gearById(ref.id);
      if (ref.bagRef === 'gear' && gear && this.progress.crafted(ref.id) && !this.progress.storedGear(ref.id)) {
        return { id: ref.id, name: gear.name, icon: ref.id, kind: 'none', bagRef: { k: 'gear', id: ref.id } };
      }
      if (ref.bagRef === 'good' && GOODS[ref.id]) {
        return { id: ref.id, name: GOODS[ref.id].name, icon: ref.id, kind: 'none', bagRef: { k: 'good', id: ref.id } };
      }
      if (ref.bagRef === 'part' && MATERIALS[ref.id]) {
        return { id: ref.id, name: MATERIALS[ref.id].name, icon: ref.id, kind: 'none', bagRef: { k: 'part', id: ref.id } };
      }
      return defaults[i];
    });
    this.items = restored;
  }

  selectInitialHotbarSlot() {
    const slot = this.items.findIndex(it => it._equippedWeapon && !it.bagRef);
    if (slot >= 0) this.selectSlot(slot, true);
    else {
      this.sel = Math.max(0, this.items.findIndex(it => !it.bagRef && (it.kind === 'melee' || it.kind === 'ranged')));
      this.player.setHeld(this.progress.weaponItem?.held || 'blade');
    }
  }

  itemPreset(slot, save) {
    const pr = this.progress;
    const key = 'bar-' + slot;
    if (save) {
      const ok = preference(pr, key, itemRefs(this.items));
      this.hud.toast(ok ? 'Saved layout ' + slot + ' on this device.' : 'Device storage unavailable.');
      return;
    }
    if (this.player?.dead || this.mmo?.pvpMatchId || this.hud.itemHotbarLocked) {
      this.hud.toast('Unlock the item bar while alive and outside PvP.');
      return;
    }
    const saved = preference(pr, key);
    if (!validLayout(saved, this.items.length)) { this.hud.toast('Save a layout here first.'); return; }
    // Restore from the real belt, never from counts or gear recorded in the preset.
    const original = this.items;
    const previous = pr.data.itemHotbar;
    try {
      this.items = this.baseItems.slice();
      const weapon = pr.weaponItem;
      this.items[0] = { ...(weapon || ITEMS[0]), _equippedWeapon: true };
      pr.data.itemHotbar = saved;
      this.restoreItemHotbar();
      if (!validLayout(itemRefs(this.items), this.items.length)) throw new Error('stale');
    } catch {
      this.items = original;
      this.hud.toast('Layout unavailable. Save the layout again.');
      return;
    } finally {
      pr.data.itemHotbar = previous;
    }
    this.hud.buildHotbar(this.items, i => this.onHotbar(i), i => this.hud.openPanel('bag', this, { assignSlot: i }));
    this.selectInitialHotbarSlot();
    this.saveItemHotbar();
    this.refreshHud();
    this.hud.toast('Applied layout ' + slot + '.');
  }

  saveItemHotbar() {
    this.progress.data.itemHotbar = this.items.map(it => ({
      id: it.id,
      ...(it._equippedWeapon ? { equipped: true } : {}),
      ...(it.bagRef ? { bagRef: it.bagRef.k } : {}),
    }));
    this.progress.save();
  }

  /** Move an inventory item into a chosen hotbar slot without duplicating it. */
  assignHotbarItem(slot, item, sourceSlot) {
    if (this.hud?.itemHotbarLocked) {
      this.hud.toast('Item hotbar is locked in Settings.');
      return false;
    }
    if (!Number.isInteger(slot) || slot < 0 || slot >= this.items.length || !item) return false;
    const existing = this.items.findIndex(it => it.id === item.id);
    if (existing === slot) return true;
    const previous = this.items[slot];
    this.items[slot] = item;
    if (existing >= 0) this.items[existing] = previous || { ...ITEMS[7] };
    this.hud.buildHotbar(this.items, (i) => this.onHotbar(i), (i) => this.hud.openPanel('bag', this, { assignSlot: i }));
    if (this.sel === slot && !item.bagRef) this.selectSlot(slot, true);
    this.saveItemHotbar();
    return true;
  }

  /**
   * A browser can lose its graphics for a moment (its graphics process restarts, a phone takes the memory back).
   * The 3D view comes back by itself, but every 2D picture is wiped: the hot bar's items, portraits, skill pictures
   * and the minimap stayed blank until the page was loaded again. So when graphics come back they are all painted
   * again (engine/graphicsLoss.js), and World 1's log is told what this device did, since what makes a device lose
   * its graphics can only be found from the devices it happens on.
   */
  watchGraphics() {
    if (this.graphicsWatch || !this.canvas?.addEventListener) return;
    watchPage();
    let lostAt = 0;
    let stuck = 0;
    this.graphicsLosses = 0;
    this.canvas.addEventListener('webglcontextlost', () => {
      if (lostAt) return;
      lostAt = performance.now();
      this.graphicsLosses++;
      const info = this.renderer?.info;
      this.graphicsLost = {
        n: this.graphicsLosses,
        up: Math.round(lostAt / 1000),
        hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
        geo: info?.memory?.geometries ?? null,
        tex: info?.memory?.textures ?? null,
        calls: info?.render?.calls ?? null,
        tris: info?.render?.triangles ?? null,
      };
      // Not back in good time: the "couldn't start 3D graphics" card is up by now (glFail.js). Say so.
      stuck = setTimeout(() => {
        stuck = 0;
        this.reportGraphicsLoss({ restored: false, ms: Math.round(performance.now() - lostAt) });
      }, GL_RESTORE_MS + 1500);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      if (!lostAt) return;
      if (stuck) clearTimeout(stuck);
      stuck = 0;
      // Reported once the pictures are painted again, with how that went (repaintPictures).
      this.graphicsBack = { restored: true, ms: Math.round(performance.now() - lostAt) };
      lostAt = 0;
    });
    this.graphicsWatch = onGraphicsRestored((info) => this.repaintPictures(info), 10);
  }

  /** Paint again every picture the browser wiped when it lost its graphics. Gives what was done, for the report. */
  repaintPictures(info = {}) {
    const done = { why: info.why || '', kept: info.kept || 0, hotbar: 0, hud: 0, maps: false, panel: '' };
    const step = (fn) => {
      try {
        return fn();
      } catch (err) {
        // One picture failing must not leave the rest blank.
        console.warn('repaint', err);
        return null;
      }
    };
    const t0 = performance.now();
    let t1 = t0;
    /** How long each part took, for the report: a slow one freezes the game while it runs. */
    const lap = () => {
      const now = performance.now();
      const ms = Math.round(now - t1);
      t1 = now;
      return ms;
    };
    if (this.hud && this.items) {
      step(() => {
        if (!this.hud.slots?.length) return;
        this.hud.buildHotbar(this.items, (i) => this.onHotbar(i), (i) => this.hud.openPanel('bag', this, { assignSlot: i }));
        this.itemsChanged();
        done.hotbar = this.items.length;
      });
      done.hotbarMs = lap();
      done.hud = step(() => this.hud.repaintPictures()) || 0;
      done.hudMs = lap();
      step(() => {
        if (this.player) this.hud.updateSkillbar(this);
      });
      // The pet bar's skills are painted when it is made up: the skill pictures above cover them.
      step(() => {
        const open = this.hud.panelOpen ? this.hud.panelId : null;
        if (open && REPAINT_PANELS.includes(open)) {
          this.hud.openPanel(open, this);
          done.panel = open;
        }
      });
    }
    // The maps are painted once, as the world is built: on the first pass only (a second would do the work twice).
    lap();
    if (info.pass === undefined || !String(info.why || '').endsWith('-again')) done.maps = !!step(() => this.world?.repaintMaps?.());
    done.mapsMs = lap();
    done.repaintMs = Math.round(performance.now() - t0);
    this.lastRepaint = done;
    const back = this.graphicsBack;
    if (back) {
      this.graphicsBack = null;
      this.reportGraphicsLoss({ ...back, ...done });
    }
    return done;
  }

  /** One line to World 1's log about a loss of graphics on this device: the first three of a visit. */
  reportGraphicsLoss(data) {
    const lost = this.graphicsLost || {};
    const n = lost.n || this.graphicsLosses || 1;
    if (n > 3) return;
    let gpu = '';
    try {
      const gl = this.renderer?.getContext?.();
      const ext = gl && !gl.isContextLost() && gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').slice(0, 120);
    } catch {
      /* a report must never break the game */
    }
    const heap = typeof performance !== 'undefined' && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    sendClientNote(n === 1 ? 'gl-lost' : `gl-lost-${n}`, {
      ...lost,
      ...data,
      realm: this.world?.realm || '',
      zone: String(this.hud?.el?.area?.textContent || this.zone || '').slice(0, 40),
      size: this.canvas ? `${this.canvas.width}x${this.canvas.height}` : '',
      dpr: typeof devicePixelRatio === 'number' ? Math.round(devicePixelRatio * 100) / 100 : null,
      mem: typeof navigator !== 'undefined' ? navigator.deviceMemory ?? null : null,
      heap,
      gpu,
      keptCanvases: keptStats().count,
      build: BUILD_ID,
    });
  }

  /** The starter blade stands in for whatever weapon is actually equipped. */
  carried(it) {
    const w = this.progress.weaponItem;
    if (w && it && (it.id === 'blade' || it.held === 'blade')) return { ...w };
    return it;
  }

  selectSlot(i, silent = false) {
    if (i < 0 || i >= this.items.length) return;
    if (this.items[i]?.bagRef) return this.onHotbar(i);
    const raw = this.items[i];
    const it = this.carried(raw);
    if (it !== raw) {
      this.items[i] = it;
      this.hud.buildHotbar(this.items, (n) => this.onHotbar(n), (n) => this.hud.openPanel('bag', this, { assignSlot: n }));
    }
    // Weapon hotbar slots switch the saved equipment, not just the hand model.
    const gear = gearById(it.id);
    if (gear?.type === 'weapon') {
      if (!this.progress.crafted(gear.id) || this.progress.storedGear(gear.id) || !this.progress.meetsReq(gear)) {
        this.hud.toast('That weapon is not available to equip.', 1400);
        return;
      }
      if (!this.progress.worn(gear.id) && !this.progress.toggleWear(gear.id)) {
        this.hud.toast(`${INVENTORY_FULL}: make room in the bag to swap weapons.`, 1800);
        return;
      }
      this.player.setSheath(gear.held);
    } else if (it.kind === 'melee' || it.kind === 'ranged') {
      this.player.setSheath(it.held || null);
    }
    // Taking a two-handed weapon (including the starter axe, hammer and bow) in hand stows the shield.
    if (blocksShield(it) && this.progress.data.armor.shield) {
      // The shield goes back into the bag, which needs a free slot for it.
      const pr = this.progress;
      if (!pr.fitsBag(pr.bagSlotsUsed(pr.wornIds(pr.data.weapon, { ...pr.data.armor, shield: null })))) {
        this.hud.toast(`${INVENTORY_FULL}: make room in the bag to put the shield away.`, 1800);
        return;
      }
      this.progress.data.armor.shield = null;
      this.progress.save();
      this.player.setArmor(this.progress.armorLook());
      this.player.reduction = this.progress.reduction;
      this.syncVitals();
      this.hud.toast('Shield put away: two-handed weapons need both hands.', 2600);
    }
    this.sel = i;
    this.player.setHeld(it.held || null);
    this.syncVitals();
    this.itemsChanged();
    applyWeaponCursor(this);
    if (!silent) {
      this.audio.select();
      this.hud.toast(it.name, 900);
    }
  }

  applyGear(initial = false) {
    const pr = this.progress;
    const p = this.player;
    // Older saves may carry a shield with a two-handed weapon.
    pr.enforceShieldRule();
    refreshEnchants(this);
    p.setArmor(pr.armorLook());
    p.reduction = pr.reduction;
    this.syncVitals();
    const w = pr.weaponItem;
    // Keep the equipped weapon in slot zero until the player deliberately
    // assigns a different item there. Other slots remain freely assignable.
    const equippedSlot = this.items.findIndex(it => it.id === w?.id);
    const activeSlot = equippedSlot >= 0 ? equippedSlot : this.items.findIndex(it => it._equippedWeapon || it.id === 'blade');
    if (activeSlot >= 0) this.items[activeSlot] = w ? { ...w, _equippedWeapon: true } : { ...ITEMS[0], _equippedWeapon: true };
    if (!initial && activeSlot >= 0) this.sel = activeSlot;
    p.setSheath(w?.held || 'blade');
    if (!initial) {
      this.hud.buildHotbar(this.items, (i) => this.onHotbar(i), (i) => this.hud.openPanel('bag', this, { assignSlot: i }));
      this.selectSlot(this.sel, true);
      this.refreshHud();
    }
    applyWeaponCursor(this);
  }

  /** Worn gear the hunter no longer has the levels for comes off, with a note saying what it now asks for. */
  takeOffUnmetGear() {
    const off = this.progress?.takeOffUnmet?.() || [];
    for (const g of off) this.hud?.toast?.(`${g.name} now needs ${reqText(g)}: taken off`, 3600);
    return off;
  }

  /**
   * New balance from the guild master's admin Balance tab was applied (src/net/statLoad.js): gear stats and level
   * requirements may have changed. Take off what the hunter no longer meets, rebuild the weapon in hand and the
   * vitals from the new numbers, and redraw an open gear screen.
   */
  balanceChanged() {
    if (!this.progress || !this.player || !this.items) return;
    this.takeOffUnmetGear();
    this.applyGear();
    this.itemsChanged();
    const open = this.hud?.panelId;
    if (open && ['bag', 'gear', 'forge', 'catalog', 'fletching', 'weaving', 'leatherworking', 'stats'].includes(open)) this.hud.openPanel(open, this);
  }

  syncVitals() {
    const p = this.player;
    if (!p) return;
    const mods = skillMods(this);
    // On even footing (src/data/evenFooting.js) everybody has the same, until they leave the sand.
    const even = this.evenFooting;
    const max = even ? EVEN_HEALTH : 20 + this.progress.bonusHp + (mods.hp || 0);
    if (p.maxHp !== max) {
      const gain = Math.max(0, max - p.maxHp);
      p.maxHp = max;
      p.hp = Math.min(max, p.hp + gain);
    }
    const maxMana = even ? EVEN_SPIRIT : 50 + this.progress.bonusMana + (mods.mana || 0);
    if (p.maxMana !== maxMana) {
      const gain = Math.max(0, maxMana - p.maxMana);
      p.maxMana = maxMana;
      p.mana = Math.min(maxMana, p.mana + gain);
    }
    const maxStamina = even ? EVEN_STAMINA : 100 + (mods.stamina || 0);
    if (p.maxStamina !== maxStamina) {
      const gain = Math.max(0, maxStamina - p.maxStamina);
      p.maxStamina = maxStamina;
      p.stamina = Math.min(maxStamina, p.stamina + gain);
    }
  }

  castSlot(i) {
    this.waitingTap = null;
    const p = this.player;
    if (!p || p.dead) return false;
    const id = this.progress.equipped()[i];
    if (this.mmo?.pvpMatchId) {
      if (id) return castSkill(this, id);
      this.hud.toast('No skill in that slot.', 1400);
      return false;
    }
    if (!id) {
      // The same rule the panels use to label an empty slot (a Ranger's empty slots cast nothing).
      const fallback = slotFallback(i, this.progress.classId);
      if (fallback && i === 0) {
        this.faceForAction();
        p.castBolt();
        return true;
      }
      if (fallback && i === 2) {
        p.castFury();
        return true;
      }
      this.hud.toast('No skill equipped. Press K.');
      return false;
    }
    if (queueTap(this, i, id, performance.now())) return true;
    this.faceForAction();
    return castSkill(this, id);
  }

  chooseClass(id) {
    if (this.player?.dead) return false;
    const cur = this.progress.classId;
    if (!CLASSES[id] || cur === id) return false;
    const cost = cur ? 25 : 0;
    if (this.gold < cost) {
      this.hud.toast('Need 25 gold to walk a different path.');
      return false;
    }
    if (cost) this.addGold(-cost);
    this.progress.setClass(id);
    clearSkillWorld(this);
    this.applyGear();
    this.hud.toast(CLASSES[id].name + ' path chosen.');
    return true;
  }

  learnSkill(id) {
    if (this.player?.dead) return false;
    if (!this.progress.learn(id)) return false;
    this.applyGear();
    const skill = SKILLS[id];
    if (skill) this.hud.toast(skill.name + (skill.max > 1 ? ` rank ${this.progress.talentRank(id)}.` : ' learned.'), 1400);
    return true;
  }

  /** A class trainer teaches a skill for gold. */
  trainSkill(id) {
    if (this.player?.dead) return false;
    const why = this.progress.trainBlock(id);
    if (why) {
      this.hud.toast(why, 1500);
      return false;
    }
    this.progress.train(id);
    this.syncGoldFromProgress();
    this.applyGear();
    this.hud.updateSkillbar?.(this);
    this.audio.select?.();
    this.hud.toast(SKILLS[id].name + ' learned.', 1500);
    return true;
  }

  raiseAttr(id) {
    if (this.player?.dead) return false;
    if (!this.progress.raiseAttr(id)) return false;
    this.applyGear();
    const def = attrDef(this.progress.classId, id);
    if (def) this.hud.toast(def.name + ' raised.', 1200);
    return true;
  }

  raiseWeapon(id) {
    if (this.player?.dead) return false;
    if (!this.progress.raiseWeapon(id)) return false;
    this.applyGear();
    const def = weaponDef(this.progress.classId, id);
    if (def) this.hud.toast(def.name + ' raised.', 1200);
    return true;
  }

  wearPiece(id) {
    if (this.player?.dead) return false;
    const g = gearById(id);
    if (!g || !this.progress.crafted(id)) return false;
    if (this.progress.storedGear(id)) {
      this.hud.toast('That is in the storage crate', 1400);
      return false;
    }
    if (!this.progress.worn(id) && !this.progress.meetsReq(g)) {
      const need = unmetReqs(g, (stat) => this.progress.level(stat));
      this.hud.toast(`Need ${reqText(g, need)} to ${g.type === 'weapon' ? 'wield' : 'wear'} ${g.name}`, 2400);
      return false;
    }
    const was = this.progress.worn(id);
    // A shield needs a free hand: refuse it while a two-handed weapon is worn or in hand.
    if (!was && g.type === 'armor' && g.slot === 'shield' && (this.progress.weaponBlocksShield() || blocksShield(this.items[this.sel]))) {
      this.hud.toast('A shield needs a one-handed weapon or an empty hand.', 2600);
      return false;
    }
    // Worn gear takes no bag slot, so a piece coming off (or swapped out) needs a free one.
    if (!this.progress.wearFits(id)) {
      this.hud.toast(`${INVENTORY_FULL}: make room in the bag to ${was ? 'take that off' : 'swap that in'}.`, 2200);
      return false;
    }
    const shielded = !!this.progress.data.armor.shield;
    this.progress.toggleWear(id);
    this.applyGear();
    // A rider whose Mount slot changes is on the new mount at once, or down on foot with the slot empty.
    if (g.slot === 'mount') this.syncRiddenMount();
    if (shielded && g.type === 'weapon' && !this.progress.data.armor.shield) this.hud.toast('Shield put away: two-handed weapons need both hands.', 2600);
    if (g.type === 'weapon') this.selectSlot(this.sel, true);
    this.audio.select();
    this.hud.toast(was ? `${g.name} unequipped` : `${g.name} equipped`, 1200);
    return true;
  }

  equipSkill(slot, id) {
    if (this.player?.dead) return false;
    if (this.hud?.hotbarLocked) {
      this.hud.toast('Skill buttons are locked in Settings.', 1400);
      return false;
    }
    const ok = this.progress.equip(slot, id);
    if (ok) this.hud.updateSkillbar(this);
    return ok;
  }

  respecSkills() {
    if (this.player?.dead) return false;
    if (!this.progress.classId) return false;
    const learned = Object.keys(this.progress.data.skills.learned).length;
    const attrs = this.progress.data.skills.attrs || {};
    const weapons = this.progress.data.skills.weapons || {};
    const invested = learned || Object.values(attrs).some((n) => n > 0) || Object.values(weapons).some((n) => n > 0);
    if (!invested) {
      this.hud.toast('No skills to respec.');
      return false;
    }
    if (this.gold < 15) {
      this.hud.toast('Respec costs 15 gold.');
      return false;
    }
    this.addGold(-15);
    this.progress.clearLearned();
    clearSkillWorld(this);
    this.applyGear();
    this.hud.toast('Skills cleared. Points returned.');
    return true;
  }

  checkDiscoveries(dt) {
    this.discoverT -= dt;
    if (this.player?.dead) {
      this.discoverT = 0.5;
      return;
    }
    if (this.discoverT > 0) return;
    this.discoverT = 0.5;
    const P = this.player.pos;
    for (const m of this.monsters) {
      if (m.dead || this.progress.seen(m.type)) continue;
      if (Math.hypot(m.x - P.x, m.z - P.z) > 15) continue;
      this.progress.discover(m.type);
      const info = MONSTERS.find((x) => x.id === m.type);
      if (info) {
        this.hud.banner('Catalog updated', info.name, 3000);
        this.audio.quest();
      }
    }
  }

  refreshHud(force = false) {
    const p = this.player;
    this.hud.updateHunter(p, this.character?.name || 'Hunter');
    this.hud.setStamina(p.stamina, p.maxStamina);
    this.hud.updatePet(petStatus(this), this);
    if (force) {
      this.syncTracker();
      this.hud.setGold(this.gold);
      this.hud.setRank(this.rankLetter);
    }
    this.hud.updateSkillbar(this);
    this.syncHotbarCounts();
    this.hud.updateSlots(this.items, this.sel);
  }

  syncTracker() {
    this.catalog?.checkPin?.();
    const t = this.journal.tracker(this.quest);
    this.hud.setQuest(t.text, t.n, t.total);
  }

  claimBounty(index) {
    if (this.player?.dead) return false;
    const r = this.bounties?.claim(index);
    if (!r) return false;
    if (!r.ok) {
      const msg = r.reason === 'cap' ? 'The board pays six times an hour.' : r.reason === 'short' ? 'That posting is not finished.' : 'That posting is gone.';
      this.hud.toast(msg, 2200);
      return false;
    }
    this.addGold(r.gold);
    this.audio.quest();
    this.progress.act('bounty', 1);
    this.hud.toast(`${r.label}: +${r.gold} gold, +${r.xp} ${r.skill} XP.`, 2800);
    if (r.levelled) this.hud.banner('Level up', `${r.skill} ${r.levelled}`, 2600);
    this.syncTracker();
    return true;
  }

  enterRiftFromGate() {
    const r = tryEnterRift(this);
    if (r.ok) {
      this.hud.closePanel();
      this.net?.broadcastWorld?.();
      return true;
    }
    if (r.reason === 'cool') {
      const s = Math.max(1, Math.ceil((r.wait || 0) / 1000));
      this.hud.toast(`The tear is sealed for ${s}s.`, 2400);
    } else if (r.reason === 'guest-session') this.hud.toast('The host opens the rift.', 2400);
    else if (r.reason === 'inside') this.hud.toast('You are already in the tear.', 1800);
    return false;
  }

  /** Hand a quest's gear reward to the hunter. If the bag is full it stays owed and is retried. */
  deliverQuestGear(id, announce = false) {
    const result = this.journal.deliverGear(id);
    if (result === 'granted') {
      const gg = gearById(id);
      this.applyGear();
      if (gg) this.hud.toast(`Earned: ${gg.name}`, 2800);
    } else if (result === 'full' && announce) {
      this.hud.toast(`${INVENTORY_FULL}. Your quest reward waits for you.`, 3200);
    }
    return result;
  }

  applyJournal(events) {
    const list = Array.isArray(events) ? events : events ? [events] : [];
    let hud = false;
    for (const e of list) {
      if (!e) continue;
      if (e.gold) this.addGold(e.gold);
      if (e.xp || e.skillXp) this.grantQuestXp(e.xp, e.skillXp);
      if (e.gear) this.deliverQuestGear(e.gear, true);
      if (e.fanfare) this.audio.quest();
      if (e.banner) this.hud.banner(e.banner[0], e.banner[1], 3800);
      if (e.toast && !e.quiet) this.hud.toast(e.toast, 2800);
      if (e.hud || e.toast || e.complete || e.advance) hud = true;
    }
    if (hud) this.syncTracker();
    if (hud && this.hud.panelId === 'quest' && this.hud.journalRefresh) this.hud.journalRefresh();
  }

  /**
   * A finished quest's XP. Combat XP is shared between the stats the hunter is training (as a kill's is);
   * skill XP goes to the skill the quest belongs to.
   */
  grantQuestXp(xp = 0, skillXp = null) {
    const ups = [];
    const hunterBefore = this.progress.hunterLevel;
    const give = (id, n) => {
      if (!(n > 0)) return;
      const level = this.progress.addXp(id, n);
      if (level) ups.push([id, level]);
    };
    if (xp > 0) {
      for (const [id, n] of splitWhole(Math.round(xp), this.progress.trainFocus)) give(id, n);
      this.hud.toast(`+${Math.round(boostedXp(xp))} combat XP`, 2200);
    }
    for (const [id, n] of Object.entries(skillXp || {})) {
      give(id, n);
      this.hud.toast(`+${Math.round(boostedXp(n))} ${LEVEL_SKILLS[id]?.name || id} XP`, 2200);
    }
    for (const [id, level] of ups) this.hud.banner('Level up', `${LEVEL_SKILLS[id]?.name || id} ${level}`, 2600);
    const hunterAfter = this.progress.hunterLevel;
    if (hunterAfter > hunterBefore) {
      this.hud.banner('Hunter level', `Level ${hunterAfter}`, 3000);
      // Talent points come from Hunter levels (src/data/talents.js skillPointsEarned).
      if (this.progress.classId) this.hud.toast('Talent point earned. Press K.', 2600);
    }
    if (ups.length) this.syncVitals?.();
  }

  /* ------------------------------ gameplay ------------------------------ */
  spawnProjectile(o) {
    const mesh = buildProjectileMesh(o);
    mesh.position.set(o.x, o.y, o.z);
    mesh.rotation.y = Math.atan2(o.vx, o.vz);
    this.scene.add(mesh);
    const proj = { vy: 0, gravity: 0, ...o, mesh, age: 0, hit: new Set() };
    this.projectiles.push(proj);
    initProjectile(this, proj);
  }

  /** A bow or crossbow has spent an arrow on this shot. The monster it is shot at may give it back (src/data/arrowRecovery.js). */
  arrowShot(shot, arrow) {
    const t = this.targeting?.current;
    const mark = arrowMark(this.monsters, shot, t?.kind === 'monster' ? t.ref : null);
    if (mark) this.noteArrow(mark, arrow);
    else shot.stray = arrow;
  }

  /** Counts an arrow shot at a monster. World 1 keeps the count for its own monsters and rolls it when they fall. */
  noteArrow(m, arrow) {
    if (m.serverAuthoritative && m.serverId && this.mmo?.sendArrowShot?.(m.serverId, arrow)) return;
    m.arrowShots = tallyArrow(m.arrowShots, arrow);
  }

  killProjectile(p, fx = true, ground = false) {
    noteProjectileEnd(this, p);
    p.dead = true;
    this.scene.remove(p.mesh);
    p.mesh.traverse((o) => {
      // Arrows of one look share their shape and material, so those stay for the next shot.
      if (o.isMesh && !o.userData.sharedGeo) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    if (fx) endProjectile(this, p, ground);
    else p.trail?.end();
  }

  steerProjectile(p, dt) {
    const m = p.mesh;
    let tx;
    let ty;
    let tz;
    // Another hunter's homing shot (looks only) seeks the same monsters theirs does, so it flies the same path.
    if (p.owner === 'player' || p.owner === 'remote' || p.cosmetic) {
      let best = null;
      let bd = 12;
      for (const mon of this.monsters) {
        if (mon.dead) continue;
        const d = Math.hypot(mon.x - m.position.x, mon.z - m.position.z);
        if (d < bd) {
          bd = d;
          best = mon;
        }
      }
      if (!best) return;
      tx = best.x;
      ty = best.y + best.hover + 0.9;
      tz = best.z;
    } else {
      tx = this.player.pos.x;
      ty = this.player.pos.y + 1;
      tz = this.player.pos.z;
    }
    const sp = Math.hypot(p.vx, p.vz) || 1;
    const dx = tx - m.position.x;
    const dz = tz - m.position.z;
    const d = Math.hypot(dx, dz) || 1;
    const k = Math.min(1, dt * p.homing);
    const nx = p.vx / sp + (dx / d - p.vx / sp) * k;
    const nz = p.vz / sp + (dz / d - p.vz / sp) * k;
    const nl = Math.hypot(nx, nz) || 1;
    p.vx = (nx / nl) * sp;
    p.vz = (nz / nl) * sp;
    p.vy += ((ty - m.position.y) / Math.max(0.6, d / sp) - p.vy) * k;
  }

  /** A shot in the Colosseum ends on the first opponent of whoever loosed it, or on a wall. World 1 has already counted it. */
  /** What this hunter's skills see and strike: the world as it is, or in a match only the opponents (src/systems/arenaCast.js). */
  get skillGame() { return (this.mmo?.pvpMatchId && this.mmo.coliseum?.skills?.view) || this; }

  /** A skill's shot in the Colosseum bends to the opponent World 1 has it going to. */
  seekFighter(p, dt) {
    const arena = this.mmo?.coliseum;
    const f = arena?.fighter?.(p.seek);
    const at = f && !f.out && arena.whereIs(p.seek);
    if (!at) { p.seek = null; return; }
    const m = p.mesh.position;
    const sp = Math.hypot(p.vx, p.vz) || 1;
    const dx = at.x - m.x;
    const dz = at.z - m.z;
    const d = Math.hypot(dx, dz) || 1;
    // It never turns back: one that has gone by keeps going.
    if ((dx * p.vx + dz * p.vz) / (d * sp) < -0.2) { p.seek = null; return; }
    const k = Math.min(1, dt * (5 + 8 / d));
    const nx = p.vx / sp + (dx / d - p.vx / sp) * k;
    const nz = p.vz / sp + (dz / d - p.vz / sp) * k;
    const nl = Math.hypot(nx, nz) || 1;
    p.vx = (nx / nl) * sp;
    p.vz = (nz / nl) * sp;
    p.vy += ((at.y + 1.05 - m.y) / Math.max(0.12, d / sp) - p.vy) * k;
  }

  arenaShotStops(p) {
    const at = p.mesh.position;
    if (p.age > 0.03 && this.world.colosseum.stopsShot(at.x, at.z)) return true;
    const arena = this.mmo?.coliseum;
    // An arrow that goes through flies on behind whom it has struck.
    if (!arena?.match || (p.skill && p.pierce)) return false;
    const team = p.owner === 'player' ? arena.match.team : arena.teamOf(p.shooter);
    for (const f of arena.match.fighters.values()) {
      if (f.out || f.team === team) continue;
      const pos = arena.whereIs(f.id);
      if (pos && Math.hypot(pos.x - at.x, pos.z - at.z) < 0.5 + p.r) return true;
    }
    return false;
  }

  updateProjectiles(dt) {
    const P = this.player;
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.age += dt;
      p.vy -= p.gravity * dt;
      const m = p.mesh;
      m.position.x += p.vx * dt;
      m.position.y += p.vy * dt;
      m.position.z += p.vz * dt;
      if (p.kind === 'bolt' || p.kind === 'orb' || p.kind === 'ember' || p.kind === 'frost') m.rotation.x += dt * 8;
      if (p.kind === 'crescent') m.rotation.y += dt * 16;
      if (p.kind === 'holybolt') m.rotation.y += dt * 9;
      if (p.kind === 'holyshield') m.rotation.z += dt * 11;
      if (p.kind === 'gloom') m.rotation.y += dt * 5;
      if (p.kind === 'lavabolt' || p.kind === 'waterbolt' || p.kind === 'sapbolt' || p.kind === 'wickerbolt' || p.kind === 'felbolt' || p.kind === 'lightbolt' || p.kind === 'hellbolt' || p.kind === 'pitbolt' || p.kind === 'hexbolt' || p.kind === 'moonbolt' || p.kind === 'cannonball' || p.fxStyle?.spin) m.rotation.x += dt * 6;
      if (p.seek) this.seekFighter(p, dt);
      else if (p.homing && p.age > 0.25) this.steerProjectile(p, dt);
      tickProjectile(this, p, dt);
      if (p.age > p.life) {
        this.killProjectile(p, p.kind !== 'arrow');
        continue;
      }
      const gh = this.world.heightAt(m.position.x, m.position.z);
      if (m.position.y < gh + 0.1 || gh > m.position.y + 0.9) {
        this.killProjectile(p, true, true);
        continue;
      }
      if (this.world.realm === 'colosseum' && this.arenaShotStops(p)) {
        this.killProjectile(p, true);
        continue;
      }
      if (p.owner === 'remote' || p.cosmetic) {
        // Another hunter's shot stops on the first monster it meets, as theirs did. Looks only.
        if (!p.pierce) {
          for (const mon of this.monsters) {
            if (mon.dead) continue;
            if (Math.hypot(mon.x - m.position.x, mon.z - m.position.z) < mon.radius + p.r && Math.abs(m.position.y - (mon.y + (mon.hover || 0) + 0.8)) < 1.6) {
              this.killProjectile(p, true);
              break;
            }
          }
        }
        continue;
      } else if (p.owner === 'player') {
        for (const mon of this.monsters) {
          if (mon.dead || p.hit.has(mon)) continue;
          const dx = mon.x - m.position.x;
          const dz = mon.z - m.position.z;
          if (Math.hypot(dx, dz) < mon.radius + p.r && Math.abs(m.position.y - (mon.y + (mon.hover || 0) + 0.8)) < 1.6 + ((mon.hover || 0) > 2.5 ? mon.hover : 0)) {
            p.hit.add(mon);
            // An arrow loosed at nothing in particular counts for the first monster it meets.
            if (p.stray) {
              this.noteArrow(mon, p.stray);
              p.stray = null;
            }
            const d = Math.hypot(p.vx, p.vz) || 1;
            const mods = skillMods(this);
            let dealt = scaleDmg(this, Math.round(p.dmg * (0.9 + Math.random() * 0.25)), p.spell ? 'spell' : 'ranged');
            if (!p.spell && this.progress.hasSkill('killshot') && mon.markT > 0) dealt = Math.round(dealt * 1.25);
            let crit = !!p.crit;
            if (!crit && Math.random() < (mods.crit || 0)) {
              crit = true;
              dealt = Math.round(dealt * 1.8);
            }
            this.strikeMonster(mon, dealt, p.vx / d, p.vz / d, p.kind === 'bolt' || p.kind === 'frost' ? 3 : 2, crit, p.spell ? 'spell' : 'ranged');
            if (!p.skill && (p.kind === 'icicle' || p.kind === 'frost') && !mon.dead) mon.afflict('slow', 1.6, 0.7);
            skillOnHit(this, p, mon);
            this.audio.hit();
            P.fury = Math.min(100, P.fury + Math.round(3 * (mods.furyGain || 1)));
            if (!p.pierce) {
              this.killProjectile(p);
              break;
            }
          }
        }
      } else {
        let struck = false;
        if (Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z) < 0.55 + p.r && Math.abs(m.position.y - (P.pos.y + 1)) < 1.2) {
          if (P.hurt(p.dmg, m.position.x - p.vx * 0.1, m.position.z - p.vz * 0.1, 3)) {
            this.audio.hurt();
            if (p.kind === 'icebreath') P.chill(2.2);
            else if (p.kind === 'iceboulder') P.chill(2.6);
            else if (p.slow) P.chill(p.slow);
          }
          struck = true;
        }
        if (this.net?.role === 'host') {
          for (const rp of this.remotes.values()) {
            if (!rp.ready || rp.dead) continue;
            if (Math.hypot(rp.x - m.position.x, rp.z - m.position.z) < 0.7 + p.r && Math.abs(m.position.y - (rp.y + 1)) < 1.3) {
              this.net.sendHurt(rp.id, p.dmg, m.position.x, m.position.z, 3);
              struck = true;
            }
          }
        }
        if (struck) this.killProjectile(p);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  onMonsterKilled(m, { serverAuthoritative = false } = {}) {
    // A monster killed by the Tyrant Rex (or any other monster) gives the hunter nothing.
    if (m.slainBy) return;
    const partyIds = (this.mmo?.party?.members || []).map((member) => member.id);
    if (!killCreditsHunter({ selfId: this.mmo?.you?.id, partyMemberIds: partyIds, attackerId: m.lastAttackerId, dead: !!this.player?.dead, serverKill: !!serverAuthoritative })) {
      if (serverAuthoritative) this.attachServerCorpse(m);
      return;
    }
    this.kills++;
    // Solo and local monsters roll loot here. A World 1 monster pays from the server.
    if (!serverAuthoritative) {
      // A monster the World 1 server runs pays its drops from the server. This branch is every other monster.
      const loot = [];
      if (m.type === 'orcscout') {
        if (Math.random() < 0.72) loot.push({ kind: 'gold', id: 'gold', amount: Math.round(m.def.gold[0] + Math.random() * (m.def.gold[1] - m.def.gold[0])) });
        if (Math.random() < 0.4 && !this.progress.crafted('orcblade')) loot.push({ kind: 'gear', id: 'orcblade', amount: 1 });
      } else {
        const [a, b] = m.def.gold;
        loot.push({ kind: 'gold', id: 'gold', amount: Math.max(1, Math.round(a + Math.random() * (b - a))) });
      }
      if (!m.def?.passive && Math.random() < 0.18) this.dropCoin(m.x, m.y + 0.6, m.z, 0, 'heart');
      for (const d of GEAR_DROPS[m.type] || []) if (Math.random() < d.chance) loot.push({ kind: 'gear', id: d.id, amount: 1 });
      loot.push(...rollInstanceRelic(m));
      const fresh = !this.progress.seen(m.type);
      this.progress.recordKill(m.type);
      loot.push(...this.progress.rollDrops(m.type));
      loot.push(...recoverArrows(m.arrowShots).map((it) => ({ ...it, own: true })));
      if (fresh) this.hud.banner('Catalog updated', m.name, 3000);
      m.loot = loot.length && !m.debugTank ? { items: loot.map((it, i) => ({ i, ...it })) } : null;
      if (m.debugTank) grantDebugTankLoot(this, m);
    } else {
      this.attachServerCorpse(m);
    }
    this.applyJournal(this.journal.onKill(m.type));
    if (this.bounties?.onKill(m.type) && this.hud.panelId === 'quest' && this.hud.journalRefresh) this.hud.journalRefresh();
    if (m.def?.passive) return;
    this.quest.n++;
    if (this.quest.n >= this.quest.total) this.completeQuest();
    else this.syncTracker();
  }

  /* ------------------------------ bodies and loot ------------------------------ */

  /** A slain monster with loot on it stays where it fell until it is looted (or 5 minutes pass). */
  addCorpse(m) {
    m.corpse = true;
    m.corpseAt = Date.now();
    this.corpses.push(m);
    while (this.corpses.length > MAX_BODIES) this.removeCorpse(this.corpses[0], true);
    if (!this.bodyHinted) {
      this.bodyHinted = true;
      this.hud.toast('Right-click a body to loot it.', 3200);
    }
  }

  removeCorpse(c, quiet = false) {
    const at = this.corpses.indexOf(c);
    if (at >= 0) this.corpses.splice(at, 1);
    if (lootWindowTarget() === c) hideLootWindow();
    if (!quiet) this.fx.burst(c.x, c.y + 0.6, c.z, [0xffd23f, 0xffffff, 0xc9b27a], 12, 2.2, 0.08, 0.6);
    c.dispose();
  }

  nearestBody(maxD) {
    const P = this.player?.pos;
    if (!P) return null;
    const here = this.world?.realm || 'over';
    let best = null;
    let bd = maxD;
    for (const c of this.corpses) {
      if (!c.loot?.items?.length || (c.realm || 'over') !== here) continue;
      const d = Math.hypot(P.x - c.x, P.z - c.z);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  updateCorpses(dt) {
    if (!this.corpses.length) {
      if (this.bodyPlated) {
        this.hud.removePlate('body');
        this.bodyPlated = false;
      }
      return;
    }
    const P = this.player?.pos;
    const now = Date.now();
    const here = this.world?.realm || 'over';
    for (const c of [...this.corpses]) {
      if (!c.loot?.items?.length || now - c.corpseAt > BODY_TTL_MS) {
        this.removeCorpse(c, true);
        continue;
      }
      c.obj.visible = (c.realm || 'over') === here;
      if (!c.obj.visible) continue;
      // It can be searched before its last act is over: that goes on to its end, and then it lies still.
      if (c.deadT < (c.lasts || 0)) c.deadAnim(dt);
      if (!P) continue;
      // A small gold glint marks a body that still has loot on it.
      // Its glints go by World 1's clock, at the same moments on every screen that shows the body.
      const glints = clockEvents((c.glintEv = c.glintEv || {}), 0.6, `glint:${Math.round(c.x * 2)}:${Math.round(c.z * 2)}`);
      if (glints.length && Math.hypot(P.x - c.x, P.z - c.z) < 40) {
        this.fx.burst(c.x, c.y + 0.5, c.z, [0xffd23f, 0xfff2c0], 3, 0.9, 0.05, 0.6);
      }
    }
    const open = lootWindowTarget();
    if (open && (!P || !this.corpses.includes(open) || Math.hypot(P.x - open.x, P.z - open.z) > BODY_RANGE + 3)) hideLootWindow();
    const near = this.started && !lootWindowTarget() && !this.uiBlocking ? this.nearestBody(BODY_RANGE - 1) : null;
    if (near) {
      const [sx, sy, vis] = this.screenOf(near.x, near.y + 1.4, near.z, true);
      this.hud.plate('body', `Slain ${near.name}<small>${this.input.touch ? 'tap' : 'right-click or F'} · loot</small>`);
      this.hud.placePlate('body', sx, sy, vis, { dist: Math.hypot(P.x - near.x, P.z - near.z) });
      this.bodyPlated = true;
    } else if (this.bodyPlated) {
      this.hud.removePlate('body');
      this.bodyPlated = false;
    }
  }

  /** The body under the cursor, by ray first and then by the ground near it (small bodies are hard to hit). */
  pickBody(clientX, clientY) {
    if (!this.corpses.length || !this.camera) return null;
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    const o = this.ray.ray.origin;
    const d = this.ray.ray.direction;
    const here = this.world?.realm || 'over';
    let best = null;
    let bestScore = Infinity;
    for (const c of this.corpses) {
      if (!c.loot?.items?.length || (c.realm || 'over') !== here || !c.obj.visible) continue;
      const hits = this.ray.intersectObject(c.obj, true);
      if (hits.length) {
        if (hits[0].distance < bestScore) {
          bestScore = hits[0].distance;
          best = c;
        }
        continue;
      }
      if (Math.abs(d.y) < 1e-4) continue;
      const t = (c.y + 0.4 - o.y) / d.y;
      if (!(t > 0)) continue;
      const gap = Math.hypot(o.x + d.x * t - c.x, o.z + d.z * t - c.z);
      if (gap < 1.6 && 1e6 + gap < bestScore) {
        bestScore = 1e6 + gap;
        best = c;
      }
    }
    return best;
  }

  rightClickBody(x, y) {
    if (this.player?.dead) return false;
    const c = this.pickBody(x, y);
    if (!c) return false;
    this.openBody(c);
    return true;
  }

  openBody(c) {
    if (this.player?.dead) return;
    const P = this.player?.pos;
    if (!c?.loot?.items?.length || !P) return;
    if (Math.hypot(P.x - c.x, P.z - c.z) > BODY_RANGE) {
      this.hud.toast('Move closer to loot the body.', 1600);
      return;
    }
    showLootWindow(c, {
      onTake: (index) => this.takeFromBody(c, index),
      onTakeAll: () => this.takeFromBody(c, 'all'),
      onClose: () => hideLootWindow(),
    });
    this.audio.select();
  }

  /** Takes one item (by its index on the body) or everything. On World 1 the server decides: a solo hunter gets it, a party rolls. */
  takeFromBody(c, which) {
    if (this.player?.dead || !c?.loot) return;
    if (c.loot.server) {
      // World 1 takes only what fits in the bag and leaves the rest on the body for everyone to see.
      const wanted = which === 'all' ? c.loot.items : c.loot.items.filter((it) => it.i === which);
      const room = this.progress.roomForBody(wanted);
      if (wanted.length && !wanted.some((it) => room[it.i] > 0)) {
        this.hud.toast(INVENTORY_FULL, 1800);
        return;
      }
      this.mmo?.lootCorpse?.(c.loot.corpseId, which, room);
      return;
    }
    const items = c.loot.items;
    if (which === 'all') {
      for (let k = 0; k < items.length;) {
        if (this.claimBodyItem(items[k])) items.splice(k, 1);
        else k++;
      }
    } else {
      const k = items.findIndex((it) => it.i === which);
      if (k >= 0 && this.claimBodyItem(items[k])) items.splice(k, 1);
    }
    this.itemsChanged();
    if (!items.length) this.removeCorpse(c);
    else refreshLootWindow(c);
  }

  /** Moves one body item into the bag. Returns true when it is gone from the body (taken or not needed). */
  claimBodyItem(item) {
    const pr = this.progress;
    if (item.kind === 'gold') {
      this.addGold(item.amount);
      this.audio.coin();
      return true;
    }
    if (item.kind === 'gear') {
      const name = gearById(item.id)?.name || item.id;
      if (pr.crafted(item.id)) {
        this.hud.toast(`You already carry ${name}`, 2200);
        return true;
      }
      if (!pr.grantFound(item.id)) {
        this.hud.toast(INVENTORY_FULL, 1800);
        return false;
      }
      this.applyGear();
      noteLoot('gear', item.id, 1);
      this.audio.quest();
      return true;
    }
    const added = item.kind === 'good' ? pr.addGood(item.id, item.amount) : pr.addPart(item.id, item.amount);
    if (added > 0) {
      noteLoot(item.kind, item.id, added);
      item.amount -= added;
      this.audio.coin();
    }
    if (item.amount > 0) {
      this.hud.toast(INVENTORY_FULL, 1800);
      return false;
    }
    return true;
  }

  /** World 1: the server announced loot for a monster that has not died on this screen yet. */
  onServerCorpse(f) {
    if (!f?.corpse_id || !f.monster_id) return;
    const loot = {
      server: true, corpseId: f.corpse_id, party: !!f.party, expiresAt: Number(f.expires_at) || 0,
      items: (f.items || []).map(({ i, kind, id, amount, own }) => ({ i, kind, id, amount, own: !!own })),
    };
    for (const [k, v] of this.serverCorpses) if (v.expiresAt && v.expiresAt < Date.now()) this.serverCorpses.delete(k);
    const dying = this.monsters.find((m) => m.serverId === f.monster_id && m.dead);
    if (dying) dying.loot = loot;
    else this.serverCorpses.set(f.monster_id, loot);
  }

  attachServerCorpse(m) {
    const loot = this.serverCorpses.get(m.serverId);
    if (!loot) return;
    this.serverCorpses.delete(m.serverId);
    m.loot = loot.items.length ? loot : null;
  }

  onServerCorpseUpdate(f) {
    const c = this.corpses.find((x) => x.loot?.corpseId === f.corpse_id);
    const items = (f.items || []).map(({ i, kind, id, amount, own }) => ({ i, kind, id, amount, own: !!own }));
    if (c) {
      c.loot.items = items;
      refreshLootWindow(c);
    }
    for (const v of this.serverCorpses.values()) if (v.corpseId === f.corpse_id) v.items = items;
  }

  onServerCorpseGone(corpseId) {
    const c = this.corpses.find((x) => x.loot?.corpseId === corpseId);
    if (c) this.removeCorpse(c);
    for (const [k, v] of this.serverCorpses) if (v.corpseId === corpseId) this.serverCorpses.delete(k);
    for (const m of this.monsters) if (m.loot?.corpseId === corpseId) m.loot = null;
  }

  completeQuest() {
    const reward = 20 + this.huntStep * 15;
    this.addGold(reward);
    this.huntStep = Math.min(6, this.huntStep + 1);
    this.applyGear();
    const p = this.player;
    p.hp = p.maxHp;
    p.mana = p.maxMana;
    this.quest = { text: `Slay ${5 + this.huntStep * 3} Gate monsters`, n: 0, total: 5 + this.huntStep * 3 };
    this.journal.noteChallenge(`Hunt ${this.huntStep + 1}`, this.quest.total);
    this.syncTracker();
    this.hud.banner('Hunt complete', `+${reward}g`, 3800);
    this.audio.quest();
    this.captureHunter();
    this.fx.ring(p.pos.x, p.pos.y + 0.3, p.pos.z, 0xffd23f, 22, 5, 0.12, 0.7);
    this.fx.burst(p.pos.x, p.pos.y + 1, p.pos.z, [0xffd23f, 0xffffff, 0xffa030], 24, 5, 0.12, 0.9);
  }

  dropLootBag(x, y, z, {
    session = true,
    gold = 6,
    label = 'Loot bag',
    pickupAfter = 1.5,
    magnetAfter = 1.5,
    item = DEBUG_LOOT_ID,
  } = {}) {
    const bag = new THREE.Group();
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 10), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.78, 0.84), new THREE.MeshBasicMaterial({ color: 0xd4892a }));
    const flap = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 0.92), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.16), new THREE.MeshBasicMaterial({ color: 0x7a4010 }));
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 6), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff8d8 }));
    halo.position.y = -0.42;
    flap.position.y = 0.44;
    strap.position.set(0, 0.58, 0);
    pin.position.set(0, 1.05, 0);
    bead.position.set(0, 1.68, 0);
    bag.add(halo, body, flap, strap, pin, bead);
    bag.scale.setScalar(1.45);
    const holder = new THREE.Group();
    holder.add(bag);
    holder.position.set(x, y, z);
    this.scene.add(holder);
    this.pickups.push({
      holder, mesh: bag, kind: 'lootbag', session: !!session, value: gold | 0, label,
      pickupAfter: Math.max(1.5, Number(pickupAfter) || 1.5),
      magnetAfter: Math.max(1.5, Number(magnetAfter) || 1.5),
      item: item || DEBUG_LOOT_ID,
      vx: 0, vz: 0, vy: 1.4, age: 0, grounded: false,
    });
    this.fx?.burst?.(x, y + 0.4, z, [0xd4a84a, 0xffd23f, 0xffffff], 6, 1.4, 0.07, 0.4);
    this.fx?.ring?.(x, y, z, 0xffd23f, 16, 2.4, 0.1, 0.7);
    this.hud?.toast?.(label || 'Loot bag', 3600);
    this.hud?.floatText?.(...this.screenOf(x, y + 1.2, z), label || 'Loot bag', 'gold');
    return true;
  }

  dropCoin(x, y, z, value, kind = 'coin') {
    const geo = kind === 'heart' ? new THREE.BoxGeometry(0.3, 0.3, 0.12) : new THREE.CylinderGeometry(0.2, 0.2, 0.07, 8);
    const mat = new THREE.MeshBasicMaterial({ color: kind === 'heart' ? 0xff4a5c : 0xffd23f });
    const mesh = new THREE.Mesh(geo, mat);
    if (kind === 'coin') mesh.rotation.x = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.set(x, y, z);
    this.scene.add(holder);
    const a = Math.random() * Math.PI * 2;
    const s = 1.5 + Math.random() * 2;
    this.pickups.push({ holder, mesh, kind, value, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 2, age: 0, grounded: false });
  }

  dropBlade(x, y, z) {
    const model = buildHeld('orcblade');
    model.scale.setScalar(0.85);
    const holder = new THREE.Group();
    holder.add(model);
    holder.position.set(x, y, z);
    this.scene.add(holder);
    const a = Math.random() * Math.PI * 2;
    const s = 1.2 + Math.random();
    this.pickups.push({ holder, mesh: model, kind: 'orcblade', value: 0, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4.2, age: 0, grounded: false });
  }

  /**
   * A bag stack lying on the ground: the item itself (the ore, the log, the fish, the monster part), or, for what
   * has no model, a small block, green for monster parts, blue for held things.
   */
  stackMesh(k, id = null) {
    const model = id ? groundItemMesh(k, id) : null;
    if (model) return model;
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const mat = new THREE.MeshBasicMaterial({ color: k === 'part' || k === 'material' ? 0x6fd45a : k === 'held' ? 0x8ec4ff : 0xc6a15a });
    return new THREE.Mesh(geo, mat);
  }

  /** A piece of gear lying on the ground: the weapon itself, or for armour a dark (or holy) gem until dressDrops. */
  gearMesh(gear) {
    const holy = gear.monster === 'holyknight';
    if (gear.type === 'weapon') {
      const mesh = buildHeld(gear.held);
      mesh.scale.setScalar(0.85);
      return mesh;
    }
    const mesh = new THREE.Group();
    const col = holy ? 0xffd27a : 0xff3a1a;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: holy ? 0xffffff : 0x2a2a30 }));
    const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.46), new THREE.MeshBasicMaterial({ color: col, wireframe: true }));
    mesh.add(core, halo);
    mesh.userData.gem = true;
    return mesh;
  }

  /** Armour on the ground turns from its gem into the piece itself, one at a time: the first of a kind takes a moment to build. */
  dressDrops() {
    if (this.time < (this.dressAt || 0)) return;
    const k = this.pickups.find((p) => p.mesh.userData.gem && !p.done);
    if (!k) return;
    this.dressAt = this.time + 0.15;
    const gem = k.mesh;
    gem.userData.gem = false;
    let worn = null;
    try {
      worn = groundArmorMesh(gearById(k.gearId));
    } catch (err) {
      console.warn('no model for armour on the ground', k.gearId, err);
    }
    if (!worn) return;
    worn.rotation.y = gem.rotation.y;
    k.holder.remove(gem);
    gem.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    k.holder.add(worn);
    k.mesh = worn;
  }

  dropStack(k, id, n, x, y, z, sit = null) {
    n = n | 0;
    if (n < 1) return;
    const mesh = this.stackMesh(k, id);
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.set(x, y, z);
    this.scene.add(holder);
    const a = Math.random() * Math.PI * 2;
    const s = 1.2 + Math.random();
    const wait = sit != null ? Math.max(0.4, Number(sit) || 0.4) : null;
    this.pickups.push({
      holder, mesh, kind: 'stack', k, id, n,
      value: 0, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 2, age: 0, grounded: false,
      pickupAfter: wait, magnetAfter: wait,
    });
  }

  dropGear(id, x, y, z, tossed = false) {
    const gear = gearById(id);
    if (!gear) return;
    const holy = gear.monster === 'holyknight';
    const holder = new THREE.Group();
    const mesh = this.gearMesh(gear);
    holder.add(mesh);
    holder.position.set(x, y, z);
    this.scene.add(holder);
    const a = Math.random() * Math.PI * 2;
    const s = 1.2 + Math.random();
    const wait = tossed ? BAG_TOSS_SIT : null;
    this.pickups.push({
      holder, mesh, kind: 'gear', gearId: id, value: 0,
      vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 5, age: 0, grounded: false,
      pickupAfter: wait, magnetAfter: wait,
    });
    this.fx.ring(x, y, z, holy ? 0xffd27a : 0xff3a1a, 16, 3.2, 0.1, 0.6);
    this.fx.burst(x, y, z, holy ? [0xfff0b0, 0x9fd0ff, 0xffffff] : [0xff3a1a, 0xff8a2a, 0xffffff], 18, 4, 0.1, 0.9, 6, 2);
    if (!tossed) {
      this.hud.floatText(...this.screenOf(x, y + 1.2, z), 'Rare drop!', 'crit');
      this.audio.quest();
    }
  }

  /** Toss a bag stack in front of the hunter. Returns false if it could not leave the bag. */
  dropBagItem(spec) {
    if (!spec || !this.player || this.player.dead || !this.started) return false;
    // A mount is never dropped.
    if (spec.k === 'gear' && isMountGear(gearById(spec.id))) {
      this.hud.toast(`${gearById(spec.id).name} is a mount: it cannot be dropped.`, 2000);
      return false;
    }
    if (spec.k === 'gear' && !this.progress.canUnloadGear(spec.id)) {
      this.hud.toast('Make room in your bag for the arrows first.', 1800);
      return false;
    }
    if (this.mmo?.groundReady) return this.dropToWorld(spec);
    const n = Math.max(1, spec.n | 0);
    const P = this.player.pos;
    const toss = tossFrom(P, this.player.yaw);
    const x = toss.x;
    const z = toss.z;
    const y = (this.world?.heightAt?.(x, z) || P.y) + 0.9;
    let label = spec.name || 'Item';
    if (spec.k === 'good') {
      if (!this.progress.takeGood(spec.id, n)) return false;
      label = GOODS[spec.id]?.name || spec.id;
      this.dropStack('good', spec.id, n, x, y, z, BAG_TOSS_SIT);
    } else if (spec.k === 'part') {
      if (!this.progress.takePart(spec.id, n)) return false;
      label = MATERIALS[spec.id]?.name || spec.id;
      this.dropStack('part', spec.id, n, x, y, z, BAG_TOSS_SIT);
    } else if (spec.k === 'gear') {
      const g = gearById(spec.id);
      if (!g || !this.progress.releaseCrafted(spec.id)) return false;
      this.applyGear();
      if (g.type === 'weapon') this.selectSlot(0, true);
      label = g.name;
      this.dropGear(spec.id, x, y, z, true);
    } else if (spec.k === 'held') {
      const it = this.baseItems.find((i) => i.id === spec.id);
      if (!it || it.count == null || it.count < n) return false;
      it.count -= n;
      if (it.kind === 'use') this.progress.setStock(spec.id, it.count);
      this.itemsChanged();
      label = it.name;
      this.dropStack('held', spec.id, n, x, y, z, BAG_TOSS_SIT);
    } else return false;
    this.audio.select();
    this.hud.toast(`Dropped ${label}`, 1400);
    this.fx.burst(x, y, z, [0xc6a15a, 0xffd23f, 0xffffff], 8, 1.8, 0.07, 0.4);
    return true;
  }

  /**
   * On World 1 a dropped stack is World 1's (server/ground.js): it leaves the bag here at once (without telling the
   * world it was spent: the world takes it from its own record as it records the drop), and lands on every screen
   * nearby when World 1 tells of it (onGroundItem). If World 1 says no, it comes back.
   */
  dropToWorld(spec) {
    if (this.player?.dead) return false;
    const n = Math.max(1, spec.n | 0);
    let label = spec.name || 'Item';
    let kind = null;
    let back = null;
    const address = this.progress.address;
    if (spec.k === 'good' || spec.k === 'part') {
      const undo = this.applyMarket(() => takeStackForDrop(this.progress, spec.k, spec.id, n));
      if (!undo) return false;
      kind = spec.k === 'good' ? 'good' : 'material';
      label = (kind === 'good' ? GOODS : MATERIALS)[spec.id]?.name || spec.id;
      back = () => this.applyMarket(undo);
    } else if (spec.k === 'gear') {
      const g = gearById(spec.id);
      if (!g || !this.progress.crafted(spec.id)) return false;
      const undo = this.applyMarket(() => takeGearForDrop(this.progress, spec.id));
      if (!undo) return false;
      if (g.type === 'weapon') this.selectSlot(0, true);
      label = g.name;
      kind = 'gear';
      back = () => this.applyMarket(undo);
    } else if (spec.k === 'held') {
      const it = this.baseItems.find((i) => i.id === spec.id);
      if (!it || it.count == null || it.count < n) return false;
      it.count -= n;
      if (it.kind === 'use') this.progress.setStock(spec.id, it.count);
      this.itemsChanged();
      label = it.name;
      kind = 'held';
      back = () => {
        it.count += n;
        if (it.kind === 'use') this.progress.setStock(spec.id, it.count);
        this.itemsChanged();
      };
    } else return false;
    this.audio.select();
    this.hud.toast(`Dropped ${label}`, 1400);
    this.mmo.dropToGround(kind, spec.id, n).then((r) => {
      // Only a plain "no" from World 1 brings it back: a lost answer may still have dropped it (the record then no
      // longer holds it, and the next reward snapshot keeps the two honest).
      if (this.progress.address !== address || r?.ok || !String(r?.code || '').startsWith('ground_')) return;
      back();
      this.hud.toast(r.message || 'That could not be dropped here.', 2000);
    });
    return true;
  }

  /** A stack World 1 holds came into view (or was just dropped): it lies, bobs and turns the same on every screen. */
  onGroundItem(msg) {
    if (!msg?.id || !this.scene) return;
    let k = this.pickups.find((p) => p.serverGround === msg.id && !p.done);
    if (k) {
      // Told again: a spill that took more on top, or a stack that is now anyone's to take.
      k.ground = msg;
      k.n = msg.qty;
      if (Number.isFinite(Number(msg.ttl))) k.expireAt = this.time + Number(msg.ttl) / 1000 + 5;
      return;
    }
    let mesh = null;
    if (msg.kind === 'gear') {
      const gear = gearById(msg.item);
      if (!gear) return;
      mesh = this.gearMesh(gear);
    } else mesh = this.stackMesh(msg.kind, msg.item);
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.set(msg.x, msg.y + 0.9, msg.z);
    this.scene.add(holder);
    k = {
      holder, mesh, kind: msg.kind === 'gear' ? 'gear' : 'stack', serverGround: msg.id, ground: msg,
      gearId: msg.kind === 'gear' ? msg.item : null, k: msg.kind === 'material' ? 'part' : msg.kind, id: msg.item, n: msg.qty,
      bornAt: this.time - (Number(msg.age) || 0) / 1000, phase: groundPhase(msg.id), age: 0, value: 0, grounded: true,
      // World 1 says how long it still lies (a gather spill lies longer than a dropped stack).
      expireAt: this.time + (Number.isFinite(Number(msg.ttl)) ? Number(msg.ttl) / 1000 : GROUND.ttlMs / 1000) + 5,
    };
    this.pickups.push(k);
    if ((Number(msg.age) || 0) < 600) {
      const gear = msg.kind === 'gear' ? gearById(msg.item) : null;
      if (gear) this.fx.ring(msg.x, msg.y, msg.z, gear.monster === 'holyknight' ? 0xffd27a : 0xff3a1a, 16, 3.2, 0.1, 0.6);
      this.fx.burst(msg.fx ?? msg.x, msg.y + 1, msg.fz ?? msg.z, [0xc6a15a, 0xffd23f, 0xffffff], 8, 1.8, 0.07, 0.4);
    }
  }

  /** A stack left the world (picked up, crumbled away) or went out of view. */
  onGroundGone(msg) {
    const k = this.pickups.find((p) => p.serverGround === msg?.id && !p.done);
    if (!k) return;
    if (msg.taker) {
      const h = k.holder.position;
      this.fx.burst(h.x, h.y, h.z, k.kind === 'gear' ? [0xffd27a, 0xff6a3a, 0xffffff] : [0xc6a15a, 0xffffff], 5, 2, 0.07, 0.3);
    }
    k.done = true;
  }

  /** What this hunter picked up off World 1's ground arrives in the bag. */
  onGroundTaken(msg) {
    const n = Math.max(1, Math.floor(Number(msg?.qty) || 1));
    const id = String(msg?.item || '');
    const P = this.player?.pos;
    if (!P || !this.progress) return;
    let label = id;
    let added = 0;
    if (msg.kind === 'good') {
      added = this.progress.addGood(id, n);
      label = GOODS[id]?.name || id;
      if (added > 0) noteLoot('good', id, added);
    } else if (msg.kind === 'material') {
      added = this.progress.addPart(id, n);
      label = MATERIALS[id]?.name || id;
      if (added > 0) noteLoot('material', id, added);
    } else if (msg.kind === 'gear') {
      const gg = gearById(id);
      label = gg?.name || id;
      if (this.progress.crafted(id)) {
        this.hud.toast(`You already carry ${label}`, 2800);
        return;
      }
      if (this.progress.grantFound(id)) {
        added = 1;
        noteLoot('gear', id, 1);
        this.applyGear();
        if (gg?.type === 'weapon' && this.progress.data.weapon === id) this.selectSlot(0, true);
      }
    } else if (msg.kind === 'held') {
      const it = this.baseItems.find((i) => i.id === id);
      if (it && it.count != null) {
        const cap = POTION_SHOP[id]?.max;
        added = Math.min(n, cap != null ? Math.max(0, cap - (it.count | 0)) : n);
        if (added > 0) {
          it.count += added;
          if (it.kind === 'use') this.progress.setStock(id, it.count);
        }
        label = it.name;
      }
    }
    this.itemsChanged?.();
    if (added < 1) {
      this.hud.toast(INVENTORY_FULL, 1400);
      return;
    }
    if (added < n) this.hud.toast(INVENTORY_FULL, 1400);
    this.audio.coin();
    this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), `+${added > 1 ? added + ' ' : ''}${label}`, 'gold');
  }

  /** Forget every World 1 stack (a new session is told them afresh). */
  clearGroundItems() {
    for (const k of this.pickups) if (k.serverGround) k.done = true;
  }

  /** Whether this hunter's bag has room for a World 1 stack before asking for it. */
  groundFits(k) {
    try {
      if (k.kind === 'gear') return !this.progress.crafted(k.gearId) && this.progress.wouldFit({ gear: 1 });
      if (k.k === 'good') return this.progress.wouldFit({ goods: { [k.id]: k.n } });
      if (k.k === 'part') return this.progress.wouldFit({ materials: { [k.id]: k.n } });
    } catch {
      return true;
    }
    return true;
  }

  /** A World 1 stack: placed by World 1's clock (the toss, then the bob and turn), and asked for when walked onto. */
  updateGroundPickup(k, P) {
    const h = k.holder.position;
    const g = k.ground;
    const age = this.time - k.bornAt;
    const toss = groundToss(g, age);
    const T = sceneClock() + k.phase * 10;
    const ground = Math.max(this.world.heightAt(toss.x, toss.z), 0.4) + 0.4;
    h.set(toss.x, ground + toss.lift + (toss.landed ? Math.sin(T * 4) * 0.06 : 0), toss.z);
    k.mesh.rotation.y = T * 4;
    if (k.done || !toss.landed || !this.player || this.player.dead) return;
    const d = Math.hypot(P.x - h.x, P.z - h.z);
    const mine = !!g.mine;
    if (d > GROUND.takeRange) return;
    if (!mine && !g.shared) {
      if (!k.toldNotMine) {
        k.toldNotMine = true;
        this.hud.toast(`${g.by || 'Another hunter'} dropped that. Only they can pick it up.`, 2200);
      }
      return;
    }
    if (!mine && age * 1000 < GROUND.sitMs) return;
    if (k.asking || this.time < (k.askAgainAt || 0)) return;
    if (!this.groundFits(k)) {
      k.askAgainAt = this.time + 2;
      // A gather spill lies right where the hunter stands to gather: no toast every two seconds while they work.
      if (!g.spill) this.hud.toast(INVENTORY_FULL, 1400);
      return;
    }
    k.asking = true;
    this.mmo?.takeFromGround?.(k.serverGround).then((r) => {
      k.asking = false;
      if (r?.ok) return;
      k.askAgainAt = this.time + 2;
      if (r?.message && r.code !== 'ground_taking') this.hud.toast(r.message, 1600);
    });
  }

  updatePickups(dt) {
    const P = this.player.pos;
    this.dressDrops();
    for (const k of this.pickups) {
      if (k.serverGround) {
        this.updateGroundPickup(k, P);
        if (k.done || this.time > (k.expireAt ?? k.bornAt + GROUND.ttlMs / 1000 + 20)) {
          k.done = true;
          this.scene.remove(k.holder);
          k.holder.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
        }
        continue;
      }
      k.age += dt;
      const h = k.holder.position;
      if (!k.grounded) {
        k.vy -= 18 * dt;
        h.x += k.vx * dt;
        h.z += k.vz * dt;
        h.y += k.vy * dt;
        const gh = Math.max(this.world.heightAt(h.x, h.z), 0.4) + 0.35;
        if (h.y <= gh && k.vy < 0) {
          h.y = gh;
          k.vy = -k.vy * 0.35;
          k.vx *= 0.6;
          k.vz *= 0.6;
          if (Math.abs(k.vy) < 1) k.grounded = true;
        }
      } else {
        const lift = k.kind === 'lootbag' ? 0.58 : 0.4;
        const gh = Math.max(this.world.heightAt(h.x, h.z), 0.4) + lift + Math.sin(this.time * 4 + k.age) * 0.06;
        h.y = gh;
      }
      k.mesh.rotation.y += dt * (k.kind === 'lootbag' ? 1.15 : 4);
      if (k.kind === 'heart') k.mesh.rotation.z = 0;
      const dx = P.x - h.x;
      const dz = P.z - h.z;
      const d = Math.hypot(dx, dz);
      const magnetAfter = k.magnetAfter != null ? k.magnetAfter : 0.6;
      const pickupAfter = k.pickupAfter != null ? k.pickupAfter : 0.5;
      if (k.age > magnetAfter && d < LOOT_MAGNET) {
        const pull = (1 - d / LOOT_MAGNET) * 12 + 3;
        h.x += (dx / (d || 1)) * pull * dt;
        h.z += (dz / (d || 1)) * pull * dt;
        h.y += (P.y + 0.9 - h.y) * Math.min(1, dt * 6);
      }
      if (k.age > pickupAfter && d < PICKUP_REACH) {
        if (k.kind === 'lootbag') {
          k.done = true;
          if (k.value) this.addGold(k.value);
          const itemId = k.item || DEBUG_LOOT_ID;
          const added = this.progress?.addGood?.(itemId, 1, false) || 0;
          if (added > 0 && this.progress?.data) markDebugGranted(this.progress.data, { items: [itemId] });
          if (added > 0) noteLoot('good', itemId, 1);
          this.audio.coin();
          const itemName = k.label || 'Loot bag';
          this.hud.toast(itemName, 2200);
          this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), itemName, 'gold');
          this.fx.burst(h.x, h.y, h.z, [0xd4a84a, 0xffd23f, 0xffffff], 8, 2.2, 0.08, 0.45);
        } else if (k.kind === 'stack') {
          let added = 0;
          let label = MATERIALS[k.id]?.name || GOODS[k.id]?.name || k.id;
          if (k.k === 'good') added = this.progress.addGood(k.id, k.n);
          else if (k.k === 'part') added = this.progress.addPart(k.id, k.n);
          if (added > 0) noteLoot(k.k === 'part' ? 'material' : 'good', k.id, added);
          else if (k.k === 'held') {
            const it = this.baseItems.find((i) => i.id === k.id);
            if (!it || it.count == null) k.done = true;
            else {
              const cap = POTION_SHOP[k.id]?.max;
              const room = cap != null ? Math.max(0, cap - (it.count | 0)) : k.n;
              added = Math.min(k.n, room);
              if (added > 0) {
                it.count += added;
                if (it.kind === 'use') this.progress.setStock(k.id, it.count);
                this.itemsChanged();
              }
              label = it.name;
            }
          }
          if (k.done) {
            /* unknown held stack */
          } else if (added < 1) {
            this.hud.toast(INVENTORY_FULL, 1400);
          } else {
            k.n -= added;
            this.audio.coin();
            this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), `+${added} ${label}`, 'gold');
            this.fx.burst(h.x, h.y, h.z, [0xc6a15a, 0xffffff], 5, 2, 0.07, 0.3);
            if (k.n < 1) k.done = true;
            else this.hud.toast(INVENTORY_FULL, 1400);
          }
        } else if (k.kind === 'heart') {
          k.done = true;
          const before = this.player.hp;
          this.player.heal(scaleHeal(4, this.player.maxHp));
          this.audio.potion();
          this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), '+' + Math.round(this.player.hp - before), 'heal');
          this.fx.burst(h.x, h.y, h.z, [0xff4a5c, 0xffffff], 5, 2, 0.07, 0.3);
        } else if (k.kind === 'gear') {
          const gg = gearById(k.gearId);
          if (this.progress.crafted(k.gearId)) {
            k.done = true;
            this.audio.quest();
            this.hud.toast(`You already carry ${gg.name}`, 2800);
            this.fx.burst(h.x, h.y, h.z, [0xffd27a, 0xff6a3a, 0xffffff], 5, 2, 0.07, 0.3);
          } else if (!this.progress.grantFound(k.gearId)) {
            this.hud.toast(INVENTORY_FULL, 1800);
          } else {
            k.done = true;
            this.audio.quest();
            noteLoot('gear', k.gearId, 1);
            this.hud.toast(`Found: ${gg.name}`, 2800);
            this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), gg.name, 'gold');
            this.applyGear();
            if (gg.type === 'weapon' && this.progress.data.weapon === gg.id) this.selectSlot(0, true);
            this.fx.burst(h.x, h.y, h.z, [0xffd27a, 0xff6a3a, 0xffffff], 5, 2, 0.07, 0.3);
          }
        } else if (k.kind === 'orcblade') {
          if (this.progress.crafted('orcblade')) {
            k.done = true;
            this.audio.quest();
            this.hud.toast('You already carry that blade', 1800);
            this.fx.burst(h.x, h.y, h.z, [0xb0b4bc, 0xe6dcc4, 0xffffff], 5, 2, 0.07, 0.3);
          } else if (!this.progress.grantFound('orcblade')) {
            this.hud.toast(INVENTORY_FULL, 1800);
          } else {
            k.done = true;
            this.audio.quest();
            this.hud.toast('Orc Scout Blade', 1800);
            this.hud.floatText(...this.screenOf(P.x, P.y + 2, P.z), 'Orc Blade', 'gold');
            if (this.progress.data.weapon === 'orcblade') {
              this.applyGear();
              this.selectSlot(0, true);
            }
            this.fx.burst(h.x, h.y, h.z, [0xb0b4bc, 0xe6dcc4, 0xffffff], 5, 2, 0.07, 0.3);
          }
        } else {
          k.done = true;
          this.addGold(k.value);
          this.audio.coin();
          this.fx.burst(h.x, h.y, h.z, [0xffd23f, 0xffffff], 5, 2, 0.07, 0.3);
        }
      } else if (k.age > (k.kind === 'gear' || k.kind === 'stack' || k.kind === 'lootbag' ? 180 : 40)) k.done = true;
      if (k.done) {
        this.scene.remove(k.holder);
        if (k.kind === 'orcblade' || k.kind === 'gear' || k.kind === 'lootbag' || k.kind === 'stack') k.holder.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
        else {
          k.mesh.geometry.dispose();
          k.mesh.material.dispose();
        }
      }
    }
    this.pickups = this.pickups.filter((k) => !k.done);
  }

  onPlayerDeath() {
    this.waitingTap = null;
    cancelSmithingQueues();
    this.hud.hurtFlash();
    this.audio.hurt();
    this.hitstop(0.15);
    this.cancelBury();
    this.cancelStationJob();
    this.cancelDisenchant();
    this.stopWork();
    this.clearFaint();
    this.dropTarget();
    // Let the hunter be seen falling first, then fade the world behind the faint card.
    this.faintShowT = setTimeout(() => this.showFaint(), FAINT_FALL_MS);
  }

  /** The faint card: skull and crossbones over the faded world, a countdown home, and a way to skip it. */
  showFaint(waited = FAINT_FALL_MS) {
    this.faintShowT = 0;
    const el = document.getElementById('faint');
    if (!el || !this.player?.dead) return;
    // On a slow device the fall plays slower than the clock: wait for the hunter to reach the ground.
    if (this.player.state === 'dead' && this.player.stateT < FAINT_FALL_GAME_S && waited < FAINT_FALL_MAX_MS) {
      this.faintShowT = setTimeout(() => this.showFaint(waited + 100), 100);
      return;
    }
    const rift = this.world.realm === 'rift' && this.net?.role === 'guest';
    const where = el.querySelector('.faint-where');
    const gate = this.mmo?.finder?.wakesAt;
    if (where) where.textContent = rift ? 'the rift camp' : gate ? 'your group' : 'Oakhollow';
    const num = el.querySelector('.faint-count');
    const fill = el.querySelector('.faint-bar i');
    const skip = el.querySelector('.faint-skip');
    const help = el.querySelector('.faint-help');
    el.querySelector('.faint-recap')?.remove();
    const recent = defeatLine(this.player, performance.now());
    if (recent && help) {
      const recap = document.createElement('div');
      recap.className = 'faint-recap';
      recap.style.cssText = 'font:13px/1.35 system-ui;color:#ffe3ba;max-width:32ch;margin:5px auto;overflow-wrap:anywhere';
      recap.textContent = recent;
      help.after(recap);
    }
    this.player.recentBlows = [];
    el.classList.remove('hidden');
    document.body.classList.add('fainted');
    // The others of a group may get them up where they lie, so there is longer to wait for it.
    const wait = (this.mmo?.finder?.helpers ? FAINT_GROUP_S : FAINT_COUNTDOWN_S) * 1000;
    let end = Date.now() + wait;
    const tick = () => {
      const rescue = this.mmo?.finder?.rescue || null;
      if (rescue?.done > 0) end = Math.max(end, Date.now() + 3500);
      const left = Math.max(0, end - Date.now());
      if (help) {
        help.textContent = rescue ? (rescue.done > 0 ? `${rescue.by} is helping you up` : `${rescue.by} is coming to help you up`) : this.mmo?.finder?.helpers ? 'Your group can help you up where you are' : '';
        help.classList.toggle('on', rescue?.done > 0);
      }
      if (num) num.textContent = String(Math.ceil(left / 1000));
      if (fill) fill.style.width = `${(left / wait) * 100}%`;
      if (left <= 0) this.respawnPlayer();
    };
    if (skip) {
      skip.onclick = () => this.respawnPlayer();
      try { skip.focus({ preventScroll: true }); } catch { /* old browsers */ }
    }
    tick();
    this.faintTick = setInterval(tick, 100);
  }

  /** Takes the faint card and its timers down. */
  clearFaint() {
    if (this.faintShowT) clearTimeout(this.faintShowT);
    if (this.faintTick) clearInterval(this.faintTick);
    this.faintShowT = 0;
    this.faintTick = 0;
    document.getElementById('faint')?.classList.add('hidden');
    document.body.classList.remove('fainted');
  }

  /** Lets go of the clicked target (and any hunter being followed): the frame leaves the HUD at once. */
  dropTarget() {
    this.targeting?.stopFollow?.(true);
    this.targeting?.clear?.();
    this.targetFrame?.paint?.();
  }

  /** Helped up by somebody of the group, where the hunter lies. */
  helpedUp(hp) {
    const p = this.player;
    this.clearFaint();
    p.respawn(p.pos.x, p.pos.z);
    p.hp = hp;
  }

  respawnPlayer() {
    this.clearFaint();
    if (!this.player?.dead) return;
    this.dropTarget();
    if (this.world.realm === 'rift' && this.net?.role === 'guest') {
      const r = this.world.rift;
      this.player.respawn(r.spawn.x, r.spawn.z);
      this.zone = 'rift';
      this.hud.setArea('Waygate Rift');
      this.snapCamera();
      this.hud.banner('Rift', 'Back on your feet', 2000);
      return;
    }
    // A group of the Group Finder is still in there: up again inside the gate, and back to them.
    const gate = this.mmo?.finder?.wakesAt;
    if (gate) {
      this.player.respawn(gate.x, gate.z);
      this.snapCamera();
      this.hud.banner(gate.name, 'Your group fights on', 2200);
      return;
    }
    if (this.world.realm === 'cave' || this.world.realm === 'rift') restoreOverworld(this);
    this.player.respawn(72, 73);
    this.zone = this.world.zoneAt(72, 73);
    this.hud.setArea('Oakhollow');
    for (const m of this.monsters) if (!m.dead && Math.hypot(m.x - 72, m.z - 73) < 12) m.state = 'wander';
    this.snapCamera();
    this.hud.banner('Village', 'Oakhollow', 2400);
  }

  /* ------------------------------ interaction ------------------------------ */
  nearestMonster(maxD, from, dirBias = null) {
    let best = null;
    let bd = maxD;
    for (const m of this.monsters) {
      if (m.dead) continue;
      let d = Math.hypot(m.x - from.x, m.z - from.z);
      if (dirBias) {
        const dot = ((m.x - from.x) * dirBias.x + (m.z - from.z) * dirBias.z) / (d || 1);
        if (dot < -0.1) continue;
        d -= dot * 1.2;
      }
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  }

  aimAtMouse() {
    const a = this.input.aim;
    if (!a.has || this.input.touch) return false;
    const nx = (a.x / window.innerWidth) * 2 - 1;
    const ny = -(a.y / window.innerHeight) * 2 + 1;
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    this.groundPlane.constant = -(this.player.pos.y + 0.8);
    const hit = this.ray.ray.intersectPlane(this.groundPlane, this.tmpV);
    if (!hit) return false;
    const dx = hit.x - this.player.pos.x;
    const dz = hit.z - this.player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.2) return false;
    this.player.aimDir = new THREE.Vector3(dx / d, 0, dz / d);
    return true;
  }

  faceForAction() {
    const P = this.player;
    if (this.debug?.facingLock || (this.debug?.autoAttack && this.debug.autoLock && !this.debug.autoLock.dead)) return;
    // In the Colosseum a strike goes to the opponent in reach, so the hunter turns to them.
    if (this.mmo?.pvpMatchId) {
      const foe = this.mmo.coliseum.foe(this.mmo.coliseum.combat.reach());
      if (foe) {
        P.yaw = Math.atan2(foe.x - P.pos.x, foe.z - P.pos.z);
        return;
      }
    }
    // A hostile target is the auto target: attacks and skills turn to it instead of the mouse.
    const locked = this.targeting?.attackTarget();
    if (locked) {
      const d = Math.hypot(locked.x - P.pos.x, locked.z - P.pos.z) || 1;
      P.yaw = Math.atan2((locked.x - P.pos.x) / d, (locked.z - P.pos.z) / d);
      return;
    }
    const f = P.facing;
    if (this.input.touch) {
      const m = this.nearestMonster(5.5, P.pos, f);
      if (m) {
        const d = Math.hypot(m.x - P.pos.x, m.z - P.pos.z) || 1;
        P.yaw = Math.atan2((m.x - P.pos.x) / d, (m.z - P.pos.z) / d);
      }
    } else if (P.aimDir && this.input.aim.has) {
      P.yaw = Math.atan2(P.aimDir.x, P.aimDir.z);
    }
  }

  setDebugAutoAttack(on) {
    return setDebugAutoAttack(this, on);
  }

  doAttack() {
    const P = this.player;
    if (P.dead) return;
    let it = this.carried(this.items[this.sel]);
    if (it !== this.items[this.sel]) {
      this.items[this.sel] = it;
      this.player.setHeld(it.held || null);
      this.hud.buildHotbar(this.items, (n) => this.onHotbar(n), (n) => this.hud.openPanel('bag', this, { assignSlot: n }));
      this.itemsChanged();
    }
    if (it.kind === 'light' || it.kind === 'none') {
      this.hud.toast(it.kind === 'light' ? 'Torch lit - hold it up in the dark' : 'Nothing equipped', 900);
      return;
    }
    if (it.kind !== 'use') {
      this.faceForAction();
      P.drawWeapon();
    }
    P.tryAttack(it);
  }

  doEvade() {
    const P = this.player;
    const inp = this.input;
    const cy = this.cam.yaw;
    const dir = new THREE.Vector3();
    if (inp.moveX || inp.moveY) {
      dir.set(Math.cos(cy) * inp.moveX + -Math.sin(cy) * -inp.moveY, 0, -Math.sin(cy) * inp.moveX + -Math.cos(cy) * -inp.moveY);
    }
    P.tryRoll(dir);
  }

  /**
   * Every hit on a monster. kind is 'melee', 'ranged', 'spell' or 'dot'. On World 1 the damage the
   * client worked out (exactly as in solo play) is sent to the server, which bounds and applies it.
   */
  /** A companion order from its bar: 'aggressive', 'defensive' or 'skill' (the pet's own attack; n: which, for an elemental's three). */
  petCommand(what, n = 1) {
    if (this.player?.dead) return false;
    if (what === 'skill') return petSkill(this.skillGame, n);
    if (!setPetMode(this, what)) return false;
    const who = this.progress?.classId === 'mage' ? 'Elemental' : PETS[this.progress?.activePet]?.name || 'Pet';
    this.hud.toast(what === 'aggressive' ? `${who}: Aggressive. It attacks hostile monsters near you.` : `${who}: Defensive. It attacks only what strikes you.`, 1600);
    return true;
  }

  /**
   * A blow that answers one: the monster nearest to where an attack came from (within 4 cells) takes `dmg`, or with
   * kind 'chill' is slowed instead. Used by Retaliation, Retribution Aura and Ice Barrier.
   */
  retaliate(fromX, fromZ, dmg, kind = 'melee') {
    if (this.player?.dead) return false;
    let best = null;
    let bd = 4;
    for (const m of this.monsters) {
      if (!m || m.dead) continue;
      const d = Math.hypot(m.x - fromX, m.z - fromZ);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    if (!best) return false;
    if (kind === 'chill') {
      best.afflict('slow', 2.5, 0.55);
      this.fx.burst(best.x, best.y + 1, best.z, [0xdff6ff, 0x8fd4ff], 6, 2, 0.06, 0.3);
      return true;
    }
    const p = this.player;
    const dx = best.x - p.pos.x;
    const dz = best.z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    this.strikeMonster(best, Math.max(1, Math.round(scaleDmg(this, dmg, kind === 'spell' ? 'spell' : 'melee'))), dx / d, dz / d, 3, false, kind);
    this.fx.burst(best.x, best.y + 1, best.z, kind === 'spell' ? [0xfff2c0, 0xffe08a] : [0xffffff, 0x9fd8ff], 8, 2.5, 0.07, 0.3);
    return true;
  }

  strikeMonster(m, dmg, dx, dz, knock, crit = false, kind = 'melee') {
    if (!m || m.dead) return false;
    if (this.player?.dead && kind !== 'dot') return false;
    // A poison still ticking on a fainted hunter's foe must not pin it back on the target frame.
    if (!this.player?.dead) this.targeting?.autoAcquire(m);
    // Attack decides whether a weapon hit lands; skills, spells and damage over time always land.
    const weapon = kind === 'melee' || kind === 'ranged';
    if (weapon && Math.random() >= hitChance(this.progress?.level?.('attack') || 1, m.level || 1)) {
      this.hud.floatText(...this.screenOf(m.x, m.y + 1.4 + (m.hover || 0), m.z), 'Miss', 'miss');
      return false;
    }
    // A Rogue's blade: doubled into a foe's back, out of hiding, or onto their Death Mark (src/systems/rogue.js).
    if (kind === 'melee') ({ dmg, crit } = rogueStrike(this, m, dmg, crit));
    // Strength/Attack/Defense XP only for a strike that actually lands its damage, split between the
    // selected stats. On World 1 a server monster's kill pays its XP instead.
    // Shatter: spells strike chilled and frozen foes harder.
    if (kind === 'spell' && (m.slowT > 0 || m.stun > 0) && this.progress?.hasSkill?.('shatter')) dmg = Math.round((Number(dmg) || 1) * 1.25);
    // Rare drops: a landed hit may call the proc of the monster the gear fell from.
    if (kind !== 'dot') rollRareProcs(this, m, Number(dmg) || 1);
    // Enchantments: lifesteal and the weapon enchantment's proc.
    if (kind !== 'dot') onEnchantHit(this, m, Number(dmg) || 1, kind);
    const trainLanded = () => {
      if (kind !== 'dot') this.gather?.trainCombat?.(2 + (Number(dmg) || 0) * 0.8);
      // Bloodthirst: a landed melee blow mends the hunter.
      if (kind === 'melee' && this.progress?.hasSkill?.('bloodthirst') && this.player && !this.player.dead) this.player.heal(scaleHeal(this.player.fury > 50 ? 2 : 1, this.player.maxHp));
      // Avatar of Rage: every landed blow mends the hunter.
      if (kind !== 'dot' && this.player?.avatarT > 0 && !this.player.dead) this.player.heal(Math.max(1, Math.round((Number(dmg) || 0) * 0.12)));
    };
    if (this.net?.role === 'guest') {
      this.net.relayHit(m, dmg, dx, dz, knock, crit);
      trainLanded();
      return true;
    }
    const serverCombat = this.mmo?.ws?.readyState === 1 && this.mmo.you?.guest === false;
    if (!serverCombat) {
      m.takeHit(dmg, dx, dz, knock, crit);
      trainLanded();
      return true;
    }
    // A mark amplifies every hit but a damage-over-time tick, and armor softens it, as
    // Monster.takeHit does in solo play.
    const marked = kind !== 'dot' && m.markT > 0 ? 1 + (m.markAmp || 0.4) : 1;
    const raw = Math.max(1, Math.round((Number(dmg) || 1) * marked));
    const hit = { damage: kind === 'dot' ? raw : armoredDamage(raw, m.level || 1), kind, crit: !!crit };
    if (m.serverAuthoritative && m.serverId) {
      this.mmo.attackMonster(m.serverId, this.player?.combo || 0, hit);
      return true;
    }
    const realmOf = (zone) => (zone === 'rift' ? 'rift' : zone === 'cave' ? 'cave' : 'over');
    const serverMob = (this.mmo.entities?.monsters || [])
      .filter((candidate) => realmOf(candidate.zone) === (m.realm || 'over') && candidate.type === m.type && candidate.alive !== false && candidate.hp > 0)
      .map((candidate) => ({ candidate, distance: Math.hypot(candidate.x - m.x, candidate.z - m.z) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (serverMob && serverMob.distance <= 18) {
      m.serverId = serverMob.candidate.id;
      m.serverAuthoritative = true;
      // Arrows counted before World 1's own monster was known go to its count now.
      const shots = m.arrowShots || {};
      m.arrowShots = null;
      for (const [id, n] of Object.entries(shots)) for (let i = 0; i < n; i++) this.noteArrow(m, id);
      this.mmo.attackMonster(serverMob.candidate.id, this.player?.combo || 0, hit);
      return true;
    }
    // A monster only this game spawned (chickens, local roamers): the server has nothing to apply
    // the hit to, so it used to be dropped and the monster never took damage. It takes the hit here,
    // as in solo; on World 1 its kill pays no gold or drops (see onMonsterKilled).
    m.takeHit(dmg, dx, dz, knock, crit);
    trainLanded();
    return true;
  }

  enterPvpArenaFromServer(info) {
    // World 1 has drawn the hunter into a match: down to the sand, with everything they were doing put aside.
    const w = this.world, arena = w?.colosseum, pose = info?.pose;
    if (!w || !arena || !pose || !this.player || w.realm === 'rift') return false;
    const p = this.player;
    if (w.realm !== 'colosseum') this.pvpHome = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, hp: p.hp, zone: w.realm === 'over' ? 'Oakhollow' : w.realm, cam: this.cam.targetYaw };
    this.gather?.cancel?.();
    this.dismount?.();
    this.hud.closePanel?.();
    this.hud.hideDialog?.();
    this.talkNpc = null;
    hideLootWindow();
    this.dropTarget?.();
    for (const shot of this.projectiles || []) this.killProjectile(shot, false);
    this.projectiles = [];
    w.hideDens();
    if (w.rift) w.rift.group.visible = false;
    w.group.visible = false;
    // Where everything stands is known at once; the coliseum itself goes up a moment later, behind its own name.
    arena.choose(info.arena, info.field?.weather);
    arena.group.visible = true;
    w.realm = 'colosseum';
    setTimeout(() => { if (w.realm === 'colosseum') arena.raise(); }, 90);
    p.pos.set(Number(pose.x) || arena.arena.x, Number(pose.y) || 2.2, Number(pose.z) || arena.arena.z);
    p.yaw = Number(pose.yaw) || 0;
    p.vel?.set(0, 0, 0);
    p.knock?.set(0, 0, 0);
    p.syncObj?.();
    // For whoever fights; a hunter in the stands is as strong as ever.
    this.setEvenFooting(!!info.even && !info.watching);
    p.hp = Number(info.hp) || p.hp;
    this.clearFaint();
    p.dead = false;
    p.setState?.('idle');
    // Behind the hunter, looking across the sand at the other gate.
    this.cam.targetYaw = p.yaw + Math.PI;
    this.sky.indoors = true;
    this.snapCamera();
    this.zone = 'colosseum';
    this.hud.setArea(arena.plan.name);
    document.body?.classList?.add('in-coliseum');
    this.foldChat(true);
    this.refreshHud?.();
    return true;
  }

  /** Levels and gear set aside for a match, or the hunter's own again. */
  setEvenFooting(on) {
    if (!!this.evenFooting === on) return;
    this.evenFooting = on ? { maxHp: this.player.maxHp } : null;
    this.syncVitals();
  }

  /** The chat is put away for a match and comes back as it was; it can still be opened during one. */
  foldChat(on) {
    const view = this.worldView;
    if (!view || (on ? this.chatWas !== undefined : this.chatWas === undefined)) return;
    if (on) this.chatWas = !!view.collapsed;
    view.collapsed = on || this.chatWas;
    if (!on) this.chatWas = undefined;
    view.paintHud?.();
  }

  leavePvpArenaFromServer(info) {
    const w = this.world, arena = w?.colosseum, pose = info?.return_pose;
    if (!w || !arena || !this.player) return false;
    arena.group.visible = false;
    arena.lower();
    document.body?.classList?.remove('in-coliseum');
    this.foldChat(false);
    const zone = String(pose?.zone || 'Oakhollow');
    const realm = zone === 'cave' ? 'cave' : zone === 'rift' ? 'rift' : 'over';
    w.realm = realm;
    w.group.visible = realm === 'over';
    w.hideDens();
    if (realm === 'cave') w.showDen(w.denAt(Number(pose?.x), Number(pose?.z)) || w.den);
    if (realm === 'rift') w.rift?.prepare?.();
    if (w.rift) w.rift.group.visible = realm === 'rift';
    if (pose) {
      this.player.pos.set(Number(pose.x) || 72, Number(pose.y) || 3, Number(pose.z) || 72.5);
      this.player.yaw = Number(pose.yaw) || 0;
    }
    this.player.vel?.set(0, 0, 0);
    this.player.knock?.set(0, 0, 0);
    this.player.syncObj?.();
    this.setEvenFooting(false);
    this.player.hp = Number(info.hp) || this.player.hp;
    this.clearFaint();
    this.player.dead = false;
    this.player.setState?.('idle');
    this.dropTarget?.();
    this.cam.targetYaw = this.pvpHome?.cam ?? this.player.yaw + Math.PI;
    this.pvpHome = null;
    this.sky.indoors = realm !== 'over';
    this.snapCamera();
    // Set afresh by updateZone: the place's own name, not the map zone's.
    this.zone = -1;
    this.hud.setArea(zone === 'cave' ? w.den.name : zone === 'rift' ? 'Waygate Rift' : zone);
    this.refreshHud?.();
    return true;
  }

  enterRiftFromServer(info) {
    if (this.world?.realm === 'rift') return;
    enterRift(this, { party: info?.party_size || 1, follow: false, serverOwned: true });
  }

  leaveRiftFromServer() {
    if (this.world?.realm !== 'rift') return;
    leaveRift(this);
  }

  syncServerRewardState(snapshot) {
    if (!snapshot || !this.progress) return;
    const mergeCounts = (local, server) => {
      const next = { ...(local || {}) };
      for (const [id, raw] of Object.entries(server || {})) {
        const value = Math.max(0, Math.floor(Number(raw) || 0));
        if (value > (Number(next[id]) || 0)) next[id] = value;
      }
      return next;
    };
    // World 1's record and this purse are one figure. Gold this game holds that the record lacks (earned before
    // earnings were told to World 1, or while it was out of reach) is told now; gold the record holds that this
    // save lacks (a World 1 reward the last account save missed) comes back here.
    // pendingGold: gold this game had spent or earned but not yet sent when the snapshot arrived (src/net/mmo.js).
    const serverGold = goldAmount(goldAmount(snapshot.gold) + (Number(snapshot.pendingGold) || 0));
    if (snapshot.join && this.progress.gold > serverGold) this.mmo?.reportEarn?.(this.progress.gold - serverGold);
    this.progress.data.gold = Math.max(this.progress.gold, serverGold);
    this.progress.data.xp = mergeCounts(this.progress.data.xp, snapshot.xp);
    squareBagWithRecord(this.progress, snapshot, (kind, id, n) => this.mmo?.reportSpend?.(kind, id, n));
    this.progress.data.riftClearAt = Math.max(Number(this.progress.data.riftClearAt) || 0, Number(snapshot.riftClearAt) || 0);
    this.progress.save(false);
    this.gold = this.progress.gold;
    if (this.player) {
      this.applyGear();
      this.hud?.setGold?.(this.gold);
      this.itemsChanged?.();
      this.refreshHud?.();
    }
  }

  /** Applies a World 1 reward. Returns false when none of it reached the bag (no inventory space). */
  applyServerReward(reward) {
    if (!reward || !this.progress || !(Number(reward.amount) > 0)) return false;
    const amount = Math.floor(Number(reward.amount));
    if (reward.kind === 'gold') { this.worldGold(amount); return true; }
    if (reward.kind === 'xp') {
      // World 1 already applied the double XP multiplier to what it saved and sent.
      const levelled = this.progress.addXp(String(reward.id), amount, { raw: true });
      // The same level-up as any other: banner, toast and the burst in the world that nearby hunters see too.
      if (levelled && this.gather?.levelUp && LEVEL_SKILLS[String(reward.id)]) this.gather.levelUp(String(reward.id), levelled);
      else if (levelled) this.hud.banner('Level up', `${reward.id} ${levelled}`, 2600);
      return true;
    }
    if (reward.kind === 'gear') {
      if (this.progress.grantFound(String(reward.id))) {
        this.applyGear();
        this.itemsChanged();
        noteLoot('gear', String(reward.id), 1);
        this.hud.toast(`Found ${String(reward.id)}!`, 2200);
        return true;
      }
      if (this.progress.crafted(String(reward.id))) return true;
      this.hud.toast(INVENTORY_FULL, 1800);
      return false;
    }
    let added = 0;
    if (reward.kind === 'good') added = this.progress.addGood(String(reward.id), amount);
    else if (reward.kind === 'material') added = this.progress.addPart(String(reward.id), amount);
    if (added > 0) {
      this.itemsChanged();
      if (reward.kind === 'good' && reward.source === 'gather') creditGather(this, String(reward.id), added);
    }
    if (added > 0) noteLoot(reward.kind === 'material' ? 'material' : 'good', String(reward.id), added);
    if (added < amount) {
      this.hud.toast(INVENTORY_FULL, 1800);
      // World 1 has already put the whole reward on its record of this hunter. Take off what the bag could not
      // hold, or it comes back past the bag's room on the next sign-in (src/systems/rewardSync.js).
      if (reward.kind === 'good' || reward.kind === 'material') this.mmo?.reportSpend?.(reward.kind, String(reward.id), amount - added);
    }
    return added > 0;
  }

  ensureRemote(id, name) {
    let r = this.remotes.get(id);
    if (!r) {
      r = new RemoteHunter(this, id, name);
      this.remotes.set(id, r);
    } else if (name) r.name = name;
    return r;
  }

  removeRemote(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.dispose();
    this.remotes.delete(id);
  }

  clearRemotes() {
    for (const r of this.remotes.values()) r.dispose();
    this.remotes.clear();
  }

  parkLocalHunt() {
    if (this.parkedHunt) return;
    this.guestBound = false;
    this.parkedHunt = this.monsters.slice();
    this.monsters = [];
  }

  restoreParkedHunt() {
    const parked = this.parkedHunt;
    this.parkedHunt = null;
    if (!parked) return false;
    for (const m of this.monsters) m.dispose();
    this.monsters = parked;
    this.guestBound = false;
    return true;
  }

  dropParkedHunt() {
    if (!this.parkedHunt) return;
    for (const m of this.parkedHunt) m.dispose();
    this.parkedHunt = null;
  }

  suspendLocalHunt() {
    this.parkLocalHunt();
  }

  onSessionEnd(wasGuest) {
    this.clearRemotes();
    this.guestBound = false;
    if (!wasGuest) return;
    if (this.restoreParkedHunt()) return;
    for (const m of this.monsters) m.dispose();
    this.monsters = [];
    this.spawner?.populate();
  }

  applyWorld(data) {
    if (!data || this.net.role !== 'guest') return;
    if (!this.guestBound) {
      this.guestBound = true;
      this.dropParkedHunt();
      this.net.clearJoinTimer();
      for (const m of this.monsters) m.dispose();
      this.monsters = [];
    }
    if (data.rift) syncRiftFollow(this, data.rift);
    const seen = new Set();
    for (const row of data.m || []) {
      const [id, type, x, y, z, yaw, hp, state] = row;
      seen.add(id);
      let mon = this.monsters.find((m) => m.id === id);
      if (!mon) {
        mon = this.spawner.spawn(type, x, z, false);
        mon.id = id;
        mon.puppet = true;
        if (this.world.realm === 'rift') mon.realm = 'rift';
      }
      if (!mon.dead) mon.snap({ x, y, z, yaw, hp, state });
    }
    for (const mon of this.monsters) {
      if (mon.puppet && !mon.dead && !seen.has(mon.id)) {
        mon.hp = 0;
        mon.die();
      }
    }
  }

  refreshWaygate() {
    const status = document.getElementById('wg-status');
    if (!status || this.hud.panelId !== 'waygate') return;
    const net = this.net;
    const lobby = document.getElementById('wg-lobby');
    const session = document.getElementById('wg-session');
    const riftBtn = document.getElementById('wg-rift-enter');
    const riftNote = document.getElementById('wg-rift-note');
    const cool = riftReady(this);
    if (riftBtn) {
      const inside = this.world.realm === 'rift';
      const guestNet = net.role === 'guest';
      riftBtn.disabled = inside || guestNet || !cool.ok;
      riftBtn.textContent = inside ? 'Already in the rift' : guestNet ? 'Host opens the rift' : cool.ok ? 'Enter a rift' : 'Rift sealed';
    }
    if (riftNote) {
      const party = this.wallet?.kind === 'guest' ? 1 : Math.min(4, 1 + (net.peers?.size || 0));
      riftNote.textContent = cool.ok
        ? `A short instanced hunt. Waves scale with the party (${party}).`
        : `The last chest sealed the tear for ${Math.max(1, Math.ceil(cool.wait / 1000))}s.`;
    }
    status.textContent = net.status;
    if (!net.role) {
      lobby?.classList.remove('hidden');
      session?.classList.add('hidden');
      return;
    }
    lobby?.classList.add('hidden');
    session?.classList.remove('hidden');
    const code = document.getElementById('wg-code');
    if (code) code.textContent = net.code;
    const count = document.getElementById('wg-count');
    if (count) count.textContent = `${net.count} / 6 hunters`;
    const list = document.getElementById('wg-players');
    if (list) {
      list.innerHTML = '';
      const add = (label) => {
        const li = document.createElement('li');
        li.textContent = label;
        list.appendChild(li);
      };
      add(net.name + ' (you)');
      for (const peer of net.peers.values()) add(peer.name);
    }
  }

  nearestPortal() {
    const p = this.player.pos;
    let best = null;
    let bd = 3.6;
    for (const site of this.world.teleports || []) {
      const d = Math.hypot(p.x - site.x, p.z - site.z);
      if (d < bd) {
        bd = d;
        best = site;
      }
    }
    return best;
  }

  openTome() {
    if (this.hud.panelId === 'tome') return;
    this.hud.openPanel('tome', this);
    this.hud.panelId = 'tome';
    this.audio.select();
  }

  attunePortal(site) {
    if (this.player?.dead || !site) return;
    const fresh = this.progress.rememberPortal(site.id);
    this.audio.portal();
    this.fx.burst(site.x, site.y + 1.6, site.z, [0xd6f3ff, 0xffffff, 0x6fd6ff], 14, 2.2, 0.08, 0.45);
    if (fresh) this.hud.toast(`${site.name} is attuned`, 2400);
    this.openPortalList(site);
  }

  /** The portal network: every portal this hunter has attuned, opened from the portal they stand at. */
  openPortalList(site) {
    this.portalHere = site?.id || null;
    this.hud.openPanel('portals', this);
    this.hud.panelId = 'portals';
    this.audio.select();
  }

  travelTo(dest) {
    if (!this.started || !this.player || this.player.dead || !dest) return;
    if (this.crossing && !this.crossing.ready(continentAt(dest.x, dest.z))) {
      this.crossing.go(dest, () => this.travelTo(dest));
      return;
    }
    if (this.world.realm === 'cave' || this.world.realm === 'rift') restoreOverworld(this);
    this.gather?.cancel?.();
    const y = this.world.heightAt(dest.x, dest.z);
    this.player.dead = false;
    this.player.pos.set(dest.x, y, dest.z);
    this.player.vel.set(0, 0, 0);
    this.player.knock?.set(0, 0, 0);
    this.player.setState('idle');
    this.player.invuln = 0.8;
    this.player.syncObj();
    // Force destination streaming before the next draw, not after it.
    this._streamX = null;
    this._streamZ = null;
    this.snapCamera();
    this.hud.closePanel();
    this.audio.portal();
    // The arrival flash, which other hunters see too (the act's journey count, src/net/hunterAct.js).
    this.player.warpAt = Date.now();
    this.player.warpSeq = (this.player.warpSeq || 0) + 1;
    this.player.arriveFx();
    const banner = dest.banner || ['Travel', dest.name];
    this.hud.banner(banner[0], banner[1], 2400);
  }

  updatePortals() {
    const site = this.nearestPortal();
    this.portalNear = !!(site && this.started);
    if (this.portalNear && !this.portalHinted) {
      this.portalHinted = true;
      this.hud.toast('Teleportation Portal — press F to attune it and travel', 2800);
    }
    if (site) {
      const known = this.progress.knowsPortal(site.id);
      const [sx, sy, vis] = this.screenOf(site.x, site.y + 3.2, site.z, true);
      const label = known
        ? `${site.name}<small>F · travel</small>`
        : `${site.name}<small>F · attune</small>`;
      this.hud.plate('portal', label);
      this.hud.placePlate('portal', sx, sy, vis, { dist: Math.hypot(this.player.pos.x - site.x, this.player.pos.z - site.z) });
    } else this.hud.removePlate('portal');
  }

  clickPortal() {
    if (this.player?.dead) return false;
    const aim = this.input.aim;
    if (!this.started || !aim.has || this.input.touch) return false;
    const P = this.player.pos;
    for (const site of this.world.teleports || []) {
      if (Math.hypot(P.x - site.x, P.z - site.z) > 4.2) continue;
      const hits = this.ray.intersectObject(site.group, true);
      if (!hits.length) continue;
      this.attunePortal(site);
      return true;
    }
    return false;
  }

  /** The NPC in talk range closest to the hunter (two can stand in range at once, as Pip and Lira do). */
  nearestTalkNpc() {
    const p = this.player?.pos;
    let best = null;
    let bd = Infinity;
    for (const n of this.ambient?.npcs || []) {
      if (!n.near || !p) continue;
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    return best;
  }

  /** The person F would speak to from here, or null: nobody in range, or a thing to gather stands nearer. */
  talkTarget() {
    const npc = this.nearestTalkNpc();
    if (!npc) return null;
    const p = this.player.pos;
    return !this.gather || this.gather.yieldsTo(Math.hypot(p.x - npc.x, p.z - npc.z)) ? npc : null;
  }

  openWaygate() {
    this.hud.openPanel('waygate', this);
    this.hud.panelId = 'waygate';
    this.audio.portal();
  }

  lootRift() {
    lootRiftChest(this);
  }

  tryTalk() {
    if (this.player?.dead) return;
    const w = this.world.waygate;
    const p = this.player.pos;
    const wd = w ? Math.hypot(p.x - w.x, p.z - w.z) : 99;
    const npcNear = this.nearestTalkNpc();
    const nd = npcNear ? Math.hypot(p.x - npcNear.x, p.z - npcNear.z) : 99;
    // In a match F brings the results back up; there is nobody else to talk to on the sand.
    if (this.world.realm === 'colosseum') {
      const match = this.mmo?.coliseum?.match;
      if (match?.result) this.mmo.coliseum.hideResults(!this.mmo.coliseum.resultsHidden);
      // In the vale F at a standard raises the company's colours on it.
      else if (match?.field) this.mmo.coliseum.vale.raise();
      return;
    }
    if (this.world.realm === 'rift') {
      const chest = this.world.rift?.chest;
      if (chest?.ready && !chest.looted && Math.hypot(p.x - chest.x, p.z - chest.z) < 2.4) {
        this.lootRift();
        return;
      }
      const r = this.world.rift;
      if (r && !this.riftRun?.follow && r.cool <= 0 && Math.hypot(p.x - r.spawn.x, p.z - r.spawn.z) < 2.8 && p.z >= r.spawn.z - 0.4) {
        leaveRift(this);
        return;
      }
    }
    if (!this.talkNpc && !(npcNear && this.gather.yieldsTo(nd)) && this.gather.interact()) return;
    if (!this.talkNpc && !npcNear) {
      const body = this.nearestBody(BODY_RANGE);
      if (body) {
        this.openBody(body);
        return;
      }
    }
    const crate = this.activeCrate();
    const sd = crate ? Math.hypot(p.x - crate.x, p.z - crate.z) : 99;
    const closerThanShops = () => {
      const shop = (spot) => (spot ? Math.hypot(p.x - spot.x, p.z - spot.z) : 99);
      return sd <= shop(this.world.market) && sd <= shop(this.world.alchemy) && sd <= shop(this._forgeSpot) && sd <= shop(this._smithySpot) && sd <= wd;
    };
    if (!this.talkNpc && this.storageNear && !npcNear && closerThanShops()) {
      this.openStorage();
      return;
    }
    const portal = this.nearestPortal();
    const pd = portal ? Math.hypot(p.x - portal.x, p.z - portal.z) : 99;
    const shop = (spot) => (spot ? Math.hypot(p.x - spot.x, p.z - spot.z) : 99);
    if (!this.talkNpc && portal && pd < 3.6 && !npcNear && pd <= sd && pd <= wd && pd <= shop(this.world.market) && pd <= shop(this.world.alchemy) && pd <= shop(this._forgeSpot) && pd <= shop(this._smithySpot)) {
      this.attunePortal(portal);
      return;
    }
    if (!this.talkNpc && this.marketNear && !npcNear) {
      this.openMarket();
      return;
    }
    if (!this.talkNpc && this.colosseumNear && !npcNear) {
      this.openColosseumBoard();
      return;
    }
    if (!this.talkNpc && this.alchemyNear && !npcNear) {
      this.openAlchemy();
      return;
    }
    // A smith stands in his smithy: the forge or anvil answers F when it is the nearer of the two.
    const stationD = (spot) => (spot ? Math.hypot(p.x - spot.x, p.z - spot.z) : 99);
    if (!this.talkNpc && this.smithyNear && (!npcNear || stationD(this._smithySpot) < nd)) {
      this.openSmithy();
      return;
    }
    if (!this.talkNpc && this.forgeNear && (!npcNear || stationD(this._forgeSpot) < nd)) {
      this.openForge();
      return;
    }
    if (!this.talkNpc && w && wd < 3.6 && wd <= nd) {
      this.openWaygate();
      return;
    }
    if (this.talkNpc) {
      const npc = this.talkNpc;
      if (this.talkScript) {
        this.advanceQuestTalk(npc);
        return;
      }
      if (npc.dialogLeft > 0) {
        npc.dialogLeft--;
        this.hud.showDialog(npc.name, npc.nextLine());
      } else {
        this.hud.hideDialog();
        this.talkNpc = null;
        if (!this.talkQuest && npc.def.service === 'forge') this.openForge();
        this.talkQuest = false;
      }
      this.audio.select();
      return;
    }
    const near = npcNear;
    if (!near) return;
    let script = this.journal.scriptFor(near.def.id);
    if (!script) {
      const offer = this.journal.offerFor(near.def.id);
      if (offer) {
        const started = this.journal.start(offer.id, true);
        if (started) this.applyJournal(started);
        script = this.journal.scriptFor(near.def.id);
      }
    }
    if (near.def.service === 'market' && !script) {
      this.openMarket(near.def.name);
      return;
    }
    if (near.def.service === 'trainer' && !script) {
      this.openTrainer(near);
      return;
    }
    if (near.def.service === 'stablemaster' && !script) {
      this.openRidingStable(near);
      return;
    }
    if (near.def.service === 'tackle' && !script) {
      this.openTackleShop(near);
      return;
    }
    if (near.def.service === 'tavern' && !script) {
      this.openTavern(near);
      return;
    }
    if (near.def.service === 'enchanter' && !script) {
      this.openEnchantTrainer(near);
      return;
    }
    if (near.def.service === 'weaver' && !script) {
      this.openWeaveTrainer(near);
      return;
    }
    if (near.def.service === 'tanner' && !script) {
      this.openLeatherTrainer(near);
        return;
      }
    // A company's quartermaster from Glassfall Vale, beside the Colosseum board: their stores.
    if (near.def.service === 'vale' && !script) {
      this.openColosseumBoard('stores');
      return;
    }
    if (near.def.service === 'exchange' && !script) {
      this.openExchange();
      return;
    }
    if (near.def.service === 'alchemy' && !script) {
      this.openAlchemy();
      return;
    }
    if (near.def.service === 'storage' && !script) {
      this.openStorage();
      return;
    }
    if (near.def.service === 'voyage' && !script) {
      this.talkNpc = near;
      this.talkScript = null;
      near.dialogLeft = 0;
      offerVoyage(this, near);
      return;
    }
    const tomeTown = !script && tomeTownOfNpc(near.def.id);
    if (tomeTown && this.progress.tomeTown().id !== tomeTown.id) {
      this.offerTomeBind(near, tomeTown);
      return;
    }
    this.talkNpc = near;
    this.talkQuest = !!script;
    if (script) {
      this.talkScript = { questId: script.questId, lines: script.lines, choices: script.choices, index: 0, phase: 'line', choiceId: null };
      this.hud.showDialog(near.name, script.lines[0] || '...');
    } else {
      this.talkScript = null;
      near.dialogLeft = near.def.lines.length - 1;
      this.hud.showDialog(near.name, near.nextLine());
    }
    this.audio.select();
  }

  /** A town's guild master offers to bind the hunter's Teleportation Tome to their town (TOME_TOWNS). */
  offerTomeBind(npc, town) {
    this.talkNpc = npc;
    this.talkScript = null;
    this.talkQuest = false;
    npc.dialogLeft = npc.def.lines.length - 1;
    const from = this.progress.tomeTown();
    this.hud.showDialog(npc.name, `Your Teleportation Tome is bound to ${from.name}. Shall I bind it to ${town.name} instead? It will carry you here, and only here.`);
    this.hud.showChoices([
      { id: 'bind', label: `Bind my tome to ${town.name}` },
      { id: 'talk', label: 'Not now' },
    ], (id) => {
      if (this.talkNpc !== npc) return;
      if (id === 'bind' && this.progress.bindTome(town.id)) {
        npc.dialogLeft = 0;
        this.hud.showDialog(npc.name, `Done. Your Teleportation Tome now carries you to ${town.name}.`);
        this.hud.toast(`Teleportation Tome bound to ${town.name}`, 2600);
        this.audio.portal();
        return;
      }
      this.hud.showDialog(npc.name, npc.nextLine());
      this.audio.select();
    });
    this.audio.select();
  }

  advanceQuestTalk(npc) {
    const s = this.talkScript;
    if (!s) return;
    if (s.phase === 'choice') {
      this.audio.select();
      return;
    }
    if (s.phase === 'lack') {
      this.hud.hideDialog();
      this.talkNpc = null;
      this.talkScript = null;
      this.talkQuest = false;
      this.audio.select();
      return;
    }
    if (s.phase === 'reply') {
      this.finishQuestTalk(s.choiceId);
      return;
    }
    s.index += 1;
    if (s.index < s.lines.length) {
      this.hud.showDialog(npc.name, s.lines[s.index]);
      this.audio.select();
      return;
    }
    if (s.choices?.length) {
      s.phase = 'choice';
      this.hud.showDialog(npc.name, s.lines[s.lines.length - 1] || '');
      this.hud.showChoices(s.choices, (id) => this.pickTalk(id));
      this.audio.select();
      return;
    }
    this.finishQuestTalk(null);
  }

  pickTalk(id) {
    const s = this.talkScript;
    if (!s || s.phase !== 'choice' || !this.talkNpc) return;
    const choice = s.choices.find((c) => c.id === id);
    if (!choice) return;
    s.choiceId = id;
    s.phase = 'reply';
    this.hud.showDialog(this.talkNpc.name, choice.reply);
    this.audio.select();
  }

  finishQuestTalk(choiceId) {
    if (this.player?.dead) return;
    const s = this.talkScript;
    const result = s ? this.journal.finishTalk(s.questId, choiceId) : { ok: false };
    if (result.blocked) {
      s.phase = 'lack';
      this.hud.showDialog(this.talkNpc.name, result.line || 'You do not have it yet.');
      this.audio.select();
      return;
    }
    this.hud.hideDialog();
    this.talkNpc = null;
    this.talkScript = null;
    this.talkQuest = false;
    if (result.ok) this.applyJournal(result);
    this.audio.select();
  }

  /** The Enchanting Trainer's panel: enchantments taught for gold. */
  openEnchantTrainer(npc) {
    const def = npc.def || {};
    const trainer = { npcName: npc.name || def.name };
    this.trainerOpen = trainer;
    this.hud.openPanel('enchantTrainer', this, { trainer });
    this.audio.select?.();
  }

  /** The Weaving Trainer's panel: patterns for cloth and fur taught for gold. */
  openWeaveTrainer(npc) {
    const trainer = { npcName: npc.name || npc.def?.name };
    this.trainerOpen = trainer;
    this.hud.openPanel('weaveTrainer', this, { trainer });
    this.audio.select?.();
  }

  /** The Leatherman Trainer's panel: blueprints for ranger and rogue leathers taught for gold. */
  openLeatherTrainer(npc) {
    const trainer = { npcName: npc.name || npc.def?.name };
    this.trainerOpen = trainer;
    this.hud.openPanel('leatherTrainer', this, { trainer });
    this.audio.select?.();
  }

  /** A class trainer's panel. The Gilantre ranger trainer keeps the stable too. */
  openTrainer(npc) {
    const def = npc.def || {};
    const trainer = { trainerClass: def.trainerClass, npcName: npc.name || def.name, stable: def.id === 'gtr_ranger', tab: 'skills' };
    this.trainerOpen = trainer;
    this.hud.openPanel('trainer', this, { trainer });
    this.audio.select?.();
  }

  /** The hunter's PvP rating: live from World 1 when connected, else the last one saved. */
  get pvpRating() {
    return Number(this.mmo?.you?.pvp_rating ?? this.progress?.data?.pvp?.rating ?? DEFAULT_PVP_RATING) || DEFAULT_PVP_RATING;
  }

  /** The Colosseum record for the PvP tab: live from World 1 when connected, else the last one saved. */
  get pvpRecord() {
    const you = this.mmo?.you;
    const saved = this.progress?.data?.pvp || {};
    return {
      rating: this.pvpRating,
      wins: Number(you?.pvp_wins ?? saved.wins) || 0,
      losses: Number(you?.pvp_losses ?? saved.losses) || 0,
      log: you?.pvp_log || saved.log || null,
    };
  }

  /** Hunter rank: a letter from the PvP rating, and only that. */
  get rank() {
    return rankIndex(this.pvpRating);
  }

  get rankLetter() {
    return rankLetter(this.pvpRating);
  }

  /** World 1 sent a PvP rating: keep it for offline display and refresh the rank pill. */
  syncPvpRank() {
    const you = this.mmo?.you;
    if (you && you.pvp_rating != null && this.progress?.data) {
      this.progress.data.pvp = { rating: Number(you.pvp_rating) || DEFAULT_PVP_RATING, wins: Number(you.pvp_wins) || 0, losses: Number(you.pvp_losses) || 0, log: you.pvp_log || this.progress.data.pvp?.log || null, field: you.pvp_field || this.progress.data.pvp?.field || null, gauntlet: you.pvp_gauntlet || this.progress.data.pvp?.gauntlet || null, cup: you.pvp_cup || this.progress.data.pvp?.cup || null, lessons: you.pvp_lessons || this.progress.data.pvp?.lessons || null };
    }
    this.hud?.setRank?.(this.rankLetter);
  }

  /** After progress spends gold itself (a trainer, the stable), show the new purse. */
  syncGoldFromProgress() {
    this.gold = this.progress.gold;
    this.hud.setGold(this.gold);
  }

  /** The stable master tames a pet for gold. */
  tamePet(id) {
    if (this.player?.dead) return false;
    const why = this.progress.tameBlock(id);
    if (why) {
      this.hud.toast(why, 1500);
      return false;
    }
    this.progress.tamePet(id);
    this.syncGoldFromProgress();
    swapActivePet(this);
    this.audio.select?.();
    this.hud.toast(`${PETS[id].name} tamed. It answers Call Pet now.`, 1500);
    return true;
  }

  setActivePet(id) {
    if (this.player?.dead) return false;
    if (!this.progress.setActivePet(id)) return false;
    swapActivePet(this);
    this.hud.toast(`${PETS[id].name} will answer Call Pet.`, 1400);
    return true;
  }

  /* ------------------------------ riding ------------------------------ */
  /** The stable master's panel at the Gilantre riding stable: horses for sale, and which one to ride. */
  openRidingStable(npc) {
    const def = npc?.def || {};
    this.stableMaster = { npcName: npc?.name || def.name, x: npc?.x, z: npc?.z };
    this.hud.openPanel('ridingStable', this, { stable: this.stableMaster });
    this.audio.select?.();
    this.refreshMountStock();
  }

  /** The book of hunters for hire, at the keeper's counter or at whoever of them was spoken to. */
  openTavern(npc) {
    if (this.player?.dead) return;
    if (!this.mmo?.hirelings?.available) {
      this.hud.toast(npc.def.lines[0], 3200);
      return;
    }
    this.tavernAt = { x: npc.x, z: npc.z };
    this.hud.openPanel('tavern', this, { hire: npc.def.hire });
    this.audio.select?.();
  }

  /** The fishing supplies stall at Windward Haven: every tool a fish needs, for gold. */
  openTackleShop(npc) {
    if (this.player?.dead) return;
    this.tackleSeller = { x: npc.x, z: npc.z };
    this.hud.openPanel('tackleShop', this, { npcName: npc.name });
    this.audio.select?.();
  }

  /**
   * How many of each token warhorse the stable can still sell, asked of the server for the panel (signed-in email
   * accounts only: nobody else can pay in crypto). The panel repaints when the answer comes.
   */
  refreshMountStock() {
    const session = readAccount();
    if (!(session?.kind === 'email' && session.userId) || this.wallet?.kind === 'guest') return;
    mountStock(session).then((stock) => {
      if (!stock) return;
      this.mountStock = stock;
      this.repaintRidingStable?.();
    }).catch(() => {});
  }

  /** What to say when a mount joins the hunter's gear: it is in the Mount slot, or waiting in the bag. */
  mountGainedLine(id) {
    const name = MOUNTS[id]?.name || 'Your mount';
    return this.progress.activeMount === id
      ? `${name} is yours, and in your Mount slot. Press ${this.mountKeyName()} to ride.`
      : `${name} is yours, and in your bag. Equip it in the Mount slot of your character page to ride it.`;
  }

  /** Garrow Halden saddles a horse for gold. It goes into the Mount slot when that is empty, else into the bag. */
  buyMount(id) {
    if (this.player?.dead) return false;
    const why = this.progress.buyMountBlock(id);
    if (why) {
      this.hud.toast(why, 2200);
      return false;
    }
    if (!this.progress.buyMount(id)) return false;
    this.syncGoldFromProgress();
    this.audio.coin?.();
    this.hud.toast(this.mountGainedLine(id), 3200);
    return true;
  }

  /** Blow a mount whistle from the bag: the mount it calls joins the hunter's gear. */
  blowMountWhistle(goodId) {
    if (this.player?.dead) return false;
    const why = this.progress.unlockMountBlock(goodId);
    if (why) {
      this.hud.toast(why, 2200);
      return false;
    }
    const mount = GOODS[goodId].mount;
    if (!this.progress.unlockMount(goodId)) return false;
    this.audio.hoof?.();
    this.hud.toast(this.mountGainedLine(mount), 3400);
    return true;
  }

  /**
   * Pay for a mount in crypto in the pay window, the way a character slot is bought: $5 for the Bay Riding Horse or $15
   * for the Alpha Warhorse in KLV, CRO, SOL or DASH; $10 for a token warhorse, in its own token only, while its run of
   * 100 lasts. The hunter's level still decides when the stable sells it. A paid mount belongs to the account, so the
   * hunter's other characters get it too (see syncAccountMounts).
   */
  async buyMountWithCrypto(id) {
    if (this.player?.dead || this.cryptoMountOpen) return false;
    const why = this.progress.buyMountBlock(id, { crypto: true, left: this.mountStock?.[id] });
    if (why) {
      this.hud.toast(why, 1600);
      return false;
    }
    const session = readAccount();
    if (!(session?.kind === 'email' && session.userId) || this.wallet?.kind === 'guest') {
      this.hud.toast('Sign in with your email account to pay with crypto. Guests can buy with gold.', 3000);
      return false;
    }
    this.cryptoMountOpen = true;
    const who = this.character?.id;
    try {
      const paid = await buyMountWithCrypto(session, this, id);
      if (!paid) return false;
      if (this.character?.id !== who) return false;
      this.claimAccountMounts(Array.isArray(paid) ? paid : [id], id);
      this.audio.coin?.();
      this.hud.toast(this.mountGainedLine(id), 3200);
      return true;
    } catch (err) {
      this.hud.toast(err?.message || 'The mount purchase did not finish. Nothing was lost: open it again to check the payment.', 3200);
      return false;
    } finally {
      this.cryptoMountOpen = false;
      if (MOUNTS[id]?.supply) this.refreshMountStock();
    }
  }

  /** Give this hunter the mounts the account paid for; the stable's panel repaints if it is open. */
  claimAccountMounts(ids, activate = null) {
    if (!this.progress.claimMounts(ids, activate)) return false;
    this.syncRiddenMount();
    this.repaintRidingStable?.();
    return true;
  }

  /**
   * Mounts paid for in crypto belong to the account, not to the hunter who was at the stable: ask the server which
   * ones this email account owns and hand them to the hunter who just entered the world. Quiet when offline,
   * signed out or a guest, and ignored when the player has already switched to another hunter.
   */
  syncAccountMounts() {
    const session = readAccount();
    if (!(session?.kind === 'email' && session.userId) || this.wallet?.kind === 'guest') return;
    const who = this.character?.id;
    accountMounts(session).then((ids) => {
      if (!ids?.length || this.character?.id !== who) return;
      if (this.claimAccountMounts(ids)) this.hud?.toast('Your riding mounts are waiting for you: ' + ids.filter((id) => MOUNTS[id]).map((id) => MOUNTS[id].name).join(', ') + '.', 3600);
    }).catch(() => {});
  }

  /** Put a mount the hunter carries into the Mount slot (the stable's "Equip" button): the same as equipping it from the bag. */
  setActiveMount(id) {
    const piece = mountGearId(id);
    if (!this.progress.ownsMount(id) || this.progress.worn(piece)) return false;
    return this.wearPiece(piece);
  }

  /**
   * The mount under a rider is always the one in their Mount slot: with another one equipped they are on that one
   * at once, and with the slot empty (unequipped, or put in the storage crate) they are down on foot.
   */
  syncRiddenMount() {
    const P = this.player;
    if (!P?.mountKind) return;
    const kind = this.progress?.activeMount || null;
    if (kind === P.mountKind) return;
    if (!kind) {
      this.dismount();
      return;
    }
    P.setMount(kind);
    this.mmo?.sendCombatPose?.();
  }

  /** The key bound to Mount, for hints ("Y"); on a touch screen, the horseshoe button. */
  mountKeyName() {
    if (this.input?.touch) return 'the horseshoe button';
    return keyLabel(this.input?.binds?.keysFor?.('mount')?.[0] || 'KeyY');
  }

  /** Why the hunter cannot get up into the saddle here and now, or '' when they can. */
  rideBlock() {
    const P = this.player;
    if (!P || !this.started) return 'Not now.';
    if (P.dead) return 'Not while down.';
    if (this.world?.realm && this.world.realm !== 'over') return 'There is no room to ride here.';
    if (this.voyage) return 'Not at sea.';
    if (this.insideWalkIn(P.pos.x, P.pos.z)) return 'Lead your horse outside first.';
    const tooLow = rideLevelBlock(this.progress?.activeMount, this.progress?.hunterLevel);
    if (tooLow) return tooLow;
    if ((P.state !== 'idle' && P.state !== 'use') || P.shielding || P.castT > 0 || this.gather?.active || this.work) return 'Not while your hands are busy.';
    return '';
  }

  /** Mount key: up into the saddle of the mount in the Mount slot, or down out of it. */
  toggleMount() {
    const P = this.player;
    if (!P || !this.started) return false;
    if (P.mountKind) return this.dismount();
    const kind = this.progress?.activeMount;
    if (!kind) {
      this.hud.toast(this.progress?.mounts?.owned?.length
        ? 'No mount equipped. Put one in the Mount slot of your character page.'
        : 'You have no mount. Garrow Halden sells horses at the riding stable outside Gilantre\'s east gate.', 2800);
      return false;
    }
    const why = this.rideBlock();
    if (why) {
      this.hud.toast(why, 1400);
      return false;
    }
    P.setMount(kind);
    this.audio.hoof?.();
    this.mmo?.sendCombatPose?.();
    return true;
  }

  /** Down out of the saddle (the horse goes back to the stable until it is called again). `why` is said aloud. */
  dismount(why = '') {
    const P = this.player;
    if (!P?.mountKind) return false;
    P.setMount(null);
    this.audio.hoof?.();
    if (why) this.hud.toast(why, 1400);
    this.mmo?.sendCombatPose?.();
    return true;
  }

  /** True inside a walk-in hall (the smithy, the riding stable...), where nobody rides. */
  insideWalkIn(x, z) {
    for (const hall of this.world?.walkIns || []) {
      if (Math.abs(x - hall.x) < 24 && Math.abs(z - hall.z) < 24 && hall.inside(x, z)) return true;
    }
    return false;
  }

  /**
   * Every frame: a rider who is carried somewhere a horse cannot go (a den, a rift, the arena, a ship) or walks
   * into a hall gets down; the stable's panel closes when the hunter walks away from it; and the active horse is
   * built ahead of time so the first ride has no hitch.
   */
  updateRiding() {
    const P = this.player;
    if (!P || !this.started) return;
    if (P.mountKind) {
      if (P.dead) this.dismount();
      else if ((this.world?.realm && this.world.realm !== 'over') || this.voyage) this.dismount();
      else if (this.insideWalkIn(P.pos.x, P.pos.z)) this.dismount('You lead your horse in on foot.');
      else this.syncRiddenMount();
    }
    // The button shows for any hunter with a mount: with none in the Mount slot, pressing it says where to equip one.
    this.hud.setMountButton?.(!!this.progress?.activeMount || !!this.progress?.mounts?.owned?.length, !!P.mountKind);
    const sm = this.stableMaster;
    if (sm && this.hud.panelOpen && this.hud.panelId === 'ridingStable' && Number.isFinite(sm.x) && Math.hypot(P.pos.x - sm.x, P.pos.z - sm.z) > 5) this.hud.closePanel();
    const ts = this.tackleSeller;
    const tv = this.tavernAt;
    // Opened from the Group Finder it stays open wherever the hunter is.
    if (tv && !(this.hud.panelOpen && this.hud.panelId === 'tavern')) this.tavernAt = null;
    else if (tv && Math.hypot(P.pos.x - tv.x, P.pos.z - tv.z) > 6) this.hud.closePanel();
    if (ts && this.hud.panelOpen && this.hud.panelId === 'tackleShop' && Math.hypot(P.pos.x - ts.x, P.pos.z - ts.z) > 5) this.hud.closePanel();
    const kind = this.progress?.activeMount;
    if (kind && !horseReady(kind) && this.horseWarm !== kind) {
      this.horseWarm = kind;
      warmHorse(kind, undefined, 4000);
    }
  }

  addGold(n) {
    this.gold = goldAmount(this.gold + n);
    this.hud.setGold(this.gold);
    this.progress.setGold(this.gold);
  }

  /** Gold World 1 already paid into or took out of its own record of this hunter: kept here, not told back. */
  worldGold(n) {
    this.worldGoldApplying = true;
    try {
      this.addGold(n);
    } finally {
      this.worldGoldApplying = false;
    }
  }

  buyPotion(id) {
    if (this.player?.dead) return false;
    const offer = POTION_SHOP[id];
    if (offer?.good) return this.buyPotionGood(id, offer);
    const it = this.baseItems.find((i) => i.id === id);
    if (!offer || !it) return false;
    if (it.count >= offer.max) {
      this.hud.toast('Your belt is full of those', 1400);
      return false;
    }
    if (this.gold < offer.price) {
      this.hud.toast('Not enough gold', 1400);
      return false;
    }
    this.addGold(-offer.price);
    it.count++;
    this.progress.setStock(id, it.count);
    this.itemsChanged();
    this.audio.coin();
    this.hud.toast(`Bought ${it.name}`, 1200);
    this.progress.act('buy', 1, id);
    const a = this.hud.panelId === 'market' ? this.world.market : this._alchemySpot || this.world.alchemy;
    if (a) this.fx.burst(a.x, a.y + 0.7, a.z, id === 'manapotion' ? [0x4ec8ff, 0xffffff] : [0xff6a8a, 0xffffff], 10, 2, 0.07, 0.6, -1, 1);
    return true;
  }

  nearestSpot(list) {
    const P = this.player.pos;
    let spot = null;
    let d = Infinity;
    for (const s of list) {
      if (!s) continue;
      const sd = Math.hypot(P.x - s.x, P.z - s.z);
      if (sd < d) { spot = s; d = sd; }
    }
    return { spot, d };
  }

  openAlchemy() {
    if (this.player?.dead) return;
    this.hud.openPanel('alchemy', this);
    this.hud.panelId = 'alchemy';
    this.audio.select();
    const a = this._alchemySpot || this.world.alchemy;
    if (a) this.fx.burst(a.x, a.y + 0.8, a.z, [0x5dffb0, 0xb8ffe0, 0xffffff], 12, 1.6, 0.07, 0.8, -1.2, 1.4);
  }

  updateAlchemy(dt) {
    const { spot: a, d } = this.nearestSpot([this.world.alchemy, this.world.gilantreAlchemy, this.world.falenstine?.stations?.alchemy]);
    this._alchemySpot = a;
    if (!a) return;
    this.alchemyNear = d < 3.4 && this.started;
    // The kettle's bubbles: eight a second on World 1's clock, from fixed dice (src/world/ambientClock.js).
    a.puffs ||= {};
    for (const { k, age } of clockPuffs(a.puffs, 8)) {
      if (d >= 20) continue;
      const r = seededRng(spotSeed(a.x, a.z, 0xa1c), k);
      seededBurst(this.fx, r, a.x + (r() - 0.5) * 0.3, a.y + 0.55, a.z + (r() - 0.5) * 0.3, [0x5dffb0, 0xc8ffe4, 0x4ec8ff], 1, 0.35, 0.07, 1.1, -1.6, 1.3, age);
    }
    const label = a.name || "Lira's Alchemy";
    if (this.alchemyNear && !this.alchemyHinted) {
      this.alchemyHinted = true;
      this.hud.toast(`${label} - press F to buy potions`, 2600);
    }
    if (this.alchemyNear) {
      const [sx, sy, vis] = this.screenOf(a.x, a.y + 1.5, a.z, true);
      this.hud.plate('alchemy', `${label}<small>F · buy potions</small>`);
      this.hud.placePlate('alchemy', sx, sy, vis, { dist: d });
    } else this.hud.removePlate('alchemy');
  }

  sellGood(id, n = 1) {
    if (this.player?.dead) return false;
    const g = GOODS[id];
    if (!g || isUnsellableGood(g) || !Number.isSafeInteger(n) || n < 1 || !(g.price > 0)) return false;
    if (!this.progress.takeGood(id, n)) return false;
    this.addGold(g.price * n);
    this.audio.coin();
    const m = this.world.market;
    if (m) this.fx.burst(m.x, m.y + 1.3, m.z, [0xffd23f, 0xfff3a8, 0xffffff], 10, 2, 0.07, 0.6, 3, 2);
    this.hud.toast(`Sold ${n} ${g.name.toLowerCase()} for ${g.price * n}g`, 1400);
    return true;
  }

  sellGear(id) {
    if (this.player?.dead) return false;
    const g = gearById(id);
    const pr = this.progress;
    if (!g || id === 'knife' || id.startsWith('__') || pr.data.debugGranted?.items?.includes(id) || pr.data.debugGranted?.weapon === id || !pr.crafted(id) || pr.storedGear(id) || pr.worn(id)) return false;
    if (!pr.releaseCrafted(id)) return false;
    this.addGold(gearSalePrice(g));
    this.applyGear();
    this.itemsChanged();
    this.audio.coin();
    return true;
  }

  sellPart(id, n = 1) {
    if (this.player?.dead) return false;
    if (!MATERIALS[id] || !Number.isSafeInteger(n) || n < 1 || !this.progress.takePart(id, n)) return false;
    this.addGold(n * 5);
    this.audio.coin();
    return true;
  }

  sellAllGoods() {
    if (this.player?.dead) return false;
    let gold = 0;
    for (const g of Object.values(GOODS)) {
      if (isUnsellableGood(g) || !(g.price > 0)) continue;
      const n = this.progress.good(g.id);
      if (n > 0 && this.progress.takeGood(g.id, n)) gold += n * g.price;
    }
    if (!gold) return false;
    this.addGold(gold);
    this.audio.coin();
    this.hud.toast(`Sold your goods for ${gold}g`, 1800);
    return true;
  }

  lightLog(id) {
    return this.gather.light(id);
  }

  cookFish(id) {
    return this.gather.cook(id);
  }

  /**
   * Buries bones from the bag, one at a time behind the same timed action bar smithing uses. Each one
   * trains Spirit (GOODS.bones.bury XP) when its bar fills. Returns how many were queued.
   */
  buryBones(count = 1, onStep = null, id = 'bones') {
    // Plain Bones, or a bone part (Pirate Bones, Rex Bone, Grave Bone): see src/data/bones.js.
    const bones = boneOf(id);
    const have = !bones ? 0 : bones.k === 'good' ? this.progress?.good(id) : this.progress?.count(id);
    const n = Math.min(Math.max(1, Math.floor(count)), have || 0);
    if (!bones || n < 1 || !this.player || this.player.dead) return 0;
    if (this.buryCancel) {
      this.hud.toast('You are already burying bones.', 1200);
      return 0;
    }
    const p = this.player;
    if (this.stationJob || this.work || (p.state !== 'idle' && p.state !== 'move')) {
      this.hud.toast('You cannot bury bones right now.', 1200);
      return 0;
    }
    if (this.world?.isWater?.(p.pos.x, p.pos.z) || p.inOpenWater) {
      this.hud.toast('You need dry ground to bury bones.', 1400);
      return 0;
    }
    // Down on one knee, hands free: the burial is a gather pose (src/systems/buryFx.js) every screen draws.
    p.setHeld(null);
    p.beginGather('bury', p.pos.x, p.pos.z, p.yaw);
    p.gatherGo = null;
    p.gatherReady = true;
    p.gAnim = { name: 'bury', u: 0 };
    this.buryAnim = { t0: Date.now(), stepMs: smithingDurationMs() };
    let buried = 0;
    this.buryCancel = startSmithingQueue({
      container: this.actionHost(),
      label: 'Burying bones',
      count: n,
      durationMs: smithingDurationMs(),
      processOne: () => this.buryOneBone(id),
      onStep: (done) => {
        buried = done;
        try { onStep?.(done); } catch { /* the panel that asked may be gone */ }
      },
      onDone: () => {
        this.buryCancel = null;
        this.endBuryPose();
        if (buried > 1) this.hud.toast(`You buried ${buried} bones.`, 1400);
      },
    });
    return n;
  }

  /** Each frame of a burial: where the hunter is in burying the current bone, for their pose and World 1. */
  tickBuryPose() {
    const b = this.buryAnim;
    const p = this.player;
    if (!b || !this.buryCancel) return;
    // Anything that took the hunter out of the kneel (a gather, a hit, a roll, death) stops the burial.
    if (!p || p.dead || p.state !== 'gather' || p.gAnim?.name !== 'bury') {
      this.cancelBury();
      return;
    }
    const step = Math.max(1, b.stepMs);
    p.gAnim.u = Math.min(0.999, ((Date.now() - b.t0) % step) / step);
  }

  /** The hunter gets up from the grave and takes their weapon back. */
  endBuryPose() {
    this.buryAnim = null;
    const p = this.player;
    if (p?.gAnim?.name !== 'bury') return;
    p.endGather();
    p.setHeld(this.items?.[this.sel]?.held || null);
  }

  /** One bone goes into the ground (the grave, dirt and spirit are drawn by the burial pose): Spirit experience. */
  buryOneBone(id = 'bones') {
    const bones = boneOf(id);
    if (!bones || !this.player || this.player.dead) return false;
    if (!(bones.k === 'good' ? this.progress.takeGood(id, 1) : this.progress.takePart(id, 1))) return false;
    this.audio.pop?.();
    this.gather.train('spirit', buryXp(this.progress?.level?.('spirit'), bones.xp), true);
    this.itemsChanged();
    this.hud.toast(id === 'bones' ? 'You bury the bones.' : `You bury the ${bones.name.toLowerCase()}.`, 1000);
    return true;
  }

  /** Stops a bone burial that is under way (the hunter moved, was hit or fainted). */
  cancelBury() {
    const stop = this.buryCancel;
    this.buryCancel = null;
    stop?.();
    this.endBuryPose();
  }

  /**
   * Work at the anvil or the forge, one piece or bar per timed bar. The bar sits on the screen, not in the menu, so
   * the work goes on when the menu is closed; the hunter stands at the station hammering (anvil) or working the
   * bellows (forge), a gather pose every screen draws (src/systems/stationFx.js). Moving off, a hit, a roll or
   * fainting stops it. `kind` is 'smith' or 'smelt'; the rest is what startSmithingQueue takes. False when refused.
   */
  runStationJob({ kind, spot, label, count, durationMs, buttons = [], processOne, onStep, onDone }) {
    const p = this.player;
    if (!p || p.dead || !count) return false;
    if (this.stationJob || this.buryCancel) {
      this.hud.toast(this.stationJob ? `You are already ${this.stationJob.kind === 'smelt' ? 'smelting' : 'smithing'}.` : 'You are burying bones.', 1400);
      return false;
    }
    if (this.work) {
      this.hud.toast('Finish the work in your hands first.', 1400);
      return false;
    }
    if (p.state !== 'idle' && p.state !== 'move') {
      this.hud.toast('Finish what you are doing first.', 1200);
      return false;
    }
    const face = spot ? Math.atan2(spot.x - p.pos.x, spot.z - p.pos.z) : p.yaw;
    p.setHeld(kind === 'smith' ? 'smithhammer' : null);
    p.beginGather(kind, p.pos.x, p.pos.z, face);
    p.gatherGo = null;
    p.gatherReady = true;
    p.gAnim = { name: kind, u: 0 };
    const job = { kind, spot, t0: Date.now(), stepMs: Math.max(1, durationMs), cancel: null };
    this.stationJob = job;
    job.cancel = startSmithingQueue({
      container: this.actionHost(),
      label,
      count,
      durationMs,
      buttons,
      processOne,
      onStep: (done, total, result) => {
        job.t0 = Date.now();
        try { onStep?.(done, total, result); } catch { /* the menu that asked may be gone */ }
      },
      onDone: (done) => {
        if (this.stationJob === job) this.stationJob = null;
        this.endStationPose(kind);
        try { onDone?.(done); } catch { /* the menu that asked may be gone */ }
      },
    });
    return true;
  }

  /** Each frame of station work: the share of the current piece done (for World 1), or a stop if the pose broke. */
  tickStationPose() {
    const job = this.stationJob;
    const p = this.player;
    if (!job) return;
    const away = !!p && !!job.spot && Math.hypot(p.pos.x - job.spot.x, p.pos.z - job.spot.z) > 5.2;
    if (!p || p.dead || p.state !== 'gather' || p.gAnim?.name !== job.kind || away) {
      this.cancelStationJob();
      return;
    }
    p.gAnim.u = Math.min(0.999, (Date.now() - job.t0) / job.stepMs);
  }

  /** The hunter steps back from the station and takes their weapon back. */
  endStationPose(kind) {
    const p = this.player;
    if (p?.gAnim?.name !== kind) return;
    p.endGather();
    p.setHeld(this.items?.[this.sel]?.held || null);
  }

  /** Stops work at the anvil or forge (the hunter walked off, was hit or fainted). */
  cancelStationJob() {
    const job = this.stationJob;
    if (!job) return;
    this.stationJob = null;
    job.cancel?.();
    this.endStationPose(job.kind);
    this.hud.toast(job.kind === 'smelt' ? 'You stop smelting.' : 'You stop smithing.', 1200);
  }

  /** Any kneel or station pose that runs without a gather session (Gathering.cancel calls this). */
  cancelPoseJob() {
    if (this.buryCancel) this.cancelBury();
    if (this.stationJob) this.cancelStationJob();
  }

  /**
   * Disenchants a piece of gear from the bag (right-click > Disenchant): the hunter kneels with it in their
   * hands behind the same timed action bar the other skills use, its essence is drawn out in motes of its grade's
   * colour, and when the bar fills it breaks apart into essence and Enchanting experience (Progress.disenchant).
   * Moving, attacking, rolling or fainting stops it and keeps the piece. Returns true when it started.
   */
  disenchantPiece(gearId) {
    const pr = this.progress;
    const gear = gearById(gearId);
    const p = this.player;
    if (!gear || !pr || !p || p.dead) return false;
    const block = pr.disenchantBlock(gearId);
    if (block) {
      this.hud.toast(block, 1800);
      return false;
    }
    if (this.disenchanting) {
      this.hud.toast('You are already disenchanting.', 1200);
      return false;
    }
    const grade = essenceGrade(gearLevel(gear)).grade;
    p.castAnim = disenchantAnim(grade);
    p.castT = DISENCHANT_POSE_S;
    p.castDur = DISENCHANT_POSE_S;
    this.mmo?.sendCombatPose?.();
    this.audio.select?.();
    const run = { gearId, grade };
    this.disenchanting = run;
    run.cancel = startSmithingQueue({
      container: this.actionHost(),
      label: `Disenchanting ${gear.name}`,
      count: 1,
      durationMs: DISENCHANT_MS,
      processOne: () => this.finishDisenchant(run),
      onDone: () => {
        if (this.disenchanting === run) this.disenchanting = null;
      },
    });
    return true;
  }

  /** The bar filled: the piece breaks into essence. False (and the piece kept) when it no longer can. */
  finishDisenchant(run) {
    const gear = gearById(run.gearId);
    const res = this.progress.disenchant(run.gearId);
    if (!res) {
      this.hud.toast(this.progress.disenchantBlock(run.gearId) || 'That cannot be disenchanted.', 2200);
      this.endDisenchantPose();
      return false;
    }
    disenchantBurst(this, this.player, run.grade);
    this.mmo?.sendHunterFx?.({ k: 'disen', a: run.grade });
    this.applyGear?.();
    this.itemsChanged?.();
    this.audio.quest?.();
    const got = Object.entries(res.gained).map(([id, n]) => `${n} ${ESSENCE_BY_ID[id].name}`).join(' and ');
    this.hud.toast(`${gear?.name || 'The piece'} is broken down into ${got || 'nothing but dust'}. +${res.xp} Enchanting XP`, 2600);
    if (res.level) this.gather?.levelUp?.('enchanting', res.level);
    return true;
  }

  /** Stops a disenchant under way (the hunter moved, fought or fainted). The piece is kept. */
  cancelDisenchant(why = '') {
    const run = this.disenchanting;
    if (!run) return;
    this.disenchanting = null;
    run.cancel?.();
    this.endDisenchantPose();
    if (why) this.hud.toast(why, 1400);
  }

  /** The kneeling pose and its motes end at once. */
  endDisenchantPose() {
    const p = this.player;
    if (p && disenchantGradeOf(p.castAnim)) {
      p.castT = 0;
      this.mmo?.sendCombatPose?.();
    }
  }

  /**
   * Crafting in the hunter's hands (carving, fletching, stringing a bow): the work's looping pose and props
   * (src/systems/craftWork.js), kept going by Player.keepWork while `this.work` is set. Other screens see it with
   * the hunter's act.
   */
  startWork(base, what = '') {
    const anim = workAnim(base, what);
    this.work = { anim };
    this.player?.keepWork?.(this);
    return anim;
  }

  /** The work stopped (its bar filled, it was cancelled or the window closed): the pose eases out. */
  stopWork(anim = '') {
    if (!this.work || (anim && this.work.anim !== anim)) return;
    this.work = null;
    const p = this.player;
    if (p && isWorkAnim(p.castAnim) && p.castT > 0.3) {
      p.castT = 0.3;
      this.mmo?.sendCombatPose?.();
    }
  }

  /**
   * A timed bar (startSmithingQueue) with the hunter working at it in the world. Same options; returns the cancel,
   * which also ends the pose.
   */
  workQueue(base, what, opts) {
    // One job at a time: not while hammering, smelting or burying (runStationJob, buryBones).
    if (this.stationJob || this.buryCancel) {
      this.hud.toast(this.stationJob ? 'Finish the work at the station first.' : 'You are burying bones.', 1400);
      return null;
    }
    const anim = this.startWork(base, what);
    const cancel = startSmithingQueue({
      ...opts,
      onDone: (done) => {
        this.stopWork(anim);
        opts.onDone?.(done);
      },
    });
    return () => {
      cancel();
      this.stopWork(anim);
    };
  }

  /**
   * The guild master's gathering points from World 1 (rocks, trees and fishing spots added or taken away): drawn the
   * same on every screen, then squared with World 1's node states. Kept, so a world built later still gets them.
   */
  /**
   * The guild master's placed teleport portals, as World 1 sends them (server/world.js reconcilePortals): every
   * hunter builds the same arches, and a hunter who attunes one sees it in their portal list.
   */
  applyPortalEdits(edits) {
    const list = setPlacedPortals(Array.isArray(edits?.add) ? edits.add : []);
    if (this.world) syncPlacedPortals(this.world, list);
  }

  applyResourceEdits(edits) {
    if (!edits || typeof edits !== 'object') return;
    this.resourceEdits = { remove: Array.isArray(edits.remove) ? edits.remove : [], add: Array.isArray(edits.add) ? edits.add : [] };
    if (!this.world) return;
    applyResourcePoints(this.world, this.resourceEdits);
    this.mmo?.syncAuthoritativeNodes?.();
  }

  /** The on-screen home of timed action bars that run outside a menu (burying bones). */
  actionHost() {
    let el = document.getElementById('action-progress');
    if (!el) {
      el = document.createElement('div');
      el.id = 'action-progress';
      (document.getElementById('app') || document.body).appendChild(el);
    }
    return el;
  }

  /** A larger health potion goes into the bag (assign it to a hotbar slot from there). */
  buyPotionGood(id, offer) {
    if (this.player?.dead) return false;
    const g = GOODS[id];
    if (!g) return false;
    if (this.progress.good(id) >= offer.max) {
      this.hud.toast('You carry as many of those as you can', 1400);
      return false;
    }
    if (this.gold < offer.price) {
      this.hud.toast('Not enough gold', 1400);
      return false;
    }
    if (this.progress.addGood(id, 1) < 1) {
      this.hud.toast(INVENTORY_FULL, 1800);
      return false;
    }
    this.addGold(-offer.price);
    this.itemsChanged();
    this.audio.coin();
    this.hud.toast(`Bought ${g.name}`, 1200);
    this.progress.act('buy', 1, id);
    const a = this.hud.panelId === 'market' ? this.world.market : this._alchemySpot || this.world.alchemy;
    if (a) this.fx.burst(a.x, a.y + 0.7, a.z, [0xff6a8a, 0xffd27a, 0xffffff], 10, 2, 0.07, 0.6, -1, 1);
    return true;
  }

  eatGood(id) {
    const g = GOODS[id];
    if (!g || !g.heal || this.progress.good(id) < 1) return false;
    if (!this.player.tryEat(g)) return false;
    this.progress.takeGood(id, 1);
    this.itemsChanged();
    return true;
  }

  /* ------------------------------ Gilantre Exchange ------------------------------ */

  openExchange() {
    if (this.player?.dead) return;
    this.hud.openPanel('exchange', this);
    this.hud.panelId = 'exchange';
    this.audio.select();
  }

  /** Applies an Exchange result to this hunter's own save without echoing it back as spending. */
  applyMarket(fn) {
    this.marketApplying = true;
    let result;
    try {
      result = fn();
    } finally {
      this.marketApplying = false;
    }
    this.applyGear?.();
    this.itemsChanged?.();
    this.hud.setGold(this.gold);
    return result;
  }

  /** Items the server took into escrow for a new listing leave the local bag too. */
  marketTake(kind, id, qty) {
    this.applyMarket(() => {
      if (kind === 'good') this.progress.takeGood(id, Math.min(qty, this.progress.good(id)));
      else if (kind === 'material') this.progress.takePart(id, Math.min(qty, this.progress.count(id)));
      else if (kind === 'stock') this.marketBelt(id, -qty);
      else if (kind === 'gear') this.progress.releaseCrafted(id, { transfer: true });
    });
  }

  /** Belt potions moved by the Exchange or a trade: the belt count changes and is saved, never below 0 or above 99. */
  marketBelt(id, delta) {
    const it = this.baseItems.find((i) => i.id === id && i.kind === 'use');
    const now = it ? it.count | 0 : this.progress.stock(id);
    const next = Math.max(0, Math.min(STOCK_MAX, now + delta));
    if (it) it.count = next;
    this.progress.setStock(id, next);
  }

  /** Items bought, cancelled back or returned after expiry arrive in the local bag. */
  marketGive(kind, id, qty) {
    this.applyMarket(() => {
      if (kind === 'good') this.progress.addGood(id, qty);
      else if (kind === 'material') this.progress.addPart(id, qty);
      else if (kind === 'stock') this.marketBelt(id, qty);
      else if (kind === 'gear') this.progress.grantFound(id);
    });
  }

  marketGold(delta) {
    if (!delta) return;
    this.applyMarket(() => this.addGold(delta));
  }

  /** Exchange news from World 1: a listing sold for gold or crypto, or a crypto purchase settled or closed. */
  marketNotice(msg) {
    const what = msg ? `${msg.name}${msg.qty > 1 ? ' x' + msg.qty : ''}` : '';
    if (msg?.kind === 'sold') {
      this.hud.toast(`${what} sold for ${msg.price} gold. Collect ${msg.payout} at the Gilantre Exchange.`, 4200);
    } else if (msg?.kind === 'crypto_sold') {
      this.hud.toast(`${what} sold to ${msg.buyer || 'a hunter'}. ${msg.amount ? String(msg.amount).replace(/\.?0+$/, '') + ' ' : ''}${msg.symbol} was paid to your wallet.`, 5200);
    } else if (msg?.kind === 'crypto_bought') {
      this.deliverCryptoPurchase({ orderId: msg.orderId, itemKind: msg.itemKind, itemId: msg.itemId, qty: msg.qty, name: msg.name });
    } else if (msg?.kind === 'crypto_unfilled') {
      this.hud.toast(`Your ${msg.symbol} payment for ${what} arrived after the listing closed. Contact support with order ${msg.orderId}.`, 7000);
    } else if (msg?.kind === 'crypto_expired') {
      this.hud.toast(`Your quote for ${what} ran out before a payment arrived. Nothing was taken.`, 4200);
    } else return;
    this.audio.select?.();
    this.exchangeRefresh?.();
  }

  /**
   * A crypto purchase World 1 settled: the item joins the local bag once (World 1 already holds it), then the server
   * is told it arrived. Order ids already delivered on this device are remembered, so a reload cannot add it twice.
   */
  deliverCryptoPurchase(o) {
    const id = String(o?.orderId || '');
    if (!id || !o.itemId) return;
    const KEY = 'mg.exchange.delivered';
    // Also remembered in memory, for browsers where storage is blocked: one delivery per order on this page.
    this.deliveredOrders ??= new Set();
    if (this.deliveredOrders.has(id)) {
      void this.mmo?.marketRequest?.('market_crypto_ack', { orderIds: [id] });
      return;
    }
    let done = [];
    try { done = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { done = []; }
    if (!Array.isArray(done)) done = [];
    this.deliveredOrders.add(id);
    if (!done.includes(id)) {
      this.marketGive(o.itemKind, o.itemId, Number(o.qty) || 1);
      this.progress?.act?.('market-buy', 1, o.itemId);
      done = [id, ...done].slice(0, 60);
      try { localStorage.setItem(KEY, JSON.stringify(done)); } catch { /* private mode */ }
      this.hud.toast(`${o.name || o.itemId}${o.qty > 1 ? ' x' + o.qty : ''} is yours. The crypto payment is confirmed.`, 4800);
      this.audio.coin?.();
    }
    void this.mmo?.marketRequest?.('market_crypto_ack', { orderIds: [id] });
  }

  /** After joining World 1: hand over crypto purchases that settled while this hunter was away. */
  async checkCryptoDeliveries() {
    if (!this.mmo?.canCryptoMarket || !this.mmo.marketReady) return;
    const r = await this.mmo.marketRequest('market_mine');
    for (const o of (r?.ok && r.cryptoOrders) || []) if (o.status === 'paid' && !o.delivered) this.deliverCryptoPurchase(o);
  }

  openMarket(name = 'Dalla') {
    if (this.player?.dead) return;
    this.marketName = name;
    this.hud.openPanel('market', this);
    this.hud.panelId = 'market';
    this.audio.select();
  }

  updateMarket() {
    const m = this.world.market;
    if (!m) return;
    const P = this.player.pos;
    const d = Math.hypot(P.x - m.x, P.z - m.z);
    this.marketNear = d < 3.4 && this.started;
    if (this.marketNear && !this.marketHinted) {
      this.marketHinted = true;
      this.hud.toast("Dalla's Market - press F to sell ore and fish", 2600);
    }
    if (this.marketNear) {
      const [sx, sy, vis] = this.screenOf(m.x, m.y + 2.4, m.z, true);
      this.hud.plate('market', "Dalla's Market<small>F · sell ore &amp; fish</small>");
      this.hud.placePlate('market', sx, sy, vis, { dist: d });
    } else this.hud.removePlate('market');
  }

  openColosseumBoard(tab = 'fight') {
    const ui = this.mmo?.pvpBoard;
    const signedIn = this.mmo?.you?.guest === false && this.mmo?.ws?.readyState === 1;
    if (!ui || !signedIn) {
      this.hud.toast('Sign in to World 1 to sign up for the Colosseum', 2400);
      this.audio.select();
      return;
    }
    this.mmo.showPvpPanel({ tab });
    this.audio.select();
  }

  updateColosseumBoard() {
    const b = this.world.colosseumBoard;
    if (!b) return;
    const P = this.player.pos;
    const d = Math.hypot(P.x - b.x, P.z - b.z);
    this.colosseumNear = d < 4.8 && this.started && this.world.realm === 'over';
    if (this.colosseumNear && !this.colosseumHinted) {
      this.colosseumHinted = true;
      this.hud.toast('Click the Colosseum board to sign up for PvP or muster for Glassfall Vale', 3000);
    }
    if (this.colosseumNear) {
      const [sx, sy, vis] = this.screenOf(b.x, b.y + 2.6, b.z, true);
      this.hud.plate('colosseum', 'Colosseum board<small>click or F · sign up</small>');
      this.hud.placePlate('colosseum', sx, sy, vis, { dist: d });
    } else {
      this.hud.removePlate('colosseum');
      // Out of reach of the board it closes; a hunter who signed up keeps their place, shown at the top of the screen.
      if (this.mmo?.pvpPanelOpen && !this.mmo.pvpPanelAway && !this.mmo.pvpProposalId) this.mmo.hidePvpPanel();
    }
  }

  clickColosseumBoard() {
    if (this.player?.dead) return false;
    const b = this.world.colosseumBoard;
    const aim = this.input.aim;
    if (!b?.group || !this.started || !aim.has || this.input.touch) return false;
    if (Math.hypot(this.player.pos.x - b.x, this.player.pos.z - b.z) > 4.2) return false;
    if (!this.ray.intersectObject(b.group, true).length) return false;
    this.openColosseumBoard();
    return true;
  }

  /** The storage crate the hunter is nearest to: Oakhollow's, the Falenstine Vault's or the Gilantre Vault's. */
  activeCrate() {
    return this.nearestSpot(this.world.storageCrates()).spot || this.world.storage;
  }

  openStorage() {
    if (this.player?.dead) return;
    this.hud.openPanel('storage', this);
    this.hud.panelId = 'storage';
    this.audio.select();
    const c = this.activeCrate();
    if (c) {
      c.open = true;
      this.fx.burst(c.x, c.y + 0.7, c.z, [0x3f7d79, 0xe6b73c, 0xfff3c4], 12, 1.6, 0.07, 0.7, 2, 1.4);
    }
  }

  updateStorage() {
    const c = this.activeCrate();
    if (!c) return;
    const P = this.player.pos;
    const d = Math.hypot(P.x - c.x, P.z - c.z);
    this.storageNear = d < 3.6 && this.started;
    if (this.storageNear && !this.storageHinted) {
      this.storageHinted = true;
      this.hud.toast('Storage Crate — press F, or click it, to store items', 2600);
    }
    if (this.storageNear) {
      const [sx, sy, vis] = this.screenOf(c.x, c.y + 1.4, c.z, true);
      this.hud.plate('storage', 'Storage Crate<small>F · store items</small>');
      this.hud.placePlate('storage', sx, sy, vis, { dist: d });
    } else this.hud.removePlate('storage');
    const showing = this.hud.panelId === 'storage' && this.hud.panelOpen;
    // Told with every pose (act `sc`), so the lid stands open on every screen nearby while this hunter uses it.
    this.crateInUse = showing && d < 4.8;
    for (const crate of this.world.storageCrates()) {
      const mine = crate === c && this.crateInUse;
      let open = mine;
      for (const r of this.remotes?.values?.() || []) {
        if (open) break;
        if (r.act?.sc && Math.hypot(r.x - crate.x, r.z - crate.z) < 4.8) open = true;
      }
      // Another hunter lifting the lid: the same puff of dust as when this hunter opens it (openStorage).
      if (open && !crate.open && !mine) this.fx.burst(crate.x, crate.y + 0.7, crate.z, [0x3f7d79, 0xe6b73c, 0xfff3c4], 12, 1.6, 0.07, 0.7, 2, 1.4);
      crate.open = open;
    }
    if (showing && d > 4.8) this.hud.closePanel();
  }

  clickStorage() {
    if (this.player?.dead) return false;
    const c = this.activeCrate();
    const aim = this.input.aim;
    if (!c || !this.started || !aim.has || this.input.touch) return false;
    const P = this.player.pos;
    if (Math.hypot(P.x - c.x, P.z - c.z) > 4.2) return false;
    const hits = this.ray.intersectObject(c.group, true);
    if (!hits.length) return false;
    this.openStorage();
    return true;
  }

  storeInCrate(k, id, n, page = 0) {
    if (this.player?.dead) return false;
    n = n | 0;
    if (n < 1) return false;
    const pr = this.progress;
    if (k === 'gear' && pr.storedGear(id)) {
      this.hud.toast('That is already in the crate', 1400);
      return false;
    }
    if (!pr.canFitStorage(k, id, n, page)) {
      this.hud.toast('The crate is full', 1400);
      return false;
    }
    const refund = () => {
      if (k === 'good') pr.addGood(id, n);
      else if (k === 'part') pr.addPart(id, n);
      else if (k === 'potion') {
        const it = this.baseItems.find((i) => i.id === id);
        if (it) {
          it.count += n;
          pr.setStock(id, it.count);
          this.itemsChanged();
        }
      }
    };
    if (k === 'good') {
      if (!pr.takeGood(id, n)) return false;
    } else if (k === 'part') {
      if (!pr.takePart(id, n)) return false;
    } else if (k === 'gear') {
      if (!pr.crafted(id)) return false;
      const g = gearById(id);
      if (pr.worn(id)) {
        if (!pr.canUnloadGear(id)) {
          this.hud.toast('Make room in your bag for the arrows first.', 1800);
          return false;
        }
        pr.toggleWear(id, { force: true });
        this.applyGear();
        if (g?.type === 'weapon') this.selectSlot(0, true);
      }
    } else if (k === 'potion') {
      const it = this.baseItems.find((i) => i.id === id);
      if (!it || it.count < n) return false;
      it.count -= n;
      pr.setStock(id, it.count);
      this.itemsChanged();
    } else return false;
    if (!pr.putStorage(k, id, n, page)) {
      refund();
      this.hud.toast('The crate is full', 1400);
      return false;
    }
    this.audio.select();
    return true;
  }

  takeFromCrate(index, n) {
    if (this.player?.dead) return false;
    const pr = this.progress;
    const s = pr.data.storage[index];
    if (!s) return false;
    let want = n == null ? s.n : Math.min(s.n, n | 0);
    if (want < 1) return false;
    if (s.k === 'potion') {
      const it = this.baseItems.find((i) => i.id === s.id);
      const room = (POTION_SHOP[s.id]?.max ?? 99) - (it?.count | 0);
      if (room < 1) {
        this.hud.toast('Your belt is full of those', 1400);
        return false;
      }
      want = Math.min(want, room);
    } else if (s.k === 'good') {
      want = Math.min(want, pr.roomFor('good', s.id));
      if (want < 1) {
        this.hud.toast(INVENTORY_FULL, 1400);
        return false;
      }
    } else if (s.k === 'part') {
      want = Math.min(want, pr.roomFor('part', s.id));
      if (want < 1) {
        this.hud.toast(INVENTORY_FULL, 1400);
        return false;
      }
    } else if (s.k === 'gear' && !pr.fitsBag(pr.bagSlotsUsed() + 1)) {
      this.hud.toast(INVENTORY_FULL, 1400);
      return false;
    }
    const out = pr.pullStorage(index, want);
    if (!out) return false;
    if (out.k === 'good') pr.addGood(out.id, out.n);
    else if (out.k === 'part') pr.addPart(out.id, out.n);
    else if (out.k === 'potion') {
      const it = this.baseItems.find((i) => i.id === out.id);
      if (it) {
        it.count += out.n;
        pr.setStock(out.id, it.count);
        this.itemsChanged();
      }
    }
    this.audio.select();
    return true;
  }

  /** The forge: ore into bars. */
  openSmithy() {
    if (this.player?.dead) return;
    this.hud.openPanel('smithy', this);
    this.hud.panelId = 'smithy';
    this.audio.select();
    const s = this._smithySpot;
    if (s) this.fx.burst(s.x, s.y + 1.2, s.z, [0xff8a1e, 0xffd27a, 0xffffff], 10, 2.2, 0.08, 0.7, -1, 1.2);
  }

  /** The Cooking window: raw catches onto the campfire beside the hunter. */
  openCooking() {
    if (this.player?.dead) return;
    this.hud.openPanel('cooking', this);
    this.hud.panelId = 'cooking';
    this.audio.select();
  }

  /** A walk-in hall's roof lifts off while the hunter is inside it. */
  updateWalkIns() {
    const P = this.player?.pos;
    // The riding stable shows its interior and display horses only to hunters near enough to see them.
    if (P && this.started) this.world.ridingStable?.near(P.x, P.z);
    for (const hall of this.world.walkIns || []) {
      if (!hall.roof) continue;
      const show = !(P && this.started && Math.abs(P.x - hall.x) < 24 && Math.abs(P.z - hall.z) < 24 && hall.inside(P.x, P.z));
      if (hall.roof.visible !== show) hall.roof.visible = show;
    }
  }

  updateSmithy(dt) {
    this.updateWalkIns();
    const { spot: s, d } = this.nearestSpot(this.world.smelters || []);
    this._smithySpot = s;
    if (!s) return;
    // The anvils stand a few steps from the forge: whichever is nearer answers F.
    this.smithyNear = d < 2.7 && this.started && d <= this.nearestSpot(this.world.anvils || []).d;
    // The forge's sparks and its chimney smoke, on World 1's clock and fixed dice (src/world/ambientClock.js).
    s.sparkPuffs ||= {};
    s.smokePuffs ||= {};
    for (const { k, age } of clockPuffs(s.sparkPuffs, 8)) {
      if (d < 22) seededBurst(this.fx, seededRng(spotSeed(s.x, s.z, 0xf0e), k), s.x, s.y + 0.8, s.z + 0.3, [0xff8a1e, 0xffd27a, 0xff5a1a], 1, 0.6, 0.06, 1.1, -1.4, 1.6, age);
    }
    for (const { k, age } of clockPuffs(s.smokePuffs, 2)) {
      const top = s.y + 5.6 * (s.group?.scale.x || 1) / 1.2;
      if (d < 30) seededBurst(this.fx, seededRng(spotSeed(s.x, s.z, 0x5c0), k), s.x, top, s.z, [0x6a6a70, 0x8a8a90], 1, 0.35, 0.16, 1.6, -0.4, 0.7, age);
    }
    const label = s.name || 'The Forge';
    if (this.smithyNear && !this.smithyHinted) {
      this.smithyHinted = true;
      this.hud.toast(`${label} - press F to smelt ore into bars`, 2800);
    }
    if (this.smithyNear) {
      const [sx, sy, vis] = this.screenOf(s.x, s.y + 2.4, s.z, true);
      this.hud.plate('smithy', `${label}<small>F · smelt bars</small>`);
      this.hud.placePlate('smithy', sx, sy, vis, { dist: d });
    } else this.hud.removePlate('smithy');
    if (this.hud.panelId === 'smithy' && d > 5.2) this.hud.closePanel();
  }

  /** The forge or anvil under the pointer, when the hunter is close enough to use it. */
  pickStation() {
    const P = this.player.pos;
    let best = null;
    for (const [list, kind] of [[this.world.smelters, 'smelt'], [this.world.anvils, 'anvil']]) {
      for (const s of list || []) {
        if (!s?.group || Math.hypot(P.x - s.x, P.z - s.z) > 4.2) continue;
        const hit = this.ray.intersectObject(s.group, true)[0];
        if (hit && (!best || hit.distance < best.distance)) best = { spot: s, kind, distance: hit.distance };
      }
    }
    return best;
  }

  useStation(pick) {
    if (!pick) return false;
    if (pick.kind === 'smelt') {
      this._smithySpot = pick.spot;
      this.openSmithy();
    } else {
      this._forgeSpot = pick.spot;
      this.openForge();
    }
    return true;
  }

  /** Left click on a forge or an anvil. */
  clickSmithy() {
    if (this.player?.dead) return false;
    const aim = this.input.aim;
    if (!this.started || !aim.has || this.input.touch) return false;
    return this.useStation(this.pickStation());
  }

  /** Left click on a stall, the Waygate, a rift chest or a campfire, when nothing is being fought. */
  clickPlace() {
    if (this.player?.dead || !this.started || !this.input.aim.has || this.input.touch || this.targeting.attackTarget()) return false;
    const place = placeUnderRay(this, this.ray, 0);
    if (!place || place.d > place.reach) return false;
    place.use();
    return true;
  }

  /** Right click on a forge or an anvil. */
  rightClickStation(x, y) {
    if (!this.started || !this.player || this.player.dead || !this.camera) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._stationNdc ||= new THREE.Vector2();
    this._stationNdc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this._stationNdc, this.camera);
    return this.useStation(this.pickStation());
  }

  openCarve() {
    if (this.player?.dead) return;
    if (!this.journal?.hasTool?.('knife')) {
      this.hud.toast('You need a carving knife. Dalla at the Oakhollow market has one for you.', 2600);
      return;
    }
    this.hud.openPanel('carve', this);
    this.hud.panelId = 'carve';
    this.audio.select();
  }

  /** An anvil: bars and monster parts into weapons and armor. */
  openForge() {
    if (this.player?.dead) return;
    this.hud.openPanel('forge', this);
    this.hud.panelId = 'forge';
    this.audio.select();
    const f = this._forgeSpot;
    if (f) this.fx.burst(f.x, f.y + 0.9, f.z, [0xff8a1e, 0xffd27a, 0xffffff], 10, 2.2, 0.08, 0.7, -1, 1.2);
  }

  updateForge(dt) {
    const { spot: f, d } = this.nearestSpot(this.world.anvils || []);
    this._forgeSpot = f;
    if (!f) return;
    this.forgeNear = d < 2.4 && this.started && d < this.nearestSpot(this.world.smelters || []).d;
    const label = f.name || 'Anvil';
    if (this.forgeNear && !this.forgeHinted) {
      this.forgeHinted = true;
      this.hud.toast(`${label} - press F to smith weapons and armor`, 2600);
    }
    if (this.forgeNear) {
      const [sx, sy, vis] = this.screenOf(f.x, f.y + 1.7, f.z, true);
      this.hud.plate('forge', `${label}<small>F · smith gear</small>`);
      this.hud.placePlate('forge', sx, sy, vis, { dist: d });
    } else this.hud.removePlate('forge');
    if (this.hud.panelId === 'forge' && d > 5.2) this.hud.closePanel();
  }

  setPhotoMode(on) {
    this.photoMode = !!on;
    document.body.classList.toggle('photo-mode', this.photoMode);
    document.documentElement.classList.toggle('photo-mode', this.photoMode);
    if (this.fx) this.fx.photoMode = this.photoMode;
  }

  handleInput() {
    const inp = this.input;
    const hud = this.hud;
    if (hud.skillPicker) {
      if (inp.take('escape')) hud.closeSkillPicker();
      inp.releaseControls();
      this.uiBlocking = true;
      return;
    }
    // Under sail: the voyage card is up and the hunter cannot move.
    if (this.voyage) {
      inp.releaseControls();
      this.uiBlocking = true;
      return;
    }
    if (inp.take('photo') && this.started) this.setPhotoMode(!this.photoMode);
    if (inp.take('maplabels') && this.started && hud.panelOpen && hud.panelId === 'map') {
      hud.setMapLabels(!hud.mapLabels);
    }
    if (inp.take('escape')) {
      // Escape in Options steps back to the Game Menu, as the menu opened it; anywhere else it closes.
      if (this.mmo?.pvpPanelOpen && !this.mmo.pvpProposalId) this.mmo.hidePvpPanel();
      else if (hud.panelOpen && hud.panelId === 'options') hud.openPanel('settings', this);
      else if (hud.panelOpen) hud.closePanel();
      else if (lootWindowTarget()) hideLootWindow();
      else if (this.targeting?.current) { this.targeting.stopFollow(true); this.targeting.clear(); }
      else if (this.talkNpc) {
        hud.hideDialog();
        this.talkNpc = null;
      }
    }
    for (const name of [...inp.pressed]) {
      if (name.startsWith('panel:')) {
        inp.take(name);
        if (!this.started) continue;
        const id = name.slice(6);
        if (hud.panelOpen && hud.panelId === id) hud.closePanel();
        else {
          hud.openPanel(id, this);
          hud.panelId = id;
        }
        this.audio.select();
      }
    }
    if (!hud.panelOpen) hud.panelId = null;
    this.uiBlocking = hud.panelOpen || !this.started || !!this.mmo?.coliseum?.blocking || !!(this.mmo?.pvpPanelOpen && this.mmo.pvpPanelAway);

    if (inp.slotSelect >= 0) {
      const slot = inp.slotSelect;
      inp.slotSelect = -1;
      const picked = this.items[slot];
      if (picked?.kind === 'use') {
        if (!hud.panelOpen && this.started) this.player?.tryAttack(picked);
      } else this.selectSlot(slot);
    }
    if (!this.started) this.cam.targetYaw += this.rawDt * 0.12;
    this.cam.targetYaw += inp.rotateDelta;
    inp.rotateDelta = 0;
    if (inp.take('rotateR')) this.cam.targetYaw += Math.PI / 4;
    if (inp.take('rotateL')) this.cam.targetYaw -= Math.PI / 4;
    if (this.cameraMode === 'free') {
      this.cam.targetFreePitch = clampFreePitch(this.cam.targetFreePitch + inp.pitchDelta);
      if (inp.zoomDelta) this.cam.targetFreeDist = zoomFreeDist(this.cam.targetFreeDist, inp.zoomDelta);
      inp.zoomDelta = 0;
    } else if (inp.zoomDelta) {
      this.cam.targetDist = clamp(this.cam.targetDist + inp.zoomDelta * 1.6, 8, 52);
      inp.zoomDelta = 0;
    }
    inp.pitchDelta = 0;

    const blocked = this.uiBlocking;
    this.aimAtMouse();
    if (inp.take('talk')) {
      if (!blocked) {
        this.tryTalk();
        if (this.talkNpc) this.firstRun?.note('talk');
      }
    }
    const autoLocked = !blocked && this.debug?.autoAttack && acquireAutoAttackTarget(this);
    // A click that read a fishing hole is not a swing, unless the hunter is fighting something.
    const readSpot = this.spotClicked && !this.targeting.attackTarget();
    this.spotClicked = false;
    if (readSpot) {
      inp.take('attack');
      inp.attackHeld = false;
    } else if (inp.take('attack') && !blocked) {
      if (autoLocked) {
        /* Hostile lock holds: crates, portals, and the smithy cannot steal the swing. */
      } else if (!this.clickStorage() && !this.clickPortal() && !this.clickSmithy() && !this.clickColosseumBoard() && !this.clickPlace()) {
        this.doAttack();
        this.firstRun?.note('attack');
      }
    } else if (!autoLocked && inp.attackHeld && !blocked && this.player.state === 'idle') {
      this.doAttack();
    }
    if (!blocked) tickDebugAutoAttack(this, this.rawDt, typeof performance !== 'undefined' ? performance.now() : 0);
    if (inp.take('evade') && !blocked) {
      this.doEvade();
      this.firstRun?.note('evade');
    }
    if (inp.take('mount') && !blocked) this.toggleMount();
    if (inp.take('role') && !blocked) this.mmo?.finder?.useRole();
    SKILL_SLOTS.forEach(({ action }, slot) => {
      if (inp.take(action) && !blocked) this.castSlot(slot);
    });
    inp.pressed.clear();

    if (this.talkNpc) {
      const n = this.talkNpc;
      if (Math.hypot(n.x - this.player.pos.x, n.z - this.player.pos.z) > 4.2) {
        hud.hideDialog();
        this.talkNpc = null;
      }
    }
  }

  /* ------------------------------ camera ------------------------------ */
  snapCamera() {
    const P = this.player.pos;
    this.cam.look.set(P.x, P.y + 1.3, P.z);
    this.cam.yaw = this.cam.targetYaw;
    this.cam.dist = this.cam.targetDist;
    this.cam.freeDist = this.cam.targetFreeDist;
    this.cam.freePitch = this.cam.targetFreePitch;
    this.positionCamera(0);
  }

  /** Classic (the original follow camera) or free (third-person orbit, zooming in to first person). */
  setCameraMode(mode) {
    this.cameraMode = writeCameraMode(mode);
    if (this.input) this.input.freeCam = this.cameraMode === 'free';
    this.cam.targetFreeDist = this.cam.freeDist = FREE_CAM.defaultDist;
    this.cam.targetFreePitch = this.cam.freePitch = FREE_CAM.defaultPitch;
    this.showOwnModel(true);
    return this.cameraMode;
  }

  /** In first person the hunter's own body is not drawn (on this screen only). */
  showOwnModel(on) {
    this.camFirstPerson = !on;
    const root = this.player?.model?.root;
    if (root && root.visible !== on) root.visible = on;
  }

  positionFreeCamera(dt) {
    const c = this.cam;
    // In the saddle the eyes (and the orbit) ride a horse's height up.
    const pos = this.mmo?.coliseum?.watching() || this.player.pos;
    const lift = this.player.mountLift || 0;
    const P = lift ? { x: pos.x, y: pos.y + lift, z: pos.z } : pos;
    const k = (rate) => (dt === 0 ? 1 : Math.min(1, dt * rate));
    c.yaw += (c.targetYaw - c.yaw) * k(12);
    c.freePitch += (c.targetFreePitch - c.freePitch) * k(12);
    c.freeDist += (c.targetFreeDist - c.freeDist) * k(9);
    // Arrive at first person exactly rather than easing past the eyes.
    if (c.targetFreeDist <= FREE_CAM.firstPerson && c.freeDist < 1.4) c.freeDist = c.targetFreeDist;
    // From the stands of the Colosseum: never inside somebody's head, and further back the more there is to see.
    const stands = this.mmo?.coliseum;
    const dist = stands?.spectating ? Math.max(7, c.freeDist) * stands.draw : c.freeDist;
    const pose = freeCameraPose(P, c.yaw, c.freePitch, dist, (x, z) => this.world.heightAt(x, z));
    let { x, y, z } = pose.position;
    if (!pose.firstPerson) {
      if (this.world.realm === 'cave' && y < 8.2) y = 8.2;
      if (this.world.realm === 'rift' && y < 6.4) y = 6.4;
    }
    c.look.set(pose.target.x, pose.target.y, pose.target.z);
    this.camera.position.set(x, y, z);
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt * (pose.firstPerson ? 0.35 : 1);
      this.camera.position.x += (Math.random() - 0.5) * s * 0.9;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.9;
      this.camera.position.z += (Math.random() - 0.5) * s * 0.9;
      this.shakeAmt *= Math.max(0, 1 - dt * 9);
    }
    this.punchAmt = 0;
    this.showOwnModel(!pose.firstPerson);
    this.camera.lookAt(c.look);
    this.camera.updateMatrixWorld();
  }

  positionCamera(dt) {
    // Only the free camera's first person hides the hunter's body; every other view shows it.
    if (this.camFirstPerson) this.showOwnModel(true);
    // At sea: the crossing stands the camera round the ship (src/world/voyageStage.js).
    if (this.voyage?.stage) {
      this.voyage.stage.frame(dt, this.camera, this.voyage.progress());
      return;
    }
    if (this.showcase?.active && (this.started || this.charSelect?.active || this.world?.realm !== 'over')) this.showcase.close(false);
    if (this.charSelect?.active) {
      this.charSelect.update(dt, this.time);
      return;
    }
    if (this.showcase?.active) {
      this.showcase.frame(dt);
      return;
    }
    if (!this.started && this.world && this.world.realm === 'over') {
      this.titleFlyover(dt);
      return;
    }
    if (this.cameraMode === 'free' && this.player) {
      this.positionFreeCamera(dt);
      return;
    }
    const c = this.cam;
    // A hunter fallen in the Colosseum watches the teammate who fights on.
    const watched = this.mmo?.coliseum?.watching();
    const P = watched || this.player.pos;
    const k = dt === 0 ? 1 : Math.min(1, dt * 7);
    c.yaw += (c.targetYaw - c.yaw) * Math.min(1, dt === 0 ? 1 : dt * 9);
    c.dist += (c.targetDist - c.dist) * Math.min(1, dt === 0 ? 1 : dt * 6);
    const ahead = Number(c.lookAhead) || 0;
    const face = Number((watched || this.player).yaw) || 0;
    const tx = P.x + Math.sin(face) * ahead;
    // In the saddle the camera looks at the rider, a horse's height up, from a little further back.
    const lift = this.player.mountLift || 0;
    const ty = P.y + 1.3 + lift;
    const tz = P.z + Math.cos(face) * ahead;
    c.look.x += (tx - c.look.x) * k;
    c.look.y += (ty - c.look.y) * Math.min(1, dt === 0 ? 1 : dt * 5);
    c.look.z += (tz - c.look.z) * k;

    const inTown = this.world?.zoneAt?.(P.x, P.z) === ZONE.TOWN;
    // Lower over the sand of the Colosseum, so an opponent at the far gate is in the picture.
    const inArena = this.world?.realm === 'colosseum';
    const pitch = c.pitch + this.forestAmt * 0.36 + (inTown ? 0.14 : 0) - (inArena ? 0.2 : 0);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const wanted = c.dist * (1 + this.forestAmt * 0.12 + (inTown ? 0.08 : 0) + (inArena ? 0.12 : 0) + lift * 0.2) * (inArena ? this.mmo?.coliseum?.draw || 1 : 1);
    const dist = cameraClearDist(c.look, c.yaw, pitch, wanted, (x, z) => this.world.heightAt(x, z));
    const cx = c.look.x + Math.sin(c.yaw) * cp * dist;
    const cz = c.look.z + Math.cos(c.yaw) * cp * dist;
    let cy = c.look.y + sp * dist;
    const gh = this.world.heightAt(cx, cz);
    if (cy < gh + 1.2) cy = gh + 1.2;
    if (this.world.realm === 'cave' && cy < 8.2) cy = 8.2;
    if (this.world.realm === 'rift' && cy < 6.4) cy = 6.4;
    this.camera.position.set(cx, cy, cz);

    if (this.punchAmt > 0.002) {
      const pl = this.punchAmt / Math.max(4, dist);
      this.camera.position.x += (c.look.x - cx) * pl;
      this.camera.position.y += (c.look.y - cy) * pl;
      this.camera.position.z += (c.look.z - cz) * pl;
      this.punchAmt *= Math.max(0, 1 - dt * 12);
    }

    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt;
      this.camera.position.x += (Math.random() - 0.5) * s * 0.9;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.9;
      this.camera.position.z += (Math.random() - 0.5) * s * 0.9;
      this.shakeAmt *= Math.max(0, 1 - dt * 9);
    }
    this.camera.lookAt(c.look);
    this.camera.updateMatrixWorld();
  }

  updateHideUniforms() {
    if (this.charSelect?.active || this.camFirstPerson) {
      hideUniforms.uPlayerScreen.value.set(-9999, -9999);
      hideUniforms.uPlayerDepth.value = 0;
      return;
    }
    const P = this.player.pos;
    const cam = this.camera;
    const rh = this.renderer.domElement.height;
    const rw = this.renderer.domElement.width;
    this.tmpV.set(P.x, P.y, P.z);
    const feetY = this.tmpV.project(cam).y;
    this.tmpV.set(P.x, P.y + 2.2, P.z);
    const headY = this.tmpV.project(cam).y;
    const inTown = this.world?.zoneAt?.(this.player.pos.x, this.player.pos.z) === ZONE.TOWN;
    const heroPx = Math.abs(headY - feetY) * (inTown ? 0.85 : 0.62) * rh;
    hideUniforms.uHideRadius.value = hideRadiusPx(rw, rh, heroPx);
    this.tmpV.set(P.x, P.y + 1, P.z);
    const depth = this.tmpV.clone().applyMatrix4(cam.matrixWorldInverse).z * -1;
    const proj = this.tmpV.project(cam);
    hideUniforms.uPlayerScreen.value.set((proj.x * 0.5 + 0.5) * rw, (proj.y * 0.5 + 0.5) * rh);
    hideUniforms.uPlayerDepth.value = depth;
  }

  /* ------------------------------ world state ------------------------------ */
  updateZone(dt) {
    const P = this.player.pos;
    if (this.world.realm === 'cave') {
      if (this.zone !== 'cave') {
        this.zone = 'cave';
        this.hud.setArea(this.world.den.name);
      }
      this.forestAmt += (0 - this.forestAmt) * Math.min(1, dt * 1.5);
      this.chill += (0 - this.chill) * Math.min(1, dt * 2);
      this.ember += (0 - this.ember) * Math.min(1, dt * 2);
      return;
    }
    if (this.world.realm === 'rift') {
      if (this.zone !== 'rift') {
        this.zone = 'rift';
        this.hud.setArea('Waygate Rift');
      }
      this.forestAmt += (0 - this.forestAmt) * Math.min(1, dt * 1.5);
      this.chill += (0 - this.chill) * Math.min(1, dt * 2);
      this.ember += (0 - this.ember) * Math.min(1, dt * 2);
      return;
    }
    if (this.world.realm === 'colosseum') {
      if (this.zone !== 'colosseum') {
        this.zone = 'colosseum';
        this.hud.setArea(this.world.colosseum.plan.name);
      }
      this.forestAmt += (0 - this.forestAmt) * Math.min(1, dt * 1.5);
      this.chill += (0 - this.chill) * Math.min(1, dt * 2);
      this.ember += (0 - this.ember) * Math.min(1, dt * 2);
      return;
    }

    const land = this.world.landAt(P.x, P.z);
    // Named places inside a land: the Oasis pool, and the Gilantre Exchange market square.
    const exName = !this.world.realm || this.world.realm === 'over' ? exchangeAreaName(P.x, P.z) : null;
    const oasisName = oasisAreaName(P.x, P.z) || exName;
    if (oasisName) {
      if (this.zone !== oasisName) {
        const first = this.zone === -1;
        this.zone = oasisName;
        this.hud.setArea(oasisName);
        if (!first && this.started) this.hud.banner(exName ? 'Market Square' : 'The Living Water', oasisName, 2600);
      }
      const shade = land?.shade || 0;
      this.forestAmt += (shade - this.forestAmt) * Math.min(1, dt * 1.5);
      this.chill += (0 - this.chill) * Math.min(1, dt * 1.2);
      this.ember += (0 - this.ember) * Math.min(1, dt * 1.2);
      return;
    }
    if (land?.banner) {
      if (this.zone !== land.banner[1]) {
        const first = this.zone === -1;
        this.zone = land.banner[1];
        this.hud.setArea(land.banner[1]);
        if (!first && this.started) this.hud.banner(land.banner[0], land.banner[1], 2600);
      }
      const shade = land.shade || 0;
      this.forestAmt += (shade - this.forestAmt) * Math.min(1, dt * 1.5);
      const goal = land.chillAt ? land.chillAt(Math.floor(P.x) - land.x0, Math.floor(P.z) - land.z0) : 0;
      this.chill += (goal - this.chill) * Math.min(1, dt * 1.2);
      const emberGoal = land.emberAt ? land.emberAt(Math.floor(P.x) - land.x0, Math.floor(P.z) - land.z0) : 0;
      this.ember += (emberGoal - this.ember) * Math.min(1, dt * 1.2);
      return;
    }
    this.chill += (0 - this.chill) * Math.min(1, dt * 1.2);
    this.ember += (0 - this.ember) * Math.min(1, dt * 1.2);
    const z = this.world.zoneAt(P.x, P.z);
    const dg = Math.hypot(P.x - GATE.x, P.z - GATE.z);
    const zone = dg < 11 ? ZONE.GATE : z;
    if (zone !== this.zone) {
      const first = this.zone === -1;
      this.zone = zone;
      const n = ZONE_NAMES[zone] || ['Wilds', 'Wilds'];
      this.hud.setArea(n[1]);
      if (!first && this.started && zone !== ZONE.WATER) this.hud.banner(n[0], n[1], 2800);
    }
    const inForest = zone === ZONE.FOREST || zone === ZONE.GATE ? 1 : 0;
    this.forestAmt += (inForest - this.forestAmt) * Math.min(1, dt * 1.5);
  }

  /** Wood smoke drifting up from the village fires of the Northern Jungle, only near the hunter. */
  emitVillageSmoke(dt) {
    const spots = this.world?.tribe?.smoke;
    if (!spots?.length || !this.fx) return;
    const P = this.player.pos;
    for (const s of spots) {
      if (Math.abs(s.x - P.x) > 70 || Math.abs(s.z - P.z) > 70) continue;
      // Seven puffs a second on World 1's clock, each from its own fixed dice: the same smoke on every screen.
      s.puffs ||= {};
      for (const { k, age } of clockPuffs(s.puffs, 7)) {
        const r = seededRng(spotSeed(s.x, s.z, 0x5307e), k);
        const c = [0x9a948a, 0x8a847a, 0xb0aaa0, 0x7a746c][Math.floor(r() * 4)];
        seededEmit(this.fx, s.x + (r() - 0.5) * 0.6, s.y, s.z + (r() - 0.5) * 0.6, 0.25 + (r() - 0.5) * 0.3, 1.1 + r() * 0.5, (r() - 0.5) * 0.3, c, 0.22 + r() * 0.14, 3.2, -0.12, age, [r() * 6, (r() - 0.5) * 14]);
      }
    }
  }

  /* ------------------------------ loop ------------------------------ */
  /** Major places the login screen's overhead camera tours, in order. */
  flyoverStops() {
    if (this._flyStops) return this._flyStops;
    const w = this.world;
    const stops = [
      { x: TOWN.x, z: TOWN.z, name: 'Oakhollow' },
      { x: GATE.x, z: GATE.z + 4, name: 'The Monster Gate' },
      { x: MARKET.plaza.x, z: MARKET.plaza.z, name: 'The Exchange' },
      { x: -170, z: 34, name: 'Mirrormere Falls' },
      { x: OASIS.x, z: OASIS.z, name: 'The Oasis' },
    ];
    if (w.volcanumLair) stops.push({ x: w.volcanumLair.x, z: w.volcanumLair.z, name: 'Cinderfall' });
    if (w.yetiPeak) stops.push({ x: w.yetiPeak.x, z: w.yetiPeak.z, name: 'Rimefang Mesa' });
    stops.push({ x: FALENSTINE.ox + 130, z: FALENSTINE.oz + 120, name: 'Falenstine' });
    this._flyStops = stops.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z) && (!w.hasGround || w.hasGround(p.x, p.z)));
    return this._flyStops;
  }

  /**
   * The login screen's background: a slow, never-ending overhead flight over the world. The camera glides in a
   * wide arc over each major area for a while, then rises and drifts on to the next.
   */
  titleFlyover(dt) {
    const stops = this.flyoverStops();
    if (!stops.length) return;
    const HOLD = 14;
    const MOVE = 6;
    const f = (this._fly ||= { t: 0, i: 0 });
    f.t += Math.min(dt, 0.1);
    if (f.t >= HOLD + MOVE) {
      f.t -= HOLD + MOVE;
      f.i = (f.i + 1) % stops.length;
    }
    const a = stops[f.i];
    const b = stops[(f.i + 1) % stops.length];
    const far = Math.hypot(b.x - a.x, b.z - a.z) > 900;
    let fx = a.x;
    let fz = a.z;
    let lift = 0;
    if (f.t > HOLD) {
      const u = (f.t - HOLD) / MOVE;
      const e = u * u * (3 - 2 * u);
      if (far) {
        // Too far to glide: cut over at the midpoint, high up, so streaming never shows bare ground.
        if (e > 0.5) {
          fx = b.x;
          fz = b.z;
        }
        lift = Math.sin(u * Math.PI) * 40;
      } else {
        fx = a.x + (b.x - a.x) * e;
        fz = a.z + (b.z - a.z) * e;
        lift = Math.sin(u * Math.PI) * 25;
      }
    }
    this.flyFocus = { x: fx, z: fz };
    const yaw = this.time * 0.045 + f.i * 1.3;
    const ground = Math.max(0.5, this.world.heightAt(fx, fz) || 0);
    const radius = 34;
    const height = 46 + lift;
    const cx = fx + Math.sin(yaw) * radius;
    const cz = fz + Math.cos(yaw) * radius;
    this.camera.position.set(cx, ground + height, cz);
    this.cam.look.set(fx, ground, fz);
    this.camera.lookAt(fx, ground, fz);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    if (this.walletBusy || this.embedPaused || this.renderer?.getContext()?.isContextLost?.()) {
      this.last = now;
      return;
    }
    try {
      const raw = now - this.last;
      this.last = now;
      if (!(raw >= 0)) return;
      const rawMs = Math.min(raw, 250);
      let dt = Math.min(rawMs / 1000, 0.05);
      if (this.hitstopT > 0) {
        this.hitstopT -= dt;
        dt *= 0.08;
      } else if (this.slowT > 0) {
        this.slowT -= dt;
        dt *= this.slowK + (1 - this.slowK) * Math.max(0, 1 - this.slowT / 0.25) * (this.slowT < 0.25 ? 1 : 0);
      }
      try {
        // Online-only: while World 1 is not connected the hunt is held and nothing accrues locally.
        const held = this.worldHold.sync();
        // Nor does it step while the ground under the hunter is still being made.
        if (!this.crossing?.sync() && !held) this.step(dt, rawMs / 1000);
      } catch (err) {
        // Still draw the frame: a fault in one system must not leave the world blank.
        this.reportFault(err);
      }
      if (this.world && this.player && this.started) {
        const px = this.player.pos.x;
        const pz = this.player.pos.z;
        const moved = (px - (this._streamX ?? px)) ** 2 + (pz - (this._streamZ ?? pz)) ** 2;
        const streamStart = performance.now();
        const jump = this._streamX == null || moved > 64 * 64;
        if (this._streamX == null || moved > 20 * 20) {
          if (this._streamX == null || moved > 64 * 64) this.world.parkBeyond(px, pz, this.viewDistance());
          else this.world.beginCleanup();
          this._streamX = px;
          this._streamZ = pz;
        }
        if (this.world.parked?.length) {
          const budget = this.quality?.id === 'low' ? 10 : this.safeBoot ? 20 : 18;
          this.world.revealAround(px, pz, revealBudget(budget, rawMs, streamStart - now, jump));
        }
        const revealedAt = performance.now();
        this.world.updateDetail?.(px, pz, DETAIL_RADIUS[this.quality?.id] || DETAIL_RADIUS.high, false, this.player.vel);
        const detailAt = performance.now();
        this.world.cleanAround(px, pz, Math.min(streamStart + 1.6, detailAt + 0.65));
        if (moved > 0 && moved < 64 * 64 && performance.now() - streamStart > 8) {
          sendClientNote('scenery-spike', {
            build: document.querySelector('meta[name=mg-build]')?.content,
            revealMs: Math.round(revealedAt - streamStart), detailMs: Math.round(detailAt - revealedAt),
            cleanupMs: Math.round(performance.now() - detailAt), quality: this.quality.id,
          });
        }
      } else if (this.world && !this.started && this.flyFocus) {
        // The login flyover streams the world in around wherever the camera is looking.
        const { x, z } = this.flyFocus;
        if (this._streamX == null || (x - this._streamX) ** 2 + (z - this._streamZ) ** 2 > 20 * 20) {
          this.world.parkBeyond(x, z, this.viewDistance());
          this._streamX = x;
          this._streamZ = z;
        }
        if (this.world.parked?.length) this.world.revealAround(x, z, this.quality?.id === 'low' ? 10 : 18);
      }
      // The world map's close view photographs one square of the world per frame, into a corner of this canvas the
      // render below then covers. A photo borrows the noon sky; put this frame's own back before rendering it.
      if (this.mapDetailStep?.()) this.sky.update(0, cloudClock(), this.camera.position.clone().lerp(this.cam.look, 0.5), this.camera);
      this.rigPass.draw(this, () => {
        // The landing tour may draw through its own glow pass.
        if (this.showcase?.active && this.showcase.post) this.showcase.post.render();
        else this.renderer.render(this.scene, this.camera);
      });
      // A successfully rendered title or character screen proves the boot worked.
      // Do not treat a normal logout or refresh there as a crash next launch.
      if (this.bootFrames >= 0) {
        this.bootFrames += 1;
        if (this.bootFrames === 1) {
          clearBoot();
          this.bootFrames = -1;
          if (!this.started) this.markRun('title');
        }
      }
      if (this.started && performance.now() - this.runMarkAt > PLAY_RUN_REFRESH_MS) this.markRun('world');
      if (this.rehearsal?.step()) this.rehearsal = null;
      keep(this.renderer);

    } catch (err) {
      this.reportFault(err);
    }
  }

  step(dt, rawDt) {
    this.time += dt;
    this.rawDt = rawDt;
    const t = this.time;
    this.input.update();
    if (gateUp()) {
      this.input.pressed.clear();
      this.input.moveX = this.input.moveY = 0;
      this.input.attackHeld = false;
    }
    this.targeting?.steer(this.input);
    this.handleInput();
    if (this.firstRun?.active) this.firstRun.update(rawDt);
    this.targeting?.update();
    this.targetFrame?.paint?.();
    this.syncGearReport(dt);

    // Debug cloudshadow=strong only: freeze lighting for screenshots. Never saved.
    // The hour is World 1's (src/world/worldClock.js): every hunter has the same sky at the same moment.
    if (this.started && !(this.debug && this.sky?.cloudShadowStrong)) this.sky.setHour(worldHour());

    if (!this.campParked) this.player.update(dt);
    if (this.waitingTap) takeTap(this, performance.now(), this.campParked || this.uiBlocking || gateUp() || document.hidden);
    if (!this.campParked) tickEnchants(this, dt);
    updateCaveTravel(this, dt);
    updateFalenstine(this, dt);
    this.world.casindora?.update(this, dt, this.time);
    this.world.gidra?.update(this, dt, this.time);
    tendCaveDragon(this, dt);
    if (this.world.realm === 'cave') this.world.den.update?.(dt, this.player?.pos, this);
    if (this.world.realm === 'cave') tendExitGate(this.world, this.camera.position);
    if (this.world.realm === 'colosseum') this.world.colosseum.update(dt, this, this.mmo?.coliseum?.watching?.() || this.player.pos);
    this.mmo?.coliseum?.frame(dt);
    updateCeilingSpikes(this, dt);
    updateRift(this, dt);
    if (this.player) updateSkillWorld(this.skillGame, dt);
    this.net.update(dt);
    // One broken remote hunter or monster must not stop the frame: an exception here used to skip
    // every later monster (no attacks), the HUD (no damage numbers, skills), the minimap and the render.
    for (const r of this.remotes.values()) {
      try {
        r.update(dt);
      } catch (err) {
        this.reportFault(err);
      }
    }
    if (!this.campParked) {
      for (const m of this.monsters) {
        this.shakeFrom = m;
        this.audio.quiet = !monsterAudible(this.started, this.player, m.x, m.z);
        try {
          m.update(dt);
          if (m.serverAuthoritative) this.mmo?.updateMonster?.(m);
        } catch (err) {
          this.reportFault(err);
        } finally {
          this.shakeFrom = null;
          this.audio.quiet = false;
        }
      }
      if (this.monsters.some((m) => m.remove)) {
        for (const m of this.monsters) {
          if (!m.remove) continue;
          // A body with loot stays where it fell until it is looted; any other body is cleared.
          if (m.leaveBody && m.loot?.items?.length) this.addCorpse(m);
          else m.dispose();
        }
        this.monsters = this.monsters.filter((m) => !m.remove);
      }
    }
    this.updateCorpses(dt);
    if (this.started) {
      this.checkDiscoveries(dt);
      this.journalT -= dt;
      if (this.journalT <= 0) {
        this.journalT = 0.45;
        // A quest reward that did not fit in the bag is delivered as soon as there is room.
        for (const id of this.journal.owedGear()) this.deliverQuestGear(id);
        if (!this.player?.dead) this.applyJournal(this.journal.pulse(this.player.pos, questSpots(this.world), this.player));
      }
    }
    if (this.started) this.spawner.update(dt);
    if (this.started && this.debug) tickDebugTank(this, dt);
    if (this.started && this.wallet) {
      this.saveAcc += dt;
      if (this.saveAcc > 5) {
        this.saveAcc = 0;
        this.captureHunter();
      }
    }
    if (!this.campParked) {
      // Village life runs on the world clock, so every hunter sees the same folk and butterflies.
      const wt = worldSeconds();
      const townStart = performance.now();
      for (const n of this.ambient.npcs) n.update(dt, t, wt);
      const posedAt = performance.now();
      // Folk near the hunter wear the hunters' hd body; one is rebuilt per frame, far ones go back to the plain body.
      if (this.player?.pos) npcDetail(this.ambient.npcs, this.player.pos.x, this.player.pos.z, this.quality?.id);
      const townEnd = performance.now();
      if (this.started && townEnd - townStart > 16 && this.player?.vel?.lengthSq() > 0) {
        sendClientNote('town-spike', {
          build: BUILD_ID, quality: this.quality?.id, poseMs: Math.round(posedAt - townStart),
          detailMs: Math.round(townEnd - posedAt), count: this.ambient.npcs.length,
        });
      }
      for (const f of this.ambient.fowl) f.update(dt, t);
      for (const b of this.ambient.butterflies) b.update(dt, wt);
      this.emitVillageSmoke(dt);
    }
    this.updateProjectiles(dt);
    this.updatePickups(dt);

    this.positionCamera(rawDt);
    this.updateHideUniforms();
    this.updateZone(dt);

    const P = this.player;
    this.sky.chill = this.chill;
    this.sky.ember = this.ember;
    if (this.mmo || this.worldView) this.sky.cloudShadowStrong = false;
    // Clouds drift on the world clock too, so their shadows cross the same ground for everyone.
    this.sky.update(dt, cloudClock(), this.camera.position.clone().lerp(this.cam.look, 0.5), this.camera);
    this.syncViewDistance();
    if (!this.campParked) {
      const roofed = this.world.realm === 'cave' || this.world.realm === 'rift' || this.world.realm === 'colosseum';
      // It falls round the hunter, between them and the camera, however far the camera is drawn back.
      const air = this.camera.position.clone().lerp(this.cam.look, 0.6);
      this.snowfall.update(dt, t, air, roofed ? 0 : this.chill);
      this.ashfall.update(dt, t, air, roofed ? 0 : this.ember);
    }
    const camp = this.charSelect?.active ? this.charSelect.stage : null;
    const lights = camp ? camp.lightSpots : this.world.realm === 'cave' ? this.world.den.lights : this.world.realm === 'rift' ? this.world.rift.lights : this.world.realm === 'colosseum' ? this.world.colosseum.lights : this.world.lightSpots;
    if (camp) this.sky.assignTorchLights(lights, camp.origin.x, camp.origin.z);
    else this.sky.assignTorchLights(lights, P.pos.x, P.pos.z);
    const night = this.sky.night;
    const scale = this.pxScale * 0.03;
    if (this.fx) this.fx.photoMode = !!this.photoMode;
    this.fx.update(dt, t, P.pos, scale, night, this.forestAmt);
    this.vfx.update(dt, this.camera);
    this.world.haloMat.uniforms.uScale.value = scale;
    this.world.haloMat.uniforms.uNight.value = night;
    if (this.world.lavaHaloMat) this.world.lavaHaloMat.uniforms.uScale.value = scale;
    // Water, gate glows and the windmill turn on the world clock: the same phase on every screen.
    if (!this.campParked) this.world.update(dt, sceneClock());

    this.refreshHud();
    const wgate = this.world.waygate;
    this.waygateNear = !!(wgate && Math.hypot(P.pos.x - wgate.x, P.pos.z - wgate.z) < 3.6);
    if (this.waygateNear && !this.waygateHinted && this.started) {
      this.waygateHinted = true;
      this.hud.toast('Waygate — press F for a rift, or host with an account', 2400);
    }
    if (this.waygateNear && wgate) {
      const [sx, sy, vis] = this.screenOf(wgate.x, wgate.y + 3.5, wgate.z, true);
      const label = this.net.role ? `Waygate<small>${this.net.code} · ${this.net.count}/6</small>` : 'Waygate<small>F · rift or friends</small>';
      this.hud.plate('waygate', label);
      this.hud.placePlate('waygate', sx, sy, vis, { dist: Math.hypot(P.pos.x - wgate.x, P.pos.z - wgate.z) });
    } else this.hud.removePlate('waygate');
    const chest = this.world.rift?.chest;
    if (this.world.realm === 'rift' && chest?.ready && !chest.looted) {
      const [sx, sy, vis] = this.screenOf(chest.x, chest.y + 1.2, chest.z, true);
      this.hud.plate('riftchest', 'Rift chest<small>F · take the spoils</small>');
      this.hud.placePlate('riftchest', sx, sy, vis, { dist: Math.hypot(P.pos.x - chest.x, P.pos.z - chest.z) });
    } else this.hud.removePlate('riftchest');
    this.updateForge(dt);
    this.updateSmithy(dt);
    this.updateRiding();
    this.updateAlchemy(dt);
    this.updateMarket();
    this.updateColosseumBoard();
    this.updateStorage();
    this.updatePortals();
    updateGatherSites(this.world, dt, t, this);
    this.tickBuryPose();
    this.tickStationPose();
    tickBuryGraves(dt);
    this.gather.update(dt);
    const near = this.ambient.npcs.some((n) => n.near) || this.waygateNear || this.portalNear || this.forgeNear || this.smithyNear || this.alchemyNear || this.marketNear || this.storageNear || this.colosseumNear || !!this.gather.near || this.gather.active || !!this.nearestBody(BODY_RANGE);
    this.hud.setTalkVisible(near && this.input.touch);
    this.hud.layoutInteractPlates();
    const step = this.journal?.focusStep?.();
    const spots = step?.kind === 'visit' ? questSpots(this.world) : null;
    const mark = objectiveMark(step, { place: (id) => spots?.[id], npcs: [...(this.ambient?.npcs || []), ...farFolk(this.world)] });
    this.hud.drawMinimap(this.world, P.pos.x, P.pos.z, P.yaw, this.monsters.filter((m) => !m.dead), this.ambient.npcs, t, this.remotes.values(), this.social, mark);
  }
}

function resumeAfterGlFail() {
  if (typeof window !== 'undefined' && window.__game && !window.__game.glFailed) {
    location.reload();
    return;
  }
  startGame();
}

function showBootGlFail() {
  tellTourFailed();
  showGlFailPanel({
    probe: defaultGlProbe,
    onSuccess: resumeAfterGlFail,
  });
}

/**
 * The last game page on this tab restarted (systems/playRun.js), or an earlier offer is still unanswered: ask
 * before anything is built. Low is saved as the player's own choice, exactly as picking it in Settings does.
 */
async function offerLowGraphicsBeforeLoad() {
  if (inTourFrame) return;
  let memory = null;
  try { memory = localStorage; } catch { return; }
  const saved = readSavedQuality(memory)?.id || 'high';
  const { run, alive, late } = await readBootRestart();
  const computer = onComputer();
  const how = { discarded: pageWasDiscarded(), alive, computer };
  if (offerLowerGraphics(run, saved, how)) rememberLowOffer(memory, run);
  if (!pendingLowOffer(memory)) return;
  // On a computer an unanswered offer can only be left from an older build that asked there too.
  if (saved === 'low' || computer) { clearLowOffer(memory); return; }
  const offer = pendingLowOffer(memory);
  const pick = await askLowGraphics(document, { withdraw: late });
  clearLowOffer(memory);
  // With the cause: World 1 takes one note every two seconds, so the play-restart note right behind this one is lost.
  sendClientNote('low-offer', { pick, stage: offer?.stage || '', cause: restartCause(run, how), secs: playRestartNote(run)?.secs ?? null, nav: navigationType(), build: BUILD_ID });
  if (pick !== 'low') return;
  try {
    memory.setItem(QUALITY_KEY, 'low');
    memory.setItem(QUALITY_CHOICE_KEY, '1');
  } catch { /* storage refused: nothing can be saved */ }
}

async function startGame() {
  // One traffic beacon per load; the landing's tour frame is part of the landing page, not a visit.
  if (!Showcase.embedded()) void trackVisit();
  if (!inTourFrame && isAdminAccount(readAccount())) {
    location.replace(adminHref());
    return;
  }
  // Start WebGL and world generation alongside the branded intro, as soon as the clip is moving.
  // The intro is only awaited when the game is ready to dismiss the loading UI.
  // Online-only: a signed-out visitor is shown sign-in on the title. Nothing here strips ?mmo=1 or
  // falls back to a solo hunt.
  if (shouldForceNoGL() || !defaultGlProbe().ok) {
    showBootGlFail();
    return;
  }
  // The intro clip waits on its poster until the bar is halfway, so this returns at once at boot;
  // it only waits (briefly) once the clip has been asked to play.
  if (loadingScreen?.waitForStart) await loadingScreen.waitForStart();
  await offerLowGraphicsBeforeLoad();
  let game;
  try {
    game = new Game();
  } catch (err) {
    showBootGlFail();
    console.error(err);
    return;
  }
  if (game.glFailed) return;
  window.__game = game;
  startStatOverrides(() => game.balanceChanged());
  try {
    installMockWallet();
    // Debug unlocks, teleports, and the mock crowd: vite dev server, or a preview
    // build with VITE_ALLOW_DEBUG=1. Production ignores ?debug=1, ?tp=, ?unlock=,
    // ?mock=1 and ?mockwake=. ?photo=1 still works.
    const debugTools = debugToolsAllowed();
    if (debugTools) attachDebug(game);
    game.setPhotoMode(parsePhotoFlag(location.search));
    game.hud?.setMapLabels(parseMapLabelsFlag(location.search));
    // Friends and parties always ride the World 1 socket. Only a debug-allowed hunt reads the URL.
    attachSocial(game, debugTools ? undefined : onlineSearch(location.search));
    const q = new URLSearchParams(location.search);
    const liveSearch = location.search;
    const mockOn = debugTools && q.get('mock') === '1';
    const wakeRaw = debugTools ? q.get('mockwake') : null;
    const mockWake = !!(wakeRaw && wakeRaw !== '0' && wakeRaw !== 'false');
    if (q.get('mmo') === '1' && (shouldMountOnline({ search: liveSearch }) || mockOn || mockWake)) {
      game.worldViewReady = Promise.resolve(worldViewMod).then(async (m) => {
        const flags = m.parseMmoFlags(liveSearch);
        const mock = !!(debugTools && (flags.mockFeed || flags.mockwake));
        const view = await m.init(game.scene, {
          game,
          mock,
          search: liveSearch,
          wakeMs: mock && flags.wakeSeconds ? flags.wakeSeconds * 1000 : undefined,
        });
        return { view, flags, mock };
      }).catch((err) => {
        console.warn('world view', err);
        return null;
      });
      game.ensureWorldConnection = async () => {
        const search = typeof location !== 'undefined' ? location.search : liveSearch;
        if (game.mmo || mockOn || mockWake || !shouldMountOnline({ search })) return;
        try {
          const ready = await game.worldViewReady;
          if (!ready || ready.mock) return;
          // The boot view is gone after a return to camp; ensureOnlineClient mounts the next one.
          if (ready.view !== game.worldView || game.mmo) return;
          attachMmo(game, ready.view, { search });
        } catch (err) {
          console.warn('world connection', err);
        }
      };
    }
  } catch {
    /* query parsing failed; World 1 mounts when the hunter enters */
  }
  // In-world exceptions go to the World 1 log too (load faults already do), so beta bugs on devices we cannot test are traced.
  installRuntimeFaults({
    endpoint: () => {
      const url = healthzUrl(worldWsUrl(location.search));
      return url ? url.replace(/\/healthz$/, '/client-error') : '';
    },
    build: () => document.querySelector('script[type=module][src*="assets/index-"]')?.getAttribute('src') || '',
  });
  game.load().catch((e) => {
    console.error(e);
    if (isWebGLFailure(e)) {
      showBootGlFail();
      return;
    }
    tellTourFailed();
    document.getElementById('load-text').textContent = 'Failed to load: ' + e.message + faultWhere(e);
    sendLoadFault(e);
  });
}

/**
 * The one-time hop to the old-site save bridge belongs to the game's own page. In the landing page's tour frame it
 * would send the frame to github.io, which always returns to a plain /play/ (no ?embed=tour): the frame then
 * becomes the full game, never says the tour is ready, and the landing's Gate loader never finishes. Where saved
 * flags do not last (Klever's in-app browser), that happened on every attempt.
 */
function bootSaveBridge(inFrame, run = runLegacySaveBridge) {
  return inFrame ? Promise.resolve('go') : run();
}

if (!sendingToLedger && !glDeadAtBoot) {
  bootSaveBridge(inTourFrame).then((result) => {
    if (result === 'away') return;
    startGame();
  }).catch((e) => {
    console.warn('save bridge', e);
    startGame();
  });
}

export { lerp, GUILD };


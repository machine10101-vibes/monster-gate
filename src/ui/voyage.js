import { SHORE_LANDING } from '../data/falenstine.js';
import { GID_FERRY } from '../data/gidraFerry.js';
import { FISHING_CHARTER } from '../data/fishingCharter.js';
import { isWorldOnline } from '../net/worldPlay.js';
import { enterCave, leaveCave } from '../world/cave.js';
import { VoyageStage } from '../world/voyageStage.js';
import { planOf, voyagePhase } from '../world/voyageTrack.js';

/** How long the charter's crossing takes, in seconds: World 1 holds the hunter for as long (server/world.js). */
export const VOYAGE_SECONDS = FISHING_CHARTER.crossingSeconds;

const ROUTES = {
  falenstine: {
    title: 'Sailing to Falenstine',
    place: 'Falenstine',
    sub: 'The royal galleon Tidecaller leaves the Pirate Shore and crosses the sea to Casindora.',
    ask: 'Ready to sail for Falenstine, hunter? The crossing is short and the king pays your passage.',
  },
  fishing_charter: {
    title: 'Windward Fishing Charter',
    place: FISHING_CHARTER.name,
    sub: 'Watch the cutter leave Windward Haven, pass the headland, and sail into the open ocean.',
    ask: `Captain Mera can take you to the Windward fishing grounds for ${FISHING_CHARTER.fare} gold. The return trip is free. Book a place?`,
  },
  fishing_return: {
    title: 'Returning to Windward Haven',
    place: FISHING_CHARTER.village,
    sub: 'The cutter heads home past Coldridge, back to the Windward Haven docks.',
    ask: 'Ready to sail back to Windward Haven? The return crossing is free.',
  },
  gidra: {
    title: 'Sailing to Gidra',
    place: 'Gidra',
    sub: `The ${GID_FERRY.ship} leaves Windward Haven and holds north, past the edge of the charts.`,
    ask: 'Gidra lies due north. Nobody lives there, and nobody has walked most of it. Shall we go and look?',
  },
  gidra_return: {
    title: 'Sailing to Windward Haven',
    place: 'Windward Haven',
    sub: `The ${GID_FERRY.ship} leaves Gidra astern and runs south for home.`,
    ask: 'Had enough of the hydra for now? We can be in Windward Haven before supper.',
  },
  noreldin: {
    title: 'Sailing to the Pirate Shore',
    place: 'the Pirate Shore',
    sub: 'The royal galleon Tidecaller leaves Falenstine and crosses the sea back to Noreldin.',
    ask: 'Heading back to Noreldin? The Pirate Shore is a short sail from here, and the tide is with us.',
  },
};

export const routeOf = (dest) => ROUTES[dest] || null;

/** The little ship that rides the progress bar. */
const MARK_SVG = `<svg viewBox="0 0 66 48" aria-hidden="true" stroke="#0b1018" stroke-width="2" stroke-linejoin="round"><path d="M31 2h3v32h-3z" fill="#8a5a32"/><path d="M16 9h2.5v24H16z" fill="#8a5a32"/><path d="M50 26L63 18" fill="none" stroke="#8a5a32" stroke-width="2.6"/><path d="M34 5Q54 9 52 28Q43 31 34 28Q41 17 34 5Z" fill="#fff8e6"/><path d="M44 9.5Q53 15 52 28Q47 30 42 29.5Q50 21 44 9.5Z" fill="#d9c79c" stroke="none"/><path d="M18 11Q31 13 30 28Q24 30 18 28Q22 19 18 11Z" fill="#f4e8c8"/><path d="M34 2L44 4L34 7.5Z" fill="#e23b3b"/><path d="M4 28L14 31L52 31L62 27Q60 41 49 45L17 45Q7 42 4 28Z" fill="#2f5f96"/><path d="M8 38Q12 44 17 45L49 45Q56 42 59 36Q34 43 8 38Z" fill="#17335a" stroke="none"/><path d="M4 28L14 31L52 31L62 27L61.3 31.5L51 35L15 35L5.5 32Z" fill="#f0c04a"/><path d="M18 39h3v3h-3zM27 40h3v3h-3zM36 40h3v3h-3zM45 39h3v3h-3z" fill="#ffe9a0" stroke="none"/></svg>`;

/** The captain's offer: a dialog with Sail now / Not yet. */
export function offerVoyage(game, npc) {
  const route = routeOf(npc.def.voyage);
  if (!route) return;
  game.hud.showDialog(npc.name, route.ask);
  game.hud.showChoices([
    { id: 'sail', label: npc.def.voyage === 'fishing_charter' ? `Book charter · ${FISHING_CHARTER.fare} gold` : `Sail to ${route.place}` },
    { id: 'stay', label: 'Not yet' },
  ], (id) => {
    game.hud.hideDialog();
    game.talkNpc = null;
    if (id === 'sail') void startVoyage(game, npc.def.voyage);
  });
}

function overlay() {
  let el = document.getElementById('voyage');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'voyage';
  el.className = 'hidden';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    <div class="voy-shade"></div>
    <div class="voy-top">
      <b class="voy-title"></b>
      <span class="voy-sub"></span>
    </div>
    <div class="voy-card">
      <span class="voy-phase"></span>
      <div class="voy-route">
        <span class="voy-port voy-from"></span>
        <div class="voy-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i><em class="voy-mark">${MARK_SVG}</em></div>
        <span class="voy-port voy-to"></span>
      </div>
      <span class="voy-count"></span>
      <button type="button" class="voy-skip cat-btn">Skip the crossing</button>
    </div>`;
  (document.getElementById('app') || document.body).appendChild(el);
  return el;
}

/** How long a crossing lasts: World 1 times the charter; the galleon's is the plan's own. */
export const voyageSeconds = (dest) => (String(dest).startsWith('fishing_') ? VOYAGE_SECONDS : planOf(dest)?.seconds || VOYAGE_SECONDS);

/** Seconds the screen takes to go dark before the hunter steps ashore, and to clear after. */
const LANDFALL_FADE = 0.55;

/**
 * Set sail: the game shows the ship at sea with the hunter on deck (src/world/voyageStage.js) under a bar that
 * fills as the crossing goes; the hunter cannot move, and at the end they step ashore.
 */
export async function startVoyage(game, dest) {
  const route = routeOf(dest);
  if (!route || game.voyage || game.charterBooking || !game.player || game.player.dead) return false;
  if (dest === 'fishing_return' && (game.world.realm !== 'cave' || game.world.den !== game.world.fishingCharter)) return false;
  if (dest === 'fishing_charter') {
    if (game.world.realm !== 'over' || !game.world.fishingCharter) return false;
    if (game.gold < FISHING_CHARTER.fare) {
      game.hud.toast(`The charter costs ${FISHING_CHARTER.fare} gold.`, 2400);
      return false;
    }
  }
  if (dest.startsWith('fishing_')) {
    game.charterBooking = true;
    try {
      // World 1 must approve and charge the booking before realm or position changes.
      // A stale/disconnected online session never falls through to a local payment.
      if (isWorldOnline(globalThis.location?.search || '')) {
        if (!game.mmo?.marketReady) {
          game.hud.toast('Reconnect to World 1 before booking a charter.', 2400);
          return false;
        }
        const result = await game.mmo.send(dest === 'fishing_charter' ? 'charter_book' : 'charter_return', { route: 'windward' });
        if (!result.ok) {
          game.hud.toast(result.message || 'The captain cannot confirm the crossing yet.', 3000);
          return false;
        }
        // World 1 already took the fare from its record when it booked the crossing: not told back as spending.
        if (dest === 'fishing_charter') (game.worldGold ? game.worldGold(-FISHING_CHARTER.fare) : game.addGold(-FISHING_CHARTER.fare));
      } else if (dest === 'fishing_charter') {
        game.addGold(-FISHING_CHARTER.fare);
      }
    } finally {
      game.charterBooking = false;
    }
  }
  const shore = { falenstine: 'casindora', noreldin: 'noreldin', gidra: 'gidra', gidra_return: 'noreldin' }[dest];
  const ashore = (shore && game.crossing?.prepare(shore).catch((err) => game.reportFault?.(err))) || Promise.resolve();
  const plan = planOf(dest);
  const seconds = voyageSeconds(dest);
  const el = overlay();
  el.querySelector('.voy-title').textContent = route.title;
  el.querySelector('.voy-sub').textContent = route.sub;
  el.querySelector('.voy-from').textContent = plan?.fromName || '';
  el.querySelector('.voy-to').textContent = plan?.toName || route.place;
  const bar = el.querySelector('.voy-bar');
  const fill = bar.querySelector('i');
  const mark = bar.querySelector('.voy-mark');
  const phase = el.querySelector('.voy-phase');
  const count = el.querySelector('.voy-count');
  const skip = el.querySelector('.voy-skip');
  game.cancelBury?.();
  game.cancelStationJob?.();
  game.hud.closePanel?.();
  game.player.invuln = Math.max(game.player.invuln || 0, seconds + 3);
  const began = Date.now();
  const end = began + seconds * 1000;
  const voyage = { dest, timer: 0, done: false, landing: false, stage: null, seconds, progress: () => Math.max(0, Math.min(1, (Date.now() - began) / (seconds * 1000))) };
  // The ship at sea. If it cannot be built the crossing still runs, as the bar over a plain sea.
  try {
    voyage.stage = new VoyageStage(game, dest, seconds);
  } catch (err) {
    console.warn('MG voyage scene skipped', err);
    voyage.stage = null;
  }
  game.voyage = voyage;
  el.classList.remove('hidden', 'fade-out', 'dark');
  el.classList.toggle('flat', !voyage.stage);
  el.dataset.dest = dest;
  document.body.classList.add('voyaging');
  game.audio.portal?.();
  const land = () => {
    if (voyage.done) return;
    voyage.done = true;
    clearInterval(voyage.timer);
    voyage.stage?.dispose();
    voyage.stage = null;
    arrive(game, dest);
    game.voyage = null;
    document.body.classList.remove('voyaging');
    el.classList.add('fade-out');
    setTimeout(() => {
      if (!game.voyage) el.classList.add('hidden');
    }, LANDFALL_FADE * 1000 + 150);
  };
  // The screen goes dark over the ship, the hunter steps ashore behind it, and it clears on the new shore.
  const finish = () => {
    if (voyage.landing || voyage.done) return;
    voyage.landing = true;
    skip.hidden = true;
    el.classList.add('dark');
    // The shore ahead is made while the ship is at sea (crossing.js); one that is not whole yet keeps her a moment longer.
    ashore.finally(() => setTimeout(land, LANDFALL_FADE * 1000));
  };
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    const u = voyage.progress();
    const pct = Math.round(u * 100);
    fill.style.width = `${u * 100}%`;
    mark.style.left = `${u * 100}%`;
    bar.setAttribute('aria-valuenow', String(pct));
    phase.textContent = voyagePhase(u, plan).label;
    count.textContent = left > 0 ? `${pct}% · landfall in ${Math.ceil(left / 1000)}s` : 'Landfall';
    if (left <= 0) finish();
  };
  skip.hidden = dest.startsWith('fishing_');
  skip.onclick = finish;
  tick();
  voyage.timer = setInterval(tick, 100);
  return true;
}

/** Step ashore: onto Falenstine's east quay, Gidra's pier, or back onto one of Noreldin's. All are in the open world. */
function arrive(game, dest) {
  const w = game.world;
  game.progress?.act?.('sail', 1, dest);
  if (dest === 'fishing_charter') {
    if (!w.fishingCharter) return;
    game.gather?.cancel?.();
    enterCave(game, w.fishingCharter);
    game.player.vel?.set(0, 0, 0);
    game.player.knock?.set(0, 0, 0);
    game.player.syncObj();
    game.hud.toast('The cutter is at the fishing grounds. Ask Captain Mera when you want to return.', 3200);
  } else if (dest === 'fishing_return') {
    game.gather?.cancel?.();
    leaveCave(game);
    game.player.vel?.set(0, 0, 0);
    game.player.knock?.set(0, 0, 0);
    game.player.syncObj();
    game.hud.setArea(FISHING_CHARTER.village);
    game.hud.toast('Welcome back to Windward Haven.', 2500);
  } else if (dest === 'falenstine') {
    const city = w.falenstine;
    if (!city) return;
    game.travelTo({ x: city.spawn.x, z: city.spawn.z, banner: ['The Royal City', 'Falenstine'] });
    game.player.yaw = city.spawn.yaw;
    game.cam.targetYaw = city.spawn.yaw + Math.PI;
    game.snapCamera();
    city.lastArea = null;
    city.warpCool = 1.5;
    game.hud.toast('The royal galleon has docked. Captain Merrow will sail you back whenever you wish.', 3200);
  } else if (dest === 'gidra') {
    game.travelTo({ ...GID_FERRY.landing, banner: ['The Hydra in the Sea', 'Gidra'] });
    game.player.yaw = Math.PI;
    game.cam.targetYaw = Math.PI * 2;
    game.snapCamera();
    game.hud.toast('Attune the portal above the beach and you can come back to Gidra without the ship.', 4200);
  } else if (dest === 'gidra_return') {
    game.travelTo({ ...GID_FERRY.haven, banner: ['Where the Fleet Ties Up', 'Windward Haven'] });
    game.player.yaw = -Math.PI / 2;
    game.cam.targetYaw = Math.PI / 2;
    game.snapCamera();
  } else {
    game.travelTo({ x: SHORE_LANDING.x, z: SHORE_LANDING.z, banner: ['Where the Jungle Meets the Sea', 'Pirate Shore'] });
    game.player.yaw = Math.PI / 2;
    game.cam.targetYaw = Math.PI / 2 + Math.PI;
    game.snapCamera();
  }
}

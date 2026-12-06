import { SHORE_LANDING } from '../data/falenstine.js';
import { FISHING_CHARTER } from '../data/fishingCharter.js';
import { isWorldOnline } from '../net/worldPlay.js';
import { enterCave, leaveCave } from '../world/cave.js';

/** How long the crossing takes, in seconds. The hunter can skip it. */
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
  noreldin: {
    title: 'Sailing to the Pirate Shore',
    place: 'the Pirate Shore',
    sub: 'The royal galleon Tidecaller leaves Falenstine and crosses the sea back to Noreldin.',
    ask: 'Heading back to Noreldin? The Pirate Shore is a short sail from here, and the tide is with us.',
  },
};

export const routeOf = (dest) => ROUTES[dest] || null;

const SHIP_SVG = `<svg class="voy-ship" viewBox="0 0 220 150" aria-hidden="true" shape-rendering="crispEdges">
  <g class="voy-hull"><path d="M10 96h200l-18 30H34z" fill="#1f3a5f"/><path d="M14 100h192l-4 7H18z" fill="#e6b73c"/><path d="M34 126h158l-6 8H42z" fill="#13233a"/></g>
  <g class="voy-masts"><rect x="108" y="14" width="4" height="84" fill="#5a3b22"/><rect x="62" y="30" width="4" height="68" fill="#5a3b22"/><rect x="158" y="38" width="4" height="60" fill="#5a3b22"/></g>
  <g class="voy-sails"><path d="M112 20h46v44h-46z" fill="#f4efe4"/><path d="M112 66h46v26h-46z" fill="#ece4d2"/><path d="M66 34h38v38H66z" fill="#f4efe4"/><path d="M66 74h38v20H66z" fill="#ece4d2"/><path d="M162 42h34v34h-34z" fill="#f4efe4"/><path d="M122 36h26v14h-26z" fill="#e6b73c"/></g>
  <rect x="108" y="6" width="22" height="9" fill="#b02a2a"/>
</svg>`;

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
    <div class="voy-sea">
      <div class="voy-sun"></div>
      <div class="voy-cloud c1"></div><div class="voy-cloud c2"></div>
      ${SHIP_SVG}
      <div class="voy-waves w1"></div><div class="voy-waves w2"></div>
    </div>
    <div class="voy-card">
      <b class="voy-title"></b>
      <span class="voy-sub"></span>
      <div class="voy-bar" aria-hidden="true"><i></i></div>
      <span class="voy-count"></span>
      <button type="button" class="voy-skip cat-btn go">Arrive now</button>
    </div>`;
  (document.getElementById('app') || document.body).appendChild(el);
  return el;
}

/** Set sail: the card comes up, the hunter cannot move, and at the end they step ashore. */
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
  const el = overlay();
  el.querySelector('.voy-title').textContent = route.title;
  el.querySelector('.voy-sub').textContent = route.sub;
  const fill = el.querySelector('.voy-bar i');
  const count = el.querySelector('.voy-count');
  const skip = el.querySelector('.voy-skip');
  game.cancelBury?.();
  game.player.invuln = Math.max(game.player.invuln || 0, VOYAGE_SECONDS + 3);
  const end = Date.now() + VOYAGE_SECONDS * 1000;
  const voyage = { dest, timer: 0, done: false };
  game.voyage = voyage;
  el.classList.remove('hidden');
  el.classList.remove('fade-out');
  el.dataset.dest = dest;
  game.audio.portal?.();
  const finish = () => {
    if (voyage.done) return;
    voyage.done = true;
    clearInterval(voyage.timer);
    arrive(game, dest);
    game.voyage = null;
    el.classList.add('fade-out');
    setTimeout(() => {
      if (!game.voyage) el.classList.add('hidden');
    }, 700);
  };
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    fill.style.width = `${(1 - left / (VOYAGE_SECONDS * 1000)) * 100}%`;
    count.textContent = left > 0 ? `Arriving in ${Math.ceil(left / 1000)}` : 'Landfall';
    if (left <= 0) finish();
  };
  skip.hidden = dest.startsWith('fishing_');
  skip.onclick = finish;
  tick();
  voyage.timer = setInterval(tick, 100);
  return true;
}

/** Step ashore: onto Falenstine's east quay, or back onto the Pirate Shore pier. Both are in the open world. */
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
  } else {
    game.travelTo({ x: SHORE_LANDING.x, z: SHORE_LANDING.z, banner: ['Where the Jungle Meets the Sea', 'Pirate Shore'] });
    game.player.yaw = Math.PI / 2;
    game.cam.targetYaw = Math.PI / 2 + Math.PI;
    game.snapCamera();
  }
}

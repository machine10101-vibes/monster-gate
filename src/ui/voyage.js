import { SHORE_LANDING } from '../data/falenstine.js';

/** How long the crossing takes, in seconds. The hunter can skip it. */
export const VOYAGE_SECONDS = 10;

const ROUTES = {
  falenstine: {
    title: 'Sailing to Falenstine',
    place: 'Falenstine',
    sub: 'The royal galleon Tidecaller leaves the Pirate Shore and crosses the sea to Casindora.',
    ask: 'Ready to sail for Falenstine, hunter? The crossing is short and the king pays your passage.',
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
    { id: 'sail', label: `Sail to ${route.place}` },
    { id: 'stay', label: 'Not yet' },
  ], (id) => {
    game.hud.hideDialog();
    game.talkNpc = null;
    if (id === 'sail') startVoyage(game, npc.def.voyage);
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
export function startVoyage(game, dest) {
  const route = routeOf(dest);
  if (!route || game.voyage || !game.player || game.player.dead) return false;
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
  skip.onclick = finish;
  tick();
  voyage.timer = setInterval(tick, 100);
  return true;
}

/** Step ashore: onto Falenstine's east quay, or back onto the Pirate Shore pier. Both are in the open world. */
function arrive(game, dest) {
  const w = game.world;
  if (dest === 'falenstine') {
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

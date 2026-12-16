import * as THREE from 'three';
import { MOUNTS, MOUNT_ORDER, RIDING_LEVEL } from '../data/mounts.js';
import { animateHorse, buildHorseModel, disposeHorseModel, horseReady, layReins } from '../world/horseModels.js';
import { tokenLogoSrc } from './tokenLogos.js';

/**
 * The riding stable's panel: Garrow Halden's horses outside Gilantre's east gate. Each horse has its picture, the
 * level and gold it takes, its pace beside a hunter on foot, and a button to buy it or to make it the horse the
 * Mount key calls. A horse can also be paid for in crypto (a few dollars, in the same pay window as a character
 * slot): a second button under the gold one. The token warhorses (Dash, Solana, Klever, Cronos) are sold on the
 * alpha's terms and carry their token's logo in the corner of the picture.
 */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** A hunter's running pace on foot (Player.update), for the pace bars. */
const FOOT_PACE = 4.7;

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

/* ------------------------------ portraits ------------------------------ */

let stage = null;
const portraits = new Map();

/**
 * A three-quarter render of a horse in its tack, made once per kind and kept as an image. Both are framed alike,
 * so the alpha stands a size larger than the bay, as it does in the stable.
 */
export function horsePortrait(kind, w = 320, h = 230) {
  const key = `${kind}:${w}x${h}`;
  if (portraits.has(key)) return portraits.get(key);
  let url = '';
  let horse = null;
  try {
    if (!stage) {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1.25));
      const sun = new THREE.DirectionalLight(0xfff2dc, 2.5);
      sun.position.set(4, 6, 5);
      const rim = new THREE.DirectionalLight(0xb8d0ff, 0.9);
      rim.position.set(-5, 3, -4);
      scene.add(sun, rim);
      stage = { renderer, scene, camera: new THREE.PerspectiveCamera(24, w / h, 0.05, 60) };
    }
    const { renderer, scene, camera } = stage;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    horse = buildHorseModel(kind);
    animateHorse(horse, 2.2, 0, 0, { still: true });
    layReins(horse, null);
    horse.root.rotation.y = -0.95;
    scene.add(horse.root);
    camera.position.set(0.35, 1.75, 7.6);
    camera.lookAt(0.05, 1.08, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    url = renderer.domElement.toDataURL('image/png');
  } catch {
    url = '';
  }
  if (horse) {
    stage?.scene.remove(horse.root);
    disposeHorseModel(horse);
  }
  portraits.set(key, url);
  return url;
}

/**
 * Puts a horse's portrait in an image. A kind whose geometry is built already is drawn at once; sculpting a new
 * kind takes a second or so, so those wait their turn, one each time the browser is idle, and only while their
 * card is still on the page.
 */
const waiting = [];
let drawing = false;
const whenIdle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 80));
function portraitInto(img, kind, w = 320, h = 230) {
  if (portraits.has(`${kind}:${w}x${h}`) || horseReady(kind)) {
    const url = horsePortrait(kind, w, h);
    if (url) img.src = url;
    return;
  }
  waiting.push({ img, kind, w, h });
  if (!drawing) {
    drawing = true;
    whenIdle(nextPortrait);
  }
}
function nextPortrait() {
  let job = waiting.shift();
  while (job && !job.img.isConnected) job = waiting.shift();
  if (!job) {
    drawing = false;
    return;
  }
  const url = horsePortrait(job.kind, job.w, job.h);
  if (url) job.img.src = url;
  whenIdle(nextPortrait);
}

/** The chain whose logo a token warhorse wears, by the token it is named for. */
const TOKEN_CHAIN = { DASH: 'dash', SOL: 'sol', KLV: 'klv', CRO: 'cro' };

/* --------------------------------- panel --------------------------------- */

export function mountRidingStable(body, game, opts = {}) {
  const pr = game.progress;
  const paint = () => {
    body.innerHTML = '';
    const level = pr.hunterLevel || 1;
    const touch = !!game.input?.touch;
    const key = touch ? 'the horseshoe button' : `<kbd>${esc(game.mountKeyName?.() || 'Y')}</kbd>`;
    const press = touch ? 'tap' : 'press';
    body.appendChild(el('div', 'trn-intro rs-intro', `<b>${esc(opts.npcName || 'Garrow Halden')} · Stable Master</b>Hunters of level ${RIDING_LEVEL} and up can ride. Lead your horse out of the stable and ${press} ${key} to mount; ${press} it again to get down. Swing, roll, cast or raise a shield and you get down first.`));
    const grid = el('div', 'rs-horses');
    body.appendChild(grid);
    const mounts = pr.mounts;
    for (const id of MOUNT_ORDER) {
      const m = MOUNTS[id];
      const owned = pr.ownsMount(id);
      const active = owned && mounts.active === id;
      const card = el('div', `rs-horse rs-kind-${id}${active ? ' active' : owned ? ' owned' : ''}`);
      const pic = el('div', 'rs-pic');
      const img = document.createElement('img');
      img.alt = m.name;
      img.dataset.horse = id;
      portraitInto(img, id);
      pic.appendChild(img);
      if (id === 'alpha') pic.appendChild(el('span', 'rs-badge', 'Barded'));
      if (m.token) {
        const badge = el('span', 'rs-badge rs-token', `<img alt="" width="14" height="14"><span>${esc(m.token)}</span>`);
        badge.firstChild.src = tokenLogoSrc(TOKEN_CHAIN[m.token]);
        pic.appendChild(badge);
      }
      card.appendChild(pic);
      const pace = Math.min(1, m.speed / MOUNTS.alpha.speed);
      const foot = Math.min(1, FOOT_PACE / MOUNTS.alpha.speed);
      const times = (m.speed / FOOT_PACE).toFixed(1).replace(/\.0$/, '');
      const status = owned ? (active ? 'Yours · the Mount key calls this one' : 'Yours') : `Level ${m.level} · ${m.gold.toLocaleString('en-US')} gold or $${m.usd} in crypto`;
      card.appendChild(el('div', 'rs-text', `<b>${esc(m.name)}</b><span class="trn-meta">${esc(status)}</span><span class="trn-desc">${esc(m.blurb)}</span>`
        + `<span class="rs-bars"><span>Pace</span><span class="rs-track"><em style="width:${Math.round(pace * 100)}%"></em></span><small>${m.speed} m/s · ${times}× on foot</small>`
        + `<span>On foot</span><span class="rs-track foot"><em style="width:${Math.round(foot * 100)}%"></em></span><small>${FOOT_PACE} m/s</small></span>`));
      const btn = el('button', 'cat-btn go trn-learn rs-btn');
      btn.type = 'button';
      if (!owned) {
        const why = pr.buyMountBlock(id);
        btn.textContent = level < m.level ? `Level ${m.level}` : `Buy · ${m.gold.toLocaleString('en-US')}g`;
        btn.disabled = !!why;
        if (why) btn.title = why;
        btn.addEventListener('click', () => {
          if (game.buyMount(id)) paint();
        });
      } else {
        btn.textContent = active ? 'Chosen' : 'Ride this one';
        btn.disabled = active;
        btn.addEventListener('click', () => {
          if (game.setActiveMount(id)) paint();
        });
      }
      card.appendChild(btn);
      if (!owned) {
        const pay = el('button', 'cat-btn trn-learn rs-btn rs-crypto');
        pay.type = 'button';
        pay.textContent = level < m.level ? `Level ${m.level}` : `Pay $${m.usd} in crypto`;
        const why = pr.buyMountBlock(id, { crypto: true });
        pay.disabled = !!why || !!game.cryptoMountOpen;
        pay.title = why || `Pay $${m.usd} in KLV, CRO, SOL or DASH. The ${m.name} is yours on every hunter of this account.`;
        pay.addEventListener('click', () => {
          game.buyMountWithCrypto(id).then(() => paint());
        });
        card.appendChild(pay);
      }
      grid.appendChild(card);
    }
    body.appendChild(el('p', 'trn-note rs-foot', `Your purse: <span class="trn-gold">${Number(pr.gold || 0).toLocaleString('en-US')} gold</span> · Hunter level ${level}`));
  };
  paint();
  // A mount paid for in the pay window arrives after the panel was drawn: the game repaints it from here.
  game.repaintRidingStable = paint;
  return () => {
    if (game.repaintRidingStable === paint) game.repaintRidingStable = null;
    body.innerHTML = '';
  };
}

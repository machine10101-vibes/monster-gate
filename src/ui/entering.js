/** The Gate stays at least this long, so that its light has risen once, and then fades. */
export const GATE_MS = 1200;
const FADE_MS = 260;
const site = (file) => `${(import.meta.env && import.meta.env.BASE_URL) || '/'}site/${file}`;
const ART = ['gate-loading.webp', 'gate-rift-1.webp', 'gate-rift-2.webp', 'gate-shade.png', 'gate-opening.png'];
let ready = null;
let up = 0;
let after = [];

/** Fetches the Gate's pictures ahead, so that it stands there whole the moment a hunter walks in. */
export function readyGate() {
  ready ||= ART.map((file) => {
    const img = new Image();
    img.src = site(file);
    img.decode?.().catch(() => {});
    return img;
  });
}

/** True while the Gate hides the game: nobody walks or strikes blind. */
export const gateUp = () => up > 0;

/** Says or shows something once the hunter can see it: now, or when the Gate has opened. */
export function onceInside(then) {
  if (up) after.push(then);
  else then();
}

/**
 * The landing page's Gate (index.html .hero-loadgate, src/site/site.css) while a hunter goes into an instance: the same
 * pictures, light, whirlpool and bar, at a quicker pace. Everything that moves is moved by the compositor, so it goes on
 * while the instance is made. Returns what takes it away; `made` moves the bar on.
 */
export function showEntering(name) {
  if (typeof document === 'undefined') return Object.assign(() => {}, { made() {} });
  readyGate();
  const page = document.createElement('div');
  page.id = 'gate-load';
  page.setAttribute('role', 'status');
  page.innerHTML = '<div class="gl-art" aria-hidden="true"><i class="gl-light"></i><img class="gl-stone" alt="" /><i class="gl-shade"></i>'
    + '<div class="gl-rift"><img class="gl-swirl" alt="" /><img class="gl-swirl back" alt="" /></div></div>'
    + '<div class="gl-meter"><b>Opening the Gate</b><i><u></u></i><small></small></div>';
  page.querySelectorAll('img').forEach((img, i) => { img.src = site(ART[i]); });
  page.querySelector('small').textContent = name;
  const bar = page.querySelector('u');
  bar.style.width = '30%';
  document.body.append(page);
  const since = performance.now();
  let gone = false;
  up += 1;
  const open = () => {
    if (gone) return;
    gone = true;
    bar.style.width = '100%';
    setTimeout(() => {
      up -= 1;
      page.classList.add('open');
      setTimeout(() => page.remove(), FADE_MS);
      if (up) return;
      const then = after;
      after = [];
      for (const run of then) run();
    }, Math.max(0, GATE_MS - (performance.now() - since)));
  };
  open.made = () => { bar.style.width = '75%'; };
  return open;
}

/** Runs `then` once the page has been painted as it is now. A tab out of sight paints nothing, so it waits 250 ms at most. */
export function afterPaint(then) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    then();
  };
  if (typeof requestAnimationFrame !== 'function') {
    then();
    return;
  }
  const timer = setTimeout(go, 250);
  requestAnimationFrame(() => requestAnimationFrame(go));
}

/**
 * The same page while a continent is made, with how far it has come. `set` takes 0 to 1; `fail` says it could not be made
 * and offers to load the page again.
 */
export function showCrossing(name) {
  const page = document.createElement('div');
  page.id = 'entering';
  page.className = 'crossing';
  page.setAttribute('role', 'status');
  const sub = document.createElement('span');
  sub.textContent = 'Travelling to';
  const main = document.createElement('b');
  main.textContent = name;
  const bar = document.createElement('i');
  const fill = document.createElement('u');
  bar.append(fill);
  page.append(sub, main, bar);
  document.body.append(page);
  return {
    set(p) {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
    },
    fail() {
      sub.textContent = 'This land could not be loaded:';
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'cat-btn';
      again.textContent = 'Reload the game';
      again.onclick = () => location.reload();
      bar.replaceWith(again);
    },
    remove: () => page.remove(),
  };
}

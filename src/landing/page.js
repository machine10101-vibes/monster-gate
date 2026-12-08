import { LANDING } from './content.js';
import { enterGame } from '../prelaunch.js';
import { mountCountdown } from './countdown.js';
import { submitWaitlistEmail } from './waitlist.js';
import { pickHeroQuality } from './quality.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function button(cls, text, onClick) {
  const b = el('button', cls, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

function play() {
  return enterGame('play');
}

function extendPass() {
  return enterGame('extend');
}

function section(copy, extraClass = '') {
  const wrap = el('section', `mg-sec ${extraClass}`.trim());
  wrap.id = copy.id;
  const inner = el('div', 'mg-wrap');
  inner.append(
    el('p', 'mg-kicker', copy.kicker),
    el('h2', 'mg-h2', copy.title),
  );
  if (copy.lede) inner.append(el('p', 'mg-lede', copy.lede));
  wrap.append(inner);
  return { wrap, inner };
}

function cards(list) {
  const grid = el('div', 'mg-cards');
  for (const item of list || []) {
    const card = el('article', 'mg-card');
    card.append(el('h3', 'mg-h3', item.title), el('p', item.body));
    grid.append(card);
  }
  return grid;
}

function mountLightbox(root, items) {
  const box = el('div', 'mg-lightbox');
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Screenshot');
  const img = el('img', 'mg-lightbox-img');
  img.alt = '';
  const close = button('mg-lightbox-close', 'Close', () => hide());
  close.setAttribute('aria-label', 'Close screenshot');
  box.append(img, close);
  root.append(box);

  const hide = () => {
    box.hidden = true;
    img.removeAttribute('src');
  };
  const show = (item) => {
    img.src = item.src;
    img.alt = item.alt || '';
    box.hidden = false;
    close.focus();
  };
  box.addEventListener('click', (event) => {
    if (event.target === box) hide();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !box.hidden) hide();
  });
  return { show, hide };
}

export function mountLanding(host, copy = LANDING) {
  document.documentElement.classList.add('mg-prelaunch');
  document.body.classList.add('mg-prelaunch');

  const root = el('div', 'mg-landing');
  root.id = 'mg-landing';

  const skip = el('a', 'mg-skip', copy.skip);
  skip.href = `#${copy.world.id}`;
  root.append(skip);

  const nav = el('header', 'mg-nav');
  nav.setAttribute('role', 'banner');
  const brand = el('a', 'mg-brand', copy.nav.brand);
  brand.href = '#top';
  const links = el('nav', 'mg-nav-links');
  links.setAttribute('aria-label', 'Landing');
  for (const link of copy.nav.links) {
    const a = el('a', '', link.label);
    a.href = link.href;
    links.append(a);
  }
  const navPlay = button('mg-btn mg-btn-gold', copy.nav.play, play);
  const navExtend = button('mg-btn mg-btn-ghost', copy.nav.extend, extendPass);
  nav.append(brand, links, navPlay, navExtend);
  root.append(nav);

  const hero = el('section', 'mg-hero');
  hero.id = 'top';
  const canvas = document.createElement('canvas');
  canvas.className = 'mg-hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const poster = el('img', 'mg-hero-poster');
  poster.src = './brand/loading-poster.jpg';
  poster.alt = copy.reduced.posterAlt;
  poster.width = 1600;
  poster.height = 900;
  poster.decoding = 'async';
  poster.fetchPriority = 'high';
  const heroCopy = el('div', 'mg-hero-copy');
  heroCopy.append(
    el('p', 'mg-kicker', copy.hero.kicker),
    el('h1', 'mg-hero-title', copy.hero.title),
    el('p', 'mg-lede', copy.hero.lede),
  );
  const heroActions = el('div', 'mg-hero-actions');
  const playBtn = button('mg-btn mg-btn-glow', copy.hero.play, play);
  playBtn.setAttribute('data-cta', 'play');
  const extendBtn = button('mg-btn mg-btn-ghost', copy.hero.extend, extendPass);
  extendBtn.setAttribute('data-cta', 'extend');
  heroActions.append(playBtn, extendBtn);
  heroCopy.append(heroActions, el('p', 'mg-hint', copy.hero.hint));
  const count = el('div', 'mg-count');
  count.setAttribute('aria-label', copy.countdown.live);
  heroCopy.append(el('p', 'mg-kicker', copy.countdown.kicker), count);
  hero.append(canvas, poster, el('div', 'mg-hero-veil'), heroCopy);
  root.append(hero);

  const world = section(copy.world);
  world.inner.append(cards(copy.world.cards));
  root.append(world.wrap);

  const monsters = section(copy.monsters);
  root.append(monsters.wrap);

  const combat = section(copy.combat);
  combat.inner.append(cards(copy.combat.cards));
  root.append(combat.wrap);

  const craft = section(copy.craft);
  root.append(craft.wrap);

  const multi = section(copy.multiplayer);
  root.append(multi.wrap);

  const trailer = section(copy.trailer, 'mg-trailer');
  const slot = el('div', 'mg-trailer-slot');
  slot.setAttribute('role', 'region');
  slot.setAttribute('aria-label', copy.trailer.title);
  const tPoster = el('img', 'mg-trailer-poster');
  tPoster.src = './brand/og-image.jpg';
  tPoster.alt = '';
  slot.append(tPoster, el('p', 'mg-trailer-pending', copy.trailer.pending));
  trailer.inner.append(slot);
  root.append(trailer.wrap);

  const gallery = section(copy.gallery);
  const grid = el('div', 'mg-gallery');
  const lightbox = mountLightbox(root, copy.gallery.items);
  for (const item of copy.gallery.items) {
    const fig = el('figure', 'mg-shot');
    const img = el('img');
    img.src = item.src;
    img.alt = item.alt || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    const open = button('mg-shot-open', 'View', () => lightbox.show(item));
    open.setAttribute('aria-label', `View ${item.alt || 'screenshot'}`);
    fig.append(img, open);
    grid.append(fig);
  }
  gallery.inner.append(grid, el('p', 'mg-hint', copy.gallery.caption));
  root.append(gallery.wrap);

  const wait = section(copy.waitlist);
  const form = el('form', 'mg-wait');
  form.setAttribute('novalidate', '');
  const label = el('label', 'mg-wait-label', copy.waitlist.label);
  const input = el('input', 'mg-wait-input');
  input.type = 'email';
  input.name = 'email';
  input.required = true;
  input.autocomplete = 'email';
  input.placeholder = copy.waitlist.placeholder;
  input.setAttribute('aria-describedby', 'mg-wait-note');
  label.append(input);
  const submit = button('mg-btn mg-btn-gold', copy.waitlist.submit);
  submit.type = 'submit';
  const note = el('p', 'mg-wait-note');
  note.id = 'mg-wait-note';
  note.setAttribute('role', 'status');
  form.append(label, submit, note);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    const result = await submitWaitlistEmail(input.value);
    note.textContent = result.ok ? copy.waitlist.success : copy.waitlist.invalid;
    note.classList.toggle('is-ok', result.ok);
    submit.disabled = false;
    if (result.ok) form.reset();
  });
  wait.inner.append(el('p', 'mg-lede', copy.waitlist.lede), form);
  root.append(wait.wrap);

  const cta = section(copy.cta, 'mg-cta');
  const ctaRow = el('div', 'mg-hero-actions');
  ctaRow.append(
    button('mg-btn mg-btn-glow', copy.cta.play, play),
    button('mg-btn mg-btn-ghost', copy.cta.extend, extendPass),
  );
  cta.inner.append(ctaRow);
  root.append(cta.wrap);

  const foot = el('footer', 'mg-foot');
  foot.append(el('p', copy.footer.note), el('p', copy.footer.legal));
  root.append(foot);

  host.prepend(root);
  const stopCount = mountCountdown(count, { copy: copy.countdown });

  const quality = pickHeroQuality({
    innerWidth: window.innerWidth,
    cores: navigator.hardwareConcurrency || 8,
    saveData: !!navigator.connection?.saveData,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    coarse: matchMedia('(pointer: coarse)').matches,
  });
  root.dataset.quality = quality.mode;
  if (quality.mode !== 'static') {
    const start = () => {
      import('./hero.js').then(({ mountHero }) => {
        mountHero(canvas, { quality }).then((scene) => {
          if (scene?.quality?.mode && scene.quality.mode !== 'static') {
            root.classList.add('is-live');
          }
        }).catch(() => {});
      }).catch(() => {});
    };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 900 });
    else setTimeout(start, 120);
  }

  return {
    root,
    stop() {
      stopCount();
      root.remove();
    },
  };
}

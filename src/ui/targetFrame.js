import { paintHunterPortrait, paintMonsterPortrait } from './hunterPortrait.js';

/**
 * The target frame: the portrait and health bar of whatever the hunter has clicked, just to the right of the
 * hunter's own frame. Monsters show their level and health, hunters their health, townspeople their title.
 */
export function mountTargetFrame(game) {
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('target-frame')) return () => {};
  const frame = document.createElement('section');
  frame.id = 'target-frame';
  frame.hidden = true;
  frame.setAttribute('aria-label', 'Target');
  frame.innerHTML = `
    <div class="hunter-portrait" id="target-portrait" aria-hidden="true"><span></span></div>
    <div class="hunter-vitals">
      <div class="hunter-caption"><b id="target-name"></b><span id="target-sub"></span></div>
      <div class="hunter-meter health" role="meter" aria-label="Target health"><i></i><span>Health</span><b></b></div>
    </div>`;
  hud.appendChild(frame);
  const portrait = frame.querySelector('#target-portrait');
  const nameEl = frame.querySelector('#target-name');
  const subEl = frame.querySelector('#target-sub');
  const meter = frame.querySelector('.hunter-meter');
  const meterText = meter.querySelector('b');
  const meterLabel = meter.querySelector('span');
  let shown = null;
  let layoutAt = 0;

  /** Sits right beside the hunter's own frame, whatever size the screen made it: same top, same portrait size. */
  const layout = (force = false) => {
    const now = performance.now();
    if (!force && now - layoutAt < 250) return;
    layoutAt = now;
    const hf = document.getElementById('hunter-frame');
    if (!hf) return;
    const r = hf.getBoundingClientRect();
    if (!r.width) return;
    const portraitSize = document.getElementById('hunter-portrait')?.getBoundingClientRect().width || 78;
    const left = Math.round(r.right + 8);
    // Stop short of anything on the right in the same band (the minimap, the clock and buttons).
    let edge = window.innerWidth;
    const band = [r.top, r.top + Math.max(r.height, 56)];
    for (const node of document.querySelectorAll('#hud-corner-right, #top-right, #minimap-wrap')) {
      const q = node.getBoundingClientRect();
      if (!q.width || q.left <= left || q.bottom <= band[0] || q.top >= band[1]) continue;
      edge = Math.min(edge, q.left);
    }
    const room = edge - left - 8;
    const hud = document.getElementById('hud');
    if (room < 150) {
      // A narrow phone has no room beside the hunter frame: sit directly under it, in the same stack.
      if (!frame.classList.contains('below')) {
        frame.classList.add('below');
        frame.removeAttribute('style');
        hf.after(frame);
      }
      frame.style.setProperty('--portrait-size', `${Math.round(Math.min(portraitSize, 56))}px`);
      return;
    }
    if (frame.classList.contains('below')) {
      frame.classList.remove('below');
      hud?.appendChild(frame);
    }
    frame.style.setProperty('--portrait-size', `${Math.round(portraitSize)}px`);
    frame.style.left = `${left}px`;
    frame.style.top = `${Math.round(r.top)}px`;
    frame.style.width = `${Math.max(150, Math.min(Math.round(r.width * 0.92), room))}px`;
    frame.style.minWidth = '0';
  };
  const onResize = () => layout(true);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  const paintIdentity = (t) => {
    shown = t;
    frame.dataset.kind = t.kind;
    portrait.removeAttribute('data-portrait');
    portrait.hidden = false;
    if (t.kind === 'monster') {
      nameEl.textContent = t.ref.name;
      subEl.textContent = `Lv ${t.ref.level ?? 1}`;
      paintMonsterPortrait(portrait, t.ref.type);
    } else if (t.kind === 'hunter') {
      nameEl.textContent = t.ref.name;
      subEl.textContent = 'Hunter ▾';
      paintHunterPortrait(portrait, t.ref.name || 'Hunter', t.ref.look, t.ref.portraitArmor);
    } else {
      nameEl.textContent = t.ref.name;
      subEl.textContent = t.ref.def?.title || 'Villager';
      // Villagers wear the realistic body without a hunter's straps, in their trade's outfit (as ambient.js builds them).
      paintHunterPortrait(portrait, t.ref.name || 'Villager', t.ref.def?.look ? { ...t.ref.def.look, hero: false } : null, null, t.ref.def?.trainerClass || 'folk');
    }
  };

  const paintMeter = (t) => {
    let ratio = 1;
    let text = '';
    if (t.kind === 'npc') {
      meterLabel.textContent = 'Friendly';
    } else {
      const hp = Math.max(0, Number(t.ref.hp) || 0);
      const max = Math.max(1, Number(t.ref.maxHp) || hp || 1);
      ratio = Math.max(0, Math.min(1, hp / max));
      text = `${Math.ceil(hp)} / ${Math.ceil(max)}`;
      meterLabel.textContent = 'Health';
    }
    const key = `${ratio.toFixed(3)}|${text}`;
    if (meter.dataset.value === key) return;
    meter.dataset.value = key;
    meter.style.setProperty('--meter-fill', `${ratio * 100}%`);
    meterText.textContent = text;
    meter.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  };

  const paint = () => {
    const t = game.targeting?.current;
    if (!t) {
      if (!frame.hidden) frame.hidden = true;
      shown = null;
      return;
    }
    if (frame.hidden) {
      frame.hidden = false;
      layout(true);
    } else layout();
    if (!shown || shown.ref !== t.ref) paintIdentity(t);
    paintMeter(t);
  };

  frame.addEventListener('pointerdown', (e) => e.stopPropagation());
  // A targeted hunter's frame opens their menu: a phone has no right click.
  frame.addEventListener('click', (e) => {
    const t = game.targeting?.current;
    if (t?.kind === 'hunter') game.social?.openHunterMenu?.({ id: t.ref.id, name: t.ref.name }, e);
  });
  return {
    paint,
    dispose: () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      frame.remove();
    },
  };
}

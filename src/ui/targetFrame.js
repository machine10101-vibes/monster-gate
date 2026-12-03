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
      subEl.textContent = 'Hunter';
      paintHunterPortrait(portrait, t.ref.name || 'Hunter', t.ref.look, t.ref.portraitArmor);
    } else {
      nameEl.textContent = t.ref.name;
      subEl.textContent = t.ref.def?.title || 'Villager';
      paintHunterPortrait(portrait, t.ref.name || 'Villager', t.ref.def?.look, null);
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
    if (frame.hidden) frame.hidden = false;
    if (!shown || shown.ref !== t.ref) paintIdentity(t);
    paintMeter(t);
  };

  frame.addEventListener('pointerdown', (e) => e.stopPropagation());
  return { paint, dispose: () => frame.remove() };
}

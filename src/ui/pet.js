import { PETS, PET_ORDER } from '../data/pets.js';
import { petMode, petStatus } from '../systems/skillcast.js';
import { characterTabs } from './charTabs.js';
import { petPortrait } from './trainer.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const STATS = [
  ['Bite', (p) => p.bite],
  ['Speed', (p) => p.speed],
  ['Toughness', (p) => p.tough],
  ['Bite rate', (p) => 1 / p.biteGap],
];

/** The ranger's Pet tab on the character screen: the active companion, its stance and the tamed roster. */
export function mountPet(body, game) {
  let alive = true;
  let shown = '';
  const pr = game.progress;
  const portraits = new Map();
  const portraitOf = (id) => {
    if (!portraits.has(id)) {
      let url = '';
      try {
        url = petPortrait(id, 200) || '';
      } catch {
        /* the portrait renderer is unavailable: the card still reads */
      }
      portraits.set(id, url);
    }
    return portraits.get(id);
  };

  const paint = (force = false) => {
    if (!alive) return;
    const out = petStatus(game);
    const mode = out?.mode || petMode(game);
    const key = JSON.stringify([pr.pets, mode, !!out, out ? Math.ceil(out.skillCd) : 0, out ? Math.ceil(out.life) : 0]);
    if (!force && key === shown) return;
    shown = key;
    body.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'petp';

    if (pr.classId !== 'ranger') {
      const p = document.createElement('p');
      p.className = 'petp-note';
      p.textContent = 'Only Rangers keep pets.';
      root.append(p, characterTabs(game, 'pet'));
      body.appendChild(root);
      return;
    }

    const pet = PETS[pr.pets.active] || PETS.wolf;
    const main = document.createElement('div');
    main.className = 'petp-main';
    const img = document.createElement('img');
    img.className = 'petp-img';
    img.alt = pet.name;
    const url = portraitOf(pet.id);
    if (url) img.src = url;
    const info = document.createElement('div');
    info.className = 'petp-info';
    const status = out ? `Out with you · ${Math.ceil(out.life)}s left` : 'Resting · use Call Pet to bring it out';
    const bars = STATS.map(([k, f]) => `<i class="trn-stat"><span>${k}</span><em style="width:${Math.round(Math.min(1, f(pet) / 1.6) * 100)}%"></em></i>`).join('');
    info.innerHTML = `<b class="petp-name">${esc(pet.name)}</b><span class="petp-status${out ? ' out' : ''}">${esc(status)}</span><span class="petp-desc">${esc(pet.blurb || '')}</span>${bars}`;

    const skill = document.createElement('div');
    skill.className = 'petp-skill';
    const cd = out ? Math.ceil(out.skillCd) : 0;
    skill.innerHTML = `<span>Special</span><b>${esc(pet.pounce?.name || 'Pounce')}</b><small>${out ? (cd > 0 ? `Ready in ${cd}s` : 'Ready') : 'Needs your pet out'}</small>`;
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'cat-btn go';
    use.textContent = 'Use';
    use.disabled = !out || cd > 0;
    use.onclick = () => {
      game.petCommand?.('skill');
      paint(true);
    };
    skill.appendChild(use);

    const stance = document.createElement('div');
    stance.className = 'petp-stance';
    stance.innerHTML = '<span>Stance</span>';
    for (const [id, label, tip] of [
      ['aggressive', 'Aggressive', 'Attacks hostile monsters near you.'],
      ['defensive', 'Defensive', 'Attacks only what strikes you.'],
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.stance = id;
      b.className = 'cg-tab petp-mode' + (mode === id ? ' on' : '');
      b.textContent = label;
      b.title = tip;
      b.setAttribute('aria-pressed', mode === id ? 'true' : 'false');
      b.onclick = () => {
        if (game.petCommand?.(id)) paint(true);
      };
      stance.appendChild(b);
    }
    info.append(skill, stance);
    main.append(img, info);
    root.appendChild(main);

    const rosterHead = document.createElement('div');
    rosterHead.className = 'petp-roster-head';
    rosterHead.textContent = `Tamed pets ${pr.pets.owned.length}/${PET_ORDER.length}`;
    root.appendChild(rosterHead);
    const roster = document.createElement('div');
    roster.className = 'petp-roster';
    for (const id of PET_ORDER) {
      const p = PETS[id];
      const owned = pr.pets.owned.includes(id);
      const active = pr.pets.active === id;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.pet = id;
      b.className = 'petp-slot' + (active ? ' active' : owned ? ' owned' : ' locked');
      b.disabled = !owned || active;
      b.title = owned ? (active ? `${p.name} is your active pet` : `Make ${p.name} your active pet`) : `Tame at the Gilantre stable · level ${p.level}, ${p.gold} gold`;
      b.innerHTML = `<b>${esc(p.name)}</b><small>${owned ? (active ? 'Active' : 'Make active') : `Level ${p.level} · ${p.gold}g`}</small>`;
      b.onclick = () => {
        if (game.setActivePet?.(id)) paint(true);
      };
      roster.appendChild(b);
    }
    root.appendChild(roster);
    const note = document.createElement('p');
    note.className = 'petp-note';
    note.textContent = 'Tame new pets from the stable master at the Gilantre ranger trainer.';
    root.appendChild(note);

    root.appendChild(characterTabs(game, 'pet'));
    body.appendChild(root);
  };
  paint(true);
  const timer = setInterval(() => paint(), 500);
  return () => {
    alive = false;
    clearInterval(timer);
    body.innerHTML = '';
  };
}

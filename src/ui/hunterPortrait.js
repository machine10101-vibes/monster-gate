import { renderThumbNow } from './catalog.js';

/** kit: the class outfit worn on the realistic body (a remote hunter's look carries it as `cls`). */
export function paintHunterPortrait(element, name, look, armor, kit = look?.cls) {
  const key = JSON.stringify([name, look, armor?.helm, armor?.chest, kit]);
  if (element.dataset.portrait === key) return;
  element.dataset.portrait = key;
  const initials = document.createElement('span');
  initials.textContent = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  element.replaceChildren(initials);
  if (!look) return;
  try {
    const portrait = renderThumbNow({ kind: 'portrait', id: JSON.stringify([look, armor?.helm, armor?.chest, kit]), look, armor, kit }, 96);
    element.replaceChildren(portrait);
  } catch {
    // Keep initials when the catalog's offscreen renderer is unavailable.
  }
}

export function paintMonsterPortrait(element, type) {
  if (element.dataset.portrait === type) return;
  element.dataset.portrait = type;
  try {
    element.replaceChildren(renderThumbNow({ kind: 'monsterPortrait', id: type }, 64));
  } catch {
    element.hidden = true;
  }
}

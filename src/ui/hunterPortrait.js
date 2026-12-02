import { renderThumbNow } from './catalog.js';

export function paintHunterPortrait(element, name, look, armor) {
  const key = JSON.stringify([name, look, armor?.helm]);
  if (element.dataset.portrait === key) return;
  element.dataset.portrait = key;
  const initials = document.createElement('span');
  initials.textContent = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  element.replaceChildren(initials);
  if (!look) return;
  try {
    const portrait = renderThumbNow({ kind: 'portrait', id: JSON.stringify([look, armor?.helm]), look, armor }, 96);
    element.replaceChildren(portrait);
  } catch {
    // Keep initials when the catalog's offscreen renderer is unavailable.
  }
}

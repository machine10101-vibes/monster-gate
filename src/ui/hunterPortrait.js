import { renderThumbNow, sharp } from './catalog.js';
import { FACES } from './monsterFaces.data.js';

/** How each portrait on the page was painted, to paint it again (repaintPortraits). */
const painted = new WeakMap();

/** kit: the class outfit worn on the realistic body (a remote hunter's look carries it as `cls`). */
export function paintHunterPortrait(element, name, look, armor, kit = look?.cls) {
  const key = JSON.stringify([name, look, armor?.helm, armor?.chest, kit]);
  if (element.dataset.portrait === key) return;
  element.dataset.portrait = key;
  painted.set(element, () => paintHunterPortrait(element, name, look, armor, kit));
  const initials = document.createElement('span');
  initials.textContent = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  element.replaceChildren(initials);
  if (!look) return;
  try {
    const portrait = renderThumbNow({ kind: 'portrait', id: JSON.stringify([look, armor?.helm, armor?.chest, kit]), look, armor, kit }, sharp(96));
    element.replaceChildren(portrait);
  } catch {
    // Keep initials when the catalog's offscreen renderer is unavailable.
  }
}

/** Where the ready-made picture of a monster is, or null. The print in it changes with the model, so nobody keeps an old one. */
export const faceUrl = (type) => (Object.prototype.hasOwnProperty.call(FACES, type) ? `${(import.meta.env && import.meta.env.BASE_URL) || '/'}faces/${type}.webp?v=${FACES[type]}` : null);

export function paintMonsterPortrait(element, type) {
  if (element.dataset.portrait === type) return;
  element.dataset.portrait = type;
  painted.set(element, () => paintMonsterPortrait(element, type));
  const url = faceUrl(type);
  if (!url) { drawMonsterPortrait(element, type); return; }
  // Building the model for its face alone takes up to a second, and the Group Finder shows them by the dozen.
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  // No picture to be had: draw it here, if it is still wanted.
  img.onerror = () => { if (img.parentNode === element) drawMonsterPortrait(element, type); };
  img.src = url;
  element.replaceChildren(img);
}

function drawMonsterPortrait(element, type) {
  try {
    element.replaceChildren(renderThumbNow({ kind: 'monsterPortrait', id: type }, sharp(64)));
  } catch {
    element.hidden = true;
  }
}

/**
 * Paint every portrait on the page again, as it was. The browser wipes them when it loses its graphics for a
 * moment (engine/graphicsLoss.js), and each is painted only when the face it shows changes. Gives how many.
 */
export function repaintPortraits(root = typeof document !== 'undefined' ? document : null) {
  let n = 0;
  for (const element of root?.querySelectorAll?.('[data-portrait]') || []) {
    const again = painted.get(element);
    if (!again) continue;
    delete element.dataset.portrait;
    again();
    n++;
  }
  return n;
}

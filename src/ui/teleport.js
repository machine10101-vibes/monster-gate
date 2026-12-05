import { PORTALS, TOWN_RETURN, arrivalOf } from '../data/portals.js';

/**
 * The Teleportation Tome. A hunter can only use it to go home to Oakhollow; moderators can also
 * open every teleport portal from it.
 */
export function mountTeleport(body, game) {
  const root = document.createElement('div');
  root.className = 'tome';
  const note = document.createElement('p');
  note.className = 'tome-note';
  const moderator = game.staffRole === 'moderator';
  note.textContent = moderator ? 'Moderator access: all teleport gates are unlocked. Choose a destination to travel immediately.' : 'The tome carries you home. Choose Oakhollow to teleport there immediately.';
  root.appendChild(note);

  const list = document.createElement('div');
  list.className = 'tome-list';
  const destinations = [
    TOWN_RETURN,
    ...(moderator ? PORTALS : []).map((p) => {
      const at = arrivalOf(p);
      return { ...p, x: at.x, z: at.z };
    }),
  ];
  let traveling = false;
  for (const dest of destinations) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tome-go';
    const name = document.createElement('b');
    name.textContent = dest.name;
    const place = document.createElement('small');
    place.textContent = dest.place;
    b.append(name, place);
    b.onclick = () => {
      if (traveling) return;
      // Checked again on the click, in case the window outlived a moderator signing out.
      if (dest.id !== TOWN_RETURN.id && game.staffRole !== 'moderator') return;
      traveling = true;
      game.travelTo(dest);
    };
    list.appendChild(b);
  }
  root.appendChild(list);
  body.appendChild(root);
  return () => {};
}

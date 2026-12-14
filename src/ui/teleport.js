import { allPortals, arrivalOf } from '../data/portals.js';

/**
 * The Teleportation Tome, carried in the bag. It carries a hunter to one town only: the one it is bound to
 * (Oakhollow at first). Talking to another town's guild master binds it there instead (TOME_TOWNS).
 * Moderators can also travel to every teleport portal from it. The portals in the world are a
 * separate thing: see mountPortalList below.
 */
export function mountTeleport(body, game) {
  const root = document.createElement('div');
  root.className = 'tome';
  const note = document.createElement('p');
  note.className = 'tome-note';
  const moderator = game.staffRole === 'moderator';
  const town = game.progress.tomeTown();
  note.textContent = moderator
    ? 'Moderator access: all teleport gates are unlocked. Choose a destination to travel immediately.'
    : `Your tome is bound to ${town.name}. A town's guild master can bind it to their town instead.`;
  root.appendChild(note);

  const list = document.createElement('div');
  list.className = 'tome-list';
  const destinations = [
    town,
    ...(moderator ? allPortals() : []).map((p) => {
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
      const bound = game.progress.tomeTown();
      if (dest.id !== bound.id && game.staffRole !== 'moderator') return;
      traveling = true;
      game.travelTo(dest);
    };
    list.appendChild(b);
  }
  root.appendChild(list);
  body.appendChild(root);
  return () => {};
}

/**
 * The list shown at a teleportation portal: every portal this hunter has attuned. Choosing one asks
 * first; Yes travels there, No goes back to the list without travelling.
 */
export function mountPortalList(body, game, hereId = null) {
  const root = document.createElement('div');
  root.className = 'tome portal-list';
  body.appendChild(root);
  let traveling = false;
  // On touch, the tap that opened this list (the use button fires on release) is followed by a click
  // that lands on whatever button now sits under the finger, usually the portal picked last time.
  // A pointer click counts only once a press has started inside this list; keyboard clicks (detail 0) always count.
  let pressed = false;
  root.addEventListener?.('pointerdown', () => {
    pressed = true;
  });
  const real = (e) => !e || e.detail === 0 || pressed;

  const attuned = () => {
    const known = new Set(game.progress.knownPortals());
    return allPortals().filter((p) => known.has(p.id));
  };

  const showList = () => {
    root.replaceChildren();
    const portals = attuned();
    const others = portals.filter((p) => p.id !== hereId);
    const note = document.createElement('p');
    note.className = 'tome-note';
    note.textContent = others.length
      ? 'Choose an attuned portal to travel to.'
      : 'No other portal is attuned yet. Walk up to a light-blue portal and attune it to travel there from here.';
    root.appendChild(note);
    const list = document.createElement('div');
    list.className = 'tome-list';
    for (const portal of portals) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tome-go';
      const name = document.createElement('b');
      name.textContent = portal.name;
      const place = document.createElement('small');
      place.textContent = portal.id === hereId ? 'You are here' : portal.place;
      b.append(name, place);
      if (portal.id === hereId) {
        b.disabled = true;
        b.classList.add('here');
      } else {
        b.onclick = (e) => {
          if (real(e)) askTravel(portal);
        };
      }
      list.appendChild(b);
    }
    root.appendChild(list);
    const left = allPortals().length - portals.length;
    if (left) {
      const more = document.createElement('p');
      more.className = 'tome-more';
      more.textContent = left === 1 ? 'One portal is not attuned yet.' : `${left} portals are not attuned yet.`;
      root.appendChild(more);
    }
  };

  const askTravel = (portal) => {
    if (traveling) return;
    root.replaceChildren();
    const ask = document.createElement('div');
    ask.className = 'portal-confirm';
    ask.setAttribute('role', 'alertdialog');
    const q = document.createElement('p');
    q.className = 'tome-note';
    q.textContent = `Are you sure you want to teleport to ${portal.name}?`;
    const place = document.createElement('p');
    place.className = 'tome-more';
    place.textContent = portal.place;
    const row = document.createElement('div');
    row.className = 'portal-confirm-row';
    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'tome-go portal-yes';
    yes.textContent = 'Yes';
    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'tome-go portal-no';
    no.textContent = 'No';
    yes.onclick = (e) => {
      if (traveling || !real(e)) return;
      // Only to a portal this hunter has really attuned.
      if (!game.progress.knownPortals().includes(portal.id)) return showList();
      traveling = true;
      const at = arrivalOf(portal);
      game.travelTo({ ...portal, x: at.x, z: at.z });
    };
    no.onclick = (e) => {
      if (!traveling && real(e)) showList();
    };
    row.append(yes, no);
    ask.append(q, place, row);
    root.appendChild(ask);
    yes.focus?.();
  };

  showList();
  return () => {};
}

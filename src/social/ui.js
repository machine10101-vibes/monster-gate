import { lookFrom } from '../entities/remote.js';
import { paintHunterPortrait } from '../ui/hunterPortrait.js';
import { decorateFrame } from '../ui/theme.js';
import { mountFinder } from '../ui/groupFinder.js';
import { teamUnavailable } from '../ui/coliseumBits.js';
import { RAID_MAX, RAID_SIZE } from '../data/raids.js';
import { MAX_PARTY, PRESENCE, errorMessage, cleanHunterName, socialOfflinePrompt } from './constants.js';

const CORNERS = ['nw', 'ne', 'sw', 'se'];

/** The id World 1 knows a hunter by. The figure drawn for them, and the plate over it, carry it behind `wv:`. */
export const worldId = (id) => String(id || '').replace(/^wv:/, '');

function el(tag, className, html) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (html != null) n.innerHTML = html;
  return n;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function toast(game, msg, ms) {
  game?.hud?.toast?.(msg, ms ?? 2200);
}

async function report(game, res) {
  if (!res) return res;
  if (res.ok) return res;
  toast(game, res.message || errorMessage(res.code), 2400);
  return res;
}

/** Friends panel inside the existing HUD panel chrome. */
export function mountFriends(body, game) {
  const social = game?.social;
  const root = el('div', 'mg-social');
  body.appendChild(root);
  let tab = game?.socialFinderTab ? 'finder' : game?.socialTeamTab ? 'team' : 'friends';
  let friendQuery = '';
  if (game) game.socialTeamTab = game.socialFinderTab = false;
  /** The Group Finder tab, once opened. It keeps itself up to date, so it is never drawn anew under the hunter's hand. */
  let finder = null;
  const client = game?.mmo?.finder;
  const finderLabel = () => (client?.board?.hunters ? `Group Finder · ${client.board.hunters}` : 'Group Finder');

  const paint = () => {
    // The MMO socket may already be authenticated while the social adapter is
    // waiting for its welcome event. Reconcile the actual live client before
    // showing a misleading Join World 1 prompt.
    const liveClient = game?.mmo;
    if (liveClient?.ws?.readyState === 1 && liveClient.you && social?.backend?.kind === 'mmo') {
      social.backend.probe?.();
      if (!social.backend.online) {
        social.backend.applyYou?.(liveClient.you);
        social.apply?.(social.backend.snapshot(), { type: 'live-session-recovered' });
      }
    }
    const snap = social?.snapshot?.() || { mode: 'offline', friends: [], pendingIn: [], pendingOut: [], party: null };
    if (tab === 'finder' && finder?.root.isConnected && snap.online) {
      finder.paint();
      return;
    }
    root.innerHTML = '';
    root.closest('.panel-card')?.classList.toggle('wide', tab === 'finder');
    const rift = el('div', 'mg-social-rift');
    rift.appendChild(el('div', 'mg-social-h', 'Rift'));
    const enter = el('button', 'mg-btn', 'Enter a rift');
    enter.type = 'button';
    enter.id = 'mg-rift-enter';
    enter.addEventListener('click', () => game?.enterRiftFromGate?.());
    rift.appendChild(enter);
    rift.appendChild(el('p', 'mg-social-note', 'A short instanced hunt. Your party comes with you.'));
    if (tab !== 'finder') root.appendChild(rift);
    if (!social || snap.mode === 'offline' || !snap.online) {
      const guest = game?.wallet?.kind === 'guest' || !game?.wallet?.address;
      const prompt = socialOfflinePrompt({ guest, signedIn: !guest });
      root.appendChild(el('p', 'mg-social-note', prompt.note));
      const go = el('button', 'mg-btn', prompt.label);
      go.type = 'button';
      go.id = prompt.action === 'signin' ? 'mg-social-signin' : 'mg-social-join-world';
      go.addEventListener('click', () => {
        if (prompt.action === 'signin') game?.openSocialSignIn?.() || game?.openAccount?.('signin');
        else game?.joinWorld1?.();
      });
      root.appendChild(go);
      return;
    }
    if (snap.mode === 'mmo' && !snap.caps.friends && !snap.caps.party) {
      root.appendChild(el('p', 'mg-social-note', 'The world server has not opened friends or parties yet. The journal is ready; MG Servers still needs the protocol in <code>PROTOCOL.md</code>.'));
    }

    const tabs = el('div', 'mg-social-tabs');
    for (const [id, label] of [['friends', 'Friends'], ['finder', finderLabel()], ['team', 'PvP team']]) {
      const button = el('button', `mg-btn${tab === id ? ' active' : ' quiet'}`, label);
      button.type = 'button';
      button.dataset.tab = id;
      button.setAttribute('aria-pressed', String(tab === id));
      button.onclick = () => { tab = id; paint(); };
      tabs.appendChild(button);
    }
    root.appendChild(tabs);
    if (tab === 'finder' && client) {
      finder ||= mountFinder(game);
      root.appendChild(finder.root);
      finder.paint();
      return;
    }
    if (tab === 'team') {
      paintTeam(root, game, social, snap, paint);
      return;
    }

    const add = el('form', 'mg-social-add');
    add.innerHTML = `
      <label class="wg-label" for="mg-friend-name">Add by name</label>
      <div class="wg-row">
        <input id="mg-friend-name" class="wg-input mg-input" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Hunter name" />
        <button type="submit" class="mg-btn">Add</button>
      </div>`;
    add.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = add.querySelector('input');
      const name = cleanHunterName(input.value);
      const res = await report(game, await social.requestFriend(name));
      if (res?.ok) {
        input.value = '';
        toast(game, `Request sent to ${name}`, 1600);
      }
      paint();
    });
    root.appendChild(add);

    if (snap.pendingIn?.length) {
      root.appendChild(el('div', 'mg-social-h', 'Pending requests'));
      for (const p of snap.pendingIn) root.appendChild(requestRow(game, social, p, paint));
    }
    if (snap.pendingOut?.length) {
      root.appendChild(el('div', 'mg-social-h', 'Sent'));
      for (const p of snap.pendingOut) {
        const row = personRow(p, 'Request sent');
        const cancel = el('button', 'mg-btn quiet', 'Cancel');
        cancel.type = 'button';
        cancel.onclick = async () => { await report(game, await social.cancelFriend(p.user_id || p.id)); paint(); };
        row.appendChild(cancel);
        root.appendChild(row);
      }
    }

    root.appendChild(el('div', 'mg-social-h', `Friends · ${snap.friends.length}/100`));
    if (snap.friends.length > 5) {
      const search = el('input', 'wg-input mg-input mg-social-search');
      search.type = 'search';
      search.placeholder = 'Find a friend';
      search.setAttribute('aria-label', 'Find a friend');
      search.value = friendQuery;
      search.oninput = () => {
        friendQuery = search.value.trim().toLowerCase();
        for (const row of root.querySelectorAll('[data-friend-name]')) row.hidden = !row.dataset.friendName.includes(friendQuery);
      };
      root.appendChild(search);
    }
    if (!snap.friends.length) {
      root.appendChild(el('p', 'mg-social-empty', 'No friends yet. Add a hunter by name, or tap a nameplate.'));
    }
    for (const p of snap.friends) {
      const row = friendRow(game, social, p, snap, paint);
      row.dataset.friendName = String(p.name || '').toLowerCase();
      row.hidden = !row.dataset.friendName.includes(friendQuery);
      root.appendChild(row);
    }

    if (snap.ignored?.length) {
      root.appendChild(el('div', 'mg-social-h', 'Ignored'));
      for (const p of snap.ignored) {
        const row = personRow(p, 'Ignored');
        const un = el('button', 'mg-btn quiet', 'Unignore');
        un.type = 'button';
        un.onclick = async () => { await report(game, await social.unignorePlayer(p.user_id || p.id)); paint(); };
        row.appendChild(un);
        root.appendChild(row);
      }
    }

    if (snap.blocked?.length) {
      root.appendChild(el('div', 'mg-social-h', 'Blocked'));
      for (const p of snap.blocked) {
        const row = personRow(p, 'Blocked');
        const un = el('button', 'mg-btn quiet', 'Unblock');
        un.type = 'button';
        un.onclick = async () => {
          await report(game, await social.unblockPlayer(p.user_id || p.id));
          paint();
        };
        row.appendChild(un);
        root.appendChild(row);
      }
    }
  };

  paint();
  // Position updates must not replace the input while a name is being typed.
  const roster = party => JSON.stringify([party?.leader, party?.members?.map(m => [m.id, m.name, m.online, m.hp === 0])]);
  let last = roster(social?.snapshot?.()?.party);
  const off = social?.subscribe?.((snap, event) => {
    const next = roster(snap?.party);
    if (event?.type === 'party_state' && last === next) return;
    last = next;
    paint();
  });
  const offFinder = client?.subscribe(() => {
    const label = root.querySelector('[data-tab="finder"]');
    if (label && label.textContent !== finderLabel()) label.textContent = finderLabel();
  });
  client?.watch(true);
  return () => {
    off?.();
    offFinder?.();
    client?.watch(false);
    finder?.close();
  };
}

function presenceLabel(p) {
  if (p.presence === PRESENCE.online) return p.zone || 'Online';
  return 'Offline';
}

function personRow(p, extra) {
  const row = el('div', 'mg-social-row');
  const on = p.online ?? (p.presence === PRESENCE.online);
  row.innerHTML = `
    <i class="mg-dot ${on ? 'on' : ''}" aria-hidden="true"></i>
    <div class="mg-social-who">
      <b>${escapeHtml(p.name)}</b>
      <small>${escapeHtml(extra || presenceLabel(p))}</small>
    </div>`;
  return row;
}

function requestRow(game, social, p, paint) {
  const row = personRow(p, 'Wants to be friends');
  const yes = el('button', 'mg-btn', 'Accept');
  const no = el('button', 'mg-btn quiet', 'Decline');
  yes.type = 'button';
  no.type = 'button';
  yes.onclick = async () => {
    await report(game, await social.acceptFriend(p.user_id || p.id));
    paint();
  };
  no.onclick = async () => {
    await report(game, await social.declineFriend(p.user_id || p.id));
    paint();
  };
  row.append(yes, no);
  return row;
}

function friendRow(game, social, p, snap, paint) {
  const row = personRow(p);
  const members = snap.party?.members || [];
  const invite = el('button', 'mg-btn', members.length === 3 ? 'Invite for hunts' : 'Team invite');
  invite.type = 'button';
  const leader = !snap.party || snap.party.leader === snap.self?.id;
  const why = !leader ? 'Only the leader can invite' : members.length >= roomOf(snap.party) ? (snap.party?.raid ? 'Raid group full' : 'Party full')
    : members.some(m => m.id === p.id) ? 'Already in your party' : p.presence !== PRESENCE.online ? 'They are offline' : '';
  invite.disabled = !!why;
  invite.title = why || 'Invite to your party';
  invite.onclick = async () => {
    const res = await report(game, await social.inviteToParty(p.id || p.name));
    paint();
  };
  const whisper = el('button', 'mg-btn quiet', 'Whisper');
  whisper.type = 'button';
  whisper.disabled = !snap.caps?.whisper;
  whisper.onclick = () => focusWhisper(game, p);
  const more = el('button', 'mg-btn quiet', 'Remove');
  more.type = 'button';
  more.onclick = async () => {
    await report(game, await social.removeFriend(p.user_id || p.id));
    paint();
  };
  row.append(invite, whisper, more);
  return row;
}

/** How many a party holds: a raid group (src/data/raids.js) more than any other. */
const roomOf = (party) => (party?.raid ? RAID_MAX : MAX_PARTY);

function paintTeam(root, game, social, snap, paint) {
  const party = snap.party;
  const members = party?.members || [];
  const leader = !party || party.leader === snap.self?.id;
  root.appendChild(el('p', 'mg-social-note', 'Your party is your arena team. Invite one friend for 2v2 or two for 3v3. Everyone must be online and accept the match.'));
  root.appendChild(el('div', 'mg-social-h', `${party?.raid ? 'Raid group' : 'Party'} · ${members.length || 1}/${roomOf(party)}`));
  if (!party) root.appendChild(el('p', 'mg-social-empty', 'You are the team leader. Invite a hunter to create a team.'));
  for (const member of members) {
    const row = personRow(member, member.online === false ? 'Offline' : member.hp === 0 ? 'Fallen' : member.id === party.leader ? 'Leader' : 'Member');
    if (leader && member.id !== snap.self?.id) {
      const kick = el('button', 'mg-btn quiet', 'Remove');
      kick.type = 'button';
      kick.onclick = async () => { await report(game, await social.kick(member.id)); paint(); };
      const promote = el('button', 'mg-btn quiet', 'Make leader');
      promote.type = 'button';
      promote.disabled = member.online === false;
      promote.onclick = async () => { await report(game, await social.promote(member.id)); paint(); };
      row.append(promote, kick);
    }
    root.appendChild(row);
  }
  if (party) {
    const leave = el('button', 'mg-btn quiet', 'Leave party');
    leave.type = 'button';
    leave.onclick = async () => { await report(game, await social.leaveParty()); paint(); };
    root.appendChild(leave);
    if (leader && (!party.raid || members.length <= MAX_PARTY)) {
      const raid = el('button', 'mg-btn', party.raid ? 'Make it a party again' : 'Make it a raid group');
      raid.type = 'button';
      raid.title = `A raid group holds up to ${RAID_MAX} hunters, for Gidra's raids`;
      raid.onclick = async () => { await report(game, await social.setRaid(!party.raid)); paint(); };
      root.appendChild(raid);
    }
  }
  if (leader && members.length < roomOf(party)) {
    const form = el('form', 'mg-social-add');
    form.innerHTML = '<label class="wg-label" for="mg-team-name">Invite a hunter by name</label><div class="wg-row"><input id="mg-team-name" class="wg-input mg-input" maxlength="16" autocomplete="off" placeholder="Hunter name"><button type="submit" class="mg-btn">Invite</button></div>';
    form.onsubmit = async (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      const name = cleanHunterName(input.value);
      if (!name) return;
      const res = await report(game, await social.inviteToParty(name));
      if (res?.ok) { input.value = ''; toast(game, `Team invite sent to ${name}`); }
    };
    root.appendChild(form);
    const friends = (snap.friends || []).filter(p => p.presence === PRESENCE.online && !members.some(m => m.id === p.id));
    if (friends.length) root.appendChild(el('div', 'mg-social-h', 'Online friends'));
    for (const friend of friends) {
      const row = personRow(friend);
      const invite = el('button', 'mg-btn', 'Invite');
      invite.type = 'button';
      invite.onclick = async () => { await report(game, await social.inviteToParty(friend.id || friend.name)); paint(); };
      row.appendChild(invite);
      root.appendChild(row);
    }
  }
  const hint = party?.raid ? `Gidra's raids are for ${RAID_SIZE} hunters or more. The Group Finder fills the places you leave.`
    : members.length > 3 ? 'Four hunters can hunt together, and up to twenty in a raid group. Team arenas take two or three. You can still enter 1v1 alone.'
    : teamUnavailable(members) || (!party ? 'Enter 1v1 alone or invite friends for team play.'
      : leader ? 'Sign up at the Colosseum board.' : 'Your leader signs the team up at the Colosseum board.');
  root.appendChild(el('p', 'mg-social-note', hint));
}

/** Party frame, invite modal, and hunter context menu. */
export function mountSocialHud(game) {
  if (typeof document === 'undefined') return () => {};
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('party-frame')) return () => {};
  const host = document.getElementById('party-dock') || hud;

  const frame = el('div', 'mg-frame pe');
  frame.id = 'party-frame';
  frame.hidden = true;
  frame.innerHTML = `
    <ul class="mg-party-list" aria-label="Party members"></ul>
    <details class="mg-party-controls"><summary>Party controls</summary><div class="mg-party-actions"></div></details>`;
  decorateFrame(frame);
  host.appendChild(frame);

  const modal = el('div', 'mg-frame pe');
  modal.id = 'social-invite';
  modal.hidden = true;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Party invite');
  hud.appendChild(modal);
  decorateFrame(modal);

  const menu = el('div', 'mg-frame pe');
  menu.id = 'social-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  hud.appendChild(menu);
  decorateFrame(menu);

  const social = game.social;
  let inviteTimer = 0;
  let lastInvite = '';

  const hideMenu = () => { menu.hidden = true; };
  const onDoc = (e) => {
    if (!menu.hidden && !menu.contains(e.target)) hideMenu();
  };
  document.addEventListener('pointerdown', onDoc, true);

  const paintParty = (snap) => {
    const party = snap?.party;
    const list = frame.querySelector('.mg-party-list');
    const actions = frame.querySelector('.mg-party-actions');
    // A group of the Group Finder has a frame of its own (src/ui/finderRun.js), champions and all: here are the others.
    const going = game.mmo?.finder?.run?.members || [];
    if (!party?.members?.length) {
      frame.hidden = true;
      tintPlates(game, going);
      return;
    }
    frame.hidden = false;
    frame.classList.toggle('many', party.members.length > MAX_PARTY + 1);
    frame.querySelector('summary').textContent = party.raid ? `Raid group · ${party.members.length}` : 'Party controls';
    const you = snap.self?.id;
    const leader = party.leader;
    list.innerHTML = party.members.filter((m) => m.id !== you && !going.some((o) => o.id === m.id)).map((m) => {
      const hp = Math.max(0, Math.min(1, (m.hp ?? 20) / (m.max_hp || 20)));
      const spirit = typeof m.spirit_ratio === 'number' && Number.isFinite(m.spirit_ratio)
        ? Math.round(Math.max(0, Math.min(1, m.spirit_ratio)) * 100)
        : null;
      const crown = m.id === leader ? '<i class="mg-crown" title="Leader"></i>' : '';
      return `<li data-id="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}">
        <div class="hunter-portrait party-portrait" aria-hidden="true"></div><div class="party-vitals"><div class="mg-party-name">${crown}<b>${escapeHtml(m.name)}</b></div>
        <div class="mg-hp" role="meter" aria-label="Health" aria-valuenow="${Math.round(hp * 100)}"><i style="width:${(hp * 100).toFixed(0)}%"></i></div>
        ${spirit === null ? '' : '<div class="mg-hp party-spirit" role="meter" aria-label="Spirit" aria-valuenow="' + spirit + '"><i style="width:' + spirit + '%"></i></div>'}
        <small>${escapeHtml(m.zone || (m.online ? 'Online' : 'Offline'))}</small></div>
      </li>`;
    }).join('');
    for (const row of list.children) {
      const remote = game.remotes?.get(row.dataset.id)
        || [...(game.remotes?.values() || [])].find(hunter => hunter.name === row.dataset.name);
      const member = party.members.find(m => m.id === row.dataset.id);
      const look = remote?.look || (member?.look ? lookFrom(member.id, member.look) : null);
      paintHunterPortrait(row.querySelector('.party-portrait'), row.dataset.name, look, remote?.portraitArmor || member?.armor);
    }
    actions.innerHTML = '';
    const leave = el('button', 'mg-btn quiet', 'Leave');
    leave.type = 'button';
    leave.onclick = async () => {
      await report(game, await social.leaveParty());
    };
    actions.appendChild(leave);
    if (leader === you) {
      const loot = el('select', 'mg-btn');
      loot.setAttribute('aria-label', 'Party loot mode');
      loot.innerHTML = '<option value="round_robin">Round robin loot</option><option value="need_greed">Need / greed loot</option>';
      loot.value = party.loot || 'round_robin';
      loot.onchange = async () => report(game, await social.setLootMode(loot.value));
      actions.appendChild(loot);
      for (const m of party.members) {
        if (m.id === you) continue;
        const promote = el('button', 'mg-btn quiet', `Make leader: ${m.name}`);
        promote.type = 'button';
        promote.onclick = async () => report(game, await social.promote(m.id));
        actions.appendChild(promote);
        const kick = el('button', 'mg-btn quiet', `Kick ${m.name}`);
        kick.type = 'button';
        kick.onclick = async () => report(game, await social.kick(m.id));
        actions.appendChild(kick);
      }
    }
    tintPlates(game, [...party.members, ...going]);
  };

  const paintInvite = (snap) => {
    const inv = (snap?.invites || [])[0];
    if (!inv) {
      modal.hidden = true;
      lastInvite = '';
      clearInterval(inviteTimer);
      return;
    }
    const left = Math.max(0, Math.ceil((inv.expires_at - Date.now()) / 1000));
    modal.hidden = false;
    if (lastInvite === inv.invite_id) {
      const count = modal.querySelector('.mg-social-count');
      if (count) count.textContent = `Expires in ${left}s`;
      if (left <= 0) social.backend?.expireInvites?.();
      return;
    }
    lastInvite = inv.invite_id;
    modal.innerHTML = `
      <small>Party invite</small>
      <p><b>${escapeHtml(inv.from.name)}</b> invited you to their team for hunts and PvP.</p>
      <p class="mg-social-count">Expires in ${left}s</p>
      <div class="mg-social-btns">
        <button type="button" class="mg-btn" data-act="yes">Accept</button>
        <button type="button" class="mg-btn quiet" data-act="no">Decline</button>
      </div>`;
    for (const c of CORNERS) {
      if (modal.querySelector(`:scope > .mg-corner.${c}`)) continue;
      const i = document.createElement('i');
      i.className = `mg-corner ${c}`;
      i.setAttribute('aria-hidden', 'true');
      modal.appendChild(i);
    }
    modal.querySelector('[data-act="yes"]').onclick = async () => {
      await report(game, await social.acceptParty(inv.invite_id));
    };
    modal.querySelector('[data-act="no"]').onclick = async () => {
      await report(game, await social.declineParty(inv.invite_id));
    };
    clearInterval(inviteTimer);
    inviteTimer = setInterval(() => paintInvite(social.snapshot()), 250);
  };

  const onSnap = (snap) => {
    paintParty(snap);
    paintInvite(snap);
  };
  const off = social?.subscribe?.(onSnap);
  // Who is in the group, not how they fare: that has its own frame.
  let who = '';
  const offRun = game.mmo?.finder?.subscribe(() => {
    const now = (game.mmo.finder.run?.members || []).map((m) => m.id).join();
    if (now !== who) {
      who = now;
      paintParty(social?.snapshot?.());
    } else if (now) tintPlates(game, [...(social?.snapshot?.()?.party?.members || []), ...game.mmo.finder.run.members]);
  });
  onSnap(social?.snapshot?.());

  const openMenu = (who, ev) => {
    if (!who?.name) return;
    const player = { ...who, id: worldId(who.id) };
    // The Colosseum's champions are nobody to befriend, trade with or invite.
    if (game?.mmo?.coliseum?.fighter?.(player.id)?.champion || game?.mmo?.finder?.isChampion(player.id)) return;
    const snap = social?.snapshot?.() || {};
    const offline = !social || snap.mode === 'offline';
    const caps = snap.caps || {};
    const isSelf = player.id && snap.self?.id && player.id === snap.self.id;
    const isFriend = (snap.friends || []).some((f) => matchPerson(f, player));
    const inParty = social?.isPartyMember?.(player.id, player.name);
    const isMuted = game?.worldView?.isPlayerMuted?.(player.id, player.name) || false;
    const isGuest = String(player.id || '').startsWith('g_');
    menu.hidden = false;
    const items = hunterMenuItems(caps, { offline, isSelf, isFriend, inParty, isMuted, isGuest, canDuel: !!game?.mmo?.canDuel });
    menu.innerHTML = `
      <b>${escapeHtml(player.name)}</b>
      ${offline ? `<p class="mg-social-note">${escapeHtml(socialOfflinePrompt({
        guest: game?.wallet?.kind === 'guest' || !game?.wallet?.address,
        signedIn: !!(game?.wallet && game.wallet.kind !== 'guest'),
      }).note)}</p>` : ''}
      ${items.map((it) => `<button type="button" data-act="${it.act}" ${it.disabled ? 'disabled' : ''}>${it.label}</button>`).join('')}`;
    for (const c of CORNERS) {
      if (menu.querySelector(`:scope > .mg-corner.${c}`)) continue;
      const i = document.createElement('i');
      i.className = `mg-corner ${c}`;
      i.setAttribute('aria-hidden', 'true');
      menu.appendChild(i);
    }
    placeMenu(menu, ev);
    const tradeBtn = menu.querySelector('[data-act="trade"]');
    if (tradeBtn) {
      tradeBtn.onclick = () => {
        hideMenu();
        game.tradeRequest?.(player);
      };
    }
    const inspectBtn = menu.querySelector('[data-act="inspect"]');
    if (inspectBtn) {
      inspectBtn.onclick = () => {
        hideMenu();
        game.inspectHunter?.(player);
      };
    }
    const followBtn = menu.querySelector('[data-act="follow"]');
    if (followBtn) {
      followBtn.onclick = () => {
        hideMenu();
        game.targeting?.follow(`wv:${player.id}`);
      };
    }
    menu.querySelector('[data-act="friend"]').onclick = async () => {
      hideMenu();
      const res = await report(game, await social.requestFriend(player.name));
      if (res?.ok) toast(game, `Request sent to ${player.name}`, 1600);
    };
    menu.querySelector('[data-act="party"]').onclick = async () => {
      hideMenu();
      const res = await report(game, await social.inviteToParty(player.id || player.name));
      if (res?.ok && res.pending) toast(game, 'Party invitation sent', 1400);
    };
    const duelBtn = menu.querySelector('[data-act="duel"]');
    if (duelBtn) {
      duelBtn.onclick = () => {
        hideMenu();
        game.mmo.coliseum.askDuel(player.id || player.name, player.name);
      };
    }
    const whisperBtn = menu.querySelector('[data-act="whisper"]');
    if (whisperBtn) {
      whisperBtn.onclick = () => {
        hideMenu();
        focusWhisper(game, player);
      };
    }
    const blockBtn = menu.querySelector('[data-act="block"]');
    if (blockBtn) {
      blockBtn.onclick = async () => {
        hideMenu();
        await report(game, await social.blockPlayer(player.id || player.name));
      };
    }
    const muteBtn = menu.querySelector('[data-act="mute"]');
    if (muteBtn) {
      muteBtn.onclick = () => {
        hideMenu();
        const muted = game?.worldView?.toggleMutePlayer?.(player.id, player.name);
        toast(game, muted ? `Muted ${player.name}` : `Unmuted ${player.name}`, 1400);
      };
    }
    const ignoreBtn = menu.querySelector('[data-act="ignore"]');
    if (ignoreBtn) {
      ignoreBtn.onclick = async () => {
        hideMenu();
        await report(game, await social.ignorePlayer(player.id || player.name));
      };
    }
  };

  const onPlate = (e) => {
    const plate = e.target.closest?.('.nameplate.hunter');
    if (!plate) return;
    e.preventDefault();
    e.stopPropagation();
    openMenu({ id: plate.dataset.pid, name: plate.dataset.pname || plate.textContent.trim() }, e);
  };
  const plates = document.getElementById('nameplates');
  plates?.addEventListener('pointerdown', onPlate);

  const onChat = (e) => {
    const name = e.target.closest?.('.wc-name');
    if (!name) return;
    e.preventDefault();
    e.stopPropagation();
    openMenu({ id: name.dataset.pid, name: name.dataset.pname || name.textContent.trim() }, e);
  };
  document.getElementById('world-chat')?.addEventListener('pointerdown', onChat);
  const chatObs = observeChat(onChat);

  // Right-clicking a hunter opens the same menu (targeting.js). Kept on the session: the online view is made after this.
  if (social) social.openHunterMenu = openMenu;

  return () => {
    off?.();
    offRun?.();
    clearInterval(inviteTimer);
    document.removeEventListener('pointerdown', onDoc, true);
    plates?.removeEventListener('pointerdown', onPlate);
    chatObs?.();
    frame.remove();
    modal.remove();
    menu.remove();
    if (social) social.openHunterMenu = null;
  };
}

function matchPerson(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.user_id && b.id && a.user_id === b.id) return true;
  return String(a.name || '').toLowerCase() === String(b.name || '').toLowerCase();
}

function tintPlates(game, members) {
  const names = new Set((members || []).map((m) => String(m.name || '').toLowerCase()));
  const ids = new Set((members || []).flatMap((m) => [m.id, ...(m.aliases || [])].filter(Boolean)));
  const hud = game?.hud;
  if (!hud?.plates) return;
  for (const [id, p] of hud.plates) {
    const name = (p.dataset.pname || '').toLowerCase();
    const on = ids.has(id) || ids.has(p.dataset.pid) || (name && names.has(name));
    p.classList.toggle('party', on);
  }
}

function placeMenu(menu, ev) {
  const x = ev?.clientX ?? 80;
  const y = ev?.clientY ?? 80;
  menu.style.left = '0px';
  menu.style.top = '0px';
  const w = menu.offsetWidth || 180;
  const h = menu.offsetHeight || 160;
  const left = Math.min(window.innerWidth - w - 8, Math.max(8, x));
  const top = Math.min(window.innerHeight - h - 8, Math.max(8, y));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function focusWhisper(game, player) {
  const chat = document.getElementById('world-chat');
  const input = chat?.querySelector('.wc-in');
  if (chat) chat.classList.remove('collapsed');
  const whisperTab = chat?.querySelector('[data-ch="whisper"]');
  whisperTab?.click();
  if (input) {
    input.value = `/w ${player.name} `;
    input.focus();
  } else {
    toast(game, `Whisper ${player.name}`, 1400);
  }
}

function observeChat(onChat) {
  const hud = document.getElementById('hud');
  if (!hud || typeof MutationObserver === 'undefined') return () => {};
  const bind = (node) => {
    if (node?.id === 'world-chat') node.addEventListener('pointerdown', onChat);
  };
  hud.querySelector('#world-chat') && bind(hud.querySelector('#world-chat'));
  const mo = new MutationObserver((recs) => {
    for (const r of recs) {
      for (const n of r.addedNodes) if (n.nodeType === 1) bind(n);
    }
  });
  mo.observe(hud, { childList: true });
  return () => mo.disconnect();
}

/** Nameplate actions. Whisper and block appear only when welcome.features lists them, a duel only when World 1 holds them. */
export function hunterMenuItems(caps = {}, { offline = false, isSelf = false, isFriend = false, inParty = false, isMuted = false, isGuest = false, canDuel = false } = {}) {
  const items = [
    { act: 'friend', label: isFriend ? 'Friends' : 'Add friend', disabled: !!(offline || isSelf || isFriend) },
    { act: 'party', label: inParty ? 'In party' : 'Invite to party', disabled: !!(offline || isSelf || inParty) },
  ];
  if (!offline && !isSelf) items.unshift({ act: 'trade', label: 'Trade', disabled: !!isGuest }, { act: 'inspect', label: 'Inspect' }, { act: 'follow', label: 'Follow' });
  if (!offline && !isSelf && !isGuest && canDuel) items.splice(3, 0, { act: 'duel', label: 'Challenge to a duel' });
  if (!offline) items.push({ act: 'mute', label: isMuted ? 'Unmute chat' : 'Mute chat', disabled: !!isSelf });
  if (!offline && caps.whisper) items.push({ act: 'whisper', label: 'Whisper', disabled: !!isSelf });
  if (!offline && caps.block && !isGuest) {
    items.push({ act: 'block', label: 'Block', disabled: !!isSelf });
    items.push({ act: 'ignore', label: 'Ignore', disabled: !!isSelf });
  }
  return items;
}

export { tintPlates, escapeHtml };

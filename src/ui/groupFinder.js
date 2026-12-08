// Group Finder. A hunter picks Tank, Healer, or Damage and the instances they will
// run. World 1 holds them in the queue until it can fill one tank, one healer, and
// two damage dealers, then asks everyone to accept before the party is formed.

import { FINDER_INSTANCES, FINDER_ROLE_LABEL } from '../data/groupFinder.js';
import { enterCave } from '../world/cave.js';
import { worldMs } from '../world/worldClock.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function uiState(game) {
  if (!game.finderUi) game.finderUi = { role: 'dps', selected: new Set() };
  if (!(game.finderUi.selected instanceof Set)) game.finderUi.selected = new Set(game.finderUi.selected || []);
  return game.finderUi;
}

function waitLabel(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${s}s`;
}

function youAccepted(proposal) {
  return !!(proposal?.youAccepted || proposal?.you_accepted);
}

export function mountGroupFinder(body, game) {
  const root = el('div', 'gf');
  body.appendChild(root);
  const ui = uiState(game);

  const paint = () => {
    const f = game.finder || {};
    const queued = f.status === 'queued';
    const ready = f.status === 'ready' && f.proposal;
    const deserter = f.status === 'deserter' && (f.until || 0) > Date.now();
    root.replaceChildren();

    root.appendChild(el('p', 'gf-lead', 'Queue for an instance. A group is one tank, one healer, and two damage dealers. When one is found, everyone gets a ready check. All four must ready up, and then the group is taken to the entrance.'));

    const roles = el('div', 'gf-roles');
    for (const role of ['tank', 'healer', 'dps']) {
      const btn = el('button', `gf-role${ui.role === role ? ' on' : ''}`, FINDER_ROLE_LABEL[role]);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(ui.role === role));
      btn.disabled = queued || ready;
      btn.onclick = () => { ui.role = role; paint(); };
      roles.appendChild(btn);
    }
    root.appendChild(roles);

    const bar = el('div', 'gf-bar');
    const all = el('button', 'gf-mini', 'All instances');
    all.type = 'button';
    all.disabled = queued || ready;
    all.onclick = () => {
      ui.selected = new Set(FINDER_INSTANCES.map((d) => d.id));
      paint();
    };
    const none = el('button', 'gf-mini', 'Clear');
    none.type = 'button';
    none.disabled = queued || ready;
    none.onclick = () => { ui.selected = new Set(); paint(); };
    bar.append(all, none, el('span', 'gf-count', `${ui.selected.size} selected`));
    root.appendChild(bar);

    const list = el('div', 'gf-list');
    for (const inst of FINDER_INSTANCES) {
      const row = el('label', 'gf-row');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = ui.selected.has(inst.id);
      box.disabled = queued || ready;
      box.addEventListener('change', () => {
        if (box.checked) ui.selected.add(inst.id);
        else ui.selected.delete(inst.id);
        const count = root.querySelector('.gf-count');
        if (count) count.textContent = `${ui.selected.size} selected`;
      });
      row.append(box, el('b', '', inst.name), el('span', 'gf-lv', `Lv ${inst.level}`));
      list.appendChild(row);
    }
    root.appendChild(list);

    const status = el('p', 'gf-status');
    if (queued) {
      const counts = f.counts || {};
      const waited = f.queuedAt ? ` Time in queue ${waitLabel(worldMs() - f.queuedAt)}.` : '';
      const listed = Array.isArray(f.instances) ? f.instances.length : ui.selected.size;
      status.textContent = `In queue as ${FINDER_ROLE_LABEL[f.role] || f.role} for ${listed} instance${listed === 1 ? '' : 's'}.${waited} Tanks ${counts.tank || 0}, healers ${counts.healer || 0}, damage ${counts.dps || 0}.`;
    } else if (ready) {
      const left = Math.max(0, Math.ceil(((f.proposal.expires_at || 0) - worldMs()) / 1000));
      status.textContent = youAccepted(f.proposal)
        ? `${f.proposal.name} is ready. Waiting for the others${left ? ` (${left}s)` : ''}.`
        : `${f.proposal.name} is ready. Mark ready within ${left}s.`;
    } else if (deserter) {
      const left = Math.max(1, Math.ceil((f.until - worldMs()) / 1000));
      status.textContent = `${f.message || 'You left a ready check.'} ${waitLabel(left * 1000)} remain.`;
    } else if (f.message) {
      status.textContent = f.message;
    } else {
      status.textContent = 'Choose a role and at least one instance, then find a group.';
    }
    root.appendChild(status);

    const actions = el('div', 'gf-actions');
    if (queued || ready) {
      if (ready && !youAccepted(f.proposal)) {
        const yes = el('button', 'mg-btn', 'Ready');
        yes.type = 'button';
        yes.onclick = () => acceptProposal(game, f.proposal);
        actions.appendChild(yes);
      }
      if (!(ready && youAccepted(f.proposal))) {
        const leave = el('button', 'mg-btn', queued ? 'Leave queue' : 'Decline');
        leave.type = 'button';
        leave.onclick = () => {
          if (ready) declineProposal(game, f.proposal);
          else game.mmo?.cancelFinder?.();
        };
        actions.appendChild(leave);
      }
    } else {
      const go = el('button', 'mg-btn', 'Find Group');
      go.type = 'button';
      go.disabled = deserter || !ui.selected.size;
      go.onclick = () => {
        if (!game.mmo?.queueFinder) {
          game.hud?.toast?.('Sign in on World 1 to use the Group Finder.', 2800);
          return;
        }
        const ok = game.mmo.queueFinder(ui.role, [...ui.selected]);
        if (!ok) game.hud?.toast?.('World 1 is not connected yet.', 2200);
      };
      actions.appendChild(go);
    }
    root.appendChild(actions);
  };

  game.finderPaint = paint;
  paint();
  const timer = setInterval(() => {
    const status = game.finder?.status;
    if (status === 'queued' || status === 'ready' || status === 'deserter') paint();
  }, 1000);
  return () => {
    clearInterval(timer);
    if (game.finderPaint === paint) game.finderPaint = null;
  };
}

function acceptProposal(game, proposal) {
  if (!proposal || youAccepted(proposal)) return;
  if (!game.mmo?.confirmFinder) {
    game.hud?.toast?.('Sign in on World 1 to use the Group Finder.', 2800);
    return;
  }
  if (game.mmo.confirmFinder(proposal.proposal_id, true) === false) {
    game.hud?.toast?.('World 1 is not connected yet.', 2200);
    return;
  }
  proposal.youAccepted = true;
  if (Array.isArray(proposal.slots)) {
    proposal.slots = proposal.slots.map((slot) => (slot.you ? { ...slot, accepted: true } : slot));
  }
  paintFinderReady(game);
  game.finderPaint?.();
}

function declineProposal(game, proposal) {
  if (!proposal || youAccepted(proposal)) return;
  if (!game.mmo?.confirmFinder) {
    game.hud?.toast?.('Sign in on World 1 to use the Group Finder.', 2800);
    return;
  }
  game.mmo.confirmFinder(proposal.proposal_id, false);
}

function readyRoot() {
  return document.getElementById('finder-ready');
}

let readyTick = 0;

function armReadyTick(game) {
  clearInterval(readyTick);
  readyTick = setInterval(() => {
    if (!readyRoot() || !game.finder?.proposal) {
      clearInterval(readyTick);
      readyTick = 0;
      return;
    }
    paintFinderReady(game);
    if (game.finder?.status === 'ready') game.finderPaint?.();
  }, 1000);
}

export function showFinderReady(game, msg) {
  let box = readyRoot();
  if (!box) {
    box = el('div', 'gf-ready');
    box.id = 'finder-ready';
    document.body.appendChild(box);
  }
  box.replaceChildren();
  box.appendChild(el('b', '', 'Ready check'));
  box.appendChild(el('p', '', `${msg.name} · your role is ${FINDER_ROLE_LABEL[msg.role] || msg.role}`));
  box.appendChild(el('p', '', 'All four must ready up. The group is taken to the entrance.'));
  box.appendChild(el('p', 'gf-time', ''));
  const slots = el('div', 'gf-slots');
  for (const slot of msg.slots || []) {
    slots.appendChild(el('div', 'gf-slot', ''));
  }
  box.appendChild(slots);
  const wait = el('p', 'gf-wait', 'Waiting for the others.');
  box.appendChild(wait);
  const row = el('div', 'gf-actions');
  const yes = el('button', 'mg-btn', 'Ready');
  yes.type = 'button';
  yes.onclick = () => acceptProposal(game, game.finder?.proposal || msg);
  const no = el('button', 'mg-btn', 'Decline');
  no.type = 'button';
  no.onclick = () => declineProposal(game, game.finder?.proposal || msg);
  row.append(yes, no);
  box.appendChild(row);
  box.hidden = false;
  paintFinderReady(game);
  armReadyTick(game);
}

export function paintFinderReady(game) {
  const box = readyRoot();
  const msg = game.finder?.proposal;
  if (!box || !msg) return;
  const time = box.querySelector('.gf-time');
  const left = Math.max(0, Math.ceil(((msg.expires_at || 0) - worldMs()) / 1000));
  if (time) time.textContent = left > 0 ? `${left}s to ready` : 'Checking…';
  const nodes = box.querySelectorAll('.gf-slot');
  (msg.slots || []).forEach((slot, i) => {
    const node = nodes[i];
    if (!node) return;
    node.classList.toggle('on', !!slot.accepted);
    const label = FINDER_ROLE_LABEL[slot.role] || slot.role;
    node.textContent = `${slot.accepted ? '✓ ' : ''}${label}${slot.you ? ' (you)' : ''}`;
  });
  const accepted = youAccepted(msg);
  const actions = box.querySelector('.gf-actions');
  const wait = box.querySelector('.gf-wait');
  if (actions) actions.hidden = accepted;
  if (wait) wait.hidden = !accepted;
}

export function hideFinderReady() {
  clearInterval(readyTick);
  readyTick = 0;
  readyRoot()?.remove();
}

export function applyFinderMessage(game, msg) {
  game.finder = game.finder || {};
  if (msg.type === 'finder_queue') {
    game.finder.status = msg.status;
    game.finder.role = msg.role;
    game.finder.instances = msg.instances;
    game.finder.counts = msg.counts;
    game.finder.queuedAt = msg.queued_at;
    game.finder.message = msg.message || '';
    game.finder.until = msg.until || 0;
    if (msg.status === 'queued') {
      const ui = uiState(game);
      if (msg.role) ui.role = msg.role;
      if (Array.isArray(msg.instances) && msg.instances.length) ui.selected = new Set(msg.instances);
    }
    if (msg.status !== 'ready') {
      game.finder.proposal = null;
      hideFinderReady();
    }
    if (msg.message) game.hud?.toast?.(msg.message, 3200);
  } else if (msg.type === 'finder_ready') {
    game.finder.status = 'ready';
    game.finder.proposal = msg;
    showFinderReady(game, msg);
  } else if (msg.type === 'finder_ready_update') {
    if (game.finder.proposal?.proposal_id === msg.proposal_id) {
      game.finder.proposal.accepted = msg.accepted;
      game.finder.proposal.required = msg.required;
      if (Array.isArray(msg.slots)) game.finder.proposal.slots = msg.slots;
      if (msg.you_accepted != null) game.finder.proposal.you_accepted = msg.you_accepted;
      if (msg.expires_at) game.finder.proposal.expires_at = msg.expires_at;
    }
    paintFinderReady(game);
  } else if (msg.type === 'finder_enter') {
    game.finder.status = 'entered';
    game.finder.proposal = null;
    game.finder.message = '';
    hideFinderReady();
    const den = game.world?.dens?.find((d) => d.kind === msg.instance);
    if (den && game.player) {
      enterCave(game, den);
      if (Number.isFinite(msg.x) && Number.isFinite(msg.z)) {
        const y = den.heightAt?.(msg.x, msg.z) ?? game.player.pos.y;
        game.player.pos.set(msg.x, y, msg.z);
      }
      game.player.vel?.set(0, 0, 0);
      game.player.knock?.set(0, 0, 0);
      game.player.setState?.('idle');
      game.player.syncObj?.();
      game.snapCamera?.();
    } else {
      game.hud?.toast?.('Your group formed, but that instance could not be opened.', 3200);
    }
  }
  game.finderPaint?.();
}

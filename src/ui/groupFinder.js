// Group Finder. A hunter picks Tank, Healer, or Damage and the instances they will
// run. World 1 holds them in the queue until it can fill one tank, one healer, and
// two damage dealers, then asks everyone to accept before the party is formed.

import { FINDER_INSTANCES, FINDER_ROLE_LABEL } from '../data/groupFinder.js';
import { enterCave } from '../world/cave.js';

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

    root.appendChild(el('p', 'gf-lead', 'Queue for an instance. A group is one tank, one healer, and two damage dealers. Everyone who accepts is put in a party and taken to the instance.'));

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
      status.textContent = `In queue as ${FINDER_ROLE_LABEL[f.role] || f.role}. Tanks ${counts.tank || 0}, healers ${counts.healer || 0}, damage ${counts.dps || 0}.`;
    } else if (ready) {
      status.textContent = `${f.proposal.name} is ready. Accept to enter.`;
    } else if (deserter) {
      const left = Math.max(1, Math.ceil((f.until - Date.now()) / 1000));
      status.textContent = `${f.message || 'You left a ready check.'} ${left}s remain.`;
    } else if (f.message) {
      status.textContent = f.message;
    } else {
      status.textContent = 'Choose a role and at least one instance, then find a group.';
    }
    root.appendChild(status);

    const actions = el('div', 'gf-actions');
    if (queued || ready) {
      const leave = el('button', 'mg-btn', queued ? 'Leave queue' : 'Decline');
      leave.type = 'button';
      leave.onclick = () => {
        if (ready) game.mmo?.confirmFinder?.(f.proposal.proposal_id, false);
        else game.mmo?.cancelFinder?.();
      };
      actions.appendChild(leave);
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
  return () => {
    if (game.finderPaint === paint) game.finderPaint = null;
  };
}

function readyRoot() {
  return document.getElementById('finder-ready');
}

export function showFinderReady(game, msg) {
  let box = readyRoot();
  if (!box) {
    box = el('div', 'gf-ready');
    box.id = 'finder-ready';
    (document.getElementById('hud') || document.body).appendChild(box);
  }
  box.replaceChildren();
  box.appendChild(el('b', '', 'Instance ready'));
  box.appendChild(el('p', '', `${msg.name} · your role is ${FINDER_ROLE_LABEL[msg.role] || msg.role}`));
  const count = el('p', 'gf-ready-count', `Accepted 0 / ${msg.required}`);
  box.appendChild(count);
  const row = el('div', 'gf-actions');
  const yes = el('button', 'mg-btn', 'Accept');
  yes.type = 'button';
  yes.onclick = () => game.mmo?.confirmFinder?.(msg.proposal_id, true);
  const no = el('button', 'mg-btn quiet', 'Decline');
  no.type = 'button';
  no.onclick = () => game.mmo?.confirmFinder?.(msg.proposal_id, false);
  row.append(yes, no);
  box.appendChild(row);
  box.hidden = false;
}

export function paintFinderReady(game) {
  const box = readyRoot();
  const msg = game.finder?.proposal;
  if (!box || !msg) return;
  const count = box.querySelector('.gf-ready-count');
  if (count) count.textContent = `Accepted ${msg.accepted || 0} / ${msg.required || 4}`;
}

export function hideFinderReady() {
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
    if (msg.status !== 'ready') {
      game.finder.proposal = null;
      hideFinderReady();
    }
    if (msg.status === 'entered' && msg.name) game.hud?.toast?.(`${msg.name}. The group is set.`, 2800);
    if (msg.message && msg.status !== 'queued') game.hud?.toast?.(msg.message, 3200);
  } else if (msg.type === 'finder_ready') {
    game.finder.status = 'ready';
    game.finder.proposal = msg;
    showFinderReady(game, msg);
  } else if (msg.type === 'finder_ready_update') {
    if (game.finder.proposal?.proposal_id === msg.proposal_id) {
      game.finder.proposal.accepted = msg.accepted;
      game.finder.proposal.required = msg.required;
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
        game.snapCamera?.();
      }
    }
    game.hud?.banner?.(msg.name || 'Instance', FINDER_ROLE_LABEL[msg.role] || '', 2600);
  }
  game.finderPaint?.();
}

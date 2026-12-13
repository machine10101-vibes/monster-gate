/**
 * In-game Help & Support. Players see only the tickets the live API returns for their account.
 */

import './panel.css';
import { BODY_MAX, BODY_MIN, SUBJECT_MAX, SUBJECT_MIN } from '../../supabase/functions/_shared/support.js';
import {
  PLAYER_TOPICS,
  STATUS_LABELS,
  SUPPORT_COPY,
  helpPasswordSafetyLine,
  isPlayerCreateCategory,
  playerCategoryLabel,
  playerVisibleMessages,
  supportFaqItems,
  supportHelpLines,
} from '../content/support.js';
import { clientInfoFromGame, supportRequest, validateCreatePayload, validateTicketDraft } from './api.js';

const SEEN_KEY = (userId) => `mg-support-seen:${userId || ''}`;

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

function button(text, className = 'mg-btn') {
  const b = el('button', className, text);
  b.type = 'button';
  return b;
}

function when(iso) {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleString() : '';
}

function readSeen(userId) {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY(userId)) || '{}') || {};
  } catch {
    return {};
  }
}

function writeSeen(userId, ticketId, at) {
  try {
    const map = readSeen(userId);
    map[ticketId] = at;
    localStorage.setItem(SEEN_KEY(userId), JSON.stringify(map));
  } catch { /* private mode */ }
}

function isUnread(ticket, seen) {
  if (!ticket?.lastStaffMsgAt) return false;
  const last = Date.parse(ticket.lastStaffMsgAt);
  const saw = Date.parse(seen[ticket.id] || '') || 0;
  return Number.isFinite(last) && last > saw;
}

export function mountSupportPanel(body, game, deps = {}) {
  const root = el('div', 'mg-support');
  body.appendChild(root);
  const request = deps.request || ((session, payload) => supportRequest(session, payload));
  let session = game?.wallet;
  let tickets = [];
  let view = 'list';
  let current = null;
  let messages = [];
  let busy = false;
  let notice = '';
  let noticeErr = false;

  const signedIn = () => session?.kind === 'email' && session?.accessToken;

  const call = async (payload) => {
    const result = await request(session, payload);
    session = result.session || session;
    return result.data;
  };

  const setNotice = (text, err = false) => {
    notice = text || '';
    noticeErr = !!err;
  };

  const paint = () => {
    root.replaceChildren();
    if (!signedIn()) {
      root.append(
        el('h3', 'mg-title', SUPPORT_COPY.title),
        el('p', 'mg-support-status', SUPPORT_COPY.signIn),
      );
      appendHelpLines(root);
      return;
    }
    if (view === 'compose') {
      paintCompose();
      return;
    }
    if (view === 'thread' && current) {
      paintThread();
      return;
    }
    paintList();
  };

  function appendHelpLines(parent) {
    for (const line of supportHelpLines()) {
      parent.appendChild(el('p', 'mg-support-note', line));
    }
    for (const item of supportFaqItems()) {
      const wrap = el('div', 'mg-support-faq');
      wrap.append(el('p', 'mg-support-q', item.q), el('p', 'mg-support-note', item.a));
      parent.appendChild(wrap);
    }
    const safety = helpPasswordSafetyLine();
    if (safety) parent.appendChild(el('p', 'mg-support-note', safety));
  }

  function paintList() {
    const intro = el('section', 'mg-frame');
    intro.append(
      el('h3', 'mg-title', SUPPORT_COPY.title),
      el('p', '', SUPPORT_COPY.intro),
    );
    appendHelpLines(intro);
    const actions = el('div', 'mg-support-actions');
    const neu = button(SUPPORT_COPY.newTicket);
    neu.onclick = () => { view = 'compose'; setNotice(''); paint(); };
    actions.appendChild(neu);
    intro.appendChild(actions);
    root.appendChild(intro);
    if (notice) root.appendChild(el('p', noticeErr ? 'mg-support-status err' : 'mg-support-status', notice));
    if (!tickets.length) {
      root.appendChild(el('p', 'mg-support-note', SUPPORT_COPY.empty));
      return;
    }
    const seen = readSeen(session.userId);
    const list = el('ul', 'mg-support-list');
    for (const ticket of tickets) {
      const row = el('button', 'mg-support-row');
      row.appendChild(el('b', '', ticket.subject || playerCategoryLabel(ticket.category)));
      const meta = `${STATUS_LABELS[ticket.status] || ticket.status} · ${playerCategoryLabel(ticket.category)} · ${when(ticket.updatedAt)}`;
      row.appendChild(el('small', '', meta));
      if (isUnread(ticket, seen)) row.appendChild(el('span', 'mg-support-unread', SUPPORT_COPY.unread));
      row.onclick = () => openTicket(ticket.id);
      const item = el('li');
      item.appendChild(row);
      list.appendChild(item);
    }
    root.appendChild(list);
  }

  function paintCompose() {
    const form = el('form', 'mg-support-form mg-frame');
    form.appendChild(el('h3', 'mg-title', SUPPORT_COPY.newTicket));
    const catLab = el('label', '', SUPPORT_COPY.categoryLabel);
    const cat = el('select');
    for (const topic of PLAYER_TOPICS) {
      const opt = document.createElement('option');
      opt.value = topic.value;
      opt.textContent = topic.label;
      cat.appendChild(opt);
    }
    catLab.appendChild(cat);
    const subLab = el('label', '', SUPPORT_COPY.subjectLabel);
    const sub = el('input');
    sub.type = 'text';
    sub.minLength = SUBJECT_MIN;
    sub.maxLength = SUBJECT_MAX;
    sub.required = true;
    sub.placeholder = SUPPORT_COPY.subjectHint;
    subLab.appendChild(sub);
    const bodyLab = el('label', '', SUPPORT_COPY.bodyLabel);
    const area = el('textarea');
    area.minLength = BODY_MIN;
    area.maxLength = BODY_MAX;
    area.required = true;
    area.placeholder = SUPPORT_COPY.bodyHint;
    bodyLab.appendChild(area);
    const err = el('p', 'mg-support-status err');
    if (notice && noticeErr) err.textContent = notice;
    const actions = el('div', 'mg-support-actions');
    const back = button(SUPPORT_COPY.back, 'mg-btn ghost');
    back.onclick = () => { view = 'list'; setNotice(''); paint(); };
    const send = button(SUPPORT_COPY.send);
    send.onclick = async (ev) => {
      ev.preventDefault();
      if (busy) return;
      const category = isPlayerCreateCategory(cat.value) ? cat.value : '';
      const problem = validateCreatePayload({
        category,
        subject: sub.value,
        body: area.value,
      });
      if (problem) {
        err.textContent = problem.message;
        return;
      }
      busy = true;
      send.disabled = true;
      send.textContent = SUPPORT_COPY.sending;
      try {
        await call({
          op: 'create',
          category,
          subject: sub.value.trim(),
          body: area.value.trim(),
          clientInfo: clientInfoFromGame(game),
        });
        setNotice(SUPPORT_COPY.sent, false);
        view = 'list';
        await loadList();
      } catch (error) {
        err.textContent = error.message || SUPPORT_COPY.unavailable;
        busy = false;
        send.disabled = false;
        send.textContent = SUPPORT_COPY.send;
      }
    };
    actions.append(back, send);
    form.append(catLab, subLab, bodyLab, err, actions);
    form.onsubmit = (ev) => { ev.preventDefault(); send.click(); };
    root.appendChild(form);
  }

  function paintThread() {
    const head = el('section', 'mg-frame');
    head.append(
      el('h3', 'mg-title', current.subject || SUPPORT_COPY.title),
      el('p', 'mg-support-meta', `${STATUS_LABELS[current.status] || current.status} · ${playerCategoryLabel(current.category)}`),
    );
    const back = button(SUPPORT_COPY.back, 'mg-btn ghost');
    back.onclick = () => { view = 'list'; current = null; setNotice(''); paint(); };
    head.appendChild(back);
    root.appendChild(head);
    if (notice) root.appendChild(el('p', noticeErr ? 'mg-support-status err' : 'mg-support-status', notice));
    const thread = el('div', 'mg-support-thread');
    for (const msg of playerVisibleMessages(messages)) {
      const card = el('article', msg.isStaff ? 'mg-support-msg staff' : 'mg-support-msg');
      const who = el('header');
      who.append(
        el('span', '', msg.isStaff ? SUPPORT_COPY.staff : SUPPORT_COPY.you),
        el('time', '', when(msg.createdAt)),
      );
      card.append(who, el('p', '', msg.body || ''));
      thread.appendChild(card);
    }
    root.appendChild(thread);
    const closed = current.status === 'closed';
    if (closed) {
      root.appendChild(el('p', 'mg-support-note', SUPPORT_COPY.closed));
      return;
    }
    const form = el('form', 'mg-support-form');
    const area = el('textarea');
    area.minLength = BODY_MIN;
    area.maxLength = BODY_MAX;
    area.required = true;
    area.placeholder = SUPPORT_COPY.bodyHint;
    const err = el('p', 'mg-support-status err');
    const actions = el('div', 'mg-support-actions');
    const closeBtn = button(SUPPORT_COPY.close, 'mg-btn ghost');
    closeBtn.onclick = async () => {
      if (busy) return;
      busy = true;
      closeBtn.disabled = true;
      try {
        await call({ op: 'close', ticketId: current.id });
        setNotice(SUPPORT_COPY.ticketClosed, false);
        await openTicket(current.id);
      } catch (error) {
        err.textContent = error.message || SUPPORT_COPY.unavailable;
        busy = false;
        closeBtn.disabled = false;
      }
    };
    const send = button(SUPPORT_COPY.reply);
    send.onclick = async (ev) => {
      ev.preventDefault();
      if (busy) return;
      const problem = validateTicketDraft('reply', area.value);
      if (problem) {
        err.textContent = problem.message;
        return;
      }
      busy = true;
      send.disabled = true;
      try {
        await call({ op: 'reply', ticketId: current.id, body: area.value.trim() });
        setNotice(SUPPORT_COPY.replied, false);
        area.value = '';
        await openTicket(current.id);
      } catch (error) {
        err.textContent = error.message || SUPPORT_COPY.unavailable;
        busy = false;
        send.disabled = false;
      }
    };
    actions.append(closeBtn, send);
    form.append(area, err, actions);
    form.onsubmit = (ev) => { ev.preventDefault(); send.click(); };
    root.appendChild(form);
  }

  async function loadList() {
    busy = true;
    root.replaceChildren(el('p', 'mg-support-status', SUPPORT_COPY.loading));
    try {
      const data = await call({ op: 'list' });
      tickets = Array.isArray(data.tickets) ? data.tickets : [];
      busy = false;
      paint();
    } catch (error) {
      busy = false;
      root.replaceChildren(el('p', 'mg-support-status err', error.message || SUPPORT_COPY.unavailable));
    }
  }

  async function openTicket(ticketId) {
    busy = true;
    root.replaceChildren(el('p', 'mg-support-status', SUPPORT_COPY.loading));
    try {
      const data = await call({ op: 'get', ticketId });
      current = data.ticket;
      messages = playerVisibleMessages(data.messages);
      const latest = messages.reduce((acc, msg) => {
        const t = Date.parse(msg.createdAt) || 0;
        return t > acc ? t : acc;
      }, Date.parse(current?.lastStaffMsgAt || current?.updatedAt || '') || Date.now());
      writeSeen(session.userId, ticketId, new Date(latest).toISOString());
      view = 'thread';
      busy = false;
      paint();
    } catch (error) {
      busy = false;
      setNotice(error.message || SUPPORT_COPY.unavailable, true);
      view = 'list';
      paint();
    }
  }

  if (!signedIn()) {
    paint();
    return root;
  }
  loadList();
  return root;
}


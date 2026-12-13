/**
 * /support-admin desk. Staff membership is checked by the live support API
 * (staff_list → 403 forbidden), never by a client email list.
 */

import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '../ui/theme.css';
import '../ui/skin.css';
import '../ui/glass.css';
import './admin.css';
import { gameHref } from '../admin/gate.js';
import { clearAccount, readAccount, signInAccount } from '../wallet/account.js';
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
} from '../../supabase/functions/_shared/support.js';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STAFF_STATUS_LABELS,
  SUPPORT_COPY,
  playerVisibleMessages,
} from '../content/support.js';
import { probeSupportStaff, supportRequest } from './api.js';

if (typeof document !== 'undefined') document.documentElement.classList.add('support-admin');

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

function optionSelect(values, labels, current, emptyLabel) {
  const sel = el('select');
  if (emptyLabel != null) {
    const all = document.createElement('option');
    all.value = '';
    all.textContent = emptyLabel;
    sel.appendChild(all);
  }
  for (const id of values) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = labels[id] || id;
    if (id === current) opt.selected = true;
    sel.appendChild(opt);
  }
  return sel;
}

export async function bootSupportAdminPage({
  root = typeof document !== 'undefined' ? document.getElementById('support-admin-root') : null,
  readSession = readAccount,
  signIn = signInAccount,
  request = supportRequest,
  probe = probeSupportStaff,
  signOut = clearAccount,
} = {}) {
  if (!root) return { mode: 'missing' };

  let session = readSession();
  let tickets = [];
  let total = 0;
  let current = null;
  let messages = [];
  let extras = {};
  let statusFilter = 'open';
  let categoryFilter = '';
  let query = '';
  let busy = false;
  let error = '';

  const call = async (payload) => {
    const result = await request(session, payload);
    session = result.session || session;
    return result.data;
  };

  const paintDenied = () => {
    root.replaceChildren();
    const gate = el('div', 'sa-gate');
    const card = el('div', 'sa-card mg-frame');
    card.append(
      el('h1', '', 'MONSTER '),
      el('p', 'sa-lede', SUPPORT_COPY.forbidden),
    );
    card.querySelector('h1').appendChild(el('em', '', 'GATE'));
    const back = el('a', 'sa-back', 'Return to the hunt');
    back.href = gameHref();
    card.appendChild(back);
    const out = button(SUPPORT_COPY.adminSignOut);
    out.onclick = () => { signOut(); session = null; paintLogin(); };
    card.appendChild(out);
    gate.appendChild(card);
    root.appendChild(gate);
  };

  const paintLogin = (message = '') => {
    root.replaceChildren();
    const gate = el('div', 'sa-gate');
    const card = el('div', 'sa-card mg-frame');
    const h1 = el('h1');
    h1.append('MONSTER ', el('em', '', 'GATE'));
    card.append(h1, el('p', 'sa-lede', SUPPORT_COPY.adminLede));
    const form = el('form');
    form.novalidate = true;
    const emailLab = el('label', 'wg-label', 'Email');
    emailLab.htmlFor = 'sa-email';
    const email = el('input', 'account-input');
    email.id = 'sa-email';
    email.type = 'email';
    email.autocomplete = 'username';
    email.required = true;
    const passLab = el('label', 'wg-label', 'Password');
    passLab.htmlFor = 'sa-password';
    const pass = el('input', 'account-input');
    pass.id = 'sa-password';
    pass.type = 'password';
    pass.autocomplete = 'current-password';
    pass.required = true;
    const err = el('p', 'sa-error', message);
    err.id = 'sa-login-error';
    const submit = button(SUPPORT_COPY.adminOpen, 'start');
    submit.type = 'submit';
    form.append(emailLab, email, passLab, pass, err, submit);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      submit.disabled = true;
      try {
        session = await signIn(email.value, pass.value);
        await enterDesk();
      } catch (e) {
        err.textContent = e.message || SUPPORT_COPY.unauthorized;
        submit.disabled = false;
      }
    };
    const back = el('a', 'sa-back', 'Return to the hunt');
    back.href = gameHref();
    card.append(form, back);
    gate.appendChild(card);
    root.appendChild(gate);
  };

  async function loadQueue() {
    const payload = { op: 'staff_list', limit: 50, offset: 0 };
    if (statusFilter) payload.status = statusFilter;
    if (categoryFilter) payload.category = categoryFilter;
    if (query) payload.q = query.slice(0, 64);
    const data = await call(payload);
    tickets = Array.isArray(data.tickets) ? data.tickets : [];
    total = Number(data.total) || tickets.length;
  }

  async function openTicket(ticketId) {
    const data = await call({ op: 'staff_get', ticketId });
    current = data.ticket;
    messages = playerVisibleMessages(data.messages);
    extras = {
      playerEmail: data.playerEmail || current?.playerEmail || '',
      hunterName: data.hunterName || current?.hunterName || '',
      membershipExpiresAt: data.membershipExpiresAt || '',
      reportedUser: data.reportedUser || null,
    };
  }

  function paintDesk() {
    root.replaceChildren();
    const shell = el('div', 'sa-shell');
    const top = el('header', 'sa-top');
    const h1 = el('h1');
    h1.append('MONSTER ', el('em', '', 'GATE'), el('span', '', ' · desk'));
    top.appendChild(h1);
    top.appendChild(el('span', 'sa-who', session?.email || ''));
    const out = button(SUPPORT_COPY.adminSignOut, 'mg-btn ghost');
    out.onclick = () => { signOut(); session = null; paintLogin(); };
    top.appendChild(out);
    shell.appendChild(top);

    if (!current) {
      const filters = el('div', 'sa-filters');
      const statusLab = el('label', '', SUPPORT_COPY.adminStatus);
      const statusSel = optionSelect(STATUSES, STAFF_STATUS_LABELS, statusFilter, 'Any status');
      statusLab.appendChild(statusSel);
      const catLab = el('label', '', 'Topic');
      const catSel = optionSelect(CATEGORIES, CATEGORY_LABELS, categoryFilter, 'Any topic');
      catLab.appendChild(catSel);
      const qLab = el('label', '', SUPPORT_COPY.adminSearch);
      const q = el('input');
      q.type = 'search';
      q.value = query;
      q.maxLength = 64;
      qLab.appendChild(q);
      const apply = button(SUPPORT_COPY.adminApply);
      apply.onclick = async () => {
        statusFilter = statusSel.value;
        categoryFilter = catSel.value;
        query = q.value.trim();
        error = '';
        try {
          await loadQueue();
          paintDesk();
        } catch (e) {
          error = e.message || SUPPORT_COPY.unavailable;
          paintDesk();
        }
      };
      filters.append(statusLab, catLab, qLab, apply);
      shell.appendChild(filters);
    }

    const stage = el('div', 'sa-stage');
    if (error) stage.appendChild(el('p', 'sa-error', error));
    if (current) paintTicket(stage);
    else paintQueue(stage);
    shell.appendChild(stage);
    root.appendChild(shell);
  }

  function paintQueue(stage) {
    if (!tickets.length) {
      stage.appendChild(el('p', 'sa-empty', SUPPORT_COPY.adminEmpty));
      return;
    }
    const list = el('div', 'sa-list');
    for (const ticket of tickets) {
      const row = el('button', 'sa-row');
      row.appendChild(el('b', '', ticket.subject || ''));
      const pri = PRIORITY_LABELS[ticket.priority] || ticket.priority;
      const priClass = ticket.priority === 'urgent' || ticket.priority === 'high' ? `sa-pri-${ticket.priority}` : '';
      row.appendChild(el('small', priClass, `${STAFF_STATUS_LABELS[ticket.status] || ticket.status} · ${pri} · ${CATEGORY_LABELS[ticket.category] || ticket.category}`));
      const who = [ticket.playerEmail, ticket.hunterName].filter(Boolean).join(' · ');
      if (who) row.appendChild(el('small', '', who));
      row.appendChild(el('small', '', when(ticket.updatedAt || ticket.lastPlayerMsgAt)));
      row.onclick = async () => {
        error = '';
        try {
          await openTicket(ticket.id);
          paintDesk();
        } catch (e) {
          error = e.message || SUPPORT_COPY.unavailable;
          paintDesk();
        }
      };
      list.appendChild(row);
    }
    if (total) list.appendChild(el('p', 'sa-empty', `${tickets.length} of ${total}`));
    stage.appendChild(list);
  }

  function paintTicket(stage) {
    const back = button(SUPPORT_COPY.adminBack, 'mg-btn ghost');
    back.onclick = async () => {
      current = null;
      messages = [];
      extras = {};
      try {
        await loadQueue();
      } catch (e) {
        error = e.message || SUPPORT_COPY.unavailable;
      }
      paintDesk();
    };
    stage.appendChild(back);
    stage.appendChild(el('h2', '', current.subject || SUPPORT_COPY.adminTitle));
    const facts = el('div', 'sa-facts');
    facts.appendChild(el('p', '', `${SUPPORT_COPY.adminPlayer}: ${extras.playerEmail || '—'}`));
    facts.appendChild(el('p', '', `${SUPPORT_COPY.adminHunter}: ${extras.hunterName || '—'}`));
    if (extras.membershipExpiresAt) {
      facts.appendChild(el('p', '', `${SUPPORT_COPY.adminPass}: ${when(extras.membershipExpiresAt)}`));
    }
    if (extras.reportedUser) {
      const reported = extras.reportedUser;
      facts.appendChild(el('p', '', `${SUPPORT_COPY.adminReported}: ${reported.hunterName || reported.email || reported.id}`));
    }
    stage.appendChild(facts);

    const thread = el('div', 'sa-thread');
    for (const msg of playerVisibleMessages(messages)) {
      const card = el('article', msg.isStaff ? 'sa-msg staff' : 'sa-msg');
      const who = el('header');
      who.append(
        el('span', '', msg.isStaff ? SUPPORT_COPY.staff : SUPPORT_COPY.you),
        el('time', '', when(msg.createdAt)),
      );
      card.append(who, el('p', '', msg.body || ''));
      thread.appendChild(card);
    }
    stage.appendChild(thread);

    const tools = el('div', 'sa-compose');
    const statusLab = el('label', '', SUPPORT_COPY.adminStatus);
    const statusSel = optionSelect(STATUSES, STAFF_STATUS_LABELS, current.status);
    statusLab.appendChild(statusSel);
    const priLab = el('label', '', SUPPORT_COPY.adminPriority);
    const priSel = optionSelect(PRIORITIES, PRIORITY_LABELS, current.priority);
    priLab.appendChild(priSel);
    const saveMeta = button('Save status');
    saveMeta.onclick = async () => {
      if (busy) return;
      busy = true;
      saveMeta.disabled = true;
      try {
        if (statusSel.value !== current.status) {
          await call({ op: 'staff_set_status', ticketId: current.id, status: statusSel.value });
        }
        if (priSel.value !== current.priority) {
          await call({ op: 'staff_set_priority', ticketId: current.id, priority: priSel.value });
        }
        await openTicket(current.id);
        busy = false;
        paintDesk();
      } catch (e) {
        busy = false;
        error = e.message || SUPPORT_COPY.unavailable;
        paintDesk();
      }
    };
    const area = el('textarea');
    area.maxLength = 4000;
    area.placeholder = SUPPORT_COPY.adminReply;
    const send = button(SUPPORT_COPY.adminReply);
    send.onclick = async () => {
      const body = area.value.trim();
      if (!body || busy) return;
      busy = true;
      send.disabled = true;
      try {
        await call({ op: 'staff_reply', ticketId: current.id, body });
        area.value = '';
        await openTicket(current.id);
        busy = false;
        paintDesk();
      } catch (e) {
        busy = false;
        error = e.message || SUPPORT_COPY.unavailable;
        paintDesk();
      }
    };
    tools.append(statusLab, priLab, saveMeta, area, send);
    stage.appendChild(tools);
  }

  async function enterDesk() {
    if (!session?.accessToken) {
      paintLogin(SUPPORT_COPY.unauthorized);
      return { mode: 'login' };
    }
    root.replaceChildren(el('p', 'sa-lede', SUPPORT_COPY.loadAdmin));
    try {
      const probeResult = await probe(session);
      session = probeResult.session || session;
      if (!probeResult.staff) {
        paintDenied();
        return { mode: 'denied' };
      }
      await loadQueue();
      paintDesk();
      return { mode: 'desk' };
    } catch (e) {
      if (e.code === 'unauthorized') {
        paintLogin(e.message || SUPPORT_COPY.unauthorized);
        return { mode: 'login' };
      }
      paintLogin(e.message || SUPPORT_COPY.unavailable);
      return { mode: 'login' };
    }
  }

  if (!session) {
    paintLogin();
    return { mode: 'login' };
  }
  return enterDesk();
}

if (typeof document !== 'undefined' && document.getElementById('support-admin-root') && !document.documentElement.dataset.mgSupportAdminTest) {
  bootSupportAdminPage().catch(() => {});
}


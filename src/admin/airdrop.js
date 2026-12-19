/**
 * Airdrop (Accounts page, guild master only): pick accounts, pick which of their characters, pick items, send.
 * The items go straight into each character's bag, even a full one: the bag holds them past its 40 slots until the
 * hunter makes room, and its size never changes (supabase/functions/_shared/airdrop.js has the rules, which the
 * preview here runs too). Sending signs those players out, as an edit does, so a device still playing cannot save
 * over the airdrop.
 *
 * This screen owns its own DOM, so the ledger's live refresh never redraws it mid-choice.
 */
import { loadHunter, sendAirdrop } from './api.js';
import { AIRDROP_LIMITS, applyAirdrop, describeAirdrop, sanitizeAirdropItems } from '../../supabase/functions/_shared/airdrop.js';
import { EDIT_LIMITS } from '../../supabase/functions/_shared/adminEdit.js';
import { esc } from './view.js';

let dataPromise = null;
function loadData() {
  if (!dataPromise) {
    dataPromise = Promise.all([import('../data/catalog.js'), import('../data/gathering.js'), import('../systems/stacks.js')])
      .then(([cat, gather, stacks]) => ({
        gear: new Map(cat.GEAR.map((g) => [g.id, g])),
        goods: gather.GOODS,
        materials: cat.MATERIALS,
        bagSlotsFrom: stacks.bagSlotsFrom,
        bagSlots: stacks.BAG_SLOTS,
      }));
  }
  return dataPromise;
}

const KIND_LABEL = { gear: 'Gear', goods: 'Goods', materials: 'Monster parts' };
const title = (id) => String(id).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Opens the airdrop panel. `accounts` is [{ userId, email }]. */
export async function openAirdrop(session, accounts, { onSent } = {}) {
  document.querySelector('.ed-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'ed-overlay';
  overlay.innerHTML = '<div class="ed ad mg-frame" role="dialog" aria-modal="true" aria-label="Airdrop"><p class="empty">Opening the airdrop…</p></div>';
  document.body.append(overlay);
  const root = overlay.firstElementChild;
  const st = {
    data: null, query: '', picked: new Map(), items: [], add: { kind: 'goods', name: '', n: 1 },
    busy: false, msg: '', bad: false, sent: null,
  };
  const dirty = () => !st.sent && (st.items.length > 0 || st.picked.size > 0);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (!dirty() || confirm('Close the airdrop without sending it?')) close();
  };
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay && !dirty()) close(); });

  try {
    st.data = await loadData();
  } catch {
    root.innerHTML = '<p class="empty">The item list could not be loaded.</p>';
    return;
  }
  const d = st.data;
  const list = (accounts || []).filter((a) => a && a.userId).sort((a, b) => String(a.email).localeCompare(String(b.email)));

  const nameOf = (kind, id) => (kind === 'gear' ? d.gear.get(id)?.name : kind === 'goods' ? d.goods[id]?.name : d.materials[id]?.name) || title(id);
  const pool = (kind) => (kind === 'gear' ? [...d.gear.values()].map((g) => [g.id, g.name])
    : kind === 'goods' ? Object.values(d.goods).map((g) => [g.id, g.name])
      : Object.entries(d.materials).map(([id, m]) => [id, m.name]));
  const idFromName = (kind, text) => {
    const want = String(text || '').trim().toLowerCase();
    if (!want) return '';
    return (pool(kind).find(([id, name]) => String(name).toLowerCase() === want || id.toLowerCase() === want) || [''])[0];
  };
  const bagUsed = (hunt) => {
    const h = hunt || {};
    const stored = (Array.isArray(h.storage) ? h.storage : []).filter((s) => s && s.k === 'gear').map((s) => s.id);
    const worn = [h.weapon, ...Object.values(h.armor || {})].filter((id) => typeof id === 'string' && id);
    return d.bagSlotsFrom({ goods: h.goods || {}, materials: h.materials || {}, crafted: h.crafted || {}, storedGear: stored, worn });
  };
  const items = () => sanitizeAirdropItems(st.items) || [];
  const targets = () => [...st.picked].map(([userId, p]) => ({ userId, charIds: [...p.on] })).filter((t) => t.charIds.length);
  const charCount = () => targets().reduce((n, t) => n + t.charIds.length, 0);

  async function pick(userId) {
    if (st.picked.has(userId)) { st.picked.delete(userId); render(); return; }
    if (st.picked.size >= AIRDROP_LIMITS.accounts) { st.msg = `Up to ${AIRDROP_LIMITS.accounts} accounts at a time.`; st.bad = true; render(); return; }
    const entry = { loading: true, error: '', chars: [], on: new Set() };
    st.picked.set(userId, entry);
    render();
    try {
      const result = await loadHunter(session, userId);
      const chars = Array.isArray(result.hunter?.progress?.roster?.chars) ? result.hunter.progress.roster.chars : [];
      entry.chars = chars.filter((c) => c && c.id).map((c) => ({ id: c.id, name: c.name || 'Hunter', hunt: c.hunt || {} }));
      // With one character there is nothing to choose: it is ticked.
      if (entry.chars.length === 1) entry.on.add(entry.chars[0].id);
    } catch (err) {
      entry.error = err.message || 'This account could not be opened.';
    } finally {
      entry.loading = false;
      if (st.picked.get(userId) === entry) render();
    }
  }

  const preview = (hunt) => {
    const it = items();
    const before = bagUsed(hunt);
    if (!it.length) return `<small>Bag ${before} / ${d.bagSlots}</small>`;
    const done = applyAirdrop(hunt, it, 0);
    const after = bagUsed(done.hunt);
    const over = after - d.bagSlots;
    const skip = done.skipped.length ? ` · already owns ${esc(describeAirdrop(done.skipped, nameOf).join(', '))}` : '';
    return `<small class="${over > 0 ? 'ad-over' : ''}">Bag ${before} → ${after} / ${d.bagSlots}${over > 0 ? ` · ${over} over, held until room is made` : ''}${skip}</small>`;
  };

  function render() {
    const q = st.query.trim().toLowerCase();
    const shown = list.filter((a) => !q || String(a.email || '').toLowerCase().includes(q)).slice(0, 60);
    const accountRows = shown.length
      ? shown.map((a) => `<label class="ad-acct${st.picked.has(a.userId) ? ' on' : ''}"><input type="checkbox" data-ad-acct="${esc(a.userId)}"${st.picked.has(a.userId) ? ' checked' : ''} /> <span>${esc(a.email || a.userId)}</span></label>`).join('')
      : '<p class="empty">No account matches.</p>';
    const pickedHtml = st.picked.size
      ? [...st.picked].map(([userId, p]) => {
        const email = list.find((a) => a.userId === userId)?.email || userId;
        const body = p.loading ? '<p class="empty">Opening…</p>'
          : p.error ? `<p class="empty">${esc(p.error)}</p>`
            : p.chars.length ? p.chars.map((c) => `<label class="ed-row ad-char"><span><input type="checkbox" data-ad-char="${esc(c.id)}" data-user="${esc(userId)}"${p.on.has(c.id) ? ' checked' : ''} /> <b>${esc(c.name)}</b></span>${preview(c.hunt)}</label>`).join('')
              : '<p class="empty">This account has not made a hunter.</p>';
        return `<div class="ad-picked"><header><b>${esc(email)}</b><button type="button" class="icon" data-ad-drop="${esc(userId)}" aria-label="Remove ${esc(email)}">×</button></header>${body}</div>`;
      }).join('')
      : '<p class="empty">Tick accounts on the left to choose their characters.</p>';
    const itemRows = st.items.length
      ? st.items.map((it, i) => `<div class="ed-row"><span>${esc(nameOf(it.kind, it.id))} <small>${esc(KIND_LABEL[it.kind])}</small></span>
          ${it.kind === 'gear' ? '<small>1</small>' : `<input class="ed-in" type="number" inputmode="numeric" min="1" max="${EDIT_LIMITS.stack}" value="${it.n}" data-ad-n="${i}" aria-label="Amount of ${esc(nameOf(it.kind, it.id))}" />`}
          <button type="button" class="icon" data-ad-unitem="${i}" aria-label="Remove ${esc(nameOf(it.kind, it.id))}">×</button></div>`).join('')
      : '<p class="empty">No items yet.</p>';
    const options = pool(st.add.kind).map(([, name]) => `<option value="${esc(name)}"></option>`).join('');
    const n = charCount();
    const ready = n > 0 && items().length > 0 && !st.busy;
    const sent = st.sent ? `<section class="ed-sec wide ad-result"><h3>Sent</h3>${st.sent.map((a) => {
      const email = a.email || list.find((x) => x.userId === a.userId)?.email || a.userId;
      if (a.error) return `<p class="ed-msg bad"><b>${esc(email)}</b>: ${esc(a.error)}</p>`;
      return (a.results || []).map((r) => {
        if (r.missing) return `<p class="ed-msg bad"><b>${esc(email)}</b>: a character is no longer on this account.</p>`;
        const got = r.given.length ? describeAirdrop(r.given, nameOf).join(', ') : 'nothing new';
        const skip = r.skipped.length ? ` · skipped ${describeAirdrop(r.skipped, nameOf).join(', ')} (${r.skipped.map((s) => (s.why === 'owned' ? 'already owned' : 'stack full')).join(', ')})` : '';
        const world = r.given.length && r.worldRaised === false ? ' · the World 1 record could not be raised (the bag has it; the Exchange may not yet)' : '';
        return `<p class="ed-msg${world ? ' bad' : ''}"><b>${esc(email)} · ${esc(r.name || r.charId)}</b>: ${esc(got)}${esc(skip)}${esc(world)}</p>`;
      }).join('');
    }).join('')}</section>` : '';

    root.innerHTML = `<header class="ed-head">
        <div><b>Airdrop</b><small>Send items straight into hunters' bags. A full bag still takes them.</small></div>
        <button type="button" class="icon" data-ad-close aria-label="Close">×</button>
      </header>
      <div class="ed-body">
        <section class="ed-sec"><h3>1 · Accounts <small>${st.picked.size}</small></h3>
          <input class="ed-in ad-search" type="search" placeholder="Search by email" value="${esc(st.query)}" data-ad-q autocomplete="off" spellcheck="false" aria-label="Search accounts" />
          <div class="ad-accts">${accountRows}</div>
          ${list.length > shown.length ? `<p class="ed-note">${shown.length} of ${list.length} shown: search to narrow.</p>` : ''}
        </section>
        <section class="ed-sec"><h3>2 · Characters <small>${n}</small></h3>${pickedHtml}</section>
        <section class="ed-sec"><h3>3 · Items <small>${st.items.length}</small></h3>
          ${itemRows}
          <div class="ed-add ad-add">
            <select class="ed-in" data-ad-kind aria-label="Kind of item">${Object.entries(KIND_LABEL).map(([k, label]) => `<option value="${k}"${k === st.add.kind ? ' selected' : ''}>${label}</option>`).join('')}</select>
            <input class="ed-in" list="ad-list" placeholder="Item name…" value="${esc(st.add.name)}" data-ad-name autocomplete="off" spellcheck="false" aria-label="Item name" />
            <datalist id="ad-list">${options}</datalist>
            ${st.add.kind === 'gear' ? '' : `<input class="ed-in ad-n" type="number" inputmode="numeric" min="1" max="${EDIT_LIMITS.stack}" value="${st.add.n}" data-ad-addn aria-label="Amount" />`}
            <button type="button" class="act" data-ad-add>Add</button>
          </div>
          <p class="ed-note">Counts are added to what each character has. A hunter owns one of each gear piece, so gear they already own is skipped. The bag stays ${d.bagSlots} slots: an airdrop can fill it past that, and it is back to normal once the hunter puts items away.</p>
        </section>
        ${sent}
      </div>
      <footer class="ed-save">
        <div class="ed-changes">${n && items().length
          ? `<b>${items().length} item${items().length === 1 ? '' : 's'}</b> to <b>${n} character${n === 1 ? '' : 's'}</b> on ${targets().length} account${targets().length === 1 ? '' : 's'}.`
          : 'Choose characters and items.'}</div>
        ${st.msg ? `<p class="ed-msg${st.bad ? ' bad' : ''}" role="status">${esc(st.msg)}</p>` : ''}
        <button type="button" class="act primary" data-ad-send ${ready ? '' : 'disabled'}>${st.busy ? 'Sending…' : 'Send airdrop'}</button>
      </footer>`;
  }

  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.adQ !== undefined) {
      st.query = t.value;
      const at = t.selectionStart;
      render();
      const again = root.querySelector('[data-ad-q]');
      again?.focus();
      try { again?.setSelectionRange(at, at); } catch { /* search inputs in some browsers */ }
    } else if (t.dataset.adName !== undefined) st.add.name = t.value;
  });

  root.addEventListener('change', (e) => {
    const t = e.target;
    st.msg = '';
    if (t.dataset.adAcct) { pick(t.dataset.adAcct); return; }
    if (t.dataset.adChar) {
      const p = st.picked.get(t.dataset.user);
      if (p) { if (t.checked) p.on.add(t.dataset.adChar); else p.on.delete(t.dataset.adChar); }
    } else if (t.dataset.adKind !== undefined) { st.add.kind = t.value; st.add.name = ''; }
    else if (t.dataset.adAddn !== undefined) st.add.n = Math.min(EDIT_LIMITS.stack, Math.max(1, Math.floor(Number(t.value)) || 1));
    else if (t.dataset.adN != null) {
      const it = st.items[Number(t.dataset.adN)];
      if (it) it.n = Math.min(EDIT_LIMITS.stack, Math.max(1, Math.floor(Number(t.value)) || 1));
    } else return;
    render();
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.adClose !== undefined) {
      if (!dirty() || confirm('Close the airdrop without sending it?')) close();
      return;
    }
    st.msg = '';
    if (b.dataset.adDrop) st.picked.delete(b.dataset.adDrop);
    else if (b.dataset.adUnitem != null) st.items.splice(Number(b.dataset.adUnitem), 1);
    else if (b.dataset.adAdd !== undefined) {
      const id = idFromName(st.add.kind, root.querySelector('[data-ad-name]')?.value);
      if (!id) { st.msg = 'Pick a name from the list.'; st.bad = true; }
      else if (st.items.length >= AIRDROP_LIMITS.items && !st.items.some((it) => it.kind === st.add.kind && it.id === id)) { st.msg = `Up to ${AIRDROP_LIMITS.items} items at a time.`; st.bad = true; }
      else {
        const same = st.items.find((it) => it.kind === st.add.kind && it.id === id);
        if (same) same.n = st.add.kind === 'gear' ? 1 : Math.min(EDIT_LIMITS.stack, same.n + st.add.n);
        else st.items.push({ kind: st.add.kind, id, n: st.add.kind === 'gear' ? 1 : st.add.n });
        st.add.name = '';
        st.sent = null;
      }
    } else if (b.dataset.adSend !== undefined) {
      const it = items();
      const t = targets();
      if (!it.length || !t.length || st.busy) return;
      const who = t.map((x) => {
        const p = st.picked.get(x.userId);
        const email = list.find((a) => a.userId === x.userId)?.email || x.userId;
        return `${email}: ${x.charIds.map((id) => p.chars.find((c) => c.id === id)?.name || id).join(', ')}`;
      });
      if (!confirm(`Send to ${charCount()} character${charCount() === 1 ? '' : 's'}?\n\n${describeAirdrop(it, nameOf).join('\n')}\n\n${who.slice(0, 15).join('\n')}${who.length > 15 ? '\n…' : ''}\n\nThose players are signed out so the airdrop holds. They can sign straight back in.`)) return;
      st.busy = true;
      render();
      try {
        const result = await sendAirdrop(session, t, it);
        st.sent = Array.isArray(result.accounts) ? result.accounts : [];
        const failed = st.sent.filter((a) => a.error).length;
        st.bad = failed > 0;
        st.msg = failed ? `${failed} account${failed === 1 ? '' : 's'} could not be sent to. The rest were sent.` : 'Airdrop sent. Those players were signed out.';
        // Show each character's bag as it is now.
        for (const a of st.sent) {
          const p = st.picked.get(a.userId);
          if (!p || a.error) continue;
          try {
            const fresh = await loadHunter(session, a.userId);
            const chars = fresh.hunter?.progress?.roster?.chars || [];
            for (const c of p.chars) c.hunt = chars.find((x) => x && x.id === c.id)?.hunt || c.hunt;
          } catch { /* keep what is shown */ }
        }
        st.items = [];
        onSent?.();
      } catch (err) {
        st.bad = true;
        st.msg = err.message || 'The airdrop could not be sent.';
      } finally {
        st.busy = false;
      }
    } else return;
    render();
  });

  render();
}

/**
 * The hunter editor (guild master only): open one account, look through each character's save, and change it.
 * Gold, trade levels, owned gear, what is worn, goods and monster parts can be changed; the storage box and the
 * World 1 record are shown as they are.
 *
 * What is typed is kept as one edit (supabase/functions/_shared/adminEdit.js) and shown as a list of changes
 * before anything is saved. Saving signs the player out, so a device that is still playing cannot write its own
 * copy over the change. The same rules run again on the server.
 *
 * This screen owns its own DOM, so the ledger's live refresh never redraws it mid-edit.
 */
import { editHunter, loadHunter } from './api.js';
import { applyHuntEdit, describeHuntEdit, EDIT_LIMITS, sanitizeHuntEdit } from '../../supabase/functions/_shared/adminEdit.js';
import { ledgerLevels } from '../../supabase/functions/_shared/ledger.js';
import { esc } from './view.js';

let dataPromise = null;
function loadData() {
  if (!dataPromise) {
    dataPromise = Promise.all([import('../data/catalog.js'), import('../data/gathering.js')]).then(([cat, gather]) => ({
      gear: new Map(cat.GEAR.map((g) => [g.id, g])),
      materials: cat.MATERIALS,
      goods: gather.GOODS,
      slots: cat.ARMOR_SLOTS,
      slotLabel: cat.SLOT_LABEL,
      weaponLabel: cat.WEAPON_LABEL,
      skills: gather.SKILL_ORDER,
      maxLevel: gather.MAX_LEVEL,
    }));
  }
  return dataPromise;
}

const title = (id) => String(id).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const num = (v) => Number(v) || 0;
const fmt = (n) => num(n).toLocaleString('en-US');

/** Opens the editor over the ledger. `onSaved` runs after a change is stored. */
export async function openHunterEditor(session, userId, { onSaved } = {}) {
  document.querySelector('.ed-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'ed-overlay';
  overlay.innerHTML = '<div class="ed mg-frame" role="dialog" aria-modal="true" aria-label="Hunter editor"><p class="empty">Opening the hunter\'s save…</p></div>';
  document.body.append(overlay);
  const root = overlay.firstElementChild;
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (!dirty() || confirm('Close without saving these changes?')) close();
  };
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay && !dirty()) close(); });

  const st = { data: null, hunter: null, world: {}, char: 0, edit: {}, busy: false, msg: '', bad: false, add: { gear: '', goods: '', materials: '' } };
  const chars = () => (Array.isArray(st.hunter?.progress?.roster?.chars) ? st.hunter.progress.roster.chars : []);
  const current = () => chars()[st.char] || null;
  const original = () => current()?.hunt || {};
  const clean = () => sanitizeHuntEdit(st.edit);
  const working = () => { const e = clean(); return e ? applyHuntEdit(original(), e, num(original().savedAt)) : original(); };
  const changes = () => describeHuntEdit(original(), working());
  function dirty() { return !!st.hunter && changes().length > 0; }

  const take = (result) => {
    st.hunter = result.hunter;
    st.world = result.world || {};
    st.worldUnread = !!result.worldUnread;
    st.edit = {};
    if (st.char >= chars().length) st.char = 0;
  };

  try {
    const [data, result] = await Promise.all([loadData(), loadHunter(session, userId)]);
    st.data = { ...data, ...ledgerLevels() };
    take(result);
  } catch (err) {
    root.innerHTML = `<header class="ed-head"><div><b>Hunter</b></div><button type="button" class="icon" data-ed-close aria-label="Close">×</button></header><p class="empty">${esc(err.message || 'The hunter could not be opened.')}</p>`;
    root.querySelector('[data-ed-close]').addEventListener('click', close);
    return;
  }

  const nameOf = (kind, id) => {
    const d = st.data;
    if (kind === 'gear') return d.gear.get(id)?.name || title(id);
    if (kind === 'goods') return d.goods[id]?.name || title(id);
    return d.materials[id]?.name || title(id);
  };

  const countRows = (key, hunt) => {
    const all = { ...(original()[key] || {}), ...(hunt[key] || {}), ...(st.edit[key] || {}) };
    const ids = Object.keys(all).sort((a, b) => nameOf(key, a).localeCompare(nameOf(key, b)));
    if (!ids.length) return '<p class="empty">None.</p>';
    return ids.map((id) => {
      const now = num(hunt[key]?.[id]);
      const was = num(original()[key]?.[id]);
      return `<label class="ed-row${now !== was ? ' changed' : ''}"><span>${esc(nameOf(key, id))}</span>
        <input class="ed-in" type="number" inputmode="numeric" min="0" max="${EDIT_LIMITS.stack}" value="${now}" data-ed-count="${key}" data-id="${esc(id)}" aria-label="${esc(nameOf(key, id))}" /></label>`;
    }).join('');
  };

  const adder = (key, label, options) => `<div class="ed-add">
      <input class="ed-in" list="ed-list-${key}" placeholder="${label}" value="${esc(st.add[key])}" data-ed-add-in="${key}" autocomplete="off" spellcheck="false" />
      <datalist id="ed-list-${key}">${options.map(([id, name]) => `<option value="${esc(name)}" data-id="${esc(id)}"></option>`).join('')}</datalist>
      <button type="button" class="act" data-ed-add="${key}">Add</button>
    </div>`;

  function render() {
    const d = st.data;
    const c = current();
    const tabs = chars().map((ch, i) => `<button type="button" class="char-tab${i === st.char ? ' on' : ''}" data-ed-char="${i}">${esc(ch.name || 'Hunter')}</button>`).join('');
    const head = `<header class="ed-head">
        <div><b>${esc(st.hunter.email || 'Hunter')}</b><small>Save ${fmt(st.hunter.revision)} · ${chars().length} character${chars().length === 1 ? '' : 's'}</small></div>
        <button type="button" class="icon" data-ed-close aria-label="Close">×</button>
      </header>
      ${tabs ? `<div class="char-tabs">${tabs}</div>` : ''}`;
    if (!c) {
      root.innerHTML = `${head}<p class="empty">This account has not made a hunter.</p>`;
      return;
    }
    const hunt = working();
    const list = changes();
    const owned = Object.keys(hunt.crafted || {}).filter((id) => hunt.crafted[id]);
    const ownedGear = owned.map((id) => d.gear.get(id) || { id, name: title(id), type: 'other' });
    const world = st.world[c.id];

    const skills = d.skills.map((id) => {
      const level = d.levelForXp(num(hunt.xp?.[id]), id);
      const was = d.levelForXp(num(original().xp?.[id]), id);
      return `<label class="ed-row${level !== was ? ' changed' : ''}"><span>${esc(title(id))}</span>
        <input class="ed-in" type="number" inputmode="numeric" min="1" max="${d.maxLevel}" value="${level}" data-ed-skill="${id}" aria-label="${esc(title(id))} level" /></label>`;
    }).join('');

    const pick = (slot, value, options, attr) => `<label class="ed-row${(attr === 'weapon' ? (original().weapon || '') : (original().armor?.[slot] || '')) !== (value || '') ? ' changed' : ''}"><span>${esc(attr === 'weapon' ? 'Weapon' : (d.slotLabel[slot] || title(slot)))}</span>
        <select class="ed-in" ${attr === 'weapon' ? 'data-ed-weapon' : `data-ed-slot="${slot}"`}>
          <option value="">None</option>
          ${options.map((g) => `<option value="${esc(g.id)}"${g.id === value ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}
        </select></label>`;
    const worn = pick('', hunt.weapon, ownedGear.filter((g) => g.type === 'weapon'), 'weapon')
      + d.slots.map((slot) => pick(slot, hunt.armor?.[slot], ownedGear.filter((g) => g.slot === slot), 'slot')).join('');

    const gearChips = ownedGear.length
      ? ownedGear.sort((a, b) => a.name.localeCompare(b.name)).map((g) => {
        const isNew = !original().crafted?.[g.id];
        const sub = g.type === 'weapon' ? (d.weaponLabel[g.wtype] || 'Weapon') : (d.slotLabel[g.slot] || 'Gear');
        return `<span class="ed-chip${isNew ? ' changed' : ''}"><b>${esc(g.name)}</b><small>${esc(sub)}</small>${g.id === 'knife' ? '' : `<button type="button" data-ed-take="${esc(g.id)}" aria-label="Take ${esc(g.name)}">×</button>`}</span>`;
      }).join('')
      : '<p class="empty">No gear.</p>';
    const taken = Object.keys(original().crafted || {}).filter((id) => original().crafted[id] && !hunt.crafted?.[id])
      .map((id) => `<span class="ed-chip gone"><b>${esc(nameOf('gear', id))}</b><small>taken</small><button type="button" data-ed-give="${esc(id)}" aria-label="Give back">↺</button></span>`).join('');

    const stored = (Array.isArray(hunt.storage) ? hunt.storage : []).filter(Boolean);
    const storage = stored.length
      ? `<ul class="ed-store">${stored.slice(0, 300).map((s) => `<li><span>${esc(nameOf(s.k === 'gear' ? 'gear' : s.k === 'part' ? 'materials' : 'goods', s.id))}</span><b>${s.k === 'gear' ? '' : fmt(s.n)}</b></li>`).join('')}</ul>`
      : '<p class="empty">The storage box is empty.</p>';

    const worldHtml = st.worldUnread
      ? '<p class="empty">The World 1 record could not be read.</p>'
      : world
        ? `<dl class="facts"><div><dt>Gold balance</dt><dd>${fmt(world.gold)}</dd></div><div><dt>Zone</dt><dd>${esc(world.zone || '—')}</dd></div><div><dt>Last seen</dt><dd>${esc(world.lastSeen ? new Date(world.lastSeen).toLocaleString() : '—')}</dd></div><div><dt>Gear won</dt><dd>${esc(Object.keys(world.crafted || {}).map((id) => nameOf('gear', id)).join(', ') || '—')}</dd></div></dl>`
        : '<p class="empty">This character has not entered World 1.</p>';

    const gearOptions = [...d.gear.values()].filter((g) => !hunt.crafted?.[g.id]).map((g) => [g.id, g.name]);
    const goodOptions = Object.values(d.goods).map((g) => [g.id, g.name]);
    const partOptions = Object.entries(d.materials).map(([id, m]) => [id, m.name]);

    root.innerHTML = `${head}
      <div class="ed-body">
        <section class="ed-sec"><h3>Purse</h3>
          <label class="ed-row${num(hunt.gold) !== num(original().gold) ? ' changed' : ''}"><span>Gold</span>
            <input class="ed-in" type="number" inputmode="numeric" min="0" max="${EDIT_LIMITS.gold}" value="${num(hunt.gold)}" data-ed-gold aria-label="Gold" /></label>
          <h3>Worn</h3>${worn}
        </section>
        <section class="ed-sec"><h3>Levels</h3>${skills}
          <p class="ed-note">A level can be raised. Lowered levels come back from the player's own device.</p>
        </section>
        <section class="ed-sec wide"><h3>Gear owned <small>${ownedGear.length}</small></h3>
          <div class="ed-chips">${gearChips}${taken}</div>
          ${adder('gear', 'Give gear…', gearOptions)}
        </section>
        <section class="ed-sec"><h3>Goods</h3>${countRows('goods', hunt)}${adder('goods', 'Add goods…', goodOptions)}</section>
        <section class="ed-sec"><h3>Monster parts</h3>${countRows('materials', hunt)}${adder('materials', 'Add parts…', partOptions)}</section>
        <section class="ed-sec"><h3>Storage box <small>${stored.length}</small></h3>${storage}</section>
        <section class="ed-sec"><h3>World 1 record</h3>${worldHtml}</section>
      </div>
      <footer class="ed-save">
        <div class="ed-changes">${list.length
          ? `<b>${list.length} change${list.length === 1 ? '' : 's'}:</b> ${esc(list.slice(0, 12).join(' · '))}${list.length > 12 ? ' …' : ''}`
          : 'No changes yet.'}</div>
        ${st.msg ? `<p class="ed-msg${st.bad ? ' bad' : ''}" role="status">${esc(st.msg)}</p>` : ''}
        <button type="button" class="act quiet" data-ed-reset ${list.length && !st.busy ? '' : 'disabled'}>Undo all</button>
        <button type="button" class="act primary" data-ed-save ${list.length && !st.busy ? '' : 'disabled'}>${st.busy ? 'Saving…' : 'Save changes'}</button>
      </footer>`;
  }

  const idFromName = (key, text) => {
    const d = st.data;
    const want = String(text || '').trim().toLowerCase();
    if (!want) return '';
    const pool = key === 'gear' ? [...d.gear.values()].map((g) => [g.id, g.name])
      : key === 'goods' ? Object.values(d.goods).map((g) => [g.id, g.name])
        : Object.entries(d.materials).map(([id, m]) => [id, m.name]);
    return (pool.find(([id, name]) => name.toLowerCase() === want || id.toLowerCase() === want) || [''])[0];
  };

  const setCrafted = (id, owned) => {
    const had = !!original().crafted?.[id];
    st.edit.crafted = { ...(st.edit.crafted || {}) };
    if (had === owned) delete st.edit.crafted[id];
    else st.edit.crafted[id] = owned;
  };

  root.addEventListener('change', (e) => {
    const t = e.target;
    st.msg = '';
    if (t.dataset.edGold !== undefined) st.edit.gold = t.value;
    else if (t.dataset.edSkill) {
      const level = Math.min(st.data.maxLevel, Math.max(1, Math.floor(num(t.value)) || 1));
      const was = st.data.levelForXp(num(original().xp?.[t.dataset.edSkill]), t.dataset.edSkill);
      st.edit.xp = { ...(st.edit.xp || {}) };
      // Putting a level back to what it was keeps the exact XP rather than rounding it down to the level's start.
      if (level === was) delete st.edit.xp[t.dataset.edSkill];
      else st.edit.xp[t.dataset.edSkill] = st.data.xpForLevel(level, t.dataset.edSkill);
    } else if (t.dataset.edCount) st.edit[t.dataset.edCount] = { ...(st.edit[t.dataset.edCount] || {}), [t.dataset.id]: t.value };
    else if (t.dataset.edWeapon !== undefined) st.edit.weapon = t.value || null;
    else if (t.dataset.edSlot) st.edit.armor = { ...(st.edit.armor || {}), [t.dataset.edSlot]: t.value || null };
    else if (t.dataset.edAddIn) { st.add[t.dataset.edAddIn] = t.value; return; }
    else return;
    render();
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.edClose !== undefined) {
      if (!dirty() || confirm('Close without saving these changes?')) close();
      return;
    }
    if (b.dataset.edChar != null) {
      const next = Number(b.dataset.edChar) || 0;
      if (next !== st.char && dirty() && !confirm('Leave this character without saving these changes?')) return;
      st.char = next;
      st.edit = {};
      st.msg = '';
    } else if (b.dataset.edTake) setCrafted(b.dataset.edTake, false);
    else if (b.dataset.edGive) setCrafted(b.dataset.edGive, true);
    else if (b.dataset.edAdd) {
      const key = b.dataset.edAdd;
      const input = root.querySelector(`[data-ed-add-in="${key}"]`);
      const id = idFromName(key, input?.value);
      st.msg = id ? '' : 'Pick a name from the list.';
      st.bad = !id;
      if (id) {
        st.add[key] = '';
        if (key === 'gear') setCrafted(id, true);
        else st.edit[key] = { ...(st.edit[key] || {}), [id]: Math.max(1, num(working()[key]?.[id])) };
      }
    } else if (b.dataset.edReset !== undefined) { st.edit = {}; st.msg = ''; }
    else if (b.dataset.edSave !== undefined) {
      const edit = clean();
      const list = changes();
      const c = current();
      if (!edit || !list.length || st.busy) return;
      if (!confirm(`Change ${c.name}?\n\n${list.slice(0, 20).join('\n')}${list.length > 20 ? '\n…' : ''}\n\nThe player is signed out so the change holds. They can sign straight back in.`)) return;
      st.busy = true;
      st.msg = '';
      render();
      try {
        const result = await editHunter(session, st.hunter.userId, c.id, edit, st.hunter.revision);
        take(result);
        st.bad = result.worldCapped === false;
        st.msg = result.worldCapped === false
          ? 'Saved, but the World 1 record could not be updated: numbers that were lowered may come back when they enter World 1. Save the change again to retry.'
          : `Saved ${(result.changes || []).length} change${(result.changes || []).length === 1 ? '' : 's'}. The player was signed out.`;
        onSaved?.();
      } catch (err) {
        st.bad = true;
        st.msg = err.message || 'The change could not be saved.';
        // A save that moved on underneath: show the newest copy so the next try starts from it.
        if (/saved (since|at the same moment)/.test(st.msg)) {
          try { const keep = st.edit; take(await loadHunter(session, st.hunter.userId)); st.edit = keep; } catch { /* keep what is shown */ }
        }
      } finally {
        st.busy = false;
      }
    } else return;
    render();
  });

  render();
}

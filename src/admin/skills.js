/**
 * The Skills page: the guild master sets, for every skill, how much XP each level takes, what each level opens
 * (ores, trees, fish, bars, arrows, enchantments, cooking) and what every combat level gives. It is saved in the
 * balance document's `skills` section (cleanSkills in supabase/functions/_shared/statBounds.js). Every game and the
 * World 1 server apply it with the rest of the document (src/data/statOverrides.js applySkills), so every hunter
 * sees the same levels and the server refuses a rock, tree or fishing spot below its new level.
 *
 * The admin page never applies the document, so the game's own objects here still hold the built-in values: they
 * are what every input shows as its default.
 */
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { esc } from './view.js';
import { LEVEL_SKILLS, SKILL_ORDER } from '../data/gathering.js';
import { SKILL_RATES } from '../data/combatStats.js';
import { skillUnlockTargets, unlockLevelOf } from '../data/statOverrides.js';
import {
  BUILT_IN_XP, SKILL_MAX_LEVEL, SKILL_RATE_FIELDS, UNLOCK_LEVEL, XP_STEP,
  cleanSkills, countSkills, describeStatChanges, sanitizeStatOverrides, skillXpTable,
} from '../../supabase/functions/_shared/statBounds.js';

const BASE_RATES = JSON.parse(JSON.stringify(SKILL_RATES));
const builtInStep = (level) => BUILT_IN_XP[level - 1] - BUILT_IN_XP[level - 2];
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const LEVELS = Array.from({ length: SKILL_MAX_LEVEL - 1 }, (_, i) => i + 2);
const PREVIEW_LEVELS = [1, 10, 25, 50, 99];
const SECTIONS = ['xp', 'unlocks', 'rates'];

const NOTES = {
  smithing: 'A bar\'s level also opens that metal\'s arrowheads and moves every piece forged from it by the same number of levels (a helm stays a few levels before its platebody). A piece\'s own level on the Balance page still wins.',
  fletching: 'Arrows open at their metal\'s Smithing level unless given their own here.',
  weaving: 'A sheep\'s level also opens the wool, cloth and robes of that breed, and a fur\'s level its gloves, hat and cape, moved by the same number of levels. A piece\'s own level on the Balance page still wins.',
  leatherworking: 'A hide\'s level also opens both blueprints cut from its leather and moves their armor by the same number of levels. A piece\'s own level on the Balance page still wins.',
  cooking: 'At 1 a catch can be cooked by anyone, as before. Raise it to make hunters train Cooking first.',
  firemaking: 'The level to light a fire from each kind of log.',
};

/** An empty draft row for every skill. */
function emptyDraft() {
  return Object.fromEntries(SKILL_ORDER.map((id) => [id, { xp: {}, unlocks: {}, rates: {} }]));
}

/** The saved section as a draft: every value the guild master set, per skill. */
function draftOf(doc) {
  const out = emptyDraft();
  for (const [id, row] of Object.entries(cleanSkills(doc?.skills))) {
    if (!out[id]) continue;
    for (const part of SECTIONS) Object.assign(out[id][part], row[part] || {});
  }
  return out;
}

/** The draft as a `skills` section: empty parts and skills left out. */
function sectionOf(draft) {
  const out = {};
  for (const id of SKILL_ORDER) {
    const row = {};
    for (const part of SECTIONS) if (Object.keys(draft[id][part]).length) row[part] = { ...draft[id][part] };
    if (Object.keys(row).length) out[id] = row;
  }
  return cleanSkills(out);
}

/** How many values differ between two `skills` sections. */
function diffCount(a, b) {
  let n = 0;
  for (const id of SKILL_ORDER) {
    for (const part of SECTIONS) {
      const x = a?.[id]?.[part] || {};
      const y = b?.[id]?.[part] || {};
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[key] !== y[key]) n++;
    }
  }
  return n;
}

const inRange = (v, b) => Number.isFinite(v) && v >= b.min && v <= b.max && (!b.int || Number.isInteger(v));

export async function mountSkills(stage, session, stamp) {
  const current = () => !stamp || stage.dataset.skills === stamp;
  stage.innerHTML = '<div class="skills-root pane-list"><p class="empty">Opening skill settings…</p></div>';
  const root = stage.querySelector('.skills-root');
  let server;
  try {
    server = await loadStats(session);
  } catch (err) {
    if (!current() || !root.isConnected) return;
    root.innerHTML = `<p class="empty">${esc(err.message || 'Skill settings could not be loaded.')}</p>`;
    return;
  }
  if (!current() || !root.isConnected) return;
  let savedDoc = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  reportEditorVersion(root, version);
  let draft = draftOf(savedDoc);
  const ui = { sel: 'mining', saving: false, message: '', error: '', scale: 100 };

  const savedSkills = () => cleanSkills(savedDoc.skills);
  const unsaved = () => diffCount(sectionOf(draft), savedSkills());

  /** The level a target opens at when the guild master sets nothing: arrows follow their metal's (draft) Smithing level. */
  const defaultLevel = (skill, t) => {
    if (skill === 'fletching') {
      const smith = draft.smithing.unlocks[t.id];
      return Number(t.obj.fletch) || smith || t.obj.smith || 1;
    }
    return unlockLevelOf(t);
  };

  function xpTable(skill) {
    return skillXpTable(BUILT_IN_XP, draft[skill].xp);
  }

  /** What the game shows for a combat skill at a few levels, built-in and with the draft rates (put back at once). */
  function ratePreview(skill) {
    const rates = SKILL_RATES[skill];
    const keep = { ...rates };
    const texts = (values) => {
      Object.assign(rates, BASE_RATES[skill], values);
      return PREVIEW_LEVELS.map((l) => LEVEL_SKILLS[skill].effect(l));
    };
    try {
      const was = texts({});
      return texts(draft[skill].rates).map((text, i) => ({ level: PREVIEW_LEVELS[i], text, was: was[i] }));
    } finally {
      Object.assign(rates, keep);
    }
  }

  function listHtml() {
    const saved = savedSkills();
    return SKILL_ORDER.map((id) => {
      const s = LEVEL_SKILLS[id];
      const n = countSkills({ [id]: sectionOf(draft)[id] || {} });
      const pending = diffCount({ [id]: sectionOf(draft)[id] }, { [id]: saved[id] });
      const kind = SKILL_RATE_FIELDS[id] ? 'XP curve · what every level gives' : 'XP curve · what each level opens';
      return `<button type="button" class="bal-card sk-card${id === ui.sel ? ' on' : ''}" data-sk="pick" data-id="${id}">
        <span class="sk-dot" style="background:${esc(s.color)}"></span>
        <span class="bal-card-text"><b>${esc(s.name)}</b><small>${kind}</small>${pending ? `<small class="sk-pending">${pending} unsaved</small>` : ''}</span>
        <span class="bal-badge" ${n ? '' : 'hidden'} title="Values changed from the built-in game">${n}</span>
      </button>`;
    }).join('');
  }

  function xpHtml(skill) {
    const table = xpTable(skill);
    const own = draft[skill].xp;
    const rows = LEVELS.map((l) => {
      const set = own[l] != null;
      const bad = set && !inRange(own[l], XP_STEP);
      return `<tr class="bal-rec-row${set ? ' changed' : ''}${bad ? ' bad' : ''}" data-row="xp-${l}">
        <td>${l}</td>
        <td><input class="bal-rec-in sk-in" type="number" inputmode="numeric" min="${XP_STEP.min}" max="${XP_STEP.max}" step="1" data-kind="xp" data-key="${l}" value="${set ? esc(own[l]) : ''}" placeholder="${fmt(builtInStep(l))}" aria-label="XP from level ${l - 1} to ${l}" /></td>
        <td data-total="${l}">${fmt(table[l - 1])}</td>
        <td class="sk-muted">${fmt(BUILT_IN_XP[l - 1])}</td>
      </tr>`;
    }).join('');
    const top = table[SKILL_MAX_LEVEL - 1];
    return `<section class="sk-sec">
      <h4>XP for each level <small>Blank uses the built-in amount</small></h4>
      <p class="sk-note">Hunters keep the XP they have, so a cheaper curve raises their level at once and a dearer one lowers it. Quest rewards still pay the built-in amounts.</p>
      <div class="sk-tools">
        <label>Every step at <input id="sk-scale" class="bal-rec-in" type="number" min="1" max="1000" step="1" value="${esc(ui.scale)}" />% of built-in</label>
        <button type="button" class="act" data-sk="scale">Apply to every level</button>
        <button type="button" class="act quiet" data-sk="xp-reset" ${Object.keys(own).length ? '' : 'disabled'}>Back to the built-in curve</button>
      </div>
      <p class="sk-sum" data-sk="xp-sum">Level ${SKILL_MAX_LEVEL} at ${fmt(top)} XP (built-in ${fmt(BUILT_IN_XP[SKILL_MAX_LEVEL - 1])})</p>
      <div class="sk-xp-wrap"><table class="sk-table">
        <thead><tr><th>Level</th><th>XP from the level before</th><th>Total XP</th><th>Built-in total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </section>`;
  }

  function unlocksHtml(skill) {
    const targets = skillUnlockTargets(skill);
    if (!targets.length) return '';
    const own = draft[skill].unlocks;
    const groups = new Map();
    for (const t of targets) {
      if (!groups.has(t.group)) groups.set(t.group, []);
      groups.get(t.group).push(t);
    }
    const body = [...groups].map(([group, list]) => `<h5>${esc(group)}</h5>
      <table class="sk-table"><tbody>${list.sort((a, b) => unlockLevelOf(a) - unlockLevelOf(b) || a.name.localeCompare(b.name)).map((t) => {
        const set = own[t.id] != null;
        const bad = set && !inRange(own[t.id], UNLOCK_LEVEL);
        return `<tr class="bal-rec-row${set ? ' changed' : ''}${bad ? ' bad' : ''}" data-row="un-${esc(t.id)}">
          <td>${esc(t.name)}</td>
          <td><input class="bal-rec-in sk-in" type="number" inputmode="numeric" min="1" max="${SKILL_MAX_LEVEL}" step="1" data-kind="unlocks" data-key="${esc(t.id)}" value="${set ? esc(own[t.id]) : ''}" placeholder="${esc(defaultLevel(skill, t))}" aria-label="${esc(LEVEL_SKILLS[skill].name)} level for ${esc(t.name)}" /></td>
          <td class="sk-muted">Built-in ${esc(defaultLevel(skill, t))}</td>
        </tr>`;
      }).join('')}</tbody></table>`).join('');
    return `<section class="sk-sec">
      <h4>What each level opens <small>The ${esc(LEVEL_SKILLS[skill].name)} level each one needs</small></h4>
      ${NOTES[skill] ? `<p class="sk-note">${esc(NOTES[skill])}</p>` : ''}
      <div class="sk-tools"><button type="button" class="act quiet" data-sk="un-reset" ${Object.keys(own).length ? '' : 'disabled'}>Back to the built-in levels</button></div>
      ${body}
    </section>`;
  }

  function previewHtml(skill) {
    return `<table class="sk-table sk-preview"><thead><tr><th>Level</th><th>With these numbers</th><th>Built-in</th></tr></thead><tbody>${ratePreview(skill).map((p) => `<tr${p.text !== p.was ? ' class="changed"' : ''}><td>${p.level}</td><td>${esc(p.text)}</td><td class="sk-muted">${esc(p.was)}</td></tr>`).join('')}</tbody></table>`;
  }

  function ratesHtml(skill) {
    const fields = SKILL_RATE_FIELDS[skill];
    if (!fields) return '';
    const own = draft[skill].rates;
    return `<section class="sk-sec">
      <h4>What every level gives</h4>
      <p class="sk-note">These work out the bonus at every level; the skill page in the game lists it every ten levels.</p>
      <table class="sk-table"><tbody>${Object.entries(fields).map(([key, f]) => {
        const set = own[key] != null;
        const bad = set && !inRange(own[key], f);
        return `<tr class="bal-rec-row${set ? ' changed' : ''}${bad ? ' bad' : ''}" data-row="rate-${key}">
          <td>${esc(f.label)}<small class="sk-muted"> · ${f.min} to ${f.max}</small></td>
          <td><input class="bal-rec-in sk-in sk-rate" type="number" min="${f.min}" max="${f.max}" step="${f.step}" data-kind="rates" data-key="${key}" value="${set ? esc(own[key]) : ''}" placeholder="${esc(BASE_RATES[skill][key])}" aria-label="${esc(f.label)}" /></td>
          <td class="sk-muted">Built-in ${esc(BASE_RATES[skill][key])}</td>
        </tr>`;
      }).join('')}</tbody></table>
      <div class="sk-tools"><button type="button" class="act quiet" data-sk="rate-reset" ${Object.keys(own).length ? '' : 'disabled'}>Back to the built-in numbers</button></div>
      <div data-sk="rate-preview">${previewHtml(skill)}</div>
    </section>`;
  }

  function saveHtml() {
    const n = unsaved();
    return `<span class="bal-count-now">${ui.error ? `<b class="warn">${esc(ui.error)}</b>` : ui.message ? esc(ui.message) : n ? `${n} unsaved change${n === 1 ? '' : 's'}` : `Saved · version ${version}`}</span>
      <button type="button" class="act quiet" data-sk="discard"${n && !ui.saving ? '' : ' disabled'}>Discard</button>
      <button type="button" class="act" data-sk="save"${n && !ui.saving ? '' : ' disabled'}>${ui.saving ? 'Saving…' : 'Save to World 1'}</button>`;
  }

  function draw() {
    if (!root.isConnected) return;
    const s = LEVEL_SKILLS[ui.sel];
    const keepScroll = root.querySelector('.sk-xp-wrap')?.scrollTop || 0;
    root.innerHTML = `<div class="sp-top mg-frame"><b>Skills</b><span class="bal-count">${SKILL_ORDER.length} skills · ${countSkills(sectionOf(draft))} value${countSkills(sectionOf(draft)) === 1 ? "" : "s"} set</span></div>
      <div class="bal-main">
        <div class="bal-list-col"><div class="bal-list sk-list">${listHtml()}</div></div>
        <div class="bal-detail-col"><div class="bal-detail mg-frame">
          <button type="button" class="act quiet bal-back" data-sk="back">← Back</button>
          <div class="bal-hero"><span class="sk-dot big" style="background:${esc(s.color)}"></span><div class="bal-hero-text"><h3>${esc(s.name)}</h3><small>${esc(s.blurb)}</small></div></div>
          ${ratesHtml(ui.sel)}
          ${unlocksHtml(ui.sel)}
          ${xpHtml(ui.sel)}
        </div></div>
      </div>
      <div class="bal-save mg-frame">${saveHtml()}</div>`;
    const wrap = root.querySelector('.sk-xp-wrap');
    if (wrap) wrap.scrollTop = keepScroll;
  }

  /** After typing: the numbers worked out from the draft, the list and the save bar, without touching any input. */
  function refresh(input) {
    const skill = ui.sel;
    const row = input?.closest('tr');
    if (row && input) {
      const set = input.value !== '' && draft[skill][input.dataset.kind][input.dataset.key] != null;
      row.classList.toggle('changed', set);
      const bounds = input.dataset.kind === 'xp' ? XP_STEP : input.dataset.kind === 'unlocks' ? UNLOCK_LEVEL : SKILL_RATE_FIELDS[skill]?.[input.dataset.key];
      row.classList.toggle('bad', set && bounds ? !inRange(Number(input.value), bounds) : false);
    }
    const table = xpTable(skill);
    for (const cell of root.querySelectorAll('[data-total]')) cell.textContent = fmt(table[Number(cell.dataset.total) - 1]);
    const sum = root.querySelector('[data-sk="xp-sum"]');
    if (sum) sum.textContent = `Level ${SKILL_MAX_LEVEL} at ${fmt(table[SKILL_MAX_LEVEL - 1])} XP (built-in ${fmt(BUILT_IN_XP[SKILL_MAX_LEVEL - 1])})`;
    const preview = root.querySelector('[data-sk="rate-preview"]');
    if (preview) preview.innerHTML = previewHtml(skill);
    root.querySelector('.sk-list').innerHTML = listHtml();
    root.querySelector('.bal-save').innerHTML = saveHtml();
    const count = root.querySelector('.sp-top .bal-count');
    if (count) count.textContent = `${SKILL_ORDER.length} skills · ${countSkills(sectionOf(draft))} value${countSkills(sectionOf(draft)) === 1 ? "" : "s"} set`;
    for (const [act, part] of [['xp-reset', 'xp'], ['un-reset', 'unlocks'], ['rate-reset', 'rates']]) {
      const b = root.querySelector(`[data-sk="${act}"]`);
      if (b) b.disabled = !Object.keys(draft[skill][part]).length;
    }
  }

  root.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.id === 'sk-scale') {
      ui.scale = input.value;
      return;
    }
    const { kind, key } = input.dataset;
    if (!kind || !key) return;
    const part = draft[ui.sel][kind];
    const v = Number(input.value);
    const base = kind === 'xp' ? builtInStep(Number(key))
      : kind === 'rates' ? BASE_RATES[ui.sel][key]
        : defaultLevel(ui.sel, skillUnlockTargets(ui.sel).find((t) => t.id === key));
    if (input.value === '' || !Number.isFinite(v) || v === base) delete part[key];
    else part[key] = v;
    ui.message = '';
    ui.error = '';
    refresh(input);
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target instanceof Element ? event.target.closest('[data-sk]') : null;
    if (!btn || btn.disabled) return;
    const act = btn.dataset.sk;
    const row = draft[ui.sel];
    if (act === 'pick') {
      ui.sel = btn.dataset.id;
      ui.scale = 100;
      root.classList.replace('pane-list', 'pane-detail');
      draw();
      root.querySelector('.bal-detail')?.scrollIntoView?.({ block: 'start' });
    } else if (act === 'back') {
      root.classList.replace('pane-detail', 'pane-list');
    } else if (act === 'scale') {
      const pct = Number(root.querySelector('#sk-scale')?.value);
      if (!Number.isFinite(pct) || pct <= 0) return;
      row.xp = {};
      if (pct !== 100) {
        for (const l of LEVELS) row.xp[l] = Math.min(XP_STEP.max, Math.max(XP_STEP.min, Math.round(builtInStep(l) * pct / 100)));
      }
      ui.message = '';
      draw();
    } else if (act === 'xp-reset' || act === 'un-reset' || act === 'rate-reset') {
      row[{ 'xp-reset': 'xp', 'un-reset': 'unlocks', 'rate-reset': 'rates' }[act]] = {};
      ui.message = '';
      draw();
    } else if (act === 'discard') {
      draft = draftOf(savedDoc);
      ui.message = '';
      ui.error = '';
      draw();
    } else if (act === 'save') {
      const skills = sectionOf(draft);
      const nextDoc = sanitizeStatOverrides({ ...savedDoc, skills });
      const n = diffCount(cleanSkills(nextDoc.skills), savedSkills());
      if (!n || ui.saving) return;
      const lines = describeStatChanges(savedDoc, nextDoc).filter((l) => l.startsWith('skills.'));
      if (!confirm(`Save skill settings to World 1? Every hunter's levels follow them within a minute.\n\n${lines.slice(0, 12).join('\n')}`)) return;
      ui.saving = true;
      ui.error = '';
      ui.message = '';
      draw();
      try {
        const result = await saveStats(session, nextDoc, version);
        const fresh = sanitizeStatOverrides(result.overrides);
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        if (diffCount(cleanSkills(fresh.skills), cleanSkills(nextDoc.skills))) {
          // An admin service older than this page drops the skills section: say so rather than lose the edits quietly.
          ui.error = 'Saved, but the admin service did not keep the skill settings: it needs updating first. Your changes are still here, unsaved.';
          savedDoc = fresh;
        } else {
          savedDoc = fresh;
          draft = draftOf(fresh);
          ui.message = `Saved as version ${version}. World 1 and every game pick it up within a minute.`;
        }
      } catch (err) {
        ui.error = err.message || 'Skill settings could not be saved.';
      }
      ui.saving = false;
      draw();
    }
  });

  draw();
}

export { draftOf, sectionOf, diffCount };

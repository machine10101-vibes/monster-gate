/**
 * The Instances page: the guild master sets the overall level of each instance (the level of its boss), and every
 * monster inside moves with it. Saved in the balance document's `instances` section (cleanInstances in
 * supabase/functions/_shared/statBounds.js); World 1 applies it to the monsters standing there (src/data/instances.js,
 * server/content.js), so every hunter meets the same ones.
 *
 * The admin page never applies the document, so the game's own tables here still hold the built-in values. Numbers
 * from the Balance tab are laid over them for the preview, as World 1 does.
 */
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { esc } from './view.js';
import { MONSTERS } from '../data/catalog.js';
import { INSTANCES, instanceAt, scaleToInstance } from '../data/instances.js';
import { monsterHitDamage, monsterHp } from '../data/combatStats.js';
import { killXp } from '../data/skillXp.js';
import { STATS, createMonsters } from '../../server/content.js';
import {
  INSTANCE_LEVEL, cleanInstances, describeStatChanges, effectiveStatLayer, sanitizeStatOverrides,
} from '../../supabase/functions/_shared/statBounds.js';

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const NAMES = new Map(MONSTERS.map((m) => [m.id, m.name]));
const nameOf = (type) => NAMES.get(type) || STATS[type]?.name || type;
const okLevel = (v) => Number.isInteger(v) && v >= INSTANCE_LEVEL.min && v <= INSTANCE_LEVEL.max;

/** What stands in each instance: Map(instance id -> Map(monster type -> how many)), with the guild's own posts. */
export function instanceRosters(doc) {
  const out = new Map(INSTANCES.map((i) => [i.id, new Map()]));
  const gone = new Set(doc?.spawns?.remove || []);
  const posts = [...createMonsters().filter((m) => m.zone === 'cave' && !gone.has(m.id)), ...(doc?.spawns?.add || [])];
  for (const m of posts) {
    const types = STATS[m.type] && out.get(instanceAt(m.x, m.z)?.id);
    if (types) types.set(m.type, (types.get(m.type) || 0) + 1);
  }
  return out;
}

/** A monster type's level, health and blow outside any instance setting: the Balance tab's numbers over the built-in. */
export function typeNumbers(type, layer) {
  const row = layer?.monsters?.[type] || {};
  const s = STATS[type];
  return { level: row.level ?? s.level, hp: row.hp ?? s.hp, dmg: row.dmg ?? s.dmg };
}

/** One line of the preview: what a monster is now, and with its instance at `to`. */
export function previewRow(type, top, to, layer) {
  const s = typeNumbers(type, layer);
  const at = (t) => ({ level: t.level, hp: monsterHp(s.hp * t.hpMul), blow: monsterHitDamage(s.dmg * t.blowMul, t.level), xp: killXp(t.level) });
  const same = { level: s.level, hpMul: 1, blowMul: 1 };
  return { was: at(same), now: at(to === top ? same : scaleToInstance(s.level, top, to)) };
}

export async function mountInstances(stage, session, stamp) {
  const current = () => !stamp || stage.dataset.instances === stamp;
  stage.innerHTML = '<div class="instances-root pane-list"><p class="empty">Opening the instances…</p></div>';
  const root = stage.querySelector('.instances-root');
  let server;
  try {
    server = await loadStats(session);
  } catch (err) {
    if (!current() || !root.isConnected) return;
    root.innerHTML = `<p class="empty">${esc(err.message || 'The instances could not be loaded.')}</p>`;
    return;
  }
  if (!current() || !root.isConnected) return;
  let savedDoc = sanitizeStatOverrides(server.overrides);
  let version = Number(server.version) || 0;
  reportEditorVersion(root, version);
  const levelsOf = (doc) => Object.fromEntries(Object.entries(cleanInstances(doc?.instances)).map(([id, row]) => [id, row.level]));
  // What is typed for each instance (a number, or text that is no level yet); nothing for one at its own level.
  let draft = levelsOf(savedDoc);
  let layer = effectiveStatLayer(savedDoc);
  let rosters = instanceRosters(savedDoc);
  const ui = { sel: INSTANCES[0].id, saving: false, message: '', error: '', thumbs: null };

  const topOf = (inst) => typeNumbers(inst.boss, layer).level;
  const bad = (id) => draft[id] != null && !okLevel(draft[id]);
  const levelOf = (inst) => (okLevel(draft[inst.id]) ? draft[inst.id] : topOf(inst));
  const section = () => cleanInstances(Object.fromEntries(Object.entries(draft).map(([id, level]) => [id, { level }])));
  const changed = () => {
    const saved = levelsOf(savedDoc);
    return [...new Set([...Object.keys(saved), ...Object.keys(draft)])].filter((id) => saved[id] !== draft[id]);
  };

  const thumb = (inst, px, big = false) => `<span class="bal-thumb${big ? ' big' : ''}" data-i="${esc(inst.boss)}" data-px="${px}">${esc(inst.name.replace(/^The /, '')[0])}</span>`;
  /** The bosses' pictures, from the game's own bestiary. Without them the cards keep a letter. */
  function hydrate() {
    for (const el of root.querySelectorAll('.bal-thumb:not([data-done])')) {
      if (!ui.thumbs?.renderThumb) return;
      el.dataset.done = '1';
      try {
        // The open instance's own picture at once; the list's wait their turn.
        const render = el.classList.contains('big') ? ui.thumbs.renderThumbNow : ui.thumbs.renderThumb;
        el.replaceChildren(render({ kind: 'monster', id: el.dataset.i }, Number(el.dataset.px)));
      } catch (err) {
        console.warn('instance thumb', el.dataset.i, err);
      }
    }
    try {
      ui.thumbs?.flushThumbs?.(40);
    } catch (err) {
      console.warn('instance thumbs', err);
    }
  }

  function cardText(inst) {
    const top = topOf(inst);
    const now = levelOf(inst);
    return `<b>${esc(inst.name)}</b><small>${esc(inst.land)} · ${now === top ? `Level ${top}` : `Level ${now} (its own is ${top})`}</small>${changed().includes(inst.id) ? '<small class="sk-pending">Unsaved</small>' : ''}`;
  }

  function previewHtml(inst) {
    const top = topOf(inst);
    const to = levelOf(inst);
    const rows = [...rosters.get(inst.id)].map(([type, n]) => ({ type, n, ...previewRow(type, top, to, layer) })).sort((a, b) => b.was.level - a.was.level || a.n - b.n);
    const cell = (r, k) => (r.now[k] === r.was[k] ? fmt(r.was[k]) : `<s>${fmt(r.was[k])}</s> <b>${fmt(r.now[k])}</b>`);
    return `<table class="sk-table in-table"><thead><tr><th>Monster</th><th>Level</th><th>Health</th><th>Blow</th><th>Kill XP</th></tr></thead><tbody>${rows.map((r) => `<tr class="bal-rec-row${to === top ? '' : ' changed'}">
      <td>${esc(nameOf(r.type))}${r.n > 1 ? ` <small class="sk-muted">×${r.n}</small>` : ''}</td>${['level', 'hp', 'blow', 'xp'].map((k) => `<td>${cell(r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  function detailHtml(inst) {
    const top = topOf(inst);
    return `<button type="button" class="act quiet bal-back" data-in="back">← Back</button>
      <div class="bal-hero">${thumb(inst, 160, true)}<div class="bal-hero-text"><h3>${esc(inst.name)}</h3><small>${esc(inst.land)} · boss: ${esc(nameOf(inst.boss))}</small></div></div>
      <section class="sk-sec">
        <h4>Overall level <small>The boss's level; everything inside moves with it</small></h4>
        <div class="sk-tools in-level">
          <button type="button" class="act quiet" data-in="step" data-by="-10" aria-label="10 levels lower">−10</button>
          <input id="in-level" class="bal-rec-in sk-in" type="number" inputmode="numeric" min="${INSTANCE_LEVEL.min}" max="${INSTANCE_LEVEL.max}" step="1" aria-label="Overall level of ${esc(inst.name)}" value="${draft[inst.id] == null ? top : esc(draft[inst.id])}" />
          <button type="button" class="act quiet" data-in="step" data-by="10" aria-label="10 levels higher">+10</button>
          <button type="button" class="act quiet" data-in="reset"${draft[inst.id] == null ? ' disabled' : ''}>Back to level ${top}</button>
        </div>
        <p class="sk-note warn" data-in="bad"${bad(inst.id) ? '' : ' hidden'}>A level is a whole number from ${INSTANCE_LEVEL.min} to ${INSTANCE_LEVEL.max}.</p>
        <p class="sk-note">Guards keep their place below the boss. Health, blows, armor, kill XP and gold follow the level; drops, speed and quests stay as they are. The same monsters elsewhere in the world do not change.</p>
        <div data-in="preview">${previewHtml(inst)}</div>
        <p class="sk-note">Blow is one ordinary hit before the hunter's armor and Defense.</p>
      </section>`;
  }

  function saveHtml() {
    const n = changed().length;
    const wrong = Object.keys(draft).some(bad);
    return `<span class="bal-count-now">${ui.error ? `<b class="warn">${esc(ui.error)}</b>` : ui.message ? esc(ui.message) : n ? `${n} unsaved change${n === 1 ? '' : 's'}` : `Saved · version ${version}`}</span>
      <button type="button" class="act quiet" data-in="discard"${n && !ui.saving ? '' : ' disabled'}>Discard</button>
      <button type="button" class="act" data-in="save"${n && !wrong && !ui.saving ? '' : ' disabled'}>${ui.saving ? 'Saving…' : 'Save to World 1'}</button>`;
  }
  const countText = () => `${INSTANCES.length} instances · ${Object.keys(section()).length} set`;

  function draw() {
    if (!root.isConnected) return;
    const inst = INSTANCES.find((i) => i.id === ui.sel);
    root.innerHTML = `<div class="sp-top mg-frame"><b>Instances</b><span class="bal-count">${countText()}</span></div>
      <div class="bal-main">
        <div class="bal-list-col"><div class="bal-list in-list">${INSTANCES.map((i) => `<button type="button" class="bal-card sk-card${i.id === ui.sel ? ' on' : ''}" data-in="pick" data-id="${i.id}">${thumb(i, 96)}<span class="bal-card-text" data-card="${i.id}">${cardText(i)}</span></button>`).join('')}</div></div>
        <div class="bal-detail-col"><div class="bal-detail mg-frame">${detailHtml(inst)}</div></div>
      </div>
      <div class="bal-save mg-frame">${saveHtml()}</div>`;
    hydrate();
  }

  /** After typing: everything worked out from the level, without touching the input. */
  function refresh() {
    const inst = INSTANCES.find((i) => i.id === ui.sel);
    root.querySelector('[data-in="preview"]').innerHTML = previewHtml(inst);
    root.querySelector('[data-in="bad"]').hidden = !bad(inst.id);
    root.querySelector('[data-in="reset"]').disabled = draft[inst.id] == null;
    root.querySelector(`[data-card="${inst.id}"]`).innerHTML = cardText(inst);
    root.querySelector('.bal-count').textContent = countText();
    root.querySelector('.bal-save').innerHTML = saveHtml();
  }

  function setLevel(value) {
    const inst = INSTANCES.find((i) => i.id === ui.sel);
    if (value === topOf(inst)) delete draft[inst.id];
    else draft[inst.id] = value;
    ui.message = '';
    ui.error = '';
    refresh();
  }

  root.addEventListener('input', (event) => {
    if (event.target.id !== 'in-level') return;
    const text = event.target.value;
    setLevel(text === '' ? '' : Number(text));
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target instanceof Element ? event.target.closest('[data-in]') : null;
    if (!btn || btn.disabled) return;
    const inst = INSTANCES.find((i) => i.id === ui.sel);
    const act = btn.dataset.in;
    if (act === 'pick') {
      ui.sel = btn.dataset.id;
      root.classList.replace('pane-list', 'pane-detail');
      const scroll = root.querySelector('.bal-list')?.scrollTop || 0;
      draw();
      root.querySelector('.bal-list').scrollTop = scroll;
    } else if (act === 'back') {
      root.classList.replace('pane-detail', 'pane-list');
    } else if (act === 'step' || act === 'reset') {
      const next = act === 'reset' ? topOf(inst) : Math.min(INSTANCE_LEVEL.max, Math.max(INSTANCE_LEVEL.min, levelOf(inst) + Number(btn.dataset.by)));
      root.querySelector('#in-level').value = next;
      setLevel(next);
    } else if (act === 'discard') {
      draft = levelsOf(savedDoc);
      ui.message = '';
      ui.error = '';
      draw();
    } else if (act === 'save') {
      if (ui.saving || !changed().length || Object.keys(draft).some(bad)) return;
      const lines = changed().map((id) => {
        const i = INSTANCES.find((entry) => entry.id === id);
        const own = i ? topOf(i) : 'its own';
        return `${i?.name || id}: level ${levelsOf(savedDoc)[id] ?? own} → ${draft[id] ?? own}`;
      });
      if (!confirm(`Save instance levels to World 1? Hunters inside see the monsters change within a minute.\n\n${lines.slice(0, 12).join('\n')}${lines.length > 12 ? `\nand ${lines.length - 12} more` : ''}`)) return;
      const nextDoc = sanitizeStatOverrides({ ...savedDoc, instances: section() });
      ui.saving = true;
      ui.error = '';
      ui.message = '';
      draw();
      try {
        const result = await saveStats(session, nextDoc, version);
        savedDoc = sanitizeStatOverrides(result.overrides);
        version = Number(result.version) || version;
        reportEditorVersion(root, version);
        layer = effectiveStatLayer(savedDoc);
        rosters = instanceRosters(savedDoc);
        if (describeStatChanges(nextDoc, savedDoc).some((l) => l.startsWith('instances.'))) {
          // An admin service older than this page drops the section: say so rather than lose the edits quietly.
          ui.error = 'Saved, but the admin service did not keep the instance levels: it needs updating first. Your changes are still here, unsaved.';
        } else {
          draft = levelsOf(savedDoc);
          ui.message = `Saved as version ${version}. World 1 picks it up within a minute.`;
        }
      } catch (err) {
        ui.error = err.message || 'The instance levels could not be saved.';
      }
      ui.saving = false;
      draw();
    }
  });

  draw();
  import('../ui/catalog.js').then((m) => {
    ui.thumbs = m;
    if (root.isConnected) hydrate();
  }).catch((err) => console.warn('instances: 3D thumbnails unavailable', err));
}

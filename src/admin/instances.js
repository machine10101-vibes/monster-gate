/**
 * The Instances page: the guild master sets the overall level of each instance (the level of its boss), and every
 * monster inside moves with it. Saved in the balance document's `instances` section (cleanInstances in
 * supabase/functions/_shared/statBounds.js); World 1 applies it to the monsters standing there (src/data/instances.js,
 * server/content.js), so every hunter meets the same ones, and the gear from the instance follows
 * (src/data/instanceGear.js). The saved level is the only one shown, and the list runs from the lowest to the highest.
 *
 * The admin page never applies the document, so the game's own tables here still hold the built-in values. Numbers
 * from the Balance tab are laid over them for the preview, as World 1 does.
 */
import { watchPreviews } from './previews.js';
import { loadStats, reportEditorVersion, saveStats } from './api.js';
import { esc } from './view.js';
import { GEAR, MONSTERS, SETS, SLOT_LABEL, WEAPON_LABEL } from '../data/catalog.js';
import { INSTANCES, hasInstanceLevels, instanceAt, isBossPost, scaleToInstance } from '../data/instances.js';
import { gearInstance, scaleGear, scaleSet } from '../data/instanceGear.js';
import { monsterHitDamage, monsterHp } from '../data/combatStats.js';
import { harmlessPay, killPay } from '../data/skillXp.js';
import { STATS, createMonsters } from '../../server/content.js';
import {
  GEAR_BONUS_FIELDS, INSTANCE_LEVEL, boostXp, cleanInstances, describeStatChanges, effectiveStatLayer, sanitizeStatOverrides,
} from '../../supabase/functions/_shared/statBounds.js';

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const NAMES = new Map(MONSTERS.map((m) => [m.id, m.name]));
const nameOf = (type) => NAMES.get(type) || STATS[type]?.name || type;
const okLevel = (v) => Number.isInteger(v) && v >= INSTANCE_LEVEL.min && v <= INSTANCE_LEVEL.max;

/** What stands in each instance: Map(instance id -> Map(monster type -> how many)), with the guild's own posts. */
export function instanceRosters(doc, separateGuards = false) {
  const out = new Map(INSTANCES.map((i) => [i.id, new Map()]));
  const gone = new Set(doc?.spawns?.remove || []);
  const posts = [...createMonsters().filter((m) => m.zone === 'cave' && !gone.has(m.id)), ...(doc?.spawns?.add || [])];
  for (const m of posts) {
    const inst = instanceAt(m.x, m.z);
    if (!inst || !STATS[m.type]) continue;
    const types = out.get(inst.id);
    const guard = separateGuards && m.type === inst.boss && !isBossPost(inst, m.type, m.x, m.z);
    const key = guard ? m.type + ':guard' : m.type;
    types.set(key, (types.get(key) || 0) + 1);
  }
  return out;
}

/** A monster type's level, health and blow outside any instance setting: the Balance tab's numbers over the built-in. */
export function typeNumbers(type, layer) {
  const row = layer?.monsters?.[type] || {};
  const s = STATS[type];
  return { level: row.level ?? s.level, hp: row.hp ?? s.hp, dmg: row.dmg ?? s.dmg };
}

/** The same role and level calculation used for World 1 spawns and live retunes. */
export function previewRow(inst, type, to, layer, rate = 1, edits = {}, boss = type === inst.boss) {
  const base = typeNumbers(type, layer);
  const t = edits === null ? base : scaleToInstance(inst, type, base.level, typeNumbers(inst.boss, layer).level, to, edits[type], boss);
  const pay = killPay(t.level, t);
  return {
    level: t.level,
    hp: monsterHp(t.hp),
    blow: STATS[type].passive ? 0 : monsterHitDamage(t.dmg, t.level),
    xp: Math.round(boostXp(STATS[type].passive ? harmlessPay(type).xp : pay.xp, rate)),
    gold: STATS[type].passive ? null : pay.gold,
  };
}

const BONUS = { hp: 'health', mana: 'mana', stamina: 'stamina', spell: 'spell damage', ranged: 'ranged damage', melee: 'melee damage', crit: 'critical' };
const bonusText = (b) => Object.entries(BONUS).filter(([k]) => b?.[k]).map(([k, word]) => `+${b[k] < 1 ? `${Math.round(b[k] * 1000) / 10}%` : b[k]} ${word}`).join(', ');

/** The weapons, armor and trinkets of an instance, and the bonus of its full sets, at the selected level. */
export function instanceGearRows(inst, level, layer) {
  const pieces = GEAR.filter((g) => gearInstance(g) === inst).map((g) => {
    const { dmg, def, bonus = {} } = level == null ? { dmg: g.item?.dmg, def: g.def, bonus: g.bonus } : scaleGear(g, level);
    // A number the Balance tab has for the piece is the one hunters get.
    const row = layer?.gear?.[g.id] || {};
    const all = { ...bonus };
    for (const { field, key } of GEAR_BONUS_FIELDS) if (row[field] != null) all[key] = row[field];
    const power = g.type === 'weapon' ? row.dmg ?? dmg : row.def ?? def;
    const manual = row.dmg != null || row.def != null || GEAR_BONUS_FIELDS.some(({ field }) => row[field] != null);
    return { id: g.id, name: g.name, manual, kind: g.type === 'weapon' ? WEAPON_LABEL[g.wtype] || g.wtype : SLOT_LABEL[g.slot] || g.slot, power: power == null ? '' : `${power} ${g.type === 'weapon' ? 'damage' : 'defense'}`, bonus: bonusText(all) };
  });
  const sets = SETS.filter((s) => inst.own.includes(s.monster)).map((s) => ({ id: `set:${s.id}`, name: s.name, kind: 'Full set', power: '', bonus: bonusText(level == null ? s : scaleSet(s, level)) }));
  return [...pieces, ...sets];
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
  // What is typed for each instance (a number, or text that is no level yet); nothing for one that was never set.
  let draft = levelsOf(savedDoc);
  let layer = effectiveStatLayer(savedDoc);
  let rosters = instanceRosters(savedDoc, true);
  const ui = { sel: '', saving: false, message: '', error: '', thumbs: null };

  // Only a measure for the numbers below, and the level of an instance that was never set.
  const topOf = (inst) => typeNumbers(inst.boss, layer).level;
  const bad = (id) => draft[id] != null && !okLevel(draft[id]);
  /** The instance's level: the saved one. */
  const savedLevel = (inst) => cleanInstances(savedDoc.instances)[inst.id]?.level ?? topOf(inst);
  /** The level it would have after a save. */
  const levelOf = (inst) => (okLevel(draft[inst.id]) ? draft[inst.id] : savedLevel(inst));
  const byLevel = () => [...INSTANCES].sort((a, b) => savedLevel(a) - savedLevel(b) || a.name.localeCompare(b.name));
  const section = () => cleanInstances(Object.fromEntries(Object.entries(draft).map(([id, level]) => [id, { level }])));
  const changed = () => {
    const saved = levelsOf(savedDoc);
    return [...new Set([...Object.keys(saved), ...Object.keys(draft)])].filter((id) => saved[id] !== draft[id]);
  };

  const thumb = (inst, px, big = false) => `<span class="bal-thumb${big ? ' big' : ''}" data-i="${esc(inst.boss)}" data-px="${px}">${esc(inst.name.replace(/^The /, '')[0])}</span>`;
  const hydrate = watchPreviews(root, () => ui.thumbs);

  function cardText(inst) {
    return `<b>${esc(inst.name)}</b><small>${esc(inst.land)} · Level ${savedLevel(inst)}</small>${changed().includes(inst.id) ? `<small class="sk-pending">Unsaved${bad(inst.id) ? '' : `: level ${levelOf(inst)}`}</small>` : ''}`;
  }

  const configured = () => hasInstanceLevels(savedDoc.instances);
  const previewTiers = () => configured() || hasInstanceLevels(section());

  function previewHtml(inst) {
    const [from, to] = [savedLevel(inst), levelOf(inst)];
    const before = configured(), after = previewTiers();
    const rows = [...rosters.get(inst.id)].map(([key, n]) => {
      const [type, guard] = key.split(':');
      const at = (level, tiered) => previewRow(inst, type, level, layer, savedDoc.xpRate, tiered ? savedDoc.monsters : null, key === inst.boss);
      return { type, guard, n, was: at(from, before), now: at(to, after) };
    }).sort((a, b) => b.was.level - a.was.level || a.n - b.n);
    const cell = (r, k) => r.now[k] === null ? '1–2' : (r.now[k] === r.was[k] ? fmt(r.was[k]) : `<s>${fmt(r.was[k])}</s> <b>${fmt(r.now[k])}</b>`);
    const columns = { level: 'Level', hp: 'Health', blow: 'Blow', xp: `XP ×${savedDoc.xpRate || 1}`, gold: 'Gold' };
    return `<table class="sk-table in-table"><thead><tr><th>Monster</th>${Object.values(columns).map(label => `<th>${label}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="bal-rec-row${to === from ? '' : ' changed'}">
      <td>${esc(nameOf(r.type))}${r.guard ? ' · guard' : r.type === inst.boss ? ' · boss' : ''}${savedDoc.monsters[r.type]?.hp != null || savedDoc.monsters[r.type]?.dmg != null ? ' <small>· Balance edit</small>' : ''}${r.n > 1 ? ` <small class="sk-muted">×${r.n}</small>` : ''}</td>${Object.entries(columns).map(([k, label]) => `<td data-stat="${label}">${cell(r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  /** Its gear at the saved level, and at the one typed until that is saved. */
  function gearHtml(inst) {
    const was = instanceGearRows(inst, configured() ? savedLevel(inst) : null, layer);
    const now = instanceGearRows(inst, previewTiers() ? levelOf(inst) : null, layer);
    const cell = (a, b) => (a === b ? esc(a) : `<s>${esc(a)}</s> <b>${esc(b)}</b>`);
    return `<h4>Gear from here <small>${now.length} weapons, armor pieces, trinkets and full sets</small></h4>
      <div class="sk-xp-wrap in-gear-wrap"><table class="sk-table in-gear"><tbody>${now.map((r, i) => `<tr class="${r.power === was[i].power && r.bonus === was[i].bonus ? '' : 'changed'}"><td><b>${esc(r.name)}</b><small class="sk-muted">${esc(r.kind)}${r.manual ? ' · Balance edit' : ''}</small></td><td>${[[was[i].power, r.power], [was[i].bonus, r.bonus]].filter(([a, b]) => a || b).map(([a, b]) => `<span>${cell(a, b)}</span>`).join('')}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function detailHtml(inst) {
    return `<button type="button" class="act quiet bal-back" data-in="back">← Back</button>
      <div class="bal-hero">${thumb(inst, 160, true)}<div class="bal-hero-text"><h3>${esc(inst.name)}</h3><small>${esc(inst.land)} · boss: ${esc(nameOf(inst.boss))}</small></div></div>
      <section class="sk-sec">
        <h4>Overall level <small>The boss's level. Everything inside, and the gear from here, moves with it</small></h4>
        <div class="sk-tools in-level">
          <button type="button" class="act quiet" data-in="step" data-by="-10" aria-label="10 levels lower">−10</button>
          <input id="in-level" class="bal-rec-in sk-in" type="number" inputmode="numeric" min="${INSTANCE_LEVEL.min}" max="${INSTANCE_LEVEL.max}" step="1" aria-label="Overall level of ${esc(inst.name)}" value="${draft[inst.id] == null ? savedLevel(inst) : esc(draft[inst.id])}" />
          <button type="button" class="act quiet" data-in="step" data-by="10" aria-label="10 levels higher">+10</button>
          <button type="button" class="act quiet" data-in="reset"${changed().includes(inst.id) ? '' : ' disabled'}>Undo</button>
        </div>
        <p class="sk-note warn" data-in="bad"${bad(inst.id) ? '' : ' hidden'}>A level is a whole number from ${INSTANCE_LEVEL.min} to ${INSTANCE_LEVEL.max}.</p>
        ${configured() ? '' : '<p class="sk-note warn">The first instance level enables tiered stats for all instances. Those without a saved level use their boss’s level.</p>'}
        <p class="sk-note">Bosses, guards and lieutenants scale by level. Gear scales by weapon type, armor material and slot. Instance levels replace default health and damage. Explicit Balance edits scale with the encounter. Gear edits stay fixed. Drop chances, equip requirements and monsters outside this instance stay unchanged.</p>
        <div data-in="preview">${previewHtml(inst)}</div>
        <p class="sk-note">Blow is one ordinary hit before the hunter's armor and Defense.</p>
        <div data-in="gear">${gearHtml(inst)}</div>
      </section>`;
  }

  function saveHtml() {
    const n = changed().length;
    const wrong = Object.keys(draft).some(bad);
    return `<span class="bal-count-now">${ui.error ? `<b class="warn">${esc(ui.error)}</b>` : ui.message ? esc(ui.message) : n ? `${n} unsaved change${n === 1 ? '' : 's'}` : `Saved · version ${version}`}</span>
      <button type="button" class="act quiet" data-in="discard"${n && !ui.saving ? '' : ' disabled'}>Discard</button>
      <button type="button" class="act" data-in="save"${n && !wrong && !ui.saving ? '' : ' disabled'}>${ui.saving ? 'Saving…' : 'Save to World 1'}</button>`;
  }
  const countText = () => `${INSTANCES.length} instances, lowest level first`;

  function draw() {
    if (!root.isConnected) return;
    const order = byLevel();
    const inst = order.find((i) => i.id === ui.sel) || order[0];
    ui.sel = inst.id;
    root.innerHTML = `<div class="sp-top mg-frame"><b>Instances</b><span class="bal-count">${countText()}</span></div>
      <div class="bal-main">
        <div class="bal-list-col"><div class="bal-list in-list">${order.map((i) => `<button type="button" class="bal-card sk-card${i.id === ui.sel ? ' on' : ''}" data-in="pick" data-id="${i.id}">${thumb(i, 96)}<span class="bal-card-text" data-card="${i.id}">${cardText(i)}</span></button>`).join('')}</div></div>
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
    const wrap = root.querySelector('.in-gear-wrap').scrollTop;
    root.querySelector('[data-in="gear"]').innerHTML = gearHtml(inst);
    root.querySelector('.in-gear-wrap').scrollTop = wrap;
    root.querySelector('[data-in="reset"]').disabled = !changed().includes(inst.id);
    root.querySelector(`[data-card="${inst.id}"]`).innerHTML = cardText(inst);
    root.querySelector('.bal-count').textContent = countText();
    root.querySelector('.bal-save').innerHTML = saveHtml();
  }

  function setLevel(value) {
    const inst = INSTANCES.find((i) => i.id === ui.sel);
    const kept = levelsOf(savedDoc)[inst.id];
    if (value === savedLevel(inst) && kept == null) delete draft[inst.id];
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
      const next = act === 'reset' ? savedLevel(inst) : Math.min(INSTANCE_LEVEL.max, Math.max(INSTANCE_LEVEL.min, levelOf(inst) + Number(btn.dataset.by)));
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
        return `${i?.name || id}: level ${i ? savedLevel(i) : levelsOf(savedDoc)[id]} → ${draft[id]}`;
      });
      if (!confirm(`Save instance levels to World 1? ${configured() ? '' : 'This enables tiered stats for all instances. '}The monsters inside and the gear from there change within a minute, for every hunter.\n\n${lines.slice(0, 12).join('\n')}${lines.length > 12 ? `\nand ${lines.length - 12} more` : ''}`)) return;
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
        rosters = instanceRosters(savedDoc, true);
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
      // It may have moved to another place in the list.
      const [box, card] = [root.querySelector('.bal-list'), root.querySelector('.bal-card.on')];
      if (box && card) box.scrollTop = card.offsetTop - box.offsetTop - (box.clientHeight - card.offsetHeight) / 2;
    }
  });

  draw();
  import('../ui/catalog.js').then((m) => {
    ui.thumbs = m;
    if (root.isConnected) hydrate();
  }).catch((err) => console.warn('instances: 3D thumbnails unavailable', err));
}

import { GEAR, gearById } from '../data/catalog.js';
import { ENCHANTS, ENCHANT_TARGET, ESSENCE_GRADES, ESSENCE_BY_ID, applyXp, enchantById, enchantMods, essenceCost, essenceText, fitsGear, learnGold } from '../data/enchanting.js';
import { disenchantText, disenchantXp, gearLevel } from '../data/disenchant.js';
import { ENCHANT_STYLES } from '../systems/enchantFx.js';
import { flushThumbs, renderThumb, renderThumbNow } from './catalog.js';
import { button, el, esc, reqPill, tabRow } from './craft.js';

/**
 * The Enchanting window (opened from the Enchanting tile on the Stats page) and the Enchanting Trainer's panel.
 * The window lists the gear in the bag and on the hunter; pick a piece, pick a known enchantment that fits it, and
 * bind it with essence. Essence comes from disenchanting gear here (the piece is gone). The preview plays the
 * enchantment's look over the piece.
 */

const css = (hex) => '#' + (hex >>> 0).toString(16).padStart(6, '0');
const R = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const thumbSpec = (g) => ({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id });

/* ------------------------------------------------------------------ 2D preview */

/**
 * Plays an enchantment style over a gear render on a 2D canvas. Particles start on the piece's own pixels, so blood
 * drips from the blade's edge and frost settles on the plate. Returns a stop function.
 */
export function enchantPreview(cv, gear, enchant) {
  const W = (cv.width = 320);
  const H = (cv.height = 240);
  const ctx = cv.getContext('2d');
  let img = null;
  const spots = [];
  try {
    img = renderThumbNow(thumbSpec(gear), 192);
    const data = img.getContext('2d').getImageData(0, 0, 192, 192).data;
    for (let y = 0; y < 192; y += 3) for (let x = 0; x < 192; x += 3) if (data[(y * 192 + x) * 4 + 3] > 140) spots.push([x, y]);
  } catch {
    img = null;
  }
  const ox = (W - 192) / 2;
  const oy = (H - 192) / 2;
  const layers = (enchant && ENCHANT_STYLES[enchant.fx]) || [];
  const parts = [];
  const acc = layers.map(() => 0);
  let raf = 0;
  let last = performance.now();
  let t = 0;

  const spot = () => {
    if (!spots.length) return [W / 2 + R(-40, 40), H / 2 + R(-40, 40)];
    const s = pick(spots);
    return [ox + s[0], oy + s[1]];
  };

  const spawn = (layer) => {
    const [x, y] = spot();
    const c = css(pick(layer.colors));
    const life = layer.life * R(0.8, 1.3) * 1.6;
    const s = Math.max(2, layer.size * 38 * R(0.7, 1.3));
    const p = { mode: layer.mode, x, y, vx: 0, vy: 0, g: 0, c, s, life, max: life };
    switch (layer.mode) {
      case 'drip': p.vx = R(-4, 4); p.vy = R(0, 8); p.g = 90; p.hold = R(0.15, 0.5); break;
      case 'rise': p.vx = R(-10, 10); p.vy = R(-45, -20); p.g = -10; break;
      case 'fall': p.vx = R(-8, 8); p.vy = R(5, 18); p.g = 8; break;
      case 'smoke': p.vx = R(-8, 8); p.vy = R(-28, -12); break;
      case 'mist': p.vy = R(-14, -5); p.s *= 3; break;
      case 'orbit': p.a = R(0, Math.PI * 2) + (layer.phase || 0); p.r = R(70, 95); p.spin = (layer.spin || 1) * 2.2; break;
      case 'arc': {
        const [x2, y2] = spot();
        p.x2 = x2; p.y2 = y2; p.life = p.max = 0.14;
        break;
      }
      default: break;
    }
    parts.push(p);
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (!cv.isConnected) {
      cancelAnimationFrame(raf);
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    layers.forEach((layer, i) => {
      acc[i] += layer.rate * 1.4 * dt;
      while (acc[i] >= 1) {
        acc[i] -= 1;
        if (parts.length < 400) spawn(layer);
      }
    });
    ctx.clearRect(0, 0, W, H);
    const halo = ctx.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, 150);
    halo.addColorStop(0, enchant ? enchant.color + '40' : 'rgba(237,200,116,.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    // Orbiting motes behind the piece first, then the piece, then everything else over it.
    const drawPart = (p, front) => {
      const k = Math.max(0, p.life / p.max);
      if (p.mode === 'orbit') {
        const z = Math.sin(p.a);
        if (front !== z > 0) return;
        const x = W / 2 + Math.cos(p.a) * p.r;
        const y = H / 2 + z * p.r * 0.32 - (1 - k) * 12;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        ctx.fillStyle = p.c;
        ctx.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
        return;
      }
      if (!front) return;
      if (p.mode === 'drip' || p.mode === 'smoke') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = p.mode === 'smoke' ? k * 0.7 : Math.min(1, k * 2);
        ctx.fillStyle = p.c;
        const tall = p.mode === 'drip' && !(p.hold > 0) ? 1.6 : 1;
        ctx.fillRect(p.x - p.s / 2, p.y - (p.s * tall) / 2, p.s, p.s * tall);
      } else if (p.mode === 'mist') {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
        g.addColorStop(0, p.c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = k * 0.35;
        ctx.fillStyle = g;
        ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      } else if (p.mode === 'twinkle') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.fillStyle = p.c;
        const s = p.s * 1.4;
        ctx.fillRect(p.x - s, p.y - 1, s * 2, 2);
        ctx.fillRect(p.x - 1, p.y - s, 2, s * 2);
      } else if (p.mode === 'arc') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.c;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        for (let i = 1; i < 4; i++) ctx.lineTo(p.x + ((p.x2 - p.x) * i) / 4 + R(-6, 6), p.y + ((p.y2 - p.y) * i) / 4 + R(-6, 6));
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
    };
    for (const p of parts) drawPart(p, false);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (img) ctx.drawImage(img, ox, oy + Math.sin(t * 1.6) * 3);
    for (const p of parts) drawPart(p, true);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      if (p.mode === 'orbit') {
        p.a += p.spin * dt;
        continue;
      }
      if (p.hold > 0) {
        p.hold -= dt;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

/** The hunter's essence, one chip per grade. */
function essencePouch(pr) {
  const row = el('div', 'en-essence');
  for (const g of ESSENCE_GRADES) {
    const chip = el('span', `en-ess${pr.good(g.id) ? '' : ' none'}`, `<i style="--en:${g.color}"></i>${esc(g.name.replace(' Essence', ''))} <b>${pr.good(g.id)}</b>`);
    chip.title = g.desc;
    chip.dataset.essence = g.id;
    row.appendChild(chip);
  }
  return row;
}

/** One pill per essence an enchantment costs, green when the hunter has enough. */
function costPills(pr, e) {
  return essenceCost(e).map((c) => {
    const pill = reqPill(`${c.n} ${c.name}`, pr.good(c.id) >= c.n);
    pill.style.setProperty('--en', ESSENCE_BY_ID[c.id].color);
    return pill;
  });
}

/** A small round swatch in an enchantment's colour. */
function swatch(e) {
  const s = el('span', 'en-swatch');
  s.style.setProperty('--en', e.color);
  return s;
}

/** What the hunter is wearing right now, and the outfit's summed mods. */
function wornSummary(pr) {
  const worn = pr.wornEnchants;
  if (!worn.all.length) return 'No runes worn. Bind an enchantment, then equip the piece.';
  const bits = [];
  if (worn.weapon) bits.push(`Weapon: ${worn.weapon.name}`);
  for (const e of worn.armor) bits.push(e.name);
  const m = enchantMods(worn.all);
  const extras = [];
  const dmg = Math.max(m.melee || 0, m.ranged || 0, m.spell || 0);
  if (dmg) extras.push(`+${Math.round(dmg * 100)}% damage`);
  if (m.hp) extras.push(`+${m.hp} health`);
  if (m.mana) extras.push(`+${m.mana} spirit`);
  if (m.stamina) extras.push(`+${m.stamina} stamina`);
  if (m.dr) extras.push(`${Math.round(m.dr * 1000) / 10}% less taken`);
  if (m.leech) extras.push(`${Math.round(m.leech * 100)}% leech`);
  if (m.regen) extras.push(`regen ${m.regen}`);
  if (m.speed) extras.push(`+${Math.round(m.speed * 100)}% speed`);
  if (m.haste) extras.push(`+${Math.round(m.haste * 100)}% haste`);
  if (worn.armor.some((e) => e.phoenix)) extras.push('Phoenix');
  return extras.length ? `${bits.join(' · ')} — ${extras.join(', ')}` : bits.join(' · ');
}

/* ------------------------------------------------------------------ the window */

export function mountEnchanting(body, game) {
  const st = { filter: 'all', gear: null, ench: null, confirm: null };
  let stopPreview = null;

  const paint = () => {
    stopPreview?.();
    stopPreview = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('enchanting');
    const known = ENCHANTS.filter((e) => pr.knowsEnchant(e.id));
    const owned = pr.enchantableGear();
    const shown = owned.filter((g) => st.filter === 'all' || (st.filter === 'weapon' ? g.type === 'weapon' : g.type === 'armor'));
    if (!st.gear || !owned.some((g) => g.id === st.gear)) st.gear = (pr.data.weapon && owned.some((g) => g.id === pr.data.weapon) ? pr.data.weapon : owned[0]?.id) || null;
    const gear = gearById(st.gear);
    const fits = gear
      ? ENCHANTS.filter((e) => fitsGear(e, gear)).sort((a, b) => {
        const ka = pr.knowsEnchant(a.id) ? 0 : 1;
        const kb = pr.knowsEnchant(b.id) ? 0 : 1;
        return ka - kb || a.level - b.level;
      })
      : [];
    const cur = gear ? pr.enchantOf(gear.id) : null;
    if (!st.ench || !fits.some((e) => e.id === st.ench)) st.ench = (fits.filter((e) => pr.knowsEnchant(e.id)).slice(-1)[0] || cur || fits[0])?.id || null;
    const ench = enchantById(st.ench);

    const root = el('div', 'cf en');
    root.appendChild(el('div', 'cf-head', `<div><b>Enchanting</b><span>Bind an enchantment to a weapon or a piece of armor with essence. Disenchant gear you do not need to get essence: the higher its level, the higher the grade. You know ${known.length} of ${ENCHANTS.length}; the Enchanting Trainer in Oakhollow teaches the rest. One enchantment per piece: a new one replaces the old.</span></div><div class="cf-lvl"><small>Enchanting</small><b>${lvl}</b></div>`));
    root.appendChild(el('p', 'en-worn', esc(wornSummary(pr))));
    root.appendChild(essencePouch(pr));
    root.appendChild(tabRow([['all', 'All gear', `${owned.length}`], ['weapon', 'Weapons', ''], ['armor', 'Armor', '']], st.filter, (id) => { st.filter = id; game.audio?.select?.(); paint(); }));

    const main = el('div', 'cf-main');
    const left = el('div', 'en-left');
    if (!shown.length) left.appendChild(el('p', 'cf-note', 'No gear here. Forge or find a weapon or armor, and keep it in your bag (not the storage box).'));
    const grid = el('div', 'cf-grid cf-shelf');
    for (const g of shown) {
      const e = pr.enchantOf(g.id);
      const card = el('button', `cf-card${g.id === st.gear ? ' sel' : ''}${pr.worn(g.id) ? ' worn' : ''}`);
      card.type = 'button';
      card.dataset.gear = g.id;
      const im = el('div', 'cf-card-img');
      im.appendChild(renderThumb(thumbSpec(g), 96));
      if (e) im.style.boxShadow = `inset 0 0 18px ${e.color}`;
      card.appendChild(im);
      card.appendChild(el('b', null, esc(g.name)));
      card.appendChild(el('small', null, e ? `<span style="color:${e.color}">${esc(e.name)}</span>` : pr.worn(g.id) ? 'Worn' : 'Not enchanted'));
      card.onclick = () => { st.gear = g.id; st.ench = null; game.audio?.select?.(); paint(); };
      grid.appendChild(card);
    }
    left.appendChild(grid);
    main.appendChild(left);

    const d = el('div', 'cf-detail en-detail');
    if (gear) {
      const view = el('div', 'cf-view en-view');
      const cv = document.createElement('canvas');
      view.appendChild(cv);
      view.appendChild(el('span', 'cf-hint', ench ? `Preview: ${esc(ench.name)}` : 'No enchantment'));
      d.appendChild(view);
      requestAnimationFrame(() => {
        if (!cv.isConnected) return;
        stopPreview?.();
        stopPreview = enchantPreview(cv, gear, ench);
      });

      const info = el('div', 'cf-info');
      info.appendChild(el('h3', null, esc(gear.name)));
      info.appendChild(el('p', 'cf-desc', cur ? `Enchanted with <b style="color:${cur.color}">${esc(cur.name)}</b>: ${esc(cur.desc)}` : 'Not enchanted yet.'));
      if (ench) {
        const tags = el('div', 'cf-tags');
        tags.appendChild(reqPill(`Enchanting ${ench.level}`, lvl >= ench.level));
        tags.appendChild(reqPill(pr.knowsEnchant(ench.id) ? 'Learned' : 'Not learned', pr.knowsEnchant(ench.id)));
        for (const pill of costPills(pr, ench)) tags.appendChild(pill);
        tags.appendChild(el('span', 'cf-pill', `${applyXp(ench)} XP`));
        info.appendChild(el('h4', null, esc(ench.name)));
        info.appendChild(el('p', 'cf-desc', esc(ench.desc)));
        info.appendChild(tags);
      }
      info.appendChild(el('h4', null, `${gear.type === 'weapon' ? 'Weapon' : 'Armor'} enchantments`));
      const list = el('div', 'en-list');
      for (const e of fits) {
        const knows = pr.knowsEnchant(e.id);
        const row = el('button', `en-row${e.id === st.ench ? ' sel' : ''}${knows ? '' : ' locked'}${cur?.id === e.id ? ' on' : ''}`);
        row.type = 'button';
        row.dataset.ench = e.id;
        row.appendChild(swatch(e));
        row.appendChild(el('span', 'en-name', `<b>${esc(e.name)}</b><small>${knows ? `${esc(essenceText(essenceCost(e)))} · ${applyXp(e)} XP` : lvl >= e.level ? 'Learn from the trainer' : `Enchanting ${e.level}`}</small>`));
        row.onclick = () => { st.ench = e.id; game.audio?.select?.(); paint(); };
        list.appendChild(row);
      }
      info.appendChild(list);
      const why = ench ? pr.enchantBlock(gear.id, ench.id) : 'Choose an enchantment.';
      const same = cur && ench && cur.id === ench.id;
      // Disenchanting: the piece is broken down into essence. It cannot be undone, so it asks twice.
      const glv = gearLevel(gear);
      info.appendChild(el('h4', null, 'Disenchant'));
      info.appendChild(el('p', 'cf-desc en-dis', `Level ${glv} gear. Breaking it down gives ${esc(disenchantText(glv))}, and ${disenchantXp(glv)} Enchanting XP. The piece${cur ? ' and its enchantment' : ''} will be gone.`));
      const block = pr.disenchantBlock(gear.id);
      const asking = st.confirm === gear.id && !block;
      // One action bar (it sticks to the bottom of the panel): bind, and disenchant beside it.
      const acts = el('div', 'cf-acts');
      if (!asking) acts.appendChild(button(why || (same ? 'Re-enchant' : cur ? `Replace ${cur.name}` : 'Enchant'), { go: !why, disabled: !!why, onClick: () => apply(gear, ench) }));
      acts.appendChild(button(block || (asking ? `Destroy ${gear.name} for essence` : 'Disenchant'), { go: asking, disabled: !!block, onClick: () => {
        if (!asking) { st.confirm = gear.id; game.audio?.select?.(); paint(); return; }
        disenchant(gear);
      } }));
      if (asking) acts.appendChild(button('Keep it', { onClick: () => { st.confirm = null; paint(); } }));
      info.appendChild(acts);
      d.appendChild(info);
    } else {
      d.appendChild(el('p', 'cf-note', 'Choose a piece of gear.'));
    }
    main.appendChild(d);
    root.appendChild(main);
    body.appendChild(root);
    flushThumbs(240);
  };

  const disenchant = (gear) => {
    st.confirm = null;
    const res = game.progress.disenchant(gear.id);
    if (!res) {
      game.hud.toast(game.progress.disenchantBlock(gear.id) || 'That cannot be disenchanted.', 2200);
      paint();
      return;
    }
    st.gear = null;
    game.applyGear?.();
    game.itemsChanged?.();
    game.audio?.quest?.();
    const got = Object.entries(res.gained).map(([id, n]) => `${n} ${ESSENCE_BY_ID[id].name}`).join(' and ');
    game.hud.toast(`${gear.name} is broken down into ${got || 'nothing but dust'}. +${res.xp} Enchanting XP`, 2600);
    if (res.level) game.gather?.levelUp?.('enchanting', res.level);
    paint();
  };

  const apply = (gear, ench) => {
    const res = game.progress.enchantGear(gear.id, ench.id);
    if (!res) {
      game.hud.toast(game.progress.enchantBlock(gear.id, ench.id) || 'That cannot be enchanted.', 2200);
      paint();
      return;
    }
    game.applyGear?.();
    game.itemsChanged?.();
    game.audio?.quest?.();
    game.hud.toast(`${gear.name} is enchanted with ${ench.name}. +${applyXp(ench)} Enchanting XP`, 2200);
    if (res.level) game.gather?.levelUp?.('enchanting', res.level);
    paint();
  };

  paint();
  return () => {
    stopPreview?.();
    stopPreview = null;
  };
}

/* ------------------------------------------------------------------ trainer */

/** The Enchanting Trainer's panel: every enchantment, taught for gold once the hunter's Enchanting level reaches it. */
export function mountEnchantTrainer(body, game, opts = {}) {
  const st = { tab: 'weapon', sel: null };
  let stopPreview = null;
  const paint = () => {
    stopPreview?.();
    stopPreview = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('enchanting');
    const list = ENCHANTS.filter((e) => e.target === st.tab);
    if (!st.sel || !list.some((e) => e.id === st.sel)) st.sel = (list.find((e) => !pr.knowsEnchant(e.id) && e.level <= lvl) || list.find((e) => !pr.knowsEnchant(e.id)) || list[0]).id;
    const sel = enchantById(st.sel);

    const root = el('div', 'cf en en-trainer');
    root.appendChild(el('div', 'cf-head', `<div><b>${esc(opts.npcName || 'Enchanting Trainer')}</b><span>Enchanting Trainer · Your gold: <b class="trn-gold" style="display:inline;font-size:13px">${pr.gold}</b>. A new enchantment opens every few Enchanting levels, all the way to 99. Bind what you learn at the Enchanting window (Stats page).</span></div><div class="cf-lvl"><small>Enchanting</small><b>${lvl}</b></div>`));
    root.appendChild(tabRow(Object.entries(ENCHANT_TARGET).map(([id, label]) => [id, label, `${ENCHANTS.filter((e) => e.target === id && pr.knowsEnchant(e.id)).length}/${ENCHANTS.filter((e) => e.target === id).length} learned`]), st.tab, (id) => { st.tab = id; st.sel = null; game.audio?.select?.(); paint(); }));

    const main = el('div', 'cf-main');
    const rows = el('div', 'en-list en-teach');
    for (const e of list) {
      const knows = pr.knowsEnchant(e.id);
      const open = lvl >= e.level;
      const row = el('button', `en-row${e.id === st.sel ? ' sel' : ''}${knows ? ' on' : open ? '' : ' locked'}`);
      row.type = 'button';
      row.dataset.ench = e.id;
      row.appendChild(swatch(e));
      row.appendChild(el('span', 'en-name', `<b>${esc(e.name)}</b><small>Level ${e.level} · ${knows ? 'Learned' : `${learnGold(e)} gold`}</small>`));
      row.onclick = () => { st.sel = e.id; game.audio?.select?.(); paint(); };
      rows.appendChild(row);
    }
    main.appendChild(rows);

    const d = el('div', 'cf-detail');
    const view = el('div', 'cf-view en-view');
    const cv = document.createElement('canvas');
    view.appendChild(cv);
    d.appendChild(view);
    const demo = (st.tab === 'weapon' ? gearById(pr.data.weapon) : gearById(Object.values(pr.data.armor || {}).find(Boolean))) || GEAR.find((g) => (st.tab === 'weapon' ? g.type === 'weapon' : g.type === 'armor' && g.slot === 'chest'));
    requestAnimationFrame(() => {
      if (!cv.isConnected || !demo) return;
      stopPreview?.();
      stopPreview = enchantPreview(cv, demo, sel);
    });
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(sel.name)));
    info.appendChild(el('p', 'cf-desc', esc(sel.desc)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Enchanting ${sel.level}`, lvl >= sel.level));
    tags.appendChild(reqPill(`${learnGold(sel)} gold to learn`, pr.gold >= learnGold(sel) || pr.knowsEnchant(sel.id)));
    tags.appendChild(el('span', 'cf-pill', `${ENCHANT_TARGET[sel.target]}`));
    tags.appendChild(el('span', 'cf-pill', `Bind: ${esc(essenceText(essenceCost(sel)))} · ${applyXp(sel)} XP`));
    info.appendChild(tags);
    const why = pr.learnEnchantBlock(sel.id);
    const acts = el('div', 'cf-acts');
    acts.appendChild(button(why || `Learn ${sel.name} (${learnGold(sel)} gold)`, { go: !why, disabled: !!why, onClick: () => learn(sel) }));
    acts.appendChild(button('Open Enchanting', { onClick: () => game.hud.openPanel('enchanting', game) }));
    info.appendChild(acts);
    d.appendChild(info);
    main.appendChild(d);
    root.appendChild(main);
    body.appendChild(root);
  };

  const learn = (e) => {
    if (!game.progress.learnEnchant(e.id)) {
      game.hud.toast(game.progress.learnEnchantBlock(e.id) || 'Not yet.', 1800);
      return;
    }
    game.syncGoldFromProgress?.();
    game.audio?.quest?.();
    game.hud.toast(`${e.name} learned. Bind it at the Enchanting window.`, 2000);
    paint();
  };

  paint();
  return () => {
    stopPreview?.();
    stopPreview = null;
  };
}

// Account-independent preferences. Never put stock counts or character snapshots in a preset.
export function preference(pr, key, value) {
  if (!pr?.address) return null;
  const at = 'mg:prep:1:' + pr.address + ':' + key;
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(at));
    if (value === null) localStorage.removeItem(at);
    else localStorage.setItem(at, JSON.stringify(value));
    return true;
  } catch { return null; }
}

export function itemRefs(items) {
  return items.map(it => ({
    id: it.id,
    ...(it._equippedWeapon ? { equipped: true } : {}),
    ...(it.bagRef ? { bagRef: it.bagRef.k } : {}),
  }));
}

export function validLayout(saved, size) {
  if (!Array.isArray(saved) || saved.length !== size) return false;
  const seen = new Set();
  for (const ref of saved) {
    if (!ref || typeof ref.id !== 'string' || !ref.id || ref.id.length > 128) return false;
    const key = ref.equipped ? 'equipped' : ref.id;
    if (key === 'empty') continue;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

// A single short grace window. The regular cast path still charges the cost and enforces cooldown.
export function queueTap(game, slot, id, now) {
  const p = game.player;
  const left = p.cds?.[id];
  if (!(left > 0 && left <= 0.15) || p.state === 'roll' || p.state === 'stagger') return false;
  game.waitingTap = { slot, id, player: p, character: game.character, target: game.targeting?.monster, until: now + 250 };
  return true;
}

export function takeTap(game, now, blocked) {
  const q = game.waitingTap;
  if (!q) return;
  const p = game.player;
  if (blocked || !game.started || p !== q.player || game.character !== q.character || now > q.until ||
      p.dead || p.state === 'roll' || p.state === 'stagger' || game.mmo?.pvpMatchId ||
      game.targeting?.monster !== q.target || q.target?.dead || game.progress.equipped()[q.slot] !== q.id) {
    game.waitingTap = null;
    return;
  }
  if (p.cds?.[q.id] > 0) return;
  game.waitingTap = null;
  game.castSlot(q.slot);
}

// Defer distant scenery on slow frames. Underfoot meshes remain exempt in World.revealAround.
export function revealBudget(normal, frameMs, spentMs, jump) {
  if (jump) return normal;
  if (frameMs >= 46 || spentMs >= 14) return Math.max(3, Math.floor(normal / 3));
  if (frameMs >= 24 || spentMs >= 8) return Math.ceil(normal * 0.65);
  return normal;
}

export function missingParts(pr, gear, nameOf) {
  return Object.entries(gear.recipe || {}).flatMap(([id, need]) => {
    const left = need - pr.stockOf(id);
    return left > 0 ? [left + ' ' + nameOf(id)] : [];
  });
}

export function preparation(game, selected) {
  const pr = game.progress;
  if (!pr || !selected.length) return '';
  const toughest = selected.reduce((a, b) => a.bossLevel >= b.bossLevel ? a : b);
  const belt = id => game.baseItems?.find(i => i.id === id)?.count || 0;
  const pots = ['potion_medium', 'potion_large', 'potion_great'].reduce((n, id) => n + (pr.good?.(id) || 0), belt('potion'));
  const hints = [pr.weaponItem?.name || 'Starter blade', (pr.defense || 0) + ' defense',
    pots ? pots + ' health potion' + (pots === 1 ? '' : 's') : 'Bring healing supplies'];
  if (selected.some(r => !r.suits)) hints.push('Above your suggested level');
  if (toughest.bossLevel > 99) hints.push('Boss ' + toughest.bossLevel + ' · bring earlier dungeon gear');
  return hints.join(' · ');
}

export function rangedPrep(game) {
  const pr = game.progress;
  const ranger = pr?.classId === 'ranger';
  if (!ranger && pr?.classId !== 'mage') return '';
  const escape = ranger ? 'disengage' : 'blink';
  const name = ranger ? 'Disengage' : 'Blink';
  const ammo = pr.data?.ammo;
  const n = ammo && pr.arrowsCarried?.(ammo);
  const supply = ranger ? (n ? n + ' selected arrows' : 'Check arrows and select ammo')
    : (game.baseItems?.find(i => i.id === 'manapotion')?.count || 0) + ' spirit philters';
  const tip = pr.equipped?.().includes(escape) ? 'Keep ' + name + ' ready for boss strikes'
    : pr.hasSkill?.(escape) ? 'Slot ' + name + ' to escape a strike' : 'Learn ' + name + ' at your class trainer';
  return supply + ' · ' + tip;
}

export function recordBlow(player, name, damage, now) {
  if (!(damage > 0) || !Number.isFinite(damage)) return;
  const hits = (player.recentBlows || []).filter(hit => now - hit.at <= 8000);
  hits.push({ name, damage, at: now });
  player.recentBlows = hits.slice(-3);
}

export function defeatLine(player, now) {
  const hits = player.recentBlows?.filter(hit => now - hit.at <= 8000);
  if (!hits?.length) return '';
  return 'Recent hits · ' + hits.map(hit => hit.name + ' −' + hit.damage).join(' › ');
}

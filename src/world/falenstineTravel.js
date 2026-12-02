import { FALENSTINE as V, KEEP, falenstineArea } from '../data/falenstine.js';
import { countryArea, inRegion } from '../data/falenstineCountry.js';
import { enterCave, leaveCave } from './cave.js';
import { spawnRealmFolk } from '../entities/ambient.js';

/** Make the castle's people the first time a hunter goes in, so the rest of the game boots without them. */
export function ensureKeepFolk(game) {
  const keep = game.world.falenstineKeep;
  if (!keep || keep.folkMade || !game.ambient) return;
  keep.folkMade = true;
  keep.npcs = spawnRealmFolk(game, keep.folk.map((p) => ({ ...p, spot: `fal-${p.key}` })));
}

function nameArea(game, holder, x, z, lx, lz) {
  const area = falenstineArea(lx, lz);
  void x;
  void z;
  if (area !== holder.lastArea) {
    holder.lastArea = area;
    game.hud.setArea(area);
  }
}

/**
 * Runs every frame. In the open city: names the district on the HUD and opens the castle door. Inside the castle:
 * names the floor and carries the hunter up and down the stairs and out of the great doors.
 */
export function updateFalenstine(game, dt) {
  const w = game.world;
  const city = w.falenstine;
  if (!city || !game.started || !game.player || game.voyage) return;
  city.update?.(dt);
  const P = game.player.pos;
  if (w.realm === 'over') {
    if (!inRegion(P.x, P.z)) {
      city.lastArea = null;
      return;
    }
    const lx = P.x - V.ox;
    const lz = P.z - V.oz;
    const area = city.contains(P.x, P.z) ? falenstineArea(lx, lz) : countryArea(lx, lz);
    if (area !== city.lastArea) {
      city.lastArea = area;
      game.hud.setArea(area);
    }
    if (!city.contains(P.x, P.z)) return;
    city.warpCool = Math.max(0, (city.warpCool || 0) - dt);
    if (city.warpCool > 0) return;
    for (const wp of city.warps) {
      if (Math.hypot(P.x - wp.x, P.z - wp.z) >= wp.r) continue;
      const keep = w.falenstineKeep;
      if (!keep) return;
      enterCave(game, keep);
      ensureKeepFolk(game);
      game.player.yaw = wp.to.yaw;
      game.cam.targetYaw = wp.to.yaw + Math.PI;
      game.snapCamera();
      keep.lastArea = null;
      keep.warpCool = 1.6;
      game.hud.banner(V.name, wp.area, 2200);
      return;
    }
    return;
  }
  const keep = w.falenstineKeep;
  if (w.realm !== 'cave' || w.den !== keep || !keep) return;
  keep.warpCool = Math.max(0, (keep.warpCool || 0) - dt);
  nameArea(game, keep, P.x, P.z, P.x - KEEP.ox, P.z - KEEP.oz);
  if (keep.warpCool > 0) return;
  for (const wp of keep.warps) {
    if (Math.hypot(P.x - wp.x, P.z - wp.z) >= wp.r) continue;
    if (wp.to.realm === 'city') {
      leaveCave(game);
      game.player.yaw = wp.to.yaw;
      game.cam.targetYaw = wp.to.yaw + Math.PI;
      game.snapCamera();
      city.warpCool = 2;
      return;
    }
    P.set(wp.to.x, keep.heightAt(wp.to.x, wp.to.z), wp.to.z);
    game.player.vel?.set(0, 0, 0);
    game.player.knock?.set(0, 0, 0);
    game.player.yaw = wp.to.yaw;
    game.cam.targetYaw = wp.to.yaw + Math.PI;
    game.snapCamera();
    keep.warpCool = 1.6;
    keep.lastArea = null;
    game.audio.select?.();
    game.hud.toast(wp.label, 1800);
    game.hud.banner('Castle Falenstine', wp.area, 2200);
    return;
  }
}

import { loadGameMap } from '../src/admin/gameMap.js';
import { ZONE } from '../src/world/terrain.js';

/**
 * Runs in the page (built-world.mjs): the whole world, a way to stream a continent in round a spot, and `ground`,
 * which says where a monster may stand: dry, walkable, outside every town, and clear of walls, trees and buildings.
 */
export async function builtWorld() {
  const { world } = await loadGameMap(() => {});
  const game = { player: { pos: { x: 0, y: 0, z: 0 } }, world, hud: {} };
  world.realm = 'over';
  // Stream the continent in round a spot until the tile underfoot (and its trees and walls) is built.
  const loadAround = (x, z) => {
    const stream = [world.casindora, world.gidra].find((s) => s?.near(x, z, 0));
    if (!stream) return;
    game.player.pos.x = x;
    game.player.pos.z = z;
    for (let i = 0; i < 4000; i++) {
      stream.update(game, 0.016, i * 0.016);
      const land = world.landAt(x, z);
      if (stream.awake && land && !stream.job) break;
    }
  };
  const ground = {
    at(x, z) {
      if (!world.playable(x, z) || world.isWater(x, z) || world.onDock?.(x, z, 0.4)) return { ok: false };
      const zone = world.zoneAt(x, z);
      // The tops of Gidra's basalt columns are MINE ground too, and as good to stand on as any.
      const mine = zone === ZONE.MINE && world.landAt(x, z)?.kind !== 'gidra';
      if (zone === ZONE.TOWN || mine || zone === ZONE.WATER || zone === ZONE.LAKE) return { ok: false };
      return { ok: true, y: world.heightAt(x, z) };
    },
    clear: (x, z, r = 0.75) => !world.resolve({ x, z }, r),
  };
  return { world, loadAround, ground };
}

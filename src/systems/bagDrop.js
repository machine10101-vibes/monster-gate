/** Click-and-hold on a bag cell before Use / Drop appears. */
export const BAG_HOLD_MS = 450;
/** Steps in front of the hunter so a dropped stack is not picked up underfoot. */
export const BAG_TOSS_DIST = 1.4;
/** Magnet and pickup wait so a just-dropped stack can be walked away from. */
export const BAG_TOSS_SIT = 1.5;

export function tossFrom(pos, yaw, dist = BAG_TOSS_DIST) {
  const a = Number(yaw) || 0;
  return {
    x: pos.x + Math.sin(a) * dist,
    z: pos.z + Math.cos(a) * dist,
  };
}

/**
 * A refused World 1 drop must return the original piece, including its upgrades.
 * Only call the undo on a definite refusal, never a timeout or a successful drop.
 */
export function takeGearForDrop(progress, id) {
  const { address, data } = progress;
  const enchant = data.enchants[id];
  const upgrade = data.upgrades[id];
  const worn = progress.worn(id);
  if (!progress.releaseCrafted(id)) return null;
  let returned = false;
  return () => {
    if (returned || progress.address !== address) return false;
    returned = true;
    const bag = progress.data;
    bag.crafted[id] = true;
    if (enchant) bag.enchants[id] = enchant;
    if (upgrade) bag.upgrades[id] = upgrade;
    if (worn) progress.restoreWorn(id);
    progress.save();
    return true;
  };
}

/** Primary bag action plus whether that cell can be tossed on the ground. */
export function bagHoldChoices(item) {
  const actions = item?.actions || (item?.action ? [{ label: item.action, run: item.run }] : []);
  const use = actions.find((a) => a && a.label && a.run) || null;
  // A cell marked `keep` (a bound piece, such as a mount) has no Drop.
  const drop = item?.drop && item.drop.k && !item.keep ? item.drop : null;
  return { use, drop };
}

/** Set aside a stack while World 1 considers a drop. A refusal returns the original bag contents
 * even if another pickup filled the free slot. It is neither a new reward nor a quiver refill. */
export function takeStackForDrop(progress, kind, id, n) {
  const good = kind === 'good';
  if (!good && kind !== 'part') return null;
  const address = progress.address;
  if (!(good ? progress.takeGood(id, n) : progress.takePart(id, n))) return null;
  let returned = false;
  return () => {
    if (returned || progress.address !== address) return false;
    returned = true;
    if (good) progress.data.goods[id] = progress.good(id) + n;
    else progress.data.materials[id] = progress.count(id) + n;
    progress.save();
    return true;
  };
}

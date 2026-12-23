/**
 * What stands between the follow camera and the hunter in a den (a root over the walk, a beam, a crow perch) steps
 * aside while it does. Only for this player's own picture: nothing here touches what blocks a step or a shot.
 */

/** Whether point `p` ([x, y, z]) lies within `r` of the straight line from the camera to the hunter. */
export function nearSight(p, cam, at, r) {
  const dx = at.x - cam.x;
  const dy = (at.y ?? 0) + 1 - cam.y;
  const dz = at.z - cam.z;
  const t = Math.max(0, Math.min(1, ((p[0] - cam.x) * dx + (p[1] - cam.y) * dy + (p[2] - cam.z) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return Math.hypot(p[0] - cam.x - dx * t, p[1] - cam.y - dy * t, p[2] - cam.z - dz * t) < r;
}

/** Points along the head and down both legs of an arch over the way, taken from the size of its own meshes. */
export function archLine(g) {
  let half = 0;
  let top = 0;
  for (const c of g.children) {
    if (!c.geometry) continue;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    const { min, max } = c.geometry.boundingBox;
    half = Math.max(half, -min.x, max.x);
    top = Math.max(top, max.y);
  }
  const at = (x, y) => [g.position.x + Math.cos(g.rotation.y) * x, g.position.y + y, g.position.z - Math.sin(g.rotation.y) * x];
  const head = [-1, -0.67, -0.33, 0, 0.33, 0.67, 1].map((k) => at(k * half * 0.9, top * 0.88));
  return [...head, at(-half * 0.9, top * 0.55), at(half * 0.9, top * 0.55)];
}

/** Hides each of `list` ({ g, line }) that has a point of its line within `r` of the camera's sight of the hunter. */
export function stepAside(list, cam, at, r) {
  for (const { g, line } of list) if (line.some((p) => nearSight(p, cam, at, r))) g.visible = false;
}

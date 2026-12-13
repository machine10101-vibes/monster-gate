/**
 * Camera modes. "classic" is the game's original high, angled follow camera. "free" is a third-person
 * orbit camera: the hunter can orbit all the way round, tilt the angle from overhead down to below the
 * shoulder, pull far back for a wide view or zoom all the way in, where it becomes a first-person view.
 *
 * The camera is each player's own view of the shared world: it changes nothing that other players see.
 */

export const CAMERA_MODE_KEY = 'mg-camera-mode';
export const CAMERA_MODES = [
  { id: 'classic', label: 'Classic' },
  { id: 'free', label: 'Free orbit' },
];

/** Free camera limits. Distances are from the hunter's head; pitch is the camera's height angle (radians, + above). */
export const FREE_CAM = {
  minDist: 0,
  maxDist: 40,
  defaultDist: 10,
  minPitch: -0.6,
  maxPitch: 1.4,
  defaultPitch: 0.38,
  /** At or under this distance the camera is first person. */
  firstPerson: 0.9,
  /** Height of the orbit point (the head) and of the eyes above the hunter's feet. */
  headY: 1.55,
  eyeY: 1.62,
  /** How far above the ground the camera stays. */
  groundClear: 0.45,
};

export function readCameraMode(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { return store?.getItem(CAMERA_MODE_KEY) === 'free' ? 'free' : 'classic'; } catch { return 'classic'; }
}

export function writeCameraMode(mode, store = typeof localStorage !== 'undefined' ? localStorage : null) {
  const m = mode === 'free' ? 'free' : 'classic';
  try { store?.setItem(CAMERA_MODE_KEY, m); } catch { /* private mode */ }
  return m;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function clampFreePitch(pitch) {
  return clamp(Number(pitch) || 0, FREE_CAM.minPitch, FREE_CAM.maxPitch);
}

/**
 * One wheel or pinch step on the free camera's distance. Steps scale with the distance, so the far end
 * moves quickly and the near end finely; zooming in past the first-person line snaps all the way in, and
 * zooming out of first person starts just behind the head.
 */
export function zoomFreeDist(dist, step) {
  const d = clamp(Number(dist) || 0, FREE_CAM.minDist, FREE_CAM.maxDist);
  const s = Number(step) || 0;
  if (!s) return d;
  if (d <= FREE_CAM.firstPerson && s > 0) return 2;
  const next = d + s * Math.max(0.6, d * 0.14);
  if (next <= FREE_CAM.firstPerson + 0.6) return FREE_CAM.minDist;
  return clamp(next, FREE_CAM.minDist, FREE_CAM.maxDist);
}

export function isFirstPerson(dist) {
  return (Number(dist) || 0) <= FREE_CAM.firstPerson;
}

/**
 * How far the orbit camera can sit from `look` along (yaw, pitch) before it would go under the ground.
 * Walks out from the head; the camera stops short of the first point that is too low, so on a slope or
 * looking up from low down it slides in toward the hunter instead of sinking into the hill.
 */
export function freeClearDist(look, yaw, pitch, dist, heightAt, steps = 16) {
  const span = Number(dist) || 0;
  if (span <= 0.5 || typeof heightAt !== 'function' || !look) return span;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sx = Math.sin(yaw) * cp;
  const sz = Math.cos(yaw) * cp;
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * span;
    const ground = Number(heightAt(look.x + sx * t, look.z + sz * t));
    if (Number.isFinite(ground) && look.y + sp * t < ground + FREE_CAM.groundClear) {
      return Math.max(0.6, ((i - 1) / steps) * span);
    }
  }
  return span;
}

/**
 * Where the free camera stands and what it looks at. `foot` is the hunter's position (feet). In third
 * person the camera orbits the head at `dist`; in first person it stands at the eyes and looks out along
 * the yaw and pitch (the camera's yaw points from the hunter toward the camera, so the eyes look the other way).
 */
export function freeCameraPose(foot, yaw, pitch, dist, heightAt) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const bx = Math.sin(yaw) * cp;
  const bz = Math.cos(yaw) * cp;
  if (isFirstPerson(dist)) {
    const eye = { x: foot.x, y: foot.y + FREE_CAM.eyeY, z: foot.z };
    return {
      firstPerson: true,
      position: eye,
      target: { x: eye.x - bx * 10, y: eye.y - sp * 10, z: eye.z - bz * 10 },
      dist: 0,
    };
  }
  const look = { x: foot.x, y: foot.y + FREE_CAM.headY, z: foot.z };
  const d = freeClearDist(look, yaw, pitch, dist, heightAt);
  const position = { x: look.x + bx * d, y: look.y + sp * d, z: look.z + bz * d };
  const ground = typeof heightAt === 'function' ? Number(heightAt(position.x, position.z)) : NaN;
  if (Number.isFinite(ground) && position.y < ground + FREE_CAM.groundClear) position.y = ground + FREE_CAM.groundClear;
  return { firstPerson: false, position, target: look, dist: d };
}

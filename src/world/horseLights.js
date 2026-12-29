/**
 * What a token warhorse's hooves strike from the ground at a run, in its token's colours: `at` is where the hoof came down, `yaw`
 * the way it runs, `n` counts its hooves. Nothing here is thrown by chance, so every hunter near sees the same.
 */
const { sin, cos } = Math;

const LIGHTS = {
  /** A dash of light on the ground, left lying behind the hoof. */
  dash(fx, { x, y, z }, yaw, n, colors) {
    const [s, c] = [sin(yaw), cos(yaw)];
    const color = colors[n % colors.length];
    for (let i = 0; i < 6; i++) fx.emit(x - s * i * 0.13, y + 0.07, z - c * i * 0.13, -s * 0.5 * i, 0.12, -c * 0.5 * i, i < 2 ? 0xffffff : color, 0.1 - i * 0.009, 0.34 + i * 0.03, 0, [yaw, 0]);
  },
};

export function strikeLight(kind, fx, at, yaw, n, colors) {
  if (LIGHTS[kind]) LIGHTS[kind](fx, at, yaw, n, colors);
  else fx.dust(at.x, at.y + 0.05, at.z, 3, 1.5, colors[n % colors.length]);
}

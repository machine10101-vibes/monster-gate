/**
 * What a token warhorse's hooves strike from the ground at a run, in its token's colours: `at` is where the hoof came down, `yaw`
 * the way it runs, `n` counts its hooves. Nothing here is thrown by chance, so every hunter near sees the same.
 */
const { sin, cos } = Math;
const TAU = Math.PI * 2;

const LIGHTS = {
  /** A dash of light on the ground, left lying behind the hoof. */
  dash(fx, { x, y, z }, yaw, n, colors) {
    const [s, c] = [sin(yaw), cos(yaw)];
    const color = colors[n % colors.length];
    for (let i = 0; i < 6; i++) fx.emit(x - s * i * 0.13, y + 0.07, z - c * i * 0.13, -s * 0.5 * i, 0.12, -c * 0.5 * i, i < 2 ? 0xffffff : color, 0.1 - i * 0.009, 0.34 + i * 0.03, 0, [yaw, 0]);
  },
  /** Its mark: three slanted bars of light, one behind another, that rise and go out. */
  solana(fx, { x, y, z }, yaw, n, colors) {
    const [s, c] = [sin(yaw), cos(yaw)];
    for (let row = 0; row < 3; row++) {
      for (let i = -1; i <= 1; i++) {
        const [side, fore] = [i * 0.085, (1 - row) * 0.15 + i * (row === 1 ? -0.035 : 0.035)];
        fx.emit(x + c * side + s * fore, y + 0.08, z - s * side + c * fore, 0, 0.45 + row * 0.12, 0, colors[row], 0.085, 0.6 + row * 0.08, 0, [yaw, 0]);
      }
    }
  },
  /** Splinters of crystal, up and out from under it and down again. */
  klever(fx, { x, y, z }, yaw, n, colors) {
    for (let i = 0; i < 7; i++) {
      const a = yaw + n * 0.7 + (i * TAU) / 7;
      const out = 0.9 + (i % 3) * 0.35;
      fx.emit(x + sin(a) * 0.1, y + 0.06, z + cos(a) * 0.1, sin(a) * out, 1.9 + (i % 2) * 0.8, cos(a) * out, i === 0 ? 0xffd9ee : colors[(i + n) % 3], 0.06 + (i % 3) * 0.022, 0.5, 8, [a, 0.8]);
    }
  },
  /** A hexagon that opens on the ground round it. */
  cronos(fx, { x, y, z }, yaw, n, colors) {
    for (let i = 0; i < 12; i++) {
      // Its corners, and the middle of each side a little nearer in.
      const a = yaw + (i * TAU) / 12;
      const r = i % 2 ? 0.866 : 1;
      fx.emit(x + sin(a) * r * 0.12, y + 0.07, z + cos(a) * r * 0.12, sin(a) * r * 1.1, 0.05, cos(a) * r * 1.1, i % 2 ? colors[0] : colors[1 + (((i >> 1) + n) % 2)], i % 2 ? 0.05 : 0.075, 0.42, 0, [a, 0]);
    }
  },
};

export function strikeLight(kind, fx, at, yaw, n, colors) {
  if (LIGHTS[kind]) LIGHTS[kind](fx, at, yaw, n, colors);
  else fx.dust(at.x, at.y + 0.05, at.z, 3, 1.5, colors[n % colors.length]);
}

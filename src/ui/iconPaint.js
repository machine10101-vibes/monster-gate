/**
 * The brush every painted icon in the game is made with: outlines, light and the glyphs built from them, all in a
 * 48 by 48 space (centre C). The skills are composed from these in skillIcons.js and skillArt.js, the talents,
 * buttons, levels, flasks and signs in uiArt.js, so they all look like one set.
 */

export const C = 24;
export const INK = '#120a0e';

/* --------------------------------- helpers -------------------------------- */

export const lin = (ctx, x0, y0, x1, y1, stops) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
export const rad = (ctx, x, y, r, stops) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};

/** The light falls from the upper left on every shape, however the shape itself is turned. */
function bevel(ctx, build, w) {
  const m = ctx.getTransform?.();
  const k = m && Number.isFinite(m.a) ? m.a * m.d - m.b * m.c : 0;
  // One step down and to the right on the picture, in the shape's own directions.
  const s = k ? Math.sqrt(Math.abs(k)) * w * 0.62 : 0;
  const dx = k ? ((m.d - m.c) * s) / k : w * 0.62;
  const dy = k ? ((m.a - m.b) * s) / k : w * 0.62;
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineWidth = w * 1.9;
  for (const [way, color] of [[-1, 'rgba(20,6,30,0.38)'], [1, 'rgba(255,255,255,0.42)']]) {
    ctx.save();
    ctx.translate(dx * way, dy * way);
    ctx.beginPath();
    build(ctx);
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** A filled outline. One with a line round it stands off the picture: it throws a shadow and is lit along its edges. */
export function shape(ctx, build, fill, line = INK, lw = 2) {
  const solid = !!line && lw >= 1.5;
  ctx.save();
  if (solid) {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 4;
  }
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  ctx.fillStyle = graded(ctx, fill);
  ctx.fill();
  ctx.restore();
  if (solid) bevel(ctx, build, Math.min(lw, 1.8) * 1.35);
  if (line) {
    ctx.beginPath();
    build(ctx);
    ctx.closePath();
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}

export function glow(ctx, x, y, r, color, a = 0.85) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.fillStyle = rad(ctx, x, y, r, [[0, color], [1, 'rgba(0,0,0,0)']]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function star(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.28, y - r * 0.28);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.28, y + r * 0.28);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.28, y + r * 0.28);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.28, y - r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function stroke(ctx, pts, color, w, cap = 'round') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

export function arc(ctx, x, y, r, a0, a1, color, w) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
  ctx.restore();
}

export function withXf(ctx, x, y, rot, s, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  fn();
  ctx.restore();
}

/* --------------------------------- glyphs --------------------------------- */

export const STEEL = [[0, '#ffffff'], [0.45, '#c9d2dc'], [1, '#6f7a88']];
export const GOLD = [[0, '#fff4c2'], [0.5, '#e8b84a'], [1, '#8a5a1a']];

/** A sword in local space: hilt at (0, 14), tip at (0, -18). */
export function sword(ctx, x, y, rot, s = 1, blade = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-2.6, 8);
      c.lineTo(-2.6, -12);
      c.lineTo(0, -18);
      c.lineTo(2.6, -12);
      c.lineTo(2.6, 8);
    }, lin(ctx, -3, 0, 3, 0, blade), INK, 1.6);
    stroke(ctx, [[0, 6], [0, -14]], 'rgba(255,255,255,0.55)', 0.9);
    shape(ctx, (c) => c.rect(-7, 7.5, 14, 3), lin(ctx, 0, 7, 0, 11, GOLD), INK, 1.4);
    shape(ctx, (c) => c.rect(-1.6, 10.5, 3.2, 6), '#5a3a22', INK, 1.2);
    shape(ctx, (c) => c.arc(0, 18, 2.2, 0, Math.PI * 2), lin(ctx, 0, 16, 0, 20, GOLD), INK, 1.2);
  });
}

/** A bearded axe with a spike at its back: haft upright, edge to the right. */
export function axe(ctx, x, y, rot, s = 1, head = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => c.rect(-1.8, -17, 3.6, 34), lin(ctx, -2, 0, 2, 0, [[0, '#a8713f'], [1, '#4a2e18']]), INK, 1.4);
    for (const gy of [6, 9.5, 13]) stroke(ctx, [[-1.8, gy], [1.8, gy + 1.6]], '#2a180c', 1);
    shape(ctx, (c) => { c.moveTo(-1, -12.5); c.lineTo(-9, -9); c.lineTo(-1, -5.5); }, lin(ctx, 0, -13, 0, -5, head), INK, 1.5);
    shape(ctx, (c) => {
      c.moveTo(1, -12);
      c.quadraticCurveTo(7, -13, 11, -18.5);
      c.quadraticCurveTo(19, -8, 12, 4.5);
      c.quadraticCurveTo(9, -4, 1, -5);
    }, lin(ctx, 1, -16, 14, 2, head), INK, 1.6);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(11.4, -15.6);
    ctx.quadraticCurveTo(16.4, -7.5, 12, 1.6);
    ctx.stroke();
    ctx.restore();
    shape(ctx, (c) => c.rect(-3, -13, 6, 8.5), lin(ctx, 0, -13, 0, -4, GOLD), INK, 1.4);
  });
}

/** A war hammer: haft upright, a banded head across its top. */
export function hammer(ctx, x, y, rot, s = 1, head = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => c.rect(-1.8, -8, 3.6, 26), lin(ctx, -2, 0, 2, 0, [[0, '#a8713f'], [1, '#4a2e18']]), INK, 1.4);
    for (const gy of [8, 11.5, 15]) stroke(ctx, [[-1.8, gy], [1.8, gy + 1.6]], '#2a180c', 1);
    shape(ctx, (c) => { c.moveTo(-9, -15.5); c.lineTo(9, -15.5); c.lineTo(9, -6.5); c.lineTo(-9, -6.5); }, lin(ctx, 0, -16, 0, -6, head), INK, 1.6);
    for (const f of [-1, 1]) shape(ctx, (c) => { c.moveTo(f * 8, -17); c.lineTo(f * 12.5, -16); c.lineTo(f * 12.5, -6); c.lineTo(f * 8, -5); }, lin(ctx, 0, -17, 0, -5, head), INK, 1.5);
    shape(ctx, (c) => { c.moveTo(0, -14.5); c.lineTo(3.5, -11); c.lineTo(0, -7.5); c.lineTo(-3.5, -11); }, head === GOLD ? '#fff4c8' : lin(ctx, 0, -15, 0, -7, GOLD), INK, 1.1);
  });
}

export function shield(ctx, x, y, s, face = ['#7fb0e0', '#2a4a7a'], rim = GOLD, emblem = null) {
  withXf(ctx, x, y, 0, s, () => {
    const outline = (c) => {
      c.moveTo(-13, -14);
      c.lineTo(13, -14);
      c.lineTo(13, -2);
      c.quadraticCurveTo(12, 10, 0, 17);
      c.quadraticCurveTo(-12, 10, -13, -2);
    };
    shape(ctx, outline, lin(ctx, 0, -14, 0, 17, rim), INK, 2);
    withXf(ctx, 0, 0.5, 0, 0.78, () => shape(ctx, outline, lin(ctx, -10, -14, 10, 16, [[0, face[0]], [1, face[1]]]), null));
    // The left half stands in the light, with a ridge down the middle.
    withXf(ctx, 0, 0.5, 0, 0.76, () => shape(ctx, (c) => { c.moveTo(-13, -14); c.lineTo(0, -14); c.lineTo(0, 17); c.quadraticCurveTo(-12, 10, -13, -2); }, 'rgba(255,255,255,0.13)', null));
    stroke(ctx, [[-9, -10], [-9, 2]], 'rgba(255,255,255,0.45)', 1.4);
    for (const [rx, ry] of [[-11.5, -12.5], [11.5, -12.5], [0, 14.8]]) shape(ctx, (c) => c.arc(rx, ry, 1.3, 0, Math.PI * 2), '#fff6d8', INK, 0.8);
    if (emblem) emblem();
  });
}

export function flame(ctx, x, y, s = 1, hot = false) {
  withXf(ctx, x, y, 0, s, () => {
    const lick = (sc, col) =>
      withXf(ctx, 0, 0, 0, sc, () =>
        shape(ctx, (c) => {
          c.moveTo(0, 14);
          c.bezierCurveTo(-13, 12, -12, -2, -4, -8);
          c.bezierCurveTo(-4, -2, -1, -2, -1, -2);
          c.bezierCurveTo(-2, -10, 2, -14, 3, -18);
          c.bezierCurveTo(6, -10, 13, -4, 11, 5);
          c.bezierCurveTo(10, 11, 5, 14, 0, 14);
        }, col, sc === 1 ? INK : null, 1.6),
      );
    lick(1, lin(ctx, 0, -18, 0, 14, [[0, '#ffb040'], [1, '#c8261a']]));
    lick(0.68, lin(ctx, 0, -12, 0, 10, [[0, '#ffe070'], [1, '#ff7a1a']]));
    lick(0.38, hot ? '#ffffff' : '#fff4c0');
  });
}

export function snowflake(ctx, x, y, r, color = '#e8f8ff') {
  // A small one keeps thin arms, so that it does not close up into a blob.
  const w = Math.min(2.4, 0.7 + r * 0.17);
  const arms = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const at = (k, d = 0, l = 0) => [x + Math.cos(a) * r * k + Math.cos(a + d) * l, y + Math.sin(a) * r * k + Math.sin(a + d) * l];
    arms.push([[x, y], at(1)]);
    for (const k of r < 6 ? [0.55] : [0.42, 0.7]) for (const d of [-0.8, 0.8]) arms.push([at(k), at(k, d, r * 0.3)]);
  }
  for (const l of arms) stroke(ctx, l, INK, w + 1.9);
  for (const l of arms) stroke(ctx, l, color, w);
  shape(ctx, (c) => c.arc(x, y, Math.max(1, r * 0.17), 0, Math.PI * 2), '#ffffff', r < 6 ? null : INK, 1.1);
}

export function shard(ctx, x, y, w, h, rot, cols = ['#ffffff', '#9fe0ff', '#2f7ab8']) {
  withXf(ctx, x, y, rot, 1, () => {
    shape(ctx, (c) => {
      c.moveTo(0, -h);
      c.lineTo(w, -h * 0.35);
      c.lineTo(w * 0.7, h);
      c.lineTo(-w * 0.7, h);
      c.lineTo(-w, -h * 0.35);
    }, lin(ctx, -w, -h, w, h, [[0, cols[0]], [0.45, cols[1]], [1, cols[2]]]), INK, 1.6);
    stroke(ctx, [[0, -h], [0, h * 0.95]], 'rgba(255,255,255,0.6)', 1);
  });
}

export function bolt(ctx, pts, color = '#8fe8ff') {
  glowLine(ctx, pts, color);
  stroke(ctx, pts, INK, 5);
  stroke(ctx, pts, color, 3.2);
  stroke(ctx, pts, '#ffffff', 1.3);
}
export function glowLine(ctx, pts, color) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.35;
  stroke(ctx, pts, color, 9);
  ctx.restore();
}

export function arrow(ctx, x0, y0, x1, y1, tip = '#d9dde4', fletch = '#d8402e', s = 1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  stroke(ctx, [[x0, y0], [x1, y1]], INK, 4 * s);
  stroke(ctx, [[x0, y0], [x1, y1]], '#b98a4e', 2.2 * s);
  withXf(ctx, x1, y1, a, s, () => shape(ctx, (c) => {
    c.moveTo(6, 0);
    c.lineTo(-3, -4);
    c.lineTo(-1, 0);
    c.lineTo(-3, 4);
  }, tip, INK, 1.4));
  withXf(ctx, x0, y0, a, s, () => {
    shape(ctx, (c) => {
      c.moveTo(6, 0);
      c.lineTo(-1, -5);
      c.lineTo(2, 0);
    }, fletch, INK, 1);
    shape(ctx, (c) => {
      c.moveTo(6, 0);
      c.lineTo(-1, 5);
      c.lineTo(2, 0);
    }, fletch, INK, 1);
  });
}

export function bow(ctx, x, y, s = 1) {
  withXf(ctx, x, y, 0, s, () => {
    stroke(ctx, [[-2, -17], [-2, 17]], '#e8dcc0', 1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-2, -17);
    ctx.quadraticCurveTo(14, 0, -2, 17);
    ctx.stroke();
    ctx.strokeStyle = lin(ctx, 0, -17, 0, 17, [[0, '#c8935a'], [0.5, '#8a5a32'], [1, '#c8935a']]);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  });
}

/** A wolf's head in profile, looking right; `howl` lifts the muzzle and opens the mouth. */
export function wolf(ctx, x, y, s = 1, howl = false) {
  withXf(ctx, x, y, howl ? -0.62 : 0, s, () => {
    draw(ctx, 'M-1 -7L6 -16L8 -4Z', lin(ctx, 0, -16, 0, -3, [[0, '#7a8492'], [1, '#3a424e']]), INK, 1.6);
    if (howl) draw(ctx, 'M4 6L15 10L13 13L2 12Z', lin(ctx, 0, 5, 0, 13, [[0, '#8a93a0'], [1, '#434b57']]), INK, 1.5);
    draw(ctx, `M-13 14L-14 7L-11.5 6L-14 -1L-10.5 -2L-9 -16L-2 -7Q3 -8 7 -4L16.5 0.5Q18 2 16.5 5${howl ? 'L7 5.5L3 9' : 'L15 7.5L6 9L3 12'}L4 15L0 13.5L-2 17L-5 13.5L-8 17L-9.5 13Z`, lin(ctx, -10, -14, 12, 14, [[0, '#eef2f7'], [0.55, '#97a1af'], [1, '#4a525e']]), INK, 1.9);
    draw(ctx, 'M-8.5 -12.5L-4.5 -6.5L-8.5 -4Z', '#5b4450', null);
    draw(ctx, `M7 1.5L15.5 2.5L${howl ? '15 5L7.5 5.5' : '14.5 6L6.5 7.5'}Z`, 'rgba(255,255,255,0.6)', null);
    if (howl) for (const t of [8.5, 11.5, 14]) draw(ctx, `M${t - 1} 5L${t + 1} 5L${t} 7.8Z`, '#fffbe8', INK, 0.6);
    else { stroke(ctx, [[15.5, 5.3], [7, 6.5]], INK, 1.1); draw(ctx, 'M11.2 5.9L13.2 5.7L12.5 8.2Z', '#fffbe8', INK, 0.6); }
    for (const [a, b] of [[-9, 2], [-5, 5], [-9, 8], [-4, 10]]) stroke(ctx, [[a, b], [a + 2.5, b + 3.5]], 'rgba(40,46,58,0.5)', 1.2);
    draw(ctx, 'M1 -2.5L7 0L2.5 1.5Z', '#ffcf3a', INK, 1);
    shape(ctx, (c) => c.arc(16.2, 2, 1.7, 0, Math.PI * 2), INK, null);
  });
}

export function paw(ctx, x, y, s = 1, col = '#e8d8b8') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => c.ellipse(0, 4, 6, 5, 0, 0, Math.PI * 2), col, INK, 1.6);
    for (const [px, py] of [[-6, -3], [-2, -6.5], [2, -6.5], [6, -3]]) shape(ctx, (c) => c.ellipse(px, py, 2.2, 2.8, 0, 0, Math.PI * 2), col, INK, 1.4);
  });
}

export function skull(ctx, x, y, s = 1, col = '#e8e4d0') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.arc(0, -2, 10, Math.PI, 0);
      c.lineTo(10, 3);
      c.lineTo(6, 6);
      c.lineTo(6, 11);
      c.lineTo(-6, 11);
      c.lineTo(-6, 6);
      c.lineTo(-10, 3);
    }, lin(ctx, 0, -12, 0, 11, [[0, '#ffffff'], [1, col]]), INK, 1.8);
    shape(ctx, (c) => c.ellipse(-4, 0, 3, 3.4, 0, 0, Math.PI * 2), INK, null);
    shape(ctx, (c) => c.ellipse(4, 0, 3, 3.4, 0, 0, Math.PI * 2), INK, null);
    shape(ctx, (c) => {
      c.moveTo(0, 3);
      c.lineTo(-1.5, 6);
      c.lineTo(1.5, 6);
    }, INK, null);
    for (const tx of [-3.5, 0, 3.5]) stroke(ctx, [[tx, 8], [tx, 11]], INK, 1);
  });
}

export function drop(ctx, x, y, s, top, bottom) {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(0, -14);
      c.bezierCurveTo(4, -6, 10, 0, 10, 5);
      c.arc(0, 5, 10, 0, Math.PI);
      c.bezierCurveTo(-10, 0, -4, -6, 0, -14);
    }, lin(ctx, 0, -14, 0, 15, [[0, top], [1, bottom]]), INK, 2);
    shape(ctx, (c) => c.ellipse(-4, 4, 2, 4, 0.3, 0, Math.PI * 2), 'rgba(255,255,255,0.6)', null);
  });
}

export function cloud(ctx, x, y, s, a = '#b8f07a', b = '#3a7a2a') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-14, 8);
      c.arc(-9, 2, 6, Math.PI * 0.6, Math.PI * 1.6);
      c.arc(-1, -4, 8, Math.PI * 1.1, Math.PI * 1.95);
      c.arc(9, 1, 7, Math.PI * 1.4, Math.PI * 0.45);
      c.lineTo(-14, 8);
    }, lin(ctx, 0, -12, 0, 9, [[0, a], [1, b]]), INK, 2);
  });
}

export function eye(ctx, x, y, s, iris = '#ffc040') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-15, 0);
      c.quadraticCurveTo(0, -12, 15, 0);
      c.quadraticCurveTo(0, 12, -15, 0);
    }, '#f4efe2', INK, 2);
    shape(ctx, (c) => c.arc(0, 0, 6, 0, Math.PI * 2), rad(ctx, 0, 0, 6, [[0, '#fff0a0'], [1, iris]]), INK, 1.4);
    shape(ctx, (c) => c.ellipse(0, 0, 1.6, 4.6, 0, 0, Math.PI * 2), INK, null);
    shape(ctx, (c) => c.arc(-2, -2, 1.3, 0, Math.PI * 2), '#ffffff', null);
  });
}

export function crosshair(ctx, x, y, r, col = '#ff4a3a') {
  arc(ctx, x, y, r, 0, Math.PI * 2, INK, 4.2);
  arc(ctx, x, y, r, 0, Math.PI * 2, col, 2.2);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    stroke(ctx, [[x + dx * r * 0.45, y + dy * r * 0.45], [x + dx * r * 1.35, y + dy * r * 1.35]], INK, 4);
    stroke(ctx, [[x + dx * r * 0.45, y + dy * r * 0.45], [x + dx * r * 1.35, y + dy * r * 1.35]], col, 2);
  }
  shape(ctx, (c) => c.arc(x, y, 1.8, 0, Math.PI * 2), col, null);
}

export function heart(ctx, x, y, s, top = '#ff8a8a', bottom = '#b01a2a') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(0, 12);
      c.bezierCurveTo(-16, 2, -12, -12, 0, -5);
      c.bezierCurveTo(12, -12, 16, 2, 0, 12);
    }, lin(ctx, 0, -12, 0, 12, [[0, top], [1, bottom]]), INK, 2);
    shape(ctx, (c) => c.ellipse(-5, -4, 2.4, 3.2, -0.6, 0, Math.PI * 2), 'rgba(255,255,255,0.55)', null);
  });
}

export function cross(ctx, x, y, s, fill = lin(ctx, 0, -16, 0, 16, GOLD)) {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-3, -16);
      c.lineTo(3, -16);
      c.lineTo(3, -7);
      c.lineTo(11, -7);
      c.lineTo(11, -1);
      c.lineTo(3, -1);
      c.lineTo(3, 16);
      c.lineTo(-3, 16);
      c.lineTo(-3, -1);
      c.lineTo(-11, -1);
      c.lineTo(-11, -7);
      c.lineTo(-3, -7);
    }, fill, INK, 1.8);
  });
}

export function rays(ctx, x, y, r0, r1, n, color, w = 2.4, off = 0) {
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * Math.PI * 2;
    stroke(ctx, [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1]], color, w);
  }
}

export function waves(ctx, x, y, r0, n, color, spread = 0.9, dir = 0) {
  for (let i = 0; i < n; i++) {
    arc(ctx, x, y, r0 + i * 5, dir - spread, dir + spread, INK, 3.6);
    arc(ctx, x, y, r0 + i * 5, dir - spread, dir + spread, color, 1.8);
  }
}

export function cracks(ctx, x, y, color = '#ffb040') {
  const legs = [[[0, 0], [-6, -3], [-11, -1], [-17, -5]], [[0, 0], [5, -4], [9, -2], [16, -6]], [[0, 0], [-3, 5], [-8, 8]], [[0, 0], [4, 5], [10, 7]]];
  for (const l of legs) {
    const pts = l.map(([px, py]) => [x + px, y + py]);
    stroke(ctx, pts, INK, 4);
    stroke(ctx, pts, color, 1.8);
  }
}

export function whirl(ctx, x, y, r, color, hot = '#ffffff') {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    arc(ctx, x, y, r, a, a + 1.5, INK, 5);
    arc(ctx, x, y, r, a, a + 1.5, color, 3);
    arc(ctx, x, y, r, a + 0.9, a + 1.5, hot, 1.4);
    arc(ctx, x, y, r * 0.62, a + 0.6, a + 1.8, color, 1.8);
  }
}

export function tower(ctx, x, y, s = 1) {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-10, 16);
      c.lineTo(-10, -10);
      c.lineTo(-12, -10);
      c.lineTo(-12, -16);
      c.lineTo(-7, -16);
      c.lineTo(-7, -13);
      c.lineTo(-2, -13);
      c.lineTo(-2, -16);
      c.lineTo(2, -16);
      c.lineTo(2, -13);
      c.lineTo(7, -13);
      c.lineTo(7, -16);
      c.lineTo(12, -16);
      c.lineTo(12, -10);
      c.lineTo(10, -10);
      c.lineTo(10, 16);
    }, lin(ctx, -10, 0, 10, 0, [[0, '#d8dce4'], [0.5, '#9aa2ae'], [1, '#5a626e']]), INK, 2);
    for (let yy = -6; yy < 16; yy += 5) stroke(ctx, [[-10, yy], [10, yy]], 'rgba(18,10,14,0.45)', 1);
    shape(ctx, (c) => {
      c.moveTo(-4, 16);
      c.lineTo(-4, 8);
      c.arc(0, 8, 4, Math.PI, 0);
      c.lineTo(4, 16);
    }, '#2a1e14', null);
  });
}

export function vial(ctx, x, y, s, liquid = ['#c8ff8a', '#3a9a2a']) {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-3, -14);
      c.lineTo(3, -14);
      c.lineTo(3, -6);
      c.arc(0, 4, 10, -Math.PI * 0.35, Math.PI * 1.35);
      c.lineTo(-3, -6);
    }, 'rgba(220,240,255,0.35)', INK, 2);
    shape(ctx, (c) => {
      c.moveTo(-9, 2);
      c.lineTo(9, 2);
      c.arc(0, 4, 9, 0.2, Math.PI - 0.2);
    }, lin(ctx, 0, 2, 0, 13, [[0, liquid[0]], [1, liquid[1]]]), null);
    shape(ctx, (c) => c.rect(-4, -17, 8, 4), '#8a5a32', INK, 1.4);
    shape(ctx, (c) => c.ellipse(-4, 6, 1.6, 3, 0.3, 0, Math.PI * 2), 'rgba(255,255,255,0.6)', null);
  });
}

export function wing(ctx, x, y, s, flip = 1) {
  withXf(ctx, x, y, 0, s, () => {
    ctx.scale(flip, 1);
    for (let i = 0; i < 4; i++) {
      shape(ctx, (c) => {
        c.moveTo(0, -4 + i * 3);
        c.quadraticCurveTo(10 + i * 2, -14 + i * 5, 18 - i * 2, -10 + i * 7);
        c.quadraticCurveTo(10, -2 + i * 4, 0, 2 + i * 3);
      }, lin(ctx, 0, -10, 18, 10, [[0, '#ffffff'], [1, '#e8d08a']]), INK, 1.2);
    }
  });
}

/** A broken lump of rock, lit from above, with fire in its seams. */
export function rock(ctx, x, y, r, seam = '#ffb040') {
  withXf(ctx, x, y, r * 0.7, r / 10, () => {
    const edge = 'M-9 -3L-4 -9L4 -8.5L9.5 -3L9 5L3 9.5L-5 8.5L-9.5 3Z';
    draw(ctx, edge, '#6a4e42', INK, Math.min(3.2, 17 / r));
    draw(ctx, 'M-9 -3L-4 -9L4 -8.5L1 -3L-5 -1Z', '#c9a48a', null);
    draw(ctx, 'M4 -8.5L9.5 -3L9 5L4 1L1 -3Z', '#8f6c59', null);
    draw(ctx, 'M9 5L3 9.5L-5 8.5L-2 3L4 1Z', '#3d2a26', null);
    for (const l of [[[-9, 2], [-4, 1], [-2, 3], [-5, 8]], [[-4, 1], [1, -3], [4, 1], [9, 3]], [[1, -3], [3, -8]]]) {
      stroke(ctx, l, 'rgba(60,16,6,0.75)', 2.6);
      stroke(ctx, l, seam, 1.4);
    }
  });
}

export function sparks(ctx, pts, color) {
  for (const [x, y, r] of pts) star(ctx, x, y, r, color);
}

export function ctx2(ctx, fn) {
  ctx.save();
  fn();
  ctx.restore();
}

/* ------------------------------ rogue glyphs ------------------------------ */

export const VENOM = [[0, '#f0ffd0'], [0.45, '#9fe35a'], [1, '#2f7a22']];
export const DUSK = [[0, '#ffffff'], [0.45, '#c8b8ff'], [1, '#5a4aa8']];
export const BLOODED = [[0, '#ffffff'], [0.5, '#ffd0d0'], [1, '#c83a4a']];

/** A dagger in local space: pommel at (0, 16), tip at (0, -17). A short leaf blade on a dark stub guard. */
export function dagger(ctx, x, y, rot, s = 1, blade = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => {
      c.moveTo(0, -17);
      c.quadraticCurveTo(6.5, -4, 2.8, 4);
      c.lineTo(-2.8, 4);
      c.quadraticCurveTo(-6.5, -4, 0, -17);
    }, lin(ctx, -4, 0, 4, 0, blade), INK, 1.6);
    stroke(ctx, [[0, 2], [0, -12]], 'rgba(255,255,255,0.55)', 0.9);
    shape(ctx, (c) => c.rect(-6, 3.5, 12, 2.8), lin(ctx, 0, 3, 0, 7, [[0, '#a8a0c0'], [1, '#2a2438']]), INK, 1.3);
    shape(ctx, (c) => c.rect(-1.8, 6.3, 3.6, 6.5), '#4a2e3a', INK, 1.2);
    shape(ctx, (c) => c.arc(0, 14.2, 2.1, 0, Math.PI * 2), lin(ctx, 0, 12, 0, 16, [[0, '#d8d0f0'], [1, '#4a4460']]), INK, 1.2);
  });
}

/** A hooded head and shoulders, the cowl's peak at (0, -16). `eyes` is the colour of the glints inside, or null. */
export function hood(ctx, x, y, s = 1, cloth = ['#8a7ad0', '#1a1230'], eyes = '#ffe9a0') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(1, -16);
      c.bezierCurveTo(10, -15, 11, -5, 9, 2);
      c.quadraticCurveTo(16, 5, 17, 16);
      c.lineTo(-17, 16);
      c.quadraticCurveTo(-16, 5, -9, 2);
      c.bezierCurveTo(-11, -5, -9, -15, 1, -16);
    }, lin(ctx, -10, -16, 10, 16, [[0, cloth[0]], [1, cloth[1]]]), INK, 2);
    shape(ctx, (c) => {
      c.moveTo(0, -10);
      c.bezierCurveTo(6, -10, 7, -2, 5, 4);
      c.quadraticCurveTo(0, 9, -5, 4);
      c.bezierCurveTo(-7, -2, -6, -10, 0, -10);
    }, '#0b0712', null);
    stroke(ctx, [[-6, -11], [-8.5, -3]], 'rgba(255,255,255,0.35)', 1.3);
    if (eyes) for (const ex of [-2.5, 2.5]) shape(ctx, (c) => c.ellipse(ex, -1.5, 1.5, 0.9, ex * 0.12, 0, Math.PI * 2), eyes, null);
  });
}

/** A bare footprint, toes toward local -y, the big toe on the right. */
export function footprint(ctx, x, y, rot, s = 1, col = '#e8dcff') {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-4.6, -2);
      c.bezierCurveTo(-5.6, -8.5, 4.6, -9.5, 4.9, -2);
      c.bezierCurveTo(5, 3, 2.4, 4.5, 3, 9);
      c.bezierCurveTo(3.3, 13.5, -3.5, 13.5, -3.1, 9);
      c.bezierCurveTo(-2.8, 4.5, -4.2, 3, -4.6, -2);
    }, col, INK, 1.6);
    for (const [tx, ty, r] of [[3.3, -10.6, 2], [0.1, -11.9, 1.6], [-2.6, -11.3, 1.4], [-4.8, -9.8, 1.2], [-6.3, -7.6, 1.1]]) shape(ctx, (c) => c.arc(tx, ty, r, 0, Math.PI * 2), col, INK, 1);
  });
}

/** A soft boot in profile, toe to the right, cuff at the top. */
export function boot(ctx, x, y, s = 1, leather = ['#b08858', '#4a2e18']) {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-8, -13);
      c.lineTo(1, -13);
      c.lineTo(1, -1);
      c.quadraticCurveTo(11, 0, 12, 7);
      c.lineTo(12, 10);
      c.lineTo(-8, 10);
    }, lin(ctx, -8, -13, 10, 10, [[0, leather[0]], [1, leather[1]]]), INK, 2);
    shape(ctx, (c) => c.rect(-9, 10, 22, 2.6), '#2a1a10', INK, 1.2);
    shape(ctx, (c) => c.rect(-9.5, -16, 12, 4), leather[0], INK, 1.4);
    stroke(ctx, [[-5, -9], [-5, 5]], 'rgba(255,255,255,0.3)', 1.3);
  });
}

/** An eye `shut` of the way closed: the lid comes down over it, and at 1 only the lash line is left, in `lid`. */
export function lidded(ctx, x, y, s, shut, iris = '#b89aff', lid = '#4a3a78') {
  if (shut < 1) eye(ctx, x, y, s, iris);
  withXf(ctx, x, y, 0, s, () => {
    if (shut < 1) {
      shape(ctx, (c) => {
        c.moveTo(-15, 0);
        c.quadraticCurveTo(0, -12, 15, 0);
        c.quadraticCurveTo(0, -12 + shut * 22, -15, 0);
      }, lid, INK, 2);
      return;
    }
    arc(ctx, 0, -14, 20, Math.PI * 0.27, Math.PI * 0.73, INK, 4.6);
    for (const lx of [-9, -3.5, 3.5, 9]) {
      const ly = -14 + Math.sqrt(400 - lx * lx);
      stroke(ctx, [[lx, ly], [lx * 1.3, ly + 5]], INK, 3.4);
      stroke(ctx, [[lx, ly], [lx * 1.3, ly + 5]], lid, 1.6);
    }
    arc(ctx, 0, -14, 20, Math.PI * 0.27, Math.PI * 0.73, lid, 2.4);
  });
}

/** A cut hanging in the air: a crescent round (x, y) from a0 to a1, `t` thick at its middle and sharp at both ends. */
export function slash(ctx, x, y, r, a0, a1, t = 4, cols = ['#ffffff', '#ff6a5a']) {
  const mid = (a0 + a1) / 2;
  const k = 2 * (r - t) - r * Math.cos((a1 - a0) / 2);
  const [x0, y0, x1, y1] = [x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r];
  shape(ctx, (c) => {
    c.arc(x, y, r, a0, a1);
    c.quadraticCurveTo(x + Math.cos(mid) * k, y + Math.sin(mid) * k, x0, y0);
  }, lin(ctx, x0, y0, x1, y1, [[0, cols[1]], [0.5, cols[0]], [1, cols[1]]]), INK, 1.4);
}

/** A crescent moon, horns to the right. */
export function moon(ctx, x, y, r, cols = ['#ffffff', '#b8a8f0']) {
  const a = 0.9;
  const d = r * 0.5;
  const b = Math.atan2(r * Math.sin(a), r * Math.cos(a) - d);
  shape(ctx, (c) => {
    c.arc(x, y, r, a, Math.PI * 2 - a);
    c.arc(x + d, y, Math.hypot(r * Math.cos(a) - d, r * Math.sin(a)), -b, b, true);
  }, lin(ctx, x - r, y - r, x + r, y + r, [[0, cols[0]], [1, cols[1]]]), INK, 1.6);
}

/** A gust of wind: a streak to the right from (x, y) that curls back over itself (under, for a negative `r`). */
export function gust(ctx, x, y, len, r, color = '#ffffff') {
  const up = r > 0;
  for (const [col, w] of [[INK, 4.2], [color, 2.2]]) {
    stroke(ctx, [[x, y], [x + len, y]], col, w);
    arc(ctx, x + len, y - r, Math.abs(r), up ? -Math.PI * 0.8 : -Math.PI * 0.5, up ? Math.PI * 0.5 : Math.PI * 0.8, col, w);
  }
}

/** A line with a dark edge, for a cut, a pulse or a streak that has to read on any backdrop. */
export function inked(ctx, pts, color, w = 2.2) {
  stroke(ctx, pts, INK, w + 2.2);
  stroke(ctx, pts, color, w);
}

/* ------------------------------ drawn outlines ------------------------------ */

const outlines = new Map();
/** An outline written as an SVG path (absolute M, L, Q, C and Z), as a function that lays it on a canvas. */
export function outline(d) {
  let steps = outlines.get(d);
  if (!steps) {
    steps = (d.match(/[MLQCZ][^MLQCZ]*/g) || []).map((s) => [s[0], ...(s.slice(1).match(/-?[\d.]+/g) || []).map(Number)]);
    outlines.set(d, steps);
  }
  return (c) => {
    for (const [k, ...n] of steps) {
      if (k === 'M') c.moveTo(n[0], n[1]);
      else if (k === 'L') for (let i = 0; i < n.length; i += 2) c.lineTo(n[i], n[i + 1]);
      else if (k === 'Q') for (let i = 0; i < n.length; i += 4) c.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3]);
      else if (k === 'C') for (let i = 0; i < n.length; i += 6) c.bezierCurveTo(...n.slice(i, i + 6));
      else c.closePath();
    }
  };
}
/** A shape from a written outline. */
export const draw = (ctx, d, fill, line = INK, lw = 1.8) => shape(ctx, outline(d), graded(ctx, fill, boxOf(d)), line, lw);
/** A fill from the light tone at the upper left to the dark one at the lower right of whatever shape it fills. */
export const tone = (ctx, cols, r = 14) => ({ cols, r });
/** A tone as a gradient over the box [x0, y0, x1, y1]; without a box, over a glyph `r` in size about the middle. */
function graded(ctx, fill, box) {
  if (!Array.isArray(fill?.cols)) return fill;
  const [x0, y0, x1, y1] = box || [-fill.r, -fill.r, fill.r, fill.r];
  const inset = (x1 - x0) * 0.2;
  return lin(ctx, x0 + inset, y0, x1 - inset, y1, fill.cols.map((c, i) => [i / (fill.cols.length - 1), c]));
}
/** The box round a written outline. */
const boxes = new Map();
function boxOf(d) {
  if (!boxes.has(d)) {
    const n = (d.match(/-?[\d.]+/g) || []).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2);
    boxes.set(d, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }
  return boxes.get(d);
}
/** A disc. */
export const disc = (ctx, x, y, r, fill, line = INK, lw = 1.6) => shape(ctx, (c) => c.arc(x, y, r, 0, Math.PI * 2), graded(ctx, fill, [x - r, y - r, x + r, y + r]), line, lw);
/** An oval. */
export const oval = (ctx, x, y, rx, ry, fill, line = INK, lw = 1.6, rot = 0) => shape(ctx, (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2), graded(ctx, fill, [x - rx, y - ry, x + rx, y + ry]), line, lw);
/** A box by its corner and size. */
export const box = (ctx, x, y, w, h, fill, line = INK, lw = 1.6) => shape(ctx, (c) => c.rect(x, y, w, h), graded(ctx, fill, [x, y, x + w, y + h]), line, lw);
/** A ring, seen flat on or from the side (`ry`), with a dark edge. */
export function ring(ctx, x, y, r, color, w = 2.4, ry = r) {
  ctx.save();
  for (const [col, lw] of [[INK, w + 2.2], [color, w]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
/** Paint `fn` at part strength. */
export function faint(ctx, a, fn) {
  ctx.save();
  ctx.globalAlpha = a;
  fn();
  ctx.restore();
}

/* ------------------------------- more glyphs -------------------------------- */

export const BRONZE = ['#ffe2b0', '#c98a45', '#5e3414'];
export const PLATE = ['#ffffff', '#b9c4d2', '#5a6675'];
export const GILT = ['#fff6cc', '#eab944', '#8a5614'];
export const BONE = ['#fffdf0', '#e4d9b8', '#94835c'];
export const LEATHER = ['#d9a066', '#8a5a32', '#432613'];
export const FROST = ['#ffffff', '#a8e4ff', '#2f7ab8'];
export const FEL = ['#e6ffb8', '#7fcf3c', '#285a16'];

/** A clenched fist, knuckles up. */
export function fist(ctx, x, y, s = 1, rot = 0, cols = ['#ffe0bd', '#d99a66', '#8a5230'], cuff = LEATHER) {
  withXf(ctx, x, y, rot, s, () => {
    draw(ctx, 'M-7 6L7 6L8 17L-8 17Z', tone(ctx, cuff));
    draw(ctx, 'M-10 -6Q-10 -2 -9 5Q-8 9 -4 9L6 9Q10 8 10 3L10 -6Z', tone(ctx, cols));
    for (let i = 0; i < 4; i++) shape(ctx, (c) => (c.roundRect ? c.roundRect(-10.4 + i * 5.1, -13, 5.2, 12, 2.4) : c.rect(-10.4 + i * 5.1, -13, 5.2, 12)), tone(ctx, cols, 12), INK, 1.5);
    draw(ctx, 'M-11 1Q-12 -4 -6 -3L5 -2Q9 -1 8 2Q7 5 3 4L-6 6Q-10 6 -11 1Z', tone(ctx, cols, 8), INK, 1.5);
  });
}

/** An open hand, fingers up. */
export function hand(ctx, x, y, s = 1, rot = 0, cols = ['#ffe6c8', '#dda270', '#935a36']) {
  withXf(ctx, x, y, rot, s, () => {
    draw(ctx, 'M-8 0Q-9 -13 -7 -13Q-4.5 -13 -4.5 -4L-4 -4Q-4.5 -17 -2 -17Q0.5 -17 0.5 -4L1 -4Q1.5 -16 4 -16Q6 -16 5.5 -3L6 -3Q7.5 -11 9.5 -10.5Q11 -10 9.5 1Q9 10 5 14L-4 14Q-7 11 -14 4Q-16 1 -13.5 0Q-11.5 -0.5 -8 3Z', tone(ctx, cols, 16));
    stroke(ctx, [[-4, 6], [1, 3], [6, 4]], 'rgba(90,40,20,0.45)', 1.2);
  });
}

/** A dome helm with a nose guard, horned or plain. */
export function helm(ctx, x, y, s = 1, { rot = 0, cols = PLATE, horns = true, eyes = null, trim = GILT } = {}) {
  withXf(ctx, x, y, rot, s, () => {
    if (horns) for (const f of [1, -1]) withXf(ctx, 0, 0, 0, 1, () => { ctx.scale(f, 1); draw(ctx, 'M7 -3Q20 -3 18 -17Q14 -9 5 -9Z', tone(ctx, BONE, 12)); });
    draw(ctx, 'M-9 2L9 2L8 12Q0 17 -8 12Z', '#1a1016');
    draw(ctx, 'M-11 4Q-12 -13 0 -13Q12 -13 11 4L6 5L6 12L10 13L11 4L-11 4L-10 13L-6 12L-6 5Z', tone(ctx, cols));
    draw(ctx, 'M-11 3Q-11.5 -13 0 -13Q11.5 -13 11 3Z', tone(ctx, cols));
    if (eyes) for (const e of [-1, 1]) { glow(ctx, e * 4, 7, 5, eyes, 0.9); draw(ctx, e < 0 ? 'M-6.5 6L-2 8L-6 9Z' : 'M6.5 6L2 8L6 9Z', eyes, null); }
    draw(ctx, 'M-12 1.5L12 1.5L12 5L2.2 5L1.5 13L-1.5 13L-2.2 5L-12 5Z', tone(ctx, trim, 10), INK, 1.5);
  });
}

/** A closed great helm with a slit across and breaths below. */
export function greathelm(ctx, x, y, s = 1, { cols = PLATE, trim = GILT, eyes = '#fff2b8', crest = null } = {}) {
  withXf(ctx, x, y, 0, s, () => {
    if (crest) draw(ctx, 'M-2 -12Q-4 -22 8 -20Q18 -17 15 -4Q11 -13 3 -12Z', tone(ctx, crest));
    draw(ctx, 'M-11 -9Q0 -16 11 -9L11.5 9L0 17L-11.5 9Z', tone(ctx, cols));
    draw(ctx, 'M-1.7 -13L1.7 -13L1.7 15.5L-1.7 15.5Z', tone(ctx, trim), INK, 1.3);
    draw(ctx, 'M-10 -3.5L10 -3.5L9.5 0.5L-9.5 0.5Z', '#120a0e', INK, 1);
    if (eyes) for (const e of [-1, 1]) { glow(ctx, e * 5, -1.5, 5, eyes, 0.8); oval(ctx, e * 5, -1.5, 2.2, 1, eyes, null); }
    for (const [px, py] of [[-6, 5], [-3.8, 8], [6, 5], [3.8, 8]]) disc(ctx, px, py, 1, INK, null);
  });
}

/** A banner on its pole, streaming right. */
export function banner(ctx, x, y, s = 1, cloth = ['#ff8a7a', '#c22a2a', '#5e0d14'], emblem = null) {
  withXf(ctx, x, y, 0, s, () => {
    box(ctx, -11, -15, 2.8, 33, tone(ctx, LEATHER, 16), INK, 1.4);
    disc(ctx, -9.6, -17, 2.6, tone(ctx, GILT, 3), INK, 1.3);
    draw(ctx, 'M-8 -14Q0 -18 6 -14Q11 -11 16 -13L12 -4L15 6Q9 9 4 5Q-2 2 -8 5Z', tone(ctx, cloth));
    if (emblem) emblem();
  });
}

/** A breastplate. */
export function breastplate(ctx, x, y, s = 1, cols = PLATE, trim = GILT, emblem = null) {
  withXf(ctx, x, y, 0, s, () => {
    for (const f of [-1, 1]) withXf(ctx, 0, 0, 0, 1, () => { ctx.scale(f, 1); draw(ctx, 'M6 -13Q17 -16 18 -5Q13 -7 9 -4Z', tone(ctx, cols)); });
    draw(ctx, 'M-11 -12L-6 -14Q0 -7 6 -14L11 -12Q14 -4 11 1L10 13Q0 18 -10 13L-11 1Q-14 -4 -11 -12Z', tone(ctx, cols));
    stroke(ctx, [[0, -9], [0, 15]], 'rgba(30,20,40,0.45)', 1.2);
    draw(ctx, 'M-10.5 9.5Q0 14 10.5 9.5L10 13Q0 18 -10 13Z', tone(ctx, trim, 8), INK, 1.3);
    if (emblem) emblem();
  });
}

/** Three raking claw marks. */
export function claws(ctx, x, y, s = 1, rot = 0.35, cols = ['#fff0e0', '#ff4a3a']) {
  withXf(ctx, x, y, rot, s, () => {
    for (const [dx, k] of [[-9, 0.82], [0, 1], [9, 0.82]]) withXf(ctx, dx, 0, 0, k, () => draw(ctx, 'M1 -17Q5 0 -1 17Q-5 0 1 -17Z', lin(ctx, -3, -14, 3, 14, [[0, cols[1]], [0.45, cols[0]], [1, cols[1]]]), INK, 1.6));
  });
}

/** A long curved fang, point down. */
export const fang = (ctx, x, y, s = 1, rot = 0, cols = BONE) => withXf(ctx, x, y, rot, s, () => draw(ctx, 'M-5 -11Q0 -14 5 -11Q6 4 -2 15Q-5 3 -5 -11Z', tone(ctx, cols)));

/** A mountain with snow on its peaks. */
export function mountain(ctx, x, y, s = 1, cols = ['#d5dbe6', '#8d97a8', '#3b4252'], snow = '#ffffff') {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-19 14L-9 -5L-4 1L4 -15L19 14Z', tone(ctx, cols, 18));
    draw(ctx, 'M4 -15L9.5 -4L6 -5.5L3.5 -1L1 -5L-1.5 -3.5Z', snow, INK, 1.2);
    draw(ctx, 'M-9 -5L-6 -1L-8 1L-10 0L-12 1Z', snow, INK, 1.2);
    stroke(ctx, [[5, 0], [2, 7], [6, 12]], 'rgba(20,16,30,0.4)', 1.3);
  });
}

/** An hourglass. */
export function hourglass(ctx, x, y, s = 1, sand = ['#fff0a8', '#e0a030'], rot = 0) {
  withXf(ctx, x, y, rot, s, () => {
    draw(ctx, 'M-8 -12L8 -12Q8 -4 1.5 0Q8 4 8 12L-8 12Q-8 4 -1.5 0Q-8 -4 -8 -12Z', 'rgba(220,240,255,0.42)');
    draw(ctx, 'M-6 -6L6 -6Q4 -2 0 0Q-4 -2 -6 -6Z', tone(ctx, sand, 8), null);
    draw(ctx, 'M-7 11Q-6 6 0 5Q6 6 7 11Z', tone(ctx, sand, 10), null);
    stroke(ctx, [[0, 0], [0, 6]], sand[0], 1.3);
    for (const yy of [-16, 12]) box(ctx, -11, yy, 22, 4, tone(ctx, GILT, 16), INK, 1.5);
    stroke(ctx, [[-5, -10], [-5, -7]], 'rgba(255,255,255,0.8)', 1.4);
  });
}

/** A crown of points. */
export function crown(ctx, x, y, s = 1, cols = GILT, gem = '#ff4a5a') {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-13 9L-15 -7L-7 0L0 -11L7 0L15 -7L13 9Z', tone(ctx, cols));
    box(ctx, -13, 7, 26, 4.5, tone(ctx, cols, 8), INK, 1.5);
    for (const [gx, gy] of [[-15, -8], [0, -12], [15, -8]]) disc(ctx, gx, gy, 2.3, tone(ctx, cols, 3), INK, 1.2);
    disc(ctx, 0, 3, 2.6, rad(ctx, -1, 2, 4, [[0, '#ffffff'], [0.4, gem], [1, '#3a0a10']]), INK, 1.2);
  });
}

/** A ring of light, seen from below. */
export function halo(ctx, x, y, r = 9, color = '#fff0a8') {
  glow(ctx, x, y, r * 1.5, color, 0.6);
  ring(ctx, x, y, r, color, 2.4, r * 0.32);
}

/** An anvil. */
export const anvil = (ctx, x, y, s = 1, cols = ['#dfe5ee', '#7d8798', '#2f3543']) => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-17 -9L13 -9L13 -4Q5 -2 5 4L10 8L10 12L-9 12L-9 8L-4 4Q-4 -1 -8 -3Q-15 -4 -17 -9Z', tone(ctx, cols));
  stroke(ctx, [[-13, -7], [11, -7]], 'rgba(255,255,255,0.65)', 1.3);
});

/** A feather, quill down. */
export const feather = (ctx, x, y, s = 1, rot = 0.4, cols = ['#ffffff', '#e8eefc', '#8a9ac0']) => withXf(ctx, x, y, rot, s, () => {
  draw(ctx, 'M0 11Q-10 6 -8 -4Q-6 -13 3 -18Q10 -8 7 1Q5 8 0 11Z', tone(ctx, cols, 15));
  inked(ctx, [[0, 18], [0.5, 6], [2, -13]], cols[2], 1);
  for (const [a, b, c, d] of [[1, 3, -5, -2], [1.5, -3, -4, -8], [1, 5, 5, 0], [2, -4, 6, -8]]) stroke(ctx, [[a, b], [c, d]], 'rgba(60,70,110,0.4)', 1);
});

/** A leaf with its vein. */
export const leaf = (ctx, x, y, s = 1, rot = 0.6, cols = FEL) => withXf(ctx, x, y, rot, s, () => {
  draw(ctx, 'M0 -15Q12 -5 0 13Q-12 -5 0 -15Z', tone(ctx, cols, 14));
  stroke(ctx, [[0, 17], [0, -9]], cols[2], 1.4);
  for (const k of [-4, 1, 6]) stroke(ctx, [[-4, k - 4], [0, k], [4, k - 4]], cols[2], 1);
});

/** A spotted mushroom. */
export const mushroom = (ctx, x, y, s = 1, cols = ['#e8b0ff', '#9a4ac8', '#451460']) => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-4 0L4 0Q3 7 6 13L-6 13Q-3 7 -4 0Z', tone(ctx, BONE, 10));
  draw(ctx, 'M-14 2Q-13 -13 0 -13Q13 -13 14 2Q0 6 -14 2Z', tone(ctx, cols, 12));
  for (const [px, py, r] of [[-6, -4, 2.4], [3, -7, 2.8], [8, -1, 1.8]]) oval(ctx, px, py, r, r * 0.8, '#fff6e0', null);
});

/** A funnel of wind. */
export function tornado(ctx, x, y, s = 1, cols = ['#eaf6ff', '#7aa4d8', '#24406e']) {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-17 -14Q0 -20 17 -14Q12 -4 8 2Q6 10 -1 18Q0 8 -5 2Q-12 -4 -17 -14Z', tone(ctx, cols, 18));
    for (const [yy, rx] of [[-13, 15], [-7, 11], [0, 7], [7, 4]]) {
      ring(ctx, yy * -0.05, yy, rx, cols[0], 1.6, rx * 0.26);
    }
  });
}

/** An open book. */
export function book(ctx, x, y, s = 1, cover = ['#c86a4a', '#7a2a1e', '#3a100c']) {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-19 -9L0 -6L19 -9L19 12L0 15L-19 12Z', tone(ctx, cover));
    for (const f of [-1, 1]) withXf(ctx, 0, 0, 0, 1, () => {
      ctx.scale(f, 1);
      draw(ctx, 'M0 -5Q8 -13 16.5 -10L16.5 8Q8 6 0 11Z', tone(ctx, ['#fffdf0', '#f0e2bc', '#b89a64']), INK, 1.5);
    });
  });
}

/** A spear, point up. */
export const spear = (ctx, x, y, rot = 0, s = 1, cols = PLATE) => withXf(ctx, x, y, rot, s, () => {
  box(ctx, -1.4, -9, 2.8, 29, tone(ctx, LEATHER, 16), INK, 1.3);
  draw(ctx, 'M0 -21Q5.5 -13 3 -7L-3 -7Q-5.5 -13 0 -21Z', tone(ctx, cols, 10));
  box(ctx, -3, -8, 6, 2.8, tone(ctx, GILT, 5), INK, 1.2);
});

/** A staff with a set stone. */
export function staff(ctx, x, y, rot = 0, s = 1, stone = ['#ffffff', '#8fd0ff', '#2a4ab0'], wood = LEATHER) {
  withXf(ctx, x, y, rot, s, () => {
    draw(ctx, 'M-1.7 -8L1.7 -8L1.5 20L-1.5 20Z', tone(ctx, wood, 18));
    draw(ctx, 'M-2 -6Q-10 -9 -7 -18Q-5 -12 0 -10Q5 -12 7 -18Q10 -9 2 -6Z', tone(ctx, GILT));
    glow(ctx, 0, -14, 9, stone[1], 0.7);
    disc(ctx, 0, -14.5, 4.6, rad(ctx, -1.5, -16, 6.5, [[0, stone[0]], [0.45, stone[1]], [1, stone[2]]]));
  });
}

/** A cut gem. */
export function gem(ctx, x, y, s = 1, cols = ['#ffffff', '#9fd8ff', '#2a5ab8']) {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-8 -11L8 -11L14 -3L0 14L-14 -3Z', tone(ctx, cols));
    draw(ctx, 'M-5 -3L5 -3L0 14Z', 'rgba(255,255,255,0.4)', null);
    stroke(ctx, [[-14, -3], [14, -3]], 'rgba(20,20,60,0.45)', 1.1);
    stroke(ctx, [[-8, -11], [-5, -3], [0, -11], [5, -3], [8, -11]], 'rgba(20,20,60,0.35)', 1);
    stroke(ctx, [[-7, -9.5], [-1, -9.5]], '#ffffff', 1.3);
  });
}

/** The sun: a disc in a wreath of points. */
export function sun(ctx, x, y, s = 1, cols = ['#ffffff', '#ffdf70', '#e88a1a'], face = false) {
  withXf(ctx, x, y, 0, s, () => {
    glow(ctx, 0, 0, 22, cols[1], 0.7);
    for (let i = 0; i < 12; i++) withXf(ctx, 0, 0, (i / 12) * Math.PI * 2, 1, () => draw(ctx, i % 2 ? 'M-3 -9L3 -9L0 -15Z' : 'M-3.6 -9L3.6 -9L0 -19Z', tone(ctx, cols, 16), INK, 1.3));
    disc(ctx, 0, 0, 10, rad(ctx, -3, -3, 14, [[0, cols[0]], [0.5, cols[1]], [1, cols[2]]]));
    if (face) {
      for (const e of [-1, 1]) arc(ctx, e * 3.8, -0.5, 1.8, Math.PI * 1.1, Math.PI * 1.9, '#7a3a10', 1.3);
      arc(ctx, 0, 2, 3.6, 0.4, Math.PI - 0.4, '#7a3a10', 1.3);
    }
  });
}

/** An orb of force with its light. */
export function orb(ctx, x, y, r, cols = ['#ffffff', '#c8a0ff', '#4a1a9a']) {
  glow(ctx, x, y, r * 2, cols[1], 0.75);
  disc(ctx, x, y, r, rad(ctx, x - r * 0.3, y - r * 0.35, r * 1.35, [[0, cols[0]], [0.45, cols[1]], [1, cols[2]]]));
  arc(ctx, x, y, r * 0.62, Math.PI * 1.05, Math.PI * 1.5, 'rgba(255,255,255,0.8)', r * 0.16);
}

/** A burst: a jagged star of `n` points. */
export function burst(ctx, x, y, r, n = 10, cols = ['#ffffff', '#ffd060', '#ff5a1a'], rot = 0) {
  glow(ctx, x, y, r * 1.3, cols[1], 0.7);
  for (const [k, fill] of [[1, cols[2]], [0.7, cols[1]], [0.4, cols[0]]]) shape(ctx, (c) => {
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = r * k * (i % 2 ? 0.55 : i % 4 ? 0.82 : 1);
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
  }, fill, k === 1 ? INK : null, 1.8);
}

/** An eagle's head in profile, looking right. */
export const eagle = (ctx, x, y, s = 1) => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-14 16Q-16 4 -11 -5Q-6 -15 4 -13Q12 -11 12 -4L8 2Q8 9 12 16L7 13L4 17L-1 13L-5 17L-9 13Z', tone(ctx, ['#ffffff', '#e9e4d8', '#8d8478'], 16));
  draw(ctx, 'M8 -8Q18 -9 19 0Q19 5 15 6Q15 1 8 1Q6 -4 8 -8Z', tone(ctx, GILT, 9));
  draw(ctx, 'M-1 -7L9 -5L2 -3Z', '#2a1c14', null);
  disc(ctx, 4, -3.5, 2.2, '#ffc21a', INK, 1.1);
  disc(ctx, 4.5, -3.5, 0.9, INK, null);
  for (const [a, b] of [[-8, 1], [-4, 6], [-9, 8]]) stroke(ctx, [[a, b], [a + 2, b + 4]], 'rgba(80,70,60,0.5)', 1.3);
});

/** A bird of fire, wings raised. */
export const phoenix = (ctx, x, y, s = 1) => withXf(ctx, x, y, 0, s, () => {
  glow(ctx, 0, 0, 24, '#ff8a1e', 0.65);
  const fire = [['#fff2a0', '#ff9a2a', '#c8261a'], ['#ffffff', '#ffe070', '#ff8a1e']];
  for (const f of [-1, 1]) withXf(ctx, 0, 0, 0, 1, () => {
    ctx.scale(f, 1);
    draw(ctx, 'M2 2Q8 -6 8 -17Q13 -11 14 -5Q17 -9 19 -14Q21 -2 13 5Q17 5 19 4Q15 12 3 10Z', tone(ctx, fire[0], 16));
    draw(ctx, 'M2 2Q8 -2 10 -8Q12 0 8 5Q12 6 14 6Q9 9 3 8Z', tone(ctx, fire[1], 10), null);
    draw(ctx, 'M0 8Q5 11 7 19Q3 17 0 14Z', tone(ctx, fire[0], 14), INK, 1.4);
  });
  draw(ctx, 'M0 -13Q5 -9 4 2Q3 10 0 20Q-3 10 -4 2Q-5 -9 0 -13Z', tone(ctx, fire[1], 14));
  draw(ctx, 'M-2 -12Q-1 -19 3 -20Q2 -16 4 -13Z', '#ff9a2a', INK, 1.1);
  for (const e of [-1, 1]) disc(ctx, e * 1.7, -7, 0.9, INK, null);
  draw(ctx, 'M-1.3 -5L1.3 -5L0 -1.5Z', '#c8501a', null);
});

/** A chalice. */
export const chalice = (ctx, x, y, s = 1, cols = GILT, wine = '#fff2b0') => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-2.5 5L2.5 5L3 12Q9 13 9 17L-9 17Q-9 13 -3 12Z', tone(ctx, cols));
  draw(ctx, 'M-12 -12L12 -12Q12 5 0 7Q-12 5 -12 -12Z', tone(ctx, cols));
  oval(ctx, 0, -12, 12, 3.2, wine, INK, 1.5);
  disc(ctx, 0, -3, 2.6, '#e83a4a', INK, 1.1);
});

/** Scales on a beam. */
export const scales = (ctx, x, y, s = 1, tilt = 0.16) => withXf(ctx, x, y, 0, s, () => {
  box(ctx, -1.6, -12, 3.2, 26, tone(ctx, GILT, 16), INK, 1.4);
  draw(ctx, 'M-8 17Q-7 13 0 13Q7 13 8 17Z', tone(ctx, GILT, 9), INK, 1.4);
  withXf(ctx, 0, -11, tilt, 1, () => {
    draw(ctx, 'M-16 -1.5Q0 -5 16 -1.5L16 1L-16 1Z', tone(ctx, GILT, 9), INK, 1.4);
    for (const f of [-1, 1]) withXf(ctx, f * 14, 0, -tilt, 1, () => {
      stroke(ctx, [[0, 0], [-6, 12]], '#f0dca0', 1.1);
      stroke(ctx, [[0, 0], [6, 12]], '#f0dca0', 1.1);
      draw(ctx, 'M-8 12L8 12Q6 18 0 18Q-6 18 -8 12Z', tone(ctx, GILT, 9), INK, 1.4);
    });
  });
  disc(ctx, 0, -14, 2.6, tone(ctx, GILT, 3), INK, 1.2);
});

/** A fanged, roaring mouth. */
export const maw = (ctx, x, y, s = 1, cols = ['#ff8a6a', '#b02a24', '#4a0a10']) => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-17 -4Q-10 -17 0 -13Q10 -17 17 -4Q18 8 9 15Q0 19 -9 15Q-18 8 -17 -4Z', tone(ctx, cols, 16));
  draw(ctx, 'M-13 -3Q-7 -9 0 -7Q7 -9 13 -3Q12 7 6 11Q0 13 -6 11Q-12 7 -13 -3Z', '#1c0408', INK, 1.4);
  draw(ctx, 'M-6 10Q0 3 6 10Q0 13 -6 10Z', '#e0586a', null);
  for (const [tx, h] of [[-9, 6], [-4.5, 4], [0, 3.5], [4.5, 4], [9, 6]]) draw(ctx, `M${tx - 2.2} -6L${tx + 2.2} -6L${tx} ${-6 + h * 1.35}Z`, '#fffbe8', INK, 0.9);
  for (const [tx, h] of [[-6, 5], [6, 5], [-2, 3], [2, 3]]) draw(ctx, `M${tx - 1.9} 10L${tx + 1.9} 10L${tx} ${10 - h}Z`, '#fffbe8', INK, 0.9);
});

/** A hunting horn, bell to the upper right. */
export const horn = (ctx, x, y, s = 1) => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M9 -15Q17 -13 18 -4Q15 0 11 0Q8 12 -6 13Q-15 13 -18 5Q-12 8 -6 6Q3 3 5 -9Z', tone(ctx, BONE, 16));
  draw(ctx, 'M8 -16Q18 -14 19 -4L16 -2Q14 -11 6 -11Z', tone(ctx, GILT, 9), INK, 1.4);
  for (const d of ['M-9 6L-7 13L-4 13L-5 5Z', 'M3 -2L10 3L8 6L1 1Z']) draw(ctx, d, tone(ctx, GILT, 9), INK, 1.2);
});

/** A cup of light in an iron cage. */
export const lantern = (ctx, x, y, s = 1, light = ['#ffffff', '#ffe58a', '#e8941a']) => withXf(ctx, x, y, 0, s, () => {
  glow(ctx, 0, 2, 22, light[1], 0.85);
  arc(ctx, 0, -13, 4.5, Math.PI, Math.PI * 2, INK, 4);
  arc(ctx, 0, -13, 4.5, Math.PI, Math.PI * 2, '#d8a850', 2);
  box(ctx, -8, -8, 16, 20, rad(ctx, 0, 2, 13, [[0, light[0]], [0.45, light[1]], [1, light[2]]]));
  flame(ctx, 0, 3, 0.42, true);
  draw(ctx, 'M-11 -8L-6 -14L6 -14L11 -8Z', tone(ctx, GILT, 12));
  box(ctx, -11, 11, 22, 4.5, tone(ctx, GILT, 12));
  for (const bx of [-8, 8]) stroke(ctx, [[bx, -7], [bx, 11]], '#8a5614', 1.8);
});

/** A treasure of flowers: a white lily. */
export const lily = (ctx, x, y, s = 1) => withXf(ctx, x, y, 0, s, () => {
  inked(ctx, [[0, 4], [-1, 19]], '#5aa84a', 2.4);
  leaf(ctx, 6, 14, 0.42, 1.1);
  const petal = 'M0 5Q-7 -4 0 -17Q7 -4 0 5Z';
  for (const r of [-1.25, 1.25, -0.65, 0.65, 0]) withXf(ctx, 0, 4, r, 1, () => draw(ctx, petal, tone(ctx, ['#ffffff', '#fff4e6', '#e2b8cc'], 14), INK, 1.5));
  for (const r of [-0.35, 0, 0.35]) withXf(ctx, 0, 3, r, 1, () => { stroke(ctx, [[0, 0], [0, -8]], '#e8b030', 1.3); disc(ctx, 0, -9, 1.5, '#ffd860', INK, 0.8); });
});

/** A stone face, rough and square. */
export const golem = (ctx, x, y, s = 1, cols = ['#d8c8b0', '#8f7c66', '#3e3227'], eyes = '#ffb040') => withXf(ctx, x, y, 0, s, () => {
  draw(ctx, 'M-14 -9L-8 -16L7 -15L14 -8L16 4L10 15L-9 16L-16 6Z', tone(ctx, cols, 16));
  draw(ctx, 'M-15 -5L-2 -3L2 -3L14 -6L12 0L2 1L-2 1L-13 1Z', cols[2], INK, 1.2);
  for (const e of [-1, 1]) { glow(ctx, e * 7, 2, 6, eyes, 0.9); draw(ctx, e < 0 ? 'M-11 1L-3 2L-5 5L-10 4Z' : 'M11 1L3 2L5 5L10 4Z', eyes, INK, 1); }
  draw(ctx, 'M-8 10L8 10L7 13L-7 13Z', cols[2], INK, 1);
  for (const l of [[[-6, -15], [-4, -9], [-8, -6]], [[8, -14], [6, -9]], [[12, 6], [8, 9]]]) stroke(ctx, l, 'rgba(20,12,8,0.6)', 1.3);
});

/** Pointing arrowhead bent round part of a circle: a turn from a0 to a1. */
export function turn(ctx, x, y, r, a0, a1, color, w = 3) {
  const back = a1 < a0;
  for (const [col, lw] of [[INK, w + 2.4], [color, w]]) {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1, back);
    ctx.stroke();
    ctx.restore();
  }
  withXf(ctx, x + Math.cos(a1) * r, y + Math.sin(a1) * r, a1 + (back ? -1 : 1) * (Math.PI / 2), w / 3, () => draw(ctx, 'M8 0L-3 -6.5L-3 6.5Z', color, INK, 1.6));
}

/** Light, middle and dark tones of one colour (`#rrggbb`), for painting a glyph in it. */
export function shades(hex) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [n >> 16, (n >> 8) & 255, n & 255];
  const mix = (to, k) => `rgb(${rgb.map((v) => Math.round(v + (to - v) * k)).join(',')})`;
  return [mix(255, 0.72), hex, mix(0, 0.62)];
}

/** A round flask with its cork; `fill` is how high it stands, 0 to 1. */
export function flask(ctx, x, y, s, cols, { fill = 0.62, neck = 5, cork = LEATHER, band = null, stars = false } = {}) {
  withXf(ctx, x, y, 0, s, () => {
    const body = `M${-neck} -13L${neck} -13L${neck} -5Q15 -1 15 8Q15 19 0 19Q-15 19 -15 8Q-15 -1 ${-neck} -5Z`;
    glow(ctx, 0, 6, 20, cols[1], 0.5);
    draw(ctx, body, tone(ctx, ['rgba(240,250,255,0.75)', 'rgba(170,205,225,0.5)', 'rgba(90,120,150,0.6)'], 18), INK, 2.2);
    ctx.save();
    ctx.beginPath();
    outline(body)(ctx);
    ctx.clip();
    const top = 18 - fill * 24;
    ctx.fillStyle = lin(ctx, -10, top, 8, 20, [[0, cols[0]], [0.4, cols[1]], [1, cols[2]]]);
    ctx.fillRect(-16, top, 32, 40);
    ctx.fillStyle = cols[0];
    ctx.beginPath();
    ctx.ellipse(0, top, 13, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    draw(ctx, body, 'rgba(0,0,0,0)', INK, 2);
    for (const [bx, by, br] of [[5, 11, 1.8], [1, 14.5, 1.2], [7, 5, 1.3]]) disc(ctx, bx, by, br, 'rgba(255,255,255,0.75)', null);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 7, 11.2, Math.PI * 0.95, Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();
    if (band) draw(ctx, `M${-neck - 1.5} -8L${neck + 1.5} -8L${neck + 1.5} -4.5L${-neck - 1.5} -4.5Z`, tone(ctx, band, 8), INK, 1.4);
    draw(ctx, `M${-neck - 1.8} -15L${neck + 1.8} -15L${neck + 1.8} -11.5L${-neck - 1.8} -11.5Z`, tone(ctx, ['#ffffff', '#c8dcea', '#7a94aa'], 6), INK, 1.5);
    draw(ctx, `M${-neck + 0.8} -21L${neck - 0.8} -21L${neck - 0.2} -15L${-neck + 0.2} -15Z`, tone(ctx, cork, 8), INK, 1.5);
    if (stars) for (const [sx, sy, r] of [[-7, 10, 3.4], [3, 8, 2.4]]) star(ctx, sx, sy, r, '#ffffff');
  });
}

/** A closed book, its spine on the left. */
export function tomeGlyph(ctx, x, y, s, cover, emblem = null) {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-12 15L15 15L15 19L-10 19Q-15 19 -14 15Z', tone(ctx, ['#fffdf0', '#e8d8b0', '#a88c5a'], 6), INK, 1.5);
    draw(ctx, 'M-15 -17Q-15 -20 -11 -20L16 -20L16 16L-11 16Q-15 16 -15 19Z', tone(ctx, cover, 22), INK, 2);
    draw(ctx, 'M-15 -17Q-15 -20 -11 -20L-9 -20L-9 16L-11 16Q-15 16 -15 19Z', 'rgba(0,0,0,0.28)', null);
    for (const d of ['M16 -20L16 -12L8 -20Z', 'M16 16L16 8L8 16Z']) draw(ctx, d, tone(ctx, GILT, 10), INK, 1.2);
    for (const by of [-13, 6]) draw(ctx, `M-15.5 ${by}L-9 ${by}L-9 ${by + 4}L-15.5 ${by + 4}Z`, tone(ctx, GILT, 5), INK, 1.1);
    if (emblem) withXf(ctx, 3.5, -2, 0, 1, emblem);
  });
}

/** A scroll, unrolled between its two rolls. */
export function scroll(ctx, x, y, s = 1, rot = 0) {
  withXf(ctx, x, y, rot, s, () => {
    draw(ctx, 'M-12 -15L12 -15L12 15L-12 15Z', tone(ctx, ['#fff8e0', '#eed9a4', '#b08c54'], 18));
    for (const [y0, w] of [[-8, 16], [-3, 16], [2, 13], [7, 9]]) stroke(ctx, [[-8, y0], [-8 + w, y0]], 'rgba(100,60,30,0.65)', 1.8);
    for (const yy of [-16, 15]) {
      draw(ctx, `M-15 ${yy - 3}L15 ${yy - 3}Q18 ${yy} 15 ${yy + 3}L-15 ${yy + 3}Q-18 ${yy} -15 ${yy - 3}Z`, tone(ctx, ['#fffaf0', '#e0c48a', '#8a6438'], 8));
      for (const f of [-1, 1]) disc(ctx, f * 16, yy, 2.2, '#8a5a32', INK, 1.1);
    }
  });
}

/** Head and shoulders of somebody. */
export function bust(ctx, x, y, s, cloth, hair, skin = ['#ffe2c2', '#dda270', '#935a36']) {
  withXf(ctx, x, y, 0, s, () => {
    draw(ctx, 'M-14 16Q-14 3 -4 2L4 2Q14 3 14 16Z', tone(ctx, cloth, 12));
    draw(ctx, 'M-4 1L4 1L0 8Z', tone(ctx, skin, 6), INK, 1.1);
    oval(ctx, 0, -5, 7, 8.4, tone(ctx, skin, 9), INK, 1.7);
    draw(ctx, 'M-8 -3Q-10 -15 0 -15.5Q10 -15 8 -3Q6 -8 2 -8.5Q-4 -8 -8 -3Z', tone(ctx, hair, 9), INK, 1.5);
    for (const e of [-2.8, 2.8]) disc(ctx, e, -4, 1.1, INK, null);
    arc(ctx, 0, -1.6, 2.2, 0.4, Math.PI - 0.4, '#8a4a30', 1);
  });
}

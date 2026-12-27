/**
 * Painted skill icons. Every skill gets its own composition, drawn at 48x48
 * with shaded glyphs, glows and a path-coloured stone backdrop, so the hot
 * buttons, the skill tree and the spellbook all show the same art.
 */

export const ICON_SIZE = 48;
const C = 24;
const INK = '#120a0e';

/* --------------------------------- helpers -------------------------------- */

const lin = (ctx, x0, y0, x1, y1, stops) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const rad = (ctx, x, y, r, stops) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};

function shape(ctx, build, fill, line = INK, lw = 2) {
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}

function glow(ctx, x, y, r, color, a = 0.85) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.fillStyle = rad(ctx, x, y, r, [[0, color], [1, 'rgba(0,0,0,0)']]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function star(ctx, x, y, r, color) {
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

function stroke(ctx, pts, color, w, cap = 'round') {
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

function arc(ctx, x, y, r, a0, a1, color, w) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
  ctx.restore();
}

function withXf(ctx, x, y, rot, s, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  fn();
  ctx.restore();
}

/* --------------------------------- glyphs --------------------------------- */

const STEEL = [[0, '#ffffff'], [0.45, '#c9d2dc'], [1, '#6f7a88']];
const GOLD = [[0, '#fff4c2'], [0.5, '#e8b84a'], [1, '#8a5a1a']];

/** A sword in local space: hilt at (0, 14), tip at (0, -18). */
function sword(ctx, x, y, rot, s = 1, blade = STEEL) {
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

function axe(ctx, x, y, rot, s = 1, head = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => c.rect(-1.8, -16, 3.6, 32), lin(ctx, -2, 0, 2, 0, [[0, '#8a5a32'], [1, '#4a2e18']]), INK, 1.4);
    shape(ctx, (c) => {
      c.moveTo(1, -14);
      c.quadraticCurveTo(16, -18, 15, -2);
      c.quadraticCurveTo(9, -4, 1, -1);
    }, lin(ctx, 0, -16, 14, -2, head), INK, 1.6);
    stroke(ctx, [[14, -14], [15, -3]], 'rgba(255,255,255,0.7)', 1.2);
  });
}

function hammer(ctx, x, y, rot, s = 1, head = STEEL) {
  withXf(ctx, x, y, rot, s, () => {
    shape(ctx, (c) => c.rect(-1.8, -8, 3.6, 26), lin(ctx, -2, 0, 2, 0, [[0, '#8a5a32'], [1, '#4a2e18']]), INK, 1.4);
    shape(ctx, (c) => c.rect(-10, -16, 20, 10), lin(ctx, 0, -16, 0, -6, head), INK, 1.8);
    shape(ctx, (c) => c.rect(-11, -14, 2, 6), '#3a3c44', null);
    shape(ctx, (c) => c.rect(9, -14, 2, 6), '#3a3c44', null);
    stroke(ctx, [[-8, -14], [8, -14]], 'rgba(255,255,255,0.6)', 1);
  });
}

function shield(ctx, x, y, s, face = ['#7fb0e0', '#2a4a7a'], rim = GOLD, emblem = null) {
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
    stroke(ctx, [[-9, -10], [-9, 2]], 'rgba(255,255,255,0.45)', 1.4);
    if (emblem) emblem();
  });
}

function flame(ctx, x, y, s = 1, hot = false) {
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

function snowflake(ctx, x, y, r, color = '#e8f8ff') {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r;
    stroke(ctx, [[x, y], [ex, ey]], INK, 4.4);
    stroke(ctx, [[x, y], [ex, ey]], color, 2.4);
    for (const k of [0.45, 0.72]) {
      const bx = x + Math.cos(a) * r * k;
      const by = y + Math.sin(a) * r * k;
      for (const d of [-0.7, 0.7]) stroke(ctx, [[bx, by], [bx + Math.cos(a + d) * r * 0.28, by + Math.sin(a + d) * r * 0.28]], color, 1.8);
    }
  }
  shape(ctx, (c) => c.arc(x, y, r * 0.18, 0, Math.PI * 2), '#ffffff', INK, 1.2);
}

function shard(ctx, x, y, w, h, rot, cols = ['#ffffff', '#9fe0ff', '#2f7ab8']) {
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

function bolt(ctx, pts, color = '#8fe8ff') {
  glowLine(ctx, pts, color);
  stroke(ctx, pts, INK, 5);
  stroke(ctx, pts, color, 3.2);
  stroke(ctx, pts, '#ffffff', 1.3);
}
function glowLine(ctx, pts, color) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.35;
  stroke(ctx, pts, color, 9);
  ctx.restore();
}

function arrow(ctx, x0, y0, x1, y1, tip = '#d9dde4', fletch = '#d8402e', s = 1) {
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

function bow(ctx, x, y, s = 1) {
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

function wolf(ctx, x, y, s = 1, howl = false) {
  withXf(ctx, x, y, howl ? -0.45 : 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(-12, 12);
      c.lineTo(-11, -2);
      c.lineTo(-9, -14);
      c.lineTo(-4, -6);
      c.lineTo(1, -6);
      c.lineTo(4, -14);
      c.lineTo(7, -3);
      c.lineTo(15, 2);
      c.lineTo(15, 6);
      c.lineTo(6, 8);
      c.lineTo(2, 14);
    }, lin(ctx, -10, -14, 12, 14, [[0, '#d8dde4'], [0.6, '#8a93a0'], [1, '#4a525e']]), INK, 2);
    shape(ctx, (c) => {
      c.moveTo(6, 7);
      c.lineTo(15, 5.5);
      c.lineTo(14, 8);
      c.lineTo(7, 9);
    }, howl ? '#3a1414' : '#e8e8ec', null);
    shape(ctx, (c) => c.arc(3, 0, 1.8, 0, Math.PI * 2), '#ffc040', INK, 1);
    shape(ctx, (c) => c.arc(15, 3, 1.3, 0, Math.PI * 2), INK, null);
  });
}

function paw(ctx, x, y, s = 1, col = '#e8d8b8') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => c.ellipse(0, 4, 6, 5, 0, 0, Math.PI * 2), col, INK, 1.6);
    for (const [px, py] of [[-6, -3], [-2, -6.5], [2, -6.5], [6, -3]]) shape(ctx, (c) => c.ellipse(px, py, 2.2, 2.8, 0, 0, Math.PI * 2), col, INK, 1.4);
  });
}

function skull(ctx, x, y, s = 1, col = '#e8e4d0') {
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

function drop(ctx, x, y, s, top, bottom) {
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

function cloud(ctx, x, y, s, a = '#b8f07a', b = '#3a7a2a') {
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

function eye(ctx, x, y, s, iris = '#ffc040') {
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

function crosshair(ctx, x, y, r, col = '#ff4a3a') {
  arc(ctx, x, y, r, 0, Math.PI * 2, INK, 4.2);
  arc(ctx, x, y, r, 0, Math.PI * 2, col, 2.2);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    stroke(ctx, [[x + dx * r * 0.45, y + dy * r * 0.45], [x + dx * r * 1.35, y + dy * r * 1.35]], INK, 4);
    stroke(ctx, [[x + dx * r * 0.45, y + dy * r * 0.45], [x + dx * r * 1.35, y + dy * r * 1.35]], col, 2);
  }
  shape(ctx, (c) => c.arc(x, y, 1.8, 0, Math.PI * 2), col, null);
}

function heart(ctx, x, y, s, top = '#ff8a8a', bottom = '#b01a2a') {
  withXf(ctx, x, y, 0, s, () => {
    shape(ctx, (c) => {
      c.moveTo(0, 12);
      c.bezierCurveTo(-16, 2, -12, -12, 0, -5);
      c.bezierCurveTo(12, -12, 16, 2, 0, 12);
    }, lin(ctx, 0, -12, 0, 12, [[0, top], [1, bottom]]), INK, 2);
    shape(ctx, (c) => c.ellipse(-5, -4, 2.4, 3.2, -0.6, 0, Math.PI * 2), 'rgba(255,255,255,0.55)', null);
  });
}

function cross(ctx, x, y, s, fill = lin(ctx, 0, -16, 0, 16, GOLD)) {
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

function rays(ctx, x, y, r0, r1, n, color, w = 2.4, off = 0) {
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * Math.PI * 2;
    stroke(ctx, [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1]], color, w);
  }
}

function waves(ctx, x, y, r0, n, color, spread = 0.9, dir = 0) {
  for (let i = 0; i < n; i++) {
    arc(ctx, x, y, r0 + i * 5, dir - spread, dir + spread, INK, 3.6);
    arc(ctx, x, y, r0 + i * 5, dir - spread, dir + spread, color, 1.8);
  }
}

function cracks(ctx, x, y, color = '#ffb040') {
  const legs = [[[0, 0], [-6, -3], [-11, -1], [-17, -5]], [[0, 0], [5, -4], [9, -2], [16, -6]], [[0, 0], [-3, 5], [-8, 8]], [[0, 0], [4, 5], [10, 7]]];
  for (const l of legs) {
    const pts = l.map(([px, py]) => [x + px, y + py]);
    stroke(ctx, pts, INK, 4);
    stroke(ctx, pts, color, 1.8);
  }
}

function whirl(ctx, x, y, r, color, hot = '#ffffff') {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    arc(ctx, x, y, r, a, a + 1.5, INK, 5);
    arc(ctx, x, y, r, a, a + 1.5, color, 3);
    arc(ctx, x, y, r, a + 0.9, a + 1.5, hot, 1.4);
    arc(ctx, x, y, r * 0.62, a + 0.6, a + 1.8, color, 1.8);
  }
}

function tower(ctx, x, y, s = 1) {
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

function vial(ctx, x, y, s, liquid = ['#c8ff8a', '#3a9a2a']) {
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

function wing(ctx, x, y, s, flip = 1) {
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

function rock(ctx, x, y, r) {
  shape(ctx, (c) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = r * (0.8 + ((i * 37) % 5) * 0.06);
      i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
  }, rad(ctx, x - r * 0.3, y - r * 0.3, r * 1.6, [[0, '#8a6a5a'], [1, '#2a1a16']]), INK, 2);
  // Glowing seams across the rock, sized to it.
  withXf(ctx, x, y, 0, r / 20, () => cracks(ctx, 0, 0, '#ffb040'));
}

function sparks(ctx, pts, color) {
  for (const [x, y, r] of pts) star(ctx, x, y, r, color);
}

/* ------------------------------ rogue glyphs ------------------------------ */

const VENOM = [[0, '#f0ffd0'], [0.45, '#9fe35a'], [1, '#2f7a22']];
const DUSK = [[0, '#ffffff'], [0.45, '#c8b8ff'], [1, '#5a4aa8']];
const BLOODED = [[0, '#ffffff'], [0.5, '#ffd0d0'], [1, '#c83a4a']];

/** A dagger in local space: pommel at (0, 16), tip at (0, -17). A short leaf blade on a dark stub guard. */
function dagger(ctx, x, y, rot, s = 1, blade = STEEL) {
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
function hood(ctx, x, y, s = 1, cloth = ['#8a7ad0', '#1a1230'], eyes = '#ffe9a0') {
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
function footprint(ctx, x, y, rot, s = 1, col = '#e8dcff') {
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
function boot(ctx, x, y, s = 1, leather = ['#b08858', '#4a2e18']) {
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
function lidded(ctx, x, y, s, shut, iris = '#b89aff', lid = '#4a3a78') {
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
function slash(ctx, x, y, r, a0, a1, t = 4, cols = ['#ffffff', '#ff6a5a']) {
  const mid = (a0 + a1) / 2;
  const k = 2 * (r - t) - r * Math.cos((a1 - a0) / 2);
  const [x0, y0, x1, y1] = [x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r];
  shape(ctx, (c) => {
    c.arc(x, y, r, a0, a1);
    c.quadraticCurveTo(x + Math.cos(mid) * k, y + Math.sin(mid) * k, x0, y0);
  }, lin(ctx, x0, y0, x1, y1, [[0, cols[1]], [0.5, cols[0]], [1, cols[1]]]), INK, 1.4);
}

/** A crescent moon, horns to the right. */
function moon(ctx, x, y, r, cols = ['#ffffff', '#b8a8f0']) {
  const a = 0.9;
  const d = r * 0.5;
  const b = Math.atan2(r * Math.sin(a), r * Math.cos(a) - d);
  shape(ctx, (c) => {
    c.arc(x, y, r, a, Math.PI * 2 - a);
    c.arc(x + d, y, Math.hypot(r * Math.cos(a) - d, r * Math.sin(a)), -b, b, true);
  }, lin(ctx, x - r, y - r, x + r, y + r, [[0, cols[0]], [1, cols[1]]]), INK, 1.6);
}

/** A gust of wind: a streak to the right from (x, y) that curls back over itself (under, for a negative `r`). */
function gust(ctx, x, y, len, r, color = '#ffffff') {
  const up = r > 0;
  for (const [col, w] of [[INK, 4.2], [color, 2.2]]) {
    stroke(ctx, [[x, y], [x + len, y]], col, w);
    arc(ctx, x + len, y - r, Math.abs(r), up ? -Math.PI * 0.8 : -Math.PI * 0.5, up ? Math.PI * 0.5 : Math.PI * 0.8, col, w);
  }
}

/** A line with a dark edge, for a cut, a pulse or a streak that has to read on any backdrop. */
function inked(ctx, pts, color, w = 2.2) {
  stroke(ctx, pts, INK, w + 2.2);
  stroke(ctx, pts, color, w);
}

/* ------------------------------- backdrops -------------------------------- */

const BG = {
  tank: ['#3e6a9a', '#0d1724'],
  fury: ['#a32424', '#1c0708'],
  barbarian: ['#9a6a2a', '#1e1208'],
  companion: ['#7a6a3a', '#141208'],
  poison: ['#4a8a2e', '#0a1606'],
  sniper: ['#8a7a4a', '#14110a'],
  fire: ['#c8501a', '#200a04'],
  ice: ['#3a8ac0', '#06121e'],
  lightning: ['#4a5ac8', '#080a1e'],
  holy: ['#c8a040', '#1c1406'],
  juggernaut: ['#b07a2a', '#1e0e06'],
  defender: ['#3a6aa8', '#0a1222'],
  assassin: ['#9a1c34', '#19040a'],
  swiftblade: ['#cfa82a', '#1f1705'],
  shadow: ['#5a489c', '#0b0718'],
};

function backdrop(ctx, [mid, edge]) {
  ctx.fillStyle = rad(ctx, C, C - 4, 34, [[0, mid], [1, edge]]);
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(1, 1, 46, 46, 6) : ctx.rect(1, 1, 46, 46);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,240,200,0.22)';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(3.5, 3.5, 41, 41);
}

/* ------------------------------ compositions ------------------------------ */

const HOLY = '#fff0b0';
const crossEmblem = (ctx) => () => cross(ctx, 0, -1, 0.42);

const ICONS = {
  /* warrior · tank */
  fortify: (x) => {
    shield(x, C, C + 1, 1.05);
    for (const yy of [16, 22]) stroke(x, [[C - 6, yy + 4], [C, yy], [C + 6, yy + 4]], '#ffffff', 2.4);
  },
  shieldbash: (x) => {
    for (const [a, l] of [[-0.5, 12], [0, 15], [0.5, 12]]) stroke(x, [[C + 10, C], [C + 10 + Math.cos(a) * l, C + Math.sin(a) * l]], '#bfe6ff', 2.2);
    glow(x, C + 14, C, 12, '#9fd8ff', 0.7);
    shield(x, C - 4, C + 1, 1.0);
  },
  bulwark: (x) => {
    arc(x, C, C + 8, 19, Math.PI * 1.05, Math.PI * 1.95, 'rgba(159,216,255,0.85)', 3);
    glow(x, C, C, 18, '#7fc8ff', 0.5);
    shield(x, C, C + 3, 1.0, ['#9fd0ff', '#2a5a9a']);
  },
  brace: (x) => {
    shield(x, C - 5, C + 1, 0.85, ['#6f9ac8', '#22406a']);
    shield(x, C + 6, C + 3, 0.85);
    stroke(x, [[8, 41], [40, 41]], '#c8a870', 2.5);
  },
  ironcitadel: (x) => {
    glow(x, C, C - 4, 22, '#ffd98a', 0.75);
    tower(x, C, C + 3, 1.05);
    sparks(x, [[11, 12, 3], [37, 14, 2.5]], '#fff0c0');
  },

  /* warrior · fury */
  bloodlust: (x) => {
    drop(x, C, C + 2, 1.05, '#ff6a5a', '#7a0a12');
    for (const dx of [-8, -2, 4]) stroke(x, [[C + dx + 10, 9], [C + dx, 22]], '#ffd0c0', 1.6);
  },
  whirlwind: (x) => {
    whirl(x, C, C, 17, '#ffb347', '#fff0b0');
    sword(x, C, C, 0.6, 0.62);
  },
  execute: (x) => {
    glow(x, C, C + 12, 14, '#ff3a2a', 0.8);
    cracks(x, C, C + 15, '#ff5a3a');
    sword(x, C, C - 1, Math.PI, 0.95);
  },
  rampage: (x) => {
    sword(x, C, C, 0.75, 0.82);
    sword(x, C, C, -0.75, 0.82);
    drop(x, 12, 36, 0.32, '#ff6a5a', '#7a0a12');
    drop(x, 36, 37, 0.28, '#ff6a5a', '#7a0a12');
  },
  bloodstorm: (x) => {
    glow(x, C, C, 20, '#ff2a2a', 0.6);
    whirl(x, C, C, 17, '#ff3a3a', '#ffd0a0');
    drop(x, C, C + 1, 0.52, '#ff6a5a', '#7a0a12');
  },

  /* warrior · barbarian */
  savage: (x) => {
    axe(x, C - 2, C + 1, 0.35, 1.0);
    for (const dx of [0, 5, 10]) stroke(x, [[C + dx + 2, 32], [C + dx + 9, 40]], '#ff6a4a', 1.8);
  },
  leap: (x) => {
    ctx2(x, () => {
      x.setLineDash([3, 3]);
      arc(x, C, C + 14, 15, Math.PI * 1.1, Math.PI * 1.9, '#ffe0a0', 2);
      x.setLineDash([]);
    });
    cracks(x, C + 12, C + 16, '#ffb040');
    axe(x, C + 10, C - 2, 0.9, 0.62);
  },
  warcry: (x) => {
    waves(x, C - 4, C, 9, 3, '#ffd27a', 0.8, 0);
    waves(x, C + 4, C, 9, 3, '#ffd27a', 0.8, Math.PI);
    shape(x, (c) => {
      c.arc(C, C, 8, 0, Math.PI * 2);
    }, rad(x, C, C, 8, [[0, '#3a0a0a'], [1, '#c83a2a']]), INK, 2);
    for (const tx of [-4, 0, 4]) shape(x, (c) => { c.moveTo(C + tx - 1.5, C - 6); c.lineTo(C + tx + 1.5, C - 6); c.lineTo(C + tx, C - 2); }, '#f4efe2', null);
  },
  thickhide: (x) => {
    shield(x, C, C + 1, 1.05, ['#a8805a', '#4a2e18'], [[0, '#d8c8a8'], [1, '#6a5a40']], () => {
      for (let i = -8; i <= 8; i += 4) stroke(x, [[i, -8], [i + 2, 6]], 'rgba(40,24,12,0.6)', 1.4);
    });
  },
  earthquake: (x) => {
    glow(x, C, C + 8, 18, '#ffb040', 0.7);
    cracks(x, C, C + 8, '#ffc060');
    rock(x, 13, 16, 5);
    rock(x, 35, 13, 4);
    rock(x, C, 9, 3.5);
  },

  /* ranger · companion */
  bond: (x) => {
    heart(x, C, C - 2, 0.95, '#ffb08a', '#b04a2a');
    paw(x, C + 1, C + 9, 0.62);
  },
  callwolf: (x) => {
    glow(x, C, C, 16, '#ffd27a', 0.5);
    wolf(x, C - 2, C + 1, 1.05);
  },
  packtactics: (x) => {
    paw(x, 14, 17, 0.62);
    paw(x, 34, 17, 0.62);
    paw(x, C, 33, 0.72);
  },
  alpha: (x) => {
    wolf(x, C - 2, C + 4, 0.95);
    shape(x, (c) => {
      c.moveTo(C - 8, 13);
      c.lineTo(C - 8, 6);
      c.lineTo(C - 4, 10);
      c.lineTo(C, 4);
      c.lineTo(C + 4, 10);
      c.lineTo(C + 8, 6);
      c.lineTo(C + 8, 13);
    }, lin(x, 0, 4, 0, 13, GOLD), INK, 1.6);
  },
  howl: (x) => {
    shape(x, (c) => c.arc(36, 11, 6, 0, Math.PI * 2), '#fff6d0', INK, 1.4);
    waves(x, C + 2, C - 2, 12, 2, '#ffe0a0', 0.5, -0.9);
    wolf(x, C - 4, C + 6, 0.9, true);
  },

  /* ranger · poison */
  venom: (x) => {
    drop(x, C, C + 1, 1.05, '#c8ff8a', '#2a6a1a');
    skull(x, C, C + 5, 0.42, '#d8f0c0');
  },
  poisonvolley: (x) => {
    for (const a of [-0.35, 0, 0.35]) {
      const ex = C + Math.sin(a) * 18;
      const ey = C - Math.cos(a) * 18;
      arrow(x, C - Math.sin(a) * 15, C + Math.cos(a) * 15, ex, ey, '#8fe35a', '#3a7a2a', 0.85);
    }
    glow(x, C, 8, 10, '#8fe35a', 0.6);
  },
  toxiccloud: (x) => {
    cloud(x, C, C + 2, 1.05);
    skull(x, C, C + 3, 0.38, '#e8ffd0');
    sparks(x, [[12, 38, 2], [36, 38, 2.4], [C, 41, 1.8]], '#c8ff8a');
  },
  concentrated: (x) => {
    glow(x, C, C + 4, 14, '#8fe35a', 0.5);
    vial(x, C, C + 3, 1.05);
  },
  plaguearrow: (x) => {
    cloud(x, 30, 16, 0.6, '#c8a0f0', '#5a2a8a');
    arrow(x, 9, 39, 36, 12, '#b07ae0', '#5a2a8a', 1.05);
  },

  /* ranger · sniper */
  deadeye: (x) => {
    eye(x, C, C, 1.05);
    crosshair(x, C, C, 5, '#ff4a3a');
  },
  aimedshot: (x) => {
    for (const yy of [16, 32]) stroke(x, [[6, yy], [20, yy]], 'rgba(255,240,200,0.5)', 1.4);
    arrow(x, 6, C, 42, C, '#ffffff', '#d8402e', 1.1);
  },
  markedprey: (x) => {
    glow(x, C, C, 16, '#ff3a2a', 0.5);
    crosshair(x, C, C, 11, '#ff4a3a');
  },
  killshot: (x) => {
    skull(x, C, C + 2, 0.95);
    crosshair(x, C, C + 1, 13, '#ff4a3a');
  },
  snipe: (x) => {
    bow(x, 14, C, 1.0);
    arrow(x, 12, C, 43, C, '#ffffff', '#d8402e', 1.0);
    glow(x, 43, C, 8, '#fff2c0', 0.9);
    star(x, 43, C, 5, '#ffffff');
  },

  /* mage · fire */
  kindle: (x) => {
    glow(x, C, C + 2, 14, '#ff8a1e', 0.6);
    flame(x, C, C + 4, 0.72);
    sparks(x, [[13, 14, 2], [35, 12, 2.4], [32, 36, 1.6]], '#ffd27a');
  },
  fireball: (x) => {
    for (const k of [0, 1, 2]) stroke(x, [[8 + k * 3, 38 - k * 5], [18 + k * 2, 30 - k * 5]], 'rgba(255,160,60,0.7)', 3 - k * 0.6);
    glow(x, 30, 18, 16, '#ff8a1e', 0.9);
    shape(x, (c) => c.arc(30, 18, 9, 0, Math.PI * 2), rad(x, 27, 15, 11, [[0, '#ffffff'], [0.35, '#ffe070'], [0.8, '#ff6a1a'], [1, '#a81a10']]), INK, 2);
  },
  flamewave: (x) => {
    for (const [fx, s] of [[10, 0.5], [19, 0.66], [29, 0.66], [38, 0.5]]) flame(x, fx, 31, s);
    stroke(x, [[4, 40], [44, 40]], '#ff8a1e', 2);
  },
  immolate: (x) => {
    arc(x, C, C + 2, 14, 0, Math.PI * 2, 'rgba(255,120,40,0.7)', 3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      flame(x, C + Math.cos(a) * 14, C + 2 + Math.sin(a) * 14, 0.32);
    }
    flame(x, C, C + 3, 0.6, true);
  },
  meteor: (x) => {
    for (let k = 0; k < 4; k++) stroke(x, [[38 - k * 2, 6 + k * 2], [22 - k, 24 + k]], k % 2 ? 'rgba(255,200,80,0.8)' : 'rgba(255,90,30,0.85)', 5 - k);
    glow(x, 18, 30, 14, '#ff6a1a', 0.9);
    rock(x, 17, 31, 9);
  },

  /* mage · ice */
  hoarfrost: (x) => {
    glow(x, C, C, 16, '#9fe0ff', 0.5);
    snowflake(x, C, C, 15);
  },
  frostbolt: (x) => {
    for (const k of [0, 1]) stroke(x, [[6 + k * 4, 40 - k * 2], [18 + k * 2, 30 - k * 2]], 'rgba(200,240,255,0.7)', 2.5);
    glow(x, 30, 18, 12, '#9fe0ff', 0.8);
    shard(x, 30, 18, 6, 13, Math.PI * 0.25);
  },
  icenova: (x) => {
    glow(x, C, C, 20, '#bfeaff', 0.6);
    arc(x, C, C, 19, 0, Math.PI * 2, 'rgba(191,234,255,0.8)', 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      shard(x, C + Math.cos(a) * 13, C + Math.sin(a) * 13, 3, 6, a + Math.PI / 2);
    }
    snowflake(x, C, C, 8);
  },
  deepfreeze: (x) => {
    shape(x, (c) => c.rect(11, 11, 26, 26), lin(x, 11, 11, 37, 37, [[0, '#ffffff'], [0.4, '#a8e4ff'], [1, '#2f6aa8']]), INK, 2);
    stroke(x, [[13, 14], [22, 13]], 'rgba(255,255,255,0.8)', 1.6);
    snowflake(x, C, C, 7, '#ffffff');
  },
  glacier: (x) => {
    stroke(x, [[4, 40], [44, 40]], '#9fe0ff', 2);
    for (const [sx, h, w] of [[11, 9, 4], [20, 13, 5], [30, 16, 6], [39, 11, 4]]) shard(x, sx, 40 - h, w, h, 0);
  },

  /* mage · elementals: the calling, then the three skills of each */
  summonelemental: (x) => {
    arc(x, C, 38, 15, 0, Math.PI * 2, 'rgba(216,192,255,0.55)', 2);
    glow(x, C, 20, 19, '#b48cff', 0.55);
    shape(x, (c) => {
      c.moveTo(9, 40);
      c.quadraticCurveTo(7, 22, 15, 19);
      c.quadraticCurveTo(16, 9, C, 8);
      c.quadraticCurveTo(32, 9, 33, 19);
      c.quadraticCurveTo(41, 22, 39, 40);
    }, lin(x, 8, 0, 40, 0, [[0, '#ff7a2a'], [0.34, '#c8401a'], [0.5, '#e8f8ff'], [0.66, '#4a9ade'], [1, '#6a7cff']]), INK, 2);
    for (const s of [-1, 1]) shape(x, (c) => { c.moveTo(C + s * 3, 19); c.lineTo(C + s * 8, 17); c.lineTo(C + s * 7, 21); }, '#ffffff', INK, 1.2);
    star(x, C, 30, 5, '#ffffff');
  },
  volcanicslam: (x) => {
    rock(x, C, 17, 11);
    stroke(x, [[17, 12], [23, 18], [20, 24]], '#ffb040', 2.2);
    stroke(x, [[23, 18], [30, 15]], '#ffb040', 1.8);
    cracks(x, C, 37, '#ff8a1e');
    for (const s of [-1, 1]) flame(x, C + s * 16, 34, 0.42);
  },
  magmabomb: (x) => {
    for (let k = 0; k < 3; k++) stroke(x, [[5 + k * 2, 40 - k * 2], [14 + k * 2, 22 - k], [26, 15]], k % 2 ? 'rgba(255,210,100,0.8)' : 'rgba(255,90,30,0.8)', 5 - k);
    glow(x, 31, 18, 15, '#ff6a1a', 0.85);
    rock(x, 31, 18, 9);
    stroke(x, [[26, 14], [31, 19], [36, 16]], '#ffd060', 2);
    shape(x, (c) => c.ellipse(31, 41, 12, 3.4, 0, 0, Math.PI * 2), lin(x, 19, 0, 43, 0, [[0, '#ff4a1a'], [0.5, '#ffd060'], [1, '#ff4a1a']]), INK, 1.6);
  },
  livingfurnace: (x) => {
    arc(x, C, C, 18, 0, Math.PI * 2, 'rgba(255,110,40,0.75)', 3);
    heart(x, C, 26, 1, '#ffe070', '#e0401a');
    flame(x, C, 27, 0.62, true);
    for (const s of [-1, 1]) flame(x, C + s * 15, 33, 0.36);
  },
  glacialspikes: (x) => {
    stroke(x, [[4, 42], [44, 42]], '#bfeaff', 2);
    for (const [sx, h, w, r] of [[9, 7, 3.4, -0.18], [17, 11, 4.4, -0.08], [27, 16, 5.6, 0.06], [38, 20, 6, 0.16]]) shard(x, sx, 42 - h, w, h, r);
    sparks(x, [[12, 14], [22, 9], [8, 24]], '#ffffff');
  },
  crystalprison: (x) => {
    skull(x, C, 27, 0.72, '#8fb4d0');
    for (const [sx, r] of [[11, -0.2], [37, 0.2]]) shard(x, sx, 25, 5, 18, r);
    shard(x, 19, 28, 3.6, 15, -0.06, ['#ffffff', 'rgba(159,224,255,0.75)', 'rgba(47,122,184,0.7)']);
    shard(x, 30, 27, 3.6, 16, 0.08, ['#ffffff', 'rgba(159,224,255,0.75)', 'rgba(47,122,184,0.7)']);
    glow(x, C, 24, 18, '#7fd0ff', 0.4);
  },
  whiteout: (x) => {
    whirl(x, C, C, 17, '#bfeaff');
    snowflake(x, C, C, 11, '#ffffff');
    for (const [sx, sy] of [[8, 12], [39, 15], [10, 37], [38, 36]]) snowflake(x, sx, sy, 4, '#dff4ff');
  },
  thunderdash: (x) => {
    for (let k = 0; k < 3; k++) stroke(x, [[4, 15 + k * 9], [18 + k * 3, 15 + k * 9]], 'rgba(143,232,255,0.6)', 3 - k * 0.6);
    glow(x, 34, C, 14, '#4ad0ff', 0.8);
    bolt(x, [[8, 33], [19, 22], [22, 28], [40, 15]]);
    shape(x, (c) => { c.moveTo(44, 12); c.lineTo(32, 13); c.lineTo(38, 23); }, '#eaffff', INK, 1.6);
  },
  balllightning: (x) => {
    glow(x, C, C, 21, '#4ab8ff', 0.7);
    shape(x, (c) => c.arc(C, C, 10, 0, Math.PI * 2), rad(x, C - 3, C - 3, 13, [[0, '#ffffff'], [0.45, '#a9f0ff'], [1, '#2f5cff']]), INK, 2);
    arc(x, C, C, 15, 0.4, 2.2, '#c8f6ff', 2);
    arc(x, C, C, 15, 3.5, 5.3, '#c8f6ff', 2);
    bolt(x, [[33, 17], [38, 12], [37, 9], [43, 5]]);
    bolt(x, [[15, 31], [10, 35], [11, 39], [5, 43]]);
  },
  eyeofthestorm: (x) => {
    cloud(x, C, 13, 1, '#a9bcdc', '#3a4a70');
    for (const [bx, h] of [[12, 40], [C, 44], [36, 40]]) bolt(x, [[bx + 2, 20], [bx - 2, 28], [bx + 2, 30], [bx - 1, h]]);
    eye(x, C, 14, 0.62, '#8fe8ff');
  },

  /* mage · lightning */
  static: (x) => {
    shape(x, (c) => c.arc(C, C, 8, 0, Math.PI * 2), rad(x, C - 2, C - 2, 10, [[0, '#ffffff'], [0.5, '#8fe8ff'], [1, '#2a4ab0']]), INK, 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      bolt(x, [[C + Math.cos(a) * 10, C + Math.sin(a) * 10], [C + Math.cos(a + 0.3) * 15, C + Math.sin(a + 0.3) * 15], [C + Math.cos(a) * 19, C + Math.sin(a) * 19]]);
    }
  },
  spark: (x) => {
    glow(x, C, C, 16, '#4ad0ff', 0.6);
    bolt(x, [[30, 6], [20, 22], [28, 24], [16, 42]]);
  },
  chainlightning: (x) => {
    const nodes = [[9, 34], [C, 13], [39, 30]];
    bolt(x, [nodes[0], [14, 24], [18, 20], nodes[1], [30, 18], [33, 25], nodes[2]]);
    for (const [nx, ny] of nodes) {
      glow(x, nx, ny, 7, '#8fe8ff', 0.9);
      shape(x, (c) => c.arc(nx, ny, 3, 0, Math.PI * 2), '#ffffff', INK, 1.2);
    }
  },
  overcharge: (x) => {
    glow(x, C, C, 20, '#6a7aff', 0.8);
    shape(x, (c) => c.arc(C, C, 10, 0, Math.PI * 2), rad(x, C - 3, C - 3, 12, [[0, '#ffffff'], [0.45, '#b0c0ff'], [1, '#3a2ab0']]), INK, 2);
    bolt(x, [[C - 3, C - 7], [C + 2, C - 1], [C - 2, C + 1], [C + 3, C + 7]], '#d8e0ff');
  },
  thunderclap: (x) => {
    cloud(x, C, 14, 0.95, '#c8d0e8', '#4a5070');
    bolt(x, [[C, 18], [C - 5, 28], [C + 2, 29], [C - 3, 40]]);
    arc(x, C, 41, 14, Math.PI * 1.05, Math.PI * 1.95, '#8fe8ff', 2);
  },

  /* paladin · holy */
  devotion: (x) => {
    glow(x, C, C, 20, '#ffe08a', 0.6);
    rays(x, C, C, 12, 20, 8, 'rgba(255,240,176,0.8)', 2, Math.PI / 8);
    cross(x, C, C, 0.95);
  },
  layhands: (x) => {
    glow(x, C, C, 18, '#ffe08a', 0.7);
    heart(x, C, C + 2, 0.95, '#fff0b0', '#d89a2a');
    stroke(x, [[C, C - 4], [C, C + 6]], '#ffffff', 2.6);
    stroke(x, [[C - 5, C + 1], [C + 5, C + 1]], '#ffffff', 2.6);
  },
  smite: (x) => {
    glow(x, C, C + 10, 14, '#fff2c0', 0.8);
    rays(x, C, C + 14, 4, 12, 7, HOLY, 2, Math.PI);
    hammer(x, C, C - 2, 0.4, 0.95, GOLD);
  },
  beacon: (x) => {
    glow(x, C, C, 22, '#fff0b0', 0.9);
    rays(x, C, C, 7, 20, 12, HOLY, 2.2);
    shape(x, (c) => c.arc(C, C, 6.5, 0, Math.PI * 2), rad(x, C, C, 7, [[0, '#ffffff'], [1, '#ffd060']]), INK, 1.6);
  },
  consecration: (x) => {
    shape(x, (c) => c.ellipse(C, C + 8, 19, 8, 0, 0, Math.PI * 2), rad(x, C, C + 8, 19, [[0, 'rgba(255,240,176,0.9)'], [1, 'rgba(200,150,40,0.4)']]), INK, 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      star(x, C + Math.cos(a) * 13, C + 8 + Math.sin(a) * 5, 2, '#ffffff');
    }
    sword(x, C, C - 4, Math.PI, 0.72, GOLD);
  },

  /* paladin · juggernaut */
  zeal: (x) => {
    flame(x, C, C - 4, 0.62, true);
    sword(x, C, C + 2, 0, 0.9, GOLD);
  },
  crusader: (x) => {
    arc(x, C + 4, C + 6, 16, Math.PI * 1.1, Math.PI * 1.75, 'rgba(255,220,140,0.85)', 4);
    hammer(x, C - 2, C + 1, -0.5, 1.0, GOLD);
  },
  judgment: (x) => {
    glow(x, C, C - 2, 18, '#fff2c0', 0.8);
    rays(x, C, 8, 2, 9, 5, HOLY, 1.6, Math.PI * 0.1);
    sword(x, C, C + 3, Math.PI, 1.05, [[0, '#ffffff'], [0.5, '#fff2c0'], [1, '#e8b84a']]);
  },
  reckoning: (x) => {
    cracks(x, C, C + 14, '#ffd27a');
    hammer(x, C, C - 1, Math.PI * 0.08, 0.95, GOLD);
    sparks(x, [[11, 34, 2.4], [37, 33, 2.6]], '#fff2c0');
  },
  divinestorm: (x) => {
    glow(x, C, C, 20, '#ffe08a', 0.6);
    whirl(x, C, C, 17, '#ffd27a', '#ffffff');
    hammer(x, C, C + 2, 0.3, 0.6, GOLD);
  },

  /* paladin · defender */
  aegis: (x) => shield(x, C, C + 1, 1.05, ['#8ab8ff', '#1e3a6e'], GOLD, crossEmblem(x)),
  faithshield: (x) => {
    glow(x, C, C, 20, '#fff0b0', 0.7);
    arc(x, C, 8, 9, Math.PI, Math.PI * 2, '#fff2c0', 2.4);
    shield(x, C, C + 3, 0.95, ['#9fd8ff', '#2a5a9a'], GOLD, crossEmblem(x));
  },
  avengershield: (x) => {
    for (const r of [17, 13]) arc(x, C, C, r, Math.PI * 0.15, Math.PI * 0.85, 'rgba(255,224,138,0.75)', 2.2);
    withXf(x, C, C - 1, -0.35, 1, () => shield(x, 0, 0, 0.9, ['#8ab8ff', '#1e3a6e'], GOLD, crossEmblem(x)));
  },
  sanctuary: (x) => {
    arc(x, C, C + 12, 18, Math.PI, Math.PI * 2, 'rgba(255,240,176,0.9)', 3);
    glow(x, C, C + 4, 18, '#fff0b0', 0.55);
    cross(x, C, C + 5, 0.7);
    stroke(x, [[5, 41], [43, 41]], '#e8d08a', 2);
  },
  divineprotection: (x) => {
    glow(x, C, C, 20, '#fff6c4', 0.7);
    wing(x, C - 3, C - 1, 0.95, -1);
    wing(x, C + 3, C - 1, 0.95, 1);
    shield(x, C, C + 3, 0.72, ['#9fd8ff', '#2a5a9a'], GOLD, crossEmblem(x));
  },

  /* rogue · trainer */
  stealth: (x) => {
    glow(x, C, C - 2, 20, '#8a6aff', 0.55);
    hood(x, C, C + 3, 1.2);
    glow(x, C, C + 1, 7, '#ffe9a0', 0.55);
  },
  sinisterstrike: (x) => {
    for (const [dx, dy] of [[-9, 3], [-3, 9]]) stroke(x, [[C + dx - 11, C + dy + 11], [C + dx - 2, C + dy + 2]], 'rgba(255,255,255,0.6)', 1.8);
    glow(x, 39, 9, 9, '#ff5a6a', 0.8);
    dagger(x, C + 1, C - 1, Math.PI / 4, 1.15);
    star(x, 39, 9, 4.5, '#ffffff');
  },
  gouge: (x) => {
    eye(x, C - 2, C + 3, 1.1, '#ff5a4a');
    inked(x, [[8, 38], [31, 15]], '#ff4a4a', 3.4);
    stroke(x, [[8, 38], [31, 15]], '#ffe0d8', 1.2);
    dagger(x, 36, 11, Math.PI / 4, 0.62);
    drop(x, 11, 42, 0.22, '#ff6a5a', '#7a0a12');
  },
  ambush: (x) => {
    for (const dx of [-9, 9]) stroke(x, [[C + dx, 27], [C + dx, 37]], 'rgba(255,255,255,0.5)', 1.6);
    glow(x, C, 43, 8, '#ff5a6a', 0.7);
    dagger(x, C, C + 5, Math.PI, 0.88);
    cloud(x, C, 16, 1.0, '#5a4a8a', '#140e24');
    for (const ex of [-5, 5]) shape(x, (c) => c.ellipse(C + ex, 15, 2.4, 1.2, ex * 0.06, 0, Math.PI * 2), '#ffd24a', null);
  },
  evasion: (x) => {
    ctx2(x, () => {
      x.globalAlpha = 0.5;
      x.setLineDash([3, 2.5]);
      hood(x, 15, C + 3, 0.85, ['#d0c8ec', '#6a6488'], null);
    });
    slash(x, 36, 6, 30, Math.PI * 0.62, Math.PI * 0.95, 4);
    hood(x, 32, C + 3, 0.85);
  },
  kidneyshot: (x) => {
    glow(x, 34, 31, 11, '#ffd24a', 0.8);
    rays(x, 34, 31, 5, 11, 8, '#ffe9a0', 2, 0.2);
    dagger(x, 17, 31, Math.PI / 2, 1.0);
    arc(x, C, 23, 15, Math.PI * 1.15, Math.PI * 1.85, 'rgba(255,242,160,0.6)', 1.4);
    sparks(x, [[11, 14, 3.2], [C, 8, 3.8], [37, 14, 3.2]], '#fff2a0');
  },
  shadowstep: (x) => {
    ctx2(x, () => {
      x.globalAlpha = 0.55;
      footprint(x, 12, 37, 0.5, 0.8, '#b8a8e0');
    });
    ctx2(x, () => {
      x.setLineDash([3, 3]);
      arc(x, C + 2, C + 12, 16, Math.PI * 1.05, Math.PI * 1.6, '#d8c8ff', 2);
      x.setLineDash([]);
    });
    glow(x, 34, 19, 12, '#8a6aff', 0.8);
    footprint(x, 34, 19, 0.5, 1.0);
  },
  fanofknives: (x) => {
    glow(x, C, 40, 14, '#b89aff', 0.5);
    for (const a of [-0.8, 0.8, -0.4, 0.4, 0]) dagger(x, C + Math.sin(a) * 17, 41 - Math.cos(a) * 17, a, 0.78);
  },
  cripplingpoison: (x) => {
    glow(x, 15, 34, 12, '#8fe35a', 0.6);
    dagger(x, C + 4, C - 5, -Math.PI * 0.75, 1.05, VENOM);
    drop(x, 12, 40, 0.36, '#d8ffa0', '#2f7a22');
    sparks(x, [[30, 34, 2], [36, 26, 1.6]], '#c8ff8a');
  },
  sprint: (x) => {
    for (const [x0, yy] of [[4, 14], [2, 24], [6, 34]]) stroke(x, [[x0, yy], [x0 + 12, yy]], 'rgba(255,255,255,0.65)', 2);
    withXf(x, C + 5, C + 1, -0.22, 1.05, () => boot(x, 0, 0));
  },
  eviscerate: (x) => {
    glow(x, C, C, 18, '#ff3a3a', 0.5);
    slash(x, 6, 42, 32, -Math.PI * 0.47, -Math.PI * 0.03, 6, ['#ffffff', '#ff4a4a']);
    dagger(x, 15, 14, -1.0, 0.75);
    drop(x, 33, 21, 0.26, '#ff6a5a', '#7a0a12');
    drop(x, 23, 36, 0.2, '#ff6a5a', '#7a0a12');
  },
  smokebomb: (x) => {
    cloud(x, C + 2, 15, 1.15, '#e0dcec', '#5a546c');
    inked(x, [[C - 2, 26], [C + 3, 21]], '#c8a870', 1.6);
    shape(x, (c) => c.arc(C - 3, 34, 9, 0, Math.PI * 2), rad(x, C - 6, 31, 12, [[0, '#8a8498'], [0.5, '#3a3644'], [1, '#121018']]), INK, 2);
    shape(x, (c) => c.rect(C - 5.5, 23.5, 5, 3.4), '#5a5666', INK, 1.3);
    glow(x, C + 4, 20, 6, '#ffb040', 0.9);
    star(x, C + 4, 20, 3.6, '#ffe9a0');
  },
  bladeflurry: (x) => {
    rays(x, C, C - 1, 15, 21, 10, 'rgba(255,255,255,0.6)', 1.6, 0.3);
    dagger(x, C, C + 1, 0.7, 1.05);
    dagger(x, C, C + 1, -0.7, 1.05);
    star(x, C, C - 3, 3.4, '#ffffff');
  },
  vanish: (x) => {
    glow(x, C, C - 2, 16, '#8a6aff', 0.45);
    lidded(x, C, C - 6, 1.15, 1, null, '#e8dcff');
    cloud(x, 13, 37, 0.62, '#d8d0ec', '#4a4264');
    cloud(x, 35, 38, 0.7, '#d8d0ec', '#4a4264');
    sparks(x, [[9, 10, 2.2], [40, 9, 2.6], [C, 33, 1.8]], '#e8dcff');
  },

  /* rogue · assassin */
  coldblood: (x) => {
    drop(x, C, C + 2, 1.1, '#ff7a6a', '#6a0814');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + Math.PI / 6;
      inked(x, [[C - Math.cos(a) * 7.5, C + 7 - Math.sin(a) * 7.5], [C + Math.cos(a) * 7.5, C + 7 + Math.sin(a) * 7.5]], '#e8f8ff', 1.6);
    }
  },
  honededge: (x) => {
    withXf(x, C, C + 9, -0.5, 1, () => shape(x, (c) => c.rect(-16, -4, 32, 8), lin(x, 0, -4, 0, 4, [[0, '#b0a8a8'], [1, '#4a4448']]), INK, 1.8));
    dagger(x, C, C + 0.5, 0, 1.12);
    glow(x, C + 5, 13, 7, '#ffffff', 0.7);
    star(x, C + 5, 13, 5, '#ffffff');
    star(x, C - 7, 27, 2.6, '#ffe0d8');
  },
  opportunist: (x) => {
    shield(x, C - 1, C + 1, 1.0, ['#b8bcc8', '#4a4e5a'], [[0, '#e8e0d0'], [1, '#6a6258']], () => withXf(x, 0, 1, 0, 0.6, () => cracks(x, 0, 0, '#ff5a4a')));
    dagger(x, C + 9, C - 8, -Math.PI * 0.75, 0.8);
  },
  cutthroat: (x) => {
    dagger(x, C + 1, 14, -Math.PI / 2, 1.0);
    inked(x, [[8, 24], [40, 24]], '#ff4a4a', 2.6);
    for (const [dx, s] of [[13, 0.3], [C, 0.44], [34, 0.26]]) drop(x, dx, 26 + 14 * s, s, '#ff8a7a', '#7a0a12');
  },
  murderousintent: (x) => {
    dagger(x, C, C + 7, 0.95, 1.0);
    dagger(x, C, C + 7, -0.95, 1.0);
    skull(x, C, C - 3, 0.85);
    for (const ex of [-3.4, 3.4]) glow(x, C + ex, C - 3, 3.6, '#ff2a2a', 0.95);
  },
  sealfate: (x) => {
    withXf(x, C, C - 1, -0.12, 1, () => shape(x, (c) => c.rect(-17, -13, 34, 24), lin(x, 0, -13, 0, 11, [[0, '#f4e8c8'], [1, '#a89468']]), INK, 1.8));
    for (const yy of [13, 17]) stroke(x, [[11, yy + 1], [30, yy - 1]], 'rgba(60,40,20,0.5)', 1.2);
    for (const [dx, rot] of [[-4, 0.3], [4, -0.3]]) withXf(x, C + 3 + dx, C + 9, rot, 1, () => shape(x, (c) => {
      c.moveTo(-3.5, 0);
      c.lineTo(3.5, 0);
      c.lineTo(3.5, 12);
      c.lineTo(0, 8.5);
      c.lineTo(-3.5, 12);
    }, lin(x, 0, 0, 0, 12, [[0, '#d83a4a'], [1, '#6a0814']]), INK, 1.4));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      shape(x, (c) => c.arc(C + 3 + Math.cos(a) * 8.5, C + 5 + Math.sin(a) * 8.5, 3, 0, Math.PI * 2), '#a01428', INK, 1.6);
    }
    shape(x, (c) => c.arc(C + 3, C + 5, 9, 0, Math.PI * 2), rad(x, C, C + 1, 12, [[0, '#ff6a5a'], [1, '#8a0e20']]), null);
    dagger(x, C + 3, C + 5, 0, 0.42, [[0, '#ffe0d0'], [1, '#e86a5a']]);
  },
  viletoxins: (x) => {
    glow(x, C - 5, C + 5, 14, '#8fe35a', 0.45);
    dagger(x, C + 10, C, 0.25, 0.95, VENOM);
    vial(x, C - 6, C + 6, 0.9);
    for (const [bx, by, r] of [[C - 9, 9, 1.8], [C - 3, 5.5, 1.3]]) shape(x, (c) => c.arc(bx, by, r, 0, Math.PI * 2), '#c8ff8a', INK, 1);
  },
  ruthless: (x) => {
    heart(x, C, C + 2, 1.15, '#ff8a8a', '#8a0e20');
    dagger(x, C + 2, C - 1, -Math.PI * 0.72, 1.1);
    drop(x, 10, 42, 0.22, '#ff8a7a', '#7a0a12');
  },
  deathmark: (x) => {
    glow(x, C, C + 4, 20, '#ff2a3a', 0.7);
    arc(x, C, C + 5, 13, 0, Math.PI * 2, INK, 4.4);
    arc(x, C, C + 5, 13, 0, Math.PI * 2, '#ff4a4a', 2.4);
    for (const d of [-1, 1]) inked(x, [[C - 8, C + 5 - d * 8], [C + 8, C + 5 + d * 8]], '#ff4a4a', 2.6);
    dagger(x, C, C - 3, Math.PI, 1.05, BLOODED);
    drop(x, C, 44, 0.2, '#ff8a7a', '#7a0a12');
  },

  /* rogue · swiftblade */
  quickness: (x) => {
    for (const [x0, yy] of [[4, 12], [7, 36]]) stroke(x, [[x0, yy], [x0 + 24, yy]], 'rgba(255,255,255,0.7)', 1.8);
    for (const [k, a] of [[2, 0.2], [1, 0.42]]) ctx2(x, () => {
      x.globalAlpha = a;
      dagger(x, C + 3 - k * 7, C, Math.PI / 2, 1.0);
    });
    dagger(x, C + 3, C, Math.PI / 2, 1.0);
  },
  fleetfooted: (x) => {
    wing(x, C - 3, C - 2, 0.95, -1);
    boot(x, C + 5, C + 3, 1.0);
  },
  adrenaline: (x) => {
    glow(x, C, C, 18, '#fff0a0', 0.5);
    heart(x, C, C + 1, 1.2, '#ff9a7a', '#b0281e');
    const beat = [[5, C + 2], [15, C + 2], [19, C - 7], [C, C + 10], [28, C - 3], [31, C + 2], [43, C + 2]];
    inked(x, beat, '#ffffff', 2);
  },
  nimble: (x) => {
    arc(x, C, C, 18, Math.PI * 0.95, Math.PI * 1.55, 'rgba(255,255,255,0.75)', 1.8);
    arc(x, C, C, 18, -Math.PI * 0.05, Math.PI * 0.55, 'rgba(255,255,255,0.75)', 1.8);
    for (const [rot, a] of [[-0.9, 0.2], [-0.15, 0.4]]) ctx2(x, () => {
      x.globalAlpha = a;
      dagger(x, C, C, rot, 0.95);
    });
    dagger(x, C, C, 0.6, 0.95);
    star(x, 36, 9, 3.6, '#ffffff');
  },
  relentless: (x) => {
    for (const [dx, hot] of [[-8, 0], [3, 0], [14, 1]]) {
      if (hot) glow(x, C + dx - 2, C + 2, 12, '#fff2a0', 0.7);
      slash(x, C + dx + 22, C + 4, 26, Math.PI * 0.82, Math.PI * 1.22, 4.5, hot ? ['#ffffff', '#ffe070'] : ['#f4efe2', '#8a6a1e']);
    }
    star(x, 40, 11, 4, '#ffffff');
  },
  acrobat: (x) => {
    const end = Math.PI * 1.15;
    arc(x, C, C, 16, -Math.PI * 0.35, end, INK, 5);
    arc(x, C, C, 16, -Math.PI * 0.35, end, '#fff6c8', 2.6);
    withXf(x, C + Math.cos(end) * 16, C + Math.sin(end) * 16, end + Math.PI / 2, 1, () => shape(x, (c) => {
      c.moveTo(7, 0);
      c.lineTo(-3, -5.5);
      c.lineTo(-3, 5.5);
    }, '#fff6c8', INK, 1.4));
    withXf(x, C, C + 1, -0.6, 0.62, () => boot(x, -2, 0));
  },
  lightningreflexes: (x) => {
    eye(x, C - 2, C + 5, 1.0, '#4ad0ff');
    bolt(x, [[39, 4], [30, 14], [35, 16], [C - 1, C + 3]], '#fff6c0');
  },
  secondwind: (x) => {
    gust(x, 5, 13, 25, 4.5);
    gust(x, 9, 36, 25, -4.5);
    stroke(x, [[31, C + 1], [43, C + 1]], 'rgba(255,255,255,0.7)', 2);
    heart(x, C - 3, C + 1, 0.6, '#ff9a7a', '#b0281e');
  },
  thousandcuts: (x) => {
    glow(x, C, C, 20, '#fff0a0', 0.6);
    // Seven cuts across the middle, no two along the same line.
    for (let i = 0; i < 7; i++) {
      const a = 0.3 + i * 0.9;
      const r = 26 + (i % 3) * 4;
      slash(x, C + Math.cos(a) * 30, C + Math.sin(a) * 30, r, a + Math.PI - 0.5, a + Math.PI + 0.5, 2.6, i % 2 ? ['#ffffff', '#ffe070'] : ['#ffffff', '#f4efe2']);
    }
    dagger(x, C, C, 0, 0.72);
  },

  /* rogue · shadow */
  shadowcloak: (x) => {
    shape(x, (c) => {
      c.moveTo(C, 11);
      c.quadraticCurveTo(C + 21, 19, C + 19, 43);
      c.lineTo(C - 19, 43);
      c.quadraticCurveTo(C - 21, 19, C, 11);
    }, lin(x, 0, 11, 0, 43, [[0, '#4a3a8a'], [1, '#120c24']]), INK, 2);
    hood(x, C, C - 2, 0.85, ['#9a8ae0', '#2a1e54'], null);
    moon(x, C - 1, C + 6, 3.4);
    sparks(x, [[11, 38, 1.8], [36, 37, 2.2], [C, 40, 1.6]], '#d8ccff');
  },
  softstep: (x) => {
    ctx2(x, () => {
      x.setLineDash([2, 3]);
      for (const r of [16, 21]) arc(x, C, C, r, Math.PI * 0.2, Math.PI * 0.8, 'rgba(216,200,255,0.55)', 1.4);
      x.setLineDash([]);
    });
    glow(x, C, C, 14, '#b89aff', 0.5);
    footprint(x, C, C - 1, 0.25, 1.5);
  },
  premeditation: (x) => {
    crosshair(x, 13, 35, 6, '#ff6a7a');
    ctx2(x, () => {
      x.setLineDash([2.5, 2.5]);
      stroke(x, [[22, 26], [16, 32]], '#e8dcff', 1.6, 'butt');
      x.setLineDash([]);
    });
    dagger(x, 33, 14, -Math.PI * 0.75, 0.9, DUSK);
  },
  elusive: (x) => {
    // A figure coming apart: four slices of it, each further adrift and fainter.
    for (let i = 0; i < 4; i++) ctx2(x, () => {
      x.beginPath();
      x.rect(6 + i * 9, 0, 9, ICON_SIZE);
      x.clip();
      x.globalAlpha = 1 - i * 0.24;
      hood(x, C - 4 + i * i * 1.3, C + 3 - i * 1.6, 1.05, ['#9a8ae0', '#241a48']);
    });
  },
  nightstalker: (x) => {
    moon(x, 33, 13, 8);
    sparks(x, [[10, 9, 1.8], [19, 15, 1.3]], '#e8dcff');
    glow(x, C - 2, C + 9, 15, '#6a4aff', 0.5);
    for (const side of [-1, 1]) withXf(x, C - 2 + side * 8, C + 9, -side * 0.3, 1, () => {
      shape(x, (c) => {
        c.moveTo(-6.5, 0);
        c.quadraticCurveTo(0, -6, 6.5, 0);
        c.quadraticCurveTo(0, 6, -6.5, 0);
      }, rad(x, 0, 0, 7, [[0, '#ffffff'], [1, '#ffd24a']]), INK, 1.6);
      shape(x, (c) => c.ellipse(0, 0, 1, 2.6, 0, 0, Math.PI * 2), INK, null);
    });
  },
  cheatdeath: (x) => {
    glow(x, C, C, 18, '#d8a8ff', 0.45);
    heart(x, C, C + 2, 1.25, '#e8b0ff', '#5a2a9a');
    skull(x, C, C + 1, 0.55, '#e8e0f4');
  },
  dirtytricks: (x) => {
    cloud(x, 30, 15, 0.8, '#d8cce8', '#5a4a78');
    sparks(x, [[13, 9, 2], [41, 27, 1.8], [22, 19, 1.5]], '#f4e8c0');
    shape(x, (c) => {
      c.moveTo(11, 27);
      c.quadraticCurveTo(2, 40, 12, 43);
      c.lineTo(22, 43);
      c.quadraticCurveTo(31, 40, 22, 27);
    }, lin(x, 8, 27, 24, 43, [[0, '#c8a070'], [1, '#5a3a1e']]), INK, 2);
    shape(x, (c) => {
      c.moveTo(11.5, 25);
      c.lineTo(9, 19);
      c.lineTo(16.5, 22);
      c.lineTo(24, 19);
      c.lineTo(21.5, 25);
    }, '#b08a5a', INK, 1.6);
    shape(x, (c) => c.rect(10.5, 24.5, 12, 3.4), '#8a2a3a', INK, 1.4);
  },
  shadowveil: (x) => {
    glow(x, C, C, 20, '#7a5aff', 0.45);
    shield(x, C, C + 1, 1.05, ['#6a5ab8', '#161030'], [[0, '#d8ccff'], [0.5, '#8a7ad0'], [1, '#2a1e54']], () => moon(x, -1, -1, 6.5));
    ctx2(x, () => {
      x.globalAlpha = 0.75;
      cloud(x, 12, 38, 0.55, '#c8bcf0', '#4a3a80');
    });
  },
  shadowdance: (x) => {
    glow(x, C, C, 20, '#8a6aff', 0.6);
    slash(x, C, C, 20, Math.PI * 1.05, Math.PI * 1.8, 5, ['#ffffff', '#8a6aff']);
    slash(x, C, C, 20, Math.PI * 0.05, Math.PI * 0.8, 5, ['#ffffff', '#8a6aff']);
    dagger(x, C - 6, C, 0.45, 0.8, DUSK);
    dagger(x, C + 6, C, 0.45 + Math.PI, 0.8, DUSK);
  },
};

function ctx2(ctx, fn) {
  ctx.save();
  fn();
  ctx.restore();
}

/** Which skill each canvas shows, or the function that paints it, to paint it again (repaintSkillArt). */
const shown = new WeakMap();

/** A canvas painted with more than a skill's art (an emblem over it, or a plain glyph): how to paint it again. */
export function repaintWith(canvas, paint) {
  if (canvas) shown.set(canvas, paint);
}

/** Paint a skill's icon. Returns false when the skill has no painted art. */
export function paintSkillArt(canvas, skill) {
  const draw = skill && (ICONS[skill.id] || (skill.look && ICONS[skill.look[0]]));
  if (!draw) {
    shown.delete(canvas);
    return false;
  }
  shown.set(canvas, skill);
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  canvas.style.imageRendering = 'auto';
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
  ctx.imageSmoothingEnabled = true;
  backdrop(ctx, BG[skill.pathId] || ['#5a5a6a', '#0c0c12']);
  draw(ctx);
  // A soft inner vignette so every icon sits in the same frame.
  ctx.fillStyle = rad(ctx, C, C, 34, [[0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]);
  ctx.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
  return true;
}

/**
 * Paint every skill picture on the page again, as it was: the browser wipes them when it loses its graphics for a
 * moment (engine/graphicsLoss.js). Gives how many.
 */
export function repaintSkillArt(root = typeof document !== 'undefined' ? document : null) {
  let n = 0;
  for (const canvas of root?.querySelectorAll?.('canvas') || []) {
    const how = shown.get(canvas);
    if (typeof how === 'function') {
      how();
      n++;
    } else if (how && paintSkillArt(canvas, how)) n++;
  }
  return n;
}

export const ICON_IDS = Object.keys(ICONS);

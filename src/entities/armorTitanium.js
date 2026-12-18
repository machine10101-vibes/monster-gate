// Moonplate. Silver facets over a heat-blued harness, with inset ice glass.
import { hash3, jitter } from '../engine/voxel.js';

const pearl = 0xf6fcff, silver = 0xc0cfe3, steel = 0x8395b5, shade = 0x526387;
const blue = 0x303b64, ink = 0x141c33, ice = 0x56e5ff, core = 0xe2ffff;
function put(set, x, y, z, c) {
  const glow = c === ice || c === core;
  set(x, y, z, glow ? c : jitter(c, 0.021, hash3(x, y, z, 508)), glow);
}

export function paintHelm(m, row) {
  const set = m.set.bind(m);
  for (let x = 1; x <= 18; x++) {
    const d = Math.floor(Math.abs(x - 9.5));
    for (let z = 1; z <= 19; z++) {
      const r = d ** 2 + (z - 9) ** 2;
      if (r > 78 && (z < 12 || z > 19 - Math.floor(d / 3) || d > 7)) continue;
      const peak = 17 - Math.floor(Math.min(r, 78) / 14);
      const brow = 8 + Math.floor(d / 2);
      for (let y = 0; y <= peak; y++) {
        let c = y < 10 ? [blue, steel, silver, ink][y % 4] : d < 2 ? shade : silver;
        if (z >= 13) {
          const h = y - brow;
          c = h > 1 ? silver : h === 1 ? steel : h === 0 ? pearl : ink;
          if (h === -2 && d > 0 && d < 6) c = ice;
          if (h < -3 || d === 0) {
            c = d === 0 ? pearl : d <= 3 ? steel : silver;
            if (y >= 1 && y < 5 && (d === 1 || d === 3)) c = ink;
            if (y === 0) c = blue;
          }
          const gem = d * 2 + Math.abs(y - 12);
          if (gem <= 3) c = gem > 1 ? blue : ice;
        }
        put(set, x, row(y), z, c);
      }
    }
    // Swept temple vanes, rooted behind the visor.
    if (d >= 6) for (let z = 1; z <= 14; z++) {
      const top = 20 - Math.floor(z * .62) - Math.abs(d - 7);
      const base = Math.max(6, top - Math.ceil(z * .8));
      for (let y = base; y <= top; y++) {
        const edge = top - y;
        put(set, x, row(y), z, edge === 0 ? pearl : edge === 1 ? steel : edge === 3 ? ice : blue);
      }
    }
  }
}

export function paintChest(m, row) {
  const set = m.set.bind(m);
  for (let x = 3; x <= 22; x++) {
    const d = Math.floor(Math.abs(x - 12.5));
    for (let y = -3; y <= 20; y++) {
      if ((d > 7 && (y < 9 || y > 18)) || (y === -3 && d < 4)) continue;
      const rise = y - Math.floor(d * .7);
      const fold = (rise + 12) % 4;
      const taper = Math.max(0, d - (y > 18 ? 3 : 5));
      const gem = d * 2 + Math.abs(y - 12);
      const front = (gem <= 6 ? 15 : fold || y > 10 ? 14 : 13) - taper;
      const back = 2 + taper;
      for (let z = back; z <= front; z++) {
        let c = [blue, steel, silver, pearl][fold];
        if (y >= 10) {
          c = rise >= 16 ? blue : rise >= 13 ? silver : rise === 12 ? pearl : rise === 11 ? shade : steel;
          if (z === front && gem <= 7) c = gem >= 6 ? pearl : gem >= 4 ? blue : gem >= 2 ? ice : core;
          if (z === back && d <= 1) c = d ? blue : fold ? steel : ice;
        } else if (y >= 1 && y <= 4) {
          c = y === 1 || y === 4 ? shade : ink;
          if (z === front && d <= 2) c = d === 2 || y === 1 || y === 4 ? silver : d ? blue : ice;
        } else if (y <= 0) c = d === 0 ? ink : y === -3 ? pearl : steel;
        put(set, x, row(y), z, c);
      }
    }
  }
}

export function paintArm(_, set) {
  for (let y = 3; y <= 29; y++) {
    const shoulder = y >= 19;
    const radius = shoulder ? 5 : y >= 14 ? 3 : 4;
    for (let x = -radius; x <= (shoulder ? 6 : radius); x++) {
      const depth = radius - Math.max(0, Math.abs(x) - radius + 2);
      for (let z = -depth; z <= depth; z++) {
        const edge = Math.min(Math.abs(x), Math.abs(z));
        let c;
        if (shoulder) {
          const peak = 25 + Math.floor((x + 2) / 3) - Math.floor(Math.abs(z) / 2);
          if (y > peak) continue;
          const h = y - Math.floor(edge / 2);
          c = h <= 19 ? blue : h === 20 ? pearl : h === 21 ? shade : silver;
          if (y === peak) c = pearl;
          if (x >= 5 || Math.abs(z) >= 4) {
            const r = edge + Math.abs(y - 23);
            if (r <= 3) c = r === 3 ? steel : r === 2 ? blue : ice;
          }
        } else if (y >= 14) c = y % 3 ? blue : ink;
        else if (y < 7) c = y === 6 ? steel : edge % 2 ? ink : shade;
        else {
          c = [blue, pearl, steel, silver][(y + 4 - Math.floor(edge / 2)) % 4];
          if (edge <= 1 && y >= 9) c = edge ? blue : y === 13 ? pearl : ice;
        }
        put(set, 6 + x, y, 6 + z, c);
      }
    }
  }
}

export function paintLeg(set, { legs, boots }) {
  if (!legs && !boots) return;
  for (let y = boots ? 0 : 10; y < (legs ? 24 : 10); y++) {
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6), bevel = Math.max(0, d - 2);
      const r = d + Math.abs(y - 14);
      const front = (y < 4 ? 14 : r <= 4 ? 13 : 11) - bevel;
      for (let z = 2 + bevel; z <= front; z++) {
        let c = [blue, steel, silver, pearl][(y + 4 - Math.floor(d / 2)) % 4];
        if (y < 4) c = y === 0 ? ink : z < 8 ? blue : z === 11 ? shade : z >= 13 ? (y === 1 ? steel : pearl) : silver;
        else if (y < 10) c = z < 7 ? shade : d === 0 ? pearl : d === 1 ? blue : steel;
        else if (r <= 4 && z >= 9) c = r === 4 ? pearl : r === 3 ? steel : r === 2 ? blue : ice;
        if (d === 4 && z === 6) c = y % 4 ? blue : silver;
        put(set, x, y, z, c);
      }
    }
  }
}

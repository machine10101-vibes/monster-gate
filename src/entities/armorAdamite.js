// Adamite: deep-green plate, brass binding and the Deepwell amber crest.
// These painters are cosmetic; the catalog and shared rig stay unchanged.
const JADE = 0x36a667, LIGHT = 0x88d8a8, DARK = 0x173832, TEAL = 0x176c65;
const GOLD = 0xe7b75d, EDGE = 0xffdf89, BRONZE = 0x89502d;
const amber = (x, y) => y > 0 ? (x < 0 ? 0xffe184 : 0xf8b240) : (x < 0 ? 0xea7029 : 0xc44d23);
const center = (n, middle) => Math.abs(n - middle);
const glyph = (x, y, r) => Math.abs(x) + Math.abs(y) <= r;

export const adamiteArmor = {
  paintHelm(H, row) {
    for (let x = 2; x <= 17; x++) for (let z = 3; z <= 17; z++) {
      const d = center(x, 9.5), dz = center(z, 10);
      if (d + dz > 13 || (z === 17 && d > 6.5)) continue;
      const front = z >= 15, bottom = front || z <= 6 || d >= 5.5 ? 1 : 9;
      const top = 15 - Math.max(0, Math.floor((d + dz - 6) / 2));
      for (let y = bottom; y <= top; y++) {
        const band = 7 + Math.floor(d / 3);
        let c = y === bottom || y === top ? TEAL : d > 5.5 ? JADE : DARK;
        if (front) {
          c = d > 4.5 ? JADE : y > band ? JADE : DARK;
          if (y === band || (d < 1 && y >= band - 3)) c = GOLD;
          if (y === band - 2 && d >= 1.5 && d <= 3.5) c = LIGHT;
          if (y < 4 && d < 1.5) c = TEAL;
        } else if (y === 6) c = GOLD;
        H.set(x,row(y),z,c);
      }
    }
    for (let x = 6; x <= 13; x++) for (let y = 10; y <= 17; y++) {
      const d = center(x,9.5) + Math.abs(y - 14);
      if (d <= 4) H.set(x,row(y),18,d > 2.5 ? GOLD : amber(x-9.5,y-13));
    }
    for (const side of [-1,1]) for (let j = 0; j < 7; j++) {
      const x = (side < 0 ? 3 : 16) - side * Math.floor(j / 3);
      for (let z = 9; z <= 10; z++) for (let k = 0; k < 2; k++)
        H.set(x + side*k,row(13+j),z,j > 4 ? EDGE : j % 3 === 0 ? GOLD : JADE);
    }
  },
  paintChest(T, row) {
    for (let x = 4; x <= 21; x++) {
      const d = center(x,12.5);
      for (let y = -2; y <= 19; y++) {
        if (d >= 7.5 && (y < 5 || y > 16)) continue;
        const arc = y - Math.floor(d / 2);
        const crest = d + Math.abs(y - 9);
        let z = d > 6 ? 12 : 14;
        let c = arc > 13 ? DARK : arc === 13 ? GOLD : (arc + 10) % 4 === 0 ? LIGHT : JADE;
        if (y < 5) c = y === 1 || y === 4 ? GOLD : d <= 2.5 ? TEAL : DARK;
        if (crest <= 4.5) { z = 15; c = crest > 3 ? GOLD : amber(x-12.5,y-9); }
        const back = d <= 1.5 || y === 4 ? GOLD : d % 3 === 0.5 ? TEAL : DARK;
        T.set(x,row(y),4,back);
        T.set(x,row(y),z-1,DARK);
        T.set(x,row(y),z,c);
      }
    }
  },
  paintArm(_, set) {
    for (let y = 3; y <= 28; y++) {
      const cap = y >= 20;
      const r = cap && y <= 25 ? 5 : y < 5 || y >= 27 ? 3 : 4;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx)+Math.abs(dz) > r*2-1) continue;
        const front = dz >= r-1;
        let c = y >= 14 && y < 20 ? DARK : cap && y % 3 === 1 ? LIGHT : JADE;
        if (y === 5 || y === 13 || y === 20 || y === 27) c = GOLD;
        if (front && y >= 7 && y <= 11) c = Math.abs(dx) === 2 ? GOLD : Math.abs(dx) < 2 ? TEAL : JADE;
        set(6+dx,y,6+dz,c);
      }
    }
  },
  paintLeg(set, flags) {
    for (let y = 0; y < 24; y++) {
      if (y < 10 ? !flags.boots : !flags.legs) continue;
      for (let x = 2; x <= 10; x++) {
        const d = Math.abs(x-6), knee = y >= 11 && y <= 16;
        const zmax = (y < 4 ? 13 : knee ? 12 : 10) - (d === 4 ? 1 : 0);
        for (let z = 2; z <= zmax; z++) {
          let c = y === 0 ? DARK : (y === 4 || y === 9 || y === 17 || y === 22) ? GOLD : JADE;
          if (z >= zmax-1 && y < 4 && y > 0) c = EDGE;
          if (knee && z === zmax) c = glyph(x-6,y-14,2) ? TEAL : glyph(x-6,y-14,4) ? GOLD : DARK;
          set(x,y,z,c);
        }
      }
    }
  },
};

export function adamiteShield(grid) {
  for (let x = -23; x < 23; x++) for (let z = -23; z < 23; z++) {
    const u = Math.abs(x + 0.5), v = z + 0.5, r = Math.hypot(u,v);
    if (r > 22.7) continue;
    let color = DARK, depth = 2;
    if (r > 19) {
      color = r > 21.6 ? EDGE : r > 20 ? TEAL : BRONZE;
      if (Math.min(u,Math.abs(v)) < 1.5) color = GOLD;
      depth = 3;
    } else {
      const gem = u + Math.abs(v + 10);
      const band = v - 8 + Math.floor(u * 0.59);
      const crest = Math.max(u - 4,Math.abs(v - 6) - 4);
      if (u > 4 && u < 18 && (Math.abs(band) <= 1 || Math.abs(band - 4) <= 1 || Math.abs(band + 4) <= 1)) { depth = 4; color = GOLD; }
      if (crest < 2) { depth = 5; color = crest < 0 ? (u < 1 ? DARK : JADE) : GOLD; }
      if (gem <= 6) { depth = gem <= 3 ? 7 : 5; color = gem > 4 ? EDGE : amber(x,-(v + 10)); }
    }
    for (let y = 0; y < depth; y++) grid.set(x,y,z, y ? TEAL : DARK);
    grid.set(x,depth,z,color);
  }
  const model = grid.done();
  model.oy += 2;
  return model;
}

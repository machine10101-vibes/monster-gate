import { VoxelModel, hash3, mix, shade, smoothstep } from '../engine/voxel.js';

// Longitudinal stations from snout to tail root. Heights in voxels, sampled
// independently of length so the narrow bill and deep shoulders survive at icon size.
const species = {
  trout: {
    length: 48, span: 2, width: .66, profile: [1,5,7,8,8,7.6,7,5.7,4.2,2.6,2],
    colors: [0x455b3a,0xb5c99f,0xfff5db,0x947454], dorsal: [19,25,31,14], tail: [10,9,6],
  },
  pikeminnow: {
    length: 46, span: 1.85, width: .75, profile: [1,4,5,6,6,6,5,4,3,2,1.8],
    colors: [0x41492b,0xc9b874,0xf8edca,0xb58242], dorsal: [22,27,32,11], tail: [10,8,4],
  },
  salmon: {
    length: 54, span: 2.4, width: .65, profile: [1,4,7,9,9.4,9,8,6,4,2.8,2.5],
    colors: [0x213c48,0x97b9bf,0xf7f6e6,0x485f6d], dorsal: [22,27,35,16], tail: [12,11,7],
  },
  pike: {
    length: 65, span: 2.7, width: .8, profile: [1.6,2.2,4,6,6.5,6.5,6,5.6,5,3,2],
    colors: [0x2e4629,0x687b39,0xece6bd,0xbc6229], dorsal: [47,54,60,12], tail: [11,10,5],
  },
  sturgeon: {
    length: 64, span: 2.85, width: .76, profile: [1,2,5,7,8,7.2,6,5,4,3,2],
    colors: [0x343c40,0x83847a,0xeee5c8,0x515552], dorsal: [47,54,60,12], tail: [15,14,5],
  },
  tuna: {
    length: 53, span: 2.55, width: .74, profile: [1,5,8,10,10,9,7,5,3,1.8,1.3],
    colors: [0x214671,0x548bac,0xeaf3ef,0x274e74], dorsal: [15,20,28,16], tail: [13,15,3],
  },
  baitfish: {
    length: 36, span: 1.9, width: .62, profile: [1,3,4.5,5,5.4,5,4,3,2,1.5,1.3],
    colors: [0x155466,0x80c6ca,0xeafffb,0x468391], dorsal: [16,20,25,10], tail: [9,8,3],
  },
  grouper: {
    length: 46, span: 2.15, width: .75, profile: [3,7,10,11,11,11,10,9,7,5,4],
    colors: [0x60392c,0xcd8956,0xffdeb0,0x94462d], dorsal: [12,17,43,16], tail: [10,9,10],
  },
  giant_eel: {
    length: 88, span: 3.25, width: .94, profile: [2,5,5,4.8,4.6,4.3,4,3.6,3,2,1],
    colors: [0x253c38,0x69805c,0xd7cf99,0x344940],
  },
};

function markings(id, x, y, u, t, base) {
  const fleck = hash3(x, y, 3);
  switch (id) {
    case 'trout':
      if (u > -.45 && fleck > .87) return 0x302925;
      return mix(base, 0xde6874, .92 * (1 - smoothstep(.05, .38, Math.abs(u + .05))));
    case 'salmon':
      if (u > .17 && fleck > .9) return 0x192c38;
      if (t < .22) return mix(base, 0xbd636f, .45);
      return Math.abs(u) < .08 ? 0xd8e4e0 : base;
    case 'pike':
      if (t > .28 && u > -.62 && Math.hypot((x + Math.floor(y / 3) * 2) % 6 - 3, (y + 12) % 4 - 2) < 1.55)
        return 0xe4d57b;
      return base;
    case 'grouper':
      if (hash3(x >> 1, (y + 12) >> 1, 4) > .78) return 0x6a3023;
      return shade(base, 1 - .35 * smoothstep(0, .8, Math.sin(x * .69 + y * .25)));
    case 'giant_eel':
      return shade(base, .76 + .5 * hash3(x >> 1, y >> 1, 9));
    case 'tuna':
      if (t > .3 && Math.abs(u) < .09) return 0xe4bf4b;
      return u < -.18 && x % 4 === 0 ? mix(base, 0x5384ac, .32) : base;
    case 'baitfish':
      if (Math.abs(y) <= 1) return y === 1 ? 0x1b536e : 0xf3ffff;
      return base;
    case 'pikeminnow':
      if (Math.abs(u) < .17) return 0x5d542e;
      return base;
    default: return base;
  }
}

export function finfish(id) {
  const { length, width, span, profile, colors, dorsal, tail } = species[id];
  const [back, flank, belly, fin] = colors;
  const eel = id === 'giant_eel', sturgeon = id === 'sturgeon', tuna = id === 'tuna';
  const end = length + (tail?.[0] ?? 0);
  const M = new VoxelModel(end + 5, 39, 31);
  const mid = x => eel ? 15 + Math.round(7 * Math.sin(x * .108) * Math.min(1, x / 27)) : 15;
  const axis = x => 19 + (eel ? Math.round(3 * Math.sin(x * .13)) : 0);
  function put(x, y, z, color) {
    M.set(x + 2, axis(x) + y, mid(x) + z, color);
  }
  const eye = id === 'pike' || sturgeon ? 12 : eel ? 6 : Math.round(length * .14);
  const cheek = eye + (eel ? 5 : 7);
  for (let x = 0; x <= length; x++) {
    const t = x / length, i = Math.min(9, Math.floor(10 * t));
    const h = profile[i] + (profile[i + 1] - profile[i]) * (10 * t - i);
    const w = Math.max(id === 'pike' && x < eye ? 2.5 : 1, h * width);
    for (let y = -Math.floor(h); y <= h; y++) {
      const u = y / h;
      const edge = Math.round(w * Math.sqrt(1 - u * u));
      const tone = mix(mix(belly, flank, smoothstep(-.8, -.09, u)), back, smoothstep(.08, .92, u));
      let c = markings(id, x, y, u, t, tone);
      if (!eel && Math.abs(x - cheek + y * y * .09) < .6 && Math.abs(u) < .72) c = shade(back, .8);
      if (!sturgeon && x < eye + 2 && y === -Math.round(x * .23)) c = 0x392628;
      if (sturgeon && x > cheek && x % 4 < 2 && (y === 0 || y === -Math.floor(h * .7))) c = 0xe7dbb8;
      for (let z = -edge; z <= edge; z++) {
        const scale = (x + y) % 2 === 0 ? 1.04 : .96;
        put(x, y, z, shade(c, scale + .09 * (hash3(x, y, Math.abs(z)) - .5)));
      }
      for (const side of [-1, 1]) {
        const r = Math.hypot(x - eye, y - 2);
        if (r <= 2 && edge) put(x, y, side * edge, r <= 1.45 ? (x < eye && y === 3 ? 0xffffff : 0x101820) : 0xf2bc54);
      }
    }
    if (sturgeon && x > cheek && x % 4 < 3)
      put(x, Math.floor(h) + 1, 0, x % 4 === 0 ? 0x9b937c : 0xe2d7b5);
    if (eel) {
      for (const side of [-1, 1]) {
        if (x < (side > 0 ? 14 : 42)) continue;
        const crest = Math.floor(h + 2 * Math.sin(Math.PI * t));
        for (let k = Math.floor(h); k <= crest; k++) put(x, side * k, 0, k === crest ? 0xbaaf68 : fin);
      }
    }
  }
  if (eel) return [M, span / end, end / 2 + 2, 19, 15];

  // Sweep a filled membrane back from its leading ray to the root.
  function sail(start, peak, stop, height, color = fin) {
    for (let x = start; x <= stop; x++) {
      const f = x <= peak ? (x - start) / (peak - start) : (stop - x) / (stop - peak);
      const h = Math.round(Math.abs(height) * f ** .55);
      for (let y = 1; y <= h; y++)
        put(x, Math.sign(height) * y, 0, shade(color, y === h ? .7 : (x - (y >> 1)) % 3 ? 1 : 1.25));
    }
  }
  sail(...dorsal);
  sail(length - 14, length - 9, length - 3, tuna ? -8 : -9);
  if (id === 'salmon' || id === 'trout') sail(length - 11, length - 8, length - 5, 7);
  if (id === 'grouper') {
    for (let x = 15; x <= 37; x++) {
      const h = 13 + (x % 3 === 0 ? 2 : 0) - Math.floor((x - 15) / 8);
      for (let y = 9; y <= h; y++) put(x, y, 0, x % 3 ? fin : 0xd78d58);
    }
  }
  if (tuna) {
    sail(27, 34, 37, 14, 0xd6a330);
    for (let x = 38; x < 51; x += 3)
      for (const side of [-1, 1]) sail(x - 2, x, x + 1, side * Math.round(8 - (x - 38) * .35), 0xffcf3e);
  }
  if (sturgeon) for (const z of [-2,-1,1,2])
    for (let d = 2; d < 7; d++) put(9 + (d >> 2), -d, z, 0xc9b796);

  for (const side of [-1, 1]) {
    const reach = tuna ? 17 : 10;
    for (let k = 0; k < reach; k++) {
      const z = Math.round(profile[3] * width - 1 + k * .35);
      for (let d = 0; d <= Math.round(3 * (1 - k / reach)); d++)
        put(cheek + k, -2 - d - Math.round(k * (tuna ? .07 : .46)), side * z, shade(fin, d === 0 ? .72 : 1.15));
    }
  }
  const [len, height, notch] = tail;
  for (const side of [-1, 1]) {
    const reach = sturgeon && side < 0 ? 8 : len;
    const tip = sturgeon && side < 0 ? 6 : height;
    for (let k = 0; k <= reach; k++) {
      const f = k / reach;
      const outer = id === 'grouper' ? 4 + 5 * Math.sin(f * 2.9) : 2 + (tip - 2) * f;
      const inner = tip * .82 * Math.max(0, (k - notch) / Math.max(1, reach - notch));
      for (let y = Math.floor(inner); y <= outer; y++) {
        const ray = y > outer - 1 || (y + k) % 5 === 0;
        put(length + k, side * y, 0, shade(fin, ray ? .73 : 1.18));
      }
    }
  }
  return [M, span / end, end / 2 + 2, 19, 15];
}

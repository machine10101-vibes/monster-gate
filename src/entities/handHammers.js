// Coordinates are in grip space. The handle points along +Z. Each head is
// drawn in X/Z so its profile reads both in the forge and at character scale.
import { hash3, jitter } from '../engine/voxel.js';

const SOCKET_Z = 35;

// Extrude a hand-drawn polygon with a bevel around its entire perimeter.
// Concave outlines leave real gaps between claws, horns and crown points.
function plate(c, outline, depth, color, edge, glow = false) {
  const xs = outline.map(([x]) => x);
  const zs = outline.map(([, z]) => z);
  const sides = outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    return { ax, az, bx, bz, dx: bx - ax, dz: bz - az };
  });
  const xmax = Math.max(...xs), zmax = Math.max(...zs);
  for (let z = Math.min(...zs); z < zmax; z++) {
    for (let x = Math.min(...xs); x < xmax; x++) {
      const px = x + 0.5, pz = z + 0.5;
      let inside = false, nearest = Infinity;
      for (const { ax, az, bz, dx, dz } of sides) {
        if ((az > pz) !== (bz > pz) && px < ax + (pz - az) * dx / dz) inside = !inside;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
        nearest = Math.min(nearest, (px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2);
      }
      if (!inside) continue;
      const bevel = Math.min(2, depth - 1);
      const half = depth - bevel + Math.min(bevel, Math.floor(Math.sqrt(nearest)));
      for (let y = -half; y < half; y++) {
        const rim = half < depth && (y === -half || y === half - 1);
        c.set(x, y, SOCKET_Z + z, jitter(rim ? edge : color, 0.035, hash3(x, y, z, 41)), glow);
      }
    }
  }
}

function drawHammer(kit, theme, sculpt) {
  const c = kit.ctx();
  kit.haft(c, theme, -8, SOCKET_Z, 2.2);
  kit.wrapRod(c, theme, -6, 13, 2.65);
  for (const z of [-7, 14, 25, 27]) kit.ringAt(c, z, 2.9, theme.guardHi);
  kit.ball(c, 0, 0, -8, 3.3, theme.guard, false, 0.65);
  const form = (points, depth, color, edge = theme.edge, glow = false) =>
    plate(c, points, depth, color, edge, glow);
  const oval = (x, z, width, height, depth, color, glow = false) =>
    kit.ball(c, x, 0, SOCKET_Z + z, width, color, glow, height / width, depth / width);
  sculpt(form, oval, theme);
  return c.done();
}

// The smith uses one die for every metal. Four raised ribs alternate with
// four inset panels. All coordinates are measured from the grip centre.
export function metalHandHammer(kit, metal) {
  const c = kit.ctx();
  const { plate: body, plateLo: shadow, plateHi: edge, trim, trimDk: recess } = metal.armorPal;
  const t = metal.weaponTheme;
  const { stone, mount, cut } = SETTINGS[metal.id];
  const luminous = metal.id === 'rune' || metal.id === 'dragonite';

  // A faceted counterweight below the original wrapped hand socket.
  // Cross-laced leather with a fine metal thread down one winding.
  kit.rod(c, -6, 13, 2.65, (x, y, z) => {
    const turn = Math.atan2(y + 0.5, x + 0.5) * 3 / Math.PI;
    const seam = Math.round(z + turn + 12) % 6;
    if (seam === 0) return mount;
    if (Math.round(z - turn + 12) % 6 === 0) return t.wrapHi;
    return seam === 1 ? t.wrapLo : 0x301d22;
  });
  for (let z = -10; z <= -7; z++) {
    kit.rod(c, z, z, z === -10 ? 2.6 : 4, z === -9 ? body : z === -8 ? mount : trim);
  }
  kit.haft(c, t, 14, 28, 2.3);
  for (const z of [-7, 13, 15, 21, 23]) kit.ringAt(c, z, 3, z === 15 || z === 21 ? trim : mount);
  for (let z = 16; z <= 20; z++) {
    kit.rod(c, z, z, 2.8, (x, y) => Math.min(Math.abs(x + 0.5), Math.abs(y + 0.5)) < 1 ? body : recess);
  }
  for (let z = 22; z <= 26; z++) {
    kit.rod(c, z, z, z - 18, [edge, trim, body, mount, recess][z - 22]);
  }

  // Fold each layer into an octant. The diagonal flanges flare near the
  // crown and taper back into the collar, with a bright cutting ridge.
  const flare = [4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 10, 9, 8, 7, 6, 5, 4];
  for (let z = 24; z <= 40; z++) {
    const radius = flare[z - 24];
    const h = z - 32;
    for (let x = -radius; x < radius; x++) for (let y = -radius; y < radius; y++) {
      const a = Math.floor(Math.abs(x + 0.5)), b = Math.floor(Math.abs(y + 0.5));
      const u = Math.min(a, b), v = Math.max(a, b);
      const diagonal = v - u;
      const rib = diagonal <= 1 && v >= 4;
      const bevel = Math.abs(h) + u;
      const barrel = Math.min(radius, 8 - Math.floor(u / 2));
      const boss = bevel <= 5 && u <= 3;
      const depth = boss ? (bevel <= 2 ? 10 : 9) : barrel;
      if (!rib && v >= depth) continue;
      let color = shadow, glow = false;
      if (rib) {
        color = v === radius - 1 ? edge : diagonal === 0 ? body : trim;
        if (v === radius - 2) color = mount;
      } else if (boss) {
        color = bevel === 5 ? recess : bevel === 4 ? mount : trim;
        if (cut(u, h)) {
          color = stone;
          glow = luminous;
        }
      } else if (Math.abs(h) >= 6) {
        color = Math.abs(h) === 6 ? mount : body;
      } else if (u >= 3) {
        color = u === 3 ? body : recess;
      }
      c.set(x, y, z, color, glow && v === depth - 1);
    }
  }
  kit.rod(c, 41, 41, 4, mount);
  kit.rod(c, 42, 42, 2.5, stone, luminous);
  return { ...c.done(), greedy: true };
}

const SETTINGS = {
  copper:    { stone: 0x44bead, mount: 0xffbb68, cut: (u, h) => u + Math.abs(h) <= 1 },
  iron:      { stone: 0xffb044, mount: 0xc18947, cut: (u, h) => u <= 1 && Math.abs(h) <= 1 },
  steel:     { stone: 0x7bb8ff, mount: 0xe0eeff, cut: (u, h) => u === 0 || h === 0 },
  mithril:   { stone: 0x2aeaff, mount: 0xe4faff, cut: (u, h) => Math.abs(h - u) === 1 },
  adamite:   { stone: 0x67ffb1, mount: 0xe3c469, cut: (u, h) => u + Math.abs(h) <= 2 },
  titanium:  { stone: 0x299aff, mount: 0x87b8ed, cut: (u, h) => u === 1 && Math.abs(h) <= 2 },
  platinum:  { stone: 0xd62350, mount: 0xfff4c2, cut: (u, h) => u * 2 + Math.abs(h) <= 3 },
  rune:      { stone: 0x68faff, mount: 0xc5baff, cut: (u, h) => u + Math.abs(h) === 2 || (u === 0 && h < 0) },
  dragonite: { stone: 0xff9528, mount: 0xffce62, cut: (u, h) => u === 0 || (u === 1 && h >= -1 && h <= 0) },
};

const heads = {
  // Budge Dragon: a blunt scale crest backed by a single sweeping ivory horn.
  budgemaul(form, oval, t) {
    form([[-19,-6],[-15,-10],[-9,-7],[-5,-3],[3,-4],[8,0],[5,8],[-2,13],[-4,8],[-11,11],[-10,6],[-17,6]], 7, t.wrap, t.wrapHi);
    form([[2,-2],[9,-1],[17,3],[22,11],[20,3],[16,-4],[8,-8],[2,-7]], 4, t.horn, t.claw);
    oval(-7, 3, 3, 2, 8, t.glow, true);
  },
  // Darksycle: crescent peen with an open inner arc and a jewel at its heel.
  darkhammer(form, oval, t) {
    form([[-17,-5],[-12,-8],[-6,-5],[1,-4],[8,-8],[14,-6],[17,1],[16,10],[10,17],[5,19],[10,11],[11,5],[7,2],[0,4],[-7,3],[-13,7],[-17,5]], 5, t.dark);
    form([[7,-6],[13,-5],[16,1],[15,10],[10,15],[13,8],[13,2]], 6, t.blade, t.edge);
    oval(-4, 0, 3, 3, 7, t.glow, true);
  },
  // Snow Yeti: a sloping glacier face and three unequal crystal pinnacles.
  yetihammer(form, oval, t) {
    form([[-16,-5],[-20,2],[-14,12],[-5,16],[2,8],[7,1],[5,-5],[-4,-9]], 7, t.blade);
    form([[-15,10],[-5,16],[-3,7],[-9,-4]], 8, t.wrapHi, t.edge);
    form([[0,0],[3,20],[9,14],[8,2],[15,12],[16,5],[12,-4],[4,-6]], 4, t.glow, t.edge);
    form([[-6,-5],[5,-4],[7,-7],[3,-12],[1,-9],[-3,-13],[-7,-9]], 6, t.membraneHi, t.membrane);
  },
  // Volcanum: twin basalt chimney walls enclosing an exposed molten core.
  volchammer(form, oval, t) {
    form([[-17,-4],[-20,6],[-17,14],[-10,13],[-9,3],[-5,0],[3,1],[6,9],[5,16],[12,13],[15,7],[13,-4],[5,-9],[-7,-9]], 7, t.dark, t.blade);
    oval(-2, 5, 6, 7, 5, t.glow, true);
    form([[-15,-3],[-11,-5],[-4,-3],[0,-6],[7,-3],[4,-7],[-1,-9],[-6,-6]], 8, t.glow, t.glow2, true);
  },
  // Grandiose: a breaking wave curling over a tide-scale anvil, a pearl in the trough.
  grandhammer(form, oval, t) {
    form([[-18,-6],[-19,4],[-15,11],[-8,15],[0,17],[8,14],[14,8],[16,0],[12,3],[8,7],[2,8],[-3,5],[-6,-1],[-4,-7],[4,-8],[12,-6],[17,-8],[12,-11],[-10,-11]], 6, t.wrap, t.edge);
    form([[-15,9],[-8,14],[0,16],[7,13],[13,7],[9,9],[3,11],[-3,10],[-9,8]], 7, t.claw, t.edge);
    oval(4, 2, 3.4, 3.4, 6, t.glow2, true);
    form([[-16,-6],[-12,-9],[-6,-7],[-10,-4]], 7, t.guardHi, t.claw);
  },
  // Varkarn: a domed chitin skull banded in gold, a tusk curving down off the face, horn spikes on the crown.
  varkhammer(form, oval, t) {
    form([[-15,-6],[-18,1],[-16,9],[-10,14],[-2,16],[7,14],[13,8],[15,0],[12,-7],[4,-10],[-8,-10]], 7, t.wrap, t.guard);
    // The armoured trunk hangs off the face, ringed in gold.
    form([[-16,-3],[-21,-7],[-23,-14],[-21,-21],[-17,-23],[-18,-17],[-17,-10],[-12,-7]], 5, t.wrapHi, t.guard);
    form([[-22,-9],[-17,-11],[-17,-9],[-22,-7]], 6, t.guard, t.guardHi);
    form([[-23,-16],[-18,-17],[-18,-15],[-23,-14]], 6, t.guard, t.guardHi);
    form([[-12,13],[-10,21],[-7,14]], 3, t.horn, t.claw);
    form([[-3,15],[0,24],[3,15]], 3, t.horn, t.claw);
    form([[6,13],[9,20],[11,10]], 3, t.horn, t.claw);
    form([[-19,-2],[-17,2],[13,2],[15,-2]], 8, t.guard, t.guardHi);
    form([[0,2],[1,16],[3,16],[3,2]], 8, t.guard, t.guardHi);
    form([[9,2],[10,11],[12,9],[12,2]], 8, t.guard, t.guardHi);
    form([[-17,-6],[-9,-10],[4,-10],[12,-7],[11,-5],[4,-8],[-9,-8],[-16,-4]], 8, t.guard, t.guardHi);
    form([[-14,-4],[-22,-4],[-28,0],[-31,7],[-30,15],[-27,20],[-27,12],[-25,6],[-21,2],[-14,2]], 3, t.horn, t.claw);
    form([[12,-5],[19,-3],[23,3],[19,1],[12,2]], 3, t.horn, t.claw);
    oval(-9, 7, 5, 5, 8.6, t.guardHi);
    oval(-9, 7, 3.6, 3.6, 9.4, 0x8a1020, true);
    oval(-10, 8, 1.4, 1.4, 9.9, 0xff3048, true);
    oval(-6, -5, 1.8, 1.8, 8.6, t.glow, true);
  },
  // Morrowgaunt: a stag's skull of old bone banded in bronze, antler tines branching off the crown, green fire
  // burning in the eye socket.
  morrowhammer(form, oval, t) {
    form([[-16,-6],[-18,2],[-15,9],[-8,13],[2,14],[10,11],[15,4],[14,-4],[8,-9],[-6,-10]], 7, t.horn, t.hornDark);
    // The long face runs off one side to a blunt muzzle: the striking face.
    form([[-15,-4],[-24,-3],[-30,1],[-30,7],[-24,9],[-16,6]], 6, t.horn, t.hornDark);
    form([[-31,0],[-33,3],[-31,8],[-28,8],[-28,1]], 7, t.guard, t.guardHi);
    form([[-17,-6],[-9,-10],[6,-10],[13,-6],[12,-4],[6,-8],[-9,-8],[-16,-4]], 8, t.guard, t.guardHi);
    form([[-19,-1],[-17,2],[14,2],[16,-1]], 8, t.guard, t.guardHi);
    // Antler tines off the crown, one forked.
    form([[-9,12],[-14,20],[-19,25],[-16,26],[-11,21],[-6,13]], 3, t.horn, t.claw);
    form([[-13,18],[-10,25],[-8,25],[-10,18]], 3, t.horn, t.claw);
    form([[1,13],[2,23],[5,30],[7,29],[5,22],[4,13]], 3, t.horn, t.claw);
    form([[9,10],[15,16],[20,18],[19,15],[13,9]], 3, t.horn, t.claw);
    form([[12,-3],[20,-5],[24,-1],[20,0],[13,1]], 3, t.horn, t.claw);
    oval(-8, 4, 4.4, 4, 8.6, t.wrapLo);
    oval(-8, 4, 2.6, 2.4, 9.4, t.glow, true);
    oval(-8, 4, 1.2, 1.2, 9.9, t.glow2, true);
    oval(5, 4, 1.8, 1.8, 8.6, t.glow, true);
  },
  // Bellwarden: the crusher claw's knuckle clenched round a bell of verdigris bronze, light in its mouth.
  bellhammer(form, oval, t) {
    // The claw: a swollen coral palm closing over the bell, bone knobs along its crown.
    form([[-16,-6],[-19,2],[-17,10],[-11,15],[-3,17],[6,15],[12,10],[14,3],[11,-4],[4,-9],[-8,-10]], 7, t.wrap, t.wrapHi);
    form([[-12,12],[-9,19],[-6,13]], 4, t.horn, t.claw);
    form([[-2,15],[1,21],[3,15]], 4, t.horn, t.claw);
    form([[6,13],[9,18],[10,11]], 4, t.horn, t.claw);
    // The fingers wrapping the striking face, bone-white at the tips.
    form([[-17,-4],[-23,-2],[-27,4],[-26,11],[-22,15],[-22,8],[-19,3],[-15,1]], 5, t.wrapLo, t.horn);
    form([[-27,6],[-25,13],[-22,15],[-23,10]], 6, t.claw, t.horn);
    // The bell in its grip, mouth outward, sea-green light inside.
    form([[2,-2],[8,-4],[15,-3],[19,1],[20,7],[18,11],[13,12],[8,10],[3,6]], 8, t.guard, t.guardHi);
    form([[15,-1],[19,2],[20,6],[19,10],[16,9],[16,3]], 9, t.guardHi, t.guard);
    oval(12, 4, 3, 3, 9.4, t.glow, true);
    oval(13, 4, 1.4, 1.4, 9.9, t.glow2, true);
    oval(-7, 5, 2.4, 2.4, 7.6, t.glow, true);
  },
  // Velthra: a gnarled burl of elm bark, a crimson bloom on each striking face, blackthorn thorns off the crown and spur.
  velthhammer(form, oval, t) {
    form([[-16,-4],[-18,3],[-15,10],[-8,14],[0,13],[8,15],[14,10],[17,2],[15,-5],[8,-9],[-2,-8],[-10,-9]], 7, t.wrap, t.wrapLo);
    form([[-12,12],[-14,21],[-9,14]], 3, t.horn, t.claw);
    form([[-2,13],[0,24],[3,13]], 3, t.horn, t.claw);
    form([[7,14],[11,22],[12,12]], 3, t.horn, t.claw);
    form([[15,-3],[23,-6],[27,-1],[22,-2],[16,3]], 3, t.horn, t.claw);
    form([[-16,0],[-24,-2],[-29,3],[-24,2],[-17,5]], 3, t.horn, t.claw);
    form([[-17,-3],[-9,-7],[4,-7],[14,-4],[13,-2],[4,-5],[-9,-5],[-16,-1]], 8, t.hornDark, t.horn);
    oval(-11, 4, 5, 5, 8.4, t.guard);
    oval(-11, 4, 3.4, 3.4, 9.2, t.guardHi);
    oval(-11, 4, 1.6, 1.6, 9.8, t.glow2, true);
    oval(10, 5, 5, 5, 8.4, t.guard);
    oval(10, 5, 3.4, 3.4, 9.2, t.guardHi);
    oval(10, 5, 1.6, 1.6, 9.8, t.glow2, true);
    oval(0, -2, 1.8, 1.8, 8.6, t.glow, true);
  },
  // Skyrend: a block of storm-dark flint in copper caps, a storm eye in a copper band, a crest of copper quills and gold talons round the socket.
  skyrhammer(form, oval, t) {
    form([[-20,-6],[-22,0],[-21,7],[-15,11],[15,11],[21,7],[22,0],[20,-6],[13,-9],[-13,-9]], 7, t.dark, t.membrane);
    form([[-21,-5],[-26,-4],[-28,2],[-26,9],[-21,9],[-20,2]], 8, t.guard, t.guardHi);
    form([[21,-5],[26,-4],[28,2],[26,9],[21,9],[20,2]], 8, t.guard, t.guardHi);
    form([[-5,-10],[5,-10],[5,12],[-5,12]], 8, t.guard, t.guardHi);
    // Copper quills fanning up off the crown, lit at their points.
    for (const [x, lean, h] of [[-14,-5,9],[-8,-3,13],[0,0,16],[8,3,13],[14,5,9]]) {
      form([[x-1.6,11],[x+lean-0.6,11+h],[x+lean+0.6,11+h],[x+1.6,11]], 2, t.guard, t.guardHi);
      oval(x + lean, 11 + h, 1, 1, 2.6, t.glow2, true);
    }
    // Gold talons curling down round the socket.
    form([[-8,-9],[-13,-13],[-14,-19],[-11,-22],[-10,-17],[-5,-11]], 3, t.horn, t.claw);
    form([[8,-9],[13,-13],[14,-19],[11,-22],[10,-17],[5,-11]], 3, t.horn, t.claw);
    // The storm eye.
    oval(0, 1, 4.2, 4.2, 8.6, t.guardHi);
    oval(0, 1, 3, 3, 9.3, 0xffc828, true);
    oval(0, 1, 1.3, 1.3, 9.9, t.glow2, true);
    // A lightning sigil on each copper cap.
    form([[-25,8],[-23,3],[-25,2],[-23,-3],[-24,2],[-22,3],[-24,8]], 9, t.glow, t.glow2, true);
    form([[25,8],[23,3],[25,2],[23,-3],[24,2],[22,3],[24,8]], 9, t.glow, t.glow2, true);
  },
  // Quagmaw: a lump of rusted bog iron grown over with peat and barnacles round a drowned lantern burning in each
  // face, gator teeth along its crown and spur, and grave reeds sprouting from the top.
  quaghammer(form, oval, t) {
    form([[-15,-6],[-18,1],[-15,9],[-7,12],[3,11],[11,12],[16,5],[16,-4],[9,-9],[-1,-7],[-9,-9]], 7, t.guard, t.guardHi);
    form([[-17,-2],[-10,-6],[2,-5],[14,-3],[15,1],[3,-2],[-9,-3],[-16,1]], 8, t.wood, t.wrapLo);
    form([[-13,8],[-6,11],[4,10],[12,10],[11,13],[3,13],[-6,14],[-12,12]], 8, t.wrap, t.membraneHi);
    for (const x of [-12, -6, 0, 6, 12]) form([[x - 2,12],[x,19 + (x === 0 ? 3 : 0)],[x + 2,12]], 3, t.horn, t.hornDark);
    form([[16,-2],[24,-5],[28,0],[23,-1],[16,3]], 3, t.horn, t.claw);
    form([[-17,0],[-24,-3],[-28,2],[-24,2],[-17,5]], 3, t.horn, t.claw);
    for (const [x, h] of [[-4, 23], [-2, 26], [2, 22]]) form([[x - 1,13],[x,h],[x + 1,13]], 1.6, t.string, t.wood);
    form([[-3,22],[-2,27],[-1,22]], 2.6, t.wood, t.wood);
    oval(-9, 2, 4.8, 4.8, 8.4, t.guard);
    oval(-9, 2, 3.2, 3.2, 9.2, t.glow, true);
    oval(-9, 2, 1.5, 1.5, 9.8, t.glow2, true);
    oval(8, 2, 4.8, 4.8, 8.4, t.guard);
    oval(8, 2, 3.2, 3.2, 9.2, t.glow, true);
    oval(8, 2, 1.5, 1.5, 9.8, t.glow2, true);
    oval(-14, 7, 1.4, 1.4, 8.8, t.edge);
    oval(13, -5, 1.2, 1.2, 8.8, t.edge);
  },
  // Grimthresh: a block of old ash hooped in rusted iron, pitchfork tines off the crown, a sickle hooked off one
  // face and a coal burning in a wicker knot at its heart.
  grimhammer(form, oval, t) {
    form([[-16,-7],[-17,0],[-16,9],[-12,11],[12,11],[16,9],[17,0],[16,-7],[12,-9],[-12,-9]], 7, t.wood, t.wrapLo);
    form([[-13,-10],[-10,-10],[-10,12],[-13,12]], 8, t.hornDark, t.horn);
    form([[10,-10],[13,-10],[13,12],[10,12]], 8, t.hornDark, t.horn);
    form([[-9,11],[-8,22],[-7,11]], 3, t.horn, t.edge);
    form([[-1,11],[0,25],[1,11]], 3, t.horn, t.edge);
    form([[7,11],[8,22],[9,11]], 3, t.horn, t.edge);
    form([[16,2],[24,6],[28,12],[25,13],[21,8],[16,6]], 3, t.horn, t.edge);
    form([[-16,-2],[-22,-5],[-25,-11],[-22,-11],[-19,-7],[-16,-5]], 3, t.horn, t.edge);
    oval(0, 1, 5.6, 5.6, 8.4, t.guard);
    oval(0, 1, 3.8, 3.8, 9.0, t.guardHi);
    oval(0, 1, 2.2, 2.2, 9.6, t.glow2, true);
  },
  // Sobekar: the River King's snout carved from spine bone, slate hide over the skull, fangs down the jaw, an amber
  // eye on the cheek, the sail standing on the crown between its spines and a thumb claw hooked off the back.
  sobekhammer(form, oval, t) {
    // The sail first, so the skull laps over its root: orange membrane, a blue bar, a red rim, five bone spines.
    form([[-13,6],[-12,17],[-7,22],[-1,23],[5,19],[9,6]], 2, t.membrane, t.membraneHi);
    form([[-12,13],[-8,16],[-1,17],[5,14],[5,16],[-1,19],[-8,18],[-12,15]], 2.4, 0x1c2a44, 0x2e4470);
    form([[-12,17],[-7,22],[-1,23],[5,19],[5,20.5],[-1,24.5],[-8,23.5],[-13,18]], 2.4, 0xb81e1a, 0xb81e1a);
    for (const [x, h, lean] of [[-12, 19, -1], [-7, 25, -0.5], [-1, 27, 0], [4, 23, 0.6], [8, 16, 1]]) form([[x - 0.8,7],[x + lean - 0.5,h],[x + lean + 0.5,h],[x + 0.8,7]], 3, t.horn, t.guardHi);
    // The skull: deep at the back, tapering to a snout with a bulb at its end.
    form([[-17,-5],[-18,2],[-15,8],[-4,9],[8,7],[15,5],[19,6],[22,3],[22,-2],[19,-5],[12,-6],[2,-7],[-8,-8]], 7, t.wrap, t.wrapHi);
    // Black bands across the hide and a row of scutes along the brow.
    for (const x of [-12, -5, 2, 9, 15]) form([[x,-6.5],[x + 2,-6.5],[x + 2,8 - Math.max(0, x) * 0.2],[x,8 - Math.max(0, x) * 0.2]], 7.4, t.wrapLo, t.wrapLo);
    form([[-16,7],[-4,8.5],[8,6.5],[8,8.5],[-4,10.5],[-16,9]], 5, t.dark, t.guard);
    // The pale lower jaw and its fangs, meshing with the ones above.
    form([[-15,-9],[-16,-5],[2,-6],[12,-5],[20,-4],[19,-7],[10,-9],[-4,-11]], 5.5, 0xb8a674, 0xd8caa0);
    for (let x = -12; x <= 18; x += 4) {
      form([[x - 1.2,-5],[x,-10],[x + 1.2,-5]], 6.6, t.edge, t.edge);
      form([[x + 0.8,-7],[x + 2,-2.5],[x + 3.2,-7]], 6.2, t.horn, t.edge);
    }
    // An amber eye on each face and the nostril.
    oval(-9, 3.5, 3.2, 3.2, 8.2, t.dark);
    oval(-9, 3.5, 2.3, 2.3, 8.9, t.glow, true);
    oval(-9, 3.5, 0.9, 2, 9.4, 0x0c0a08);
    oval(19, 3, 1.1, 1.1, 5.4, 0x0c0a08);
    // The thumb claw off the back of the skull.
    form([[-17,3],[-23,2],[-28,-3],[-30,-10],[-27,-8],[-23,-4],[-17,-3]], 3.4, t.claw, 0x6a6456);
  },
  // Varkarn's own rare drop: a burning shard of the living vein clamped between gold-banded chitin plates,
  // a tusk sweeping off each face, horn spikes over the crystal and a ruby eye on either cheek.
  varkarnhammer(form, oval, t) {
    // The crystal heart, proud of the plates so it shows from both sides.
    form([[-5,-9],[5,-9],[8,-1],[7,9],[3,17],[0,23],[-3,17],[-7,9],[-8,-1]], 8, t.glow, t.glow2, true);
    form([[-2,-6],[2,-6],[4,0],[3,8],[0,15],[-3,8],[-4,0]], 9, t.glow2, 0xfff6d8, true);
    // Two chitin jaws, one each side of the crystal, their striking faces flat and wide.
    form([[-8,-9],[-19,-10],[-23,-6],[-24,6],[-21,11],[-13,13],[-8,10],[-10,2]], 7, t.wrap, t.guard);
    form([[8,-9],[19,-10],[23,-6],[24,6],[21,11],[13,13],[8,10],[10,2]], 7, t.wrap, t.guard);
    form([[-25,-8],[-22,-10],[-22,11],[-25,9]], 8, t.dark, t.wrapHi);
    form([[25,-8],[22,-10],[22,11],[25,9]], 8, t.dark, t.wrapHi);
    // Gold banding across each jaw.
    for (const s of [-1, 1]) {
      const band = (pts) => form(pts.map(([x, z]) => [s * x, z]), 8, t.guard, t.guardHi);
      band([[9,-3],[23,-4],[23,-1],[10,0]]);
      band([[9,5],[22,6],[22,8],[9,7]]);
      band([[14,-10],[17,-10],[17,12],[14,12]]);
    }
    // The collar that grips the crystal, and the socket band.
    form([[-10,-12],[10,-12],[12,-8],[-12,-8]], 9, t.guard, t.guardHi);
    form([[-9,9],[-6,12],[6,12],[9,9],[6,8],[-6,8]], 9, t.guard, t.guardHi);
    // Tusks: one sweeps out and up off each striking face.
    form([[-23,-6],[-29,-7],[-34,-2],[-36,6],[-34,14],[-31,18],[-31,10],[-29,3],[-25,-1],[-23,0]], 3, t.horn, t.claw);
    form([[23,-6],[29,-7],[34,-2],[36,6],[34,14],[31,18],[31,10],[29,3],[25,-1],[23,0]], 3, t.horn, t.claw);
    // Horn spikes along the crown of each jaw.
    for (const [x, h] of [[-19, 7], [-13, 9], [13, 9], [19, 7]]) form([[x-2,11],[x,11+h],[x+2,11]], 3, t.horn, t.claw);
    // Ruby compound eyes.
    for (const x of [-18.5, 18.5]) {
      oval(x, 2, 3.4, 3.4, 8.4, t.guardHi);
      oval(x, 2, 2.4, 2.4, 9.2, 0x8a1020, true);
      oval(x, 2.6, 1, 1, 9.8, 0xff3048, true);
    }
  },
  // Rex: deep snout, separated upper and lower jaws, and ivory teeth.
  rexhammer(form, oval) {
    form([[-22,0],[-21,7],[-15,10],[-6,11],[0,15],[8,12],[11,6],[7,-3],[1,-5],[-1,-2],[-7,1],[-10,-4],[-12,1],[-16,1],[-18,-4],[-19,0]], 6, 0xc4a67b, 0xf2d8a8);
    form([[4,-2],[0,-8],[-13,-9],[-17,-6],[-15,-11],[-7,-14],[2,-12],[8,-5]], 4, 0xb29874, 0xe9cf9b);
    oval(2, 7, 3, 3, 7, 0x392c23);
  },
  // Holy Knight: an open reliquary arch with a luminous cross inside.
  holyhammer(form, oval) {
    form([[-14,-6],[-14,7],[-10,13],[0,20],[10,13],[14,7],[14,-6],[8,-8],[8,4],[5,10],[0,14],[-5,10],[-8,4],[-8,-8]], 5, 0xf4ead2, 0xe3b855);
    form([[-14,-7],[-7,-10],[7,-10],[14,-7],[12,-3],[-12,-3]], 6, 0xc89a41, 0xffdf8e);
    form([[-2,-7],[2,-7],[2,2],[6,2],[6,5],[2,5],[2,10],[-2,10],[-2,5],[-6,5],[-6,2],[-2,2]], 3, 0x71ceff, 0xdaf8ff, true);
  },
  // Tiger: a striped paw with three claws projecting below the striking pad.
  tigerhammer(form, oval) {
    oval(-5, 2, 13, 9, 7, 0xc27536);
    for (const [x, length] of [[-15,12],[-8,15],[-1,10]]) {
      form([[x-2,3],[x+3,3],[x+3,-5],[x-1,-length],[x-1,-6],[x-3,-2]], 4, 0xf0d2a1, 0xffe9bf);
      form([[x-1,4],[x,9],[x+3,9],[x+2,5]], 7, 0x35241c);
    }
    oval(7, 3, 5, 6, 5, 0x97542c);
  },
  // Raptor: an angled heel and a long recurved sickle talon.
  raptorhammer(form, oval) {
    form([[-14,5],[-9,11],[-3,10],[6,4],[8,-2],[2,-6],[-4,-3],[-9,0]], 6, 0x6f8050, 0xb8c47e);
    form([[3,4],[10,5],[16,1],[20,-6],[19,-14],[12,-21],[15,-13],[14,-7],[9,-4],[3,-5]], 4, 0xc4b38a, 0xf5deb0);
    oval(-5, 5, 2.5, 2.5, 7, 0xe8b35a);
  },
  // Pirate: a brass ship's bell on its side, including its projecting clapper.
  piratehammer(form, oval) {
    form([[-19,-11],[-15,-9],[-11,-5],[-3,-4],[2,-2],[3,3],[-2,6],[-10,6],[-15,9],[-19,12]], 7, 0xbd9040, 0xffdc7d);
    form([[-20,-11],[-17,-12],[-17,12],[-20,11]], 8, 0xebbf61, 0xffe699);
    oval(-22, 0, 4, 3, 3, 0x765123);
    form([[0,-4],[9,-4],[14,-1],[14,3],[10,5],[0,4]], 4, 0x495059, 0xb9aa83);
  },
  // Cursed Pirate: a skull with dark sockets and a ragged hanging jaw.
  cursedhammer(form, oval) {
    oval(0, 4, 13, 14, 8, 0xcfbf9a);
    form([[-10,1],[10,1],[8,-10],[5,-12],[4,-8],[1,-14],[-2,-9],[-5,-13],[-8,-10]], 6, 0xac9a76, 0xdcca9e);
    for (const x of [-5,5]) {
      oval(x, 4, 4, 4, 8.5, 0x343733);
      oval(x, 4, 1.7, 2, 9, 0x84f7a4, true);
    }
    oval(0, -1, 2, 2.5, 8.5, 0x413c34);
  },
  // Sandworm: nested chitin segments tapering into a long sand spine.
  sandwormhammer(form, oval) {
    for (const [x, r] of [[11,5],[6,7],[0,9],[-7,11],[-14,12]]) {
      form([[x-4,-r+2],[x,-r],[x+5,-r+4],[x+6,1],[x+2,r],[x-3,r-2],[x,1]], Math.ceil(r/2), 0xb38a4f, 0xe3bf84);
    }
    form([[10,-2],[15,3],[26,4],[17,-2],[12,-5]], 3, 0xe4c992, 0xffe2a4);
  },
  // Scorpion: a broad pincer with a real fork and a recurved stinger.
  scorpionhammer(form, oval) {
    form([[-7,-5],[-15,-7],[-21,-2],[-24,6],[-21,12],[-19,5],[-15,2],[-12,3],[-11,9],[-13,14],[-7,10],[-5,4],[2,3],[3,-3]], 6, 0xae782e, 0xe5b462);
    form([[0,-3],[7,-6],[14,-4],[19,3],[19,10],[14,16],[9,15],[13,12],[14,7],[11,3],[6,1],[0,2]], 4, 0x684528, 0xcf9947);
    oval(0, 0, 3, 3, 7, 0xd5ad54);
  },
  // Orc: a broken anvil lashed sideways with mismatched rivets.
  orcwarhammer(form, oval) {
    form([[-19,1],[-21,9],[-13,9],[-11,6],[-8,9],[14,9],[17,6],[10,1],[3,-1],[2,-4],[8,-6],[8,-10],[-11,-10],[-12,-6],[-6,-3],[-7,0]], 7, 0x626364, 0xb2ac97);
    form([[-5,-7],[-2,-8],[3,8],[0,9]], 8, 0x905731, 0xbc8959);
    for (const x of [-13,7]) oval(x, 5, 2, 2, 8, 0xd1b188);
  },
  // Demon Knight: a split horned crown rising around a suspended ember.
  demonhammer(form, oval) {
    form([[-15,-4],[-20,3],[-21,14],[-15,9],[-11,1],[-6,-1],[-8,8],[-6,17],[-2,9],[0,1],[5,0],[11,4],[16,17],[18,10],[17,1],[11,-7],[0,-12]], 6, 0x392a36, 0xab5541);
    oval(2, 2, 5, 6, 7, 0xff5632, true);
    form([[-6,-5],[-1,-7],[4,-4],[7,-5],[5,-8],[-1,-10]], 7, 0xda472b, 0xff9945, true);
  },
  // Keep Warden: opposed day and night weights hung on a raised balance beam.
  wardenhammer(form, oval) {
    form([[-18,8],[-2,12],[0,15],[3,12],[18,8],[17,5],[3,8],[2,-7],[-2,-7],[-3,8],[-17,5]], 4, 0xb99855, 0xf6d891);
    form([[-18,7],[-14,7],[-12,-1],[-8,-4],[-9,-7],[-20,-7],[-22,-4],[-18,0]], 5, 0x333746, 0xbd6350);
    form([[14,7],[18,7],[18,0],[22,-4],[20,-7],[9,-7],[8,-4],[12,-1]], 5, 0xdce3e1, 0x9ad8ff);
    oval(0, 10, 2, 2, 5, 0x95d9ff, true);
  },
};

export function monsterHandHammers(kit) {
  const { budge, dark, frost, volcanum, iron, orc, tide, vark, morrow, bell, velth, skyr } = kit.THEMES;
  const { quag, grim, sobek } = kit.THEMES;
  const grips = {
    budgemaul: budge, darkhammer: dark, yetihammer: frost, volchammer: volcanum, grandhammer: tide, varkhammer: vark, morrowhammer: morrow, bellhammer: bell, velthhammer: velth, skyrhammer: skyr, grimhammer: grim, sobekhammer: sobek, varkarnhammer: vark,
    quaghammer: quag,
    rexhammer: orc, holyhammer: iron, tigerhammer: budge, raptorhammer: orc,
    piratehammer: iron, cursedhammer: orc, sandwormhammer: orc,
    scorpionhammer: orc, orcwarhammer: orc, demonhammer: volcanum, wardenhammer: iron,
  };
  return Object.fromEntries(Object.entries(heads).map(([id, sculpt]) => [
    id, () => drawHammer(kit, grips[id], sculpt),
  ]));
}


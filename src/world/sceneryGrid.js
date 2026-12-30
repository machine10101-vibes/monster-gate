// The parked array remains the ordered source for map photos, shaders and equal-distance ties.
// Index only the centers. Oversized footprints are always considered, including across cells.
const CELL = 64;
const cell = (v) => Math.floor(v / CELL);
const key = (x, z) => x + ',' + z;

export class SceneryGrid {
  constructor(rows) {
    this.rows = rows;
    this.cells = new Map();
    this.order = new Map();
    this.bounds = new Map();
    this.large = new Set();
    this.serial = 0;
    for (const row of rows) this.add(row);
  }

  bucket(row) {
    const s = this.bounds.get(row);
    if (!s || s.r > CELL) return this.large;
    const k = key(cell(s.x), cell(s.z));
    if (!this.cells.has(k)) this.cells.set(k, new Set());
    return this.cells.get(k);
  }

  add(row) {
    this.bounds.set(row, row.sphere);
    this.bucket(row).add(row);
    this.order.set(row, this.serial++);
    if (this.region && this.inside(row)) {
      this.region.candidates.add(row);
      this.region.doneX = null;
    }
  }

  remove(row) {
    this.bucket(row).delete(row);
    this.order.delete(row);
    this.bounds.delete(row);
    this.region?.candidates.delete(row);
  }

  inside(row) {
    const s = this.bounds.get(row);
    const { x, z, reach } = this.region;
    return !s || (s.x - x) ** 2 + (s.z - z) ** 2 <= (reach + s.r) ** 2;
  }

  nearby(x, z, radius) {
    let region = this.region;
    if (region && Math.hypot(x - region.x, z - region.z) + radius <= region.reach) return region;
    const reach = radius + 32;
    const candidates = new Set();
    region = this.region = { x, z, reach, candidates };
    const collect = (rows) => {
      if (rows) for (const row of rows) if (this.inside(row)) candidates.add(row);
    };
    collect(this.large);
    const r = reach + CELL;
    for (let i = cell(x - r); i <= cell(x + r); i++) {
      for (let j = cell(z - r); j <= cell(z + r); j++) collect(this.cells.get(key(i, j)));
    }
    return region;
  }
}

// A whole 48-unit section shares one detail visibility decision.
export class DetailGrid {
  constructor(size) {
    this.size = size;
    this.cells = new Map();
    this.visible = new Set();
  }

  add(mesh, { x, z }) {
    const k = key(Math.floor(x / this.size), Math.floor(z / this.size));
    if (!this.cells.has(k)) this.cells.set(k, { x, z, meshes: [] });
    const section = this.cells.get(k);
    section.meshes.push(mesh);
    mesh.visible = this.visible.has(section);
  }

  follow(x, z, reach) {
    const next = new Set();
    const at = (p) => Math.floor(p / this.size);
    for (let i = at(x - reach); i <= at(x + reach); i++) {
      for (let j = at(z - reach); j <= at(z + reach); j++) {
        const section = this.cells.get(key(i, j));
        if (!section || (section.x - x) ** 2 + (section.z - z) ** 2 >= reach * reach) continue;
        next.add(section);
        if (!this.visible.has(section)) for (const mesh of section.meshes) mesh.visible = true;
      }
    }
    for (const section of this.visible) {
      if (!next.has(section)) for (const mesh of section.meshes) mesh.visible = false;
    }
    this.visible = next;
  }
}

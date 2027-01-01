import { paintTileMap } from '../world/tiles.js';
import { CONTINENTS, DEFAULT_CONTINENT, continentById, landTiles } from '../world/continents.js';
import { captureTileView } from '../world/tileview.js';
import { farPicture } from '../world/farMap.js';
import { GID_BIOMES, GID_TILE } from '../data/gidra.js';

const thumbs = new Map();
const CELL = 72;

function thumb(tile, game) {
  let c = thumbs.get(tile.id);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = CELL;
  c.height = CELL;
  const ctx = c.getContext('2d');
  if (!tile.built) {
    // Unbuilt Noreldin tiles resolve to sea in tiles.js, so keep the creator map continuous.
    paintTileMap(c, tile);
    thumbs.set(tile.id, c);
    return c;
  }
  paintTileMap(c, tile);
  const land = tile.built ? game.world.tileCanvas?.[tile.id] : null;
  if (land) {
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.84;
    ctx.drawImage(land, 0, 0, CELL, CELL);
    ctx.globalAlpha = 1;
  }
  thumbs.set(tile.id, c);
  return c;
}

/** Soften biome seams so the 10×10 map is not a grid of hard rectangles. */
function blendThumbs(cont) {
  const { cols, rows, tiles } = cont;
  const w = cols * CELL;
  const h = rows * CELL;
  const atlas = document.createElement('canvas');
  atlas.width = w;
  atlas.height = h;
  const actx = atlas.getContext('2d');
  for (const tile of tiles) {
    const c = thumbs.get(tile.id);
    if (c) actx.drawImage(c, tile.tx * CELL, tile.tz * CELL);
  }
  const src = actx.getImageData(0, 0, w, h);
  const out = actx.createImageData(w, h);
  out.data.set(src.data);
  const band = 16;
  const mix = (x, y, nx, ny, t) => {
    if (nx < 0 || ny < 0 || nx >= w || ny >= h || t <= 0) return;
    const i = (y * w + x) * 4;
    const j = (ny * w + nx) * 4;
    const k = Math.max(0, Math.min(1, t));
    out.data[i] += (src.data[j] - out.data[i]) * k;
    out.data[i + 1] += (src.data[j + 1] - out.data[i + 1]) * k;
    out.data[i + 2] += (src.data[j + 2] - out.data[i + 2]) * k;
  };
  for (let tz = 0; tz < rows; tz++) {
    for (let tx = 0; tx < cols; tx++) {
      for (let ly = 0; ly < CELL; ly++) {
        for (let lx = 0; lx < CELL; lx++) {
          const x = tx * CELL + lx;
          const y = tz * CELL + ly;
          const warp = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1 + 1) % 1;
          const n = (warp - 0.5) * 8;
          const fall = (v) => {
            const t = 1 - (v + n) / band;
            return t <= 0 ? 0 : t * t * (3 - 2 * t) * 0.62;
          };
          if (lx < band && tx > 0) mix(x, y, x - (band - lx), y, fall(lx));
          if (lx >= CELL - band && tx < cols - 1) mix(x, y, x + (lx - (CELL - band) + 1), y, fall(CELL - 1 - lx));
          if (ly < band && tz > 0) mix(x, y, x, y - (band - ly), fall(ly));
          if (ly >= CELL - band && tz < rows - 1) mix(x, y, x, y + (ly - (CELL - band) + 1), fall(CELL - 1 - ly));
        }
      }
    }
  }
  actx.putImageData(out, 0, 0);
  for (const tile of tiles) {
    const c = thumbs.get(tile.id);
    if (!c) continue;
    c.getContext('2d').drawImage(atlas, tile.tx * CELL, tile.tz * CELL, CELL, CELL, 0, 0, CELL, CELL);
  }
}

const blended = new Set();

/** Gidra's own picture (one pixel a unit), once it is in: its lands are shown from it rather than from their biome's colour. */
let gidraPicture = null;

/** One land of Gidra from above, filling `canvas`. */
function drawGidraTile(canvas, tile) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = GID_BIOMES.S.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(gidraPicture, tile.tx * GID_TILE, tile.tz * GID_TILE, GID_TILE, GID_TILE, 0, 0, canvas.width, canvas.height);
}

function ensureThumbs(game, cont) {
  if (blended.has(cont.id)) return;
  for (const tile of cont.tiles) thumb(tile, game);
  blendThumbs(cont);
  blended.add(cont.id);
}

/** Draw Gidra's lands from its picture, then call `done`. A picture that cannot be fetched leaves the plain colours. */
function pictureGidra(cont, done) {
  farPicture('gidra').then((pic) => {
    gidraPicture = pic;
    for (const tile of cont.tiles) drawGidraTile(thumbs.get(tile.id), tile);
    done();
  }).catch(() => {});
}

export function resetWorldMapThumbs() {
  gidraPicture = null;
  thumbs.clear();
  blended.clear();
}

/**
 * The World Creator: every continent's tile map. The tabs switch between continents, and selecting a tile shows
 * that plot from above. Noreldin is the built land; Casindora is an outline with its basic environments; Gidra is wild land,
 * shown from its own picture.
 */
export function mountWorldMap(body, game) {
  let cont = continentById(DEFAULT_CONTINENT);
  const picked = {};
  const firstOf = (c) => (c.id === DEFAULT_CONTINENT ? (game.world.activeTile || c.tiles.find((t) => t.built)) : landTiles(c)[0] || c.tiles[0]);
  const selOf = () => picked[cont.id] || firstOf(cont);
  let sel = selOf();
  let token = 0;
  let alive = true;

  const paint = () => {
    if (!alive) return;
    body.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'wm';

    const left = document.createElement('div');
    left.className = 'wm-left';
    const tabs = document.createElement('div');
    tabs.className = 'wm-tabs';
    tabs.setAttribute('role', 'tablist');
    for (const c of CONTINENTS) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'wm-tab' + (c.id === cont.id ? ' on' : '');
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', c.id === cont.id ? 'true' : 'false');
      t.dataset.continent = c.id;
      t.innerHTML = `<b>${c.name}</b><small>${c.tiles.length} tiles</small>`;
      t.onclick = () => {
        if (c.id === cont.id) return;
        picked[cont.id] = sel;
        cont = c;
        sel = selOf();
        game.audio.select();
        paint();
      };
      tabs.appendChild(t);
    }
    left.appendChild(tabs);
    const note = document.createElement('p');
    note.className = 'wm-note';
    note.textContent = `${cont.name}: ${cont.cols} by ${cont.rows}, ${cont.tiles.length} lands. North is up. ${cont.blurb}`;
    left.appendChild(note);
    const grid = document.createElement('div');
    grid.className = 'wm-grid' + (cont.cols > 12 ? ' dense' : '');
    grid.style.gridTemplateColumns = `repeat(${cont.cols}, minmax(0, 1fr))`;
    ensureThumbs(game, cont);
    if (cont.id === 'gidra' && !gidraPicture) pictureGidra(cont, paint);
    for (const tile of cont.tiles) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wm-cell' + (tile.built ? ' built' : '') + (tile.painted && tile.biome === 'sea' ? ' sea' : '') + (tile.id === sel.id ? ' sel' : '');
      b.title = `${tile.name} — ${tile.biomeName}. Tile ${tile.n}`;
      const cv = document.createElement('canvas');
      cv.width = CELL;
      cv.height = CELL;
      const tctx = cv.getContext('2d');
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(thumbs.get(tile.id), 0, 0);
      b.appendChild(cv);
      const num = document.createElement('span');
      num.className = 'wm-num';
      num.textContent = String(tile.n);
      b.appendChild(num);
      const name = document.createElement('b');
      name.className = 'wm-name';
      name.textContent = tile.name;
      b.appendChild(name);
      b.onclick = () => {
        sel = tile;
        picked[cont.id] = tile;
        game.audio.select();
        paint();
      };
      grid.appendChild(b);
    }
    left.appendChild(grid);
    root.appendChild(left);

    const right = document.createElement('div');
    right.className = 'wm-detail';
    const head = document.createElement('div');
    head.className = 'wm-head';
    head.innerHTML = `<b>${sel.name}</b><span>${cont.name} · tile ${sel.n} of ${cont.tiles.length}</span>`;
    right.appendChild(head);
    const meta = document.createElement('p');
    meta.className = 'wm-meta';
    meta.textContent = `Column ${sel.tx + 1}, row ${sel.tz + 1} · ${sel.biomeName} · ${sel.built ? 'Built' : cont.id === 'gidra' ? 'Wild' : sel.painted ? 'Outline only' : 'Planned'}`;
    right.appendChild(meta);
    const blurb = document.createElement('p');
    blurb.className = 'wm-blurb';
    blurb.textContent = sel.blurb;
    right.appendChild(blurb);
    const shot = document.createElement('canvas');
    shot.className = 'wm-shot';
    shot.width = 384;
    shot.height = 384;
    const sctx = shot.getContext('2d');
    const land = sel.built && game.world.tileCanvas?.[sel.id];
    if (land) {
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(land, 0, 0, 384, 384);
    } else if (cont.id === 'gidra' && gidraPicture) drawGidraTile(shot, sel);
    else if (sel.built || sel.painted || sel.biome === 'sea') paintTileMap(shot, sel);
    else {
      sctx.fillStyle = '#6d5a44';
      sctx.fillRect(0, 0, 384, 384);
    }
    right.appendChild(shot);
    const cap = document.createElement('p');
    cap.className = 'wm-cap';
    cap.textContent = 'From above · north is up';
    right.appendChild(cap);
    root.appendChild(right);
    body.appendChild(root);

    if (sel.built) {
      const mine = ++token;
      requestAnimationFrame(() => {
        if (!alive || mine !== token) return;
        try {
          captureTileView(game, sel, shot);
        } catch (err) {
          console.warn('overhead view failed', err);
        }
      });
    }
  };

  paint();
  return () => {
    alive = false;
  };
}

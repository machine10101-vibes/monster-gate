// what every picture on screen looks like right now: how much is painted on each
const ink = (cv) => { try { const c = cv.getContext('2d'); const w = cv.width, h = cv.height; if (!w || !h) return 0; const d = c.getImageData(0, 0, Math.min(w, 512), Math.min(h, 512)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8 && (d[i - 1] + d[i - 2] + d[i - 3]) > 24) n++; return n; } catch (e) { return 'err ' + e.message; } };
const slots = g.hud.slots.map(({ b }) => { const cv = b.querySelector('canvas'); return cv ? ink(cv) : 'none'; });
const gl = g.renderer.getContext();
const px = new Uint8Array(4 * 16);
let lit = 0;
try { g.renderer.render(g.scene, g.camera); gl.readPixels(gl.drawingBufferWidth / 2 - 2, gl.drawingBufferHeight / 2 - 2, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < 64; i += 4) lit += px[i] + px[i + 1] + px[i + 2]; } catch (e) { lit = 'err ' + e.message; }
const q = (sel) => [...document.querySelectorAll(sel)].map((cv) => ink(cv)).join(',');
const texInk = [];
g.scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'alphaMap']) { const t = m && m[k]; if (t && t.image && t.image.getContext && !texInk.some((e) => e.t === t)) texInk.push({ t, s: t.image.width + 'x' + t.image.height + ':' + ink(t.image) }); } });
const mm = g.world.minimapCanvas;
const mmInk = (() => { try { const o = g.world.minimapOrigin, s = g.world.minimapScale; const d = mm.getContext('2d').getImageData((g.player.pos.x - o.x) * s - 32, (g.player.pos.z - o.z) * s - 32, 64, 64).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) n++; return n; } catch (e) { return 'err ' + e.message; } })();
return { lost: gl.isContextLost(), centre: lit, slots: slots.join(','), portraits: q('[data-portrait] canvas'), skills: q('#cast-buttons canvas, canvas.skico'), minimapHud: q('#minimap'), minimapSrcAtHunter: mmInk, tiles: Object.keys(g.world.tileCanvas || {}).length + ':' + Object.values(g.world.tileCanvas || {}).filter((c) => ink(c) > 0).length, worldTextures: texInk.map((e) => e.s).join(' '), repaint: g.lastRepaint || null, losses: g.graphicsLosses || 0 };

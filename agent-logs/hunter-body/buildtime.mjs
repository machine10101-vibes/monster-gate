// node buildtime.mjs <checkout>: how long a hunter takes to build, and how many triangles it has.
const root = process.argv[2];
const { buildHumanoid } = await import(`${root}/src/entities/humanoid.js`);
const sets = { bare: {}, steel: { helm: 'steel', chest: 'steel', arms: 'steel', legs: 'steel', boots: 'steel' }, cloth: { helm: 'budgecloth', chest: 'budgecloth', arms: 'budgecloth', legs: 'budgecloth', boots: 'budgecloth' } };
const out = {};
for (const [name, armor] of Object.entries(sets)) {
  const ms = [];
  let tris = 0;
  for (let k = 0; k < 7; k++) {
    const t0 = performance.now();
    const m = buildHumanoid({ hd: true, style: 'real', kit: 'warrior', armor, skin: 0xd8a070, hair: 0x3a281c });
    ms.push(performance.now() - t0);
    tris = 0;
    m.root.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  }
  ms.sort((a, b) => a - b);
  out[name] = { ms: Math.round(ms[3]), tris: Math.round(tris) };
}
console.log(JSON.stringify(out));

import { Ground, buildTerrain, buildWater, tex2 } from './terrain.js';
import { prepRoads, buildRoads } from './roads.js'; import { buildCity } from './city.js'; import { buildVeg, buildGrass } from './veg.js'; import { buildProps } from './props.js';
export async function loadWorld(G, step = () => {}) {
  const buf = u => fetch(u).then(async r => { if (!r.ok) throw Error(u + ' ' + r.status); const b = await r.arrayBuffer(), h = new Uint8Array(b); return h[0] === 31 && h[1] === 139 && h[2] === 8 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; });
  step('Loading the island', .05); const [w, hb, mb, tb] = await Promise.all([fetch('world/world.json').then(r => r.json()), buf('world/height.bin'), buf('world/mask.bin'), buf('world/trees.bin')]);
  const ord = (o, f) => { const n = G.scene.children.length; const done = r => { for (const c of G.scene.children.slice(n)) c.traverse(q => { if (q.isMesh && q.renderOrder === 0 && !q.material.transparent) q.renderOrder = o; q.updateMatrixWorld?.(); }); return r; }; const r = f(); return r?.then ? r.then(done) : done(r); };
  const ground = G.ground = new Ground(hb, w); prepRoads(w);
  step('Painting the skies', .15); await Promise.all(['day', 'sunset', 'night', 'overcast'].map(k => G.loadSky(k)));
  step('Shaping mountains and coast', .28); const terrain = await ord(-2, () => buildTerrain(G, ground, mb, w.M)), water = buildWater(G, ground);
  step('Laying roads', .4); const [c, n] = await Promise.all([tex2('tex/asphalt_02_c.webp', true, 16), tex2('tex/asphalt_02_n.webp', false, 8)]), asphalt = { c, n }; const roads = ord(-3, () => buildRoads(G, w, asphalt));
  step('Building the city', .48); const city = await ord(-5, () => buildCity(G, w, asphalt)); const props = ord(-6, () => buildProps(G, w, ground));
  step('Planting forests', .6); const veg = await ord(-4, () => buildVeg(G, ground, new Float32Array(tb))); const grass = ord(-1, () => buildGrass(G));
  return { w, ground, terrain, water, roads, city, props, veg, grass, update(cam, all) { terrain.update(cam); veg.update(cam.position, cam, all); } };
}

// Converts raw vehicle GLBs into: hero (full detail, few draw calls) + lod (vertex-attribute only, for traffic)
import { Document, NodeIO, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, weld, reorder, quantize, prune, textureCompress } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const CFG = {
  ferrari: { f: 'raw/web-cars/ferrari.glb', rot: Math.PI }, concept: { f: 'raw/web-cars/concept.glb' }, titan: { f: 'raw/web-cars/cc_rally.glb' },
  supercar: { f: 'raw/cars/mid-engine-supercar.glb' }, v12: { f: 'raw/cars/v12-grand-tourer.glb' }, electric: { f: 'raw/cars/electric-luxury-fastback.glb' }, saloon: { f: 'raw/cars/flagship-luxury-saloon.glb' },
  suv: { f: 'raw/cars/luxury-suv.glb' }, pickup: { f: 'raw/cars/desert-performance-pickup.glb' }, rally: { f: 'raw/cars/rally-car.glb' }, trophy: { f: 'raw/cars/trophy-truck.glb' }, police: { f: 'raw/cars/police-pursuit-saloon.glb' },
  taxi: { f: 'raw/cars/city-taxi.glb' }, van: { f: 'raw/cars/vip-luxury-van.glb' }, ambulance: { f: 'raw/cars/ambulance-van.glb' }, truck: { f: 'raw/cars/box-delivery-truck.glb' }, bus: { f: 'raw/cars/school-bus.glb' } };
const OV = { // ferrari ships flat materials: give them their real surface
  Body_Color: { m: .0, r: .22, cc: 1, c: [.55, .005, .008] }, Glass_Gray: { glass: 1, c: [.01, .012, .014, .5] }, Projector_Glass: { glass: 1, c: [.8, .85, .9, .2] }, Taillight_Glass: { k: 3, c: [.35, 0, 0], r: .08 }, metal_chrome: { m: 1, r: .1, c: [.75, .76, .78] }, metal_gray: { m: 1, r: .3 }, Tires: { m: 0, r: .92, c: [.012, .012, .013] }, plastic_gray: { m: 0, r: .55, c: [.02, .02, .022] }, Leather: { m: 0, r: .6, c: [.015, .015, .017] }, Interior_dark: { m: 0, r: .75, c: [.012, .012, .012] }, Interior_light: { m: 0, r: .7, c: [.08, .075, .07] }, Leather_red: { m: 0, r: .55, c: [.2, .01, .012] }, Carbon_Fiber: { m: .3, r: .28, c: [.02, .02, .022] }, Carpet: { m: 0, r: 1, c: [.02, .02, .02] } };
const only = process.argv.slice(2);
const wheelOf = p => { for (const n of p) { let m; if (/steering/i.test(n)) return null; if (/spring|arm_|link|damper|suspens/i.test(n)) return null; if ((m = /wheel.*?_(FL|FR|RL|RR)\b|wheel.*?_(FL|FR|RL|RR)_|Hub_(FL|FR|RL|RR)|Steer_(FL|FR|RL|RR)/i.exec(n))) return (m[1]||m[2]||m[3]||m[4]).toLowerCase(); if ((m = /Wheel_(Front|Rear|1|2)_(L|R)/i.exec(n))) return (/front|1/i.test(m[1]) ? 'f' : 'r') + m[2].toLowerCase(); if ((m = /wheel(front|rear)?.*?(left|right|l|r)\b/i.exec(n)) && m[1]) return (m[1][0] + m[2][0]).toLowerCase(); } return null; };
const mean = new Map();
async function avg(t) { if (!mean.has(t)) { const s = await sharp(Buffer.from(t.getImage())).removeAlpha().stats(); mean.set(t, s.channels.slice(0, 3).map(c => Math.pow(c.mean / 255, 2.2))); } return mean.get(t); }
function classify(mat) {
  const n = mat?.getName() || '', o = OV[n] || {}, bc = o.c || mat.getBaseColorFactor(), e = mat.getEmissiveFactor(), tr = mat.getExtension('KHR_materials_transmission');
  const glass = o.glass || tr || mat.getAlphaMode() === 'BLEND' || /^Glass/.test(n); const cc = o.cc || mat.getExtension('KHR_materials_clearcoat');
  let k = o.k || 0; const paint = /^Paint|^Body_Color/.test(n);
  if (!glass && !paint) { if (/Beacon|Siren|Strobe|Light_Blue|Bar_(Red|Blue)|Police/i.test(n) || (/blue/i.test(n) && e[2] > .3)) k = 5; else if (/amber|Signal|Turn/i.test(n)) k = 4; else if (/red|tail|brake(light)?$/i.test(n) && e[0] > .2 && e[1] < .3 && n !== 'Brake') k = 3; else if (/^LED$|Headlight|Light_White|Lamp_White|^lights$|Halo|Bulb/i.test(n)) k = 2; }
  if (n === 'Lens_Red') return { n, glass: false, k: 3, c: [.3, 0, .005, 1], m: 0, r: .1, paint: false };
  return { n, glass: !!glass, k, paint, cc: !!cc, c: bc, m: o.m ?? mat.getMetallicFactor(), r: o.r ?? mat.getRoughnessFactor() };
}
const v3 = (m, x, y, z, w) => [m[0]*x+m[4]*y+m[8]*z+m[12]*w, m[1]*x+m[5]*y+m[9]*z+m[13]*w, m[2]*x+m[6]*y+m[10]*z+m[14]*w];
for (const [name, cfg] of Object.entries(CFG)) {
  if (only.length && !only.includes(name)) continue;
  const src = await io.read(cfg.f), root = src.getRoot(), scenes = root.listScenes(); mean.clear();
  const c = Math.cos(cfg.rot || 0), s = Math.sin(cfg.rot || 0);
  const collect = async (scene, forLod) => { // → list of {part, cls, mat, pos,nor,uv,idx}
    const out = [];
    const walk = async (n, path) => { const nm = n.getName(); if (/glow|gravel|dust|collision|puff|stretcher|_COL|Plane\.shadow/i.test(nm)) return; const p = [...path, nm], me = n.getMesh();
      if (me) for (const pr of me.listPrimitives()) { const mat = pr.getMaterial(); if (!mat) continue; if (/collision|glow/i.test(mat.getName())) continue; const cls = classify(mat); const P = pr.getAttribute('POSITION'), Nn = pr.getAttribute('NORMAL'), U = pr.getAttribute('TEXCOORD_0'), I = pr.getIndices(), W = n.getWorldMatrix(), cnt = P.getCount();
        const pos = new Float32Array(cnt*3), nor = new Float32Array(cnt*3), uv = new Float32Array(cnt*2), a = [];
        const det = W[0]*(W[5]*W[10]-W[6]*W[9])-W[4]*(W[1]*W[10]-W[2]*W[9])+W[8]*(W[1]*W[6]-W[2]*W[5]);
        const sx = Math.hypot(W[0],W[1],W[2])**2||1, sy = Math.hypot(W[4],W[5],W[6])**2||1, sz = Math.hypot(W[8],W[9],W[10])**2||1;
        for (let i = 0; i < cnt; i++) { P.getElement(i, a); let q = v3(W, a[0], a[1], a[2], 1); pos.set([q[0]*c+q[2]*s, q[1], -q[0]*s+q[2]*c], i*3); if (Nn) { Nn.getElement(i, a); q = v3(W, a[0]/sx, a[1]/sy, a[2]/sz, 0); const l = Math.hypot(...q)||1; nor.set([(q[0]*c+q[2]*s)/l, q[1]/l, (-q[0]*s+q[2]*c)/l], i*3); } if (U) { U.getElement(i, a); uv.set([a[0], a[1]], i*2); } }
        const idx = new Uint32Array(I ? I.getCount() : cnt); for (let i = 0; i < idx.length; i++) idx[i] = I ? I.getScalar(i) : i; if (det < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i+2]; idx[i+2] = t; }
        const tex = mat.getBaseColorTexture(); let col = cls.c.slice(0, 3); if (tex && !cls.glass) { const m = await avg(tex); const f = mat.getBaseColorFactor(); col = m.map((v, i) => v * f[i]); }
        let part = wheelOf(p) || (/steering_?wheel/i.test(p.join('/')) && !/base|cylinder$/i.test(nm) ? 'steer' : /^Door_(L|FL)$/.test(nm) ? 'door' : 'body');
        out.push({ part, cls, mat, tex: !!(tex || mat.getNormalTexture()) && !!U, pos, nor, uv, idx, col, node: nm }); }
      for (const ch of n.listChildren()) await walk(ch, p); };
    for (const n of scene.listChildren()) await walk(n, []); return out; };
  const L0 = await collect(scenes[0]);
  // wheel centres from geometry bbox
  const box = f => { const b = [1e9,1e9,1e9,-1e9,-1e9,-1e9]; for (const g of L0) if (f(g)) for (let i = 0; i < g.pos.length; i += 3) for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], g.pos[i+q]); b[q+3] = Math.max(b[q+3], g.pos[i+q]); } return b; };
  let W = {}; for (const k of ['fl','fr','rl','rr']) { const b = box(g => g.part === k); W[k] = { c: [(b[0]+b[3])/2, (b[1]+b[4])/2, (b[2]+b[5])/2], r: (b[4]-b[1])/2, w: b[3]-b[0] }; }
  if (W.fl.c[0] < W.fr.c[0]) { const sw = { fl: 'fr', fr: 'fl', rl: 'rr', rr: 'rl' }; for (const g of L0) g.part = sw[g.part] || g.part; W = { fl: W.fr, fr: W.fl, rl: W.rr, rr: W.rl }; cfg.sw = sw; }
  const gy = Math.min(W.fl.c[1]-W.fl.r, W.rl.c[1]-W.rl.r), oz = (W.fl.c[2]+W.rl.c[2])/2, bb = box(() => true), stb = box(g => g.part === 'steer'), db = box(g => g.part === 'door');
  const O = [0, gy, oz]; const meta = { name, wheels: {}, box: [bb[0]-O[0], bb[1]-O[1], bb[2]-O[2], bb[3]-O[0], bb[4]-O[1], bb[5]-O[2]].map(v => +v.toFixed(3)) };
  for (const k in W) meta.wheels[k] = { p: W[k].c.map((v, i) => +(v-O[i]).toFixed(3)), r: +W[k].r.toFixed(3), w: +W[k].w.toFixed(3) };
  const piv = { body: O, fl: W.fl.c, fr: W.fr.c, rl: W.rl.c, rr: W.rr.c, steer: stb[0] < 1e8 ? [0,1,2].map(i => (stb[i]+stb[i+3])/2) : O, door: db[0] < 1e8 ? [db[3]-.06, (db[1]+db[4])/2, db[5]-.05] : O };
  meta.steer = stb[0] < 1e8 ? piv.steer.map((v, i) => +(v-O[i]).toFixed(3)) : null; meta.door = db[0] < 1e8 ? piv.door.map((v, i) => +(v-O[i]).toFixed(3)) : null;
  // main paint = biggest area
  const area = {}; for (const g of L0) if (g.cls.paint) { let A = 0; for (let i = 0; i < g.idx.length; i += 3) { const [a, b, d] = [g.idx[i]*3, g.idx[i+1]*3, g.idx[i+2]*3], p = g.pos; const ux = p[b]-p[a], uy = p[b+1]-p[a+1], uz = p[b+2]-p[a+2], vx = p[d]-p[a], vy = p[d+1]-p[a+1], vz = p[d+2]-p[a+2]; A += Math.hypot(uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx)/2; } area[g.cls.n] = (area[g.cls.n]||0) + A; }
  const main = Object.entries(area).sort((a, b) => b[1]-a[1])[0]?.[0]; meta.paint = main; meta.color = L0.find(g => g.cls.n === main)?.col.map(v => +v.toFixed(3));
  const emis = [...new Set(L0.filter(g => g.cls.k).map(g => g.cls.n + ':' + g.cls.k))];
  // ---- hero
  const merge = (list, pv, simp) => { let nv = 0, ni = 0; for (const g of list) { nv += g.pos.length/3; ni += g.idx.length; } const o = { pos: new Float32Array(nv*3), nor: new Float32Array(nv*3), uv: new Float32Array(nv*2), col: new Uint8Array(nv*4), rm: new Uint8Array(nv*4), idx: new Uint32Array(ni) }; let v = 0, i = 0;
    for (const g of list) { const m = g.pos.length/3; for (let q = 0; q < m; q++) { for (let a = 0; a < 3; a++) o.pos[(v+q)*3+a] = g.pos[q*3+a]-pv[a]; } o.nor.set(g.nor, v*3); o.uv.set(g.uv, v*2); const k = g.cls.n === main ? 1 : g.cls.k; for (let q = 0; q < m; q++) { o.col.set([...g.col.map(x => Math.round(Math.min(1, Math.max(0, x))**(1/2.2)*255)), 255], (v+q)*4); o.rm.set([Math.round(g.cls.r*255), Math.round(g.cls.m*255), k*32, g.cls.cc || g.cls.paint ? 255 : 0], (v+q)*4); } for (let q = 0; q < g.idx.length; q++) o.idx[i+q] = g.idx[q]+v; v += m; i += g.idx.length; } return o; };
  const doc = new Document(), buf = doc.createBuffer(), sc = doc.createScene(name); doc.createExtension(KHRMeshQuantization);
  const texMap = new Map(), copyTex = t => { if (!t) return null; if (!texMap.has(t)) texMap.set(t, doc.createTexture(t.getName()).setImage(t.getImage()).setMimeType(t.getMimeType())); return texMap.get(t); };
  const mats = {}; const mk = (key, f) => mats[key] || (mats[key] = f(doc.createMaterial(key)));
  const prim = (o, mat, uv, attr) => { const p = doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(o.idx).setBuffer(buf)).setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(o.pos).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(o.nor).setBuffer(buf)); if (uv) p.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(o.uv).setBuffer(buf)); if (attr) { p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setNormalized(true).setArray(o.col).setBuffer(buf)); p.setAttribute('_RM', doc.createAccessor().setType('VEC4').setNormalized(true).setArray(o.rm).setBuffer(buf)); } return p; };
  let draws = 0;
  for (const part of ['body','door','steer','fl','fr','rl','rr']) { const gs = L0.filter(g => g.part === part); if (!gs.length) continue; const groups = {};
    for (const g of gs) { const key = g.cls.glass ? 'glass_' + g.cls.n : g.cls.n === main ? 'paint' : g.tex ? 'tex_' + g.cls.n : 'attr'; (groups[key] ||= []).push(g); }
    const me = doc.createMesh(part); for (const [key, list] of Object.entries(groups)) { const g0 = list[0], sm = g0.mat; draws++;
      const mat = mk(key, m => { if (key === 'attr') return m.setRoughnessFactor(1).setMetallicFactor(1); const f = g0.cls; m.setBaseColorFactor(g0.tex ? (f.glass ? f.c : sm.getBaseColorFactor()) : [...f.c.slice(0,3), f.c[3] ?? 1]).setRoughnessFactor(f.r).setMetallicFactor(f.m).setEmissiveFactor(sm.getEmissiveFactor()).setDoubleSided(sm.getDoubleSided()); if (f.glass) { m.setAlphaMode('BLEND'); if (sm.getExtension('KHR_materials_transmission')) m.setBaseColorFactor([.012,.014,.016,.45]).setRoughnessFactor(.03); } else m.setAlphaMode(sm.getAlphaMode()).setAlphaCutoff(sm.getAlphaCutoff()); if (g0.tex) { m.setBaseColorTexture(copyTex(sm.getBaseColorTexture())).setNormalTexture(copyTex(sm.getNormalTexture())).setMetallicRoughnessTexture(copyTex(sm.getMetallicRoughnessTexture())).setEmissiveTexture(copyTex(sm.getEmissiveTexture())); if (sm.getNormalTexture()) m.setNormalScale(sm.getNormalScale()); for (const [a, b] of [[sm.getBaseColorTextureInfo(), m.getBaseColorTextureInfo()], [sm.getNormalTextureInfo(), m.getNormalTextureInfo()]]) if (a && b) b.setWrapS(a.getWrapS()).setWrapT(a.getWrapT()); } return m; });
      me.addPrimitive(prim(merge(list, piv[part]), mat, g0.tex, key === 'attr')); }
    const pv = piv[part]; sc.addChild(doc.createNode(part).setMesh(me).setTranslation(part === 'body' ? [0,0,0] : pv.map((v, i) => v-O[i]))); }
  doc.getRoot().getAsset().extras = meta; doc.setLogger(new Logger(Logger.Verbosity.ERROR)); await doc.transform(dedup(), weld(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 86, resize: [1024, 1024] }), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 14, pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/ }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'filter' in EXTMeshoptCompression.EncoderMethod ? 'filter' : 'quantize' });
  fs.mkdirSync('public/v', { recursive: true }); await io.write(`public/v/${name}.glb`, doc);
  // ---- lod
  const triOf = l => l.reduce((a, g) => a + g.idx.length/3, 0); let L = L0;
  if (scenes.length > 2) { L = await collect(scenes[1]); if (cfg.sw) for (const g of L) g.part = cfg.sw[g.part] || g.part; if (!L.some(g => g.part === 'fl')) { console.log('lod scene lacks wheels', name); L = L0; } }
  const interior = /interior|seat|carpet|headliner|belt|pedal|speaker|screen|wood|piano|leather|engine|radiator|hose|reservoir|fluid|bay|spring|damper|chassis|exhaust|cast|bolt|nuts|floormat|dash/i;
  const ld = new Document(), lb = ld.createBuffer(), ls = ld.createScene(name); const lm = { o: ld.createMaterial('opaque'), g: ld.createMaterial('glass').setAlphaMode('BLEND') }; let info = [];
  const lodPart = (nm, list, pv, target, mat) => { if (!list.length) return; const o = merge(list, pv); // weld by pos+col, simplify
    const key = new Map(), remap = new Uint32Array(o.pos.length/3); const vs = []; for (let i = 0; i < remap.length; i++) { const k = `${Math.round(o.pos[i*3]*2000)},${Math.round(o.pos[i*3+1]*2000)},${Math.round(o.pos[i*3+2]*2000)},${o.col[i*4]},${o.col[i*4+1]},${o.col[i*4+2]},${o.rm[i*4+2]},${Math.round(o.nor[i*3]*2)},${Math.round(o.nor[i*3+1]*2)},${Math.round(o.nor[i*3+2]*2)}`; let v = key.get(k); if (v === undefined) { v = vs.length; key.set(k, v); vs.push(i); } remap[i] = v; }
    const pos = new Float32Array(vs.length*3), at = new Float32Array(vs.length*6); vs.forEach((i, v) => { for (let q = 0; q < 3; q++) { pos[v*3+q] = o.pos[i*3+q]; at[v*6+q] = o.nor[i*3+q]; at[v*6+3+q] = o.col[i*4+q]/255; } }); let idx = new Uint32Array(o.idx.length), w = 0; for (let i = 0; i < o.idx.length; i += 3) { const a = remap[o.idx[i]], b = remap[o.idx[i+1]], d = remap[o.idx[i+2]]; if (a !== b && b !== d && a !== d) { idx[w++] = a; idx[w++] = b; idx[w++] = d; } } idx = idx.slice(0, w);
    if (idx.length/3 > target) { let [r] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 6, [.25,.25,.25,.5,.5,.5], null, target*3, .02, ['Prune']); if (r.length/3 > target*1.5) [r] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 6, [.1,.1,.1,.3,.3,.3], null, target*3, .06, ['Prune', 'Permissive']); idx = r; }
    const used = new Map(), oi = new Uint32Array(idx.length); const pl = []; idx.forEach((v, i) => { let u = used.get(v); if (u === undefined) { u = pl.length; used.set(v, u); pl.push(vs[v]); } oi[i] = u; }); const g = { idx: oi, pos: new Float32Array(pl.length*3), nor: new Float32Array(pl.length*3), col: new Uint8Array(pl.length*4), rm: new Uint8Array(pl.length*4) }; pl.forEach((i, v) => { g.pos.set(o.pos.subarray(i*3, i*3+3), v*3); g.nor.set(o.nor.subarray(i*3, i*3+3), v*3); g.col.set(o.col.subarray(i*4, i*4+4), v*4); g.rm.set(o.rm.subarray(i*4, i*4+4), v*4); });
    const A = (t, a, n) => ld.createAccessor().setType(t).setArray(a).setNormalized(!!n).setBuffer(lb); ls.addChild(ld.createNode(nm).setMesh(ld.createMesh(nm).addPrimitive(ld.createPrimitive().setMaterial(mat).setIndices(A('SCALAR', oi)).setAttribute('POSITION', A('VEC3', g.pos)).setAttribute('NORMAL', A('VEC3', g.nor)).setAttribute('COLOR_0', A('VEC4', g.col, 1)).setAttribute('_RM', A('VEC4', g.rm, 1))))); info.push(nm + ':' + (oi.length/3|0)); };
  const body = L.filter(g => ['body','door','steer'].includes(g.part)); lodPart('body', body.filter(g => !g.cls.glass && !(interior.test(g.cls.n) || /^interior|engine|pedal/i.test(g.node)) ), O, 16000, lm.o); lodPart('glass', body.filter(g => g.cls.glass && !/lens|projector|reservoir/i.test(g.cls.n)), O, 1400, lm.g); lodPart('wheel', L.filter(g => g.part === 'fl' && !g.cls.glass), piv.fl, 1500, lm.o);
  ld.setLogger(new Logger(Logger.Verbosity.ERROR)); await ld.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, pattern: /^(POSITION|NORMAL)$/ }), reorder({ encoder: MeshoptEncoder })); ld.createExtension(EXTMeshoptCompression).setRequired(true); await io.write(`public/v/${name}_lod.glb`, ld);
  fs.writeFileSync(`public/v/${name}.json`, JSON.stringify(meta));
  console.log(name, 'hero', (fs.statSync(`public/v/${name}.glb`).size/1e6).toFixed(1)+'MB', triOf(L0)|0, 'draws', draws, '| lod src', triOf(L)|0, info.join(' '), (fs.statSync(`public/v/${name}_lod.glb`).size/1e3|0)+'KB', '| paint', main, meta.color, '| wb', (meta.wheels.fl.p[2]-meta.wheels.rl.p[2]).toFixed(2), 'r', meta.wheels.fl.r, 'box', meta.box.join(','), '| em', emis.join(' '));
}

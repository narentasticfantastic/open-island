// The first time a material is drawn the graphics card needs 20 to 100 ms for it, which is felt as a jerk while driving.
// So while the menu is open every material is drawn once: one triangle of one of its meshes, a few per picture.
// What already stands in the scene is drawn whole: cut to one triangle, a house or its shadow would be missing for one picture.
export function warmup(g, per = 3) { const G = g.G, R = G.renderer; if (G.warm) return G.warm; const st = G.warm = { n: 0, left: -1, ms: 0 };
  const progs = [], seen = new Set(), jobs = []; let on = [];
  const collect = () => { for (const p of R.info.programs) if (!seen.has(p)) { seen.add(p); progs.push(p); } };
  const chain = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const list = () => { const have = new Set(); G.scene.traverse(o => { if (!o.isMesh && !o.isLine && !o.isPoints) return; const M = [].concat(o.material)[0]; if (!M || !o.geometry?.attributes?.position) return; const k = M.uuid+(o.isInstancedMesh ? 'i' : '')+(o.isSkinnedMesh ? 's' : '')+(o.castShadow ? 'c' : '')+(o.receiveShadow ? 'r' : ''); if (have.has(k)) return; have.add(k); jobs.push(o); }); };
  const put = o => { if (chain(o) && (o.count ?? 1) > 0) { const d = { o, fc: o.frustumCulled, whole: 1 }; o.frustumCulled = false; return d; } const e = o.geometry, d = { o, fc: o.frustumCulled, s: e.drawRange.start, c: e.drawRange.count, n: o.count, hid: [] }; for (let q = o; q && q !== G.scene; q = q.parent) if (!q.visible) { d.hid.push(q); q.visible = true; } o.frustumCulled = false; e.setDrawRange(0, 3); if (o.isInstancedMesh) o.count = 1; return d; };
  const back = d => { if (d.whole) { d.o.frustumCulled = d.fc; return; } const e = d.o.geometry; d.o.frustumCulled = d.fc; e.setDrawRange(d.s, d.c); if (d.o.isInstancedMesh) d.o.count = d.n; for (const q of d.hid) q.visible = false; };
  const render = G.render; let f = 0; collect(); list(); st.left = progs.length+jobs.length;
  G.render = function (dt) { const t = performance.now(), Q = st.rush; f++; let k = 0; // rush: Play was pressed before this was ready, a title covers the picture
    // reading a program's list of uniforms waits for the card: a few of them at a time
    while (progs.length && performance.now()-t < (Q ? 60 : 5) && (Q || k++ < 8)) { const p = progs.pop(); try { p.getUniforms(); p.getAttributes(); } catch {} st.n++; }
    if (!progs.length && jobs.length && (Q || f%2 === 0)) { const L = new Set(); while (on.length < (Q ? 24 : per) && jobs.length) { const o = jobs.pop(); st.n++; if (!o.parent || L.has(o.geometry)) continue; L.add(o.geometry); if (chain(o) && !o.frustumCulled && (o.count ?? 1) > 0) continue; on.push(put(o)); } }
    try { return render.call(this, dt); } finally { for (const d of on) back(d); on = []; st.left = progs.length+jobs.length; st.ms += performance.now()-t; if (!st.left) { collect(); if (!progs.length) { G.render = render; delete G.render; st.done = 1; } } } };
  return st; }

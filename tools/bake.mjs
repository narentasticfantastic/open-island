// Bakes the island: heights, masks, roads, buildings, trees, props → public/world/*
import fs from 'node:fs';
import sharp from 'sharp'; import { gzipSync } from 'node:zlib';
import { SIZE, N, CELL, HALF, CITY, STRIP, ROADS, sampleSpline, rng, vnoise, fbm, ridged, clamp, smooth, lerp, inCity } from '../src/shared/layout.js';
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const H = new Float32Array(N * N), id = (i, j) => j * N + i;
const rectD = (x, z, x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF;
  const n1 = (fbm(x / 420, z / 420, 4, 3) - .5) * 2, n2 = (fbm(x / 90, z / 90, 3, 9) - .5) * 2;
  const wob = n1 * 165 + n2 * 14;
  const calm = smooth(500, 200, Math.abs(x + 300)) * smooth(900, 1200, z); // straight city beach
  const w = wob * (1 - calm * .85);
  const dS = 1520 + w - z, dN = z + 1880 + w, dW = x + 1800 + w, dE = 1800 + w - x;
  let d = Math.min(dS, dN, dW, dE);
  const cx = Math.min(dW, dE), cz = Math.min(dS, dN); if (cx < 500 && cz < 500) d = Math.min(d, 500 - Math.hypot(500 - cx, 500 - cz)); // round corners
  let h;
  if (d < 0) h = Math.max(-34, d * .11 - .2 + n2 * .6); else h = d < 70 ? d * .05 : 3.5 + (d - 70) * .012;
  const inland = smooth(60, 480, d);
  h += inland * (6 + (fbm(x / 520, z / 520, 6, 21) - .34) * 74) ;
  const mx = (x - 120) / 1150, mz = (z + 1420) / 560, m = smooth(1.05, .12, Math.hypot(mx, mz)) * smooth(0, 330, d);
  if (m > 0) h += m * (90 + 420 * ridged(x / 620 + 3.1, z / 620 + 1.7, 7, 40) + 60 * n1);
  const m2 = smooth(1, .1, Math.hypot((x - 1180) / 420, (z + 60) / 420)) * smooth(0, 200, d); h += m2 * 95 * ridged(x / 380, z / 380, 6, 60);
  const m3 = smooth(1, .1, Math.hypot((x + 1050) / 440, (z + 120) / 520)) * smooth(0, 200, d); h += m3 * 80 * ridged(x / 330 + 9, z / 330, 6, 77);
  const lk = Math.hypot((x - 560) / 240, (z + 330) / 170) + n2 * .12; h = lerp(-9, h, smooth(.55, 1.35, lk));               // lake
  const iv = Math.hypot(Math.max(0, x + 1500) / 90, (z - 330 - n1 * 40) / 70); if (x < -1200) h = lerp(-8, h, smooth(.7, 1.9, iv)); // inlet, crossed by a bridge
  h = lerp(CITY.h, h, smooth(20, 190, rectD(x, z, CITY.x0 - 20, CITY.x1 + 20, CITY.z0 - 20, CITY.z1 + 20)));
  h = lerp(24, h, smooth(8, 150, rectD(x, z, STRIP.x - STRIP.len / 2, STRIP.x + STRIP.len / 2, STRIP.z - 34, STRIP.z + 34)));
  H[id(i, j)] = h;
}
log('base terrain');
{ // hydraulic erosion droplets, mountains get most of them
  const R = rng(5), D = 260000;
  for (let k = 0; k < D; k++) {
    let x, y; if (k % 4) { x = (R() * 2400 - 1080 + HALF) / CELL; y = (R() * 1100 - 1960 + HALF) / CELL; } else { x = R() * (N - 3) + 1; y = R() * (N - 3) + 1; }
    let dx = 0, dy = 0, v = 1, wat = 1, sed = 0;
    for (let s = 0; s < 46; s++) {
      const i = x | 0, j = y | 0; if (i < 2 || j < 2 || i > N - 4 || j > N - 4) break; const f = x - i, g = y - j, o = id(i, j);
      const a = H[o], b = H[o+1], c = H[o+N], e = H[o+N+1]; const gx = (b-a)*(1-g) + (e-c)*g, gy = (c-a)*(1-f) + (e-b)*f, h = a*(1-f)*(1-g)+b*f*(1-g)+c*(1-f)*g+e*f*g;
      if (h < 1) break;
      dx = dx * .3 - gx * .7; dy = dy * .3 - gy * .7; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l; const nx = x + dx, ny = y + dy;
      const ni = nx | 0, nj = ny | 0, q = id(ni, nj), nf = nx - ni, ng = ny - nj; const nh = H[q]*(1-nf)*(1-ng)+H[q+1]*nf*(1-ng)+H[q+N]*(1-nf)*ng+H[q+N+1]*nf*ng, dh = nh - h;
      const cap = Math.max(-dh, .02) * v * wat * 5;
      const dep = (am) => { H[o] += am*(1-f)*(1-g); H[o+1] += am*f*(1-g); H[o+N] += am*(1-f)*g; H[o+N+1] += am*f*g; };
      if (sed > cap || dh > 0) { const am = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .25; sed -= am; dep(am); }
      else { const am = Math.min((cap - sed) * .22, -dh); sed += am; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) H[o + a2 + b2 * N] -= am * (a2 || b2 ? .09 : .28); }
      v = Math.sqrt(Math.max(0, v * v - dh * .6)); wat *= .975; x = nx; y = ny;
    }
  }
  log('erosion');
}
const hAt = (x, z) => { const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = id(i, j); return H[o]*(1-f)*(1-g)+H[o+1]*f*(1-g)+H[o+N]*(1-f)*g+H[o+N+1]*f*g; };
// ---- roads
const roads = []; const R = {};
for (const r of ROADS) {
  let pts = r.pts.map(p => p.slice());
  const snap = (p, tid) => { const t = R[tid]; let b = 1e9, bi = 0; t.P.forEach((q, i) => { const d = Math.hypot(q[0]-p[0], q[2]-p[1]); if (d < b) { b = d; bi = i; } }); return [t.P[bi], bi]; };
  let hs = null, he = null, js = null, je = null;
  if (R[r.from]) { const [q, i] = snap(pts[0], r.from); pts[0] = [q[0], q[2]]; hs = q[1]; js = [r.from, i]; } else if (r.from?.startsWith('city')) hs = CITY.h;
  if (R[r.to]) { const [q, i] = snap(pts.at(-1), r.to); pts[pts.length-1] = [q[0], q[2]]; he = q[1]; je = [r.to, i]; } else if (r.id === 'strip') he = 24;
  const s = sampleSpline(pts, r.closed, 2), n = s.pts.length; let h = s.pts.map(([x, z]) => hAt(x, z));
  const k = Math.round(r.smooth / s.step / 2);
  for (let pass = 0; pass < 3; pass++) { const c = [0]; const g = r.closed ? (i => h[((i % (n-1)) + n - 1) % (n-1)]) : (i => h[clamp(i, 0, n-1)]); const o = new Array(n); let sum = 0; for (let i = -k; i <= k; i++) sum += g(i); for (let i = 0; i < n; i++) { o[i] = sum / (2*k+1); sum += g(i+k+1) - g(i-k); } h = o; }
  h = h.map(v => Math.max(v, r.min));
  const G = r.grade * s.step, fix = () => { for (let i = 1; i < n; i++) h[i] = clamp(h[i], h[i-1]-G, h[i-1]+G); for (let i = n-2; i >= 0; i--) h[i] = clamp(h[i], h[i+1]-G, h[i+1]+G); };
  if (r.closed) { for (let q = 0; q < 3; q++) { fix(); const a = (h[0]+h[n-1])/2; h[0] = h[n-1] = a; } }
  else for (let q = 0; q < 8; q++) { // pinned ends, bounded grade
    const e = Math.round(8 / s.step); if (hs != null) for (let i = 0; i <= e; i++) h[i] = hs; if (he != null) for (let i = 0; i <= e; i++) h[n-1-i] = he; fix(); }
  for (let q = 0; q < 6; q++) { const o = h.slice(); for (let i = 1; i < n-1; i++) o[i] = (h[i-1]+h[i]*2+h[i+1])/4; h = o; }
  const P = s.pts.map(([x, z], i) => [x, h[i], z, hAt(x, z) < h[i] - 5.5 && hAt(x, z) < 1.5 ? 1 : 0]);
  // widen bridge flags a little
  const br = P.map(p => p[3]); P.forEach((p, i) => { p[3] = 0; for (let q = -4; q <= 4; q++) if (br[i+q]) p[3] = 1; });
  R[r.id] = { ...r, P, len: s.len, step: s.step, js, je }; roads.push(R[r.id]);
  let mg = 0; for (let i = 1; i < n; i++) mg = Math.max(mg, Math.abs(h[i]-h[i-1]) / s.step);
  log(r.id, (s.len/1000).toFixed(2)+'km', 'h', Math.min(...h).toFixed(0)+'..'+Math.max(...h).toFixed(0), 'grade', (mg*100).toFixed(1)+'%', 'bridge', P.filter(p => p[3]).length);
}
// ---- carve
const bd = new Float32Array(N * N).fill(1e9), bh = new Float32Array(N * N), rd = new Float32Array(N * N).fill(1e9);
for (const r of roads) for (let i = 0; i < r.P.length - 1; i++) {
  const a = r.P[i], b = r.P[i+1]; const RAD = r.mountain ? 34 : 60;
  for (let q = 0; q < 2; q++) { const x = lerp(a[0], b[0], q/2), z = lerp(a[2], b[2], q/2), h = lerp(a[1], b[1], q/2);
    const i0 = Math.max(0, Math.ceil((x-RAD+HALF)/CELL)), i1 = Math.min(N-1, (x+RAD+HALF)/CELL|0), j0 = Math.max(0, Math.ceil((z-RAD+HALF)/CELL)), j1 = Math.min(N-1, (z+RAD+HALF)/CELL|0);
    for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) { const o = id(ii, j), d = Math.max(0, Math.hypot(ii*CELL-HALF-x, j*CELL-HALF-z) - r.w/2); if (d < rd[o]) rd[o] = d; if (a[3]) continue; if (d < bd[o]) { bd[o] = d; bh[o] = h; } } }
}
for (let o = 0; o < N * N; o++) if (bd[o] < 60) { const x = (o % N) * CELL - HALF, z = ((o / N) | 0) * CELL - HALF; if (rectD(x, z, CITY.x0-8, CITY.x1+8, CITY.z0-8, CITY.z1+8) < 1) continue;
  const mtn = z < -960 && Math.abs(x) < 900, d = bd[o], dh = H[o] - bh[o], reach = clamp(Math.abs(dh) * (dh > 0 ? 1.0 : 1.7) + 6, 8, mtn ? 30 : 58); H[o] = lerp(bh[o] - .16 - .05 * Math.min(d, 3), H[o], smooth(2.2, 2.2 + reach, d)); }
// city + strip hard-flat, slightly below their paving
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i*CELL-HALF, z = j*CELL-HALF; if (inCity(x, z, -1)) H[id(i, j)] = CITY.h - .14; if (Math.abs(x-STRIP.x) < STRIP.len/2+3 && Math.abs(z-STRIP.z) < STRIP.w/2+3) H[id(i, j)] = 24 - .14; }
log('carved');
// ---- masks: R shoulder/dirt, G forest, B urban, A free for grass
const M = 1024, mask = new Uint8Array(M * M * 4), rAt = (x, z) => rd[id(clamp(Math.round((x+HALF)/CELL), 0, N-1), clamp(Math.round((z+HALF)/CELL), 0, N-1))];
const slope = (x, z) => Math.hypot(hAt(x+2, z)-hAt(x-2, z), hAt(x, z+2)-hAt(x, z-2)) / 4;
const forest = (x, z) => { const h = hAt(x, z); let f = smooth(.47, .62, fbm(x/260+7, z/260, 4, 90)); f = Math.max(f, smooth(.36, .55, fbm(x/160, z/160, 3, 95)) * smooth(-820, -1010, z + (vnoise(x/90, z/90, 5) - .5) * 160)); f *= smooth(3.5, 9, h) * smooth(360, 250, h) * smooth(1.05, .65, slope(x, z)); f *= 1 - smooth(140, 20, rectD(x, z, CITY.x0, CITY.x1, CITY.z0, CITY.z1)); f *= smooth(20, 90, rectD(x, z, STRIP.x-STRIP.len/2-120, STRIP.x+STRIP.len/2+120, STRIP.z-60, STRIP.z+60)); return clamp(f); };
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = (i+.5)/M*SIZE-HALF, z = (j+.5)/M*SIZE-HALF, o = (j*M+i)*4, d = rAt(x, z);
  const c = inCity(x, z, 4) ? 1 : 0, st = Math.abs(x-STRIP.x) < STRIP.len/2+4 && Math.abs(z-STRIP.z) < STRIP.w/2+4 ? 1 : 0;
  mask[o] = 255 * smooth(6, .5, d); mask[o+1] = 255 * forest(x, z); mask[o+2] = 255 * Math.max(c, st); mask[o+3] = 255 * (c || st ? 0 : smooth(1.2, 5, d) * smooth(2.6, 5, hAt(x, z)) * smooth(.8, .45, slope(x, z)) * smooth(330, 240, hAt(x, z))); }
log('masks');
// ---- vegetation: type 0 oak, 1 ash, 2 pine, 3 bush, 4 palm
const trees = [], T = rng(77), occupied = [];
const okTree = (x, z, m) => rAt(x, z) > m && !inCity(x, z, 6) && !(Math.abs(x-STRIP.x) < STRIP.len/2+60 && Math.abs(z-STRIP.z) < 70) && hAt(x, z) > 3.2 && slope(x, z) < .95;
for (let z = -HALF+40; z < HALF-40; z += 7.5) for (let x = -HALF+40; x < HALF-40; x += 7.5) {
  const px = x + T()*7, pz = z + T()*7, a = T(), b = T(), c = T(); const h = hAt(px, pz); if (h < 3.2) continue; const f = forest(px, pz);
  const near = rAt(px, pz); let p = f * .62 + .006 + (near < 26 && near > 7 ? .035 : 0); if (h > 340) p *= .1; if (a > p || !okTree(px, pz, 5.5)) continue;
  const pine = smooth(70, 170, h + (b-.5)*70) > .5 || (pz < -950 && b < .8) ; const t = f < .12 && b < .4 ? 3 : pine ? 2 : (b < .55 ? 0 : b < .85 ? 1 : 3);
  trees.push(px, pz, t, .75 + c * .55, T() * 6.283); }
const nWild = trees.length / 5;
// palms: ocean boulevard both sides + beach clumps
{ const h = R.hwy; for (let i = 0; i < h.P.length-1; i += 7) { const p = h.P[i], q = h.P[i+1]; if (p[2] < 1180 || p[0] < -1150 || p[0] > 900) continue; const l = Math.hypot(q[0]-p[0], q[2]-p[2]), nx = -(q[2]-p[2])/l, nz = (q[0]-p[0])/l; for (const s of [-1, 1]) { const x = p[0]+nx*s*(h.w/2+4.2), z = p[2]+nz*s*(h.w/2+4.2); if ([-600,-300,0].some(X => Math.abs(X-x) < 13) && s*nz < 0) continue; if (hAt(x, z) > 2) trees.push(x, z, 4, .85+T()*.4, T()*6.28); } }
  for (let k = 0; k < 900; k++) { const x = T()*3200-1600, z = 1380+T()*160, y = hAt(x, z); if (y > 2.2 && y < 5 && rAt(x, z) > 7 && fbm(x/60, z/60, 2, 4) > .52) trees.push(x, z, 4, .7+T()*.5, T()*6.28); } }
// ---- buildings
const bld = [], props = [], B = rng(2024), parks = [];
const CX = -300, CZ = 940;
for (let bj = 0; bj < CITY.nz-1; bj++) for (let bi = 0; bi < CITY.nx-1; bi++) {
  const x0 = CITY.x0+bi*100+CITY.half+CITY.walk, z0 = CITY.z0+bj*100+CITY.half+CITY.walk, S = 100-2*(CITY.half+CITY.walk), cx = x0+S/2, cz = z0+S/2, dc = Math.hypot(cx-CX, cz-CZ), k = B();
  if ((bi === 3 && bj === 3) || (bi === 6 && bj === 0) ) { parks.push([cx, cz, S, 0]); for (let q = 0; q < 34; q++) { const x = x0+4+B()*(S-8), z = z0+4+B()*(S-8); if (Math.abs(x-cx) < 5 || Math.abs(z-cz) < 5 || Math.hypot(x-cx, z-cz) < 13) continue; trees.push(x, z, B() < .6 ? 0 : 1, .6+B()*.35, B()*6.28); } continue; }
  if (bi === 1 && bj === 4) { parks.push([cx, cz, S, 1]); continue; } // car park
  const add = (x, z, w, d, h, st, extra = {}) => bld.push({ x: +x.toFixed(2), z: +z.toFixed(2), w: +w.toFixed(2), d: +d.toFixed(2), h: +h.toFixed(1), s: st, r: Math.floor(B()*1e6), ...extra });
  const FL = 3.6;
  if (dc < 215) { // downtown
    if (k < .5) { const tw = 34+B()*10, h = FL*Math.round(26+B()*30*(1-dc/420)); add(cx, cz, S, S, FL*3, B()<.5?4:5, {pod:1}); add(cx+(B()-.5)*18, cz+(B()-.5)*18, tw, tw*(.75+B()*.3), h, B()<.7?0:1, {base:FL*3, tower:1}); }
    else { const g = 3; for (const [a, b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) { const w = S/2-g, h = FL*Math.round(9+B()*24*(1-dc/400)); add(cx+a*(w/2+g), cz+b*(w/2+g), w, w, h, [0,1,2,4,5][B()*5|0], {tower: h>60?1:0}); } }
  } else { // mid-rise street walls with a courtyard
    const dep = 15+B()*3; for (const side of [0,1]) { let x = x0; while (x < x0+S-6) { let w = 12+B()*12; if (x0+S-(x+w) < 11) w = x0+S-x; add(x+w/2, side ? z0+S-dep/2 : z0+dep/2, w, dep, 3.4*Math.round(3+B()*5+(dc<330?2:0)), 2+(B()*4|0)); x += w; } }
    for (const side of [0,1]) { let z = z0+dep+.0; const e = z0+S-dep; while (z < e-6) { let d = 12+B()*10; if (e-(z+d) < 11) d = e-z; if (B() < .9) add(side ? x0+S-dep/2 : x0+dep/2, z+d/2, dep, d, 3.4*Math.round(3+B()*5), 2+(B()*4|0)); z += d; } }
  }
}
// street furniture: type 0 lamp, 1 traffic light, 2 hydrant, 3 bin, 4 bench, 5 cone, 6 barrel, 7 mailbox/utility, 8 street tree handled as tree, 9 hwy lamp, 10 parked car, 11 sign
const P = (t, x, z, r = 0, k = 0) => props.push([t, +x.toFixed(2), +z.toFixed(2), +r.toFixed(3), k]);
for (let j = 0; j < CITY.nz; j++) for (let i = 0; i < CITY.nx; i++) { const x = CITY.x0+i*100, z = CITY.z0+j*100;
  P(1, x+9.2, z+9.2, 0, 0); P(1, x-9.2, z-9.2, Math.PI, 0); P(1, x-9.2, z+9.2, -Math.PI/2, 1); P(1, x+9.2, z-9.2, Math.PI/2, 1); }
for (let j = 0; j < CITY.nz; j++) for (let i = 0; i < CITY.nx-1; i++) for (let q = 0; q < 3; q++) for (const s of [-1,1]) { if ((j === 0 && s < 0) || (j === CITY.nz-1 && s > 0)) continue; const x = CITY.x0+i*100+25+q*25, z = CITY.z0+j*100+s*9; if (q === 1 || true) P(0, x, z, s > 0 ? Math.PI : 0); if (q < 2) { trees.push(x+12.5, z+s*.9, B()<.5?1:0, .42+B()*.16, B()*6.28); } if (B()<.3) P([2,3,4,7][B()*4|0], x+5, z+s*1.0, s > 0 ? Math.PI : 0); if (B()<.72) P(10, x+B()*8-2, z-s*2.1, s > 0 ? -Math.PI/2 : Math.PI/2, B()*1e4|0); }
for (let i = 0; i < CITY.nx; i++) for (let j = 0; j < CITY.nz-1; j++) for (let q = 0; q < 3; q++) for (const s of [-1,1]) { if ((i === 0 && s < 0) || (i === CITY.nx-1 && s > 0)) continue; const z = CITY.z0+j*100+25+q*25, x = CITY.x0+i*100+s*9; P(0, x, z, s > 0 ? -Math.PI/2 : Math.PI/2); if (q < 2) trees.push(x+s*.9, z+12.5, B()<.5?1:0, .42+B()*.16, B()*6.28); if (B()<.25) P([2,3,4,7][B()*4|0], x+s*1.0, z+5, s > 0 ? -Math.PI/2 : Math.PI/2); if (B()<.6) P(10, x-s*2.1, z+B()*8-2, s > 0 ? 0 : Math.PI, B()*1e4|0); }
for (const [cx, cz, S, t] of parks) if (t === 1) for (let r = 0; r < 4; r++) for (let c = 0; c < 20; c++) if (B() < .5) P(10, cx-S/2+8+c*3, cz-27+r*18, r%2 ? 0 : Math.PI, B()*1e4|0);
// highway lamps, only by the coast + villages
{ const h = R.hwy; for (let i = 0; i < h.P.length-1; i += 20) { const p = h.P[i], q = h.P[i+1]; if (p[2] < 1150) continue; const l = Math.hypot(q[0]-p[0], q[2]-p[2]), nx = -(q[2]-p[2])/l, nz = (q[0]-p[0])/l, s = (i/20)%2 ? 1 : -1; if ([-600,-300,0].some(X => Math.abs(X-p[0]) < 14)) continue; P(9, p[0]+nx*s*(h.w/2+1.6), p[2]+nz*s*(h.w/2+1.6), Math.atan2(-nx*s, -nz*s)); } }
// farmhouses near the country roads
const houses = [];
for (const rid of ['north', 'east', 'west', 'hwy']) { const r = R[rid]; for (let i = 60; i < r.P.length-60; i += 34 + (B()*70|0)) { const p = r.P[i], q = r.P[i+1]; if (p[2] > 1150 || p[2] < -850 || B() < (rid === 'hwy' ? .72 : .4)) continue; const l = Math.hypot(q[0]-p[0], q[2]-p[2]), s = B()<.5?-1:1, nx = -(q[2]-p[2])/l*s, nz = (q[0]-p[0])/l*s, D = r.w/2+15+B()*10, x = p[0]+nx*D, z = p[2]+nz*D; if (rAt(x, z) < 12 || slope(x, z) > .22 || hAt(x, z) < 5 || inCity(x, z, 60) || Math.abs(z-STRIP.z) < 90 && Math.abs(x-STRIP.x) < 580) continue; if (houses.some(o => Math.hypot(o.x-x, o.z-z) < 32)) continue; houses.push({ x: +x.toFixed(1), z: +z.toFixed(1), y: +hAt(x, z).toFixed(2), a: +Math.atan2(-nx, -nz).toFixed(3), w: +(11+B()*6).toFixed(1), d: +(8+B()*3).toFixed(1), f: B()<.45?2:1, r: B()*1e6|0 }); } }
for (const h of houses) for (let k = trees.length-5; k >= 0; k -= 5) if (Math.hypot(trees[k]-h.x, trees[k+1]-h.z) < 13) trees.splice(k, 5);
// cones/barrels: stunt area on the airfield
for (let i = 0; i < 14; i++) P(5, STRIP.x-380+i*16, STRIP.z+(i%2?5:-5)); for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) P(6, STRIP.x+300+r*1.0, STRIP.z-10+(c-r/2)*1.05);
const ramps = [[STRIP.x+60, STRIP.z-9, Math.PI/2, 9, 3.2, 14], [STRIP.x-160, STRIP.z+10, -Math.PI/2, 9, 4.5, 18], [STRIP.x+210, STRIP.z+10, Math.PI/2, 9, 6.0, 24]];
log('placed', trees.length/5, 'trees', nWild, 'wild', bld.length, 'buildings', houses.length, 'houses', props.length, 'props');
// ---- write
let lo = 1e9, hi = -1e9; for (const v of H) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
const u16 = new Uint16Array(N*N); for (let i = 0; i < u16.length; i++) u16[i] = Math.round((H[i]-lo)/(hi-lo)*65535);
fs.mkdirSync('public/world', { recursive: true });
fs.writeFileSync('public/world/height.bin', gzipSync(Buffer.from(u16.buffer), { level: 9 })); fs.writeFileSync('public/world/mask.bin', gzipSync(mask, { level: 9 })); // unpacked by src/world.js
fs.writeFileSync('public/world/trees.bin', Buffer.from(new Float32Array(trees).buffer));
fs.writeFileSync('public/world/world.json', JSON.stringify({ lo, hi, M, bld, houses, props, parks, ramps, roads: roads.map(r => ({ id: r.id, name: r.name, w: r.w, lanes: r.lanes, closed: !!r.closed, mountain: !!r.mountain, len: r.len, step: r.step, js: r.js, je: r.je, P: r.P.map(p => [+p[0].toFixed(2), +p[1].toFixed(3), +p[2].toFixed(2), p[3]]) })) }));
// ---- map image
{ const Q = 2048, px = Buffer.alloc(Q*Q*3), C = (o, c, k = 1) => { px[o] = clamp(c[0]*k, 0, 255); px[o+1] = clamp(c[1]*k, 0, 255); px[o+2] = clamp(c[2]*k, 0, 255); };
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = (i+.5)*2-HALF, z = (j+.5)*2-HALF, h = hAt(x, z), o = (j*Q+i)*3, sh = clamp(1 + ((hAt(x-3, z)-hAt(x+3, z)) + (hAt(x, z-3)-hAt(x, z+3))) * -.07, .55, 1.4);
    if (h < 0) C(o, [38+clamp(h+20,0,20)*1.6, 72+clamp(h+20,0,20)*3, 98+clamp(h+20,0,20)*3]); else if (inCity(x, z)) C(o, [92,94,99]); else { const f = mask[(((j/2)|0)*M+((i/2)|0))*4+1]/255; let c = [lerp(104,58,f), lerp(122,86,f), lerp(76,52,f)]; if (h < 3.4) c = [206,190,150]; const k = smooth(200, 330, h); c = c.map((v, q) => lerp(v, [150,146,140][q], k)); C(o, c, sh); }
    if (rd[id(clamp(Math.round((x+HALF)/CELL),0,N-1), clamp(Math.round((z+HALF)/CELL),0,N-1))] < 1.6) C(o, [236,226,196]); if (Math.abs(x-STRIP.x) < STRIP.len/2 && Math.abs(z-STRIP.z) < STRIP.w/2) C(o, [128,130,134]);
    if (inCity(x, z)) { const a = ((x-CITY.x0+50)%100+100)%100-50, b = ((z-CITY.z0+50)%100+100)%100-50; if (Math.abs(a) < 8 || Math.abs(b) < 8) C(o, [226,222,208]); } }
  for (const b of bld) for (let z = b.z-b.d/2; z < b.z+b.d/2; z += 2) for (let x = b.x-b.w/2; x < b.x+b.w/2; x += 2) C((((z+HALF)/2|0)*Q+((x+HALF)/2|0))*3, [130,133,140], 1+b.h/500);
  await sharp(px, { raw: { width: Q, height: Q, channels: 3 } }).webp({ quality: 88 }).toFile('public/world/map.webp'); }
log('done', 'h', lo.toFixed(1), hi.toFixed(1));

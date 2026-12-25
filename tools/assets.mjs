import fs from 'node:fs'; import sharp from 'sharp'; import { execFileSync } from 'node:child_process';
const what = process.argv[2]; fs.mkdirSync('public/sky', { recursive: true }); fs.mkdirSync('public/tex', { recursive: true }); fs.mkdirSync('public/people', { recursive: true }); fs.mkdirSync('public/sfx', { recursive: true });
if (what === 'sky') {
  const HD = { day: 'kloofendal_48d_partly_cloudy_puresky', overcast: 'kloofendal_overcast_puresky', sunset: 'belfast_sunset_puresky', night: 'kloppenheim_02_puresky', dusk: 'qwantani_dusk_2_puresky', stars: 'rogland_clear_night' };
  const only = process.argv.slice(3), info = {};
  for (const [k, f] of Object.entries(HD)) { if (only.length && !only.includes(k)) continue;
    const b = fs.readFileSync(`raw/hdri/${f}.hdr`); let p = 0; const line = () => { let e = b.indexOf(10, p); const s = b.toString('latin1', p, e); p = e + 1; return s; }; let l; do l = line(); while (l !== ''); const [, h, , w] = line().split(' ').map((v, i) => i % 2 ? +v : v); const H = h, W = w, D = new Float32Array(W * H * 3), sl = new Uint8Array(W * 4);
    for (let y = 0; y < H; y++) { p += 4; for (let c = 0; c < 4; c++) { let x = 0; while (x < W) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) sl[(x++) * 4 + c] = v; } else while (n--) sl[(x++) * 4 + c] = b[p++]; } } for (let x = 0; x < W; x++) { const e = 2 ** (sl[x*4+3] - 136), o = (y*W+x)*3; D[o] = sl[x*4]*e; D[o+1] = sl[x*4+1]*e; D[o+2] = sl[x*4+2]*e; } }
    // sun = brightest blurred area above horizon
    let best = 0, bx = 0, by = 0; const Bk = 16; for (let y = 0; y < H/2; y += Bk) for (let x = 0; x < W; x += Bk) { let s = 0; for (let j = 0; j < Bk; j += 2) for (let i = 0; i < Bk; i += 2) { const o = ((y+j)*W+x+i)*3; s += D[o]*.2+D[o+1]*.7+D[o+2]*.1; } if (s > best) { best = s; bx = x+Bk/2; by = y+Bk/2; } }
    const th = by/H*Math.PI, ph = (bx/W-.5)*2*Math.PI; const sun = [Math.sin(th)*Math.cos(ph), Math.cos(th), Math.sin(th)*Math.sin(ph)];
    const lum = []; for (let i = 0; i < W*H/2; i += 97) lum.push(D[i*3+1]); lum.sort((a, c) => a-c); const med = lum[lum.length>>1];
    const hz = [0,0,0]; for (let x = 0; x < W; x += 8) { const o = (Math.round(H*.485)*W+x)*3; for (let c = 0; c < 3; c++) hz[c] += D[o+c]/(W/8); }
    info[k] = { sun: sun.map(v => +v.toFixed(4)), peak: +(best/64).toFixed(1), med: +med.toFixed(4), horizon: hz.map(v => +v.toFixed(4)) };
    const S = .5 / med; info[k].scale = +S.toFixed(4); // normalised so the median sky is .5
    const out = Buffer.alloc(W*H*3); for (let i = 0; i < W*H*3; i++) { const v = D[i]*S; out[i] = Math.round(Math.pow(v/(1+v), 1/2) * 255); }
    await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90, smartSubsample: true }).toFile(`public/sky/${k}.webp`);
    const w2 = 512, h2 = 256, r = W/w2, E = new Uint16Array(w2*h2*4), f32 = new Float32Array(1), u = new Uint32Array(f32.buffer), half = v => { f32[0] = v; const x = u[0], e = ((x>>23)&255)-112; return e <= 0 ? 0 : e > 30 ? 0x7bff : (e<<10)|((x>>13)&1023); };
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const c = [0,0,0]; for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) { const o = ((y*r+j)*W+x*r+i)*3; for (let q = 0; q < 3; q++) c[q] += Math.min(D[o+q]*S, 12)/(r*r); } const o = (y*w2+x)*4; E[o] = half(c[0]); E[o+1] = half(c[1]); E[o+2] = half(c[2]); E[o+3] = 15360; }
    fs.writeFileSync(`public/sky/${k}.env`, Buffer.from(E.buffer)); fs.writeFileSync(`public/sky/${k}.json`, JSON.stringify(info[k])); console.log(k, JSON.stringify(info[k])); }
}
if (what === 'tex') {
  const list = fs.readdirSync('raw/tex').filter(f => f.endsWith('_diff.jpg')).map(f => f.slice(0, -9));
  await Promise.all(list.map(async k => { const S = /asphalt/.test(k) ? 2048 : 1024; const g = async (n, ch) => sharp(`raw/tex/${k}_${n}.jpg`).resize(S, S).removeAlpha().raw().toBuffer(); const [d, n, a] = await Promise.all([g('diff'), g('nor'), g('arm')]); const o = Buffer.alloc(S*S*3), c = Buffer.alloc(S*S*3); for (let i = 0; i < S*S; i++) { o[i*3] = n[i*3]; o[i*3+1] = n[i*3+1]; o[i*3+2] = a[i*3+1]; const ao = .35 + .65 * a[i*3]/255; for (let q = 0; q < 3; q++) c[i*3+q] = d[i*3+q]*ao; }
    await sharp(c, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 86 }).toFile(`public/tex/${k}_c.webp`); await sharp(o, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 90, smartSubsample: true }).toFile(`public/tex/${k}_n.webp`); const st = await sharp(c, { raw: { width: S, height: S, channels: 3 } }).stats(); console.log(k, st.channels.slice(0,3).map(v => v.mean|0).join(',')); }));
}
if (what === 'people') {
  const names = fs.readdirSync('raw/people').filter(f => !f.endsWith('.fbx') && !f.endsWith('.part')); for (const n of names) { fs.mkdirSync(`public/people/${n}`, { recursive: true }); for (const f of fs.readdirSync(`raw/people/${n}`)) { if (f.endsWith('.fbx')) fs.copyFileSync(`raw/people/${n}/${f}`, `public/people/${n}/model.fbx`); else if (f.endsWith('.tga')) execFileSync('ffmpeg', ['-v','error','-y','-i',`raw/people/${n}/${f}`,'-vf',`scale=${/Male_Adult_07/.test(n) ? 2048 : 1024}:-1`,'-quality','86',`public/people/${n}/${f.replace(/^[a-z]\d+_/,'').replace('.tga','.webp')}`]); } }
  for (const f of fs.readdirSync('raw/people')) if (f.endsWith('.fbx')) fs.copyFileSync(`raw/people/${f}`, `public/people/${f}`); for (const f of fs.readdirSync('raw/sfx')) execFileSync('ffmpeg', ['-v','error','-y','-i',`raw/sfx/${f}`,'-ac','1',`public/sfx/${f.replace('.wav','.wav')}`]);
}

// Smaller copies of the pictures for phones: public/m/... plus the list src/small.js.  Run again after a picture changes:  node tools/phone-assets.mjs
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const P = 'public', out = [], ls = d => fs.readdirSync(path.join(P, d)).filter(f => f.endsWith('.webp')).map(f => d+'/'+f), jobs = [];
const ISLAND = /coast_sand|concrete_block|snow_02|aerial_rocks|forest_ground|aerial_grass|brown_brick|Female_Adult_01/;
for (const f of ls('sky')) jobs.push([f, 2048, 80]); for (const f of ls('tex')) jobs.push([f, /asphalt/.test(f) ? 1024 : 512, /asphalt/.test(f) ? 52 : 78]); for (const f of ls('raipur')) jobs.push([f, /map/.test(f) ? 1800 : 1024, 80]);
for (const d of fs.readdirSync(P+'/people', { withFileTypes: true })) if (d.isDirectory()) for (const f of ls('people/'+d.name)) jobs.push([f, /Male_Adult_07/.test(f) ? 1024 : 512, 78]);
let a = 0, b = 0; await Promise.all(jobs.filter(j => !ISLAND.test(j[0])).map(async ([f, w, q]) => { const o = path.join(P, 'm', f), s = path.join(P, f); fs.mkdirSync(path.dirname(o), { recursive: true }); await sharp(s).resize({ width: w, withoutEnlargement: true }).webp({ quality: q, alphaQuality: 85, effort: 5 }).toFile(o); out.push(f); a += fs.statSync(s).size; b += fs.statSync(o).size; }));
fs.writeFileSync('src/small.js', '// written by tools/phone-assets.mjs: pictures that have a smaller copy in public/m/\nexport const SMALL = new Set('+JSON.stringify(out.sort())+');\n'); console.log(out.length, 'pictures', (a/1e6).toFixed(1), '->', (b/1e6).toFixed(1), 'MB');

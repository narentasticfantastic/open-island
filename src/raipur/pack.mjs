// packs src/raipur/data/{map.json,nav.json,field.bin} into one small file, public/raipur/data.pack, without losing a digit.
// run from the game folder after bake-nav: node src/raipur/pack.mjs   (read back by data.js)
import fs from 'node:fs'; import zlib from 'node:zlib'; import { isDeepStrictEqual } from 'node:util'; import { unpack } from './data.js';
const D = new URL('./data/', import.meta.url), OUT = new URL('../../public/raipur/data.pack', import.meta.url), map = JSON.parse(fs.readFileSync(new URL('map.json', D))), nav = JSON.parse(fs.readFileSync(new URL('nav.json', D))), field = fs.readFileSync(new URL('field.bin', D));
const groups = new Map(), num = a => a.length && a.every(v => typeof v === 'number');
const add = (k, a, w) => { let g = groups.get(k); if (!g) groups.set(k, g = { a: [], id: groups.size }); for (const v of a) g.a.push(v); return [g.id, a.length, w]; };
// numbers go to one stream per place in the data, the JSON keeps only {"$":[stream, count, row length]}
const walk = (v, k) => { if (Array.isArray(v)) { if (num(v) && v.length > 3) return { $: add(k, v, 0) }; if (v.length > 3 && v.every(q => Array.isArray(q) && num(q) && q.length === v[0].length)) return { $: add(k + '[]' + v[0].length, v.flat(), v[0].length) }; return v.map(q => walk(q, k + '.')); } if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([n, q]) => [n, walk(q, k + '/' + n)])); return v; };
const json = walk({ map, nav }, ''), streams = [], parts = [];
const enc = (I, s) => { const n = I.length, o = Buffer.alloc(n*4); for (let i = 0; i < n; i++) { const d = (I[i]-(i >= s ? I[i-s] : 0)) | 0, z = (d << 1) ^ (d >> 31); o[i] = z; o[n+i] = z >>> 8; o[2*n+i] = z >>> 16; o[3*n+i] = z >>> 24; } return o; };
for (const g of groups.values()) { let m = 1; while (m < 1e6 && !g.a.every(v => Math.round(v*m)/m === v)) m *= 10; if (m >= 1e6 || g.a.some(v => Math.abs(v*m) > 1e9)) { streams.push([g.a.length, 0]); parts.push(Buffer.from(new Float64Array(g.a).buffer)); continue; }
  const I = g.a.map(v => Math.round(v*m)); let best; for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { const o = enc(I, s), l = zlib.deflateSync(o, { level: 6 }).length; if (!best || l < best.l) best = { s, l, o }; } streams.push([I.length, m, best.s]); parts.push(best.o); }
const plane = Buffer.alloc(field.length), n = field.length/4; for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) plane[c*n+i] = field[i*4+c];
const head = Buffer.from(JSON.stringify({ streams, field: field.length, json })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const z = zlib.gzipSync(Buffer.concat([len, head, ...parts, plane]), { level: 9, memLevel: 9 }); fs.writeFileSync(OUT, z);
const raw = zlib.gunzipSync(z), back = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset+raw.length));
if (!isDeepStrictEqual(JSON.parse(JSON.stringify(back.map)), map) || !isDeepStrictEqual(JSON.parse(JSON.stringify(back.nav)), nav) || Buffer.compare(Buffer.from(back.field), field)) throw new Error('data.pack does not match the source files');
console.log('data.pack', z.length, 'bytes, reads back identical; streams', streams.length);

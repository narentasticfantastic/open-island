// reads public/raipur/data.pack (made by pack.mjs): the street map, the lanes and the ground field
import { gunzip } from '../gz.js';
export function unpack(buf) { const u = new Uint8Array(buf), jl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u.subarray(4, 4+jl))); let o = 4+jl;
  const S = H.streams.map(([n, m, s]) => { if (!m) { const f = new Float64Array(buf.slice(o, o+n*8)); o += n*8; return f; } const r = new Float64Array(n), I = new Int32Array(n), b = o, c = o+n, d = c+n, e = d+n; for (let i = 0; i < n; i++) { const z = u[b+i] | u[c+i] << 8 | u[d+i] << 16 | u[e+i] << 24; I[i] = ((z >>> 1) ^ -(z & 1))+(i >= s ? I[i-s] : 0); r[i] = I[i]/m; } o += n*4; return r; });
  const at = S.map(() => 0), take = (i, n) => { const a = Array.from(S[i].subarray(at[i], at[i]+n)); at[i] += n; return a; };
  const walk = v => { if (Array.isArray(v)) return v.map(walk); if (v && typeof v === 'object') { if (v.$) { const [i, n, w] = v.$, a = take(i, n); if (!w) return a; const r = []; for (let k = 0; k < n; k += w) r.push(a.slice(k, k+w)); return r; } for (const k in v) v[k] = walk(v[k]); } return v; };
  const { map, nav } = walk(H.json), n = H.field/4, field = new Uint8Array(H.field); for (let c = 0; c < 4; c++) for (let i = 0, p = o+c*n; i < n; i++) field[i*4+c] = u[p+i]; return { map, nav, field }; }
let P; export const data = () => P ||= (async () => { const r = await fetch('raipur/data.pack'); if (!r.ok) throw new Error('map data '+r.status); let b = await r.arrayBuffer(); return unpack(await gunzip(b)); })();

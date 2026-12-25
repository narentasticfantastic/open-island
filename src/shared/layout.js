// Pure data + maths shared by the bake tool, the game and the tests (no three.js here).
export const SIZE = 4096, N = 2049, CELL = SIZE / (N - 1), HALF = SIZE / 2;
export const CITY = { x0: -700, z0: 640, pitch: 100, nx: 8, nz: 7, half: 8, walk: 5, h: 8, pad: 16 };
CITY.x1 = CITY.x0 + (CITY.nx - 1) * CITY.pitch; CITY.z1 = CITY.z0 + (CITY.nz - 1) * CITY.pitch;
export const STRIP = { x: 820, z: 300, len: 1000, w: 44, ang: 0.0 }; // airfield, along x

// lanes = per direction, w = full paved width. type drives markings
export const ROADS = [
  { id: 'hwy', name: 'Island Highway', w: 17, lanes: 2, closed: true, min: 5, grade: .06, smooth: 90, pts: [
    [-1000,1330],[-700,1396],[-200,1404],[300,1392],[800,1340],[1250,1120],[1540,720],[1600,240],[1480,-240],[1240,-640],[860,-880],[320,-900],[-260,-880],[-760,-960],[-1240,-760],[-1540,-340],[-1600,140],[-1500,640],[-1290,1080]] },
  { id: 'north', name: 'Valley Road', w: 9.5, lanes: 1, min: 6, grade: .07, smooth: 60, from: 'cityN', to: 'hwy', pts: [[-300,640],[-300,520],[-220,340],[-330,120],[-250,-120],[-120,-330],[-190,-600],[-230,-880]] },
  { id: 'east', name: 'Airfield Road', w: 9.5, lanes: 1, min: 6, grade: .07, smooth: 60, from: 'cityE', to: 'hwy', pts: [[0,940],[120,940],[330,860],[520,640],[760,520],[1080,560],[1330,520],[1570,480]] },
  { id: 'west', name: 'Harbour Road', w: 9.5, lanes: 1, min: 6, grade: .07, smooth: 60, from: 'cityW', to: 'hwy', pts: [[-700,940],[-820,940],[-980,840],[-1160,760],[-1330,660],[-1500,640]] },
  { id: 's1', name: 'Ocean Avenue', w: 13, lanes: 1, min: 6, grade: .05, smooth: 30, from: 'cityS', to: 'hwy', pts: [[-600,1240],[-600,1320],[-600,1398]] },
  { id: 's2', name: 'Marina Avenue', w: 13, lanes: 1, min: 6, grade: .05, smooth: 30, from: 'cityS', to: 'hwy', pts: [[-300,1240],[-300,1320],[-300,1402]] },
  { id: 's3', name: 'Palm Avenue', w: 13, lanes: 1, min: 6, grade: .05, smooth: 30, from: 'cityS', to: 'hwy', pts: [[0,1240],[0,1320],[0,1402]] },
  { id: 'pass', name: 'Skyline Pass', w: 9, lanes: 1, min: 6, grade: .115, smooth: 26, from: 'hwy', to: 'hwy', mountain: true, pts: [
    [-420,-890],[-450,-985],[-330,-1055],[-90,-1040],[110,-1050],[165,-1110],[80,-1160],[-140,-1165],[-330,-1185],[-385,-1250],[-300,-1305],[-60,-1290],[140,-1320],[250,-1400],[180,-1490],[230,-1580],[380,-1590],[520,-1500],[560,-1370],[500,-1250],[540,-1150],[700,-1110],[790,-1020],[790,-890]] },
  { id: 'strip', name: 'Airfield Access', w: 9, lanes: 1, min: 6, grade: .06, smooth: 30, from: 'east', to: 'none', pts: [[760,520],[790,430],[800,323]] },
];

// centripetal-ish Catmull-Rom sampled at ~step metres → {x,z} arrays with arc length
export function sampleSpline(pts, closed, step = 2) {
  const P = i => closed ? pts[(i + pts.length) % pts.length] : (i < 0 ? [2*pts[0][0]-pts[1][0], 2*pts[0][1]-pts[1][1]] : i >= pts.length ? [2*pts.at(-1)[0]-pts.at(-2)[0], 2*pts.at(-1)[1]-pts.at(-2)[1]] : pts[i]);
  const raw = [], segs = closed ? pts.length : pts.length - 1, al = .5;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i-1), p1 = P(i), p2 = P(i+1), p3 = P(i+2);
    const d = (a, b) => Math.pow(Math.hypot(a[0]-b[0], a[1]-b[1]), al) || 1e-4;
    const t0 = 0, t1 = t0 + d(p0,p1), t2 = t1 + d(p1,p2), t3 = t2 + d(p2,p3), m = 160;
    for (let k = 0; k < m; k++) {
      const t = t1 + (t2 - t1) * k / m, o = [0,0];
      for (let c = 0; c < 2; c++) {
        const A1 = (t1-t)/(t1-t0)*p0[c] + (t-t0)/(t1-t0)*p1[c], A2 = (t2-t)/(t2-t1)*p1[c] + (t-t1)/(t2-t1)*p2[c], A3 = (t3-t)/(t3-t2)*p2[c] + (t-t2)/(t3-t2)*p3[c];
        const B1 = (t2-t)/(t2-t0)*A1 + (t-t0)/(t2-t0)*A2, B2 = (t3-t)/(t3-t1)*A2 + (t-t1)/(t3-t1)*A3;
        o[c] = (t2-t)/(t2-t1)*B1 + (t-t1)/(t2-t1)*B2;
      }
      raw.push(o);
    }
  }
  raw.push(closed ? raw[0].slice() : pts.at(-1).slice());
  const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i-1] + Math.hypot(raw[i][0]-raw[i-1][0], raw[i][1]-raw[i-1][1]));
  const len = L.at(-1), n = Math.max(2, Math.round(len / step)), out = [];
  for (let i = 0, j = 0; i <= n; i++) { const s = len * i / n; while (j < L.length - 2 && L[j+1] < s) j++; const f = (s - L[j]) / ((L[j+1] - L[j]) || 1); out.push([raw[j][0] + (raw[j+1][0]-raw[j][0])*f, raw[j][1] + (raw[j+1][1]-raw[j][1])*f]); }
  return { pts: out, len, step: len / n };
}
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function vnoise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f*f*f*(f*(f*6-15)+10); g = g*g*g*(g*(g*6-15)+10); const a = h2(i,j,s), b = h2(i+1,j,s), c = h2(i,j+1,s), d = h2(i+1,j+1,s); return a + (b-a)*f + (c-a)*g + (a-b-c+d)*f*g; }
export function fbm(x, y, o = 5, s = 0) { let a = .5, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i); n += a; const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; a *= .5; } return v / n; }
export function ridged(x, y, o = 6, s = 0) { let a = .5, v = 0, n = 0, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(2 * vnoise(x, y, s + i) - 1); r *= r; v += a * r * w; n += a; w = Math.min(1, r * 1.6); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; a *= .5; } return v / n; }
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const inCity = (x, z, m = 0) => x > CITY.x0 - CITY.pad - m && x < CITY.x1 + CITY.pad + m && z > CITY.z0 - CITY.pad - m && z < CITY.z1 + CITY.pad + m;

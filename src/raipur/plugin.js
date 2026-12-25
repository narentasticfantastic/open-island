// Vite plugin: the Raipur page runs the very same game code as Open Island, loaded as a second copy with "?raipur".
// - a file src/raipur/<name>.js replaces src/<name>.js in that copy ("<name>.js?base" still reaches the original)
// - PATCH below adapts the few places in the shared files that are written for the island
// The island's own files are never changed, so Open Island stays exactly as it is.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.dirname(HERE), Q = '?raipur';
const PATCH = {
  'main.js': [
    ['new THREE.Vector3(-300, 8, 900)', 'new THREE.Vector3(START[0], 0, START[1])'], ["import { CITY, inCity } from './shared/layout.js';", "import { CITY, inCity, START } from './shared/layout.js';"],
    // money, cars and settings are shared with the island; gems, race times and cameras are kept apart
    ["...s.save }; delete this.save.shown;", "...s.save }; Object.assign(this.save, { stars: [], cams: {}, best: {}, ...this.save.raipur }); delete this.save.raipur; delete this.save.shown;"],
    ['const { shown, ...sv } = this.save; localStorage.openIsland = JSON.stringify({ save: sv, opt: this.opt });', "const { shown, stars, cams, best, ...sv } = this.save; let o = {}; try { o = JSON.parse(localStorage.openIsland || '{}').save || {}; } catch {} localStorage.openIsland = JSON.stringify({ save: { ...o, ...sv, raipur: { stars, cams, best } }, opt: this.opt });"],
    ['this.nav.pts.filter(p => Math.hypot(p[2]+300, p[3]-900) < 60 && !p[0].conn).sort((a, b) => Math.hypot(a[2]+302, a[3]-925)-Math.hypot(b[2]+302, b[3]-925))[0]', 'this.nav.start()'],
    ['this.player.put(st.x+2.5, st.y+.2, st.z, sa)', 'this.player.put(st.x+st.tz*2.4, st.y+.3, st.z-st.tx*2.4, sa)'], ['open-island-', 'raipur-'] ],
  'gfx.js': [["import { LAMP } from './shared/lamp.js';", "import { LAMP, LAMPTEX } from './shared/lamp.js';"], ['export const U = {', 'export const U = { tLamp: LAMPTEX,']],
  'real.js': [['uNight: U.uNight, uTime: U.uTime });', 'uNight: U.uNight, uTime: U.uTime, tLamp: U.tLamp });']],
  'player.js': [['? 8 : g.ground.at(x, z)', '? 0 : g.ground.at(x, z)'], ['? 8.3 :', '? .3 :'], ['? 8.35 :', '? .35 :'],
    ['if (this.pos.y < -1.35) this.pos.y = -1.35;', "if (this.pos.y < -2.55) this.pos.y = -2.55; if (this.pos.y < -1.2) { if ((this.wt = (this.wt || 0)+dt) > 3.5) { this.wt = 0; const q = g.ground.shore(this.pos.x, this.pos.z); this.put(q[0], .4, q[1], this.yaw || 0); g.ui.toast('You climbed out of the lake'); } } else this.wt = 0;"]],
  'phys.js': [['add(R.ColliderDesc.cuboid((CITY.x1-CITY.x0)/2+CITY.pad, 1, (CITY.z1-CITY.z0)/2+CITY.pad).setTranslation((CITY.x0+CITY.x1)/2, CITY.h-1, (CITY.z0+CITY.z1)/2), GR.stat);', 'for (const q of city.slabs) add(R.ColliderDesc.cuboid(q[2], 1, q[3]).setTranslation(q[0], -1, q[1]), GR.stat);'], ['o.nz = h.normal.z; o.s = 0;', 'o.nz = h.normal.z; o.s = this.g.soft(px, pz) ? 1 : 0;']],
  'veg.js': [['(c ? 8.12 : ground.at(x, z)) - .06', '-.02']],
  'traffic.js': [
    [/const CIV = \[[^\]]*\]/, "const CIV = ['autoY','suv','saloon','autoY','taxi','autoG','suv','autoY','saloon','van','autoB','pickup','suv','bus','autoY','truck','electric','saloon','autoG','ambulance']"],
    ["['police','ambulance','bus','taxi','truck'].includes(n)", "['police','ambulance','bus','taxi','truck','autoY','autoG','autoB'].includes(n)"],
    ['new Ent(n, PAINTS[Math.floor(r()*PAINTS.length)])', 'new Ent(n, F.meta[n].vis ? F.meta[n].color : PAINTS[Math.floor(r()*PAINTS.length)])'], ['const n = PARK[Math.floor(r()*PARK.length)]', 'const n = k || PARK[Math.floor(r()*PARK.length)]'],
    // India drives on the left: here it is the right turn that crosses the oncoming lane
    // more vehicles, closer together
    ['if (d > 430 ||', 'if (d > 350 ||'], [/this\.cars\.length < this\.max\b/g, 'this.cars.length < this.max*1.25'],
    ['n.turn === 1 && left < 12', 'n.turn === -1 && left < 12'], ['o.e.turn !== 1)', 'o.e.turn !== -1)'], ['c.nx?.turn !== 1)', 'c.nx?.turn !== -1)'] ],
  'people.js': [[/list: \[[^\]]*\] \};/, 'list: [] };']], // the crowd has its own models, see raipur/people.js
  'missions.js': [
    ["import { CITY, STRIP, inCity } from './shared/layout.js';", "import { CITY, STRIP, inCity } from './shared/layout.js'; import { races, cams } from './raipur/routes.js';"],
    [/const hw = g\.W\.w\.by\.hwy[\s\S]*?prize: 5000 \}\];/, 'this.races = races(g);'], [/this\.cams = \[\[hw, 900\][\s\S]*?cd: 0 \}; \}\);/, 'this.cams = cams(g);'],
    ['smoothPath(r.path, 3.2)', 'smoothPath(r.path, -1)'], ['3.2-(k%2)*1.2+k*.3', '[-2.2, .4, -1][k]'], ['sd = k%2 ? 0 : 5.2', 'sd = k%2 ? 0 : 2.7'], ['? 8 : -9', '? 0 : -9'],
    ['g.nav.V[Math.floor(R()*CITY.nx*CITY.nz)]', 'g.nav.V[Math.floor(R()*g.nav.V.length)]'], ['(R()-.5)*8; z = p[2]+(R()-.5)*8', '(R()-.5)*3; z = p[2]+(R()-.5)*3'], ['if (i < 30) {', 'if (i < 99) {'], ['x = p[2]+(R()-.5)*14; z = p[3]+(R()-.5)*14;', 'x = p[2]+(R()-.5)*3; z = p[3]+(R()-.5)*3;'], ['if (y > 3 && y < 300)', 'if (y > -1)'],
    ["if (e.name === 'taxi' && !this.race) this.g.ui.toast('Taxi: press J", "if (/^(taxi|auto)/.test(e.name) && !this.race) this.g.ui.toast((e.name === 'taxi' ? 'Taxi' : 'Auto')+': press J"], ["c?.name === 'taxi' && !this.race", "/^(taxi|auto)/.test(c?.name) && !this.race"], ["this.job && c?.name !== 'taxi'", "this.job && !/^(taxi|auto)/.test(c?.name)"],
    [/const x = CITY\.x0\+Math\.floor\(Math\.random\(\)\*CITY\.nx\)[\s\S]*?z\+5\.2\], d =/, 'const q = g.nav.pts[Math.random()*g.nav.pts.length|0], p = [q[2], q[3]], d ='], ['[CITY.x0+305, CITY.z0+240, 300]', '[60, 8, 300]'] ],
  'props.js': [ // signal posts stand on the left kerb and reach over the road from there
    ['.translate(-2.5,5.7,0)', '.translate(2.5,5.7,0)'], ['bx(.34,1.02,.26,-4.4,5.6,0,DK)', 'bx(.34,1.02,.26,4.4,5.6,0,DK)'], ['bx(.6,1.3,.03,-4.4,5.6,-.12,', 'bx(.6,1.3,.03,4.4,5.6,-.12,'], ['[[-4.4, 5.6, .14]', '[[4.4, 5.6, .14]'],
    ["import { LAMP } from './city.js';", "import { LAMP } from './city.js'; import { RT, RPH } from './raipur/props-extra.js';"], ['const T = {', 'const T = { ...RT,'], ['const PH = {', 'const PH = { ...RPH,'], ['CITY.h + .15', '(p[5] ?? .1)'],
    ['if (+k === 0 || +k === 9) { const out = +k ? 2.85 : 1.95, h = +k ? 9 : 7;', 'for (const out of +k === 12 ? [2.3, -2.3] : +k === 13 ? [2.3] : +k === 0 ? [1.95] : []) { const h = +k ? 9.42 : 7;'] ],
  'ui.js': [
    ["this.img.src = 'world/map.webp'", "this.img.src = 'raipur/map.webp'"], ['innerHeight/4096*this.mz*1.05', 'innerWidth/3600*this.mz*.98'], ['c.drawImage(this.img, -2048, -2048, 4096, 4096)', 'c.drawImage(this.img, -1190, -560, 3600, 1950)'],
    ["dot(820, 300, '#fff', 'Airfield, stunt ramps', 5);", "for (const [t, x, z] of g.W.places) dot(x, z, '#fff', t, 5);"],
    ['const sx = (P.x-R+2048)/2, sz = (P.z-R+2048)/2; c.drawImage(this.img, sx, sz, R, R,', 'const sx = P.x-R+1190, sz = P.z-R+560; c.drawImage(this.img, sx, sz, R*2, R*2,'], [/#264864/g, '#3c423b'] ],
};
const patched = (name, code, warn) => { for (const [a, b] of PATCH[name] || []) { const ok = typeof a === 'string' ? code.includes(a) : a.test(code); if (!ok) { warn(`Raipur: could not find "${String(a).slice(0, 90)}" in src/${name}`); continue; } code = typeof a === 'string' ? code.split(a).join(b) : code.replace(a, () => b); } return code; };
export default function raipur() { return { name: 'raipur-map', enforce: 'pre',
  resolveId(s, imp) { if (s.endsWith('/src/main.js'+Q)) return path.join(SRC, 'main.js')+Q; if (!imp?.endsWith(Q) || !/^\.\.?\//.test(s)) return null; const base = /\?base$/.test(s), f = path.resolve(path.dirname(imp.slice(0, -Q.length)), s.replace(/\?.*$/, '')); if (!f.startsWith(SRC+path.sep)) return null; const rel = path.relative(SRC, f), own = path.join(HERE, rel); return (!base && !f.startsWith(HERE+path.sep) && fs.existsSync(own) ? own : f)+Q; },
  load(id) { if (!id.endsWith(Q)) return null; const f = id.slice(0, -Q.length); if (!f.startsWith(SRC+path.sep)) return null; this.addWatchFile?.(f); const code = fs.readFileSync(f, 'utf8'); return { code: f.startsWith(HERE+path.sep) ? code : patched(path.relative(SRC, f), code, m => this.warn(m)), map: null, moduleType: 'js' }; } }; }

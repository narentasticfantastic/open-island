// Slow or broken connections: every game file is fetched a few at a time, and one that breaks or stops moving is asked for again.
import * as THREE from 'three';
const raw = globalThis.fetch.bind(globalThis), MAX = 14, TRIES = 5, STALL = 10000; let busy = 0; const line = [];
const slot = () => busy < MAX ? (busy++, Promise.resolve()) : new Promise(r => line.push(r)), free = () => { const n = line.shift(); n ? n() : busy--; };
async function once(input, init) { const ac = new AbortController(); let t; const beat = () => { clearTimeout(t); t = setTimeout(() => ac.abort(), STALL); }; beat();
  try { const r = await raw(input instanceof Request ? input.clone() : input, { ...init, signal: ac.signal }); beat(); if (r.status === 429 || r.status >= 500) throw new Error('HTTP '+r.status); if (!r.ok || !r.body) return r;
    const parts = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); beat(); }
    const h = new Headers(r.headers); h.delete('content-encoding'); h.delete('content-length'); return new Response(new Blob(parts, { type: h.get('content-type') || '' }), { status: r.status, statusText: r.statusText, headers: h }); } finally { clearTimeout(t); } }
export async function get(input, init) { await slot(); try { for (let i = 1; ; i++) { try { return await once(input, init); } catch (e) { if (i >= TRIES) throw new Error('a file did not load ('+(input.url || input)+')'); await new Promise(r => setTimeout(r, 400*i)); } } } finally { free(); } }
globalThis.fetch = (input, init) => { const u = new URL(input.url || input, location.href), m = (init?.method || input.method || 'GET').toUpperCase(); return u.origin === location.origin && /^http/.test(u.protocol) && m === 'GET' ? get(input, init) : raw(input, init); };
// pictures: fetched the same way, then handed to three as before
const load = THREE.ImageLoader.prototype.load; THREE.ImageLoader.prototype.load = function (url, ok, prog, bad) { const u = new URL(this.manager.resolveURL((this.path || '')+url), location.href); if (u.origin !== location.origin || !/^http/.test(u.protocol)) return load.call(this, url, ok, prog, bad);
  const im = document.createElementNS('http://www.w3.org/1999/xhtml', 'img'); this.manager.itemStart(url);
  get(u.href).then(r => { if (!r.ok) throw new Error('HTTP '+r.status+' '+url); return r.blob(); }).then(b => new Promise((y, n) => { const o = URL.createObjectURL(b); im.onload = () => { URL.revokeObjectURL(o); y(); }; im.onerror = () => { URL.revokeObjectURL(o); n(new Error('broken picture '+url)); }; im.src = o; })).then(() => { ok?.(im); this.manager.itemEnd(url); }, e => { bad?.(e); this.manager.itemError(url); this.manager.itemEnd(url); }); return im; };

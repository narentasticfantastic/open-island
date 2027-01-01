// see bake.js
import { bakeOne } from './bake.js';
self.onmessage = async ({ data }) => { // the model reader asks for pictures it does not need here
  globalThis.document ||= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  try { const r = await bakeOne(data, async () => {}); self.postMessage({ id: data.id, r }, [r.P, r.Nn, r.rest, r.uv, r.full, r.lo].map(a => a.buffer)); } catch (e) { self.postMessage({ id: data.id, bad: String(e?.stack || e) }); } };

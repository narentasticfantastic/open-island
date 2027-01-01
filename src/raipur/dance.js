// Dancing. The steps are recordings of real dancers (CMU motion capture, see CREDITS.md) and three made by hand: bhangra, nagin, thumka.
// B dances anywhere, U at a festival; again: the next step. Walking off ends it. Friends see it too.
import { clips, Body } from './fight.js'; import { haptic } from '../device.js';
export const STEPS = [['bhangra', 'Bhangra', 1.05], ['nagin', 'Nagin', 1], ['folk', 'Garba', 1], ['thumka', 'Thumka', 1], ['classical', 'Classical', 1], ['party', 'Party', 1], ['squat', 'Dhamaal', 1], ['salsa', 'Salsa', 1], ['mudra', 'Mudra', 1], ['charleston', 'Charleston', 1], ['kicks', 'Kick step', .9]];
export class Dance { constructor(g) { this.g = g; this.i = -1; this.on = 0; this.C = null; this.t = 0; }
  load() { return this.rd ||= clips('people/dance.bin').then(C => { this.C = C; }).catch(e => { console.warn('dance', e); this.rd = null; }); }
  get name() { return STEPS[this.i]?.[1]; }
  get may() { const g = this.g, P = g.player; return P.on && !P.act && P.gnd && P.pos.y > -.6 && !g.talk?.on && !g.sch?.busy && !g.fight.arm && !g.fight.out && !g.life?.eat && !g.fight.nm; }
  next(k) { const g = this.g; if (!this.on && !this.may) return; if (!this.C) { this.load().then(() => { if (this.C && !this.on) this.next(k); }); return; } this.i = k ?? (this.i+1)%STEPS.length; const [n, , r] = STEPS[this.i], B = g.fight.me; if (!B) return; if (!this.on) this.on = .001; B.play(this.C[n], { r, loop: 1, end: 1e9, bl: .28, out: .3 }); g.net?.say('ft', { d: n }); g.ui.toast(this.name); haptic.buzz(20); this.t = 0; }
  stop() { if (!this.on) return; this.on = 0; const g = this.g, B = g.fight.me, m = B?.m; if (m?.loop) { m.loop = 0; m.end = Math.min(m.C.dur, m.t+.28); if (m.end-m.t < .05) B.m = null; } g.net?.say('ft', { d: '' }); }
  // called while on foot; true: the dance moves the player now
  foot(P, dt) { const g = this.g, I = g.input, F = g.fight, B = F.me; if (!this.on) { if (I.hit?.KeyB && this.may) { I.take('KeyB'); this.next(); } if (!this.on) return false; }
    if (Math.hypot(I.fx, I.fy) > .25 || I.hit?.KeyF || I.hit?.Space || !this.may || !B.m?.loop) { this.stop(); return false; } if (I.take('KeyB')) this.next();
    this.on += dt; this.t += dt; const r = B.step(dt), c = Math.cos(P.yaw), s = Math.sin(P.yaw); P.sp = 0; P.tr = 0; F.walk(P, r[0]*c+r[1]*s, -r[0]*s+r[1]*c, dt); if ((this.w = (this.w || 0)-dt) < 0) { this.w = 2.5; g.people.watch?.(P.pos.x, P.pos.z, 2, 9, 3); } return true; }
  update(dt) { const g = this.g, L = g.life; if (this.on && !g.player.on) this.stop(); if (this.on) L.say('B', 'Next step'); const near = L.fest?.P?.d < 60; L.tone('dn', 'dhol', this.on && !near ? .34 : 0, 1); }
  remote(m, n) { const go = () => { const C = this.C?.[n]; if (!m.body) return; if (!m.fb || m.fb.p !== m.body) m.fb = new Body(m.body); const B = m.fb, r = STEPS.find(q => q[0] === n)?.[2] || 1; if (C) B.play(C, { r, loop: 1, end: 1e9, bl: .28, out: .3 }); else if (B.m?.loop) { B.m.loop = 0; B.m.end = B.m.t+.25; } }; if (n && !this.C) this.load().then(go); else go(); } }

// "What to do": every activity of the game on one page, with the reason, the reward and a button that takes you there.
import { FESTS } from './fest.js'; import { GOAL } from './festquest.js'; import { TOUCH, haptic } from '../device.js';
export const today = (d = new Date()) => ({ '0-26': 'jan26', '7-15': 'aug15' })[d.getMonth()+'-'+d.getDate()];
// [group, [name, what and why, reward, done?, go]]
const LIST = g => { const S = g.save, L = S.life ||= {}, D = S.day || { done: {}, aura: 0, days: 0 }, n = Object.keys(D.done || {}).length, F = L.fq || {}, by = (x, z, t) => () => { g.play(); g.ui.fade(() => g.travel(x, z)); t && setTimeout(() => g.ui.toast(t), 900); }, place = (re, t) => { const p = (g.W.places || []).find(q => re.test(q[0])) || g.life?.spots().find(q => re.test(q[0])); return p ? by(p[1], p[2], t) : null; }, fest = k => () => { g.play(); if (g.life.fest.k !== k) g.life.fest.pick(k); };
  return [['School', [
    ['School day', 'Fifteen stories. Every choice is remembered, and Aura decides who listens to you', 'Aura, up to School Legend', n && `${n} of 15 stories`, () => { g.toSchool(); setTimeout(() => g.sch?.day?.show(), 1500); }],
    ['The skeleton', 'Kabir needs it for one night. Do not let the guard see you', 'Rupees and a secret', 0, () => { g.toSchool(); setTimeout(() => g.ui.toast('Kabir waits at the gate'), 1500); }],
    ['School run', 'Drive the yellow bus: four stops, one bell. Gentle braking pays', '₹40 a child', S.bus?.runs && `${S.bus.runs} runs`, () => { g.toSchool(); setTimeout(() => g.ui.toast('The yellow bus stands on the road. Get in, then press J'), 1500); }],
    ['Holy Cross Shailendra Nagar', 'The big ground: Sports Day, Annual Function, 26 January, 15 August', 'Aura and medals', D.done?.sports && 'Seen', place(/Shailendra/)]]],
  ['Festivals and games', [...Object.entries(FESTS).map(([k, f]) => [f[0], GOAL[k][0], '₹'+GOAL[k][1]+' and 30 Aura', F[k] && 'Done', fest(k)]),
    ['Gully cricket', 'Two overs, one target. Watch the ball, choose the shot, time it', '₹ for every win', L.ckw && `${L.ckw} won`, () => { g.play(); g.life.ck.go(); }]]],
  ['Work and money', [
    ['Taxi and auto', 'Take any taxi or auto and press J. The faster you bring them, the bigger the tip', 'Fare and tip', 0, null],
    ['Train driver', 'Stop within two metres of the mark. Passengers cannot jump', 'Full pay for a clean stop', 0, () => g.toStation()],
    ['City bus', 'Buses wait at Bhatagaon bus stand. Get in and press J: five stops, people get in and out', '₹20 a ticket, more for gentle driving', S.city?.runs && `${S.city.runs} runs`, place(/bus stand/i, 'Get into a bus, then press J')],
    ['Errands', 'Talk to anybody. Some of them need something carried', '₹ by distance', 0, null]]],
  ['Races', g.missions.races.map(r => [r.name, `${r.km} km through ${r.n-1} gates to the finish. You against three others, or against your friends if they are in your game`, `First place ₹${r.prize.toLocaleString('en-IN')}`, S.best?.[r.id] && `Best ${S.best[r.id]/60|0}:${(S.best[r.id]%60).toFixed(1).padStart(4, '0')}`, () => g.life.track.goto(r)])],
  ['For fun', [
    ['Fly the plane', 'Full power, nose up at 240 km/h, and find the runway again', 'Up to ₹2,000 for a soft landing', 0, () => g.toPlane()],
    ['Six gupchup', 'Eat all six as fast as you can. Quick eaters run faster', 'Fast legs for two minutes', L.gup && `Best ${L.gup.toFixed(1)} s`, place(/gupchup/i)],
    ['Hidden gems', 'Forty golden gems all over Raipur. They bring you to streets nobody drives to', '₹250 for each', S.stars?.length && `${S.stars.length} of 40`, null]]]].map(([h, A]) => [h, A.filter(Boolean)]); };
export function panel(ui, el) { const g = ui.g, G = LIST(g), t = today(); const day = t ? `<button class="now" data-day="${t}"><b>Today is ${t === 'jan26' ? '26 January' : '15 August'}</b><small>${t === 'jan26' ? 'The parade starts at Holy Cross Shailendra Nagar' : 'You hoist the flag at Holy Cross Shailendra Nagar'}</small></button>` : '';
  el.innerHTML = day+G.map(([h, A], i) => `<h3>${h}</h3>`+A.map(([n, why, r, d, go], j) => `<div class="do"><p><b>${n}</b><small>${TOUCH ? why.replace(/press J/, 'tap the button') : why}</small><em>${r}${d ? ` · <i>${d}</i>` : ''}</em></p>${go ? `<button data-i="${i}" data-j="${j}">Go</button>` : ''}</div>`).join('')).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; haptic.tick(); if (b.dataset.day) { g.play(); return g.sch?.day?.play(b.dataset.day); } G[b.dataset.i][1][b.dataset.j][4]?.(); }; }

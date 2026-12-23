/* Driving school: guess first, then watch the road answer. Every answer is computed on the spot. */
import { app, show, update, setPolicy, setStart, caption, touched, back, bars, deg } from './main.js';
import { icon, NAMES } from './icons.js';
import { POLICIES } from './energy.js';
import { css } from './ramp.js';
import { save } from './postcard.js';

const line = d => `<svg viewBox="0 0 90 50" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const UP = 'M8 42 62 14M50 8l17 4-8 15', FLAT = 'M8 26H76M64 14l14 12-14 12', DOWN = 'M8 10 62 38M59 23l8 17-18 3', T = (r, y) => r.bands[2][y - 2024];
const drops = n => `<svg viewBox="0 0 90 50"><path d="M8 25H${8 + n * 74}" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M8 13V37M${8 + n * 74} 13V37" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`;

const LESSONS = [
  { ask: 'The world stops growing its emissions. Every year is a copy of 2026. The heat…', opts: [[line(UP), 'keeps rising', 1], [line(FLAT), 'levels off'], [line(DOWN), 'falls']],
    async tell() { const r = await app.ask('whatIf', { name: 'freeze' }); show(r); return { say: `${deg(T(r, 2100))} and still climbing. A bath keeps filling while the tap runs, even if you never open it wider.`, art: bath() }; } },
  { ask: 'You may turn one policy to full. Which bends the road most?', pick: true,
    async tell() { const L = await app.askSlow('levers'), best = Object.keys(L).sort((a, b) => L[a] - L[b])[0]; await setPolicy({ [best]: 1 }); return { best: Object.keys(L).filter(k => L[k] < L[best] + 0.05), say: `${NAMES[best]}, just ahead of the carbon price. No single one gets near 2°.`, art: bars(L, 0.3) }; } },
  { ask: 'Rain washes all the sulphur haze out of the sky. Nothing else changes. Earth gets…', opts: [[line(UP), 'hotter', 1], [line(FLAT), 'no change'], [line(DOWN), 'cooler']],
    async tell() { const r = await app.ask('whatIf', { name: 'noHaze' }); show(r); return { say: `Hotter by ${deg(T(r, 2040) - T(app.today, 2040), 2)} in 2040. Dirty air was acting as a parasol.`, art: parasol() }; } },
  { ask: 'Halve one gas by 2030. Which leaves 2050 cooler?', opts: [[`<b style="font-size:30px;line-height:50px;display:block">CO₂</b>`, 'from burning'], [`<b style="font-size:30px;line-height:50px;display:block">CH₄</b>`, 'methane, from cows and leaks', 1]],
    async tell() { const [m, c] = await Promise.all(['halfMethane', 'halfCO2'].map(name => app.ask('whatIf', { name }))); show(m); let y = 2050; while (y < 2100 && T(m, y) <= T(c, y)) y++; app.scene.setRibbons([{ path: c.bands[2], ink: [1, 1, 1, 0.95], width: 0.22 }]); return { say: `Methane, by a nose. It works fast and fades. Around ${y}, CO₂ overtakes, because it stays for centuries.`, art: race(m, c) }; } },
  { ask: 'Everyone gives full effort, but starts in 2047 instead of 2027. In 2100 it is hotter by…', opts: [[drops(0.12), '0.1°'], [drops(0.4), '0.4°', 1], [drops(1), '1°']],
    async tell() { const all = Object.fromEntries(POLICIES.map(k => [k, 1])), on = await app.ask('road', { policy: all, start: 2027 }), late = await app.ask('road', { policy: all, start: 2047 }); show(late); app.scene.setRibbons([{ path: on.bands[2], ink: [0.21, 0.75, 0.56, 1], width: 0.22 }]); return { say: `${deg(T(on, 2100))} becomes ${deg(T(late, 2100))}. Twenty years of waiting costs ${deg(T(late, 2100) - T(on, 2100))}, for the same work.`, art: '' }; } },
  { ask: 'Same policies, different luck with how touchy Earth is. How far apart can 2100 end?', opts: [[drops(0.1), '0.2°'], [drops(0.4), '0.6°'], [drops(1), '1.6°', 1]],
    async tell() { await setPolicy({}); const L = await app.ask('earths', { policy: {}, start: 2027 }), B = app.today.bands; app.scene.setRibbons(L.map(path => ({ path, ink: [1, 1, 1, 0.5], width: 0.07 }))); return { say: `${deg(B[4][76] - B[0][76])} between a lucky and an unlucky Earth. That is why the road gets wide.`, art: swarm(app.today.end) }; } },
  { ask: 'Your test: park at 2°. Four policies at most, and the carbon price is banned.', test: true },
];
const bath = () => `<svg class="swarm" viewBox="0 0 520 90"><path d="M150 26V66Q150 84 170 84H350Q370 84 370 66V26" fill="none" stroke="#14181b" stroke-width="6"/><path d="M154 38H366V66Q366 80 350 80H170Q154 80 154 66Z" fill="${css(2.6)}"><animate attributeName="d" dur="4s" repeatCount="indefinite" values="M154 66H366V66Q366 80 350 80H170Q154 80 154 66Z;M154 32H366V66Q366 80 350 80H170Q154 80 154 66Z"/></path><path d="M110 8H190V22" fill="none" stroke="#14181b" stroke-width="9" stroke-linejoin="round"/><path d="M190 26V60" stroke="${css(2.6)}" stroke-width="6"/></svg>`;
const parasol = () => `<svg class="swarm" viewBox="0 0 520 90"><circle cx="150" cy="22" r="14" fill="#ffc61a"/><g stroke="#ffc61a" stroke-width="5" stroke-linecap="round"><path d="M176 30 226 48M170 40 218 66"/></g><path d="M236 48Q250 24 282 34 300 18 322 34 350 30 352 50Q352 62 334 62H250Q234 62 236 48Z" fill="#9ba5aa"/><path d="M262 76H330" stroke="#14181b" stroke-width="7" stroke-linecap="round"/></svg>`;
const path = (r, x, y) => 'M' + Array.from({ length: 75 }, (_, i) => `${x(2026 + i).toFixed(1)} ${y(r.bands[2][i + 2] - app.today.bands[2][i + 2]).toFixed(1)}`).join('L');
const race = (m, c) => { const x = y => 10 + (y - 2026) / 74 * 440, y = d => 12 - d / 0.5 * 74, D = r => T(r, 2100) - T(app.today, 2100); return `<svg class="swarm" viewBox="0 0 520 90" fill="none" stroke-width="5" stroke-linecap="round"><path d="M10 12H450" stroke="#c5ced2" stroke-width="3"/><path d="${path(c, x, y)}" stroke="#14181b"/><path d="${path(m, x, y)}" stroke="#d2603a"/><g font-weight="800" font-size="16" stroke="none"><text x="458" y="${y(D(c)) + 10}" fill="#14181b">CO₂</text><text x="458" y="${y(D(m)) + 0}" fill="#b0462a">CH₄</text></g></svg>`; };
const swarm = end => { const bins = {}, x = t => 20 + (t - 1.4) / 3.6 * 480; let s = ''; for (const t of Float32Array.from(end).sort()) { const b = Math.round(x(t) / 6); bins[b] = (bins[b] || 0) + 1; s += `<circle cx="${b * 6}" cy="${74 - bins[b] * 2}" r="1.900" fill="${css(t)}"/>`; } return `<svg class="swarm" viewBox="0 0 520 90">${s}${[2, 3, 4, 5].map(t => `<text x="${x(t)}" y="88" text-anchor="middle" font-size="13" font-weight="700" fill="#14181b">${t}°</text>`).join('')}</svg>`.replace(/1\.900/g, '1.9'); };

let at = 0, marks = [], box, session = 0;
const dots = () => `<div class="dots" aria-label="Lesson ${at + 1} of ${LESSONS.length}">${LESSONS.map((_, i) => `<i class="${i === at && marks[i] === undefined ? 'now' : marks[i] === undefined ? '' : marks[i] ? 'yes' : 'no'}"></i>`).join('')}</div>`;
const foot = next => `<div class="foot">${dots()}<button class="btn quiet" data-a="quit">Leave</button>${next ? `<button class="btn" data-a="next">${next}</button>` : ''}</div>`;

async function lesson() {
  const id = ++session, L = LESSONS[at], on = () => id === session; app.scene.setRibbons([]); app.scene.setFlags([]);
  app.busy = { keepRoad: !L.test && !L.pick && !L.free, stop() { if (!L.test) { app.busy.keepRoad = false; } } };
  await setStart(2027); app.busy.keepRoad = false; await setPolicy({}); app.wheel.select('all'); if (!on()) return; const wheelBox = document.querySelector('#wheel'); wheelBox.inert = !L.test;
  if (L.test) return test(on);
  box.innerHTML = `<h2>${L.ask}</h2><div class="opts" ${L.pick ? 'style="flex-wrap:wrap"' : ''}>${L.pick ? POLICIES.map(k => `<button data-k="${k}" aria-label="${NAMES[k]}" title="${NAMES[k]}" style="flex:1 0 17%;font-size:12.5px" class="pickone">${icon(k, 34)}<div>${NAMES[k]}</div></button>`).join('') : L.opts.map((o, i) => `<button data-i="${i}">${o[0]}${o[1]}</button>`).join('')}</div>${foot()}`;
  const pick = await new Promise(r => { box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return act(b.dataset.a); if (b.dataset.i || b.dataset.k) r(b); }; });
  if (!on()) return; box.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) act(a); };
  box.querySelectorAll('.opts button').forEach(b => { b.disabled = true; }); app.busy.keepRoad = !L.pick; const a = await L.tell(); if (!on()) return;
  const right = L.pick ? a.best.includes(pick.dataset.k) : !!L.opts[pick.dataset.i][2]; marks[at] = right;
  const said = L.pick ? '' : `<div class="opts">${L.opts.map((o, i) => `<button disabled class="${o[2] ? 'right' : i == pick.dataset.i ? 'wrong' : ''}">${o[0]}${o[1]}</button>`).join('')}</div>`;
  box.innerHTML = `<h2>${right ? 'Yes. ' : 'Not quite. '}${a.say}</h2>${a.art || said}${foot('Next')}`;
}
function test(on) {
  box.innerHTML = `<h2>${LESSONS[at].ask}</h2><p class="count"></p>${foot('Hand it in')}`; const say = () => { if (!on()) return; const used = POLICIES.filter(k => Math.abs(app.policy[k]) > 0.02), t = app.road.bands[2][76], n = box.querySelector('.count'); app.wheel.limit(used.length >= 4 ? used : POLICIES.filter(k => k !== 'price')); if (n) { n.innerHTML = `${used.map(k => `<span style="display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#0b4ea2;color:#fff;margin-right:6px;vertical-align:middle">${icon(k, 20)}</span>`).join('')}<b style="margin-left:4px">${used.length} of 4, ${deg(t)}</b>`; } app.pass = used.length <= 4 && used.length > 0 && t < 2.05; requestAnimationFrame(say); };
  app.wheel.select('methane'); say();
  box.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'quit') return act('quit'); if (a !== 'next') return; session++; marks[at] = app.pass; app.wheel.limit(null); finish(); };
}
function act(a) { if (a === 'quit') return close(); if (a === 'next') { at++; lesson(); } if (a === 'retry') { at = 0; marks = []; lesson(); } if (a === 'card') licence(); if (a === 'drive') { close(true); document.querySelector('#pedal').click(); } }
function finish() {
  const n = marks.filter(Boolean).length, t = app.road.bands[2][76]; at = LESSONS.length; document.querySelector('#wheel').inert = false;
  box.innerHTML = `<h2>${marks[LESSONS.length - 1] ? `Parked at ${deg(t)}.` : `You stopped at ${deg(t)}, past the 2° sign.`} ${n} of ${LESSONS.length} right.</h2><canvas width="1200" height="720" style="width:100%;border-radius:12px;margin-top:12px;display:block"></canvas><div class="foot"><button class="btn quiet" data-a="retry">Again</button><span style="flex:1"></span><button class="btn quiet" data-a="drive">Drive it</button><button class="btn" data-a="card">Save licence</button></div>`;
  box.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) act(a); }; paint(box.querySelector('canvas'), n, t);
}
function paint(c, n, t) {
  const g = c.getContext('2d'), f = 'Overpass,Arial'; g.fillStyle = '#cfe6dc'; g.fillRect(0, 0, 1200, 720); g.fillStyle = '#00694e'; g.fillRect(0, 0, 1200, 130); g.fillStyle = '#fff'; g.font = `900 62px ${f}`; g.fillText('Planet driving licence', 48, 90);
  const v = app.scene, src = document.querySelector('#view'), e = v.earth(); v.draw(0); const k = src.width / innerWidth; g.save(); g.beginPath(); g.roundRect(48, 178, 330, 400, 18); g.clip(); g.fillStyle = '#9cc7d3'; g.fillRect(48, 178, 330, 400); const R = e.r * 1.25; g.drawImage(src, (e.x - R) * k, (e.y - R * 1.21) * k, 2 * R * k, 2.42 * R * k, 48, 178, 330, 400); g.restore();
  g.fillStyle = '#14352b'; g.font = `700 30px ${f}`; g.fillText('Parked Earth at', 430, 226); g.font = `900 170px ${f}`; g.fillText(deg(t), 420, 380); g.font = `700 30px ${f}`; g.fillText('Lessons', 430, 452);
  marks.forEach((m, i) => { g.beginPath(); g.arc(456 + i * 62, 500, 24, 0, 7); g.fillStyle = m ? '#00694e' : '#c8102e'; g.fill(); g.fillStyle = '#fff'; g.font = `900 28px ${f}`; g.textAlign = 'center'; g.fillText(m ? '✓' : '×', 456 + i * 62, 511); g.textAlign = 'left'; });
  g.fillStyle = '#14352b'; g.font = `800 34px ${f}`; g.fillText(n === LESSONS.length ? 'Class A: any planet' : n > 3 ? 'Class B: this planet, by day' : 'Class L: with an adult in the car', 430, 578); g.font = `600 24px ${f}`; g.fillText('Climate steering wheel by Amogh Sai Krishnan', 48, 672); g.fillText('Valid until 2100', 960, 672);
}
const licence = () => save(box.querySelector('canvas'), 'planet-driving-licence.png');
function close(keep) { session++; document.body.classList.remove('lessoning'); box.hidden = true; box.innerHTML = ''; document.querySelector('#wheel').inert = false; app.wheel.limit(null); app.scene.setRibbons([]); app.busy = null; if (keep) return; update(); }
export const lessons = { open() { back(); caption(''); touched(); box = document.querySelector('#lesson'); box.hidden = false; document.body.classList.add('lessoning'); at = 0; marks = []; lesson(); }, close, count: LESSONS.length };

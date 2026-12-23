import { ask, askSlow } from './model.js';
import { createScene } from './scene.js';
import { createWheel } from './wheel.js';
import { dials } from './dials.js';
import { icon, NAMES } from './icons.js';
import { css } from './ramp.js';
import { seaLevel } from './facts.js';
import { POLICIES, CARBON_PRICE, COAL_END, REMOVAL } from './energy.js';
import { lessons } from './lessons.js';
import { demo } from './demo.js';
import { drawMirror, openCheck, openLimits } from './check.js';
import { postcard } from './postcard.js';

const $ = s => document.querySelector(s), body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ZERO = Object.fromEntries(POLICIES.map(k => [k, 0]));
export const deg = (t, d = 1) => t.toFixed(d) + '°';

export const app = { policy: { ...ZERO }, start: 2027, road: null, today: null, past: null, places: [], busy: null, $, ask, askSlow, wait, ZERO };
let scene, wheel, pattern, W = 0, H = 0;

/* ---------- layout: the picture and the dashboard share one set of numbers ---------- */
function layout() {
  W = innerWidth; H = innerHeight; const phone = W <= 760, size = phone ? Math.min(W - 10, 400, H * 0.47) : Math.min(412, H * 0.46, W * 0.42), high = size * 330 / 412, dash = Math.round(high + (phone ? 58 : -4)), floor = H - dash;
  const st = document.documentElement.style; st.setProperty('--wheel', size + 'px'); st.setProperty('--dashh', dash); st.setProperty('--floor', floor);
  const R = size / 2, cx = W / 2, cy = size / 2 + 2, side = phone ? cy + 6 : dash * 0.30, brow = $('.brow'), dx = Math.sqrt(Math.max(0, R * R - (cy - side) ** 2)) + 26;
  brow.setAttribute('viewBox', `0 0 ${W} ${dash}`); const d = `M0 ${side + (phone ? 4 : 26)}Q${(cx - dx) * 0.55} ${side + 6} ${cx - dx} ${side + 4}Q${cx - dx + 20} ${side} ${cx - R * 0.86} ${cy - R * 0.62}A${R + 4} ${R + 4} 0 0 1 ${cx + R * 0.86} ${cy - R * 0.62}Q${cx + dx - 20} ${side} ${cx + dx} ${side + 4}Q${W - (cx - dx) * 0.55} ${side + 6} ${W} ${side + (phone ? 4 : 26)}`;
  const p = brow.querySelectorAll('path'); p[0].setAttribute('d', d + `V${dash}H0Z`); p[1].setAttribute('d', d);
  const arrive = phone ? { x: W / 2, y: H * 0.215, r: Math.min(W * 0.36, H * 0.185) } : { x: (W - Math.min(500, W * 0.44)) / 2, y: H * 0.47, r: Math.min(H * 0.37, W * 0.24) };
  scene?.resize(W, H, { horizon: Math.round(phone ? H * 0.345 : Math.min(H * 0.365, floor - 130)), floor: floor + 4, arrive });
  if (app.past) drawMirror($('#mirror canvas'), app.past, app.today);
}

/* ---------- what the wheel says ---------- */
const pct = v => Math.round(v * 100) + '%', in2050 = (k, r) => r.sim[k][26];
const WORDS = {
  all: p => { const m = POLICIES.reduce((s, k) => s + p[k], 0) / 10; return Math.abs(m) < 0.01 && POLICIES.every(k => Math.abs(p[k]) < 0.02) ? ['Today', 'policies we', 'have now'] : [pct(Math.abs(m)), m > 0 ? 'of full speed,' : 'rolled back,', 'all together']; },
  price: p => ['$' + Math.round(CARBON_PRICE(p.price)), 'per tonne', 'of CO₂'],
  coal: p => p.coal > 0.02 ? [String(Math.round(COAL_END(p.coal))), 'last coal', 'plant closes'] : [p.coal < -0.02 ? 'More' : 'No end', p.coal < -0.02 ? 'coal plants' : 'date for coal'],
  sunwind: (p, r) => [pct(in2050('sunwind', r) / in2050('demand', r)), 'of electricity', 'in 2050'],
  nuclear: (p, r) => [pct(in2050('nuclear', r) / in2050('demand', r)), 'of electricity', 'in 2050'],
  transport: (p, r) => [pct(in2050('ev', r)), 'of transport', 'electric, 2050'],
  heat: (p, r) => [pct(in2050('hp', r)), 'of buildings', 'electric, 2050'],
  efficiency: p => [(0.9 + (p.efficiency < 0 ? 0.4 : 1.3) * p.efficiency).toFixed(1) + '%', 'less energy', 'every year'],
  methane: (p, r) => [String(Math.round(in2050('ch4', r))), 'million tonnes', 'in 2050'],
  forest: (p, r) => { const v = in2050('land', r); return [Math.abs(v).toFixed(1), v > 0 ? 'Gt CO₂ lost' : 'Gt CO₂ soaked', 'up in 2050'].map((s, i) => i === 2 && v > 0 ? 'in 2050' : s); },
  removal: p => [REMOVAL(p.removal).toFixed(1), 'Gt CO₂ out of', 'the air in 2100'],
};
const words = () => app.road && wheel.say(...WORDS[wheel.chosen](app.policy, app.road));

/* ---------- ask the model, always for the newest wheel position ---------- */
let asking = false, stale = false;
export async function update(snap) {
  if (asking) { stale = true; return; } asking = true;
  try { do { stale = false; const r = await ask('road', { policy: app.policy, start: app.start }); if (!app.busy?.keepRoad) show(r, snap); } while (stale); } finally { asking = false; }
}
let number = 2.8;
export function show(r, snap) {
  app.road = r; scene.setRoad(r, { snap }); r.sea = seaLevel(app.past.model[1], r.bands[2]);
  const same = POLICIES.every(k => Math.abs(app.policy[k]) < 0.02) && app.start === 2027 && !app.busy?.keepRoad; scene.v.ghostGoal = same ? 0 : 0.9;
  const e = 76, B = r.bands; $('#sign span').textContent = `likely ${B[1][e].toFixed(1)} to ${B[3][e].toFixed(1)}`; if (snap) number = B[2][e];
  $('#dials').innerHTML = [dials.heat(B[2][e]), dials.sea(r.sea[e]), dials.reef(r.peak.t)].map(dialHtml).join(''); words(); mark();
  clearTimeout(show.t); show.t = setTimeout(() => { $('#live').textContent = `2100: ${B[2][e].toFixed(1)} degrees, likely ${B[1][e].toFixed(1)} to ${B[3][e].toFixed(1)}`; }, 700);
}
const dialHtml = d => `<div class="dial">${d.svg}<b>${d.big}</b><span>${d.say}</span></div>`;
const mark = () => document.querySelectorAll('.signs button').forEach(b => b.classList.toggle('on', +b.dataset.t === app.target));

export function setPolicy(p, { keepTarget } = {}) { app.policy = { ...ZERO, ...p }; if (!keepTarget) app.target = null; wheel.set(app.policy); hash(); return update(); }
const hash = () => { const v = POLICIES.map(k => Math.round(app.policy[k] * 100)); history.replaceState(null, '', v.some(Boolean) || app.start !== 2027 ? '#' + v.join('.') + (app.start !== 2027 ? '@' + app.start : '') : location.pathname + location.search); };
function readHash() { const m = location.hash.match(/^#(-?\d+(?:\.-?\d+){9})(?:@(\d{4}))?$/); if (!m) return; m[1].split('.').forEach((v, i) => { app.policy[POLICIES[i]] = clamp(+v / 100, -1, 1); }); if (m[2]) app.start = clamp(+m[2], 2027, 2047); }
export function setStart(y) { app.start = y; $('#start b').textContent = y; $('#start').classList.toggle('late', y > 2027); hash(); return update(); }
/* turn the wheel smoothly from code */
export async function steer(k, a, ms = 1400, alive = () => true) {
  wheel.select(k); const from = k === 'all' ? POLICIES.reduce((s, q) => s + app.policy[q], 0) / 10 : app.policy[k]; if (calm.matches) ms = 0;
  const t0 = performance.now(); let f = 0;
  while (f < 1 && alive()) { f = ms ? clamp((performance.now() - t0) / ms) : 1; wheel.setTurn(from + (a - from) * (f * f * (3 - 2 * f))); await new Promise(requestAnimationFrame); }
}
export function caption(text) { const c = $('#caption'); if (!text) { c.hidden = true; return; } c.textContent = text; c.hidden = false; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
export const touched = () => body.classList.add('touched');

/* ---------- the drive ---------- */
let trip = 0;
function moments(r) {
  const s = r.sim, L = [], yr = f => { for (let i = 3; i < 77; i++) if (f(i)) return 2024 + i; }, add = (y, t) => { if (y && y > 2027 && y < 2098) L.push([y, t]); };
  for (const d of [1.5, 2, 2.5, 3]) add(r.cross[d], `${deg(d)} passed in ${r.cross[d]}`);
  add(yr(i => s.sunwind[i] > s.demand[i] / 2), 'Sun and wind make half of all electricity'); add(yr(i => s.coal[i] < 20), 'The last coal plant closes');
  add(r.zero, `Net zero in ${r.zero}`); if (r.peak.year < 2094) add(r.peak.year, 'The hottest point. Now it cools'); add(yr(i => s.ev[i] > 0.5), 'Half of all transport is electric');
  L.sort((a, b) => a[0] - b[0]); return L.filter((m, i) => !i || m[0] - L[i - 1][0] > 1.5 || /passed|zero/.test(m[1]));
}
export async function drive(alive = () => true) {
  if (body.classList.contains('driving')) { trip++; return arrive(); }
  const id = ++trip, on = () => id === trip && alive(), r = app.road, list = moments(r); touched(); body.classList.add('driving'); $('#pedal span').textContent = 'Skip'; let t = 0, last = performance.now(), y = 2026; caption('');
  if (!calm.matches) while (y < 2095 && on()) {
    await new Promise(requestAnimationFrame); const now = performance.now(), dt = Math.min(0.4, (now - last) / 1000); last = now; t += dt;
    const v = Math.min(5.4, 0.6 + t * 2.4); y += v * dt; scene.v.year = y; $('#sign small').textContent = Math.floor(y); number = scene.roadMid(y);
    if (on() && list.length && y > list[0][0] - 3) caption(list.shift()[1]);
  }
  if (on()) { caption(''); await arrive(); }
}
async function arrive() {
  const id = ++trip, r = app.road; caption(''); body.classList.remove('driving'); body.classList.add('arrived'); $('#pedal span').textContent = 'Drive'; $('#dash').inert = true;
  let t = 0, last = performance.now(); const from = scene.v.arrive; scene.v.spin[1] = 0.3;
  if (!calm.matches) while (t < 1 && id === trip) { await new Promise(requestAnimationFrame); const now = performance.now(); t = Math.min(1, t + (now - last) / 1900); last = now; scene.v.arrive = Math.max(from, t); }
  if (id !== trip) return; scene.v.arrive = 1; const e = 76, m = r.bands[2][e], box = $('#arrival');
  box.innerHTML = `<div class="num" style="color:${css(Math.min(m, 3.2))}">${deg(m)}</div><p>warmer in 2100, likely ${r.bands[1][e].toFixed(1)} to ${r.bands[3][e].toFixed(1)}</p>
    <div class="row">${[dials.heat(m), dials.sea(r.sea[e]), dials.reef(r.peak.t)].map(dialHtml).join('')}</div><div id="work"></div>
    <div class="btns"><button class="btn go" data-a="again">Drive again</button><button class="btn" data-a="card">Save postcard</button><button class="btn quiet" data-a="learn">Lessons</button></div>
    <now-you-know><p>The heat follows the total we have ever burned, not this year’s smoke.</p><p>Closing coal warms the world a little before it cools it: its haze was shading us.</p><p>No single policy parks us at 2°. It takes most of them together.</p></now-you-know>`;
  box.hidden = false; box.scrollTop = 0; box.onclick = ev => { const a = ev.target.closest('[data-a]')?.dataset.a; if (a === 'again') back(); if (a === 'card') postcard(app, scene); if (a === 'learn') { back(); lessons.open(); } };
  pinPlace(app.places.find(p => p[0] === 'Bengaluru')); scene.v.spinVel = 0; scene.v.goSpin = [77.6 / 57.3 - 0.25, 0.28];
  const used = POLICIES.some(k => Math.abs(app.policy[k]) > 0.02);
  if (used) { const s = await askSlow('shares', { policy: app.policy, start: app.start }); if (id !== trip) return; $('#work').innerHTML = `<h2>What did the work</h2>${bars(s)}`; }
}
export function bars(s, unit = 0.55) { const L = Object.entries(s).sort((a, b) => a[1] - b[1]), big = Math.max(unit * 0.4, ...L.map(x => Math.abs(x[1]))); return `<div class="bars">${L.map(([k, v]) => `<div class="share" title="${NAMES[k]}"><span class="ic">${icon(k, 19)}</span><i class="${v > 0.004 ? 'hot' : ''}" style="width:${(Math.abs(v) / big * 58).toFixed(1)}%"></i><b>${Math.abs(v) < 0.005 ? '0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2)}°</b></div>`).join('')}</div>`; }
export function back() { trip++; body.classList.remove('arrived', 'driving'); $('#pedal span').textContent = 'Drive'; $('#dash').inert = false; $('#arrival').hidden = true; $('#pin').hidden = true; scene.v.pin = null; scene.v.arrive = 0; scene.v.year = 2026; scene.v.spinVel = 0.05; scene.v.goSpin = null; $('#sign small').textContent = '2100'; caption(''); }

/* ---------- the Earth ---------- */
function pinPlace(p) { if (p) { scene.v.pin = p; const at = i => pattern[i + (Math.floor(((p[3] + 360) % 360) / 2) + Math.min(89, Math.floor((p[2] + 90) / 2)) * 180)] / 64, w = app.road.bands[2][76]; $('#pin b').textContent = p[0]; $('#pin span').textContent = '+' + deg(at(0) * w); $('#pin').hidden = false; } }
function nearest(lat, lon) { let best = null, d0 = 9; for (const p of app.places) { const d = Math.hypot(p[2] - lat, (((p[3] - lon + 540) % 360) - 180) * Math.cos(lat / 57.3)); if (d < d0) { d0 = d; best = p; } } return best; }
function globe() {
  const c = $('#view'); let g = null;
  c.addEventListener('pointerdown', e => { if (!scene.earthPick(e.clientX, e.clientY)) return; c.setPointerCapture(e.pointerId); g = { x: e.clientX, y: e.clientY, far: 0 }; scene.v.hold = true; scene.v.goSpin = null; });
  c.addEventListener('pointermove', e => { if (!g) { c.style.cursor = scene.earthPick(e.clientX, e.clientY) ? 'grab' : ''; return; } const R = scene.earth().r, dx = e.clientX - g.x, dy = e.clientY - g.y; g.far += Math.abs(dx) + Math.abs(dy); scene.v.spin[0] -= dx / R; scene.v.spin[1] = clamp(scene.v.spin[1] + dy / R, -1.3, 1.3); g.x = e.clientX; g.y = e.clientY; });
  const up = e => { if (!g) return; scene.v.hold = false; if (g.far < 7) { const q = scene.earthPick(e.clientX, e.clientY), p = q && nearest(q.lat, q.lon); if (p) pinPlace(p); } g = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
}

/* ---------- every frame ---------- */
let last = 0, slow = 0, frames = 0;
export function frame(now) {
  const raw = (now - last) / 1000 || 0.016, dt = Math.min(0.05, raw); last = now; const v = scene.v, r = app.road;
  if (v.goSpin && !v.hold) { const f = calm.matches ? 1 : 1 - Math.exp(-dt * 2.6); let d = v.goSpin[0] - v.spin[0]; d -= Math.round(d / 6.2831853) * 6.2831853; v.spin[0] += d * f; v.spin[1] += (v.goSpin[1] - v.spin[1]) * f; }
  v.sway += ((-wheel.turn) * 0.6 - v.sway) * (1 - Math.exp(-dt * 5)); scene.draw(dt);
  if (r) { if (!body.classList.contains('driving')) { number += (r.bands[2][76] - number) * (calm.matches ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(number - r.bands[2][76]) < 0.004) number = r.bands[2][76]; } const s = deg(number); if ($('#sign strong').textContent !== s) $('#sign strong').textContent = s; }
  if (v.pin) { const p = scene.earthPoint(v.pin[2], v.pin[3]), el = $('#pin'); el.style.transform = `translate(${p.x}px,${p.y - 16}px) translate(-50%,-100%)`; el.style.opacity = p.front ? 1 : 0; }
  // keep it smooth on slow graphics: drop resolution, never content
  if (!document.hidden && raw < 1) { frames++; slow += raw > 0.024 ? 1 : 0; if (frames === (raw > 0.08 ? 20 : 90) || frames > 90) { if (slow > frames * 0.66 && scene.quality > 0.4) scene.setQuality(scene.quality * 0.8); frames = slow = 0; } }
}

async function start() {
  try {
    const bin = async u => { const r = await fetch(u); if (!r.ok) throw new Error('missing ' + u); return new Uint8Array(await r.arrayBuffer()); }, img = new Image(); img.src = 'data/land.png';
    const [g, places, past] = await Promise.all([bin('data/globe.bin'), fetch('data/places.json').then(r => r.json()), ask('past'), img.decode(), document.fonts.load('800 40px Overpass').catch(() => {})]);
    pattern = g; Object.assign(app, { places, past });
    scene = app.scene = createScene($('#view'), { pattern, land: img });
    wheel = app.wheel = createWheel($('#wheel'), {
      onTurn(p) { app.policy = p; app.target = null; words(); hash(); update(); }, onGrab() { touched(); if (app.busy?.stop) app.busy.stop(); }, onPick(k, hand) { words(); if (hand) { touched(); if (app.busy?.stop) app.busy.stop(); const c = `${NAMES[k]}`; caption(c); clearTimeout(caption.t); caption.t = setTimeout(() => { if ($('#caption').textContent === c) caption(''); }, 1400); } },
    });
    layout(); app.today = await ask('road', { policy: {}, start: 2027 }); scene.v.today = app.today.bands[2]; readHash(); wheel.set(app.policy); $('#start b').textContent = app.start; $('#start').classList.toggle('late', app.start > 2027); layout();
    if (POLICIES.some(k => app.policy[k]) || app.start > 2027) await update(true); else show(app.today, true);
    globe(); addEventListener('resize', layout); $('#pedal').onclick = () => { if (app.busy?.stop) app.busy.stop(); drive(); };
    $('#mirror').onclick = () => openCheck(app); $('#limits').onclick = () => openLimits(app); $('#lessons').onclick = () => { app.busy?.stop?.(); lessons.open(); }; $('#demo').onclick = () => demo();
    $('#start').onclick = () => { touched(); setStart(app.start >= 2047 ? 2027 : app.start + 5); };
    $('.signs').onclick = async e => { const t = +e.target.dataset?.t; if (!t) return; touched(); app.busy?.stop?.(); app.target = t; mark(); const a = await askSlow('autopilot', { target: t }); if (app.target !== t) return; wheel.select('all'); const from = { ...app.policy }, t0 = performance.now(); setStart(2027);
      for (let f = 0; f < 1;) { f = calm.matches ? 1 : clamp((performance.now() - t0) / 1100); const q = f * f * (3 - 2 * f); app.policy = Object.fromEntries(POLICIES.map(k => [k, from[k] + (a.level - from[k]) * q])); wheel.set(app.policy); words(); update(); await new Promise(requestAnimationFrame); if (app.target !== t) return; }
      hash(); const c = a.reached ? `${deg(t)}: everything at ${Math.round(Math.abs(a.level) * 100)}%` : `No road gets below ${deg(a.best)}`; caption(c); setTimeout(() => { if ($('#caption').textContent === c) caption(''); }, 3200); };
    addEventListener('keydown', e => { if (e.key === 'Escape') { if (body.classList.contains('arrived') || body.classList.contains('driving')) back(); app.busy?.stop?.(); } });
    body.classList.remove('loading'); const loop = t => { if (!document.hidden && !app.frozen) frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    if (new URLSearchParams(location.search).has('demo')) demo();
    window.wheelApp = app;
  } catch (e) { console.error(e); $('#loading').innerHTML = `<span>${/WebGL/.test(e.message) ? e.message : 'The climate model did not load. Check the connection and reload.'}</span>`; }
}
start();

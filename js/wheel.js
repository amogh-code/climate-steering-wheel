/* The steering wheel. Left is cooler, right is hotter, for one policy or for all ten together. */
import { ICONS, NAMES } from './icons.js';
import { POLICIES } from './energy.js';
const LOCK = 135, NSVG = 'http://www.w3.org/2000/svg', RING = 172;
const ORDER = [...POLICIES.slice(0, 5), 'all', ...POLICIES.slice(5)];
const clamp = (x, a = -1, b = 1) => x < a ? a : x > b ? b : x;

export function createWheel(host, { onTurn, onPick, onGrab }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, a, p, html) => { const e = document.createElementNS(NSVG, t); for (const k in a) e.setAttribute(k, a[k]); if (html) e.innerHTML = html; p?.append(e); return e; };
  const svg = el('svg', { viewBox: '-206 -206 412 330', class: 'wheel' }, host);
  el('defs', {}, svg, `<radialGradient id="rim" cx="0" cy="0" r="122" gradientUnits="userSpaceOnUse"><stop offset=".80" stop-color="#0b0d0f"/><stop offset=".87" stop-color="#3b4248"/><stop offset=".93" stop-color="#22272b"/><stop offset="1" stop-color="#07090a"/></radialGradient>
    <linearGradient id="spoke" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#555d64"/><stop offset="1" stop-color="#23282c"/></linearGradient>`);
  const icons = el('g', {}, svg), items = {};
  ORDER.forEach((k, i) => {
    const a = (180 - i * 18) * Math.PI / 180, x = Math.cos(a) * RING, y = -Math.sin(a) * RING, r = 25;
    const g = el('g', { class: 'policy', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, tabindex: 0, role: 'button', 'aria-label': NAMES[k], 'data-k': k }, icons);
    g.innerHTML = `<title>${NAMES[k]}</title><circle r="30" fill="transparent"/><circle class="track" r="${r + 2.5}"/><path class="arc"/><circle class="disc" r="${r - 2}"/><g transform="translate(-13.5 -13.5) scale(1.125)" class="pic">${ICONS[k]}</g>`;
    items[k] = { g, arc: g.querySelector('.arc') };
    const pick = () => select(k, true); g.addEventListener('click', pick); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  const turn = el('g', { class: 'turn', tabindex: 0, role: 'slider', 'aria-label': 'Steering wheel', 'aria-valuemin': -100, 'aria-valuemax': 100 }, svg);
  turn.innerHTML = `<circle r="136" fill="transparent"/><g class="spin"><path d="M-104 -12 L-40 -22 L-40 26 L-103 14Z M104 -12 L40 -22 L40 26 L103 14Z M-15 40 L15 40 L11 105 L-11 105Z" fill="url(#spoke)"/><circle r="110" fill="none" stroke="url(#rim)" stroke-width="22"/><circle r="117.5" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="1.5"/>
    <g fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.5">${[-150, -120, -60, -30, 30, 60, 120, 150].map(a => `<path transform="rotate(${a})" d="M0 -121V-99"/>`).join('')}</g><path d="M-8.5 -121.2 A121.5 121.5 0 0 1 8.5 -121.2 L7 -98.8 A99 99 0 0 0 -7 -98.8Z" fill="#ffc61a"/></g>
    <circle r="55" fill="#15191c"/><circle r="52" class="hub"/><text class="big" y="-1"></text><text class="unit" y="16"></text><text class="unit two" y="29"></text>`;
  const spin = turn.querySelector('.spin'), big = turn.querySelector('.big'), unit = turn.querySelectorAll('.unit');

  let chosen = 'all', levels = Object.fromEntries(POLICIES.map(k => [k, 0])), from = { ...levels }, a0 = 0, shown = 0, speed = 0, target = 0, frame = 0, last = 0, grip = null;
  const mean = () => POLICIES.reduce((s, k) => s + levels[k], 0) / 10;
  const anchor = () => { from = { ...levels }; a0 = mean(); };
  const value = () => chosen === 'all' ? target : levels[chosen];

  function move(now) {
    const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016); last = now;
    for (let i = 0; i < 4; i++) { speed += ((target - shown) * 190 - speed * 15) * dt / 4; shown += speed * dt / 4; }
    if (calm.matches || Math.abs(target - shown) < 4e-4 && Math.abs(speed) < 4e-3) { shown = target; speed = 0; frame = 0; last = 0; } else frame = requestAnimationFrame(move);
    spin.setAttribute('transform', `rotate(${(-shown * LOCK).toFixed(2)})`);
  }
  const go = () => { if (!frame) frame = requestAnimationFrame(move); };
  function arcs() {
    for (const k in items) {
      const v = k === 'all' ? mean() : levels[k], a = clamp(v) * 359, r = 27.5, e = -a * Math.PI / 180;
      items[k].arc.setAttribute('d', Math.abs(v) < 0.01 ? '' : `M0 ${-r}A${r} ${r} 0 ${Math.abs(a) > 180 ? 1 : 0} ${v > 0 ? 0 : 1} ${(Math.sin(e) * r * 1).toFixed(2)} ${(-Math.cos(e) * r).toFixed(2)}`);
      items[k].arc.setAttribute('class', v > 0 ? 'arc cool' : 'arc hot'); items[k].g.setAttribute('aria-pressed', k === chosen); items[k].g.classList.toggle('on', k === chosen);
    }
    turn.setAttribute('aria-valuenow', Math.round(value() * 100)); turn.setAttribute('aria-valuetext', `${NAMES[chosen]}: ${Math.round(value() * 100)}`);
  }
  function setTurn(a, quiet) {
    a = clamp(a); if (Math.abs(a) < 0.025) a = 0; target = a;
    if (chosen === 'all') for (const k of POLICIES) levels[k] = a >= a0 ? (a0 >= 1 ? 1 : from[k] + (1 - from[k]) * (a - a0) / (1 - a0)) : (a0 <= -1 ? -1 : from[k] + (-1 - from[k]) * (a0 - a) / (a0 + 1));
    else levels[chosen] = a;
    arcs(); go(); if (!quiet) onTurn({ ...levels }, chosen);
  }
  function select(k, byHand) { chosen = k; anchor(); target = k === 'all' ? a0 : levels[k]; arcs(); go(); onPick(k, byHand); }
  const angleOf = e => { const m = svg.getScreenCTM(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return Math.atan2(p.y, p.x) * 57.29578; };
  turn.addEventListener('pointerdown', e => { if (host.inert) return; e.preventDefault(); turn.setPointerCapture(e.pointerId); if (chosen === 'all') anchor(); grip = { a: angleOf(e), v: target * -LOCK, id: e.pointerId }; host.classList.add('held'); onGrab(); });
  turn.addEventListener('pointermove', e => { if (!grip || e.pointerId !== grip.id) return; const a = angleOf(e); let d = a - grip.a; d -= Math.round(d / 360) * 360; grip.a = a; grip.v = clamp(grip.v + d, -LOCK - 12, LOCK + 12); setTurn(-grip.v / LOCK); });
  const drop = () => { grip = null; host.classList.remove('held'); }; turn.addEventListener('pointerup', drop); turn.addEventListener('pointercancel', drop);
  turn.addEventListener('keydown', e => {
    const step = { ArrowLeft: 0.1, ArrowDown: 0.1, ArrowRight: -0.1, ArrowUp: -0.1, PageUp: -0.3, PageDown: 0.3 }[e.key];
    if (step) { e.preventDefault(); onGrab(); setTurn(Math.round((target + step) * 100) / 100); } else if (e.key === 'Home') setTurn(1); else if (e.key === 'End') setTurn(-1);
  });
  svg.addEventListener('wheel', e => { e.preventDefault(); onGrab(); setTurn(target - Math.sign(e.deltaY) * 0.04); }, { passive: false });
  arcs();
  return {
    select, setTurn, get chosen() { return chosen; }, get turn() { return shown; }, items, el: turn,
    set(p) { for (const k of POLICIES) levels[k] = clamp(p[k] || 0); anchor(); target = chosen === 'all' ? a0 : levels[chosen]; arcs(); go(); },
    say(a, b = '', c = '') { big.textContent = a; big.setAttribute('class', 'big' + (a.length > 6 ? ' long' : '')); unit[0].textContent = b; unit[1].textContent = c; },
    limit(allowed) { for (const k in items) items[k].g.classList.toggle('off', !!allowed && !allowed.includes(k)); },
  };
}

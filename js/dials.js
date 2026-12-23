/* The three pictures on the dashboard: heat, sea, reef. */
import { heatTimes, coralLeft } from './facts.js';
const person = `<circle cx="0" cy="-60.5" r="6.5"/><path d="M-9 -50Q-9 -53 -6 -53H6Q9 -53 9 -50V-30Q9 -27.500 6.700 -27.500 5 -27.500 5 -30V-45H4.300V-2.500Q4.300 0 2.300 0 .4 0 .4 -2.500V-26H-.4V-2.500Q-.4 0 -2.300 0 -4.300 0 -4.300 -2.500V-45H-5V-30Q-5 -27.500 -6.700 -27.500 -9 -27.500 -9 -30Z"/>`.replace(/\.(\d)00/g, '.$1');
const BRANCH = [];
(function grow(x, y, a, l, d) { const x2 = x + Math.sin(a) * l, y2 = y - Math.cos(a) * l; BRANCH.push([x, y, x2, y2, d]); if (d < 4) { grow(x2, y2, a - 0.42 - 0.07 * d, l * 0.76, d + 1); grow(x2, y2, a + 0.38 + 0.05 * d, l * 0.79, d + 1); } })(0, 0, 0, 17, 0);
const TIPS = BRANCH.filter(b => b[4] === 4).length;
export const dials = {
  heat(t) {
    const n = heatTimes(t), full = 10; let s = '';
    for (let i = 0; i < full; i++) { const x = (i % 5) * 16 - 32, y = Math.floor(i / 5) * 18 - 9, f = Math.max(0, Math.min(1, n - i)); s += `<circle cx="${x}" cy="${y}" r="6.500" fill="#4b5258"/><circle cx="${x}" cy="${y}" r="${(6.5 * Math.sqrt(f)).toFixed(2)}" fill="#ffc61a"/>`; }
    return { svg: `<svg viewBox="-44 -30 88 60">${s}</svg>`.replace(/6\.500/g, '6.5'), big: `${n.toFixed(1)}×`, say: 'extreme heat' };
  },
  sea(m) {
    const px = m * 100 / 170 * 67;
    return { svg: `<svg viewBox="-44 -70 88 74"><g fill="#e9eef0">${person}</g><path d="M-44 ${-px}Q-33 ${-px - 3} -22 ${-px}T0 ${-px}T22 ${-px}T44 ${-px}V4H-44Z" fill="#3aa0c9" fill-opacity=".82"/></svg>`, big: `${Math.round(m * 100)} cm`, say: 'higher sea' };
  },
  reef(t) {
    const left = coralLeft(t), alive = Math.round(left / 100 * TIPS + (left > 0.5 ? 0.3 : 0)); let k = 0;
    return { svg: `<svg viewBox="-44 -66 88 68" fill="none" stroke-linecap="round">${BRANCH.map(b => { const ok = b[4] === 4 ? k++ % TIPS < alive : alive > 6; return `<path d="M${b.slice(0, 2).map(v => v.toFixed(1))}L${b.slice(2, 4).map(v => v.toFixed(1))}" stroke="${ok ? '#f0719b' : '#cfd4d6'}" stroke-width="${5.5 - b[4]}"/>`; }).join('')}</svg>`, big: left < 1.5 ? '1%' : `${Math.round(left)}%`, say: 'reefs alive' };
  },
};

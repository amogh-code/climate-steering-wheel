/* A postcard from the year you steered to, painted from what is on the screen. */
import { css } from './ramp.js';
import { ICONS } from './icons.js';
import { POLICIES } from './energy.js';
export function save(canvas, name) { canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); }
const pic = (k, colour) => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); const d = document.createElement('div'); d.innerHTML = `<svg viewBox="0 0 24 24" width="96" height="96" color="${colour}">${ICONS[k].replace(/var\(--on,(#\w+)\)/g, '$1')}</svg>`; i.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(d.firstChild)); });
export async function paintCard(app, scene) {
  const W = 1500, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), v = scene.v, keep = { arrive: v.arrive, year: v.year }, src = document.querySelector('#view'), size = [innerWidth, innerHeight], r = app.road, m = r.bands[2][76];
  // the road, photographed without the dashboard
  const f = '"Overpass",Arial,sans-serif'; v.arrive = 0; v.year = 2026; scene.resizeFor(1408, 908); scene.draw(0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(src, 46, 46, 1408, 908); Object.assign(v, keep); scene.resizeFor(...size, true); scene.draw(0);
  g.save(); g.beginPath(); g.rect(46, 46, 1408, 908); g.clip(); const sh = g.createLinearGradient(0, 640, 0, 960); sh.addColorStop(0, '#0000'); sh.addColorStop(1, '#000b'); g.fillStyle = sh; g.fillRect(0, 600, W, 400); g.restore();
  g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.font = `900 92px ${f}`; g.fillStyle = '#fff'; g.strokeStyle = '#14181b'; g.lineWidth = 14; g.strokeText('Greetings from 2100', 88, 158); g.fillText('Greetings from 2100', 88, 158);
  g.font = `900 210px ${f}`; g.lineWidth = 18; const s = m.toFixed(1) + '°'; g.strokeText(s, 84, 900); g.fillStyle = css(Math.min(m, 3)); g.fillText(s, 84, 900); const w = g.measureText(s).width;
  g.font = `800 34px ${f}`; g.fillStyle = '#fff'; g.fillText(`likely ${r.bands[1][76].toFixed(1)} to ${r.bands[3][76].toFixed(1)}`, 104 + w, 900);
  let x = 110 + w; for (const k of POLICIES) { const p = app.policy[k]; g.globalAlpha = 1; g.beginPath(); g.arc(x + 32, 812, 32, 0, 7); g.fillStyle = Math.abs(p) < 0.02 ? '#59656c' : '#0b4ea2'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); const i = await pic(k, '#fff'); if (i) g.drawImage(i, x + 12, 792, 40, 40); if (Math.abs(p) > 0.02) { g.beginPath(); g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = p > 0 ? '#35c08e' : '#ff4d5e'; g.arc(x + 32, 812, 38, -Math.PI / 2, -Math.PI / 2 - p * 6.28, p > 0); g.stroke(); } x += 86; }
  g.textAlign = 'right'; g.font = `700 22px ${f}`; g.fillStyle = '#fff'; g.fillText('Climate steering wheel by Amogh Sai Krishnan', 1428, 930); return c;
}
export async function postcard(app, scene) { save(await paintCard(app, scene), `postcard-2100-${app.road.bands[2][76].toFixed(1)}.png`); }

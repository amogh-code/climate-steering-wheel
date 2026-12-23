import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { climate, past, json } from './setup.mjs'; import { windowMean, bands } from '../js/climate.js'; import { PUBLISHED, seaLevel } from '../js/facts.js';
const ref = JSON.parse(fs.readFileSync(new URL('./fair-reference.json', import.meta.url)));
const run = k => { const s = json.scenarios[k]; return climate.run(s.from, s, s.from === 2015 ? past.at2015 : past.at2024); };

test('the port matches the official FaIR code within 0.01 °C', () => {
  let worst = 0; for (const k in ref.T) { const r = run(k); ref.years.forEach((y, i) => ref.members.forEach((m, j) => { worst = Math.max(worst, Math.abs(r.T[(y - r.from) * r.n + m] - ref.T[k][i][j])); })); }
  console.log('  largest difference', worst.toFixed(4)); assert.ok(worst < 0.01);
});
test('all five IPCC scenarios land inside the published range', () => { for (const [k, name, , lo, hi] of PUBLISHED.ipcc) { const [m] = windowMean(run(k), 2081, 2100, [50]); assert.ok(m >= lo && m <= hi, `${name}: ${m}`); } });
test('the hottest scenarios miss the IPCC best estimate by no more than the page admits (0.4 °C)', () => { for (const [k, name, mid] of PUBLISHED.ipcc) { const [m] = windowMean(run(k), 2081, 2100, [50]); assert.ok(Math.abs(m - mid) < 0.45, `${name}: ${m} against ${mid}`); } });
test('recent warming matches the thermometers', () => {
  const M = bands(past.T, past.ny, past.n, [50])[0], mean = (f, a, b) => { let s = 0; for (let y = a; y <= b; y++) s += f(y); return s / (b - a + 1); };
  const model = mean(y => M[y - 1750], 2004, 2023), seen = mean(y => json.observed.T[y - 1850], 2004, 2023); console.log('  2004-2023 model', model.toFixed(2), 'measured', seen.toFixed(2)); assert.ok(Math.abs(model - seen) < 0.1);
});
test('sea level follows the IPCC medians within 5 cm and the measured rise', () => {
  const M = bands(past.T, past.ny, past.n, [50])[0], want = { ssp119: 0.38, ssp126: 0.44, ssp245: 0.56, ssp370: 0.68, ssp585: 0.77 };
  for (const k in want) { const r = run(k), t = bands(r.T, r.ny, r.n, [50])[0], hist = Float32Array.from(M); t.forEach((v, i) => { if (2015 + i < 2024) hist[265 + i] = v; }); const s = seaLevel(hist, t.slice(9, 86)); assert.ok(Math.abs(s[76] - want[k]) < 0.05, `${k}: ${s[76]}`); if (k === 'ssp245') assert.ok(Math.abs(s[1] - 0.074) < 0.01, 'measured rise to 2025: ' + s[1]); }
});

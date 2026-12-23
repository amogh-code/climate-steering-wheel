import test from 'node:test'; import assert from 'node:assert/strict';
import { world, temps, all, base } from './setup.mjs'; import { POLICIES } from '../js/energy.js'; import { SCENARIOS } from '../js/scenarios.js';
const end = (p, o) => temps(world(p, o))[0][76], now = end({});

test('today, all-out and rollback stay near the published anchors', () => { const a = end(all(1)), r = end(all(-1)); console.log('  today', now.toFixed(2), 'all-out', a.toFixed(2), 'rollback', r.toFixed(2)); assert.ok(Math.abs(now - 2.85) < 0.1); assert.ok(Math.abs(a - 1.6) < 0.1); assert.ok(Math.abs(r - 3.3) < 0.1); });
test('every policy cools at full and never cools when undone', () => { for (const k of POLICIES) { assert.ok(end({ [k]: 1 }) < now - 0.02, k); assert.ok(end({ [k]: -1 }) > now - 0.005, k + ' undone'); } });
test('turning further is never worse', () => { let last = 9; for (let a = -1; a <= 1.001; a += 0.25) { const t = end(all(a)); assert.ok(t <= last + 0.01, `${a}: ${t} after ${last}`); last = t; } });
test('nothing goes negative or breaks', () => { for (const p of [all(1), all(-1), {}, { nuclear: 1, sunwind: 1 }, { removal: 1 }, { coal: 1, sunwind: -1 }]) { const s = world(p); for (const k of ['coal', 'gas', 'sunwind', 'nuclear', 'hydro', 'demand', 'ch4', 'transport', 'buildings', 'industry']) for (const v of s[k]) assert.ok(Number.isFinite(v) && v >= 0, k); for (let i = 0; i < 77; i++) { const sum = s.coal[i] + s.gas[i] + s.sunwind[i] + s.hydro[i] + s.nuclear[i]; assert.ok(Math.abs(sum - s.demand[i]) < s.demand[i] * 0.02, `power adds up in ${2024 + i}: ${sum} / ${s.demand[i]}`); } } });

test('every answer in the lessons is true in the model', () => {
  const T = k => temps(SCENARIOS[k](world()))[0], b = temps(world())[0], y = n => n - 2024;
  const f = T('freeze'); assert.ok(f[76] > f[y(2050)] && f[y(2050)] > f[y(2030)], 'frozen emissions keep warming');
  const h = T('noHaze'); assert.ok(h[y(2040)] - b[y(2040)] > 0.1, 'less haze is hotter');
  const m = T('halfMethane'), c = T('halfCO2'); assert.ok(m[y(2050)] < c[y(2050)], 'methane wins in 2050'); assert.ok(c[76] < m[76], 'CO2 wins by 2100');
  const late = end(all(1), { start: 2047 }) - end(all(1)); assert.ok(late > 0.3 && late < 0.5, 'waiting costs about 0.4');
  const w = temps(world(), [5, 95]); assert.ok(Math.abs(w[1][76] - w[0][76] - 1.6) < 0.1, 'spread about 1.6');
  const one = POLICIES.map(k => [end({ [k]: 1 }), k]).sort((a, b) => a[0] - b[0]); assert.equal(one[0][1], 'methane'); assert.equal(one[1][1], 'price'); assert.ok(one[0][0] > 2.2, 'no single policy gets near 2');
  const coal = temps(world({ coal: 1 }))[0]; assert.ok(coal[y(2035)] > b[y(2035)] && coal[76] < b[76], 'closing coal warms first, then cools');
  assert.ok(end({ sunwind: 1, efficiency: 1, methane: 1, removal: 1 }) < 2.05, 'the driving test can be passed');
});

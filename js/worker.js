/* Runs the climate off the main thread. Every question is one message: {id, ask, ...} -> {id, answer}. */
import { createClimate, bands, windowMean } from './climate.js';
import { START, NY, POLICIES, simulate } from './energy.js';
import { SCENARIOS } from './scenarios.js';

const PS = [5, 17, 50, 83, 95], LAST = NY - 1;
let climate, past, medium, base, few;

const ready = (async () => {
  const [json, bin] = await Promise.all([fetch('../data/climate.json').then(r => r.json()), fetch('../data/members.bin').then(r => r.arrayBuffer())]);
  climate = createClimate(json, bin); past = climate.spinup();
  const M = json.scenarios.M; medium = { e: M.e, fgas: M.fgas, ods: M.ods, eesc: M.eesc, high: json.scenarios.H.fgas };
  base = simulate({}, { medium });
  // 41 versions spread evenly over the full range of 2100 outcomes stand in for all 841 when hundreds of runs are needed
  const t = final(world({}, 0)), order = [...t.keys()].sort((a, b) => t[a] - t[b]);
  few = Array.from({ length: 41 }, (_, i) => order[Math.round((i + 0.5) / 41 * (order.length - 1))]);
})();

const world = (p, start) => simulate(p, { medium, base, ...(start ? { start } : {}) });
const run = (sim, opt = {}) => climate.run(START, sim, past.at2024, opt);
const final = (sim, pick) => { const r = run(sim, { pick }); return r.T.slice(LAST * r.n, (LAST + 1) * r.n); };
const median = a => { const s = Float32Array.from(a).sort(), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };

function road(sim, extra) {
  const r = run(sim), B = bands(r.T, r.ny, r.n, PS), end = r.T.slice(LAST * r.n), mid = B[2];
  const net = Array.from(sim.co2, (v, i) => v + sim.land[i]), zero = net.findIndex(v => v <= 0);
  let top = 0; mid.forEach((v, i) => { if (v > mid[top]) top = i; });
  const cross = {}; for (const d of [1.5, 2, 2.5, 3]) { const i = mid.findIndex(v => v >= d); cross[d] = i < 0 ? null : START + i; }
  const keep = {}; for (const k of ['coal', 'gas', 'sunwind', 'hydro', 'nuclear', 'land', 'removed', 'co2', 'ch4', 'demand', 'ev', 'hp']) keep[k] = Float32Array.from(sim[k]);
  return { bands: B, end, sim: keep, net: Float32Array.from(net), ppm: bands(r.ppm, r.ny, r.n, [50])[0], zero: zero < 0 ? null : START + zero, peak: { year: START + top, t: mid[top] }, cross, ...extra };
}

const ASK = {
  past() {
    const j = climate.json, m = bands(past.T, past.ny, past.n, [5, 50, 95]);
    return { from: past.from, model: m, observed: j.observed, ppm: bands(past.ppm, past.ny, past.n, [50])[0], members: past.n };
  },
  road: ({ policy, start }) => road(world(policy, start)),
  whatIf: ({ name }) => road(SCENARIOS[name](world({}, 0))),
  /* the paths of a few single Earths under one set of policies, coolest to hottest */
  earths({ policy, start }) {
    const r = run(world(policy, start)), pick = Array.from({ length: 60 }, (_, i) => Math.floor((i * 0.6180339887 % 1) * r.n));
    return pick.map(m => Float32Array.from({ length: r.ny }, (_, i) => r.T[i * r.n + m]));
  },
  /* what each policy alone does at full lock */
  levers() {
    const zero = median(final(world({}, 0)));
    return Object.fromEntries(POLICIES.map(k => [k, median(final(world({ [k]: 1 }, 0))) - zero]));
  },
  /* fair shares of a joint result (Shapley value): each policy's average effect over every order of adding them */
  shares({ policy, start }) {
    const on = POLICIES.filter(k => Math.abs(policy[k] || 0) > 0.02), n = on.length; if (!n) return {};
    const value = new Float64Array(1 << n);
    for (let s = 0; s < 1 << n; s++) { const p = {}; on.forEach((k, i) => { if (s >> i & 1) p[k] = policy[k]; }); const t = final(world(p, start), few.filter((_, i) => i % 3 === 1)); value[s] = t.reduce((a, b) => a + b) / t.length; }
    const f = [1]; for (let i = 1; i <= n; i++) f[i] = f[i - 1] * i;
    const bits = s => { let c = 0; while (s) { c += s & 1; s >>= 1; } return c; }, out = {};
    on.forEach((k, i) => { let sum = 0; for (let s = 0; s < 1 << n; s++) if (!(s >> i & 1)) { const c = bits(s); sum += f[c] * f[n - 1 - c] / f[n] * (value[s | 1 << i] - value[s]); } out[k] = sum; });
    // 14 versions gave the split; scale it so the parts add up to the full 841-version result
    const whole = median(final(world(policy, start))) - median(final(world({}, 0))), got = value[value.length - 1] - value[0], k = Math.abs(got) > 0.02 ? whole / got : 1;
    for (const p in out) out[p] *= k;
    return out;
  },
  /* steer everything together until the road ends on target */
  autopilot({ target }) {
    const t = a => median(final(world(Object.fromEntries(POLICIES.map(k => [k, a]))), few));
    const best = t(1), worst = t(-1);
    if (target < best) return { level: 1, reached: false, best }; if (target > worst) return { level: -1, reached: false, best: worst };
    let lo = -1, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (t(m) > target) lo = m; else hi = m; }
    return { level: (lo + hi) / 2, reached: true };
  },
  /* the same climate engine on the published scenarios, straight from their published emissions */
  check() {
    const S = climate.json.scenarios, out = {};
    for (const k in S) {
      const old = S[k].from === 2015, r = climate.run(S[k].from, S[k], old ? past.at2015 : past.at2024, {});
      out[k] = old ? windowMean(r, 2081, 2100, PS) : bands(r.T, r.ny, r.n, PS).map(b => b[2100 - S[k].from]);
    }
    return out;
  },
};

onmessage = async ({ data }) => {
  try { await ready; postMessage({ id: data.id, answer: ASK[data.ask](data) }); }
  catch (e) { postMessage({ id: data.id, error: String(e && e.message || e) }); }
};

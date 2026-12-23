/* The human half: ten policies -> what the world burns, builds, farms and plants -> emissions, 2024 to 2100.
   One world, one-year steps. Things wear out and are replaced, so nothing changes overnight.
   A policy level runs from -1 (undo what exists) through 0 (today's policies) to +1 (the fastest pace
   that published scenarios or past build-outs support). Start values are the 2025 world:
   Global Carbon Budget 2026 for CO2, Ember for electricity, CMIP7 history for the other gases. */

export const START = 2024, END = 2100, NY = END - START + 1;
export const POLICIES = ['price', 'coal', 'sunwind', 'nuclear', 'transport', 'heat', 'efficiency', 'methane', 'forest', 'removal'];

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
/* value of a setting that has a rollback, a today and an all-out value */
const tri = (p, back, now, max) => p < 0 ? mix(now, back, -p) : mix(now, max, p);

export const W = {                       // the 2025 world
  gen: { coal: 10472, gas: 7763, sunwind: 5492, hydro: 5235, nuclear: 2812 },   // TWh, gas includes oil
  ef: { coal: 0.97, gas: 0.47 },                                                // tCO2 per MWh
  co2: { transport: 8.35, buildings: 3.0, industry: 11.45, process: 1.89, flaring: 0.46 },  // GtCO2 outside power plants
  coalShare: { transport: 0, buildings: 0.17, industry: 0.44 },
  full: { transport: 9600, buildings: 4100, industry: 25800 },                  // TWh if all of that fuel use went electric
  ch4: { coal: 40, oilgas: 80, farm: 150, waste: 72, fires: 22 },               // Mt
};
export const CARBON_PRICE = p => tri(p, 0, 6, 250);        // $ per tonne, reached over 20 years
export const COAL_END = p => 2040 + (1 - p) * 60;          // year the last coal plant closes
export const REMOVAL = p => 9 * Math.max(0, p);            // GtCO2 a year by 2100

const lerpTable = T => y => { let i = 1; while (i < T.length - 1 && y > T[i][0]) i++; const [a, b] = [T[i - 1], T[i]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); };
export const population = lerpTable([[2024, 8.16], [2030, 8.57], [2040, 9.19], [2050, 9.66], [2060, 10.0], [2070, 10.2], [2084, 10.29], [2100, 10.18]]);  // billions, UN 2024 medium

export function simulate(policy, o = {}) {
  const L = k => clamp(policy[k] ?? 0, -1, 1), y0 = o.start ?? 2027, medium = o.medium, base = o.base;
  const growth = o.growth ?? 0;                         // -1 slower, +1 faster economy
  const A = () => new Float64Array(NY);
  const out = { e: {}, coal: A(), gas: A(), sunwind: A(), hydro: A(), nuclear: A(), demand: A(), price: A(), co2: A(), power: A(), transport: A(), buildings: A(), industry: A(), other: A(),
    land: A(), removed: A(), ev: A(), hp: A(), coalUse: A(), oilgasUse: A(), ch4: A(), fgas: A() };
  let gdp = 1, eff = { transport: 1, buildings: 1, industry: 1, plain: 1 }, el = { transport: 0.015, buildings: 0.10, industry: 0.06 }, clean = 0;
  let spare = 1, V = W.gen.sunwind, N = W.gen.nuclear, H = W.gen.hydro, coalFrac = W.gen.coal / (W.gen.coal + W.gen.gas), pace = 850;
  const el0 = { ...el }, coal25 = W.gen.coal;
  const known = { co2: [38.65, 39.0], land: [3.75, 3.65] };       // 2024 and 2025 have already happened

  for (let i = 0; i < NY; i++) {
    const y = START + i, t = Math.max(0, y - 2025), on = r => smooth((y - y0 + 1) / r);   // how far a policy has taken hold after r years
    const live = k => L(k);
    const price = mix(6, CARBON_PRICE(live('price')), clamp((y - y0 + 1) / 20)), dp = price - 6;
    if (y > 2025) {
      const perHead = mix(0.0215, 0.0125, clamp((y - 2025) / 60)) + growth * 0.006;
      gdp *= (1 + perHead) * population(y) / population(y - 1);
      const more = tri(live('efficiency'), -0.004, 0, 0.013) * on(8) * (y > 2075 ? 0.4 : 1);
      eff.transport *= 1 - (0.0085 + more); eff.buildings *= 1 - (0.0095 + more); eff.industry *= 1 - (0.0090 + more); eff.plain *= 1 - (0.0045 + more * 0.8);
      // what share of NEW cars, boilers and furnaces is electric; the stock follows as old ones wear out
      const push = clamp(dp / 250);
      const sales = {
        transport: mix(mix(0.12, 0.48, smooth((y - 2025) / 30)), tri(live('transport'), 0.14, mix(0.12, 0.48, smooth((y - 2025) / 30)), 0.96), on(live('transport') > 0 ? 13 : 6)),
        buildings: mix(mix(0.14, 0.42, smooth((y - 2025) / 30)), tri(live('heat'), 0.14, mix(0.14, 0.42, smooth((y - 2025) / 30)), 0.98), on(live('heat') > 0 ? 13 : 6)),
        industry: mix(mix(0.09, 0.28, smooth((y - 2025) / 35)), tri(live('heat'), 0.08, mix(0.09, 0.28, smooth((y - 2025) / 35)), 0.88), on(live('heat') > 0 ? 20 : 6)),
      };
      sales.transport += (0.94 - sales.transport) * push * 0.60; sales.buildings += (0.98 - sales.buildings) * push * 0.75; sales.industry += (0.85 - sales.industry) * push * 0.70;
      el.transport += (sales.transport - el.transport) / 16; el.buildings += (sales.buildings - el.buildings) / 20; el.industry += (sales.industry - el.industry) / 26;
      clean += (clamp(push * 0.75 + Math.max(0, live('heat')) * 0.35 * on(20), 0, 0.9) - clean) / 22;       // clean fuels and capture where a plug is not enough
      // sun and wind: how fast we can build, and how much the grid can take
      const shutting = Math.max(0, live('coal')) * on(5);                  // closing coal pulls new sun and wind in behind it
      pace *= 1 + mix(0.004, tri(live('sunwind'), -0.022, 0.004, 0.085), on(3)) + push * 0.065 + shutting * 0.022; pace = clamp(pace, 200, 3200);
      if (spare > 0.01) N = Math.max(0, N + mix(42, tri(live('nuclear'), -70, 42, 330), on(live('nuclear') > 0 ? 18 : 5)));   // no fossil power left to replace: stop building
      H = Math.min(H + 60, 8200);
    }
    const act = { transport: gdp ** 0.60, buildings: gdp ** 0.34, industry: gdp ** 0.52 };
    const fuelPrice = { transport: 430, buildings: 230, industry: 120 }, reply = { transport: 0.40, buildings: 0.32, industry: 0.28 };
    const lag = smooth((y - y0) / 14), use = {}, fuel = {};
    let need = 31272 * gdp ** 0.86 * eff.plain * (1 + dp * 0.45 / 110) ** (-0.25 * lag);
    for (const s in act) {
      use[s] = act[s] * eff[s] * (1 + dp / fuelPrice[s]) ** (-reply[s] * lag);
      fuel[s] = W.co2[s] * use[s] * (1 - el[s]) / (1 - el0[s]) * (s === 'industry' ? 1 - clean : 1 - clean * 0.25);
      need += W.full[s] * use[s] * Math.max(0, el[s] - el0[s]) + (s === 'transport' ? 500 * use[s] : 0);
    }
    const machines = REMOVAL(L('removal')) * smooth((y - Math.max(y0, 2030)) / (2100 - Math.max(y0, 2030)) * 1.12);
    need += machines * 1500;                            // 1,500 TWh for each billion tonnes pulled out of the air
    if (y <= 2025) need = y === 2024 ? 30930 : 31774;
    if (y > 2025) {
      const share = tri(live('sunwind'), 0.50, 0.64, 0.86), cap = mix(0.64, share, on(20)) + clamp(dp / 250) * 0.20 + Math.max(0, live('coal')) * 0.06 * on(15);
      const room = Math.max(0, Math.min(cap, 0.93) * need - V);
      V = Math.max(0, V + Math.min(pace, room / 5));
    } else if (y === 2024) V = 4653; else V = W.gen.sunwind;
    if (V + H + N > need) V = Math.max(0, need - H - N);
    const left = Math.max(0, need - V - H - N); spare = left / need;
    // coal against gas: a carbon price costs coal twice as much; closing dates override the market
    const lean = 0.30 - 0.022 * (dp * 0.55) - 0.012 * t + (live('coal') < 0 ? -live('coal') * 0.25 * on(10) : 0);
    coalFrac += (1 / (1 + Math.exp(-lean)) - coalFrac) / 9;
    let coal = left * (y <= 2025 ? W.gen.coal / (W.gen.coal + W.gen.gas) : coalFrac);
    let keep = 1;
    if (live('coal') > 0) { const shut = COAL_END(live('coal')) + Math.max(0, y0 - 2027); keep = clamp((shut - y) / (shut - y0 + 1)); if (y < y0) keep = 1; coal = Math.min(coal, coal25 * keep); }
    const gas = left - coal;
    const tidy = 1 - 0.002 * t;                          // plants slowly get more efficient
    const pw = (coal * W.ef.coal + gas * W.ef.gas) / 1000 * tidy * (1 - clean * 0.35);
    // closing coal reaches factories too, more slowly
    const indCoal = live('coal') > 0 ? 1 - (1 - keep) * 0.5 * live('coal') : live('coal') < 0 ? 1 - live('coal') * 0.12 * on(10) : 1;
    const indShift = (1 - W.coalShare.industry) + W.coalShare.industry * (indCoal + (1 - indCoal) * 0.55);
    fuel.industry *= indShift;
    const process = W.co2.process * gdp ** 0.22 * (1 - clean * 0.8);
    const oilgas = (gas * W.ef.gas / 1000 * tidy + fuel.transport + fuel.buildings * (1 - W.coalShare.buildings) + fuel.industry * 0.56 / indShift * 1) / (W.gen.gas * W.ef.gas / 1000 + W.co2.transport + W.co2.buildings * 0.83 + W.co2.industry * 0.56);
    const coalUse = (coal * W.ef.coal / 1000 * tidy + fuel.buildings * W.coalShare.buildings + fuel.industry * W.coalShare.industry * indCoal / indShift) / (W.gen.coal * W.ef.coal / 1000 + W.co2.buildings * 0.17 + W.co2.industry * 0.44);
    const cut = (max, worse, r) => { const p = L('methane'); return p >= 0 ? 1 - p * max * on(r) : 1 - p * worse * on(8); };
    const flaring = W.co2.flaring * oilgas * cut(0.9, 0.15, 12);
    let burn = pw + fuel.transport + fuel.buildings + fuel.industry + process + flaring;
    // land: clearing slows by itself a little; policy ends it, then lets forest grow back, which fills up as trees mature
    const grown = smooth((y - y0) / 28), old = smooth((y - y0 - 35) / 50);
    const clearing = 3.65 * mix(1, 0.42, smooth((y - 2025) / 75)), f = L('forest');
    let land = f >= 0 ? clearing * (1 - f * on(10)) - f * 3.4 * grown * (1 - 0.35 * old) : clearing + (-f) * 2.2 * on(8);
    if (y <= 2025) { burn = known.co2[i]; land = known.land[i]; }
    const people = population(y) / population(2025), diet = 1 + 0.10 * clamp((y - 2025) / 40);
    const ch4 = (W.ch4.coal * coalUse + W.ch4.oilgas * oilgas) * cut(0.80, 0.15, 14) + W.ch4.farm * people * diet * cut(0.38, 0.04, 22) + W.ch4.waste * people * mix(1, 1.22, clamp(t / 40)) * cut(0.65, 0.05, 20) + W.ch4.fires * (1 - Math.max(0, f) * 0.3 * on(15));
    Object.entries({ coal, gas, sunwind: V, hydro: H, nuclear: N, demand: need, price, co2: burn - machines, power: pw, transport: fuel.transport, buildings: fuel.buildings, industry: fuel.industry, other: process + flaring,
      land, removed: machines, ev: el.transport, hp: el.buildings, coalUse, oilgasUse: oilgas, ch4 }).forEach(([k, v]) => { out[k][i] = v; });
  }
  if (medium) finish(out, medium, base || out, L, y0);
  return out;
}

/* Gases we do not model from the ground up follow the published CMIP7 Medium scenario, scaled by how much
   fuel this world burns compared with the same world on today's policies. */
const FUEL_PART = { Sulfur: [0.52, 0.33], BC: [0.12, 0.25], OC: [0.03, 0.05], NH3: [0.01, 0.02], NOx: [0.25, 0.52], VOC: [0.04, 0.42], CO: [0.12, 0.25] };
function finish(o, medium, base, L, y0) {
  const n = NY, E = o.e, M = medium.e, arr = f => Float64Array.from({ length: n }, (_, i) => f(i));
  E['CO2 FFI'] = o.co2; E['CO2 AFOLU'] = o.land; E.CH4 = o.ch4;
  const p = L('methane'), f = Math.max(0, L('forest')), on = (i, r) => smooth((START + i - y0 + 1) / r);
  E.N2O = arr(i => M.N2O[i] * (p >= 0 ? 1 - 0.36 * p * on(i, 22) : 1 - 0.06 * p * on(i, 10)));
  for (const k in FUEL_PART) { const [c, g] = FUEL_PART[k]; E[k] = arr(i => M[k][i] * (1 - c - g + c * o.coalUse[i] / Math.max(base.coalUse[i], 1e-6) + g * o.oilgasUse[i] / Math.max(base.oilgasUse[i], 1e-6)) * (k === 'OC' || k === 'CO' || k === 'BC' ? 1 - 0.06 * f * on(i, 15) : 1)); }
  const now = medium.fgas[1];
  o.fgas = arr(i => { const m = medium.fgas[i]; return p >= 0 ? m * (1 - 0.6 * p * on(i, 25)) : mix(m, medium.high[i], -p * on(i, 10)); });
  o.ods = medium.ods; o.eesc = medium.eesc;
}

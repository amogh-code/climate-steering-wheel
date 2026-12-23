/* What-if worlds the driving lessons use. Each takes a finished simulate() result and bends one thing. */
import { START } from './energy.js';
const shift = (sim, change) => ({ ...sim, e: Object.fromEntries(Object.entries(sim.e).map(([k, v]) => [k, change[k] ? v.map((x, i) => change[k](x, START + i, v)) : v])) });
const at = (v, year) => v[year - START];
const ramp = (y, a, b) => Math.max(0, Math.min(1, (y - a) / (b - a)));

export const SCENARIOS = {
  /* every gas stays exactly at its 2026 rate */
  freeze: s => { const hold = (x, y, v) => y > 2026 ? at(v, 2026) : x; return shift(s, Object.fromEntries(Object.keys(s.e).map(k => [k, hold]))); },
  /* CO2 alone goes to zero by 2030, the rest carries on */
  stopCO2: s => { const f = (x, y) => x * (1 - ramp(y, 2026, 2030)); return shift(s, { 'CO2 FFI': f, 'CO2 AFOLU': f }); },
  /* the sun-blocking sulphur haze is washed out of the sky by 2030, and nothing else changes */
  noHaze: s => shift(s, { Sulfur: (x, y) => x * (1 - 0.9 * ramp(y, 2026, 2030)) }),
  halfMethane: s => shift(s, { CH4: (x, y) => x * (1 - 0.5 * ramp(y, 2026, 2030)) }),
  halfCO2: s => { const f = (x, y) => x * (1 - 0.5 * ramp(y, 2026, 2030)); return shift(s, { 'CO2 FFI': f, 'CO2 AFOLU': f }); },
};

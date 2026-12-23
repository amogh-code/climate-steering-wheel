import fs from 'node:fs'; import { createClimate, bands } from '../js/climate.js'; import { simulate, START, POLICIES } from '../js/energy.js';
const at = f => new URL('../data/' + f, import.meta.url), b = fs.readFileSync(at('members.bin'));
export const json = JSON.parse(fs.readFileSync(at('climate.json'))), climate = createClimate(json, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), past = climate.spinup();
const M = json.scenarios.M; export const medium = { e: M.e, fgas: M.fgas, ods: M.ods, eesc: M.eesc, high: json.scenarios.H.fgas }, base = simulate({}, { medium });
export const world = (p = {}, o = {}) => simulate(p, { medium, base, ...o });
export const temps = (sim, ps = [50]) => { const r = climate.run(START, sim, past.at2024, {}); return bands(r.T, r.ny, r.n, ps); };
export const all = v => Object.fromEntries(POLICIES.map(k => [k, v]));

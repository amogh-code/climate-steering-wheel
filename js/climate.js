/* The climate half. A line-for-line port of FaIR 2.2 (Leach et al. 2021, Smith et al. 2024):
   emissions -> concentrations -> forcing -> temperature, run for 841 calibrated versions of the Earth.
   Every version fits the measured record; their spread is the uncertainty shown on the road. */

const P = { r0: 0, rU: 1, rT: 2, rA: 3, c0: 4, sCO2: 5, sCH4: 6, sN2O: 7, sMinor: 8, ari: 9, shape: 18, aci: 21, o3: 22,
  h2o: 28, land: 29, volc: 30, sun: 31, lapsi: 32, ebm: 33, lambda: 50, kDeep: 51, eps: 52, ecs: 53, tcr: 54, width: 55 };
const EESC = 'Equivalent effective stratospheric chlorine';
const S = 16;                         // floats of carried state per version
export const FIRST = 1750;
const HEAT = 4 * Math.PI * 6371e3 ** 2 * 31556925.216 / 1e21;   // W/m2 for a year -> zettajoules

export function createClimate(json, buffer) {
  const par = new Float32Array(buffer), n = json.members, C = json.const;
  if (par.length !== n * P.width) throw new Error('members.bin does not match climate.json');
  const base = new Float64Array(n);   // each version's own 1850-1900 mean
  const D = json.driven, B = D.map(k => C.baseE[k]);
  const [aS, aB, aO] = [4, 5, 6];

  function start() {
    const st = new Float64Array(n * S);
    for (let m = 0; m < n; m++) { st[m * S + 7] = C.ch4.c0; st[m * S + 8] = C.n2o.c0; st[m * S + 9] = C.eesc0; }
    return st;
  }

  /* Steps every version (or only `pick`) from year `from`, one year per entry in e[*].
     Returns temperature at each year's middle, relative to 1850-1900. */
  function run(from, input, state, opt = {}) {
    const { e, ods, fgas, eesc } = input, ny = e['CH4'].length, E = D.map(k => e[k]);
    const pick = opt.pick, nm = pick ? pick.length : n, keep = opt.keep;
    const T = new Float32Array(ny * nm), ppm = new Float32Array(ny * nm), heat = new Float32Array(ny * nm);
    const F = opt.forcing ? new Float32Array(ny * nm) : null, end = keep ? new Float64Array(state.length) : null;
    const ch4out = opt.forcing ? new Float32Array(ny * nm) : null, bound = opt.bounds ? new Float32Array((ny + 1) * nm) : null;
    const a = C.co2.a, tau = C.co2.tau, sens = C.ch4sens, vol = json.volcanic, sol = json.solar, off = from - FIRST;
    const dN = Math.exp(-1 / (C.n2o.alpha * C.n2o.tau)), gN = C.n2o.alpha * C.n2o.tau * (1 - dN);
    const { a1, b1, c1, d1, a2, b2, c2, d2, a3, b3, d3 } = MEINSHAUSEN;
    const s1 = Math.sqrt(C.ch4.ref), s2 = Math.sqrt(C.n2o.ref);
    const fl = Math.log(0.01), lg = x => Math.max(x > 0 ? Math.log(x) : fl, fl);
    // chemistry that does not depend on the version
    const chem = new Float64Array(ny);
    for (let i = 0; i < ny; i++) chem[i] = lg(1 + (E[8][i] - B[8]) * sens.NOx) + lg(1 + (E[9][i] - B[9]) * sens.VOC);

    for (let j = 0; j < nm; j++) {
      const m = pick ? pick[j] : j, p = m * P.width, q = m * S;
      let x0 = state[q], x1 = state[q + 1], x2 = state[q + 2], x3 = state[q + 3], cum = state[q + 4], cumL = state[q + 5];
      let bM = state[q + 6], cM = state[q + 7], cN = state[q + 8], cE = state[q + 9], bN = state[q + 10];
      let z = state[q + 11], T1 = state[q + 12], T2 = state[q + 13], T3 = state[q + 14], ohc = state[q + 15];
      const r0 = par[p], rU = par[p + 1], rT = par[p + 2], rA = par[p + 3], c0 = par[p + 4], ref = C.co2.ref;
      const sC = par[p + 5], sM = par[p + 6], sN = par[p + 7], sX = par[p + 8], g = p + P.ari, h = p + P.shape, o = p + P.o3, k = p + P.ebm;
      const top = ref - b1 / (2 * a1), aHigh = d1 - b1 * b1 / (4 * a1);
      const fCO2 = (c, n2) => (c <= ref ? d1 : c > top ? aHigh : d1 + a1 * (c - ref) ** 2 + b1 * (c - ref)) * Math.log(c / ref) + c1 * n2 * Math.log(c / ref);
      const q0m = Math.sqrt(C.ch4.c0), q0n = Math.sqrt(C.n2o.c0), q0c = Math.sqrt(c0);
      const off1 = fCO2(c0, q0n) * sC, off2 = (a3 * q0m + b3 * q0n + d3) * (q0m - s1) * sM, off3 = (a2 * q0c + b2 * q0n + c2 * q0m + d2) * (q0n - s2) * sN;
      const hS = par[h], hB = par[h + 1], hO = par[h + 2], aci = par[p + P.aci];
      const cloud0 = Math.log(1 + hS * B[aS] + hB * B[aB] + hO * B[aO]);
      const lam = par[p + P.lambda], kd = par[p + P.kDeep], eps = par[p + P.eps], b0 = base[m];
      if (bound) bound[j] = T1;
      for (let i = 0; i < ny; i++) {
        const air = x0 + x1 + x2 + x3;
        let iirf = r0 + rU * (cum - air) + rT * T1 + rA * air; if (iirf > 100) iirf = 100;
        const al = C.co2.g0 * Math.exp(iirf / C.co2.g1);
        const aM = Math.exp(chem[i] + lg(1 + (cM - C.ch4.c0) * sens.CH4) + lg(1 + (cN - C.n2o.c0) * sens.N2O)
          + lg(1 + (cE - C.eesc0) * sens[EESC]) + Math.log(Math.max(1 + T1 * sens.T, fl)));
        const ec = E[0][i] + E[1][i]; cum += ec; cumL += E[1][i];
        let L = al * tau[0], d = Math.exp(-1 / L); x0 = a[0] * ec * L * (1 - d) + x0 * d;
        L = al * tau[1]; d = Math.exp(-1 / L); x1 = a[1] * ec * L * (1 - d) + x1 * d;
        L = al * tau[2]; d = Math.exp(-1 / L); x2 = a[2] * ec * L * (1 - d) + x2 * d;
        L = al * tau[3]; d = Math.exp(-1 / L); x3 = a[3] * ec * L * (1 - d) + x3 * d;
        const cC = c0 + C.co2.ppm * (x0 + x1 + x2 + x3);
        L = aM * C.ch4.tau; d = Math.exp(-1 / L); bM = (E[2][i] - B[2]) * L * (1 - d) + bM * d; cM = C.ch4.c0 + C.ch4.ppb * bM;
        bN = (E[3][i] - B[3]) * gN + bN * dN; cN = C.n2o.c0 + C.n2o.ppb * bN;
        cE = eesc[i];
        const qC = Math.sqrt(cC), qM = Math.sqrt(cM), qN = Math.sqrt(cN), dM = cM - C.ch4.c0, dNN = cN - C.n2o.c0, dE = cE - C.eesc0;
        const ghg = fCO2(cC, qN) * sC - off1 + (a3 * qM + b3 * qN + d3) * (qM - s1) * sM - off2
          + (a2 * qC + b2 * qN + c2 * qM + d2) * (qN - s2) * sN - off3 + (ods[i] + fgas[i]) * sX;
        const eS = E[aS][i], eB = E[aB][i], eO = E[aO][i];
        const direct = par[g] * (eB - B[aB]) + par[g + 1] * (eO - B[aO]) + par[g + 2] * (eS - B[aS]) + par[g + 3] * (E[8][i] - B[8])
          + par[g + 4] * (E[9][i] - B[9]) + par[g + 5] * (E[7][i] - B[7]) + par[g + 6] * dM + par[g + 7] * dNN + par[g + 8] * dE;
        const cloud = aci * (Math.log(1 + hS * eS + hB * eB + hO * eO) - cloud0);
        const o3 = par[o] * dM + par[o + 1] * dNN + par[o + 2] * dE + par[o + 3] * (E[10][i] - B[10]) + par[o + 4] * (E[9][i] - B[9]) + par[o + 5] * (E[8][i] - B[8]) + C.o3T * T1;
        const rest = par[p + P.lapsi] * C.lapsi * (eB - B[aB]) + par[p + P.h2o] * C.h2o * dM + par[p + P.land] * C.landuse * cumL + par[p + P.sun] * sol[off + i + 1];
        const v = par[p + P.volc] * vol[off + i + 1], f = ghg + direct + cloud + o3 + rest, fe = f + v * C.volcEff;
        const u1 = par[k + 1] * z + par[k + 2] * T1 + par[k + 3] * T2 + par[k + 4] * T3 + par[k + 14] * fe;
        const u2 = par[k + 5] * z + par[k + 6] * T1 + par[k + 7] * T2 + par[k + 8] * T3 + par[k + 15] * fe;
        const u3 = par[k + 9] * z + par[k + 10] * T1 + par[k + 11] * T2 + par[k + 12] * T3 + par[k + 16] * fe;
        z = par[k] * z + par[k + 13] * fe;
        const w = i * nm + j; T[w] = (T1 + u1) / 2 - b0; ppm[w] = cC;
        T1 = u1; T2 = u2; T3 = u3;
        ohc += (f + v - lam * T1 + (1 - eps) * kd * (T2 - T3)) * HEAT; heat[w] = ohc;
        if (F) { F[w] = f + v; ch4out[w] = cM; }
        if (bound) bound[w + nm] = T1;
      }
      if (end) end.set([x0, x1, x2, x3, cum, cumL, bM, cM, cN, cE, bN, z, T1, T2, T3, ohc], q);
    }
    return { from, ny, n: nm, T, ppm, heat, F, ch4: ch4out, end, bound };
  }

  /* 1750 to the end of 2023, keeping the state at the start of 2015 (where the IPCC scenarios begin) and 2024. */
  function spinup() {
    const h = json.history, cut = (a, b) => ({ e: Object.fromEntries(D.map(k => [k, h.e[k].slice(a, b)])), ods: h.ods.slice(a + 1, b + 1), fgas: h.fgas.slice(a + 1, b + 1), eesc: h.eesc.slice(a + 1, b + 1) });
    const A = run(FIRST, cut(0, 265), start(), { keep: true, bounds: true });
    for (let m = 0; m < n; m++) {
      let s = (A.bound[100 * n + m] + A.bound[151 * n + m]) / 2;
      for (let y = 101; y < 151; y++) s += A.bound[y * n + m];
      base[m] = s / 51;
    }
    for (let i = 0; i < A.T.length; i++) A.T[i] -= base[i % n];
    const Z = run(2015, cut(265, 274), A.end, { keep: true });
    const T = new Float32Array(A.T.length + Z.T.length); T.set(A.T); T.set(Z.T, A.T.length);
    const ppm = new Float32Array(T.length); ppm.set(A.ppm); ppm.set(Z.ppm, A.ppm.length);
    const heat = new Float32Array(T.length); heat.set(A.heat); heat.set(Z.heat, A.heat.length);
    return { from: FIRST, ny: 274, n, T, ppm, heat, at2015: A.end, at2024: Z.end };
  }
  const column = i => Float32Array.from({ length: n }, (_, m) => par[m * P.width + i]);
  return { n, json, run, spinup, ecs: column(P.ecs), tcr: column(P.tcr) };
}

const MEINSHAUSEN = { a1: -2.4785e-7, b1: 0.00075906, c1: -0.0021492, d1: 5.2488, a2: -0.00034197, b2: 0.00025455, c2: -0.00024357, d2: 0.12173, a3: -8.9603e-5, b3: -0.00012462, d3: 0.045194 };

/* percentiles across versions for every year; ps in 0..100, linear interpolation like numpy */
export function bands(X, ny, n, ps) {
  const out = ps.map(() => new Float32Array(ny)), row = new Float32Array(n);
  for (let i = 0; i < ny; i++) { row.set(X.subarray(i * n, i * n + n)); row.sort(); ps.forEach((p, k) => { out[k][i] = at(row, p); }); }
  return out;
}
const at = (row, p) => { const x = p / 100 * (row.length - 1), i = Math.floor(x); return row[i] + (row[Math.min(i + 1, row.length - 1)] - row[i]) * (x - i); };
/* percentiles of each version's mean over years a..b */
export function windowMean(r, a, b, ps) {
  const row = new Float32Array(r.n);
  for (let m = 0; m < r.n; m++) { let s = 0; for (let y = a; y <= b; y++) s += r.T[(y - r.from) * r.n + m]; row[m] = s / (b - a + 1); }
  row.sort(); return ps.map(p => at(row, p));
}

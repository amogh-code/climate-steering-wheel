/* Everything the pictures need to turn a temperature into something you can see, each with its source. */
const line = pts => t => { let i = 1; while (i < pts.length - 1 && t > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * f; };

/* How often a day so hot it came once in ten years before 1900 now comes (IPCC AR6 WG1, Figure SPM.6) */
export const heatTimes = line([[0, 1], [1, 2.8], [1.5, 4.1], [2, 5.6], [4, 9.4]]);
/* Share of today's warm-water reefs that survives: 10-30% at 1.5 °C, under 1% at 2 °C (IPCC SR1.5, B4.2) */
export const coralLeft = line([[1.5, 20], [2, 1]]);
/* Metres of sea level rise since 1995-2014. Fitted to the IPCC AR6 medians for five scenarios in 2050 and 2100:
   rise = a·years + b·(sum of warming) + c·(change in warming). Off by at most 4 cm there; gives 7.5 cm for 2025, measured 7.4. */
export function seaLevel(past, mid) {
  const out = new Float32Array(mid.length), at = y => y < 2024 ? past[y - 1750] : mid[y - 2024]; let sum = 0;
  for (let y = 2005; y <= 2100; y++) { if (y >= 2024) out[y - 2024] = -0.00039064 * (y - 2005) + 0.00287212 * sum + 0.04783023 * (at(y) - at(2005)); sum += at(y); }
  return out;
}

export const PUBLISHED = {
  ipcc: [   // AR6 WG1 Table SPM.1, average of 2081-2100, very likely range
    ['ssp119', 'SSP1-1.9', 1.4, 1.0, 1.8], ['ssp126', 'SSP1-2.6', 1.8, 1.3, 2.4], ['ssp245', 'SSP2-4.5', 2.7, 2.1, 3.5], ['ssp370', 'SSP3-7.0', 3.6, 2.8, 4.6], ['ssp585', 'SSP5-8.5', 4.4, 3.3, 5.7]],
  today: [  // where today's policies lead in 2100
    ['UN Environment Programme', 2.8, 'https://www.unep.org/emissions-gap-report-2026'], ['International Energy Agency', 2.9, 'https://www.iea.org/reports/world-energy-outlook-2026/the-outlook-for-energy-transitions']],
};

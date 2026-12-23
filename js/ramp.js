/* One colour scale for every degree on the page: the fields, the globe, the numbers. */
export const RAMP = [[0, '#2f7f86'], [0.5, '#3f8f6b'], [1, '#6fae5c'], [1.5, '#b9c257'], [2, '#edc54f'], [2.5, '#e7973e'], [3, '#d2603a'], [3.5, '#b03a35'], [4, '#842a3a'], [5, '#4d1c35'], [7, '#25102a']];
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const STOPS = RAMP.map(([t, h]) => [t, rgb(h)]);
export function heatColour(t) {
  let i = 1; while (i < STOPS.length - 1 && t > STOPS[i][0]) i++;
  const [a, b] = [STOPS[i - 1], STOPS[i]], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  return a[1].map((v, k) => v + (b[1][k] - v) * f);
}
export const css = t => `rgb(${heatColour(t).map(v => Math.round(v * 255))})`;
export const GLSL = `vec3 heat(float t){vec3 c=vec3(${STOPS[0][1].map(v => v.toFixed(4))});${STOPS.slice(1).map(([t, c], i) => `c=mix(c,vec3(${c.map(v => v.toFixed(4))}),clamp((t-${STOPS[i][0].toFixed(2)})/${(t - STOPS[i][0]).toFixed(2)},0.,1.));`).join('')}return c;}`;

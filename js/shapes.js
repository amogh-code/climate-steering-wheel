/* The things beside the road, built from a few boxes, tubes and cones. No model files.
   A vertex is: position 3, normal 3, colour 3, spin 1 (blades turn around the hub). */
const TAU = Math.PI * 2;
export function mesh() {
  const v = [];
  const tri = (a, b, c, n, col, s = 0) => { for (const [p, q] of [[a, n[0]], [b, n[1]], [c, n[2]]]) v.push(...p, ...q, ...col, s); };
  const quad = (a, b, c, d, n, col, s) => { const N = Array.isArray(n[0]) ? n : [n, n, n, n]; tri(a, b, c, [N[0], N[1], N[2]], col, s); tri(a, c, d, [N[0], N[2], N[3]], col, s); };
  const api = {
    v,
    box(x, y, z, w, h, d, col, top = col) {
      const [a, b, c, e, f, g] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
      quad([a, c, g], [b, c, g], [b, e, g], [a, e, g], [0, 0, 1], col); quad([b, c, f], [a, c, f], [a, e, f], [b, e, f], [0, 0, -1], col);
      quad([a, c, f], [a, c, g], [a, e, g], [a, e, f], [-1, 0, 0], col); quad([b, c, g], [b, c, f], [b, e, f], [b, e, g], [1, 0, 0], col);
      quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], [0, 1, 0], top); return api;
    },
    /* a turned shape: list of [height, radius, colour] */
    turn(x, z, rings, seg = 12, y0 = 0) {
      for (let r = 1; r < rings.length; r++) {
        const [h0, r0, c] = rings[r - 1], [h1, r1] = rings[r], ny = (r0 - r1) / Math.max(1e-6, Math.hypot(h1 - h0, r0 - r1)), nr = Math.sqrt(1 - ny * ny);
        for (let i = 0; i < seg; i++) {
          const a = i / seg * TAU, b = (i + 1) / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const na = [ca * nr, ny, sa * nr], nb = [cb * nr, ny, sb * nr];
          quad([x + r0 * cb, y0 + h0, z + r0 * sb], [x + r0 * ca, y0 + h0, z + r0 * sa], [x + r1 * ca, y0 + h1, z + r1 * sa], [x + r1 * cb, y0 + h1, z + r1 * sb], [nb, na, na, nb], c);
        }
      }
      return api;
    },
    blade(angle, hub, len, col) {
      const c = Math.cos(angle), s = Math.sin(angle), P = (l, w) => [l * c - w * s, hub + l * s + w * c, 0.16], n = [0, 0.25, 0.97];
      tri(P(0.05, -0.05), P(len * 0.22, 0.17), P(len, 0.0), [n, n, n], col, 1); tri(P(0.05, -0.05), P(len, 0), P(len * 0.3, -0.06), [n, n, n], col, 1); return api;
    },
    slope(x, y, z, w, d, tilt, col) {
      const h = Math.sin(tilt) * d, e = Math.cos(tilt) * d, n = [0, Math.cos(tilt), Math.sin(tilt)];
      quad([x - w / 2, y, z + e / 2], [x + w / 2, y, z + e / 2], [x + w / 2, y + h, z - e / 2], [x - w / 2, y + h, z - e / 2], n, col); return api;
    },
  };
  return api;
}
const white = [0.96, 0.97, 0.97], grey = [0.62, 0.64, 0.66];
export const SHAPES = {
  turbine() { const m = mesh().turn(0, 0, [[0, 0.13, white], [5, 0.07, white]], 8); m.box(0, 4.92, 0, 0.2, 0.2, 0.42, white); for (let i = 0; i < 3; i++) m.blade(i * TAU / 3, 5.02, 2.3, white); return m.v; },
  solar() {
    const m = mesh(), blue = [0.10, 0.19, 0.36], blue2 = [0.15, 0.27, 0.48];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) m.slope(-1.2 + i * 0.8, 0.25, -r * 1.1 + 1, 0.74, 0.8, 0.5, (i + r) % 2 ? blue : blue2);
    for (let r = 0; r < 3; r++) { m.box(-1.2, 0, -r * 1.1 + 0.9, 0.06, 0.4, 0.06, grey); m.box(1.2, 0, -r * 1.1 + 0.9, 0.06, 0.4, 0.06, grey); } return m.v;
  },
  coal() {
    const brick = [0.55, 0.36, 0.30], wall = [0.47, 0.45, 0.45], roof = [0.35, 0.34, 0.35], red = [0.80, 0.22, 0.20], heap = [0.13, 0.13, 0.15];
    const m = mesh().box(0, 0, 0, 2.6, 1.3, 1.6, wall, roof).box(-0.9, 1.3, 0, 0.8, 0.7, 1.3, wall, roof);
    for (const x of [0.4, 1.1]) m.turn(x, -0.4, [[0, 0.27, brick], [3.3, 0.21, red], [3.6, 0.2, white], [3.85, 0.2, red], [4.1, 0.2, roof], [4.1, 0, roof]], 10);
    return m.turn(-2.1, 0.5, [[0, 0.85, heap], [0.75, 0, heap]], 9).v;
  },
  gas() { const s = [0.76, 0.78, 0.79]; return mesh().box(0, 0, 0, 1.7, 0.85, 1.1, s, grey).turn(0.45, 0, [[0, 0.17, grey], [2.5, 0.14, grey], [2.5, 0, grey]], 9).turn(-1.35, 0.1, [[0, 0.5, white], [0.8, 0.5, white], [0.95, 0, white]], 12).v; },
  nuclear() {
    const c = [0.87, 0.87, 0.85], d = [0.74, 0.74, 0.73], rings = []; for (let i = 0; i <= 8; i++) { const h = i / 8, k = (h - 0.72) * 1.5; rings.push([h * 3.7, 0.95 * Math.sqrt(1 + k * k * 1.15), c]); }
    rings.push([3.55, 1.0, d], [3.55, 0, d]);
    return mesh().turn(0, 0, rings, 18).turn(2.0, 0.5, [[0, 0.62, c], [0.9, 0.62, c], [1.25, 0.45, c], [1.45, 0, c]], 14).v;
  },
  tree() { const t = [0.38, 0.28, 0.2]; return mesh().turn(0, 0, [[0, 0.1, t], [0.6, 0.08, t]], 6).turn(0, 0, [[0.45, 0.02, [1, 1, 1]], [0.75, 0.52, [1, 1, 1]], [1.25, 0.6, [1, 1, 1]], [1.8, 0.36, [1, 1, 1]], [2.05, 0, [1, 1, 1]]], 9).v; },
  capture() {
    const m = mesh(), s = [0.86, 0.89, 0.9], f = [0.18, 0.24, 0.28];
    for (let j = 0; j < 2; j++) { m.box(0, j * 1.05, 0, 2.7, 0.95, 0.8, s, grey); for (let i = 0; i < 3; i++) { const x = -0.88 + i * 0.88, y = j * 1.05 + 0.47; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, b = (k + 1) / 14 * TAU; m.v.push(x, y, 0.42, 0, 0, 1, ...f, 0, x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, 0.42, 0, 0, 1, ...f, 0, x + Math.cos(b) * 0.36, y + Math.sin(b) * 0.36, 0.42, 0, 0, 1, ...f, 0); } } }
    return m.v;
  },
};

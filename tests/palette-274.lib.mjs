// Colour maths for the palette test: deuteranopia (Machado 2009, severity 1) and CIE76 distance.
const M = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function deutan(h) { const l = hex(h).map(lin); return M.map((r) => Math.min(1, Math.max(0, r[0] * l[0] + r[1] * l[1] + r[2] * l[2]))); }
export function lab(rgb) {
  const [r, g, b] = rgb;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
export const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function closestPair(theme) {
  const names = ['--color-accent', '--color-teal', '--color-rose', '--color-violet'];
  let best = { d: 1e9 };
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const d = dE(lab(deutan(theme[names[i]])), lab(deutan(theme[names[j]])));
    if (d < best.d) best = { d, a: names[i], b: names[j] };
  }
  return best;
}

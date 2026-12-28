/** Shared by boats and the sea shader, so hulls ride the visible waves. */
export function waveHeight(x: number, z: number, t: number) {
  return Math.sin(x * 0.045 + t * 0.9) * 0.28 + Math.sin(z * 0.06 + x * 0.02 + t * 1.15) * 0.22 + Math.sin((x - z) * 0.11 + t * 1.7) * 0.08;
}

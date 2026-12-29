/** Square metres of garment a body shows. What a point is made of is stored with its colour: kind + 16 * slot; slots 1, 2 and 4 are clothes. */
export function cloth(_v: number, p: ArrayLike<number>, idx: ArrayLike<number>, col: Uint8Array, scale: number) {
  let sum = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], slot = ((col[idx[i] * 4 + 3] & 127) >> 4); if (slot !== 1 && slot !== 2 && slot !== 4) continue; const u = [0, 1, 2].map((d) => p[b + d] - p[a + d]), w = [0, 1, 2].map((d) => p[c + d] - p[a + d]); sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; }
  return sum * scale * scale;
}

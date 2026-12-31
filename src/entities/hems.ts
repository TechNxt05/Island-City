const ROUND = 36, LEFT = 0.24, spoke = (x: number, z: number) => Math.floor(((Math.atan2(x, z) / Math.PI + 1) / 2) * ROUND) % ROUND;
/** Leaves out trousers, belts and buckles that lie under a top, which would only poke through it: everything more than a finger's width above the lowest edge of the top, all the way round.
 *  `P` are points in metres, `C` four numbers each with what it is made of in the last (128 + 16 * slot + kind; slot 1 is a top, 2 is trousers or a skirt). */
export function trimHems(P: Float32Array, C: Uint8Array, idx: Uint16Array): Uint16Array {
  const slot = (i: number) => (C[i * 4 + 3] >= 128 ? (C[i * 4 + 3] >> 4) & 7 : 0), n = C.length / 4, low = new Float32Array(ROUND).fill(9); let tops = 0, legs = 0;
  for (let i = 0; i < n; i++) { const s = slot(i); if (s === 2) legs++; if (s !== 1 || Math.abs(P[i * 3]) > LEFT) continue; tops++; const a = spoke(P[i * 3], P[i * 3 + 2]); low[a] = Math.min(low[a], P[i * 3 + 1]); }
  if (!tops || !legs) return idx; const hem = low.map((v, i) => Math.max(v, low[(i + 1) % ROUND], low[(i + ROUND - 1) % ROUND]) + 0.018), under = (i: number) => slot(i) === 2 && P[i * 3 + 1] > hem[spoke(P[i * 3], P[i * 3 + 2])];
  /* the last strip is drawn in a little, so cloth in motion does not cut through it */ for (let i = 0; i < n; i++) if (slot(i) === 2) { const j = i * 3, h = hem[spoke(P[j], P[j + 2])], k = Math.min(1, Math.max(0, (P[j + 1] - h + 0.045) / 0.03)), l = Math.hypot(P[j], P[j + 2]); if (!k || l < 0.05) continue; const f = 1 - (0.028 * k * k * (3 - 2 * k)) / l; P[j] *= f; P[j + 2] *= f; }
  const out = new Uint16Array(idx.length); let t = 0; for (let k = 0; k < idx.length; k += 3) { if (under(idx[k]) && under(idx[k + 1]) && under(idx[k + 2])) continue; out[t++] = idx[k]; out[t++] = idx[k + 1]; out[t++] = idx[k + 2]; } return out.slice(0, t);
}

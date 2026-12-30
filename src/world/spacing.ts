/** Poisson disk spacing: remembers where things stand and turns down any place too close to one of them, so woods look grown rather than sprinkled. */
export class Spacing {
  private cells = new Map<number, { x: number; z: number; r: number }[]>();
  /** cell: at least the widest gap that will be asked for. */
  constructor(private cell = 8) {}
  private key(i: number, j: number) { return (i + 4096) * 8192 + j + 4096; }
  /** Is everything already here at least r away? Things that asked for more room of their own keep it. */
  open(x: number, z: number, r: number) {
    const i = Math.floor(x / this.cell), j = Math.floor(z / this.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of this.cells.get(this.key(i + a, j + b)) ?? []) { const d = Math.max(r, q.r); if ((q.x - x) ** 2 + (q.z - z) ** 2 < d * d) return false; }
    return true;
  }
  add(x: number, z: number, r: number) { const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)), l = this.cells.get(k); if (l) l.push({ x, z, r }); else this.cells.set(k, [{ x, z, r }]); }
  /** Takes the place if it is free. */
  take(x: number, z: number, r: number) { if (!this.open(x, z, r)) return false; this.add(x, z, r); return true; }
}

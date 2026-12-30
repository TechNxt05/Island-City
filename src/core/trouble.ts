/** One error inside a frame used to end the game for good. Now the frame is skipped, the error is written down, and only a run of them stops play. */
export interface Fault { text: string; stack: string; where: string; at: string; times: number }
const KEY = 'island-city-errors';
/** Bad frames in a row, and bad frames within ten seconds, before giving up. */
export const ROW = 45, BUSY = 150;

export class Trouble {
  faults: Fault[] = []; private row = 0; private lately: number[] = [];
  constructor(private store: Pick<Storage, 'getItem' | 'setItem'> | null = null) { try { const l = JSON.parse(store?.getItem(KEY) ?? '[]'); if (Array.isArray(l)) this.faults = l; } catch { /* nothing kept */ } }
  /** A frame went through. */
  fine() { this.row = 0; }
  /** A frame failed. Returns true when the game cannot go on. `now` is in seconds. */
  failed(e: unknown, where: string, now: number): boolean {
    this.write(e, where); this.row++; this.lately = this.lately.filter((t) => now - t < 10); this.lately.push(now); return this.row >= ROW || this.lately.length >= BUSY;
  }
  /** Keeps the last ten different errors on this device. Nothing is sent anywhere. */
  write(e: unknown, where: string) {
    const text = e instanceof Error ? `${e.name}: ${e.message}` : String(e), old = this.faults.find((f) => f.text === text && f.where === where); if (old) { old.times++; if (old.times > 3 && old.times % 100) return; old.at = new Date().toISOString(); } else this.faults = [...this.faults, { text, stack: (e instanceof Error && e.stack ? e.stack : '').slice(0, 1500), where, at: new Date().toISOString(), times: 1 }].slice(-10);
    try { this.store?.setItem(KEY, JSON.stringify(this.faults)); } catch { /* private mode */ }
  }
  report() { return this.faults.map((f) => `${f.at} x${f.times}\n${f.where}\n${f.text}\n${f.stack}`).join('\n\n'); }
}

/** Casino games. They use the game's own money only: nothing can be bought or cashed out. */
export const BETS = [10, 50, 200, 1000];
type Rnd = () => number;
export const REELS = [{ s: '🍒', w: 6 }, { s: '🍋', w: 5 }, { s: '🔔', w: 4 }, { s: '⭐', w: 3 }, { s: '💎', w: 2 }];
const PAY3 = [8, 10, 15, 36, 100], TOTAL = REELS.reduce((n, r) => n + r.w, 0);
export function spin(rnd: Rnd = Math.random): number[] { return [0, 1, 2].map(() => { let k = rnd() * TOTAL; return REELS.findIndex((r) => (k -= r.w) < 0); }); }
/** Multiple of the bet returned. Two cherries give the bet back. */
export const slotPay = (r: number[]) => (r[0] === r[1] && r[1] === r[2] ? PAY3[r[0]] : r.filter((x) => x === 0).length === 2 ? 1 : 0);

export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export type Wager = 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | number;
export const roll = (rnd: Rnd = Math.random) => Math.floor(rnd() * 37);
export function roulettePay(w: Wager, n: number) { if (typeof w === 'number') return w === n ? 36 : 0; if (n === 0) return 0; const win = w === 'red' ? REDS.has(n) : w === 'black' ? !REDS.has(n) : w === 'odd' ? n % 2 === 1 : w === 'even' ? n % 2 === 0 : w === 'low' ? n <= 18 : n > 18; return win ? 2 : 0; }

export interface Card { r: number; s: number }
export const cardName = (c: Card) => (c.r === 1 ? 'A' : c.r > 10 ? 'JQK'[c.r - 11] : String(c.r)) + '♠♥♦♣'[c.s];
export function total(h: Card[]) { let n = h.reduce((t, c) => t + Math.min(10, c.r), 0); if (h.some((c) => c.r === 1) && n + 10 <= 21) n += 10; return n; }
/** One hand of blackjack. The dealer draws to 17 and a natural pays 3 to 2. */
export class Blackjack {
  me: Card[] = []; dealer: Card[] = []; over = false; result: 'win' | 'lose' | 'push' | 'blackjack' | null = null; doubled = false; private deck: Card[] = [];
  constructor(public bet: number, rnd: Rnd = Math.random) { for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) this.deck.push({ r, s }); for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; } this.me.push(this.draw(), this.draw()); this.dealer.push(this.draw(), this.draw()); if (total(this.me) === 21 || total(this.dealer) === 21) this.end(); }
  private draw() { return this.deck.pop()!; }
  hit() { if (this.over) return; this.me.push(this.draw()); if (total(this.me) >= 21) this.stand(); }
  double() { if (this.over || this.me.length !== 2) return; this.doubled = true; this.bet *= 2; this.me.push(this.draw()); this.stand(); }
  stand() { if (this.over) return; if (total(this.me) <= 21) while (total(this.dealer) < 17) this.dealer.push(this.draw()); this.end(); }
  private end() { this.over = true; const a = total(this.me), b = total(this.dealer), na = a === 21 && this.me.length === 2, nb = b === 21 && this.dealer.length === 2; this.result = a > 21 ? 'lose' : na && !nb ? 'blackjack' : nb && !na ? 'lose' : b > 21 || a > b ? 'win' : a === b ? 'push' : 'lose'; }
  /** Money handed back, including the original bet. */
  get payout() { return this.result === 'win' ? this.bet * 2 : this.result === 'blackjack' ? Math.floor(this.bet * 2.5) : this.result === 'push' ? this.bet : 0; }
}

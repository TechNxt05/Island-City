import type { Game } from '../game/game';
import { ORDER, WEAPONS } from '../game/weapons';
import { weaponPicture } from '../gfx/portrait';
import { el } from './menus';

const N = ORDER.length, STEP = (Math.PI * 2) / N, at = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
/** Everything you carry, in a ring. Time slows while it is open. Hold Tab and push the mouse towards a weapon, or tap one. */
export class Arsenal {
  open = false; private root: HTMLElement; private x = 0; private y = 0; private on = 0; private slots: Element[] = []; private mid!: HTMLElement; private held = false;
  constructor(private g: Game, host: HTMLElement) {
    this.root = el('div', '', { cls: 'wheel' }); this.root.hidden = true; host.append(this.root);
    this.root.addEventListener('pointerdown', (e) => { const s = (e.target as Element).closest('[data-i]'); if (s && this.g.combat.has(ORDER[+(s as HTMLElement).dataset.i!])) this.on = +(s as HTMLElement).dataset.i!; else this.on = -1; this.close(); });
  }
  private can() { const g = this.g, p = g.player; return !p.vehicle && !p.dead && !p.swimming && !p.chute && !g.busy && !g.sports.busy && !g.races.active && !g.life.timing && g.inside?.room.id !== 'jail'; }
  show() {
    if (this.open || !this.can()) return; const g = this.g, cb = g.combat; this.open = true; this.x = this.y = 0; this.on = ORDER.indexOf(cb.current); g.audio.click();
    const gap = 0.018, arc = (i: number, r0: number, r1: number) => { const a = i * STEP - STEP / 2 + gap, b = i * STEP + STEP / 2 - gap; return `M${at(a, r0)}L${at(a, r1)}A${r1} ${r1} 0 0 1 ${at(b, r1)}L${at(b, r0)}A${r0} ${r0} 0 0 0 ${at(a, r0)}Z`; };
    this.root.innerHTML = `<svg viewBox="-340 -340 680 680" role="group" aria-label="Weapons">${ORDER.map((id, i) => { const has = cb.has(id), h = g.state.d.weapons[id], x = Math.sin(i * STEP) * 252, y = -Math.cos(i * STEP) * 252, pic = weaponPicture(id); return `<g data-i="${i}" class="${has ? '' : 'no'}"><path d="${arc(i, 160, 334)}"/>${pic ? `<image href="${pic}" x="${x - 50}" y="${y - 42}" width="100" height="60"/>` : `<svg x="${x - 27}" y="${y - 38}" width="54" height="54" viewBox="0 0 24 24">${FIST}</svg>`}<text x="${x}" y="${y + 40}">${has ? (WEAPONS[id].gun && h ? `${h.mag} / ${h.ammo}` : '') : 'Not owned'}</text></g>`; }).join('')}</svg><div class="mid"></div>`;
    this.slots = [...this.root.querySelectorAll('g')]; this.mid = this.root.querySelector('.mid')!; this.root.hidden = false; this.mark();
  }
  private mark() { this.slots.forEach((s, i) => s.classList.toggle('on', i === this.on)); const id = ORDER[this.on], w = WEAPONS[id]; this.mid.innerHTML = `<b>${w.name}</b><span>${this.g.combat.has(id) ? this.g.input.touching && w.zoom ? w.note.replace(' Hold Shift to steady your breath.', '') : w.note || 'Quick, quiet and always with you.' : `Harbour Arms sells it for $${w.price.toLocaleString('en-US')}.`}</span>`; }
  close() { if (!this.open) return; this.open = false; this.root.hidden = true; const id = ORDER[this.on]; if (id && this.g.combat.has(id) && id !== this.g.combat.current) this.g.combat.equip(id); }
  /** Each frame, after the keys are read. */
  update() {
    const g = this.g, i = g.input, want = i.key('Tab'); if (want && !this.held && !g.paused) this.show(); if ((!want && this.held) || (this.open && (!this.can() || g.paused))) this.close(); this.held = want; if (!this.open) return;
    this.x += i.lookX * 420; this.y += i.lookY * 420; const L = Math.hypot(this.x, this.y); if (L > 120) { this.x *= 120 / L; this.y *= 120 / L; } if (L > 34) { const k = (Math.round(Math.atan2(this.x, -this.y) / STEP) + N) % N; if (k !== this.on) { this.on = k; g.audio.click(); this.mark(); } }
    i.lookX = i.lookY = i.zoom = 0; i.axes.fire = i.axes.aim = false; if (i.hit('attack')) { i.drop('attack'); this.close(); }
  }
}
const FIST = '<path fill="currentColor" d="M4.500 6.500a1.700 1.700 0 0 1 3.400 0V11H4.500zM8.500 5.200a1.700 1.700 0 0 1 3.400 0V11H8.500zM12.500 5.200a1.700 1.700 0 0 1 3.400 0V11h-3.400zM16.500 6.500a1.700 1.700 0 0 1 3.400 0V11h-3.400zM4.500 11.700h9.300a2 2 0 0 1 0 4H9.500v.8h4.600a2.800 2.800 0 0 0 2.700-4.800h3.100V15c0 2-1.200 3.600-2.700 4.500V23H7.700v-3.500C5.800 18.500 4.500 16.700 4.500 14.500z"/>';

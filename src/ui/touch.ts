import type { Game } from '../game/game';
import type { Action } from '../core/input';
import { ICON, svg } from './icons';

Object.assign(ICON, {
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z', phone: 'M7 1h10l1 1v20l-1 1H7l-1-1V2zM8 4v14h8V4zM11 19.500h2v1.500h-2z',
  view: 'M2 6h14v12H2zM17 10l5-3v10l-5-3z', photo: 'M8 4h8l1.500 3H22v13H2V7h4.500zM12 8.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 10.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
});
type Mode = 'foot' | 'sport' | 'dive' | 'swim' | 'room' | 'car' | 'air';
/** Name on the button, action it presses or state it holds, and when it is shown. */
const BUTTONS: [string, string, string, Mode[]][] = [
  ['pause', svg('pause'), 'Pause', ['foot', 'sport', 'dive', 'swim', 'room', 'car', 'air']], ['phone', svg('phone'), 'Phone', ['foot', 'swim', 'car', 'air']], ['camera', svg('view'), 'Change camera', ['foot', 'sport', 'dive', 'swim', 'car', 'air']], ['photo', svg('photo'), 'Take a photo', ['foot']],
  ['fire', svg('target'), 'Attack or fire', ['foot', 'room']], ['jump', 'Jump', 'Jump', ['foot', 'sport', 'room']], ['aim', 'Aim', 'Aim', ['foot', 'room']], ['flip', 'Reload', 'Reload', ['foot', 'room']], ['kick', 'Kick', 'Kick', ['foot', 'room']], ['crouch', 'Duck', 'Crouch', ['foot']], ['dodge', 'Roll', 'Dodge', ['foot']], ['weapon', '', 'Change weapon', ['foot', 'room']],
  ['gas', 'Go', 'Accelerate', ['car', 'air']], ['brake', 'Brake', 'Brake or reverse', ['car', 'air']], ['drift', 'Drift', 'Handbrake', ['car']], ['enter', 'Exit', 'Leave', ['sport', 'car', 'air']], ['horn', 'Horn', 'Horn or siren', ['car']], ['radio', svg('music'), 'Next radio station', ['car']], ['right', 'Flip', 'Turn the vehicle upright', ['car']], ['up', 'Up', 'Go up', ['air', 'dive', 'swim']], ['dn', 'Down', 'Go down', ['air', 'dive', 'swim']],
];
const HOLD = new Set(['fire', 'gas', 'brake', 'drift', 'up', 'dn']), DEAD = 0.14;
/** On a phone the text names the on-screen buttons instead of keys. */
export const words = (t: string, on: boolean) => (on ? t.replace(/Keys 2 and 3 take them out/g, 'Tap the weapon button to change').replace(/Press B\b/g, 'Tap the camera').replace(/Crouch with Z\b/g, 'Tap Duck to crouch').replace(/Space climbs, Shift descends/g, 'Hold Up to climb, Down to descend').replace(/Press Q\b/g, 'Tap the weapon button').replace(/Go close and press E\b/g, 'Go close and tap the prompt').replace(/\bwith E\b/g, 'with the prompt').replace(/right mouse button/g, 'Aim button').replace(/click to fire/g, 'tap the target to fire') : t);

interface Finger { kind: 'stick' | 'look' | 'btn'; id: string; x: number; y: number; x0: number; y0: number }
/** Thumb controls for phones and tablets: a stick on the left, buttons on the right, and a drag anywhere else to look around. */
export class Touch {
  root = document.createElement('div'); private stick: HTMLElement; private knob: HTMLElement; private btn: Record<string, HTMLElement> = {}; private fingers = new Map<number, Finger>(); private shown = ''; private gunText = ''; private aiming = false; private wake: { release(): Promise<void> } | null = null;
  constructor(private g: Game, host: HTMLElement) {
    const r = this.root; r.className = 'pad'; r.hidden = true; r.innerHTML = '<div class="stick"><i></i></div>'; this.stick = r.firstChild as HTMLElement; this.knob = this.stick.firstChild as HTMLElement;
    for (const [id, face, label] of BUTTONS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tb b-' + id; b.dataset.b = id; b.innerHTML = face; b.setAttribute('aria-label', label); b.tabIndex = -1; r.append(b); this.btn[id] = b; }
    r.addEventListener('pointerdown', (e) => this.down(e)); r.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) r.addEventListener(n, (e) => this.up(e.pointerId)); r.addEventListener('contextmenu', (e) => e.preventDefault()); host.prepend(r);
    document.addEventListener('visibilitychange', () => { this.wake = null; if (!document.hidden && g.started) this.awake(); });
  }
  /** Keeps the screen on while playing. */
  awake() { const w = (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock; if (this.g.input.touching && !this.wake) w?.request('screen').then((l) => { this.wake = l; }, () => {}); }
  private down(e: PointerEvent) {
    e.preventDefault(); const b = (e.target as HTMLElement).closest<HTMLElement>('[data-b]'), id = b?.dataset.b ?? '', x = e.clientX, y = e.clientY; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ }
    if (b) { b.classList.add('on'); navigator.vibrate?.(8); this.fingers.set(e.pointerId, { kind: 'btn', id, x, y, x0: x, y0: y }); this.press(id); return; }
    const left = x < innerWidth * 0.42 && ![...this.fingers.values()].some((f) => f.kind === 'stick'); this.fingers.set(e.pointerId, { kind: left ? 'stick' : 'look', id, x, y, x0: x, y0: y }); if (left) { const h = this.size; this.stick.classList.add('on'); this.stick.style.left = `${Math.max(h, x) - h}px`; this.stick.style.top = `${Math.min(innerHeight - h, y) - h}px`; const f = this.fingers.get(e.pointerId)!; f.x0 = Math.max(h, x); f.y0 = Math.min(innerHeight - h, y); this.steer(f); }
  }
  private get size() { return this.stick.offsetWidth / 2; }
  private press(id: string) { const i = this.g.input, t = i.touch; if (id === 'aim') { this.aiming = !this.aiming; return; } if (id === 'right') return i.press('flip'); if (id === 'fire') { t.fire = true; return i.press('attack'); } if (!HOLD.has(id)) return i.press(id as Action); this.hold(id, true); }
  private hold(id: string, on: boolean) { const t = this.g.input.touch; if (id === 'gas') t.gas = +on; else if (id === 'brake') t.brake = +on; else if (id === 'drift' || id === 'up') t.up = on; else if (id === 'dn') t.dn = on; else if (id === 'fire') t.fire = on; }
  private steer(f: Finger) {
    const t = this.g.input.touch, R = this.size * 0.78, dx = (f.x - f.x0) / R, dy = (f.y - f.y0) / R, L = Math.hypot(dx, dy), k = L > 1 ? 1 / L : 1, soft = (v: number) => (Math.abs(v) < DEAD ? 0 : Math.sign(v) * ((Math.abs(v) - DEAD) / (1 - DEAD)) ** 1.25);
    this.knob.style.transform = `translate(${dx * k * R}px,${dy * k * R}px)`; t.x = soft(dx * k); t.y = -soft(dy * k); t.sprint = L > 1.25; this.stick.classList.toggle('run', t.sprint);
  }
  private move(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (f.kind === 'stick') return this.steer(f);
    if (f.kind === 'look' || f.id === 'fire') { const i = this.g.input, k = (2.6 / innerHeight) * i.sens * (this.aiming ? 0.55 : 1); i.lookX += dx * k; i.lookY += dy * k * 0.75 * (i.invertY ? -1 : 1); }
  }
  private up(id: number) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); if (f.kind === 'stick') this.rest(); else if (f.kind === 'btn' && ![...this.fingers.values()].some((q) => q.id === f.id)) { this.btn[f.id].classList.remove('on'); if (HOLD.has(f.id)) this.hold(f.id, false); } }
  private rest() { const t = this.g.input.touch; t.x = t.y = 0; t.sprint = false; this.stick.classList.remove('on', 'run'); this.stick.style.left = this.stick.style.top = ''; this.knob.style.transform = ''; }
  /** Lets go of everything, for menus and when the controls change. */
  release() { for (const id of [...this.fingers.keys()]) this.up(id); this.rest(); this.aiming = false; this.g.input.touch.aim = false; }
  update() {
    const g = this.g, v = g.player.vehicle, cb = g.combat, on = g.input.touching && !g.input.gamepad && g.started && !g.paused; if (this.root.hidden === on) { this.root.hidden = !on; if (!on) this.release(); } if (!on) return;
    const sp = g.sports.busy ? g.sports.label || '-' : '', k = v?.kind, mode: Mode = g.sports.diving || g.balloons.flying ? 'dive' : sp ? 'sport' : v ? (k === 'car' || k === 'boat' ? 'car' : 'air') : g.inside ? 'room' : g.player.swimming ? 'swim' : 'foot', gun = !!cb.def.gun, q = v?.root.rotationQuaternion, over = k === 'car' && !!q && 1 - 2 * (q.x * q.x + q.z * q.z) < 0.5, key = `${mode}|${gun}|${over}|${g.isle.near}|${g.races.active}|${sp}`;
    if (key !== this.shown) { const was = this.shown.split('|')[0]; this.shown = key; if (was !== mode) this.release(); for (const [id, , , at] of BUTTONS) this.btn[id].hidden = !at.includes(mode) || (id === 'flip' && !gun) || (id === 'kick' && gun) || (id === 'right' && !over) || (id === 'photo' && !g.isle.near) || (g.races.active && (id === 'phone' || id === 'enter')) || (id === 'enter' && mode === 'sport' && !g.sports.match.id); this.btn.jump.hidden ||= sp === '-'; this.btn.jump.textContent = sp && sp !== '-' ? sp : 'Jump'; this.btn.jump.setAttribute('aria-label', this.btn.jump.textContent); this.btn.aim.textContent = gun ? 'Aim' : 'Block'; }
    if (mode !== 'foot' && mode !== 'room') this.aiming = false; g.input.touch.aim = this.aiming; this.btn.aim.classList.toggle('lit', this.aiming); this.btn.crouch.classList.toggle('lit', g.player.crouch); const h = cb.held, t = `${gun && h ? `<b>${cb.reloading ? '…' : h.mag}</b><i>${h.ammo}</i>` : ''}<span>${cb.def.name}</span>`; if (t !== this.gunText) { this.gunText = t; this.btn.weapon.innerHTML = t; }
  }
}
/** Whether this browser lets a page fill the screen. iPhones only do so from the home screen. */
export const canFill = () => !!document.fullscreenEnabled;
export const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as unknown as { standalone?: boolean }).standalone;
/** Fills the screen and holds it sideways where the browser allows it. Must follow a tap. */
export async function fillScreen() { try { if (canFill() && !document.fullscreenElement && !installed()) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?(o: string): Promise<void> })?.lock?.('landscape'); } catch { /* not allowed here: the turn-your-phone screen covers it */ } }
/** Shown while a phone is held upright. */
export function turnScreen(host: HTMLElement, upright: () => void) {
  const t = document.createElement('div'); t.className = 'turn'; t.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="41" y="18" width="38" height="70" rx="6"/><path d="M22 66a40 40 0 0 0 30 38M44 108l9-3-4-9"/></svg><h2>Turn your phone sideways</h2><p>Island City fills the whole screen in landscape.</p>'; if (canFill()) { const b = document.createElement('button'); b.className = 'btn go'; b.textContent = 'Go full screen'; b.addEventListener('click', () => void fillScreen()); t.append(b); } host.append(t);
  const m = matchMedia('(orientation: portrait) and (pointer: coarse)'); m.addEventListener('change', () => { if (m.matches) upright(); });
}

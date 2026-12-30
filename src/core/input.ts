export type Action = 'jump' | 'enter' | 'interact' | 'attack' | 'map' | 'pause' | 'camera' | 'horn' | 'flip' | 'radio' | 'lights' | 'phone' | 'weapon' | 'crouch' | 'dodge' | 'kick' | 'photo' | 'shoulder';
const KEYS: Record<string, Action> = { Space: 'jump', KeyF: 'enter', KeyE: 'interact', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyC: 'camera', KeyH: 'horn', KeyR: 'flip', KeyL: 'lights', KeyT: 'phone', KeyN: 'radio', KeyQ: 'weapon', KeyZ: 'crouch', KeyX: 'dodge', KeyV: 'kick', KeyB: 'photo', KeyG: 'shoulder' };
const PAD: [number, Action][] = [[0, 'jump'], [3, 'enter'], [2, 'interact'], [1, 'attack'], [9, 'pause'], [8, 'map'], [11, 'camera'], [10, 'horn'], [12, 'phone'], [13, 'flip'], [15, 'radio'], [14, 'lights'], [15, 'weapon'], [14, 'dodge'], [5, 'kick']];

/** Keyboard, mouse, gamepad and touch merged into one state. */
export class Input {
  private down = new Set<string>(); private pressed = new Set<Action>(); private padPrev: boolean[] = [];
  lookX = 0; lookY = 0; zoom = 0; locked = false; enabled = true; sens = 1; invertY = false; gamepad = false;
  touch = { x: 0, y: 0, up: false, dn: false, gas: 0, brake: 0, sprint: false, aim: false, fire: false }; /** Playing with fingers on the screen. */ touching = false; onTouch: ((on: boolean) => void) | null = null; /** Takes the place of capturing the mouse on a touch screen. */ fill: (() => void) | null = null;
  private lmb = false; private rmb = false; /** Weapon slot chosen with the number keys this frame. */ pick: number | null = null;
  onKey: ((code: string) => void) | null = null;
  constructor(private el: HTMLElement) {
    const coarse = matchMedia('(pointer: coarse)'); this.setTouch(coarse.matches); addEventListener('pointerdown', (e) => this.setTouch(e.pointerType === 'touch' || (e.pointerType === 'pen' && coarse.matches)), true);
    addEventListener('keydown', (e) => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.down.add(e.code); const a = KEYS[e.code]; if (a) this.pressed.add(a); if (/^Digit[1-7]$/.test(e.code)) this.pick = +e.code[5] - 1; this.onKey?.(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.lmb = this.rmb = false; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.locked && Math.abs(e.movementX) < 400) { this.lookX += e.movementX * 0.0024 * this.sens; this.lookY += e.movementY * 0.0024 * this.sens * (this.invertY ? -1 : 1); } });
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; if (!this.locked) return this.lock(); if (e.button === 0) { this.lmb = true; this.pressed.add('attack'); } else if (e.button === 2) this.rmb = true; });
    addEventListener('wheel', (e) => { if (this.enabled) this.zoom += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (this.locked && !this.enabled) return this.unlock(); /* a menu opened while the browser was still capturing the mouse */ if (!this.locked) this.onUnlock?.(); });
  }
  onUnlock: (() => void) | null = null;
  private setTouch(on: boolean) { if (on === this.touching) return; this.touching = on; document.body.classList.toggle('touch', on); this.onTouch?.(on); }
  lock() { if (this.touching) return this.fill?.(); try { const p = this.el.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* not available */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  key(c: string) { return this.enabled && this.down.has(c); }
  press(a: Action) { this.pressed.add(a); }
  /** Forgets a press, so nothing else reacts to it. */
  drop(a: Action) { this.pressed.delete(a); }
  /** True once per press. */
  hit(a: Action) { return this.enabled && this.pressed.has(a); }
  /** Works even while menus are open. */
  hitAny(a: Action) { return this.pressed.has(a); }
  private pad() { return navigator.getGamepads?.().find((p) => p && p.connected) ?? null; }
  axes = { x: 0, y: 0, gas: 0, brake: 0, up: 0, sprint: false, hold: false, aim: false, fire: false };
  poll(dt: number) {
    const k = (c: string) => (this.key(c) ? 1 : 0), t = this.touch, a = this.axes; a.x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + t.x; a.y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + t.y; a.gas = Math.max(k('KeyW'), k('ArrowUp'), t.gas); a.brake = Math.max(k('KeyS'), k('ArrowDown'), t.brake); a.sprint = !!k('ShiftLeft') || !!k('ShiftRight') || t.sprint; a.hold = !!k('Space') || t.up; a.fire = this.enabled && (this.lmb || t.fire); a.aim = this.enabled && (this.rmb || t.aim); a.up = k('Space') + (t.up ? 1 : 0) - k('ShiftLeft') - (t.dn ? 1 : 0);
    const p = this.pad(); this.gamepad = !!p;
    if (p) { const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v); a.x += dz(p.axes[0]); a.y -= dz(p.axes[1]); this.lookX += dz(p.axes[2]) * dt * 2.8 * this.sens; this.lookY += dz(p.axes[3]) * dt * 2 * this.sens * (this.invertY ? -1 : 1); a.gas = Math.max(a.gas, p.buttons[7]?.value ?? 0); a.brake = Math.max(a.brake, p.buttons[6]?.value ?? 0); if (p.buttons[5]?.pressed) { a.sprint = true; a.up += 1; } if (p.buttons[4]?.pressed) a.up -= 1; if (p.buttons[0]?.pressed) a.hold = true; if ((p.buttons[6]?.value ?? 0) > 0.4) a.aim = true; if ((p.buttons[7]?.value ?? 0) > 0.4) a.fire = true; for (const [b, act] of PAD) { const on = !!p.buttons[b]?.pressed; if (on && !this.padPrev[b]) this.pressed.add(act); } this.padPrev = p.buttons.map((q) => q.pressed); }
    a.x = Math.max(-1, Math.min(1, a.x)); a.y = Math.max(-1, Math.min(1, a.y)); a.up = Math.max(-1, Math.min(1, a.up));
  }
  endFrame() { this.pressed.clear(); this.pick = null; this.lookX = this.lookY = this.zoom = 0; }
}

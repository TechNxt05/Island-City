import { PULL, type CarBody } from '../physics/car';

/** Shows what the tyres are doing: the weight on each one, how much of its grip is in use, where its spring stands and the force it puts into the road. */
export class Telemetry {
  readonly el = document.createElement('canvas'); private c: CanvasRenderingContext2D; private trail: [number, number][] = []; private t = 0;
  constructor(root: HTMLElement) { const e = this.el; e.className = 'telemetry'; e.width = 460; e.height = 340; e.hidden = true; e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'Driving data'); root.append(e); this.c = e.getContext('2d')!; }
  update(car: CarBody | null, dt: number) {
    if (this.el.hidden !== !car) this.el.hidden = !car; if (!car || (this.t += dt) < 1 / 30) return; this.t = 0;
    const c = this.c, INK = 'rgba(255,255,255,.92)', DIM = 'rgba(255,255,255,.5)'; c.clearRect(0, 0, 460, 340); c.fillStyle = 'rgba(16,20,30,.78)'; c.beginPath(); c.roundRect(0, 0, 460, 340, 18); c.fill(); c.lineCap = 'round'; c.textBaseline = 'middle';
    c.strokeStyle = DIM; c.lineWidth = 2; c.beginPath(); c.roundRect(98, 58, 74, 218, 26); c.stroke(); c.beginPath(); c.moveTo(108, 118); c.lineTo(162, 118); c.moveTo(108, 214); c.lineTo(162, 214); c.stroke();
    car.tyres.forEach((t, i) => {
      const left = i % 2 === 0, x = left ? 70 : 200, y = i < 2 ? 92 : 242, hue = 130 - 130 * Math.min(1, t.used); /* the wheel, turned as it is steered */ c.save(); c.translate(x, y); if (i < 2) c.rotate(-car.steerAngle); c.fillStyle = t.touch ? `hsl(${hue} 75% 52%)` : 'rgba(255,255,255,.18)'; c.beginPath(); c.roundRect(-13, -31, 26, 62, 8); c.fill(); /* the push it gives the road */ const k = 46 / Math.max(1, car.spec.mass * 3); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(-t.side * k, -t.drive * k); c.stroke(); c.restore();
      /* spring travel */ const sx = left ? 30 : 236; c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(sx, y - 31, 7, 62); c.fillStyle = '#ffb27a'; c.fillRect(sx, y + 31 - 62 * t.spring, 7, 62 * t.spring); c.fillStyle = INK; c.font = '700 22px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(`${((t.load * 9.81) / PULL / 1000).toFixed(1)}`, x, y + (i < 2 ? -43 : 46));
    });
    c.textAlign = 'left'; c.font = '600 21px system-ui, sans-serif'; c.fillStyle = DIM; c.fillText('Tyre load, kN', 60, 24); c.fillText('Colour: grip used', 44, 320);
    /* cornering and braking, in g */ const X = 352, Y = 122, R = 74; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; for (const q of [0.5, 1]) { c.beginPath(); c.arc(X, Y, R * q, 0, 6.3); c.stroke(); } c.beginPath(); c.moveTo(X - R, Y); c.lineTo(X + R, Y); c.moveTo(X, Y - R); c.lineTo(X, Y + R); c.stroke(); this.trail.push([car.gSide, car.gAhead]); if (this.trail.length > 24) this.trail.shift(); const S = R / 4; this.trail.forEach(([a, b], i) => { const last = i === this.trail.length - 1; c.fillStyle = last ? '#ff7a45' : `rgba(255,178,122,${i / 60})`; c.beginPath(); c.arc(X - Math.max(-4, Math.min(4, a)) * S, Y - Math.max(-4, Math.min(4, b)) * S, last ? 8 : 5, 0, 6.3); c.fill(); });
    c.textAlign = 'center'; c.fillStyle = DIM; c.fillText('Ring: 4 g', X, 24); c.fillStyle = INK; c.font = '700 30px system-ui, sans-serif'; c.fillText(`${Math.hypot(car.gSide, car.gAhead).toFixed(2)} g`, X, 222); c.font = '600 20px system-ui, sans-serif'; const f = car.tyres.reduce((a, t) => a + t.drive, 0); c.fillText(`${f < 0 ? 'Braking' : 'Drive'} ${(Math.abs(f) / 1000).toFixed(1)} kN`, X, 254); c.fillText(`Road grip ${Math.round(car.surface * 100)}%`, X, 280); c.fillStyle = DIM; c.fillText(`${car.spec.mass} kg`, X, 306);
  }
}

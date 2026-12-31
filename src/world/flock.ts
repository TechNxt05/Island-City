import { Effect, Mesh, ShaderMaterial, VertexBuffer, VertexData, type Scene } from '../gfx/babylon';
import { ENV_GLSL, env } from '../gfx/env';

interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; beat: number; rate: number }
export const COUNT = 54;
/** Birds that keep together by three simple rules: do not crowd, fly the way your neighbours fly, and stay near them. Nothing here draws, so it can be tested. */
export class Flock {
  birds: Bird[] = []; private k = 0;
  constructor(public home: { x: number; y: number; z: number }, rnd: () => number = Math.random, n = COUNT) { for (let i = 0; i < n; i++) this.birds.push({ x: home.x + (rnd() - 0.5) * 30, y: home.y + (rnd() - 0.5) * 8, z: home.z + (rnd() - 0.5) * 30, vx: 6 + rnd() * 3, vy: 0, vz: (rnd() - 0.5) * 6, beat: rnd() * 6.28, rate: 7 + rnd() * 3 }); }
  /** `scare` is something to keep away from, such as an aircraft. `floor` is the lowest they fly. */
  step(dt: number, t: number, floor: number, scare?: { x: number; y: number; z: number } | null) {
    const B = this.birds, n = B.length, gx = this.home.x + Math.sin(t * 0.09) * 60, gz = this.home.z + Math.cos(t * 0.07) * 60, gy = Math.max(floor + 14, this.home.y + Math.sin(t * 0.13) * 9);
    /* a third of them look around in each step, and the rest fly on */ this.k = (this.k + 1) % 3;
    for (let i = 0; i < n; i++) {
      const b = B[i]; if (i % 3 === this.k) {
        let ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, sx = 0, sy = 0, sz = 0, m = 0; for (let j = 0; j < n; j++) { if (j === i) continue; const o = B[j], dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 144) continue; m++; ax += o.vx; ay += o.vy; az += o.vz; cx += dx; cy += dy; cz += dz; if (d2 < 9) { const w = 1 / (d2 + 0.2); sx -= dx * w; sy -= dy * w; sz -= dz * w; } }
        const h = dt * 3; if (m) { b.vx += ((ax / m - b.vx) * 0.9 + (cx / m) * 0.5 + sx * 9) * h; b.vy += ((ay / m - b.vy) * 0.9 + (cy / m) * 0.5 + sy * 9) * h; b.vz += ((az / m - b.vz) * 0.9 + (cz / m) * 0.5 + sz * 9) * h; }
        const dx = gx - b.x, dy = gy - b.y, dz = gz - b.z, L = Math.hypot(dx, dy, dz) || 1, pull = Math.min(1, L / 40) * 5; b.vx += (dx / L) * pull * h; b.vy += (dy / L) * pull * h; b.vz += (dz / L) * pull * h;
        if (scare) { const ex = b.x - scare.x, ey = b.y - scare.y, ez = b.z - scare.z, e = Math.hypot(ex, ey, ez) || 1; if (e < 26) { const q = ((26 - e) / 26) * 60 * h; b.vx += (ex / e) * q; b.vy += (Math.abs(ey) / e) * q; b.vz += (ez / e) * q; } }
      }
      if (b.y < floor + 5) b.vy += 14 * dt; const v = Math.hypot(b.vx, b.vy, b.vz) || 1, w = Math.max(6.5, Math.min(13, v)) / v; b.vx *= w; b.vy = Math.max(-4, Math.min(5, b.vy * w)); b.vz *= w; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; /* they glide on the way down */ b.beat += b.rate * dt * (b.vy < -0.8 ? 0.25 : 1);
    }
  }
}
Effect.ShadersStore.birdVertexShader = `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec4 c; varying vec3 w; void main(){ c=color; w=position; gl_Position=viewProjection*vec4(position,1.); }`;
Effect.ShadersStore.birdFragmentShader = `precision highp float; varying vec4 c; varying vec3 w; uniform vec3 eye; ${ENV_GLSL}
void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); if(n.y<0.) n=-n; float day=1.-eSun.w; vec3 col=c.rgb*(mix(vec3(.13,.15,.24),vec3(.62,.66,.74),day)+eSunC.rgb*max(dot(n,eSun.xyz),0.)*.7*day); float D=distance(w,eye); gl_FragColor=vec4(grade(mix(col,eHor.rgb,smoothstep(120.,420.,D)*.6)),1.); }`;
/* each bird: body and tail as one kite, and two wings of two parts each: 14 corners */
const V = 14, TRI = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 6, 5, 8, 9, 11, 10, 9, 12, 11, 11, 13, 10];
/** Draws one flock and moves it to wherever the player is. */
export class Birds {
  flock: Flock | null = null; private mesh: Mesh; private mat: ShaderMaterial; private P = new Float32Array(COUNT * V * 3); private C = new Float32Array(COUNT * V * 4); private kind = '';
  constructor(scene: Scene) {
    const m = (this.mesh = new Mesh('birds', scene)), idx: number[] = []; for (let i = 0; i < COUNT; i++) for (const t of TRI) idx.push(i * V + t); const d = new VertexData(); d.positions = this.P; d.indices = idx; d.applyToMesh(m, true); m.setVerticesData(VertexBuffer.ColorKind, this.C, true);
    this.mat = new ShaderMaterial('bird', scene, 'bird', { attributes: ['position', 'color'], uniforms: ['viewProjection', 'eye'], uniformBuffers: ['Env'] }); this.mat.backFaceCulling = false; this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect())); m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.setEnabled(false);
  }
  private paint(kind: string) { if (this.kind === kind) return; this.kind = kind; const gull = kind === 'gull', body = gull ? [0.95, 0.95, 0.96] : [0.13, 0.13, 0.17], tip = gull ? [0.2, 0.22, 0.26] : [0.09, 0.09, 0.12], wing = gull ? [0.72, 0.76, 0.82] : [0.16, 0.15, 0.2]; for (let i = 0; i < COUNT; i++) for (let k = 0; k < V; k++) { const c = k < 4 ? body : k === 8 || k === 13 ? tip : wing; this.C.set([c[0], c[1], c[2], 1], (i * V + k) * 4); } this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.C); }
  hide() { this.flock = null; if (this.mesh.isEnabled()) this.mesh.setEnabled(false); }
  update(dt: number, t: number, kind: 'gull' | 'dark', home: { x: number; y: number; z: number }, floor: number, eye: { x: number; y: number; z: number }, scare: { x: number; y: number; z: number } | null) {
    if (!this.flock) this.flock = new Flock(home); else { const h = this.flock.home; if (Math.hypot(h.x - home.x, h.z - home.z) > 260) this.flock = new Flock(home); else { const k = Math.min(1, dt * 0.15); h.x += (home.x - h.x) * k; h.y += (home.y - h.y) * k; h.z += (home.z - h.z) * k; } }
    this.paint(kind); this.flock.step(Math.min(dt, 0.05), t, floor, scare); if (!this.mesh.isEnabled()) this.mesh.setEnabled(true); this.mat.setVector3('eye', eye as never);
    const P = this.P, big = kind === 'gull' ? 1 : 0.55; let o = 0; for (const b of this.flock.birds) {
      const L = Math.hypot(b.vx, b.vz) || 1, fx = b.vx / L, fz = b.vz / L, up = Math.max(-0.5, Math.min(0.5, b.vy / 9)), s = big * 0.72, f = Math.sin(b.beat), a = 0.12 + f * 0.62, e = a + 0.35 * Math.cos(b.beat) - 0.15, ca = Math.cos(a) * 0.62, sa = Math.sin(a) * 0.62, cb = ca + Math.cos(e) * 0.75, sb = sa + Math.sin(e) * 0.75;
      /* r to the right, u up, q forward */ const put = (r: number, u: number, q: number) => { P[o++] = b.x + (fx * q - fz * r) * s; P[o++] = b.y + (u + q * up) * s; P[o++] = b.z + (fz * q + fx * r) * s; };
      put(0, 0.02, 0.62); put(0.11, 0, 0.05); put(0, 0.02, -0.62); put(-0.11, 0, 0.05); for (const w of [1, -1]) { put(w * 0.06, 0.03, 0.24); put(w * ca, sa, 0.26); put(w * ca, sa, -0.02); put(w * 0.06, 0.03, -0.16); put(w * cb, sb, -0.12); }
    } this.mesh.updateVerticesData(VertexBuffer.PositionKind, P);
  }
}

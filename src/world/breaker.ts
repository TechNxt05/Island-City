import { Effect, Mesh, ShaderMaterial, Texture, Vector3, VertexBuffer, VertexData, type Scene } from '../gfx/babylon';
import { clamp, lerp, noise, smooth, type V3 } from '../core/math';
import { ENV_GLSL, env } from '../gfx/env';
import { ripples, weave } from '../gfx/noise';
import { WAVE, broken, crest, faceAt } from '../game/sportRules';

Effect.ShadersStore.breakerVertexShader = `precision highp float; attribute vec3 position,normal; attribute vec4 color; uniform mat4 viewProjection,world; varying vec3 w,n; varying vec4 c; void main(){ vec4 g=world*vec4(position,1.); w=g.xyz; n=normal; c=color; gl_Position=viewProjection*g; }`;
Effect.ShadersStore.breakerFragmentShader = `precision highp float; varying vec3 w,n; varying vec4 c; uniform vec3 eye,fogC,rider; uniform vec2 fogR; uniform float time,light; uniform sampler2D ripT,weaveT; ${ENV_GLSL}
void main(){ vec3 V=normalize(eye-w),N=normalize(n); if(dot(N,V)<0.) N=-N; vec2 fl=vec2(w.x*.11,c.b*1.6-time*.42); /* water is drawn up the face */ vec2 r=texture2D(ripT,fl).xy*2.-1.,r2=texture2D(ripT,vec2(w.x*.31,c.b*4.-time*.8)).xy*2.-1.; N=normalize(N+vec3(r.x*.22+r2.x*.12,0.,r.y*.18+r2.y*.1));
 float F=pow(1.-max(dot(N,V),0.),4.)*.75+.03; vec3 deep=vec3(.010,.115,.19),green=vec3(.05,.52,.50); float thin=c.g; vec3 col=mix(deep,green,thin*.85)*(.55+.6*light); col+=green*pow(max(dot(-V,eSun.xyz),0.),3.)*thin*eSunC.rgb*.5;
 col=mix(col,mix(eHor.rgb,eTop.rgb,clamp(N.y,0.,1.)),F); vec3 H=normalize(V+eSun.xyz); col+=eSunC.rgb*pow(max(dot(N,H),0.),180.)*1.6;
 float t1=texture2D(weaveT,vec2(w.x*.16,c.b*.9-time*.30)).b,t2=texture2D(weaveT,w.xz*.37+vec2(time*.09,-time*.2)).b,lace=smoothstep(.62,.86,t1*.6+t2*.55)*(1.-c.g*.5); float fo=clamp(c.r*1.55-(1.-t2)*.75*(1.-c.r)+lace*.34*(c.r+.35),0.,1.);
 vec3 white=(mix(eHor.rgb,eTop.rgb,.3)*.62+eSunC.rgb*.42*max(dot(N,eSun.xyz)*.6+.4,0.))*(.80+.3*t2); col=mix(col,white,fo); float D=distance(eye,w); col=mix(col,fogC,clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.)); /* a soft window between the camera and the rider */ vec3 L=rider-eye; float len=length(L),k=dot(w-eye,L)/(len*len),off=distance(w,eye+L*clamp(k,0.,1.)),cut=mix(1.,smoothstep(.55,1.9,off),step(k,.97)*step(len,14.)); float A=c.a*mix(.1,1.,cut); if(A<.03) discard; gl_FragColor=vec4(grade(col),A); }`;

const U = 84, BACK = 9, FACE = 15, LIP = 9, COLS = BACK + FACE, ROWS = U + 1;
/** The rideable wave: a swell that steepens, throws its lip and falls apart into white water from one end to the other. */
export class Breaker {
  private mesh: Mesh; private lip: Mesh; private mat: ShaderMaterial; private p: Float32Array; private c: Float32Array; private lp: Float32Array; private lc: Float32Array; private idx: number[]; private lidx: number[];
  constructor(private scene: Scene) {
    const grid = (cols: number) => { const I: number[] = []; for (let i = 0; i < U; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + cols; I.push(a, a + 1, b, b, a + 1, b + 1); } return I; }; this.p = new Float32Array(ROWS * COLS * 3); this.c = new Float32Array(ROWS * COLS * 4); this.lp = new Float32Array(ROWS * LIP * 3); this.lc = new Float32Array(ROWS * LIP * 4); this.idx = grid(COLS); this.lidx = grid(LIP);
    const m = (this.mat = new ShaderMaterial('breaker', scene, 'breaker', { attributes: ['position', 'normal', 'color'], uniforms: ['world', 'viewProjection', 'eye', 'rider', 'time', 'light', 'fogC', 'fogR'], samplers: ['ripT', 'weaveT'], uniformBuffers: ['Env'], needAlphaBlending: true })); m.onBindObservable.add(() => env.bind(m.getEffect())); m.backFaceCulling = false; m.setTexture('ripT', ripples(scene) as Texture); m.setTexture('weaveT', weave(scene) as Texture);
    const make = (n: string, p: Float32Array, c: Float32Array, i: number[]) => { const q = new Mesh(n, scene), v = new VertexData(); v.positions = p; v.normals = new Float32Array(p.length); v.colors = c; v.indices = i; v.applyToMesh(q, true); q.material = m; q.isPickable = false; q.alwaysSelectAsActiveMesh = true; q.setEnabled(false); return q; }; this.mesh = make('breaker', this.p, this.c, this.idx); this.lip = make('lip', this.lp, this.lc, this.lidx); this.mesh.alphaIndex = 2; this.lip.alphaIndex = 3; this.mat.forceDepthWrite = true;
  }
  hide() { this.mesh.setEnabled(false); this.lip.setEnabled(false); }
  /** `z` is where the crest is, `curl` how far it has broken, `k` its size. */
  update(z: number, curl: number, k: number, t: number, light: number, eye: V3, rider: V3) {
    this.mesh.setEnabled(true); this.lip.setEnabled(true); const { p, c, lp, lc } = this, F = WAVE.face;
    for (let i = 0; i < ROWS; i++) {
      const u = (i / U - 0.5) * 2 * WAVE.half, b = broken(u, curl), H = crest(u, curl, k), hollow = smooth(-0.6, 0.7, b) * (1 - smooth(1.1, 2.2, b)), white = smooth(0.95, 1.5, b), rag = white * (noise(u * 0.5 + 9, t * 2.6) - 0.35) * 1.3, x = WAVE.x + u;
      for (let j = 0; j < COLS; j++) {
        const o = (i * COLS + j) * 3, q = (i * COLS + j) * 4; let y: number, dz: number, up: number; if (j < BACK) { const e = j / (BACK - 1); up = e; dz = 17 * (1 - e) ** 1.25; y = H * e * e * (3 - 2 * e); } else { const e = (j - BACK + 1) / FACE; up = 1 - e; dz = -F * e ** 1.15; y = H * faceAt(-dz, hollow); /* undercut below the lip */ dz += hollow * 0.9 * Math.sin(Math.min(1, e * 1.7) * Math.PI) * (H / WAVE.high); }
        const lump = white * (noise(u * 0.9 + j * 0.7, t * 3 + j) - 0.4) * 0.9 * (j > 4 ? 1 : 0.2); p[o] = x; p[o + 1] = y - 0.16 + (y > 0.05 ? rag * (y / WAVE.high) + lump * (0.3 + y * 0.35) : -0.1); p[o + 2] = z + dz - white * 1.4 * (j >= BACK ? 1 : 0); const edge = j === 0 || j === COLS - 1 ? 0 : j === 1 || j === COLS - 2 ? 0.55 : 1;
        c[q] = clamp(white * (j < BACK - 4 ? 0.35 : 1) + (j === BACK - 1 || j === BACK ? smooth(-1.6, 0.4, b) * 0.6 : 0) + hollow * (j > COLS - 5 ? 0.5 : 0), 0, 1); c[q + 1] = clamp((y / WAVE.high) ** 1.4 * 1.1, 0, 1); c[q + 2] = up; c[q + 3] = edge * smooth(0.02, 0.5, y + white * 0.4) * smooth(0, 0.35, H) * smooth(WAVE.half, WAVE.half - 14, Math.abs(u));
      }
      const rough = b + (noise(u * 0.7, 4) - 0.5) * 0.5, thrown = smooth(-1.5, 1.05, rough), on = smooth(-1.3, -0.4, rough) * (1 - smooth(1.2, 1.9, rough)); for (let j = 0; j < LIP; j++) { const o = (i * LIP + j) * 3, q = (i * LIP + j) * 4, r = (j / (LIP - 1)) * thrown; lp[o] = x + noise(u, j) * 0.2 * r; lp[o + 1] = H - 0.16 + H * (0.28 * r - 1.22 * r ** 2.6) + rag * 0.3; lp[o + 2] = z + 0.25 - r * F * 0.6; lc[q] = clamp(smooth(0.55, 1, j / LIP) * 0.95 * thrown + white * 0.7 + 0.12, 0, 1); lc[q + 1] = 1; lc[q + 2] = 1 + r; lc[q + 3] = on * smooth(0, 0.35, H) * (j === 0 ? 0.7 : j === LIP - 1 ? 0 : j === LIP - 2 ? 0.45 + 0.55 * noise(u * 1.3, t * 2) : 1); }
    }
    for (const [m, P, C, I] of [[this.mesh, p, c, this.idx], [this.lip, lp, lc, this.lidx]] as const) { const N = m.getVerticesData(VertexBuffer.NormalKind) as Float32Array; VertexData.ComputeNormals(P, I, N, { useRightHandedSystem: true }); m.updateVerticesData(VertexBuffer.PositionKind, P); m.updateVerticesData(VertexBuffer.NormalKind, N); m.updateVerticesData(VertexBuffer.ColorKind, C); }
    const m = this.mat, s = this.scene; m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setVector3('rider', new Vector3(rider.x, rider.y, rider.z)); m.setFloat('time', t); m.setFloat('light', light); m.setColor3('fogC', s.fogColor); m.setArray2('fogR', [s.fogStart, s.fogEnd]); void lerp;
  }
}

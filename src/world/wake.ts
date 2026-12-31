import { Effect, Mesh, ShaderMaterial, Vector3, VertexBuffer, VertexData, type Scene } from '../gfx/babylon';
import type { V3 } from '../core/math';
import { ENV_GLSL, env } from '../gfx/env';
import { weave } from '../gfx/noise';
import { DEPTH_GLSL, WAVE_GLSL } from './waves';
import type { Water } from './water';

Effect.ShadersStore.wakeVertexShader = `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; uniform float time,rough; varying vec4 c; varying vec3 w; ${WAVE_GLSL} ${DEPTH_GLSL}
void main(){ vec3 p=position; p.y=swell(p.xz,time).x*swellAt(seaDepth(p.xz),rough)+.07+position.y; c=color; w=p; gl_Position=viewProjection*vec4(p,1.); }`;
Effect.ShadersStore.wakeFragmentShader = `precision highp float; varying vec4 c; varying vec3 w; uniform vec3 eye; uniform vec2 fogR; uniform float light,time; uniform sampler2D weaveT; ${ENV_GLSL}
/* c: place across the trail, age, power, share of the width taken by the churned water */
void main(){ float glow=max(light,.34); float u=abs(c.x*2.-1.),age=c.y*12.,k=u/max(c.w,.02); vec2 P=w.xz; float D=distance(eye,w);
 float l1=texture2D(weaveT,P*.10+time*.004).b,l2=texture2D(weaveT,P*.31-time*.006).b,l3=mix(l2,texture2D(weaveT,P*.83).b,clamp(1.-D/60.,0.,1.)),lace=l1*.42+l2*.28+l3*.30,rag=texture2D(weaveT,P*.055).a-.5;
 /* white churned water straight behind, breaking up into lace as it spreads */ float core=1.-smoothstep(.62,1.12,k+rag*.7),mid=core*(.80*exp(-age*.36)+.16*exp(-age*.12)),edge=smoothstep(.55,.92,k+rag*.4)*(1.-smoothstep(.95,1.25,k+rag*.4))*exp(-age*.26)*.62;
 /* the bow wave: a crest on each side that runs outwards, breaking while it is young */ float at=.90+rag*.05,arm=smoothstep(at-.16,at,u)*smoothstep(at+.09,at+.01,u),brk=arm*exp(-age*.55)*.95;
 float end=smoothstep(1.,.7,c.y)*smoothstep(0.,.16,age),want=clamp((max(mid,edge)+brk)*c.z,0.,1.)*end,f=smoothstep(1.-want,1.36-want,lace)*step(.01,want); float fg=clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.);
 float air=core*exp(-age*.2)*.55*c.z*end,lit=arm*exp(-age*.22)*.34*c.z*end,dark=smoothstep(at-.42,at-.16,u)*smoothstep(at-.02,at-.14,u)*exp(-age*.22)*.26*c.z*end;
 /* bubbles turn the water pale green, the crest catches the sky, its trough is darker */ vec3 col=vec3(.004,.10,.19)*light; float al=dark; col=mix(col,eHor.rgb*.8+vec3(.02,.10,.12)*light,lit/max(al+lit,.001)); al=al+lit*(1.-al); col=mix(col,vec3(.20,.66,.68)*glow,air/max(al+air,.001)); al=al+air*(1.-al); float snow=f*.94; col=mix(col,mix(vec3(.62,.80,1.),vec3(.96,.98,.99),smoothstep(.25,.6,light))*glow*(.62+.42*l3),snow/max(al*(1.-snow)+snow,.001)); al=al*(1.-snow)+snow;
 gl_FragColor=vec4(grade(col),al*(1.-fg)); }`;

const BOATS = 6, PTS = 52, ACROSS = 13, LIFE = 12;
interface Trail { id: number; pts: { x: number; z: number; dx: number; dz: number; born: number; half: number; power: number }[]; seen: number }
/** Foam trails behind moving boats, all in one draw call. */
export class Wakes {
  private m: Mesh; private mat: ShaderMaterial; private pos = new Float32Array(BOATS * PTS * ACROSS * 3); private col = new Float32Array(BOATS * PTS * ACROSS * 4); private trails: Trail[] = []; private t = 0; private live = false;
  constructor(private scene: Scene, private water: Water) {
    const idx: number[] = []; for (let b = 0; b < BOATS; b++) for (let i = 0; i < PTS - 1; i++) for (let k = 0; k < ACROSS - 1; k++) { const a = (b * PTS + i) * ACROSS + k, c = a + ACROSS; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    const v = new VertexData(); v.positions = this.pos; v.colors = this.col; v.indices = idx; this.m = new Mesh('wake', scene); v.applyToMesh(this.m, true);
    const m = (this.mat = new ShaderMaterial('wake', scene, 'wake', { attributes: ['position', 'color'], uniforms: ['viewProjection', 'eye', 'time', 'rough', 'fogR', 'light', 'area'], samplers: ['depthT', 'weaveT'], uniformBuffers: ['Env'], needAlphaBlending: true })); m.onBindObservable.add(() => env.bind(m.getEffect())); m.backFaceCulling = false; m.disableDepthWrite = true; m.zOffset = -2; m.setTexture('weaveT', weave(scene));
    this.m.material = m; this.m.alphaIndex = 900; this.water.mesh.alphaIndex = 800; this.m.isPickable = false; this.m.alwaysSelectAsActiveMesh = true; this.m.setEnabled(false);
  }
  /** Adds to the trail of one boat: where its stern is, which way it points, half its width and how fast it goes. */
  trail(id: number, at: V3, yaw: number, half: number, speed: number) {
    let q = this.trails.find((r) => r.id === id); if (!q) { if (Math.abs(speed) < 1.5) return; if (this.trails.length >= BOATS) return; q = { id, pts: [], seen: 0 }; this.trails.push(q); } q.seen = this.t;
    const l = q.pts[0], p = { x: at.x, z: at.z, dx: Math.sin(yaw), dz: Math.cos(yaw), born: this.t, half, power: Math.min(1, Math.max(0, Math.abs(speed) - 1.5) / 9) }; if (!l || Math.hypot(at.x - l.x, at.z - l.z) > 60) { q.pts = [p, { ...p }]; return; }
    const n = q.pts[1]; q.pts[0] = p; if (Math.hypot(at.x - n.x, at.z - n.z) > 1.6 + Math.abs(speed) * 0.13 || this.t - n.born > 0.5) { q.pts.unshift({ ...p }); if (q.pts.length > PTS) q.pts.pop(); }
  }
  update(dt: number, eye: V3) {
    this.t += dt; for (const q of this.trails) { while (q.pts.length && this.t - q.pts[q.pts.length - 1].born > LIFE) q.pts.pop(); } this.trails = this.trails.filter((q) => q.pts.length > 1); const on = this.trails.length > 0; if (on !== this.live) { this.live = on; this.m.setEnabled(on); } if (!on) return;
    for (let b = 0; b < BOATS; b++) { const q = this.trails[b]; for (let i = 0; i < PTS; i++) { const p = q?.pts[Math.min(i, q.pts.length - 1)], age = p ? this.t - p.born : 0, w = p ? p.half * 0.95 + age * (0.5 + 2.1 * p.power) : 0, core = p ? p.half * 0.95 + age * 0.38 : 0, lift = p ? p.power * 0.3 * Math.exp(-age * 0.9) * Math.min(1, age * 5) : 0; for (let k = 0; k < ACROSS; k++) { const v = (b * PTS + i) * ACROSS + k, u = k / (ACROSS - 1), o = (u * 2 - 1) * w; this.pos[v * 3] = p ? p.x + p.dz * o : 0; this.pos[v * 3 + 1] = lift * Math.max(0, 1 - Math.abs(Math.abs(u * 2 - 1) - 0.86) * 5); this.pos[v * 3 + 2] = p ? p.z - p.dx * o : 0; this.col[v * 4] = u; this.col[v * 4 + 1] = Math.min(1, age / LIFE); this.col[v * 4 + 2] = p ? p.power : 0; this.col[v * 4 + 3] = w ? core / w : 1; } } }
    this.m.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.m.updateVerticesData(VertexBuffer.ColorKind, this.col); const m = this.mat, s = this.scene; this.water.share(m); m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setArray2('fogR', [s.fogStart, s.fogEnd]);
  }
}

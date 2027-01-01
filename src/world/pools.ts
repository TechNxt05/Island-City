import { Color3 } from '../gfx/babylonExtra';
import { Effect, Mesh, ShaderMaterial, VertexData, type Scene } from '../gfx/babylon';
import { ENV_GLSL, env } from '../gfx/env';
import { ripples, weave } from '../gfx/noise';
import type { V3 } from '../core/math';
import { BASINS } from './layout';
import { HAL, lifted } from '../resort/isleplan';
import type { Sky } from './sky';
import type { Water } from './water';

/* Water you can look into: the tiles below show through, light plays over them, the surface mirrors the sky, and from below it is a bright rippling window. */
Effect.ShadersStore.basinVertexShader = `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec3 w; varying vec4 k; void main(){ w=position; k=color; gl_Position=viewProjection*vec4(position,1.); }`;
Effect.ShadersStore.basinFragmentShader = `precision highp float; varying vec3 w; varying vec4 k; uniform vec3 eye,fogC,who; uniform vec2 fogR; uniform float time,light,night; uniform sampler2D ripT,weaveT;
${ENV_GLSL}
vec2 rip(vec2 p){ return texture2D(ripT,p).xy*2.-1.; }
/* the net of light that waves throw on the floor */ float net(vec2 p){ float a=texture2D(weaveT,p*.19+time*vec2(.013,.009)).b,b=texture2D(weaveT,p.yx*.23-time*vec2(.011,.015)).b; return pow(clamp(a*b*2.1,0.,1.),2.2); }
void main(){ vec3 V=eye-w; float D=length(V); V/=D; vec2 P=w.xz; bool under=eye.y<w.y;
 vec2 a=rip(P*.11+time*vec2(.021,.014)),b=rip(vec2(P.x*.6-P.y*.8,P.x*.8+P.y*.6)*.23-time*vec2(.027,.035)),c=rip(P*.61+time*vec2(.05,-.04)); vec2 s=(a*.5+b*.4)*.16+c*.05*clamp(1.-D/30.,0.,1.);
 { /* rings that run out from a swimmer */ vec2 q=P-who.xy; float r=length(q); s+=q/max(r,.1)*sin(r*5.2-time*7.)*.20*who.z*exp(-r*.55); }
 vec3 N=normalize(vec3(-s.x,1.,-s.y)); float depth=k.x*4.,edge=k.y*8.; vec3 col; float al;
 if(under){ float up=smoothstep(.55,.80,-V.y+(a.x+b.y)*.07); vec3 R=vec3(.10,.42,.50)*light; col=mix(R,mix(eHor.rgb,vec3(.75,.97,1.),.55)*light+eSunC.rgb*pow(max(dot(normalize(-V+vec3(s.x,0.,s.y)*.6),eSun.xyz),0.),60.)*.9,up); col+=vec3(.5,.8,.8)*net(P*1.3+s)*light*(.3+up*.4); al=mix(.90,.72,up); }
 else { float fr=.02+.90*pow(1.-max(dot(N,V),0.),5.); float path=depth/max(V.y,.22); vec3 T=vec3(.05,.52,.62)*light; al=clamp(1.-exp(-path*.20),.10,.72);
  /* where the eye's ray, bent by the water, meets the tiles */ vec3 L=refract(-V,N,.75); vec2 F=P+L.xz/max(-L.y,.3)*depth; float sh=net(F)*exp(-path*.12); col=T+vec3(.62,.95,.92)*sh*(.25+.75*light)*.75; al=min(1.,al+sh*.34);
  /* lamps in the wall after dark */ col+=vec3(.10,.55,.66)*night*(.55+.45*exp(-edge*.5)); al=mix(al,min(1.,al+.16),night);
  vec3 Rr=reflect(-V,N); Rr.y=abs(Rr.y); vec3 rc=skyAt(Rr)+sunHaze(Rr)*.5; col=mix(col,rc,fr); al=mix(al,1.,fr); vec3 H=normalize(V+eSun.xyz); float g=pow(max(dot(N,H),0.),520.)*1.6*(1.-eSunC.w); col+=eSunC.rgb*g; al=min(1.,al+g);
  float rim=smoothstep(.10,.0,edge+.03*sin(time*1.7+P.x*3.+P.y*2.)); col=mix(col,vec3(.85,.97,1.)*light,rim*.35); al=max(al,rim*.35); }
 float fg=clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.); col=mix(col,fogC,fg); gl_FragColor=vec4(grade(col),mix(al,1.,fg)); }`;

/** Cells across one basin: enough for the waves of the wave pool, and for the rim. */
const cells = (h: number, big: boolean) => Math.max(2, Math.ceil((h * 2) / (big ? 1.2 : 2.5)));
/** The water of every pool one can swim in, drawn as one mesh. */
export class PoolWater { readonly list = BASINS;
  mesh: Mesh; private mat: ShaderMaterial; private pos: number[] = []; private wavy: { i: number; x: number; z: number; y: number }[] = []; private stir = 0;
  constructor(scene: Scene) {
    const idx: number[] = [], col: number[] = [], pos = this.pos;
    for (const p of BASINS) {
      const y = p.top - 0.18, nx = cells(p.hx, !!p.waves), nz = cells(p.hz, !!p.waves), o = pos.length / 3, deep = Math.min(1, (y - p.y) / 4);
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = -p.hx + (i / nx) * p.hx * 2, v = -p.hz + (j / nz) * p.hz * 2; if (p.waves) this.wavy.push({ i: pos.length + 1, x: p.x + u, z: p.z + v, y }); pos.push(p.x + u, y, p.z + v); col.push(deep, Math.min(1, Math.min(p.hx - Math.abs(u), p.hz - Math.abs(v)) / 8), 0, 1); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const m = (this.mesh = new Mesh('pools', scene, null, null, false)), v = new VertexData(); v.positions = pos; v.colors = col; v.indices = idx; v.applyToMesh(m, true);
    this.mat = new ShaderMaterial('pools', scene, 'basin', { attributes: ['position', 'color'], uniforms: ['viewProjection', 'eye', 'time', 'light', 'night', 'fogC', 'fogR', 'who'], samplers: ['ripT', 'weaveT'], uniformBuffers: ['Env'], needAlphaBlending: true }); this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect()));
    this.mat.backFaceCulling = false; this.mat.setTexture('ripT', ripples(scene)); this.mat.setTexture('weaveT', weave(scene)); m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.alphaIndex = 2;
  }
  /** `swimmer` is where somebody stirs the water, and how fast. */
  update(dt: number, eye: V3, sky: Sky, sea: Water, swimmer: { x: number; z: number; speed: number } | null) {
    const near = BASINS.some((p) => Math.abs(eye.x - p.x) < p.hx + 420 && Math.abs(eye.z - p.z) < p.hz + 420); this.mesh.setEnabled(near && !sky.indoor); if (!near) return;
    const m = this.mat, s = this.mesh.getScene(); this.stir += ((swimmer ? Math.min(1, 0.25 + swimmer.speed * 0.4) : 0) - this.stir) * Math.min(1, dt * 3);
    m.setVector3('eye', s.activeCamera!.globalPosition); m.setFloat('time', sea.time % 1000); m.setFloat('light', sea.glow); m.setFloat('night', sky.night); m.setColor3('fogC', s.fogColor as Color3); m.setArray2('fogR', [s.fogStart, s.fogEnd]); m.setArray3('who', [swimmer?.x ?? this.last.x, swimmer?.z ?? this.last.z, this.stir]); if (swimmer) this.last = { x: swimmer.x, z: swimmer.z };
    if (this.wavy.length && Math.abs(eye.x - HAL.x) < 400 && Math.abs(eye.z - HAL.z) < 400) { for (const w of this.wavy) this.pos[w.i] = w.y + lifted(w.x - HAL.x, w.z - HAL.z); this.mesh.updateVerticesData('position', this.pos); }
  }
  private last = { x: 0, z: 0 };
}

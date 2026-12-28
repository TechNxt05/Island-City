import { Color3, Constants } from '../gfx/babylonExtra';
import { Effect, Mesh, RawTexture, ShaderMaterial, Texture, Vector3, VertexData, type Scene } from '../gfx/babylon';
import { clamp, type V3 } from '../core/math';
import { MAIN, fields, heightAt, type Field } from './terrain';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { Sky } from './sky';
import { ENV_GLSL, env } from '../gfx/env';
import { waveHeight } from './waves';

Effect.ShadersStore.seaVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; uniform float time; varying vec3 w; varying float cres;
void main(){ vec3 p=position; p.x+=floor(eye.x/8.)*8.; p.z+=floor(eye.z/8.)*8.; float f=clamp(1.-length(position.xz)/700.,0.,1.);
 float a=sin(p.x*.045+time*.9)*.28+sin(p.z*.06+p.x*.02+time*1.15)*.22+sin((p.x-p.z)*.11+time*1.7)*.08; p.y=a*f; cres=a; w=p; gl_Position=viewProjection*vec4(p,1.); }`;
Effect.ShadersStore.seaFragmentShader = `precision highp float; varying vec3 w; varying float cres; uniform vec3 eye,sun,sunC,sky,fogC; uniform vec2 fogR; uniform float time,light; uniform vec3 area; uniform sampler2D depthT,mirT; uniform mat4 mirM; uniform float mirK;
${ENV_GLSL}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ vec3 V=eye-w; float D=length(V); V/=D; vec2 uv=(w.xz-area.xy)/(area.z*2.)+.5; float ground=texture2D(depthT,uv).r*64.-48.;
 float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); float depth=mix(46.,-ground,inside);
 float far=clamp(1.-D/420.,0.,1.); vec2 q=w.xz*.35; float e=.35; float a=n(q+time*.7)+.5*n(q*2.3-time*.9),b=n(q+vec2(e,0.)+time*.7)+.5*n((q+vec2(e,0.))*2.3-time*.9),c=n(q+vec2(0.,e)+time*.7)+.5*n((q+vec2(0.,e))*2.3-time*.9);
 vec3 N=normalize(vec3((a-b)*.55*far,1.,(a-c)*.55*far));
 float fr=pow(1.-max(dot(N,V),0.),4.)*.75+.05; vec3 deep=vec3(.02,.17,.30),shal=vec3(.10,.55,.58);
 vec3 col=mix(shal,deep,smoothstep(0.,16.,depth))*light; vec3 R=reflect(-V,N); R.y=abs(R.y); col=mix(col,eye.y<0.?sky:mix(sky,skyAt(R)+sunHaze(R)*.6,.8),fr);
 if(mirK>.0){ vec4 mp=mirM*vec4(w.x,0.,w.z,1.); vec2 mu=mp.xy/mp.w*.5+.5+N.xz*.06; vec3 mc=texture2D(mirT,clamp(mu,.002,.998)).rgb; col=mix(col,mc,clamp(fr*1.25,0.,.85)*mirK); } float sp=pow(max(dot(N,normalize(V+sun)),0.),180.); col+=sunC*sp*.9;
 float foam=smoothstep(1.5,.0,depth+sin(time*1.1+w.x*.12+w.z*.09)*.5)*step(.42,n(w.xz*.9+time*.35)); col=mix(col,vec3(.95)*light,foam*.8);
 float al=mix(.45,.93,smoothstep(0.,6.,depth)); al=max(al,max(fr,foam*.8)); if(eye.y<0.)al=.55;
 float fg=clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.); col=mix(col,fogC,fg)+sunHaze(-V)*fg; gl_FragColor=vec4(grade(col),mix(al,1.,fg)); }`;

export class Water {
  /** Set by the optional sea reflections. */
  mirrorOn = false; private mirror: RenderTargetTexture | null = null; private blank: Texture;
  time = 0; mat: ShaderMaterial; mesh: Mesh;
  constructor(private scene: Scene) {
    const tex = this.depth(MAIN);
    // Fine rings close by, coarse ones out to the horizon.
    const R = [0, 8, 16, 26, 38, 52, 68, 88, 112, 142, 180, 230, 300, 400, 560, 800, 1200, 2400], S = 48, pos: number[] = [], idx: number[] = [];
    for (const r of R) for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const m = (this.mesh = new Mesh('sea', scene)), v = new VertexData(); v.positions = pos; v.indices = idx; v.applyToMesh(m);
    this.mat = new ShaderMaterial('sea', scene, 'sea', { attributes: ['position'], uniforms: ['viewProjection', 'eye', 'time', 'sun', 'sunC', 'sky', 'fogC', 'fogR', 'light', 'mirM', 'mirK', 'area'], samplers: ['depthT', 'mirT'], uniformBuffers: ['Env'], needAlphaBlending: true }); this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect()));
    this.mat.backFaceCulling = false; this.mat.setTexture('depthT', tex); this.mat.setTexture('mirT', tex); this.blank = tex; this.mat.setFloat('mirK', 0); m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
  }
  update(dt: number, eye: V3, sky: Sky) {
    this.time += dt; this.survey(eye); const m = this.mat, s = this.scene;
    m.setFloat('time', this.time); m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setVector3('sun', sky.dir); m.setColor3('sunC', sky.sun.diffuse.scale(sky.sun.intensity)); m.setColor3('sky', Color3.Lerp(sky.fog, new Color3(0.4, 0.62, 0.85), 0.35 * (1 - sky.night)));
    if (this.mirror) m.setMatrix('mirM', this.mirror.getReflectionTextureMatrix()); m.setFloat('mirK', this.mirror && this.mirrorOn ? 1 : 0); m.setColor3('fogC', s.fogColor); m.setArray2('fogR', [s.fogStart, s.fogEnd]); m.setFloat('light', 0.18 + 0.82 * (1 - sky.night) * (1 - sky.wet * 0.35));
  }
  private tex = new Map<Field, Texture>(); private area: Field | null = null;
  private depth(f: Field) { let t = this.tex.get(f); if (t) return t; const d = new Uint8Array(f.grid * f.grid); for (let i = 0; i < d.length; i++) d[i] = clamp(((f.heights[i] + 48) / 64) * 255, 0, 255); t = new RawTexture(d, f.grid, f.grid, Constants.TEXTUREFORMAT_R, this.scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; this.tex.set(f, t); return t; }
  /** Uses the sea floor of the nearest island. */
  private survey(e: V3) { let best = MAIN, bd = Infinity; for (const f of fields) { const d = Math.hypot(e.x - f.cx, e.z - f.cz) - f.half; if (d < bd) { bd = d; best = f; } } if (best === this.area) return; this.area = best; this.mat.setTexture('depthT', this.depth(best)); this.mat.setVector3('area', new Vector3(best.cx, best.cz, best.half)); }
  setMirror(m: RenderTargetTexture | null) { this.mirror = m; this.mirrorOn = false; this.mat.setTexture('mirT', m ?? this.blank); }
  /** Whether open water is close enough for a mirror image to matter. */
  near(e: V3) { for (const r of [0, 60, 140, 240]) for (let a = 0; a < 8; a++) if (heightAt(e.x + Math.cos(a * 0.785) * r, e.z + Math.sin(a * 0.785) * r) < -0.5) return true; return false; }
  heightAt(x: number, z: number) { return waveHeight(x, z, this.time); }
}

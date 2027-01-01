import { Color3, Constants } from '../gfx/babylonExtra';
import { MOUTHS, TUBE } from './crossings';
import { Effect, Mesh, RawTexture, ShaderMaterial, Texture, Vector3, VertexData, type Scene, type AbstractMesh } from '../gfx/babylon';
import { type V3 } from '../core/math';
import { MAIN, fields, heightAt, type Field } from './terrain';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { Sky } from './sky';
import { openSea } from './edge';
import { ENV_GLSL, env } from '../gfx/env';
import { DEPTH_GLSL, WAVE_GLSL, packDepth, swellAt, waveHeight } from './waves';
import { HEAP_GLSL, cumulus } from '../gfx/clouds';
import { ripples, weave } from '../gfx/noise';

Effect.ShadersStore.seaVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; uniform float time,rough; varying vec3 w; varying vec4 sw; ${WAVE_GLSL} ${DEPTH_GLSL}
void main(){ vec3 p=position; p.x+=floor(eye.x/8.)*8.; p.z+=floor(eye.z/8.)*8.; float f=clamp(1.-length(position.xz)/700.,0.,1.); vec3 a=swell(p.xz,time); float k=swellAt(seaDepth(p.xz),rough)*f; p.y=a.x*k; sw=vec4(a.yz*k,a.x/.79,k); w=p; gl_Position=viewProjection*vec4(p,1.); }`;
Effect.ShadersStore.seaFragmentShader = `precision highp float; varying vec3 w; varying vec4 sw; uniform vec3 eye,sun,sunC,sky,fogC; uniform vec2 fogR; uniform float time,light,rough; uniform sampler2D mirT,ripT,weaveT; uniform mat4 mirM; uniform float mirK; uniform vec3 mouA,mouB,mouR;
${ENV_GLSL} ${DEPTH_GLSL} ${HEAP_GLSL}
vec2 rip(vec2 p){ return texture2D(ripT,p).xy*2.-1.; }
void main(){ if(mouR.x>0.){ /* no water inside the glass where the sea road goes under */ vec2 a=mouA.xz,d=mouB.xz-a,p=w.xz-a; float L=length(d); d/=L; float s=dot(p,d),o=p.x*d.y-p.y*d.x,y=mix(mouA.y,mouB.y,s/L); if(s>-6.&&s<L+6.&&o*o+y*y<mouR.x*mouR.x) discard; } vec3 V=eye-w; float D=length(V); V/=D; vec2 P=w.xz; float depth=seaDepth(P); { /* the sea floor map ends in a square: let it sink into the deep before its edge */ vec2 e=abs(P-area.xy)/area.z; depth=mix(depth,max(depth,46.),smoothstep(.84,.99,max(e.x,e.y))); }
 /* three sizes of wind waves drifting across each other, on top of the swell */
 float near=clamp(1.-D/90.,0.,1.); vec2 a=rip(P*.021+time*vec2(.006,.004)),b=rip(vec2(P.x*.8-P.y*.6,P.x*.6+P.y*.8)*.067-time*vec2(.011,.017)),c=rip(vec2(P.x*.6+P.y*.8,P.y*.6-P.x*.8)*.23+time*vec2(.05,.03));
 /* short steep wind waves with sharpened crests */ vec2 e=rip(vec2(P.x*.38+P.y*.92,P.y*.38-P.x*.92)*.0085-time*vec2(.0021,.0034)); vec4 ra=texture2D(ripT,vec2(P.x*.92-P.y*.38,P.x*.38+P.y*.92)*.034+time*vec2(.009,-.012)); vec2 g=(ra.xy*2.-1.)*(.6+ra.z*.9); float open=smoothstep(3.,16.,depth); vec2 s=sw.xy*1.25+(a*.16+b*.17+(g*.17+e*.10)*open)*rough+c*.15*near; if(D<34.){ /* fine wrinkles right by the viewer */ s+=(rip(P*.71-time*vec2(.09,.07))+rip(vec2(-P.y,P.x)*.93+time*vec2(.08,-.11)))*.085*(1.-D/34.); } vec3 N=normalize(vec3(-s.x,1.,-s.y));
 float fr=min(.02+.9*pow(1.-max(dot(N,V),0.),5.),mix(.92,.62,smoothstep(40.,260.,D))); vec3 deep=vec3(.012,.200,.390),mid=vec3(.012,.44,.52),shal=vec3(.20,.74,.68); /* clear over sand, turquoise over the shelf, blue beyond it */ float shelf=depth*(.82+.36*texture2D(weaveT,P*.0042).a);
 vec3 col=mix(mix(shal,mid,smoothstep(0.,6.,shelf)),deep,smoothstep(5.,30.,shelf));
 float up=max(sw.z,0.)*sw.w+max(a.x+b.y,0.)*.25; col+=vec3(.015,.12,.11)*up*(.45+.9*pow(max(dot(-V.xz,normalize(sun.xz+.001)),0.),2.)); /* light glows through the crests */
 vec2 cp=(P+sun.xz/max(sun.y,.2)*160.)*eCloud.w+eCloud.xy; float shade=1.-eCloud.z*1.1*smoothstep(.5,.68,texture2D(weaveT,cp).r); col*=light*(.35+.65*shade);
 vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 rc=skyAt(R)+sunHaze(R)*.6; vec2 q=R.xz/(R.y+.10)*.085+eCloud.xy*.5; float cl=smoothstep(.5,.72,texture2D(weaveT,q,1.).r)*smoothstep(.03,.25,R.y); rc=mix(rc,eHor.rgb*.8+eSunC.rgb*.25,cl*.45); { vec4 hp=heaps(normalize(vec3(R.x,max(R.y,.03),R.z)),vec2(0.)); rc=mix(rc,hp.rgb,hp.a*.85); }
 col=mix(col,eye.y<0.?sky:rc,fr);
 if(mirK>.0){ vec4 mp=mirM*vec4(w.x,0.,w.z,1.); vec2 mu=mp.xy/mp.w*.5+.5+N.xz*.06; vec3 mc=texture2D(mirT,clamp(mu,.002,.998)).rgb; /* far waves tilt every way, so together they mirror less */ col=mix(col,mc*mix(1.,.86,smoothstep(20.,160.,D)),clamp(fr*1.25,0.,mix(.85,.42,smoothstep(20.,200.,D)))*mirK); }
 /* sun glitter: a broad path of light, and hard sparkles close by */
 vec3 H=normalize(V+sun); float nh=max(dot(N,H),0.),far=clamp(D/260.,0.,1.); col+=sunC*(pow(nh,mix(260.,70.,far))*mix(.9,.55,far)+pow(max(dot(normalize(N+vec3(c.x,0.,c.y)*.22),H),0.),1400.)*3.*near)*shade;
 { /* hundreds of separate sparks along the sun's road, wide under a low sun */ vec2 sk=P*mix(1.1,.16,smoothstep(30.,340.,D)); vec2 g1=rip(sk*.31+time*vec2(.021,.016)),g2=rip(vec2(sk.y,-sk.x)*.43-time*vec2(.017,.024)); vec3 M=normalize(N+vec3(g1.x+g2.y,0.,g1.y+g2.x)*mix(.17,.27,smoothstep(.45,.1,sun.y))); float hit=pow(max(dot(M,H),0.),420.),az=dot(normalize(-V.xz),normalize(sun.xz+1e-4)); col+=sunC*vec3(1.,.95,.86)*smoothstep(.22,.75,hit)*smoothstep(.55,.95,az)*(1.-eSunC.w)*(1.-.75*eSun.w)*1.5*shade; }
 /* foam: a wash along the beach, lines rolling in, and white caps when it blows */
 float l1=texture2D(weaveT,P*.055+time*vec2(.004,.003)+a*.02).b,l2=texture2D(weaveT,P*.16-time*vec2(.006,.002)).b,fz=texture2D(weaveT,P*.012).a,fine=mix(l2,texture2D(weaveT,P*.47+time*vec2(.007,-.005)).b,.55*clamp(1.-D/70.,0.,1.)),lace=l1*.52+fine*.48,d=depth+sw.z*sw.w*.6;
 float wash=smoothstep(1.1,.05,d+.28*sin(time*.8+fz*18.)),roll=smoothstep(.6,1.,sin(d*2.9+time*1.05+fz*9.))*smoothstep(3.4,.5,d),squall=smoothstep(1.05,1.8,rough+sw.w*.12),cap=smoothstep(mix(.62,.16,squall),mix(1.05,.85,squall),sw.z*.55+g.x*.6+e.y*.35)*squall*open;
 { /* a gale turns the sea green-grey and draws foam out along the wind */ float gl=eSunC.w; col=mix(col,vec3(dot(col,vec3(.3,.5,.2)))*vec3(.90,1.05,1.06)*1.25+.02,gl*.6); vec2 q=vec2(P.x*.92-P.y*.38,P.x*.38+P.y*.92); cap=max(cap,smoothstep(.62,.95,texture2D(weaveT,q*vec2(.045,.011)+time*vec2(.004,.0)).b)*gl*smoothstep(1.5,2.,rough)*.55*open); }
 float want=clamp(wash*.80+roll*.62+cap,0.,1.),foam=smoothstep(1.-want,1.30-want,lace)*step(.01,want)*clamp(1.4-D/500.,0.,1.); col=mix(col,vec3(.96,.98,.98)*light*(.6+.4*shade)*(.84+.2*fine),foam*.9);
 /* looking straight down you see further into it than along it */ float al=mix(.16,.84,1.-exp(-max(depth,0.)*.19/(.34+.66*max(V.y,0.)))); al=max(al,max(fr,foam*.9)); al=mix(al,1.,smoothstep(34.,45.,depth)); /* no sea floor is drawn under the open sea, so nothing may show through */ if(eye.y<0.){ /* from below: a bright round window straight up, a mirror of the deep further out */ float up=smoothstep(.48,.80,-V.y+(a.x+b.y)*.10+c.x*.06); col=mix(fogC*.85,mix(vec3(.42,.86,.92),vec3(.92,1.,1.),pow(max(dot(-V,sun),0.),24.))*light,up)+vec3(.35,.6,.6)*light*pow(max(l1*l2*1.7,0.),4.)*(.25+up*.6); al=.92; }
 float fg=clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.); col=mix(col,fogC,fg)+sunHaze(-V)*fg; /* past the haze the open sea shows again as a blue band under the horizon */ if(eye.y>0.){ vec3 off=mix(eHor.rgb,eTop.rgb*.55+eHor.rgb*.18,.62)+sunHaze(-V)*.8; col=mix(col,off,fg*smoothstep(fogR.y*1.15,fogR.y*3.6,D)*.62*(1.-eSunC.w*.85)); } gl_FragColor=vec4(grade(col),mix(al,1.,fg)); }`;

export class Water {
  /** Set by the optional sea reflections. */
  mirrorOn = false; private mirror: RenderTargetTexture | null = null; private blank: Texture;
  time = 0; /** Height of the swell: 1 on a fair day, more in rain. */ rough = 1; mat: ShaderMaterial; mesh: Mesh;
  constructor(private scene: Scene) {
    const tex = this.depth(MAIN);
    // Fine rings close by, coarse ones out to the horizon.
    const R = [0, 8, 16, 26, 38, 52, 68, 88, 112, 142, 180, 230, 300, 400, 560, 800, 1200, 2400, 5200, 12000], S = 72, pos: number[] = [], idx: number[] = [];
    for (const r of R) for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const m = (this.mesh = new Mesh('sea', scene)), v = new VertexData(); v.positions = pos; v.indices = idx; v.applyToMesh(m);
    this.mat = new ShaderMaterial('sea', scene, 'sea', { attributes: ['position'], uniforms: ['viewProjection', 'eye', 'time', 'sun', 'sunC', 'sky', 'fogC', 'fogR', 'light', 'mirM', 'mirK', 'area', 'rough', 'mouA', 'mouB', 'mouR'], samplers: ['depthT', 'mirT', 'ripT', 'weaveT', 'cumT'], uniformBuffers: ['Env'], needAlphaBlending: true }); this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect()));
    this.mat.backFaceCulling = false; this.mat.setTexture('depthT', tex); this.mat.setTexture('mirT', tex); this.mat.setTexture('ripT', ripples(scene)); this.mat.setTexture('weaveT', weave(scene)); this.mat.setTexture('cumT', cumulus(scene)); this.blank = tex; this.mat.setFloat('mirK', 0); m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
  }
  owns(m: AbstractMesh) { return m === this.mesh; }
  update(dt: number, eye: V3, sky: Sky) {
    this.time += dt; this.survey(eye); const m = this.mat, s = this.scene; this.rough += (1 + sky.wet * (0.6 + sky.gale * 0.35) + sky.breeze * 0.45 - this.rough) * Math.min(1, dt * 0.15); m.setFloat('rough', this.rough);
    { const d = (q: (typeof MOUTHS)[0]) => Math.hypot(q.a.x - eye.x, q.a.z - eye.z), q = MOUTHS.reduce((a, b) => (d(b) < d(a) ? b : a)); m.setVector3('mouA', new Vector3(q.a.x, q.a.y, q.a.z)); m.setVector3('mouB', new Vector3(q.b.x, q.b.y, q.b.z)); m.setVector3('mouR', new Vector3(d(q) < 1500 ? TUBE.r : 0, 0, 0)); }
    m.setFloat('time', this.time); m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setVector3('sun', sky.dir); m.setColor3('sunC', sky.sun.diffuse.scale(sky.sun.intensity)); m.setColor3('sky', Color3.Lerp(sky.fog, new Color3(0.4, 0.62, 0.85), 0.35 * (1 - sky.night)));
    if (this.mirror) m.setMatrix('mirM', this.mirror.getReflectionTextureMatrix()); m.setFloat('mirK', this.mirror && this.mirrorOn ? 1 : 0); m.setColor3('fogC', s.fogColor); { const k = sky.underwater ? 0 : openSea(eye.x, eye.z) * (1 - sky.wet) * (1 - sky.haze); m.setArray2('fogR', [s.fogStart * (1 + k * 3), s.fogEnd * (1 + k * 5)]); /* far from land the water stays blue up to the horizon */ } this.light = 0.18 + 0.82 * (1 - sky.night) * (1 - sky.wet * 0.35); m.setFloat('light', this.light); /* seen through deep water where the sea floor is no longer drawn */ s.clearColor.set(0.02 * this.light, 0.15 * this.light, 0.27 * this.light, 1);
  }
  /** Gives another shader the same waves, sea floor and light. */
  share(m: ShaderMaterial) { const a = this.area ?? MAIN; m.setFloat('time', this.time); m.setFloat('rough', this.rough); m.setFloat('light', this.light); m.setTexture('depthT', this.depth(a)); m.setVector3('area', new Vector3(a.cx, a.cz, a.half)); }
  /** How bright the water is, from night to noon. */
  get glow() { return this.light; }
  private light = 1;
  private tex = new Map<Field, Texture>(); private area: Field | null = null;
  private depth(f: Field) { let t = this.tex.get(f); if (t) return t; const d = new Uint8Array(f.grid * f.grid); for (let i = 0; i < d.length; i++) d[i] = packDepth(f.heights[i]); t = new RawTexture(d, f.grid, f.grid, Constants.TEXTUREFORMAT_R, this.scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; this.tex.set(f, t); return t; }
  /** Uses the sea floor of the nearest island. */
  private survey(e: V3) { let best = MAIN, bd = Infinity; for (const f of fields) { const d = Math.hypot(e.x - f.cx, e.z - f.cz) - f.half; if (d < bd) { bd = d; best = f; } } if (best === this.area) return; this.area = best; this.mat.setTexture('depthT', this.depth(best)); this.mat.setVector3('area', new Vector3(best.cx, best.cz, best.half)); }
  setMirror(m: RenderTargetTexture | null) { this.mirror = m; this.mirrorOn = false; this.mat.setTexture('mirT', m ?? this.blank); }
  /** Whether open water is close enough for a mirror image to matter. */
  near(e: V3) { for (const r of [0, 60, 140, 240]) for (let a = 0; a < 8; a++) if (heightAt(e.x + Math.cos(a * 0.785) * r, e.z + Math.sin(a * 0.785) * r) < -0.5) return true; return false; }
  heightAt(x: number, z: number) { return waveHeight(x, z, this.time, swellAt(-heightAt(x, z), this.rough)); }
}

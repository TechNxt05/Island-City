// Optional extras. This file is only downloaded when one of them is switched on.
import { lakeNear } from '../world/layout';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { env } from './env';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { Effect, Matrix, Vector3, type AbstractMesh, type Scene, type TargetCamera } from './babylon';
import type { Sky } from '../world/sky';
import type { Water } from '../world/water';

// Bright sky smeared towards the camera from the sun. Only bright pixels contribute, so buildings cut shafts into it.
Effect.ShadersStore.raysFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec3 sun; uniform vec3 tint; uniform float asp;
void main(){ vec4 c=texture2D(textureSampler,vUV); if(sun.z<.01){ gl_FragColor=c; return; } vec2 d=(vUV-sun.xy)*.055; vec2 p=vUV; float w=1.; vec3 s=vec3(0.); float j=fract(sin(dot(vUV,vec2(12.9898,78.233)))*43758.5453); p-=d*j;
 for(int i=0;i<14;i++){ p-=d; vec3 q=texture2D(textureSampler,clamp(p,.001,.999)).rgb; float l=dot(q,vec3(.3,.59,.11)); s+=q*smoothstep(.72,1.,l)*w; w*=.9; }
 vec3 lay=min(s*tint*sun.z*.045,vec3(.34)); float seen=0.; /* is the sun itself in view, or behind something? */ if(all(greaterThan(sun.xy,vec2(.0)))&&all(lessThan(sun.xy,vec2(1.)))) for(int i=0;i<5;i++){ vec2 q=sun.xy+(i==0?vec2(0.):i==1?vec2(.006,0.):i==2?vec2(-.006,0.):i==3?vec2(0.,.01):vec2(0.,-.01)); seen+=smoothstep(.86,1.,dot(texture2D(textureSampler,q).rgb,vec3(.333)))*.2; }
 if(seen>.05){ vec2 ax=vec2(.5)-sun.xy,sc=vec2(asp,1.); float f=seen*sun.z*.55; for(int i=0;i<5;i++){ float k=i==0?.45:i==1?.8:i==2?1.25:i==3?1.62:2.05,r=i==0?.022:i==1?.045:i==2?.017:i==3?.075:.034; float l=length((vUV-sun.xy-ax*k)*sc); vec3 hue=.5+.5*cos(float(i)*1.7+vec3(.2,2.3,4.1)); lay+=hue*tint*f*(smoothstep(r,r*.82,l)*.05+smoothstep(r*1.06,r,l)*smoothstep(r*.86,r,l)*.07); } vec2 g=(vUV-sun.xy)*sc; lay+=tint*f*(.16*exp(-length(g)*9.)+.10*exp(-abs(g.y)*90.)*exp(-abs(g.x)*3.2)); }
 vec3 base=min(c.rgb,1.); gl_FragColor=vec4(1.-(1.-base)*(1.-clamp(lay,0.,.8)),c.a); /* laid over like light on film, so bright skies never burn out */ }`;

// Streaks towards the edges of the picture at speed. The middle, where the vehicle is, stays sharp.
Effect.ShadersStore.speedFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 k;
void main(){ vec4 c=texture2D(textureSampler,vUV); vec2 d=vUV-vec2(.5,.56); float r=length(d*vec2(k.y,1.)),m=smoothstep(.3,.95,r)*k.x; if(m<.004){ gl_FragColor=c; return; } float j=fract(sin(dot(vUV,vec2(12.9898,78.233)))*43758.5453); vec3 s=vec3(0.); for(int i=0;i<9;i++) s+=texture2D(textureSampler,vUV-d*m*(float(i)+j)*.0085).rgb; gl_FragColor=vec4(mix(c.rgb,s/9.,min(1.,m*3.)),c.a); }`;

// Contact shading. Solid surfaces store how far away they are in the picture's alpha, so nothing is drawn twice.
// First pass, at full size in and half size out: how closed in each point is, and whether something right beside it blocks the sun.
const DEEP = 64;
Effect.ShadersStore.nookFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec4 lens; /* half the view's width and height at one metre, radius, sun strength */ uniform vec3 sunV; uniform vec2 px;
float far(vec2 u){ float a=textureLod(textureSampler,u,0.).a/${DEEP}.; return a<.25?9999.:a; }
vec3 at(vec2 u,float d){ return normalize(vec3((u*2.-1.)*lens.xy,1.))*d; }
vec3 at(vec2 u){ return at(u,far(u)); }
void main(){ float d=far(vUV); if(d>150.){ gl_FragColor=vec4(1.,1.,1.,1.); return; } vec3 P=at(vUV,d);
 vec3 a=at(vUV+vec2(px.x,0.))-P,b=P-at(vUV-vec2(px.x,0.)),c=at(vUV+vec2(0.,px.y))-P,e=P-at(vUV-vec2(0.,px.y)); vec3 dx=dot(a,a)<dot(b,b)?a:b,dy=dot(c,c)<dot(e,e)?c:e,N=normalize(cross(dy,dx)); if(dot(N,P)>0.) N=-N;
 vec2 g=floor(gl_FragCoord.xy); float j=fract(52.9829189*fract(dot(mod(g,4.),vec2(.06711056,.00583715))+dot(mod(g,4.),vec2(.25,.0625)))),R=lens.z*(1.+d*.03),s=min(R/(d*lens.y*2.),.11),o=0.; float asp=lens.y/lens.x;
 for(int i=0;i<12;i++){ float f=(float(i)+j)/12.,t=(float(i)+j)*2.39996; vec2 u=vUV+vec2(cos(t)*asp,sin(t))*s*sqrt(f+.01); vec3 v=at(u)-P; float vv=dot(v,v),vn=dot(v,N)-.012-d*.0022; o+=max(vn,0.)/(vv+.02)*max(1.-vv/(R*R),0.)*(.35+sqrt(vv)); }
 float ao=clamp(1.-o*.17,0.,1.); ao=mix(.30,1.,ao*ao); float lit=1.;
 if(lens.w>0.&&d<45.&&dot(N,sunV)>.05){ float L=.10+d*.018; vec3 q=P+N*(.008+d*.0012); for(int i=0;i<8;i++){ float k=(float(i)+.4+j*.6)/8.; vec3 r=q+sunV*L*k; vec2 u=r.xy/r.z/lens.xy*.5+.5; float dd=length(r)-far(u); if(dd>.006+d*.0011&&dd<.10+d*.02){ lit=k*.55; break; } } lit=mix(1.,lit,lens.w*(1.-smoothstep(25.,45.,d))); }
 gl_FragColor=vec4(ao,lit,min(d/150.,1.),1.); }`;
// Second pass: smooths the shading without letting it leak over edges, and lays it over the picture.
Effect.ShadersStore.nooklayFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler,scene0; uniform vec4 q; /* one over the size, strength, unused */
void main(){ vec4 c=textureLod(scene0,vUV,0.); float a=c.a/${DEEP}.; if(a<.25||a>150.){ gl_FragColor=vec4(c.rgb,1.); return; } vec2 s=vec2(0.); float w=0.,z=a/150.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec4 t=texture2D(textureSampler,vUV+(vec2(x,y)-1.5)*q.xy); float k=1./(.02+abs(t.z-z)*60./(z+.02)); s+=t.xy*k; w+=k; } s/=w;
 float m=q.z*(1.-smoothstep(80.,150.,a)),lum=dot(c.rgb,vec3(.3,.59,.11)); float ao=mix(1.,s.x,m*(1.-.45*smoothstep(.75,1.1,lum))); vec3 k=mix(vec3(ao),vec3(1.),(1.-ao)*c.rgb*.45); /* light bounced between coloured surfaces */ gl_FragColor=vec4(min(c.rgb,1.)*k*mix(vec3(1.),vec3(.52,.56,.66),(1.-s.y)*step(.01,m)),1.); }`;

// A camera lens: what is much further away than the subject goes soft. Under water everything sways a little.
Effect.ShadersStore.lensFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler,scene0; uniform vec4 k; /* distance in focus, strength, width over height, sway */ uniform float t;
float far(vec2 u){ float a=textureLod(scene0,u,0.).a/${DEEP}.; return a<.25?400.:a; }
void main(){ vec2 u=vUV; if(k.w>0.) u=clamp(u+vec2(sin(u.y*17.+t*1.7)+.5*sin(u.y*41.-t*2.3),cos(u.x*15.+t*1.4))*.0016*k.w,.001,.999); vec3 c=textureLod(textureSampler,u,0.).rgb; float d=far(u),b=clamp((d-k.x*1.6)/(d+k.x*3.),0.,1.)*k.y*.0085; if(b<.0006){ gl_FragColor=vec4(c,1.); return; }
 vec3 s=c; float w=1.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; for(int i=0;i<16;i++){ float f=(float(i)+.5)/16.,a=float(i)*2.39996+j; vec2 q=u+vec2(cos(a)/k.z,sin(a))*b*sqrt(f); float dq=far(q),m=dq>d*.72?1.:.0; /* never smear the subject into the background */ s+=textureLod(textureSampler,q,0.).rgb*m; w+=m; } gl_FragColor=vec4(s/w,1.); }`;

// The long level streaks that wide cinema lenses draw through bright lights. Gathered at a quarter of the size.
Effect.ShadersStore.streakFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec4 k; /* one pixel across, strength, threshold */
void main(){ vec3 s=vec3(0.); for(int i=-14;i<15;i++){ float f=float(i)/14.; vec2 u=vec2(vUV.x+float(i)*k.x*4.,vUV.y); if(u.x<0.||u.x>1.) continue; vec3 q=texture2D(textureSampler,u).rgb; float l=max(q.r,max(q.g,q.b)); s+=q*smoothstep(k.z,k.z+.22,l)*(1.-abs(f)); } gl_FragColor=vec4(s/15.*k.y,1.); }`;
Effect.ShadersStore.streaklayFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler,scene0; uniform vec2 y; void main(){ vec4 c=texture2D(scene0,vUV); vec3 s=vec3(0.); for(int i=-7;i<8;i++){ float f=float(i)/8.; s+=texture2D(textureSampler,vUV+vec2(float(i)*y.x*9.,0.)).rgb*(1.-abs(f))*(1.-abs(f)); } s*=.24; float l=dot(s,vec3(.3,.5,.2)); s=mix(s,vec3(.35,.62,1.)*l,.6); gl_FragColor=vec4(1.-(1.-min(c.rgb,1.))*(1.-clamp(s,0.,.7)),c.a); }`;

// Fine moving grain, strongest in the middle tones, and corners that fall off as they do through a real lens.
Effect.ShadersStore.grainFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec4 k; /* size, time, strength */
float gr(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec4 c=texture2D(textureSampler,vUV); vec2 p=floor(vUV*k.xy)+k.z*vec2(61.7,37.3); float n=gr(p)+gr(p+11.3)-1.; float l=dot(c.rgb,vec3(.3,.59,.11)); vec2 d=(vUV-.5)*vec2(1.,.86); gl_FragColor=vec4((c.rgb+n*k.w*(.35+l*(1.-l)*2.6))*(1.-smoothstep(.16,.62,dot(d,d)*1.55)*.2),c.a); }`;
export class Effects {
  private streak: PostProcess[] = [];
  private lens: PostProcess | null = null; private clock = 0;
  /** How far away the subject is, and whether this is a portrait. */ private subject = 5; private portrait = false; private shade = false;
  private nook: PostProcess[] = []; private probe: ReflectionProbe | null = null; private side = 0; private brisk = false; private due = true; private beat = 0; private spot = new Vector3(); private probeT = 0; private seen: AbstractMesh[] = [];
  private pipe: DefaultRenderingPipeline | null = null; private rays: PostProcess | null = null; private mirror: MirrorTexture | null = null; private speed: PostProcess | null = null; private rush = 0; private sun = new Vector3(); private t = 0; private inside = false;
  constructor(private scene: Scene, private cam: TargetCamera, private sky: Sky, private water: Water, private cells: AbstractMesh[]) {}
  private film: PostProcess | null = null;
  set(o: { bloom: boolean; rays: boolean; mirror: boolean; blur: boolean; shade: boolean; focus: boolean; streaks: boolean; grain: boolean; fine: boolean; /** Paint and glass mirror the street around the player. */ near: boolean }) {
    const deep = o.shade || o.focus; this.shade = o.shade;
    if (deep && !this.nook.length) {
      const a = new PostProcess('nook', 'nook', ['lens', 'sunV', 'px'], null, 1, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, this.scene.getEngine(), false, null, Constants.TEXTURETYPE_HALF_FLOAT), b = new PostProcess('nooklay', 'nooklay', ['q'], ['scene0'], 0.5, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, this.scene.getEngine()); a.samples = 4;
      a.onApply = (e) => { const h = Math.tan(this.cam.fov / 2), r = a.width / Math.max(1, a.height), s = this.sky, l = Vector3.TransformNormal(new Vector3(s.dir.x, s.dir.y, s.dir.z), this.cam.getViewMatrix()); e.setFloat4('lens', h * r, h, s.indoor ? 0.7 : 0.85, s.indoor || s.underwater ? 0 : (1 - s.night) * (1 - s.wet)); l.z *= -1; /* the pass measures depth forwards, the view backwards */ e.setVector3('sunV', l); e.setFloat2('px', 1 / a.width, 1 / a.height); };
      b.onApply = (e) => { e.setTextureFromPostProcess('scene0', a); e.setFloat4('q', 1 / b.width, 1 / b.height, !this.shade ? 0 : this.sky.underwater ? 0.4 : 0.85, 0); }; this.nook = [a, b]; env.deep = DEEP;
    } else if (!deep && this.nook.length) { for (const p of this.nook) p.dispose(this.cam); this.nook = []; env.deep = 0; }
    if (o.bloom && !this.pipe) { const p = (this.pipe = new DefaultRenderingPipeline('extras', false, this.scene, [this.cam])); p.imageProcessingEnabled = false; p.samples = 4; p.bloomEnabled = true; p.bloomThreshold = 0.8; p.bloomWeight = 0.5; p.bloomKernel = o.fine ? 128 : 96; p.bloomScale = 0.5; } else if (!o.bloom && this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (o.rays && !this.rays) { const r = (this.rays = new PostProcess('rays', 'rays', ['sun', 'tint', 'asp'], null, 1, this.cam)); if (!this.pipe && !this.nook.length) r.samples = 4; r.onApply = (e) => { e.setFloat('asp', r.width / Math.max(1, r.height)); e.setVector3('sun', this.sun); e.setColor3('tint', this.sky.sun.diffuse); }; } else if (!o.rays && this.rays) { this.rays.dispose(this.cam); this.rays = null; }
    if (o.blur && !this.speed) { const q = (this.speed = new PostProcess('speed', 'speed', ['k'], null, 1, this.cam)); if (!this.pipe && !this.rays && !this.nook.length) q.samples = 4; q.onApply = (e) => e.setFloat2('k', this.rush, q.width / Math.max(1, q.height)); } else if (!o.blur && this.speed) { this.speed.dispose(this.cam); this.speed = null; }
    if (o.streaks && !this.streak.length) { const a = new PostProcess('streak', 'streak', ['k'], null, 1, this.cam), b = new PostProcess('streaklay', 'streaklay', ['y'], ['scene0'], 0.25, this.cam, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); if (!this.pipe && !this.rays && !this.speed && !this.nook.length) a.samples = 4; a.onApply = (e) => { const n = this.sky.indoor ? 0.5 : this.sky.night; e.setFloat4('k', 1 / Math.max(1, a.width), this.sky.underwater ? 0 : 1.2 + n * 2.6, 0.97 - n * 0.2, 0); }; b.onApply = (e) => { e.setTextureFromPostProcess('scene0', a); e.setFloat2('y', 1 / Math.max(1, b.width), 0); }; this.streak = [a, b]; } else if (!o.streaks && this.streak.length) { for (const p of this.streak) p.dispose(this.cam); this.streak = []; }
    if (o.mirror && !this.mirror) { const m = (this.mirror = new MirrorTexture('seaMirror', o.fine ? 1024 : 512, this.scene, true)); m.mirrorPlane = new Plane(0, -1, 0, 0); m.refreshRate = o.fine ? 1 : 2; m.renderList = []; m.onBeforeRenderObservable.add(() => { env.drawing = true; this.flat(true); }); m.onAfterRenderObservable.add(() => { env.drawing = false; this.flat(false); }); env.mirror = m; this.scene.customRenderTargets.push(m); this.water.setMirror(m); } else if (!o.mirror && this.mirror) { this.water.setMirror(null); env.mirror = null; env.vec('eMir', 0, 0, 1, 1); this.scene.customRenderTargets.splice(this.scene.customRenderTargets.indexOf(this.mirror), 1); this.mirror.dispose(); this.mirror = null; }
    this.brisk = o.mirror; if ((o.mirror || o.near) && !this.probe) this.look(o.fine ? 256 : 128); else if (!o.mirror && !o.near && this.probe) { const t = this.probe.cubeTexture, l = this.scene.customRenderTargets; l.splice(l.indexOf(t), 1); this.probe.dispose(); this.probe = null; env.around = null; env.vec('eNear', 0, 0, 0, 0); }
    if (this.film) { this.film.dispose(this.cam); this.film = null; } /* always made last, so the other effects stay under it */ if (o.grain) { const f = (this.film = new PostProcess('grain', 'grain', ['k'], null, 1, this.cam)); if (!this.pipe && !this.rays && !this.speed && !this.nook.length && !this.streak.length) f.samples = 4; f.onApply = (e) => e.setFloat4('k', f.width, f.height, Math.floor((performance.now() / 42) % 997), 0.034); }
    if (o.focus && !this.lens) { const l = (this.lens = new PostProcess('lens', 'lens', ['k', 't'], ['scene0'], 1, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, this.scene.getEngine())); l.onApply = (e) => { e.setTextureFromPostProcess('scene0', this.nook[0]); const s = this.sky; e.setFloat4('k', this.subject, s.underwater ? 0.5 : this.portrait ? 1 : 0.42, l.width / Math.max(1, l.height), s.underwater ? 1 : 0); e.setFloat('t', this.clock % 1000); }; } else if (!o.focus && this.lens) { this.lens.dispose(this.cam); this.lens = null; }
    /* the shading reads the picture first, before any glow or streaks are added */ const first = this.lens ? [...this.nook, this.lens] : this.nook; for (const p of first) this.cam.detachPostProcess(p); first.forEach((p, i) => this.cam.attachPostProcess(p, i));
  }
  /** Mirror pictures keep their own meaning for alpha. */
  private flat(on: boolean) { if (!env.deep) return; env.keep('eMist', on ? 0 : env.deep); }
  /** The street around the player as a cube. One of its six sides is redrawn per frame, so it never causes a hitch. */
  private look(size: number) {
    const p = (this.probe = new ReflectionProbe('around', size, this.scene, true)), t = p.cubeTexture, one = t as unknown as { _renderToTarget(f: number, ...r: unknown[]): void }, draw = one._renderToTarget.bind(t); p.position = this.spot; t.refreshRate = 1; t.renderList = [];
    one._renderToTarget = (f, ...r) => { if (f !== this.side || !this.due) return; env.drawing = true; this.flat(true); draw(f, ...r); env.drawing = false; this.flat(false); }; t.getCustomRenderList = () => this.seen; this.scene.customRenderTargets.push(t); env.around = t;
  }
  private around(dt: number, at: { x: number; y: number; z: number }) {
    const p = this.probe!, s = this.sky, on = !s.indoor && !s.underwater, t = p.cubeTexture; t.refreshRate = on ? 1 : 0; env.vec('eNear', this.spot.x, this.spot.y, this.spot.z, on ? 0.92 : 0); if (!on) return;
    /* the lighter version redraws one side every fourth frame */ this.probeT -= dt; this.due = this.brisk || ++this.beat % 4 === 0; if (!this.due) return; this.side = (this.side + 1) % 6; if (this.side) return; this.spot.set(at.x, at.y + 1.6, at.z);
    if (this.probeT <= 0) { this.probeT = 0.5; this.seen = [...['sky', 'neon', 'paradeNames'].map((n) => this.scene.getMeshByName(n)).filter((m): m is NonNullable<typeof m> => !!m && m.isEnabled()), ...this.cells.filter((m) => { if (!m.isEnabled()) return false; const b = m.getBoundingInfo().boundingBox, dx = Math.max(b.minimumWorld.x - at.x, 0, at.x - b.maximumWorld.x), dz = Math.max(b.minimumWorld.z - at.z, 0, at.z - b.maximumWorld.z); return dx * dx + dz * dz < 150 * 150; })]; }
  }
  update(dt: number, v = 0, ground = 0, at: { x: number; y: number; z: number } = this.cam.position, portrait = false) {
    this.clock += dt; this.portrait = portrait; const e0 = this.cam.position, far0 = Math.hypot(at.x - e0.x, at.y + 1 - e0.y, at.z - e0.z) * (portrait ? 1 : v > 0 ? 9 : 5); this.subject += (Math.max(1, far0) - this.subject) * Math.min(1, dt * 5);
    if (this.probe) this.around(dt, at);
    // By day only the very brightest spots glow, after dark every neon tube and lit window does.
    if (this.pipe) { const n = this.sky.indoor ? 0.6 : this.sky.night, p = this.pipe; p.bloomThreshold = 0.82 - n * 0.42; p.bloomWeight = 0.4 + n * 0.75; }
    if (this.speed) { const want = Math.min(1, Math.max(0, (v - 20) / 34)); this.rush += (want - this.rush) * Math.min(1, dt * 3); }
    if (this.rays) { const e = this.cam.position, s = this.sky, p = Vector3.Project(new Vector3(e.x + s.dir.x * 500, e.y + s.dir.y * 500, e.z + s.dir.z * 500), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.cam.viewport), f = this.cam.getTarget().subtract(e).normalize(), facing = Vector3.Dot(f, s.dir); this.sun.set(p.x, 1 - p.y, Math.max(0, (facing - 0.2) / 0.8) * (1 - s.night) * (1 - s.wet) * (s.indoor || s.underwater ? 0 : 1)); }
    if (this.mirror) {
      const en = this.scene.getEngine(), s = this.sky, near = !s.indoor && this.cam.position.y > 0 && this.water.near(this.cam.position), lake = s.indoor || s.underwater || this.cam.position.y > 60 ? 0 : lakeNear(this.cam.position.x, this.cam.position.z), floor = s.indoor ? 60 + s.storey : lake || ground, on = s.indoor ? 0.75 : lake ? 1 : !near && s.wet > 0.15 && !s.underwater ? s.wet : 0;
      env.vec('eMir', on, floor, 1 / en.getRenderWidth(), 1 / en.getRenderHeight()); this.mirror.mirrorPlane.d = near ? 0 : floor + 0.01;
      this.t -= dt; if (this.t <= 0 || this.inside !== s.indoor) { this.t = 0.4; this.inside = s.indoor; const e = this.cam.position, sky = this.scene.getMeshByName('sky'), far = (m: AbstractMesh, d: number) => m.isEnabled() && Vector3.Distance(m.getBoundingInfo().boundingSphere.centerWorld, e) < d + Math.min(60, m.getBoundingInfo().boundingSphere.radiusWorld);
        this.mirror.renderList = near ? [...(sky ? [sky] : []), ...this.cells.filter((m) => far(m, 380))] : on ? this.scene.meshes.filter((m) => m === sky ? !s.indoor : m.isVisible && !!m.material && !this.water.owns(m) && (m.alwaysSelectAsActiveMesh ? m.isEnabled() : far(m, s.indoor ? 45 : lake ? 420 : 150))) : []; this.water.mirrorOn = near; }
    }
  }
}

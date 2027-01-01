import { Color3, Color4, DirectionalLight, Effect, HemisphericLight, Mesh, Scene, ShaderMaterial, Vector3, VertexData } from '../gfx/babylon';
import { clamp, damp, lerp, smooth, type V3 } from '../core/math';
import { ENV_GLSL, env } from '../gfx/env';
import { HEAP_GLSL, cumulus } from '../gfx/clouds';
import { weave } from '../gfx/noise';
import { Range } from './range';
import { FALL, dry, iceAt, melt, snowAt, snowLine } from './winter';

Effect.ShadersStore.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; varying vec3 d;
void main(){ d=position; vec4 p=viewProjection*vec4(position*900.+eye,1.); gl_Position=p.xyww; }`;
Effect.ShadersStore.skyFragmentShader = `precision highp float; varying vec3 d; uniform vec3 top,hor,sunC,sun; uniform float dust,night,cloud,time,detail,storm,planets; uniform vec3 bolt; uniform sampler2D weaveT;
${ENV_GLSL}
${HEAP_GLSL}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bulk(vec2 q){ return texture2D(weaveT,q).r*.74+texture2D(weaveT,q*3.3+.37).g*.19+.035; }
float bank(vec2 q){ return texture2D(weaveT,q).r*.74+texture2D(weaveT,q*3.3+.37).g*.19+texture2D(weaveT,q*9.1-.21).g*.07; }
void main(){ vec3 r=normalize(d); float y=max(r.y,0.);
 vec3 c=mix(hor,top,1.-pow(1.-y,3.2)); float mu=dot(r,sun),s=max(mu,0.);
 /* Scattered sunlight. By day the sky is deepest a quarter turn from the sun. When the sun is low its light crosses far more air: the blue is lost, the horizon glows on its side, and a pink band stands over the island's own shadow opposite. */
 { float day=(1.-night)*(1.-storm),low=smoothstep(.36,.02,abs(sun.y))*(1.-storm),az=.5+.5*dot(normalize(sun.xz+1e-4),normalize(r.xz+1e-4)); c*=mix(vec3(1.),vec3(.89,.94,.98)+vec3(.13,.08,.03)*mu*mu,day*smoothstep(.0,.35,y)*(1.-low*.6));
  float air=1./(y+.09); vec3 lost=exp(-vec3(.010,.028,.070)*air*3.2); c+=sunC*lost*low*az*az*az*exp(-y*4.6)*.52; c+=vec3(.30,.10,.15)*low*pow(1.-az,1.6)*exp(-pow((y-.17)/.085,2.))*.62; c=mix(c,c*vec3(.72,.80,.98),low*pow(1.-az,1.6)*smoothstep(.12,.02,y)*.55); }
 c+=sunC*(pow(s,1400.)*5.+pow(s,160.)*.35+pow(s,24.)*.28*(1.-night)+pow(s,5.)*.1);
 if(night>.05&&r.y>0.){ vec2 q=r.xz/(r.y+.25)*90.; float k=h(floor(q)); vec2 f=fract(q)-.5; float tw=.75+.25*sin(time*3.+k*900.); c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),h(floor(q)+3.))*step(.985,k)*smoothstep(.22,.0,length(f))*night*tw*(.4+.8*h(floor(q)+7.));
  float mw=1.-abs(dot(r,normalize(vec3(.55,.35,-.75)))); c+=vec3(.07,.08,.13)*pow(max(mw,0.),5.)*texture2D(weaveT,r.xz*.9).g*night; }
 /* the moon: a lit ball with dark seas and a soft halo */
 { vec3 M=-sun,X=normalize(cross(M,vec3(0.,1.,.01))),Y=cross(X,M); float mz=dot(r,M); vec2 u=vec2(dot(r,X),dot(r,Y))/.030; float l=length(u); if(mz>0.&&l<1.){ float z=sqrt(1.-l*l),lit=smoothstep(-.05,.35,dot(vec3(u,z),normalize(vec3(.62,.25,.62)))),sea=smoothstep(.45,.75,texture2D(weaveT,u*.11+.63).r),pit=texture2D(weaveT,u*.42+.2).g; c=mix(c,vec3(.98,.96,.90)*(.10+1.05*lit*(1.-sea*.38)*(.82+.3*pit)),smoothstep(1.,.93,l)*night); } c+=vec3(.55,.65,.9)*(pow(max(mz,0.),420.)*.32+pow(max(mz,0.),30.)*.10)*night; }
/* far worlds, only at night: a pale giant with rings, and a small red one */
 if(night>.05&&planets>.5&&r.y>0.){ vec3 M=normalize(vec3(-.62,.62,-.52)),X=normalize(cross(M,vec3(0.,1.,.01))),Y=cross(X,M); if(dot(r,M)>.9){ vec2 u=vec2(dot(r,X),dot(r,Y))/.062; float cs=.906,sn=.423; u=vec2(u.x*cs-u.y*sn,u.x*sn+u.y*cs); float l=length(u); vec3 S=normalize(vec3(-.7,.35,.55)); vec2 g=vec2(u.x,u.y*3.6); float rr=length(g),ring=smoothstep(1.35,1.42,rr)*smoothstep(2.35,2.28,rr)*(.45+.55*sin(rr*34.))*(1.-.8*smoothstep(.03,.0,abs(rr-1.92))),front=step(u.y,0.);
  if(l<1.){ float z=sqrt(1.-l*l),lit=smoothstep(-.12,.6,dot(vec3(u,z),S)),b=u.y*5.+.25*texture2D(weaveT,vec2(u.x*.12,u.y*.7)).r; vec3 k=mix(vec3(.86,.72,.54),vec3(.62,.50,.46),.5+.5*sin(b*3.3))*(.9+.2*texture2D(weaveT,u*vec2(.08,.5)).g); c=mix(c,c*.35+k*lit*.62,smoothstep(1.,.95,l)*night); }
  if(l>1.||front>.5) c=mix(c,vec3(.80,.72,.62)*.62,ring*.6*night*(l<1.?.9:1.)); }
  vec3 N=normalize(vec3(.35,.36,.86)); float nz=dot(r,N); if(nz>.99){ vec3 A=normalize(cross(N,vec3(0.,1.,.01))),B=cross(A,N); vec2 u=vec2(dot(r,A),dot(r,B))/.014; float l=length(u); if(l<1.) c=mix(c,vec3(.80,.36,.24)*(.7+.5*texture2D(weaveT,u*.2).g)*smoothstep(-.1,.7,dot(vec3(u,sqrt(1.-l*l)),normalize(vec3(.6,.3,.6)))),smoothstep(1.,.88,l)*night); } }
#ifdef VOLUME
 /* Clouds with real depth: ten steps through the layer, each lit by how much cloud lies between it and the sun. */
 if(detail>.5&&r.y>.015){ vec2 q0=r.xz/(r.y+.10)*.085,to=sun.xz/(max(sun.y,0.)+.3)*.016; float th=mix(.60,.27,cloud),day=1.-night,T=1.,j=h(gl_FragCoord.xy); vec3 acc=vec3(0.),L=(sunC*.72+hor*.34+.16)*day+vec3(.11,.13,.20)*night,S=mix(hor,top,.4)*mix(.66,.42,storm)*(day*.9+.1)+vec3(.02,.025,.045)*night;
  float ci=texture2D(weaveT,vec2(q0.x*.21+q0.y*.09,q0.y*.75)+.5).r*texture2D(weaveT,vec2(q0.x*.5,q0.y*1.9)).a; c=mix(c,hor*.55+sunC*.45*day+.08*day,smoothstep(.22,.55,ci)*.42*smoothstep(.05,.35,r.y)*(1.-storm));
  for(int i=0;i<10;i++){ float u=(float(i)+j)*.1; vec2 q=q0*(1.+u*.15)+eCloud.xy*.5; float b=bulk(q)+(texture2D(weaveT,q*9.1-.21).g-.5)*.17,d=clamp((b-th-.20*u*u)*smoothstep(0.,.10,u)*7.,0.,1.); if(d<.01) continue;
   float sh=max(bulk(q+to*(1.-u*.5))-th-.20*(u+.15)*(u+.15),0.)*7.,li=(.30+.70*exp(-sh*.75))*(.50+.50*u)+(b-bulk(q+to))*2.2*(1.-night); vec3 cc=mix(S,L*1.12,clamp(li,0.,1.)*(1.-storm*.55))+sunC*pow(s,9.)*(1.-d)*.8*(1.-storm); float a=1.-exp(-d*1.1); acc+=T*a*cc; T*=1.-a; if(T<.03) break; }
  float o=1.-T,ed=smoothstep(.015,.14,r.y); if(o>.001) c=mix(c,mix(acc/o,hor,smoothstep(.22,.02,r.y)*.6),o*ed); }
#else
 if(detail>.5&&r.y>.015){ vec2 q=r.xz/(r.y+.10)*.085+eCloud.xy*.5; float th=mix(.595,.24,cloud),b=bank(q),a=smoothstep(th,th+.16,b)*smoothstep(.015,.14,r.y),day=1.-night;
  /* thin high cloud behind */ float ci=texture2D(weaveT,vec2(q.x*.21+q.y*.09,q.y*.75)+.5).r*texture2D(weaveT,vec2(q.x*.5,q.y*1.9)).a; c=mix(c,hor*.55+sunC*.45*day+.08*day,smoothstep(.22,.55,ci)*.42*smoothstep(.05,.35,r.y)*(1.-storm));
  vec2 to=normalize(sun.xz/(max(sun.y,0.)+.25)-r.xz/(r.y+.25)+.0001)*.015; float b2=bank(q+to),thick=clamp((b-th)*3.2,0.,1.),lit=clamp(.64+(b-b2)*6.5,0.,1.)*mix(1.,.55,thick);
  vec3 L=(sunC*.62+hor*.35+.14)*day+vec3(.10,.12,.18)*night,S=mix(hor,top,.35)*mix(.72,.46,storm)*(day*.9+.1)+vec3(.02,.025,.045)*night; vec3 cc=mix(S,L,lit*(1.-storm*.55)); cc+=sunC*pow(s,9.)*(1.-thick)*.7*(1.-storm); cc=mix(cc,hor,smoothstep(.22,.02,r.y)*.6); c=mix(c,cc,a*.95); }
#endif
 /* high ice cloud catches the low sun first and longest: long combed streaks, gold by the sun, rose and violet away from it */
 { float low=smoothstep(.42,.10,abs(sun.y))*smoothstep(-.34,-.12,sun.y)*(1.-storm)*(1.-smoothstep(.45,.8,cloud)); if(detail>.5&&low>.01&&r.y>.01){ vec2 q=r.xz/(r.y+.16),z=vec2(q.x*.86+q.y*.5,q.y*.86-q.x*.5); float a=texture2D(weaveT,z*vec2(.020,.085)+eCloud.xy*.4).r,b=texture2D(weaveT,z*vec2(.11,.46)+.3).g,f=texture2D(weaveT,z*vec2(.55,1.7)+eCloud.xy).g,k=smoothstep(.40,.72,a*.62+b*.30+f*.14)*smoothstep(.01,.16,r.y)*smoothstep(1.,.55,r.y),w=.5+.5*dot(normalize(sun.xz+1e-4),normalize(r.xz+1e-4)); vec3 e=mix(vec3(.62,.44,.66),vec3(1.06,.56,.46),smoothstep(.15,.8,w)); e=mix(e,vec3(1.22,.86,.48),pow(w,5.)*smoothstep(.75,.1,r.y)); c=mix(c,e*(.72+.5*b),k*low*.78); } }
 /* the sun itself, a clear disc once the thick air lets you look at it */ { float low=smoothstep(.40,.14,abs(sun.y))*(1.-storm)*(1.-night); c=mix(c,vec3(1.5,1.16,.72),smoothstep(.99936,.99952,mu)*low); c+=vec3(1.,.50,.18)*(pow(s,420.)*.55+pow(s,60.)*.22)*low; }
 /* great heaped clouds stand along the horizon and tower above it */ if(eHor.w>.01&&r.y>.004){ vec2 o=r.xz/(r.y+.35); vec4 q=heaps(r,texture2D(weaveT,o*1.3+time*.0006).ga-.5+(texture2D(weaveT,o*4.1).ag-.5)*.45); c=mix(c,q.rgb,q.a); }
 /* lightning: a jagged line from the clouds, and the clouds around it lit from inside */
 if(bolt.y>.004&&r.y>-.02){ float a=atan(r.x,r.z)-bolt.x; a=a-6.2832*floor(a/6.2832+.5); float y=r.y,o=(texture2D(weaveT,vec2(y*.55+bolt.z,bolt.z*3.1)).a-.5)*.34+(texture2D(weaveT,vec2(y*2.6+bolt.z,bolt.z*5.3)).a-.5)*.10,w=abs(a-o*smoothstep(.0,.12,abs(y-.42))),top=smoothstep(.46,.38,y); c+=vec3(.72,.80,1.)*bolt.y*(smoothstep(.007,.001,w)*2.2*top+exp(-w*26.)*.30*top+exp(-a*a*3.)*.34); }
 c=mix(c,hor*(1.+.10*r.y),dust); gl_FragColor=vec4(grade(c),1.); }`;

const C = (h: string) => Color3.FromHexString(h);
// hour, zenith, horizon, sunlight, sun strength, ambient strength
const KEYS: [number, Color3, Color3, Color3, number, number][] = [
  [0, C('#060a1c'), C('#121a33'), C('#8fa6dd'), 0.26, 0.44], [4.8, C('#0b1230'), C('#2a2c4e'), C('#8fa6dd'), 0.24, 0.44], [6.1, C('#3d5b97'), C('#f3a77c'), C('#ffb27a'), 0.55, 0.5],
  [7.6, C('#3f83cf'), C('#cbdbe6'), C('#ffe2b8'), 1.14, 0.56], [12, C('#2f78cf'), C('#bfd9ea'), C('#fff0d8'), 1.32, 0.6], [16.8, C('#3a7bc6'), C('#d6dde0'), C('#ffe2b8'), 1.2, 0.56],
  [18.6, C('#3a4f92'), C('#ff9a62'), C('#ff9a58'), 0.7, 0.5], [19.7, C('#1a2450'), C('#5d4a6e'), C('#c58fb0'), 0.25, 0.38], [21, C('#070c22'), C('#141d3a'), C('#8fa6dd'), 0.26, 0.44], [24, C('#060a1c'), C('#121a33'), C('#8fa6dd'), 0.26, 0.44],
];
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow';
/** What the day brings next, from a number between 0 and 1. */
/** `winter` runs from 0 to 1 and brings more snow. */
export const forecast = (r: number, winter = 0): Weather => (winter > 0.5 && r > 0.42 ? (r < 0.58 ? 'cloudy' : r < 0.94 ? 'snow' : 'fog') : r < 0.56 ? 'clear' : r < 0.76 ? 'cloudy' : r < 0.87 ? 'rain' : r < 0.92 ? 'storm' : r < 0.96 ? 'snow' : 'fog');
/** Brightness of a lightning strike, t seconds after it: one flash and one softer echo, never a strobe. */
export const flash = (t: number) => (t < 0 || t > 1.2 ? 0 : Math.max(Math.exp(-t * 9), t > 0.22 ? 0.45 * Math.exp(-(t - 0.22) * 5) : 0));

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
/** Game days each season lasts. */ const SPELL = 2;
/** The season after so many hours of play: 0 spring, 1 summer, 2 autumn, 3 winter. Each slides into the next over its last quarter. */
export const seasonAt = (hours: number) => { const t = Math.max(0, hours) / 24 / SPELL, k = Math.floor(t); return (k + smooth(0.75, 1, t - k)) % 4; };
/** How much it is this season, 0 to 1. */
export const inSeason = (now: number, s: number) => Math.max(0, 1 - Math.abs(((now - s + 6) % 4) - 2));
export class Sky {
  /** The time of year, see `seasonAt`. */ season = 0;
  hour = 10; night = 0; wet = 0; weather: Weather = 'clear';
  /** Game hours per real second: a full day lasts 24 minutes. */
  rate = 1 / 60;
  sun: DirectionalLight; hemi: HemisphericLight; fog = new Color3(); dir = new Vector3(); underwater = false; /** That water is a pool or a lake, clear and shallow. */ basin = false; /** Lamplight round somebody in a hall under the sea, from 0 to 1. */ hall = 0; /** Even light for rooms. */ indoor = false; /** Brightness of the room, and whether it is the club. */ lamps = 1; club = false;
  /** Height of the room's floor above the lowest one, in metres. */
  storey = 0;
  /** A fresh wind on cloudy days, for the sea. */ get breeze() { return clamp((this.cloud - 0.45) * 2.5, 0, 1); }
  viewDist = 900;
  /** How hard it blows, 0 to 1, and how thick the fog is. */
  gale = 0; haze = 0; /** Sand in the air, 0 to 1. */ dust = 0; /** 1 where the camera stands high enough for rain to fall as snow. */ cold = 0; /** Called when lightning strikes: heading, and distance in metres. */ onBolt: ((a: number, d: number) => void) | null = null; private boltT = 6; private since = 9; private bolt = new Vector3(); /** Gentle light for people who asked their device for less motion. */ private calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private range: Range; cloud = 0.25; private rainT = 0; /** How much snow lies on the ground, and whether it is snowing, from 0 to 1. */ cover = 0; flurry = 0; /** How wet the ground is, after rain or while snow melts. */ soak = 0; /** Height of the lasting snow, in metres. */ line = 62; /** Where no snow ever falls. */ tropic = false;
  /** How much drivers want their lamps on: dusk, rain, fog and falling snow. */ get gloom() { const h = this.hour; return this.indoor ? 0 : clamp(Math.max(this.night, h > 12 ? (h - 17.2) / 1.1 : (7.4 - h) / 1, this.wet * 0.7, this.flurry, this.weather === 'fog' ? 0.8 : 0), 0, 1); }
  /** Snow on the ground at a place, 0 to 1. */ snow(x: number, y: number, z: number) { return this.tropic ? 0 : snowAt(x, y, z, this.cover, this.line); } /** Ice on the mountain lake, 0 to 1. */ get ice() { return iceAt(this.line); } /** Light thrown back by glass towers. */ glint = true; private mat: ShaderMaterial; private t = 0;
  constructor(private scene: Scene) {
    this.sun = new DirectionalLight('sun', new Vector3(-1, -2, -1), scene); this.hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
    this.sun.specular = new Color3(0.7, 0.7, 0.7); this.hemi.specular = Color3.Black();
    const m = new Mesh('sky', scene), pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= 24; i++) { const p = -0.35 + (j / 14) * (Math.PI / 2 + 0.35), a = (i / 24) * Math.PI * 2; pos.push(Math.cos(p) * Math.cos(a), Math.sin(p), Math.cos(p) * Math.sin(a)); }
    for (let j = 0; j < 14; j++) for (let i = 0; i < 24; i++) { const a = j * 25 + i, b = a + 25; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const v = new VertexData(); v.positions = pos; v.indices = idx; v.applyToMesh(m);
    this.mat = new ShaderMaterial('sky', scene, 'sky', { attributes: ['position'], uniforms: ['viewProjection', 'eye', 'top', 'hor', 'sunC', 'sun', 'night', 'cloud', 'time', 'detail', 'storm', 'planets', 'bolt', 'dust'], samplers: ['weaveT', 'cumT'], uniformBuffers: ['Env'] }); this.mat.setTexture('weaveT', weave(scene)); this.mat.setTexture('cumT', cumulus(scene, matchMedia('(pointer: coarse)').matches)); this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect()));
    this.mat.backFaceCulling = false; this.mat.disableDepthWrite = true; m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.applyFog = false;
    this.range = new Range(scene); scene.fogMode = Scene.FOGMODE_LINEAR; scene.clearColor = new Color4(0, 0, 0, 1); this.setDetail(true);
  }
  private detail = true;
  /** Clouds with real depth, an optional extra. */
  setVolume(on: boolean) { this.mat.setDefine('VOLUME', on); }
  /** Far worlds in the night sky. */
  setPlanets(on: boolean) { this.mat.setFloat('planets', on ? 1 : 0); }
  setDetail(on: boolean) { this.detail = on; this.mat.setFloat('detail', on ? 1 : 0); }
  /** Colour grading for the hour and weather, plus the light every shader reads. */
  private mood(top: Color3, hor: Color3, sun: Color3) {
    const h = this.hour, gold = Math.max(1 - Math.abs(h - 6.6) / 1.5, 1 - Math.abs(h - 18.3) / 1.7, 0) * (1 - this.rainT), n = this.night, r = this.rainT, wet = this.indoor || this.underwater ? 0 : this.wet * (1 - this.flurry);
    env.color('eTop', top); env.color('eHor', hor, this.indoor || this.underwater || !this.detail ? 0 : clamp(1 - Math.abs(this.cloud - 0.42) * 1.5, 0, 1) * (1 - r) * (1 - this.haze)); env.vec('eSnow', this.indoor || this.underwater || this.tropic ? 0 : this.cover, (this.detail && this.glint ? 1 : 0) + (this.indoor || this.underwater ? 0 : this.soak * 0.49), this.season, this.indoor || this.underwater || this.tropic ? 9999 : this.line); env.sun(this.dir, n); env.color('eSunC', this.underwater || this.indoor ? Color3.Black() : sun, wet);
    env.vec('eGrade', this.indoor ? 1 : 1.04 + gold * 0.04 + n * 0.12, (0.99 + gold * 0.12 + n * 0.08) * (1 - r * 0.2) * (1 - n * 0.1), this.indoor ? 0.2 : 0.34 - n * 0.08);
    env.vec('eLift', gold * 0.012 + r * 0.008, 0.004 + r * 0.012 + n * 0.006, 0.018 + n * 0.03 + r * 0.018 - gold * 0.006, this.indoor ? this.storey : 0); env.vec('eGain', 1.012 + gold * 0.05 - n * 0.06 - r * 0.03, 1 - gold * 0.005 - n * 0.02, 1 - gold * 0.07 + n * 0.06 + r * 0.03, this.club ? 1 : 0); env.vec('eCloud', this.t * 0.0016, this.t * 0.0011, this.detail && !this.indoor && !this.underwater ? 0.34 * (1 - r) * (1 - n * 0.6) : 0, 0.0011); const day = this.indoor ? 0 : (0.12 + 0.88 * (1 - n)) * (1 - r * 0.4); env.vec('eSea', (0.55 + this.sun.diffuse.r * 0.55) * day, (0.6 + this.sun.diffuse.g * 0.5) * day, (0.65 + this.sun.diffuse.b * 0.45) * day, this.underwater ? 1 : 0); env.push();
  }
  update(dt: number, eye: V3) {
    this.t += dt; this.hour = (this.hour + dt * this.rate) % 24;
    const wild = this.weather === 'storm', white = this.weather === 'snow', wantRain = this.weather === 'rain' || wild ? 1 : white ? 0.72 : 0, wantCloud = wantRain ? 1 : this.weather === 'fog' ? 0.9 : this.weather === 'cloudy' ? 0.7 : 0.25;
    this.wet = lerp(this.wet, wantRain, damp(0.4, dt)); this.cloud = lerp(this.cloud, wantCloud, damp(0.3, dt)); this.rainT = this.wet; this.flurry = lerp(this.flurry, white ? 1 : 0, damp(white ? 0.9 : 0.25, dt)); { const w = { night: this.night, cloud: this.cloud, wet: white ? 0 : this.wet, winter: inSeason(this.season, 3), summer: inSeason(this.season, 1) }, was = this.cover; this.cover = clamp(this.cover + (white ? FALL : -melt(w)) * dt, 0, 1); const run = was - this.cover; this.soak = clamp(this.soak + (w.wet * 0.08 - (w.wet > 0.2 ? 0 : dry(w))) * dt + (run > 0 ? run * 9 : 0), 0, 1); this.line += (snowLine(this.season) - this.line) * (dt > 0 ? Math.min(1, dt * 0.5) : 1); } this.gale = lerp(this.gale, wild ? 1 : this.weather === 'rain' ? 0.35 : white ? 0.12 : 0, damp(0.35, dt)); this.haze = lerp(this.haze, this.weather === 'fog' ? 1 : 0, damp(0.18, dt));
    this.since += dt; if (this.gale > 0.55) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 5 + Math.random() * 11; this.since = 0; this.bolt.set((Math.random() - 0.5) * 6.28, 0, Math.random()); this.onBolt?.(this.bolt.x, 300 + Math.random() * 1700); } } const lit = flash(this.since) * (this.calm ? 0.25 : 1); this.bolt.y = this.indoor || this.underwater ? 0 : lit;
    let i = 1; while (KEYS[i][0] < this.hour) i++;
    const a = KEYS[i - 1], b = KEYS[i], f = (this.hour - a[0]) / (b[0] - a[0]), gray = Math.max(this.rainT * lerp(0.65, 0.5, this.flurry), this.haze * 0.5);
    const top = Color3.Lerp(a[1], b[1], f), hor = Color3.Lerp(a[2], b[2], f), sc = Color3.Lerp(a[3], b[3], f), si = lerp(a[4], b[4], f), ai = lerp(a[5], b[5], f);
    this.night = 1 - clamp(smooth(5.3, 6.9, this.hour) - smooth(18.4, 19.9, this.hour), 0, 1);
    const g = (c: Color3) => { const l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 0.8; return Color3.Lerp(c, new Color3(l * 0.95, l, l * 1.06), gray); };
    const H = g(hor), T = Color3.Lerp(g(top), H, this.haze * 0.75); if (this.flurry > 0.01) { /* a snow sky is pale and glows */ const w = new Color3(0.8, 0.84, 0.9).scale(1 - 0.9 * this.night), k = this.flurry * 0.72; Color3.LerpToRef(H, w, k, H); Color3.LerpToRef(T, w.scale(0.86), k, T); }
    if (this.dust > 0.01) { const o = new Color3(0.8, 0.56, 0.32).scale(1 - 0.88 * this.night), k = this.dust; Color3.LerpToRef(H, o, k * 0.94, H); Color3.LerpToRef(T, o.scale(0.86), k * 0.96, T); }
    // Sun by day, moon by night: whichever is up lights the scene.
    const ang = ((this.hour - 6) / 12) * Math.PI, sx = Math.cos(ang), sy = Math.sin(ang), s = new Vector3(sx, sy, 0.45).normalize(), l = this.night > 0.5 ? s.scale(-1) : s;
    if (l.y < 0.12) { l.y = 0.12; l.normalize(); }
    this.dir.copyFrom(l); this.sun.direction.set(-l.x, -l.y, -l.z); this.sun.diffuse = sc; this.sun.intensity = si * (1 - gray * 0.75) * (1 - this.dust * 0.72);
    this.hemi.intensity = ai * 1.18 * (1 - gray * 0.15); this.hemi.diffuse = Color3.Lerp(new Color3(1, 1, 1), H, 0.35); this.hemi.groundColor = Color3.Lerp(new Color3(0.42, 0.42, 0.46), H, 0.25).scale(1.05);
    this.hemi.intensity *= 1 + this.bolt.y * 0.9;
    if (this.indoor) { this.hemi.intensity = 0.92 * this.lamps; this.sun.intensity = 0; this.hemi.diffuse = new Color3(1, 0.98, 0.94); }
    if (this.underwater) { const k = 1 - this.night * (0.8 - this.hall * 0.45); if (this.hall) { this.hemi.intensity = Math.max(this.hemi.intensity, 0.95 * this.hall); this.hemi.diffuse = new Color3(1, 0.95, 0.92); } const deep = clamp(1 + (eye.y + 3) / 45, 0.35, 1) * k; this.fog.set(0.025 * k, 0.3 * deep, 0.42 * deep); this.scene.fogStart = 0; this.scene.fogEnd = 120; if (this.basin) { this.fog.set(0.10 + 0.14 * k, 0.16 + 0.46 * k, 0.24 + 0.46 * k); this.scene.fogEnd = 64; } }
    else { /* from up high the air is clearer, and distance turns blue instead of grey */ const up = smooth(45, 260, eye.y) * (1 - this.haze) * (1 - this.rainT); this.fog.copyFrom(Color3.Lerp(H, new Color3(H.r * 0.8, H.g * 0.92, H.b * 1.04), up * (1 - this.night))); this.scene.fogStart = this.viewDist * lerp(lerp(0.35, 0.55, up), 0.1, Math.max(this.rainT, this.haze)); this.scene.fogEnd = this.viewDist * (1 + up * 0.45) * lerp(1, 0.62, this.rainT) * lerp(1, 0.42, this.haze); if (this.dust > 0.01) { const q = smooth(0, 1, this.dust); this.scene.fogStart = lerp(this.scene.fogStart, 2, q); this.scene.fogEnd = lerp(this.scene.fogEnd, 74, Math.pow(q, 0.5)); } }
    this.scene.fogColor.copyFrom(this.fog);
    const m = this.mat; m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setColor3('top', this.underwater ? this.fog : T); m.setColor3('hor', this.underwater ? this.fog : H);
    m.setColor3('sunC', this.underwater ? Color3.Black() : sc.scale(1 - this.rainT)); m.setVector3('sun', s); m.setFloat('dust', this.underwater ? 0 : smooth(0, 0.85, this.dust)); m.setFloat('night', this.underwater ? 0 : this.night * (1 - this.rainT)); m.setFloat('cloud', this.underwater ? 0 : this.cloud); m.setFloat('time', this.t); m.setFloat('storm', this.underwater ? 0 : Math.max(this.rainT * (1 - this.flurry * 0.8), this.haze * 0.6)); m.setVector3('bolt', this.bolt);
    const dawn = smooth(4.6, 5.8, this.hour) * smooth(9, 7.2, this.hour), dusk = smooth(18.6, 20, this.hour) * smooth(23.5, 21.5, this.hour); env.vec('eMist', this.indoor || this.underwater ? 0 : (dawn * 0.0062 + dusk * 0.0016 + this.rainT * 0.003 + this.haze * 0.02) * (1 - 0.6 * smooth(60, 200, eye.y)) + this.dust * this.dust * 0.042, 26 + this.haze * 50 + this.dust * 130, this.gale, env.deep); this.range.update(eye, Math.max(this.rainT, this.dust), this.indoor || this.underwater);
    this.mood(this.underwater ? this.fog : T, this.underwater ? this.fog : H, sc.scale(this.sun.intensity));
  }
}

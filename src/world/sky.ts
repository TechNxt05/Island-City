import { Color3, Color4, DirectionalLight, Effect, HemisphericLight, Mesh, Scene, ShaderMaterial, Vector3, VertexData } from '../gfx/babylon';
import { clamp, damp, lerp, smooth, type V3 } from '../core/math';
import { ENV_GLSL, env } from '../gfx/env';

Effect.ShadersStore.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; varying vec3 d;
void main(){ d=position; vec4 p=viewProjection*vec4(position*900.+eye,1.); gl_Position=p.xyww; }`;
Effect.ShadersStore.skyFragmentShader = `precision highp float; varying vec3 d; uniform vec3 top,hor,sunC,sun; uniform float night,cloud,time,detail;
${ENV_GLSL}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ vec3 r=normalize(d); float y=max(r.y,0.);
 vec3 c=mix(hor,top,1.-pow(1.-y,3.2)); float s=max(dot(r,sun),0.);
 c+=sunC*(pow(s,900.)*3.+pow(s,24.)*.28*(1.-night)+pow(s,5.)*.1);
 float m=max(dot(r,-sun),0.); c+=vec3(.85,.9,1.)*smoothstep(.9994,.9997,m)*night;
 if(night>.05&&r.y>0.){ vec2 q=r.xz/(r.y+.25)*90.; float k=h(floor(q)); vec2 f=fract(q)-.5; c+=step(.985,k)*smoothstep(.22,.0,length(f))*night*(.5+.5*h(floor(q)+7.)); }
 if(detail>.5&&r.y>.02){ vec2 q=r.xz/(r.y+.12)*1.5+time*.006; float f=n(q)*.55+n(q*2.1+3.)*.28+n(q*4.3)*.17; float a=smoothstep(.62-cloud*.42,.92-cloud*.3,f)*smoothstep(.02,.2,r.y);
  vec3 cc=mix(hor*1.05+sunC*.25*(1.-night),vec3(1.)*(.2+.8*(1.-night)),.45*(1.-cloud*.6)); c=mix(c,cc*(1.-cloud*.35),a*.85); }
 gl_FragColor=vec4(grade(c),1.); }`;

const C = (h: string) => Color3.FromHexString(h);
// hour, zenith, horizon, sunlight, sun strength, ambient strength
const KEYS: [number, Color3, Color3, Color3, number, number][] = [
  [0, C('#060a1c'), C('#121a33'), C('#8fa6dd'), 0.26, 0.44], [4.8, C('#0b1230'), C('#2a2c4e'), C('#8fa6dd'), 0.24, 0.44], [6.1, C('#3d5b97'), C('#f3a77c'), C('#ffb27a'), 0.55, 0.5],
  [7.6, C('#3f83cf'), C('#c9dcea'), C('#ffe6c2'), 1.0, 0.62], [12, C('#2f78cf'), C('#bcdcf0'), C('#fff6e4'), 1.15, 0.68], [16.8, C('#3a7bc6'), C('#d6dfe2'), C('#ffeac8'), 1.05, 0.64],
  [18.6, C('#3a4f92'), C('#ff9a62'), C('#ff9a58'), 0.7, 0.5], [19.7, C('#1a2450'), C('#5d4a6e'), C('#c58fb0'), 0.25, 0.38], [21, C('#070c22'), C('#141d3a'), C('#8fa6dd'), 0.26, 0.44], [24, C('#060a1c'), C('#121a33'), C('#8fa6dd'), 0.26, 0.44],
];
export type Weather = 'clear' | 'cloudy' | 'rain';

export class Sky {
  hour = 10; night = 0; wet = 0; weather: Weather = 'clear';
  /** Game hours per real second: a full day lasts 24 minutes. */
  rate = 1 / 60;
  sun: DirectionalLight; hemi: HemisphericLight; fog = new Color3(); dir = new Vector3(); underwater = false; /** Even light for rooms. */ indoor = false; /** Brightness of the room, and whether it is the club. */ lamps = 1; club = false;
  viewDist = 900;
  private cloud = 0.25; private rainT = 0; private mat: ShaderMaterial; private t = 0;
  constructor(private scene: Scene) {
    this.sun = new DirectionalLight('sun', new Vector3(-1, -2, -1), scene); this.hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
    this.sun.specular = new Color3(0.7, 0.7, 0.7); this.hemi.specular = Color3.Black();
    const m = new Mesh('sky', scene), pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= 24; i++) { const p = -0.35 + (j / 14) * (Math.PI / 2 + 0.35), a = (i / 24) * Math.PI * 2; pos.push(Math.cos(p) * Math.cos(a), Math.sin(p), Math.cos(p) * Math.sin(a)); }
    for (let j = 0; j < 14; j++) for (let i = 0; i < 24; i++) { const a = j * 25 + i, b = a + 25; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const v = new VertexData(); v.positions = pos; v.indices = idx; v.applyToMesh(m);
    this.mat = new ShaderMaterial('sky', scene, 'sky', { attributes: ['position'], uniforms: ['viewProjection', 'eye', 'top', 'hor', 'sunC', 'sun', 'night', 'cloud', 'time', 'detail'], uniformBuffers: ['Env'] }); this.mat.onBindObservable.add(() => env.bind(this.mat.getEffect()));
    this.mat.backFaceCulling = false; this.mat.disableDepthWrite = true; m.material = this.mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.applyFog = false;
    scene.fogMode = Scene.FOGMODE_LINEAR; scene.clearColor = new Color4(0, 0, 0, 1); this.setDetail(true);
  }
  setDetail(on: boolean) { this.mat.setFloat('detail', on ? 1 : 0); }
  /** Colour grading for the hour and weather, plus the light every shader reads. */
  private mood(top: Color3, hor: Color3, sun: Color3) {
    const h = this.hour, gold = Math.max(1 - Math.abs(h - 6.6) / 1.5, 1 - Math.abs(h - 18.3) / 1.7, 0) * (1 - this.rainT), n = this.night, r = this.rainT, wet = this.indoor || this.underwater ? 0 : this.wet;
    env.color('eTop', top); env.color('eHor', hor); env.sun(this.dir, n); env.color('eSunC', this.underwater || this.indoor ? Color3.Black() : sun, wet);
    env.vec('eGrade', this.indoor ? 1 : 1.04 + gold * 0.04 + n * 0.12, (1.12 + gold * 0.1) * (1 - r * 0.26) * (1 - n * 0.1), this.indoor ? 0.2 : 0.48 - n * 0.22);
    env.vec('eLift', gold * 0.012 + r * 0.008, 0.004 + r * 0.012 + n * 0.006, 0.018 + n * 0.03 + r * 0.018 - gold * 0.006); env.vec('eGain', 1.012 + gold * 0.05 - n * 0.06 - r * 0.03, 1 - gold * 0.005 - n * 0.02, 1 - gold * 0.07 + n * 0.06 + r * 0.03, this.club ? 1 : 0); env.push();
  }
  update(dt: number, eye: V3) {
    this.t += dt; this.hour = (this.hour + dt * this.rate) % 24;
    const wantRain = this.weather === 'rain' ? 1 : 0, wantCloud = this.weather === 'rain' ? 1 : this.weather === 'cloudy' ? 0.7 : 0.25;
    this.wet = lerp(this.wet, wantRain, damp(0.4, dt)); this.cloud = lerp(this.cloud, wantCloud, damp(0.3, dt)); this.rainT = this.wet;
    let i = 1; while (KEYS[i][0] < this.hour) i++;
    const a = KEYS[i - 1], b = KEYS[i], f = (this.hour - a[0]) / (b[0] - a[0]), gray = this.rainT * 0.65;
    const top = Color3.Lerp(a[1], b[1], f), hor = Color3.Lerp(a[2], b[2], f), sc = Color3.Lerp(a[3], b[3], f), si = lerp(a[4], b[4], f), ai = lerp(a[5], b[5], f);
    this.night = 1 - clamp(smooth(5.3, 6.9, this.hour) - smooth(18.4, 19.9, this.hour), 0, 1);
    const g = (c: Color3) => { const l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 0.8; return Color3.Lerp(c, new Color3(l * 0.95, l, l * 1.06), gray); };
    const T = g(top), H = g(hor);
    // Sun by day, moon by night: whichever is up lights the scene.
    const ang = ((this.hour - 6) / 12) * Math.PI, sx = Math.cos(ang), sy = Math.sin(ang), s = new Vector3(sx, sy, 0.45).normalize(), l = this.night > 0.5 ? s.scale(-1) : s;
    if (l.y < 0.12) { l.y = 0.12; l.normalize(); }
    this.dir.copyFrom(l); this.sun.direction.set(-l.x, -l.y, -l.z); this.sun.diffuse = sc; this.sun.intensity = si * (1 - gray * 0.75);
    this.hemi.intensity = ai * 1.18 * (1 - gray * 0.15); this.hemi.diffuse = Color3.Lerp(new Color3(1, 1, 1), H, 0.35); this.hemi.groundColor = Color3.Lerp(new Color3(0.42, 0.42, 0.46), H, 0.25).scale(1.05);
    if (this.indoor) { this.hemi.intensity = 0.92 * this.lamps; this.sun.intensity = 0; this.hemi.diffuse = new Color3(1, 0.98, 0.94); }
    if (this.underwater) { this.fog.set(0.03, 0.2 * (1 - this.night * 0.7), 0.3 * (1 - this.night * 0.6)); this.scene.fogStart = 0; this.scene.fogEnd = 110; }
    else { this.fog.copyFrom(H); this.scene.fogStart = this.viewDist * lerp(0.35, 0.1, this.rainT); this.scene.fogEnd = this.viewDist * lerp(1, 0.62, this.rainT); }
    this.scene.fogColor.copyFrom(this.fog);
    const m = this.mat; m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setColor3('top', this.underwater ? this.fog : T); m.setColor3('hor', this.underwater ? this.fog : H);
    m.setColor3('sunC', this.underwater ? Color3.Black() : sc.scale(1 - this.rainT)); m.setVector3('sun', s); m.setFloat('night', this.underwater ? 0 : this.night * (1 - this.rainT)); m.setFloat('cloud', this.underwater ? 0 : this.cloud); m.setFloat('time', this.t);
    this.mood(this.underwater ? this.fog : T, this.underwater ? this.fog : H, sc.scale(this.sun.intensity));
  }
}

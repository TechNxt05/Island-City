import { Mesh, ShaderMaterial, VertexData, Effect, Vector3, type Scene } from '../gfx/babylon';
import { ENV_GLSL, env } from '../gfx/env';
import { eroded, noise, smooth, type V3 } from '../core/math';

/* A great snow range far beyond the north shore: wooded foothills, then sharp summits with glaciers between them. It is only ever seen from afar: one piece, no shadows, drawn behind everything else. */
Effect.ShadersStore.rangeVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; uniform mat4 viewProjection; uniform vec3 at; varying vec3 n; varying vec3 w;
void main(){ n=normal; w=position+at; vec4 p=viewProjection*vec4(w,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w); }`;
Effect.ShadersStore.rangeFragmentShader = `precision highp float; varying vec3 n; varying vec3 w; uniform vec3 eye,at; uniform float storm;
${ENV_GLSL}
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ float a=hs(p)*6.2832; return vec2(cos(a),sin(a)); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); /* slopes at the corners instead of heights, so no squares show */ float n=mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+1.),f-1.),u.x),u.y); return clamp(.5+n*.85,0.,1.); }
float rg(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*(1.-abs(ns(p)*2.-1.)); a*=.5; p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; } return s; }
void main(){ vec3 q=w-at,r=normalize(w-eye); /* one exact depth for all of it: rows are drawn from the back to the front, so the nearest always wins */ if(dot(n,eye-w)<0.) discard; gl_FragDepth=.999995; vec3 N=normalize(n); float far=length(w-eye);
 /* crags: rock ribs run down the slope */ vec2 p=vec2(q.x*.0105+q.z*.004,q.z*.0105-q.x*.002+q.y*.0045); p+=(vec2(ns(p*.7+4.),ns(p*.7+21.))-.5)*.9; float h0=rg(p),hx=rg(p+vec2(.09,0.)),hz=rg(p+vec2(0.,.09)); float steep=1.-N.y; N=normalize(N-vec3(hx-h0,0.,hz-h0)*(1.6+3.2*steep));
 float big=ns(q.xz*.0016+3.1),mid=ns(q.xz*.0062),alt=q.y+(big-.5)*170.+(mid-.5)*70.;
 float hold=smoothstep(.40,.70,N.y+(h0-.5)*.35),line=smoothstep(250.,470.,alt-clamp((min(eSnow.w,92.)-62.)*3.2,-130.,70.)); float snow=clamp(line*hold+smoothstep(520.,860.,alt)*smoothstep(.24,.50,N.y+(h0-.5)*.3),0.,1.);
 float band=.5+.5*sin(q.y*.085+big*9.+q.x*.006+mid*3.); vec3 rock=mix(vec3(.21,.21,.25),vec3(.41,.38,.36),h0)*(.86+.22*band); vec3 wood=mix(vec3(.055,.125,.085),vec3(.10,.19,.11),mid),meadow=vec3(.25,.37,.17);
 vec3 low=mix(wood,meadow,smoothstep(.52,.68,ns(q.xz*.0085+9.)+(N.y-.75)*.5)); vec3 c=mix(low,rock,clamp(smoothstep(170.,300.,alt)+smoothstep(.45,.62,steep),0.,1.));
 /* glaciers lie in the flat troughs between the summits */ float ice=smoothstep(.80,.93,normalize(n).y)*smoothstep(150.,230.,q.y)*(1.-smoothstep(480.,620.,q.y))*smoothstep(-900.,-1200.,q.z+4300.+1200.); vec3 blue=mix(vec3(.62,.80,.90),vec3(.93,.96,1.),smoothstep(.35,.6,ns(vec2(q.x*.02,q.z*.055+mid*3.))));
 c=mix(c,vec3(.90,.93,.99),snow); c=mix(c,blue,ice*.8);
 float day=1.-eSun.w; vec3 L=normalize(eSun.xyz*vec3(1.,.85,1.)); float lit=max(dot(N,L),0.),bent=max(dot(normalize(n),L)*.5+.5,0.); c*=eSunC.rgb*lit*1.12+mix(eTop.rgb,eHor.rgb,.35)*(.26+.22*day)*(.55+.45*bent)+vec3(.02,.025,.05)*eSun.w;
 { /* alpenglow: when the valleys are dark already, the summits still burn rose and gold */ float low=smoothstep(.45,.12,eSun.y)*(1.-eSun.w)*(1.-storm),face=smoothstep(-.15,.75,dot(N,normalize(vec3(eSun.x,.18,eSun.z)))); c+=mix(vec3(.62,.20,.20),vec3(.86,.44,.20),face)*low*smoothstep(330.,900.,q.y)*(.16+.62*face)*mix(.45,1.,snow); }
 c+=eSunC.rgb*snow*pow(max(dot(normalize(L-r),N),0.),24.)*.10*day; /* sheen on the snow */
 /* air between here and there: thick and blue at the foot, clear at the summits */ float d=smoothstep(2200.,7500.,far),haze=mix(.10+.26*d,.52+.36*d,exp(-max(q.y,0.)/210.)); vec3 air=mix(eHor.rgb,mix(eHor.rgb,eTop.rgb,.42),.65*(1.-storm))+sunHaze(r);
 haze=mix(haze,1.,storm*.85); c=mix(c,air,clamp(haze,0.,1.));
 /* a band of cloud drifts across the lower walls */ float t=eMisc.x*.0045,cb=ns(vec2(q.x*.00125+t,q.z*.0016))*.6+ns(vec2(q.x*.0038-t*1.6,q.y*.006+q.z*.002))*.4; float cl=smoothstep(.40,.66,cb)*exp(-pow((q.y-235.-big*110.)/75.,2.))*.85; c=mix(c,eHor.rgb*.55+eSunC.rgb*.42+vec3(.05,.06,.08)*eSun.w,cl);
 c=mix(c,eHor.rgb+sunHaze(r),exp(-max(w.y+6.,0.)/16.)*.75); gl_FragColor=vec4(grade(c),1.); }`;

const N = 330, M = 58, W = 11500, D = 3000, Z = -4300;
/** Summits: place along the range, depth, height, reach, turn and number of faces. */
const SUMMITS: [number, number, number, number, number, number][] = [[-4500, 1500, 640, 900, 0.3, 4], [-3700, 1900, 820, 1000, 1.1, 3], [-2750, 1350, 760, 820, 0.7, 4], [-1950, 2050, 1010, 1150, 0.2, 3], [-1050, 1500, 830, 820, 1.4, 4], [-250, 2150, 1240, 1300, 0.5, 3], [620, 1450, 880, 760, 0.95, 4], [1380, 1950, 1060, 1080, 0.1, 4], [2250, 1300, 780, 800, 0.6, 3], [2980, 2000, 1000, 1100, 1.25, 4], [3900, 1550, 800, 900, 0.4, 3], [4700, 1900, 660, 900, 0.9, 4]];
const ridged = (x: number, z: number, oct: number) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(noise(x, z) * 2 - 1); s += a * v * v; n += a; a *= 0.5; const t = 1.7 * x - 1.1 * z + 5.2; z = 1.1 * x + 1.7 * z + 1.3; x = t; } return s / n; };
/** Height of the far range, along it and back from its foot, both from 0 to 1. */
export function rangeHeight(u: number, v: number) {
  const x0 = (u - 0.5) * W, z0 = v * D, ends = smooth(0, 0.1, u) * smooth(1, 0.9, u), x = x0 + (noise(x0 / 420, z0 / 420) - 0.5) * 300, z = z0 + (noise(x0 / 420 + 40, z0 / 420) - 0.5) * 300;
  let top = 0; for (const [px, pz, h, r, turn, faces] of SUMMITS) { const a = x - px, b = z - pz; if (Math.abs(a) > r * 1.6 || Math.abs(b) > r * 1.6) continue; let d = 0; for (let i = 0; i < faces; i++) { const w = turn + (i / faces) * Math.PI * 2; d = Math.max(d, a * Math.cos(w) + b * Math.sin(w)); } /* flat faces that meet in sharp edges */ d = Math.max(d, Math.hypot(a, b) * 0.62) / r; if (d < 1) top = Math.max(top, h * Math.pow(1 - d, 1.28)); }
  const rib = ridged(x0 / 330, z0 / 330, 5), wear = eroded(x0 / 300, z0 / 300, 5), foot = smooth(0, 0.12, v), back = smooth(1, 0.9, v), wall = 230 * smooth(0.16, 0.42, v) * (0.35 + rib), hills = (55 + 230 * ridged(x0 / 620 + 9, z0 / 620, 4)) * smooth(0, 0.16, v) * (0.55 + 0.45 * smooth(0.5, 0.2, v));
  return ends * foot * back * (Math.max(hills, wall * 0.9, top * (0.80 + 0.30 * rib)) + top * 0.16 * (wear - 0.4) + 60 * rib * smooth(0.1, 0.3, v));
}
export class Range {
  private mesh: Mesh; private mat: ShaderMaterial;
  constructor(scene: Scene) {
    const P: number[] = [], I: number[] = [], Q: number[] = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / M; P.push((u - 0.42) * W, rangeHeight(u, 1 - v) - 8, Z - D / 2 + v * D + Math.abs(u - 0.42) * 900); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } VertexData.ComputeNormals(P, I, Q); if (Q[1] < 0) for (let i = 0; i < Q.length; i++) Q[i] = -Q[i];
    const m = (this.mesh = new Mesh('range', scene)), d = new VertexData(); d.positions = P; d.normals = Q; d.indices = I; d.applyToMesh(m);
    const s = (this.mat = new ShaderMaterial('range', scene, 'range', { attributes: ['position', 'normal'], uniforms: ['viewProjection', 'at', 'eye', 'storm'], uniformBuffers: ['Env'] })); s.onBindObservable.add(() => env.bind(s.getEffect())); s.backFaceCulling = false; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.applyFog = false;
  }
  /** Keeps its distance from anyone who flies toward it. */
  update(eye: V3, storm: number, hidden: boolean) { if (this.mesh.isEnabled() === hidden) this.mesh.setEnabled(!hidden); if (hidden) return; this.mat.setVector3('at', new Vector3(eye.x * 0.5, 0, Math.min(0, eye.z + 900))); this.mat.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); this.mat.setFloat('storm', storm); }
}

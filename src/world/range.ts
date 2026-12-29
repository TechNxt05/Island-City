import { Mesh, ShaderMaterial, VertexData, Effect, Vector3, type Scene } from '../gfx/babylon';
import { ENV_GLSL, env } from '../gfx/env';
import { eroded, smooth, type V3 } from '../core/math';

/* A snowy range far beyond the north shore. It is only ever seen from afar: one piece, no shadows, drawn behind everything else. */
Effect.ShadersStore.rangeVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; uniform mat4 viewProjection; uniform vec3 at; varying vec3 n; varying vec3 w;
void main(){ n=normal; w=position+at; vec4 p=viewProjection*vec4(w,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w); }`;
Effect.ShadersStore.rangeFragmentShader = `precision highp float; varying vec3 n; varying vec3 w; uniform vec3 eye,at; uniform float storm; uniform sampler2D weaveT;
${ENV_GLSL}
void main(){ vec3 N=normalize(n),q=w-at,r=normalize(w-eye); float a=texture2D(weaveT,q.xz*.0021).r,b=texture2D(weaveT,vec2(q.x*.0065,q.y*.011)).g; N=normalize(N+vec3(a-.5,0.,b-.5)*.7);
 float e2=texture2D(weaveT,vec2(q.x*.017+q.z*.009,q.y*.024)).g; float snow=smoothstep(-.10,.30,(q.y-270.)/520.+(N.y-.66)*1.5+(a-.5)*.35+(e2-.5)*.75); vec3 rock=mix(vec3(.25,.25,.29),vec3(.40,.38,.38),b),wood=vec3(.13,.21,.15); vec3 c=mix(mix(wood,rock,smoothstep(110.,230.,q.y+(a-.5)*150.)),vec3(.93,.95,1.),snow);
 float day=1.-eSun.w,lit=max(dot(N,normalize(eSun.xyz*vec3(1.,.8,1.))),0.); c*=eSunC.rgb*lit*1.05+mix(eTop.rgb,eHor.rgb,.45)*(.34+.2*day)+vec3(.02,.025,.05)*eSun.w;
 float haze=mix(.38,.96,exp(-max(q.y,0.)/170.)); haze=mix(haze,1.,storm*.85); c=mix(c,eHor.rgb+sunHaze(r),clamp(haze,0.,1.)); gl_FragColor=vec4(grade(c),1.); }`;

const N = 230, M = 26, W = 11000, D = 1500, Z = -3500;
/** Height of the far range: a line of separate summits with worn sides. */
export const rangeHeight = (u: number, v: number) => { const x = u * W, env1 = Math.pow(Math.sin(Math.PI * v), 0.85), peaks = 0.42 + 0.58 * Math.abs(Math.sin(u * 23 + Math.sin(u * 9) * 1.7)) * (0.72 + 0.28 * Math.sin(u * 61 + 1)), ends = smooth(0, 0.12, u) * smooth(1, 0.88, u); return env1 * ends * (190 + 640 * peaks) * (0.42 + 1.15 * eroded(x / 520, (v * D) / 520, 5)); };
export class Range {
  private mesh: Mesh; private mat: ShaderMaterial;
  constructor(scene: Scene, weave: Parameters<ShaderMaterial['setTexture']>[1]) {
    const P: number[] = [], I: number[] = [], Q: number[] = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / M; P.push((u - 0.42) * W, rangeHeight(u, v) - 30, Z - D / 2 + v * D + Math.abs(u - 0.42) * 900); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } VertexData.ComputeNormals(P, I, Q); if (Q[1] < 0) for (let i = 0; i < Q.length; i++) Q[i] = -Q[i];
    const m = (this.mesh = new Mesh('range', scene)), d = new VertexData(); d.positions = P; d.normals = Q; d.indices = I; d.applyToMesh(m);
    const s = (this.mat = new ShaderMaterial('range', scene, 'range', { attributes: ['position', 'normal'], uniforms: ['viewProjection', 'at', 'eye', 'storm'], samplers: ['weaveT'], uniformBuffers: ['Env'] })); s.setTexture('weaveT', weave); s.onBindObservable.add(() => env.bind(s.getEffect())); s.backFaceCulling = false; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.applyFog = false;
  }
  /** Keeps its distance from anyone who flies toward it. */
  update(eye: V3, storm: number, hidden: boolean) { if (this.mesh.isEnabled() === hidden) this.mesh.setEnabled(!hidden); if (hidden) return; this.mat.setVector3('at', new Vector3(eye.x * 0.5, 0, Math.min(0, eye.z + 900))); this.mat.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); this.mat.setFloat('storm', storm); }
}

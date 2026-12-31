// Optional extra: explosions with real depth. Only downloaded when switched on.
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Effect, ShaderMaterial, type Mesh, type Scene } from './babylon';
import { env, ENV_GLSL } from './env';

Effect.ShadersStore.blastVertexShader = `precision highp float; attribute vec3 position; uniform mat4 world,viewProjection; varying vec3 w; void main(){ vec4 p=world*vec4(position,1.); w=p.xyz; gl_Position=viewProjection*p; }`;
Effect.ShadersStore.blastFragmentShader = `precision highp float; varying vec3 w; uniform vec3 eye; uniform vec4 at; /* middle and size */ uniform vec2 k; /* age from 0 to 1, seed */ ${ENV_GLSL}
float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 d=normalize(w-eye),o=(eye-at.xyz)/at.w; float b=dot(o,d),c=dot(o,o)-1.,q=b*b-c; if(q<=0.) discard; q=sqrt(q); float t0=max(-b-q,0.),t1=-b+q,n=22.,ds=(t1-t0)/n,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 float a=k.x,grow=.35+.65*(1.-pow(1.-min(a*2.2,1.),3.)),hot=1.-smoothstep(.05,.7,a),thin=1.-smoothstep(.45,1.,a); vec3 acc=vec3(0.),S=normalize(eSun.xyz+vec3(0.,.35,0.)); float T=1.; vec3 day=mix(vec3(.10,.11,.16),vec3(.55,.57,.62),1.-eSun.w)+eSunC.rgb*.35*(1.-eSun.w);
 for(int i=0;i<22;i++){ vec3 p=o+d*(t0+(float(i)+j)*ds); float r=length(p*vec3(1.,.92,1.)); if(r>grow) continue; vec3 s=p*2.6/grow+k.y*7.; s.y-=a*2.6; float f=n3(s)*.55+n3(s*2.3+3.)*.28+n3(s*5.1)*.17,e=clamp((f*1.55-.18-r/grow*.95)*4.2,0.,1.)*thin; if(e<.01) continue;
  float heat=clamp(hot*1.7*(1.25-r/grow)+(f-.5)*.9*hot-.15,0.,1.); vec3 fire=mix(vec3(.9,.13,.02),mix(vec3(1.,.5,.10),vec3(1.,.93,.66),smoothstep(.55,1.,heat)),smoothstep(.12,.6,heat))*(.45+.85*heat); float up=.45+.55*clamp(dot(normalize(p),S)*.5+.5,0.,1.); vec3 soot=day*mix(.3,.62,a)*up; vec3 col=mix(soot,fire,smoothstep(.06,.34,heat)); float al=1.-exp(-e*ds*13.); acc+=T*al*col; T*=1.-al; if(T<.02) break; }
 float al=1.-T; if(al<.004) discard; gl_FragColor=vec4(grade(acc/al),al); }`;
interface Ball { m: Mesh; mat: ShaderMaterial; t: number; life: number; r: number; x: number; y: number; z: number; seed: number }
/** Up to four at once: a fireball that turns to rolling smoke. */
export class Blasts {
  private all: Ball[] = [];
  constructor(private scene: Scene) {}
  add(p: { x: number; y: number; z: number }, r = 5.5) {
    let b = this.all.find((q) => q.t >= q.life); if (!b) { if (this.all.length >= 4) return; const mat = new ShaderMaterial('blast', this.scene, 'blast', { attributes: ['position'], uniforms: ['world', 'viewProjection', 'eye', 'at', 'k'], uniformBuffers: ['Env'], needAlphaBlending: true }); mat.backFaceCulling = true; mat.disableDepthWrite = true; mat.onBindObservable.add(() => env.bind(mat.getEffect())); const m = CreateSphere('blast', { diameter: 2, segments: 10 }, this.scene); m.material = mat; m.isPickable = false; b = { m, mat, t: 0, life: 0, r, x: 0, y: 0, z: 0, seed: 0 }; this.all.push(b); }
    Object.assign(b, { t: 0, life: 3.4, r, x: p.x, y: p.y + r * 0.35, z: p.z, seed: Math.random() }); b.m.setEnabled(true);
  }
  update(dt: number, eye: { x: number; y: number; z: number }) {
    for (const b of this.all) { if (b.t >= b.life) continue; b.t += dt; if (b.t >= b.life) { b.m.setEnabled(false); continue; } const a = b.t / b.life, y = b.y + a * b.r * 0.9; b.m.position.set(b.x, y, b.z); b.m.scaling.setAll(b.r * 1.03); b.mat.setVector3('eye', eye as never); b.mat.setVector4('at', { x: b.x, y, z: b.z, w: b.r } as never); b.mat.setVector2('k', { x: a, y: b.seed } as never); }
  }
}

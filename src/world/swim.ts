import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Effect, Mesh, ShaderMaterial, Vector3, VertexData, type Scene } from '../gfx/babylon';
import type { V3 } from '../core/math';
import { ENV_GLSL, env } from '../gfx/env';
import { part } from '../gfx/models';
import { weave } from '../gfx/noise';
import { isSmall, small, type Small } from './seaModels';

export type Creature = 'shark' | 'dolphin' | 'whale' | 'ray' | 'reef' | 'silver' | 'coral' | 'brain' | 'kelp' | 'whaleshark' | Small;
/** How each body moves: 0 side to side, 1 up and down, 2 beating wings, 3 swaying plant, 4 still, 5 a pulsing bell. Then length, waves along the body, and sweep of the tail in metres. */
const MOVE: Record<Creature, [number, number, number, number]> = { shark: [0, 4.6, 1.5, 0.34], dolphin: [1, 2.6, 2.1, 0.17], whale: [1, 13, 0.42, 0.85], ray: [2, 4.3, 0.75, 0.42], reef: [0, 0.32, 15, 0.018], silver: [0, 0.82, 8, 0.05], coral: [4, 1, 0, 0], brain: [4, 1, 0, 0], kelp: [3, 3.4, 0.9, 0.42], whaleshark: [0, 4.6, 1.2, 0.3], turtle: [2, 1, 0.9, 0.62], jelly: [5, 1, 0, 1], angel: [0, 0.3, 14, 0.03], puffer: [0, 0.4, 9, 0.02], eel: [0, 1.7, 4.2, 0.1], octopus: [5, 1, 0, 0.25], star: [4, 1, 0, 0], fan: [3, 1, 1.4, 0.55], tube: [4, 1, 0, 0], anemone: [3, 1, 3, 2.2], clam: [4, 1, 0, 0] };
const KIND: Creature[] = ['shark', 'dolphin', 'whale', 'ray', 'reef', 'silver', 'coral', 'brain', 'kelp', 'whaleshark', 'turtle', 'jelly', 'angel', 'puffer', 'eel', 'octopus', 'star', 'fan', 'tube', 'anemone', 'clam'];

Effect.ShadersStore.swimVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec4 swim;
#include<instancesDeclaration>
uniform mat4 viewProjection; uniform vec4 move; uniform float time; varying vec3 w,l,n; varying vec4 c; varying float tint;
void main(){
#include<instancesVertex>
 vec3 p=position,q=normal; float k=clamp(.42-p.z/move.y,0.,1.),ph=swim.x,a=move.w*swim.y;
 if(move.x<.5){ float s=ph+p.z*move.z,bend=k*k; p.x+=sin(s)*a*bend; q.z-=cos(s)*a*bend*move.z*q.x; }
 else if(move.x<1.5){ float s=ph+p.z*move.z,bend=k*k; p.y+=sin(s)*a*bend; q.z-=cos(s)*a*bend*move.z*q.y; }
 else if(move.x<2.5){ float x=abs(p.x),b=pow(x*.5,1.6); p.y+=sin(ph-x*move.z)*a*b*1.8; q.x-=sign(p.x)*cos(ph-x*move.z)*a*b*q.y; }
 else if(move.x<3.5){ float b=p.y*p.y*.075; p.x+=(sin(time*.8+ph+p.y*move.z)+.6)*a*b; p.z+=cos(time*.63+ph*1.7+p.y*.7)*a*b; }
 else if(move.x>4.5){ float s=sin(ph),low=max(.05-p.y,0.); p.xz*=1.+.13*move.w*s*smoothstep(-.5,.1,p.y); p.y+=.05*move.w*s*step(-.05,p.y); p.x+=sin(time*1.1+ph*.3+p.y*4.+position.z*5.)*.09*low*move.w; p.z+=cos(time*.9+ph*.3+p.y*3.4+position.x*5.)*.09*low*move.w; }
 vec4 g=finalWorld*vec4(p,1.); w=g.xyz; l=position; n=normalize(mat3(finalWorld)*q); c=color; tint=swim.z; gl_Position=viewProjection*g; }`;
Effect.ShadersStore.swimFragmentShader = `precision highp float; varying vec3 w,l,n; varying vec4 c; varying float tint; uniform float kind,time,light; uniform vec3 eye,fogC; uniform vec2 fogR; uniform sampler2D weaveT; ${ENV_GLSL}
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }
void main(){ vec3 b=c.rgb,N=normalize(n),V=normalize(eye-w); if(dot(N,V)<0.)N=-N; float shine=.25; bool skin=c.a>.99; float mott=texture2D(weaveT,l.zx*.21+l.y*.13).r-.5;
 if(skin){ vec3 col; float ao=c.r;
  if(kind<.5){ col=mix(vec3(.80,.81,.80),vec3(.235,.275,.31)*(1.+mott*.5),smoothstep(-.10,.0,l.y+.02+.05*sin(l.z*3.)+mott*.16)); shine=.35; }
  else if(kind<1.5){ float side=smoothstep(-.09,.02,l.y+.03*sin(l.z*5.)),cape=smoothstep(.03,.13,l.y+.06*sin(l.z*3.+1.)); col=mix(mix(vec3(.82,.83,.83),vec3(.50,.56,.62),side),vec3(.20,.245,.30),cape); shine=.7; }
  else if(kind<2.5){ float bel=smoothstep(-.75,-.45,l.y+mott*.9-abs(l.x)*.02),fin=smoothstep(1.7,2.4,abs(l.x)); col=mix(vec3(.72,.74,.75),vec3(.085,.10,.125)*(1.+mott),max(bel,0.)); col=mix(col,mix(vec3(.75),vec3(.10,.12,.14),smoothstep(-.1,.15,mott)),fin*.8); col=mix(col,vec3(.55,.56,.52),smoothstep(.72,.9,texture2D(weaveT,l.zy*.55).b)*.35*step(3.2,l.z)); shine=.55; }
  else if(kind<3.5){ float topS=smoothstep(-.015,.02,l.y); col=mix(vec3(.86,.87,.86),vec3(.10,.13,.17)*(1.+mott*.4),topS); float sh=smoothstep(.13,.0,abs(l.z-.62-abs(l.x)*.12)-.05*sin(l.x*9.))*smoothstep(.25,.6,abs(l.x))*topS; col=mix(col,vec3(.70,.73,.74),sh*.8); }
  else if(kind<4.5){ float band=smoothstep(.35,.6,sin(l.z*62.+.6)); vec3 a=tint<.25?vec3(.98,.80,.10):tint<.5?vec3(1.,.42,.06):tint<.75?vec3(.10,.36,.92):vec3(.93,.93,.95),d=tint<.25?vec3(.05,.05,.07):tint<.5?vec3(.97,.97,.95):tint<.75?vec3(.98,.86,.15):vec3(.08,.08,.10); if(tint>.5&&tint<.75) band=smoothstep(-.06,-.075,l.z); col=mix(a,d,band); shine=.5; }
  else if(kind<5.5){ col=mix(vec3(.80,.84,.86),vec3(.10,.26,.38),smoothstep(-.005,.03,l.y)); col=mix(col,vec3(.05,.12,.18),smoothstep(.55,.8,sin(l.z*85.+l.y*30.))*smoothstep(.015,.03,l.y)*.6); shine=1.2; }
  else if(kind<6.5) col=mix(hue(tint)*.75+.2,vec3(.95,.92,.88),smoothstep(.25,.75,l.y)*.6);
  else if(kind<7.5) col=mix(vec3(.55,.50,.25),vec3(.62,.38,.46),tint)*(.75+.5*texture2D(weaveT,l.xz*1.3).b);
  else if(kind<9.5&&kind>8.5){ vec2 q=vec2(atan(l.y,l.x)*3.2,l.z*2.6),f=fract(q)-.5; float top=smoothstep(-.12,.02,l.y),dot1=smoothstep(.20,.12,length(f)),bar=smoothstep(.44,.49,abs(f.y)); col=mix(vec3(.80,.83,.83),mix(vec3(.16,.23,.29)*(1.+mott*.4),vec3(.78,.83,.82),max(dot1,bar*.5)),top); shine=.35; }
  else col=mix(vec3(.16,.22,.05),vec3(.44,.42,.10),clamp(l.y*.28,0.,1.));
  b=col*(.35+.65*ao); } else if(kind>8.5){ if(c.a<.4) b*=mix(hue(tint),vec3(.86,.84,.8),.42); shine=.3; } else shine=1.;
 float wd=max(-w.y,0.),sunk=exp(-wd*.045),nl=max(dot(N,eSun.xyz),0.); vec3 li=mix(mix(eHor.rgb,eTop.rgb,.4)*(.55+.35*N.y)+eSunC.rgb*nl*.85*sunk,eSea.rgb*(vec3(.34,.52,.58)*(.75+.45*N.y)+vec3(.72,.86,.82)*max(N.y*.75+.25,0.)*sunk),eSea.w);
 if(w.y<-.1){ float k1=texture2D(weaveT,w.xz*.085+time*vec2(.010,.006)).b,k2=texture2D(weaveT,w.xz*.11-time*vec2(.007,.011)).b; li+=eSea.rgb*pow(min(k1,k2)*1.25,3.)*1.6*max(N.y*.7+.3,0.)*sunk; }
 vec3 col=b*li; vec3 H=normalize(V+eSun.xyz); col+=eSunC.rgb*pow(max(dot(N,H),0.),w.y>-.1?140.:36.)*shine*(w.y>-.1?1.4:.35)*sunk; if(kind>10.5&&kind<11.5) col+=b*(.25+.5*pow(1.-abs(dot(N,V)),2.))*light; if(kind>7.5&&kind<8.5) col+=b*eSea.rgb*pow(max(dot(-V,eSun.xyz),0.),2.)*.7;
 float D=distance(eye,w); if(eye.y>0.){ col=mix(col,vec3(.012,.135,.255)*light,1.-exp(-wd*.13)); } float fg=clamp((D-fogR.x)/(fogR.y-fogR.x),0.,1.); col=mix(col,fogC,fg); gl_FragColor=vec4(grade(col),1.); }`;

/** All animals of one kind, drawn together. */
export class Herd {
  mesh: Mesh; n = 0; private mat: ShaderMaterial; private m: Float32Array; private s: Float32Array;
  constructor(private scene: Scene, readonly kind: Creature, readonly max: number) {
    const v = new VertexData(), mesh = (this.mesh = new Mesh('sea-' + kind, scene)); if (isSmall(kind)) { const g = small(kind); v.positions = g.pos; v.colors = g.col; v.indices = g.idx; const N: number[] = []; VertexData.ComputeNormals(g.pos, g.idx, N); v.normals = N; } else { const p = part('sea/' + (kind === 'whaleshark' ? 'shark' : kind)); v.positions = p.pos; v.normals = Float32Array.from(p.nor, (q) => q / 127); v.colors = Float32Array.from(p.col, (q) => q / 255); v.indices = p.idx; } v.applyToMesh(mesh); mesh.hasVertexAlpha = false;
    const m = (this.mat = new ShaderMaterial('swim', scene, 'swim', { attributes: ['position', 'normal', 'color', 'swim', 'world0', 'world1', 'world2', 'world3'], uniforms: ['world', 'viewProjection', 'move', 'time', 'kind', 'light', 'eye', 'fogC', 'fogR'], samplers: ['weaveT'], uniformBuffers: ['Env'] })); m.onBindObservable.add(() => env.bind(m.getEffect())); m.backFaceCulling = false; m.setTexture('weaveT', weave(scene)); const q = MOVE[kind]; m.setArray4('move', [...q]); m.setFloat('kind', KIND.indexOf(kind));
    mesh.material = m; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; this.m = new Float32Array(max * 16); this.s = new Float32Array(max * 4); mesh.thinInstanceSetBuffer('matrix', this.m, 16, false); mesh.thinInstanceSetBuffer('swim', this.s, 4, false); mesh.thinInstanceCount = 0; mesh.setEnabled(false);
  }
  /** Adds one animal: place, heading, nose-up angle, bank, size, point in the swimming stroke, strength of it, and its colour. */
  put(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number, phase: number, effort: number, tint = 0) {
    if (this.n >= this.max) return; const o = this.n * 16, m = this.m, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll), fx = sy * cp, fy = sp, fz = cy * cp, lx = cy, lz = -sy, ux = -sy * sp, uy = cp, uz = -cy * sp;
    m[o] = (lx * cr + ux * sr) * size; m[o + 1] = uy * sr * size; m[o + 2] = (lz * cr + uz * sr) * size; m[o + 4] = (ux * cr - lx * sr) * size; m[o + 5] = uy * cr * size; m[o + 6] = (uz * cr - lz * sr) * size; m[o + 8] = fx * size; m[o + 9] = fy * size; m[o + 10] = fz * size; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; this.s.set([phase, effort, tint, 0], this.n * 4); this.n++;
  }
  /** Sends this frame's animals to the graphics card. */
  draw(eye: V3, time: number, light: number, moved = true) { const s = this.scene, m = this.mat, on = this.n > 0; if (this.mesh.isEnabled() !== on) this.mesh.setEnabled(on); if (!on) return; if (moved) { this.mesh.thinInstanceBufferUpdated('matrix'); this.mesh.thinInstanceBufferUpdated('swim'); } this.mesh.thinInstanceCount = this.n; m.setVector3('eye', new Vector3(eye.x, eye.y, eye.z)); m.setFloat('time', time); m.setFloat('light', light); m.setColor3('fogC', s.fogColor); m.setArray2('fogR', [s.fogStart, s.fogEnd]); }
  hide() { this.n = 0; if (this.mesh.isEnabled()) this.mesh.setEnabled(false); }
}

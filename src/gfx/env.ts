import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { Effect, Scene } from './babylon';
import type { Color3 } from './babylon';
import type { V3 } from '../core/math';

/** One block of light and mood settings read by every shader, so sky, sea, ground and people always agree. */
export const ENV_GLSL = `layout(std140) uniform Env { vec4 eTop; vec4 eHor; vec4 eSun; vec4 eSunC; vec4 eGrade; vec4 eLift; vec4 eGain; vec4 eMisc; vec4 eRoom; vec4 eMood; vec4 eCloud; vec4 eSea; vec4 eKey; vec4 eMir; vec4 eMist; vec4 eFlood; vec4 eView; vec4 eNear; vec4 eT0; vec4 eT1; vec4 eT2; vec4 eT3; vec4 eSnow; };
/* eCloud: how far the clouds have drifted, how dark their shadow is, and their size. eSea: daylight that reaches into the water, and 1 while the camera is under it. eKey: portrait light while choosing clothes, direction and strength. eMir: real reflections on wet streets and polished floors: strength, height of the mirror, and one over the picture size. */
/* Rooms: eRoom is the middle and half size, eMood the lamp colour and ceiling height. Shiny things indoors see the ceiling lamps. */
vec3 roomSky(vec3 r,vec3 p){ vec3 m=eMood.rgb; if(r.y<.02) return m*mix(.34,.16,smoothstep(0.,-.4,r.y)); vec2 h=p.xz+r.xz*((eMood.w-(p.y-60.-eLift.w))/r.y),o=abs(h-eRoom.xy)-eRoom.zw; if(max(o.x,o.y)>0.) return m*.34; vec2 c=(fract((h-eRoom.xy)/3.2)-.5)*3.2; return m*(.26+3.2*smoothstep(.5,.12,length(c))); }
vec3 roomSoft(vec3 r,vec3 p,float ro){ vec3 m=eMood.rgb; float up=smoothstep(-.35,.25,r.y); vec2 h=p.xz+r.xz*((eMood.w-(p.y-60.-eLift.w))/max(r.y,.12)),o=abs(h-eRoom.xy)-eRoom.zw,c=(fract((h-eRoom.xy)/3.2)-.5)*3.2; float w=.45+ro*2.6; return m*(mix(.14,.32,up)+mix(2.2,.7,min(ro*2.,1.))*smoothstep(w,0.,length(c))*smoothstep(.05,.45,r.y)*step(max(o.x,o.y),0.)); }
vec3 skyAt(vec3 r){ vec3 c=mix(eHor.rgb,eTop.rgb,1.-pow(1.-max(r.y,0.),3.2)); return mix(c,eHor.rgb*vec3(.42,.42,.44),smoothstep(.02,-.25,r.y)); }
vec3 sunHaze(vec3 r){ float s=max(dot(r,eSun.xyz),0.),q=s*s*s*s; vec2 a=normalize(eSun.xz+1e-4),b=normalize(r.xz+1e-4); float az=.5+.5*dot(a,b),low=smoothstep(.42,.12,eSun.y); return eSunC.rgb*(q*q*q*q*q*q*.28+q*s*.12+low*az*az*az*.10)*(1.-eSun.w)*(1.-eSunC.w*.6); }
vec3 grade(vec3 c){ c*=eGrade.x; float l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,eGrade.y),0.); vec3 k=c/(1.+max(c-.72,0.)*.75); k=mix(k,k*k*(3.-2.*min(k,1.)),eGrade.z); { float hi=smoothstep(.55,1.05,dot(k,vec3(.3,.59,.11))); k=mix(k,vec3(dot(k,vec3(.3,.59,.11))),hi*.22); } return k*eGain.rgb+eLift.rgb*(1.-clamp(l,0.,1.)); }
`;
let ubo: UniformBuffer | null = null; const V: Record<string, [number, number, number, number]> = { eTop: [0, 0, 0, 0], eHor: [0, 0, 0, 0], eSun: [0, 1, 0, 0], eSunC: [0, 0, 0, 0], eGrade: [1, 1, 0, 0], eLift: [0, 0, 0, 0], eGain: [1, 1, 1, 0], eMisc: [0, 0, 0, 0], eRoom: [0, 0, 0, 0], eMood: [1, 1, 1, 3], eCloud: [0, 0, 0, 0.0011], eSea: [1, 1, 1, 0], eKey: [0, 1, 0, 0], eMir: [0, 0, 1, 1], /* thickness and height of ground mist, wind, and the scale of stored distance */ eMist: [0, 24, 0, 0], /* the nearest stadium under its floodlights: middle and half size */ eFlood: [0, 0, 0, 0], /* outside the windows of a villa: colour of the haze, and which world it is */ eView: [0, 0, 0, 0], /* where the picture of the surroundings was taken, and how strongly it shows */ eNear: [0, 0, 0, 0], /* whoever is pushing through the plants: place and reach */ eT0: [0, 0, 0, 0], eT1: [0, 0, 0, 0], eT2: [0, 0, 0, 0], eT3: [0, 0, 0, 0], /* snow lying on the ground */ eSnow: [0, 0, 0, 0] };
export const env = {
  /** The mirrored picture of the scene, when real reflections are on, and whether it is being drawn right now. */ mirror: null as BaseTexture | null, drawing: false, /** The surroundings as a cube, for car paint and windows. */ around: null as BaseTexture | null, /** Above 0, solid surfaces store their distance in the picture's alpha, times this. */ deep: 0,
  init(scene: Scene) { ubo = new UniformBuffer(scene.getEngine(), undefined, true, 'Env'); for (const k in V) ubo.addUniform(k, 4); ubo.create(); this.push(); },
  color(k: 'eTop' | 'eHor' | 'eSunC' | 'eLift' | 'eGain', c: Color3, w = 0) { V[k] = [c.r, c.g, c.b, w]; },
  vec(k: string, x: number, y: number, z: number, w = 0) { V[k] = [x, y, z, w]; },
  sun(d: V3, night: number) { V.eSun = [d.x, d.y, d.z, night]; },
  push() { if (!ubo) return; for (const k in V) ubo.updateFloat4(k, ...V[k]); ubo.update(); },
  /** Changes only the last number of an entry, in the middle of a frame. */
  keep(k: string, w: number) { const v = V[k]; v[3] = w; if (ubo) { ubo.updateFloat4(k, ...v); ubo.update(); } },
  bind(e: Effect | null) { if (e && ubo) e.bindUniformBuffer(ubo.getBuffer()!, 'Env'); },
};

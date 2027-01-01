import { HEAP_GLSL, cumulus } from './clouds';
import { weave } from './noise';
import { download } from '../core/download';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { RawTexture, Texture, type Scene, type StandardMaterial } from './babylon';
import { ENV_GLSL, env } from './env';
import { SNOW_GLSL } from '../world/winter';
import { FACADE_GLSL, signTexture } from './facade';

/** What a vertex is made of. Stored in the second texture coordinate by Geo. */
export const SURF = { plain: 0, glass: 1, paint: 2, wall: 3, brick: 4, leaf: 5, rock: 6, chrome: 7, rubber: 8, lamp: 9, tail: 10, cabin: 11, amber: 12, alloy: 13, cloth: 14, shade: 15, /** Roof tiles. */ tile: 16, bark: 17, /** Pavement slabs, 1.5 m. */ paving: 19, kerb: 20, /** Indoor finishes. */ planks: 21, marble: 22, carpet: 23, smooth: 24, glow: 25, /** Window onto the skyline. */ view: 26, tiles: 27, /** Swimming pool water, seen from above. */ pool: 28, /** Still lake water that mirrors Mount Alba. */ lake: 29, /** Falling water. */ fall: 30 } as const;
/** Slices of the scanned texture strips. Same order as tools/bake-textures.py. */
const LAYER = { asphalt: 0, concrete: 1, plaster: 2, brick: 3, grass: 4, sand: 5, rock: 6, leaves: 7 } as const, SIZE = 512;
let signs: ReturnType<typeof signTexture> | null = null;
let detail: RawTexture2DArray | null = null, relief: RawTexture2DArray | null = null;

/** Loads the scanned surfaces. Without them the world falls back to plain colour, so a failed download is harmless. */
export async function loadSurfaces(scene: Scene) {
  const one = async (n: string) => {
    const b = await createImageBitmap(new Blob([await download(`tex/${n}.jpg`)], { type: 'image/jpeg' })), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); const px = new Uint8Array(x.getImageData(0, 0, b.width, b.height).data.buffer);
    const t = RawTexture2DArray.CreateRGBATexture(px, SIZE, SIZE, b.height / SIZE, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; b.close(); return t;
  };
  try { [detail, relief] = await Promise.all([one('detail'), one('relief')]); } catch (e) { console.warn('Detailed surfaces did not load; using plain ones.', e); }
}

let none: RawTexture | null = null, dark: RawCubeTexture | null = null;
const darkCube = (s: Scene) => new RawCubeTexture(s, Array.from({ length: 6 }, () => new Uint8Array(4)), 1, undefined, undefined, false);
export type Kind = 'world' | 'vehicle' | 'glass' | 'ground' | 'road' | 'dirt' | 'skin' | /** People with photographs. */ 'person' | 'scaly' | 'facade' | 'leafy' | 'grass' | 'farleaf' | /** Photographed furniture and finishes indoors, see world/decor.ts. */ 'decor';
/** Shared shading for everything solid: scanned detail, sky reflections, wet ground, sun haze and colour grading, all in one pass. */
export class Surface extends MaterialPluginBase {
  constructor(m: StandardMaterial, private kind: Kind, /** Scales per metre, for 'scaly'. */ private cells = 12) { super(m, 'Surface', 200, { SURFACE: false, TONED: false, CLEAR: false, SCANNED: false, K_WORLD: false, K_GROUND: false, K_ROAD: false, K_SKIN: false, K_SCALY: false, K_PERSON: false, SCALES: 0, K_FACADE: false, K_LEAF: false, K_GRASS: false, K_FARLEAF: false, K_PICS: false, K_DECOR: false, DEEP: false, SEES: false, SAILS: false }); this.registerForExtraEvents = true; this._enable(true); }
  /** For things that travel: patterns stay fixed to them instead of to the ground. */ sails = false;
  /** Skin, head, clothes and relief, for people. */ pics: BaseTexture[] | null = null;
  override getClassName() { return 'Surface'; }
  private get floors() { return this.kind === 'decor' || this.kind === 'world' || this.kind === 'ground' || this.kind === 'road'; }
  private get toned() { return this.kind === 'vehicle' || this.kind === 'glass'; }
  private get tagged() { return this.kind === 'world' || this.toned; }
  private get scanned() { return this.kind !== 'leafy' && this.kind !== 'grass' && this.kind !== 'farleaf' && !!detail && !!relief && !this.people && this.kind !== 'scaly' && this.kind !== 'decor' && !this.toned; }
  /** Car paint, chrome and windows can show the real surroundings. */
  private get sees() { return this.toned || this.kind === 'facade'; }
  private get people() { return this.kind === 'skin' || this.kind === 'person'; }
  override prepareDefinesBeforeAttributes(d: MaterialDefines) { if (this.tagged || this.kind === 'decor') d._needUVs = true; d.K_DECOR = this.kind === 'decor'; d.SURFACE = true; d.SAILS = this.sails; d.DEEP = this.kind !== 'glass'; d.SEES = this.sees; d.TONED = this.toned; d.CLEAR = this.kind === 'glass'; d.SCANNED = this.scanned; d.K_WORLD = this.tagged; d.K_GROUND = this.kind === 'ground'; d.K_ROAD = this.kind === 'road'; d.K_PICS = this.kind === 'person'; d.K_SKIN = this.people || this.kind === 'scaly'; d.K_SCALY = this.kind === 'scaly'; d.K_PERSON = this.people; d.SCALES = this.cells; d.K_FACADE = this.kind === 'facade'; d.K_FARLEAF = this.kind === 'farleaf'; d.K_LEAF = this.kind === 'leafy' || this.kind === 'grass' || this.kind === 'farleaf'; d.K_GRASS = this.kind === 'grass'; }
  override getAttributes(a: string[]) { if (this.toned) a.push('tone', 'wear'); if (this.kind === 'facade') a.push('fa', 'fb'); if (this.people) a.push('canon'); if (this.kind === 'decor') a.push('deco'); if (this.kind === 'leafy' || this.kind === 'farleaf') a.push('root'); }
  override getUniformBuffersNames(u: string[]) { u.push('Env'); }
  override getSamplers(s: string[]) { s.push('scanA', 'scanB', 'signs', 'cloudT', 'mirT', 'skinP', 'headP', 'wearP', 'foldP', 'decoA', 'decoB', 'nearT', 'cumT'); }
  override hardBindForSubMesh(_u: UniformBuffer, _s: Scene, _e: AbstractEngine, sub: SubMesh) { const e = sub.effect; env.bind(e); if (e) { e.setTexture('cloudT', weave(_s)); if (this.kind === 'world') e.setTexture('cumT', cumulus(_s)); } if (e && this.sees) e.setTexture('nearT', env.around && !env.drawing ? env.around : (dark ??= darkCube(_s))); if (e && this.pics && this.kind === 'decor') { e.setTexture('decoA', this.pics[0]); e.setTexture('decoB', this.pics[1]); } else if (e && this.pics) (['skinP', 'headP', 'wearP', 'foldP'] as const).forEach((n, i) => e.setTexture(n, this.pics![i])); if (e && this.kind === 'facade') e.setTexture('signs', (signs ??= signTexture(_s))); if (e && this.floors) e.setTexture('mirT', env.mirror && !env.drawing ? env.mirror : (none ??= RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, _s, false, false, 1))); if (e && this.scanned) { e.setTexture('scanA', detail); e.setTexture('scanB', relief); } }
  override getCustomCode(type: string): Record<string, string> | null {
    const c = this.code(type); if (!c || type === 'vertex') return c; for (const k in c) c[k] = c[k].replace(/vPositionW(?=\.(xz|xy|zy|y|x|z)\b)/g, 'sP'); c.CUSTOM_FRAGMENT_DEFINITIONS = `#ifdef SAILS\nvarying vec3 vHome; varying vec3 vHomeN;\n#define sP vHome\n#else\n#define sP vPositionW\n#endif\n${c.CUSTOM_FRAGMENT_DEFINITIONS}`; return c;
  }
  private code(type: string): Record<string, string> | null {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `#ifdef SAILS\nvarying vec3 vHome; varying vec3 vHomeN;\n#endif\n#ifdef K_DECOR\n${ENV_GLSL}\nattribute vec4 deco; varying vec4 vDeco; varying vec2 vDuv;\n#endif\n#ifdef K_PERSON\nattribute vec4 canon; varying vec3 vCan; varying float vTag;\n#endif\n#ifdef K_LEAF\n${ENV_GLSL}\nvarying vec2 vLf;\n#ifndef K_GRASS\nattribute vec2 root;\n#endif\n#endif\n#ifdef K_FACADE\nattribute vec4 fa; attribute vec4 fb; varying vec4 vFa; varying vec4 vFb;\n#endif\n#ifdef K_SCALY\nvarying vec3 vRest; varying vec3 vRestN; varying float vSkin; varying float vOpen;\n#endif\n#ifdef K_WORLD\nvarying float vSurf;\n#endif\n#ifdef TONED\nattribute vec4 tone; attribute vec4 wear; varying vec4 vTone; varying vec3 vLocal; varying float vDent;
float dn(vec3 p){ return sin(p.x*4.1+p.z*2.3+1.)*sin(p.y*5.3+p.x*1.7)+.6*sin(p.z*7.9-p.y*3.1+p.x*5.7); }
/* How badly the panel at p is crushed. */
float crush(vec3 p){ return wear.x*smoothstep(1.,2.3,p.z)+wear.y*smoothstep(1.,2.3,-p.z)+wear.z*smoothstep(.55,.95,p.x)*(1.-smoothstep(1.2,2.,abs(p.z)))+wear.w*smoothstep(.55,.95,-p.x)*(1.-smoothstep(1.2,2.,abs(p.z))); }\n#endif`,
      CUSTOM_VERTEX_UPDATE_POSITION: `#ifdef K_DECOR\nif(floor(deco.w*255.+.5)==6.){ float am=sin(eMisc.x*deco.y*8.+position.x*1.3+position.z*1.7+position.y*.8); positionUpdated.xz+=uv*am; }\n#endif\n#ifdef K_LEAF\n{ float w=color.a,t=eMisc.x; vec3 q=positionUpdated;\n#ifndef K_GRASS\n{ float away=distance(root,eMisc.yz);\n#ifdef K_FARLEAF\nif(away<eMisc.w) positionUpdated.y-=9000.;\n#else\nif(away>=eMisc.w) positionUpdated.y-=9000.;\n#endif\n}\n#endif\n float gust=(.6+.4*sin(t*.5+q.x*.02+q.z*.03))*(1.+eMist.z*2.2); positionUpdated.x+=w*gust*(sin(t*1.7+q.x*.31+q.z*.17)*.16+sin(t*4.3+q.x*1.9+q.y)*.045); positionUpdated.z+=w*gust*(cos(t*1.4+q.z*.29+q.x*.13)*.12+sin(t*4.9+q.z*2.1)*.04);\n if(w>.02) for(int i=0;i<4;i++){ vec4 T=i==0?eT0:i==1?eT1:i==2?eT2:eT3; if(T.w<=0.) continue; vec3 o=q-T.xyz; o.y*=.5; float k=1.-length(o)/T.w; if(k>0.){ positionUpdated.xz+=normalize(o.xz+.001)*k*w*min(T.w,2.4)*.55; positionUpdated.y-=k*w*.45; } }\n#ifdef K_GRASS\npositionUpdated.y-=w*2.*smoothstep(17.,27.,distance(q.xz,eMisc.yz))*.9;\n#endif\n}\n#endif\n#ifdef TONED\nvDent=0.; { float sid=uv.y*255.; float c=dot(wear,vec4(1.))>.001&&sid!=15.?crush(positionUpdated):0.; if(c>.001){ vec3 p=positionUpdated; float d=.5+.5*dn(p*1.3); vDent=c*d; positionUpdated.z-=sign(p.z)*(wear.x*step(0.,p.z)+wear.y*step(p.z,0.))*smoothstep(1.,2.4,abs(p.z))*(.05+.13*d); positionUpdated.x-=sign(p.x)*(p.x>0.?wear.z:wear.w)*smoothstep(.55,.95,abs(p.x))*.11*d; positionUpdated.y+=(wear.x*step(0.,p.z)+wear.y*step(p.z,0.))*smoothstep(1.2,2.2,abs(p.z))*.03*dn(p*2.1); } }\n#endif`,
      CUSTOM_VERTEX_MAIN_END: `#ifdef SAILS\nvHome=position; vHomeN=normal;\n#endif\n#ifdef K_LEAF\nvLf=uv;\n#endif\n#ifdef K_DECOR\nvDeco=deco; vDuv=uv;\n#endif\n#ifdef K_PERSON\nvCan=canon.xyz;\n#ifdef VERTEXCOLOR\nvTag=color.a;\n#else\nvTag=0.;\n#endif\n#endif\n#ifdef K_FACADE\nvFa=fa; vFb=fb;\n#endif\n#ifdef K_SCALY\nvRest=position; vRestN=normal; vSkin=color.a; vOpen=1.;\n#if NUM_BONE_INFLUENCERS>0&&!defined(BONETEXTURE)\nvOpen=mBones[BonesPerMesh-1][0][0];\n#endif\n\n#endif\n#ifdef K_WORLD\nvSurf=uv.y*255.;\n#endif\n#ifdef TONED\nvTone=tone; vLocal=position;\n#endif`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D cloudT;
#ifdef SEES
uniform samplerCube nearT;
#endif
#ifdef K_DECOR
varying vec4 vDeco; varying vec2 vDuv; uniform highp sampler2DArray decoA; uniform highp sampler2DArray decoB; float metal=0.; vec3 lampS=vec3(0.);
#endif
#if (defined(K_WORLD)||defined(K_GROUND)||defined(K_ROAD)||defined(K_DECOR))&&!defined(TONED)
#define MIRRORS
uniform sampler2D mirT;
#endif
#ifdef K_PERSON\nvarying vec3 vCan; varying float vTag; float catchL=0.;\n#endif
#ifdef K_PICS
#define WEAVE 1050.
uniform sampler2D skinP; uniform sampler2D headP; uniform sampler2D wearP; uniform sampler2D foldP; float pic=-1.; /* kind of a point that shows a photograph */
#endif
#ifdef K_FACADE\nvarying vec4 vFa; varying vec4 vFb; uniform sampler2D signs;\n#endif
#ifdef K_WORLD\nvarying float vSurf;\n#endif
#ifdef K_LEAF\nvarying vec2 vLf;\n#endif\n#ifdef K_SCALY\nvarying vec3 vRest; varying vec3 vRestN; varying float vSkin; varying float vOpen;\n#endif
#ifdef TONED\nvarying vec4 vTone; varying vec3 vLocal; varying float vDent;\n#endif
#ifdef SCANNED\nuniform highp sampler2DArray scanA; uniform highp sampler2DArray scanB;\n#endif
${ENV_GLSL}
#ifdef K_WORLD
#ifndef TONED
${HEAP_GLSL}
#endif
#endif

float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p);
#ifdef K_GROUND
/* Bare rock seen from any side: big slabs, upright cracks and fine grain, laid on the face itself so nothing runs in stripes across a cliff. */
float slab(vec2 p,float d){ p=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34); float big=vnoise(p*vec2(.16,.055)),mid=vnoise(p*vec2(.62,.21)+5.)*.6+vnoise(p*vec2(1.5,.44)+15.)*.4,c=abs(vnoise(p*vec2(.34,.05)+31.)*2.-1.),e=abs(vnoise(p*vec2(.07,.40)+63.)*2.-1.),f=vnoise(p*2.3+9.)*(1.-smoothstep(60.,240.,d))+.5*smoothstep(60.,240.,d); return (.52+.38*big+.40*mid+.24*f)*(1.-.26*smoothstep(.34,.0,c))*(1.-.18*smoothstep(.30,.0,e)); }
float rockFace(vec3 P,vec3 N,float d){ vec3 w=pow(abs(N),vec3(4.)); w/=w.x+w.y+w.z; return slab(P.zy,d)*w.x+slab(P.xy+40.,d)*w.z+slab(P.xz+80.,d)*w.y; }
#endif
#ifdef K_DECOR
/* Worlds outside the windows of the villas. 1 gardens, 2 coast, 3 snow peaks, 4 jungle, 5 under the sea, 6 neon city. */
vec3 farView(vec3 d){ float w=eView.w,ng=eSun.w,t=eMisc.x,a=atan(d.x,d.z); 
 if(w==5.){ vec3 c=mix(vec3(.004,.05,.12),vec3(.05,.40,.52),smoothstep(-.35,.8,d.y)); float ry=vnoise(vec2(a*7.+t*.10,t*.13))*vnoise(vec2(a*17.-t*.07,3.)); c+=vec3(.16,.42,.46)*ry*ry*2.4*smoothstep(-.1,.6,d.y); return c*mix(1.,.35,ng); }
 if(w==6.){ vec3 c=mix(vec3(.20,.05,.22),vec3(.012,.012,.045),smoothstep(-.05,.45,d.y)); c+=vec3(.0,.16,.20)*smoothstep(.12,-.02,abs(d.y-.02)); if(d.y>.1) c+=vec3(step(.9965,hash2(floor(d.xz/(d.y+.2)*70.))))*.7;
  for(int i=2;i>=0;i--){ float fi=float(i),k=i==2?64.:i==1?40.:24.,x=(a/6.2832+.5)*k+fi*.37,id=floor(x),fx=fract(x),h=hash2(vec2(id,fi*7.+2.)),top=.04+h*h*(i==2?.30:i==1?.36:.46)-fi*.0; if(d.y<top&&fx>.07&&fx<.93){ vec2 g=vec2(fx*(i==2?6.:i==1?8.:11.),d.y*(i==2?190.:i==1?120.:74.)),f=fract(g); float on=step(.52,hash2(floor(g)+id*3.1+fi*17.)); vec3 hue=.5+.5*cos(6.283*(h*2.3+vec3(0.,.33,.67))); c=mix(vec3(.02,.022,.05),vec3(.12,.05,.16),fi*.4); c+=on*step(.25,f.x)*step(.3,f.y)*mix(vec3(1.,.78,.45),vec3(.4,.85,1.),step(.6,h))*(.45-fi*.12); if(h>.45) c+=hue*(smoothstep(.10,.0,min(fx-.07,.93-fx))*.75+smoothstep(.012,.0,top-d.y)*.9); } }
  return c; }
 vec3 day=mix(vec3(1.),vec3(.07,.09,.17),ng),c=skyAt(normalize(d+vec3(0.,.04,0.))); if(d.y>.0){ vec2 q=d.xz/(d.y+.14)*.8+t*.004; float n=vnoise(q*1.3)*.55+vnoise(q*3.1+5.)*.3+vnoise(q*7.3)*.15; c=mix(c,vec3(1.,.985,.96)*day,smoothstep(.48,.80,n)*.8*smoothstep(.0,.2,d.y)); c+=vec3(step(.9975,hash2(floor(q*60.))))*ng*.7; }
 if(w==2.&&d.y<.006){ float dd=1./max(-d.y+.006,.004); vec2 q=d.xz*dd; float s=vnoise(q*vec2(.9,1.6)+t*.25)*.5+vnoise(q*2.7-t*.3)*.5; c=mix(mix(vec3(.02,.22,.32),vec3(.10,.55,.60),smoothstep(-.02,-.35,d.y))*day,c,.22+.45*smoothstep(-.10,.0,d.y)); c+=vec3(1.,.95,.85)*day*pow(s,7.)*1.6; }
 if(w==1.||w==4.){ for(int i=2;i>=0;i--){ float fi=float(i),r=vnoise(vec2(a*(2.6+fi)+fi*9.,1.))*.6+vnoise(vec2(a*(9.+fi*3.),fi))*.3+vnoise(vec2(a*46.,fi+4.))*(w==4.?.16:.06); float top=(w==4.?-.02+.05*fi:.0+.022*fi)+r*(w==4.?.15:.055)-.03; if(d.y<top) c=mix(vec3(.10,.24,.09)*(w==4.?.75+.5*vnoise(vec2(a*120.,d.y*110.))*vnoise(vec2(a*37.,d.y*40.)):.85)*day,mix(eHor.rgb,eView.rgb*day,.6),.30+fi*.26); } }
 if(w==3.){ for(int i=1;i>=0;i--){ float fi=float(i),r=0.,k=2.1+fi*1.7,am=.5; for(int j=0;j<5;j++){ r+=am*(1.-abs(vnoise(vec2(a*k+fi*5.+float(j)*3.7,fi*3.))*2.-1.)); k*=2.1; am*=.48; } float top=(i==1?.0:-.05)+r*(i==1?.26:.15)-.06; if(d.y<top){ float dp=top-d.y,g=vnoise(vec2(a*(26.+fi*12.)+dp*16.,dp*7.+fi*4.)),lit=smoothstep(-.12,.12,vnoise(vec2(a*(k*.16)+.12,fi*3.))-vnoise(vec2(a*(k*.16)-.12,fi*3.))+(g-.5)*.25); vec3 sn=mix(vec3(.58,.68,.90),vec3(1.,.975,.95),lit),rock=mix(vec3(.24,.27,.36),vec3(.42,.42,.47),lit); c=mix(sn,rock,smoothstep(.60,.74,g+dp*.7)*.75)*mix(vec3(1.),vec3(.12,.16,.30),ng); c=mix(c,mix(eHor.rgb,eView.rgb*day,.5),.18+fi*.30+.4*smoothstep(.05,-.08,d.y)); } } }
 return c; }
/* A thing outside: plain daylight (or moonlight), ripples under the sea, and haze with distance. */
vec3 farThing(vec3 al,vec3 N,float kd){ float w=eView.w,ng=w==6.?1.:eSun.w,t=eMisc.x; vec3 V=vPositionW-vEyePosition.xyz,d=normalize(V); float D=max(length(V)-6.,0.);
 if(kd==4.) return farView(d);
 vec3 sun=normalize(vec3(.45,.75,.35)); float s=max(dot(N,sun),0.); vec3 c=al*(vec3(1.05,.98,.86)*s*.85+mix(vec3(.30,.34,.30),vec3(.46,.55,.68),N.y*.5+.5)*.85);
 if(kd==5.){ float n=vnoise(vec2(vDuv.x*5.,vDuv.y*.55-t*2.6))*.6+vnoise(vec2(vDuv.x*17.,vDuv.y*1.3-t*4.2))*.4; c=mix(al*vec3(.55,.75,.82),vec3(1.08),smoothstep(.28,.72,n)); if(vDeco.z<.9&&n<.45) discard; }
 if(kd==7.){ vec3 n=normalize(vec3((vnoise(vPositionW.xz*2.1+t*.5)-.5)*.22,1.,(vnoise(vPositionW.xz*2.3-t*.4+7.)-.5)*.22)),r=reflect(d,n); r.y=abs(r.y)+.02; float f=.08+.75*pow(1.-max(dot(-d,n),0.),4.); c=mix(al*.8,farView(normalize(r)),f); }
 vec2 rr=abs(vPositionW.xz-eRoom.xy); if(kd!=5.&&kd!=7.&&rr.x<eRoom.z&&rr.y<eRoom.w) return al*(.55+.6*max(N.y,0.)+.25*s)*mix(vec3(1.),eMood.rgb,.5); /* a tank or a pool in the room */
 c*=w==5.?vec3(.66,.95,1.06)*mix(1.,.3,ng):mix(vec3(1.),vec3(.16,.20,.34),ng);
 if(w==5.){ vec2 q=vPositionW.xz; float k=pow(1.-abs(vnoise(q*.9+t*.22)-vnoise(q*1.1-t*.18+4.)),14.); c+=al*vec3(.35,.75,.75)*k*max(N.y,0.)*mix(.9,.15,ng); }
 float fg=1.-exp(-D*(w==5.?.027:w==4.?.0075:w==3.?.007:.0045)); return mix(c,w==5.?farView(normalize(vec3(d.x,d.y*.4,d.z))):mix(mix(eHor.rgb,eView.rgb*mix(1.,.10,ng),.7),eView.rgb,step(5.5,w)),fg); }
#endif
float foldAt(vec3 c){ vec2 q=vec2(abs(c.x)*1.1+c.z*.9,c.y*2.1+abs(c.x)*.9); return vnoise(q*1.25)+.5*vnoise(q*2.7+5.); }
float iced_=0.;
${SNOW_GLSL}float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
#ifdef K_SCALY
/* Rounded scales: x is the height of the skin, y a number per scale. */
vec2 scales(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),h=vec2(hash2(i+o),hash2(i+o+17.3)); vec2 r=o+.5+(h-.5)*.62-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h.x; } else if(d<b) b=d; } return vec2(smoothstep(.0,.42,sqrt(b)-sqrt(a)),id); }
#endif
/* What a shiny surface sees: sky, a rough skyline, and dark ground below. */
vec3 around(vec3 r,vec3 p,float blur){ vec3 c=skyAt(r); float a=atan(r.x,r.z)*5.+(p.x+p.z)*.012,h=.05+.2*vnoise(vec2(floor(a*2.)*.73,3.)),b=.015+blur*.25; vec3 far=eHor.rgb*.42,low=eHor.rgb*mix(.2,.34,smoothstep(-.7,0.,r.y)); c=mix(c,far,(1.-smoothstep(h-b,h+b,r.y))*.75); return mix(low,c,smoothstep(-b,b,r.y)); }
#ifdef SEES
/* The real street around the player, seen in paint and windows near them. */
vec3 street(vec3 c,vec3 r,vec3 p,float blur,float reach){ vec3 o=p-eNear.xyz; float k=eNear.w*(1.-smoothstep(reach*.6,reach,length(o))); if(k<=0.) return c; vec3 q=r+o/70.; vec4 s=textureLod(nearT,vec3(q.x,-q.y,-q.z),blur*7.); /* the way the cube is stored */ return mix(c,s.rgb,k); }
#endif`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `#ifdef K_LEAF
if(baseColor.a<.42) discard; baseColor.a=1.;
/* The seasons: cherry trees bloom in spring, maples redden in autumn, and both stand nearly bare in winter. */
{ vec2 ce=floor(vLf*vec2(4.,8.)); float cell=ce.x+ce.y*4.+.5; vec4 sw=max(vec4(0.),1.-abs(mod(eSnow.z-vec4(0.,1.,2.,3.)+2.,4.)-2.)); float lu=dot(baseColor.rgb,vec3(.3,.59,.11)); bool che=cell>16.&&cell<18.,map_=cell>22.&&cell<24.;
 if(che||map_){ if(sw.w>.02&&vnoise(vLf*vec2(150.,300.))<sw.w*.66) discard; vec3 own=baseColor.rgb,gr=lu*(che?vec3(.62,.86,.36):vec3(1.05,1.55,.55)); baseColor.rgb=che?own*sw.x+gr*sw.y+lu*vec3(1.18,.60,.26)*sw.z+lu*vec3(.55,.44,.38)*sw.w:gr*(sw.x+sw.y)+own*sw.z+lu*vec3(1.1,.7,.5)*sw.w; }
 else if(cell<2.||(cell>10.&&cell<11.)){ float go=sw.z*smoothstep(.35,.7,vnoise(vPositionW.xz*.045))*.75; baseColor.rgb=mix(baseColor.rgb,lu*vec3(1.55,1.02,.34),go); baseColor.rgb=mix(baseColor.rgb,lu*vec3(1.05,1.,.8),sw.w*.35); } }
#endif
int surf=0; vec3 pTint=vec3(1.),hairT=vec3(0.); float gloss=0.,f0=.04,rough=.85,eyeD=length(vEyePosition.xyz-vPositionW);
#ifdef K_WORLD
surf=int(vSurf+.5);
#endif
#ifdef K_WORLD
if(surf==17){ vec3 tn=normalize(cross(vec3(0,1,0),normalW)+vec3(1e-4,0,0)); float an2=atan(normalW.x,normalW.z); vec2 q=vec2(an2*3.2,vPositionW.y*1.1); float k=1.-smoothstep(14.,45.,eyeD),n1=vnoise(q*vec2(3.,2.2)),n2=vnoise(q*vec2(9.,5.)); float rg=abs(n1+.4*n2-.7); baseColor.rgb*=mix(.85,.5+1.1*smoothstep(0.,.35,rg)+.2*(n2-.5),k); normalW=normalize(normalW+tn*(n2-.5)*.9*k); surf=18; rough=.95; }
if(surf==16){ vec3 up=vec3(0,1,0),tn=normalize(cross(up,normalW)+vec3(1e-5,0,0)); vec2 q=vec2(dot(vPositionW,tn),vPositionW.y/max(.2,length(normalW.xz)))*vec2(3.6,3.3); float w=length(fwidth(q)),k=1.-smoothstep(.25,.9,w); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float h=hash2(floor(q)); float e=smoothstep(0.,.16,f.y)*(.75+.25*smoothstep(0.,.07,min(f.x,1.-f.x))); baseColor.rgb*=mix(.88,(.62+.38*e)*(.8+.36*h),k); normalW=normalize(normalW+tn*(f.x-.5)*.28*k+up*(.5-f.y)*.3*k); rough=.7; }
#endif
#ifdef K_WORLD
if(surf==19||surf==20){ bool kerb=surf==20; vec2 p=vPositionW.xz; float g=kerb?.9:1.05; vec2 q=p/g; if(!kerb) q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5),id=floor(q); float w=length(fwidth(q)),k=1.-smoothstep(.15,.6,w); float j=kerb?smoothstep(.5,.485,max(f.x,f.y)):smoothstep(.5,.488-w*.5,max(f.x,f.y)); float h=hash2(id); baseColor.rgb*=mix(.95,(.62+.38*j)*(.88+.18*h),k); if(!kerb){ float st=vnoise(p*.35)*.6+vnoise(p*1.7)*.4; baseColor.rgb*=.8+.3*st; if(eyeD<30.){ vec2 c=floor(p*2.2); float gm=hash2(c+7.); if(gm>.93) baseColor.rgb*=.72+.28*smoothstep(.05,.075,length(fract(p*2.2)-.5+(vec2(h,hash2(c))-.5)*.5)); } } surf=0; }
#endif
#ifdef K_ROAD
{ vec2 p=vPositionW.xz; float lum=dot(baseColor.rgb,vec3(.33)),mark=smoothstep(.42,.6,max(baseColor.r,baseColor.g)),px=length(fwidth(p)),k=1.-smoothstep(.15,.9,px); vec3 tar=baseColor.rgb*vec3(.99,1.,1.03); float big=vnoise(p*.07)*.55+vnoise(p*.31)*.45; tar*=.80+.36*big;
 /* pale stones in the tar, seen close by */ { vec2 g=p*46.,gi=floor(g); float st=hash2(gi),nr=1.-smoothstep(.006,.022,px); vec2 o=fract(g)-.5-(vec2(hash2(gi+7.),hash2(gi+13.))-.5)*.5; tar*=1.+nr*(smoothstep(.42,.18,length(o))*(st-.42)*.62-.03); }
 /* thin cracks that wander and branch */ { vec2 w=p+vec2(vnoise(p*1.3),vnoise(p*1.3+31.))*1.4+vec2(vnoise(p*5.),vnoise(p*5.+17.))*.22; float a=abs(vnoise(w*.42+3.)-.5),b=abs(vnoise(w*.9+71.)-.5),z=smoothstep(.50,.68,vnoise(p*.055+9.)); float ck=max(smoothstep(.0055,.001,a)*smoothstep(.35,.6,vnoise(p*.7+50.)),smoothstep(.009,.002,b)*z); tar*=1.-ck*.45*k*(.3+.7*z); }
 vec2 c=floor(p/vec2(5.5,7.)),q=p-(c+.5)*vec2(5.5,7.); float h=hash2(c+3.); if(h>.8){ vec2 hs=vec2(.7+h*1.2,.8+hash2(c)*2.); vec2 e=hs-abs(q+(hash2(c+1.)-.5)*1.5); float m=min(e.x,e.y); if(m>0.) tar=mix(tar,tar*(h>.92?1.16:.74),k)*mix(1.,.55+.45*smoothstep(.0,.05,m),k); }
 vec2 mc=floor(p/23.),mq=p-(mc+vec2(.3)+.4*vec2(hash2(mc),hash2(mc+5.)))*23.; float mr=length(mq); if(mr<.42&&hash2(mc+9.)>.45){ float rg=step(.36,mr); vec2 gr=abs(fract(mq*9.)-.5); tar=mix(tar,vec3(.16,.155,.15)*(.7+.6*step(.3,max(gr.x,gr.y))*(1.-rg)+.25*rg),k); mark=0.; gloss=.35*k; rough=.45; }
 float oil=smoothstep(.72,.9,vnoise(p*.9+40.)*.7+vnoise(p*3.1)*.3); tar*=1.-.35*oil*k; float wear=smoothstep(.36,.62,vnoise(p*2.3)*.55+vnoise(p*8.)*.45)*.6+.25*vnoise(p*21.); vec3 paint=baseColor.rgb*(.72+.2*big); baseColor.rgb=mix(tar,mix(paint,tar*1.25,wear*.75*k+.12),mark); }
#endif
vec3 roomE=vec3(0.);
#ifdef K_DECOR
{ vec3 at=vec3(vDuv,floor(vDeco.x*255.+.5)),b=texture(decoB,at).rgb; float kd=floor(vDeco.w*255.+.5); if((kd==2.||kd==8.)&&b.z<.4) discard; vec3 tx=texture(decoA,at).rgb; metal=vDeco.y;
 vec3 N=normalize(normalW); if(kd==2.&&!gl_FrontFacing) N=-N; vec3 p1=dFdx(vPositionW),p2=dFdy(vPositionW); vec2 u1=dFdx(vDuv),u2=dFdy(vDuv); vec3 c2=cross(p2,N),c1=cross(N,p1),T=c2*u1.x+c1*u2.x,B=c2*u1.y+c1*u2.y; float s=sign(dot(p1,c2))*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec2 nm=(b.xy-.5)*2.; normalW=normalize(N*sqrt(max(1.-dot(nm,nm),.05))+(T*nm.x-B*nm.y)*s);
 baseColor.rgb*=tx; rough=kd==2.?.5:clamp(b.z,.06,1.); f0=mix(.045,.82,metal); gloss=mix(1.-rough*.75,1.,metal); if(kd==1.){ roomE=baseColor.rgb*1.15; gloss=0.; } }
#endif
#ifdef K_WORLD
#ifndef TONED
if(eRoom.z>0.&&surf==0) surf=24;
if(surf==29){ vec2 w=vPositionW.xz; float t=eMisc.x*.35; float cm=1./(1.+eyeD*.035); normalW=normalize(vec3(((vnoise(w*.9+t)-.5)*.035+(vnoise(w*2.7-t)-.5)*.02)*cm,1.,(vnoise(w*.8+9.-t)-.5)*.035*cm)); baseColor.rgb*=.8+.3*vnoise(w*.05); gloss=1.; rough=.04; f0=.06; }
if(surf>20){ vec2 p=vPositionW.xz; float w=length(fwidth(p)),k=1.-smoothstep(.02,.12,w);
 if(surf==21){ vec2 q=p*vec2(5.6,.62); float row=floor(q.x); q.y+=hash2(vec2(row,3.))*7.; vec2 id=vec2(row,floor(q.y)),f=fract(q); float g=vnoise(vec2(p.x*70.,p.y*3.5)+id*13.)*.6+vnoise(vec2(p.x*24.,p.y*1.3)+id*5.)*.4,e=smoothstep(0.,.05,min(f.x,1.-f.x))*smoothstep(0.,.008,min(f.y,1.-f.y)); baseColor.rgb*=(.78+.36*hash2(id))*mix(.95,(.82+.3*g)*(.55+.45*e),k); gloss=.55; rough=.3; f0=.045; }
 else if(surf==22){ float n=vnoise(p*.55)+.5*vnoise(p*1.7+3.)+.25*vnoise(p*4.3),v=(smoothstep(.022,.0,abs(n-.92))+.5*smoothstep(.014,.0,abs(n-.62)))*(.35+.65*vnoise(p*2.3+7.)); vec2 f=abs(fract(p/1.2)-.5); float e=smoothstep(.5,.494,max(f.x,f.y)); baseColor.rgb*=(.9+.14*n-.2*v)*mix(.98,.7+.3*e,k); gloss=.95; rough=.1; f0=.07; }
 else if(surf==23){ vec2 q=fract(p/1.7)-.5; float rr=length(q),an3=atan(q.y,q.x),aa=max(w*.8,.006); float m=smoothstep(aa,0.,abs(rr-.27-.05*cos(an3*8.))-.008)+smoothstep(aa,0.,abs(rr-.12)-.006)+smoothstep(aa,0.,abs(abs(q.x)+abs(q.y)-.5)-.012); baseColor.rgb=mix(baseColor.rgb,vec3(.78,.56,.24),min(1.,m)*.75); baseColor.rgb*=.86+.24*vnoise(p*42.); }
 else if(surf==27){ vec2 f=abs(fract(p/.6)-.5),id=floor(p/.6); float e=smoothstep(.5,.486,max(f.x,f.y)); baseColor.rgb*=(.93+.1*hash2(id))*mix(.96,.68+.32*e,k); gloss=.6; rough=.25; }
 else if(surf==25) roomE=baseColor.rgb*1.15;
 else if(surf==30){ float t=eMisc.x; vec2 fn=normalW.xz; float fl=length(fn); fn=fl>.05?fn/fl:vec2(.64,.77); float u=dot(vPositionW.xz,vec2(fn.y,-fn.x)),n=vnoise(vec2(u*3.6,vPositionW.y*.22+t*1.7))*.5+vnoise(vec2(u*11.,vPositionW.y*.5+t*3.2))*.32+vnoise(vec2(u*1.1,vPositionW.y*.35+t*1.2))*.18; baseColor.rgb=mix(baseColor.rgb*vec3(.55,.76,.82),vec3(.97,1.,1.),smoothstep(.26,.6,n)); gloss=.5; rough=.35; } else if(surf==28){ vec2 w=vPositionW.xz; float t=eMisc.x*.55; w+=.22*vec2(vnoise(w*1.3+t),vnoise(w*1.3+7.-t)); float a=abs(vnoise(w*1.7+vec2(t,0.))-.5),b=abs(vnoise(w*2.3-vec2(0.,t)+11.)-.5),c=smoothstep(.16,0.,a)*.6+smoothstep(.13,0.,b)*.5; vec2 f=abs(fract(w*1.6)-.5); roomE=baseColor.rgb*(.62+.12*step(max(f.x,f.y),.47)+c)*mix(1.,.75,eSun.w); gloss=.8; rough=.08; }
 else if(surf==26){ vec3 d=-viewDirectionW,N=normalize(normalW),T2=cross(vec3(0,1,0),N); float dn=max(.03,abs(dot(d,N))),dt=dot(d,T2),px=dot(vPositionW,T2),ng=eSun.w; vec3 c=skyAt(normalize(d+vec3(0,.04,0)))+vec3(.02,.03,.06)*ng; for(int i=2;i>=0;i--){ float D=i==2?340.:i==1?170.:80.,W=i==2?26.:i==1?22.:19.,x=px+dt/dn*D,y=vPositionW.y-60.+d.y/dn*D; float id=floor(x/W),h=hash2(vec2(id,float(i)*7.+2.)),top=-34.+h*h*(i==2?70.:46.)+float(i)*5.; float fx=fract(x/W); if(y<top&&fx>.06){ vec2 g=vec2(fx*W/2.4,y/3.3),gi=floor(g),gf=fract(g); float win=step(.18,gf.x)*step(gf.x,.82)*step(.25,gf.y)*step(gf.y,.8),lit=step(.62,hash2(gi+id*3.1)); vec3 wall=mix(eHor.rgb*(.3+.25*h),vec3(.02,.025,.045),ng),wn=mix(eHor.rgb*.22,vec3(1.,.74,.42)*lit*(.5+.5*hash2(gi+9.)),ng); c=mix(mix(wall,wn,win),eHor.rgb*mix(1.,.35,ng),float(i)*.2); } } baseColor.rgb=vec3(0.); roomE=c; gloss=.5; rough=.05; }
}
#endif
#endif
vec3 facE=vec3(0.); float facG=0.;
#ifdef K_FACADE
${FACADE_GLSL}
#endif
#ifdef K_SCALY
{ float kind=vSkin; if(kind>.35&&kind<.65){ float lid=smoothstep(.35,.65,1.-vOpen); gloss=mix(1.,.2,lid); f0=.06; rough=mix(.06,.6,lid); baseColor.rgb=mix(baseColor.rgb,vec3(.33,.28,.21),lid); } else if(kind<.35){ gloss=.2; rough=.4; } else {
 vec3 an=abs(normalize(vRestN));
#if SCALES>=50
 /* short fur: fine strokes that run along the body */ { vec3 f=vRest*float(SCALES); vec2 u=an.x>max(an.y,an.z)?vec2(f.z*.16,f.y*.9):an.y>an.z?vec2(f.z*.16,f.x*.9):vec2(f.y*.16,f.x*.9); float w=1.-smoothstep(.25,1.1,length(fwidth(u))); float h=vnoise(u)*.6+vnoise(u*2.3+7.)*.4,g2=vnoise(u*.11+3.); baseColor.rgb*=mix(1.,.72+.56*h,w)*(.9+.2*g2); normalW=normalize(normalW+(h-.5)*.35*w*vec3(.4,.6,.3)); gloss=.12; rough=.78; }
#else
#if SCALES==26
 /* the hide of elephants and rhinos: a net of fine wrinkles that run round the limbs and the trunk, dry and dusty */ { gloss=.1; rough=.85; vec3 f=vRest; vec2 u=an.x>max(an.y,an.z)?f.zy:an.y>an.z?f.xz:f.xy; u+=(vec2(vnoise(u*5.),vnoise(u*5.+9.))-.5)*.05; vec2 k=an.y>max(an.x,an.z)?vec2(30.,26.):vec2(15.,46.); float w=length(fwidth(u))*46.,near=1.-smoothstep(.3,1.3,w),mid=1.-smoothstep(1.,7.,w); float a=1.-abs(vnoise(u*k)*2.-1.),b=1.-abs(vnoise(u*k.yx*.8+7.)*2.-1.),c=1.-abs(vnoise(u*k*.3+3.)*2.-1.); float h=pow(a,7.)*.6+pow(b,9.)*.35; baseColor.rgb*=(1.-.26*h*near)*(1.-.2*pow(c,8.)*mid)*(.88+.24*vnoise(u*2.3)); normalW=normalize(normalW+(vec3(a,b,c)-.5)*.16*near*vec3(.5,.9,.5)); }
#else
 gloss=.22; rough=.62; vec2 q=an.x>max(an.y,an.z)?vRest.zy:an.y>an.z?vRest.xz:vRest.xy; q*=float(SCALES); q+=(vec2(vnoise(q*.3),vnoise(q*.3+9.))-.5)*1.5; float w=length(fwidth(q)),near=1.-smoothstep(.16,.6,w),mid=1.-smoothstep(.9,2.6,w*.3);
 float big=vnoise(q*.13)*.6+vnoise(q*.41)*.4; baseColor.rgb*=mix(1.,.8+.4*big,mid);
 if(near>.0){ vec2 c=scales(q); float h=c.x; baseColor.rgb*=mix(1.,(.80+.22*h)*(.9+.2*c.y),near); vec3 dx=dFdx(vPositionW),dy=dFdy(vPositionW),r1=cross(dy,normalW),r2=cross(normalW,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normalW=normalize(abs(det)*normalW-g*near*.13/float(SCALES)); }
 /* folds of loose hide, large enough to read from a distance */ { vec2 u=q*vec2(.055,.022); float fo=1.-abs(vnoise(u+vnoise(u*2.3)*.9)*2.-1.); fo*=fo*fo; baseColor.rgb*=1.-.24*fo*mid; gloss*=1.-.4*fo; }
#endif
#endif
} }
#endif
#ifdef K_PICS
{ float tg=floor(vTag*255.+.5); if(tg>127.5){ float m=mod(tg,16.); bool dye=m>7.5; pic=mod(m,8.); vec2 uv=vCan.xy,gx=dFdx(uv),gy=dFdy(uv); if(!gl_FrontFacing) normalW=-normalW;
 float thick=pic==5.&&tg<=223.?1.7:1.; /* lashes are read as one soft line, or they sparkle */ vec4 t=pic<.5?textureGrad(skinP,uv,gx,gy):pic==1.||pic==4.||pic==5.?textureGrad(headP,uv,gx*thick,gy*thick):textureGrad(wearP,uv,gx,gy);
 bool brow=pic==5.&&tg>223.; float cut=brow?.24:pic==5.?.34:pic==1.?mix(.42,.22,smoothstep(2.,12.,eyeD)):.4; if(pic!=4.&&pic>.5&&t.a<cut) discard;
 float near=1.-smoothstep(3.,9.,eyeD),very=1.-smoothstep(1.4,4.2,eyeD); vec3 a=t.rgb; /* crisper close by */ if(near>.01&&pic!=4.&&pic!=5.){ vec2 g4=vec2(.0035); vec3 soft=pic<.5?textureGrad(skinP,uv,g4*vec2(1.,0.),g4*vec2(0.,1.)).rgb:pic==1.?textureGrad(headP,uv,g4*vec2(1.,0.),g4*vec2(0.,1.)).rgb:textureGrad(wearP,uv,g4*vec2(1.,0.),g4*vec2(0.,1.)).rgb; a=clamp(a+(a-soft)*near*(pic<.5?.55:.7),a*.6,a*1.5+.03); }
 if(pic<.5&&!gl_FrontFacing) a=vec3(.13,.03,.03); /* the inside of the mouth */ float lum=dot(a,vec3(.3,.59,.11)); if(dye){ float k=lum/max(vCan.z,.03); if(pic==1.) k=min(.34+.66*pow(k,.85),1.6); a=mix(clamp(k,.22,1.9)*baseColor.rgb,a,pic==1.||pic==5.?0.:smoothstep(2.4,3.6,k)*step(.55,lum)); } else a*=baseColor.rgb; if(brow){ a=mix(textureGrad(skinP,vec2(.815,.517),vec2(.004,0.),vec2(0.,.004)).rgb,a,smoothstep(.12,.70,t.a)); } /* The city's strong colours would turn photographed skin and hair orange. */ if(pic<.5||brow){ a=mix(vec3(dot(a,vec3(.3,.59,.11))),a,.93)*vec3(1.02,.985,.95); a=mix(a,sqrt(max(a,0.)),.05); float bl=vnoise(uv*23.)*.6+vnoise(uv*61.)*.4; a*=mix(vec3(.985,1.01,1.01),vec3(1.03,.975,.965),bl); } else if(pic==1.) a=mix(vec3(dot(a,vec3(.3,.59,.11))),a,.72);
 vec3 dp1=dFdx(vPositionW),dp2=dFdy(vPositionW),r1=cross(dp2,normalW),r2=cross(normalW,dp1); vec3 T=r1*gx.x+r2*gy.x,B=r1*gx.y+r2*gy.y; float inv=1./max(sqrt(max(dot(T,T),dot(B,B))),1e-9);
 if(pic<.5){ float oil=vnoise(uv*37.); gloss=.40+.24*oil; rough=.60-.12*oil; f0=.028; float wet=clamp((1.-t.a)*2.,0.,1.); gloss=mix(gloss,1.,wet); rough=mix(rough,.16,wet); f0=mix(f0,.06,wet); float l0=dot(textureGrad(skinP,uv,gx*4.,gy*4.).rgb,vec3(.3,.59,.11)),dh=(lum-l0)*.0016*near*.6-very*.00006*smoothstep(.55,.95,vnoise(uv*820.)); vec3 g=sign(dot(dp1,r1))*(dFdx(dh)*r1+dFdy(dh)*r2); normalW=normalize(abs(dot(dp1,r1))*normalW-g); }
 else if(pic==1.){ gloss=.16; rough=.62; f0=.035; hairT=normalize(B*inv*sign(gx.x*gy.y-gy.x*gx.y)+vec3(1e-4)); a*=mix(.72,1.,smoothstep(.1,.8,t.a)); float st=vnoise(vec2(uv.x*620.,uv.y*16.))*.6+vnoise(vec2(uv.x*1500.,uv.y*30.))*.4; a*=mix(1.,.62+.76*st,near); hairT+=normalW*(st-.5)*.5*near; }
 else if(pic==4.){ a=mix(vec3(lum),a,.92)*1.5+.012; gloss=1.; rough=.05; f0=.04; vec3 up=normalize(vec3(.25,.75,0.)+viewDirectionW); catchL=pow(max(dot(normalize(normalW),up),0.),220.)*near; }
 else if(pic==5.){ gloss=0.; rough=.7; }
 else { vec3 n=textureGrad(foldP,uv,gx,gy).xyz*2.-1.; normalW=normalize(normalW*max(n.z,.25)+(T*n.x-B*n.y)*inv*1.55*(1.-.7*smoothstep(6.,30.,eyeD))); a*=.80+.20*smoothstep(.72,1.,n.z); gloss=.08; rough=.86; f0=.035;
  if(very>.01&&(pic==2.||pic==7.)){ vec2 th=uv*WEAVE,fw=fwidth(th); float seen=very*(1.-smoothstep(.35,.9,max(fw.x,fw.y))); if(seen>.01){ vec2 c=fract(th)-.5; float over=mod(floor(th.x)+floor(th.y),2.); vec2 bulge=over>.5?vec2(c.x*1.7,c.y*.4):vec2(c.x*.4,c.y*1.7); normalW=normalize(normalW+(T*bulge.x-B*bulge.y)*inv*.42*seen); a*=1.-seen*(.34*smoothstep(.32,.5,max(abs(c.x),abs(c.y)))-.05)+seen*.10*(hash2(floor(th))-.5); } a*=1.+very*.16*(vnoise(uv*210.)-.5); }
  if(pic==3.){ gloss=.45; rough=.47; f0=.04; } else if(pic==6.){ gloss=1.; rough=.20; f0=.16; pTint=min(a*1.5+.2,vec3(1.)); } else if(pic==7.){ float nv=max(dot(normalW,viewDirectionW),0.); a*=.62+1.2*pow(1.-nv,2.); } }
 baseColor.rgb=a; } }
if(pic<-.5)
#endif
#ifdef K_PERSON
{ float tg=floor(vTag*255.+.5),kind=mod(tg,16.),slot=floor(tg/16.); vec3 c=vCan*8.9; float ax=abs(c.x),near=1.-smoothstep(3.5,8.,eyeD),fine=1.-smoothstep(1.6,4.,eyeD),h=0.,foldK=0.; vec3 albedo=baseColor.rgb;
if(kind==1.){ gloss=.34; rough=.5; f0=.03;
 if(c.y>5.95){ float face=step(.75,c.z),glam=step(2.5,slot),fem=max(step(.5,slot)*(1.-step(1.5,slot)),glam),sc=smoothstep(-.10,.10,c.y-(c.z>1.?7.93:c.z>.84?mix(7.45,7.8,(c.z-.84)/.16):c.z>.6?7.12+smoothstep(.76,.84,c.z)*.33:c.z>.3?7.4:6.72))*step(.0,.78-ax);
  float dy=c.y-6.607,lp=1.-smoothstep(.78,1.04,length(vec2(ax/.262,dy/(dy>0.?.088-.022*smoothstep(.07,0.,ax):.108)))); lp*=face*step(1.15,c.z);
  albedo=mix(albedo,albedo*mix(vec3(.94,.75,.71),mix(vec3(.92,.56,.56),vec3(.86,.27,.31),glam),fem),lp*.85); gloss+=lp*mix(.25,.75,glam); rough=mix(rough,.28,lp*max(fem*.6,glam)); albedo*=1.-.55*face*step(1.15,c.z)*smoothstep(.016,.004,abs(dy+.006*cos(ax*9.)))*smoothstep(.27,.2,ax);
  float yb=7.462+.004*fem+mix(.026,.038,fem)*smoothstep(.12,.40,ax)-mix(.05,.045,fem)*smoothstep(.40,.56,ax),th=mix(.036,.029,fem)*(1.-.62*smoothstep(.28,.55,ax)),st=vnoise(vec2(ax*46.-c.y*30.,c.y*22.)); float br=smoothstep(th*1.35,th*.45,abs(c.y-yb))*smoothstep(.115,.17,ax)*smoothstep(.57,.47,ax)*face; albedo*=1.-br*mix(.5,.76,st);
  vec2 ec=vec2((ax-.315)/.142,(c.y-7.282)/.058); float e=length(ec); if(glam>.5) albedo=mix(albedo,albedo*vec3(.42,.30,.34),face*step(1.05,c.z)*smoothstep(3.4,1.2,length(vec2(ec.x,ec.y*.62-.45)))*smoothstep(-.2,.5,ec.y)*.55); albedo*=1.-face*step(1.05,c.z)*(smoothstep(1.32,1.02,e)*(ec.y>0.?mix(.45,.86,fem):mix(.22,.34,glam))+smoothstep(2.3,1.1,e)*.14);
  albedo*=1.-.6*face*smoothstep(1.1,.5,length(vec2((ax-.082)/.05,(c.y-6.842)/.03)))*step(1.35,c.z);
  float warm=smoothstep(.34,.08,length(vec2(ax-.44,(c.y-6.98)*1.1)))*.5+smoothstep(.16,.03,length(vec2(ax,c.y-6.95)))*.5; albedo*=mix(vec3(1.),vec3(1.06,.90,.88),warm*face*mix(.55,1.,fem));
  if(slot==2.){ float b=smoothstep(7.05,6.75,c.y)*smoothstep(6.05,6.3,c.y)*smoothstep(.55,.8,c.z)*(1.-lp)*(1.-smoothstep(.07,.03,ax)*smoothstep(6.68,6.74,c.y)); albedo=mix(albedo,albedo*vec3(.66,.68,.72),b*(.35+.35*vnoise(c.xy*60.))); }
  albedo*=1.-.45*sc; h+=.00012*fine*vnoise(c.xy*30.+c.z*22.); }
 else h+=.00012*fine*vnoise(c.xy*26.+c.z*20.);
 albedo*=.95+.1*vnoise(c.xy*5.+c.z*4.); gloss*=.8+.4*vnoise(c.xy*9.); }
else if(kind==2.){ float s1=vnoise(vec2(c.x*17.,c.y*.9+c.z*2.)),s2=vnoise(vec2(c.x*52.,c.y*1.6)),s=mix(.5,s1*.55+s2*.45,1.-smoothstep(5.,14.,eyeD)); if(eyeD<14.){ if(c.z<0.){ if(s>-c.z*3.4+.06) discard; } else if(c.z>.62&&s>1.12-(c.z-.62)*1.9) discard; } albedo*=.62+.72*s; gloss=.3; rough=.55; f0=.04; h=.0007*s*(1.-smoothstep(1.2,3.,eyeD)); { vec3 dx=dFdx(vPositionW),dy=dFdy(vPositionW),r1=cross(dy,normalW),r2=cross(normalW,dx); hairT=sign(dot(dx,r1))*(dFdx(c.y)*r1+dFdy(c.y)*r2); float hl=length(hairT); hairT=hl>1e-9?hairT/hl:vec3(0.); hairT+=normalW*(s-.5)*.35; } }
else if(kind==3.){ float r=length(c.xy),k=smoothstep(.50,.45,r); albedo=mix(vec3(.60,.585,.565)*(1.-.25*smoothstep(.5,.95,r)),baseColor.rgb*(.7+.9*vnoise(vec2(atan(c.y,c.x)*9.,r*4.)))*(1.25-.8*smoothstep(.34,.48,r)),k); albedo*=1.-.96*smoothstep(.22,.18,r); albedo*=.6+.4*smoothstep(.42,.05,c.y); albedo+=1.1*smoothstep(.10,.05,length(c.xy-vec2(.13,.15)))+.35*smoothstep(.07,.03,length(c.xy+vec2(.15,.14))); gloss=1.; rough=.06; f0=.035; }
else { float limb=exp(-pow((ax-3.1)*1.5,2.))*smoothstep(1.6,2.7,ax)+exp(-pow((c.y+3.7)*1.1,2.))+exp(-pow((c.y-1.2)*1.0,2.))*.8+exp(-pow((c.y+.3)*1.2,2.))*.7+exp(-pow((c.y+7.1)*1.6,2.))*.9; vec2 q=vec2(ax*1.1+c.z*.9,c.y*2.1+ax*.9); float fold=foldAt(c),hf=0.,am=(.35+limb)*near;
 gloss=.06; rough=.85; f0=.035;
 if(kind==0.){ hf=.0052*am; albedo*=.94+.08*fold+fine*.05*(vnoise(c.xy*90.+c.z*70.)-.5); }
 else if(kind==4.){ hf=.0062*am; albedo*=(.80+.34*exp(-pow((c.y+1.9)*.55,2.))*smoothstep(-.2,.9,c.z)+.08*fold)*(1.-.09*(1.-smoothstep(1.2,2.4,eyeD))*smoothstep(-.2,.9,sin((c.x+c.y*.7+c.z)*150.))); float sm=smoothstep(.035,.02,abs(c.y+7.28)); albedo=mix(albedo,vec3(.42,.28,.13),sm*.35*near); }
 else if(kind==5.){ hf=.0045*am+.00022*fine*vnoise(c.xy*24.+c.z*20.); gloss=.65; rough=.34; f0=.05; albedo*=.85+.2*fold; }
 else if(kind==6.){ hf=.0036*am; albedo*=.93+.09*fold+.05*fine*(vnoise(vec2(c.x*70.,(c.y+c.z)*12.))-.5); }
 else if(kind==7.){ hf=.0056*am; albedo*=(.9+.12*fold)*(.94+.12*fine*vnoise(vec2(c.x*34.+c.z*30.,c.y*58.))); }
 else if(kind==8.){ gloss=1.; rough=.2; f0=max(albedo.r,.05)>.2?.6:.06; if(f0>.5) pTint=albedo*1.25+.1; }
 else if(kind==9.){ gloss=.45; rough=.4; f0=.045; }
 else if(kind==10.){ hf=.005*am; float n=vnoise(c.xy*1.9+c.z*1.7),m=vnoise(c.xy*2.6+c.z*2.1+9.); albedo*=n>.58?.55:m>.60?1.45:.95; }
 else if(kind==12.){ float fl=vnoise(vec2(q.x*.9,q.y*.45)); hf=(.0042+.0016*fl)*(.45+limb)*near; gloss=.95; rough=.30; f0=.12; pTint=min(albedo*1.3+.16,vec3(1.)); albedo*=.80+.22*fold; }
 else if(kind==13.){ vec2 u=vec2(c.x-sign(c.x)*c.z*.95,c.y)/.062; u.x+=.5*mod(floor(u.y),2.); float w=length(fwidth(u)),k=1.-smoothstep(.45,1.5,w); vec2 id=floor(u),fr2=fract(u)-.5; float a=hash2(id),b=hash2(id+17.3); vec3 ref=normalize(cross(normalW,vec3(.13,.97,.2))),bi=cross(normalW,ref); vec2 far2=vec2(vnoise(c.xy*9.+c.z*7.),vnoise(c.xy*9.+c.z*7.+31.))-.5; vec2 tl=mix(far2*.5,vec2(a,b)-.5,k); hf=.004*am; normalW=normalize(normalW+(ref*tl.x+bi*tl.y)*.85); albedo*=mix(.9,mix(.40,1.1,smoothstep(.50,.42,length(fr2))),k); gloss=1.; rough=.16; f0=.5; pTint=min(albedo*2.2+.12,vec3(1.)); }
 else if(kind==14.){ hf=.0040*am; gloss=1.; rough=.13; f0=.075; }
 else if(kind==15.){ hf=.0050*am; float nv=max(dot(normalW,viewDirectionW),0.); albedo*=.50+.25*fold+1.35*pow(1.-nv,1.8); albedo*=.94+.10*vnoise(c.xy*7.+c.z*5.); }
 else if(kind==11.){ gloss=.9; rough=.3; f0=.3; albedo*=.92+.12*sin((c.x+c.y+c.z)*60.)*near; }  foldK=hf; }
baseColor.rgb=albedo;
if(h!=0.||foldK>0.){ vec3 dx=dFdx(vPositionW),dy=dFdy(vPositionW),r1=cross(dy,normalW),r2=cross(normalW,dx); float det=dot(dx,r1); float hx=dFdx(h),hy=dFdy(h); if(foldK>0.){ float f0_=foldAt(c); vec3 gc=vec3(foldAt(c+vec3(.05,0.,0.)),foldAt(c+vec3(0.,.05,0.)),foldAt(c+vec3(0.,0.,.05)))-f0_; gc*=foldK*20.; hx+=dot(gc,dFdx(c)); hy+=dot(gc,dFdy(c)); } vec3 g=sign(det)*(hx*r1+hy*r2); normalW=normalize(abs(det)*normalW-g*1.6); }
}
#endif
#ifdef TONED
bool gel=surf==29; if(gel) surf=2; /* glossy white or grey coat that is never recoloured */ float look=vTone.a>.5&&!gel?floor((vTone.a-.5)*.5):0.; vec3 coat=vTone.rgb;
if(surf==13&&look>8.5) baseColor.rgb=vTone.rgb;
if(surf==2&&look>.5&&look<8.5){ float x=abs(vLocal.x),on=0.,aa=fwidth(vLocal.x)+.002; float top=smoothstep(.25,.4,abs(normalW.y)+abs(vLocal.z)*.12);
 if(look<1.5) on=smoothstep(aa,0.,abs(x-.2)-.11)*top; else if(look<2.5) on=smoothstep(aa,0.,x-.3)*top; else if(look<3.5){ float h=vLocal.y-.52-.03*vLocal.z; on=smoothstep(.012,0.,abs(h)-.035)*(1.-top)+smoothstep(.012,0.,abs(h-.075)-.012)*(1.-top); } else if(look<4.5) on=smoothstep(.0,.02,vLocal.y-1.); else on=smoothstep(aa,0.,abs(vLocal.x-.34)-.16)*top+.9*smoothstep(aa,0.,abs(vLocal.x-.08)-.03)*top;
 vec3 ink=dot(vTone.rgb,vec3(.3,.59,.11))>.42?vec3(.035,.035,.04):vec3(.9,.9,.88); coat=mix(coat,ink,min(1.,on)); }
if(surf==2){ if(vTone.a>.5&&!gel) baseColor.rgb=coat*min(1.,max(baseColor.r,max(baseColor.g,baseColor.b))*1.0366); gloss=1.; f0=.085; rough=.07; float fc=max(dot(normalW,viewDirectionW),0.); { /* pigment under clear lacquer: deep at the edges, a soft lift where it faces you, and fine metal flakes that catch the sun */ float l=dot(baseColor.rgb,vec3(.3,.59,.11)); baseColor.rgb=max(mix(vec3(l),baseColor.rgb,1.18),0.); baseColor.rgb*=mix(.50,.98,pow(fc,.8)); vec3 hv=normalize(viewDirectionW+eSun.xyz); float fl=pow(max(dot(normalW,hv),0.),18.); if(eyeD<5.){ float sp=hash2(floor(vLocal.xy*900.)+floor(vLocal.z*900.)*7.13); baseColor.rgb*=1.+step(.93,sp)*fl*1.1*(1.-eyeD/5.); } baseColor.rgb*=1.+fl*.28*(1.-eSun.w); } }
else if(surf==0){ gloss=.25; rough=.5; } else if(surf==7){ gloss=1.; f0=.74; rough=.12; baseColor.rgb*=.75; } else if(surf==13){ gloss=1.; f0=.42; rough=.34; baseColor.rgb*=.85; } else if(surf==8){ gloss=.22; rough=.62; } else if(surf==9){ gloss=.8; f0=.12; rough=.15; } else if(surf==10||surf==12){ gloss=1.; f0=.06; rough=.12; } else if(surf==14&&vTone.a>.5) baseColor.rgb*=.35+.5*vTone.rgb;
if(vDent>.02&&surf!=15&&surf!=11){ vec3 q=vLocal*2.6; vec3 dnm=vec3(cos(q.y*3.+q.z*2.),cos(q.z*3.4+q.x*2.2),cos(q.x*3.1+q.y*2.6)); normalW=normalize(normalW+dnm*min(.55,vDent*.8)); float sc=smoothstep(.62,.9,vnoise(vec2(vLocal.y*26.+vLocal.x*3.,(vLocal.z+vLocal.x)*5.))+vDent*.35-.1); if(surf==2){ baseColor.rgb=mix(baseColor.rgb,vec3(.33,.34,.36),sc*min(1.,vDent*1.4)); gloss*=1.-.5*min(1.,vDent); rough=mix(rough,.5,min(1.,vDent)); } else if(surf==9){ baseColor.rgb*=1.-.6*min(1.,vDent*1.5); } }
float dirtK=vTone.a>.5?vTone.a-1.-2.*look:-vTone.a;
if(dirtK>.02&&surf!=15&&surf!=11&&surf!=14){ float low=1.-smoothstep(.15,1.25,vLocal.y),dk=clamp(dirtK*(low*1.5+.12)+(vnoise(vLocal.zy*7.)+vnoise(vLocal.xz*9.)-1.)*.5*dirtK,0.,.88); if(surf==1) dk*=.45; baseColor.rgb=mix(baseColor.rgb,vec3(.34,.27,.19),dk); gloss*=1.-dk; rough=mix(rough,.95,dk); f0*=1.-dk*.7; }
#endif
if(surf==1){ gloss=1.; f0=.16; rough=.12;
#ifdef K_FACADE
f0=-facG;
#endif
#ifdef TONED
if(baseColor.r<.4) baseColor.rgb=vec3(.05,.06,.07); f0=.075; rough=.08;
#endif
}
float wet=0.,clearA=1.,shadeA=baseColor.r;
#ifdef SCANNED
#ifdef K_FARLEAF
/* far crowns show their shaded side too */ baseColor.rgb*=mix(vec3(1.),vec3(.66,.72,.66),smoothstep(90.,360.,distance(eMisc.yz,vPositionW.xz)));
#endif
#ifdef K_GROUND
vec3 mott=vec3(1.);
if(eyeD>90.){ /* The same tints as close by, carried on to the horizon. Up there grass is mottled by scrub and dry patches. */ vec2 q=vPositionW.xz; float gr=baseColor.g-baseColor.r,green=smoothstep(.025,.075,gr),far=smoothstep(319.,320.,eyeD),fa=smoothstep(90.,320.,eyeD)*green,m=vnoise(q*.018)*.5+vnoise(q*.06)*.32+vnoise(q*.19)*.18; vec3 mot=mix(vec3(1.),mix(vec3(.68,.86,.78),vec3(.98,1.04,.98),smoothstep(.3,.7,m)),fa);
 if(far>0.){ float wood=smoothstep(.54,.46,baseColor.g),sandy=(1.-green)*smoothstep(.13,.21,baseColor.r-baseColor.b),dry=smoothstep(.45,.75,vnoise(q*.021)*.6+vnoise(q*.11)*.4)*green*(1.-wood); baseColor.rgb*=mix(vec3(1.),vec3(.90,.70,.66),green); baseColor.rgb*=mix(vec3(1.),vec3(1.22,1.07,1.02),dry*.6); baseColor.rgb=mix(baseColor.rgb,mix(vec3(dot(baseColor.rgb,vec3(.33))),vec3(.93,.87,.74),.75),sandy*.45); baseColor.rgb*=mot; } else mott=mot; }
#endif
if(surf!=1&&surf<21&&eyeD<320.){

#ifdef SAILS
 vec3 an=abs(vHomeN);
#else
 vec3 an=abs(normalW);
#endif
 float lay=1.,sc=.33,amt=.5,bump=.5; vec2 q=vPositionW.xz,q2=q; vec4 p2=vec4(0.); float w2=0.; vec3 T=vec3(1,0,0),B=vec3(0,0,1);
 #ifndef K_ROAD
 if(an.y<max(an.x,an.z)){ if(an.x>an.z){ q=vPositionW.zy; T=vec3(0,0,1); B=vec3(0,1,0); } else { q=vPositionW.xy; T=vec3(1,0,0); B=vec3(0,1,0); } }
 #endif
 #ifdef K_ROAD
 lay=${LAYER.asphalt}.; sc=.42; amt=.5; bump=.7;
 #endif
 #ifdef K_GROUND
 float gr=baseColor.g-baseColor.r, sd=baseColor.r-baseColor.b; q=vPositionW.xz; T=vec3(1,0,0); B=vec3(0,0,1);
 /* Splat mapping: how much grass, forest floor, sand, rock and plain ground there is here. The two strongest are drawn and meet where the taller grains win. */
float rag=(vnoise(q*.55)*.55+vnoise(q*2.3)*.45-.5); gr+=rag*.07; sd+=rag*.12; float green=smoothstep(.025,.075,gr),wood=smoothstep(.54,.46,baseColor.g+rag*.12),sandy=(1.-green)*smoothstep(.13,.21,sd),stony=(1.-green-sandy)*smoothstep(.992,.978,normalW.y)*(1.-smoothstep(.82,.90,min(baseColor.r,baseColor.b))); /* snow lies smooth over the rock */
float W5[5]=float[5](green*(1.-wood),green*wood,sandy,stony,max(0.,1.-green-sandy-stony)); int i1=0; for(int i=1;i<5;i++) if(W5[i]>W5[i1]) i1=i; int i2=i1==0?1:0; for(int i=0;i<5;i++) if(i!=i1&&W5[i]>W5[i2]) i2=i;
vec4 P5[5]=vec4[5](vec4(${LAYER.grass}.,.3,.75,.7),vec4(${LAYER.leaves}.,.3,.75,.7),vec4(${LAYER.sand}.,.55,.55,.35),vec4(${LAYER.rock}.,.11,1.,1.),vec4(1.,.33,.5,.5)); lay=P5[i1].x; sc=P5[i1].y; amt=P5[i1].z; bump=P5[i1].w; w2=W5[i2]/max(W5[i1]+W5[i2],.001); p2=P5[i2]; q2=q; { float dry=smoothstep(.45,.75,vnoise(q*.021)*.6+vnoise(q*.11)*.4)*green*(1.-wood); baseColor.rgb*=mix(vec3(1.),vec3(.90,.70,.66),green); baseColor.rgb*=mott; baseColor.rgb=mix(baseColor.rgb,baseColor.rgb*vec3(1.22,1.07,1.02),dry*.6); baseColor.rgb=mix(baseColor.rgb,mix(vec3(dot(baseColor.rgb,vec3(.33))),vec3(.93,.87,.74),.75),sandy*.45); }
if((i1==3||i2==3)&&an.y<max(an.x,an.z)*1.6){ vec2 qr; vec3 Tr=vec3(1,0,0); if(an.x>an.z){ qr=vPositionW.zy; Tr=vec3(0,0,1); } else qr=vPositionW.xy; if(i1==3){ q=qr; T=Tr; B=vec3(0,1,0); } else q2=qr; }
 #endif
 #ifdef K_FACADE
 if(surf==0) amt=.35;
 #endif
 #if defined(K_WORLD) || defined(K_FACADE)
 if(surf==0&&an.y>=.6){ if(baseColor.g-baseColor.r>.05){ lay=${LAYER.grass}.; sc=.3; amt=.75; bump=.7; baseColor.rgb*=vec3(.90,.70,.66); } else baseColor.rgb*=.9; }
 if(surf==3||(surf==0&&an.y<.6)){ lay=${LAYER.plaster}.; sc=.3; amt=.8; bump=.5; } else if(surf==4){ if(an.y<.6){ lay=${LAYER.brick}.; sc=.42; amt=.75; bump=1.; } } else if(surf==5){ lay=${LAYER.leaves}.; sc=.5; amt=.7; bump=.9; } else if(surf==6){ lay=${LAYER.rock}.; sc=.2; amt=1.; bump=1.; }
 #endif
 float near=1.-smoothstep(40.,150.,eyeD),mid=1.-smoothstep(140.,320.,eyeD);
 vec3 dt=mix(texture(scanA,vec3(q*sc*.21,lay)).rgb,texture(scanA,vec3(q*sc,lay)).rgb,.35+.5*near)*2.;
 #ifdef K_GROUND
 if(w2>.04&&mid>0.){ vec3 d2=mix(texture(scanA,vec3(q2*p2.y*.21,p2.x)).rgb,texture(scanA,vec3(q2*p2.y,p2.x)).rgb,.35+.5*near)*2.; float h1=dot(dt,vec3(.17))+1.-w2,h2=dot(d2,vec3(.17))+w2,top=max(h1,h2)-.22; h1=max(h1-top,0.); h2=max(h2-top,0.); w2=h2/(h1+h2); dt=mix(mix(vec3(1.),dt,amt),mix(vec3(1.),d2,p2.z),w2); amt=1.; } else w2=0.;
 #endif
 baseColor.rgb*=mix(vec3(1.),dt,amt*mid);
 if(near>.0){ vec3 rl=texture(scanB,vec3(q*sc,lay)).rgb; vec2 nm=(rl.xy-.5)*2.*bump*near;
 #ifdef K_GROUND
 if(w2>.04){ vec3 r2=texture(scanB,vec3(q2*p2.y,p2.x)).rgb; nm=mix(nm,(r2.xy-.5)*2.*p2.w*near,w2); rl.z=mix(rl.z,r2.z,w2); }
 #endif
 normalW=normalize(normalW+T*nm.x+B*nm.y); rough=mix(.85,rl.z,near); }
 #ifdef K_GROUND
 /* the deep sand of Qadira: ripples across the wind, close together underfoot and broader further off. They end on the slip faces, where the sand runs. */ float dune=sandy*smoothstep(.33,.45,sd)*smoothstep(.80,.88,normalize(vNormalW).y); if(dune>.01&&eyeD<420.){ vec2 W=vec2(.8,.6),c=vec2(-.6,.8),p=vPositionW.xz; float u=dot(p,W),v=dot(p,c),wv=vnoise(vec2(u*.11,v*.16))*5.+vnoise(vec2(u*.5,v*.33)+9.)*1.3; vec3 D=vec3(W.x,0.,W.y); float f1=(u+wv*.55)*14.,f2=(u+wv*1.7)*1.9,k1=(1.-smoothstep(.5,1.6,fwidth(f1)))*(.55+.45*vnoise(p*.13)),k2=1.-smoothstep(.5,1.7,fwidth(f2)); float s1=sin(f1+.45*sin(f1)),s2=sin(f2+.5*sin(f2)); normalW=normalize(normalW-D*dune*(cos(f1)*.26*k1+cos(f2)*.11*k2)); baseColor.rgb*=1.+dune*(s1*.085*k1+s2*.045*k2); }
 #endif
}
#endif
#ifdef K_ROAD
/* rounded setts laid in arcs along Auberon Avenue */ if(abs(vPositionW.z-40.)<6.2&&vPositionW.x>-293.&&vPositionW.x<-67.&&abs(vPositionW.x+180.)>8.){ vec2 p=vPositionW.xz; baseColor.rgb=vec3(.50,.475,.45); float A=3.2,u=fract(p.x/A)-.5; vec2 q=vec2(p.x,p.y+(.25-u*u)*1.5)/vec2(.2,.17); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; float w=length(fwidth(q)),k=1.-smoothstep(.35,1.1,w),h=hash2(floor(q)),e=smoothstep(.5,.34,max(abs(f.x),abs(f.y))); baseColor.rgb*=mix(.86,(.42+.58*e)*(.72+.42*h),k)*(.82+.3*vnoise(p*.4)); baseColor.rgb*=mix(vec3(1.),vec3(1.06,1.,.92),h); normalW=normalize(normalW+vec3(f.x,0.,f.y)*(.9*k)*step(max(abs(f.x),abs(f.y)),.46)); rough=.42; gloss=.28; }
#endif
#ifdef K_FACADE
if(facG>0.){ gloss=max(gloss,facG*1.3); f0=.12; rough=.2; }
#endif
float fresh=0.,damp_=eRoom.z>0.?0.:max(eSunC.w,soaked()*.8);
#ifdef K_GROUND
/* the grass follows the year: fresh in spring, a little dry in high summer, ochre in autumn, dull in winter */ { float gr=smoothstep(.02,.10,baseColor.g-baseColor.r)*step(1.,vPositionW.y); if(gr>0.){ vec4 sw=max(vec4(0.),1.-abs(mod(eSnow.z-vec4(0.,1.,2.,3.)+2.,4.)-2.)); float pa=vnoise(vPositionW.xz*.035),lu=dot(baseColor.rgb,vec3(.3,.59,.11)); baseColor.rgb=mix(baseColor.rgb,lu*vec3(1.22,1.08,.52),gr*(sw.y*.34*smoothstep(.35,.75,pa)+sw.z*(.30+.35*pa)+sw.w*(.42+.25*pa))); } }
/* crags: dark rock ribs with pale bands, which hold snow only where it can lie */ float crag=0.,hold=smoothstep(.50,.80,normalize(vNormalW).y); { vec3 P=vPositionW,N0=normalize(vNormalW); float mt=max(alpineAt(P.xz),step(56.,P.y)*.0)*smoothstep(24.,52.,P.y); if(mt>.01){ vec2 q=vec2(P.x*.052+P.z*.023,P.z*.052-P.x*.019+P.y*.034); q+=(vec2(vnoise(q*.7+4.),vnoise(q*.7+21.))-.5)*1.1; float r0=0.,rx=0.,rz=0.,a=.5; vec2 k=q; for(int i=0;i<4;i++){ r0+=a*(1.-abs(vnoise(k)*2.-1.)); rx+=a*(1.-abs(vnoise(k+vec2(.10,0.))*2.-1.)); rz+=a*(1.-abs(vnoise(k+vec2(0.,.10))*2.-1.)); a*=.5; k=mat2(1.6,1.2,-1.2,1.6)*k+7.3; } float st=1.-N0.y; float far_=smoothstep(60.,420.,eyeD); crag=mt*smoothstep(.20,.42,st+(r0-.5)*.22); /* snow lies along the ledges of the beds */ float u_=(P.x*.7+P.z*.7)+(P.x-P.z)*.31,shelf=smoothstep(.50,.72,vnoise(vec2(u_*.05,P.y*.30+vnoise(P.xz*.07)*2.))*.62+vnoise(vec2(u_*.16+7.,P.y*.85))*.38)*(1.-smoothstep(.72,.95,st)); float band=.5+.5*sin(P.y*.55+vnoise(P.xz*.03)*9.+r0*3.); baseColor.rgb=mix(baseColor.rgb,mix(vec3(.27,.265,.285),vec3(.58,.545,.505),r0*.8+band*.2)*rockFace(P,N0,eyeD),crag*.92); normalW=normalize(normalW-vec3(rx-r0,0.,rz-r0)*(1.3+3.4*st)*mt*(1.-.55*far_)); hold=mix(hold,smoothstep(.47,.70,N0.y+(r0-.5)*.46),mt); hold=max(hold,shelf*mt*.9); } }
fresh=max(highSnow(vPositionW)*step(.4,vPositionW.y),max(eSunC.w*smoothstep(44.,62.,vPositionW.y+vnoise(vPositionW.xz*.09)*9.),smoothstep(0.,.55,eSnow.x*1.35-vnoise(vPositionW.xz*.11)*.35-vnoise(vPositionW.xz*.9)*.2-(1.-eSnow.x)*.35*dot(normalize(vNormalW).xz,vec2(0.,1.)))*step(.4,vPositionW.y)))*hold*warmAt(vPositionW.xz); if(fresh>.01){ float drift=vnoise(vPositionW.xz*vec2(.9,.35))*.5+vnoise(vPositionW.xz*vec2(2.6,1.1)+5.)*.3+vnoise(vPositionW.xz*9.)*.2*(1.-smoothstep(20.,70.,eyeD)); baseColor.rgb=mix(baseColor.rgb,vec3(.93,.955,1.)*(.90+.12*drift),fresh*.95); rough=mix(rough,.55,fresh); normalW=normalize(mix(normalW,vNormalW,fresh*.7)); }
#endif
#if !defined(K_GROUND) && !defined(K_SKIN) && !defined(K_DECOR) && !defined(CLEAR)
float hi_=eRoom.z<=0.&&vPositionW.y>.4?highSnow(vPositionW)*alpineAt(vPositionW.xz):0.,cov_=max(eSnow.x*warmAt(vPositionW.xz),hi_); if(cov_>.01&&eRoom.z<=0.&&vPositionW.y>.4){ float up=normalize(vNormalW).y;
#ifdef K_LEAF
{ float c0=floor(vLf.x*4.)+floor(vLf.y*8.)*4.; if(cov_>.3+.4*vnoise(vPositionW.xz*.9)&&((c0>3.5&&c0<9.5)||c0==12.||c0==13.||c0==18.||c0==19.||c0==26.||c0==28.)) discard; /* flowers and low plants are buried */ }
#endif
#ifdef K_GRASS
if(cov_>.35+.5*vnoise(vPositionW.xz*1.1)) discard; /* blades disappear under it */
#endif
#ifdef K_LEAF
up=.35+.65*vnoise(vPositionW.xz*1.3+vPositionW.y);
#endif
 float lay=smoothstep(0.,.6,cov_*1.3-vnoise(vPositionW.xz*.7)*.4)*smoothstep(.45,.85,up);
#ifdef K_ROAD
lay*=.25+.6*vnoise(vPositionW.xz*vec2(.5,.5));
#endif
#ifdef TONED
/* cars: a ragged white layer on the roof and bonnet, which goes along with them */ { float sn=vnoise(vLocal.xz*2.3)*.6+vnoise(vLocal.xz*7.)*.25; lay=smoothstep(.05,.42,cov_*1.02-sn*.75-.12)*smoothstep(.80,.95,up)*.92; }
#endif
#ifdef K_WORLD
 if(surf==29&&alpineAt(vPositionW.xz)>.3){ /* the lake freezes: blue-white ice, cracks, and snow blown across it */ float ic=smoothstep(-6.5,-9.5,eSnow.w-72.); vec2 q=vPositionW.xz; float cr=1.-smoothstep(.0,.045,abs(vnoise(q*.22+vnoise(q*.6)*.9)-.5)),c2=1.-smoothstep(.0,.03,abs(vnoise(q*.8+9.+vnoise(q*1.7))-.5)),sn=smoothstep(.52,.78,vnoise(q*vec2(.10,.17)+3.)+vnoise(q*.9)*.2); baseColor.rgb=mix(baseColor.rgb,mix(vec3(.50,.68,.78)*(.86+.2*vnoise(q*.4))+vec3(.22)*cr+vec3(.10)*c2*(1.-smoothstep(10.,45.,eyeD)),vec3(.90,.94,.99),sn*.8),ic); normalW=normalize(mix(normalW,vec3(0.,1.,0.),ic*.9)); gloss=mix(gloss,.55*(1.-sn),ic); rough=mix(rough,.22+.4*sn,ic); iced_=ic; }
#endif
 if(surf==29||surf==28||surf==1) lay*=0.; fresh=lay; baseColor.rgb=mix(baseColor.rgb,vec3(.92,.94,.98),lay*.88); rough=mix(rough,.7,lay); gloss*=1.-lay*.8; }
#endif
#if defined(K_ROAD) || defined(K_GROUND) || defined(K_WORLD)
if(fresh<.5&&damp_>.02&&normalW.y>.6&&surf!=5){ float lush=smoothstep(.02,.07,baseColor.g-baseColor.r),pud=smoothstep(.5,.72,vnoise(vPositionW.xz*.17)+vnoise(vPositionW.xz*.61)*.25)*(1.-lush);
 #ifdef K_GROUND
 pud*=.25;
 #endif
 /* after the rain the high spots dry first and the hollows last */ wet=max(eSunC.w,clamp(damp_*1.7-(1.-pud)*.55,0.,1.)*step(.02,damp_)); baseColor.rgb*=1.-wet*.32; gloss=max(gloss,wet*mix(.35,.95,pud)*(1.-lush*.88)); rough=mix(rough,mix(.45,.08,pud),wet); normalW=normalize(mix(normalW,vec3(0,1,0),pud*wet)); if(eyeD<24.&&surf<21){ /* rings where drops land */ vec2 q=vPositionW.xz*2.6,id=floor(q); float h=hash2(id),tm=fract(eMisc.x*1.25+h); vec2 o=fract(q)-.5-(vec2(hash2(id+3.),hash2(id+9.))-.5)*.4; float l=length(o); normalW=normalize(normalW+vec3(o.x,0.,o.y)/(l+.001)*smoothstep(.07,0.,abs(l-tm*.32))*(1.-tm)*.5*eSunC.w*(.10+.90*pud)*(1.-smoothstep(12.,24.,eyeD))); } f0=max(f0,.05); }
#endif`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
/* The engine cuts light off at 1. Give back what it cut, and expose for the sun as a camera would, so shade is truly darker than sunshine. */
if(eRoom.z<=0.&&eKey.w<=0.){ color.rgb+=max(diffuseBase*diffuseColor-1.,0.)*baseColor.rgb; color.rgb*=mix(1.,.78,clamp(dot(eSunC.rgb,vec3(.3,.59,.11))/1.15,0.,1.)*(1.-eSun.w)*(.35+.65*clamp(aggShadow*2.-1.,0.,1.))); }
#ifdef K_DECOR
/* Light from the four nearest ceiling lamps, so shape and polish show. */
if(eRoom.z>0.){ vec2 rel=vPositionW.xz-eRoom.xy,g=rel/3.2-.5,n=floor(g); float hy=vPositionW.y-60.-eLift.w,H=eMood.w; vec2 d=max(eRoom.zw-abs(rel),0.); vec3 V=viewDirectionW; float li=0.;
 for(int i=0;i<4;i++){ vec2 k=n+vec2(float(i&1),float(i>>1)),l=(k+.5)*3.2; if(abs(l.x)>eRoom.z||abs(l.y)>eRoom.w) continue; vec2 w=1.-abs(g-k); vec3 L=normalize(vec3(l-rel,max(H-hy,.25)).xzy); float a=w.x*w.y; li+=a*max(dot(normalW,L),0.)*L.y; vec3 hh=normalize(V+L); float e=mix(420.,5.,sqrt(rough)); lampS+=eMood.rgb*a*pow(max(dot(normalW,hh),0.),e)*step(0.,dot(normalW,L))*mix(1.6,.12,sqrt(rough)); }
 float ao=vDeco.z*(.74+.26*smoothstep(0.,1.6,min(d.x,d.y)))*(.8+.2*smoothstep(0.,1.1,hy+step(.6,normalW.y))); color.rgb=(color.rgb*(.72-.16*max(normalW.y,0.))+baseColor.rgb*eMood.rgb*(li*mix(1.05,.34,max(normalW.y,0.))+.30*(1.-max(normalW.y,0.))+.55*max(-normalW.y,0.)))*1.12*ao*(1.-metal*.8); lampS*=ao*mix(vec3(1.),baseColor.rgb*1.6,metal); }
#endif
#ifdef K_WORLD
#ifndef TONED
if(eRoom.z>0.){ vec2 rel=vPositionW.xz-eRoom.xy,d=max(eRoom.zw-abs(rel),0.),c=(fract(rel/3.2)-.5)*3.2; float hy=vPositionW.y-60.-eLift.w,H=eMood.w,ao,li; bool club=eGain.w>.5;
 if(abs(normalW.y)>.6){ ao=.6+.4*smoothstep(0.,1.7,min(d.x,d.y)); li=normalW.y>0.?exp(-dot(c,c)*.75)*.75:0.; if(normalW.y<0.&&hy>H-.6){ float q=length(c); color.rgb*=mix(vec3(1.,.96,.9),eMood.rgb,.6); if(!club) roomE+=eMood.rgb*(smoothstep(.17,.14,q)*1.5+exp(-q*3.)*.16); } }
 else { float al=abs(normalW.x)>.6?rel.y:rel.x,cc=(fract(al/3.2)-.5)*3.2; ao=(.72+.28*smoothstep(0.,1.5,max(d.x,d.y)))*(.7+.3*smoothstep(0.,1.1,hy)); li=min(d.x,d.y)<.6?exp(-cc*cc*mix(3.5,.9,clamp((H-hy)/H,0.,1.)))*smoothstep(0.,H*.9,hy)*.6:.12; }
 if(club){ li*=.15; if(normalW.y>.6) for(int i=0;i<5;i++){ float fi=float(i); vec2 s=vec2(sin(eMisc.x*.7+fi*1.9)*7.,cos(eMisc.x*.53+fi*2.3)*6.)-rel; vec3 hue=.5+.5*cos(fi*2.1+eMisc.x*.4+vec3(0.,2.1,4.2)); color.rgb+=(baseColor.rgb+.06)*hue*exp(-dot(s,s)*.55)*1.6; } }
 color.rgb*=ao; color.rgb+=baseColor.rgb*eMood.rgb*li; }
#endif
#endif
#ifdef K_LEAF
{ float th=pow(max(dot(-viewDirectionW,eSun.xyz),0.),3.); color.rgb+=baseColor.rgb*vec3(1.05,1.1,.55)*eSunC.rgb*(.16+.60*th)*clamp(aggShadow*2.-1.,0.,1.)+baseColor.rgb*(eTop.rgb*.12+eHor.rgb*.16)*(1.-eSun.w); }
#endif
{ vec3 V=viewDirectionW,H=normalize(V+eSun.xyz); float sunV=clamp(aggShadow*2.-1.,0.,1.),floor0=0.,cs=eCloud.z*smoothstep(.5,.68,texture2D(cloudT,(vPositionW.xz+eSun.xz/max(eSun.y,.2)*160.)*eCloud.w+eCloud.xy).r); color.rgb-=baseColor.rgb*eSunC.rgb*max(dot(normalW,eSun.xyz),0.)*cs*sunV*.8; color.rgb=max(color.rgb,0.); sunV*=1.-cs*1.6; /* shadow of a passing cloud */
#if defined(K_ROAD) || defined(K_FACADE) || (defined(K_WORLD) && !defined(TONED))
/* sunlight thrown back by the glass towers lands as bright, wavering window shapes in the shade below */ if(eSnow.y>.5&&eRoom.z<=0.&&eSun.w<.6&&vPositionW.y>4.&&abs(vPositionW.x)<200.&&abs(vPositionW.z-160.)<150.){ vec2 sd=normalize(eSun.xz+1e-4),q=vec2(dot(vPositionW.xz,vec2(-sd.y,sd.x)),dot(vPositionW.xz,sd)*.55+vPositionW.y*1.1); float zone=smoothstep(.70,.86,vnoise(q*vec2(.06,.05)+7.)); if(zone>0.){ q+=(vec2(vnoise(q*.8),vnoise(q*.8+19.))-.5)*.9; vec2 f=abs(fract(q/vec2(1.9,2.7))-.5); float pane=smoothstep(.45,.30,max(f.x,f.y))*(.45+.75*vnoise(q*1.9)); color.rgb+=baseColor.rgb*eSunC.rgb*vec3(1.,.97,.88)*pane*zone*(1.-sunV)*(1.-cs)*(1.-eSunC.w)*(1.-eSun.w)*.34; } }
#endif
 float ex=mix(160.,6.,rough*rough);
#ifdef K_PERSON
{ float nv=max(dot(normalW,V),0.),rm=pow(1.-nv,3.); vec3 lit=eSunC.rgb*sunV*(1.-eSun.w*.6);
 if(eRoom.z>0.){ color.rgb*=.78+.40*(normalW.y*.5+.5); lit=eMood.rgb*.55; }
 if(eKey.w>0.){ /* over two: the light of a fire */ bool fl=eKey.w>1.5; float kw=fl?eKey.w-2.:eKey.w; float kd=max(dot(normalW,eKey.xyz)*.82+.18,0.); vec3 bk=normalize(vec3(-eKey.x,.35,-eKey.z)); color.rgb=color.rgb*.50+baseColor.rgb*((fl?vec3(1.75,.86,.34):vec3(1.02,.99,.95))*kd*.56+vec3(.93,.97,1.)*(.10+.16*nv)+vec3(.55,.70,1.)*rm*max(dot(normalW,bk)+.35,0.)*.9)*kw; vec3 hk=normalize(V+eKey.xyz); color.rgb+=pTint*pow(max(dot(normalW,hk),0.),mix(120.,8.,rough))*(1.-rough)*gloss*.55*kw; lit=vec3(1.); }
 else { color.rgb+=baseColor.rgb*eHor.rgb*rm*.28;
#ifdef K_PICS
if(pic==2.||pic==7.) color.rgb+=(baseColor.rgb*.7+.05)*(eHor.rgb*.35+lit*.30)*pow(1.-nv,2.2)*(1.-smoothstep(6.,20.,eyeD));
#endif
 }
 if(dot(hairT,hairT)>.01){ vec3 T3=normalize(hairT),L3=eKey.w>0.?eKey.xyz:eRoom.z>0.?normalize(vec3(.2,1.,.1)+V*.3):eSun.xyz,hh=normalize(V+L3); float a1=dot(normalize(T3+normalW*.10),hh),a2=dot(normalize(T3-normalW*.22),hh); color.rgb+=lit*((vec3(.022)+baseColor.rgb*.24)*pow(sqrt(max(1.-a1*a1,0.)),110.)+baseColor.rgb*.42*pow(sqrt(max(1.-a2*a2,0.)),26.))*smoothstep(-.1,.4,dot(normalW,L3)); }
}
color.rgb+=vec3(1.,.98,.95)*catchL*(eRoom.z>0.?.8:1.1*(1.-eSun.w*.5));
{ float tk=floor(vTag*255.+.5); tk=tk>127.5?(mod(tk,16.)<.5?1.:0.):mod(tk,16.); if(tk==1.){ float nl=dot(normalW,eSun.xyz); color.rgb+=baseColor.rgb*vec3(.34,.15,.10)*eSunC.rgb*exp(-pow((nl-.02)*3.4,2.))*(1.-eSun.w)*.34; /* light from the sky and the street softens the shaded side of a face */ color.rgb+=baseColor.rgb*(eHor.rgb*.16+vec3(.03,.026,.024))*(.35+.65*max(dot(normalW,V),0.))*(1.-smoothstep(4.,14.,eyeD))*(1.-eSun.w*.5); } }
#endif
color.rgb+=baseColor.rgb*eSunC.rgb*vec3(.55,.50,.42)*(.5-.5*normalW.y)*max(eSun.y,0.)*(1.-eSun.w)*(1.-eSunC.w*.6)*.24; /* sunlight bounced up off the ground */
#if !defined(K_SKIN) || defined(K_SCALY) || defined(K_PERSON)
 color.rgb+=eSunC.rgb*pow(max(dot(normalW,H),0.),ex)*(1.-rough)*sunV*step(0.,dot(normalW,eSun.xyz))*mix(.35,1.1,gloss);

#ifdef TONED
 if(surf==2||surf==1||surf==7) color.rgb+=eSunC.rgb*pow(max(dot(normalW,H),0.),1400.)*3.*sunV*(1.-eSun.w); /* sun glint on the clear coat */
#endif
 if(gloss>.01){ float fr=f0+(1.-f0)*pow(1.-max(dot(normalW,V),0.),5.); vec3 R=reflect(-V,normalW); vec3 sk=skyAt(R);
#ifdef K_FACADE
if(surf==1||facG>0.) { sk=around(R,vPositionW,.06); sk=street(sk,R,vPositionW,.12,110.); }
#endif
#ifdef TONED
sk=around(R,vPositionW,rough*rough); if(eRoom.z<=0.) sk=street(sk,R,vPositionW,rough*rough*1.6,60.); if(surf==7||surf==13) sk*=baseColor.rgb*1.45;
if(surf==2){ /* the lacquer mirrors the bright sky band and the ground line crisply */ fr=min(1.,fr*1.5+.02); color.rgb*=.94; }
#endif
#ifdef K_PERSON
if(eRoom.z>0.) sk=roomSoft(R,vPositionW,rough); else
#endif
#ifdef K_DECOR
if(eRoom.z>0.) sk=mix(roomSky(R,vPositionW),roomSoft(R,vPositionW,rough),smoothstep(.08,.3,rough))*mix(vec3(1.),baseColor.rgb*3.0,metal)*vDeco.z; else
#endif
if(eRoom.z>0.) sk=roomSky(R,vPositionW)*(surf==7||surf==13?baseColor.rgb*1.45:vec3(1.));
sk*=.75+.25*aggShadow;
#ifdef MIRRORS
if(eMir.x>0.&&normalW.y>.8&&abs(vPositionW.y-eMir.y)<.35){ vec4 mr=texture2D(mirT,gl_FragCoord.xy*eMir.zw+normalW.xz*vec2(.12,.2)); float k=mr.a*eMir.x*(1.-smoothstep(.2,.35,abs(vPositionW.y-eMir.y)))*(1.-smoothstep(.25,.6,rough)); sk=mix(sk,mr.rgb,k); fr=mix(fr,max(fr,.16),k*step(.5,eRoom.z)); }
#endif
#ifdef K_PERSON
sk*=pTint;
#endif
#ifdef CLEAR
floor0=baseColor.r>.4?.05:.5; if(vDent>.12){ vec2 g=vLocal.xy*9.+vLocal.z*6.; float w1=abs(vnoise(g)-.5),w2=abs(vnoise(g*2.3+4.)-.5); float ck=(1.-smoothstep(.0,.035,min(w1,w2)))*min(1.,vDent*2.); color.rgb=mix(color.rgb,vec3(.75,.8,.82),ck); floor0=max(floor0,ck*.8); } clearA=fr+(1.-fr)*floor0; color.rgb=(sk*fr+color.rgb*(1.-fr)*floor0)/max(clearA,.001); fr=0.;
#endif
if(surf==29){ sk=skyAt(R)+sunHaze(R);
#if defined(K_WORLD) && !defined(TONED)
{ vec4 hp=heaps(R,normalW.xz*2.); sk=mix(sk,hp.rgb,hp.a*.92); }
#endif
 vec2 o=vec2(520.,-776.)-vPositionW.xz; float L=length(R.xz)+.001,t=dot(o,R.xz)/L; if(t>0.&&R.y>.0){ float b=length(o-R.xz/L*t),y=vPositionW.y+R.y/L*t,j=vnoise(vec2(b*.05,y*.05)+3.)*34.-17.,top=246.*pow(max(0.,1.-b/259.),1.9)+j; /* the far range and the wood on the shore */ { float az=atan(R.z,R.x),rg=smoothstep(.1,-.5,R.z/L)*(.10+.13*vnoise(vec2(az*7.,3.))+.05*vnoise(vec2(az*23.,9.))),up=R.y/L; sk=mix(sk,mix(eHor.rgb*.85,mix(vec3(.40,.46,.54),vec3(.93,.95,1.),smoothstep(.08,.16,up+.05*vnoise(vec2(az*40.,up*60.))))*(eSunC.rgb*.5+eHor.rgb*.4),.8),smoothstep(.004,-.004,up-rg)); float tr=.035+.05*vnoise(vec2(az*11.,1.))+.05*vnoise(vec2(az*95.,5.))+.02*vnoise(vec2(az*210.,2.)); sk=mix(sk,vec3(.10,.17,.09)*(eSunC.rgb*.5+eHor.rgb*.5),smoothstep(.006,-.006,up-tr)*.85); } float k=smoothstep(-3.,3.,top-y); vec3 mt=mix(vec3(.30,.33,.30),mix(vec3(.42,.41,.42),vec3(.93,.95,1.),smoothstep(66.,96.,y+j)),smoothstep(30.,52.,y+j)); mt*=eSunC.rgb*.75+eHor.rgb*.5; sk=mix(sk,mix(mt,eHor.rgb,.15),k); } fr=max(fr,mix(.32,.92,pow(1.-max(viewDirectionW.y,0.),3.)))*(1.-.35*eSun.w); 
#ifdef MIRRORS
if(eMir.x>0.&&abs(vPositionW.y-eMir.y)<.2){ vec4 mr=texture2D(mirT,gl_FragCoord.xy*eMir.zw+normalW.xz*vec2(.5,.9)); sk=mix(sk,mr.rgb,mr.a*eMir.x); }
#endif
 }
if(surf==1) sk*=.8+.35*vnoise(R.xz*3.+vPositionW.xz*.05); color.rgb=mix(color.rgb,sk,clamp(fr*gloss,0.,1.)); }
#ifdef K_DECOR
color.rgb+=lampS;
#endif
#ifdef K_FACADE
color.rgb+=facE;
#endif
#else
 float rim=pow(1.-max(dot(normalW,V),0.),3.); color.rgb+=eHor.rgb*rim*.18;
#endif
}`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
/* Under the sea: rippling light on the floor, and colours that sink into blue with depth. */
if(eFlood.z>0.&&eSun.w>.05&&eRoom.z<=0.){ vec2 q=abs(vPositionW.xz-eFlood.xy)/eFlood.zw; color.rgb+=baseColor.rgb*vec3(1.,.98,.9)*eSun.w*.72*smoothstep(1.25,.8,length(q))*(.6+.4*max(normalW.y,0.)); }
if(vPositionW.y<-.15&&eRoom.z<=0.){ float wd=-vPositionW.y,k1=texture2D(cloudT,vPositionW.xz*.085+eMisc.x*vec2(.010,.006)).b,k2=texture2D(cloudT,vPositionW.xz*.11-eMisc.x*vec2(.007,.011)).b; color.rgb*=mix(vec3(1.),vec3(.62,.92,1.)*(.35+.65*eSea.g),eSea.w); color.rgb+=baseColor.rgb*eSea.rgb*pow(min(k1,k2)*1.25,3.)*.95*max(normalW.y,0.)*exp(-wd*.05)*smoothstep(.1,1.2,wd);
 if(vEyePosition.y>0.) color.rgb=mix(color.rgb,vec3(.012,.135,.255)*clamp(dot(eHor.rgb,vec3(.36)),.05,1.),1.-exp(-wd*.13)); }
#ifdef FOG
#ifdef K_GROUND
/* high ground stays visible through the haze, so far peaks keep their shape */
{ /* the same air as in front of the far range: thick at the foot, thin at the summit */ float off=1.-CalcFogFactor(),far_=smoothstep(300.,2400.,eyeD),low_=smoothstep(.45,.12,eSun.y)*(1.-eSun.w),li=max(dot(normalW,eSun.xyz),0.),high=smoothstep(26.,92.,vPositionW.y)*(1.-.85*eSunC.w)*(1.-smoothstep(.006,.02,eMist.x-.004*low_)); vec3 cl_=baseColor.rgb*(eSunC.rgb*li*1.08+mix(eTop.rgb,eHor.rgb,.4)*(.20+.30*(1.-eSun.w))); cl_+=mix(vec3(.50,.17,.18),vec3(.74,.38,.18),li)*low_*smoothstep(70.,190.,vPositionW.y)*(.12+.5*li); cl_=mix(cl_,mix(eHor.rgb,eTop.rgb,.42)+sunHaze(-viewDirectionW),.14+.30*far_); color.rgb=mix(color.rgb,cl_,off*high); color.rgb+=sunHaze(-viewDirectionW)*off*(1.-high); }
#else
color.rgb+=sunHaze(-viewDirectionW)*(1.-CalcFogFactor());
#endif
#endif
#ifdef TONED
if(surf==9) color.rgb+=baseColor.rgb*eSun.w*.9; else if(surf==10) color.rgb+=vec3(.55,.02,.02)*(.12+eSun.w*.7); else if(surf==12) color.rgb+=vec3(.3,.12,.0)*eSun.w*.4;
#endif
color.rgb+=roomE;
#ifdef K_DECOR
{ float kd=floor(vDeco.w*255.+.5); if(kd>2.5) color.rgb=farThing(baseColor.rgb,normalW,kd); }
#endif
/* morning mist that lies in the low ground */
if(eMist.x>.01&&eRoom.z<=0.&&vPositionW.y>-.1){ vec3 e=vEyePosition.xyz; float D=length(vPositionW-e),lo=clamp((eMist.y-vPositionW.y)/eMist.y,0.,1.),up=clamp((eMist.y-e.y)/eMist.y,0.,1.),m=1.-exp(-max(D-14.,0.)*eMist.x*(lo*.75+up*.25)*(lo+.0001)); color.rgb=mix(color.rgb,eHor.rgb*1.02+sunHaze(-viewDirectionW)*1.4,m*.88); }
color.rgb=grade(color.rgb);
#ifdef DEEP
if(eMist.w>0.) color.a=eyeD*eMist.w;
#endif
#ifdef CLEAR
color.a=clamp(clearA,0.,1.); if(surf==15) color=vec4(0.,0.,0.,shadeA);
#endif`,
    };
  }
}

import { DynamicTexture, Mesh, Texture, VertexBuffer, type Scene, type StandardMaterial } from './babylon';
import type { RGB } from './geo';
import type { V3 } from '../core/math';

/** What a stretch of wall looks like. The shader draws the windows, frames and the rooms behind them. */
export const FACE = { masonry: 0, curtain: 1, ribbon: 2, shop: 3, blank: 4, works: 5, home: 6, shutter: 7, lobby: 8, board: 9 } as const;
export interface Face { style: number; /** Windows across and floors up. */ bays: number; floors: number; seed: number; brick?: boolean }
/** Walls only: four corners each, so a whole block costs a few hundred triangles at any distance. */
export class FacadeGeo {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private a: number[] = []; private b: number[] = []; private idx: number[] = []; get n() { return this.pos.length / 3; }
  /** A wall from p to q along the ground, seen with p on the left, from height y0 to y1. */
  wall(p: { x: number; z: number }, q: { x: number; z: number }, y0: number, y1: number, col: RGB, f: Face) {
    const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, i = this.n, bw = L / f.bays, fh = (y1 - y0) / f.floors, V: V3[] = [{ x: p.x, y: y0, z: p.z }, { x: q.x, y: y0, z: q.z }, { x: q.x, y: y1, z: q.z }, { x: p.x, y: y1, z: p.z }];
    V.forEach((v, k) => { this.pos.push(v.x, v.y, v.z); this.nor.push(nx, 0, nz); this.col.push(col[0] / 255, col[1] / 255, col[2] / 255, 1); this.a.push(k === 1 || k === 2 ? f.bays : 0, k > 1 ? f.floors : 0, bw, fh); this.b.push(f.seed % 997, f.style + (f.brick ? 0.5 : 0.1), f.bays, f.floors); }); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  mesh(name: string, scene: Scene, mat: StandardMaterial) {
    const m = new Mesh(name, scene), e = scene.getEngine(), put = (d: number[], kind: string, size: number) => m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(d), kind, false, false, size, false, 0, size), false, this.n);
    put(this.pos, VertexBuffer.PositionKind, 3); put(this.nor, VertexBuffer.NormalKind, 3); put(this.col, VertexBuffer.ColorKind, 4); put(this.a, 'fa', 4); put(this.b, 'fb', 4); m.setIndices(this.idx, this.n); m.material = mat; m.hasVertexAlpha = false; m.isPickable = false; m.refreshBoundingInfo(); return m;
  }
}
/** Shop names. All invented. */
const NAMES: [string, string, string][] = [['MOONBEAN COFFEE', '#2e4a3b', '#f3e6cf'], ['Nico’s Pizza', '#a32a24', '#fff3dc'], ['HARBOUR BOOKS', '#20344f', '#e9d9a8'], ['TIDE & THREAD', '#efe9dd', '#2b2b2b'], ['Lucky 9 Market', '#f2b632', '#7a1f1a'], ['PIXEL REPAIR', '#17181c', '#5fe0d0'], ['Sol Bakery', '#d9793a', '#fff7e8'], ['THE CORNER GYM', '#26282e', '#f0c23c'], ['Fern & Fig Florist', '#e8efe2', '#3c6a3f'], ['ISLAND BANK', '#1d3e63', '#ffffff'], ['Noodle Alley', '#1b1b1d', '#f25a3c'], ['BLUE DOOR HOTEL', '#23588a', '#f7f2e4'], ['Old Pier Records', '#5a2d52', '#f4d9a0'], ['CITY PHARMACY', '#f4f6f6', '#1c8a5b'], ['Kite & Co. Toys', '#3aa0c9', '#fff6c9'], ['GOLDEN SPOON', '#4a1f1b', '#efc76a']];
/** Public signs, drawn above the shop names in the same texture. */
const BOARDS: [string, string, string][] = [['DINO ISLAND', '#5b2314', '#ffd46b'], ['RAPTOR PEN  ·  KEEP OUT', '#f2c230', '#1c1c1c'], ['VISITOR CENTRE', '#3b2a1c', '#f3e2b8'], ['ISLAND CITY HOSPITAL', '#f5f7f7', '#c0322c'], ['ISLAND CITY POLICE', '#1c3466', '#ffffff'], ['MOTOR WORKS', '#c8641e', '#fff4e2'], ['ISLAND MOTORS', '#1d4e86', '#ffffff'], ['FERN HOUSE', '#24452c', '#e4f0cf'], ['FOUNDRY STREET', '#1f2b33', '#f2f2ea'], ['HARBOUR ROAD', '#1f2b33', '#f2f2ea'], ['ISLAND DOCK', '#24452c', '#f3e2b8'], ['LAGOON LOOKOUT', '#24452c', '#f3e2b8'], ['SKYLINE  ·  ROOFTOP POOL', '#1a1430', '#ff7ac4'], ['SURF SHACK', '#ffc94d', '#7a2410'], ['DIVE CENTRE', '#ffc94d', '#0f4a70'], ['JET SKI HIRE', '#f4f1e8', '#b3261d'], ['SKYDIVE ISLAND CITY', '#1d2b4f', '#ffb27a'], ['EMBER PARAGLIDING', '#ffd36b', '#0b5f6b'], ['ISLAND CRICKET GROUND', '#12305c', '#ffd46b'], ['HARBOUR FOOTBALL PARK', '#8c1c28', '#fff4e2'], ['CENTRE COURT', '#1c5a48', '#f4f1e8'], ['AURORA TOWER', '#3b2a1c', '#ffd9a0'], ['AURELIA', '#f4f5f7', '#16264a'], ['HALCYON ISLE', '#12405e', '#ffe9b8'], ['COMET FAIR', '#7a1f5c', '#ffd84a'], ['BLUE CANYON WATER PARK', '#0f6a9c', '#ffffff'], ['EMBERWOOD VALE', '#2c4a2e', '#ffdf9a'], ['TIDEGLASS HARBOUR', '#0d3b4a', '#9fe8e0'], ['STARCHASER', '#1a1446', '#ff9a3c'], ['MOON WHEEL', '#1a1446', '#bfe0ff'], ['LANTERN STAGE', '#5a1a1a', '#ffd98a'], ['MORROWLIGHT CASTLE', '#3a1c4c', '#ffd98e']];
export const BOARD = { dino: 0, raptor: 1, centre: 2, hospital: 3, police: 4, works: 5, motors: 6, fern: 7, foundry: 8, harbour: 9, dock: 10, lagoon: 11, skyline: 12, surf: 13, dive: 14, ski: 15, sky: 16, para: 17, cricket: 18, football: 19, tennis: 20, tower: 21, ship: 22, isle: 23, fair: 24, water: 25, tale: 26, sea: 27, coaster: 28, wheel: 29, theatre: 30, castle: 31 } as const;
export function signTexture(scene: Scene) {
  const t = new DynamicTexture('signs', { width: 1024, height: 3072 }, scene, true), c = t.getContext() as unknown as CanvasRenderingContext2D; c.textAlign = 'center'; c.textBaseline = 'middle';
  [...BOARDS, ...Array(32 - BOARDS.length).fill(BOARDS[0]) as typeof BOARDS, ...[...NAMES].reverse()].forEach(([n, bg, fg], i) => { c.fillStyle = bg; c.fillRect(0, i * 64, 1024, 64); c.fillStyle = fg; c.font = `${/[a-z]/.test(n) ? 'italic 700' : '700'} 44px ${i % 3 ? 'Arial, sans-serif' : 'Georgia, serif'}`; if (i < 32) { c.save(); c.translate(512, i * 64 + 35); c.scale(1.9, 1.12); c.fillText(n, 0, 0, 500); c.restore(); } else c.fillText(n, 512, i * 64 + 34, 900); }); t.update(false); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; return t;
}
/** Runs before lighting. Sets the colour, the surface kind and `facE`, the light from inside. */
export const FACADE_GLSL = `
{ vec3 N=normalize(normalW),T=vec3(N.z,0.,-N.x),D=-viewDirectionW,dt=vec3(dot(D,T),D.y,max(-dot(D,N),.05)); int st=int(floor(vFb.y)); bool brick=fract(vFb.y)>.3; float seed=vFb.x,night=eSun.w;
vec2 P=vFa.xy,sz=vFa.zw,cell=min(floor(P),vFb.zw-1.),q=(P-cell-.5)*sz; float px=length(fwidth(P*sz))*.7,up=P.y*sz.y,al=P.x*sz.x; vec3 wall=baseColor.rgb,trim=mix(wall*1.1,vec3(.84,.82,.78),.6); surf=brick?4:3;
float h1=hash2(cell+seed*.37),h2=hash2(cell.yx*1.7+seed*.11),h3=hash2(cell*3.1+seed*.73); vec2 hw=vec2(0.),c=vec2(0.); float rec=.2,fw=.06,area=0.; bool door=false; vec3 frame=vec3(.9); if(mod(seed,3.)<1.) frame=vec3(.13,.14,.16); 
if(st==0){ hw=vec2(min(sz.x*.3,.85),sz.y*.31); c.y=.08; } else if(st==1){ hw=vec2(sz.x*.5-.035,sz.y*.5-.38); c.y=.34; rec=.05; fw=.03; frame=wall*.6; } else if(st==2){ hw=vec2(sz.x*.6,sz.y*.25); c.y=.16; rec=.35; frame=vec3(.2,.21,.23); }
else if(st==3||st==8){ door=cell.x==floor(vFb.z*.5); float lo=door?.05:.55,hi=min(sz.y-1.25,3.); hw=vec2(sz.x*.5-(door?.35:.16),(hi-lo)*.5); c.y=(hi+lo)*.5-sz.y*.5; rec=door?.5:.22; fw=.07; frame=mod(seed,2.)<1.?vec3(.1,.1,.11):vec3(.32,.2,.12); }
else if(st==5){ hw=vec2(sz.x*.36,min(sz.y*.24,1.1)); c.y=sz.y*.14; rec=.18; frame=vec3(.22,.26,.26); } else if(st==6){ hw=vec2(min(sz.x*.3,.72),.68); c.y=.1; rec=.12; frame=vec3(.95); }
vec2 w0=q-c; area=hw.x*hw.y*4./(sz.x*sz.y);
/* wall details */
if(st==0||st==6||st==5){ vec2 a=abs(w0); if(a.x<hw.x+.14&&w0.y<-hw.y&&w0.y>-hw.y-.13){ baseColor.rgb=trim; surf=0; } else if(st!=6&&a.x<hw.x+.18&&w0.y>hw.y&&w0.y<hw.y+.2){ baseColor.rgb=trim*.95; surf=0; } else if(st==6&&max(a.x-hw.x,a.y-hw.y)<.11){ baseColor.rgb=vec3(.93); surf=0; } else { float st2=smoothstep(hw.x+.2,hw.x*.5,a.x)*smoothstep(-hw.y-1.1,-hw.y-.13,w0.y)*step(w0.y,-hw.y); baseColor.rgb*=1.-.16*st2*(.4+vnoise(vec2(al*9.,up*.6))); } 
 if(st==0&&sz.y*.5+q.y<.16&&cell.y>0.){ baseColor.rgb=mix(baseColor.rgb,trim,.8); surf=0; } if(st==6&&!brick){ float b=fract(up*5.); baseColor.rgb*=.86+.14*smoothstep(0.,.22,b)*mix(1.,.97,b); surf=0; } }
if(st==5&&!brick){ baseColor.rgb*=.86+.14*sin(al*21.)*(1.-smoothstep(.02,.12,px)); surf=0; }
if(st==2){ float j=min(abs(fract(al/3.2)-.5),1.); baseColor.rgb*=.8+.2*smoothstep(.0,.012,.5-j); }
if(st==7){ float b=fract(up*2.2); baseColor.rgb=mix(vec3(.72,.73,.74),wall,.25)*(.72+.28*smoothstep(0.,.18,b)); surf=0; }
baseColor.rgb*=mix(.68,1.,smoothstep(0.,1.3,up+cell.y*3.+vnoise(vec2(al*1.3,2.))*.5));
if(st==3){ float top=sz.y-1.1,sy=(up-top-.06)/.86; if(up>top-.05){ surf=0; int id=int(mod(seed,16.)); float mid=vFb.z*sz.x*.5,su=(al-mid)/11.+.5; baseColor.rgb=texture(signs,vec2(clamp(su,.004,.996),1.-(float(id)+clamp(sy,.03,.97))/48.)).rgb; vec3 bg=baseColor.rgb; facE+=bg*night*.75; if(sy<0.||sy>1.) baseColor.rgb*=.4; } }
if(st==9){ vec2 b=P/vFb.zw; baseColor.rgb=texture(signs,vec2(clamp(b.x,.004,.996),1.-(47.-seed+clamp(b.y,.03,.97))/48.)).rgb; facE+=baseColor.rgb*night*.7; surf=0; }
if(hw.x>0.&&all(lessThan(abs(w0),hw))){
 vec2 w1=w0+dt.xy/dt.z*rec; if(st==2) w1.x=w0.x;
 vec2 e=hw-abs(w1); if(min(e.x,e.y)<0.){ baseColor.rgb=trim*(w1.y>hw.y?.34:w1.y<-hw.y?.95:.6); surf=0; }
 else { float sh=.35+.65*smoothstep(0.,.5,hw.y-w1.y); bool fr=min(e.x,e.y)<fw; float mu=1.; if(st==0||st==6){ fr=fr||abs(w1.x)<.03||abs(w1.y-.02)<.032; } else if(st==2){ fr=e.y<fw||abs(fract(al/(sz.x*.5))-.5)>.485; } else if(st==5){ fr=fr||abs(fract(w1.x/.42)-.5)>.45||abs(fract(w1.y/.42)-.5)>.45; } else if(door){ fr=fr||abs(w1.x)<.045||(abs(abs(w1.x)-.16)<.022&&abs(w1.y+.25)<.3); } else if(st==3||st==8){ fr=fr||abs(w1.y-hw.y+.62)<.03; }
  if(fr){ baseColor.rgb=frame*sh; surf=0; gloss=.3; rough=.4; }
  else { bool shop=st==3||st==8; vec3 room=vec3(st==1||st==2?sz.x*2.:shop?vFb.z*sz.x:sz.x,sz.y,shop?6.5:4.2); vec3 o=vec3(shop?al+(w1.x-w0.x):w1.x+sz.x*(st==1||st==2?.5+mod(cell.x,2.):.5),w1.y+c.y+sz.y*.5,0.); if(st==1||st==2) h1=hash2(vec2(floor(cell.x*.5),cell.y)+seed*.37);
   vec3 iv=1./(abs(dt)+1e-4),tt=vec3(dt.x>0.?room.x-o.x:o.x,dt.y>0.?room.y-o.y:o.y,room.z)*iv; float t=min(tt.x,min(tt.y,tt.z)); vec3 hp=o+dt*t; vec3 pal=mix(vec3(.86,.8,.7),mix(vec3(.62,.7,.74),vec3(.78,.62,.52),h2),h3*.8),inn;
   if(t==tt.y) inn=dt.y>0.?vec3(.86)+step(length(fract(hp.xz*.42)-.5),.16)*.9*vec3(1.,.95,.8):vec3(.36,.26,.19)*(.8+.2*step(.5,fract(hp.x*2.))); else if(t==tt.z){ inn=pal; vec2 g=hp.xy; if(st==8){ inn=mix(vec3(.55,.42,.3)*(.8+.2*step(.06,fract(g.x*.8))),vec3(.9),step(abs(g.x-room.x*.5),1.6)*step(abs(g.y-2.2),.35)); } else if(st==3){ float unit=floor(g.x/2.4),hu=hash2(vec2(unit,seed)); vec2 k=floor(vec2(g.x*(5.+4.*hu),g.y*2.3)); float hh=hash2(k+seed); vec3 pc2=mix(vec3(.7,.6,.48),mix(vec3(.75,.35,.25),vec3(.3,.45,.6),hash2(vec2(unit,floor(g.y*2.3))+seed)),.55)*(.55+.6*hh); float gap=fract(g.y*2.3); inn=gap<.12?vec3(.5,.38,.26):gap>.55+.35*hh?vec3(.2,.17,.15):pc2; if(g.y>2.3||fract(g.x/2.4)<.05||hu>.75) inn=pal*.95; } else { float pc=step(abs(g.x-room.x*(.3+.4*h2)),.45)*step(abs(g.y-1.75),.32); inn=mix(inn,vec3(h3,h2,h1)*.8,pc); } } else inn=pal*.82;
   float tf=(shop?2.6:1.7)*iv.z; if(tf<t){ vec3 fp=o+dt*tf; float k=floor(fp.x/1.15),hh=hash2(vec2(k,cell.y)+seed*.3),top=shop?1.05:.55+hh*.5; if(fp.y<top&&hh>.35) inn=mix(vec3(.34,.24,.17),vec3(hash2(vec2(k,1.)+seed),.4,.42),.5)*(.75+.25*step(.08,top-fp.y)); }
   inn*=mix(1.,.42,clamp(hp.z/room.z,0.,1.)); float lit=step(shop?.12:st==1||st==2?.5:.42,h1)*smoothstep(.15,.6,night); vec3 warm=st==1||st==2?vec3(.92,.96,1.):mix(vec3(1.,.74,.42),vec3(1.,.9,.72),h2);
   float bl=(st==0||st==6||st==2)&&h3>.4?hw.y*2.*(h3-.4)*1.25:0.; if(hw.y-w1.y<bl){ float s=fract(w1.y*14.); inn=vec3(.86,.83,.76)*mix(.78+.22*s,.9,smoothstep(.02,.06,px)); facE+=inn*warm*lit*.5; baseColor.rgb=inn*sh*.8; } else { facE+=inn*warm*lit*(shop?1.05:.85); baseColor.rgb=inn*sh*(shop?.95:.55); }
   surf=1; facG=st==1?-.36:st==2?-.26:shop?-.07:-.14; }
 } }
float fade=st==4||st==9||st==7||st==3||st==8?0.:smoothstep(.22,1.1,px); if(fade>0.){ vec3 av=mix(wall*.92,mix(vec3(.2,.25,.31),frame,.12),area); baseColor.rgb=mix(baseColor.rgb,av,fade); float ls=step(.45,hash2(cell+seed*.37))*night; facE=mix(facE,vec3(1.,.8,.52)*area*.45*mix(ls,.5*night,smoothstep(.8,3.,px)),fade); if(fade>.5) surf=0; facG=area*fade; }
}`;

import { RawTexture, Texture, type Scene } from './babylon';
import { download } from '../core/download';

let tex: RawTexture | null = null;
/** Great heaped clouds, modelled ahead of time by tools/bake-clouds.py. Red and green hold which way each spot faces, blue how much light reaches it, alpha how solid it is, so any sun can light them. Until the picture has arrived the sky simply has none. */
export function cumulus(scene: Scene, small = false) {
  if (tex) return tex; const W = small ? 2048 : 4096, H = W / 8, t = (tex = RawTexture.CreateRGBATexture(new Uint8Array(W * H * 4), W, H, scene, false, false, Texture.BILINEAR_SAMPLINGMODE)); t.name = 'cumulus'; t.wrapU = Texture.WRAP_ADDRESSMODE; t.wrapV = Texture.CLAMP_ADDRESSMODE;
  void (async () => { const b = await createImageBitmap(new Blob([await download('tex/clouds.jpg')], { type: 'image/jpeg' }), { resizeWidth: W, resizeHeight: H * 2 }), c = document.createElement('canvas'); c.width = W; c.height = H * 2; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); b.close(); const a = x.getImageData(0, 0, W, H).data, m = x.getImageData(0, H, W, H).data; for (let i = 0; i < a.length; i += 4) a[i + 3] = m[i]; t.update(new Uint8Array(a.buffer)); })().catch((e) => console.warn('The great clouds did not load.', e));
  return t;
}
/** Colour and solidity of the great clouds in a direction. Needs ENV_GLSL, `cumT`, and `eHor.w` for how many there are. */
export const HEAP_GLSL = `uniform sampler2D cumT;
vec4 heapAt(vec2 uv,vec3 r,float soft,float wane){ vec4 k=texture2D(cumT,uv); if(wane>0.) k.a*=smoothstep(wane,wane+.34,k.a*(.35+.75*k.b)); if(k.a<.004) return vec4(0.); vec2 n=k.xy*2.-1.; vec3 Z=-r,X=normalize(vec3(-r.z,0.,r.x)),Y=cross(X,r); Y*=sign(Y.y+1e-5); vec3 N=normalize(X*n.x+Y*n.y+Z*sqrt(max(1.-dot(n,n),.02)));
 float day=1.-eSun.w,low=smoothstep(.45,.12,eSun.y)*day,li=dot(N,normalize(eSun.xyz+vec3(0.,.12,0.)))*.55+.45; li=smoothstep(.08,.86,li)*mix(.35,1.,smoothstep(.05,.75,k.b)); li=mix(max(li,.72),li,smoothstep(.25,.95,k.a)); /* thin edges let light through */ float s=max(dot(r,eSun.xyz),0.);
 vec3 light=mix(eSunC.rgb*.70+eHor.rgb*.32+.05*day,eSunC.rgb*vec3(1.12,.92,.80)+eHor.rgb*.42,low),shade=mix(eHor.rgb*vec3(.66,.72,.84),eTop.rgb,.30)*mix(.94,.80,low)+vec3(.05,.0,.04)*low; vec3 c=mix(shade,light,li); c+=eSunC.rgb*pow(s,6.)*(1.-smoothstep(.3,1.,k.a))*.9*day; /* bright rims in front of the sun */
 if(low>.01){ /* sunrise and sunset: light comes along the ground, catches the edges that face it and the undersides, and runs from gold through rose to violet with distance from the sun */ vec3 S=normalize(eSun.xyz*vec3(1.,.4,1.)); vec2 to=vec2(dot(S,X),dot(S,Y)); to/=max(length(to),.05); vec4 q=texture2D(cumT,uv+to*vec2(.0034,.0272)),q2=texture2D(cumT,uv+to*vec2(.0012,.0096)); float w=.5+.5*dot(normalize(S.xz+1e-4),normalize(r.xz+1e-4)),hot=w*w*w,rim=clamp((k.a-q.a)*.8+(k.a-q2.a)*.9,0.,1.),body=clamp(.5+.5*dot(n,to)+(k.b-.5)*.9,0.,1.),belly=clamp(.45-n.y*.7,0.,1.)*hot;
  vec3 gold=mix(vec3(1.02,.50,.42),vec3(1.16,.74,.36),hot),dusk=mix(vec3(.37,.33,.50),vec3(.56,.36,.40),hot)*(.78+.5*k.b); dusk=mix(dusk,eHor.rgb*.8,.22); vec3 e=mix(dusk,gold,clamp(body*body*(.45+.35*(1.-hot))+belly*.38,0.,.85)); e=mix(e,vec3(1.3,.98,.62),rim*(.35+.65*hot)); e+=vec3(1.,.62,.28)*pow(s,10.)*(1.-.6*smoothstep(.3,1.,k.a))*.5; c=mix(c,e,low*.92); }
 return vec4(c,k.a*soft); }
vec4 heaps(vec3 r,vec2 wob){ if(eHor.w<.01||r.y<.004) return vec4(0.); float az=atan(r.z,r.x)*.15915,el=asin(clamp(r.y,0.,1.))*57.2958,t=eCloud.x*.35; vec2 a=vec2(az*2.+t,el/22.5)+wob*.0035*vec2(1.,8.),b=vec2(az+.37+t*1.7,(el-9.)/45.)+wob*.0026*vec2(1.,8.); vec4 far=el<22.3?heapAt(a,r,1.,0.):vec4(0.),near=el>9.2&&el<53.?heapAt(b,r,smoothstep(.20,.55,eHor.w),.42*smoothstep(.5,.16,eSun.y)*(1.-eSun.w)):vec4(0.);
 far.rgb=mix(far.rgb,eHor.rgb*1.02,.18+.62*exp(-r.y*15.)); near.rgb=mix(near.rgb,eHor.rgb,.10); vec4 c=vec4(mix(far.rgb,near.rgb,near.a),1.-(1.-far.a)*(1.-near.a)); c.a*=smoothstep(.004,.045,r.y)*min(1.,eHor.w*3.); return c; }
`;

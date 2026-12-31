import { clamp } from '../core/math';

/** Long swells: direction and length (radians per metre along x and z), height in metres, speed. */
const SWELL = [[0.044, 0.012, 0.36, 0.72], [-0.02, 0.066, 0.26, 0.86], [0.1, -0.088, 0.13, 1.25], [0.07, 0.19, 0.07, 1.7], [-0.23, 0.12, 0.05, 1.95]] as const;
/** Shared by boats and the sea shader, so hulls ride the visible waves. `k` is the strength from `swellAt`. */
export function waveHeight(x: number, z: number, t: number, k = 1) { let h = 0; for (const [a, b, m, s] of SWELL) h += Math.sin(x * a + z * b + t * s) * m; return h * k; }
/** Swell is calm along the shore and in the harbour, and full over deep water. */
export const swellAt = (depth: number, rough = 1) => { const f = clamp((depth - 2) / 20, 0, 1); return (0.4 + 0.6 * f * f * (3 - 2 * f)) * rough; };
const n = (v: number) => (Number.isInteger(v) ? v + '.' : String(v));
/** The same swell for shaders: height, then its slope along x and z. */
export const WAVE_GLSL = `vec3 swell(vec2 p,float t){ vec3 o=vec3(0.); float a; ${SWELL.map(([a, b, m, s]) => `a=p.x*${n(a)}+p.y*${n(b)}+t*${n(s)}; o+=vec3(sin(a)*${n(m)},cos(a)*vec2(${n(+(a * m).toFixed(5))},${n(+(b * m).toFixed(5))}));`).join(' ')} return o; }
float swellAt(float depth,float rough){ return (.4+.6*smoothstep(2.,22.,depth))*rough; }`;
/** Sea floor heights are packed so that the shallows keep the most detail. */
export const packDepth = (h: number) => clamp(127.5 + 127.5 * Math.sign(h) * Math.sqrt(Math.min(1, Math.abs(h) / 48)), 0, 255);
export const DEPTH_GLSL = `uniform sampler2D depthT; uniform vec3 area; float seaDepth(vec2 p){ vec2 uv=(p-area.xy)/(area.z*2.)+.5; float s=texture2D(depthT,uv).r*2.-1.,i=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); return mix(46.,-sign(s)*s*s*48.,i); }`;

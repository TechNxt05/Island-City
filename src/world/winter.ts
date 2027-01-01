import { ALBA, LAKE } from './layout';
import { clamp, lerp, noise, smooth } from '../core/math';

/* Where snow lies. Two things decide it, as in the mountains of the real world: how high a place is, for the cold up there keeps snow all year, and what has fallen lately, which the sun melts away again. */
/** Height of the snow line in spring, summer, autumn and winter, in metres. */
const LINE = [62, 92, 66, 24];
/** The snow line now. Seasons slide into each other. */
export const snowLine = (season: number) => { let s = 0, n = 0; for (let i = 0; i < 4; i++) { const w = Math.max(0, 1 - Math.abs(((season - i + 6) % 4) - 2)); s += LINE[i] * w; n += w; } return s / (n || 1); };
/** How much colder the high valley round Mount Alba is than the coast: 0 outside it, 1 in the middle. */
export const alpine = (x: number, z: number) => smooth(380, 300, Math.hypot(x - ALBA.x, z - ALBA.z)) * smooth(-528, -562, z);
/** The snow line lies this much lower there. */ const LOWER = 72;
/** 0 where no snow ever lies, whatever the height: the desert island, and the great rock on the beach of Meridia. */
export const warmAt = (x: number, z: number) => smooth(560, 660, Math.hypot(x - 2100, z + 1760)) * smooth(60, 80, Math.hypot(x + 720, z - 3205));
/** Snow on level ground at a place, 0 to 1: `cover` is what lies in the lowlands. */
export function snowAt(x: number, y: number, z: number, cover: number, line: number) { const l = line - LOWER * alpine(x, z); return Math.max(cover, smooth(l - 6, l + 8, y + noise(x * 0.06, z * 0.06) * 6 - 3)) * warmAt(x, z); }
/** How thick the ice on Mirror Lake is, 0 to 1. It bears people from a half, in winter and spring. */
export const iceAt = (line: number) => smooth(-6.5, -9.5, line - LOWER);
export const onLake = (x: number, z: number, m = 1.1) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < m;

/** Fresh snow comes down in about a minute and a half. What is left of it goes with the sun: fast on a warm noon, hardly at all at night or in winter. All per second. */
export const FALL = 1 / 75;
export function melt(o: { night: number; cloud: number; wet: number; winter: number; summer: number }) { const sun = (1 - o.night) * (1 - clamp(o.cloud, 0, 1) * 0.6); return (0.0004 + 0.0042 * sun + 0.005 * o.wet) * lerp(1, 0.22, o.winter) * (1 + o.summer * 1.6); }
/** How fast wet ground dries. */
export const dry = (o: { night: number; cloud: number; summer: number }) => 0.003 + 0.013 * (1 - o.night) * (1 - clamp(o.cloud, 0, 1) * 0.7) * (1 + o.summer * 0.6);

/** The same rule for shaders. eSnow holds the cover, glass glint plus wet ground, the season and the snow line. */
export const SNOW_GLSL = `float alpineAt(vec2 p){ return smoothstep(380.,300.,distance(p,vec2(${ALBA.x}.,${ALBA.z}.)))*smoothstep(-528.,-562.,p.y); }
/* as in warmAt above */ float warmAt(vec2 p){ return smoothstep(560.,660.,distance(p,vec2(2100.,-1760.)))*smoothstep(60.,80.,distance(p,vec2(-720.,3205.))); }
float highSnow(vec3 p){ float l=eSnow.w-${LOWER}.*alpineAt(p.xz); return smoothstep(l-6.,l+8.,p.y+vnoise(p.xz*.06)*6.-3.)*warmAt(p.xz); }
float soaked(){ return eSnow.y>.5?(eSnow.y-1.)*2.:eSnow.y*2.; }
`;

/** The ski run from the top of the cable car round the sunny side of Mount Alba and back to the village: angle about the summit in degrees, distance from it, and height. */
const RUN: [number, number, number][] = [[146, 80, 103.6], [136, 92, 100], [127, 105, 95], [119, 128, 90], [111, 138, 85], [103, 142, 80], [95, 147, 75], [87, 152, 70], [79, 151, 65], [71, 148, 60], [63, 146, 55], [55, 149, 50], [48, 156, 45], [43, 166, 40.5], [46, 177, 36.5], [54, 180, 33], [63, 181, 30], [71, 186, 27.5], [79, 194, 25], [87, 201, 22.5], [95, 206, 20.3], [103, 210, 18], [110, 210, 15.8], [116, 199, 13.6], [121, 182, 12]];
export interface RunPoint { x: number; y: number; z: number }
/** Points about four metres apart, from the top down. */
export const PISTE: RunPoint[] = (() => { const c = RUN.map(([a, r, y]) => ({ x: ALBA.x + Math.cos((a * Math.PI) / 180) * r, y, z: ALBA.z + Math.sin((a * Math.PI) / 180) * r })), o: RunPoint[] = [], cr = (a: number, b: number, d: number, e: number, t: number) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i + 1 < c.length; i++) { const p = [c[Math.max(0, i - 1)], c[i], c[i + 1], c[Math.min(c.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(p[2].x - p[1].x, p[2].z - p[1].z) / 4)); for (let k = 0; k < n; k++) { const t = k / n; o.push({ x: cr(p[0].x, p[1].x, p[2].x, p[3].x, t), y: lerp(p[1].y, p[2].y, t), z: cr(p[0].z, p[1].z, p[2].z, p[3].z, t) }); } } o.push(c[c.length - 1]); return o; })();
/** Half the width of the groomed snow. */ export const PISTE_HALF = 7;
/** The nearest place on the run: how far off it is, which point, and which way is down. */
export function pisteAt(x: number, z: number) { let d = 1e9, i = 0; PISTE.forEach((p, k) => { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; i = k; } }); const a = PISTE[Math.max(0, i - 1)], b = PISTE[Math.min(PISTE.length - 1, i + 1)]; return { d, i, y: PISTE[i].y, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }

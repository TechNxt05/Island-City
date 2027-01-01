export type Quality = 'low' | 'medium' | 'high' | 'ultra';
import { asView, type View } from '../game/views';
export interface Settings { viewFoot: View; viewRide: View; steady: boolean; shake: number; tilt: boolean; centre: boolean; bob: boolean; width: number; quality: Quality; bloom: boolean; rays: boolean; mirror: boolean; clouds: boolean; blur: boolean; shade: boolean; focus: boolean; streaks: boolean; grain: boolean; blast: boolean; planets: boolean; meter: boolean; telemetry: boolean; action: boolean; autoRes: boolean; volume: number; music: number; sens: number; invertY: boolean; metric: boolean; /** Which season it is: changing with the days, or one that stays. */ season: 'auto' | 'spring' | 'summer' | 'autumn' | 'winter'; name: string }
export const DEFAULTS: Settings = { viewFoot: 'free', viewRide: 'free', steady: false, shake: 0.5, tilt: false, centre: true, bob: false, width: 1, quality: 'medium', bloom: false, rays: false, mirror: false, clouds: false, blur: false, shade: false, focus: false, streaks: false, grain: false, blast: false, planets: true, meter: false, telemetry: false, action: true, autoRes: true, volume: 0.7, music: 0.4, sens: 1, invertY: false, metric: true, season: 'auto', name: '' };
export const PRESET = {
  low: { view: 480, near: 105, ground: 180, shadow: 0, trees: 0.45, sky: false, traffic: 7, peds: 8, res: 0.75, detail: false },
  medium: { view: 720, near: 145, ground: 260, shadow: 1024, trees: 0.8, sky: true, traffic: 10, peds: 14, res: 1, detail: true },
  high: { view: 1000, near: 230, ground: 340, shadow: 2048, trees: 1, sky: true, traffic: 14, peds: 20, res: 1, detail: true },
  /** For computers with a real graphics card. Never chosen automatically. */
  ultra: { view: 1500, near: 340, ground: 520, shadow: 4096, trees: 1.35, sky: true, traffic: 18, peds: 28, res: 1.25, detail: true },
} as const;
/** Extra effects in the order they are rested when the game cannot keep up, dearest first. */
export const EXTRAS = ['mirror', 'shade', 'bloom', 'rays', 'focus', 'streaks', 'grain', 'blur'] as const;
/** How many extras to rest. Slow for a few seconds rests one more; they stay off until the settings are changed, so nothing flips back and forth. */
export function ease(now: { rest: number; slow: number }, dt: number, fps: number, soft: boolean) { const slow = fps < 34 && soft ? now.slow + dt : Math.max(0, now.slow - dt * 2); return slow > 4 ? { rest: now.rest + 1, slow: 0 } : { rest: now.rest, slow }; }
const KEY = 'island-city-settings';
/** Phones start on the lightest graphics. The player can raise them in the settings. */
const phone = (): Partial<Settings> => (matchMedia('(pointer: coarse)').matches ? { quality: 'low' } : {});
/** Phones pack more pixels into each unit of screen, so they draw finer than a laptop would. */
export const sharpness = () => (matchMedia('(pointer: coarse)').matches ? Math.min(1.6, Math.max(1, devicePixelRatio * 0.6)) : 1);
export function loadSettings(): Settings { try { const s = { ...DEFAULTS, ...phone(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings; s.viewFoot = asView(s.viewFoot, false); s.viewRide = asView(s.viewRide, true); return s; } catch { return { ...DEFAULTS, ...phone() }; } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

export type Quality = 'low' | 'medium' | 'high';
export interface Settings { quality: Quality; bloom: boolean; rays: boolean; mirror: boolean; autoRes: boolean; volume: number; music: number; sens: number; invertY: boolean; metric: boolean; name: string }
export const DEFAULTS: Settings = { quality: 'medium', bloom: false, rays: false, mirror: false, autoRes: true, volume: 0.7, music: 0.4, sens: 1, invertY: false, metric: true, name: '' };
export const PRESET = {
  low: { view: 480, near: 105, ground: 180, shadow: 0, trees: 0.45, sky: false, traffic: 7, peds: 8, res: 0.75, detail: false },
  medium: { view: 720, near: 145, ground: 260, shadow: 1024, trees: 0.8, sky: true, traffic: 10, peds: 14, res: 1, detail: true },
  high: { view: 1000, near: 230, ground: 340, shadow: 2048, trees: 1, sky: true, traffic: 14, peds: 20, res: 1, detail: true },
} as const;
const KEY = 'island-city-settings';
export function loadSettings(): Settings { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEFAULTS }; } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

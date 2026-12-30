import { clamp, wrapAngle } from '../core/math';

/** The ways to look at the game. Pure rules, tested without a browser. */
export type View = 'free' | 'shoulder' | 'eyes' | 'runner' | 'half' | 'top' | 'bonnet' | 'cinema';
export const VIEWS: Record<View, { name: string; note: string }> = {
  free: { name: 'Free', note: 'Look anywhere' }, shoulder: { name: 'Shoulder', note: 'G changes side' }, eyes: { name: 'First person', note: 'Through your own eyes' }, runner: { name: 'Runner', note: 'Above and behind, facing forward' },
  half: { name: 'Half turn', note: 'Looks left and right, then settles behind you' }, top: { name: 'Top down', note: 'From above' }, bonnet: { name: 'Bonnet', note: 'From the front of the vehicle' }, cinema: { name: 'Cinematic', note: 'Like a film' },
};
export const ON_FOOT: View[] = ['free', 'shoulder', 'eyes', 'runner', 'half', 'top'], RIDING: View[] = ['free', 'eyes', 'bonnet', 'runner', 'half', 'top', 'cinema'];
export const viewsFor = (riding: boolean, bonnet = true) => (riding ? (bonnet ? RIDING : RIDING.filter((v) => v !== 'bonnet')) : ON_FOOT);
/** The next view in the row, or the first when the present one is not in it. */
export const nextView = (now: View, list: View[]): View => list[(list.indexOf(now) + 1) % list.length];
export const asView = (v: unknown, riding: boolean): View => (viewsFor(riding).includes(v as View) ? (v as View) : 'free');
/** Keeps a heading within a quarter turn of `ahead`. */
export const quarter = (yaw: number, ahead: number, most = Math.PI / 2) => wrapAngle(ahead + clamp(wrapAngle(yaw - ahead), -most, most));

export interface Comfort { /** Holds the picture level and quiet, whatever the other settings say. */ steady: boolean; shake: number; tilt: boolean; centre: boolean; bob: boolean; /** Width of the view, 1 is normal. */ width: number }
/** What the settings come to once "Steady camera" has had its say. */
export const calmed = (c: Comfort): Comfort => (c.steady ? { ...c, shake: 0, tilt: false, bob: false } : c);
/** Vertical field of view that shows the same width as Valorant's 103 degrees on a wide screen. */
export const EYES_FOV = 2 * Math.atan(Math.tan((103 / 360) * Math.PI) * (9 / 16));

import type { MatchId } from './matchRules';

/** The island's matches, at the same hours every day. While one is on, prizes there are doubled. */
export interface Fixture { id: MatchId; name: string; from: number; to: number }
export const FIXTURES: Fixture[] = [
  { id: 'cricket', name: 'Island City v Harbour Town', from: 10, to: 12.5 }, { id: 'tennis', name: 'Centre Court semi-final', from: 13, to: 15 }, { id: 'football', name: 'Harbour Park v Ember Rovers', from: 15.5, to: 17.5 },
  { id: 'cricket', name: 'Twenty overs under the lights', from: 18.5, to: 21 }, { id: 'football', name: 'Night cup tie', from: 20, to: 22 },
];
export interface Soon { f: Fixture; /** Hours until the start, 0 while it is on. */ wait: number }
/** Matches that are on, or start within a few hours, the soonest first. */
export const coming = (hour: number, within = 4): Soon[] => FIXTURES.map((f) => ({ f, wait: hour >= f.from && hour < f.to ? 0 : (f.from - hour + 24) % 24 })).filter((q) => q.wait <= within).sort((a, b) => a.wait - b.wait);
export const onNow = (id: MatchId, hour: number) => FIXTURES.find((f) => f.id === id && hour >= f.from && hour < f.to) ?? null;
/** Game hours in words. An hour in the game is a minute of play. */
export const until = (h: number) => (h <= 0 ? 'On now' : h < 1 ? `Starts in ${Math.max(5, Math.round((h * 60) / 5) * 5)} minutes` : `Starts in ${Math.round(h * 2) / 2} ${Math.round(h * 2) / 2 === 1 ? 'hour' : 'hours'}`);

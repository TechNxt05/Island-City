import { DATE_IDS, freshHeart, repairHeart, type DateId, type Heart, type Partner } from './romanceRules';

/** People met by chance, mostly on a dance floor: who they are, what they are looking for and what they answer. No rendering here. Everybody is an adult. */
export type Wish = 'love' | 'friends' | 'taken';
export interface Met { id: string; name: string; age: number; /** Which body they have, and which colours. */ skin: string; v: number; her: boolean; likes: DateId; wish: Wish; heart: Heart }
export const MOST = 12;
export const HER = ['Mira', 'Tess', 'Ines', 'Lucia', 'Anya', 'Zoe', 'Clara', 'Noor', 'Ruby', 'Hana', 'Carmen', 'Isla', 'Tara', 'Vera', 'Amara', 'Lena'], HIS = ['Theo', 'Sami', 'Marco', 'Owen', 'Ravi', 'Jonas', 'Emil', 'Hugo', 'Kai', 'Tomas', 'Arjun', 'Felix', 'Idris', 'Noel', 'Dario', 'Ben'];
const pick = <T,>(a: readonly T[], r: number) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
/** Somebody new. `known` keeps two people from having the same name. */
export function meet(rnd: () => number, skin: string, v: number, her: boolean, known: string[]): Met {
  const all = her ? HER : HIS, left = all.filter((n) => !known.includes(n)), name = pick(left.length ? left : all, rnd()), w = rnd(); return { id: 'met-' + name.toLowerCase(), name, age: 23 + Math.floor(rnd() * 16), skin, v, her, likes: pick(DATE_IDS, rnd()), wish: w < 0.6 ? 'love' : w < 0.82 ? 'friends' : 'taken', heart: freshHeart() };
}
const HELLO = ['There you are! I still have that song in my head.', 'I was hoping you would call.', 'Hey, dancer.', 'Good to hear from you.'];
const TAKEN = 'You are lovely, but there is somebody at home.', JUST = 'I like you as a friend, and I mean that kindly.';
/** The same person as someone to go out with. */
export function asPartner(m: Met): Partner {
  return { id: m.id, age: m.age, at: 'club', from: 21, to: 24, likes: m.likes, hello: HELLO[(m.name.length + m.age) % HELLO.length], taken: m.wish === 'taken' ? TAKEN : m.wish === 'friends' ? JUST : undefined, topics: [{ ask: 'Ask how their week went', good: true, reply: 'Long, and better now. Yours?' }, { ask: 'Ask what they are dancing to', good: true, reply: 'Anything with a proper bass line. And one slow one, late.' }, { ask: 'Talk only about yourself', good: false, reply: 'Mm. Shall we talk about something else?' }] };
}
/** One song together. Slow ones count for more, and much more of one evening counts for less. */
export function danced(h: Heart, slow: boolean, songs: number) { h.fond = Math.min(100, h.fond + (songs > 4 ? 1 : slow ? 9 : 7)); }
/** Their answer to a slow dance. Null means yes. */
export function slowly(p: Partner, h: Heart): string | null { return p.taken ? 'I keep the slow ones for somebody. Another fast one?' : h.friends ? 'We said friends! Come on, a fast one.' : h.fond < 6 ? 'One quick song first. Then ask me again.' : null; }
/** Their answer to seeing each other again, as more than friends. Null means yes. */
export function again(p: Partner, h: Heart): string | null { return p.taken ?? (h.friends ? 'We said friends, and I like it that way.' : h.fond < 14 ? 'We have hardly danced! Ask me after another song.' : null); }
/** Whether a stranger says yes to a dance: most do, some would rather not. */
export const willing = (r: number) => r < 0.74;
/** Puts somebody among the people you know. The one you know least makes room. */
export function keep(list: Met[], m: Met): Met[] { const rest = list.filter((q) => q.id !== m.id); while (rest.length >= MOST) rest.splice(rest.reduce((b, q, i) => (q.heart.fond < rest[b].heart.fond ? i : b), 0), 1); return [...rest, m]; }
export function repairMet(d: unknown, hours = Infinity): Met[] {
  if (!Array.isArray(d)) return []; const out: Met[] = []; for (const q of d as Partial<Met>[]) {
    if (!q || typeof q !== 'object' || typeof q.name !== 'string' || typeof q.skin !== 'string' || ![...HER, ...HIS].includes(q.name)) continue; const id = 'met-' + q.name.toLowerCase(); if (out.some((o) => o.id === id) || out.length >= MOST || !/^[a-zA-Z0-9/-]{3,40}$/.test(q.skin)) continue;
    const n = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo); out.push({ id, name: q.name, skin: q.skin, v: n(q.v, 0, 4), her: HER.includes(q.name), age: n(q.age, 23, 60), likes: DATE_IDS.includes(q.likes!) ? q.likes! : 'beach', wish: q.wish === 'love' || q.wish === 'taken' ? q.wish : 'friends', heart: repairHeart(q.heart, hours) });
  } return out;
}

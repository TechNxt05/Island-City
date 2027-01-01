import type { Ride, Strike } from '../entities/rig';
import type { V3 } from '../core/math';
import type { Heart, Partner } from './romanceRules';

/** What comes after falling in love: a couple that lasts, in stages, kept warm by time together. No rendering here. */
export const STAGES: { name: string; fond: number; note: string }[] = [
  { name: 'New flame', fond: 0, note: 'They call you, and come along when you ask.' }, { name: 'Sweethearts', fond: 55, note: 'They send you presents.' },
  { name: 'Inseparable', fond: 72, note: 'They pay your hospital bills and stay at your side in trouble.' }, { name: 'Crazy in love', fond: 90, note: 'The strongest bond there is.' },
];
/** How sure both must be to be a couple, and to share a home. */
export const ASK = { fond: 45, dates: 1, home: 70 };
export const stage = (h: Heart) => STAGES.reduce((a, s, i) => (h.fond >= s.fond ? i : a), 0);
export const bond = (h: Heart) => (h.wed ? 'Married' : h.ring ? 'Engaged' : 'A couple') + ` · ${STAGES[stage(h)].name}`;
/** Their answer to being a couple. Null means yes. */
export function steady(p: Partner, h: Heart, other: boolean): string | null { if (p.taken || h.friends) return 'You are a dear friend. Let us keep it so.'; if (other) return 'You are with somebody already. I would never come between you.'; return h.fond >= ASK.fond && h.dates >= ASK.dates ? null : h.dates < ASK.dates ? 'Take me out first! Then ask me again.' : 'I like where this is going. Give it a little more time.'; }
/** Hours without a word before they begin to miss you, and how far a neglected bond can cool. */
export const COOL = { after: 30, rate: 0.25, least: 35 };
/** Time apart cools the bond slowly. Marriage holds twice as well. `dh` is how many hours went by. Returns whether they miss you. */
export function cool(h: Heart, now: number, dh: number): boolean { const away = now - h.seen; if (!h.steady || away < COOL.after) return false; h.fond = Math.max(Math.min(h.fond, COOL.least), h.fond - dh * COOL.rate * (h.wed ? 0.5 : 1)); return true; }
/** A moment shared: they have seen or heard from you. */
export const seen = (h: Heart, now: number, warm = 0) => { h.seen = now; h.fond = Math.max(0, Math.min(100, h.fond + warm)); };
/** Presents you can give, and what each says. */
export const GIFTS: { id: string; name: string; cost: number; warm: number; note: string; say: string }[] = [
  { id: 'flowers', name: 'Flowers', cost: 60, warm: 5, note: 'A bunch of wild roses.', say: 'They smell like summer. Thank you!' }, { id: 'chocolate', name: 'Chocolates', cost: 35, warm: 4, note: 'Best shared.', say: 'One for me, one for you. That is the rule.' },
  { id: 'letter', name: 'A letter you wrote', cost: 0, warm: 4, note: 'Costs nothing but courage.', say: 'I am going to read this every night.' }, { id: 'necklace', name: 'A silver necklace', cost: 900, warm: 9, note: 'With a tiny lighthouse on it.', say: 'Oh, it is beautiful. Will you put it on for me?' },
];
export const GIFT_REST = 10;
export interface Reply { text: string; back: string; warm: number }
/** What they ring about, and what you can say. */
export const CALLS: { say: string; replies: Reply[]; when?: 'rain' | 'night' | 'far' | 'morning' | 'miss' | 'wed' }[] = [
  { say: 'Hey, you. I just wanted to hear your voice.', replies: [{ text: 'I was thinking of you too', back: 'Stop it, I am at work. I am smiling at a wall.', warm: 4 }, { text: 'Is everything all right?', back: 'It is now.', warm: 3 }, { text: 'Can I call you back?', back: 'Of course. Do not forget, though!', warm: 1 }] },
  { say: 'Guess what I found at the market today.', replies: [{ text: 'Something to eat, I hope', back: 'Peaches! I saved you the best one.', warm: 3 }, { text: 'Tell me everything', back: 'An old postcard of the pier. It is going on our wall.', warm: 4 }, { text: 'I have no idea', back: 'You did not even try! Peaches.', warm: 1 }] },
  { say: 'Do you remember our first evening out?', replies: [{ text: 'Every minute of it', back: 'Even when I spilled my drink? Oh no.', warm: 4 }, { text: 'I remember your laugh', back: 'Now you have made me blush.', warm: 5 }, { text: 'Remind me', back: 'I will, tonight, slowly and with all the embarrassing parts.', warm: 2 }] },
  { say: 'If we could go anywhere tomorrow, where would you take me?', replies: [{ text: 'To the mountains, for the snow', back: 'You bring the cocoa, I bring the blanket.', warm: 4 }, { text: 'Somewhere by the sea', back: 'Barefoot, then. It is a plan.', warm: 4 }, { text: 'Nowhere. Home with you', back: 'That is the best answer.', warm: 5 }] },
  { say: 'Somebody asked me today if I was happy. I did not have to think.', replies: [{ text: 'You make me happy too', back: 'Good. Then we are even.', warm: 5 }, { text: 'What did you say?', back: 'I showed them your picture.', warm: 4 }] },
  { say: 'I cooked far too much again. There is a plate with your name on it.', replies: [{ text: 'I am on my way', back: 'I will keep it warm.', warm: 4 }, { text: 'Save me some for later', back: 'If I can resist. No promises.', warm: 2 }] },
  { say: 'Listen to that rain! Are you somewhere dry?', when: 'rain', replies: [{ text: 'Dry, and missing you', back: 'Then come and be dry here.', warm: 4 }, { text: 'I am dancing in it', back: 'Of course you are. Wait for me next time.', warm: 5 }, { text: 'Soaked to the bone', back: 'Silly. Hot tea when you get home.', warm: 3 }] },
  { say: 'I cannot sleep. The stars are out. Can you see them from where you are?', when: 'night', replies: [{ text: 'I am looking at the same ones', back: 'Then we are not really apart.', warm: 5 }, { text: 'Close your eyes, I will talk', back: 'Mm. Your voice... good night.', warm: 5 }, { text: 'Go to sleep, you', back: 'Yes, yes. Good night.', warm: 2 }] },
  { say: 'Good morning! Did you eat anything?', when: 'morning', replies: [{ text: 'Not without you', back: 'Then breakfast is on me.', warm: 4 }, { text: 'Coffee counts', back: 'Coffee does not count!', warm: 3 }] },
  { say: 'You are on another island again? It is quiet here without you.', when: 'far', replies: [{ text: 'Come and join me', back: 'Do not tempt me. I am looking at the timetable.', warm: 4 }, { text: 'I will bring you something', back: 'Bring yourself. That will do.', warm: 4 }] },
  { say: 'I have not heard from you for a while. Are we all right?', when: 'miss', replies: [{ text: 'I am sorry. I have missed you', back: 'I missed you too. Let us do something, just us.', warm: 8 }, { text: 'It has been a wild time', back: 'Then tell me about it. That is what I am here for.', warm: 6 }, { text: 'I have been busy', back: 'I see. Well. You know where I am.', warm: 0 }] },
  { say: 'I keep looking at my ring. Is that silly?', when: 'wed', replies: [{ text: 'I do the same', back: 'Then we are both silly. Good.', warm: 5 }, { text: 'It looks better on you', back: 'Flatterer. Never stop.', warm: 4 }] },
];
/** Picks a call that suits the moment. `r` is a dice roll, `not` the last one. */
export function callFor(is: { rain: boolean; night: boolean; morning: boolean; far: boolean; miss: boolean; wed: boolean }, r: number, not = -1): number { if (is.miss) return CALLS.findIndex((c) => c.when === 'miss'); const ok = CALLS.map((_, i) => i).filter((i) => i !== not && (!CALLS[i].when || (CALLS[i].when !== 'miss' && is[CALLS[i].when!]))); return ok[Math.min(ok.length - 1, Math.floor(r * ok.length))]; }
/** What they say while you drive. */
export const RIDES: Record<'fast' | 'bump' | 'night' | 'rain' | 'sea' | 'air' | 'calm', string[]> = {
  fast: ['Faster! ... No, slower! No, faster!', 'I would like to arrive, please!', 'You do know there is a brake?'], bump: ['Ouch! That was a lamp post, not a parking space.', 'I am fine. The car is not.', 'Eyes on the road, not on me!'],
  night: ['I love the city at this hour.', 'Just drive. I do not mind where to.'], rain: ['There is nothing like a warm car in the rain.', 'Turn the music up. Rain songs only.'], sea: ['Salt in my hair, and I do not care.', 'Look at that water!'], air: ['We are actually flying!', 'I can see our whole life from up here.'],
  calm: ['Can I choose the music? No? We will see.', 'Your driving face is very serious.', 'We should do this every week.', 'Left! Or... the other left.', 'Hold my hand? Right, the gears. Later.'],
};
/** What they slip into your hand, now and then. */
export const TREATS_FOR_YOU = [{ say: 'I made you lunch. Eat it while it is warm!', health: 100, money: 0 }, { say: 'I won a little at the raffle. Half of it is yours.', health: 0, money: 150 }, { say: 'For petrol. And for being you.', health: 0, money: 100 }];

/** Two places on one machine. Where the second person sits, or null if it is made for one. */
export type Seat = { x: number; y: number; z: number; riding?: Ride; posing?: Strike; clip: string };
const ALONE = ['formula', 'kart', 'cycle', 'gokart'];
export function besideSeat(v: { def: { id: string; cls: string; craft?: { half: V3 } }; ride: Ride | null; seat?: [number, number, number]; openTop: boolean; eyes: V3 }): Seat | null {
  const id = v.def.id, r = v.ride; if (ALONE.includes(id)) return null;
  if (r && v.def.cls !== 'boat' || id === 'jetski') { if (!r) return null; /* behind the rider, arms around them */ return { x: 0, y: 0, z: 0, clip: 'drive', riding: { hips: [r.hips[0] + 0.05, r.hips[1] - 0.36], lean: Math.min(0.3, r.lean * 0.5), hand: [0.13, r.hips[0] + 0.24, r.hips[1] + 0.1], foot: [r.foot[0] + 0.03, r.foot[1] + 0.02, r.foot[2] - 0.3] } }; }
  if (r) { /* next to whoever steers */ const w = Math.min(0.55, (v.def.craft?.half.x ?? 1) * 0.42); return { x: -w, y: 0, z: 0, clip: 'drive', riding: { ...r, lean: 0.02, hand: [0.1, r.hips[0] + 0.14, r.hips[1] + 0.34] } }; }
  if (v.openTop) { const s = v.seat ?? [0, 0, 0]; if (v.def.cls === 'boat') return { x: s[0] - 0.7, y: s[1], z: s[2], clip: 'idle' }; return Math.abs(s[0]) < 0.15 ? null : { x: -s[0], y: s[1], z: s[2], clip: 'sit' }; }
  const e = v.eyes; if (Math.abs(e.x) < 0.15) return null; return { x: -e.x, y: 0, z: 0, clip: 'drive', posing: lap(e, 0) };
}
/** Sitting back with the hands in the lap, seen from the eyes. `look` turns the head to the left. */
export const lap = (e: V3, look: number): Strike => ({ hips: [e.y - 0.7, e.z - 0.22], lean: -0.1, hand: [[0.12, e.y - 0.56, e.z + 0.14], [-0.12, e.y - 0.56, e.z + 0.14]], foot: [[0.11, e.y - 1.02, e.z + 0.5], [-0.11, e.y - 1.02, e.z + 0.5]], toe: -0.3, look: [look, 0], elbow: [0.6, -0.9, -0.1], knee: [0.15, 1, 0.3] });

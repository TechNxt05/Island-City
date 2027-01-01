/** Who can be met and dated, and when they say yes. No rendering here, so it can be tested without a browser. Everybody is an adult. */
export type DateId = 'beach' | 'dinner' | 'sunset' | 'wheel' | 'dance' | 'picnic' | 'fire' | 'boat';
export type Close = 'hands' | 'hug' | 'kiss';
export interface Topic { ask: string; good: boolean; reply: string }
export interface Partner { id: string; age: number; /** Where they spend the day, and from when to when. */ at: string; from: number; to: number; hello: string; topics: Topic[]; likes: DateId; /** Friendly, but not looking for anybody. That is final. */ taken?: string }
export const PARTNERS: Partner[] = [
  { id: 'elena', age: 27, at: 'hotel', from: 9, to: 21, likes: 'dance', hello: 'You are right on time. I like that.', topics: [{ ask: 'Ask about the music she plays', good: true, reply: 'Cello, every evening. The neighbours have stopped complaining, so I must be improving.' }, { ask: 'Ask about her favourite view', good: true, reply: 'The city from the Skyline roof, after dark. Everything goes quiet up there.' }, { ask: 'Boast about street races', good: false, reply: 'I had to jump out of the way of one of those last week.' }] },
  { id: 'mei', age: 29, at: 'office', from: 8, to: 20, likes: 'dinner', hello: 'I have five minutes. Make them good.', topics: [{ ask: 'Ask what she is designing', good: true, reply: 'A bridge that sings when the wind blows. Nobody believes me yet.' }, { ask: 'Ask where to eat well', good: true, reply: 'By Mirror Lake, at a table for two. The cooking is honest.' }, { ask: 'Say work can wait', good: false, reply: 'Mine rather holds the city up.' }] },
  { id: 'nadia', age: 31, at: 'marina', from: 8, to: 19, likes: 'beach', hello: 'Careful, that map is older than both of us.', topics: [{ ask: 'Ask about the old ruins', good: true, reply: 'There are steps under the water near the reef. I counted forty.' }, { ask: 'Offer to carry her gear', good: true, reply: 'Kind of you. The rope is heavier than it looks.' }, { ask: 'Ask what the finds would sell for', good: false, reply: 'They belong in a museum, not in your pocket.' }] },
  { id: 'freya', age: 28, at: 'tennis', from: 7, to: 18, likes: 'sunset', hello: 'You look like you can lose gracefully.', topics: [{ ask: 'Ask about her last match', good: true, reply: 'Three sets in the heat. I could not lift my arm, and I would do it again.' }, { ask: 'Ask how she rests', good: true, reply: 'I watch the sun go into the sea and think of nothing at all.' }, { ask: 'Say it is only a game', good: false, reply: 'Then you have never played one.' }] },
  { id: 'juno', age: 25, at: 'surfshack', from: 9, to: 21, likes: 'wheel', hello: 'Dare you to say something interesting.', topics: [{ ask: 'Dare her to a sea swim', good: true, reply: 'Done it. In January. Next!' }, { ask: 'Ask about the copper hair', good: true, reply: 'Lost a bet. Kept it. Best bet I ever lost.' }, { ask: 'Tell her to be careful', good: false, reply: 'You sound like my old headteacher.' }] },
  { id: 'leo', age: 26, at: 'diner', from: 8, to: 21, likes: 'wheel', hello: 'Hey! Still learning which street is which.', topics: [{ ask: 'Ask why he moved here', good: true, reply: 'I saw a postcard of the pier. That was the whole plan.' }, { ask: 'Offer to show him around', good: true, reply: 'Really? Start with that big wheel. I can see it from my window.' }, { ask: 'Laugh at his map', good: false, reply: 'It has all the streets on it. Mostly.' }] },
  { id: 'diego', age: 30, at: 'cricket', from: 8, to: 20, likes: 'beach', hello: 'Good day for being outside, no?', topics: [{ ask: 'Ask about his garden', good: true, reply: 'Tomatoes, peppers and one very proud lemon tree.' }, { ask: 'Ask what he cooks', good: true, reply: 'My grandmother\'s rice. She will not tell me what I am doing wrong.' }, { ask: 'Say you live on fast food', good: false, reply: 'That is the saddest thing I have heard today.' }] },
  { id: 'rafe', age: 32, at: 'bar', from: 11, to: 23, likes: 'dance', hello: 'Seat is free, if you do not mind the quiet.', topics: [{ ask: 'Ask about his songs', good: true, reply: 'Slow ones. People pretend not to listen, and then they dance.' }, { ask: 'Sit with him quietly', good: true, reply: 'Not many people can do that. Thank you.' }, { ask: 'Ask about the scar', good: false, reply: 'Another day, perhaps.' }] },
  { id: 'bram', age: 38, at: 'gym', from: 7, to: 20, likes: 'sunset', taken: 'You are good company, but I am happily married. Friends?', hello: 'Morning. Or is it evening already?', topics: [{ ask: 'Ask how he trains', good: true, reply: 'I chop wood. Then I chop more wood.' }, { ask: 'Ask about his family', good: true, reply: 'Two girls. They braid the beard when I fall asleep.' }, { ask: 'Challenge him to arm wrestle', good: false, reply: 'I have no wish to pay your hospital bill.' }] },
];
export const DATES: Record<DateId, { name: string; note: string; need: number; cost: number; hour: [number, number]; wear: string }> = {
  beach: { name: 'Walk along the beach', note: 'Free. The tide, the last light and nobody else.', need: 15, cost: 0, hour: [17.2, 18.1], wear: 'casual' }, dinner: { name: 'Dinner by Mirror Lake', note: '$120. A table for two under the mountain.', need: 25, cost: 120, hour: [18.3, 19.1], wear: 'gala' }, sunset: { name: 'Sunset Point', note: 'Free. Watch the sun go into the sea.', need: 30, cost: 0, hour: [17.4, 19], wear: 'layers' },
  wheel: { name: 'Big wheel', note: '$40. One turn above the pier lights.', need: 30, cost: 40, hour: [19.4, 19.8], wear: 'casual' }, picnic: { name: 'Picnic under the blossom', note: '$30. A blanket, strawberries and falling petals.', need: 20, cost: 30, hour: [15.6, 16.4], wear: 'casual' }, fire: { name: 'Campfire on the beach', note: '$20. A warm blanket and shooting stars.', need: 35, cost: 20, hour: [21.2, 21.8], wear: 'layers' }, boat: { name: 'Lantern boat on Mirror Lake', note: '$90. Row out among a hundred small lights.', need: 40, cost: 90, hour: [20.1, 20.5], wear: 'casual' },
  dance: { name: 'Slow dance on the Skyline roof', note: '$80. City lights and one long song.', need: 45, cost: 80, hour: [21, 21.5], wear: 'gala' },
};
/** What it costs, and how sure both must be. */
export const RING = { cost: 2500, fond: 85, dates: 4 };
/** Their answer to the big question. Null means yes. */
export function propose(p: Partner, h: Heart): string | null { if (p.taken || h.friends) return 'You are a dear friend. Let us keep it so.'; return h.fond >= RING.fond && h.dates >= RING.dates ? null : h.fond >= 60 ? 'Oh! I do love being with you. Give us a little more time.' : 'That is a big question for two people who have just met.'; }
/** What is said while you are out together. The first line comes early, the last near the end. */
export const WORDS: Record<DateId, string[]> = {
  beach: ['Take your shoes off. It is still warm.', 'I could walk to the end of the island like this.'], dinner: ['You found the best table.', 'Tell me something nobody else knows.'], sunset: ['Shh. This is the good part.', 'Every one is different. I never get tired of it.'],
  wheel: ['Do not rock it! ... Well. Maybe a little.', 'Look, I can see your street from here.'], dance: ['You are better at this than you said.', 'Let them play it once more.'], picnic: ['You made these yourself? I am impressed.', 'Hold still. There is a petal in your hair.'],
  fire: ['Move closer, it is cold on this side.', 'There! Did you see it? Quick, make a wish.'], boat: ['Listen. Not a sound out here.', 'Each lantern is a wish. I made one too.'],
};
export const MESSAGES = ['Good morning. I thought of you on the way to work.', 'There is a song on the radio. Our song, I think.', 'I saw a dog today that walks just like you.', 'Save me a dance?', 'The sky is doing something lovely. Look up.', 'I am still smiling about last time.'];
export const DATE_IDS = Object.keys(DATES) as DateId[];
/** How fond they must be before they want to. */
export const FOND: Record<Close, number> = { hands: 30, hug: 40, kiss: 65 };
export interface Heart { /** How fond they are of you, 0 to 100. */ fond: number; /** Hours played when you last talked, gave flowers, went out and heard no. */ chat: number; gift: number; out: number; no: number; dates: number; /** You chose to stay friends. */ friends: boolean; /** You asked, and they said yes. */ ring: boolean }
export const freshHeart = (): Heart => ({ fond: 0, chat: -99, gift: -99, out: -99, no: -99, dates: 0, friends: false, ring: false });
/** Keeps only known people with sensible numbers. */
/** One record with sensible numbers. */
export function repairHeart(d: unknown, hours = Infinity): Heart { const q = (d && typeof d === 'object' ? d : {}) as Partial<Heart>, n = (v: unknown, lo: number, hi: number, z: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : z); return { fond: n(q.fond, 0, 100, 0), chat: n(q.chat, -99, hours, -99), gift: n(q.gift, -99, hours, -99), out: n(q.out, -99, hours, -99), no: n(q.no, -99, hours, -99), dates: Math.floor(n(q.dates, 0, 1e6, 0)), friends: q.friends === true, ring: q.ring === true && q.friends !== true }; }
export function repairHearts(d: unknown, hours = Infinity): Record<string, Heart> {
  const out: Record<string, Heart> = {}; if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const p of PARTNERS) { const h = (d as Record<string, unknown>)[p.id]; if (!h || typeof h !== 'object') continue; out[p.id] = repairHeart(h, hours); } return out;
}
export const feeling = (h: Heart) => (h.friends ? 'Good friends' : h.ring ? 'Engaged' : h.fond >= 80 ? 'In love' : h.fond >= 60 ? 'Very close' : h.fond >= 35 ? 'Something is there' : h.fond >= 12 ? 'Getting on well' : 'You have just met');
export const isAround = (p: Partner, hour: number) => hour >= p.from && hour < p.to;
const warm = (h: Heart, n: number) => { h.fond = Math.max(0, Math.min(100, h.fond + n)); };
/** Talking helps once in a while; more talk on the same afternoon changes nothing. */
export function chat(p: Partner, h: Heart, i: number, now: number): string { const t = p.topics[i]; if (now - h.chat >= 1) { warm(h, t.good ? 9 : -3); h.chat = now; } return t.reply; }
export function gift(h: Heart, now: number): boolean { if (now - h.gift < 12) return false; h.gift = now; warm(h, 8); return true; }
/** Their answer to being asked out, in their own words. Null means yes. A no is remembered, and asking again soon gets the same one. */
export function answer(p: Partner, h: Heart, d: DateId, now: number): string | null {
  if (p.taken) return p.taken; if (h.friends) return 'We said friends, and I like it that way.'; if (now - h.no < 6) return 'I said not today. Give it a little time.'; if (now - h.out < 3) return 'We have only just been out! Soon, though.';
  if (h.fond < DATES[d].need - (p.likes === d ? 8 : 0)) { h.no = now; return h.fond < 12 ? 'I hardly know you. Let us talk a bit first.' : 'Not that one, not yet. Ask me another day.'; } return null;
}
/** Their answer to being closer at the end of a date. Null means they would like that too. */
export function closer(p: Partner, h: Heart, c: Close): string | null { if (p.taken || h.friends) return 'Friends, remember?'; return h.fond >= FOND[c] ? null : c === 'kiss' ? 'Not yet. But I had a lovely evening.' : 'Let us just stay like this for now.'; }
export function went(p: Partner, h: Heart, d: DateId, now: number) { h.out = now; h.dates++; warm(h, p.likes === d ? 20 : 13); }
export const shared = (h: Heart, c: Close) => warm(h, c === 'kiss' ? 6 : c === 'hug' ? 4 : 3);

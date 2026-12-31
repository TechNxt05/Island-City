import type { Game } from './game';
import type { InstancedMesh, Mesh } from '../gfx/babylon';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Geo, type RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { ROOMS } from '../world/interiors';
import { drawPiece } from '../world/nestItems';
import { cash } from '../ui/hud';
import { el } from '../ui/menus';
import { Timing, ready, waitFor } from './underworld';
import { BOOK_X, CD, CW, DYES, FLOORS, MOST, NESTS, NH, PAINTS, PAINT_COST, PIECES, PLOT, ROOM_KINDS, SHELVES, beside, built, cellMid, comfort, extend, fits, freshNest, pieceById, plots, resale, saleOf, settle, span, worth, type Address, type Nest, type Placed, type Shelf, type Use } from './nestRules';

const R = ROOMS.nest, X = R.x, Y = R.y, Z = R.z, BOOK = { x: BOOK_X, z: CD - 0.2 }, STARS = ['spring', 'summer', 'autumn', 'winter'];
const TV = ['The weather: a chance of everything', 'A cooking show. They burned the cake', 'Island Raceway highlights', 'A film about a very brave penguin', 'News: someone parked a helicopter on the bank'], READ = ['Three chapters, and you did not notice the time', 'A map of old shipwrecks falls out of the book', 'It was the gardener all along'];
/** What is outside a window: garden and trees, the lake and Mount Alba, or the beach. x runs along the wall in metres, y from sill to top. */
function outlook(kind: 'street' | 'alps' | 'sea', x: number, y: number, night: boolean): RGB {
  const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * Math.max(0, Math.min(1, k))) as unknown as RGB, cloud = Math.max(0, Math.sin(x * 2.3 + y * 5) * Math.sin(x * 1.1 - y * 9 + 1)) * 0.8; let c = mix([198, 226, 242], [96, 160, 218], y * 1.1); c = mix(c, [250, 251, 253], y > 0.55 ? cloud : 0);
  if (kind === 'alps') { const top = 0.62 + 0.2 * Math.sin(x * 1.5 + 0.6) + 0.07 * Math.sin(x * 5.3), hill = 0.36 + 0.05 * Math.sin(x * 3.1) + 0.03 * Math.abs(Math.sin(x * 19)); if (y < top) c = y > top - 0.24 - 0.05 * Math.sin(x * 17) ? (Math.sin(x * 9 + y * 14) > 0.1 ? [244, 248, 253] : [196, 212, 232]) : [120, 134, 156]; if (y < hill) c = [52, 92, 66]; if (y < 0.24) c = mix([92, 142, 176], [140, 182, 206], Math.abs(Math.sin(y * 80 + x)) * 0.5); if (y < 0.08) c = [104, 156, 76]; }
  else if (kind === 'sea') { if (y < 0.52) c = mix([38, 176, 186], [24, 96, 158], (y - 0.2) * 3.4); if (y < 0.24 + 0.02 * Math.sin(x * 6)) c = [246, 250, 250]; if (y < 0.21 + 0.02 * Math.sin(x * 6)) c = [240, 220, 176]; if (Math.hypot(((x + 40) % 2.6) - 1.3, (y - 0.56) * 1.6) < 0.06) c = [252, 252, 250]; }
  else { const t = 0.46 + 0.16 * Math.abs(Math.sin(x * 1.9)) + 0.03 * Math.sin(x * 14); if (y < t) c = mix([66, 116, 62], [122, 166, 82], (y - 0.3) * 3 + 0.3 * Math.sin(x * 23) * Math.sin(y * 40)); if (y < 0.3) c = [130, 178, 92]; if (y < 0.36 && y > 0.12 && Math.abs(((x + 40) % 0.22) - 0.11) < 0.07) c = [246, 244, 238]; }
  return night ? [c[0] * 0.1 + 4, c[1] * 0.13 + 7, c[2] * 0.2 + 16] : c;
}
interface Shown { m: InstancedMesh; leaf: Mesh | null; hard: RAPIER.Collider | null }
/** Homes of your own: buying one, adding rooms, painting it, and moving the furniture about by hand. */
export class Nests {
  private at: Address | null = null; private n: Nest | null = null; private shown: Shown[] = []; private shell: Mesh | null = null; private walls: RAPIER.Collider[] = []; private arrange = false;
  private held: { k: string; c: number; turn: number; /** Where it came from, when it is being moved. */ from: Placed | null; s: Shown; to: Placed; ok: boolean } | null = null;
  constructor(private g: Game) {}
  private get all() { return this.g.state.d.nests; }
  owns(id: string) { return id in this.all; }
  /** Homes to buy, for the estate agent's list. */
  list() {
    const g = this.g, gr = el('div', '', { cls: 'grid' }); for (const a of NESTS) { const n = this.all[a.id]; gr.append(el('button', `<b>${a.name}</b><span>${a.about}</span><span>${n ? `${built(n)} of ${a.max} rooms, comfort ${comfort(n)} of 5` : `Up to ${a.max} rooms`}</span><em>${n ? 'Yours. Show the way' : `${cash(a.price)}. Show the way`}</em>`, { cls: 'card' + (n ? ' on' : ''), on: () => { g.menus.close(); g.travel.head({ name: a.name, x: a.x, z: a.z }); g.toast(`The way to ${a.name} is on your map`, 'good'); } })); } return gr;
  }
  /** At the front door. */
  menu(a: Address) {
    const g = this.g, n = this.all[a.id], hot = g.police.wanted.stars > 0, go = () => (hot ? g.toast('Lose the police first', 'bad') : this.enter(a));
    g.menus.choose(a.name, n ? [{ name: 'Go inside', note: `${built(n)} of ${a.max} rooms. Comfort ${comfort(n)} of 5.`, run: go }] : [{ name: 'Look around', note: `${a.about} It has one room and can grow to ${a.max}.`, run: go }, { name: `Buy it for ${cash(a.price)}`, note: 'Comes furnished. Add rooms and change everything inside.', run: () => this.buy(a) }]);
  }
  private buy(a: Address) { const g = this.g; if (this.owns(a.id)) return; if (!g.state.spend(a.price)) return g.toast(`You need ${cash(a.price)}`, 'bad'); this.all[a.id] = freshNest(); if (this.at === a) { this.n = this.all[a.id]; } g.audio.win(); g.hud.big(a.name, 2.6, 'It is yours'); g.life.respect(10); void g.save(); }
  private enter(a: Address) { this.clear(); this.at = a; this.n = this.all[a.id] ?? freshNest(); this.soon = 4; this.g.enterRoom('nest'); }
  /** Builds the rooms while the screen is dark. */
  arrive() { if (this.at) this.build(); }
  /** Seconds in which to have arrived, before the room is taken down again. */
  private soon = 0;

  // Building
  private clear() { for (const s of this.shown) this.drop(s); this.shown = []; if (this.held) this.drop(this.held.s); this.held = null; this.shell?.dispose(); this.shell = null; for (const c of this.walls) this.g.phys.world.removeCollider(c, false); this.walls = []; this.arrange = false; this.at = null; this.n = null; }
  private drop(s: Shown) { this.g.bank.release(s.m); s.leaf?.dispose(); if (s.hard) this.g.phys.world.removeCollider(s.hard, false); }
  private build() {
    const n = this.n!, g = new Geo(), P = this.g.phys, F = FLOORS[n.floor], night = this.g.sky.hour < 6 || this.g.sky.hour > 19, wall = PAINTS[n.wall].rgb as RGB, dark = wall[0] + wall[1] + wall[2] < 330, trim: RGB = dark ? [226, 220, 208] : [250, 248, 243], T = 0.1; this.shell?.dispose(); for (const c of this.walls) P.world.removeCollider(c, false); this.walls = [];
    const hard = (x: number, y: number, z: number, a: number, b: number, c: number) => { this.walls.push(P.box(X + x, Y + y, Z + z, a, b, c)); }, box = (x: number, y: number, z: number, a: number, b: number, c: number, col: RGB, surf: number = SURF.smooth) => { g.surf = surf; g.box(X + x, Y + y, Z + z, a, b, c, col); g.surf = 0; };
    hard(0, -0.5, 0, CW * 1.5, 0.5, CD); hard(0, NH + 0.25, 0, CW * 1.5, 0.25, CD);
    /* a stretch of wall along x or z, from u to v and from low to high */ const run = (along: boolean, line: number, u: number, v: number, lo: number, hi: number, solid = true) => { if (v - u < 0.01) return; const m = (u + v) / 2, h = (v - u) / 2, y = (lo + hi) / 2, k = (hi - lo) / 2; const [x, z, a, c] = along ? [m, line, h, T] : [line, m, T, h]; box(x, y, z, a, k, c, wall); if (solid) hard(x, y, z, a, k, c); if (lo < 0.01) { const [a2, c2] = along ? [h, T + 0.015] : [T + 0.015, h]; box(x, 0.06, z, a2, 0.06, c2, trim); } if (hi > NH - 0.01) { const [a2, c2] = along ? [h, T + 0.03] : [T + 0.03, h]; box(x, NH - 0.04, z, a2, 0.04, c2, trim); } };
    const frame = (along: boolean, line: number, m: number, w: number, lo: number, hi: number, sill: boolean) => { for (const s of [-1, 1]) { const [x, z, a, c] = along ? [m + s * w, line, 0.05, T + 0.03] : [line, m + s * w, T + 0.03, 0.05]; box(x, (lo + hi) / 2, z, a, (hi - lo) / 2 + 0.05, c, trim); } for (const y of sill ? [lo, hi] : [hi]) { const [a, c] = along ? [w + 0.05, T + (y === lo ? 0.08 : 0.03)] : [T + (y === lo ? 0.08 : 0.03), w + 0.05]; box(along ? m : line, y, along ? line : m, a, 0.045, c, trim); } };
    const window = (along: boolean, line: number, m: number, out: number) => { const w = 1.2, lo = 0.85, hi = 2.3; frame(along, line, m, w, lo, hi, true); for (const q of [-0.4, 0.4]) { if (along) box(m + q, (lo + hi) / 2, line, 0.02, (hi - lo) / 2, 0.025, trim); else box(line, (lo + hi) / 2, m + q, 0.025, (hi - lo) / 2, 0.02, trim); } const V = this.at!.view; if (V) { const mirror = along ? -out : out; g.sheet(48, 30, (u, v) => { const a = (u - 0.5) * 2 * w; return { x: X + (along ? m + a * mirror : line + out * 0.05), y: Y + hi - v * (hi - lo), z: Z + (along ? line + out * 0.05 : m + a * mirror) }; }, (p) => outlook(V, (along ? p.x - X - m : p.z - Z - m) + m * 0.7 + line, (p.y - Y - lo) / (hi - lo), night), SURF.glow); } else { g.surf = SURF.view; if (along) g.box(X + m, Y + (lo + hi) / 2, Z + line + out * 0.05, w, (hi - lo) / 2, 0.004, [214, 236, 246]); else g.box(X + line + out * 0.05, Y + (lo + hi) / 2, Z + m, 0.004, (hi - lo) / 2, w, [214, 236, 246]); g.surf = 0; } hard(along ? m : line, (lo + hi) / 2, along ? line : m, along ? w : T, (hi - lo) / 2, along ? T : w);
      /* curtains */ for (const s of [-1, 1]) { const C: RGB = dark ? [214, 200, 176] : [Math.min(255, wall[0] * 0.92), Math.min(255, wall[1] * 0.9), Math.min(255, wall[2] * 0.88)], inn = -out * (T + 0.09); for (const f of [false, true]) g.sheet(18, 2, (u, v) => { const q = f ? 1 - u : u, a = s * (w - 0.04) + (q - 0.5) * 0.42, d = inn + Math.sin(q * 26) * 0.028; return { x: X + (along ? m + a : line + d), y: Y + 2.44 - v * 2.36, z: Z + (along ? line + d : m + a) }; }, () => C, SURF.cloth); } const e = -out * (T + 0.09); if (along) box(m, 2.46, line + e, w + 0.3, 0.014, 0.014, [120, 96, 70]); else box(line + e, 2.46, m, 0.014, 0.014, w + 0.3, [120, 96, 70]); };
    for (let c = 0; c < 6; c++) if (n.rooms[c]) {
      const m = cellMid(c), wet = n.rooms[c] === 'bathroom', kind = wet ? 'tiles' : F.kind, tone: RGB = wet ? [214, 222, 220] : (F.rgb as RGB), q = (a: number, b: number, y: number) => ({ x: X + m.x + a * (CW / 2), y: Y + y, z: Z + m.z + b * (CD / 2) }); g.surf = SURF[kind]; g.quad(q(-1, 1, 0.004), q(1, 1, 0.004), q(1, -1, 0.004), q(-1, -1, 0.004), tone); g.surf = SURF.smooth; g.quad(q(-1, -1, NH), q(1, -1, NH), q(1, 1, NH), q(-1, 1, NH), [246, 244, 238]); g.surf = 0;
      g.cyl(X + m.x, Y + NH - 0.09, Z + m.z, 0.24, 0.27, 0.05, trim, { seg: 28 }); g.surf = SURF.glow; g.cyl(X + m.x, Y + NH - 0.1, Z + m.z, 0.22, 0.22, 0.02, [255, 226, 180], { seg: 28 }); g.surf = 0;
      for (const [along, dir] of [[true, 1], [true, -1], [false, 1], [false, -1]] as [boolean, number][]) {
        const line = along ? m.z + (dir * CD) / 2 : m.x + (dir * CW) / 2, mid = along ? m.x : m.z, half = (along ? CW : CD) / 2, next = beside(c).find((d) => { const o = cellMid(d); return along ? o.x === m.x && Math.sign(o.z - m.z) === dir : o.z === m.z && Math.sign(o.x - m.x) === dir; });
        if (next != null && n.rooms[next]) { if (next < c) continue; const w = 0.95; run(along, line, mid - half, mid - w, 0, NH); run(along, line, mid + w, mid + half, 0, NH); run(along, line, mid - w, mid + w, 2.25, NH); frame(along, line, mid, w, 0, 2.25, false); }
        else if (c === 1 && along && dir === 1) { run(true, line, mid - half, mid - 0.5, 0, NH); run(true, line, mid + 0.5, mid + half, 0, NH); run(true, line, mid - 0.5, mid + 0.5, 2.1, NH); frame(true, line, mid, 0.5, 0, 2.1, false); box(mid, 1.05, line, 0.47, 1.05, 0.03, [92, 62, 44], SURF.planks); for (const y of [0.6, 1.5]) box(mid, y, line - 0.035, 0.32, y > 1 ? 0.38 : 0.36, 0.006, [108, 74, 52], SURF.planks); g.surf = SURF.chrome; g.ball(X + mid + 0.38, Y + 1.02, Z + line - 0.08, 0.03, 0.03, 0.03, [214, 176, 92], { seg: 10 }); g.surf = 0; hard(mid, 1.05, line, 0.5, 1.05, 0.05); box(mid, 0.012, line - 0.55, 0.45, 0.012, 0.28, [96, 78, 62], SURF.cloth);
          /* the home book, on a small shelf by the door */ box(BOOK.x, 1.05, line - 0.2, 0.3, 0.02, 0.13, [150, 108, 72], SURF.planks); box(BOOK.x, 1.095, line - 0.2, 0.15, 0.025, 0.1, [38, 104, 116]); box(BOOK.x, 1.122, line - 0.2, 0.1, 0.003, 0.06, [232, 204, 130]); }
        else { run(along, line, mid - half, mid - 1.2, 0, NH); run(along, line, mid + 1.2, mid + half, 0, NH); run(along, line, mid - 1.2, mid + 1.2, 0, 0.85); run(along, line, mid - 1.2, mid + 1.2, 2.3, NH); window(along, line, mid, dir); }
      }
    }
    this.shell = g.mesh('nest', this.g.scene, this.g.mats.world); this.shell.receiveShadows = true; this.shell.freezeWorldMatrix(); for (const s of this.shown) this.drop(s); this.shown = n.items.map((i) => this.show(i));
  }
  private show(i: Placed, solid = true): Shown {
    const g = this.g, p = pieceById(i.k)!, c = p.dye ? i.c : 0, rgb = DYES[c].rgb as RGB, m = g.bank.instance(`nest:${i.k}:${c}`, (q) => void drawPiece(i.k, rgb, q)), l = drawPiece(i.k, rgb, new Geo()); l?.stand(X, Z); const s: Shown = { m, leaf: l ? l.mesh('nestleaf', g.scene, g.mats.leaf) : null, hard: null }; this.put(s, i, 0); if (solid && !p.on) { const [a, b] = span(p, i.r); s.hard = g.phys.box(X + i.x, Y + p.h / 2, Z + i.z, a - 0.02, p.h / 2, b - 0.02); } return s;
  }
  private put(s: Shown, i: Placed, lift: number) { for (const m of [s.m, s.leaf]) if (m) { m.position.set(X + i.x, Y + lift, Z + i.z); m.rotation.y = (i.r * Math.PI) / 2; } }

  // Living in it
  private get me() { const p = this.g.player.pos; return { x: p.x - X, z: p.z - Z }; }
  /** What E does where you stand. */
  option(): { text: string; run: () => void } | null {
    const n = this.n, a = this.at; if (!n || !a) return null; const me = this.me, h = this.held; if (h) { const p = pieceById(h.k)!; return { text: h.ok ? `Put the ${p.name.toLowerCase()} here` : `The ${p.name.toLowerCase()} does not fit here`, run: () => this.set() }; }
    if (Math.hypot(me.x - BOOK.x, me.z - BOOK.z + 0.4) < 1) return this.owns(a.id) ? { text: 'Open the home book', run: () => this.book() } : { text: `Buy ${a.name} for ${cash(a.price)}`, run: () => this.buy(a) };
    const i = this.closest(); if (i < 0) return null; const p = pieceById(n.items[i].k)!; if (this.arrange) return { text: `Change the ${p.name.toLowerCase()}`, run: () => this.change(i) }; return p.use ? { text: p.text!, run: () => this.use(p.use!) } : null;
  }
  /** The piece in reach. When not rearranging, only the ones that do something. */
  private closest() { const n = this.n!, me = this.me, yaw = this.g.player.yaw; let best = -1, bd = 1.1; n.items.forEach((q, i) => { const p = pieceById(q.k)!; if (!this.arrange && !p.use) return; const [a, b] = span(p, q.r), dx = Math.max(0, Math.abs(me.x - q.x) - a), dz = Math.max(0, Math.abs(me.z - q.z) - b), L = Math.hypot(q.x - me.x, q.z - me.z) || 1, face = ((q.x - me.x) * Math.sin(yaw) + (q.z - me.z) * Math.cos(yaw)) / L, d = Math.hypot(dx, dz) + (1 - face) * 0.35 + (p.on === 'rug' ? 0.5 : 0); if (d < bd) { bd = d; best = i; } }); return best; }
  private use(u: Use) {
    const g = this.g, l = g.state.d.life, t = (s: string) => g.toast(s, 'good'), pick = (o: string[]) => t(o[Math.floor(Math.random() * o.length)]), well = (n: number, s: string) => { g.player.health = Math.min(100, g.player.health + n); g.player.stamina = 1; g.audio.check(); t(s); };
    switch (u) {
      case 'sleep': return g.sleep(); case 'wear': return g.menus.wardrobe(false); case 'eat': return well(25, 'A little better'); case 'cook': return well(100, 'That smells wonderful'); case 'rest': return well(15, 'You put your feet up for a minute'); case 'tv': return pick(TV); case 'read': return pick(READ); case 'fire': return well(10, 'Warm through'); case 'wash': return well(100, 'Fresh and clean'); case 'fish': g.audio.click(); return t('The fish come up to eat'); case 'desk': return g.lifeMenus.estate();
      case 'music': g.life.dance(); return t('You put on a record. Move to stop dancing'); case 'stars': return t(g.sky.hour > 19.5 || g.sky.hour < 5.5 ? (g.sky.wet > 0.2 ? 'Too cloudy to see much tonight' : `The ${STARS[g.sky.season] ?? 'summer'} stars are out, and a ringed planet`) : 'Better after dark');
      case 'piano': [523, 659, 784, 988, 880, 784, 659, 740, 784].forEach((f, i) => setTimeout(() => g.audio.beep(f / 2, 0.35), i * 260)); return t('You play a tune you half remember'); case 'arcade': return g.life.play(new Timing('Star Hopper', 5, 0.8, 0.17, 3), (ok) => { if (ok) g.audio.win(); g.toast(ok ? 'New high score' : 'Game over', ok ? 'good' : 'info'); }); case 'pool': return g.life.play(new Timing('Pool', 5, 0.8, 0.16, 3), (ok) => { if (ok && ready(l, 'homepool')) { waitFor(l, 'homepool', 12); g.life.respect(3); } g.toast(ok ? 'You clear the table' : 'The white goes down', ok ? 'good' : 'info'); });
      case 'run': case 'lift': return g.life.spot('nest', u, '', { x: 0, z: 0 })?.run();
    }
  }

  // The home book
  private book() {
    const g = this.g, n = this.n!, a = this.at!, free = plots(n), more = built(n) < a.max && free.length > 0;
    g.menus.choose(`${a.name}: comfort ${comfort(n)} of 5`, [{ name: 'Buy furniture', note: `${PIECES.length} things in ${SHELVES.length} groups. You have ${n.items.length} of ${MOST}.`, run: () => this.shop() }, { name: this.arrange ? 'Finish rearranging' : 'Rearrange', note: this.arrange ? 'Go back to using your things.' : 'Walk up to anything to move, recolour or sell it.', run: () => { this.arrange = !this.arrange; g.toast(this.arrange ? 'Walk up to something and press E to change it' : 'All settled', 'info'); } }, { name: more ? `Add a room (${cash(a.room)})` : 'No space for more rooms', note: `${built(n)} of ${a.max} rooms built.`, run: () => (more ? this.where() : g.toast('This home is as big as it can be', 'info')) }, { name: `Paint the walls (${cash(PAINT_COST)})`, note: `Now ${PAINTS[n.wall].name.toLowerCase()}.`, run: () => this.swatches('Walls', PAINTS, n.wall, (i) => this.redo(() => { n.wall = i; })) }, { name: `Lay a new floor (${cash(PAINT_COST)})`, note: `Now ${FLOORS[n.floor].name.toLowerCase()}.`, run: () => this.swatches('Floors', FLOORS, n.floor, (i) => this.redo(() => { n.floor = i; })) }, { name: `Sell this home for ${cash(saleOf(a, n))}`, note: `The furniture in it cost ${cash(worth(n))}.`, run: () => this.sell() }]);
  }
  private sell() { const g = this.g, a = this.at!, v = saleOf(a, this.n!); g.menus.choose(`Sell ${a.name}?`, [{ name: `Yes, sell it for ${cash(v)}`, note: 'Everything inside goes with it.', run: () => { delete this.all[a.id]; g.state.earn(v); g.audio.cash(); void g.save(); g.leaveRoom(); } }, { name: 'Keep it', note: 'Go back to the book.', run: () => this.book() }]); }
  private redo(f: () => void) { const g = this.g; if (!g.state.spend(PAINT_COST)) return g.toast('Not enough money', 'bad'); f(); g.audio.cash(); this.build(); void g.save(); }
  private swatches(title: string, list: { name: string; rgb: number[] }[], now: number, pick: (i: number) => void) { const m = this.g.menus, gr = el('div', '', { cls: 'grid' }); list.forEach((q, i) => gr.append(el('button', `<i style="display:block;height:44px;border-radius:8px;margin-bottom:8px;background:rgb(${q.rgb})"></i><b>${q.name}</b>`, { cls: 'card' + (i === now ? ' on' : ''), on: () => { m.close(); if (i !== now) pick(i); } }))); m.shell(title, gr); }
  private where() { const g = this.g, n = this.n!; g.menus.choose('Where should it go?', plots(n).map((c) => ({ name: `At the ${PLOT[c]}`, note: `Next to the ${beside(c).filter((d) => n.rooms[d]).map((d) => (n.rooms[d] === 'living' ? 'living room' : ROOM_KINDS.find((k) => k.id === n.rooms[d])!.name.toLowerCase())).join(' and the ')}.`, run: () => this.kind(c) }))); }
  private kind(c: number) { const g = this.g, a = this.at!; g.menus.choose('What kind of room?', ROOM_KINDS.map((k) => ({ name: k.name, note: k.about, run: () => { if (!g.state.spend(a.room)) return g.toast('Not enough money', 'bad'); g.audio.click(); void g.hud.fade('', k.name, 'The builders are in', () => { const back = extend(this.n!, c, k.id); if (back) { g.state.earn(back); g.toast(`Furniture in the way went back to the shop for ${cash(back)}`, 'info'); } this.build(); g.audio.win(); void g.save(); }, 900); } }))); }
  private shop(s?: Shelf) {
    const g = this.g; if (this.n!.items.length >= MOST) return g.toast('There is no room for anything else', 'bad'); if (!s) return g.menus.choose('Furniture', SHELVES.map((q) => ({ name: q, note: PIECES.filter((p) => p.shelf === q).map((p) => p.name.toLowerCase()).slice(0, 4).join(', ') + ' and more', run: () => this.shop(q) })));
    g.menus.choose(s, PIECES.filter((p) => p.shelf === s).map((p) => ({ name: p.name, note: `${cash(p.price)}. You pay when you put it down.`, run: () => (g.state.money < p.price ? g.toast('Not enough money', 'bad') : p.dye ? this.swatches(p.name, DYES, -1, (c) => this.hold(p.id, c, null)) : this.hold(p.id, 0, null)) })));
  }
  private change(i: number) {
    const g = this.g, n = this.n!, q = n.items[i], p = pieceById(q.k)!; const off = () => { n.items.splice(i, 1); this.drop(this.shown.splice(i, 1)[0]); }, again = { ...q, r: (q.r + 1) % 4 };
    g.menus.choose(p.name, [{ name: 'Move it', note: 'Carry it and put it down somewhere else.', run: () => { off(); this.hold(q.k, q.c, q); } }, ...(p.on === 'wall' ? [] : [{ name: 'Turn it', note: 'A quarter turn.', run: () => { if (!fits(n, again, i)) return g.toast('There is no room to turn it here', 'bad'); off(); n.items.push(again); this.shown.push(this.show(again)); void g.save(); } }]), ...(p.dye ? [{ name: 'Change the colour', note: 'Free.', run: () => this.swatches(p.name, DYES, q.c, (c) => { off(); const t = { ...q, c }; n.items.push(t); this.shown.push(this.show(t)); void g.save(); }) }] : []), { name: q.f ? 'Give it away' : `Sell it for ${cash(resale(q))}`, note: q.f ? 'It came with the home, so the shop pays nothing.' : 'Half of what it cost.', run: () => { off(); g.state.earn(resale(q)); g.audio.cash(); void g.save(); } }]);
  }
  private hold(k: string, c: number, from: Placed | null) { this.cancel(); const to = settle(this.n!, k, this.me, this.g.player.yaw, 0, c); this.held = { k, c, turn: 0, from, s: this.show(to, false), to, ok: false }; this.g.toast('Walk to where you want it. R turns it, F puts it back.', 'info'); }
  private set() {
    const g = this.g, h = this.held!, n = this.n!, p = pieceById(h.k)!; if (!h.ok) return g.toast('Not enough space there', 'bad'); if (!h.from && !g.state.spend(p.price)) { this.cancel(); return g.toast('Not enough money', 'bad'); } this.drop(h.s); this.held = null; if (h.from?.f) h.to.f = 1; n.items.push(h.to); this.shown.push(this.show(h.to)); if (h.from) g.audio.click(); else g.audio.cash(); void g.save();
  }
  private cancel() { const h = this.held; if (!h) return; this.drop(h.s); this.held = null; if (h.from) { this.n!.items.push(h.from); this.shown.push(this.show(h.from)); } }
  update() {
    if (!this.at) return; const g = this.g; if (g.inside?.room.id !== 'nest') { this.soon -= 1 / 60; if (this.soon <= 0) { this.cancel(); this.clear(); } return; } this.soon = 0; const h = this.held; if (!h) return; if (g.input.hit('enter')) return this.cancel(); if (g.input.hit('flip')) h.turn = (h.turn + 1) % 4;
    const me = this.me, p = pieceById(h.k)!, [a, b] = span(p, h.to.r); h.to = settle(this.n!, h.k, me, g.player.yaw, h.turn, h.c); h.ok = fits(this.n!, h.to) && (!!p.on || Math.abs(me.x - h.to.x) > a + 0.28 || Math.abs(me.z - h.to.z) > b + 0.28); this.put(h.s, h.to, h.ok ? 0.03 : 0.35);
  }
}

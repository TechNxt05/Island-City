import { buildClinic } from '../world/clinics';
import type { Game } from '../game/game';
import { Statics } from '../world/statics';
import { Spacing } from '../world/spacing';
import { heightAt } from '../world/terrain';
import { rng } from '../core/math';
import { Kit } from '../resort/kit';
import { SURF } from '../gfx/surface';
import { boulder, finish, mossy, raise, water } from './raise';
import { DEW, MERE, MIR, MIRABEL, built, darkwood, desert, jungle, mereAt, mirHeight, onPath } from './mirabel';
import { arena, longWall, pharos, pyramid, serpent, treasury } from './ancient';
import { dewdrop, harbour, loop, twine } from './fabulous';
import { castle, skyhold } from './thornwick';

const wx = (x: number) => MIR.x + x, wz = (z: number) => MIR.z + z;
/** Trees, flowers and rocks, each where it belongs. */
function* planting(s: Statics, density: number): Generator<null> {
  const r = rng(37), room = new Spacing(12), H = (x: number, z: number) => heightAt(wx(x), wz(z)), slope = (x: number, z: number) => Math.hypot(H(x + 2, z) - H(x - 2, z), H(x, z + 2) - H(x, z - 2)) / 4, busy = (x: number, z: number, m: number) => onPath(x, z, m) || built(x, z, 5) || mereAt(x, z) < 1.1 || Math.hypot(x - DEW.shore.x, z - DEW.shore.z) < 13, tree = (kind: Parameters<Statics['grow']>[0], x: number, z: number, h: number, gap: number, trunk: number) => { if (room.take(wx(x), wz(z), gap)) s.grow(kind, wx(x), H(x, z) - 0.25, wz(z), h, trunk); };
  /* palms along the harbour road */ for (let z = 268; z < 372; z += 13) for (const e of [-1, 1]) if (!busy(e * 7.6, z, 1.5) && Math.abs(z - 330) > 9) tree('palm', e * 7.6, z, 8.5, 6, 0.3);
  for (let i = 0; i < 4400 * density; i++) {
    if (i % 20 === 19) yield null; const x = (r() - 0.5) * 880, z = (r() - 0.5) * 880, h = H(x, z); if (h < 1.9 || busy(x, z, 2.6)) continue; const sl = slope(x, z), k = r(), d = desert(x, z); if (sl > 1.1) continue; if (d > 0.35) { if (k < 0.022) tree('palm', x, z, 6 + r() * 4, 9, 0.3); continue; } if (h < 4) { if (sl < 0.4 && k < 0.4) tree('palm', x, z, 7 + r() * 4, 7, 0.3); continue; }
    if (darkwood(x, z) > 0.4) { tree(k < 0.12 ? 'ancient' : k < 0.8 ? 'pine' : 'oak', x, z, k < 0.12 ? 17 + r() * 5 : 12 + r() * 9, k < 0.12 ? 9 : 5, 0.4); continue; } if (jungle(x, z) > 0.4) { tree(k < 0.08 ? 'ancient' : k < 0.72 ? 'jungle' : k < 0.86 ? 'palm' : 'banana', x, z, k < 0.08 ? 16 + r() * 5 : k < 0.86 ? 11 + r() * 7 : 3, 5.6, 0.4); continue; } if (k < 0.34) tree(k < 0.04 ? 'sakura' : k < 0.08 ? 'maple' : k < 0.11 ? 'palm' : 'oak', x, z, 7 + r() * 6, 8, 0.35);
  }
  for (let i = 0; i < 2600 * density; i++) { if (i % 60 === 59) yield null; const x = (r() - 0.5) * 860, z = (r() - 0.5) * 860, h = H(x, z); if (h < 3 || onPath(x, z, 0.5) || built(x, z, 2) || mereAt(x, z) < 1.12 || desert(x, z) > 0.3 || slope(x, z) > 1.1 || !room.take(wx(x), wz(z), 1.25)) continue; const k = r(), j = jungle(x, z) > 0.4, dw = darkwood(x, z) > 0.4; s.grow(dw ? 'fern' : j ? (k < 0.4 ? 'fern' : k < 0.7 ? 'banana' : 'paradise') : k < 0.5 ? 'hibiscus' : k < 0.7 ? 'lupin' : 'shrub', wx(x), h - 0.05, wz(z), 0.85 + r() * 0.6); }
  const red = mossy([186, 104, 78], 0), grey = mossy([112, 110, 106], 1); for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 760, z = (r() - 0.5) * 760, q = 0.6 + r() * 1.7; if (H(x, z) < 1 || busy(x, z, 3)) continue; boulder(s, wx(x), H(x, z) + q * 0.1, wz(z), q * 1.4, q * 0.9, q * 1.1, desert(x, z) > 0.4 ? red : grey, i * 1.7); } void mirHeight;
}
/** Mirabilia: the land, its wonders old and new, then everything that grows. */
export function* buildMirabel(g: Game): Generator<null> {
  yield* raise(g, MIRABEL); const s = new Statics(g.phys), k = new Kit(s, MIR.x, 0, MIR.z); water(k, MERE, [44, 78, 84]); void SURF;
  yield* arena(k, s); yield* pyramid(k, s); for (const f of [() => serpent(k), () => treasury(k), () => pharos(k), () => harbour(k)]) { f(); yield null; } yield* longWall(k); yield* twine(k, s); yield* loop(k, s); yield* dewdrop(k, g, s); yield* castle(k, s); yield* skyhold(k, s); buildClinic(s, 'mir'); yield null; yield* planting(s, g.preset.trees); yield* finish(g, s);
}

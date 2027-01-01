import { noise, pick, rng, smooth } from '../core/math';
import { ALBA, PADS, PEAK, RUNWAY, onDrive } from './layout';
import { onParade } from './roads';
import { onBridge } from './bridge';
import { onSpan } from './crossings';
import { pisteAt } from './winter';
import { heightAt, slopeAt, surfaceAt } from './terrain';
import type { Statics } from './statics';
import { Spacing } from './spacing';
import { plotAt } from './country';
import { sandy } from './ground';

const PINES = ['nature/tree_pineRoundA', 'nature/tree_pineRoundC', 'nature/tree_pineTallA', 'nature/tree_pineTallB', 'nature/tree_pineTallC', 'nature/tree_pineDefaultA'];
const LEAFY = ['nature/tree_default', 'nature/tree_oak', 'nature/tree_oak_dark', 'nature/tree_detailed', 'nature/tree_fat', 'nature/tree_simple'];
const PALMS = ['nature/tree_palm', 'nature/tree_palmBend', 'nature/tree_palmTall', 'nature/tree_palmDetailedTall'];

export function buildNature(s: Statics, density: number) {
  const r = rng(2024), room = new Spacing(9); let trees = 0;
  const free = (x: number, z: number, m: number) => {
    if ((z < -540 && pisteAt(x, z).d < 13) || plotAt(x, z, 2.5) || onParade(x, z, 3) || onBridge(x, z, 9) || onSpan(x, z, 9) || onDrive(x, z, 7)) return false; for (const p of PADS) if (Math.abs(x - p.x) < p.hx + 8 && Math.abs(z - p.z) < p.hz + 8) return false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (surfaceAt(x + a * m, z + b * m)) return false;
    return true;
  };
  const tree = (n: string, x: number, z: number, h: number, sc: number) => {
    s.model(n, { x, y: h - 0.1, z, yaw: r() * 6.28, s: sc }, { far: 'none', collide: 'trunk' }); trees++;
  };
  const tries = Math.round(24000 * density);
  for (let i = 0; i < tries; i++) {
    const x = (r() * 2 - 1) * 900, z = (r() * 2 - 1) * 900, h = heightAt(x, z); if (h < 2.2 || h > 88) continue;
    const forest = smooth(-300, -430, x) * smooth(-150, -300, z), mount = 1 - smooth(PEAK.r * 0.7, PEAK.r * 1.3, Math.hypot(x - PEAK.x, z - PEAK.z)) + 1.5 * (1 - smooth(ALBA.r * 0.8, ALBA.r * 1.45, Math.hypot(x - ALBA.x, z - ALBA.z))) * smooth(66, 44, h), sl = slopeAt(x, z), clump = smooth(0.38, 0.62, noise(x / 55 + 3, z / 55));
    const south = z > 600;
    if (south && h < 6.5) { if (r() < 0.1 && free(x, z, 9) && room.take(x, z, 6)) tree(pick(r, PALMS), x, z, h, 6 + r() * 2.5); continue; }
    const p = forest * 0.75 + mount * 0.42 * (1 - smooth(55, 85, h)) + (1 - forest) * (1 - mount) * 0.9 * clump;
    if (sl > 0.75 || r() > p || !free(x, z, 9)) continue;
    if (x < -470 && x > RUNWAY.x - 60 && z > -330 && z < 640) continue; // clear flight path
    const wild = forest + mount > 0.4; if (!room.take(x, z, wild ? 3.6 : 5.2)) continue;
    if (wild) tree(pick(r, PINES), x, z, h, 5.5 + r() * 4); else { const n = pick(r, LEAFY); /* only palms stand in sand */ tree(sandy(x, z, h) ? PALMS[Math.round(Math.abs(x)) % 4] : n, x, z, h, 5 + r() * 3); }
  }
  for (let i = 0; i < 2600 * density; i++) {
    const x = (r() * 2 - 1) * 900, z = (r() * 2 - 1) * 900, h = heightAt(x, z); if (h < 3 || !free(x, z, 6) || (h > 30 && Math.hypot(x - ALBA.x, z - ALBA.z) < 250)) continue; const k = r();
    if (!room.take(x, z, h > 40 || k < 0.12 ? 3.2 : 1.8)) continue; if (h > 40 || k < 0.12) { const sc = 3 + r() * 5; s.model(pick(r, ['nature/rock_largeA', 'nature/rock_largeB', 'nature/rock_largeC', 'nature/rock_largeD', 'nature/rock_tallA', 'nature/rock_tallB']), { x, y: h - 0.4, z, yaw: r() * 6, s: sc }, { far: 'none', collide: true, shrink: 0.7 }); }
    else if (sandy(x, z, h)) continue;
    else if (k < 0.5) s.model(pick(r, ['nature/plant_bush', 'nature/plant_bushDetailed', 'nature/plant_bushLarge']), { x, y: h, z, yaw: r() * 6, s: 4 + r() * 2 }, { far: 'none' });
    else s.model(pick(r, ['nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA', 'nature/grass_large', 'nature/grass', 'nature/mushroom_redGroup']), { x, y: h, z, yaw: r() * 6, s: 4 }, { far: 'none' });
  }
  // Sea floor.
  for (let i = 0; i < 700; i++) { const a = r() * 6.28, d = 880 + r() * 330, x = Math.cos(a) * d, z = Math.sin(a) * d, h = heightAt(x, z); if (h > -5) continue; const k = r(); if (k < 0.35) s.model(pick(r, ['nature/rock_largeA', 'nature/rock_largeC', 'nature/rock_tallD']), { x, y: h - 0.5, z, yaw: a * 9, s: 4 + r() * 6 }, { far: 'none', collide: true, shrink: 0.7, tint: [150, 180, 175] }); else s.model(k < 0.7 ? 'nature/plant_bushLarge' : 'nature/grass_large', { x, y: h, z, yaw: a * 5, s: 5 + r() * 6 }, { far: 'none', tint: k < 0.5 ? [255, 130, 170] : k < 0.6 ? [255, 190, 120] : [130, 220, 170] }); }
  // Crop fields between the city and the south road.
  for (let a = 0; a < 16; a++) for (let b = 0; b < 9; b++) { const x = 80 + a * 6 - 40 * 0, z = 480 + b * 7; if (free(x, z, 7)) s.model(b < 5 ? 'nature/crops_wheatStageB' : 'nature/crops_cornStageC', { x, y: heightAt(x, z), z, s: 6 }, { far: 'none' }); }
  return trees;
}

import type { RGB } from '../gfx/geo';
import { DEFS } from './vehicleDefs';

export type Wheel = 'round' | 'sport' | 'thin' | 'yoke' | 'formula' | 'truck' | 'aero' | 'stick' | 'none';
export type Layout = 'car' | 'wide' | 'truck' | 'racer' | 'cockpit' | 'helm' | 'tractor';
export type Cluster = 'twin' | 'digital' | 'neon' | 'race' | 'retro' | 'trio' | 'flight' | 'six' | 'deep' | 'sea';
export type Centre = 'map' | 'radio' | 'pods' | 'police' | 'meter' | 'sonar' | 'engine' | 'medic' | 'fire' | 'work' | 'none';
export type Extra = 'wood' | 'stars' | 'glow' | 'dice' | 'beads' | 'laptop' | 'handles' | 'clipboard' | 'cup' | 'cage' | 'compass' | 'flask' | 'plaid' | 'harness' | 'quilt' | 'brass' | 'pine' | 'tablet' | 'flowers' | 'handset' | 'levers' | 'champagne';
/** How one kind of cabin is fitted out. Colours are the dashboard's top, its lower part and the doors, the seats, their second colour, the roof lining, and the metal or wood trim. */
export interface Theme { name: string; top: RGB; low: RGB; seat: RGB; seat2: RGB; roof: RGB; trim: RGB; /** Trim finish: painted, chrome, brushed metal or lacquer. */ shine: 'plain' | 'chrome' | 'alloy' | 'gloss'; glow: string; /** Instrument face, its marks and its needle. */ face: [string, string, string]; wheel: Wheel; layout: Layout; cluster: Cluster; centre: Centre; extra: Extra[] }
const T = (name: string, layout: Layout, wheel: Wheel, cluster: Cluster, centre: Centre, c: [RGB, RGB, RGB, RGB, RGB, RGB], shine: Theme['shine'], glow: string, face: Theme['face'], extra: Extra[] = []): Theme => ({ name, layout, wheel, cluster, centre, top: c[0], low: c[1], seat: c[2], seat2: c[3], roof: c[4], trim: c[5], shine, glow, face, extra });
const K: RGB = [34, 34, 38];
/** One theme for each vehicle that is steered from inside. */
export const THEMES: Record<string, Theme> = {
  sedan: T('City grey', 'car', 'round', 'twin', 'map', [[58, 60, 66], [104, 106, 112], [92, 98, 110], [128, 134, 146], [196, 196, 192], [150, 154, 160]], 'alloy', '#9fd0ff', ['#14171c', '#f2f4f7', '#ff5a3c'], ['cup']),
  estate: T('Oak and linen', 'car', 'round', 'twin', 'map', [[76, 62, 50], [178, 160, 134], [198, 182, 156], [150, 128, 100], [226, 218, 202], [146, 98, 58]], 'gloss', '#ffd9a0', ['#201a14', '#fbf1df', '#e8862e'], ['wood', 'cup', 'pine']),
  ladybird: T('Poppy field', 'car', 'round', 'retro', 'radio', [[150, 24, 30], [244, 236, 226], [196, 34, 40], [30, 28, 32], [246, 240, 232], [30, 28, 32]], 'gloss', '#ffb0a0', ['#fbf4ea', '#221a1a', '#d8282e'], ['flowers']),
  bumble: T('Honeycomb', 'car', 'thin', 'twin', 'map', [[58, 44, 26], [250, 220, 140], [244, 188, 50], [46, 38, 30], [252, 240, 206], [240, 180, 50]], 'gloss', '#ffd97a', ['#2a2014', '#fff0c8', '#ffb400'], ['cup', 'flowers']),
  hopper: T('Lily pond', 'wide', 'sport', 'digital', 'map', [[30, 74, 52], [190, 222, 180], [70, 148, 88], [236, 240, 214], [214, 232, 210], [236, 180, 190]], 'plain', '#a8f0b0', ['#0e2418', '#e6ffe0', '#ff9ab0'], ['handles', 'cup']),
  tabby: T('Basket by the fire', 'car', 'thin', 'retro', 'radio', [[120, 66, 34], [246, 222, 190], [222, 130, 62], [250, 236, 216], [250, 240, 224], [200, 170, 120]], 'chrome', '#ffc890', ['#fff4e2', '#4a2a18', '#e06a2a'], ['plaid', 'beads']),
  hatch: T('Lemon pop', 'car', 'sport', 'digital', 'map', [[40, 42, 48], [232, 234, 236], [54, 56, 62], [250, 204, 46], [70, 72, 78], [250, 204, 46]], 'gloss', '#ffd23c', ['#10131a', '#ffffff', '#ffd23c'], ['tablet', 'glow']),
  sports: T('Red corsa', 'car', 'sport', 'twin', 'pods', [[30, 28, 30], [44, 42, 44], [176, 30, 36], [36, 34, 36], [40, 38, 40], [172, 176, 182]], 'alloy', '#ff4a3c', ['#ffd34a', '#1a1412', '#d3202a'], ['quilt']),
  muscle: T('Black vinyl 70', 'car', 'thin', 'retro', 'pods', [[28, 28, 30], [40, 38, 38], [36, 34, 34], [228, 224, 214], [34, 34, 36], [206, 210, 216]], 'chrome', '#ff9a3c', ['#14100c', '#ff9a3c', '#ffffff'], ['dice']),
  gtr: T('Midnight tuner', 'car', 'sport', 'neon', 'pods', [[26, 26, 34], [40, 38, 52], [44, 42, 56], [126, 60, 214], [30, 30, 38], [70, 72, 84]], 'gloss', '#b25cff', ['#0b0714', '#e9dcff', '#ff3cc8'], ['glow', 'harness', 'tablet']),
  limo: T('Regent walnut', 'car', 'round', 'twin', 'map', [[58, 36, 26], [226, 212, 186], [238, 226, 202], [206, 186, 152], [30, 28, 40], [122, 68, 34]], 'gloss', '#ffd596', ['#f6efdf', '#33241a', '#8a2f1c'], ['wood', 'stars', 'quilt', 'champagne', 'glow']),
  wedge: T('Vector lab', 'wide', 'yoke', 'neon', 'map', [[22, 26, 32], [48, 56, 66], [40, 46, 54], [32, 214, 226], [26, 30, 36], [66, 78, 90]], 'gloss', '#2fe6f4', ['#04121a', '#c8fbff', '#2fe6f4'], ['glow', 'stars']),
  hyper: T('Carbon and gold', 'wide', 'yoke', 'race', 'map', [[24, 24, 26], [36, 36, 40], [30, 30, 34], [206, 160, 72], [22, 22, 24], [206, 160, 72]], 'chrome', '#ffc45a', ['#08080a', '#ffe9c2', '#ffb02e'], ['glow', 'harness', 'quilt']),
  suv: T('Trail orange', 'car', 'round', 'digital', 'map', [[52, 56, 54], [84, 90, 86], [70, 76, 74], [224, 112, 40], [150, 152, 146], [224, 112, 40]], 'plain', '#ff9440', ['#12160f', '#f4f6ee', '#ff7a2a'], ['handles', 'flask']),
  cruiser: T('Expedition tan', 'car', 'thin', 'trio', 'radio', [[86, 78, 60], [142, 126, 94], [156, 104, 62], [106, 70, 44], [204, 194, 170], [92, 98, 82]], 'plain', '#ffe0a0', ['#1c2018', '#f1ead2', '#e8902e'], ['compass', 'handles', 'handset', 'flask']),
  suvlux: T('White lounge', 'wide', 'round', 'digital', 'map', [[206, 206, 202], [236, 234, 228], [242, 238, 230], [184, 158, 124], [246, 244, 240], [186, 142, 96]], 'gloss', '#bfe4ff', ['#0e1216', '#ffffff', '#6cc5ff'], ['wood', 'glow', 'flowers', 'quilt']),
  pickup: T('Saddle leather', 'car', 'round', 'trio', 'radio', [[62, 44, 34], [122, 82, 52], [150, 92, 50], [212, 190, 156], [196, 184, 164], [186, 148, 92]], 'alloy', '#ffcf8a', ['#1a120c', '#ffeecb', '#ff7a30'], ['plaid', 'cup', 'handset']),
  van: T('Workshop blue', 'truck', 'truck', 'trio', 'work', [[56, 64, 76], [88, 98, 112], [48, 76, 122], [66, 72, 82], [206, 206, 202], [120, 126, 134]], 'plain', '#cfe4ff', ['#161a20', '#eef3f8', '#ffb23c'], ['clipboard', 'cup']),
  flatbed: T('Long haul red', 'truck', 'truck', 'trio', 'radio', [[60, 28, 26], [128, 44, 38], [116, 36, 34], [210, 196, 168], [150, 60, 50], [214, 216, 220]], 'chrome', '#ffc28a', ['#1a0d0b', '#ffe8cc', '#ff5a30'], ['handset', 'quilt', 'beads', 'cup']),
  delivery: T('Parcel green', 'truck', 'truck', 'digital', 'work', [[44, 58, 50], [84, 104, 90], [58, 78, 66], [206, 210, 200], [212, 214, 206], [150, 170, 156]], 'plain', '#a8ffcf', ['#0f1812', '#e6fff0', '#5ae08e'], ['clipboard', 'cup', 'tablet']),
  garbage: T('Hi-vis', 'truck', 'truck', 'trio', 'work', [[62, 64, 60], [110, 112, 104], [70, 72, 68], [214, 226, 60], [190, 190, 182], [240, 150, 40]], 'plain', '#e8ff5a', ['#15160f', '#f6f8df', '#d8ee3a'], ['handles', 'pine']),
  tractor: T('Old barn', 'tractor', 'thin', 'retro', 'none', [[70, 74, 60], [96, 100, 80], [186, 150, 60], [96, 70, 44], [120, 120, 110], [150, 140, 110]], 'plain', '#ffe0a0', ['#efe6cf', '#33302a', '#b8321e'], ['flask']),
  taxi: T('Island cab', 'car', 'round', 'twin', 'meter', [[44, 42, 40], [104, 92, 72], [120, 84, 52], [240, 184, 40], [206, 198, 180], [240, 184, 40]], 'plain', '#ffc23c', ['#16130c', '#fff3d2', '#ffb21e'], ['beads', 'handset', 'cup']),
  police: T('Patrol', 'car', 'round', 'digital', 'police', [[30, 34, 44], [58, 64, 78], [44, 50, 64], [70, 84, 116], [170, 174, 182], [90, 100, 120]], 'plain', '#5aa0ff', ['#0b1220', '#e2edff', '#5aa0ff'], ['laptop', 'handset', 'cage']),
  ambulance: T('Rapid response', 'truck', 'round', 'digital', 'medic', [[196, 202, 204], [226, 230, 230], [52, 92, 128], [198, 46, 44], [240, 242, 242], [46, 160, 120]], 'gloss', '#7dffc8', ['#0a1614', '#e4fff6', '#46e0a4'], ['handset', 'clipboard']),
  firetruck: T('Engine company', 'truck', 'truck', 'trio', 'fire', [[40, 38, 38], [150, 30, 28], [44, 42, 42], [232, 200, 60], [90, 88, 88], [218, 184, 92]], 'chrome', '#ff6a4a', ['#180a08', '#ffe9dc', '#ff4a2a'], ['handset', 'handles', 'brass']),
  classic: T('Seaside 1962', 'car', 'thin', 'retro', 'radio', [[84, 178, 176], [238, 230, 208], [238, 228, 204], [84, 178, 176], [242, 236, 220], [224, 228, 232]], 'chrome', '#ffe8b0', ['#f4eed8', '#24605e', '#c8302a'], ['quilt', 'flowers']),
  formula: T('Pit lane', 'racer', 'formula', 'race', 'none', [[26, 26, 28], [30, 30, 34], [36, 36, 40], [200, 40, 40], [28, 28, 30], [120, 124, 130]], 'gloss', '#ff4a3c', ['#060608', '#ffffff', '#ff3a2a']),
  heli: T('Coast scout', 'cockpit', 'stick', 'six', 'map', [[48, 52, 48], [96, 104, 92], [170, 128, 78], [120, 88, 54], [198, 200, 192], [110, 118, 106]], 'plain', '#a8ffb0', ['#101410', '#f0f6ea', '#ffb23c'], ['compass']),
  cargoheli: T('Olive drab', 'cockpit', 'stick', 'flight', 'engine', [[50, 56, 40], [82, 90, 62], [92, 98, 68], [60, 64, 46], [120, 126, 96], [70, 76, 56]], 'plain', '#b8ff7a', ['#0a100a', '#d8ffc0', '#ffcf3c'], ['levers', 'harness']),
  prop: T('Bush pilot', 'cockpit', 'aero', 'six', 'radio', [[70, 46, 30], [186, 160, 120], [150, 88, 46], [226, 206, 170], [232, 224, 206], [132, 82, 44]], 'gloss', '#ffe0a0', ['#17130e', '#fff5df', '#ff8a30'], ['wood', 'compass']),
  jet: T('Executive glass', 'cockpit', 'aero', 'flight', 'engine', [[34, 38, 46], [196, 192, 184], [232, 224, 208], [126, 88, 56], [240, 238, 232], [170, 176, 184]], 'alloy', '#8fd0ff', ['#05080d', '#eaf4ff', '#ff5ad0'], ['glow', 'levers', 'wood']),
  sub: T('Captain\'s brass', 'cockpit', 'round', 'deep', 'sonar', [[72, 38, 26], [104, 58, 36], [116, 34, 34], [196, 146, 66], [86, 60, 44], [214, 164, 78]], 'chrome', '#ffc878', ['#f3e6c4', '#3a2412', '#a4261a'], ['brass', 'wood', 'levers']),
  speedboat: T('Riviera teak', 'helm', 'none', 'sea', 'map', [[238, 236, 228], [158, 112, 70], [240, 236, 226], [40, 78, 128], [240, 240, 236], [214, 218, 224]], 'chrome', '#bfe8ff', ['#0d1a28', '#ffffff', '#ff8a3c'], ['wood', 'champagne']),
  raceboat: T('Offshore carbon', 'helm', 'none', 'race', 'map', [[24, 24, 28], [40, 40, 46], [34, 34, 38], [240, 100, 30], [30, 30, 34], [240, 100, 30]], 'gloss', '#ff7a2a', ['#07080a', '#fff1e6', '#ff6a1e'], ['harness']),
  fishing: T('Harbour pine', 'helm', 'none', 'sea', 'sonar', [[150, 104, 62], [186, 140, 90], [124, 84, 52], [66, 92, 104], [206, 184, 146], [206, 164, 90]], 'chrome', '#ffe0a0', ['#f4ecd6', '#2d3a40', '#c03a24'], ['brass', 'flask', 'wood']),
};
export const themeOf = (id: string): Theme | null => (DEFS[id] && THEMES[id]) || null;
export const DARK: RGB = K;

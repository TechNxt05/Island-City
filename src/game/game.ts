import { islePaved } from '../dino/layout';
import { Trouble } from '../core/trouble';
import { VIEWS, nextView, viewsFor } from './views';
import { Riders } from './riders';
import { Bonnet } from './bonnet';
import { Entry } from './entry';
import { Bystanders } from './bystanders';
import { Cabin } from './cabin';
import { Border } from '../world/edge';
import { PADS, onDrive } from '../world/layout';
import { buildHomes } from '../world/homes';
import { Homes } from './homes';
import { Scenic } from './scenic';
import { Balloons } from './balloons';
import { Romance } from './romance';
import { buildAlps } from '../world/alps';
import { buildRoadside } from '../world/roadside';
import { buildParade } from '../world/parade';
import { onParade } from '../world/roads';
import { buildArenas, FLOOD } from '../world/arenas';
import { Grass } from '../world/grass';
import { Engine, Scene, SceneInstrumentation, ShadowGenerator, Vector3, type AbstractMesh, type Mesh } from '../gfx/babylon';
import { freezeMaterials, makeMaterials, type Mats } from '../gfx/materials';
import { Bank } from '../gfx/bank';
import { Fx } from '../gfx/fx';
import { smallPictures } from '../gfx/pictures';
import { Casters } from '../gfx/casters';
import { env } from '../gfx/env';
import { loadSurfaces } from '../gfx/surface';
import { Candidates } from '../gfx/candidates';
import { loadModels } from '../gfx/models';
import { GROUPS, Physics, RAPIER } from '../physics/physics';
import { GRID, HALF } from '../world/layout';
import { buildTerrain, heightAt, normalAt, rapierHeights, surfaceAt } from '../world/terrain';
import { buildGround, buildRoadMeshes } from '../world/ground';
import { Statics, TREE_LOD } from '../world/statics';
import { SLAB, buildAvenue, buildCity } from '../world/city';
import { Neon } from '../world/neon';
import { Ambient } from './ambient';
import { Beach } from './beach';
import { Pets } from './pets';
import { Hearts } from './hearts';
import type { Blasts } from '../gfx/blast';
import { Nests } from './nests';
import { buildLandmarks } from '../world/landmarks';
import { buildNature } from '../world/nature';
import { buildShore } from '../world/shore';
import { buildCountry } from '../world/farms';
import { plotAt } from '../world/country';
import { SEASONS, Sky, forecast, inSeason, seasonAt } from '../world/sky';
import { PoolWater } from '../world/pools';
import { Water } from '../world/water';
import { Wakes } from '../world/wake';
import { SeaLife } from './sealife';
import { Cast, Character } from '../entities/character';
import type { Bulk } from '../entities/solid';
import { CarBody } from '../physics/car';
import { Player } from '../entities/player';
import { Input } from '../core/input';
import { Bus } from '../core/events';
import { CameraRig } from './camera';
import { Fleet } from './fleet';
import { EXTRAS, ease, sharpness, PRESET, loadSettings, saveSettings, type Settings } from '../core/settings';
import { clamp, damp, dist2, lerp, wrapAngle, type V3 } from '../core/math';
import type { Vehicle } from '../entities/vehicle';
import { START } from './looks';
import { Decor, DOORS, DRESSED } from '../world/decor';
import { doorAt } from '../world/parade';
import { nearestDoor } from '../world/doorsteps';
import { Manners } from './manners';
import { Partners } from './partners';
import { buildInteriors, MOOD, ROOMS, type Room } from '../world/interiors';
import { solidify } from '../world/solids';
import { nearestIsle, walls } from '../world/trip';
import { clinicId } from '../world/clinicPlan';
import { STEP, floorAt } from '../world/floors';
import { Signals, buildSignals } from '../world/signals';
import { lamps } from '../world/city';
import { Resort } from '../resort/resort';
import { Sailing } from '../sea/sailing';
import { ALL_PLACES, TREASURE, placeById, poolAt } from '../world/layout';
import { DINO } from '../dino/layout';
import { buildAirport } from '../world/airport';
import { buildBridge } from '../world/bridge';
import { buildCrossings } from '../world/links';
import { Undersea } from './undersea';
import { landAt as seabed } from '../sea/course';
import { cityLine, type Line } from '../world/lines';
import { Rail, buildLine } from '../world/rail';
import { BOARD } from '../gfx/facade';
import { Wheel } from '../world/wheel';
import { Glow } from '../gfx/glow';
import { Markers } from '../gfx/markers';
import { Traffic } from './traffic';
import { Peds } from './peds';
import { Paths } from './paths';
import { Police } from './police';
import { State, freshSave } from './state';
import { Races } from './races';
import { Combat } from './combat';
import { freshWeapon } from './weapons';
import { Isle } from '../dino/isle';
import { Life } from './life';
import { Drops } from './drops';
import { LifeMenus } from '../ui/lifeMenus';
import { buildStreetLife } from '../world/streetlife';
import { loadPack } from '../gfx/models';
import { Story } from './story';
import { Jobs } from './jobs';
import { Garage } from './garage';
import { Sports } from './sports';
import { Skyport } from './skyport';
import { Airstrips } from '../world/airstrips';
import { buildHuts } from '../world/huts';
import { Showroom } from './showroom';
import { Interact } from './interact';
import { fine } from './wanted';
import type { Spot } from './missions';
import { Sound } from '../core/audio';
import { eraseSave, loadSave, writeSave } from '../core/save';
import { GameMap } from '../ui/map';
import { Travel } from './travel';
import { Hud } from '../ui/hud';
import { Touch, fillScreen, turnScreen } from '../ui/touch';
import { Menus } from '../ui/menus';
import { Arsenal } from '../ui/wheel';
import { submit } from '../net/online';
import { PAINTS, TRAFFIC } from '../entities/vehicleDefs';

const tick = () => new Promise((r) => setTimeout(r, 0));
export class Game {
  engine: Engine; scene: Scene; mats!: Mats; phys!: Physics; bank!: Bank; cast!: Cast; fx!: Fx; sky!: Sky; water!: Water; basins!: PoolWater; wakes!: Wakes; sealife: SeaLife | null = null; player!: Player; camera!: CameraRig; input: Input; fleet!: Fleet; bus = new Bus();
  partners = new Partners(this);
  private line!: Line; rail!: Rail; state!: State; traffic!: Traffic; peds!: Peds; paths = new Paths(this); police!: Police; races!: Races; combat!: Combat; isle!: Isle; manners!: Manners; life!: Life; drops = new Drops(this); airstrips = new Airstrips(this); skyport = new Skyport(this); riders = new Riders(this); cabin = new Cabin(this); bonnet = new Bonnet(this); entry!: Entry; bystanders!: Bystanders; homes = new Homes(this); scenic = new Scenic(this); balloons = new Balloons(this); travel = new Travel(this); sea = new Sailing(this); resort = new Resort(this); romance = new Romance(this); lifeMenus!: LifeMenus; /** The ring of weapons. */ arsenal!: Arsenal; private cellSet!: Set<AbstractMesh>; story!: Story; jobs!: Jobs; garage!: Garage; showroom = new Showroom(this); sports = new Sports(this); interact!: Interact; audio!: Sound; map!: GameMap; hud!: Hud; touch!: Touch; menus!: Menus; signals!: Signals; glow!: Glow; wheel!: Wheel; markers!: Markers;
  /** Vehicles that clean-up must leave alone. */
  reserved = new Set<Vehicle>(); inside: { room: Room; back: V3; yaw: number } | null = null; started = false; startedAt = 0; frozen = false; lastAggro = -99; debug = new URLSearchParams(location.search).has('debug');
  onRecord: ((race: string, value: number) => void) | null = null; hasSave = false; private gems: { m: AbstractMesh; y: number }[] = []; private chute: AbstractMesh | null = null; private hurtAt = -99; private saveT = 30; private weatherT = 200; busy = false; private titleAt: V3 = { x: 0, y: 7, z: 190 };
  settings: Settings = loadSettings(); time = 0; paused = false; stats!: SceneInstrumentation; fps = 60; private shadow: ShadowGenerator | null = null; private casters: Casters | null = null; private candidates!: Candidates; private near: Mesh[] = []; private cells: Mesh[] = []; private cullT = 0; private shadowT = 0; private grass: Grass | null = null; private res = 1; private resT = 0; frameMs = 16;
  env = { water: (x: number, z: number) => this.water.heightAt(x, z), ground: (x: number, z: number) => heightAt(x, z) };
  get preset() { return PRESET[this.settings.quality]; }
  constructor(public canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance', audioEngine: false } as ConstructorParameters<typeof Engine>[2]); this.scene = new Scene(this.engine); this.scene.useRightHandedSystem = true; this.scene.skipPointerMovePicking = true; this.scene.autoClear = false; this.scene.blockMaterialDirtyMechanism = false;
    this.input = new Input(canvas); new ResizeObserver(() => this.engine.resize()).observe(canvas); this.input.fill = () => void fillScreen();
  }
  /** Ground or deck height at a point, found by casting down from above. */
  /** Ground below a point. Bridges and platforms only count when a height to start `from` is given. */
  groundAt(x: number, z: number, from?: number) { const h = heightAt(x, z), top = Math.max(h, from ?? 0) + 12, d = this.phys.ray({ x, y: top, z }, { x: 0, y: -1, z: 0 }, 60, from == null ? GROUPS.ground : GROUPS.hitWorld); return d == null ? h : Math.max(h, top - d); }

  async load(progress: (f: number, text: string) => void) {
    const p = this.preset; progress(0.02, 'Downloading models'); env.init(this.scene); const scans = p.detail ? loadSurfaces(this.scene) : null; this.mats = makeMaterials(this.scene); smallPictures(!p.detail); this.cast = new Cast(this.scene);
    const [phys] = await Promise.all([Physics.create(), loadModels((f) => progress(0.02 + f * 0.4, 'Downloading models')), this.cast.load(), loadPack('guns'), loadPack('cars'), scans]); this.phys = phys;
    progress(0.45, 'Raising the island'); await tick(); buildTerrain(); phys.world.createCollider(RAPIER.ColliderDesc.heightfield(GRID - 1, GRID - 1, rapierHeights(), { x: HALF * 2, y: 1, z: HALF * 2 }).setCollisionGroups(GROUPS.static).setFriction(0.9));
    progress(0.55, 'Paving roads'); await tick(); this.sky = new Sky(this.scene); this.sky.viewDist = p.view; this.sky.setDetail(p.sky); this.water = new Water(this.scene); this.basins = new PoolWater(this.scene); this.wakes = new Wakes(this.scene, this.water); this.cells = [...buildGround(this.scene, this.mats, p.ground), ...buildRoadMeshes(this.scene, this.mats)];
    progress(0.68, 'Building the city'); await tick(); const s = new Statics(phys); buildCity(s); buildLandmarks(s); buildAirport(s); buildBridge(s); { let n = 0; for (const _ of buildCrossings(s, seabed)) if (++n % 8 === 0) await tick(); } this.line = cityLine(heightAt); buildLine(s, this.line, heightAt, (x, z) => [500, 640, 780].some((a) => Math.abs(x - a) < 13 && [200, 330, 460].some((b) => Math.abs(z - b) < 13)), (i) => [BOARD.foundry, BOARD.harbour][i]); buildSignals(s); buildStreetLife(s); buildAvenue(s); buildParade(s); this.neon = new Neon(this.scene, s, 6 + SLAB); buildHuts(s); buildHomes(s); buildCountry(s, p.trees); buildAlps(s); buildRoadside(s); buildArenas(s); buildInteriors(s); progress(0.78, 'Planting trees'); await tick(); buildNature(s, p.trees); buildShore(s); await tick(); this.near = s.build(this.scene, this.mats, p.near); this.cells.push(...this.near); if (p.detail) this.grass = new Grass(this.scene, this.mats, (x, z) => !PADS.some((q) => Math.abs(x - q.x) < q.hx + 1 && Math.abs(z - q.z) < q.hz + 1) && !onParade(x, z) && !islePaved(x, z) && !(Math.abs(x) < 900 && Math.abs(z) < 900 && plotAt(x, z)) && !onDrive(x, z));
    progress(0.9, 'Starting engines'); await tick(); this.bank = new Bank(this.scene, this.mats); this.undersea = new Undersea(this); this.cast.bank = this.bank; this.fx = new Fx(this.scene); phys.step();
    if (p.shadow) { const g = (this.shadow = new ShadowGenerator(p.shadow, this.sky.sun)); g.usePercentageCloserFiltering = true; g.filteringQuality = this.settings.quality === 'ultra' ? ShadowGenerator.QUALITY_HIGH : this.settings.quality === 'high' ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW; g.bias = 0.0009; g.normalBias = 150 / p.shadow; /* one shadow pixel in metres, or surfaces facing away from the sun get stripes */ g.darkness = 0; const l = this.sky.sun; l.autoUpdateExtends = false; l.autoCalcShadowZBounds = false; const R = this.settings.quality === 'medium' ? 58 : 75; l.orthoLeft = -R; l.orthoRight = R; l.orthoTop = R; l.orthoBottom = -R; l.shadowMinZ = 1; l.shadowMaxZ = 420; this.casters = new Casters(g, R); this.casters.fixed = this.near; this.bank.shadow = this.cast.shadow = this.casters; }
    this.cellSet = new Set(this.cells); this.candidates = new Candidates(this.scene, this.cellSet);
    this.fleet = new Fleet(this); this.camera = new CameraRig(this.scene, phys); this.player = new Player(phys, this.cast, { x: -240, y: this.groundAt(-240, -211) + 0.1, z: -211 }, 'male-a'); this.player.floor = (x, z) => { const y = this.player.pos.y + 0.55, d = phys.ray({ x, y, z }, { x: 0, y: -1, z: 0 }, 1.05); return d == null ? this.player.pos.y : y - d; };
    this.player.folk = () => this.bumps(); this.player.below = (p, max) => this.phys.ray(p, { x: 0, y: -1, z: 0 }, max); this.player.onPush = (b, x, z, f, dt) => this.push(b, x, z, f, dt);
    { /* the map asks here where there is room between the walls, once an island stands */ const ball = new RAPIER.Ball(0.35), rot = { x: 0, y: 0, z: 0, w: 1 }; walls.room = (x, h, z, id) => { const up = id === 'main' || (id === 'dino' ? this.isle.dinos != null : id === 'hal' ? this.resort.isle === 'ready' : id === 'vey' ? this.resort.vey === 'ready' : this.resort.lands.state(id) === 'ready'); if (!up) return null; return phys.world.intersectionWithShape({ x, y: h + 1.25, z }, rot, ball, undefined, GROUPS.ground) == null; }; }
    phys.onBefore((dt) => this.fixed(dt)); phys.onAfter((dt) => this.fleet.afterStep(dt)); this.stats = new SceneInstrumentation(this.scene); this.res = 1 / (p.res * sharpness()); this.engine.setHardwareScalingLevel(this.res);
    this.scene.skipFrustumClipping = false; progress(0.94, 'Drawing the map'); await tick(); await this.wire(); progress(0.97, 'Warming up'); await tick(); await this.warm(); progress(1, 'Ready');
  }
  /** Aircraft and boats arrive while the title screen is up, so the first download stays small. Simple shapes stand in if they fail. */
  private craft = Promise.resolve(); private neon!: Neon; undersea!: Undersea; private ambient = new Ambient(this); beach!: Beach; pets!: Pets; hearts = new Hearts(this); private blasts: Blasts | null = null; nests = new Nests(this);
  decor: Decor | null = null;
  /** Makes an area's loose objects solid, once it stands. */ solidify(area: string, at?: { x: number; z: number }) { if (new URLSearchParams(location.search).has('bare')) return; void solidify(this.phys, area, at).catch((e) => console.warn('Shapes did not load', area, e)); }
  fetchMore() { this.solidify('main'); this.decor = new Decor(this.scene, !this.preset.detail, this.phys); this.player.shades = this.state.d.shades; void this.cast.want(this.state.d.skin).then((ok) => { if (ok) { this.player.setSkin(this.state.d.skin); /* prepared now, so nobody is missing when the wardrobe opens */ const m = this.player.char.mesh; void m.material?.forceCompilationAsync(m).catch(() => {}); } this.cast.more(); }); this.craft = loadPack('craft').catch((e) => console.warn('Detailed aircraft and boats did not load', e)); void this.craft.then(() => loadPack('sealife')).then(() => { this.sealife = new SeaLife(this); }).catch((e) => console.warn('Sea life did not load', e)); }
  /** Creates every gameplay system once the world exists. */
  private async wire() {
    const save = await loadSave(); this.hasSave = !!save; this.state = new State(save); const ui = document.getElementById('ui')!; this.audio = new Sound(this); this.traffic = new Traffic(this); this.peds = new Peds(this); this.beach = new Beach(this); this.pets = new Pets(this); this.police = new Police(this); this.races = new Races(this); this.combat = new Combat(this); this.combat.sources.push(() => this.peds.targets(), () => this.police.targets()); this.isle = new Isle(this); this.life = new Life(this); this.manners = new Manners(this); this.entry = new Entry(this); this.bystanders = new Bystanders(this, () => [...this.peds.list.map((p) => p.c), ...this.life.gangs.list.map((p) => p.c), ...this.police.units.flatMap((u) => (u.cop ? [u.cop.c] : [])), ...(this.inside ? this.life.struckable : [])]); this.story = new Story(this); this.jobs = new Jobs(this); this.garage = new Garage(this); this.interact = new Interact(this); this.rail = new Rail(this, this.line); this.map = new GameMap(this); this.hud = new Hud(this, ui); this.touch = new Touch(this, ui); turnScreen(ui, () => { if (this.started && !this.paused) this.pauseMenu(); }); this.menus = new Menus(this, ui); this.lifeMenus = new LifeMenus(this); this.arsenal = new Arsenal(this, ui); this.signals = new Signals(this.scene); this.glow = new Glow(this.scene, lamps); this.markers = new Markers(this.scene); this.wheel = new Wheel(this.bank);
    TREASURE.forEach((t, i) => { const y = t.y != null ? heightAt(t.x, t.z) + 1.5 : this.groundAt(t.x, t.z) + 1.1, m = this.bank.instance('gem', (g) => { g.cyl(0, 0, 0, 0, 0.42, 0.5, [255, 122, 69], { seg: 6 }); g.cyl(0, 0.5, 0, 0.42, 0.2, 0.22, [255, 170, 110], { seg: 6 }); }); m.position.set(t.x, y, t.z); m.setEnabled(false); this.gems[i] = { m, y }; });
    this.chute = this.bank.instance('chute', (g) => { for (let k = -4; k <= 4; k++) g.box(k * 0.5, 4.3 - k * k * 0.075, 0, 0.26, 0.05, 0.95, k % 2 ? [255, 122, 69] : [250, 246, 236]); for (const k of [-1, 1]) for (const e of [-0.8, 0.8]) g.box(k * 0.9, 2.7, e * 0.5, 0.015, 1.3, 0.015, [60, 60, 70]); }); this.chute.setEnabled(false);
    const b = this.bus, pl = this.player; b.on('busted', () => void this.busted()); b.on('explode', ({ at }) => this.audio.boom(at)); b.on('crash', ({ v, dv }) => this.audio.crash(v.pos, dv)); b.on('ko', () => this.state.count('knockouts')); b.on('crime', ({ type }) => { if (type !== 'theft' && type !== 'restricted') this.lastAggro = this.time; }); this.sky.onBolt = (a, d) => this.audio.thunder(a, d); let stars = 0; b.on('wanted', (n) => { if (n > stars) { this.audio.beep(740, 0.18); this.hud.wanted(n); } stars = n; });
    pl.onFall = (d) => { if (pl.chute) return; this.hurt((d - 5) * 7); this.audio.thud(pl.pos, d * 2); }; pl.onSplash = () => { this.audio.splash(); this.fx.splash({ x: pl.pos.x, y: poolAt(pl.pos.x, pl.pos.y, pl.pos.z) ?? 0.2, z: pl.pos.z }, 30); };
    this.onRecord = (race, value) => { if (this.settings.name) void submit(race, this.settings.name, value); };
    this.input.onKey = (c) => { this.audio.unlock(); if (c === 'Enter') this.hud.skip(); }; addEventListener('pointerdown', () => this.audio.unlock()); this.input.onUnlock = () => { if (this.started && !this.paused && !this.menus.isOpen && document.hasFocus()) this.pauseMenu(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.started) { void this.save(); if (!this.paused) this.pauseMenu(); } }); this.applySettings(); this.sky.hour = 17.6;
  }
  /** Draws everything once behind the loading screen, so shaders and models are already on the graphics card when they are first seen. */
  private async warm() {
    const s = this.scene, cam = this.camera.cam, eye = { x: 0, y: 30, z: 190 }, cars = new Set([...Object.values(TRAFFIC).flat(), 'police']); cam.position.set(eye.x, eye.y, eye.z); cam.setTarget(new Vector3(0, 0, 100));
    const made = [...cars].map((id, i) => { const v = this.fleet.spawn(id, { x: i * 6 - 50, y: 60, z: 150 }, 0, PAINTS[0]); v.view(1, 0); return v; }); this.fx.warm(); const dials = this.cabin.sample({ x: 0, y: 20, z: 150 }); this.markers.begin(0); this.markers.beam({ x: 0, y: 5, z: 150 }, 1, '#ffffff'); this.markers.ring({ x: 5, y: 9, z: 150 }, 1, '#ffffff', eye); this.sky.update(0, eye); this.water.update(0, eye, this.sky); this.glow.update(1, eye, 0, 1, [], 0);
    for (const m of this.cells) m.setEnabled(true); this.candidates.dirty = true; s.skipFrustumClipping = true; const pick = s.customLODSelector;
    for (const far of [false, true]) { s.customLODSelector = (m) => { const l = (m as Mesh).getLODLevels?.() ?? []; return far && l.length ? l[l.length - 1].mesh : m; }; await s.whenReadyAsync(); s.render(); await tick(); }
    freezeMaterials(this.mats); s.customLODSelector = pick; s.skipFrustumClipping = false; this.markers.begin(0); this.markers.end(); for (const v of made) this.fleet.remove(v); dials.dispose(); this.cullT = 0;
  }
  /** Heavy extras are fetched the first time one is switched on. */
  private extras: import('../gfx/effects').Effects | null = null;
  private async applyExtras() { const q = this.settings, all = q.quality === 'ultra'; this.sky.setVolume(q.clouds || all); const s = { bloom: q.bloom || all, rays: q.rays || all, mirror: q.mirror || all, blur: q.blur || all, shade: q.shade || all || q.quality === 'high', focus: q.focus || all, streaks: q.streaks || all, grain: q.grain, fine: all, near: q.quality !== 'low' }; this.sky.setPlanets(q.planets); if ((q.blast || all) && !this.blasts) { const { Blasts } = await import('../gfx/blast'); this.blasts ??= new Blasts(this.scene); } this.fx.deep = q.blast || all ? (p) => this.blasts?.add(p) : null; { let n = this.eased.rest; for (const k of EXTRAS) if (n > 0 && s[k]) { s[k] = false; n--; } this.running = EXTRAS.filter((k) => s[k]).length; } if (!this.extras && (s.bloom || s.rays || s.mirror || s.blur || s.shade || s.focus || s.streaks || s.grain || s.near)) { const { Effects } = await import('../gfx/effects'); this.extras ??= new Effects(this.scene, this.camera.cam, this.sky, this.water, this.cells); } this.extras?.set(s); }
  /** Extras rested because the game was slow, and how many still run. */
  private eased = { rest: 0, slow: 0 }; private running = 0;
  applySettings() { this.eased = { rest: 0, slow: 0 }; { const c = this.camera, s = this.settings; c.action = s.action; c.foot = s.viewFoot; c.ride = s.viewRide; c.comfort = { steady: s.steady, shake: s.shake, tilt: s.tilt, centre: s.centre, bob: s.bob, width: s.width }; } void this.applyExtras(); this.input.sens = this.settings.sens; this.input.invertY = this.settings.invertY; this.audio.apply(); }
  /** Leaves the title screen and drops the player into the world. */
  async begin(fresh = false, look = '') {
    await Promise.race([Promise.all([this.craft, Promise.race([this.cast.first, new Promise((r) => setTimeout(r, 1000))]), this.cast.want(look || (fresh ? START : this.state.d.skin))]), new Promise((r) => setTimeout(r, 15000))]);
    if (fresh) { await eraseSave(); this.state.d = freshSave(); } if (look) { this.state.d.skin = look; if (this.newcomer?.look === look) this.state.d.made = [this.newcomer]; } const d = this.state.d, pl = this.player; pl.wearShades(d.shades); this.drops.clear(); this.traffic.clear(); this.peds.clear(); pl.setSkin(d.skin); let { x, z } = d; if (heightAt(x, z) < 0.8 || Math.max(Math.abs(x), Math.abs(z)) > 1200) { x = -240; z = -211; } pl.teleport({ x, y: this.groundAt(x, z) + 0.1, z }, d.yaw); pl.health = 100; this.sky.hour = d.hour; this.camera.yaw = d.yaw; this.camera.cut(); this.started = true; this.startedAt = this.time; this.hud.show(true); this.setPaused(false); this.input.lock(); this.touch.awake(); this.travel.head(null);
    if (!d.seenHelp.includes('kit')) { d.seenHelp.push('kit'); d.weapons.bat ??= freshWeapon('bat'); d.weapons.pistol ??= freshWeapon('pistol'); this.toast('You carry a bat and a pistol. Keys 2 and 3 take them out.', 'good'); }
  }
  setPaused(on: boolean) { this.paused = on; this.input.enabled = !on; this.audio.mute(on); if (on) this.input.unlock(); }
  private menuAt = 0; private pauseMenu(tab?: string) { this.menuAt = performance.now(); this.menus.pause(tab); }
  async save() { const d = this.state.d, f = this.focus; if (!this.started) return true; if (!this.races.active && !this.player.dead && heightAt(f.x, f.z) > 0.8 && Math.max(Math.abs(f.x), Math.abs(f.z)) < 1200) { d.x = f.x; d.z = f.z; d.yaw = this.player.vehicle?.yaw ?? this.player.yaw; } d.hour = this.sky.hour; const ok = await writeSave(d); if (!ok) this.toast('Your browser blocked saving. Progress will be lost when you close this tab.', 'bad'); return ok; }
  /** Replaces progress with a save from another device. */
  async loadFrom(data: unknown) { this.state.d = State.repair(data as Partial<import('./state').SaveData>); await writeSave(this.state.d); this.started = false; location.reload(); }
  toast(text: string, tone: 'good' | 'bad' | 'info' = 'info') { this.bus.emit('toast', { text, tone }); }

  /** Shows the player close up while choosing clothes, turned by dragging. */
  studio: { yaw: number; cam: number; turn: number; face: boolean; near: number; at: V3; side: number } | null = null;
  /** Somebody made before the game was started. */ newcomer: { name: string; look: string } | null = null;
  openStudio() {
    if (this.studio) return; const pl = this.player; if (!this.started) { const r = ROOMS.clothes; pl.teleport({ x: r.x + 0.2, y: r.y + 0.02, z: 1.6 }, 0); this.level = 0; this.sky.storey = 0; this.sky.indoor = true; this.roomLight(r); }
    const p = { ...pl.pos }; let cam = 0, best = -1; if (this.started) for (let k = 0; k < 12; k++) { const a = pl.yaw + (k * Math.PI) / 6, d = this.phys.ray({ x: p.x + Math.sin(a) * 0.5, y: p.y + 1.2, z: p.z + Math.cos(a) * 0.5 }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 4) ?? 4; if (d > best + 0.3) { best = d; cam = a; } }
    this.studio = { yaw: cam, cam, turn: -0.35, face: false, near: 0, at: p, side: 1 }; this.hud.show(false); this.cullT = 0;
  }
  closeStudio() { if (!this.studio) return; this.studio = null; env.vec('eKey', 0, 1, 0, 0); if (this.started) { this.hud.show(true); this.camera.cut(); } else { this.sky.indoor = false; this.roomLight(null); } this.cullT = 0; }
  private studioShot(dt: number) {
    const s = this.studio!, c = this.player.char, k = (s.near += ((s.face ? 1 : 0) - s.near) * damp(7, dt)), wide = this.engine.getAspectRatio(this.camera.cam), dist = lerp(3.5, 1.1, k), tall = ((c.sex === 'women' ? 0.94 : 1) * c.root.scaling.x) / 0.97 + c.heels / 1.6, high = lerp(1.25, 1.5 * tall, k), look = lerp(0.9, 1.57 * tall, k), fx = Math.sin(s.cam), fz = Math.cos(s.cam), fov = 0.8, off = 0.4 * dist * Math.tan(fov / 2) * wide; s.yaw += wrapAngle(s.cam + s.turn - s.yaw) * damp(12, dt);
    const e = { x: s.at.x + fx * dist, y: s.at.y + high, z: s.at.z + fz * dist }, cam = this.camera.cam; this.camera.eye = e; cam.fov = fov; cam.position.set(e.x, e.y, e.z); cam.setTarget(new Vector3(s.at.x - fz * off, s.at.y + look, s.at.z + fx * off));
    { const a = s.cam - 0.75; env.vec('eKey', Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8, 1); } c.root.parent = null; c.riding = null; c.setVisible(true); c.play('idle'); c.place(s.at.x, s.at.y - 0.02, s.at.z, s.yaw); c.update(dt); this.time += this.paused ? dt : 0; this.cull(dt, e); this.sky.update(0, e); env.vec('eMisc', this.time % 3600, e.x, e.z, TREE_LOD(this.preset.near));
  }
  /** Where the action is: the player, their vehicle, or the door they went through. */
  get focus(): V3 { if (!this.started) return this.titleAt; if (this.inside) return this.inside.back; return this.player.vehicle?.pos ?? this.player.pos; }
  /** Where a point shows on the screen, in the units of the display, or null behind the eye. */
  toScreen(p: V3): { x: number; y: number } | null { const m = this.scene.getTransformMatrix().m, w = p.x * m[3] + p.y * m[7] + p.z * m[11] + m[15]; if (w <= 0.1) return null; const z = Number(this.hud.root.style.getPropertyValue('zoom')) || 1; return { x: (((p.x * m[0] + p.y * m[4] + p.z * m[8] + m[12]) / w) * 0.5 + 0.5) * (innerWidth / z), y: (0.5 - ((p.x * m[1] + p.y * m[5] + p.z * m[9] + m[13]) / w) * 0.5) * (innerHeight / z) }; }
  inView(x: number, z: number) { const e = this.camera.eye, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); return d < this.sky.viewDist && (d < 12 || Math.abs(wrapAngle(Math.atan2(dx, dz) - this.camera.yaw)) < 0.95); }
  /** Floor height just below a character, including pavements and decks. */
  groundY(p: V3) { const h = heightAt(p.x, p.z), d = this.phys.ray({ x: p.x, y: p.y + 1.1, z: p.z }, { x: 0, y: -1, z: 0 }, 5); return d == null ? h : Math.max(h, p.y + 1.1 - d); }
  underCover() { const f = this.focus; return this.phys.ray({ x: f.x, y: f.y + 2.2, z: f.z }, { x: 0, y: 1, z: 0 }, 40) != null; }
  gemY(i: number) { return this.gems[i].y; }
  goals(): { p: Spot; r: number; ring?: boolean }[] { if (this.races.active) { const a = this.races.ahead(9); return [{ p: a, r: 4 }]; } if (this.sports.goal) return [{ p: this.sports.goal, r: 8 }]; if (this.story.run) return this.story.run.goals(); return this.isle.park.event ? this.isle.park.goals : this.jobs.goal ? [{ p: this.jobs.goal, r: 5 }] : this.life.goals; }

  /** Lamp colour, brightness and size of the room for the shaders. */
  /** Storey of the building the player is on. */
  level = 0;
  private storeys() { const r = this.inside?.room; if (!r?.floors) { this.level = 0; this.sky.storey = 0; return; } const f = floorAt(r, this.player.pos.y); if (f === this.level && this.sky.storey === f * STEP) return; this.level = f; this.sky.storey = f * STEP; this.roomLight(r); this.hud.floor(r.floors[f].name, f); }
  /** Rides the lift to another storey. */
  liftTo(f: number) { const r = this.inside?.room; if (!r) return; this.audio.click(); void this.hud.fade('', r.floors![f].name, r.floors![f].about, () => { this.player.teleport({ x: r.x - 8.6, y: r.y + f * STEP + 0.05, z: r.z - 7.6 }, 0); this.camera.yaw = 0; this.storeys(); this.camera.cut(); }, 350); }
  private roomLight(r: Room | null) { this.decor?.show(r && DRESSED.includes(r.id) ? r.id : '', r ?? undefined); const m = r ? r.floors?.[this.level].mood ?? MOOD[r.id] ?? [1, 0.93, 0.82, 1] : [1, 1, 1, 1]; env.vec('eRoom', r?.x ?? 0, r?.z ?? 0, r ? r.hx ?? 7 : 0, r ? r.hz ?? 6 : 0); env.vec('eMood', m[0], m[1], m[2], (r?.h ?? 1.9) * 2); this.sky.lamps = m[3]; this.sky.club = r?.id === 'club'; }
  /** Puts the player outdoors at a point, from a room or from elsewhere outside. */
  /** Fetches the furnishing of a room when you come near its door, and keeps it up to date while you are inside. */
  private nearT = 0;
  private furnish(dt: number) { const d = this.decor; if (!d) return; const r = this.inside?.room; if (r) { const p = this.player.pos; d.update(dt, this.level, p.x - r.x < -9.6 && p.z < -2.6); return; } if ((this.nearT -= dt) > 0) return; this.nearT = 0.7; const f = this.focus; const cot = nearestDoor(f.x, f.z, 60); /* the two nearest, as many as are kept */ for (const [id] of [...DOORS.map(([id, at]): [string, number] => { const q = doorAt(at); return [id, Math.hypot(q.x - f.x, q.z - f.z)]; }), ...(cot ? [[cot.id, Math.hypot(cot.x - f.x, cot.z - f.z)] as [string, number]] : [])].filter((q) => q[1] < 75).sort((a, b) => a[1] - b[1]).slice(0, 2)) if (!d.has(id)) { void d.want(id); break; } }
  goOut(p: V3, yaw: number) { this.inside = null; this.level = 0; this.sky.storey = 0; this.sky.indoor = false; this.roomLight(null); this.player.teleport(p, yaw); this.camera.yaw = yaw; this.camera.cut(); }
  enterRoom(id: string, out?: V3, name?: string) { if (!out && !this.inside && this.entry.through(() => this.enterRoom(id, out, name))) return; const r = ROOMS[id], pl = this.player, was = this.inside, door = was || out ? null : this.entry.from, back = out ?? was?.back ?? door?.pos ?? { ...pl.pos }, yaw = out ? Math.PI : was?.yaw ?? door?.yaw ?? pl.yaw; const wait = this.decor && DRESSED.includes(id) && !this.decor.has(id) ? Promise.race([this.decor.want(id), new Promise<void>((k) => setTimeout(k, 40000))]) : undefined; void this.hud.fade('', wait ? name ?? DOORS.find((q) => q[0] === id)?.[2] ?? doorAt(id)?.name ?? '' : '', wait ? 'Opening the doors' : '', () => { /* never open a door onto nothing */ if (wait && !this.decor?.has(id)) return this.toast('The door is stuck. Check your connection and try again.', 'bad'); if (id === 'nest') this.nests.arrive(); this.inside = { room: r, back, yaw }; this.level = 0; this.sky.storey = 0; const inn = { x: r.x, y: r.y + 0.05, z: r.hz ? r.exit.z - (id === 'jail' ? 3.8 : 2) : r.z + 1.4 }; pl.teleport(inn, Math.PI); if (door && r.hz && id !== 'jail') { pl.teleport({ ...inn, x: r.exit.x, z: r.exit.z - 0.3 }, Math.PI); this.entry.arrive({ ...inn, x: r.exit.x }); } this.camera.yaw = Math.PI; this.sky.indoor = true; this.roomLight(r); this.camera.cut(); }, 0, wait); }
  leaveRoom() { const i = this.inside; if (!i) return; void this.hud.fade('', '', '', () => { this.inside = null; this.sky.indoor = false; this.roomLight(null); if (!this.entry.emerge()) this.player.teleport(i.back, i.yaw + Math.PI); this.camera.cut(); if (i.room.id === 'jail' && this.life.unlocked) this.life.hot(2); }, 0); }
  holdWeather(s: number) { this.weatherT = s; }
  sleep() { void this.hud.fade('', 'Good night', 'Your progress has been saved.', () => { this.life.pass((32 - this.sky.hour) % 24); this.sky.hour = 8; this.player.health = 100; this.rollWeather(); void this.save(); }, 900); }
  private rollWeather() { this.sky.weather = forecast(Math.random(), inSeason(this.sky.season, 3)); this.weatherT = 150 + Math.random() * 200; }

  private close: Bulk[] = []; private closeT = 0;
  /** People within reach, looked up a few times a second and followed in between. */
  private bumps() { const p = this.player.pos, me = this.player.char, deck = this.player.deck; if (this.time >= this.closeT || this.time < this.closeT - 1) { this.closeT = this.time + 0.1; this.close = []; for (const c of Character.all) { if (c === me || !c.stands) continue; const w = c.root.position, q = deck ? deck.in(w) : w; if (Math.abs(q.x - p.x) < 2.6 && Math.abs(q.z - p.z) < 2.6 && Math.abs(q.y - p.y) < 2) this.close.push(q); } if (!deck) { this.pets?.solid(this.close, p); if (!this.inside) { this.beach?.lying(this.close, p); const l = this.resort.lands, q = l.now; (q && (l.live(q.id) as { wild?: import('../lands/wild').Wild } | null))?.wild?.bulks(this.close, p); } } } return this.close; }
  /** Leaning on something loose. Vehicles roll if the effort beats their weight; light things slide away. */
  private push(b: RAPIER.RigidBody, x: number, z: number, effort: number, dt: number) {
    const v = this.fleet.list.find((q) => q.phys.body.handle === b.handle); if (v?.phys instanceof CarBody) { if (v.driver === 'none' || v.dead) v.phys.shove = { x: x * effort, z: z * effort }; return; }
    const m = b.mass(), s = b.linvel(), go = s.x * x + s.z * z, f = Math.min(effort, m * 9) - m * (v ? 0.05 : 0.8); if (f > 0 && go < 1.6) b.applyImpulse({ x: x * f * dt, y: 0, z: z * f * dt }, true);
  }
  private jumpHeld = false;
  private fixed(dt: number) {
    const i = this.input.axes, pl = this.player, v = pl.vehicle;
    if (v) { const c = v.phys.controls, k = v.kind, off = pl.dead || !this.started; c.brake = this.frozen ? 1 : 0; c.steer = off ? 0 : i.x; c.throttle = this.frozen || off ? 0 : i.gas - i.brake; if (k === 'car' || k === 'boat') { c.handbrake = i.hold; c.boost = false; } else c.lift = off ? 0 : i.up; if (this.border.home != null && k !== 'car' && !off) { c.steer = this.border.steer(v.yaw); c.throttle = Math.max(0.7, c.throttle); if (v.pos.y < 40) c.lift = Math.max(k === 'sub' ? -1 : 0, c.lift ?? 0); } }
    const home = this.border.home, lost = home != null && !v && !pl.dead, led = this.entry.busy;
    this.fleet.step(dt); this.sea.step(dt); pl.step(dt, this.started && !led ? { x: lost ? 0 : i.x, y: lost ? 1 : i.y, camYaw: lost ? home! : this.camera.yaw, sprint: i.sprint, jump: this.jumpHeld, up: pl.swimming ? this.stroke(i) : i.up } : { x: 0, y: 0, camYaw: this.camera.yaw, sprint: false, jump: false, up: 0 }, this.inside ? -99 : poolAt(pl.here.x, pl.here.y, pl.here.z) ?? (pl.deck ? -99 : null) ?? this.water.heightAt(pl.pos.x, pl.pos.z)); this.jumpHeld = false; if (v) { const p = v.pos; pl.pos = { ...p }; }
  }
  /** What the end screen says instead of the usual, set by whatever is about to hurt the player. */ fate: { title: string; text: string } | null = null;
  /** Armour only helps against attacks, not falls or drowning. */
  hurt(n: number, attack = false, melee = false) { const pl = this.player; if (pl.dead || !this.started) return; if (attack) n = this.combat.soften(n, melee); if (n <= 0) return; pl.health = Math.max(0, pl.health - n); this.hurtAt = this.time; this.hud.flash(); if (pl.health <= 0) { pl.dead = true; this.bus.emit('wasted', undefined); void this.wasted(); } }

  /** Ends whatever the player was doing, before moving them elsewhere. */
  /** Up or down for a swimmer: Space and Z, or simply swimming where one looks. */
  private stroke(i: { up: number; hold: boolean; y: number }) {
    const pl = this.player, p = this.camera.pitch, w = poolAt(pl.here.x, pl.here.y, pl.here.z) ?? this.water.heightAt(pl.pos.x, pl.pos.z), sunk = w - pl.pos.y > 1.55; if (!this.swum) { this.swum = true; this.toast(this.input.touching ? 'Look down and swim to dive. Swim to an edge to climb out.' : 'Z dives and Space comes up. Swim to an edge to climb out.', 'info'); }
    return clamp(i.up + (i.hold && sunk ? 1 : 0) - (this.input.key('KeyZ') || this.input.touch.dn ? 1 : 0) + /* the picture is always tilted down a little, so only a clear look counts */ (i.y > 0.3 ? (p > 0.5 ? -Math.sin(p) * 1.1 : sunk && p < 0 ? Math.sin(-p) * 1.1 + 0.3 : 0) : 0), -1, 1);
  } private swum = false;
  private interrupt(why: string) { this.entry.reset(); this.bystanders.clear(); this.story.run?.fail(why); this.story.update(0); if (this.races.active) this.races.stop(); this.sports.stop(); this.scenic.reset(); this.balloons.reset(); this.sea.reset(); this.partners.reset(); this.romance.reset(); this.jobs.cancel(); this.life.endJob(false, ''); this.police.clear(); this.bus.emit('wanted', 0); }
  private respawn(place: string) { const p = placeById(place), pl = this.player; if (pl.vehicle) { const v = pl.vehicle; v.driver = 'none'; pl.vehicle = null; } pl.dead = false; pl.health = 100; pl.air = pl.stamina = 1; pl.chute = false; pl.stun = 0; pl.crouch = false; this.combat.holster(); pl.leave({ x: p.x, y: this.groundAt(p.x, p.z) + 0.1, z: p.z }, place.endsWith('clinic') ? p.yaw + Math.PI : 0); this.camera.yaw = this.player.yaw; this.camera.cut(); void this.save(); }
  private async wasted() { if (this.busy) return; this.busy = true; const st = this.state, fate = this.fate; this.fate = null; st.count('wasted'); this.audio.lose(); await new Promise((r) => setTimeout(r, fate ? 2600 : 1500)); const friend = this.romance.rescuer, bill = friend ? 0 : Math.min(st.money, 100 + Math.round(st.money * 0.04)); await this.hud.fade('dead', fate?.title ?? 'Wasted', fate ? `${fate.text}${bill ? `. Hospital bill $${bill}` : ''}` : bill ? `Hospital bill $${bill}` : friend ? `${friend} sat at your bed and paid the bill` : 'The hospital treated you for free', () => { const isle = nearestIsle(this.focus); this.interrupt('You did not make it'); st.lose(bill); this.respawn(clinicId(isle)); }, 1900); this.busy = false; }
  private async busted() { if (this.busy || this.player.dead) return; this.busy = true; const st = this.state, stars = this.police.wanted.stars, jail = stars >= 3, f = jail ? 0 : fine(Math.max(1, stars), st.money); st.count('busted'); this.audio.lose(); this.frozen = true; await this.hud.fade('bust', 'Busted', jail ? 'They are taking you in' : `Fine $${f}`, () => { this.frozen = false; this.interrupt('You were arrested'); st.lose(f); this.respawn('police'); }, 1900); this.busy = false; if (jail) this.lifeMenus.jail(stars); }

  /** C and the gamepad go through the views; the choice is kept for next time, separately on foot and in vehicles. */
  nextView() {
    const c = this.camera, s = this.settings, v = this.player.vehicle, list = viewsFor(!!v, v?.def.cls !== 'bike' && v?.def.id !== 'jetski'), w = nextView(v ? c.ride : c.foot, list); if (v) c.ride = s.viewRide = w; else c.foot = s.viewFoot = w; saveSettings(s); this.hud.view(VIEWS[w].name, w === 'shoulder' && this.input.touching ? '' : VIEWS[w].note);
  }
  /** The vehicle that F would enter. */
  nearVehicle() { return this.fleet.nearest(this.player.pos, 3.4, (q) => !q.dead && !q.stowed && q.driver !== 'racer' && Math.abs(q.speed) < 7 && Math.abs(q.pos.y - this.player.pos.y) < 4); }
  toggleVehicle() {
    const pl = this.player; if (pl.vehicle) { const v = pl.vehicle, side = [1, -1].find((s) => { const d = v.door(s); return this.phys.ray({ x: v.pos.x, y: v.pos.y + 1.4, z: v.pos.z }, { x: d.x - v.pos.x, y: 0, z: d.z - v.pos.z }, 1) == null; }) ?? 1, d = v.door(side); v.driver = 'none'; Object.assign(v.phys.controls, { throttle: 0, steer: 0, brake: 0, lift: 0, handbrake: v.kind === 'car' }); const y = v.kind === 'car' ? Math.max(this.groundAt(d.x, d.z, v.pos.y - 11), v.pos.y - 0.5) : v.pos.y + 0.5; pl.leave({ x: d.x, y: y + 0.05, z: d.z }, v.yaw); this.bus.emit('exit', v); return; }
    const v = this.nearVehicle(); if (!v) return; const was = v.driver, taken = was === 'traffic' || was === 'police' || this.traffic.parked.includes(v); if (was === 'traffic' && !this.riders.fall(v, false)) this.peds.eject(v); this.board(v); if (taken) { this.state.count('stolen'); this.bus.emit('crime', { type: 'theft', at: v.pos }); }
  }
  board(v: Vehicle) { v.driver = 'player'; v.keep = true; v.phys.controls.handbrake = false; if (v.def.siren) v.siren = false; this.player.enter(v); this.bus.emit('enter', v); }
  /** Everything that happens on top of the physics, once per frame. */
  private play(dt: number) {
    const i = this.input, pl = this.player, veh = pl.vehicle, st = this.state;
    if (!this.inside && !this.busy && (this.romance.update(dt) || this.scenic.update(dt))) this.hud.prompt = null;
    else if (!this.inside && !this.busy && this.sports.update(dt)) { if (i.hit('camera')) this.camera.mode ^= 1; }
    else if (!this.inside && !this.busy && this.balloons.update(dt)) { /* the balloon has the keys */ }
    else if (this.entry.busy) this.hud.prompt = null;
    else if (!pl.dead && !this.busy) {
      if (i.hit('jump')) this.jumpHeld = true; if (i.hit('enter') && !this.inside && !this.races.active && !pl.carried && !pl.deck) this.entry.use(); if (i.hit('camera')) this.nextView(); if (i.hit('shoulder') && !pl.deck) { this.camera.side *= -1; } if (!this.sea.away && i.hit('phone') && !this.inside && !this.races.active) { if (this.police.wanted.stars) this.toast('Lose the police first', 'bad'); else this.lifeMenus.phone(); }
      if (veh) { if (i.hit('flip')) veh.phys.upright(); if (i.hit('horn')) { if (veh.def.siren) veh.siren = !veh.siren; else veh.horn = 0.45; } if (i.hit('radio')) this.toast(this.audio.nextStation(), 'info'); }
      if (pl.deck) this.sea.keys(); else this.combat.update(dt); this.interact.update(); this.life.update(dt); this.partners.update(dt); if (pl.deck) this.manners.aboard(dt); else { this.manners.update(dt); this.bonnet.update(dt); }
    } else this.hud.prompt = null;
    if (pl.air <= 0) this.hurt(dt * 18); if (veh?.dead && veh.kind === 'car' && veh.pos.y < 0) this.toggleVehicle(); if (!pl.dead && pl.health < 60 && this.time - this.hurtAt > 7) pl.health = Math.min(60, pl.health + dt * 4);
    st.count('playtime', dt); if (veh) st.count('distance', Math.abs(veh.speed) * dt); this.story.update(dt); this.races.update(dt); this.jobs.update(dt); this.homes.update(dt); this.nests.update(); this.scenic.cable(dt); this.balloons.ambient(dt); this.romance.walk(dt); { const t = this.romance.tune ?? this.partners.tune; this.audio.serenade((this.romance.dating && !this.romance.tune) || t === 'slow'); this.audio.band(t === 'slow' ? null : t); } this.garage.update(dt); this.showroom.update(dt); this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 30; if (!this.inside) void this.save(); } this.weatherT -= dt; if (this.weatherT <= 0) this.rollWeather();
    if (this.inside || pl.deck) this.border.home = null; else { const f = this.focus, b = this.border; b.update(f.x, f.z); if (b.home != null) this.hud.warn('Open sea. Turning back to the island'); else if (b.near) this.hud.warn('Nothing but open sea ahead. Turn back'); }
    const goal = this.goals()[0]?.p ?? null; if (this.races.active) this.map.route = this.races.def!.line; else this.map.update(dt, goal); this.beacons(dt);
  }
  /** Trains move on the clock, so they are placed once per frame and carry their passenger with them. */
  private ride(dt: number) { this.riders.update(dt); this.airstrips.update(dt); this.skyport.update(dt); const v = Math.min(this.sky.viewDist, 900), m = this.isle.mono; if (this.inside) { this.rail.hide(); return; } this.rail.update(v, dt); if (m) { if (this.isle.near) m.update(v, dt); else m.hide(); } }
  /** What E does at a station or on a train. */
  trainOption() { return this.rail.option() ?? (this.isle.near ? this.isle.mono?.option() ?? null : null); }
  private beacons(dt: number) {
    const m = this.markers, f = this.focus, got = this.state.d.treasure; m.begin(dt); if (this.romance.active) { /* no markers in the picture on a date */ } else if (!this.inside) {
      if (!this.races.active && !this.story.run) for (const q of this.story.open) { const p = this.story.marker(q); if (dist2(p.x, p.z, f.x, f.z) < 220) m.beam({ x: p.x, y: this.groundAt(p.x, p.z), z: p.z }, 1.5, '#ffc94d', 7); }
      if (!this.races.active) for (const p of ALL_PLACES) if (dist2(p.x, p.z, f.x, f.z) < 110) m.beam({ x: p.x, y: this.groundAt(p.x, p.z), z: p.z }, 1.2, '#3fc1b0', 2.4);
      this.resort.lands.marks(m); this.sports.marks(m); if (!this.sports.goal) for (const q of this.goals()) { const y = q.p.y ?? Math.max(0, this.groundAt(q.p.x, q.p.z)), at = { x: q.p.x, y, z: q.p.z }; if (q.ring) m.ring(at, q.r * 0.6, '#ff7a45', f); else if (dist2(at.x, at.z, f.x, f.z) < 600) m.beam(at, Math.min(q.r, 6) * 0.7, '#ff7a45', q.p.y != null ? 40 : 14); }
    } else { const r = this.inside.room, y = r.y + this.level * STEP * (r.floors ? 1 : 0); if (!this.level) m.beam({ x: r.exit.x, y, z: r.exit.z }, 0.8, '#ffe2b8', 1.2); for (const s of r.spots) if ((s.f ?? 0) === this.level) m.beam({ x: s.x, y, z: s.z }, 0.7, s.id === 'floors' ? '#7fb4ff' : '#3fc1b0', 1.2); } m.end();
    this.gems.forEach((g, i) => { const t = TREASURE[i], on = !got.includes(i) && dist2(t.x, t.z, f.x, f.z) < 130; g.m.setEnabled(on); if (on) { g.m.rotationQuaternion = null; g.m.rotation.y = this.time * 2; g.m.position.y = g.y - 0.35 + Math.sin(this.time * 2.4) * 0.12; } });
  }

  frame() {
    const raw = this.engine.getDeltaTime() / 1000, dt = Math.min(0.1, raw) * (this.paused ? 1 : this.scenic.ramp(Math.min(0.1, raw)) * (this.started ? this.combat.ramp(Math.min(0.1, raw)) : 1) * (this.arsenal.open ? 0.2 : 1)), i = this.input; this.frameMs += (raw * 1000 - this.frameMs) * 0.05; this.fps = 1000 / this.frameMs; i.poll(dt); if (this.started) this.arsenal.update(); this.menus.nav(dt);
    if (this.started) { const esc = i.hitAny('pause'), map = i.hitAny('map'); if (esc || map) { if (this.menus.isOpen) { if (performance.now() - this.menuAt > 250) this.menus.close(); } else if (!this.busy) this.pauseMenu(map ? 'map' : undefined); } }
    if (!this.paused) {
      { const s = this.settings.season; this.sky.season = s === 'auto' ? seasonAt(this.state.d.life.hours) : Math.max(0, SEASONS.indexOf(s)); if (this.romance?.spring) this.sky.season = 0; }
      this.time += dt; if (this.started) this.play(dt); this.entry.update(dt); this.bystanders.update(dt); if (this.started) { this.pets.update(dt); this.hearts.update(dt); } this.storeys(); this.furnish(dt); if (!this.inside) { this.traffic.update(dt); this.peds.update(dt); this.beach.update(dt); if (this.started) { this.police.update(dt); this.life.gangs.update(dt); this.drops.update(dt); } this.isle.update(dt); this.resort.update(dt); } if (this.started) this.ambient.update(dt); this.blasts?.update(dt, this.camera.eye);
      this.update?.(dt); this.phys.update(dt); this.sea.view(this.phys.alpha, dt); this.fleet.view(this.phys.alpha, dt); this.ride(dt); this.player.view(this.phys.alpha, dt); const pl = this.player;
      this.chute!.setEnabled(pl.chute); if (pl.chute) { const p = pl.at(this.phys.alpha); this.chute!.position.set(p.x, p.y, p.z); this.chute!.rotationQuaternion = null; this.chute!.rotation.y = pl.yaw; }
      const v = pl.vehicle, t = v ? v.root.position : this.sea.head(pl.at(this.phys.alpha), pl.eyeLevel);
      this.camera.aim = this.combat.aiming; this.camera.low = pl.crouch; { /* the picture goes under with a diver, and never rests half in the water */ const w = pl.swimming && !this.inside ? poolAt(pl.here.x, pl.here.y, pl.here.z) ?? this.water.heightAt(pl.pos.x, pl.pos.z) : null; this.camera.lid = w == null ? null : { y: w, under: w - pl.pos.y > 1.75 || pl.dives }; } if (this.started) this.camera.update(dt, t, { x: i.lookX, y: i.lookY, zoom: i.zoom }, v, v ? v.yaw : pl.yaw, this.inside ? this.inside.room.y + (this.inside.room.floors ? Math.max(0, pl.pos.y - this.inside.room.y - 0.2) : 0) : poolAt(t.x, t.y, t.z) ?? heightAt(this.camera.eye.x, this.camera.eye.z), v ? null : { yaw: pl.yaw, speed: pl.speed, eyes: pl.eyeLevel, forward: pl.speed > 0.6 && i.axes.y > -0.3, grounded: pl.grounded }); else this.titleShot(dt); this.sea.tip();
      { const eyes = this.started && this.camera.eyes, c = pl.char; c.headless = eyes && !this.studio; c.peek(c.headless); this.cast.sunny = !this.inside && this.sky.hour > 8 && this.sky.hour < 18.5 && this.sky.wet < 0.15; pl.face = eyes && !v && !pl.dead && !pl.carried && pl.aim == null ? this.camera.yaw : null; if (this.started && !v) c.setVisible((eyes || this.camera.gap > 0.95) && !(this.sea.on?.out && this.sea.on.v.craft === 'jet') && !this.combat.scoped); if (v?.ride && c.riding) c.riding = eyes ? { ...v.ride, lean: Math.min(0.05, v.ride.lean) } : v.ride; for (const q of this.fleet.list) q.cabin = eyes && q === v; this.cabin.update(dt, eyes); if (eyes && v && !v.openTop) c.headless = true; }
      const eye = this.camera.eye; const fd = (f: { x: number; z: number }) => Math.hypot(f.x - eye.x, f.z - eye.z), fn = FLOOD.reduce((a, b) => (fd(b) < fd(a) ? b : a)), fl = fd(fn) < 420 ? fn : null; env.vec('eFlood', fl?.x ?? 0, fl?.z ?? 0, fl?.rx ?? 0, fl?.rz ?? 0); { /* pools, lakes and the sea alike */ const q = this.inside ? null : poolAt(eye.x, eye.y, eye.z), dry = q == null || q < -90; this.sky.underwater = eye.y < (dry ? this.water.heightAt(eye.x, eye.z) : q) - 0.05; this.sky.basin = !dry && this.sky.underwater; } this.undersea.sky(eye); this.cull(dt, eye); if (!this.started) this.sky.rate = 0; else this.sky.rate = 1 / 60; this.sky.tropic = Math.hypot(eye.x - DINO.x, eye.z - DINO.z) < DINO.half * 1.5; this.sky.update(dt, eye); this.water.update(dt, eye, this.sky); this.basins.update(dt, eye, this.sky, this.water, this.player.swimming ? { x: this.player.pos.x, z: this.player.pos.z, speed: this.player.speed } : null); this.fx.day = this.water.glow; this.neon.update(eye); this.wakes.update(dt, eye); this.undersea.update(this.paused ? 0 : dt, eye); this.sealife?.update(this.paused ? 0 : dt, eye); env.vec('eMisc', this.time % 3600, eye.x, eye.z, TREE_LOD(this.preset.near)); this.grass?.update(eye); this.fx.update(dt, eye, this.inside ? 0 : this.sky.wet, this.sky.gale, this.sky.cold = Math.max(this.sky.flurry, clamp((heightAt(eye.x, eye.z) - 46) / 12, 0, 1))); this.pushed(eye); const lit = Math.round(this.sky.night * 48) / 50; if (lit !== this.mats.lights.level) { this.mats.lights.level = lit; this.mats.world.markDirty(true); this.mats.deck.markDirty(true); } this.signals.update(this.time); this.wheel.update(this.time, Math.hypot(eye.x - 180, eye.z - 992) > this.sky.viewDist); this.glow.update(dt, eye, this.camera.yaw, this.sky.night, this.fleet.list, this.time, this.sky.gloom); this.shadows(dt, this.started ? t : this.titleAt); if (this.started) this.hud.update(dt); this.audio.update(dt);
    }
    if (this.studio) this.studioShot(dt); if (this.started) this.touch.update(); this.extras?.update(dt, this.player.vehicle && !this.inside && !this.paused ? Math.abs(this.player.vehicle.speed) : this.resort.speed, heightAt(this.player.pos.x, this.player.pos.z), this.player.pos, !!this.studio); this.adapt(raw); /* before drawing: a new size empties the canvas, which would show as a dark flicker */ this.scene.render(); this.input.endFrame();
  }
  private soles = 1;
  /** Shoe prints on the beach. */
  footprint() { const p = this.player, y = heightAt(p.pos.x, p.pos.z), snow = this.sports.snow.at(p.pos) > 0.3; if (this.inside || y < 0.1 || (y > 3.6 && !snow && this.sky.soak < 0.35) || Math.abs(p.pos.y - y) > 0.5 || surfaceAt(p.pos.x, p.pos.z)) return; const s = (this.soles = -this.soles), x = p.pos.x + Math.cos(p.yaw) * 0.12 * s, z = p.pos.z - Math.sin(p.yaw) * 0.12 * s; this.fx.shoe({ x, y: heightAt(x, z) + 0.02, z }, normalAt(x, z), p.yaw, snow); if (snow) this.fx.powder({ x, y: y + 0.03, z }, 1); }
  /** Plants lean away from the player, their car and the nearest big animals. Specks drift in the air among them. */
  private pushed(eye: V3) {
    const pl = this.player, v = pl.vehicle, p = v?.pos ?? pl.pos, wild = this.isle.near && this.isle.here, list: [number, number, number, number][] = this.inside ? [] : [[p.x, p.y + 0.2, p.z, v ? v.length * 0.62 : 0.9]];
    if (wild) for (const d of this.isle.dinos!.list.filter((d) => d.gone <= 0 && d.def.wide >= 0.5 && dist2(d.x, d.z, eye.x, eye.z) < 70).sort((a, b) => dist2(a.x, a.z, eye.x, eye.z) - dist2(b.x, b.z, eye.x, eye.z)).slice(0, 3)) list.push([d.x, d.y + 0.4, d.z, d.def.wide * d.scale + 1.2]);
    for (let i = 0; i < 4; i++) env.vec('eT' + i, ...(list[i] ?? ([0, 0, 0, 0] as [number, number, number, number]))); const y = heightAt(eye.x, eye.z), lush = !this.inside && y > 4.4 && y < 70 && eye.y - y < 14 && this.sky.wet < 0.3 && !surfaceAt(eye.x, eye.z); this.fx.air(eye, lush ? (wild ? 1.6 : 0.6) : 0, this.sky.night);
  }
  private titleT = 0;
  /** Slow drift above a downtown junction behind the title. */
  private titleShot(dt: number) { this.titleT += dt; const a = 2.5 + Math.sin(this.titleT * 0.05) * 0.35, c = this.camera, e = { x: this.titleAt.x - Math.sin(a) * 62, y: 27, z: this.titleAt.z - Math.cos(a) * 62 }; c.eye = e; c.yaw = a; c.cam.position.set(e.x, e.y, e.z); c.cam.setTarget(new Vector3(this.titleAt.x, 15, this.titleAt.z)); void damp; }
  update: ((dt: number) => void) | null = null;
  /** Adds map pieces that were built after the game started. */
  addCells(l: Mesh[], casts = false) { for (const m of l) { m.setEnabled(false); this.cells.push(m); this.cellSet.add(m); if (casts) this.near.push(m); } this.candidates.dirty = true; }
  /** Hides map cells beyond the fog. The view opens up with altitude, so flying shows the whole island. */
  cull(dt: number, eye: V3) {
    const want = this.preset.view * (1 + Math.min(1.4, Math.max(0, eye.y - 40) / 130) + Math.max(0, eye.y - 260) / 420); this.sky.viewDist += (want - this.sky.viewDist) * Math.min(1, dt * 1.5);
    this.cullT -= dt; if (this.cullT > 0) return; this.cullT = 0.3; const far = this.sky.viewDist;
    for (const m of this.cells) { const b = m.getBoundingInfo().boundingBox, dx = Math.max(0, Math.abs(eye.x - b.centerWorld.x) - b.extendSizeWorld.x), dz = Math.max(0, Math.abs(eye.z - b.centerWorld.z) - b.extendSizeWorld.z), reach = b.maximumWorld.y > 120 && m.material === this.mats.ground ? far + 800 : far, on = dx * dx + dz * dz < reach * reach; if (m.isEnabled() !== on) { m.setEnabled(on); this.candidates.dirty = true; } }
  }
  private shadows(dt: number, t: V3) {
    const g = this.shadow; if (!g) return; const d = this.sky.dir, l = this.sky.sun, q = 4; l.position.set(Math.round(t.x / q) * q + d.x * 200, t.y + d.y * 200, Math.round(t.z / q) * q + d.z * 200);
    this.shadowT -= dt; if (this.shadowT > 0) return; this.shadowT = 0.2; this.casters!.refresh(t, d);
  }
  /** Lowers the internal resolution when frames run long, raises it again when there is room. */
  private adapt(raw: number) { this.peak = Math.max(this.peak * (1 - Math.min(1, raw * 0.4)), raw * 1000); if (!this.settings.autoRes || raw > 0.5) return; if (this.running && this.started && !this.paused) { const n = this.eased; this.eased = ease(n, raw, this.fps, this.res > (1.6 / (this.preset.res * sharpness()))); if (this.eased.rest > n.rest) { void this.applyExtras(); this.toast('One extra effect was rested to keep the game smooth. Changing a setting brings it back.', 'info'); } } this.resT += raw; if (this.resT < 1.5) return; this.resT = 0; const base = 1 / (this.preset.res * sharpness()), max = base * 1.75; let r = this.res; if (this.fps < 38) r = Math.min(max, r * 1.12); else if (this.fps > 56) r = Math.max(base, r / 1.08); if (Math.abs(r - this.res) > 0.01) { this.res = r; this.engine.setHardwareScalingLevel(r); } }
  get resolution() { return 1 / this.res; }
  /** The border of the sea. */ border = new Border();
  trouble = new Trouble(typeof localStorage === 'undefined' ? null : localStorage);
  start() {
    this.engine.runRenderLoop(() => this.guarded());
    /* the graphics card can take its memory back, after sleep for example; the engine repairs the picture by itself when it is returned */
    let gone = 0; this.engine.onContextLostObservable.add(() => { this.trouble.write('Graphics context lost', this.situation()); gone = window.setTimeout(() => this.halt(), 8000); }); this.engine.onContextRestoredObservable.add(() => clearTimeout(gone));
  }
  private halted = false;
  /** Runs a frame so that an error costs one frame, not the whole game. */
  private guarded() {
    if (this.halted) return; try { this.frame(); this.trouble.fine(); } catch (e) {
      console.error(e); const over = this.trouble.failed(e, this.situation(), performance.now() / 1000); this.input.endFrame(); if (over) return this.halt(); try { this.scene.render(); } catch { /* the next frame tries again */ }
    }
  }
  /** Where the player was and what they were doing, for the error report. */
  private situation() { try { const p = this.focus, v = this.player.vehicle; return `${this.inside ? 'in ' + this.inside.room.id : `at ${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}`}; ${v ? 'driving ' + v.def.id : 'on foot'}; race ${this.races?.def?.id ?? 'none'}, count ${this.races?.count?.toFixed(1) ?? 0}; mission ${this.story?.run?.m.id ?? 'none'}; ${this.settings.quality}`; } catch { return 'unknown'; } }
  /** The game cannot go on: saves and offers a fresh start. */
  halt() {
    if (this.halted) return; this.halted = true; this.input.enabled = false; this.input.unlock(); try { this.audio.mute(true); } catch { /* silent anyway */ }
    const box = document.createElement('div'), go = document.createElement('button'); box.className = 'halt'; box.setAttribute('role', 'alertdialog'); box.innerHTML = '<h2>The game ran into a problem</h2><p>Saving your progress.</p>'; go.className = 'btn go'; go.textContent = 'Restart the game'; go.disabled = true; go.onclick = () => location.reload(); box.append(go); document.getElementById('ui')!.append(box);
    const said = box.querySelector('p')!, ready = (t: string) => { said.textContent = t; go.disabled = false; go.focus(); }; void Promise.race([this.save().catch(() => false), new Promise<boolean>((r) => setTimeout(() => r(false), 4000))]).then((ok) => ready(ok ? 'Your progress is saved. Restarting takes a few seconds.' : 'Restarting takes a few seconds. You continue from your last save.'));
  }
  /** The longest recent frame, in milliseconds. */ private peak = 0;
  /** Everything the frame monitor shows. */
  meter() { const q = this.report(), m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; return `${Math.round(q.fps)} FPS · ${this.frameMs.toFixed(1)} ms, longest ${Math.round(this.peak)} ms · ${q.draws} draw calls · ${Math.round(q.tris / 1000)}k triangles · resolution ${Math.round(q.res * 100)}%${m ? ` · ${Math.round(m.usedJSHeapSize / 1048576)} MB` : ''}`; }
  report() { return { fps: +this.fps.toFixed(1), res: +this.resolution.toFixed(2), draws: this.stats.drawCallsCounter.current, tris: Math.round(this.scene.getActiveIndices() / 3), bodies: this.phys.world.bodies.len(), colliders: this.phys.world.colliders.len(), vehicles: this.fleet.list.length }; }
  static V = Vector3;
}

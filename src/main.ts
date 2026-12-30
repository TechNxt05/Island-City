import './style.css';
import { Game } from './game/game';

/** Pictures of the island and a tip each, shown while the game loads. */
const SCENES: [string, string][] = [['downtown', 'Tab opens the weapon ring, and time slows while you choose.'], ['alps', 'The cable car from Mirror Lake climbs to the top of Mount Alba.'], ['coast', 'T opens your phone. Call a cab or have your own car brought to you.'], ['neon', 'The casino, the club and the bar only fill up after dark.'], ['dino', 'Raptors hunt in packs. Long-necks are gentle giants.']];
function slides(root: HTMLElement) {
  const art = root.querySelector('.art')!, tip = root.querySelector('.tip')!, touch = matchMedia('(pointer: coarse)').matches, first = Math.floor(Date.now() / 60000) % SCENES.length; let n = 0, on = true;
  const next = () => { if (!on) return; const [name, text] = SCENES[(first + n++) % SCENES.length], i = new Image(); i.alt = ''; i.onload = () => { if (!on) return; art.append(i); void i.offsetWidth; i.classList.add('on'); tip.textContent = touch ? text.replace('Tab opens the weapon ring', 'The weapon button opens the weapon ring').replace('T opens your phone', 'The phone button opens your phone') : text; setTimeout(() => { while (art.children.length > 1) art.firstChild!.remove(); }, 1300); setTimeout(next, 3600); }; i.src = `assets/art/${name}.webp`; }; next(); return () => { on = false; };
}
const ui = document.getElementById('ui')!, load = document.createElement('div');
load.className = 'load'; load.innerHTML = '<div class="art"></div><h1>Island<br>City</h1><p class="tip"></p><div class="p"><i></i></div><span role="status">Starting</span>'; ui.append(load); const stop = slides(load);
const bar = load.querySelector('i')!, text = load.querySelector('span')!;
let failed = false; const fail = (why: string) => { failed = true; text.textContent = why; };
try {
  const game = new Game(document.getElementById('view') as HTMLCanvasElement), w = window as unknown as { game: Game; ready: boolean }; w.game = game;
  /* the game was updated while this page was open, so a part it still needs is gone: save, and offer the new version */ let told = false; addEventListener('vite:preloadError', () => { if (told || !game.started) return; told = true; void game.save(); game.toast('The game has been updated. Your progress is saved. Reload the page to get everything.', 'info'); });
  game.load((f, t) => { if (failed) return; bar.style.transform = `scaleX(${f})`; text.textContent = t; }).then(() => { game.start(); game.fetchMore(); stop(); load.remove(); game.menus.showTitle(game.hasSave, (fresh, look) => void game.begin(fresh, look)); w.ready = true; })
    .catch((e) => { console.error(e); fail('The game could not load. Check your connection, then reload this page.'); });
} catch (e) { console.error(e); fail('This browser cannot show 3D graphics. Turn on hardware acceleration in its settings, or try another browser.'); }

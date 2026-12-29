import './style.css';
import { Game } from './game/game';

const ui = document.getElementById('ui')!, load = document.createElement('div');
load.className = 'load'; load.innerHTML = '<h1>Island<br>City</h1><div class="p"><i></i></div><span role="status">Starting</span>'; ui.append(load);
const bar = load.querySelector('i')!, text = load.querySelector('span')!;
let failed = false; const fail = (why: string) => { failed = true; text.textContent = why; };
try {
  const game = new Game(document.getElementById('view') as HTMLCanvasElement), w = window as unknown as { game: Game; ready: boolean }; w.game = game;
  game.load((f, t) => { if (failed) return; bar.style.transform = `scaleX(${f})`; text.textContent = t; }).then(() => { game.start(); game.fetchMore(); load.remove(); game.menus.showTitle(game.hasSave, (fresh, look) => void game.begin(fresh, look)); w.ready = true; })
    .catch((e) => { console.error(e); fail('The game could not load. Check your connection, then reload this page.'); });
} catch (e) { console.error(e); fail('This browser cannot show 3D graphics. Turn on hardware acceleration in its settings, or try another browser.'); }

// Films the real game frame by frame: the clock inside the page only moves when a frame is taken, so the picture is smooth however slow the computer is.
// Usage: node tools/film/rig.mjs <clips.mjs> <output folder> [names, comma separated] [WxH] [stills]
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
const [, , file, out, only = '', size = '1920x1080', stills] = process.argv, [W, H] = size.split('x').map(Number), FPS = 30, FF = process.env.FFMPEG ?? 'ffmpeg';
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); /* whoever uses the computer comes first; the browser and ffmpeg inherit this */ mkdirSync(out, { recursive: true }); const { CLIPS, prepare } = await import(pathToFileURL(path.resolve(file)).href), want = only ? only.split(',') : CLIPS.map((c) => c.name).filter((n) => !existsSync(path.join(out, n + '.mp4')));
let enc = null; const srv = createServer((q, r) => { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }; if (q.method === 'OPTIONS') { r.writeHead(204, h); return r.end(); } const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { const done = () => { r.writeHead(200, h); r.end('ok'); }; if (!enc || enc.stdin.destroyed) return done(); if (enc.stdin.write(Buffer.concat(b))) done(); else enc.stdin.once('drain', done); }); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
let b, page, dead = true, used = 0; const ev = (f, a) => page.evaluate(f, a), sleep = (ms) => page.waitForTimeout(ms);
/** A fresh browser; one that has shown many islands runs short of memory. */
async function open() {
  await b?.close().catch(() => {}); used = 0; b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  dead = false; page = await b.newPage({ viewport: { width: W, height: H } }); let said = 0; page.on('pageerror', (e) => said++ < 4 && console.log('PAGE', (e.stack ?? e.message).slice(0, 1200))); page.on('console', (m) => m.type() === 'error' && said++ < 4 && console.log('CONSOLE', m.text().slice(0, 1200))); page.on('crash', () => { dead = true; console.log('PAGE CRASHED'); });
  await page.addInitScript((q) => void (window.__q = q), process.env.QUALITY ?? 'ultra');
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve(); /* never takes hold of the real mouse */
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), T = (window.__film = { on: false, t: 0, off: 0, q: new Map(), id: 1e6 });
    performance.now = () => (T.on ? T.t : now() + T.off);
    /* every frame request waits in one list; in normal time the browser empties it, while filming only step() does */
  const all = () => { const q = [...T.q.values()]; T.q.clear(); for (const f of q) f(performance.now()); }; window.requestAnimationFrame = (f) => { T.q.set(++T.id, f); return T.id; }; window.cancelAnimationFrame = (i) => void T.q.delete(i); const pump = () => { raf(pump); if (!T.on) all(); }; raf(pump);
  T.start = () => { T.t = performance.now(); T.on = true; }; T.stop = () => { T.off = T.t - now(); T.on = false; };
  T.step = (ms) => { T.t += ms; all(); };
    localStorage.setItem('island-city-settings', JSON.stringify({ quality: window.__q ?? 'ultra', grain: true, autoRes: false, volume: 0, music: 0, shake: 0.35, ...(window.__set ?? {}) }));
  });
  await page.goto(process.env.GAME ?? 'http://localhost:5199/?debug=1'); await page.waitForFunction('window.ready===true', null, { timeout: 120000 }); await page.click('.title .btn.go'); await page.waitForFunction(() => game.started, null, { timeout: 60000 });
  await ev((p) => { window.__port = p; game.engine.setHardwareScalingLevel(1); /* as sharp as the film itself, no more */ }, port); await prepare(ev, sleep);
}
/** Takes n frames, calling `each(t, dt, state)` inside the page before each one. */
const roll = (n, each, arg, send) => ev(async ([n, src, arg, FPS, port, send]) => {
  const T = window.__film, fn = new Function('return (' + src + ')')(), c = document.querySelector('#view'); let wait = null; if (!T.on) T.start();
  for (let i = 0; i < n; i++) { if (i % 30 === 0) await new Promise((r) => setTimeout(r)); /* a rest must come before a frame is drawn: after it, the browser wipes the picture before it is saved */ fn(i / FPS, 1 / FPS, window.S, arg); T.step(1000 / FPS); if (!send) continue; const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)); if (wait) await wait; wait = fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: blob }); } if (wait) await wait;
}, [n, each.toString(), arg, FPS, port, send]);
/** Lets go of the browser, and then waits until the computer has memory to spare. */
async function close() { try { await b?.close(); } catch { /* already gone */ } b = null; }
async function room() { const need = +(process.env.ROOM ?? 4.5); for (let k = 0; k < 60 && os.freemem() / 2 ** 30 < need; k++) { if (!k) console.log('waiting for memory,', (os.freemem() / 2 ** 30).toFixed(1), 'GB free'); await new Promise((r) => setTimeout(r, 5000)); } if (os.freemem() / 2 ** 30 < need) { console.log('stopped: too little memory'); process.exit(3); } }
for (const name of want) {
  const c = CLIPS.find((q) => q.name === name); if (!c) { console.log('no clip', name); continue; } for (let k = 0; (dead || used >= +(process.env.EACH ?? 1)) && k < 4; k++) { try { await close(); await room(); await open(); } catch (e) { dead = true; console.log('start failed, trying again', String(e.message).slice(0, 80)); await new Promise((r) => setTimeout(r, 3000)); } } used++; const t0 = Date.now();
  try {
    await ev(() => { window.__film.on && window.__film.stop(); window.S = {}; window.reset(); }); await c.set({ ev, sleep, page }); await sleep(c.wait ?? 1200);
    await roll(Math.round((c.warm ?? 0.5) * FPS), c.each, c.arg, false); const n = Math.round((stills ? c.len : Math.min(c.len, +(process.env.LONGEST ?? 7))) * FPS);
    if (stills) { const at = [0.08, 0.5, 0.92]; let p = 0; for (const [i, k] of at.entries()) { const m = Math.round(n * k); await ev(() => 0); await roll(m - p, `(t,dt,S,arg)=>(${c.each.toString()})(t+${p / FPS},dt,S,arg)`, c.arg, false); p = m; const url = await ev(() => { const T = window.__film; T.step(0.001); return (document.querySelector('#view')).toDataURL('image/jpeg', 0.85); }); (await import('node:fs')).writeFileSync(path.join(out, `${name}-${i}.jpg`), Buffer.from(url.split(',')[1], 'base64')); } }
    else { enc = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-g', '30', '-pix_fmt', 'yuv420p', path.join(out, name + '.part.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] }); const e = enc, end = new Promise((ok) => e.on('close', ok)); await roll(n, c.each, c.arg, true); e.stdin.end(); await end; enc = null; (await import('node:fs')).renameSync(path.join(out, name + '.part.mp4'), path.join(out, name + '.mp4')); }
    console.log('ok', name, ((Date.now() - t0) / 1000).toFixed(0) + 's', await ev(() => JSON.stringify(window.S.note ?? '') + ' ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB'));
  } catch (e) { dead = true; console.log('FAILED', name, String(e.stack).slice(0, 1800)); }
}
await close(); srv.close();

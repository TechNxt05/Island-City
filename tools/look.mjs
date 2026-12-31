// Opens the game in the installed Chrome with the real GPU, runs a script and saves screenshots.
// Usage: node tools/look.mjs <scenario.mjs> <output folder> [url]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [, , file, out, url = 'http://localhost:5199/?debug=1'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 400)); }); page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); page.on('crash', () => errors.push('PAGE CRASHED')); page.on('pageerror', (e) => errors.push('PAGE ' + e.message + '\n' + (e.stack ?? '').slice(0, 500)));
const t0 = Date.now(); await page.goto(url);
try { await Promise.race([page.waitForFunction('window.ready===true', null, { timeout: 40000 }), /* no point waiting once loading has failed */ new Promise((_, no) => { page.on('crash', () => no()); page.on('pageerror', () => no()); page.on('console', (m) => { if (/Unable to compile effect|Unknown model part/.test(m.text())) setTimeout(no, 500); }); })]); console.log('loaded in', Date.now() - t0, 'ms'); } catch { console.log('NOT READY', await page.title()); }
const shot = async (n) => { await page.screenshot({ path: path.join(out, n + '.png') }); };
try { const s = await import(pathToFileURL(path.resolve(file)).href); await s.default({ page, shot, sleep: (ms) => page.waitForTimeout(ms), ev: (f, a) => page.evaluate(f, a) }); } catch (e) { console.log('SCENARIO', e.message); }
const uniq = [...new Set(errors)]; console.log(uniq.length ? 'ERRORS\n' + uniq.slice(0, 12).join('\n') : 'no console errors'); await b.close();

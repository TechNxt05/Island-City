// Scenario for look.mjs: plays through the basics and fails loudly if anything breaks.
// Usage: node tools/look.mjs tools/smoke.mjs <output folder> [url]
export default async ({ page, shot, sleep, ev }) => {
  const check = (n, ok, extra = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, extra); if (!ok) process.exitCode = 1; };
  await page.click('.title .btn.go'); await page.waitForFunction(() => game.started, null, { timeout: 20000 }); await sleep(1500); check('starts on foot', await ev(() => game.started && game.player.grounded && !game.player.vehicle));
  await page.keyboard.down('KeyW'); await sleep(900); const walk = await ev(() => game.player.speed); await page.keyboard.up('KeyW'); check('walks', walk > 2, walk.toFixed(1) + ' m/s');
  await ev(() => { const v = game.fleet.spawnAt('sports', -190, -203, -Math.PI / 2, '#d8433f'), d = v.door(1); game.player.teleport({ x: d.x, y: v.pos.y + 0.2, z: d.z }); }); await sleep(300); await page.keyboard.press('KeyF'); await page.waitForFunction(() => game.player.vehicle && !game.entry.busy, null, { timeout: 8000 }).catch(() => {}); check('enters a car', await ev(() => !!game.player.vehicle));
  await page.keyboard.down('KeyW'); await sleep(2200); const sp = await ev(() => game.player.vehicle.speed); await page.keyboard.up('KeyW'); check('drives', sp > 12, (sp * 3.6).toFixed(0) + ' km/h');
  await page.keyboard.down('KeyS'); await sleep(2500); await page.keyboard.up('KeyS'); await ev(() => game.player.vehicle.phys.body.setLinvel({ x: 0, y: 0, z: 0 }, true)); await page.keyboard.press('KeyF'); await page.waitForFunction(() => !game.player.vehicle && !game.entry.busy, null, { timeout: 8000 }).catch(() => {}); check('gets out', await ev(() => !game.player.vehicle));
  await page.keyboard.press('KeyM'); await sleep(400); check('map opens', await page.isVisible('.fullmap')); await page.keyboard.press('KeyM'); await sleep(300); check('map closes', !(await page.$('.fullmap')));
  await ev(() => { game.player.teleport({ x: -52, y: 7, z: 151 }); game.camera.cut(); }); await sleep(5000); const r = await ev(() => ({ ...game.report(), cars: game.traffic.cars.length, peds: game.peds.list.length })); check('traffic and people', r.cars > 3 && r.peds > 3, `${r.cars} cars, ${r.peds} people`); check('30 FPS in the city', r.fps >= 30, JSON.stringify(r)); await shot('smoke');
  await ev(async () => { game.state.d.money = 4321; await game.save(); }); await page.reload(); await page.waitForFunction('window.ready===true', null, { timeout: 40000 }); check('save survives a reload', (await ev(() => game.state.money)) === 4321);
};

// Test del livello 1: apre la build in Chromium (computer e iPhone simulato) e controlla
// "si vede, si capisce?": scelta della creatura, HUD e comandi dentro lo schermo, vittoria giocando, sconfitta stando fermi.
// Uso: npm run build && node tests/livello-1.test.mjs     (screenshot in tests/out/)
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../../livello-1');
const out = resolve(import.meta.dirname, 'out');
await mkdir(out, { recursive: true });
const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = join(radice, url.pathname === '/' ? 'index.html' : url.pathname);
  try {
    res.writeHead(200, { 'content-type': tipi[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

const errori = [];
const verifica = (ok, msg) => { console.log(`${ok ? 'OK ' : 'NO '} ${msg}`); if (!ok) errori.push(msg); };
const dentro = (b, vp) => b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function apri(ctx, nome, query) {
  const page = await (await browser.newContext(ctx)).newPage();
  page.on('pageerror', (e) => errori.push(`${nome}: ${e.message}`));
  await page.goto(`${base}?${query}`);
  await page.waitForSelector('body[data-pronta="si"]', { timeout: 30000 });
  return page;
}
const stato = (page) => page.evaluate(() => window.__livello.stato());

for (const [nome, ctx] of [['computer', { viewport: { width: 1280, height: 720 } }], ['iphone', devices['iPhone 13']]]) {
  // 1. la scelta della creatura
  let page = await apri(ctx, nome, '');
  const vp = page.viewportSize();
  // il nome, all'inizio
  verifica(await page.locator('#campo-nome').isVisible(), `${nome}: all'inizio si sceglie il nome`);
  await page.fill('#campo-nome', 'Leo');
  await page.screenshot({ path: join(out, `livello-1-nome-${nome}.png`) });
  await page.click('#form-nome button[type=submit]');
  await page.waitForSelector('#scelta .carta:not([disabled])', { timeout: 30000 });
  const carte = await page.locator('#scelta .carta[data-tipo]').all();
  verifica(carte.length === 2, `${nome}: si sceglie fra 2 creature`);
  verifica(dentro(await page.locator('#amici').boundingBox(), vp), `${nome}: il bottone "Gioca con gli amici" sta dentro lo schermo`);
  for (const c of carte) verifica(dentro(await c.boundingBox(), vp), `${nome}: la carta "${(await c.textContent()).trim().split('\n')[0]}" sta dentro lo schermo`);
  await page.screenshot({ path: join(out, `livello-1-scelta-${nome}.png`) });

  // 2. si sceglie il pony: HUD e comandi
  await page.click('.carta[data-tipo="unicorno"]');
  await page.waitForTimeout(1500);
  const s = await stato(page);
  verifica(s?.giocatore === 'unicorno' && s.esito === 'gioco', `${nome}: si gioca con il pony unicorno (${JSON.stringify(s)})`);
  verifica(dentro(await page.locator('.hud').boundingBox(), vp), `${nome}: l'HUD sta dentro lo schermo`);
  if (nome === 'iphone') {
    const lev = await page.locator('#levetta').boundingBox();
    verifica(dentro(lev, vp), `${nome}: la levetta sta dentro lo schermo`);
    verifica((await page.locator('#magia').count()) === 0, `${nome}: un solo comando, niente tasto magia separato`);
    // tenendo premuto e trascinando verso l'alto si corre e si spara insieme
    const cx = lev.x + lev.width / 2, cy = lev.y + lev.height / 2;
    const prima = await page.evaluate(() => window.__livello.colpi());
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 50, { steps: 4 });
    await page.waitForTimeout(1200);
    const dopo = await page.evaluate(() => window.__livello.colpi());
    await page.mouse.up();
    verifica(dopo > prima, `${nome}: tenendo premuta la levetta la creatura spara da sola (${dopo - prima} colpi)`);
    // le quattro direzioni: dal punto di primo tocco, il dito verso destra porta la creatura a destra dello schermo, ecc.
    for (const [verso, dx, dy, attesa] of [['destra', 60, 0, 1], ['sinistra', -60, 0, -1], ['su', 0, -60, 0], ['giù', 0, 60, 0]]) {
      const da = await page.evaluate(() => ({ p: window.__livello.posizione(), r: window.__livello.destraSchermo() }));
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 3 });
      await page.waitForTimeout(900); // tenendo a lungo: la creatura non deve girare in tondo
      const a = await page.evaluate(() => window.__livello.posizione());
      const r2 = await page.evaluate(() => window.__livello.destraSchermo());
      await page.mouse.up();
      verifica(Math.abs(r2.x * da.r.x + r2.z * da.r.z - 1) < 0.01, `${nome}: mentre si tiene premuto verso ${verso} la telecamera non gira`);
      const mx = a.x - da.p.x, mz = a.z - da.p.z;
      const versoDestra = mx * da.r.x + mz * da.r.z; // quanto si è spostata verso la destra dello schermo
      const avanti = mx * da.r.z - mz * da.r.x; // quanto verso il fondo dello schermo (in avanti)
      const ok = attesa === 1 ? versoDestra > 0.3 : attesa === -1 ? versoDestra < -0.3 : (dy < 0 ? avanti > 0.3 : avanti < -0.3);
      verifica(ok, `${nome}: dito verso ${verso}, la creatura va verso ${verso} (a destra ${versoDestra.toFixed(2)} m, avanti ${avanti.toFixed(2)} m)`);
      await page.waitForTimeout(2500); // la telecamera torna dietro la creatura
    }
  } else {
    verifica(await page.locator('#aiuto').isVisible(), `${nome}: al computer si vedono i tasti da usare`);
  }
  await page.screenshot({ path: join(out, `livello-1-gioco-${nome}.png`) });
  await page.close();

  // 3. giocando (pilota automatico) si vince
  page = await apri(ctx, nome, 'creatura=dino&auto=1&veloce=2');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: join(out, `livello-1-battaglia-${nome}.png`) });
  await page.waitForFunction(() => window.__livello.stato()?.esito !== 'gioco', null, { timeout: 120000 }).catch(() => {});
  const vinta = await stato(page);
  verifica(vinta.esito === 'vittoria' && vinta.convertite === 4, `${nome}: giocando si convertono tutte e 4 le guardie e si vince (festa ${Math.round(vinta.festa * 100)}%, ${vinta.t.toFixed(0)} s di gioco)`);
  await page.waitForSelector('#fine:not([hidden])', { timeout: 10000 }).catch(() => {});
  verifica(/salva/.test(await page.textContent('#titolo-fine')), `${nome}: la schermata dice che la festa è salva`);
  await page.screenshot({ path: join(out, `livello-1-vittoria-${nome}.png`) });
  await page.close();
}

// 4. stando fermi le guardie smontano il sound system: gli aiutanti da soli non bastano
const page = await apri({ viewport: { width: 1280, height: 720 } }, 'fermo', 'creatura=dino&veloce=8');
await page.waitForFunction(() => window.__livello.stato()?.esito !== 'gioco', null, { timeout: 120000 }).catch(() => {});
const persa = await stato(page);
verifica(persa.esito === 'sconfitta', `fermo: senza giocare si perde (convertite ${persa.convertite} di 4, ${persa.t.toFixed(0)} s)`);
await page.waitForSelector('#fine:not([hidden])', { timeout: 10000 }).catch(() => {});
await page.screenshot({ path: join(out, 'livello-1-sconfitta.png') });

await browser.close();
server.close();
if (errori.length) { console.log('\nFALLITO:\n- ' + errori.join('\n- ')); process.exit(1); }
console.log('\nTutto verde.');

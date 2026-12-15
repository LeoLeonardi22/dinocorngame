// Test della prova eserciti: apre la build in Chromium, controlla che la scena parta e salva gli screenshot.
// Uso: npm run build && npm test     (screenshot e rapporto in tests/out/)
// "Si vede, si capisce?": il test controlla anche che il pannello stia dentro lo schermo e che la scena non sia vuota.
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../../prova-eserciti');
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
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [nome, ctx] of [['computer', { viewport: { width: 1280, height: 720 } }], ['iphone', devices['iPhone 13']]]) {
  const page = await (await browser.newContext(ctx)).newPage();
  page.on('pageerror', (e) => errori.push(`${nome}: ${e.message}`));
  await page.goto(`${base}?n=800&orbita=0`);
  await page.waitForSelector('body[data-pronta="si"]', { timeout: 20000 });
  await page.waitForTimeout(2500);
  const eroe = await page.waitForFunction(() => window.__prova.eroe() === 'glb', null, { timeout: 20000 }).then(() => 'glb', () => 'segnaposto');
  verifica(eroe === 'glb', `${nome}: il DinoCorn alato vero (GLB) ha preso il posto del segnaposto (${eroe})`);
  const creature = await page.textContent('#creature');
  verifica(creature.replace(/\D/g, '') === String(800 + 200 + 1), `${nome}: il pannello conta 1.001 creature (legge "${creature}")`);
  const motore = await page.textContent('#motore');
  verifica(/WebGPU|WebGL 2/.test(motore), `${nome}: motore grafico indicato (${motore})`);
  const box = await page.locator('.pannello').boundingBox();
  const vp = page.viewportSize();
  verifica(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height, `${nome}: il pannello sta tutto dentro lo schermo`);
  const shot = join(out, `prova-eserciti-${nome}.png`);
  const png = await page.screenshot({ path: shot });
  verifica(png.length > 30000, `${nome}: la scena non è vuota (screenshot ${Math.round(png.length / 1024)} kB)`);
  console.log(`    screenshot: ${shot}`);
}
await browser.close();
server.close();
if (errori.length) { console.log('\nFALLITO:\n- ' + errori.join('\n- ')); process.exit(1); }
console.log('\nTutto verde.');

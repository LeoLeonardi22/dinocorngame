// Test della prova di volo: apre la build in Chromium come iPhone e controlla "si vede, si capisce?":
// schermata iniziale, il dito che vira e fa scendere, l'arcobaleno che converte, vittoria in volo automatico, sconfitta da fermi.
// Uso: npm run build && node tests/volo.test.mjs     (screenshot in tests/out/)
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../../volo');
const out = resolve(import.meta.dirname, 'out');
await mkdir(out, { recursive: true });
const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.json': 'application/json', '.jpg': 'image/jpeg' };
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
const stato = (p) => p.evaluate(() => window.__volo.stato());

async function apri(query) {
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  page.on('pageerror', (e) => errori.push(e.message));
  await page.goto(`${base}?${query}`);
  await page.waitForSelector('body[data-pronta="si"]', { timeout: 60000 });
  return page;
}

// 1. schermata iniziale e comandi a un dito
let page = await apri('');
verifica(await page.locator('#inizio').isVisible() && /orda/i.test(await page.textContent('#inizio')), 'all\'inizio si spiega cosa succede');
await page.screenshot({ path: join(out, 'volo-inizio.png') });
await page.tap('#vola');
await page.waitForTimeout(300);
const zona = await page.locator('#zona-levetta').boundingBox();
const cx = zona.x + zona.width / 2;
const cy = zona.y + zona.height * 0.6;
async function trascina(dx, dy, ms) {
  const cdp = await page.context().newCDPSession(page);
  const punto = (x, y) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(cx, cy) });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(cx + (dx * i) / 6, cy + (dy * i) / 6) });
  await page.waitForTimeout(ms);
  const s = await stato(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return s;
}
let s0 = await stato(page);
let s1 = await trascina(60, 0, 800);
const girata = Math.atan2(Math.sin(s1.dir - s0.dir), Math.cos(s1.dir - s0.dir));
verifica(girata < -0.3, `dito a destra: vira a destra (direzione ${girata.toFixed(2)} rad)`);
verifica(s1.spara, 'mentre il dito è giù, spara l\'arcobaleno');
await page.screenshot({ path: join(out, 'volo-virata.png') });
s0 = await stato(page);
s1 = await trascina(0, -60, 900);
verifica(s1.quota < s0.quota - 3, `dito in su: scende in picchiata (quota da ${s0.quota.toFixed(1)} a ${s1.quota.toFixed(1)} m)`);
s0 = s1;
s1 = await trascina(0, 60, 900);
verifica(s1.quota > s0.quota + 3, `dito in giù: risale (quota da ${s0.quota.toFixed(1)} a ${s1.quota.toFixed(1)} m)`);
await page.waitForTimeout(300);
verifica(!(await stato(page)).spara, 'lasciando il dito non spara più');
await page.context().close();

// 2. in volo automatico si vince, convertendo l'orda
page = await apri('auto=1&veloce=4');
await page.tap('#vola');
await page.waitForTimeout(5000);
await page.screenshot({ path: join(out, 'volo-arcobaleno.png') });
await page.waitForFunction(() => window.__volo.stato().esito !== 'gioco', null, { timeout: 120000 }).catch(() => {});
let s = await stato(page);
verifica(s.esito === 'vittoria', `volando bene si vince: ${s.convertite} di ${s.totale} guardie in ${Math.round(s.t)} s, motore ${await page.evaluate(() => window.__volo.motore())}`);
await page.waitForSelector('#fine:not([hidden])', { timeout: 5000 }).catch(() => {});
await page.screenshot({ path: join(out, 'volo-vittoria.png') });
await page.context().close();

// 3. senza toccare niente si perde
page = await apri('veloce=8');
await page.tap('#vola');
await page.waitForFunction(() => window.__volo.stato().esito !== 'gioco', null, { timeout: 120000 }).catch(() => {});
s = await stato(page);
verifica(s.esito === 'sconfitta', `senza giocare l'orda smonta il sound system (${Math.round(s.t)} s)`);

await browser.close();
server.close();
if (errori.length) { console.log('\nFALLITO:\n- ' + errori.join('\n- ')); process.exit(1); }
console.log('\nTutto verde.');

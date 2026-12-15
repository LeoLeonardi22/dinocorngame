// Test del livello 1 in due: due schede dello stesso browser collegate con BroadcastChannel (rete=locale).
// Controlla: nome e sala d'attesa, scelta della creatura, "Si parte", che l'amico guidi davvero la sua creatura,
// i nomi sopra le creature, e che i due schermi vedano la stessa partita.
// Uso: npm run build && node tests/livello-1-rete.test.mjs     (screenshot in tests/out/)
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
// le due schede devono stare nello stesso contesto perché BroadcastChannel le colleghi
const ctx = await browser.newContext({ ...devices['iPhone 13'] });

async function entra(query, nome) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errori.push(`${nome}: ${e.message}`));
  await page.goto(`${base}?${query}`);
  await page.waitForSelector('body[data-pronta="si"]', { timeout: 30000 });
  await page.fill('#campo-nome', nome);
  await page.click('#form-nome button[type=submit]');
  return page;
}

// Leo apre la partita
const host = await entra('rete=locale&stanza=prova-test&auto=0', 'Leo');
await host.waitForSelector('#amici:not([disabled])', { timeout: 30000 });
await host.click('#amici');
await host.waitForSelector('#sala:not([hidden])');
const link = await host.inputValue('#link');
verifica(link.includes('unisciti=prova-test'), `host: c'è il link di invito (${link.replace(base, '/')})`);
verifica(/Si parte tra 3:[0-3]\d/.test(await host.textContent('#conto')), `host: c'è il conto alla rovescia ("${await host.textContent('#conto')}")`);
await host.tap('#sala .carta[data-tipo="dino"]'); // tocchi veri, come sul telefono

// Marta apre il link
const amica = await entra('unisciti=prova-test&rete=locale', 'Marta');
await amica.waitForSelector('#sala:not([hidden])');
await amica.waitForFunction(() => window.__livello.sala()?.posti.length === 2, null, { timeout: 15000 });
verifica(await amica.locator('#come-si-gioca').isVisible() && /sound system/.test(await amica.textContent('#come-si-gioca')), 'amica: in sala c\'è la spiegazione di cosa succederà');
verifica(await host.locator('#come-si-gioca').isHidden(), 'host: la spiegazione non serve a chi apre');
await amica.tap('#sala .carta[data-tipo="unicorno"]');
await host.waitForFunction(() => window.__livello.sala()?.posti.some((p) => p.nome === 'Marta' && p.tipo === 'unicorno'), null, { timeout: 10000 });
const righe = await host.locator('#posti li').allTextContents();
verifica(righe.length === 2 && righe.some((r) => r.includes('Marta') && r.includes('Pony unicorno')), `host: nella sala si vede Marta con il pony (${righe.join(' | ')})`);
verifica(await amica.locator('#si-parte').isHidden(), 'amica: solo chi ha aperto la partita può farla partire');
const vp = amica.viewportSize();
for (const sel of ['#posti', '#sala .carta[data-tipo="unicorno"]']) verifica(dentro(await amica.locator(sel).boundingBox(), vp), `amica: "${sel}" sta dentro lo schermo`);
await host.screenshot({ path: join(out, 'livello-1-sala-host.png') });
await amica.screenshot({ path: join(out, 'livello-1-sala-amica.png') });

// si parte
await host.click('#si-parte');
await amica.waitForFunction(() => window.__livello.stato()?.esito === 'gioco', null, { timeout: 15000 });
const sH = await host.evaluate(() => window.__livello.stato());
const sA = await amica.evaluate(() => window.__livello.stato());
verifica(sH.persone === 2 && sH.creature === 16 && sH.guardie === 32, `in due la battaglia è grande: 2 persone, 16 creature, 32 guardie (${sH.persone}, ${sH.creature}, ${sH.guardie})`);
verifica(sA.giocatore === 'unicorno' && sH.giocatore === 'dino', `ognuno guida la sua creatura (host ${sH.giocatore}, amica ${sA.giocatore})`);

// Marta tiene premuto "su" per un secondo: l'host deve vedere la sua creatura muoversi
const io = await amica.evaluate(() => window.__livello.sala().io);
const prima = await host.evaluate((id) => window.__livello.posizioneDi(id), io);
await amica.keyboard.down('KeyW');
await amica.waitForTimeout(1200);
await amica.keyboard.up('KeyW');
await amica.waitForTimeout(400);
const dopo = await host.evaluate((id) => window.__livello.posizioneDi(id), io);
const passi = Math.hypot(dopo.x - prima.x, dopo.z - prima.z);
verifica(passi > 2, `l'amica guida davvero la sua creatura: l'host la vede spostarsi di ${passi.toFixed(1)} m`);
const colpiAmica = await amica.evaluate(() => window.__livello.colpi());
verifica(colpiAmica > 0, `mentre corre, l'amica spara (${colpiAmica} colpi)`);
// gli schermi vedono la stessa partita (a meno del piccolo ritardo della rete)
const vistaA = await amica.evaluate(() => window.__livello.posizione());
const veraA = await host.evaluate((id) => window.__livello.posizioneDi(id), io);
const scarto = Math.hypot(vistaA.x - veraA.x, vistaA.z - veraA.z);
verifica(scarto < 1.5, `l'amica vede la sua creatura dove la vede l'host (scarto ${scarto.toFixed(2)} m)`);
const kb = await host.evaluate(() => window.__livello.sala().kb);
console.log(`    l'host spedisce ${kb.toFixed(1)} kB/s a 1 amica`);
await host.screenshot({ path: join(out, 'livello-1-in-due-host.png') });
await amica.screenshot({ path: join(out, 'livello-1-in-due-amica.png') });

// se chi ha aperto la partita esce, l'amica lo sa
await host.close();
await amica.waitForSelector('#fine:not([hidden])', { timeout: 15000 }).catch(() => {});
verifica(/uscito/.test(await amica.textContent('#titolo-fine')), `amica: le viene detto che chi ha aperto la partita è uscito`);
// da lì può giocare per conto suo: riparte dalla scelta (creatura o "Gioca con gli amici"), senza rifare il nome
await amica.waitForTimeout(1500);
verifica(await amica.locator('#fine').isVisible(), 'amica: la schermata resta (non sparisce dopo un attimo)');
await amica.tap('#da-solo');
await amica.waitForSelector('#invito:not([hidden])', { timeout: 30000 }).catch(() => {});
verifica(await amica.locator('#invito').isVisible() && /unisciti=/.test(await amica.inputValue('#link')), 'amica: "Apri una partita tua" apre una stanza sua con il link da mandare');

// un amico che non riesce a collegarsi (rete che blocca, o partita sparita): il tocco risponde subito e dopo un po'
// gli si dice cosa succede, con un'uscita
const isolato = await entra('unisciti=nessuna-partita&rete=locale', 'Pia');
await isolato.waitForSelector('#sala:not([hidden])');
await isolato.tap('#sala .carta[data-tipo="dino"]');
verifica((await isolato.getAttribute('#sala .carta[data-tipo="dino"]', 'aria-pressed')) === 'true', 'senza collegamento il tocco sulla creatura risponde subito');
await isolato.waitForSelector('#non-collegato:not([hidden])', { timeout: 20000 }).catch(() => {});
await isolato.waitForFunction(() => /Non riesco/.test(document.querySelector('#stato-sala').textContent), null, { timeout: 20000 }).catch(() => {});
verifica(/Non riesco/.test(await isolato.textContent('#stato-sala')), `senza collegamento si spiega cosa succede ("${await isolato.textContent('#stato-sala')}")`);
const azioni = await isolato.locator('#sala button:visible').evaluateAll((bs) => bs.map((b) => b.dataset.tipo ?? b.id));
verifica(azioni.join() === 'dino,unicorno', `chi è invitato in sala può solo scegliere la creatura (bottoni: ${azioni.join(', ')})`);
await isolato.screenshot({ path: join(out, 'livello-1-non-collegato.png') });

await browser.close();
server.close();
if (errori.length) { console.log('\nFALLITO:\n- ' + errori.join('\n- ')); process.exit(1); }
console.log('\nTutto verde.');

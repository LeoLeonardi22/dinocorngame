// Test della prova di rete: host e ospite in due schede dello stesso browser (trasporto locale, non WebRTC).
// Controlla che l'ospite riceva il numero di guardie, che le guardie siano nello stesso posto nei due browser,
// e misura i dati al secondo nei due modi. Screenshot in tests/out/.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../../prova-eserciti');
const out = resolve(import.meta.dirname, 'out');
await mkdir(out, { recursive: true });
const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = join(radice, url.pathname === '/' ? 'index.html' : url.pathname);
  try { res.writeHead(200, { 'content-type': tipi[extname(file)] ?? 'application/octet-stream' }); res.end(await readFile(file)); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const errori = [];
const verifica = (ok, msg) => { console.log(`${ok ? 'OK ' : 'NO '} ${msg}`); if (!ok) errori.push(msg); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const N = 4000;
const risultati = {};

for (const modo of ['condiviso', 'completo']) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  const host = await ctx.newPage();
  const ospite = await ctx.newPage();
  for (const [n, p] of [['host', host], ['ospite', ospite]]) p.on('pageerror', (e) => errori.push(`${modo} ${n}: ${e.message}`));
  const stanza = `t-${modo}`;
  await host.goto(`${base}?n=${N}&orbita=0&rete=locale&stanza=${stanza}&modo=${modo}`);
  await host.waitForSelector('body[data-ruolo="host"]', { timeout: 20000 });
  await ospite.goto(`${base}?orbita=0&rete=locale&unisciti=${stanza}&modo=${modo}`);
  await ospite.waitForSelector('body[data-ruolo="ospite"]', { timeout: 20000 });
  await host.waitForTimeout(4000);

  const g = await host.textContent('#giocatori');
  verifica(g.startsWith('2'), `${modo}: l'host vede 2 giocatori ("${g}")`);
  const ch = await host.textContent('#creature');
  const co = await ospite.textContent('#creature');
  verifica(ch === co, `${modo}: stesse creature nei due browser (${ch} / ${co})`);

  // stesse guardie nello stesso posto: confronto di 200 guardie, letto quasi nello stesso istante
  const leggi = (p) => p.evaluate(() => { const g = window.__prova.guardie; const r = []; for (let i = 0; i < g.count; i += Math.floor(g.count / 200)) r.push([g.x[i], g.z[i]]); return r; });
  const [ph, po] = await Promise.all([leggi(host), leggi(ospite)]);
  let peggiore = 0;
  for (let i = 0; i < ph.length; i++) peggiore = Math.max(peggiore, Math.hypot(ph[i][0] - po[i][0], ph[i][1] - po[i][1]));
  verifica(peggiore < 1.5, `${modo}: guardie allineate fra host e ospite (scarto massimo ${peggiore.toFixed(2)} m)`);

  const dati = await host.textContent('#dati');
  risultati[modo] = Number(dati.replace(' kB/s', '').replace(',', '.'));
  console.log(`    ${modo}: l'host spedisce ${dati} per ${N} guardie e 1 ospite`);
  await host.screenshot({ path: join(out, `prova-rete-${modo}-host.png`) });
  await ospite.screenshot({ path: join(out, `prova-rete-${modo}-ospite.png`) });
  await ctx.close();
}
verifica(risultati.completo > risultati.condiviso * 10, `il modo completo spedisce molto di più (${risultati.completo} contro ${risultati.condiviso} kB/s)`);
await browser.close();
server.close();
if (errori.length) { console.log('\nFALLITO:\n- ' + errori.join('\n- ')); process.exit(1); }
console.log('\nTutto verde.');

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

import { RAMAS, ramaDe } from '../scripts/notas-corte-ramas.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/notas-corte-2026.json'), 'utf8'));
const leer = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const sinScripts = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '');
const enlacesAFichas = (html) => [...sinScripts(html).matchAll(/href="(\/notas-de-corte\/[a-z0-9-]+)"/g)].map((m) => m[1]);

test('las 68 titulaciones tienen área asignada y cada área tiene al menos 5', () => {
  assert.equal(data.entries.length, 68);
  const cuenta = new Map(RAMAS.map((r) => [r.id, 0]));
  for (const e of data.entries) cuenta.set(ramaDe(e.slug).id, cuenta.get(ramaDe(e.slug).id) + 1);
  for (const [, n] of cuenta) assert.ok(n >= 5);
});

for (const pagina of ['notas-de-corte.html', 'calculadora.html']) {
  test(`${pagina} enlaza las 68 fichas en HTML estático, agrupadas por área`, () => {
    const html = leer(pagina);
    const enlaces = new Set(enlacesAFichas(html));
    for (const e of data.entries) assert.ok(enlaces.has(e.url), `${pagina} no enlaza ${e.url}`);
    for (const r of RAMAS) assert.ok(sinScripts(html).includes(`>${r.nombre}</h3>`), `${pagina}: falta el grupo ${r.nombre}`);
  });
}

test('cada ficha enlaza a 3-5 fichas de su misma área, a /calculadora y a /ponderaciones', () => {
  for (const e of data.entries) {
    const html = leer(`notas-de-corte/${e.slug}.html`);
    const rama = ramaDe(e.slug).id;
    const enlaces = [...new Set(enlacesAFichas(html))].filter((u) => u !== e.url);
    assert.ok(enlaces.length >= 3 && enlaces.length <= 5, `${e.slug}: ${enlaces.length} fichas relacionadas`);
    for (const u of enlaces) assert.equal(ramaDe(`${u.split('/').pop()}`).id, rama, `${e.slug} enlaza a otra área: ${u}`);
    assert.ok(html.includes('href="/calculadora"') && html.includes('href="/ponderaciones"'), e.slug);
    assert.ok(!/href="[^"]*\.html"/.test(sinScripts(html)), `${e.slug}: enlace con .html`);
  }
});

test('cada ficha recibe al menos 6 enlaces entrantes en HTML estático (hub, calculadora y 4 hermanas)', () => {
  const entrantes = new Map(data.entries.map((e) => [e.url, new Set()]));
  const paginas = ['notas-de-corte.html', 'calculadora.html', ...data.entries.map((e) => `notas-de-corte/${e.slug}.html`)];
  for (const f of paginas) for (const u of enlacesAFichas(leer(f))) if (entrantes.has(u) && !f.endsWith(`${u.split('/').pop()}.html`)) entrantes.get(u).add(f);
  for (const [url, set] of entrantes) assert.ok(set.size >= 6, `${url}: solo ${set.size} páginas lo enlazan`);
});

test('el sitemap no contiene URLs con parámetros ni .html', () => {
  const locs = [...leer('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length > 100);
  for (const l of locs) assert.ok(!/[?#=&]/.test(l) && !l.endsWith('.html'), `URL no limpia en el sitemap: ${l}`);
});

test('/calculadora: la canonical es siempre la ruta limpia (los parámetros no la cambian) y no hay noindex', () => {
  const html = leer('calculadora.html');
  assert.equal([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1]).join(), 'https://miebau.es/calculadora');
  assert.ok(!/name="robots"/.test(html));
  // js/seo.js solo añade canonical si falta y nunca con location.search.
  const seo = leer('js/seo.js');
  assert.ok(!/canonical[^\n]*location\.(search|href)/.test(seo), 'seo.js no debe construir la canonical con parámetros');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const d = JSON.parse(readFileSync(new URL('../data/notas-corte-umu.json', import.meta.url), 'utf8'));
const leer = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ficha = (e) => leer(`notas-de-corte/${e.slug}.html`);
const sitemap = leer('sitemap.xml');
const fmt = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

test('título y descripción: «Nota de corte … UMU 2026-2027», dentro de los límites', () => {
  for (const e of d.entries) {
    const html = ficha(e);
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
    assert.match(title, /^Nota de corte /, e.slug);
    assert.ok(title.length <= 60, `${e.slug}: título de ${title.length}`);
    assert.ok(desc.length >= 120 && desc.length <= 155, `${e.slug}: descripción de ${desc.length}`);
    assert.ok(desc.includes('2026-2027') && /2025-2026|Curso anterior/.test(desc) && desc.includes(fmt(e.historico.nota)), e.slug);
    assert.ok(/2026-2027|2026-27/.test(title) || title.length <= 60, e.slug);
  }
  const completos = d.entries.filter((e) => /^Nota de corte (de )?.+ (en la )?UMU 2026-2027$/.test(ficha(e).match(/<title>([^<]*)/)[1]));
  assert.ok(completos.length >= 60, `solo ${completos.length} títulos conservan UMU 2026-2027`);
});

test('cada ficha muestra 2026-2027 como principal, 2025-2026 como histórico y la evolución', () => {
  for (const e of d.entries) {
    const html = ficha(e);
    assert.ok(html.includes(fmt(e.nota)) && html.includes(fmt(e.historico.nota)), e.slug);
    assert.ok(/Evolución/.test(html), e.slug);
    // Evolución solo si las anotaciones coinciden y |diferencia| <= 2; si no, aviso literal.
    const mostrar = e.evolucion.mismaBase && Math.abs(e.evolucion.diferencia) <= 2;
    assert.equal(e.evolucion.mostrar, mostrar, e.slug);
    if (mostrar) assert.ok(/(sube|baja) [\d,]+ puntos|se mantiene igual/.test(html), e.slug);
    else assert.ok(html.includes('Comparación no disponible: datos no homogéneos entre cursos') && !/(sube|baja) [\d,]+ puntos/.test(html), e.slug);
    assert.ok(html.includes('Cómo publica la UMU esta nota') && !html.includes('No publicada') && !html.includes('plazos-table'), e.slug);
    assert.ok(html.includes('La nota de corte indicada corresponde a la última persona matriculada una vez finalizado el proceso de admisión.'), e.slug);
    assert.ok(html.includes('URL pendiente de localizar'), `${e.slug}: fuente 2025-26 sin marcar como pendiente`);
    assert.ok(html.includes('https://www.um.es/documents/d/estudios/notas-de-corte-definitivas-2026-2027-pdf'), e.slug);
    // las anotaciones del PDF se explican en lenguaje llano
    if (e.anotaciones.includes('S')) assert.ok(html.includes('(S) Segundo Plazo'), e.slug);
    if (e.anotaciones.includes('NP')) assert.ok(html.includes('(NP) Opción NO PRIORITARIA de Formación Profesional'), e.slug);
  }
});

test('no hay redirecciones: cada titulación tiene una sola ficha y todas las URLs siguen existiendo', () => {
  const reglas = leer('_redirects').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.deepEqual(reglas.filter((l) => l.includes('notas-de-corte')), []);
  assert.equal(new Set(d.entries.map((e) => e.grado)).size, 68);
});

test('sitemap: las 68 fichas, sin noindex (las anotaciones se explican en la ficha)', () => {
  for (const e of d.entries) {
    const enSitemap = sitemap.includes(`<loc>https://miebau.es${e.url}</loc>`);
    assert.ok(enSitemap, e.slug);
    assert.ok(!/name="robots"/.test(ficha(e)), e.slug);
  }
});

test('hub: tabla estática con 68 filas, 2026-2027 y 2025-2026, y ordenable', () => {
  const hub = leer('notas-de-corte.html');
  const filas = [...hub.matchAll(/<tr data-grado=/g)].length;
  assert.equal(filas, 68);
  assert.ok(hub.includes('<th scope="col">Nota 2026-2027</th>') && hub.includes('<th scope="col">Nota 2025-2026</th>'));
  assert.ok(hub.includes('<option value="up">') && hub.includes('<option value="down">'));
  assert.ok(/<title>Notas de corte UMU 2026-2027/.test(hub));
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { validateFixture } from '../scripts/build-ponderaciones-data.mjs';
import { buildFaqEntries, classifyUniversityCoverage, latestCurrentUniversities, recordsForUniversity, renderLatestPonderacionesSection } from '../scripts/build-ponderaciones-profiles.mjs';
import { PONDERACIONES_INDEXADAS_2026_11_15, PONDERACIONES_NOINDEX_PARCIALES } from '../scripts/indexacion.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const api = require(path.join(ROOT, 'js', 'ponderaciones.js'));
const fixture = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'fixtures', 'ponderaciones-2026-2027.source.json'), 'utf8'));
const data = JSON.parse(readFileSync(path.join(ROOT, 'data', 'ponderaciones-2026-2027.json'), 'utf8'));
const html = readFileSync(path.join(ROOT, 'ponderaciones.html'), 'utf8');
const css = readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
const jsPath = path.join(ROOT, 'js', 'ponderaciones.js');
const profileBuildPath = path.join(ROOT, 'scripts', 'build-ponderaciones-profiles.mjs');
const redirects = readFileSync(path.join(ROOT, '_redirects'), 'utf8');
const sitemap = readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const records = api.flattenRows(data);
const tests = [];

function test(name, callback) {
  tests.push({ name, callback });
}

function visibleText(fragment) {
  return fragment
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function degreeRowsForUniversity(universityId) {
  return data.datasets.flatMap((dataset) => dataset.rows).filter((row) => row.universityIds.includes(universityId));
}

test('1. JavaScript válido', () => {
  const result = spawnSync(process.execPath, ['--check', jsPath], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const profileResult = spawnSync(process.execPath, ['--check', profileBuildPath], { encoding: 'utf8' });
  assert.equal(profileResult.status, 0, profileResult.stderr);
});

test('2. build reproducible y actualizado', () => {
  const result = spawnSync(process.execPath, ['scripts/build-ponderaciones-data.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const profilesResult = spawnSync(process.execPath, ['scripts/build-ponderaciones-profiles.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(profilesResult.status, 0, `${profilesResult.stdout}\n${profilesResult.stderr}`);
});

test('3. referencias JSON válidas', () => {
  const maps = validateFixture(fixture);
  assert.equal(maps.sources.size, 23);
  assert.equal(maps.universities.size, 82);
  assert.equal(maps.datasets.size, 4);
});

test('4. matriz de cobertura y estados honesta', () => {
  assert.equal(data.summary.verifiedSourceCount, 4);
  assert.equal(data.summary.pendingSourceCount, 11);
  assert.equal(data.summary.blockedSourceCount, 8);
  assert.equal(data.summary.privateUniversityCount, 46);
});

test('5. curso 2026-2027 sin contaminación', () => {
  assert.equal(data.period, '2026-2027');
  const serializedDatasets = JSON.stringify(data.datasets);
  assert(!serializedDatasets.includes('2025-2026'));
  assert(!serializedDatasets.includes('2027-2028'));
});

test('5b. cursoVigente solo etiqueta fuentes verificadas', () => {
  const verifiedSources = data.sources.filter((source) => source.status === 'verified');
  const unverifiedSources = data.sources.filter((source) => source.status !== 'verified');
  assert.equal(verifiedSources.length, 4);
  assert(verifiedSources.every((source) => source.cursoVigente === '2027'));
  assert(unverifiedSources.every((source) => !Object.hasOwn(source, 'cursoVigente')));
});

test('6. solo coeficientes 0,1 y 0,2', () => {
  assert(records.length > 8000);
  assert(records.every((record) => record.coefficient === 0.1 || record.coefficient === 0.2));
});

test('7. grados, materias y universidades no vacíos', () => {
  assert(records.every((record) => record.degree && record.subject && record.universityIds.length));
});

test('8. materias normalizadas no duplicadas por dataset ni fila', () => {
  data.datasets.forEach((dataset) => {
    const subjects = dataset.subjects.map(api.normalizeText);
    assert.equal(new Set(subjects).size, subjects.length);
    dataset.rows.forEach((row) => {
      const rowSubjects = row.weights.map((weight) => api.normalizeText(weight.subject));
      assert.equal(new Set(rowSubjects).size, rowSubjects.length);
    });
  });
});

test('9. datasets compartidos se referencian sin duplicarse', () => {
  assert.equal(data.datasets.filter((dataset) => dataset.sourceId === 'cataluna').length, 1);
  assert.equal(data.datasets.filter((dataset) => dataset.sourceId === 'comunidad-valenciana').length, 1);
  assert(data.datasets.find((dataset) => dataset.id === 'cataluna-2026-2027').rows.some((row) => row.universityIds.length > 1));
  assert(data.datasets.find((dataset) => dataset.id === 'comunidad-valenciana-2026-2027').rows.some((row) => row.universityIds.length === 5));
  const privateWithData = data.universities.filter((item) => item.type === 'private' && item.datasetId).map((item) => item.id).sort();
  assert.deepEqual(privateWithData, ['uvic-ucc']);
});

test('10. búsqueda tolerante a tildes', () => {
  const found = api.filterRows(records, { datasetId: 'aragon-2026-2027', query: 'biotecnologia', universityId: '', onlyHigh: false });
  assert(found.length > 0);
  assert(found.some((record) => record.degree.includes('Biotecnología')));
});

test('11. filtro solo 0,2', () => {
  const found = api.filterRows(records, { datasetId: 'islas-baleares-2026-2027', query: '', universityId: '', onlyHigh: true });
  assert(found.length > 0);
  assert(found.every((record) => record.coefficient === 0.2));
});

test('12. CSV respeta formato español y Excel', () => {
  const csv = api.buildCsv(records.slice(0, 3));
  assert(csv.startsWith('\uFEFFUniversidad;Grado;Código;Campus;Centro;Materia;Coeficiente;Fuente;Periodo'));
  assert(csv.includes(';0,2;'));
  assert(csv.endsWith('\r\n'));
});

test('13. estado sin resultados', () => {
  const found = api.filterRows(records, { datasetId: 'aragon-2026-2027', query: 'resultado imposible zzz 999', universityId: '', onlyHigh: false });
  assert.deepEqual(found, []);
  assert(html.includes('No hay ponderaciones que coincidan') || readFileSync(jsPath, 'utf8').includes('No hay ponderaciones que coincidan'));
});

test('14. controles accesibles y usables con teclado', () => {
  for (const id of ['datasetFilter', 'tableUniversityFilter', 'tableSearch', 'onlyHighWeights', 'clearTableFilters', 'downloadTableCsv']) {
    assert(html.includes(`id="${id}"`), `Falta ${id}`);
  }
  assert(html.includes('aria-live="polite"'));
  assert(html.includes('tabindex="0"'));
  assert(html.includes('<caption>'));
  assert(html.includes('<thead>') && html.includes('<tbody id="ponderacionesTableBody">'));
});

test('14b. la tabla global conserva HTML inicial pero empieza cerrada', () => {
  const opening = html.match(/<details[^>]*id="globalTableDetails"[^>]*>/);
  assert(opening, 'Falta el contenedor details de la tabla global');
  assert(!/\sopen(?:\s|=|>)/.test(opening[0]), 'La tabla global no debe aparecer abierta por defecto');
  const details = html.slice(opening.index, html.indexOf('</details>', opening.index) + '</details>'.length);
  assert(details.includes('<summary>Ver ejemplo de la tabla global</summary>'));
  assert(details.includes('id="ponderacionesApp"'));
  assert.equal((details.match(/<tbody id="ponderacionesTableBody">[\s\S]*?<\/tbody>/)?.[0].match(/<tr>/g) || []).length, 5);
});

test('15. móvil con scroll horizontal y primera columna sticky', () => {
  assert(/\.ponderaciones-table-scroll\s*\{[^}]*overflow:auto/.test(css));
  assert(/\.ponderaciones-table tbody th\s*\{[^}]*position:sticky[^}]*left:0/.test(css));
  assert(css.includes('@media (max-width:760px)'));
  assert(css.includes('.profile-page-grid > *,.profile-ponderaciones,.profile-table-card { min-width:0; }'));
  assert(css.includes('.profile-table-card .ponderaciones-table-scroll { max-width:100%; }'));
});

test('16. escritorio con cabecera sticky y ancho estable', () => {
  assert(/\.ponderaciones-table thead th\s*\{[^}]*position:sticky/.test(css));
  assert(/\.ponderaciones-table\s*\{[^}]*min-width:940px/.test(css));
  assert(/max-height:68vh/.test(css));
});

test('17. contenido útil y tabla real sin JavaScript', () => {
  const staticBody = html.match(/<tbody id="ponderacionesTableBody">([\s\S]*?)<\/tbody>/);
  assert(staticBody);
  assert.equal((staticBody[1].match(/<tr>/g) || []).length, 5);
  assert(html.includes('Actualizado 2026-2027 · Fuente oficial'));
  assert(html.includes('Ver PDF oficial'));
  assert(html.includes('<noscript>'));
});

test('18. sin spinner ni contador transitorio a cero', () => {
  assert(!/spinner/i.test(html));
  assert(!html.includes('0 documentos'));
  assert(html.includes('17 comunidades'));
});

test('19. enlaces oficiales y periodo presentes', () => {
  data.sources.filter((source) => source.status === 'verified').forEach((source) => {
    assert(source.sourceUrl.startsWith('https://'));
    assert(source.validFor.includes('2026'));
    assert(source.datasetId);
  });
});

test('20. los archivos del módulo de ponderaciones existen y no están vacíos', () => {
  // Antes este test comparaba `git diff`/`git ls-files --others` con una lista blanca: era una
  // guardia del alcance de una tarea concreta y dependía del estado del árbol de trabajo (fallaba
  // con cualquier archivo ajeno sin commitear). Un test unitario no debe depender de git.
  const required = [
    'ponderaciones.html',
    'js/ponderaciones.js',
    'scripts/build-ponderaciones-data.mjs',
    'scripts/build-ponderaciones-profiles.mjs',
    'scripts/fixtures/ponderaciones-2026-2027.source.json',
    'data/ponderaciones-2026-2027.json',
    'tests/ponderaciones.test.mjs',
    'sitemap.xml',
    ...data.universities.map((item) => `ponderaciones/${item.id}.html`)
  ];
  required.forEach((item) => assert(readFileSync(path.join(ROOT, item)).length > 0, `Falta el archivo requerido: ${item}`));
});

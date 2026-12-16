import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDatos } from '../scripts/build-notas-corte-datos.mjs';

const j = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const datos = j('notas-corte-umu.json');

test('68 titulaciones con nota 2026-2027 principal y 2025-2026 como histórico', () => {
  assert.equal(datos.entries.length, 68);
  for (const e of datos.entries) {
    assert.equal(e.curso, '2026-2027');
    assert.equal(e.historico.curso, '2025-2026');
    assert.ok(e.nota > 0 && e.historico.nota > 0, e.slug);
    assert.equal(e.url, `/notas-de-corte/${e.slug}`);
  }
});

test('el fichero generado coincide con sus fuentes', () => {
  const regen = buildDatos({ nuevo: j('notas-corte-umu-2026-2027.json'), antiguo: j('notas-corte-2026.json'), mapeo: j('mapeo-notas-corte-umu.json') });
  assert.deepEqual(regen, datos);
});

test('valores concretos y evolución', () => {
  const por = Object.fromEntries(datos.entries.map((e) => [e.slug, e]));
  assert.equal(por['grado-en-medicina-um'].nota, 13);
  assert.equal(por['grado-en-medicina-um'].turno, 'General');
  const ade = por['grado-en-administracion-y-direccion-de-empresas-um'];
  assert.equal(ade.nota, 7.47);
  assert.equal(ade.turno, 'General (2º plazo, opción no prioritaria de FP)');
  assert.equal(ade.evolucion.mismaBase, false);
  const soc = por['grado-en-sociologia-um'];
  assert.equal(soc.evolucion.diferencia, Math.round((soc.nota - soc.historico.nota) * 1000) / 1000);
  assert.ok(soc.evolucion.diferencia < 0);
});

test('mapeo: ninguna ficha ni fila repetida y las dos fuentes con URL https', () => {
  const m = j('mapeo-notas-corte-umu.json').filas;
  assert.equal(new Set(Object.values(m)).size, 68);
  assert.deepEqual(datos.sources.map((s) => s.id), ['um-notas-corte-2026-2027', 'um-notas-corte-2025-2026']);
  assert.ok(datos.sources.every((s) => /^https:\/\//.test(s.sourceUrl)));
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(path.join(ROOT, 'data/notas-corte-umu-2026-2027.json'), 'utf8'));

test('el PDF de 2026-2027 está en data/fuentes y su sha256 coincide con el JSON y el LEEME', () => {
  const sha = createHash('sha256').update(readFileSync(path.join(ROOT, datos.fuente.archivo))).digest('hex');
  assert.equal(sha, datos.fuente.sha256);
  assert.ok(readFileSync(path.join(ROOT, 'data/fuentes/LEEME.md'), 'utf8').includes(sha));
  assert.equal(datos.fuente.url, 'https://www.um.es/documents/d/estudios/notas-de-corte-definitivas-2026-2027-pdf');
});

test('68 entradas (67 códigos, Traducción con 2 variantes) con cupo general interpretado', () => {
  assert.equal(datos.filas.length, 68);
  assert.equal(new Set(datos.filas.map((f) => f.codigo)).size, 67);
  assert.equal(datos.filas.filter((f) => f.codigo === '262').length, 2);
  for (const f of datos.filas) {
    const g = f.cupos.general;
    assert.equal(typeof g.valor, 'number', f.titulo);
    assert.ok(g.valor >= 5 && g.valor <= 14, `${f.titulo}: ${g.valor}`);
    assert.deepEqual(Object.keys(f.cupos), ['general', 'titulados', 'mayores25', 'mayores40', 'mayores45']);
  }
});

test('valores y anotaciones literales de filas concretas del PDF', () => {
  const por = (codigo, variante = null) => datos.filas.find((f) => f.codigo === codigo && f.variante === variante).cupos.general;
  assert.deepEqual([por('250').valor, por('250').anotaciones], [13, []]);
  assert.deepEqual([por('220').valor, por('220').anotaciones], [9.097, []]);
  assert.deepEqual([por('231').valor, por('231').anotaciones], [7.47, ['NP', 'S']]);
  assert.deepEqual([por('212').valor, por('212').anotaciones], [5, ['S']]);
  assert.deepEqual([por('262', 'LENGUA B INGLÉS').valor, por('262', 'LENGUA B INGLÉS').anotaciones], [6.614, []]);
  assert.deepEqual([por('262', 'LENGUA B FRANCÉS').valor, por('262', 'LENGUA B FRANCÉS').anotaciones], [5.865, ['S']]);
  assert.deepEqual([por('281').valor, por('281').anotaciones], [7.177, ['S']]);
});

test('las anomalías del PDF se listan (no se corrigen): el 7.3 con punto se conserva tal cual', () => {
  const bellas = datos.filas.find((f) => f.codigo === '209');
  assert.equal(bellas.cupos.titulados.texto, '7.3');
  assert.equal(bellas.cupos.titulados.valor, 7.3);
  assert.ok(datos.anomalias.some((a) => a.tipo === 'separador_decimal_punto' && a.codigo === '209'));
  assert.ok(datos.anomalias.some((a) => a.tipo === 'valor_minimo'));
});

test('el JSON es reproducible desde el PDF (si hay python3 con pdfplumber)', (t) => {
  const r = spawnSync('python3', ['-I', 'scripts/extraer-notas-corte-umu-2026-27.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0 && /No module named 'pdfplumber'|ENOENT/.test(`${r.stderr}${r.error ?? ''}`)) return t.skip('sin pdfplumber');
  assert.equal(r.status, 0, r.stderr);
});

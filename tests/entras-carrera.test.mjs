import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

import { ETIQUETA_CURSO, REGLAS_ACCESO, REGLAS_DISTRITO } from '../js/lib/nota-pau.mjs';
import { buildEntras, normalizarTitulacion, validarMapeo, validarPonderaciones } from '../scripts/build-entras-carrera.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => JSON.parse(readFileSync(path.join(ROOT, ruta), 'utf8'));
const notas = leer('data/notas-corte-umu.json');
const ponderacionesReales = leer('data/ponderaciones-umu-2027-2028.json');
const mapeoReal = leer('data/mapeo-umu-manual.json');
const generado = leer('data/entras-carrera.json');
const porSlug = Object.fromEntries(generado.titulaciones.map((t) => [t.slug, t]));

const entrada = (grado, extra = {}) => ({
  slug: grado.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  url: '/x', prioridad: 1, grado, universidad: 'Universidad de Murcia', comunidad: 'Región de Murcia',
  curso: '2026-2027', turno: 'General', nota: 9, checkedAt: '2026-12-15', sourceId: notas.sources[0].id, ...extra,
});

// Fixture sintética con nombres genéricos de titulaciones (no es la tabla real).
const MATERIAS = [{ id: 'fisica', nombre: 'Física' }, { id: 'biologia', nombre: 'Biología' }];
const fila = (nombre, extra = {}) => ({
  nombre, facultad: 'X', rama: 'Y', estado: 'ok', dudosas: [],
  coeficientes: [{ materia: 'Física', coef: 0.2 }, { materia: 'Biología', coef: 0.1 }], ...extra,
});
const ponderaciones = (estado, filas) => ({
  schemaVersion: 1, universidad: 'umu', curso: '2027-2028', estado,
  fuente: { id: 'umu-tabla-pau-2027', nombre: 'Tabla PAU 2027', archivo: 'data/fuentes/x.pdf' },
  materias: MATERIAS, titulaciones: filas.map((f) => (typeof f === 'string' ? fila(f) : f)),
});

// ── datos reales generados ──────────────────────────────────────────────────
test('el JSON generado coincide con el generador (--check)', () => {
  const r = spawnSync(process.execPath, ['scripts/build-entras-carrera.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('hay una titulación por cada nota de corte, con id estable y etiqueta de curso', () => {
  assert.equal(generado.titulaciones.length, notas.entries.length);
  assert.deepEqual(generado.titulaciones.map((t) => t.slug), notas.entries.map((e) => e.slug).sort((a, b) => a.localeCompare(b)));
  for (const t of generado.titulaciones) assert.equal(t.id, `umu:${t.slug}`);
  assert.equal(generado.etiquetaCurso, ETIQUETA_CURSO);
  assert(generado.titulaciones.every((t) => t.ponderaciones.etiqueta === 'PAU 2027 · admisión 2027-28'));
});

test('resultado real: 64 de 68 calculables (62 exactos + 3 manuales − 1 dudosa)', () => {
  assert.equal(generado.resumen.titulaciones, 68);
  assert.equal(generado.resumen.calculables, 64);
  assert.equal(generado.resumen.conPonderaciones, 65);
  assert.deepEqual(generado.resumen.porMetodoDeCruce, { exacto: 62, manual: 3, aproximado: 3 });
  assert.equal(generado.origen.ponderaciones.estado, 'verificada');
  assert.equal(generado.origen.ponderaciones.sha256, ponderacionesReales.fuente.sha256);
});

test('mapeo manual: los 3 aprobados son «manual» y calculables', () => {
  const manuales = generado.titulaciones.filter((t) => t.cruce.metodo === 'manual');
  assert.deepEqual(manuales.map((t) => [t.slug, t.ponderaciones.filaOrigen]).sort(), [
    ['doble-grado-en-criminologia-y-seguridad-um', 'DTIE Seguridad + Criminología'],
    ['grado-en-ciencia-e-ingenieria-de-datos-um', 'Ciencias e Ingeniería de Datos (UMU+UPCT)'],
    ['grado-en-ciencias-politicas-gobierno-y-administracion-publica-um', 'Ciencia Política, Gobierno y Administración Pública'],
  ]);
  assert(manuales.every((t) => t.calculable && t.cruce.motivoMapeo));
});

test('ISEN (3): NO calculables, con la cita literal de la nota al pie y sin heredar coeficientes', () => {
  const isen = generado.titulaciones.filter((t) => t.centro === 'ISEN');
  assert.equal(isen.length, 3);
  for (const t of isen) {
    assert.equal(t.calculable, false, t.slug);
    assert.equal(t.cruce.metodo, 'aproximado');
    assert(t.motivosNoCalculable.includes('EXCLUIDA_POR_DECISION_EN_EL_MAPEO'));
    assert.deepEqual(t.ponderaciones.coeficientes, [], 'un cruce no confirmado no hereda coeficientes');
    assert.equal(t.decision.cita, `(*) ${ponderacionesReales.fuente.notasAlPie['(*)']}`, 'la cita es literal del PDF');
  }
});

test('celda dudosa: Gestión de Información NO es calculable aunque el cruce sea exacto', () => {
  const t = porSlug['grado-en-gestion-de-informacion-y-contenidos-digitales-um'];
  assert.equal(t.cruce.metodo, 'exacto');
  assert.equal(t.calculable, false);
  assert.deepEqual(t.motivosNoCalculable, ['CELDA_DUDOSA_EN_LA_FILA']);
  assert.deepEqual(t.ponderaciones.dudosas, [{ materia: 'Dibujo Técnico II', valor_original: '20' }]);
  assert(!t.ponderaciones.coeficientes.some((c) => c.materia === 'Dibujo Técnico II'));
});

test('solo las 4 titulaciones esperadas quedan sin cálculo', () => {
  const no = generado.titulaciones.filter((t) => !t.calculable).map((t) => t.slug).sort();
  assert.deepEqual(no, [
    'doble-grado-en-educacion-infantil-y-educacion-primaria-isen-um',
    'grado-en-educacion-infantil-isen-um',
    'grado-en-educacion-primaria-isen-um',
    'grado-en-gestion-de-informacion-y-contenidos-digitales-um',
  ]);
});

test('los coeficientes del JSON salen tal cual de la tabla oficial extraída', () => {
  for (const t of generado.titulaciones.filter((x) => x.ponderaciones.filaOrigen)) {
    const origen = ponderacionesReales.titulaciones.find((f) => f.nombre === t.ponderaciones.filaOrigen);
    assert.deepEqual(t.ponderaciones.coeficientes, origen.coeficientes, t.slug);
  }
  const medicina = porSlug['grado-en-medicina-um'].ponderaciones.coeficientes.map((c) => `${c.materia}:${c.coef}`);
  assert.deepEqual(medicina, ['2º idioma:0.1', 'Matemáticas II:0.2', 'Física:0.2', 'Geología y Ciencias Ambientales:0.1', 'Biología:0.2', 'Química:0.2']);
});

test('las notas de 2º plazo, de opción no prioritaria de FP y la de valor 5,000 no son comparables', () => {
  const noComparables = generado.titulaciones.filter((t) => !t.notaCorte.comparable);
  assert.equal(noComparables.length, notas.entries.filter((e) => e.turno !== 'General').length);
  const cinco = generado.titulaciones.filter((t) => t.notaCorte.valor === 5);
  assert(cinco.length >= 1 && cinco.every((t) => t.notaCorte.motivosNoComparable.includes('VALOR_MINIMO_SIN_CORTE_EFECTIVO')));
  assert(generado.titulaciones.filter((t) => t.notaCorte.plazo === 'primero').every((t) => t.notaCorte.comparable));
});

test('las reglas del JSON salen de la librería (una sola fuente de verdad)', () => {
  assert.deepEqual(generado.reglas.acceso, { ...REGLAS_ACCESO });
  assert.equal(generado.reglas.admision.maxMaterias, REGLAS_DISTRITO.murcia.maxMaterias);
  assert.equal(generado.reglas.admision.minimoMateria, REGLAS_DISTRITO.murcia.minimoMateria);
  assert.equal(generado.reglas.admision.vigenciaAnios, 2);
  assert.deepEqual(generado.reglas.admision.coeficientesPermitidos, [0.1, 0.2]);
  assert.deepEqual(generado.materias.map((m) => m.nombre), ponderacionesReales.materias.map((m) => m.nombre));
});

test('invariantes: aproximado, sin match o dudosa nunca son calculables', () => {
  for (const t of generado.titulaciones) {
    if (t.cruce.metodo === 'aproximado' || t.cruce.metodo === 'sin-match') assert.equal(t.calculable, false, t.slug);
    if (t.ponderaciones.dudosas.length) assert.equal(t.calculable, false, t.slug);
    if (t.calculable) assert(['exacto', 'manual'].includes(t.cruce.metodo) && t.motivosNoCalculable.length === 0, t.slug);
  }
});

test('la tabla real y el mapeo real pasan los validadores', () => {
  assert.doesNotThrow(() => validarPonderaciones(ponderacionesReales));
  assert.doesNotThrow(() => validarMapeo(mapeoReal));
});

// ── comportamiento del generador con datos sintéticos ───────────────────────
test('normalizarTitulacion: sin campus, sin prefijos y con abreviaturas expandidas', () => {
  assert.deepEqual(normalizarTitulacion('Grado en Enfermería (Lorca)'), ['enfermeria']);
  assert.deepEqual(normalizarTitulacion('Doble Grado en Química e Ingeniería Química'), normalizarTitulacion('DTIE Química + Ingeniería Química'));
  assert.deepEqual(normalizarTitulacion('Hª del Arte'), ['historia', 'arte']);
  assert.notDeepEqual(normalizarTitulacion('Doble Grado en Criminología y Seguridad'), normalizarTitulacion('DTIE Seguridad + Criminología'));
});

test('cruce exacto + tabla verificada = calculable; el aproximado nunca lo es', () => {
  const sintetico = {
    sources: notas.sources,
    entries: [
      entrada('Grado en Biología'),
      entrada('Doble Grado en Criminología y Seguridad'),
      entrada('Grado en Ciencias Políticas, Gobierno y Administración Pública'),
      entrada('Grado en Educación Infantil'),
      entrada('Grado en Educación Infantil ISEN'),
      entrada('Grado en Inexistente'),
    ],
  };
  const r = buildEntras({
    notas: sintetico,
    ponderaciones: ponderaciones('verificada', ['Biología', 'DTIE Seguridad + Criminología', 'Ciencia Política, Gobierno y Administración Pública', 'Educación Infantil']),
  });
  const por = Object.fromEntries(r.titulaciones.map((t) => [t.nombre, t]));
  assert.equal(por['Grado en Biología'].cruce.metodo, 'exacto');
  assert.equal(por['Grado en Biología'].calculable, true);
  assert.equal(por['Grado en Educación Infantil'].cruce.metodo, 'exacto');
  for (const nombre of ['Doble Grado en Criminología y Seguridad', 'Grado en Ciencias Políticas, Gobierno y Administración Pública', 'Grado en Educación Infantil ISEN']) {
    assert.equal(por[nombre].cruce.metodo, 'aproximado', nombre);
    assert.equal(por[nombre].calculable, false, nombre);
    assert(por[nombre].cruce.candidatos.length >= 1, nombre);
    assert.deepEqual(por[nombre].ponderaciones.coeficientes, [], 'un aproximado no hereda coeficientes');
  }
  assert.equal(por['Grado en Inexistente'].cruce.metodo, 'sin-match');
  assert.equal(r.resumen.calculables, 2);
});

test('una tabla provisional o una fila dudosa no calculan, aunque el cruce sea exacto', () => {
  const unaNota = { sources: notas.sources, entries: [entrada('Grado en Biología')] };
  const prov = buildEntras({ notas: unaNota, ponderaciones: ponderaciones('provisional', ['Biología']) });
  assert.equal(prov.titulaciones[0].calculable, false);
  assert(prov.titulaciones[0].motivosNoCalculable.includes('TABLA_NO_VERIFICADA'));
  const dudosa = fila('Biología', { estado: 'dudosa', dudosas: [{ materia: 'Física', valor_original: '20', estado: 'dudosa' }] });
  const d = buildEntras({ notas: unaNota, ponderaciones: ponderaciones('verificada', [dudosa]) });
  assert.equal(d.titulaciones[0].cruce.metodo, 'exacto');
  assert.equal(d.titulaciones[0].calculable, false);
  assert.deepEqual(d.titulaciones[0].motivosNoCalculable, ['CELDA_DUDOSA_EN_LA_FILA']);
});

test('el mapeo manual convierte un aproximado en calculable; noCalculables lo impide incluso con cruce exacto', () => {
  const sintetico = { sources: notas.sources, entries: [entrada('Grado en Educación Infantil ISEN'), entrada('Grado en Enfermería (Lorca)'), entrada('Grado en Enfermería (Murcia)')] };
  const tabla = ponderaciones('verificada', ['Educación Infantil', 'Enfermería']);
  const sin = buildEntras({ notas: sintetico, ponderaciones: tabla });
  assert.equal(sin.titulaciones.find((t) => t.centro === 'ISEN').calculable, false);
  const con = buildEntras({ notas: sintetico, ponderaciones: tabla, mapeo: { entradas: [{ notasSlug: sintetico.entries[0].slug, ponderacionesNombre: 'Educación Infantil' }] } });
  const isen = con.titulaciones.find((t) => t.centro === 'ISEN');
  assert.equal(isen.cruce.metodo, 'manual');
  assert.equal(isen.calculable, true);
  const enfermerias = con.titulaciones.filter((t) => t.nombre.includes('Enfermería'));
  assert(enfermerias.length === 2 && enfermerias.every((t) => t.cruce.metodo === 'exacto' && t.cruce.filaCompartida === true && t.calculable));
  const excluida = buildEntras({ notas: sintetico, ponderaciones: tabla, mapeo: { entradas: [], noCalculables: [{ notasSlug: sintetico.entries[1].slug, motivo: 'x', cita: 'y' }] } });
  assert.equal(excluida.titulaciones.find((t) => t.slug === sintetico.entries[1].slug).calculable, false);
  assert.equal(excluida.titulaciones.find((t) => t.slug === sintetico.entries[2].slug).calculable, true);
});

test('validaciones: coeficiente fuera de 0,1/0,2, materia desconocida, mapeo roto y datos inválidos', () => {
  const unaNota = { sources: notas.sources, entries: [entrada('Grado en Biología')] };
  const mala = ponderaciones('verificada', ['Biología']);
  mala.titulaciones[0].coeficientes[0].coef = 20; // el tipo de errata «20» del PDF NO se acepta en silencio
  assert.throws(() => buildEntras({ notas: unaNota, ponderaciones: mala }), /coeficiente 20 no permitido/);
  const desconocida = ponderaciones('verificada', ['Biología']);
  desconocida.titulaciones[0].coeficientes[0].materia = 'Matemátcas II';
  assert.throws(() => buildEntras({ notas: unaNota, ponderaciones: desconocida }), /materia desconocida/);
  const incoherente = ponderaciones('verificada', [fila('Biología', { estado: 'ok', dudosas: [{ materia: 'Física', valor_original: '20' }] })]);
  assert.throws(() => buildEntras({ notas: unaNota, ponderaciones: incoherente }), /incoherentes/);
  assert.throws(() => buildEntras({ notas: unaNota, ponderaciones: ponderaciones('verificada', ['Biología']), mapeo: { entradas: [{ notasSlug: unaNota.entries[0].slug, ponderacionesNombre: 'No existe' }] } }), /no existe en las ponderaciones/);
  assert.throws(() => buildEntras({ notas: unaNota, mapeo: { entradas: [{ notasSlug: unaNota.entries[0].slug, ponderacionesNombre: 'Biología' }] } }), /no existen las ponderaciones/);
  assert.throws(() => buildEntras({ notas: unaNota, mapeo: { entradas: [{ notasSlug: 'otro', ponderacionesNombre: 'x' }] }, ponderaciones: ponderaciones('verificada', ['Biología']) }), /notasSlug inexistente/);
  assert.throws(() => validarMapeo({ entradas: [{ notasSlug: 'a', ponderacionesNombre: 'x' }], noCalculables: [{ notasSlug: 'a', motivo: 'm', cita: 'c' }] }), /a la vez/);
  assert.throws(() => validarMapeo({ entradas: [], noCalculables: [{ notasSlug: 'a', motivo: 'm' }] }), /necesita notasSlug, motivo y cita/);
  assert.throws(() => validarPonderaciones({ ...ponderaciones('verificada', ['Biología']), estado: 'aprobada' }), /estado inválido/);
  assert.throws(() => validarPonderaciones({ ...ponderaciones('verificada', ['Biología']), curso: '2026-2027' }), /curso inesperado/);
  assert.throws(() => buildEntras({ notas: { sources: notas.sources, entries: [entrada('A'), entrada('A')] } }), /duplicado/);
});

test('sin ponderaciones cargadas, nada es calculable (comportamiento previo a la tabla)', () => {
  const r = buildEntras({ notas });
  assert.equal(r.resumen.calculables, 0);
  assert(r.titulaciones.every((t) => t.motivosNoCalculable.includes('PONDERACIONES_NO_CARGADAS')));
});

test('la salida es determinista (mismo resultado en dos ejecuciones)', () => {
  const a = JSON.stringify(buildEntras({ notas, ponderaciones: ponderacionesReales, mapeo: mapeoReal }));
  const b = JSON.stringify(buildEntras({ notas, ponderaciones: ponderacionesReales, mapeo: mapeoReal }));
  assert.equal(a, b);
});

// ── los 3 ejemplos reales por consola ───────────────────────────────────────
test('el script de ejemplo muestra un alumno por encima, uno cerca (< 0,5) y uno por debajo', () => {
  const r = spawnSync(process.execPath, ['scripts/ejemplo-entras-carrera.mjs'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const marcas = [...r.stdout.matchAll(/^→ (POR ENCIMA|CERCA|POR DEBAJO)/gm)].map((m) => m[1]);
  assert.deepEqual(marcas, ['POR ENCIMA', 'CERCA', 'POR DEBAJO']);
  assert.match(r.stdout, /Grado en Derecho/);
  assert.match(r.stdout, /Grado en Biología/);
  assert.match(r.stdout, /Grado en Medicina/);
  assert.match(r.stdout, /arts\. 7\.3\.1 y 8/);
  assert.match(r.stdout, /ya no cuenta en la solicitud de 2027/);
  assert.match(r.stdout, /HIPOTÉTICAS/);
});

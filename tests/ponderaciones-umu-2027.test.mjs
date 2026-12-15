import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(path.join(ROOT, 'data', 'ponderaciones-umu-2027-2028.json'), 'utf8'));
const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

test('integridad: 62 filas × 26 materias y 26 celdas por fila', () => {
  assert.equal(datos.titulaciones.length, 62);
  assert.equal(datos.materias.length, 26);
  for (const t of datos.titulaciones) assert.equal(t.celdas.length, 26, t.nombre);
  assert.equal(new Set(datos.titulaciones.map((t) => t.nombre)).size, 62, 'sin titulaciones repetidas');
  assert.deepEqual(datos.materias.map((m) => m.orden), Array.from({ length: 26 }, (_, i) => i + 1));
  assert.equal(new Set(datos.materias.map((m) => m.id)).size, 26);
});

test('valores: solo "0,1", "0,2" o vacío, salvo la única celda dudosa "20"', () => {
  const raros = [];
  let n01 = 0;
  let n02 = 0;
  for (const t of datos.titulaciones) {
    t.celdas.forEach((celda, i) => {
      if (celda === '') return;
      if (celda === '0,1') n01 += 1;
      else if (celda === '0,2') n02 += 1;
      else raros.push([t.nombre, datos.materias[i].nombre, celda]);
    });
  }
  assert.deepEqual(raros, [['Gestión de Información y Contenidos Digitales', 'Dibujo Técnico II', '20']]);
  assert.equal(n01, 199);
  assert.equal(n02, 617);
  assert.equal(n01 + n02 + raros.length, 817, 'total de celdas con valor');
});

test('coeficientes coherentes con las celdas y solo 0,1 / 0,2', () => {
  for (const t of datos.titulaciones) {
    const desdeCeldas = t.celdas.flatMap((c, i) => (c === '0,1' || c === '0,2' ? [{ materia: datos.materias[i].nombre, coef: Number(c.replace(',', '.')) }] : []));
    assert.deepEqual(t.coeficientes, desdeCeldas, t.nombre);
    assert(t.coeficientes.every((c) => c.coef === 0.1 || c.coef === 0.2), t.nombre);
    assert(t.coeficientes.length >= 6, `${t.nombre}: cada titulación pondera al menos 6 materias`);
  }
});

test('la celda "20" NO se corrige: queda marcada como dudosa y su titulación como dudosa', () => {
  const dudosas = datos.titulaciones.filter((t) => t.estado === 'dudosa');
  assert.equal(dudosas.length, 1);
  const [fila] = dudosas;
  assert.equal(fila.nombre, 'Gestión de Información y Contenidos Digitales');
  assert.equal(fila.dudosas.length, 1);
  assert.deepEqual(
    { materia: fila.dudosas[0].materia, valor: fila.dudosas[0].valor_original, estado: fila.dudosas[0].estado, color: fila.dudosas[0].color_celda },
    { materia: 'Dibujo Técnico II', valor: '20', estado: 'dudosa', color: '0,2' },
  );
  assert(!fila.coeficientes.some((c) => c.materia === 'Dibujo Técnico II'), 'el valor dudoso no entra en los coeficientes');
  assert(datos.titulaciones.filter((t) => t.estado === 'ok').every((t) => t.dudosas.length === 0));
});

test('cabeceras: nombre corregido, texto original conservado y solo 5 corregidas', () => {
  for (const m of datos.materias) {
    assert(m.nombre && m.nombre_original, m.id);
    if (!m.corregida) assert.equal(normalizar(m.nombre), normalizar(m.nombre_original), m.id);
  }
  const corregidas = Object.fromEntries(datos.materias.filter((m) => m.corregida).map((m) => [m.nombre_original, m.nombre]));
  assert.deepEqual(corregidas, {
    'ARTES ESCÉNICAS': 'Artes Escénicas II',
    'EMPRESA Y DISEÑO DE MODELO DE NEGOCIO': 'Empresa y Diseño de Modelos de Negocio',
    'MATEMÁTICAS APLICSADA A LAS CIENCIAS SOCIALES II': 'Matemáticas Aplicadas a las Ciencias Sociales II',
    'MATEMÁTCAS II': 'Matemáticas II',
    'DIBUJO ARTÍSTICO II II': 'Dibujo Artístico II',
  });
  const truncada = datos.materias.find((m) => m.nombre_original_cabecera_superior);
  assert.equal(truncada.nombre, 'Dibujo Técnico Aplicado a las Artes Plásticas y al Diseño II');
  assert.equal(truncada.nombre_original_cabecera_superior, 'DIBUJO TÉCNICO APLICADO A LAS ARTES PLÁSTICAS Y AL');
});

test('reglamento UMU 7.3.1/8: Lengua, Historia y la primera lengua extranjera no son columnas de la tabla', () => {
  const nombres = datos.materias.map((m) => normalizar(m.nombre));
  assert(!nombres.some((n) => /lengua castellana|historia de espana|historia de la filosofia|lengua extranjera/.test(n)));
  assert(nombres.includes('2 idioma'), 'la segunda lengua sí figura');
  assert.deepEqual(datos.reglas.noFiguranEnLaTabla, ['Lengua Castellana y Literatura', 'Historia de España / de la Filosofía', 'Primera lengua extranjera']);
});

test('fuente: huella del PDF, certificado, consejo de gobierno y notas al pie literales', () => {
  const pdf = readFileSync(path.join(ROOT, datos.fuente.archivo));
  assert.equal(createHash('sha256').update(pdf).digest('hex'), datos.fuente.sha256, 'el JSON sale de este PDF');
  assert.equal(datos.fuente.url, 'https://www.um.es/documents/d/estudios/est-modif-tabla-ponderac-pau-2027-pdf');
  assert.equal(datos.fuente.consejoGobierno, '2026-09-25');
  assert.equal(datos.fuente.certificado.fecha, '2026-09-29');
  assert.equal(datos.fuente.actaPendienteDeAprobacion, true);
  assert.deepEqual(datos.fuente.notasAlPie, {
    '(*)': 'Centro adscrito, en Cartagena, consultar tasas',
    '(**)': 'Centro adscrito, en Murcia, consultar tasas',
  });
  assert.equal(datos.estado, 'verificada');
  assert.equal(datos.etiqueta, 'PAU 2027 · admisión 2027-28');
  assert.equal(datos.curso, '2027-2028');
  assert(datos.verificacion.salvedades.length >= 2);
});

test('centros adscritos: marcas (*) y (**) en las filas esperadas y fila de Enfermería separada', () => {
  const marcas = datos.titulaciones.filter((t) => t.marca_centro_adscrito).map((t) => [t.marca_centro_adscrito, t.nombre]);
  assert.deepEqual(marcas, [
    ['(*)', 'Educación Infantil'],
    ['(*)', 'Educación Primaria'],
    ['(*)', 'DTIE Educación Infantil + Educación Primaria'],
    ['(**)', 'Turismo'],
    ['(**)', 'Relaciones Internacionales'],
    ['(*)', 'Seguridad'],
  ]);
  const enfermeria = datos.titulaciones.find((t) => t.nombre === 'Enfermería');
  assert.equal(enfermeria.facultad, 'Enfermería/CC. Sociosanitarias/ Cartagena');
  assert(enfermeria.notas_extraccion[0].includes('solapadas'));
});

test('el JSON es reproducible: el extractor lo vuelve a generar idéntico', (t) => {
  const python = spawnSync('python3', ['-I', '-c', 'import pdfplumber'], { cwd: ROOT, encoding: 'utf8' });
  if (python.status !== 0) {
    t.skip('python3 con pdfplumber no disponible');
    return;
  }
  const r = spawnSync('python3', ['-I', 'scripts/extraer-ponderaciones-umu-2027.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

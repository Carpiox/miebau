// Genera data/entras-carrera.json: el cruce, ya normalizado, entre las notas de
// corte de la Universidad de Murcia y las ponderaciones PAU 2027 de la UMU, para
// la futura calculadora «¿Entras en la carrera?».
//
//   node scripts/build-entras-carrera.mjs           # escribe el JSON
//   node scripts/build-entras-carrera.mjs --check   # falla si no coincide
//
// Entradas:
//  · data/notas-corte-umu.json             (68 titulaciones, curso 2026-2027 + histórico 2025-2026)
//  · data/ponderaciones-umu-2027-2028.json (62 titulaciones × 26 materias; sale
//    de scripts/extraer-ponderaciones-umu-2027.py). Opcional: si falta, todas
//    las titulaciones quedan «pendiente» y ninguna es calculable.
//  · data/mapeo-umu-manual.json            (decisiones manuales de cruce)
//
// Reglas de seguridad:
//  · Un cruce APROXIMADO nunca activa el cálculo: solo deja candidatos. Solo un
//    cruce exacto o uno «manual» (decidido en el mapeo) puede ser calculable.
//  · `calculable` exige además tabla «verificada», fila sin celdas dudosas y que
//    la titulación no figure en `noCalculables` del mapeo.
//  · Nada se corrige ni se infiere: las erratas de la fuente se gestionan en el
//    fichero de ponderaciones, no aquí.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { ETIQUETA_CURSO, REGLAS_ACCESO, REGLAS_DISTRITO } from '../js/lib/nota-pau.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NOTAS_PATH = path.join(ROOT, 'data', 'notas-corte-umu.json');
const PONDERACIONES_PATH = path.join(ROOT, 'data', 'ponderaciones-umu-2027-2028.json');
const MAPEO_PATH = path.join(ROOT, 'data', 'mapeo-umu-manual.json');
const OUTPUT_PATH = path.join(ROOT, 'data', 'entras-carrera.json');

const UNIVERSIDAD = { id: 'umu', nombre: 'Universidad de Murcia', comunidad: 'Región de Murcia' };
const CURSO_PONDERACIONES = '2027-2028';
const ESTADOS_PONDERACION = ['provisional', 'verificada'];
const STOP = new Set(['de', 'del', 'la', 'el', 'y', 'e', 'en', 'los', 'las', 'a']);
const ABREVIATURAS = [
  ['hª', 'historia'], ['cc.', 'ciencias'], [' cc ', ' ciencias '], ['educ.', 'educacion'], ['act.', 'actividad'],
  ['nutr.', 'nutricion'], ['hum.', 'humana'], ['rrhh', 'recursos humanos'], ['dtie', ' '], ['+', ' y '], ['/', ' y '],
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Palabras significativas de un nombre de titulación (sin campus entre paréntesis). */
export function normalizarTitulacion(nombre, { raiz = false } = {}) {
  let s = String(nombre).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  s = s.replace(/\(.*?\)/g, ' ');
  for (const [a, b] of ABREVIATURAS) s = s.split(a).join(b);
  s = s.replace(/\bade\b/g, 'administracion y direccion de empresas').trim().replace(/^(doble )?grado en /, '');
  let palabras = (s.match(/[a-z0-9]+/g) || []).filter((p) => !STOP.has(p));
  if (raiz) palabras = palabras.map((p) => (p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p));
  return palabras;
}

function multiconjunto(palabras) {
  const m = new Map();
  for (const p of palabras) m.set(p, (m.get(p) || 0) + 1);
  return m;
}

function similitud(a, b) {
  const ma = multiconjunto(a);
  const mb = multiconjunto(b);
  let inter = 0;
  let union = 0;
  for (const k of new Set([...ma.keys(), ...mb.keys()])) {
    inter += Math.min(ma.get(k) || 0, mb.get(k) || 0);
    union += Math.max(ma.get(k) || 0, mb.get(k) || 0);
  }
  return union ? inter / union : 0;
}

const mismaSecuencia = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);

function plazoDe(turno) {
  const segundo = turno.includes('2º plazo');
  if (segundo && turno.includes('no prioritaria de FP')) return 'segundo-np-fp';
  if (segundo) return 'segundo';
  return /no prioritaria de FP/.test(turno) ? 'np-fp' : 'primero';
}

function notaCorteDe(entry) {
  const plazo = plazoDe(entry.turno);
  const motivosNoComparable = [];
  if (plazo === 'np-fp') motivosNoComparable.push('OPCION_NO_PRIORITARIA_FP');
  else if (plazo !== 'primero') motivosNoComparable.push('NO_ES_NOTA_ORDINARIA_DE_PRIMER_PLAZO');
  if (Number(entry.nota) === 5) motivosNoComparable.push('VALOR_MINIMO_SIN_CORTE_EFECTIVO');
  return {
    valor: Number(entry.nota),
    curso: entry.curso,
    cupo: 'General',
    plazo,
    comparable: motivosNoComparable.length === 0,
    motivosNoComparable,
    sourceId: entry.sourceId,
    checkedAt: entry.checkedAt,
  };
}

function datosDeNombre(grado) {
  const campus = grado.match(/\((Murcia|Lorca|Cartagena)\)/)?.[1] ?? null;
  return {
    campus,
    centro: /\bISEN\b/.test(grado) ? 'ISEN' : null,
    tipo: /^Doble Grado/.test(grado) ? 'doble-grado' : 'grado',
  };
}

export function validarPonderaciones(datos) {
  if (datos === null) return null;
  assert(datos && typeof datos === 'object', 'ponderaciones: el JSON raíz debe ser un objeto');
  assert(datos.universidad === UNIVERSIDAD.id, `ponderaciones: universidad inesperada (${datos.universidad})`);
  assert(datos.curso === CURSO_PONDERACIONES, `ponderaciones: curso inesperado (${datos.curso}); se espera ${CURSO_PONDERACIONES}`);
  assert(ESTADOS_PONDERACION.includes(datos.estado), `ponderaciones: estado inválido (${datos.estado})`);
  assert(datos.fuente?.id && datos.fuente?.archivo, 'ponderaciones: falta la fuente (id y archivo)');
  assert(Array.isArray(datos.materias) && datos.materias.length > 0, 'ponderaciones: falta la lista de materias');
  const materias = new Set(datos.materias.map((m) => m.nombre));
  assert(materias.size === datos.materias.length, 'ponderaciones: materias duplicadas');
  const permitidos = REGLAS_DISTRITO.murcia.coeficientesPermitidos;
  const nombres = new Set();
  assert(Array.isArray(datos.titulaciones) && datos.titulaciones.length > 0, 'ponderaciones: faltan las titulaciones');
  for (const t of datos.titulaciones) {
    assert(t.nombre && !nombres.has(t.nombre), `ponderaciones: titulación vacía o duplicada: ${t.nombre}`);
    nombres.add(t.nombre);
    assert(Array.isArray(t.coeficientes), `ponderaciones: ${t.nombre} necesita coeficientes`);
    // Un valor dudoso NUNCA está entre los coeficientes: se declara en `dudosas` y la fila pasa a «dudosa».
    const dudosas = t.dudosas ?? [];
    assert((dudosas.length > 0) === (t.estado === 'dudosa'), `ponderaciones: ${t.nombre} tiene celdas dudosas y estado «${t.estado}» incoherentes`);
    for (const c of t.coeficientes) {
      assert(materias.has(c.materia), `ponderaciones: materia desconocida «${c.materia}» en ${t.nombre}`);
      assert(permitidos.includes(c.coef), `ponderaciones: coeficiente ${c.coef} no permitido en ${t.nombre} / ${c.materia} (${permitidos.join(', ')})`);
    }
    assert(new Set(t.coeficientes.map((c) => c.materia)).size === t.coeficientes.length, `ponderaciones: materia repetida en ${t.nombre}`);
  }
  return datos;
}

export function validarMapeo(mapeo) {
  assert(mapeo && Array.isArray(mapeo.entradas), 'mapeo: falta el array entradas');
  const slugs = new Set();
  for (const e of mapeo.entradas) {
    assert(e.notasSlug && e.ponderacionesNombre, 'mapeo: cada entrada necesita notasSlug y ponderacionesNombre');
    assert(!slugs.has(e.notasSlug), `mapeo: notasSlug repetido: ${e.notasSlug}`);
    slugs.add(e.notasSlug);
  }
  for (const e of mapeo.noCalculables ?? []) {
    assert(e.notasSlug && e.motivo && e.cita, 'mapeo: cada noCalculable necesita notasSlug, motivo y cita');
    assert(!slugs.has(e.notasSlug), `mapeo: ${e.notasSlug} no puede estar a la vez en entradas y en noCalculables`);
    slugs.add(e.notasSlug);
  }
  return mapeo;
}

export function validarNotas(notas) {
  assert(notas && Array.isArray(notas.entries) && Array.isArray(notas.sources), 'notas: formato inesperado');
  const slugs = new Set();
  for (const e of notas.entries) {
    assert(e.slug && !slugs.has(e.slug), `notas: slug vacío o duplicado: ${e.slug}`);
    slugs.add(e.slug);
    assert(Number.isFinite(Number(e.nota)), `notas: nota inválida en ${e.slug}`);
    assert(notas.sources.some((s) => s.id === e.sourceId), `notas: fuente inexistente en ${e.slug}`);
  }
  return notas;
}

function buscarCruce(entry, filas, mapeoPorSlug) {
  const manual = mapeoPorSlug.get(entry.slug);
  if (manual) {
    const fila = filas.find((f) => f.nombre === manual.ponderacionesNombre);
    assert(fila, `mapeo: «${manual.ponderacionesNombre}» (de ${entry.slug}) no existe en las ponderaciones`);
    return { metodo: 'manual', fila, candidatos: [] };
  }
  const t = normalizarTitulacion(entry.grado);
  const tRaiz = normalizarTitulacion(entry.grado, { raiz: true });
  const puntuadas = filas.map((fila) => ({
    fila,
    exacta: mismaSecuencia(t, normalizarTitulacion(fila.nombre)),
    sim: similitud(tRaiz, normalizarTitulacion(fila.nombre, { raiz: true })),
  }));
  const exactas = puntuadas.filter((p) => p.exacta && !datosDeNombre(entry.grado).centro);
  if (exactas.length === 1) return { metodo: 'exacto', fila: exactas[0].fila, candidatos: [] };
  const candidatos = puntuadas
    .filter((p) => p.sim >= 0.6)
    .sort((a, b) => b.sim - a.sim || a.fila.nombre.localeCompare(b.fila.nombre, 'es'))
    .slice(0, 3)
    .map((p) => ({ nombre: p.fila.nombre, similitud: Number(p.sim.toFixed(2)) }));
  return { metodo: candidatos.length ? 'aproximado' : 'sin-match', fila: null, candidatos };
}

export function buildEntras({ notas, ponderaciones = null, mapeo = { entradas: [], noCalculables: [] } }) {
  validarNotas(notas);
  validarPonderaciones(ponderaciones);
  validarMapeo(mapeo);
  assert(ponderaciones || mapeo.entradas.length === 0, 'mapeo: hay entradas pero no existen las ponderaciones');
  const slugsNotas = new Set(notas.entries.map((e) => e.slug));
  for (const e of [...mapeo.entradas, ...(mapeo.noCalculables ?? [])]) assert(slugsNotas.has(e.notasSlug), `mapeo: notasSlug inexistente: ${e.notasSlug}`);
  const mapeoPorSlug = new Map(mapeo.entradas.map((e) => [e.notasSlug, e]));
  const noCalculablesPorSlug = new Map((mapeo.noCalculables ?? []).map((e) => [e.notasSlug, e]));
  const filas = ponderaciones?.titulaciones ?? [];

  const items = [...notas.entries].sort((a, b) => a.slug.localeCompare(b.slug)).map((entry) => {
    const { metodo, fila, candidatos } = ponderaciones ? buscarCruce(entry, filas, mapeoPorSlug) : { metodo: 'sin-match', fila: null, candidatos: [] };
    return { entry, metodo, fila, candidatos };
  });
  const usosPorFila = new Map();
  for (const { fila } of items) if (fila) usosPorFila.set(fila.nombre, (usosPorFila.get(fila.nombre) || 0) + 1);

  const titulaciones = items.map(({ entry, metodo, fila, candidatos }) => {
    const estado = !ponderaciones ? 'pendiente' : (fila ? ponderaciones.estado : 'pendiente');
    const decisionNoCalculable = noCalculablesPorSlug.get(entry.slug) ?? null;
    const motivosNoCalculable = [];
    if (!ponderaciones) motivosNoCalculable.push('PONDERACIONES_NO_CARGADAS');
    else if (!fila) motivosNoCalculable.push(metodo === 'aproximado' ? 'CRUCE_APROXIMADO_SIN_CONFIRMAR' : 'SIN_FILA_EN_LA_TABLA');
    if (fila && estado !== 'verificada') motivosNoCalculable.push('TABLA_NO_VERIFICADA');
    if (fila && fila.estado === 'dudosa') motivosNoCalculable.push('CELDA_DUDOSA_EN_LA_FILA');
    if (decisionNoCalculable) motivosNoCalculable.push('EXCLUIDA_POR_DECISION_EN_EL_MAPEO');
    const calculable = (metodo === 'exacto' || metodo === 'manual') && motivosNoCalculable.length === 0;
    const t = {
      id: `${UNIVERSIDAD.id}:${entry.slug}`,
      slug: entry.slug,
      nombre: entry.grado,
      universidad: UNIVERSIDAD.id,
      ...datosDeNombre(entry.grado),
      notaCorte: notaCorteDe(entry),
      ponderaciones: {
        estado,
        curso: CURSO_PONDERACIONES,
        etiqueta: ETIQUETA_CURSO,
        filaOrigen: fila ? fila.nombre : null,
        coeficientes: fila ? fila.coeficientes.map((c) => ({ materia: c.materia, coef: c.coef })) : [],
        dudosas: fila ? (fila.dudosas ?? []).map((d) => ({ materia: d.materia, valor_original: d.valor_original })) : [],
        sourceId: fila ? ponderaciones.fuente.id : null,
      },
      cruce: {
        metodo,
        claveNormalizada: normalizarTitulacion(entry.grado).join(' '),
        filaCompartida: fila ? usosPorFila.get(fila.nombre) > 1 : false,
        candidatos,
      },
      calculable,
      motivosNoCalculable,
    };
    const mapeoManual = mapeoPorSlug.get(entry.slug);
    if (mapeoManual) t.cruce.motivoMapeo = mapeoManual.motivo;
    if (decisionNoCalculable) {
      t.decision = { tipo: 'no_calculable', filaAnexo: decisionNoCalculable.filaAnexo ?? null, motivo: decisionNoCalculable.motivo, cita: decisionNoCalculable.cita, citaFuente: decisionNoCalculable.citaFuente ?? null };
    }
    return t;
  });

  const contar = (clave) => titulaciones.reduce((acc, t) => ({ ...acc, [clave(t)]: (acc[clave(t)] || 0) + 1 }), {});
  const motivos = {};
  for (const t of titulaciones) for (const m of t.motivosNoCalculable) motivos[m] = (motivos[m] || 0) + 1;
  const fechas = [...notas.entries.map((e) => e.checkedAt)].sort();
  return {
    schemaVersion: 1,
    etiquetaCurso: ETIQUETA_CURSO,
    generado: fechas[fechas.length - 1],
    origen: {
      notasCorte: { archivo: 'data/notas-corte-umu.json', curso: notas.entries[0]?.curso ?? null, sourceIds: notas.sources.map((s) => s.id) },
      ponderaciones: ponderaciones
        ? { archivo: 'data/ponderaciones-umu-2027-2028.json', curso: ponderaciones.curso, estado: ponderaciones.estado, fuente: ponderaciones.fuente.id, sha256: ponderaciones.fuente.sha256 ?? null }
        : { archivo: 'data/ponderaciones-umu-2027-2028.json', curso: CURSO_PONDERACIONES, estado: 'pendiente', fuente: 'data/fuentes/um-est-modif-tabla-ponderac-pau-2027.pdf', sha256: null },
      mapeo: { archivo: 'data/mapeo-umu-manual.json', entradas: mapeo.entradas.length, noCalculables: (mapeo.noCalculables ?? []).length },
    },
    reglas: {
      acceso: { ...REGLAS_ACCESO },
      admision: {
        distrito: REGLAS_DISTRITO.murcia.id,
        maxMaterias: REGLAS_DISTRITO.murcia.maxMaterias,
        minimoMateria: REGLAS_DISTRITO.murcia.minimoMateria,
        coeficientesPermitidos: [...REGLAS_DISTRITO.murcia.coeficientesPermitidos],
        tope: REGLAS_DISTRITO.murcia.tope,
        vigenciaAnios: REGLAS_DISTRITO.murcia.vigenciaAnios,
        rolesNoPonderables: [...REGLAS_DISTRITO.murcia.rolesNoPonderables],
        fuentes: [...REGLAS_DISTRITO.murcia.fuentes],
        pendientesDeVerificar: [...REGLAS_DISTRITO.murcia.pendientesDeVerificar],
      },
    },
    universidades: [UNIVERSIDAD],
    materias: ponderaciones ? ponderaciones.materias.map((m) => ({ id: m.id, nombre: m.nombre })) : [],
    titulaciones,
    resumen: {
      titulaciones: titulaciones.length,
      conNotaComparable: titulaciones.filter((t) => t.notaCorte.comparable).length,
      conPonderaciones: titulaciones.filter((t) => t.ponderaciones.estado === 'verificada').length,
      porMetodoDeCruce: contar((t) => t.cruce.metodo),
      calculables: titulaciones.filter((t) => t.calculable).length,
      noCalculablesPorMotivo: motivos,
    },
  };
}

async function leerJson(ruta, porDefecto) {
  try {
    return JSON.parse(await readFile(ruta, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && porDefecto !== undefined) return porDefecto;
    throw error;
  }
}

export async function expectedFiles() {
  const [notas, ponderaciones, mapeo] = await Promise.all([
    leerJson(NOTAS_PATH),
    leerJson(PONDERACIONES_PATH, null),
    leerJson(MAPEO_PATH, { entradas: [], noCalculables: [] }),
  ]);
  const datos = buildEntras({ notas, ponderaciones, mapeo });
  return [{ filePath: OUTPUT_PATH, content: `${JSON.stringify(datos, null, 2)}\n` }];
}

async function main() {
  const files = await expectedFiles();
  const checkOnly = process.argv.includes('--check');
  for (const file of files) {
    if (checkOnly) {
      let current;
      try {
        current = await readFile(file.filePath, 'utf8');
      } catch {
        throw new Error(`${path.relative(ROOT, file.filePath)} no existe`);
      }
      if (current !== file.content) throw new Error(`${path.relative(ROOT, file.filePath)} no coincide con el generador`);
    } else {
      await writeFile(file.filePath, file.content, 'utf8');
    }
  }
  const datos = JSON.parse(files[0].content);
  console.log(`OK: ${datos.resumen.titulaciones} titulaciones generadas o verificadas (${datos.resumen.calculables} calculables; ponderaciones ${datos.origen.ponderaciones.estado}).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  });
}

/*
 * Lógica de la interfaz «¿Entras en la carrera?» (sin DOM: se prueba con node --test).
 *
 * Une el motor (js/lib/nota-pau.mjs) con los datos de data/entras-carrera.json:
 *  · estado en la URL (sin datos personales más allá de las notas que el propio
 *    usuario decide compartir),
 *  · buscador de titulaciones,
 *  · cálculo de una titulación y ranking de todas.
 */
import {
  calcularNotaAcceso,
  calcularNotaAdmision,
  calcularNotaFaseAcceso,
  calcularSubidaNecesaria,
  clasificarFrenteANotaCorte,
  normalizarMateria,
  redondear,
} from './nota-pau.mjs';

export const MAX_MATERIAS = 4;
export const NUM_EJERCICIOS = 4;

export const TEXTO_PENDIENTE = 'Ponderación pendiente de confirmar por la UMU.';

/** Estado vacío del formulario. */
export function estadoVacio() {
  return { bach: '', modoFase: 'directa', fase: '', ejercicios: ['', '', '', ''], materias: [], titulacion: '' };
}

/** Número con coma o punto decimal; '' o texto no numérico → null. */
export function parsearNumero(valor) {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim().replace(',', '.');
  if (texto === '' || !/^\d+(\.\d+)?$/.test(texto)) return null;
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

/**
 * Lee el estado de los parámetros de la URL.
 *  b=media de Bachillerato · f=nota de la fase de acceso · e=4 notas separadas por coma
 *  m=materia:nota,materia:nota (id de materia) · t=slug de la titulación
 */
export function leerEstado(search, idsMaterias = null) {
  const p = new URLSearchParams(search);
  const estado = estadoVacio();
  estado.bach = limpiarNumero(p.get('b'));
  const e = (p.get('e') || '').split(',');
  if (e.length === NUM_EJERCICIOS && e.some((x) => x !== '')) {
    estado.modoFase = 'ejercicios';
    estado.ejercicios = e.map(limpiarNumero);
  } else {
    estado.fase = limpiarNumero(p.get('f'));
  }
  const vistas = new Set();
  for (const par of (p.get('m') || '').split(',')) {
    const [id, nota] = par.split(':');
    if (!id || vistas.has(id)) continue;
    if (idsMaterias && !idsMaterias.has(id)) continue;
    vistas.add(id);
    estado.materias.push({ id, nota: limpiarNumero(nota) });
    if (estado.materias.length === MAX_MATERIAS) break;
  }
  estado.titulacion = /^[a-z0-9-]{1,160}$/.test(p.get('t') || '') ? p.get('t') : '';
  return estado;
}

function limpiarNumero(v) {
  const n = parsearNumero(v);
  return n === null ? '' : String(n);
}

/** Serializa el estado; solo escribe los campos con valor. Devuelve '' si no hay nada. */
export function escribirEstado(estado) {
  // Los números se normalizan a punto decimal: la coma es el separador de las listas.
  const p = new URLSearchParams();
  const bach = limpiarNumero(estado.bach);
  if (bach !== '') p.set('b', bach);
  if (estado.modoFase === 'ejercicios') {
    const ej = estado.ejercicios.map(limpiarNumero);
    if (ej.some((x) => x !== '')) p.set('e', ej.join(','));
  } else {
    const fase = limpiarNumero(estado.fase);
    if (fase !== '') p.set('f', fase);
  }
  const mats = estado.materias.filter((m) => m.id).slice(0, MAX_MATERIAS);
  if (mats.length) p.set('m', mats.map((m) => `${m.id}:${limpiarNumero(m.nota)}`).join(','));
  if (estado.titulacion) p.set('t', estado.titulacion);
  return p.toString().replace(/%2C/gi, ',').replace(/%3A/gi, ':');
}

/** Buscador: ignora mayúsculas y tildes; todas las palabras deben aparecer. */
export function buscarTitulaciones(titulaciones, consulta) {
  const palabras = normalizarMateria(consulta || '').split(' ').filter(Boolean);
  if (!palabras.length) return titulaciones.slice();
  return titulaciones.filter((t) => {
    const texto = normalizarMateria(`${t.nombre} ${t.centro ?? ''}`);
    return palabras.every((w) => texto.includes(w));
  });
}

/** Motivo legible por el que una titulación no se calcula (null si es calculable). */
export function motivoNoCalculable(t) {
  if (t.calculable) return null;
  return TEXTO_PENDIENTE;
}

/** Nota de acceso a partir del estado. Devuelve {error?} o el resultado del motor. */
export function calcularAcceso(estado) {
  const bach = parsearNumero(estado.bach);
  if (bach === null) return { error: 'Escribe la media de Bachillerato.' };
  if (bach < 5 || bach > 10) return { error: 'La media de Bachillerato debe estar entre 5 y 10.' };
  let fase;
  let faseDetalle = null;
  if (estado.modoFase === 'ejercicios') {
    const notas = estado.ejercicios.map(parsearNumero);
    if (notas.some((n) => n === null || n > 10)) return { error: `Escribe las notas (0–10) de los ${NUM_EJERCICIOS} ejercicios.` };
    faseDetalle = calcularNotaFaseAcceso(notas);
    fase = faseDetalle.nota;
  } else {
    fase = parsearNumero(estado.fase);
    if (fase === null || fase > 10) return { error: 'Escribe la nota de la fase de acceso (0–10).' };
  }
  const acceso = calcularNotaAcceso(bach, fase);
  return { acceso, faseDetalle, bach, fase };
}

/** Materias del estado → entrada del motor (nombre oficial). Ignora las vacías. */
export function materiasParaMotor(estado, catalogo) {
  const porId = new Map(catalogo.map((m) => [m.id, m.nombre]));
  const salida = [];
  for (const m of estado.materias) {
    const nota = parsearNumero(m.nota);
    if (!porId.has(m.id) || nota === null || nota > 10) continue;
    salida.push({ nombre: porId.get(m.id), nota });
  }
  return salida;
}

/** Resultado completo para una titulación calculable. */
export function resultadoTitulacion(titulacion, acceso, materias) {
  if (!titulacion.calculable) return { calculable: false, motivo: motivoNoCalculable(titulacion) };
  const ponderaciones = titulacion.ponderaciones.coeficientes;
  const admision = calcularNotaAdmision(acceso, materias, ponderaciones);
  const corte = titulacion.notaCorte;
  const comparacion = admision.apto && corte && typeof corte.valor === 'number' ? clasificarFrenteANotaCorte(admision.nota, corte) : null;
  let subida = null;
  if (admision.apto && comparacion && comparacion.resultado !== 'no_comparable' && comparacion.diferencia < 0) {
    subida = calcularSubidaNecesaria(acceso, materias, ponderaciones, corte.valor);
  }
  return { calculable: true, admision, comparacion, subida, notaCorte: corte };
}

/**
 * Ranking de todas las titulaciones calculables.
 *  · `ordenadas`: con nota de corte comparable, de mayor a menor margen.
 *  · `sinComparacion`: nota de corte de segundo plazo o sin corte efectivo (se muestra la
 *    nota de admisión, sin margen), por orden alfabético.
 *  · `noCalculables`: con su motivo.
 */
export function rankingTitulaciones(titulaciones, acceso, materias) {
  const ordenadas = [];
  const sinComparacion = [];
  const noCalculables = [];
  for (const t of titulaciones) {
    if (!t.calculable) {
      noCalculables.push({ titulacion: t, motivo: motivoNoCalculable(t) });
      continue;
    }
    const admision = calcularNotaAdmision(acceso, materias, t.ponderaciones.coeficientes);
    const comparable = t.notaCorte && t.notaCorte.comparable !== false && typeof t.notaCorte.valor === 'number';
    if (!admision.apto) {
      sinComparacion.push({ titulacion: t, nota: null, margen: null, admision });
    } else if (comparable) {
      ordenadas.push({ titulacion: t, nota: admision.nota, margen: redondear(admision.nota - t.notaCorte.valor, 3), admision });
    } else {
      sinComparacion.push({ titulacion: t, nota: admision.nota, margen: null, admision });
    }
  }
  const porNombre = (a, b) => a.titulacion.nombre.localeCompare(b.titulacion.nombre, 'es');
  ordenadas.sort((a, b) => b.margen - a.margen || porNombre(a, b));
  sinComparacion.sort(porNombre);
  noCalculables.sort((a, b) => a.titulacion.nombre.localeCompare(b.titulacion.nombre, 'es'));
  return { ordenadas, sinComparacion, noCalculables };
}

/** Texto del margen: «+0,35» / «−1,20». */
export function formatearMargen(margen) {
  return `${margen >= 0 ? '+' : '−'}${formatearNumero(Math.abs(margen))}`;
}

/** Número a la española, hasta 3 decimales sin ceros sobrantes. */
export function formatearNumero(n) {
  return String(Number(n.toFixed(3))).replace('.', ',');
}

/** Pasa a coma decimal los números de un texto del motor («12.87» → «12,87»). */
export function localizar(texto) {
  return String(texto).replace(/(\d)\.(\d)/g, '$1,$2');
}

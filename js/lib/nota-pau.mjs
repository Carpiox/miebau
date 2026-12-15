/**
 * Motor de cálculo de la nota de acceso y de la nota de admisión (PAU).
 *
 * Librería PURA: sin DOM, sin red, sin lectura de ficheros, sin fecha del
 * sistema. Es un módulo ES (.mjs) para poder importarlo igual desde Node
 * (tests, scripts de build) y desde el navegador (<script type="module">).
 * Todavía NO está conectada a /calculadora.
 *
 * Etiqueta de curso de todo lo nuevo: «PAU 2027 · admisión 2027-28».
 *
 * ── Fuentes normativas ───────────────────────────────────────────────────────
 * [BOE]  Real Decreto 534/2024, de 11 de junio (BOE-A-2024-11858), texto
 *        consolidado (última actualización 02-07-2026):
 *        · art. 14.2  la nota de la prueba es la media aritmética de los
 *                     ejercicios, con tres decimales, y debe ser ≥ 4 para
 *                     poder tenerse en cuenta en el acceso.
 *        · art. 15.1  acceso = 0,6 · media de Bachillerato (sin Religión)
 *                     + 0,4 · nota de la prueba, con tres decimales.
 *        · art. 15.2  se cumple el requisito de acceso con un resultado ≥ 5.
 *        · art. 22.2-4 la nota de admisión suma a la de acceso las
 *                     calificaciones ponderadas de las materias que fije cada
 *                     universidad, «las más favorables» para el estudiante,
 *                     con tres decimales. El RD NO fija cuántas materias,
 *                     ni que los coeficientes sean 0,1 o 0,2, ni un tope.
 * [UMU]  Reglamento de admisión a Grado de la Universidad de Murcia
 *        (R-753/2025; Consejo de Gobierno de 23-05-2025; BORM nº 129 de
 *        06-06-2025, publicación 2634):
 *        · art. 7.3.1 admisión = 0,6·Bachillerato + 0,4·Fase General de la
 *                     PAU + (A·M1) + (B·M2), con M1 y M2 «materias superadas
 *                     en la PAU … susceptibles de ponderación» y A, B los
 *                     parámetros de la titulación según el acuerdo anual del
 *                     Consejo de Gobierno; «solo se tendrán en cuenta … las
 *                     materias que se hubieran superado en la PAU celebrada
 *                     en el mismo año en el que se realice la solicitud de
 *                     admisión a grado y en los dos años inmediatos
 *                     anteriores».
 *        · art. 8     el Consejo de Gobierno aprueba cada curso las materias
 *                     válidas y los parámetros de ponderación.
 * [DUM]  Portal de admisión del Distrito Único Universitario de la Región de
 *        Murcia (admision.upct.es, «Pruebas de Acceso a la Universidad»):
 *        «se escogerán … las dos que más puntúen en relación con la
 *        titulación … (siempre que cumplan la condición de tener una nota
 *        mínima de 5.0)».
 * [ANEXO] Certificado de la Secretaría General de la UMU (firmado el
 *        29-09-2026): el Consejo de Gobierno de 25-09-2026 aprobó la
 *        «modificación de la tabla de ponderaciones de materias para PAU
 *        2027». Solo aparecen los coeficientes 0,1 y 0,2, y en la tabla NO
 *        figuran Lengua Castellana y Literatura, Historia ni la primera
 *        lengua extranjera. PDF en
 *        data/fuentes/um-est-modif-tabla-ponderac-pau-2027.pdf.
 *
 * ── Interpretaciones que conviene conocer ────────────────────────────────────
 * · «3 decimales en cada paso»: se redondea (a la milésima más próxima y, en
 *   empate, a la superior, como exige el BOE) en los tres pasos que la norma
 *   nombra: nota de la prueba (art. 14.2), nota de acceso (15.1) y nota de
 *   admisión (22.3). Los productos parciales no se redondean porque la norma
 *   no lo pide.
 * · Los mínimos se comparan con el valor YA redondeado a tres decimales.
 * · Una materia «no pondera» si no figura en la tabla de la titulación: no
 *   puede usarse aunque tenga buena nota.
 */

export const ETIQUETA_CURSO = 'PAU 2027 · admisión 2027-28';

/** Textos para la interfaz (aún sin conectar). */
export const AVISOS = Object.freeze({
  religion: 'No incluyas Religión en la media de Bachillerato.',
  orientativo: 'Resultado orientativo: confirma las ponderaciones y los plazos en la web oficial de tu universidad.',
});

/** Reglas estatales del acceso (RD 534/2024, arts. 14-15). */
export const REGLAS_ACCESO = Object.freeze({
  pesoBachillerato: 0.6,
  pesoPrueba: 0.4,
  minimoPrueba: 4,
  minimoAcceso: 5,
  decimales: 3,
  fuente: 'RD 534/2024 arts. 14-15 (BOE-A-2024-11858)',
});

/**
 * Fase de acceso (la «prueba» del RD 534/2024) [BOE arts. 12 y 14]:
 *  · 4 ejercicios (5 solo en comunidades con lengua cooficial; no es el caso de Murcia).
 *  · art. 14.1: cada ejercicio se califica de 0 a 10 con DOS decimales.
 *  · art. 14.2: la nota es la media aritmética de los ejercicios, con TRES decimales
 *    (milésima más próxima y, en empate, la superior), y debe ser ≥ 4.
 * Fase General de Murcia: 4 exámenes [DUM].
 */
export const REGLAS_FASE_ACCESO = Object.freeze({
  numeroEjercicios: 4,
  decimalesEjercicio: 2,
  decimales: 3,
  fuente: 'RD 534/2024 arts. 12 y 14 (BOE-A-2024-11858)',
});

/**
 * Reglas de admisión por distrito. Cada una es configurable:
 *  - maxMaterias: cuántas materias ponderadas como máximo se suman.
 *  - minimoMateria: nota mínima para que una materia cuente (0 desactiva la regla).
 *  - coeficientesPermitidos: lista de coeficientes válidos (null = sin validar).
 *  - tope: máximo de la nota de admisión (null = sin tope).
 *  - origenesElegibles: si no es null, solo cuentan las materias cuyo `origen`
 *    esté en la lista (p. ej. ['modalidad', 'voluntaria']).
 *  - rolesNoPonderables / materiasNoPonderables: materias que NO ponderan
 *    aunque alguien les asigne coeficiente (por su `rol` o por su nombre
 *    normalizado, véase normalizarMateria()).
 *  - vigenciaAnios: años anteriores al de la solicitud cuyas notas de PAU aún
 *    cuentan (null = sin límite).
 */
export const REGLAS_DISTRITO = Object.freeze({
  murcia: Object.freeze({
    id: 'murcia',
    nombre: 'Región de Murcia (Universidad de Murcia)',
    // «las dos que más puntúen» [DUM]; A·M1 + B·M2 [UMU art. 7.3.1].
    maxMaterias: 2,
    // «superadas» [UMU art. 7.3.1] y «nota mínima de 5.0» [DUM].
    minimoMateria: 5,
    // Únicos valores presentes en la tabla PAU 2027 de la UMU [ANEXO]. No los
    // fija el BOE: se mantiene la salvedad de confirmarlos en el texto del acuerdo.
    coeficientesPermitidos: Object.freeze([0.1, 0.2]),
    // 10 + 2·(10·0,2) = 14. El BOE no fija este tope: es consecuencia de los
    // parámetros anteriores.
    tope: 14,
    // No se restringe por origen: la tabla de la titulación ya deja fuera las
    // materias que no pueden ponderar. El Distrito indica «materia troncal de
    // modalidad + materias de la fase voluntaria»; si la UMU lo confirma,
    // activar con ['modalidad', 'voluntaria'].
    origenesElegibles: null,
    // [UMU art. 7.3.1 y art. 8]: solo ponderan las materias «susceptibles de
    // ponderación» según el acuerdo anual del Consejo de Gobierno. En la tabla
    // PAU 2027 [ANEXO] no figuran Lengua Castellana y Literatura, Historia (de
    // España / de la Filosofía) ni la primera lengua extranjera: no ponderan.
    // La «segunda lengua extranjera» SÍ figura (columna «2º idioma»).
    rolesNoPonderables: Object.freeze(['lengua', 'historia', 'primera-lengua-extranjera']),
    materiasNoPonderables: Object.freeze([
      'lengua castellana y literatura ii',
      'historia de espana',
      'historia de la filosofia',
      'lengua extranjera ii',
    ]),
    // [UMU art. 7.3.1]: PAU del mismo año de la solicitud y de los dos anteriores.
    vigenciaAnios: 2,
    fuentes: Object.freeze([
      'RD 534/2024 art. 22 (BOE-A-2024-11858)',
      'Reglamento UMU R-753/2025, arts. 7.3.1 y 8 (BORM nº 129, 06-06-2025)',
      'Distrito Único de la Región de Murcia: admision.upct.es (Pruebas de Acceso)',
      'UMU, certificado del Consejo de Gobierno de 25-09-2026 (tabla PAU 2027; acta pendiente de aprobación)',
    ]),
    pendientesDeVerificar: Object.freeze([
      'Texto del acuerdo del Consejo de Gobierno: valor de las materias no listadas y coeficientes permitidos.',
      'Restricción de materias elegibles según origen (modalidad/voluntaria).',
    ]),
  }),
});

/** Devuelve una copia de unas reglas con cambios (las originales son inmutables). */
export function crearReglas(base, cambios = {}) {
  return Object.freeze({ ...base, ...cambios });
}

/**
 * Redondea a `decimales` cifras a la más próxima y, en caso de equidistancia,
 * a la superior (BOE arts. 14.2, 15.1 y 22.3). `toPrecision(12)` elimina el
 * ruido binario (p. ej. 4.9995 * 1000 = 4999.499999999999) sin cambiar valores
 * legítimos de hasta 12 cifras significativas.
 */
export function redondear(valor, decimales = 3) {
  const f = 10 ** decimales;
  const escalado = Number((valor * f).toPrecision(12));
  return Math.floor(escalado + 0.5) / f;
}

/** Normaliza el nombre de una materia: sin tildes, minúsculas y sin signos. */
export function normalizarMateria(nombre) {
  return String(nombre)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function nota0a10(valor, etiqueta) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) {
    throw new TypeError(`${etiqueta} debe ser un número finito (recibido: ${String(valor)}).`);
  }
  if (valor < 0 || valor > 10) {
    throw new RangeError(`${etiqueta} debe estar entre 0 y 10 (recibido: ${valor}).`);
  }
  return valor;
}

/**
 * Nota de la fase de acceso a partir de las notas de sus ejercicios
 * (RD 534/2024, art. 14): cada ejercicio se redondea a 2 decimales y la nota es
 * la media aritmética con 3 decimales; debe ser ≥ 4 para tenerse en cuenta.
 *
 * @param {number[]} ejercicios  Notas (0-10) de los ejercicios de la fase de acceso.
 * @returns {{nota:number, apto:boolean, motivos:object[], ejercicios:number[]}}
 *   Lanza RangeError si el número de ejercicios no es el exigido y
 *   TypeError/RangeError si alguna nota no es válida.
 */
export function calcularNotaFaseAcceso(ejercicios, reglas = REGLAS_FASE_ACCESO) {
  if (!Array.isArray(ejercicios) || ejercicios.length !== reglas.numeroEjercicios) {
    throw new RangeError(`La fase de acceso necesita las notas de ${reglas.numeroEjercicios} ejercicios.`);
  }
  const notas = ejercicios.map((valor, i) => redondear(nota0a10(valor, `La nota del ejercicio ${i + 1}`), reglas.decimalesEjercicio));
  const suma = Number(notas.reduce((total, n) => total + n, 0).toPrecision(12));
  const nota = redondear(suma / notas.length, reglas.decimales);
  const motivos = [];
  if (nota < REGLAS_ACCESO.minimoPrueba) {
    motivos.push({
      codigo: 'FASE_ACCESO_INFERIOR_AL_MINIMO',
      texto: `La nota de la fase de acceso (${nota}) es inferior a ${REGLAS_ACCESO.minimoPrueba}: no puede tenerse en cuenta para el acceso.`,
    });
  }
  return { nota, apto: motivos.length === 0, motivos, ejercicios: notas };
}

/**
 * Nota de acceso a la universidad (RD 534/2024, arts. 14-15).
 *
 * @param {number} mediaBach        Media de Bachillerato (sin Religión), 0-10.
 * @param {number} notaFaseAcceso   Media de la prueba / fase de acceso, 0-10.
 * @returns {{nota:number, apto:boolean, motivos:{codigo:string, texto:string}[],
 *            detalle:{bachillerato:number, faseAcceso:number}}}
 *   `nota` se devuelve siempre que las entradas sean válidas, aunque `apto`
 *   sea false (para poder mostrar «te faltan X décimas»). Entradas no
 *   numéricas o fuera de 0-10 lanzan TypeError/RangeError.
 */
export function calcularNotaAcceso(mediaBach, notaFaseAcceso, reglas = REGLAS_ACCESO) {
  const d = reglas.decimales;
  const bachillerato = redondear(nota0a10(mediaBach, 'La media de Bachillerato'), d);
  const faseAcceso = redondear(nota0a10(notaFaseAcceso, 'La nota de la fase de acceso'), d);
  const nota = redondear(reglas.pesoBachillerato * bachillerato + reglas.pesoPrueba * faseAcceso, d);

  const motivos = [];
  if (faseAcceso < reglas.minimoPrueba) {
    motivos.push({
      codigo: 'FASE_ACCESO_INFERIOR_AL_MINIMO',
      texto: `La nota de la fase de acceso (${faseAcceso}) es inferior a ${reglas.minimoPrueba}: no puede tenerse en cuenta para el acceso.`,
    });
  }
  if (nota < reglas.minimoAcceso) {
    motivos.push({
      codigo: 'ACCESO_INFERIOR_AL_MINIMO',
      texto: `La nota de acceso (${nota}) es inferior a ${reglas.minimoAcceso}: no se cumple el requisito de acceso.`,
    });
  }
  return { nota, apto: motivos.length === 0, motivos, detalle: { bachillerato, faseAcceso } };
}

/** Convierte las distintas formas de pasar las ponderaciones a un Map. */
function mapaPonderaciones(ponderaciones, reglas) {
  let entradas;
  if (ponderaciones instanceof Map) entradas = [...ponderaciones.entries()].map(([materia, coef]) => ({ materia, coef }));
  else if (Array.isArray(ponderaciones)) {
    entradas = ponderaciones.map((p) => ({ materia: p.materia ?? p.subject, coef: p.coef ?? p.coefficient }));
  } else if (ponderaciones && typeof ponderaciones === 'object') {
    entradas = Object.entries(ponderaciones).map(([materia, coef]) => ({ materia, coef }));
  } else {
    throw new TypeError('Las ponderaciones deben ser un array, un objeto o un Map.');
  }
  const mapa = new Map();
  for (const { materia, coef } of entradas) {
    if (typeof materia !== 'string' || !materia.trim()) throw new TypeError('Cada ponderación necesita el nombre de la materia.');
    if (typeof coef !== 'number' || !Number.isFinite(coef) || coef < 0) {
      throw new RangeError(`Coeficiente inválido para «${materia}»: ${String(coef)}.`);
    }
    if (coef !== 0 && reglas.coeficientesPermitidos && !reglas.coeficientesPermitidos.includes(coef)) {
      throw new RangeError(`El coeficiente ${coef} de «${materia}» no está permitido en ${reglas.nombre ?? reglas.id}: ${reglas.coeficientesPermitidos.join(', ')}.`);
    }
    const clave = normalizarMateria(materia);
    if (mapa.has(clave)) throw new Error(`Ponderación duplicada para «${materia}».`);
    mapa.set(clave, { materia, coef });
  }
  return mapa;
}

/**
 * Nota de admisión (RD 534/2024 art. 22; reglamento UMU art. 7.3.1).
 *
 * Elige AUTOMÁTICAMENTE las `maxMaterias` materias más favorables, entre las
 * que tienen nota ≥ `minimoMateria` y ponderan en la titulación, y suma
 * nota × coeficiente de cada una a la nota de acceso. Aplica el tope.
 *
 * @param {number|{nota:number, apto:boolean, motivos?:object[]}} notaAcceso
 *        Nota de acceso (0-10). Se recomienda pasar el OBJETO que devuelve
 *        calcularNotaAcceso(): así, si el acceso no es apto (fase de acceso < 4
 *        o acceso < 5), la admisión hereda `apto: false` y sus motivos. Si se
 *        pasa solo el número, `apto` solo comprueba que sea ≥ 5.
 * @param {{nombre?:string, materia?:string, nota:number, origen?:string,
 *          rol?:string, anioPAU?:number}[]} materias
 *        Notas del estudiante por materia (0-10). `rol` (opcional):
 *        'lengua' | 'historia' | 'primera-lengua-extranjera' | 'modalidad' | …
 *        `anioPAU` (opcional): año de la PAU en la que se obtuvo la nota.
 * @param {Array|Object|Map} ponderaciones  Coeficientes de LA titulación:
 *        [{materia, coef}] o [{subject, coefficient}] o {materia: coef}.
 * @param {object} reglas       Reglas del distrito (por defecto, Murcia).
 * @param {{anioSolicitud?:number}} contexto
 *        `anioSolicitud`: año de la solicitud de admisión. Necesario si alguna
 *        materia trae `anioPAU` y las reglas fijan `vigenciaAnios`.
 * @returns {{nota:number, notaSinTope:number, topeAplicado:boolean, apto:boolean,
 *            usadas:object[], descartadas:object[], motivos:object[], distrito:string}}
 *   `usadas` y `descartadas` incluyen `motivo` y `texto` con el porqué.
 */
export function calcularNotaAdmision(notaAcceso, materias, ponderaciones, reglas = REGLAS_DISTRITO.murcia, contexto = {}) {
  const d = REGLAS_ACCESO.decimales;
  const resultadoAcceso = notaAcceso !== null && typeof notaAcceso === 'object' ? notaAcceso : null;
  const acceso = redondear(nota0a10(resultadoAcceso ? resultadoAcceso.nota : notaAcceso, 'La nota de acceso'), d);
  const accesoApto = resultadoAcceso ? resultadoAcceso.apto === true : acceso >= REGLAS_ACCESO.minimoAcceso;
  if (!Array.isArray(materias)) throw new TypeError('Las materias deben ser un array.');
  const coefs = mapaPonderaciones(ponderaciones, reglas);
  const noPonderables = new Set(reglas.materiasNoPonderables ?? []);
  const rolesNoPonderables = new Set(reglas.rolesNoPonderables ?? []);

  const vistas = new Set();
  const candidatas = [];
  const descartadas = [];
  materias.forEach((m, indice) => {
    const nombre = m.nombre ?? m.materia;
    if (typeof nombre !== 'string' || !nombre.trim()) throw new TypeError(`La materia #${indice + 1} necesita nombre.`);
    const clave = normalizarMateria(nombre);
    if (vistas.has(clave)) throw new Error(`Materia repetida: «${nombre}».`);
    vistas.add(clave);
    const nota = nota0a10(m.nota, `La nota de «${nombre}»`);
    const coef = coefs.get(clave)?.coef ?? 0;
    const base = { materia: nombre, nota, coef };

    // [UMU art. 7.3.1] vigencia: PAU del año de la solicitud y de los dos anteriores.
    let fueraDeVigencia = false;
    if (reglas.vigenciaAnios != null && m.anioPAU != null) {
      if (!Number.isInteger(m.anioPAU)) throw new TypeError(`El año de la PAU de «${nombre}» debe ser un entero.`);
      if (!Number.isInteger(contexto.anioSolicitud)) {
        throw new TypeError(`Falta contexto.anioSolicitud para comprobar la vigencia de la PAU de «${nombre}».`);
      }
      const antiguedad = contexto.anioSolicitud - m.anioPAU;
      if (antiguedad < 0) throw new RangeError(`La PAU de «${nombre}» (${m.anioPAU}) es posterior a la solicitud (${contexto.anioSolicitud}).`);
      fueraDeVigencia = antiguedad > reglas.vigenciaAnios;
    }

    if (rolesNoPonderables.has(m.rol) || noPonderables.has(clave)) {
      // [UMU art. 7.3.1 y art. 8] no es materia «susceptible de ponderación» en la tabla del Consejo de Gobierno.
      descartadas.push({ ...base, motivo: 'NO_PONDERA_POR_REGLAMENTO', texto: `${nombre} no pondera: no es materia susceptible de ponderación en la tabla del Consejo de Gobierno (Reglamento UMU, arts. 7.3.1 y 8).` });
    } else if (fueraDeVigencia) {
      descartadas.push({ ...base, motivo: 'PAU_FUERA_DE_VIGENCIA', texto: `${nombre}: la PAU de ${m.anioPAU} ya no cuenta en la solicitud de ${contexto.anioSolicitud} (solo el mismo año y los ${reglas.vigenciaAnios} anteriores; Reglamento UMU, art. 7.3.1).` });
    } else if (coef === 0) {
      descartadas.push({ ...base, motivo: 'NO_PONDERA', texto: `${nombre} no pondera en esta titulación.` });
    } else if (reglas.origenesElegibles && !reglas.origenesElegibles.includes(m.origen)) {
      descartadas.push({ ...base, motivo: 'ORIGEN_NO_ELEGIBLE', texto: `${nombre} no es elegible (origen «${m.origen ?? 'desconocido'}»).` });
    } else if (nota < reglas.minimoMateria) {
      descartadas.push({ ...base, motivo: 'NOTA_INFERIOR_AL_MINIMO', texto: `${nombre} (${nota}) no llega al mínimo de ${reglas.minimoMateria} para contar.` });
    } else {
      candidatas.push({ ...base, aporte: Number((nota * coef).toPrecision(12)), indice });
    }
  });

  // Más favorables primero; empate de aporte → mayor nota → orden de entrada.
  candidatas.sort((a, b) => b.aporte - a.aporte || b.nota - a.nota || a.indice - b.indice);
  const n = reglas.maxMaterias;
  const favorables = n === 1 ? 'la más favorable' : `las ${n} más favorables`;
  const elegidas = candidatas.slice(0, n);
  const usadas = elegidas.map(({ indice, ...m }) => ({
    ...m,
    motivo: 'ENTRE_LAS_MAS_FAVORABLES',
    texto: `${m.materia}: ${m.nota} × ${m.coef} = ${m.aporte}, entre ${favorables}.`,
  }));
  for (const { indice, ...m } of candidatas.slice(n)) {
    descartadas.push({ ...m, motivo: 'FUERA_DE_LAS_MAS_FAVORABLES', texto: `${m.materia} (aporta ${m.aporte}) queda fuera: ${n === 1 ? 'hay 1 materia que aporta más' : `hay ${n} materias que aportan más`}.` });
  }

  const suma = usadas.reduce((total, m) => total + m.aporte, 0);
  const notaSinTope = redondear(acceso + suma, d);
  const topeAplicado = reglas.tope != null && notaSinTope > reglas.tope;
  const nota = topeAplicado ? reglas.tope : notaSinTope;

  const motivos = [];
  if (topeAplicado) motivos.push({ codigo: 'TOPE_APLICADO', texto: `La suma (${notaSinTope}) supera el tope de ${reglas.tope}: se limita a ${reglas.tope}.` });
  if (!accesoApto) {
    const heredados = resultadoAcceso?.motivos?.length ? resultadoAcceso.motivos : [{ codigo: 'ACCESO_INFERIOR_AL_MINIMO', texto: `La nota de acceso (${acceso}) es inferior a ${REGLAS_ACCESO.minimoAcceso}: no se cumple el requisito de acceso.` }];
    motivos.push(...heredados, { codigo: 'SIN_ADMISION_POR_FALTA_DE_ACCESO', texto: 'Sin cumplir los requisitos de acceso no hay nota de admisión válida.' });
  }
  if (usadas.length === 0) motivos.push({ codigo: 'SIN_MATERIAS_QUE_SUMEN', texto: 'Ninguna materia suma: la nota de admisión es la nota de acceso.' });

  return {
    nota,
    notaSinTope,
    topeAplicado,
    apto: accesoApto,
    usadas,
    descartadas,
    motivos,
    distrito: reglas.id,
  };
}

/**
 * Compara una nota de admisión con la nota de corte (retrospectiva) de una
 * titulación. NUNCA dice «entras»: la nota de corte es la del curso anterior y
 * solo sirve como referencia.
 *
 * @param {number} notaAdmision
 * @param {number|{valor:number, comparable?:boolean, curso?:string}} notaCorte
 *        Número o el objeto `notaCorte` de data/entras-carrera.json. Si trae
 *        `comparable: false` (segundo plazo o valor mínimo sin corte efectivo)
 *        el resultado es 'no_comparable'.
 * @param {{margen?:number}} opciones  `margen` (por defecto 0,5): a qué distancia
 *        por debajo se considera «cerca».
 * @returns {{resultado:'por_encima'|'cerca'|'por_debajo'|'no_comparable',
 *            diferencia:number|null, texto:string}}
 */
export function clasificarFrenteANotaCorte(notaAdmision, notaCorte, { margen = 0.5 } = {}) {
  const admision = redondear(nota0a10Admision(notaAdmision), REGLAS_ACCESO.decimales);
  const objeto = notaCorte !== null && typeof notaCorte === 'object' ? notaCorte : { valor: notaCorte, comparable: true };
  if (typeof objeto.valor !== 'number' || !Number.isFinite(objeto.valor)) throw new TypeError('La nota de corte debe ser un número.');
  const curso = objeto.curso ? ` del curso ${objeto.curso}` : '';
  if (objeto.comparable === false) {
    return { resultado: 'no_comparable', diferencia: null, texto: `La nota de corte${curso} (${objeto.valor}) no es comparable: no es la nota ordinaria de primer plazo o no hubo corte efectivo.` };
  }
  const diferencia = redondear(admision - objeto.valor, REGLAS_ACCESO.decimales);
  if (diferencia >= 0) {
    return { resultado: 'por_encima', diferencia, texto: `Tu nota (${admision}) está igual o por encima de la nota de corte${curso} (${objeto.valor}), con ${diferencia} de margen. Es una referencia, no una garantía.` };
  }
  const faltan = redondear(-diferencia, REGLAS_ACCESO.decimales);
  if (faltan < margen) {
    return { resultado: 'cerca', diferencia, texto: `Tu nota (${admision}) queda ${faltan} por debajo de la nota de corte${curso} (${objeto.valor}): estás cerca, pero por debajo.` };
  }
  return { resultado: 'por_debajo', diferencia, texto: `Tu nota (${admision}) queda ${faltan} por debajo de la nota de corte${curso} (${objeto.valor}).` };
}

/**
 * Cuánto tendría que subir una materia para llegar a la nota de corte.
 *
 * Mira las materias que el estudiante YA ha introducido y que podrían sumar
 * (ponderan, no están excluidas por reglamento ni por vigencia): sube la nota de
 * cada una, de centésima en centésima hasta 10, y se queda con la que necesita
 * la menor subida. Si ninguna materia introducida puede sumar, propone la
 * materia de la titulación con mayor coeficiente como materia nueva.
 *
 * @returns {{tipo:'ya_llega'|'sin_acceso'|'subida'|'materia_nueva'|'inalcanzable',
 *            materia?:string, coef?:number, notaActual?:number, notaNecesaria?:number,
 *            subida?:number, notaAdmisionResultante?:number, falta?:number, texto:string}}
 */
export function calcularSubidaNecesaria(notaAcceso, materias, ponderaciones, notaCorte, reglas = REGLAS_DISTRITO.murcia, contexto = {}) {
  const objetivo = notaCorte !== null && typeof notaCorte === 'object' ? notaCorte.valor : notaCorte;
  if (typeof objetivo !== 'number' || !Number.isFinite(objetivo)) throw new TypeError('La nota de corte debe ser un número.');
  const actual = calcularNotaAdmision(notaAcceso, materias, ponderaciones, reglas, contexto);
  if (!actual.apto) return { tipo: 'sin_acceso', texto: 'Sin cumplir los requisitos de acceso no hay nota de admisión que mejorar.' };
  if (actual.nota >= objetivo) return { tipo: 'ya_llega', notaAdmisionResultante: actual.nota, texto: 'Ya llegas a la nota de corte del curso anterior.' };

  const nombresSubibles = new Set(
    [...actual.usadas, ...actual.descartadas.filter((m) => m.motivo === 'NOTA_INFERIOR_AL_MINIMO' || m.motivo === 'FUERA_DE_LAS_MAS_FAVORABLES')].map((m) => m.materia),
  );
  const mejor = (lista) => lista.sort((a, b) => a.subida - b.subida || b.coef - a.coef || a.orden - b.orden)[0];

  // Variante A: subir una materia ya introducida.
  const opciones = [];
  materias.forEach((m, orden) => {
    const nombre = m.nombre ?? m.materia;
    if (!nombresSubibles.has(nombre)) return;
    const coef = actual.usadas.concat(actual.descartadas).find((x) => x.materia === nombre).coef;
    for (let centesimas = Math.floor(m.nota * 100) + 1; centesimas <= 1000; centesimas += 1) {
      const nota = centesimas / 100;
      const prueba = materias.map((x, i) => (i === orden ? { ...x, nota } : x));
      const r = calcularNotaAdmision(notaAcceso, prueba, ponderaciones, reglas, contexto);
      if (r.nota >= objetivo) {
        opciones.push({ materia: nombre, coef, notaActual: m.nota, notaNecesaria: nota, subida: redondear(nota - m.nota, 2), notaAdmisionResultante: r.nota, orden });
        break;
      }
    }
  });
  if (opciones.length) {
    const o = mejor(opciones);
    return {
      tipo: 'subida', materia: o.materia, coef: o.coef, notaActual: o.notaActual, notaNecesaria: o.notaNecesaria, subida: o.subida, notaAdmisionResultante: o.notaAdmisionResultante,
      texto: `Tendrías que subir ${o.materia} de ${o.notaActual} a ${o.notaNecesaria} (+${o.subida}) para llegar a la nota de corte del curso anterior.`,
    };
  }

  // Variante B: hay materias subibles pero ninguna llega ni con un 10.
  if (nombresSubibles.size > 0) {
    const m = materias.find((x) => nombresSubibles.has(x.nombre ?? x.materia));
    const prueba = materias.map((x) => (nombresSubibles.has(x.nombre ?? x.materia) ? { ...x, nota: 10 } : x));
    const r = calcularNotaAdmision(notaAcceso, prueba, ponderaciones, reglas, contexto);
    return {
      tipo: 'inalcanzable', notaAdmisionResultante: r.nota, falta: redondear(objetivo - r.nota, 3),
      texto: `Aunque sacaras un 10 en tus materias que ponderan, llegarías a ${r.nota}: te faltarían ${redondear(objetivo - r.nota, 3)} para la nota de corte del curso anterior.`,
      materia: m.nombre ?? m.materia,
    };
  }

  // Variante C: ninguna materia introducida suma → proponer la de mayor coeficiente de la titulación.
  const yaIntroducidas = new Set(materias.map((m) => normalizarMateria(m.nombre ?? m.materia)));
  const tabla = [...mapaPonderaciones(ponderaciones, reglas).values()]
    .filter((p) => p.coef > 0 && !yaIntroducidas.has(normalizarMateria(p.materia)))
    .sort((a, b) => b.coef - a.coef);
  for (const candidata of tabla) {
    const nombre = candidata.materia;
    const minimo = Math.max(Math.round(reglas.minimoMateria * 100), 0);
    for (let centesimas = minimo; centesimas <= 1000; centesimas += 1) {
      const nota = centesimas / 100;
      const r = calcularNotaAdmision(notaAcceso, [...materias, { nombre, nota }], ponderaciones, reglas, contexto);
      if (r.nota >= objetivo) {
        return {
          tipo: 'materia_nueva', materia: nombre, coef: candidata.coef, notaNecesaria: nota, notaAdmisionResultante: r.nota,
          texto: `Ninguna de tus materias suma. Con un ${nota} en ${nombre} (pondera ${candidata.coef}) llegarías a la nota de corte del curso anterior.`,
        };
      }
    }
    break; // si ni un 10 en la de mayor coeficiente llega, no hay solución con una sola materia
  }
  return { tipo: 'inalcanzable', texto: 'Con una sola materia más no se llega a la nota de corte del curso anterior.' };
}

function nota0a10Admision(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) throw new TypeError(`La nota de admisión debe ser un número finito (recibido: ${String(valor)}).`);
  if (valor < 0 || valor > 14) throw new RangeError(`La nota de admisión debe estar entre 0 y 14 (recibido: ${valor}).`);
  return valor;
}

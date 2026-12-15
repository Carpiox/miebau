import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

import {
  AVISOS,
  ETIQUETA_CURSO,
  REGLAS_ACCESO,
  REGLAS_DISTRITO,
  calcularNotaAcceso,
  calcularNotaAdmision,
  calcularNotaFaseAcceso,
  calcularSubidaNecesaria,
  clasificarFrenteANotaCorte,
  crearReglas,
  normalizarMateria,
  redondear,
} from '../js/lib/nota-pau.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const codigos = (resultado) => resultado.motivos.map((m) => m.codigo);
const PONDERACIONES = [
  { materia: 'Matemáticas II', coef: 0.2 },
  { materia: 'Física', coef: 0.2 },
  { materia: 'Química', coef: 0.1 },
  { materia: 'Biología', coef: 0.1 },
];

// ── redondeo ────────────────────────────────────────────────────────────────
test('redondear: milésima más próxima y, en empate, a la superior', () => {
  assert.equal(redondear(5.0005), 5.001);
  assert.equal(redondear(4.9995), 5);
  assert.equal(redondear(2.0004), 2);
  assert.equal(redondear(0.1 + 0.2), 0.3, 'el ruido binario no debe alterar el resultado');
  assert.equal(redondear(1.2345, 2), 1.23);
  assert.equal(redondear(1.235, 2), 1.24);
});

// ── nota de acceso ──────────────────────────────────────────────────────────
test('acceso: 0,6·B + 0,4·F con el ejemplo de la calculadora (7,98)', () => {
  const r = calcularNotaAcceso(8.5, 7.2);
  assert.equal(r.nota, 7.98);
  assert.equal(r.apto, true);
  assert.deepEqual(r.motivos, []);
});

test('acceso: F = 3,99 no es apta (mínimo 4 en la fase de acceso) pero devuelve la nota', () => {
  const r = calcularNotaAcceso(9, 3.99);
  assert.equal(r.apto, false);
  assert.deepEqual(codigos(r), ['FASE_ACCESO_INFERIOR_AL_MINIMO']);
  assert.equal(r.nota, 6.996);
});

test('acceso: F = 4,00 sí cumple el mínimo de la fase', () => {
  const r = calcularNotaAcceso(9, 4);
  assert.equal(r.apto, true);
  assert.equal(r.nota, 7);
});

test('acceso: 4,999 no es apta (mínimo 5 en el total)', () => {
  const r = calcularNotaAcceso(5.665, 4);
  assert.equal(r.nota, 4.999);
  assert.equal(r.apto, false);
  assert.deepEqual(codigos(r), ['ACCESO_INFERIOR_AL_MINIMO']);
});

test('acceso: 4,9996 se redondea a 5,000 antes de comparar y es apta', () => {
  const r = calcularNotaAcceso(5.666, 4);
  assert.equal(r.nota, 5);
  assert.equal(r.apto, true);
});

test('acceso: exactamente 5,000 es apta', () => {
  const r = calcularNotaAcceso(5, 5);
  assert.equal(r.nota, 5);
  assert.equal(r.apto, true);
});

test('acceso: puede incumplir los dos mínimos a la vez', () => {
  const r = calcularNotaAcceso(3, 3);
  assert.equal(r.apto, false);
  assert.deepEqual(codigos(r), ['FASE_ACCESO_INFERIOR_AL_MINIMO', 'ACCESO_INFERIOR_AL_MINIMO']);
});

test('acceso: redondea las entradas a tres decimales y rechaza entradas inválidas', () => {
  assert.equal(calcularNotaAcceso(7.12345, 6).detalle.bachillerato, 7.123);
  assert.throws(() => calcularNotaAcceso(Number.NaN, 5), TypeError);
  assert.throws(() => calcularNotaAcceso('7', 5), TypeError);
  assert.throws(() => calcularNotaAcceso(7, undefined), TypeError);
  assert.throws(() => calcularNotaAcceso(-0.01, 5), RangeError);
  assert.throws(() => calcularNotaAcceso(7, 10.01), RangeError);
});

// ── nota de admisión ────────────────────────────────────────────────────────
test('admisión: elige las 2 materias más favorables de entre varias', () => {
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Matemáticas II', nota: 9 },
    { nombre: 'Física', nota: 8 },
    { nombre: 'Química', nota: 10 },
    { nombre: 'Biología', nota: 5 },
  ], PONDERACIONES);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Matemáticas II', 'Física']);
  assert.equal(r.nota, 11.38);
  const fuera = r.descartadas.map((m) => [m.materia, m.motivo]);
  assert.deepEqual(fuera, [['Química', 'FUERA_DE_LAS_MAS_FAVORABLES'], ['Biología', 'FUERA_DE_LAS_MAS_FAVORABLES']]);
  assert.match(r.usadas[0].texto, /1\.8/);
});

test('admisión: una materia con 4,9 no cuenta y con 5,0 sí', () => {
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Matemáticas II', nota: 4.9 },
    { nombre: 'Física', nota: 5 },
  ], PONDERACIONES);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Física']);
  assert.deepEqual(r.descartadas.map((m) => [m.materia, m.motivo]), [['Matemáticas II', 'NOTA_INFERIOR_AL_MINIMO']]);
  assert.equal(r.nota, 8.98);
});

test('admisión: dos materias con el mismo peso suman las dos', () => {
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Matemáticas II', nota: 8 },
    { nombre: 'Física', nota: 8 },
  ], PONDERACIONES);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Matemáticas II', 'Física']);
  assert.equal(r.nota, 11.18);
});

test('admisión: empate de aporte entre coeficientes distintos se resuelve con la mayor nota', () => {
  // Matemáticas 10 × 0,1 = 1,0 · Física 5 × 0,2 = 1,0 · Química 9 × 0,2 = 1,8
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Matemáticas II', nota: 10 },
    { nombre: 'Física', nota: 5 },
    { nombre: 'Química', nota: 9 },
  ], [
    { materia: 'Matemáticas II', coef: 0.1 },
    { materia: 'Física', coef: 0.2 },
    { materia: 'Química', coef: 0.2 },
  ]);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Química', 'Matemáticas II']);
  assert.equal(r.nota, 10.78);
});

test('admisión: una materia que no pondera en la titulación no se usa aunque tenga buena nota', () => {
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Geografía', nota: 10 },
    { nombre: 'Física', nota: 6 },
  ], PONDERACIONES);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Física']);
  const geografia = r.descartadas.find((m) => m.materia === 'Geografía');
  assert.equal(geografia.motivo, 'NO_PONDERA');
  assert.equal(r.nota, 9.18);
});

test('admisión: sin materias que sumen, la nota de admisión es la de acceso', () => {
  const r = calcularNotaAdmision(7.98, [], PONDERACIONES);
  assert.equal(r.nota, 7.98);
  assert.deepEqual(codigos(r), ['SIN_MATERIAS_QUE_SUMEN']);
  assert.equal(r.apto, true);
});

test('admisión: el máximo de Murcia es exactamente 14 sin activar el tope', () => {
  const r = calcularNotaAdmision(10, [
    { nombre: 'Matemáticas II', nota: 10 },
    { nombre: 'Física', nota: 10 },
  ], PONDERACIONES);
  assert.equal(r.nota, 14);
  assert.equal(r.topeAplicado, false);
});

test('admisión: el tope de 14 se aplica si los parámetros lo superan', () => {
  const reglas = crearReglas(REGLAS_DISTRITO.murcia, { coeficientesPermitidos: null });
  const r = calcularNotaAdmision(10, [
    { nombre: 'Matemáticas II', nota: 10 },
    { nombre: 'Física', nota: 10 },
  ], [{ materia: 'Matemáticas II', coef: 0.3 }, { materia: 'Física', coef: 0.3 }], reglas);
  assert.equal(r.notaSinTope, 16);
  assert.equal(r.nota, 14);
  assert.equal(r.topeAplicado, true);
  assert.deepEqual(codigos(r), ['TOPE_APLICADO']);
});

test('admisión: con acceso por debajo de 5 no hay admisión (apto = false)', () => {
  const r = calcularNotaAdmision(4.999, [{ nombre: 'Física', nota: 9 }], PONDERACIONES);
  assert.equal(r.apto, false);
  assert.ok(codigos(r).includes('ACCESO_INFERIOR_AL_MINIMO'));
});

test('admisión: si se pasa el resultado del acceso, hereda "no apto" y sus motivos', () => {
  const acceso = calcularNotaAcceso(9, 3.99);
  const r = calcularNotaAdmision(acceso, [{ nombre: 'Física', nota: 9 }], PONDERACIONES);
  assert.equal(r.apto, false);
  assert.deepEqual(codigos(r), ['FASE_ACCESO_INFERIOR_AL_MINIMO', 'SIN_ADMISION_POR_FALTA_DE_ACCESO']);
  assert.equal(r.nota, 8.796, 'la cifra se calcula igualmente, pero no es una admisión válida');
  const bueno = calcularNotaAdmision(calcularNotaAcceso(8.5, 7.2), [{ nombre: 'Física', nota: 9 }], PONDERACIONES);
  assert.equal(bueno.apto, true);
  assert.throws(() => calcularNotaAdmision({ nota: 11, apto: true }, [], PONDERACIONES), RangeError);
});

test('admisión: los textos concuerdan en singular y plural', () => {
  const una = crearReglas(REGLAS_DISTRITO.murcia, { maxMaterias: 1 });
  const r = calcularNotaAdmision(7.98, [{ nombre: 'Matemáticas II', nota: 9 }, { nombre: 'Física', nota: 8 }], PONDERACIONES, una);
  assert.match(r.usadas[0].texto, /entre la más favorable\./);
  assert.match(r.descartadas[0].texto, /hay 1 materia que aporta más/);
  const dos = calcularNotaAdmision(7.98, [{ nombre: 'Matemáticas II', nota: 9 }], PONDERACIONES);
  assert.match(dos.usadas[0].texto, /entre las 2 más favorables\./);
});

test('admisión: encadenada con el acceso reproduce el ejemplo de la calculadora (10,28)', () => {
  const acceso = calcularNotaAcceso(8.5, 7.2);
  const r = calcularNotaAdmision(acceso.nota, [
    { nombre: 'Matemáticas II', nota: 8 },
    { nombre: 'Física', nota: 7 },
  ], [{ materia: 'Matemáticas II', coef: 0.2 }, { materia: 'Física', coef: 0.1 }]);
  assert.equal(r.nota, 10.28);
});

// ── reglas del Reglamento UMU R-753/2025 ────────────────────────────────────
test('reglamento UMU 7.3.1/8: Lengua, Historia y la primera lengua extranjera no ponderan, aunque la tabla les dé coeficiente', () => {
  const tablaTramposa = [
    { materia: 'Lengua Castellana y Literatura II', coef: 0.2 },
    { materia: 'Historia de España', coef: 0.2 },
    { materia: 'Historia de la Filosofía', coef: 0.2 },
    { materia: 'Lengua Extranjera II', coef: 0.2 },
    { materia: 'Inglés', coef: 0.2 },
    { materia: 'Física', coef: 0.1 },
  ];
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Lengua Castellana y Literatura II', nota: 10 },
    { nombre: 'Historia de España', nota: 10 },
    { nombre: 'Historia de la Filosofía', nota: 10 },
    { nombre: 'Lengua Extranjera II', nota: 10 },
    { nombre: 'Inglés', nota: 10, rol: 'primera-lengua-extranjera' },
    { nombre: 'Física', nota: 6 },
  ], tablaTramposa);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Física']);
  assert.equal(r.descartadas.length, 5);
  assert(r.descartadas.every((m) => m.motivo === 'NO_PONDERA_POR_REGLAMENTO'));
  assert.match(r.descartadas[0].texto, /arts\. 7\.3\.1 y 8/);
  assert.equal(r.nota, 8.58);
});

test('reglamento UMU 7.3.1: la segunda lengua extranjera SÍ puede ponderar si figura en la tabla', () => {
  const r = calcularNotaAdmision(7.98, [{ nombre: '2º Idioma', nota: 9, rol: 'segunda-lengua-extranjera' }], [{ materia: '2º Idioma', coef: 0.2 }]);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['2º Idioma']);
});

test('reglamento UMU 7.3.1: solo cuentan las PAU del año de la solicitud y de los dos anteriores', () => {
  const materias = [
    { nombre: 'Matemáticas II', nota: 9, anioPAU: 2027 },
    { nombre: 'Física', nota: 9, anioPAU: 2025 },
    { nombre: 'Química', nota: 9, anioPAU: 2024 },
  ];
  const r = calcularNotaAdmision(7.98, materias, [
    { materia: 'Matemáticas II', coef: 0.2 }, { materia: 'Física', coef: 0.2 }, { materia: 'Química', coef: 0.2 },
  ], REGLAS_DISTRITO.murcia, { anioSolicitud: 2027 });
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Matemáticas II', 'Física']);
  const quimica = r.descartadas.find((m) => m.materia === 'Química');
  assert.equal(quimica.motivo, 'PAU_FUERA_DE_VIGENCIA');
  assert.match(quimica.texto, /art\. 7\.3\.1/);
});

test('vigencia: 2 años justos cuentan, 3 no; y es configurable', () => {
  const tabla = [{ materia: 'Física', coef: 0.2 }];
  const dosAnios = calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2025 }], tabla, REGLAS_DISTRITO.murcia, { anioSolicitud: 2027 });
  assert.equal(dosAnios.usadas.length, 1);
  const tresAnios = calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2024 }], tabla, REGLAS_DISTRITO.murcia, { anioSolicitud: 2027 });
  assert.equal(tresAnios.usadas.length, 0);
  const sinLimite = crearReglas(REGLAS_DISTRITO.murcia, { vigenciaAnios: null });
  assert.equal(calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2020 }], tabla, sinLimite, { anioSolicitud: 2027 }).usadas.length, 1);
  const unAnio = crearReglas(REGLAS_DISTRITO.murcia, { vigenciaAnios: 1 });
  assert.equal(calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2025 }], tabla, unAnio, { anioSolicitud: 2027 }).usadas.length, 0);
});

test('vigencia: sin anioPAU la nota cuenta; con anioPAU exige anioSolicitud; no admite años futuros', () => {
  const tabla = [{ materia: 'Física', coef: 0.2 }];
  assert.equal(calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9 }], tabla).usadas.length, 1);
  assert.throws(() => calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2027 }], tabla), /anioSolicitud/);
  assert.throws(() => calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2028 }], tabla, REGLAS_DISTRITO.murcia, { anioSolicitud: 2027 }), RangeError);
  assert.throws(() => calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 9, anioPAU: 2026.5 }], tabla, REGLAS_DISTRITO.murcia, { anioSolicitud: 2027 }), TypeError);
});

// ── comparación con la nota de corte ────────────────────────────────────────
test('nota de corte: por encima, cerca (< 0,5 por debajo) y por debajo', () => {
  assert.equal(clasificarFrenteANotaCorte(9.056, 9.056).resultado, 'por_encima');
  assert.equal(clasificarFrenteANotaCorte(9.5, 9.056).diferencia, 0.444);
  assert.equal(clasificarFrenteANotaCorte(9.055, 9.056).resultado, 'cerca');
  assert.equal(clasificarFrenteANotaCorte(8.557, 9.056).resultado, 'cerca', '0,499 por debajo sigue siendo cerca');
  assert.equal(clasificarFrenteANotaCorte(8.556, 9.056).resultado, 'por_debajo', 'justo 0,5 por debajo ya no es "menos de 0,5"');
  assert.equal(clasificarFrenteANotaCorte(6, 9.056).resultado, 'por_debajo');
});

test('nota de corte: acepta el objeto de entras-carrera, respeta "no comparable" y el margen', () => {
  const noComparable = clasificarFrenteANotaCorte(8, { valor: 5.386, comparable: false, curso: '2025-2026' });
  assert.equal(noComparable.resultado, 'no_comparable');
  assert.equal(noComparable.diferencia, null);
  const normal = clasificarFrenteANotaCorte(9, { valor: 9.056, comparable: true, curso: '2025-2026' });
  assert.equal(normal.resultado, 'cerca');
  assert.match(normal.texto, /curso 2025-2026/);
  assert.match(normal.texto, /por debajo/);
  assert.equal(clasificarFrenteANotaCorte(8.5, 9.056, { margen: 0.6 }).resultado, 'cerca');
  assert.throws(() => clasificarFrenteANotaCorte(15, 9), RangeError);
  assert.throws(() => clasificarFrenteANotaCorte(9, 'x'), TypeError);
  assert.doesNotMatch(clasificarFrenteANotaCorte(12, 9).texto, /entras/i, 'nunca promete la admisión');
});

// ── reglas configurables por distrito ───────────────────────────────────────
test('reglas: el número de materias y el mínimo por materia son configurables', () => {
  const materias = [
    { nombre: 'Matemáticas II', nota: 9 },
    { nombre: 'Física', nota: 8 },
    { nombre: 'Química', nota: 4.9 },
  ];
  const tres = crearReglas(REGLAS_DISTRITO.murcia, { maxMaterias: 3, minimoMateria: 0 });
  assert.equal(calcularNotaAdmision(7.98, materias, PONDERACIONES, tres).usadas.length, 3);
  const una = crearReglas(REGLAS_DISTRITO.murcia, { maxMaterias: 1 });
  const r = calcularNotaAdmision(7.98, materias, PONDERACIONES, una);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Matemáticas II']);
  assert.equal(r.distrito, 'murcia');
  assert.equal(REGLAS_DISTRITO.murcia.maxMaterias, 2, 'Murcia sigue intacta tras crear variantes');
});

test('reglas: se puede restringir por origen de la materia', () => {
  const reglas = crearReglas(REGLAS_DISTRITO.murcia, { origenesElegibles: ['modalidad', 'voluntaria'] });
  const r = calcularNotaAdmision(7.98, [
    { nombre: 'Matemáticas II', nota: 9, origen: 'modalidad' },
    { nombre: 'Física', nota: 9, origen: 'comun' },
  ], PONDERACIONES, reglas);
  assert.deepEqual(r.usadas.map((m) => m.materia), ['Matemáticas II']);
  assert.equal(r.descartadas[0].motivo, 'ORIGEN_NO_ELEGIBLE');
});

test('reglas: los objetos de reglas son inmutables y Murcia cita sus fuentes', () => {
  assert.throws(() => { REGLAS_DISTRITO.murcia.maxMaterias = 3; }, TypeError);
  assert.throws(() => { REGLAS_ACCESO.minimoAcceso = 4; }, TypeError);
  assert.deepEqual(
    [REGLAS_ACCESO.pesoBachillerato, REGLAS_ACCESO.pesoPrueba, REGLAS_ACCESO.minimoPrueba, REGLAS_ACCESO.minimoAcceso],
    [0.6, 0.4, 4, 5],
  );
  const fuentes = REGLAS_DISTRITO.murcia.fuentes.join(' | ');
  assert.match(fuentes, /BOE-A-2024-11858/);
  assert.match(fuentes, /BORM/);
  assert.match(fuentes, /admision\.upct\.es/);
  assert.equal(REGLAS_DISTRITO.murcia.vigenciaAnios, 2);
  assert.deepEqual([...REGLAS_DISTRITO.murcia.rolesNoPonderables], ['lengua', 'historia', 'primera-lengua-extranjera']);
});

// ── entradas ────────────────────────────────────────────────────────────────
test('ponderaciones: acepta array es/en, objeto y Map con el mismo resultado', () => {
  const materias = [{ nombre: 'Física', nota: 8 }, { nombre: 'Matemáticas II', nota: 7 }];
  const base = calcularNotaAdmision(7.98, materias, PONDERACIONES).nota;
  const en = [{ subject: 'Matemáticas II', coefficient: 0.2 }, { subject: 'Física', coefficient: 0.2 }];
  const objeto = { 'Matemáticas II': 0.2, Física: 0.2 };
  const mapa = new Map(Object.entries(objeto));
  for (const forma of [en, objeto, mapa]) assert.equal(calcularNotaAdmision(7.98, materias, forma).nota, base);
});

test('ponderaciones: tolera tildes y mayúsculas, y rechaza coeficientes o nombres inválidos', () => {
  assert.equal(normalizarMateria('  Matemáticas II '), 'matematicas ii');
  const r = calcularNotaAdmision(7.98, [{ nombre: 'MATEMATICAS ii', nota: 8 }], PONDERACIONES);
  assert.deepEqual(r.usadas.map((m) => m.coef), [0.2]);
  assert.throws(() => calcularNotaAdmision(7.98, [], [{ materia: 'Física', coef: 0.15 }]), RangeError);
  assert.throws(() => calcularNotaAdmision(7.98, [], [{ materia: 'Física', coef: 20 }]), RangeError);
  assert.throws(() => calcularNotaAdmision(7.98, [], [{ materia: 'Física', coef: -0.1 }]), RangeError);
  assert.throws(() => calcularNotaAdmision(7.98, [], [{ materia: 'Física', coef: 0.2 }, { materia: 'FISICA', coef: 0.1 }]), /duplicada/);
  assert.throws(() => calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 7 }, { nombre: 'física', nota: 8 }], PONDERACIONES), /repetida/);
  assert.throws(() => calcularNotaAdmision(7.98, [{ nombre: 'Física', nota: 11 }], PONDERACIONES), RangeError);
  assert.throws(() => calcularNotaAdmision(7.98, 'no es un array', PONDERACIONES), TypeError);
});

// ── pureza y etiquetas ──────────────────────────────────────────────────────
test('la librería es pura: sin DOM, sin red, sin ficheros y sin reloj', () => {
  const fuente = readFileSync(path.join(ROOT, 'js', 'lib', 'nota-pau.mjs'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(fuente, /\b(document|window|localStorage|fetch|XMLHttpRequest|navigator)\b/);
  assert.doesNotMatch(fuente, /\b(Date\.now|new Date|Math\.random)\b/);
  assert.doesNotMatch(fuente, /\b(require|readFile|writeFile|process\.)\b/);
  assert.doesNotMatch(fuente, /^import /m);
});

test('etiqueta de curso y avisos de interfaz', () => {
  assert.equal(ETIQUETA_CURSO, 'PAU 2027 · admisión 2027-28');
  assert.equal(AVISOS.religion, 'No incluyas Religión en la media de Bachillerato.');
});

test('fase de acceso: media de 4 ejercicios con 3 decimales y mínimo 4', () => {
  assert.equal(calcularNotaFaseAcceso([7.5, 6.25, 8, 7.25]).nota, 7.25);
  assert.equal(calcularNotaFaseAcceso([5.01, 5, 5, 5]).nota, 5.003);
  const baja = calcularNotaFaseAcceso([3.99, 4, 4, 4]);
  assert.equal(baja.nota, 3.998);
  assert.equal(baja.apto, false);
  assert.equal(baja.motivos[0].codigo, 'FASE_ACCESO_INFERIOR_AL_MINIMO');
  assert.equal(calcularNotaFaseAcceso([4, 4, 4, 4]).apto, true);
});

test('fase de acceso: número de ejercicios y rango inválidos', () => {
  assert.throws(() => calcularNotaFaseAcceso([5, 5, 5]), RangeError);
  assert.throws(() => calcularNotaFaseAcceso([5, 5, 5, 11]), RangeError);
  assert.throws(() => calcularNotaFaseAcceso([5, 5, 5, 'a']), TypeError);
});

test('subida necesaria: la mínima entre las materias introducidas', () => {
  const T = [{ materia: 'Biología', coef: 0.2 }, { materia: 'Química', coef: 0.2 }, { materia: 'Física', coef: 0.2 }];
  const acceso = calcularNotaAcceso(6.9, 6);
  const mats = [{ nombre: 'Biología', nota: 6 }, { nombre: 'Química', nota: 5.5 }, { nombre: 'Física', nota: 4.9 }];
  const r = calcularSubidaNecesaria(acceso, mats, T, 9.056);
  assert.equal(r.tipo, 'subida');
  assert.equal(r.materia, 'Biología');
  assert.equal(r.notaNecesaria, 7.08);
  assert.ok(r.notaAdmisionResultante >= 9.056);
  const sinUnaCentesima = calcularNotaAdmision(acceso, mats.map((m) => (m.nombre === 'Biología' ? { ...m, nota: 7.07 } : m)), T);
  assert.ok(sinUnaCentesima.nota < 9.056);
});

test('subida necesaria: ya llega, sin acceso, materia nueva e inalcanzable', () => {
  const T = [{ materia: 'Biología', coef: 0.2 }, { materia: 'Química', coef: 0.1 }];
  const acceso = calcularNotaAcceso(6.9, 6);
  assert.equal(calcularSubidaNecesaria(acceso, [{ nombre: 'Biología', nota: 9 }], T, 7).tipo, 'ya_llega');
  assert.equal(calcularSubidaNecesaria(calcularNotaAcceso(6, 3), [{ nombre: 'Biología', nota: 9 }], T, 7).tipo, 'sin_acceso');
  const nueva = calcularSubidaNecesaria(acceso, [{ nombre: 'Lengua', nota: 9, rol: 'lengua' }], T, 8.2);
  assert.equal(nueva.tipo, 'materia_nueva');
  assert.equal(nueva.materia, 'Biología');
  assert.equal(calcularSubidaNecesaria(acceso, [{ nombre: 'Biología', nota: 6 }], T, 13).tipo, 'inalcanzable');
});

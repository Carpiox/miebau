// Tres ejemplos por consola con titulaciones REALES de la UMU: sus ponderaciones
// PAU 2027 y su nota de corte 2025-2026 salen de data/entras-carrera.json.
//
//   node scripts/ejemplo-entras-carrera.mjs
//
// Lo único hipotético son las NOTAS DE LOS ALUMNOS (no son personas reales).
// El resultado es una referencia: la nota de corte es la del curso anterior.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  AVISOS,
  ETIQUETA_CURSO,
  REGLAS_DISTRITO,
  calcularNotaAcceso,
  calcularNotaAdmision,
  clasificarFrenteANotaCorte,
} from '../js/lib/nota-pau.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(path.join(ROOT, 'data', 'entras-carrera.json'), 'utf8'));

const ANIO_SOLICITUD = 2027;
const ETIQUETAS = {
  por_encima: 'POR ENCIMA de la nota de corte',
  cerca: 'CERCA (menos de 0,5 por debajo)',
  por_debajo: 'POR DEBAJO de la nota de corte (más de 0,5)',
  no_comparable: 'NO COMPARABLE',
};

const ALUMNOS = [
  {
    nombre: 'Alumno A (hipotético)',
    esperado: 'por_encima',
    slug: 'grado-en-derecho-um',
    bachillerato: 8.4,
    faseAcceso: 7.5,
    materias: [
      { nombre: 'Geografía', nota: 8, rol: 'modalidad', anioPAU: 2027 },
      { nombre: 'Matemáticas Aplicadas a las Ciencias Sociales II', nota: 7.5, rol: 'modalidad', anioPAU: 2027 },
      { nombre: 'Lengua Castellana y Literatura II', nota: 9.5, rol: 'lengua', anioPAU: 2027 },
    ],
  },
  {
    nombre: 'Alumno B (hipotético)',
    esperado: 'cerca',
    slug: 'grado-en-biologia-um',
    bachillerato: 6.9,
    faseAcceso: 6,
    materias: [
      { nombre: 'Biología', nota: 6, rol: 'modalidad', anioPAU: 2027 },
      { nombre: 'Química', nota: 5.5, rol: 'voluntaria', anioPAU: 2027 },
      { nombre: 'Física', nota: 4.9, rol: 'voluntaria', anioPAU: 2027 },
    ],
  },
  {
    nombre: 'Alumno C (hipotético)',
    esperado: 'por_debajo',
    slug: 'grado-en-medicina-um',
    bachillerato: 8.9,
    faseAcceso: 8.2,
    materias: [
      { nombre: 'Matemáticas II', nota: 7.5, rol: 'modalidad', anioPAU: 2027 },
      { nombre: 'Física', nota: 6, rol: 'voluntaria', anioPAU: 2027 },
      { nombre: 'Química', nota: 9, rol: 'voluntaria', anioPAU: 2024 },
    ],
  },
];

console.log(`¿Entras en la carrera? · ${ETIQUETA_CURSO} · ejemplos con datos reales de la UMU`);
console.log(`Aviso: ${AVISOS.religion}`);
console.log('(Titulaciones, ponderaciones y notas de corte: REALES. Notas de los alumnos: HIPOTÉTICAS.)');

for (const alumno of ALUMNOS) {
  const titulacion = datos.titulaciones.find((t) => t.slug === alumno.slug);
  if (!titulacion?.calculable) throw new Error(`${alumno.slug} no es calculable: ${titulacion?.motivosNoCalculable?.join(', ')}`);

  console.log(`\n══ ${alumno.nombre} → ${titulacion.nombre} ${'═'.repeat(Math.max(2, 50 - titulacion.nombre.length))}`);
  const corte = titulacion.notaCorte;
  console.log(`Nota de corte ${corte.curso}: ${corte.valor.toFixed(3)} (cupo ${corte.cupo}, ${corte.plazo === 'primero' ? 'primer plazo' : corte.plazo})`);
  console.log(`Ponderan en esta titulación: ${titulacion.ponderaciones.coeficientes.map((c) => `${c.materia} ${String(c.coef).replace('.', ',')}`).join(' · ')}`);

  const acceso = calcularNotaAcceso(alumno.bachillerato, alumno.faseAcceso);
  console.log(`Bachillerato ${alumno.bachillerato} · fase de acceso ${alumno.faseAcceso} → nota de acceso ${acceso.nota.toFixed(3)}${acceso.apto ? '' : ' (NO apta)'}`);
  const admision = calcularNotaAdmision(acceso, alumno.materias, titulacion.ponderaciones.coeficientes, REGLAS_DISTRITO.murcia, { anioSolicitud: ANIO_SOLICITUD });
  for (const m of admision.usadas) console.log(`  ✔ ${m.texto}`);
  for (const m of admision.descartadas) console.log(`  ✘ ${m.texto}`);
  console.log(`Nota de admisión: ${admision.nota.toFixed(3)} / 14`);

  const comparacion = clasificarFrenteANotaCorte(admision.nota, corte);
  console.log(`→ ${ETIQUETAS[comparacion.resultado]}`);
  console.log(`  ${comparacion.texto}`);
  if (comparacion.resultado !== alumno.esperado) throw new Error(`${alumno.nombre}: se esperaba ${alumno.esperado} y salió ${comparacion.resultado}`);
}

console.log(`\n${AVISOS.orientativo}`);

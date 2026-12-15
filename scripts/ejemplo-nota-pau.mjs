// Ejemplo por consola del motor de cálculo (js/lib/nota-pau.mjs).
//
//   node scripts/ejemplo-nota-pau.mjs
//
// IMPORTANTE: las notas y la tabla de ponderaciones de este ejemplo son
// HIPOTÉTICAS. No corresponden a ningún estudiante ni a ninguna titulación real.
// Para ejemplos con titulaciones y notas de corte reales de la UMU, véase
// scripts/ejemplo-entras-carrera.mjs.
import {
  AVISOS,
  ETIQUETA_CURSO,
  REGLAS_DISTRITO,
  calcularNotaAcceso,
  calcularNotaAdmision,
  crearReglas,
} from '../js/lib/nota-pau.mjs';

// Tabla de ejemplo de una titulación inventada.
const TABLA_EJEMPLO = [
  { materia: 'Matemáticas II', coef: 0.2 },
  { materia: 'Física', coef: 0.2 },
  { materia: 'Química', coef: 0.1 },
  { materia: 'Biología', coef: 0.1 },
];

function linea(texto = '') {
  console.log(texto);
}

function mostrar(titulo, { bachillerato, faseAcceso, materias, reglas = REGLAS_DISTRITO.murcia, contexto = {} }) {
  linea(`\n── ${titulo} ${'─'.repeat(Math.max(2, 62 - titulo.length))}`);
  linea(`Media de Bachillerato: ${bachillerato} · Fase de acceso: ${faseAcceso}`);
  const acceso = calcularNotaAcceso(bachillerato, faseAcceso);
  linea(`Nota de acceso: ${acceso.nota.toFixed(3)} → ${acceso.apto ? 'cumple los requisitos' : 'NO cumple los requisitos'}`);
  for (const motivo of acceso.motivos) linea(`  · ${motivo.texto}`);

  const admision = calcularNotaAdmision(acceso, materias, TABLA_EJEMPLO, reglas, contexto);
  if (!admision.apto) {
    linea('Nota de admisión: no hay (no se cumplen los requisitos de acceso).');
    return;
  }
  linea(`Nota de admisión: ${admision.nota.toFixed(3)} / 14`);
  for (const m of admision.usadas) linea(`  ✔ ${m.texto}`);
  for (const m of admision.descartadas) linea(`  ✘ ${m.texto}`);
  for (const motivo of admision.motivos) linea(`  · ${motivo.texto}`);
}

linea(`Motor de cálculo · ${ETIQUETA_CURSO}`);
linea(`Distrito: ${REGLAS_DISTRITO.murcia.nombre}`);
linea(`Aviso: ${AVISOS.religion}`);
linea('(Datos HIPOTÉTICOS: ni el estudiante ni la titulación son reales.)');

mostrar('1. Caso normal: las 2 materias más favorables', {
  bachillerato: 8.5,
  faseAcceso: 7.2,
  materias: [
    { nombre: 'Matemáticas II', nota: 8 },
    { nombre: 'Física', nota: 7 },
    { nombre: 'Química', nota: 9.2 },
    { nombre: 'Lengua Castellana y Literatura II', nota: 9.5 },
  ],
});

mostrar('2. Una materia con 4,9 no cuenta', {
  bachillerato: 7,
  faseAcceso: 6.5,
  materias: [
    { nombre: 'Matemáticas II', nota: 4.9 },
    { nombre: 'Biología', nota: 8 },
  ],
});

mostrar('3. Fase de acceso por debajo de 4', {
  bachillerato: 9,
  faseAcceso: 3.99,
  materias: [{ nombre: 'Física', nota: 9 }],
});

mostrar('4. Máximo teórico: 14', {
  bachillerato: 10,
  faseAcceso: 10,
  materias: [
    { nombre: 'Matemáticas II', nota: 10 },
    { nombre: 'Física', nota: 10 },
  ],
});

mostrar('5. Vigencia: una PAU de hace 3 años ya no cuenta (solicitud 2027)', {
  bachillerato: 8,
  faseAcceso: 7,
  contexto: { anioSolicitud: 2027 },
  materias: [
    { nombre: 'Matemáticas II', nota: 9, anioPAU: 2027 },
    { nombre: 'Física', nota: 9.5, anioPAU: 2024 },
  ],
});

mostrar('6. Otro distrito de ejemplo (solo 1 materia, sin mínimo)', {
  bachillerato: 8.5,
  faseAcceso: 7.2,
  reglas: crearReglas(REGLAS_DISTRITO.murcia, { id: 'ejemplo', nombre: 'Distrito de ejemplo', maxMaterias: 1, minimoMateria: 0 }),
  materias: [
    { nombre: 'Matemáticas II', nota: 8 },
    { nombre: 'Química', nota: 9.2 },
  ],
});

linea(`\n${AVISOS.orientativo}`);

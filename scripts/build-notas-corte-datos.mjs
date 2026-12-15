// Genera data/notas-corte-umu.json: el dataset que consumen las fichas, el hub y la calculadora.
//  · Principal: notas de corte del curso 2026-2027 (data/notas-corte-umu-2026-2027.json, extraído del PDF oficial).
//  · Histórico: curso 2025-2026 (data/notas-corte-2026.json, PDF oficial 2025-26 que NO está en el repo).
//  · Correspondencia código -> ficha: data/mapeo-notas-corte-umu.json (revisada fila a fila).
// Solo transcribe y resta; no corrige nada del PDF (las anomalías se listan en docs/notas-corte-anomalias-2026-27.md).
// Uso: node scripts/build-notas-corte-datos.mjs [--check]
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (f) => path.join(ROOT, 'data', f);
export const CURSO = '2026-2027';
export const CURSO_ANTERIOR = '2025-2026';
// La evolución solo se muestra si las anotaciones son iguales en ambos cursos y la diferencia es <= 2 puntos.
export const UMBRAL_EVOLUCION = 2;
export const FECHA_COMPROBACION = '2026-12-15';

const assert = (c, m) => { if (!c) throw new Error(m); };
const round3 = (n) => Math.round(n * 1000) / 1000;

export function turnoDe(anot) {
  const s = anot.includes('S');
  const np = anot.includes('NP');
  if (s && np) return 'General (2º plazo, opción no prioritaria de FP)';
  if (s) return 'General (2º plazo)';
  if (np) return 'General (opción no prioritaria de FP)';
  return 'General';
}

// Etiqueta corta, en lenguaje llano, para mostrar junto a una nota.
export function etiquetaAnotaciones(anot) {
  const partes = [];
  if (anot.includes('S')) partes.push('2.º plazo');
  if (anot.includes('NP')) partes.push('FP no prioritaria');
  return partes.join(' · ');
}

export function anotacionesDeTurno(turno) {
  const a = [];
  if (turno.includes('2º plazo')) a.push('S');
  if (/no prioritaria/.test(turno)) a.push('NP');
  return a;
}

export function buildDatos({ nuevo, antiguo, mapeo }) {
  assert(nuevo.curso === CURSO, `curso inesperado en el PDF nuevo: ${nuevo.curso}`);
  assert(antiguo.entries.length === 68 && nuevo.filas.length === 68, 'se esperaban 68 titulaciones en cada curso');
  const porSlug = new Map(antiguo.entries.map((e) => [e.slug, e]));
  const usados = new Set();
  const entries = nuevo.filas.map((f) => {
    const clave = f.codigo + (f.variante ? `|${f.variante}` : '');
    const slug = mapeo.filas[clave];
    assert(slug, `sin correspondencia para ${clave}`);
    assert(!usados.has(slug), `slug repetido: ${slug}`);
    usados.add(slug);
    const prev = porSlug.get(slug);
    assert(prev, `slug inexistente en 2025-26: ${slug}`);
    const g = f.cupos.general;
    assert(typeof g.valor === 'number', `sin nota general en ${clave}`);
    const anot = g.anotaciones;
    const antAnot = anotacionesDeTurno(prev.turno);
    const mismaBase = [...anot].sort().join() === [...antAnot].sort().join();
    return {
      slug,
      url: prev.url,
      prioridad: prev.prioridad,
      grado: prev.grado,
      universidad: prev.universidad,
      comunidad: prev.comunidad,
      codigo: f.codigo,
      tituloPdf: f.titulo + (f.variante ? ` ${f.variante}` : ''),
      curso: CURSO,
      turno: turnoDe(anot),
      nota: g.valor,
      textoPdf: g.texto,
      anotaciones: anot,
      checkedAt: FECHA_COMPROBACION,
      sourceId: nuevo.fuente.id,
      historico: {
        curso: CURSO_ANTERIOR,
        turno: prev.turno,
        nota: Number(prev.nota),
        anotaciones: antAnot,
        sourceId: prev.sourceId,
      },
      evolucion: { diferencia: round3(g.valor - Number(prev.nota)), mismaBase, mostrar: mismaBase && Math.abs(round3(g.valor - Number(prev.nota))) <= UMBRAL_EVOLUCION },
    };
  });
  assert(usados.size === 68 && [...porSlug.keys()].every((s) => usados.has(s)), 'las 68 fichas deben tener nota 2026-27');
  entries.sort((a, b) => a.prioridad - b.prioridad);
  const sources = [
    {
      id: nuevo.fuente.id, name: nuevo.fuente.nombre, sourceUrl: nuevo.fuente.url, status: 'verified', period: CURSO,
      archivo: nuevo.fuente.archivo, sha256: nuevo.fuente.sha256,
    },
    ...antiguo.sources,
  ];
  return { schemaVersion: 1, curso: CURSO, cursoAnterior: CURSO_ANTERIOR, sources, entries };
}

async function main() {
  const [nuevo, antiguo, mapeo] = await Promise.all(
    ['notas-corte-umu-2026-2027.json', 'notas-corte-2026.json', 'mapeo-notas-corte-umu.json'].map(async (f) => JSON.parse(await readFile(P(f), 'utf8'))),
  );
  const out = `${JSON.stringify(buildDatos({ nuevo, antiguo, mapeo }), null, 2)}\n`;
  const dest = P('notas-corte-umu.json');
  if (process.argv.includes('--check')) {
    assert((await readFile(dest, 'utf8').catch(() => '')) === out, 'data/notas-corte-umu.json no coincide con el generador');
    console.log('OK: data/notas-corte-umu.json coincide (68 titulaciones, 2026-2027 + 2025-2026).');
  } else {
    await writeFile(dest, out);
    console.log('OK: data/notas-corte-umu.json generado (68 titulaciones).');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(`ERROR: ${e.message}`); process.exitCode = 1; });
}

// Reglas de indexación compartidas por los generadores. Una sola fuente de
// verdad para decidir qué fichas llevan `noindex` y salen del sitemap.
//
// Decisión del 2026-11-15 (a partir de los exports de Search Console del mismo
// día; ver docs/plan-contenido.md):
//  - Notas de corte: el 2026-11-15 las 68 fichas se consolidaron en la tabla de
//    /notas-de-corte con noindex. El 2026-12-15 (petición del usuario) se
//    reindexan las fichas con fuente oficial verificada y nota de corte ordinaria
//    de cupo General (ver `notaCorteNoindex`); el resto sigue en noindex.
//  - Ponderaciones: se mantienen indexables las fichas con datos oficiales y las
//    16 que Google ya tenía indexadas; el resto (sin dato propio) lleva noindex.

// Una ficha de nota de corte es indexable solo si su fuente consta como oficial
// y verificada Y la nota es la ordinaria de cupo General de primer plazo.
// Las fichas de segundo plazo (y las «opción no prioritaria de FP») llevan en
// el PDF de la UMU anotaciones que cambian el significado de la cifra: se
// mantienen en noindex hasta que el usuario confirme que se publican (2
// de ellas, con valor 5,000, ni siquiera tienen un corte efectivo).
export function notaCorteNoindex(entry, source) {
  return !(source && source.status === 'verified' && entry.turno === 'General');
}

export const ROBOTS_NOINDEX_META = '<meta name="robots" content="noindex, follow">';

// Fichas de ponderaciones que Google ya tenía indexadas a 2026-11-15 y que no
// se tocan aunque no tengan datos propios (reciben impresiones y clics).
export const PONDERACIONES_INDEXADAS_2026_11_15 = new Set([
  'universidad-ceu-fernando-iii',
  'universidad-europea-de-andalucia',
  'universidad-alfonso-x-el-sabio-mare-nostrum',
  'universidad-europea-de-canarias',
  'universidad-europea-del-atlantico',
  'universidad-ramon-llull',
  'uvic-ucc',
  'universitat-abat-oliba-ceu',
  'universidad-ceu-cardenal-herrera',
  'universidad-europea-de-valencia',
  'unir',
  'universidad-europea-de-madrid',
  'ucam',
  'universidad-de-deusto',
  'mondragon-unibertsitatea',
  'euneiz',
]);

// Fichas con filas oficiales compartidas ("partial") pero sin ninguna impresión
// ni rastreo en Search Console (export del 2026-11-15: 0 impresiones, nunca
// rastreadas) y sin tabla propia verificada: noindex hasta tenerla (decisión del
// usuario del 2026-11-15).
export const PONDERACIONES_NOINDEX_PARCIALES = new Set(['uam', 'uc3m', 'uoc']);

// `coverage` es el resultado de classifyUniversityCoverage(): 'verified' y
// 'partial' tienen filas oficiales de ponderaciones; el resto, no.
export function ponderacionNoindex(university, coverage) {
  if (PONDERACIONES_NOINDEX_PARCIALES.has(university.id)) return true;
  if (coverage === 'verified' || coverage === 'partial') return false;
  return !PONDERACIONES_INDEXADAS_2026_11_15.has(university.id);
}

// Idempotente: deja el HTML con una sola meta robots (o ninguna) justo tras el
// canonical.
export function applyRobotsMeta(html, noindex) {
  const stripped = html.replace(/[ \t]*<meta name="robots"[^>]*>[ \t]*\n?/g, '');
  if (!noindex) return stripped;
  return stripped.replace(/(<link rel="canonical" href="[^"]*"\s*\/?>)/, `$1\n  ${ROBOTS_NOINDEX_META}`);
}

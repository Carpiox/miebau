// Agrupación editorial de las titulaciones de notas de corte por área de estudio
// (las 5 ramas clásicas). Sirve solo para ordenar enlaces internos: no es un dato
// oficial de la UMU ni afecta a notas o ponderaciones.
import { etiquetaAnotaciones } from './build-notas-corte-datos.mjs';
export const RAMAS = Object.freeze([
  { id: 'artes-humanidades', nombre: 'Artes y Humanidades' },
  { id: 'ciencias', nombre: 'Ciencias' },
  { id: 'salud', nombre: 'Ciencias de la Salud' },
  { id: 'sociales-juridicas', nombre: 'Ciencias Sociales y Jurídicas' },
  { id: 'ingenieria', nombre: 'Ingeniería y Arquitectura' },
]);

const grupos = {
  'artes-humanidades': ['grado-en-bellas-artes', 'grado-en-estudios-franceses', 'grado-en-estudios-ingleses', 'grado-en-filologia-clasica', 'grado-en-filosofia', 'grado-en-historia', 'grado-en-historia-del-arte', 'grado-en-lengua-y-literatura-espanolas', 'grado-en-traduccion-e-interpretacion-lengua-b-ingles', 'grado-en-traduccion-e-interpretacion-lengua-b-frances'],
  ciencias: ['grado-en-biologia', 'grado-en-bioquimica', 'grado-en-biotecnologia', 'grado-en-fisica', 'grado-en-matematicas', 'grado-en-quimica', 'grado-en-ciencias-ambientales', 'grado-en-ciencia-y-tecnologia-de-los-alimentos', 'grado-en-ciencia-y-tecnologia-geograficas', 'doble-grado-en-matematicas-y-fisica'],
  salud: ['grado-en-medicina', 'grado-en-odontologia', 'grado-en-farmacia', 'grado-en-veterinaria', 'grado-en-enfermeria-murcia', 'grado-en-enfermeria-cartagena', 'grado-en-enfermeria-lorca', 'grado-en-fisioterapia', 'grado-en-logopedia', 'grado-en-terapia-ocupacional', 'grado-en-optica-y-optometria', 'grado-en-psicologia', 'grado-en-nutricion-humana-y-dietetica-lorca', 'grado-en-ciencias-de-la-actividad-fisica-y-del-deporte', 'doble-grado-en-ciencias-de-la-actividad-fisica-y-del-deporte-y-nutricion-humana-y-dietetica'],
  'sociales-juridicas': ['grado-en-derecho', 'grado-en-administracion-y-direccion-de-empresas', 'grado-en-economia', 'grado-en-marketing', 'grado-en-turismo-murcia', 'grado-en-criminologia', 'grado-en-seguridad', 'grado-en-sociologia', 'grado-en-trabajo-social', 'grado-en-relaciones-internacionales', 'grado-en-relaciones-laborales-y-recursos-humanos', 'grado-en-ciencias-politicas-gobierno-y-administracion-publica', 'grado-en-educacion-infantil', 'grado-en-educacion-primaria', 'grado-en-educacion-social', 'grado-en-pedagogia', 'grado-en-educacion-infantil-isen', 'grado-en-educacion-primaria-isen', 'grado-en-comunicacion-audiovisual', 'grado-en-publicidad-y-relaciones-publicas', 'grado-en-periodismo', 'grado-en-estudios-de-comunicacion-y-medios', 'grado-en-gestion-de-informacion-y-contenidos-digitales', 'doble-grado-en-administracion-y-direccion-de-empresas-y-derecho', 'doble-grado-en-criminologia-y-seguridad', 'doble-grado-en-educacion-infantil-y-educacion-primaria', 'doble-grado-en-educacion-infantil-y-educacion-primaria-isen', 'doble-grado-en-educacion-primaria-y-ciencias-de-la-actividad-fisica-y-del-deporte'],
  ingenieria: ['grado-en-ingenieria-en-informatica', 'grado-en-ingenieria-quimica', 'grado-en-ciencia-e-ingenieria-de-datos', 'doble-grado-en-matematicas-e-ingenieria-informatica', 'doble-grado-en-quimica-e-ingenieria-quimica'],
};

const MAPA = new Map();
for (const [rama, slugs] of Object.entries(grupos)) for (const s of slugs) MAPA.set(`${s}-um`, rama);

export function ramaDe(slug) {
  const id = MAPA.get(slug);
  if (!id) throw new Error(`La ficha ${slug} no tiene área de estudio asignada en scripts/notas-corte-ramas.mjs`);
  return RAMAS.find((r) => r.id === id);
}

export function entradasDeRama(entries, ramaId) {
  return entries.filter((e) => ramaDe(e.slug).id === ramaId).sort((a, b) => a.grado.localeCompare(b.grado, 'es'));
}

/**
 * 4 fichas de la misma área: las dos anteriores y las dos siguientes en la lista del área
 * ordenada por nota (circular). Así cada ficha recibe exactamente 4 enlaces de sus
 * hermanas y ninguna queda sin enlazar, a diferencia de elegir «las más cercanas».
 */
export function relacionadas(entry, entries, cuantas = 4) {
  const rama = ramaDe(entry.slug).id;
  const lista = entries
    .filter((e) => ramaDe(e.slug).id === rama)
    .sort((a, b) => b.nota - a.nota || a.grado.localeCompare(b.grado, 'es'));
  const i = lista.findIndex((e) => e.slug === entry.slug);
  const n = lista.length;
  const salida = [];
  for (const d of [1, -1, 2, -2, 3, -3]) {
    const e = lista[(((i + d) % n) + n) % n];
    if (e.slug !== entry.slug && !salida.includes(e)) salida.push(e);
    if (salida.length === cuantas) break;
  }
  return salida;
}

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function etiquetaPlazo(entry) {
  const etiqueta = etiquetaAnotaciones(entry.anotaciones || []);
  return etiqueta ? ` <span class="nota-plazo">(${etiqueta})</span>` : '';
}

/** Directorio estático: un bloque por área con enlace a cada ficha. */
export function renderDirectorioRamas(entries, nivel = 3) {
  const h = `h${nivel}`;
  return RAMAS.map((rama) => {
    const lista = entradasDeRama(entries, rama.id);
    return `<${h}>${esc(rama.nombre)}</${h}>
      <ul class="notas-directorio">${lista.map((e) => `<li><a href="${esc(e.url)}">Nota de corte de ${esc(e.grado)}</a>${etiquetaPlazo(e)}</li>`).join('')}</ul>`;
  }).join('\n      ');
}

import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { ROBOTS_NOINDEX_META, notaCorteNoindex } from './indexacion.mjs';
import { ADSENSE_META, FONT_LINKS, renderFooter, renderNav } from './build-nav-footer.mjs';
import { socialMetaBlock } from './seo-meta.mjs';
import { pickDescription, pickTitle } from './seo-text.mjs';
import { etiquetaAnotaciones } from './build-notas-corte-datos.mjs';
import { ramaDe, relacionadas, renderDirectorioRamas } from './notas-corte-ramas.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_PATH = path.join(ROOT, 'data', 'notas-corte-umu.json');
const OUTPUT_DIR = path.join(ROOT, 'notas-de-corte');
const HUB_PATH = path.join(ROOT, 'notas-de-corte.html');
const TABLE_START = '<!-- notas-corte-table:generated:start -->';
const TABLE_END = '<!-- notas-corte-table:generated:end -->';
const DIR_START = '<!-- notas-corte-directorio:generated:start -->';
const DIR_END = '<!-- notas-corte-directorio:generated:end -->';
const COVERAGE_START = '<!-- notas-corte-coverage:generated:start -->';
const COVERAGE_END = '<!-- notas-corte-coverage:generated:end -->';

const ENTRAS = JSON.parse(readFileSync(path.join(ROOT, 'data', 'entras-carrera.json'), 'utf8'));
const ENTRAS_POR_SLUG = new Map(ENTRAS.titulaciones.map((t) => [t.slug, t]));
const TEXTO_PENDIENTE = 'Ponderación pendiente de confirmar por la UMU.';

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function formatNota(value) {
  return Number(value).toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function displayDate(value) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

function validateData(data) {
  assert(data && typeof data === 'object', 'El JSON raíz debe ser un objeto');
  assert(Array.isArray(data.sources), 'sources debe ser un array');
  assert(Array.isArray(data.entries), 'entries debe ser un array');
  assert(!JSON.stringify(data).includes('TODO'), 'No se permiten marcadores TODO');

  const sourceIds = new Set();
  for (const source of data.sources) {
    assert(source.id && !sourceIds.has(source.id), `Fuente duplicada o sin id: ${source.id || '(vacío)'}`);
    sourceIds.add(source.id);
    assert(source.status === 'verified', `La fuente ${source.id} no está verificada`);
    assert(/^https:\/\//.test(source.sourceUrl || ''), `La fuente ${source.id} no tiene una URL https:// válida`);
    assert(source.name, `La fuente ${source.id} necesita un nombre`);
  }

  const slugs = new Set();
  const priorities = new Set();
  for (const entry of data.entries) {
    assert(/^[a-z0-9-]+$/.test(entry.slug || ''), `Slug inválido: ${entry.slug}`);
    assert(!slugs.has(entry.slug), `Slug duplicado: ${entry.slug}`);
    slugs.add(entry.slug);
    assert(entry.url === `/notas-de-corte/${entry.slug}`, `URL incoherente para ${entry.slug}`);
    assert(Number.isInteger(entry.prioridad) && entry.prioridad >= 1, `Prioridad inválida en ${entry.slug}`);
    assert(!priorities.has(entry.prioridad), `Prioridad duplicada: ${entry.prioridad}`);
    priorities.add(entry.prioridad);
    assert(entry.grado, `Falta el grado en ${entry.slug}`);
    assert(entry.universidad, `Falta la universidad en ${entry.slug}`);
    assert(entry.comunidad, `Falta la comunidad en ${entry.slug}`);
    assert(entry.curso, `Falta el curso en ${entry.slug}`);
    assert(entry.turno, `Falta el turno/cupo en ${entry.slug}`);
    const nota = Number(entry.nota);
    assert(Number.isFinite(nota) && nota > 0 && nota <= 14, `Nota de corte fuera de rango en ${entry.slug}: ${entry.nota}`);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedAt || ''), `checkedAt inválido en ${entry.slug}`);
    assert(entry.sourceId && sourceIds.has(entry.sourceId), `sourceId inexistente o no verificado en ${entry.slug}`);
    assert(Array.isArray(entry.anotaciones), `Faltan las anotaciones del PDF en ${entry.slug}`);
    const h = entry.historico;
    assert(h && h.curso && Number(h.nota) > 0 && Number(h.nota) <= 14 && sourceIds.has(h.sourceId), `Histórico incompleto en ${entry.slug}`);
    assert(entry.evolucion && Number.isFinite(entry.evolucion.diferencia), `Falta la evolución en ${entry.slug}`);
  }

  return data;
}

function renderBreadcrumb(entry) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'https://miebau.es/' },
      { '@type': 'ListItem', position: 2, name: 'Notas de corte', item: 'https://miebau.es/notas-de-corte' },
      { '@type': 'ListItem', position: 3, name: `${entry.grado} · ${entry.universidad}`, item: `https://miebau.es${entry.url}` },
    ],
  }).replace(/</g, '\\u003c');
}

const GLOSA = {
  S: '<strong>(S) Segundo plazo.</strong> La UMU marca con (S) las notas de segundo plazo: la cifra publicada es la de la última persona matriculada una vez cerrado el proceso de admisión, y en este grado esa matrícula se produjo en segundo plazo. No equivale a la nota de corte de primer plazo y no conviene compararla directamente con ella.',
  NP: '<strong>(NP) Opción no prioritaria de Formación Profesional.</strong> Es la leyenda literal de la UMU para el cupo general. La UMU no detalla más, así que esta cifra no debe leerse como la nota de corte ordinaria del cupo general.',
};

const fmtDif = (d) => `${d > 0 ? '+' : d < 0 ? '-' : ''}${formatNota(Math.abs(d))}`;

function celdaNota(valor, anot, plazo) {
  const aplica = plazo === 'segundo' ? anot.includes('S') : !anot.includes('S');
  return aplica ? `<strong>${formatNota(valor)}</strong>` : '<span class="nota-no-publicada">No publicada</span>';
}

// Sección «Primer y segundo plazo»: una fila por curso con la única cifra que publica el PDF
// (la de la última persona matriculada) colocada en su plazo según la anotación (S).
function renderPlazos(entry) {
  const h = entry.historico;
  const filas = [
    { curso: entry.curso, nota: entry.nota, texto: entry.textoPdf, anot: entry.anotaciones },
    { curso: h.curso, nota: h.nota, texto: null, anot: h.anotaciones },
  ];
  const tr = filas.map((f) => `<tr><th scope="row">${escapeHtml(f.curso)}</th><td>${celdaNota(f.nota, f.anot, 'primero')}</td><td>${celdaNota(f.nota, f.anot, 'segundo')}</td><td>${f.texto ? `<code>${escapeHtml(f.texto)}</code>` : '<span class="nota-no-publicada">PDF 2025-2026 no incluido en el repositorio</span>'}</td></tr>`).join('');
  const glosas = [...new Set([...entry.anotaciones, ...h.anotaciones])].map((a) => `<li>${GLOSA[a]}</li>`).join('');
  const sinAnot = filas.some((f) => f.anot.length === 0)
    ? '<li>Sin anotación (S): el PDF no la marca como segundo plazo y se muestra en la columna de primer plazo.</li>'
    : '';
  return `
        <h2>Primer plazo y segundo plazo</h2>
        <p>La UMU publica una única nota de corte por titulación y curso (la de la última persona matriculada tras finalizar la admisión) y, cuando corresponde, la marca con anotaciones. No publica una nota distinta para cada plazo, así que en cada curso solo una de las dos columnas tiene cifra.</p>
        <div class="table-scroll"><table class="cutoff-table plazos-table"><thead><tr><th scope="col">Curso</th><th scope="col">1.º plazo</th><th scope="col">2.º plazo</th><th scope="col">Tal como figura en el PDF</th></tr></thead><tbody>${tr}</tbody></table></div>
        <ul>${sinAnot}${glosas}</ul>`;
}

function renderEvolucion(entry) {
  const h = entry.historico;
  const d = entry.evolucion.diferencia;
  const verbo = d > 0 ? `sube ${formatNota(d)} puntos` : d < 0 ? `baja ${formatNota(-d)} puntos` : 'se mantiene igual';
  const aviso = entry.evolucion.mismaBase
    ? ''
    : ` <strong>Ojo:</strong> las anotaciones de la UMU no son las mismas en los dos cursos (${escapeHtml(h.curso)}: ${escapeHtml(etiquetaAnotaciones(h.anotaciones) || 'sin anotación')}; ${escapeHtml(entry.curso)}: ${escapeHtml(etiquetaAnotaciones(entry.anotaciones) || 'sin anotación')}), así que la diferencia no es una comparación limpia.`;
  return `<p><strong>Evolución:</strong> la nota de corte ${verbo} respecto a ${escapeHtml(h.curso)} (de ${formatNota(h.nota)} a ${formatNota(entry.nota)}).${aviso} Es un dato retrospectivo, no una garantía para el curso siguiente.</p>`;
}

// Abreviaturas habituales, solo para los títulos/descripciones que no caben en
// el límite de caracteres con el nombre completo del grado. El H1 y el resto de
// la ficha usan siempre el nombre oficial completo.
const GRADO_ABBREVIATIONS = [
  ['Administración y Dirección de Empresas', 'ADE'],
  ['Ciencias de la Actividad Física y del Deporte', 'CAFD'],
  ['Educación Infantil y Educación Primaria', 'Educación Infantil y Primaria'],
  ['Nutrición Humana y Dietética', 'Nutrición y Dietética'],
  ['Ingeniería Informática', 'Ing. Informática'],
  ['Gobierno y Administración Pública', 'Gobierno y Admin. Pública'],
  ['Traducción e Interpretación (Lengua B ', 'Traducción (Lengua B '],
  ['Traducción (Lengua B Inglés)', 'Traducción (Inglés)'],
  ['Traducción (Lengua B Francés)', 'Traducción (Francés)'],
];

// Segundo nivel de abreviatura, solo para los nombres que siguen sin caber.
const GRADO_ABBREVIATIONS_2 = [
  ['Nutrición y Dietética', 'Nutrición'],
  ['Educación Infantil y Primaria', 'Infantil y Primaria'],
  ['Ing. Informática', 'Informática'],
  ['Ciencias Políticas, Gobierno y Admin. Pública', 'Ciencias Políticas y Gobierno'],
  ['Doble grado ', 'Doble '],
];

function gradoVariants(grado) {
  const plain = grado.replace(/^Doble Grado en /, 'Doble grado ').replace(/^Grado en /, '');
  const short = GRADO_ABBREVIATIONS.reduce((text, [long, abbr]) => text.replace(long, abbr), plain);
  const shorter = GRADO_ABBREVIATIONS_2.reduce((text, [long, abbr]) => text.replace(long, abbr), short);
  return [...new Set([plain, short, shorter])];
}

// Título (≤60) y descripción (120-155) con la palabra clave «Nota de corte» y el
// grado al principio. Cada ficha es única porque lleva el nombre del grado.
function seoTextFor(entry) {
  const grados = gradoVariants(entry.grado);
  const nota = formatNota(entry.nota);
  const etiqueta = etiquetaAnotaciones(entry.anotaciones);
  const cupo = etiqueta ? `cupo general (${etiqueta})` : 'cupo general';
  const patrones = [
    (g) => `Nota de corte de ${g} en la UMU 2026-2027`,
    (g) => `Nota de corte ${g} en la UMU 2026-2027`,
    (g) => `Nota de corte de ${g} UMU 2026-2027`,
    (g) => `Nota de corte ${g} UMU 2026-2027`,
    (g) => `Nota de corte ${g} UMU 2026-27`,
    (g) => `Nota de corte ${g} 2026-27`,
    (g) => `Nota de corte ${g}`,
  ];
  // Se prefiere conservar el patrón completo con el nombre abreviado antes que perder el año.
  const titles = patrones.flatMap((patron) => grados.map(patron));
  const prev = formatNota(entry.historico.nota);
  const descriptions = grados.flatMap((g) => [
    `Nota de corte de ${g} en la Universidad de Murcia, curso 2026-2027: ${nota} (${cupo}). Curso anterior: ${prev}. Fuente oficial verificada.`,
    `Nota de corte de ${g} en la UMU 2026-2027: ${nota} (${cupo}). Curso anterior: ${prev}. Fuente oficial verificada.`,
    `Nota de corte de ${g} en la UMU 2026-2027: ${nota} (${cupo}); en 2025-2026 fue ${prev}. Fuente oficial.`,
    `Nota de corte de ${g} en la UMU 2026-2027: ${nota}, ${cupo}. En 2025-2026: ${prev}. Fuente oficial.`,
    `Nota de corte de ${g} en la UMU 2026-2027: ${nota}. En 2025-2026: ${prev}. Fuente oficial verificada.`,
    `Nota de corte de ${g} en la UMU 2026-2027: ${nota}; 2025-2026: ${prev}. Fuente oficial.`,
  ]);
  return {
    title: pickTitle(titles, { label: `título de ${entry.slug}` }),
    description: pickDescription(descriptions, { label: `descripción de ${entry.slug}` }),
  };
}

function listaMaterias(coeficientes, coef) {
  const nombres = coeficientes.filter((c) => c.coef === coef).map((c) => c.materia);
  if (!nombres.length) return '<p>Ninguna materia pondera con este coeficiente.</p>';
  return `<ul>${nombres.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>`;
}

const fmt = (n) => String(n).replace('.', ',');

// Bloque estático (generado desde data/entras-carrera.json) con las materias que ponderan y,
// si la titulación es calculable, una mini calculadora que reutiliza js/lib/entras-ui.mjs.
function renderPonderaciones(entry) {
  const t = ENTRAS_POR_SLUG.get(entry.slug);
  if (!t) return '';
  const nombre = escapeHtml(t.nombre);
  const etiqueta = escapeHtml(ENTRAS.etiquetaCurso);
  if (!t.calculable) {
    return `
        <!-- notas-corte-ponderan:generated:start -->
        <h2>Materias que ponderan para entrar en ${nombre} en la UMU</h2>
        <p>${TEXTO_PENDIENTE} Hasta entonces no calculamos tu nota de admisión para esta titulación ni mostramos qué materias ponderan. Consulta la <a href="/ponderaciones/umu">tabla de ponderaciones de la Universidad de Murcia</a> y la <a href="/calculadora">calculadora</a> para otras titulaciones.</p>
        <!-- notas-corte-ponderan:generated:end -->
`;
  }
  const c = t.ponderaciones.coeficientes;
  return `
        <!-- notas-corte-ponderan:generated:start -->
        <h2>Materias que ponderan para entrar en ${nombre} en la UMU</h2>
        <p>Según la tabla de la Universidad de Murcia para la PAU 2027 (${etiqueta}). Solo cuentan las dos materias que más aportan, con al menos un 5.</p>
        <h3>Ponderan 0,2</h3>
        ${listaMaterias(c, 0.2)}
        <h3>Ponderan 0,1</h3>
        ${listaMaterias(c, 0.1)}
        <p>Lengua, Historia y la primera lengua extranjera no ponderan en la UMU (Reglamento R-753/2025, arts. 7.3.1 y 8).</p>
        <!-- notas-corte-ponderan:generated:end -->

        <section class="entras-mini" aria-labelledby="miniTitle" data-entras-ficha="${escapeHtml(t.slug)}">
          <h2 id="miniTitle">Calcula si entras en ${nombre}</h2>
          <form class="entras-form" id="miniForm" novalidate autocomplete="off">
            <div class="entras-grid">
              <div><label class="form-label" for="miniBach">Media de Bachillerato (sin Religión)</label><input class="form-input" id="miniBach" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 8,5"></div>
              <div><label class="form-label" for="miniFase">Nota de la fase de acceso</label><input class="form-input" id="miniFase" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 7,25"></div>
            </div>
            <div class="entras-materias">
              ${[1, 2].map((i) => `<div class="entras-materia"><div><label class="form-label" for="miniMat${i}">Materia ${i}</label><select class="form-select" id="miniMat${i}"><option value="">${i === 1 ? 'Elige una materia' : 'Sin materia'}</option>${c.filter((x) => x.coef > 0).map((x) => `<option value="${escapeHtml(ENTRAS.materias.find((m) => m.nombre === x.materia).id)}">${escapeHtml(x.materia)} (${fmt(x.coef)})</option>`).join('')}</select></div><div><label class="form-label" for="miniNota${i}">Nota</label><input class="form-input" id="miniNota${i}" type="text" inputmode="decimal" autocomplete="off" placeholder="0–10"></div></div>`).join('')}
            </div>
            <p class="entras-error" id="miniError" role="alert" hidden></p>
            <div class="entras-acciones"><button class="btn btn-primary" type="submit">Calcular</button><a class="btn btn-outline" id="miniEnlace" href="/calculadora?t=${escapeHtml(t.slug)}">Abrir en la calculadora completa</a></div>
          </form>
          <div class="entras-resultado" id="miniResultado" aria-live="polite"></div>
          <p class="entras-ayuda">Orientativo: se compara con la nota de corte del curso anterior (${escapeHtml(t.notaCorte.curso)}).</p>
        </section>
`;
}

function renderRelacionadas(data, entry) {
  const rama = ramaDe(entry.slug);
  const lista = relacionadas(entry, data.entries);
  return `<h2>Otras notas de corte de ${escapeHtml(rama.nombre)}</h2>
        <p>Otras titulaciones del mismo área de estudio que ${escapeHtml(entry.grado)}, con su nota de corte del curso ${escapeHtml(entry.curso)}.</p>
        <ul class="notas-directorio">${lista.map((e) => `<li><a href="${escapeHtml(e.url)}">Nota de corte de ${escapeHtml(e.grado)}</a> (${formatNota(e.nota)})</li>`).join('')}</ul>`;
}

function renderFuenteHistorica(data, entry) {
  const h = data.sources.find((item) => item.id === entry.historico.sourceId);
  const pendiente = h.sourceUrlEstado === 'pendiente_de_localizar';
  return `<li>
            <a href="${escapeHtml(h.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(h.name)}</a>
            <span class="source-status">${pendiente ? 'Histórico · fuente: PDF oficial UMU 2025-26, URL pendiente de localizar' : 'Histórico'}</span>
          </li>`;
}

function renderProfile(data, entry) {
  const source = data.sources.find((item) => item.id === entry.sourceId);
  const canonical = `https://miebau.es${entry.url}`;
  const { title: rawTitle, description } = seoTextFor(entry);
  const title = escapeHtml(rawTitle);

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#5a43f2">
  <title>${title}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
${notaCorteNoindex(entry, source) ? `  ${ROBOTS_NOINDEX_META}\n` : ''}${socialMetaBlock({ escapedTitle: title, escapedDescription: escapeHtml(description), url: canonical })}
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  ${FONT_LINKS}
  <link rel="stylesheet" href="/css/style.css">
  <script src="/js/site.js" defer></script>
  <script type="module" src="/js/entras-ficha.js"></script>
  <script type="application/ld+json">${renderBreadcrumb(entry)}</script>
  ${ADSENSE_META}
</head>
<body>
  ${renderNav('notas-de-corte')}
  <main class="page">
    <header class="content-hero">
      <span class="eyebrow">Nota de corte oficial · curso ${escapeHtml(entry.curso)}</span>
      <h1>Nota de corte de ${escapeHtml(entry.grado)} en la ${escapeHtml(entry.universidad)} (${escapeHtml(entry.curso)})</h1>
      <p>Nota de corte del cupo ${escapeHtml(entry.turno)} en ${escapeHtml(entry.comunidad)}, con la del curso ${escapeHtml(entry.historico.curso)} al lado, según las publicaciones oficiales de la universidad.</p>
    </header>

    <section class="contact-grid profile-page-grid">
      <article class="card prose">
        <h2>Nota de corte</h2>
        <dl class="profile-facts">
          <div><dt>Nota de corte ${escapeHtml(entry.curso)}</dt><dd>${formatNota(entry.nota)}</dd></div>
          <div><dt>Nota de corte ${escapeHtml(entry.historico.curso)}</dt><dd>${formatNota(entry.historico.nota)}</dd></div>
          <div><dt>Evolución</dt><dd>${fmtDif(entry.evolucion.diferencia)}</dd></div>
          <div><dt>Cupo</dt><dd>${escapeHtml(entry.turno)}</dd></div>
        </dl>
        <p>Recuerda que la nota de corte es un dato retrospectivo: la marcó el último estudiante admitido el curso citado, no un mínimo fijado de antemano. Sirve como referencia, no como garantía para el curso siguiente.</p>
        ${renderEvolucion(entry)}
${renderPlazos(entry)}
${renderPonderaciones(entry)}
        <h2>Fuentes oficiales</h2>
        <ul class="profile-source-list">
          <li>
            <a href="${escapeHtml(source.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.name)}</a>
            <span class="source-status source-status-verified">Fuente oficial verificada · Comprobado el ${escapeHtml(displayDate(entry.checkedAt))}</span>
          </li>
          ${renderFuenteHistorica(data, entry)}
        </ul>

        ${renderRelacionadas(data, entry)}

        <p class="profile-global-link"><a href="/notas-de-corte">Ver todas las notas de corte</a> · <a href="/calculadora">Calcular mi nota</a> · <a href="/ponderaciones">Ponderaciones por universidad</a></p>
      </article>

      <aside class="card profile-sidebar">
        <div class="card-title">Datos de la ficha</div>
        <dl class="profile-facts">
          <div><dt>Universidad</dt><dd>${escapeHtml(entry.universidad)}</dd></div>
          <div><dt>Comunidad autónoma</dt><dd>${escapeHtml(entry.comunidad)}</dd></div>
          <div><dt>Grado</dt><dd>${escapeHtml(entry.grado)}</dd></div>
        </dl>
        <span class="source-status source-status-verified">Verificado</span>
        <a class="btn btn-primary" href="/notas-de-corte">Volver a Notas de corte</a>
      </aside>
    </section>
  </main>
  ${renderFooter()}
</body>
</html>
`;
}

function outputPathFor(entry) {
  return path.join(OUTPUT_DIR, `${entry.slug}.html`);
}

function uniqueValues(entries, key) {
  return [...new Set(entries.map((entry) => entry[key]))];
}

// Tabla estática con TODAS las notas de corte publicadas. Es HTML real (no se
// pinta con JavaScript) y enlaza a cada ficha.
// js/notas-de-corte.js solo filtra y ordena estas filas.
function renderCutoffTable(data) {
  const entries = [...data.entries].sort((left, right) => Number(right.nota) - Number(left.nota) || left.grado.localeCompare(right.grado, 'es'));
  assert(entries.length > 0, 'El hub necesita al menos una nota de corte');
  const universities = uniqueValues(entries, 'universidad');
  const curso = entries[0].curso;
  const previo = entries[0].historico.curso;
  const heading = `Notas de corte de grado · ${universities.join(' y ')} · curso ${curso}`;
  const marca = (anot) => { const e = etiquetaAnotaciones(anot); return e ? ` <span class="nota-plazo">(${escapeHtml(e)})</span>` : ''; };
  const rows = entries.map((entry) => `
          <tr data-grado="${escapeHtml(entry.grado)}" data-universidad="${escapeHtml(entry.universidad)}" data-comunidad="${escapeHtml(entry.comunidad)}" data-nota="${entry.nota}" data-nota-anterior="${entry.historico.nota}" data-evolucion="${entry.evolucion.diferencia}">
            <th scope="row"><a href="${escapeHtml(entry.url)}">${escapeHtml(entry.grado)}</a></th>
            <td><strong>${formatNota(entry.nota)}</strong>${marca(entry.anotaciones)}</td>
            <td>${formatNota(entry.historico.nota)}${marca(entry.historico.anotaciones)}</td>
            <td>${fmtDif(entry.evolucion.diferencia)}${entry.evolucion.mismaBase ? '' : ' <span class="nota-plazo" title="Las anotaciones de la UMU difieren entre cursos">(*)</span>'}</td>
          </tr>`).join('');
  const sources = data.sources
    .map((source) => {
      const checkedAt = entries.find((entry) => entry.sourceId === source.id)?.checkedAt;
      const nota = source.sourceUrlEstado === 'pendiente_de_localizar' ? ' (histórico; URL del PDF pendiente de localizar)' : checkedAt ? ` · comprobado el ${escapeHtml(displayDate(checkedAt))}` : '';
      return `<a href="${escapeHtml(source.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.name)}</a>${nota}`;
    })
    .join('; ');
  return `${TABLE_START}
    <section class="card" aria-labelledby="cutoffTableTitle">
      <div class="section-title-area"><h2 id="cutoffTableTitle">${escapeHtml(heading)}</h2><span class="badge-count" id="cutoffCount" aria-live="polite">${entries.length} resultados</span></div>
      <div class="table-scroll">
        <table class="cutoff-table" id="cutoffTable" aria-labelledby="cutoffTableTitle">
          <thead><tr><th scope="col">Titulación</th><th scope="col">Nota ${escapeHtml(curso)}</th><th scope="col">Nota ${escapeHtml(previo)}</th><th scope="col">Evolución</th></tr></thead>
          <tbody id="cutoffBody">${rows}
          </tbody>
        </table>
      </div>
      <p class="cutoff-empty" id="cutoffEmpty" hidden>No hay coincidencias. Prueba a cambiar los filtros.</p>
      <p>Todas son del cupo general de la Universidad de Murcia. «2.º plazo» y «FP no prioritaria» son anotaciones de la propia UMU (se explican abajo y en cada ficha). (*) La diferencia no es una comparación limpia porque las anotaciones de los dos cursos no coinciden.</p>
      <p><strong>Fuentes oficiales:</strong> ${sources}.</p>
    </section>
    ${TABLE_END}`;
}

function replaceGeneratedBlock(source, startMarker, endMarker, replacement) {
  const start = source.indexOf(startMarker);
  if (start === -1) return null;
  const end = source.indexOf(endMarker, start);
  if (end === -1) throw new Error(`Bloque generado incompleto: ${startMarker}`);
  return `${source.slice(0, start)}${replacement}${source.slice(end + endMarker.length)}`;
}

function renderCoverageLabel(entries) {
  const label = `${entries.length} ${entries.length === 1 ? 'nota de corte publicada' : 'notas de corte publicadas'}`;
  return `${COVERAGE_START}${label}${COVERAGE_END}`;
}

function renderHub(source, data) {
  const withTable = replaceGeneratedBlock(source, TABLE_START, TABLE_END, renderCutoffTable(data));
  assert(withTable !== null, `Falta el marcador ${TABLE_START} en notas-de-corte.html`);
  const withCoverage = replaceGeneratedBlock(withTable, COVERAGE_START, COVERAGE_END, renderCoverageLabel(data.entries));
  assert(withCoverage !== null, `Falta el marcador ${COVERAGE_START} en notas-de-corte.html`);
  const withDirectory = replaceGeneratedBlock(withCoverage, DIR_START, DIR_END, renderDirectorio(data));
  assert(withDirectory !== null, `Falta el marcador ${DIR_START} en notas-de-corte.html`);
  return withDirectory;
}

function renderDirectorio(data) {
  return `${DIR_START}
    <section class="card prose" aria-labelledby="directorioTitle" id="directorio">
      <h2 id="directorioTitle">Notas de corte de la Universidad de Murcia por área de estudio</h2>
      <p>Una ficha por titulación con su nota de corte del curso ${escapeHtml(data.entries[0].curso)} y la del curso anterior, agrupadas por área para que compares grados parecidos. Las marcadas como «2.º plazo» o «FP no prioritaria» llevan una anotación de la UMU que las hace no comparables con la nota ordinaria de primer plazo.</p>
      ${renderDirectorioRamas(data.entries)}
    </section>
    ${DIR_END}`;
}

async function expectedFiles(data) {
  const files = data.entries.map((entry) => ({
    filePath: outputPathFor(entry),
    content: renderProfile(data, entry),
  }));
  const hubSource = await readFile(HUB_PATH, 'utf8');
  files.push({ filePath: HUB_PATH, content: renderHub(hubSource, data) });
  return files;
}

async function main() {
  const data = validateData(JSON.parse(await readFile(DATA_PATH, 'utf8')));
  const files = await expectedFiles(data);
  const checkOnly = process.argv.includes('--check');

  if (checkOnly) {
    for (const file of files) {
      let current;
      try {
        current = await readFile(file.filePath, 'utf8');
      } catch {
        throw new Error(`${path.relative(ROOT, file.filePath)} no existe`);
      }
      if (current !== file.content) throw new Error(`${path.relative(ROOT, file.filePath)} no coincide con el generador`);
    }
  } else {
    for (const file of files) {
      await mkdir(path.dirname(file.filePath), { recursive: true });
      await writeFile(file.filePath, file.content, 'utf8');
    }
  }

  console.log(`OK: ${data.entries.length} fichas de notas de corte y el hub generados o verificados.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  });
}

export { expectedFiles, formatNota, outputPathFor, renderCutoffTable, renderHub, renderProfile, validateData };

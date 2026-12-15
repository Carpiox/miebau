#!/usr/bin/env node
// Genera en HTML estático (no con JS) el contenido SEO de /calculadora:
//  · guía de cálculo PAU 2027 en Murcia con un ejemplo resuelto,
//  · materias que no ponderan en la UMU (con la cita del reglamento),
//  · FAQ visible + JSON-LD FAQPage (misma fuente → nunca se desincronizan),
//  · fuentes y fecha de los datos.
// Todos los números del ejemplo y de las respuestas salen del motor y de
// data/entras-carrera.json: nada se escribe a mano. Uso: node scripts/build-calculadora.mjs [--check]
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  calcularNotaAcceso, calcularNotaAdmision, calcularNotaFaseAcceso, calcularSubidaNecesaria, ETIQUETA_CURSO, REGLAS_DISTRITO,
} from '../js/lib/nota-pau.mjs';
import { renderDirectorioRamas } from './notas-corte-ramas.mjs';
import { formatearNumero as n, localizar } from '../js/lib/entras-ui.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'calculadora.html');

const SEO = ['<!-- calculadora-seo:generated:start -->', '<!-- calculadora-seo:generated:end -->'];
const TOOL = ['<!-- calculadora-entras:generated:start -->', '<!-- calculadora-entras:generated:end -->'];
const NOTAS = ['<!-- calculadora-notas:generated:start -->', '<!-- calculadora-notas:generated:end -->'];
const FAQ = ['<!-- calculadora-faq-jsonld:generated:start -->', '<!-- calculadora-faq-jsonld:generated:end -->'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fechaLarga(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${d} de ${meses[m - 1]} de ${y}`;
}

export async function cargarDatos() {
  const entras = JSON.parse(await readFile(path.join(ROOT, 'data/entras-carrera.json'), 'utf8'));
  const notas = JSON.parse(await readFile(path.join(ROOT, 'data/notas-corte-umu.json'), 'utf8'));
  const tabla = JSON.parse(await readFile(path.join(ROOT, 'data/ponderaciones-umu-2027-2028.json'), 'utf8'));
  return { entras, tabla, notas };
}

/** Ejemplo resuelto con una titulación real y notas supuestas. */
export function calcularEjemplo(entras) {
  const t = entras.titulaciones.find((x) => x.slug === 'grado-en-medicina-um');
  if (!t || !t.calculable) throw new Error('Medicina debe ser calculable para el ejemplo.');
  const bach = 9.6;
  const ejercicios = [9, 8.5, 9.25, 8.75];
  const fase = calcularNotaFaseAcceso(ejercicios);
  const acceso = calcularNotaAcceso(bach, fase.nota);
  const materias = [{ nombre: 'Biología', nota: 9.5 }, { nombre: 'Química', nota: 8.5 }, { nombre: 'Física', nota: 7 }];
  const admision = calcularNotaAdmision(acceso, materias, t.ponderaciones.coeficientes);
  const corte = t.notaCorte.valor;
  const subida = calcularSubidaNecesaria(acceso, materias, t.ponderaciones.coeficientes, corte);
  return { t, bach, ejercicios, fase, acceso, materias, admision, corte, subida };
}

function coefDe(t, materia) {
  return t.ponderaciones.coeficientes.find((c) => c.materia === materia)?.coef ?? null;
}

export function construirFaq(entras, tabla) {
  const med = entras.titulaciones.find((x) => x.slug === 'grado-en-medicina-um');
  const bio = coefDe(med, 'Biología');
  const con02 = med.ponderaciones.coeficientes.filter((c) => c.coef === 0.2).map((c) => c.materia);
  const corteCurso = med.notaCorte.curso;
  const cert = tabla.fuente.consejoGobierno;
  return [
    {
      q: '¿Cómo se calcula la nota de la PAU 2027 en la Región de Murcia?',
      a: 'La nota de acceso es 0,6 × la media de Bachillerato (sin contar Religión) + 0,4 × la nota de la fase de acceso (media de sus 4 ejercicios), y debe ser al menos 5, con un mínimo de 4 en la fase de acceso. Para entrar a un grado de la Universidad de Murcia se suma la nota de las dos materias de la fase voluntaria que más aportan, multiplicadas por su ponderación (0,1 o 0,2): es la nota de admisión, sobre 14.',
    },
    {
      q: '¿Cuántas materias cuentan para la nota de admisión?',
      a: 'Cuentan como máximo dos: las dos que más puntos aportan en esa titulación, siempre que tengan al menos un 5. Aunque te examines de cuatro materias voluntarias, el resto no suma. Cada una multiplica su nota por 0,1 o por 0,2, así que lo máximo que se puede añadir son 4 puntos y la nota de admisión no pasa de 14.',
    },
    {
      q: `¿Cuánto pondera Biología para Medicina?`,
      a: `Para el Grado en Medicina de la Universidad de Murcia, Biología pondera ${n(bio)} en la tabla de ponderaciones de la PAU 2027 (curso 2027-2028). ${con02.length > 1 ? `Con ese mismo coeficiente figuran ${con02.filter((m) => m !== 'Biología').join(', ')}` : ''}${con02.length > 1 ? '; ' : ''}como solo cuentan dos materias, te interesan las dos en las que mejor nota saques entre las que ponderan.`,
    },
    {
      q: '¿Qué materias no ponderan en la Universidad de Murcia?',
      a: 'No ponderan Lengua Castellana y Literatura, Historia de España ni Historia de la Filosofía, ni la primera lengua extranjera: no figuran en la tabla de materias susceptibles de ponderación que aprueba cada año el Consejo de Gobierno (Reglamento de admisión de la Universidad de Murcia R-753/2025, arts. 7.3.1 y 8). Sí figura la segunda lengua extranjera, en la columna «2º idioma». Esas materias cuentan para la fase de acceso, pero no suman puntos extra en la nota de admisión.',
    },
    {
      q: '¿Caducan las notas de las materias de la fase voluntaria?',
      a: 'Sí, a efectos de ponderar. Según el art. 7.3.1 del Reglamento de la Universidad de Murcia, solo se tienen en cuenta las materias superadas en la PAU del mismo año en que se solicita la admisión y en los dos años anteriores. Si te examinaste de una materia hace más tiempo, ya no pondera.',
    },
    {
      q: '¿Qué nota mínima necesito para que cuente la PAU?',
      a: 'La nota de la fase de acceso debe ser al menos un 4 y la nota de acceso (0,6 Bachillerato + 0,4 fase de acceso) al menos un 5 (RD 534/2024, arts. 14 y 15). Para que una materia de la fase voluntaria sume a la nota de admisión necesita, además, un 5 como mínimo.',
    },
    {
      q: '¿Con qué nota de corte se compara mi nota?',
      a: `Con la del curso anterior, porque la nota de corte de este curso no se conoce hasta que acaba la admisión. Aquí se usan las de ${corteCurso} publicadas por la Universidad de Murcia: por ejemplo, ${n(med.notaCorte.valor)} en Medicina. Es una referencia, no una garantía: cambia cada año con la demanda y las plazas.`,
    },
  ];
}

function renderSeo({ entras, tabla }) {
  const ej = calcularEjemplo(entras);
  const f = construirFaq(entras, tabla);
  const usadas = ej.admision.usadas.map((u) => u);
  const fuente = tabla.fuente;
  const reglas = REGLAS_DISTRITO.murcia;
  const lineasUsadas = usadas.map((u) => `<li>${esc(u.materia)}: ${n(u.nota)} × ${n(u.coef)} = ${n(u.aporte)}</li>`).join('');
  const descartadas = ej.admision.descartadas.map((d) => `<li>${esc(localizar(d.texto))}</li>`).join('');
  const bloqueFaq = f.map((x) => `      <h3>${esc(x.q)}</h3>\n      <p>${esc(x.a)}</p>`).join('\n');
  const subida = ej.subida.tipo === 'subida'
    ? `Para llegar a esa nota de corte tendrías que subir ${esc(ej.subida.materia)} de ${n(ej.subida.notaActual)} a ${n(ej.subida.notaNecesaria)}.`
    : esc(localizar(ej.subida.texto));
  const signo = ej.admision.nota >= ej.corte ? 'por encima de' : 'por debajo de';
  const html = `${SEO[0]}
    <section class="card prose" aria-labelledby="guiaNotaTitle" id="como-se-calcula">
      <h2 id="guiaNotaTitle">Cómo se calcula la nota PAU 2027 en la Universidad de Murcia</h2>
      <p>La nota de acceso (sobre 10) combina tu expediente de Bachillerato y la fase de acceso de la prueba: 0,6 × la media de Bachillerato (sin Religión) + 0,4 × la nota de la fase de acceso, que es la media de sus cuatro ejercicios con tres decimales. Hace falta un 4 en la fase de acceso y un 5 en la nota de acceso. Para entrar a un grado de la Universidad de Murcia se suman, además, las dos materias de la fase voluntaria que más aportan, cada una multiplicada por 0,1 o por 0,2 según la titulación: es la nota de admisión, sobre 14. Aquí usamos EvAU, PAU y EBAU como nombres de la misma prueba de acceso.</p>

      <h2>Nota de acceso, nota de admisión y nota de corte</h2>
      <ul>
        <li><strong>Nota de acceso:</strong> sobre 10; sale de tu Bachillerato y de la fase de acceso y no depende del grado.</li>
        <li><strong>Nota de admisión:</strong> sobre 14; es la nota de acceso más las dos materias ponderadas que más aportan, y es la que se compara con las plazas de un grado.</li>
        <li><strong>Nota de corte:</strong> la nota de admisión del último estudiante admitido en un grado el curso anterior. No se calcula, se consulta en las <a href="/notas-de-corte">notas de corte</a>.</li>
      </ul>

      <h2>Ejemplo resuelto paso a paso: Grado en Medicina</h2>
      <p>Ejemplo ilustrativo con notas supuestas (no es un caso real) y con la ponderación y la nota de corte reales del ${esc(ej.t.nombre)} en la Universidad de Murcia.</p>
      <ol>
        <li><strong>Fase de acceso.</strong> Cuatro ejercicios con ${ej.ejercicios.map(n).join('; ')}: la media es ${n(ej.fase.nota)}.</li>
        <li><strong>Nota de acceso.</strong> 0,6 × ${n(ej.bach)} + 0,4 × ${n(ej.fase.nota)} = ${n(ej.acceso.nota)}.</li>
        <li><strong>Materias de la fase voluntaria.</strong> ${ej.materias.map((m) => `${esc(m.nombre)} ${n(m.nota)}`).join(', ')}. En Medicina las tres ponderan 0,2, pero solo cuentan las dos que más aportan:
          <ul>${lineasUsadas}${descartadas}</ul></li>
        <li><strong>Nota de admisión.</strong> ${n(ej.acceso.nota)} + ${ej.admision.usadas.map((u) => n(u.aporte)).join(' + ')} = ${n(ej.admision.nota)} sobre 14.</li>
        <li><strong>Comparación.</strong> La nota de corte de Medicina del curso ${esc(ej.t.notaCorte.curso)} fue ${n(ej.corte)}: este ejemplo queda ${signo} ella (${n(Math.abs(ej.admision.nota - ej.corte))} de diferencia). ${subida}</li>
      </ol>

      <h2>Qué materias no ponderan en la Universidad de Murcia</h2>
      <p>No ponderan Lengua Castellana y Literatura, Historia de España, Historia de la Filosofía ni la primera lengua extranjera: no están en la tabla de materias susceptibles de ponderación que aprueba cada año el Consejo de Gobierno (Reglamento de admisión R-753/2025, arts. 7.3.1 y 8). La segunda lengua extranjera sí figura como «2º idioma». Solo se tienen en cuenta materias superadas en la PAU del año de la solicitud y de los dos años anteriores, y cada materia necesita al menos un ${n(reglas.minimoMateria)}. Consulta las <a href="/ponderaciones">ponderaciones por universidad</a> para otras comunidades.</p>

      <h2>Preguntas frecuentes sobre la nota PAU 2027 en Murcia</h2>
${bloqueFaq}

      <h2>Fuentes y fecha de los datos</h2>
      <ul>
        <li><strong>Ponderaciones (${esc(ETIQUETA_CURSO)}):</strong> <a href="${esc(fuente.url)}" rel="noopener" target="_blank">tabla de materias susceptibles de ponderar en grados de la Universidad de Murcia (PAU 2027)</a>, certificado de la Secretaría General del acuerdo del Consejo de Gobierno de ${fechaLarga(fuente.consejoGobierno)}, firmado el ${fechaLarga(fuente.certificado.fecha)}. El acta de esa sesión figuraba como pendiente de aprobación. Datos revisados el ${fechaLarga(tabla.verificacion.fecha)}.</li>
        <li><strong>Notas de corte:</strong> Universidad de Murcia, notas de corte de grado del curso ${esc(entras.titulaciones[0].notaCorte.curso)} (curso anterior).</li>
        <li><strong>Normativa:</strong> Real Decreto 534/2024 (arts. 12, 14, 15 y 22) y Reglamento de admisión a Grado de la Universidad de Murcia R-753/2025 (arts. 7.3.1 y 8).</li>
      </ul>
      <p>Resultado orientativo: la admisión real la resuelve la universidad con las notas y las plazas de cada curso.</p>
    </section>
    ${SEO[1]}`;
  return html;
}

function renderHerramienta({ entras, tabla }) {
  const fuente = tabla.fuente;
  const cursoCorte = entras.titulaciones.find((t) => t.notaCorte)?.notaCorte.curso ?? '2026-2027';
  const opciones = entras.materias.map((m) => `<option value="${esc(m.id)}">${esc(m.nombre)}</option>`).join('');
  const filaMateria = (i) => `
            <div class="entras-materia">
              <div><label class="form-label" for="entMat${i}">Materia ${i}</label><select class="form-select" id="entMat${i}" name="materia${i}" data-entras-materia="${i}"><option value="">${i === 1 ? 'Elige una materia' : 'Sin materia'}</option>${opciones}</select></div>
              <div><label class="form-label" for="entNota${i}">Nota</label><input class="form-input" id="entNota${i}" name="nota${i}" data-entras-nota="${i}" type="text" inputmode="decimal" autocomplete="off" placeholder="0–10"></div>
            </div>`;
  const filaEj = (i) => `<div><label class="form-label" for="entEj${i}">Ejercicio ${i}</label><input class="form-input" id="entEj${i}" name="ejercicio${i}" data-entras-ejercicio="${i}" type="text" inputmode="decimal" autocomplete="off" placeholder="0–10"></div>`;
  return `${TOOL[0]}
    <section class="card entras" id="entras" aria-labelledby="entrasTitle">
      <span class="eyebrow">Universidad de Murcia · ${esc(ETIQUETA_CURSO)}</span>
      <h2 id="entrasTitle">¿En qué carreras entrarías?</h2>
      <p class="entras-lead">Escribe tu nota y compárala con las notas de corte del curso ${esc(cursoCorte)} de las ${entras.resumen.calculables} titulaciones de la UMU con ponderación confirmada. Todo se calcula en tu navegador.</p>
      <noscript><p class="entras-aviso">Esta herramienta necesita JavaScript. La guía de cálculo está más abajo.</p></noscript>
      <form id="entrasForm" class="entras-form" novalidate autocomplete="off">
        <div class="entras-grid">
          <fieldset class="entras-fieldset">
            <legend>1. Tu nota de Bachillerato</legend>
            <label class="form-label" for="entBach">Media de Bachillerato (sin Religión)</label>
            <input class="form-input" id="entBach" name="bachillerato" type="text" inputmode="decimal" autocomplete="off" placeholder="Entre 5 y 10, ej. 8,5" aria-describedby="entBachAyuda">
            <p class="entras-ayuda" id="entBachAyuda">No incluyas Religión en la media.</p>
          </fieldset>
          <fieldset class="entras-fieldset">
            <legend>2. Fase de acceso de la PAU</legend>
            <div class="entras-modo" role="radiogroup" aria-label="Cómo introducir la fase de acceso">
              <label><input type="radio" name="modoFase" value="directa" checked> Ya tengo la nota</label>
              <label><input type="radio" name="modoFase" value="ejercicios"> Tengo la nota de cada ejercicio</label>
            </div>
            <div data-entras-modo="directa">
              <label class="form-label" for="entFase">Nota de la fase de acceso</label>
              <input class="form-input" id="entFase" name="fase" type="text" inputmode="decimal" autocomplete="off" placeholder="0–10, ej. 7,25">
            </div>
            <div data-entras-modo="ejercicios" hidden>
              <div class="entras-ejercicios">${[1, 2, 3, 4].map(filaEj).join('')}</div>
              <p class="entras-ayuda">Se calcula la media de los 4 ejercicios (dos decimales cada uno).</p>
            </div>
          </fieldset>
        </div>
        <fieldset class="entras-fieldset">
          <legend>3. Materias de la fase voluntaria (hasta 4)</legend>
          <div class="entras-materias">${[1, 2, 3, 4].map(filaMateria).join('')}
          </div>
          <p class="entras-ayuda">Lengua, Historia e inglés no ponderan en la UMU: no hace falta que las añadas. Solo cuentan las 2 materias que más aportan y con al menos un 5.</p>
        </fieldset>
        <fieldset class="entras-fieldset">
          <legend>4. Titulación (opcional para el ranking)</legend>
          <label class="form-label" for="entTitulacion">Busca tu titulación</label>
          <div class="entras-combo">
            <input class="form-input" id="entTitulacion" type="text" role="combobox" aria-expanded="false" aria-controls="entTitulacionLista" aria-autocomplete="list" autocomplete="off" placeholder="Ej.: Medicina, Derecho, Enfermería…">
            <ul id="entTitulacionLista" class="entras-lista" role="listbox" aria-label="Titulaciones" hidden></ul>
          </div>
          <p class="entras-ayuda" id="entTitulacionElegida" aria-live="polite"></p>
        </fieldset>
        <p class="entras-error" id="entrasError" role="alert" hidden></p>
        <div class="entras-acciones">
          <button class="btn btn-primary" type="submit" id="entrasCalcular">Calcular mi nota</button>
          <button class="btn btn-outline" type="button" id="entrasRanking">¿En qué carreras entraría?</button>
          <button class="btn btn-ghost" type="button" id="entrasCopiar">Copiar enlace con mis datos</button>
          <button class="btn btn-ghost" type="button" id="entrasBorrar">Borrar</button>
        </div>
        <p class="entras-ayuda" id="entrasCopiado" role="status" aria-live="polite"></p>
      </form>
      <div id="entrasResultado" class="entras-resultado" aria-live="polite"></div>
      <div id="entrasRankingSalida" class="entras-ranking-salida"></div>
      <ul class="entras-avisos">
        <li><strong>Resultado orientativo.</strong> La admisión real la resuelve la universidad cada curso.</li>
        <li><strong>Se compara con la nota de corte del curso anterior</strong> (${esc(cursoCorte)}), no con la de este año, que aún no existe.</li>
        <li><strong>No incluyas Religión</strong> en la media de Bachillerato.</li>
        <li>Fuente de las ponderaciones: <a href="${esc(fuente.url)}" rel="noopener" target="_blank">tabla de la UMU para la PAU 2027</a> (certificado del Consejo de Gobierno de ${fechaLarga(fuente.consejoGobierno)}; datos revisados el ${fechaLarga(tabla.verificacion.fecha)}). Más detalle en <a href="#como-se-calcula">cómo se calcula</a>.</li>
      </ul>
    </section>
    ${TOOL[1]}`;
}

function renderNotas({ notas }) {
  return `${NOTAS[0]}
    <section class="card prose" aria-labelledby="notasUmuTitle" id="notas-de-corte-umu">
      <h2 id="notasUmuTitle">Notas de corte de la Universidad de Murcia</h2>
      <p>Compara tu nota de admisión con la nota de corte del curso ${esc(notas.entries[0].curso)} de cada titulación, agrupadas por área de estudio. Las marcadas como «2.º plazo» o «FP no prioritaria» no son comparables con la nota ordinaria. Todas las notas están también en la <a href="/notas-de-corte">tabla de notas de corte</a>.</p>
      ${renderDirectorioRamas(notas.entries)}
    </section>
    ${NOTAS[1]}`;
}

function renderFaqJsonLd({ entras, tabla }) {
  const f = construirFaq(entras, tabla);
  const json = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: f.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) };
  return `${FAQ[0]}\n  <script type="application/ld+json">${JSON.stringify(json)}</script>\n  ${FAQ[1]}`;
}

const rx = (pair) => new RegExp(`${pair[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${pair[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const ORIGINAL_SEO = /<section class="card prose" aria-labelledby="guiaNotaTitle">[\s\S]*?<\/section>/;
const ORIGINAL_FAQ = /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"FAQPage"[\s\S]*?<\/script>/;

export function aplicar(html, datos) {
  const seo = renderSeo(datos);
  const faq = renderFaqJsonLd(datos);
  const tool = renderHerramienta(datos);
  const notasHtml = renderNotas(datos);
  let out = html;
  out = rx(SEO).test(out) ? out.replace(rx(SEO), () => seo) : out.replace(ORIGINAL_SEO, () => seo);
  out = out.replace(rx(TOOL), () => tool);
  out = out.replace(rx(NOTAS), () => notasHtml);
  out = rx(FAQ).test(out) ? out.replace(rx(FAQ), () => faq) : out.replace(ORIGINAL_FAQ, () => faq);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const datos = await cargarDatos();
  const actual = await readFile(FILE, 'utf8');
  const esperado = aplicar(actual, datos);
  if (check) {
    if (esperado !== actual) { console.error('calculadora.html no está sincronizado: ejecuta node scripts/build-calculadora.mjs'); process.exit(1); }
    console.log('calculadora.html OK');
  } else {
    await writeFile(FILE, esperado);
    console.log('calculadora.html actualizado');
  }
}

/* «¿En qué carreras entrarías?» — capa DOM. La lógica vive en js/lib/entras-ui.mjs (con tests). */
import {
  buscarTitulaciones, calcularAcceso, escribirEstado, estadoVacio, formatearMargen, formatearNumero as num, leerEstado,
  localizar, materiasParaMotor, rankingTitulaciones, resultadoTitulacion, MAX_MATERIAS, TEXTO_PENDIENTE,
} from './lib/entras-ui.mjs';
import { track } from './lib/track.mjs';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const form = $('#entrasForm');
if (form) iniciar();

async function iniciar() {
  const salida = $('#entrasResultado');
  let datos;
  try {
    const r = await fetch('/data/entras-carrera.json');
    if (!r.ok) throw new Error(String(r.status));
    datos = await r.json();
  } catch (_) {
    mostrarError('No se han podido cargar los datos de las titulaciones. Recarga la página.');
    return;
  }
  const titulaciones = datos.titulaciones;
  const porSlug = new Map(titulaciones.map((t) => [t.slug, t]));
  const idsMaterias = new Set(datos.materias.map((m) => m.id));
  let titulacion = '';

  // ---- estado ⇄ formulario ----
  function leerFormulario() {
    const e = estadoVacio();
    e.bach = $('#entBach').value;
    e.modoFase = $('input[name="modoFase"]:checked', form).value;
    e.fase = $('#entFase').value;
    e.ejercicios = [1, 2, 3, 4].map((i) => $(`#entEj${i}`).value);
    e.materias = [1, 2, 3, 4].map((i) => ({ id: $(`#entMat${i}`).value, nota: $(`#entNota${i}`).value })).filter((m) => m.id);
    e.titulacion = titulacion;
    return e;
  }
  function escribirFormulario(e) {
    $('#entBach').value = e.bach.replace('.', ',');
    $(`input[name="modoFase"][value="${e.modoFase}"]`, form).checked = true;
    $('#entFase').value = e.fase.replace('.', ',');
    e.ejercicios.forEach((v, i) => { $(`#entEj${i + 1}`).value = v.replace('.', ','); });
    for (let i = 1; i <= MAX_MATERIAS; i++) {
      const m = e.materias[i - 1];
      $(`#entMat${i}`).value = m ? m.id : '';
      $(`#entNota${i}`).value = m ? m.nota.replace('.', ',') : '';
    }
    elegirTitulacion(e.titulacion);
    cambiarModo();
    evitarMateriasRepetidas();
  }
  function cambiarModo() {
    const modo = $('input[name="modoFase"]:checked', form).value;
    $$('[data-entras-modo]', form).forEach((el) => { el.hidden = el.dataset.entrasModo !== modo; });
  }
  function evitarMateriasRepetidas() {
    const usadas = new Set($$('[data-entras-materia]', form).map((s) => s.value).filter(Boolean));
    $$('[data-entras-materia]', form).forEach((sel) => {
      [...sel.options].forEach((o) => { o.disabled = !!o.value && o.value !== sel.value && usadas.has(o.value); });
    });
  }
  function sincronizarUrl() {
    const q = escribirEstado(leerFormulario());
    try { history.replaceState(null, '', q ? `?${q}` : location.pathname); } catch (_) { /* sin history API */ }
  }

  // ---- combobox de titulación ----
  const input = $('#entTitulacion');
  const lista = $('#entTitulacionLista');
  const elegida = $('#entTitulacionElegida');
  let opciones = [];
  let activa = -1;

  function pintarLista() {
    opciones = buscarTitulaciones(titulaciones, input.value);
    activa = -1;
    lista.innerHTML = opciones.map((t, i) => {
      const nc = !t.calculable;
      return `<li role="option" id="entOpt${i}" data-slug="${esc(t.slug)}" aria-selected="false"${nc ? ' aria-disabled="true" class="no-calculable"' : ''}><span>${esc(t.nombre)}</span>${nc ? `<small>${esc(TEXTO_PENDIENTE)}</small>` : ''}</li>`;
    }).join('') || '<li class="vacio" role="presentation">Ninguna titulación coincide.</li>';
  }
  function abrir() { pintarLista(); lista.hidden = false; input.setAttribute('aria-expanded', 'true'); }
  function cerrar() { lista.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function mover(delta) {
    if (lista.hidden) abrir();
    if (!opciones.length) return;
    activa = (activa + delta + opciones.length) % opciones.length;
    $$('[role="option"]', lista).forEach((li, i) => li.setAttribute('aria-selected', String(i === activa)));
    const li = $(`#entOpt${activa}`);
    input.setAttribute('aria-activedescendant', li.id);
    li.scrollIntoView({ block: 'nearest' });
  }
  function elegirTitulacion(slug) {
    const t = porSlug.get(slug);
    titulacion = t ? t.slug : '';
    input.value = t ? t.nombre : (slug ? input.value : '');
    elegida.textContent = t ? (t.calculable ? `Titulación elegida: ${t.nombre}.` : `${t.nombre}: ${TEXTO_PENDIENTE} No se calcula nada para esta titulación.`) : '';
    cerrar();
  }
  input.addEventListener('input', () => { titulacion = ''; elegida.textContent = ''; abrir(); });
  input.addEventListener('focus', abrir);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); mover(1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); mover(-1); }
    else if (ev.key === 'Enter' && !lista.hidden && activa >= 0) { ev.preventDefault(); elegirTitulacion(opciones[activa].slug); sincronizarUrl(); }
    else if (ev.key === 'Escape') cerrar();
  });
  lista.addEventListener('mousedown', (ev) => {
    const li = ev.target.closest('[role="option"]');
    if (!li) return;
    ev.preventDefault();
    elegirTitulacion(li.dataset.slug);
    sincronizarUrl();
  });
  document.addEventListener('click', (ev) => { if (!ev.target.closest('.entras-combo')) cerrar(); });

  // ---- cálculo y pintado ----
  function mostrarError(texto) {
    const el = $('#entrasError');
    el.textContent = texto;
    el.hidden = !texto;
  }
  function filaMateria(u, tipo) {
    return `<li>${esc(localizar(tipo === 'usada' ? `${u.materia}: ${num(u.nota)} × ${num(u.coef)} = ${num(u.aporte)}` : u.texto))}</li>`;
  }
  function pintarResultado(a, e) {
    const t = porSlug.get(titulacion);
    let html = `<div class="entras-cifras"><div><span>Nota de acceso</span><strong>${num(a.acceso.nota)}</strong><small>sobre 10</small></div>`;
    const mats = materiasParaMotor(e, datos.materias);
    let res = null;
    if (a.acceso.apto && t && t.calculable) {
      res = resultadoTitulacion(t, a.acceso, mats);
      html += `<div><span>Nota de admisión</span><strong>${num(res.admision.nota)}</strong><small>sobre 14 · ${esc(t.nombre)}</small></div>`;
    }
    html += '</div>';
    if (!a.acceso.apto) {
      html += `<div class="entras-bloque aviso"><strong>Con estos datos no hay acceso.</strong><ul>${a.acceso.motivos.map((m) => `<li>${esc(localizar(m.texto))}</li>`).join('')}</ul></div>`;
    } else if (t && !t.calculable) {
      html += `<div class="entras-bloque aviso"><strong>${esc(t.nombre)}</strong><p>${esc(TEXTO_PENDIENTE)} No calculamos nada para esta titulación hasta que esté confirmada.</p></div>`;
    } else if (res) {
      html += `<div class="entras-bloque"><strong>Materias que cuentan</strong>`;
      html += res.admision.usadas.length ? `<ul>${res.admision.usadas.map((u) => filaMateria(u, 'usada')).join('')}</ul>` : '<p>Ninguna de las materias que has puesto suma en esta titulación.</p>';
      if (res.admision.descartadas.length) html += `<strong>Materias que no suman</strong><ul>${res.admision.descartadas.map((u) => filaMateria(u, 'desc')).join('')}</ul>`;
      html += '</div>';
      if (res.comparacion) {
        const cls = res.comparacion.resultado === 'por_encima' ? 'ok' : res.comparacion.resultado === 'cerca' ? 'cerca' : 'bajo';
        html += `<div class="entras-bloque ${cls}"><strong>Frente a la nota de corte ${esc(res.notaCorte.curso)}</strong><p>${esc(localizar(res.comparacion.texto))}</p>`;
        if (res.subida) html += `<p><strong>Para llegar:</strong> ${esc(localizar(res.subida.texto))}</p>`;
        html += '</div>';
      }
      html += `<p><a class="entras-ficha" data-ficha="${esc(t.slug)}" href="/notas-de-corte/${esc(t.slug)}">Ver la nota de corte de ${esc(t.nombre)}</a></p>`;
    } else if (a.acceso.apto) {
      html += '<p class="entras-ayuda">Elige una titulación para ver tu nota de admisión, o pulsa «¿En qué carreras entraría?».</p>';
    }
    salida.innerHTML = html;
    return res;
  }
  function calcular(e) {
    const a = calcularAcceso(e);
    if (a.error) { mostrarError(a.error); salida.innerHTML = ''; return null; }
    mostrarError('');
    return { a, res: pintarResultado(a, e) };
  }

  function pintarRanking(a, e) {
    const mats = materiasParaMotor(e, datos.materias);
    const r = rankingTitulaciones(titulaciones, a.acceso, mats);
    const item = (x, tipo) => {
      const t = x.titulacion;
      const corte = t.notaCorte && typeof t.notaCorte.valor === 'number' ? t.notaCorte : null;
      let detalle;
      if (tipo === 'orden') detalle = `Admisión ${num(x.nota)} · corte ${num(corte.valor)}`;
      else if (x.nota === null) detalle = 'Sin acceso con estos datos';
      else detalle = `Admisión ${num(x.nota)} · corte ${num(corte.valor)} (${t.notaCorte.motivosNoComparable.includes('VALOR_MINIMO_SIN_CORTE_EFECTIVO') ? 'sin corte efectivo' : (t.notaCorte.motivosNoComparable.includes('OPCION_NO_PRIORITARIA_FP') ? 'FP no prioritaria' : 'segundo plazo')}: no comparable)`;
      const badge = tipo === 'orden' ? `<b class="margen ${x.margen >= 0 ? 'pos' : 'neg'}">${formatearMargen(x.margen)}</b>` : '<b class="margen nc">—</b>';
      return `<li class="rank-item"><div><a data-ficha="${esc(t.slug)}" href="/notas-de-corte/${esc(t.slug)}">${esc(t.nombre)}</a><small>${esc(detalle)}</small></div>${badge}</li>`;
    };
    let html = `<h3>Ranking por margen sobre la nota de corte ${esc(datos.titulaciones[0].notaCorte.curso)}</h3>`;
    html += r.ordenadas.length ? `<ol class="rank-lista">${r.ordenadas.map((x) => item(x, 'orden')).join('')}</ol>` : '<p class="entras-ayuda">Con estos datos ninguna titulación tiene una nota de corte comparable.</p>';
    if (r.sinComparacion.length) html += `<details class="rank-extra"><summary>${r.sinComparacion.length} titulaciones sin comparación fiable</summary><p class="entras-ayuda">Su nota de corte es de segundo plazo, de opción no prioritaria de FP o no hubo corte efectivo, así que no se calcula margen.</p><ul class="rank-lista">${r.sinComparacion.map((x) => item(x, 'nc')).join('')}</ul></details>`;
    if (r.noCalculables.length) html += `<details class="rank-extra"><summary>${r.noCalculables.length} titulaciones que no se pueden calcular</summary><ul class="rank-lista">${r.noCalculables.map((x) => `<li class="rank-item"><div><span>${esc(x.titulacion.nombre)}</span><small>${esc(x.motivo)}</small></div><b class="margen nc">—</b></li>`).join('')}</ul></details>`;
    $('#entrasRankingSalida').innerHTML = html;
    return r;
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const e = leerFormulario();
    const out = calcular(e);
    sincronizarUrl();
    if (out) track('calcular', { resultado: out.res?.comparacion?.resultado ?? (out.a.acceso.apto ? 'solo_acceso' : 'sin_acceso'), materias: materiasParaMotor(e, datos.materias).length });
  });
  $('#entrasRanking').addEventListener('click', () => {
    const e = leerFormulario();
    const a = calcularAcceso(e);
    if (a.error) { mostrarError(a.error); return; }
    mostrarError('');
    if (!a.acceso.apto) { calcular(e); $('#entrasRankingSalida').innerHTML = ''; return; }
    const r = pintarRanking(a, e);
    sincronizarUrl();
    track('ver_ranking', { materias: materiasParaMotor(e, datos.materias).length, resultado: r.ordenadas.length ? 'con_ranking' : 'sin_ranking' });
    $('#entrasRankingSalida').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#entrasBorrar').addEventListener('click', () => {
    form.reset();
    escribirFormulario(estadoVacio());
    salida.innerHTML = '';
    $('#entrasRankingSalida').innerHTML = '';
    mostrarError('');
    sincronizarUrl();
  });
  $('#entrasCopiar').addEventListener('click', async () => {
    sincronizarUrl();
    const enlace = location.href;
    const msg = $('#entrasCopiado');
    try { await navigator.clipboard.writeText(enlace); msg.textContent = 'Enlace copiado. Contiene las notas que has escrito.'; }
    catch (_) { msg.textContent = `Copia este enlace: ${enlace}`; }
  });
  form.addEventListener('change', (ev) => {
    if (ev.target.name === 'modoFase') cambiarModo();
    evitarMateriasRepetidas();
    sincronizarUrl();
  });
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest('a[data-ficha]');
    if (a) track('clic_ficha', { origen: 'calculadora' });
  });

  // ---- carga inicial desde la URL ----
  const inicial = leerEstado(location.search, idsMaterias);
  if (location.search) {
    escribirFormulario(inicial);
    const hay = inicial.bach !== '' || inicial.fase !== '' || inicial.materias.length;
    if (hay) calcular(leerFormulario());
  }
}

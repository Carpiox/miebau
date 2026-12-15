/* Mini calculadora de las fichas de notas de corte (titulación fija). Lógica en js/lib/entras-ui.mjs. */
import {
  calcularAcceso, escribirEstado, estadoVacio, formatearNumero as num, localizar, materiasParaMotor, resultadoTitulacion, TEXTO_PENDIENTE,
} from './lib/entras-ui.mjs';
import { track } from './lib/track.mjs';

const raiz = document.querySelector('[data-entras-ficha]');
if (raiz) iniciar(raiz);

async function iniciar(raiz) {
  const slug = raiz.dataset.entrasFicha;
  const form = raiz.querySelector('#miniForm');
  const salida = raiz.querySelector('#miniResultado');
  const error = raiz.querySelector('#miniError');
  const enlace = raiz.querySelector('#miniEnlace');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let datos;
  try {
    const r = await fetch('/data/entras-carrera.json');
    if (!r.ok) throw new Error(String(r.status));
    datos = await r.json();
  } catch (_) {
    error.textContent = 'No se han podido cargar los datos. Recarga la página.';
    error.hidden = false;
    return;
  }
  const t = datos.titulaciones.find((x) => x.slug === slug);
  if (!t) return;

  function estado() {
    const e = estadoVacio();
    e.bach = form.querySelector('#miniBach').value;
    e.fase = form.querySelector('#miniFase').value;
    e.materias = [1, 2].map((i) => ({ id: form.querySelector(`#miniMat${i}`).value, nota: form.querySelector(`#miniNota${i}`).value })).filter((m) => m.id);
    e.titulacion = slug;
    return e;
  }
  function actualizarEnlace() {
    enlace.href = `/calculadora?${escribirEstado(estado())}`;
  }
  form.addEventListener('input', actualizarEnlace);
  form.addEventListener('change', () => {
    const [a, b] = [form.querySelector('#miniMat1'), form.querySelector('#miniMat2')];
    [[a, b], [b, a]].forEach(([x, y]) => [...x.options].forEach((o) => { o.disabled = !!o.value && o.value === y.value; }));
    actualizarEnlace();
  });
  enlace.addEventListener('click', () => track('clic_ficha', { origen: 'ficha_mini' }));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const e = estado();
    const a = calcularAcceso(e);
    if (a.error) { error.textContent = a.error; error.hidden = false; salida.innerHTML = ''; return; }
    error.hidden = true;
    if (!t.calculable) { salida.innerHTML = `<p>${esc(TEXTO_PENDIENTE)}</p>`; return; }
    const res = resultadoTitulacion(t, a.acceso, materiasParaMotor(e, datos.materias));
    let html = `<div class="entras-cifras"><div><span>Nota de acceso</span><strong>${num(a.acceso.nota)}</strong><small>sobre 10</small></div>`;
    if (a.acceso.apto) html += `<div><span>Nota de admisión</span><strong>${num(res.admision.nota)}</strong><small>sobre 14</small></div>`;
    html += '</div>';
    if (!a.acceso.apto) html += `<div class="entras-bloque aviso"><ul>${a.acceso.motivos.map((m) => `<li>${esc(localizar(m.texto))}</li>`).join('')}</ul></div>`;
    else if (res.comparacion) {
      const cls = res.comparacion.resultado === 'por_encima' ? 'ok' : res.comparacion.resultado === 'cerca' ? 'cerca' : 'bajo';
      html += `<div class="entras-bloque ${cls}"><p>${esc(localizar(res.comparacion.texto))}</p>${res.subida ? `<p><strong>Para llegar:</strong> ${esc(localizar(res.subida.texto))}</p>` : ''}</div>`;
    }
    salida.innerHTML = html;
    actualizarEnlace();
    track('calcular', { origen: 'ficha_mini', resultado: res.comparacion?.resultado ?? (a.acceso.apto ? 'solo_acceso' : 'sin_acceso'), materias: materiasParaMotor(e, datos.materias).length });
  });
}

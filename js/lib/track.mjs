/*
 * Eventos de analítica de la herramienta (GA4 vía window.gtag/dataLayer).
 * Reglas: solo el nombre del evento y valores categóricos o recuentos; NUNCA notas,
 * titulaciones elegidas por el usuario ni nada que identifique a una persona.
 * GA4 solo se carga tras aceptar cookies (js/consent.js); sin aceptar, el evento queda
 * en el dataLayer y no se envía nada a Google.
 */
export const EVENTOS = Object.freeze(['calcular', 'ver_ranking', 'clic_ficha']);
const PARAMETROS_PERMITIDOS = Object.freeze(['resultado', 'materias', 'origen']);

export function limpiarParametros(params = {}) {
  const limpio = {};
  for (const clave of PARAMETROS_PERMITIDOS) {
    const v = params[clave];
    if (typeof v === 'number' && Number.isFinite(v)) limpio[clave] = v;
    else if (typeof v === 'string' && /^[a-z0-9_]{1,40}$/.test(v)) limpio[clave] = v;
  }
  return limpio;
}

export function track(nombre, params = {}, entorno = globalThis) {
  if (!EVENTOS.includes(nombre)) return false;
  try {
    const w = entorno.window ?? entorno;
    w.dataLayer = w.dataLayer || [];
    const datos = { event_category: 'entras', ...limpiarParametros(params) };
    if (typeof w.gtag === 'function') w.gtag('event', `entras_${nombre}`, datos);
    else (function () { w.dataLayer.push(arguments); })('event', `entras_${nombre}`, datos);
    return true;
  } catch (_) {
    return false;
  }
}

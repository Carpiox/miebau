import assert from 'node:assert/strict';
import test from 'node:test';
import { EVENTOS, limpiarParametros, track } from '../js/lib/track.mjs';

test('solo los tres eventos definidos', () => {
  assert.deepEqual([...EVENTOS], ['calcular', 'ver_ranking', 'clic_ficha']);
  const w = { dataLayer: [] };
  assert.equal(track('otro_evento', {}, w), false);
  assert.equal(w.dataLayer.length, 0);
});

test('sin gtag el evento va al dataLayer con el formato de gtag', () => {
  const w = { dataLayer: [] };
  assert.equal(track('calcular', { resultado: 'cerca', materias: 2 }, w), true);
  const [orden, nombre, datos] = Array.from(w.dataLayer[0]);
  assert.equal(orden, 'event');
  assert.equal(nombre, 'entras_calcular');
  assert.deepEqual(datos, { event_category: 'entras', resultado: 'cerca', materias: 2 });
});

test('con gtag se usa gtag', () => {
  const llamadas = [];
  const w = { dataLayer: [], gtag: (...a) => llamadas.push(a) };
  track('ver_ranking', { materias: 3 }, w);
  assert.equal(llamadas[0][1], 'entras_ver_ranking');
});

test('nunca se envían notas, titulaciones ni texto libre', () => {
  const sucio = { resultado: 'por_encima', materias: 2, nota: 12.9, bachillerato: 9.6, titulacion: 'grado-en-medicina-um', email: 'a@b.es', origen: 'Texto Libre!' };
  assert.deepEqual(limpiarParametros(sucio), { resultado: 'por_encima', materias: 2 });
});

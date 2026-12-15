import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

import {
  buscarTitulaciones, calcularAcceso, escribirEstado, estadoVacio, formatearMargen, formatearNumero,
  leerEstado, materiasParaMotor, motivoNoCalculable, parsearNumero, rankingTitulaciones, resultadoTitulacion,
  TEXTO_PENDIENTE,
} from '../js/lib/entras-ui.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(path.join(ROOT, 'data/entras-carrera.json'), 'utf8'));
const ids = new Set(datos.materias.map((m) => m.id));
const idDe = (nombre) => datos.materias.find((m) => m.nombre === nombre).id;

test('parsearNumero: coma, punto y basura', () => {
  assert.equal(parsearNumero('7,5'), 7.5);
  assert.equal(parsearNumero(' 8.25 '), 8.25);
  for (const x of ['', 'abc', '-3', null, undefined, '1e3', '7,5,2']) assert.equal(parsearNumero(x), null);
});

test('estado en URL: ida y vuelta y límites', () => {
  const e = estadoVacio();
  e.bach = '8.5'; e.fase = '7.2'; e.titulacion = 'grado-en-medicina-um';
  e.materias = [{ id: idDe('Biología'), nota: '8' }, { id: idDe('Química'), nota: '7.5' }];
  const url = escribirEstado(e);
  assert.equal(url, `b=8.5&f=7.2&m=${idDe('Biología')}:8,${idDe('Química')}:7.5&t=grado-en-medicina-um`);
  assert.deepEqual(leerEstado(url, ids), e);
  const ej = { ...estadoVacio(), bach: '7', modoFase: 'ejercicios', ejercicios: ['5', '6', '7', '8'] };
  assert.deepEqual(leerEstado(escribirEstado(ej)), ej);
  assert.equal(escribirEstado(estadoVacio()), '');
});

test('estado en URL: los números con coma decimal no rompen las listas', () => {
  const e = { ...estadoVacio(), bach: '9,6', modoFase: 'ejercicios', ejercicios: ['9', '8,5', '9,25', '8,75'], materias: [{ id: idDe('Biología'), nota: '9,5' }] };
  const url = escribirEstado(e);
  assert.equal(url, `b=9.6&e=9,8.5,9.25,8.75&m=${idDe('Biología')}:9.5`);
  const vuelta = leerEstado(url, ids);
  assert.deepEqual(vuelta.ejercicios, ['9', '8.5', '9.25', '8.75']);
  assert.equal(vuelta.bach, '9.6');
});

test('estado en URL: entradas hostiles se descartan', () => {
  const e = leerEstado('b=<script>&f=11x&m=inventada:9,biologia:9,biologia:8&t=../../etc', ids);
  assert.equal(e.bach, ''); assert.equal(e.fase, ''); assert.equal(e.titulacion, '');
  assert.ok(e.materias.every((m) => ids.has(m.id)));
  const muchas = leerEstado(`m=${[...ids].slice(0, 8).map((i) => `${i}:7`).join(',')}`, ids);
  assert.equal(muchas.materias.length, 4);
});

test('buscador: sin tildes, mayúsculas ni orden', () => {
  const t = datos.titulaciones;
  assert.ok(buscarTitulaciones(t, 'MEDICINA').some((x) => /medicina/i.test(x.nombre)));
  assert.equal(buscarTitulaciones(t, '').length, 68);
  assert.equal(buscarTitulaciones(t, 'zzzz').length, 0);
  assert.ok(buscarTitulaciones(t, 'educacion infantil').length >= 1);
});

test('las 4 no calculables llevan el texto de pendiente; las demás no', () => {
  const no = datos.titulaciones.filter((t) => !t.calculable);
  assert.equal(no.length, 4);
  no.forEach((t) => assert.equal(motivoNoCalculable(t), TEXTO_PENDIENTE));
  assert.equal(motivoNoCalculable(datos.titulaciones.find((t) => t.calculable)), null);
});

test('calcularAcceso: validación y las dos formas de la fase', () => {
  assert.ok(calcularAcceso({ ...estadoVacio() }).error);
  assert.ok(calcularAcceso({ ...estadoVacio(), bach: '4' }).error);
  assert.ok(calcularAcceso({ ...estadoVacio(), bach: '8' }).error);
  const directa = calcularAcceso({ ...estadoVacio(), bach: '8', fase: '7' });
  assert.equal(directa.acceso.nota, 7.6);
  const ej = calcularAcceso({ ...estadoVacio(), bach: '8', modoFase: 'ejercicios', ejercicios: ['6', '7', '7', '8'] });
  assert.equal(ej.fase, 7);
  assert.equal(ej.acceso.nota, 7.6);
  assert.ok(calcularAcceso({ ...estadoVacio(), bach: '8', modoFase: 'ejercicios', ejercicios: ['6', '7', '7', ''] }).error);
});

test('resultado y ranking sobre datos reales', () => {
  const estado = { ...estadoVacio(), bach: '9', fase: '8.5' };
  const { acceso } = calcularAcceso(estado);
  const mats = materiasParaMotor({ ...estado, materias: [{ id: idDe('Biología'), nota: '9' }, { id: idDe('Química'), nota: '8' }, { id: 'x', nota: '9' }, { id: idDe('Física'), nota: '' }] }, datos.materias);
  assert.deepEqual(mats.map((m) => m.nombre), ['Biología', 'Química']);
  const rank = rankingTitulaciones(datos.titulaciones, acceso, mats);
  assert.equal(rank.ordenadas.length + rank.sinComparacion.length, 64);
  assert.equal(rank.noCalculables.length, 4);
  for (let i = 1; i < rank.ordenadas.length; i++) assert.ok(rank.ordenadas[i - 1].margen >= rank.ordenadas[i].margen);
  rank.ordenadas.forEach((r) => assert.equal(r.titulacion.notaCorte.comparable, true));
  const med = datos.titulaciones.find((t) => /medicina/i.test(t.nombre) && t.calculable);
  const r = resultadoTitulacion(med, acceso, mats);
  assert.equal(r.calculable, true);
  assert.ok(r.admision.apto && r.admision.usadas.length === 2);
  const enRank = rank.ordenadas.concat(rank.sinComparacion).find((x) => x.titulacion.id === med.id);
  assert.equal(enRank.nota, r.admision.nota);
  assert.equal(resultadoTitulacion(datos.titulaciones.find((t) => !t.calculable), acceso, mats).calculable, false);
});

test('sin acceso no hay nota ni margen en el ranking', () => {
  const { acceso } = calcularAcceso({ ...estadoVacio(), bach: '5', fase: '3' });
  const rank = rankingTitulaciones(datos.titulaciones, acceso, [{ nombre: 'Biología', nota: 9 }]);
  assert.equal(rank.ordenadas.length, 0);
  assert.ok(rank.sinComparacion.every((r) => r.nota === null));
});

test('formato', () => {
  assert.equal(formatearMargen(0.35), '+0,35');
  assert.equal(formatearMargen(-1.2), '−1,2');
  assert.equal(formatearNumero(9.056), '9,056');
});

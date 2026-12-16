import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(ROOT, 'calculadora.html'), 'utf8');
const strip = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('build-calculadora --check está en verde', () => {
  const r = spawnSync('node', ['scripts/build-calculadora.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('el contenido SEO está en el HTML crudo (sin ejecutar JS)', () => {
  const texto = strip(html);
  for (const frase of [
    'Cómo se calcula la nota PAU 2027 en la Universidad de Murcia',
    'Ejemplo resuelto paso a paso',
    'Qué materias no ponderan en la Universidad de Murcia',
    'R-753/2025',
    'arts. 7.3.1 y 8',
    'Lengua Castellana y Literatura',
    'Fuentes y fecha de los datos',
    'pendiente de aprobación',
  ]) assert.ok(texto.includes(frase), `Falta en el HTML estático: ${frase}`);
});

test('ejemplo resuelto: cuentas comprobadas a mano', () => {
  const texto = strip(html);
  // fase = (9 + 8,5 + 9,25 + 8,75) / 4 = 8,875 ; acceso = 5,76 + 3,55 = 9,31 ; admisión = 9,31 + 1,9 + 1,7 = 12,91
  assert.ok(texto.includes('la media es 8,875'));
  assert.ok(texto.includes('0,6 × 9,6 + 0,4 × 8,875 = 9,31'));
  assert.ok(texto.includes('9,31 + 1,9 + 1,7 = 12,91 sobre 14'));
  // Medicina 2026-2027: corte 13 (PDF oficial); 13 - 12,91 = 0,09 -> subir Biología 0,09 / 0,2 = 0,45 puntos (9,5 -> 9,95)
  assert.ok(texto.includes('La nota de corte de Medicina del curso 2026-2027 fue 13'));
  assert.ok(texto.includes('0,09 de diferencia'));
  assert.ok(texto.includes('subir Biología de 9,5 a 9,95'));
});

test('FAQ: entre 5 y 7 preguntas, JSON-LD único y coincide con el texto visible', () => {
  const bloques = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const faqs = bloques.filter((b) => b['@type'] === 'FAQPage');
  assert.equal(faqs.length, 1);
  const preguntas = faqs[0].mainEntity;
  assert.ok(preguntas.length >= 5 && preguntas.length <= 7, `preguntas: ${preguntas.length}`);
  const visible = strip(html);
  for (const p of preguntas) {
    assert.ok(visible.includes(p.name), `Pregunta no visible: ${p.name}`);
    assert.ok(visible.includes(p.acceptedAnswer.text), `Respuesta no visible: ${p.name}`);
  }
  assert.ok(preguntas.some((p) => /Biología para Medicina/.test(p.name) && /0,2/.test(p.acceptedAnswer.text)));
  assert.ok(preguntas.some((p) => /Caducan/.test(p.name)));
  assert.equal(bloques.filter((b) => b['@type'] === 'WebApplication').length, 1);
});

test('canonical sigue siendo /calculadora y no hay noindex', () => {
  assert.ok(html.includes('<link rel="canonical" href="https://miebau.es/calculadora">'));
  assert.ok(!/name="robots"/.test(html));
});

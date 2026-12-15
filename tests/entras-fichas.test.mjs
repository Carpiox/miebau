import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(path.join(ROOT, 'data/entras-carrera.json'), 'utf8'));
const ficha = (slug) => readFileSync(path.join(ROOT, 'notas-de-corte', `${slug}.html`), 'utf8');
const bloque = (html) => html.match(/<!-- notas-corte-ponderan:generated:start -->([\s\S]*?)<!-- notas-corte-ponderan:generated:end -->/)?.[1];
const texto = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('las 68 fichas llevan el bloque estático de materias que ponderan', () => {
  assert.equal(datos.titulaciones.length, 68);
  for (const t of datos.titulaciones) {
    const b = bloque(ficha(t.slug));
    assert.ok(b, `Sin bloque: ${t.slug}`);
    assert.ok(b.includes(`Materias que ponderan para entrar en ${t.nombre.replace(/&/g, '&amp;')} en la UMU`), t.slug);
  }
});

test('titulaciones calculables: listas 0,2 y 0,1 idénticas a los datos y mini calculadora', () => {
  for (const t of datos.titulaciones.filter((x) => x.calculable)) {
    const html = ficha(t.slug);
    const b = bloque(html);
    const [, bloque02, bloque01] = b.split(/<h3>Ponderan 0,[21]<\/h3>/);
    for (const [coef, trozo] of [[0.2, bloque02], [0.1, bloque01]]) {
      const esperadas = t.ponderaciones.coeficientes.filter((c) => c.coef === coef).map((c) => c.materia.replace(/&/g, '&amp;'));
      const halladas = [...trozo.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);
      assert.deepEqual(halladas, esperadas, `${t.slug} coef ${coef}`);
    }
    assert.ok(html.includes(`data-entras-ficha="${t.slug}"`));
    assert.ok(html.includes(`href="/calculadora?t=${t.slug}"`));
    assert.ok(html.includes('src="/js/entras-ficha.js"'));
  }
});

test('las 4 no calculables muestran el aviso de pendiente y no llevan calculadora ni listas', () => {
  const no = datos.titulaciones.filter((t) => !t.calculable);
  assert.equal(no.length, 4);
  for (const t of no) {
    const html = ficha(t.slug);
    const b = bloque(html);
    assert.ok(texto(b).includes('Ponderación pendiente de confirmar por la UMU'), t.slug);
    assert.ok(!b.includes('Ponderan 0,2'), t.slug);
    assert.ok(!html.includes('id="miniForm"'), t.slug);
  }
});

test('solo las fichas de nota ordinaria de cupo General son indexables', () => {
  const calc = readFileSync(path.join(ROOT, 'calculadora.html'), 'utf8');
  assert.ok(!/href="\/notas-de-corte\/[a-z0-9-]+"/.test(calc.replace(/<script[\s\S]*?<\/script>/g, '')));
  for (const t of datos.titulaciones) assert.equal(/name="robots" content="noindex, follow"/.test(ficha(t.slug)), t.notaCorte.plazo !== 'primero', t.slug);
});

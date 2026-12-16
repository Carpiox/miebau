#!/usr/bin/env python3 -I
"""Extrae las notas de corte de data/fuentes/um-notas-corte-definitivas-2026-2027.pdf
a data/notas-corte-umu-2026-2027.json (todos los cupos, tal cual, sin corregir nada).

    python3 -I scripts/extraer-notas-corte-umu-2026-27.py            # escribe el JSON
    python3 -I scripts/extraer-notas-corte-umu-2026-27.py --check    # falla si no coincide

Mismo patrón que scripts/extraer-ponderaciones-umu-2027.py: requiere `pdfplumber`,
el JSON se commitea y el sitio/tests no dependen de Python.

Regla del usuario (2026-12-15): erratas y anomalías del PDF se LISTAN en `anomalias`,
nunca se corrigen. Cada celda guarda el `texto` literal además del valor interpretado.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / 'data' / 'fuentes' / 'um-notas-corte-definitivas-2026-2027.pdf'
OUT = ROOT / 'data' / 'notas-corte-umu-2026-2027.json'

N_CODIGOS = 67          # filas con código (contado también con pdftotext: 67 líneas)
N_ENTRADAS = 68         # el código 262 (Traducción) tiene dos variantes
CUPOS = ['general', 'titulados', 'mayores25', 'mayores40', 'mayores45']

# Valor + anotaciones entre paréntesis (con o sin espacios) o «-{3,4}» = sin dato.
CELDA = re.compile(r'(?P<valor>\d+(?:[.,]\d+)?|-{3,4})\s*(?P<ann>(?:\(\s*[A-Z]{1,2}\s*\)\s*)*)')


def celdas(resto, esperado=5):
    """Parte «7,47 (NP) (S) --- 9,1 --- ---» en sus 5 celdas, con texto literal.
    Devuelve (celdas, texto_sobrante); el sobrante es la cola del título si el PDF lo parte."""
    out, pos = [], 0
    resto = resto.strip()
    while len(out) < esperado:
        m = CELDA.match(resto, pos)
        if not m:
            raise ValueError(f'No se entiende el resto de la fila: «{resto[pos:]}» (en «{resto}»)')
        valor = m.group('valor')
        anot = re.findall(r'\(\s*([A-Z]{1,2})\s*\)', m.group('ann'))
        out.append({
            'texto': m.group(0).strip(),
            'valor': None if valor.startswith('-') else float(valor.replace(',', '.')),
            'anotaciones': anot,
            'separadorDecimal': None if valor.startswith('-') else ('coma' if ',' in valor else ('punto' if '.' in valor else 'entero')),
        })
        pos = m.end()
    return dict(zip(CUPOS, out)), resto[pos:].strip()


def leer_lineas():
    pdf = pdfplumber.open(PDF)
    assert len(pdf.pages) == 1, 'el PDF debía tener 1 página'
    texto = pdf.pages[0].extract_text()
    return [l.strip() for l in texto.split('\n') if l.strip()], texto


def parsear():
    lineas, texto = leer_lineas()
    inicio = next(i for i, l in enumerate(lineas) if re.match(r'^\d{3} ', l))
    fin = next(i for i, l in enumerate(lineas) if l.startswith('*En cupo de Mayores'))
    cuerpo = lineas[inicio:fin]
    cuerpo, traducciones = extraer_traduccion(cuerpo)
    filas, actual = [], None
    for l in cuerpo:
        if re.match(r'^\d{3} ', l):
            actual = {'codigo': l[:3], 'lineas': [l[4:]]}
            filas.append(actual)
        else:
            actual['lineas'].append(l)
    resultado = []
    for f in filas:
        unido = ' '.join(f['lineas'])
        # El título termina en el primer token que parece celda (número o guiones).
        m = re.search(r'\s(?=\d+(?:[.,]\d+)?(?:\s|\(|$)|-{3,4}(?:\s|$))', unido)
        titulo, resto = unido[:m.start()].strip(), unido[m.start():]
        cupos, cola = celdas(resto)
        if cola:
            titulo = f'{titulo} {cola}'
        resultado.append({'codigo': f['codigo'], 'titulo': titulo, 'variante': None, 'cupos': cupos})
    # La fila de Traducción va en su sitio alfabético del PDF (entre Trabajo Social y Turismo).
    pos = next(i for i, f in enumerate(resultado) if f['codigo'] == '226') + 1
    resultado[pos:pos] = traducciones
    pie = [l for l in lineas[fin:] if not re.search(r'admisiongrado@um\.es|ESPAÑA|Edificio Rector|Campus Universitario|Sección de Acceso', l)]
    return resultado, pie, texto


def extraer_traduccion(cuerpo):
    """El código 262 (Traducción e Interpretación, dos variantes) llega partido y desordenado:
        «GRADO EN TRADUCCIÓN E LENGUA B INGLÉS <5 celdas>»   (antes de la línea con el código)
        «262 INTERPRETACIÓN <4 celdas del cupo Titulados..45>»
        «LENGUA B FRANCÉS <nota general>»
    Se reconstruye con regex estrictas y se quita del cuerpo."""
    i = next(k for k, l in enumerate(cuerpo) if l.startswith('GRADO EN TRADUCCIÓN E LENGUA B INGLÉS'))
    l1, l2, l3 = cuerpo[i], cuerpo[i + 1], cuerpo[i + 2]
    m1 = re.match(r'^GRADO EN TRADUCCIÓN E LENGUA B INGLÉS (.+)$', l1)
    m2 = re.match(r'^262 INTERPRETACIÓN (.+)$', l2)
    m3 = re.match(r'^LENGUA B FRANCÉS (\S+)$', l3)
    assert m1 and m2 and m3, f'formato inesperado de Traducción: {l1!r} / {l2!r} / {l3!r}'
    ingles, cola = celdas(m1.group(1))
    assert not cola
    frances, cola = celdas(f'{m3.group(1)} {m2.group(1)}')
    assert not cola
    titulo = 'GRADO EN TRADUCCIÓN E INTERPRETACIÓN'
    filas = [
        {'codigo': '262', 'titulo': titulo, 'variante': 'LENGUA B INGLÉS', 'cupos': ingles},
        {'codigo': '262', 'titulo': titulo, 'variante': 'LENGUA B FRANCÉS', 'cupos': frances},
    ]
    return cuerpo[:i] + cuerpo[i + 3:], filas


def anomalias(filas):
    a = []
    def add(tipo, texto, codigo=None):
        a.append({'tipo': tipo, 'codigo': codigo, 'detalle': texto})
    for f in filas:
        nombre = f['titulo'] + (f' ({f["variante"]})' if f['variante'] else '')
        for cupo, c in f['cupos'].items():
            if c['separadorDecimal'] == 'punto':
                add('separador_decimal_punto', f'{nombre}: cupo {cupo} escrito con punto decimal («{c["texto"]}») en vez de coma.', f['codigo'])
            if c['texto'].startswith('----'):
                add('guiones_distintos', f'{nombre}: cupo {cupo} usa «----» (4 guiones) en lugar de «---».', f['codigo'])
        g = f['cupos']['general']
        if g['valor'] == 5:
            add('valor_minimo', f'{nombre}: cupo general = 5 («{g["texto"]}»), el valor mínimo posible: probablemente no hubo corte efectivo.', f['codigo'])
        if g['valor'] is None:
            add('sin_nota_general', f'{nombre}: sin nota de corte de cupo general.', f['codigo'])
        if re.search(r'\(\s*NP\s*\)\s*\(\s*S\s*\)|\(\s*S\s*\)\s*\(\s*NP', g['texto']):
            pass
    # Precisión distinta (2 vs 3 decimales) en el cupo general.
    dec = {}
    for f in filas:
        t = f['cupos']['general']['texto']
        m = re.match(r'\d+[.,](\d+)', t)
        if m:
            dec.setdefault(len(m.group(1)), []).append(f['codigo'])
    add('precision_decimal_variable', 'Las notas de cupo general mezclan decimales distintos: ' + ', '.join(f'{k} decimal(es): {len(v)} filas' for k, v in sorted(dec.items())) + '.')
    # Espaciado inconsistente de las anotaciones.
    con_espacio = [f['codigo'] for f in filas if re.search(r'\S \(', f['cupos']['general']['texto'])]
    sin_espacio = [f['codigo'] for f in filas if re.search(r'\d\(', f['cupos']['general']['texto'])]
    add('anotaciones_espaciado', f'Las anotaciones del cupo general se escriben a veces con espacio («7,47 (NP)») y a veces pegadas («5,466(S)»): {len(con_espacio)} y {len(sin_espacio)} filas.')
    # Títulos.
    sin_tilde = [f['titulo'] for f in filas if re.search(r'\b(BIOQUIMICA|ECONOMIA|FILOSOFIA|INGENIERIA|OPTICA|OPTOMETRIA|QUIMICA)\b', f['titulo'])]
    add('titulos_sin_tilde', 'Títulos escritos sin tilde en mayúsculas: ' + '; '.join(sin_tilde) + '.')
    bil = [f['titulo'] for f in filas if '/' in f['titulo']]
    if bil:
        add('titulo_bilingue', 'Título con doble denominación (castellano/inglés): ' + '; '.join(bil) + '.')
    return a


def construir():
    filas, pie, texto = parsear()
    assert len({f['codigo'] for f in filas}) == N_CODIGOS, f'códigos distintos: {len({f["codigo"] for f in filas})}'
    assert len(filas) == N_ENTRADAS, f'entradas: {len(filas)}'
    assert len({(f['codigo'], f['variante']) for f in filas}) == N_ENTRADAS, 'filas duplicadas'
    sha = hashlib.sha256(PDF.read_bytes()).hexdigest()
    meta = pdfplumber.open(PDF).metadata
    return {
        'schemaVersion': 1,
        'curso': '2026-2027',
        'fuente': {
            'id': 'um-notas-corte-2026-2027',
            'nombre': 'Universidad de Murcia · Sección de Acceso, Admisión y Estudios de Grado · Notas de corte estudios de grado, curso 2026-2027 (definitivas)',
            'url': 'https://www.um.es/documents/d/estudios/notas-de-corte-definitivas-2026-2027-pdf',
            'archivo': 'data/fuentes/um-notas-corte-definitivas-2026-2027.pdf',
            'sha256': sha,
            'fechaPdf': '2026-10-21',
            'fechaPdfOrigen': 'metadato ModDate del PDF; el documento no incluye fecha en su texto',
            'aportadoPor': 'usuario (el sandbox no llega a um.es)',
        },
        'leyenda': {
            'literal': pie,
            'S': 'Segundo Plazo',
            'NP': 'En cupo general: Opción NO PRIORITARIA de Formación Profesional (en cupo de Mayores de 25 años: Opción NO PRIORITARIA)',
            'OD': 'Otros distritos',
            'notaCorte': 'La nota de corte indicada corresponde a la última persona matriculada una vez finalizado el proceso de admisión.',
        },
        'filas': filas,
        'anomalias': anomalias(filas),
    }


def main():
    datos = construir()
    salida = json.dumps(datos, ensure_ascii=False, indent=2) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != salida:
            print(f'{OUT.name} no coincide con el PDF: ejecuta python3 -I scripts/extraer-notas-corte-umu-2026-27.py', file=sys.stderr)
            sys.exit(1)
        print(f'OK: {len(datos["filas"])} entradas ({N_CODIGOS} códigos) de {PDF.name}; {len(datos["anomalias"])} anomalías registradas.')
    else:
        OUT.write_text(salida, encoding='utf-8')
        print(f'Escrito {OUT.relative_to(ROOT)}: {len(datos["filas"])} entradas, {len(datos["anomalias"])} anomalías.')


if __name__ == '__main__':
    main()

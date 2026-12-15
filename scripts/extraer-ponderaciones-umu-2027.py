#!/usr/bin/env python3 -I
"""Extrae el anexo de data/fuentes/um-est-modif-tabla-ponderac-pau-2027.pdf a
data/ponderaciones-umu-2027-2028.json.

    python3 -I scripts/extraer-ponderaciones-umu-2027.py            # escribe el JSON
    python3 -I scripts/extraer-ponderaciones-umu-2027.py --check    # falla si no coincide

Requiere `pdfplumber`. Es la única pieza en Python del repositorio: el PDF solo
se puede leer con coordenadas (la tabla es una matriz con cabeceras verticales),
y Node no tiene aquí una librería equivalente. El resultado se commitea, así que
el sitio y los tests no dependen de Python; el test de Node solo vuelve a ejecutar
este script (si hay Python con pdfplumber) para comprobar que el JSON es
reproducible.

Decisiones (2026-12-15, del usuario):
  · estado «verificada» (con la salvedad del acta pendiente, que se registra).
  · Las cabeceras mal escritas se CORRIGEN (son nombres de materia) y el texto
    original de cada una queda en `nombre_original`.
  · Las celdas con un valor distinto de 0,1 / 0,2 (hoy solo «20») NO se corrigen:
    se marcan como dudosas y su titulación queda NO calculable hasta confirmarlo.
  · Celda en blanco = la materia no pondera para esa titulación.
"""
import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / 'data' / 'fuentes' / 'um-est-modif-tabla-ponderac-pau-2027.pdf'
OUT = ROOT / 'data' / 'ponderaciones-umu-2027-2028.json'

N_FILAS = 62
N_MATERIAS = 26
X0_CELDAS = 228.0      # centro de la primera columna de materias
PASO_CELDAS = 8.0      # separación entre columnas
AMARILLO = (1.0, 1.0, 0.0)               # celdas con 0,1
ROSA = (0.988, 0.895, 0.84)              # celdas con 0,2

# Cabeceras tal y como aparecen en el PDF (copia inferior, completa) → nombre
# corregido. `corregida` solo es True si el original tiene un error de escritura.
CABECERAS = [
    ('2º IDIOMA', '2º idioma', False),
    ('ARTES ESCÉNICAS', 'Artes Escénicas II', True),                   # falta «II»
    ('FUNDAMENTOS ARTÍSTICOS', 'Fundamentos Artísticos', False),
    ('DISEÑO', 'Diseño', False),
    ('HISTORIA DEL ARTE', 'Historia del Arte', False),
    ('GRIEGO II', 'Griego II', False),
    ('LATÍN II', 'Latín II', False),
    ('GEOGRAFÍA', 'Geografía', False),
    ('EMPRESA Y DISEÑO DE MODELO DE NEGOCIO', 'Empresa y Diseño de Modelos de Negocio', True),  # «MODELO»
    ('MATEMÁTICAS APLICSADA A LAS CIENCIAS SOCIALES II', 'Matemáticas Aplicadas a las Ciencias Sociales II', True),  # «APLICSADA»
    ('MATEMÁTCAS II', 'Matemáticas II', True),                          # falta una «I»
    ('FÍSICA', 'Física', False),
    ('GEOLOGÍA Y CIENCIAS AMBIENTALES', 'Geología y Ciencias Ambientales', False),
    ('BIOLOGÍA', 'Biología', False),
    ('QUÍMICA', 'Química', False),
    ('DIBUJO TÉCNICO II', 'Dibujo Técnico II', False),
    ('CIENCIAS GENERALES', 'Ciencias Generales', False),
    ('TECNOLOGÍA E INGENIERÍA II', 'Tecnología e Ingeniería II', False),
    ('DIBUJO ARTÍSTICO II II', 'Dibujo Artístico II', True),            # «II» duplicado
    ('DIBUJO TÉCNICO APLICADO A LAS ARTES PLÁSTICAS Y AL DISEÑO II', 'Dibujo Técnico Aplicado a las Artes Plásticas y al Diseño II', False),
    ('TÉCNICAS DE EXPRESIÓN GRÁFICO-PLÁSTICA', 'Técnicas de Expresión Gráfico-Plástica', False),
    ('CORO Y TÉCNICA VOCAL II', 'Coro y Técnica Vocal II', False),
    ('ANÁLISIS MUSICAL II', 'Análisis Musical II', False),
    ('HISTORIA DE LA MÚSICA Y DE LA DANZA', 'Historia de la Música y de la Danza', False),
    ('LITERATURA DRAMÁTICA', 'Literatura Dramática', False),
    ('MOVIMIENTOS CULTURALES Y ARTÍSTICOS', 'Movimientos Culturales y Artísticos', False),
]
# La copia SUPERIOR de la cabecera trunca esta columna (sin «DISEÑO II»).
CABECERA_SUPERIOR_TRUNCADA = {19: 'DIBUJO TÉCNICO APLICADO A LAS ARTES PLÁSTICAS Y AL'}
NOTAS_MATERIA = {
    0: 'Columna de la segunda lengua extranjera (RD 534/2024, art. 22.1); se mantiene el rótulo «2º idioma».',
    19: 'La copia superior de la cabecera aparece truncada («… Y AL»); la inferior es completa.',
}
# Nombres de titulación que se solapan con el texto de la facultad en el PDF.
FILA_ENFERMERIA = ('Enfermería/CC. Sociosanitarias/ Cartagena', 'Enfermería')
EXTRACCION = {
    'sha256_esperado': '36bc2ac1863eae351f7771b2ff8a9999495b220336ebcf729d2f588facb4f045',
}


def sin_espacios(s):
    s = unicodedata.normalize('NFC', s)
    return re.sub(r'\s+', '', s)


def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def aborta(mensaje):
    raise SystemExit(f'ERROR: {mensaje}')


def cabeceras_pdf(pagina, y_min, y_max):
    """Texto de cada columna de la cabecera vertical entre y_min e y_max (sin espacios)."""
    letras = [w for w in pagina.extract_words(extra_attrs=['upright', 'size'])
              if not w['upright'] and y_min <= w['top'] < y_max and w['size'] < 4 and 222 <= w['x0'] <= 440]
    por_x = defaultdict(list)
    for w in letras:
        por_x[round((w['x0'] + w['x1']) / 2)].append(w)
    columnas = defaultdict(list)
    for x, ws in sorted(por_x.items()):
        i = round((x - X0_CELDAS) / PASO_CELDAS)
        if 0 <= i < N_MATERIAS:
            columnas[i].append((x, ws))
    salida = {}
    for i, lineas in columnas.items():
        lineas.sort(key=lambda t: t[0])
        salida[i] = ''.join(w['text'] for _, ws in lineas for w in sorted(ws, key=lambda w: -w['top']))
    return salida


def extraer():
    contenido = PDF.read_bytes()
    sha = hashlib.sha256(contenido).hexdigest()
    if sha != EXTRACCION['sha256_esperado']:
        aborta(f'el PDF no es el esperado (sha256 {sha})')
    pdf = pdfplumber.open(str(PDF))
    pagina = pdf.pages[1]

    # ── cabeceras: ambas copias deben coincidir con las esperadas ──────────────
    superior = cabeceras_pdf(pagina, 56, 108)
    inferior = cabeceras_pdf(pagina, 380, 432)
    materias = []
    for i, (original, nombre, corregida) in enumerate(CABECERAS):
        if sin_espacios(inferior.get(i, '')) != sin_espacios(original):
            aborta(f'cabecera inferior {i}: «{inferior.get(i)}» no coincide con «{original}»')
        esperado_sup = CABECERA_SUPERIOR_TRUNCADA.get(i, original)
        if sin_espacios(superior.get(i, '')) != sin_espacios(esperado_sup):
            aborta(f'cabecera superior {i}: «{superior.get(i)}» no coincide con «{esperado_sup}»')
        m = {'id': slug(nombre), 'orden': i + 1, 'nombre': nombre, 'nombre_original': original, 'corregida': corregida}
        if i in CABECERA_SUPERIOR_TRUNCADA:
            m['nombre_original_cabecera_superior'] = CABECERA_SUPERIOR_TRUNCADA[i]
        if i in NOTAS_MATERIA:
            m['nota'] = NOTAS_MATERIA[i]
        materias.append(m)
    if len({m['id'] for m in materias}) != N_MATERIAS:
        aborta('identificadores de materia duplicados')

    # ── filas ────────────────────────────────────────────────────────────────
    palabras = [w for w in pagina.extract_words(extra_attrs=['upright', 'size'])
                if w['upright'] and w['size'] < 4 and 100 < w['top'] < 445]
    palabras.sort(key=lambda w: (w['top'] + w['bottom']) / 2)
    filas_pdf = []
    for w in palabras:
        cy = (w['top'] + w['bottom']) / 2
        if filas_pdf and abs(cy - filas_pdf[-1]['cy']) <= 1.7:
            filas_pdf[-1]['w'].append(w)
        else:
            filas_pdf.append({'cy': cy, 'w': [w]})

    amarillas = [r for r in pagina.rects if r.get('non_stroking_color') == AMARILLO]
    rosas = [r for r in pagina.rects if r.get('non_stroking_color') == ROSA]

    def color(cx, cy):
        for valor, rects in (('0,1', amarillas), ('0,2', rosas)):
            for r in rects:
                if r['x0'] <= cx <= r['x1'] and r['top'] <= cy <= r['bottom']:
                    return valor
        return None

    notas_al_pie = {}
    titulaciones = []
    for fila in filas_pdf:
        ws = sorted(fila['w'], key=lambda w: w['x0'])
        textos = ' '.join(w['text'] for w in ws)
        if textos.startswith('(*'):
            for marca, texto in re.findall(r'\((\*{1,2})\)\s*(.+?)(?=\s*\(\*|$)', textos):
                notas_al_pie[f'({marca})'] = texto.strip()
            continue
        celdas_ws = [w for w in ws if w['x0'] >= 226]
        if not celdas_ws:
            continue
        rama = ' '.join(w['text'] for w in ws if w['x1'] < 226 and w['x0'] < 85)
        facultad = ' '.join(w['text'] for w in ws if w['x1'] < 226 and 85 <= w['x0'] < 143)
        nombre = ' '.join(w['text'] for w in ws if w['x1'] < 226 and w['x0'] >= 143)
        notas_extraccion = []
        if any(w['text'] == 'CartagenaEnfermería' for w in ws):
            facultad, nombre = FILA_ENFERMERIA
            notas_extraccion.append('En el PDF la facultad y la titulación aparecen solapadas («CartagenaEnfermería»); se han separado al extraer.')
        celdas = [''] * N_MATERIAS
        colores = {}
        for w in celdas_ws:
            cx, cy = (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
            i = round((cx - X0_CELDAS) / PASO_CELDAS)
            if not (0 <= i < N_MATERIAS) or abs(cx - (X0_CELDAS + PASO_CELDAS * i)) > 3.2:
                aborta(f'celda fuera de rejilla en «{nombre}»: {w["text"]} (x={cx:.1f})')
            if celdas[i]:
                aborta(f'celda repetida en «{nombre}», columna {i}')
            celdas[i] = w['text']
            colores[i] = color(cx, cy)
        coeficientes, dudosas = [], []
        for i, valor in enumerate(celdas):
            if valor == '':
                continue
            if valor in ('0,1', '0,2'):
                if colores[i] != valor:
                    aborta(f'color de celda incoherente en «{nombre}» / {materias[i]["nombre"]}: {valor} vs {colores[i]}')
                coeficientes.append({'materia': materias[i]['nombre'], 'coef': float(valor.replace(',', '.'))})
            else:
                dudosas.append({
                    'materia': materias[i]['nombre'],
                    'valor_original': valor,
                    'color_celda': colores[i],
                    'estado': 'dudosa',
                    'motivo': f'Valor «{valor}» fuera de 0,1/0,2; la celda está coloreada como {colores[i]}. Sin corregir: pendiente de confirmación.',
                })
        marca = re.search(r'\((\*{1,2})\)', facultad)
        t = {
            'nombre': nombre,
            'rama': rama,
            'facultad': facultad,
            'marca_centro_adscrito': f'({marca.group(1)})' if marca else None,
            'estado': 'dudosa' if dudosas else 'ok',
            'celdas': celdas,
            'coeficientes': coeficientes,
            'dudosas': dudosas,
        }
        if notas_extraccion:
            t['notas_extraccion'] = notas_extraccion
        titulaciones.append(t)

    # ── integridad ───────────────────────────────────────────────────────────
    if len(titulaciones) != N_FILAS:
        aborta(f'se esperaban {N_FILAS} filas y hay {len(titulaciones)}')
    if len({t['nombre'] for t in titulaciones}) != N_FILAS:
        aborta('nombres de titulación repetidos')
    n01 = sum(c == '0,1' for t in titulaciones for c in t['celdas'])
    n02 = sum(c == '0,2' for t in titulaciones for c in t['celdas'])
    ndud = sum(len(t['dudosas']) for t in titulaciones)
    if (n01, n02, ndud) != (199, 617, 1):
        aborta(f'recuento de celdas inesperado: 0,1={n01} 0,2={n02} dudosas={ndud}')
    if set(notas_al_pie) != {'(*)', '(**)'}:
        aborta(f'notas al pie inesperadas: {notas_al_pie}')

    return {
        'schemaVersion': 1,
        'universidad': 'umu',
        'curso': '2027-2028',
        'etiqueta': 'PAU 2027 · admisión 2027-28',
        'estado': 'verificada',
        'verificacion': {
            'decididoPor': 'usuario',
            'fecha': '2026-12-15',
            'criterio': 'Tabla oficial certificada por la Secretaría General de la UMU y extraída tal cual, con las cabeceras mal escritas corregidas y la celda dudosa sin corregir.',
            'salvedades': [
                'El acta de la sesión del Consejo de Gobierno figuraba como pendiente de aprobación (certificado, art. 19.5 Ley 40/2015).',
                'Hay 1 celda dudosa («20»); su titulación no es calculable hasta que se confirme.',
            ],
        },
        'fuente': {
            'id': 'umu-cg-2026-09-25-tabla-pau-2027',
            'nombre': 'Universidad de Murcia · Secretaría General · certificado del acuerdo del Consejo de Gobierno de 25-09-2026: modificación de la tabla de ponderaciones de materias para PAU 2027',
            'titulo_anexo': 'MATERIAS SUSCEPTIBLES DE PONDERAR EN GRADOS DE LA UNIVERSIDAD DE MURCIA (PAU 2027)',
            'url': 'https://www.um.es/documents/d/estudios/est-modif-tabla-ponderac-pau-2027-pdf',
            'archivo': 'data/fuentes/um-est-modif-tabla-ponderac-pau-2027.pdf',
            'sha256': sha,
            'consejoGobierno': '2026-09-25',
            'certificado': {
                'fecha': '2026-09-29',
                'firmante': 'Gabriel Lozano Reina (Secretario General)',
                'vistoBueno': 'J. Samuel Baixauli Soler (Rector), 2026-09-30',
            },
            'actaPendienteDeAprobacion': True,
            'notasAlPie': notas_al_pie,
        },
        'reglas': {
            'reglamento': 'Reglamento UMU R-753/2025 (BORM nº 129, 06-06-2025), arts. 7.3.1 y 8',
            'blancoSignifica': 'la materia no pondera para esa titulación',
            'noFiguranEnLaTabla': ['Lengua Castellana y Literatura', 'Historia de España / de la Filosofía', 'Primera lengua extranjera'],
        },
        'materias': materias,
        'titulaciones': titulaciones,
    }


def main():
    datos = extraer()
    contenido = json.dumps(datos, ensure_ascii=False, indent=2) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != contenido:
            aborta(f'{OUT.relative_to(ROOT)} no coincide con el extractor')
        print(f'OK: {len(datos["titulaciones"])} titulaciones × {len(datos["materias"])} materias verificadas.')
    else:
        OUT.write_text(contenido, encoding='utf-8')
        print(f'OK: {OUT.relative_to(ROOT)} ({len(datos["titulaciones"])} titulaciones × {len(datos["materias"])} materias).')


if __name__ == '__main__':
    main()

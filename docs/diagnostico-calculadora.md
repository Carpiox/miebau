# Diagnóstico: indexación, datos y fórmula para «¿Entras en la carrera?»

**Fecha:** 2026-12-15 · **Alcance:** solo lectura. No se ha modificado ningún archivo salvo este informe. Espero tu confirmación antes de tocar código.

**Estado de partida del repo.** La rama `claude/miebau-seo-diagnostico-rjcyk2` (HEAD `2867a9c`) está 4 commits por delante de `main` (`9e00e39`, PR #34). Lo que sirve `miebau.es` hoy es `main`: sitemap de **113** URLs, `uam`/`uc3m`/`uoc` todavía indexables y Matemáticas II (Murcia) / Inglés (Madrid) sin refuerzo. Los análisis del repo usan la rama (110 URLs); los de producción usan el sitio en vivo.

**Qué pude verificar esta vez que antes no.** Desde este entorno ya se alcanzan `miebau.es`, `boe.es`, `ucm.es`, `upct.es` y `admision.upct.es`. **No** se alcanza `www.um.es` (sin respuesta), así que nada de lo que dice la web de la UMU se ha podido leer directamente; donde lo uso, la fuente es el portal de admisión del Distrito alojado por la UPCT y lo señalo como tal.

> **Actualizado el 2026-12-15.** Las secciones 0-4 son el diagnóstico original. Las decisiones posteriores (anexo oficial de la UMU extraído, mapeo, motor de cálculo, esquema implementado y Search Console) están en la **sección 6**, que prevalece sobre lo anterior.

---

## 0. Resumen ejecutivo

1. **Indexación técnica limpia.** Las 113 URLs del sitemap publicado responden **200 directo**, con canonical a sí mismas y sin `noindex`. No hay ninguna URL del sitemap que redirija ni que apunte a otro canonical. Las redirecciones que ve Search Console son variantes *fuera* del sitemap (`.html`, `/index.html`, barra final, `http://`), todas con 301/308 correcto.
2. **Fichas de Madrid: ninguna es una copia de la plantilla.** Tienen entre 330 y 805 palabras propias (68-84 % de la ficha) y un parecido máximo de 0,10 entre sí sobre ese texto. **No recomiendo `noindex` en ninguna**; sí enriquecer por niveles (sección 1.3).
3. **El cruce notas de corte ↔ ponderaciones hoy es imposible para la UMU: 0 de 68.** El JSON de ponderaciones solo trae Aragón, Cataluña, Comunidad Valenciana y Baleares (912 filas) y **no tiene ninguna fila de la UMU** (`umu` figura `blocked`). Falta el PDF que vas a subir.
4. **La calculadora actual es correcta en lo básico pero incompleta frente a la norma:** aplica 0,6/0,4 y suma dos materias ponderadas, pero no aplica los mínimos (4 en la prueba, 5 en el acceso, 5 en cada materia ponderada), no elige «las dos más favorables», y redondea solo al final (sección 3).
5. **Dato nuevo importante sobre el año.** El portal de admisión de la Región de Murcia (`admision.upct.es`) fija la convocatoria ordinaria de la PAU en **1, 2 y 3 de junio de 2027**, y la **UPCT** ya publica sus parámetros de ponderación **«para el curso 2027/2028»** (Consejo de Gobierno del 30-04-2026), además de los de 2026/27. Todo apunta a que la PAU de junio de 2027 da acceso al curso 2027-28, mientras Miebau muestra «2026-2027» en ponderaciones. Son datos de la UPCT, no de la UMU: hay que confirmarlo con la UMU antes de cambiar nada.
6. **Dos hallazgos de infraestructura fuera del repo:** `www.miebau.es` responde 200 (no redirige al dominio sin www; el canonical lo cubre) y el `robots.txt` publicado lleva un bloque gestionado por Cloudflare que no está en el repo (sección 1.2).

---

## 1. Indexación

### 1.1 URLs del sitemap que redirigen o tienen canonical a otra URL

Comprobación en vivo (GET real de cada URL del `sitemap.xml` publicado, 113 URLs) y estática (110 URLs de la rama):

| Comprobación | Producción (`main`, 113 URLs) | Rama (110 URLs) |
|---|---|---|
| Responden 200 sin redirección | **113 / 113** | los 110 archivos existen |
| Canonical distinto de la propia URL | **0** | **0** |
| Con `noindex` | **0** | **0** |
| URLs con `.html`, barra final, mayúsculas, parámetros u otro host | 0 | 0 |
| URLs duplicadas | 0 | 0 |

**Resultado: no hay ninguna URL del sitemap que redirija ni con canonical a otra.** Nada que quitar del sitemap por este motivo.

### 1.2 Redirecciones fuera del sitemap (lo que Search Console cuenta como «Página con redirección: 6»)

| Variante | Respuesta en vivo |
|---|---|
| `http://miebau.es/` | 301 → `https://miebau.es/` |
| `/index.html` | 308 → `/` |
| `/examenes.html`, `/guias.html`, `/premium.html` | 308 → versión limpia (aparecían con impresiones en el export del 15-nov) |
| `/examenes/region-de-murcia/` (barra final) | 308 → sin barra |
| `/examenes/region-de-murcia.html`, `/ponderaciones/ucam.html` | 308 → limpia |
| `https://www.miebau.es/…` | **200, sin redirigir** |

- Todas son correctas y esperables con Cloudflare Pages (el repo tiene `_redirects` vacío a propósito).
- **`www.miebau.es` sirve el mismo contenido** (verifiqué que la home es idéntica byte a byte y que `/examenes` solo difiere en la ofuscación de email de Cloudflare, aleatoria por petición) con `canonical` al dominio sin www. Google lo resolverá por el canonical, pero un host duplicado en 200 suele aparecer como «Alternativa con etiqueta canónica adecuada» (Search Console contó **1**; no puedo identificar cuál sin el export). **Propuesta:** regla de redirección 301 `www → apex` en Cloudflare (se configura en el panel, no en el repo).
- **`robots.txt` publicado ≠ `robots.txt` del repo.** En producción, Cloudflare antepone un bloque gestionado (`Content-Signal: search=yes,ai-train=no`, y `Disallow: /` para rastreadores de entrenamiento de IA: GPTBot, ClaudeBot, CCBot, Google-Extended, GoogleOther, etc.). **Googlebot no está bloqueado** y se mantienen `Disallow: /404.html` y `/proximamente.html` y la línea `Sitemap:`. Es informativo: conviene saber que esa cabecera la pone Cloudflare y que el repo no la refleja.

### 1.3 Fichas de examen de Madrid: texto propio frente a plantilla

**Método.** Para las 33 fichas de `examenes/comunidad-de-madrid/*`, extraje los bloques de texto del `<article>` (h1-h4, p, li, dt, dd). Un bloque idéntico en **3 o más** fichas se considera **plantilla** (26 bloques, ≈155 palabras: etiquetas «Duración», «Modelo», «Bloques y puntuación», avisos de fuentes y de ponderaciones pendientes…). El resto es **texto propio**. Sobre el texto propio calculé el Jaccard de 5 palabras con cada una de las demás (límite del proyecto: 0,50).

**Resultado global.**

- Palabras propias: **mínimo 330, mediana 362, máximo 805**; entre el **68 % y el 71 %** de la ficha (84 % en las dos reforzadas).
- Parecido máximo entre fichas sobre texto propio: **0,10**. Ninguna ficha es casi idéntica a la plantilla ni a otra ficha.
- Cada ficha parte de datos verificados distintos: introducción de 171-195 palabras, 3-5 bloques de puntuación, indicaciones específicas y dos fuentes oficiales propias.
- Fuente específica: **23** fichas se apoyan en el modelo oficial PAU 2026 y **10** en el examen ordinario PAU 2026 (la UCM retiró el modelo orientativo): `artes-escenicas-ii`, `ciencias-generales`, `dibujo-artistico-ii`, `dibujo-tecnico-aplicado-a-las-artes-plasticas-y-al-diseno-ii`, `diseno`, `geologia-y-ciencias-ambientales`, `italiano`, `movimientos-culturales-y-artisticos`, `portugues`, `tecnologia-e-ingenieria-ii`.
- **18** fichas solo enlazan el PDF de la convocatoria ordinaria (no tienen enlace a la extraordinaria).

| Ficha | Propias | Plantilla | Total | % propio | Jaccard-5 máx. | Refuerzo |
|---|---:|---:|---:|---:|---:|:--:|
| `aleman` | 334 | 155 | 489 | 68 % | 0.09 |  |
| `analisis-musical-ii` | 363 | 157 | 520 | 70 % | 0.10 |  |
| `artes-escenicas-ii` | 365 | 155 | 520 | 70 % | 0.09 |  |
| `biologia` | 330 | 157 | 487 | 68 % | 0.08 |  |
| `ciencias-generales` | 343 | 157 | 500 | 69 % | 0.10 |  |
| `coro-y-tecnica-vocal-ii` | 372 | 155 | 527 | 71 % | 0.09 |  |
| `dibujo-artistico-ii` | 370 | 155 | 525 | 70 % | 0.09 |  |
| `dibujo-tecnico-aplicado-a-las-artes-plasticas-y-al-diseno-ii` | 385 | 155 | 540 | 71 % | 0.10 |  |
| `dibujo-tecnico-ii` | 331 | 157 | 488 | 68 % | 0.09 |  |
| `diseno` | 371 | 157 | 528 | 70 % | 0.10 |  |
| `economia-de-la-empresa` | 350 | 157 | 507 | 69 % | 0.08 |  |
| `filosofia` | 370 | 157 | 527 | 70 % | 0.08 |  |
| `fisica` | 335 | 157 | 492 | 68 % | 0.09 |  |
| `frances` | 343 | 155 | 498 | 69 % | 0.10 |  |
| `fundamentos-artisticos` | 363 | 157 | 520 | 70 % | 0.09 |  |
| `geografia` | 339 | 157 | 496 | 68 % | 0.09 |  |
| `geologia-y-ciencias-ambientales` | 377 | 157 | 534 | 71 % | 0.10 |  |
| `griego-ii` | 349 | 157 | 506 | 69 % | 0.10 |  |
| `historia-de-espana` | 336 | 157 | 493 | 68 % | 0.08 |  |
| `historia-de-la-musica-y-de-la-danza` | 377 | 157 | 534 | 71 % | 0.10 |  |
| `historia-del-arte` | 779 | 153 | 932 | 84 % | 0.10 | sí |
| `ingles` | 805 | 153 | 958 | 84 % | 0.10 | sí |
| `italiano` | 360 | 157 | 517 | 70 % | 0.09 |  |
| `latin-ii` | 340 | 157 | 497 | 68 % | 0.10 |  |
| `lengua-castellana-y-literatura-ii` | 355 | 155 | 510 | 70 % | 0.08 |  |
| `literatura-dramatica` | 372 | 155 | 527 | 71 % | 0.09 |  |
| `matematicas-aplicadas-a-las-ciencias-sociales-ii` | 362 | 155 | 517 | 70 % | 0.08 |  |
| `matematicas-ii` | 344 | 157 | 501 | 69 % | 0.08 |  |
| `movimientos-culturales-y-artisticos` | 371 | 157 | 528 | 70 % | 0.09 |  |
| `portugues` | 347 | 155 | 502 | 69 % | 0.10 |  |
| `quimica` | 335 | 157 | 492 | 68 % | 0.08 |  |
| `tecnicas-de-expresion-grafico-plastica` | 377 | 157 | 534 | 71 % | 0.09 |  |
| `tecnologia-e-ingenieria-ii` | 380 | 155 | 535 | 71 % | 0.09 |  |

**Contexto de Search Console (export del 15-nov, ya con un mes de antigüedad).** 29 de las 33 fichas de Madrid figuraban como «Descubierta: actualmente sin indexar» (Google no las había rastreado). Solo tres tenían impresiones: Historia del Arte (45, pos. 13,6), Inglés (15, pos. 76,9) y Griego II (1). Es un problema de **descubrimiento/rastreo**, no de calidad del texto: enriquecer una ficha que Google no ha visitado no cambia su estado.

**Propuesta.**

| Decisión | Fichas | Motivo |
|---|---|---|
| **Poner `noindex`** | **Ninguna** | Todas tienen contenido propio verificado y distinto; `noindex` solo está justificado cuando no hay dato propio (regla 3). |
| **Enriquecer, nivel 1** (materias troncales con más alumnado; los PDF de la UCM son alcanzables ahora) | `matematicas-ii`, `lengua-castellana-y-literatura-ii`, `historia-de-espana`, `fisica`, `quimica`, `biologia`, `matematicas-aplicadas-a-las-ciencias-sociales-ii`, `geografia`, `economia-de-la-empresa`, `filosofia` | Mismo mecanismo que las dos ya reforzadas (criterios, diferencias entre convocatorias, cómo preparar, FAQ). No tengo datos de volumen por materia: el orden es orientativo. |
| **Enriquecer, nivel 2** | Resto de materias con modelo oficial y extraordinaria enlazada | Menor demanda esperable. |
| **Mantener tal cual, nivel 3** | Las 10 con examen ordinario como fuente y las 18 sin enlace extraordinaria | Son verificables pero la fuente es menos representativa de 2027; no se descartan, se dejan para el final. |
| **Antes que enriquecer** | Las 29 sin indexar | Reforzar el enlazado desde páginas ya indexadas (la portada enlaza hoy a solo **6 de las 33** fichas de Madrid: Historia de España, Historia del Arte, Inglés, Lengua, Matemáticas II y Química) y pedir indexación; necesito un export nuevo de Search Console para ver el estado real. |

---

## 2. Datos para la calculadora «¿Entras en la carrera?»

### 2.1 Estructura real de los dos JSON

| | `data/ponderaciones-2026-2027.json` | `data/notas-corte-2026.json` |
|---|---|---|
| Raíz | `schemaVersion 1`, `period "2026-2027"`, `checkedAt 2026-08-31`, `sources`, `universities` (82), `datasets` (4) | `sources` (1), `entries` (68) |
| Unidad | fila `{degree, universityIds[], campus, center, branch, code?, weights[{subject, coefficient}]}` dentro de un dataset | entrada `{slug, url, prioridad, grado, universidad, comunidad, curso, turno, nota, checkedAt, sourceId}` |
| Cobertura | Aragón (63 filas), Cataluña (671), C. Valenciana (133), Baleares (45): **912 filas** | Solo **Universidad de Murcia**, curso **2025-2026** |
| Valores | coeficientes únicamente **0,1** y **0,2**; entre 2 y 30 materias por fila | nota 5-12,965; `turno`: 38 «General», 25 «General (2º plazo)», 5 «General (2º plazo, opción no prioritaria de FP)» |
| UMU | `umu`: `status "blocked"`, `datasetId null`, **0 filas**; fuente `murcia` (`https://www.um.es/web/estudios/utilidades/ponderaciones`) bloqueada | las 68 titulaciones |

Observaciones que condicionan el diseño:

- **No hay clave común.** Las notas no llevan código de titulación; las ponderaciones solo tienen `code` en algunas filas. El cruce será por nombre normalizado + universidad, con mapeo manual para los casos dudosos.
- **Cursos distintos.** Notas = **2025-2026**; ponderaciones del JSON = **2026-2027**; y la PAU de junio de 2027 corresponde, según el Distrito, a **2027-28** (sección 0, punto 5). Un cruce directo mezclaría tres cursos.
- **Dos notas de corte valen exactamente 5,000** (Ciencia y Tecnología Geográficas; Seguridad): es el mínimo posible, no una nota de corte «real» (indica que no se agotó la demanda). Hay que tratarlas aparte.
- **30 de 68 notas son de «2º plazo»**: no son comparables con la nota ordinaria del primer plazo.
- El JSON de ponderaciones pesa 620 KB: no debe cargarse entero en la calculadora; el nuevo JSON tiene que ser pequeño.

### 2.2 Tabla de cruce: 68 titulaciones UMU

**Resultado real: 0 match exacto, 0 aproximado, 68 sin match**, porque la UMU no tiene ninguna fila de ponderaciones en los datos (`universityIds` nunca contiene `umu`).

Las dos columnas de la derecha son **indicativas y no son un cruce**: muestran si el nombre de la titulación, normalizado (sin «Grado en», sin tildes ni paréntesis), existe con el mismo nombre en alguna *otra* universidad del dataset. Sirven para estimar cuántos nombres de la UMU serán fáciles de casar cuando llegue su tabla.

Resumen indicativo: **50** nombres con equivalente exacto normalizado, **4** aproximados (Jaccard de palabras ≥ 0,75), **14** sin equivalente. Por tipo de nombre: 50 simples, 9 dobles grados, 5 variantes de campus (Murcia/Lorca/Cartagena), 2 de centro adscrito (ISEN), 2 con mención de lengua B.

| Titulación | Cupo | Nota | Match real (ponderaciones UMU) | Tipo de nombre | Indicativo (otras univ.) |
|---|---|---:|---|---|---|
| Doble Grado en Administración y Dirección de Empresas y Derecho | General | 10,594 | sin match | doble grado | aprox. 0.75 (unizar) |
| Doble Grado en Ciencias de la Actividad Física y del Deporte y Nutrición Humana y Dietética | General | 9,96 | sin match | doble grado | aprox. 0.78 (unizar) |
| Doble Grado en Criminología y Seguridad | General | 7,985 | sin match | doble grado | exacto-normalizado (1 univ.) |
| Doble Grado en Educación Infantil y Educación Primaria | General | 10,35 | sin match | doble grado | — |
| Doble Grado en Educación Infantil y Educación Primaria ISEN | 2º plazo | 7,89 | sin match | doble grado | — |
| Doble Grado en Educación Primaria y Ciencias de la Actividad Física y del Deporte | General | 10,2 | sin match | doble grado | — |
| Doble Grado en Matemáticas e Ingeniería Informática | General | 9,924 | sin match | doble grado | — |
| Doble Grado en Matemáticas y Física | General | 12,802 | sin match | doble grado | — |
| Doble Grado en Química e Ingeniería Química | General | 10,758 | sin match | doble grado | aprox. 1.00 (unizar) |
| Grado en Administración y Dirección de Empresas | 2º plazo | 5,474 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Bellas Artes | 2º plazo | 6,413 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Biología | General | 9,056 | sin match | simple | exacto-normalizado (6 univ.) |
| Grado en Bioquímica | General | 9,51 | sin match | simple | exacto-normalizado (3 univ.) |
| Grado en Biotecnología | General | 11,232 | sin match | simple | exacto-normalizado (8 univ.) |
| Grado en Ciencia e Ingeniería de Datos | General | 12,074 | sin match | simple | — |
| Grado en Ciencia y Tecnología de los Alimentos | 2º plazo | 7,38 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Ciencia y Tecnología Geográficas | 2º plazo + FP | 5 | sin match | simple | — |
| Grado en Ciencias Ambientales | 2º plazo + FP | 6,86 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Ciencias de la Actividad Física y del Deporte | General | 9,301 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Ciencias Políticas, Gobierno y Administración Pública | 2º plazo | 5,394 | sin match | simple | aprox. 0.80 (uv) |
| Grado en Comunicación Audiovisual | General | 6,77 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Criminología | General | 9,634 | sin match | simple | exacto-normalizado (4 univ.) |
| Grado en Derecho | General | 8,489 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Economía | 2º plazo | 9,012 | sin match | simple | exacto-normalizado (8 univ.) |
| Grado en Educación Infantil | General | 9,592 | sin match | simple | — |
| Grado en Educación Infantil ISEN | 2º plazo | 5,893 | sin match | centro adscrito (ISEN) | — |
| Grado en Educación Primaria | General | 9,77 | sin match | simple | — |
| Grado en Educación Primaria ISEN | 2º plazo | 5,052 | sin match | centro adscrito (ISEN) | — |
| Grado en Educación Social | 2º plazo | 5,486 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Enfermería (Cartagena) | General | 11,75 | sin match | variante de campus | exacto-normalizado (2 univ.) |
| Grado en Enfermería (Lorca) | General | 11,615 | sin match | variante de campus | exacto-normalizado (2 univ.) |
| Grado en Enfermería (Murcia) | General | 11,989 | sin match | variante de campus | exacto-normalizado (2 univ.) |
| Grado en Estudios de Comunicación y Medios | 2º plazo | 7,284 | sin match | simple | — |
| Grado en Estudios Franceses | 2º plazo | 5,572 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Estudios Ingleses | 2º plazo | 5,738 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Farmacia | General | 10,927 | sin match | simple | exacto-normalizado (3 univ.) |
| Grado en Filología Clásica | 2º plazo | 7,557 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Filosofía | 2º plazo | 5,386 | sin match | simple | exacto-normalizado (6 univ.) |
| Grado en Física | General | 11,569 | sin match | simple | exacto-normalizado (5 univ.) |
| Grado en Fisioterapia | General | 10,474 | sin match | simple | exacto-normalizado (8 univ.) |
| Grado en Gestión de Información y Contenidos Digitales | 2º plazo | 6 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Historia | 2º plazo | 5,25 | sin match | simple | exacto-normalizado (8 univ.) |
| Grado en Historia del Arte | 2º plazo | 6,413 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Ingeniería en Informática | General | 8,157 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Ingeniería Química | General | 6,77 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Lengua y Literatura Españolas | General | 5,93 | sin match | simple | — |
| Grado en Logopedia | General | 6,372 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Marketing | General | 8,436 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Matemáticas | General | 11,618 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Medicina | General | 12,965 | sin match | simple | exacto-normalizado (10 univ.) |
| Grado en Nutrición Humana y Dietética (Lorca) | 2º plazo | 7,324 | sin match | variante de campus | exacto-normalizado (2 univ.) |
| Grado en Odontología | General | 12,548 | sin match | simple | exacto-normalizado (5 univ.) |
| Grado en Óptica y Optometría | 2º plazo | 5,458 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Pedagogía | General | 5,618 | sin match | simple | exacto-normalizado (6 univ.) |
| Grado en Periodismo | 2º plazo | 6,268 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Psicología | General | 8,685 | sin match | simple | exacto-normalizado (9 univ.) |
| Grado en Publicidad y Relaciones Públicas | General | 7,07 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Química | General | 7,068 | sin match | simple | exacto-normalizado (7 univ.) |
| Grado en Relaciones Internacionales | 2º plazo | 5,026 | sin match | simple | exacto-normalizado (1 univ.) |
| Grado en Relaciones Laborales y Recursos Humanos | 2º plazo | 5,456 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Seguridad | 2º plazo + FP | 5 | sin match | simple | — |
| Grado en Sociología | 2º plazo + FP | 9,2 | sin match | simple | exacto-normalizado (3 univ.) |
| Grado en Terapia Ocupacional | 2º plazo | 5,901 | sin match | simple | exacto-normalizado (3 univ.) |
| Grado en Trabajo Social | 2º plazo + FP | 7,43 | sin match | simple | exacto-normalizado (2 univ.) |
| Grado en Traducción e Interpretación (Lengua B Francés) | 2º plazo | 6,643 | sin match | mención/lengua | exacto-normalizado (1 univ.) |
| Grado en Traducción e Interpretación (Lengua B Inglés) | General | 9,742 | sin match | mención/lengua | exacto-normalizado (1 univ.) |
| Grado en Turismo (Murcia) | 2º plazo | 5,756 | sin match | variante de campus | exacto-normalizado (2 univ.) |
| Grado en Veterinaria | General | 11,34 | sin match | simple | exacto-normalizado (2 univ.) |

**Previsión para cuando llegue el PDF de la UMU:** los 50 nombres simples y los 5 de campus se cruzarán por nombre normalizado + campus; los **9 dobles grados**, los **2 ISEN** y los **2 de lengua B** probablemente necesiten mapeo manual (los dobles suelen publicarse con nombre distinto o con ponderaciones propias).

### 2.3 Esquema de datos unificado

Un archivo generado, **`data/entras-carrera.json`**, pequeño (≈ 68 titulaciones, decenas de KB) y pensado para cargarse en cliente. No sustituye a los dos JSON de origen.

```jsonc
{
  "schemaVersion": 1,
  "generado": "2026-12-15",                    // fecha del build (no del dato)
  "origen": {
    "notasCorte":   { "archivo": "data/notas-corte-2026.json",        "curso": "2025-2026", "checkedAt": "2026-09-10" },
    "ponderaciones":{ "archivo": "data/ponderaciones-2026-2027.json",  "curso": "2026-2027", "checkedAt": "2026-08-31" },
    "mapeo":        { "archivo": "data/mapeo-titulaciones.json" }
  },
  "reglas": {                                   // la fórmula, con su fuente y su estado
    "acceso":    { "bachillerato": 0.6, "prueba": 0.4, "minimoPrueba": 4, "minimoAcceso": 5, "decimales": 3,
                   "fuente": "BOE-A-2024-11858 arts. 14-15", "estado": "verificado" },
    "admision":  { "materiasQueCuentan": 2, "minimoMateria": 5, "coeficientesPosibles": [0.1, 0.2], "topeTeorico": 14,
                   "fuente": "BOE art. 22 + Distrito de Murcia", "estado": "pendiente_de_verificar_UMU" }
  },
  "titulaciones": [
    {
      "id": "umu:grado-en-medicina",
      "slug": "grado-en-medicina-um",
      "nombre": "Grado en Medicina",
      "universidad": "umu", "campus": null, "centro": null,
      "notaCorte": {
        "valor": 12.965, "curso": "2025-2026", "cupo": "General",
        "plazo": "primero",                     // "primero" | "segundo" | "segundo-np-fp"
        "comparable": true,                     // false si segundo plazo o valor 5,000 sin corte real
        "sourceId": "um-notas-corte-2025-2026"
      },
      "ponderaciones": {
        "estado": "pendiente",                  // "verificada" | "pendiente" | "parcial"
        "curso": null,
        "coeficientes": [],                     // [{ "materia": "Biología", "coef": 0.2 }, …]
        "sourceId": null
      },
      "cruce": {
        "metodo": "sin-match",                  // "id" | "exacto" | "aproximado" | "manual" | "sin-match"
        "claveNormalizada": "medicina",
        "candidatos": []                        // sugerencias aproximadas, NUNCA usadas para calcular
      },
      "calculable": false                       // true solo si cruce ∈ {id, exacto, manual} y ponderaciones.estado = verificada
    }
  ],
  "resumen": { "titulaciones": 68, "conNotaComparable": 38, "conPonderaciones": 0, "calculables": 0 }
}
```

Reglas de diseño:

- **Un cruce aproximado nunca activa el cálculo.** Se guarda como sugerencia y exige una entrada en `data/mapeo-titulaciones.json` (`{"notasSlug": "...", "ponderacionesId": "..."}`) para pasar a `manual`.
- **Los cursos viajan con el dato** (`curso` en nota y en ponderaciones) y la interfaz los muestra, en lugar de fundirlos.
- **`calculable` es el único interruptor** que usará la interfaz; cada titulación sin ponderaciones muestra «pendiente de verificar», sin inventar coeficientes.
- La sección `reglas` replica la fórmula con su estado de verificación para que la UI no codifique constantes a mano.

### 2.4 Script que lo generaría (`scripts/build-entras-carrera.mjs`)

Mismo patrón que `scripts/build-nav-footer.mjs`: `ROOT` desde `import.meta.url`, `expectedFiles()` que devuelve `{filePath, content}`, `main()` con `--check` (compara y falla con el nombre del fichero) o escritura, y arranque protegido por `process.argv[1] === fileURLToPath(import.meta.url)` para que los tests puedan importar las funciones sin ejecutarlo.

```js
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'entras-carrera.json');

export function normalizarTitulacion(nombre) { /* sin tildes, minúsculas, quita "Grado en"/"Doble Grado en",
                                                  paréntesis (campus) y artículos/preposiciones */ }
export function buildEntras({ notas, ponderaciones, mapeo }) {
  // 1. Por cada entrada de notas: plazo y `comparable` a partir de `turno` y del valor 5,000.
  // 2. Filas de ponderaciones con universityIds ∋ universidad de la entrada.
  // 3. Cruce: mapeo manual > code > exacto normalizado + campus > aproximado (solo candidatos).
  // 4. Validar: slugs únicos, notas en rango, coeficientes ∈ {0.1, 0.2}, sourceIds existentes,
  //    ningún 'aproximado' marcado calculable, `generado` determinista (sin Date.now()).
  return { schemaVersion: 1, /* … */ };
}
export async function expectedFiles() {
  const [notas, ponderaciones, mapeo] = await Promise.all([
    readJson('data/notas-corte-2026.json'),
    readJson('data/ponderaciones-2026-2027.json'),
    readJson('data/mapeo-titulaciones.json', { entradas: [] }),
  ]);
  return [{ filePath: OUT, content: `${JSON.stringify(buildEntras({ notas, ponderaciones, mapeo }), null, 2)}\n` }];
}
// main(): idéntico a build-nav-footer.mjs → con --check compara cada fichero y lanza
// «… no coincide con el generador»; sin --check escribe. Mensaje final: «OK: N titulaciones …».
```

Detalles importantes para que `--check` sea estable: ordenar siempre por `slug`, sin fechas de reloj (la fecha de `generado` sale de los `checkedAt` de origen), y salida JSON con `JSON.stringify(…, null, 2)` + salto de línea final.

**Tests previstos** (`tests/entras-carrera.test.mjs`, mismo estilo que `tests/nav-footer.test.mjs`): el JSON coincide con el generador; hay exactamente una titulación por entrada de notas; ninguna `calculable` sin ponderaciones verificadas; ningún `aproximado` calculable; coeficientes solo 0,1/0,2; los `sourceId` existen; y, hoy, `resumen.calculables === 0` (que cambiará al cargar la tabla de la UMU).

### 2.5 Riesgos de interpretación para «¿Entras?»

- La nota de corte es **retrospectiva** y de un curso anterior: el resultado debe ser «por encima / cerca / por debajo de la nota de corte del curso X», nunca «entras».
- Solo es comparable con la **nota de admisión del cupo general**; un estudiante de FP u otro cupo compite en otro.
- Las notas de 2º plazo y las de 5,000 no son «nota de corte ordinaria» y deben etiquetarse.
- La nota de admisión depende de las **ponderaciones de la titulación** (que aún no tenemos para la UMU) y del curso al que se refieran.

---

## 3. Fórmula de `/calculadora`

### 3.1 Cómo calcula hoy

Código en `js/calculadora.js`: `calculate` (líneas 82-99), `validateStep` (línea 102), `calculateInverse` (línea 370).

**Vía EvAU/EBAU/PAU:**

1. `base` = nota media de Bachillerato (campo `notaBachillerato`, 0-10).
2. `obligatoria` = media aritmética simple de los cuatro campos `lengua`, `historia`, `idioma`, `troncal` (0-10).
3. `acceso = 0,6 × base + 0,4 × obligatoria`, acotado a 0-10.
4. `vol1 = nota1 × pond1` y `vol2 = nota2 × pond2`, con `pond` ∈ {0, 0,1, 0,2} elegido por la persona (por defecto 0,2 y 0,1).
5. `admisión = acceso + vol1 + vol2`, acotado a 0-14.
6. Todo se redondea a 3 decimales **solo al devolver el resultado**.

**Vías CFGS y Mayores de 25:** `acceso = base` (media del ciclo o nota de la prueba); luego se suman las dos materias ponderadas de la misma forma.

**Calculadora inversa** (`calculateInverse`, línea 370): despeja qué nota haría falta en la fase obligatoria o en una materia ponderada para llegar a un objetivo con las demás fijas.

**Validación:** los pasos 1 y 2 exigen valores entre 0 y 10; el paso 3 (materias ponderadas) **no se valida**. La interfaz dice, tras el último cambio, que no comprueba mínimos de aprobado.

### 3.2 Comparación con la normativa

Fuente estatal: **Real Decreto 534/2024** (BOE-A-2024-11858, texto consolidado con última actualización del 02-07-2026), leído directamente en el BOE. Fuente del Distrito: página de la prueba de acceso del portal de admisión de la Región de Murcia (`admision.upct.es`, alojada por la UPCT; **no es la web de la UMU**).

| Aspecto | Calculadora actual | RD 534/2024 (BOE) | Región de Murcia (Distrito) | Estado |
|---|---|---|---|---|
| Nota de la prueba | Media simple de 4 notas | Media aritmética de los ejercicios, **3 decimales**, `≥ 4` para ser tenida en cuenta (art. 14) | Fase general: 4 exámenes | ⚠️ falta el mínimo de 4 y el redondeo |
| Nota de acceso | `0,6·Bach + 0,4·prueba` | `0,6·media Bachillerato (sin Religión) + 0,4·prueba`, 3 decimales, `≥ 5` para cumplir el requisito (art. 15) | — | ✅ pesos correctos · ⚠️ falta el mínimo de 5, la exclusión de Religión y el redondeo previo |
| Nota de admisión | `acceso + n1·p1 + n2·p2` | `acceso + calificaciones ponderadas de las materias que cada universidad determine; se seleccionan las más favorables`, 3 decimales (art. 22.3). «Al menos dos materias» (22.2) | Se eligen **las dos que más puntúen** para la titulación, **con nota mínima de 5,0** | ⚠️ la persona elige las 2 materias a mano; no se aplica «las más favorables» ni el mínimo de 5 |
| Materias candidatas | Cualquiera que escriba la persona | «Entre todas las susceptibles de ser evaluadas» en la prueba o en las materias voluntarias (22.2) | **Materia troncal de modalidad de la fase general + materias de la fase voluntaria** (no cuentan Lengua, Historia ni Idioma); máx. 4 materias voluntarias por convocatoria, de las que solo cuentan las dos mejores | ❓ verificar en la UMU (ver 3.3) |
| Coeficientes | 0 / 0,1 / 0,2 | **No fija 0,1 ni 0,2**: las universidades públicas publican los parámetros cada curso (22.4) | La UPCT publica sus parámetros 2026/27 y 2027/28 (los de la UMU, aparte) | ❓ de dónde salen 0,1/0,2 y qué valor tienen las materias no listadas |
| Tope | 14 | **No aparece** en el RD (el máximo depende de los parámetros) | — | ❓ 14 es consecuencia de 2 × 0,2 sobre 10; verificar que la UMU no use otra regla |
| Redondeo | Una vez, al final | **Tres decimales en cada etapa** (14.2, 15.1, 22.3), a la milésima más próxima y, en empate, a la superior | — | ⚠️ puede cambiar la milésima final (relevante al comparar con notas de corte de 3 decimales) |
| Validez de notas de admisión | No modelada | Curso siguiente + dos cursos posteriores (22.5) | — | ➖ solo importa a quien repite |
| CFGS | `acceso = nota media del ciclo` | La calificación de acceso es la nota media del ciclo (art. 23.2, modificado por el RD 535/2026, en vigor desde el 22-07-2026) | — | ✅ coincide con el texto vigente consolidado; releer el RD 535/2026 antes de tocar esta vía |
| Mayores de 25 | Usa la nota de la prueba como base | Media de fase general y específica; mínimo 5 y no promediar con menos de 4 en cada fase (art. 30) | — | ➖ la calculadora recibe la nota final ya calculada |

**Lo que confirma el BOE de tu planteamiento:** `acceso = 0,6·Bachillerato + 0,4·prueba` ✔; mínimo **4** en la prueba ✔; mínimo **5** en el resultado ponderado ✔; `admisión = acceso + materias ponderadas` ✔ con selección «de las más favorables» ✔.

**Lo que el BOE no confirma y hay que atribuir a otra fuente:** que sean **exactamente dos** materias, que los coeficientes sean **0,1 o 0,2**, que el tope sea **14** y que cada materia deba estar **aprobada (≥ 5)**. El RD solo exige «al menos dos materias» y deja los parámetros a cada universidad. El mínimo de 5 por materia sí aparece en la página del Distrito de Murcia.

**Precisión sobre el término «fase de acceso»:** el BOE habla de «prueba de acceso» con cuatro ejercicios; el Distrito de Murcia la llama «Fase General (obligatoria o de Acceso)». Conviene que la interfaz use una sola denominación, la de la UMU.

### 3.3 Dudas a verificar en la web oficial de la UMU

La web de la UMU no se pudo leer desde este entorno; lo que sigue se contrasta con el Distrito (UPCT) y hay que confirmarlo en `um.es`.

1. **Materias candidatas a M1/M2.** El Distrito indica «troncal obligatoria de modalidad + materias de fase voluntaria». El RD permitiría cualquier materia evaluable. ¿Puede la nota de Historia de España, Lengua o Idioma entrar como materia ponderada en la UMU?
2. **Misma convocatoria.** El Distrito dice que, si se hacen ambas fases en la misma convocatoria, la materia de modalidad de la fase general «no se podrá incluir en la fase voluntaria, pero la nota obtenida se valorará». Confirmarlo para la UMU.
3. **Coeficientes y tope.** ¿Son 0,1 y 0,2 en la tabla de la UMU? ¿Qué coeficiente tiene una materia que no figura en la fila de una titulación (0, 0,1 u otro)? El JSON actual solo contiene coeficientes 0,1 y 0,2 en las materias listadas. ¿Existe un tope de 14?
4. **Curso de la tabla aplicable a la PAU de junio de 2027.** El portal fecha la ordinaria de 2027 el 1-3 de junio y la UPCT ya tiene sus parámetros «2027/2028» (acuerdo del 30-04-2026). ¿Publica la UMU su tabla 2027-28 con la misma lógica y fecha? De ello depende el año en título, H1 y texto de Miebau.
5. **Redondeo.** Confirmar que las notas de admisión y de corte de la UMU usan tres decimales con la regla del BOE.
6. **Cupo y plazos.** Las notas de corte de la UMU que tenemos son del cupo general, y 30 de 68 vienen marcadas como «2º plazo». ¿Existe para esos 30 grados la nota ordinaria del primer plazo? ¿Cómo se comparan estudiantes de FP, mayores de 25 u otros cupos?
7. **Qué significa «5,000».** Dos grados (Ciencia y Tecnología Geográficas y Seguridad) tienen nota de corte 5,000. Confirmar si significa «sin corte efectivo» (plazas sobrantes).
8. **Bachillerato sin Religión.** El BOE excluye Religión de la media; la calculadora pide «la media de los dos años de Bachillerato» sin decirlo.
9. **Segunda lengua extranjera y límite de 3 materias.** El RD permite hasta tres materias de 2.º más una segunda lengua en la misma convocatoria (22.1); el Distrito indica un máximo de cuatro materias voluntarias por convocatoria. Confirmar para el modelo de datos del alumno.
10. **Dobles grados y centros adscritos (ISEN).** ¿Se publican con ponderaciones propias o heredan las del grado simple?

### 3.4 Qué implicaría para la calculadora «¿Entras?» (sin tocar código todavía)

- Pasar de «2 materias escritas a mano» a **una lista de notas por materia**, aplicar el mínimo de 5 y elegir automáticamente las dos mejores *ponderadas* para la titulación elegida.
- Aplicar mínimos de 4 (prueba) y 5 (acceso) y mostrar «no cumples el requisito de acceso» en lugar de un número.
- Redondear a 3 decimales en cada etapa y comprobar con casos de prueba contra el texto del BOE.
- Mantener la calculadora actual intacta hasta que existan las ponderaciones de la UMU; el nuevo modo reutilizaría las reglas de `data/entras-carrera.json`.

---

## 4. Lo que necesito de ti para continuar

1. **Confirmación del esquema y del script** (sección 2.3 y 2.4), o los cambios que quieras.
2. **PDF de ponderaciones de la UMU para 2027-28** (y, si existe, el de 2026-27). Con él se carga la UMU en el dataset y se calcula el cruce real. Si me pasas también la **URL exacta del PDF de notas de corte**, corrijo la fuente (hoy `https://www.um.es`).
3. **Decisión sobre el año** (PAU de junio de 2027 = 2027-28) para ponderaciones y calculadora, una vez confirmado con la UMU.
4. **Prioridad de enriquecimiento de Madrid** (sección 1.3) y un **export nuevo de Search Console** para ver el estado real de indexación un mes después.
5. **Regla `www → apex`** en Cloudflare, si quieres que la prepare (se hace en el panel, no en el repo).

Hasta que confirmes, no modifico código, datos ni sitemap.

## Fuentes consultadas

- BOE: Real Decreto 534/2024, de 11 de junio (BOE-A-2024-11858), consolidado; arts. 5, 12, 14, 15, 22, 23, 30 y disposiciones transitoria y final cuarta. Modificaciones citadas: RD 482/2025 (BOE-A-2025-12311) y RD 535/2026 (BOE-A-2026-14333).
- Portal de admisión de la Región de Murcia (`admision.upct.es`): página «Pruebas de Acceso a la Universidad» y anuncios de la UPCT de «Parámetros de ponderación» para 2026/27 y 2027/28 (`tablon.upct.es`). No se leyó el contenido de los PDF de ponderaciones.
- Producción: `miebau.es` (sitemap, 113 URLs, `robots.txt`, variantes de redirección).
- Repo (rama `claude/miebau-seo-diagnostico-rjcyk2`): `js/calculadora.js`, `data/*.json`, `scripts/build-nav-footer.mjs`, `tests/nav-footer.test.mjs`, `examenes/comunidad-de-madrid/*`.
- Search Console: exports del 15-11-2026 (sin datos nuevos desde entonces).

---

## 6. Actualización del 2026-12-15 (decisiones del usuario y trabajo realizado)

> Esta sección **sustituye** a la que redacté antes en la rama `claude/miebau-motor-pau-2027`: aquella rama no se había subido y se perdió con el cambio de contenedor. Todo lo de abajo se ha rehecho y **vuelto a verificar** (no se dio nada por bueno por constar en la conversación). Un dato de aquella versión estaba mal y se corrige aquí (ver 6.2).

### 6.1 Git

- El **PR #35** ya está mergeado en `main` (`94ab1f3`).
- Rama de trabajo: **`claude/miebau-motor-pau-2027`**, creada desde `main` y subida tras cada commit. Nueva regla en `CLAUDE.md`: push tras cada commit a la rama `claude/...`; **nunca** push a `main` ni merges. Esa sección sustituyó a la antigua regla de mergear PRs de forma autónoma.
- Verificación en cada paso: `node --test tests/*.test.mjs` (158/158 con el árbol limpio) y los `--check` de los 6 generadores de Node más el del extractor.

### 6.2 Anexo oficial de la UMU, ya extraído

Archivo: `data/ponderaciones-umu-2027-2028.json` (estado **verificada**, por decisión del usuario), generado por `scripts/extraer-ponderaciones-umu-2027.py --check`.

- **Fuente dentro del JSON:** URL del PDF, SHA-256 (`36bc2ac1…f045`), Consejo de Gobierno de **25-09-2026**, certificado firmado el **29-09-2026** (VºBº del Rector, 30-09-2026), notas al pie literales y la salvedad de que el acta figuraba como pendiente de aprobación.
- **62 titulaciones × 26 materias.** Celdas con valor: **199 de 0,1 + 617 de 0,2 + 1 dudosa = 817**.
  - **Corrección de un dato mío:** en la versión perdida del informe decía «679 celdas». Estaba mal: salió de una región de análisis que dejaba fuera las 10 primeras filas. El extractor aborta si el recuento no es 199/617/1, y lo he contrastado con un método independiente (`pdftotext`: 199 / 617 / un «20» aislado).
- **Cabeceras corregidas** (con `nombre_original` conservado): «ARTES ESCÉNICAS» → Artes Escénicas II; «EMPRESA Y DISEÑO DE MODELO DE NEGOCIO» → Empresa y Diseño de Modelos de Negocio; «MATEMÁTICAS APLICSADA A LAS CIENCIAS SOCIALES II» → Matemáticas Aplicadas a las Ciencias Sociales II; «MATEMÁTCAS II» → Matemáticas II; «DIBUJO ARTÍSTICO II II» → Dibujo Artístico II. En «Dibujo Técnico Aplicado a las Artes Plásticas y al Diseño II» la copia superior está truncada y se conserva aparte; «2º IDIOMA» se mantiene como «2º idioma».
- **Celda «20» sin corregir:** Gestión de Información y Contenidos Digitales × Dibujo Técnico II. Queda marcada `dudosa` (color de celda 0,2), fuera de los coeficientes, y esa titulación es **no calculable** hasta que la confirmes.
- **Fila de Enfermería:** facultad y titulación aparecían solapadas en el PDF; se separaron y queda anotado.

### 6.3 Nota del asterisco (*) y las 3 titulaciones ISEN

Pediste citar la nota del asterisco de la fila «Educación / ISEN». Texto **literal** del PDF (página 2, pie del anexo):

> **(\*) Centro adscrito, en Cartagena, consultar tasas**
> (\*\*) Centro adscrito, en Murcia, consultar tasas

**Conclusión:** la nota solo identifica ISEN como centro adscrito en Cartagena y remite a las tasas; **no dice que ISEN use esas ponderaciones**. Según tu criterio, las 3 titulaciones ISEN quedan **no calculables** (`data/mapeo-umu-manual.json`, sección `noCalculables`, con la cita):

| Notas de corte | Fila del anexo (compartida UMU / ISEN) |
|---|---|
| Grado en Educación Infantil ISEN | Educación Infantil |
| Grado en Educación Primaria ISEN | Educación Primaria |
| Doble Grado en Educación Infantil y Educación Primaria ISEN | DTIE Educación Infantil + Educación Primaria |

Por eso el resultado es **64 de 68 calculables, no 67**. Si la UMU confirma que ISEN aplica la misma tabla, bastará mover esas 3 entradas de `noCalculables` a `entradas` y regenerar.

### 6.4 Cruce con las 68 notas de corte y mapeo

| Resultado | Titulaciones |
|---|---:|
| Cruce exacto | 62 |
| Cruce manual (aprobado por ti) | 3 |
| Aproximado, sin confirmar (ISEN) | 3 |
| **Calculables** | **64** |

Mapeo manual aprobado: Criminología y Seguridad ↔ «DTIE Seguridad + Criminología» (orden inverso); Ciencias Políticas ↔ «Ciencia Política, Gobierno y Administración Pública» (singular/plural); Ciencia e Ingeniería de Datos ↔ «Ciencias e Ingeniería de Datos (UMU+UPCT)» (plural y sufijo). Las 4 que quedan sin cálculo: las 3 de ISEN y Gestión de Información (celda dudosa). Notas de corte comparables (primer plazo, con corte efectivo): 38 de 68; las 30 de «2º plazo» se pueden calcular pero no comparar con la nota ordinaria.

<details><summary>Tabla completa de las 68 titulaciones</summary>

| Titulación | Cupo | Nota de corte | Fila del anexo | Cruce | Calculable |
|---|---|---:|---|---|---|
| Doble Grado en Administración y Dirección de Empresas y Derecho | General | 10,594 | DTIE ADE+Derecho | exacto | sí |
| Doble Grado en Ciencias de la Actividad Física y del Deporte y Nutrición Humana y Dietética | General | 9,96 | DTIE CC. Act. Física y del Deporte + Nutr. Hum. y Dietética | exacto | sí |
| Doble Grado en Criminología y Seguridad | General | 7,985 | DTIE Seguridad + Criminología | manual (aprobado) | sí |
| Doble Grado en Educación Infantil y Educación Primaria ISEN | 2º plazo | 7,89 | DTIE Educación Infantil + Educación Primaria | aproximado (no confirmado) | NO: CRUCE_APROXIMADO_SIN_CONFIRMAR, EXCLUIDA_POR_DECISION_EN_EL_MAPEO |
| Doble Grado en Educación Infantil y Educación Primaria | General | 10,35 | DTIE Educación Infantil + Educación Primaria | exacto | sí |
| Doble Grado en Educación Primaria y Ciencias de la Actividad Física y del Deporte | General | 10,2 | DTIE Educ. Primaria + CC. Actividad Física y del Deporte | exacto | sí |
| Doble Grado en Matemáticas e Ingeniería Informática | General | 9,924 | DTIE Matemáticas + Ingeniería Informática | exacto | sí |
| Doble Grado en Matemáticas y Física | General | 12,802 | DTIE Matemáticas + Física | exacto | sí |
| Doble Grado en Química e Ingeniería Química | General | 10,758 | DTIE Química + Ingeniería Química | exacto | sí |
| Grado en Administración y Dirección de Empresas | 2º plazo | 5,474 | Administración y Dirección de Empresas | exacto | sí |
| Grado en Bellas Artes | 2º plazo | 6,413 | Bellas Artes | exacto | sí |
| Grado en Biología | General | 9,056 | Biología | exacto | sí |
| Grado en Bioquímica | General | 9,51 | Bioquímica | exacto | sí |
| Grado en Biotecnología | General | 11,232 | Biotecnología | exacto | sí |
| Grado en Ciencia e Ingeniería de Datos | General | 12,074 | Ciencias e Ingeniería de Datos (UMU+UPCT) | manual (aprobado) | sí |
| Grado en Ciencia y Tecnología de los Alimentos | 2º plazo | 7,38 | Ciencia y Tecnología de los Alimentos | exacto | sí |
| Grado en Ciencia y Tecnología Geográficas | 2º plazo + FP | 5 | Ciencia y Tecnología Geográficas | exacto | sí |
| Grado en Ciencias Ambientales | 2º plazo + FP | 6,86 | Ciencias Ambientales | exacto | sí |
| Grado en Ciencias de la Actividad Física y del Deporte | General | 9,301 | CC. de la Actividad Física y del Deporte | exacto | sí |
| Grado en Ciencias Políticas, Gobierno y Administración Pública | 2º plazo | 5,394 | Ciencia Política, Gobierno y Administración Pública | manual (aprobado) | sí |
| Grado en Comunicación Audiovisual | General | 6,77 | Comunicación Audiovisual | exacto | sí |
| Grado en Criminología | General | 9,634 | Criminología | exacto | sí |
| Grado en Derecho | General | 8,489 | Derecho | exacto | sí |
| Grado en Economía | 2º plazo | 9,012 | Economía | exacto | sí |
| Grado en Educación Infantil ISEN | 2º plazo | 5,893 | Educación Infantil | aproximado (no confirmado) | NO: CRUCE_APROXIMADO_SIN_CONFIRMAR, EXCLUIDA_POR_DECISION_EN_EL_MAPEO |
| Grado en Educación Infantil | General | 9,592 | Educación Infantil | exacto | sí |
| Grado en Educación Primaria ISEN | 2º plazo | 5,052 | Educación Primaria | aproximado (no confirmado) | NO: CRUCE_APROXIMADO_SIN_CONFIRMAR, EXCLUIDA_POR_DECISION_EN_EL_MAPEO |
| Grado en Educación Primaria | General | 9,77 | Educación Primaria | exacto | sí |
| Grado en Educación Social | 2º plazo | 5,486 | Educación Social | exacto | sí |
| Grado en Enfermería (Cartagena) | General | 11,75 | Enfermería | exacto (fila compartida) | sí |
| Grado en Enfermería (Lorca) | General | 11,615 | Enfermería | exacto (fila compartida) | sí |
| Grado en Enfermería (Murcia) | General | 11,989 | Enfermería | exacto (fila compartida) | sí |
| Grado en Estudios de Comunicación y Medios | 2º plazo | 7,284 | Estudios de Comunicación y Medios | exacto | sí |
| Grado en Estudios Franceses | 2º plazo | 5,572 | Estudios Franceses | exacto | sí |
| Grado en Estudios Ingleses | 2º plazo | 5,738 | Estudios Ingleses | exacto | sí |
| Grado en Farmacia | General | 10,927 | Farmacia | exacto | sí |
| Grado en Filología Clásica | 2º plazo | 7,557 | Filología Clásica | exacto | sí |
| Grado en Filosofía | 2º plazo | 5,386 | Filosofía | exacto | sí |
| Grado en Física | General | 11,569 | Física | exacto | sí |
| Grado en Fisioterapia | General | 10,474 | Fisioterapia | exacto | sí |
| Grado en Gestión de Información y Contenidos Digitales | 2º plazo | 6 | Gestión de Información y Contenidos Digitales | exacto | NO: CELDA_DUDOSA_EN_LA_FILA |
| Grado en Historia del Arte | 2º plazo | 6,413 | Hª del Arte | exacto | sí |
| Grado en Historia | 2º plazo | 5,25 | Historia | exacto | sí |
| Grado en Ingeniería en Informática | General | 8,157 | Ingeniería Informática | exacto | sí |
| Grado en Ingeniería Química | General | 6,77 | Ingeniería Química | exacto | sí |
| Grado en Lengua y Literatura Españolas | General | 5,93 | Lengua y Literatura Españolas | exacto | sí |
| Grado en Logopedia | General | 6,372 | Logopedia | exacto | sí |
| Grado en Marketing | General | 8,436 | Marketing | exacto | sí |
| Grado en Matemáticas | General | 11,618 | Matemáticas | exacto | sí |
| Grado en Medicina | General | 12,965 | Medicina | exacto | sí |
| Grado en Nutrición Humana y Dietética (Lorca) | 2º plazo | 7,324 | Nutrición Humana y Dietética | exacto | sí |
| Grado en Odontología | General | 12,548 | Odontología | exacto | sí |
| Grado en Óptica y Optometría | 2º plazo | 5,458 | Óptica y Optometría | exacto | sí |
| Grado en Pedagogía | General | 5,618 | Pedagogía | exacto | sí |
| Grado en Periodismo | 2º plazo | 6,268 | Periodismo | exacto | sí |
| Grado en Psicología | General | 8,685 | Psicología | exacto | sí |
| Grado en Publicidad y Relaciones Públicas | General | 7,07 | Publicidad y Relaciones Públicas | exacto | sí |
| Grado en Química | General | 7,068 | Química | exacto | sí |
| Grado en Relaciones Internacionales | 2º plazo | 5,026 | Relaciones Internacionales | exacto | sí |
| Grado en Relaciones Laborales y Recursos Humanos | 2º plazo | 5,456 | Relaciones Laborales y RRHH | exacto | sí |
| Grado en Seguridad | 2º plazo + FP | 5 | Seguridad | exacto | sí |
| Grado en Sociología | 2º plazo + FP | 9,2 | Sociología | exacto | sí |
| Grado en Terapia Ocupacional | 2º plazo | 5,901 | Terapia ocupacional | exacto | sí |
| Grado en Trabajo Social | 2º plazo + FP | 7,43 | Trabajo Social | exacto | sí |
| Grado en Traducción e Interpretación (Lengua B Francés) | 2º plazo | 6,643 | Traducción e Interpretación (Francés / Inglés) | exacto (fila compartida) | sí |
| Grado en Traducción e Interpretación (Lengua B Inglés) | General | 9,742 | Traducción e Interpretación (Francés / Inglés) | exacto (fila compartida) | sí |
| Grado en Turismo (Murcia) | 2º plazo | 5,756 | Turismo | exacto | sí |
| Grado en Veterinaria | General | 11,34 | Veterinaria | exacto | sí |

</details>

### 6.5 Las dudas de la UMU (sección 3.3), con el Reglamento R-753/2025

| # | Duda | Estado |
|---|---|---|
| 1 | Materias candidatas | **Resuelta.** Solo ponderan las materias de la tabla (art. 8 + acuerdo del Consejo de Gobierno). Lengua, Historia y la primera lengua extranjera no figuran: el motor las descarta además de forma explícita (`NO_PONDERA_POR_REGLAMENTO`, con cita de los arts. 7.3.1 y 8) |
| 2 | Misma convocatoria | Sin efecto en el motor (recibe notas por materia) |
| 3 | Coeficientes y tope | El anexo solo trae 0,1 y 0,2 (salvo la celda «20»). El tope de 14 sigue sin figurar en ninguna norma: es 10 + 2·(10·0,2). Celda en blanco = no pondera (interpretación coherente con «materias susceptibles de ponderar») |
| 4 | Curso aplicable | Decidido: «PAU 2027 · admisión 2027-28». Pendiente la aprobación del acta |
| 5 | Redondeo | 3 decimales en los 3 pasos que nombra el BOE (arts. 14.2, 15.1, 22.3) |
| 6 | Cupos y plazos | Reglamento UMU art. 3 (cupo general + 4 reservas) y art. 6 (2 plazos; el 2.º solo cupo general). Falta la nota ordinaria de 1.er plazo de los 30 grados de «2º plazo» |
| 7 | Nota 5,000 | Sin resolver (2 grados); el generador los marca como no comparables |
| 8 | Religión | Aviso como constante en la librería; **no** en `/calculadora` (no se toca la interfaz) |
| 9 | 2.ª lengua / máximo de materias | «2º idioma» sí es columna de la tabla; el motor suma como máximo 2 materias |
| 10 | Dobles grados e ISEN | Dobles: filas propias («DTIE»). ISEN: no calculable (6.3) |
| 11 | Vigencia de las notas | **Implementada** (art. 7.3.1): cuentan las PAU del año de la solicitud y las dos anteriores (`PAU_FUERA_DE_VIGENCIA`) |

### 6.6 Search Console: estado y lista de URLs

**Los 3 exports de diciembre no han llegado a esta sesión**: no están entre las subidas ni en `local-data/` (que era una carpeta ignorada del contenedor anterior y se perdió; la he vuelto a crear vacía). Solo dispongo de los exports del 15-11 (guardados en `local-data/gsc-2026-11-15/`, sin commitear). Por eso **esta sección no se puede rehacer con la lista real** de «Descubierta»; lo que sigue es una estimación y se sustituirá cuando lleguen.

- **Cifras que me diste (hasta el 12-12-2026):** 56 indexadas · 65 sin indexar · 55 «Descubierta: actualmente sin indexar». No las he podido verificar.
- **Estimación de las 55:** de las 110 URLs del sitemap actual, **52** estaban en «Descubierta» el 15-nov: 29 fichas de Madrid, 14 fichas de ponderaciones públicas con datos, 6 páginas institucionales y 3 de Murcia. Es una cifra cercana a 55, no la lista real.
- **Lo que ya está enlazado** (calculado ahora sobre los HTML): `/calculadora` y `/notas-de-corte` ya enlazan a `/ponderaciones` (150 enlaces de cuerpo entrantes); la portada enlaza a 6 fichas de Madrid (Historia del Arte, Matemáticas II, Historia de España, Química, Lengua e Inglés) y a 8 de Murcia.
- **Los enlaces entrantes no han bastado:** las fichas de Madrid tienen 33-35 enlaces de cuerpo entrantes y aun así estaban sin rastrear en noviembre. Ayudan más los enlaces contextuales desde páginas que Google visita a menudo y la solicitud de indexación manual.

**Qué enlazar primero** (por los huecos reales de enlazado y el contenido propio, no por volumen):

| Prioridad | URLs (enlaces de cuerpo entrantes hoy) | Desde dónde |
|---|---|---|
| 1 | Madrid, troncales aún no enlazadas desde la portada: `matematicas-aplicadas-a-las-ciencias-sociales-ii` (34), `fisica` (34), `economia-de-la-empresa` (34), `filosofia` (34), `geografia` (34) | Bloque «Empieza por aquí» de la portada e índice `/examenes/comunidad-de-madrid` |
| 2 | Murcia: `matematicas-aplicadas-a-las-ciencias-sociales-ii` (32), `griego-ii` (32) y `quimica` (33; ya está en la portada) | Índice `/examenes/region-de-murcia` y párrafo «Asignaturas relacionadas» de las fichas reforzadas |
| 3 | Fichas públicas de ponderaciones con datos más débiles: `uib` (**1**) y `unizar` (**2**); el resto tiene 9-12 | Bloque «universidades con datos verificados» al inicio del directorio de `/ponderaciones` |
| 4 | `/sobre-nosotros` (**0**), `/guias` (1), `/precios` (1), `/contacto` (2) | Sin prioridad SEO; `/politica-privacidad` (67) ya está bien enlazada y conviene que se rastree por AdSense |

Para la solicitud de indexación manual (cuota limitada) sugiero empezar por las **5 de prioridad 1**, las **3 de prioridad 2** y `/ponderaciones`.

### 6.7 «2026-2027»: dónde aparece (sin tocar)

**818 apariciones en 172 archivos**; detalle por línea en `docs/inventario-2026-2027.csv` (archivo, línea, categoría, decisión propuesta). Resumen: 296 en fichas de ponderaciones **sin datos** (cambiar), 176 en fichas **con datos** 2026-27 (matizar: es el periodo real), 121 en fichas e introducciones de examen (cambiar vía generador/datos), 64 de dato fuente (mantener), 35 de código, 14 de tests, 12 de páginas de nivel superior y 100 de documentación (no tocar). No se ha cambiado ninguna etiqueta ni la interfaz de `/calculadora`.

### 6.8 Lo implementado

| Pieza | Dónde | Verificación |
|---|---|---|
| Motor de cálculo | `js/lib/nota-pau.mjs` | 35 tests; reglas del Reglamento UMU citadas en el código (arts. 7.3.1 y 8) |
| Comparación con la nota de corte | `clasificarFrenteANotaCorte` | por encima / cerca (< 0,5) / por debajo / no comparable; nunca dice «entras» |
| Extractor del anexo | `scripts/extraer-ponderaciones-umu-2027.py` | `--check`; 9 tests de integridad (62 × 26; 0,1/0,2/vacío salvo la celda dudosa) |
| Cruce y esquema | `scripts/build-entras-carrera.mjs` → `data/entras-carrera.json` | `--check`; 20 tests; **64 de 68 calculables** |
| Ejemplos | `node scripts/ejemplo-nota-pau.mjs` (hipotético) y `node scripts/ejemplo-entras-carrera.mjs` (titulaciones y notas de corte reales) | los 3 ejemplos reales se comprueban en un test |

### 6.9 Qué necesito de ti

1. Confirmar la celda **«20»** (¿es «0,2»?) para desbloquear Gestión de Información.
2. Confirmar con la UMU si **ISEN** usa la tabla de la fila compartida (pasaría de 64 a 67 calculables).
3. Volver a subir los **exports de Search Console de diciembre** para rehacer 6.6 con la lista real.
4. Cuándo hacer el **commit de etiquetas «2026-2027»** y cuándo **conectar la interfaz** de `/calculadora`.

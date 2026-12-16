# MIEBAU.es — Contexto del proyecto

## Qué es
Web de preparación de exámenes EvAU/PAU (España). Objetivo principal: escalar el
posicionamiento SEO en Google para captar tráfico de estudiantes buscando exámenes
de años anteriores por asignatura y comunidad autónoma, y convertir ese tráfico en
ventas de packs de pago (~3,99-4,99 €) y, en el futuro, membresías.

## Stack técnico
- HTML estático + generadores Node + rewrites de Netlify (NO usa Next.js ni Astro
  todavía; migración a Astro para la capa de exámenes SEO está en curso/valorada).
- Repo: https://github.com/Carpiox/miebau
- Sitio en producción: https://miebau.es
- Deploy: Netlify (`netlify.toml`)

## Estado actual del SEO de exámenes (la prioridad #1 del proyecto)
- Antes: `/examenes` era un filtro client-side (dropdowns), sin URLs indexables → 0 páginas
  reales para long-tail SEO.
- Ahora: se están generando rutas estáticas reales `/examenes/[comunidad]/[asignatura]`
  a partir de un JSON de datos (`data/examenes-seo.json`), con contenido único por
  combinación (nunca plantilla repetida) y el widget de examenesdepau.com embebido.
- Fase 1 en marcha: 15 asignaturas troncales × 5 comunidades (Murcia, Madrid, Andalucía,
  Comunidad Valenciana, Cataluña) = 75 combinaciones. Solo Cataluña y Comunidad Valenciana
  tienen ponderaciones 2026-2027 verificadas; el resto está `pending`/`blocked` — NO
  inventar datos de estructura de examen, ponderaciones o convocatorias que no estén
  verificados. Marcar como `pendiente_de_verificar` en vez de rellenar con datos inventados.
- Sitemap en Search Console: estado "Correcto", 95 páginas descubiertas.
- Problema detectado y en resolución: páginas nuevas se indexan solo por sitemap o
  solicitud manual, no por enlazado interno ("página de referencia: no detectada" en
  Inspección de URLs). Hay que asegurar que cada página de examen tenga varios enlaces
  internos entrantes reales (misma comunidad, misma asignatura en otras comunidades,
  ponderaciones relacionadas), no solo estar en el sitemap.

## Reglas de contenido SEO (no negociables)
1. Nunca reutilizar el mismo párrafo/intro entre páginas distintas — cada combinación
   asignatura+comunidad necesita texto genuinamente distinto o Google las trata como
   contenido duplicado/fino y no las indexa.
2. Nunca inventar datos objetivos (estructura de examen, ponderaciones, nº de
   convocatorias) que no estén verificados en el proyecto. Si no hay dato verificado,
   usar `pendiente_de_verificar`, nunca un valor plausible inventado.
3. El widget de examenesdepau.com va DENTRO de una página con contenido propio
   sustancial alrededor — nunca como el único contenido de la página (Google no
   indexa bien el contenido de un iframe de terceros como si fuera tuyo).
4. Ningún intersticial/anuncio debe mostrarse al cargar la página desde un resultado
   de búsqueda; solo tras una acción del usuario (ej. clic en "Ver examen").

## Producto de pago: packs por asignatura+comunidad (4,95-4,99€, lanzamiento 3,99€)
Ver especificación completa en el documento de producto ya generado (150 preguntas,
no 200; 4 simulacros; análisis histórico ponderado por recencia; evitar la palabra
"predicción", usar "relevancia histórica"/"contenido prioritario").

## Idioma y calidad (reglas del usuario, 2026-12-15)
- Responde siempre en español al usuario. Los nombres de código pueden ir en inglés.
- Nunca hagas commit con algún test en rojo. Si un test falla, mira cuál es y por qué antes de seguir
  (no encadenes `&& git commit` tras un resumen de tests sin comprobar que `fail` es 0).

## Al trabajar en este repo, Claude Code debería:
- Antes de tocar rutas de examen o SEO, comprobar el estado de verificación de los
  datos de esa comunidad/asignatura (ver campos `pending`/`blocked`/`verificado`).
- Priorizar arreglar problemas de indexación/enlazado interno sobre añadir volumen
  nuevo de páginas.
- Cualquier cambio en `sitemap.xml` debe ir acompañado de páginas que realmente
  tengan contenido suficiente — no añadir rutas "vacías" al sitemap.
- Preguntar antes de asumir datos de ponderaciones/estructura de examen no verificados.
- **Ciclo EvAU y el año en el copy**: cada vez que empiece un curso nuevo (septiembre),
  revisar si portada (`index.html`) y `/examenes` siguen anunciando el año EvAU
  correcto (hoy: "2027" a secas, decisión del usuario — ver historial de sesiones).
  No es automático, hay que cambiarlo a mano cada año. No tocar por esto:
  `/ponderaciones` (usa rango "20XX-20XX", se mantiene correcto todo el ciclo), las
  fechas de "Verificado el ..." (registro histórico), el `<option>` de años del
  filtro de exámenes pasados en `/examenes` (solo gana opción cuando exista un
  examen real de ese año), ni el copyright del footer (año natural, no ciclo EvAU).

## Flujo de trabajo con git/PRs (preferencia explícita del usuario, actualizada 2026-12-15)
Esta sección sustituye a la anterior ("mergear el PR a `main` sin esperar aprobación"),
que ya no vale.
1. Trabajar siempre en una rama de trabajo `claude/...` (la asigna el entorno o la crea
   Claude a partir de `main`); no se commitea directo en `main`.
2. Verificar antes de commitear: `node --test tests/*.test.mjs` y los `--check` de los
   generadores (`scripts/build-*.mjs --check`) deben estar en verde. No dar nada por bueno
   porque "ya se vio en la conversación": se vuelve a ejecutar.
3. **Después de CADA commit, hacer `git push` a la rama de trabajo `claude/...`**
   (`git push -u origin <rama>` la primera vez).
4. **NUNCA hacer push a `main` ni mergear PRs: eso lo hace siempre el usuario.** Se puede
   abrir un PR contra `main` si el usuario lo pide, pero no se mergea.
5. Si algo es arriesgado, ambiguo, toca datos de examen/ponderaciones no verificados o
   tiene impacto grande (borrar contenido, cambiar estructura de precios…), preguntar antes.
6. Un commit sin subir se pierde si el contenedor de la sesión se reinicia (ya ocurrió el
   2026-12-15): por eso el push tras cada commit no es opcional.
7. Al terminar cada encargo, abre siempre un PR contra main y da el enlace. Nunca mergees.

## Historial de sesiones
(Cada sesión de Claude Code debe añadir aquí un resumen breve de qué se hizo,
para que la siguiente sesión no tenga que releer todo el proyecto.)

- 2026-09-10: Sesión inicial. Se crea este archivo `CLAUDE.md` a partir del contexto
  de proyecto que el usuario traía de una sesión anterior (también trabajado con
  Codex). Sin cambios de código todavía. (PR #1, mergeado)
- 2026-09-10: Se reescribe `README.md` con la visión del proyecto (SEO de exámenes →
  packs de pago → apuntes gratuitos compartidos → membresías) y la parte técnica real
  (stack sin build, `_redirects`, pipeline `data/` + `scripts/*.mjs`, cómo correr
  tests). Se corrige en `CLAUDE.md` el nombre del JSON de exámenes
  (`data/examenes-seo.json`, no `examenes-seo-fase1.json`). (PR #1, mergeado)
- 2026-09-10: Se investiga un fallo intermitente en `tests/ponderaciones.test.mjs`.
  Causa: el test 20 (`alcance de archivos respetado`) mira *todo* el estado de git
  (`git diff`/`git ls-files --others`) y falla si hay cualquier archivo fuera de su
  lista blanca de ponderaciones modificado sin commitear — daba falso positivo con
  `README.md`/`CLAUDE.md` tocados por trabajo en paralelo. Se añade una lista de
  documentos ignorados (`README.md`, `CLAUDE.md`) para que no bloqueen ese check.
  Verificado con el árbol sucio a propósito y con la suite completa (17/17). (PR #2,
  mergeado)
- Flujo de trabajo confirmado con el usuario: cuando termina un PR, se reinicia la
  rama de sesión desde `origin/main` (`git fetch origin main && git checkout -B
  claude/miebau-project-context-lnlu7q origin/main`) antes de seguir con el próximo
  cambio, para no apilar commits sobre historial ya mergeado.
- 2026-09-10: A petición del usuario, tres cambios más:
  1. **Diseño de `.exam-row`** (usado en "Últimas ponderaciones publicadas" de
     `/ponderaciones` y en "Últimos exámenes añadidos"/resultados de `/examenes`):
     esas clases no tenían ningún CSS propio, se veían como texto plano apilado.
     Se añadió diseño de tarjeta con icono/título/meta/botón en `css/style.css`.
     Verificado con Playwright (no con el CLI de Chromium a pelo, que dio falsos
     positivos de overflow por no esperar a que cargara la página). (PR #4, mergeado)
  2. **Enlazado interno real en `/examenes/<comunidad>/<asignatura>`**: cada ficha
     solo enlazaba a `/examenes` y `/ponderaciones`, sin ningún enlace a las otras
     29 fichas del lote. Se añadió una sección "Sigue explorando exámenes" en
     `scripts/build-examenes-profiles.mjs`, generada desde el propio dataset
     (15 asignaturas × 2 comunidades → 15 enlaces reales por ficha). (PR #5, mergeado)
  3. Se investigó por qué las 30 fichas de examen dicen en el sidebar "Vista previa ·
     no indexable" pero están en `sitemap.xml`, sin meta `robots` y sin bloqueo en
     `robots.txt` — **no es un bug**: `tests/examenes-seo.test.mjs` prueba
     explícitamente que NO debe haber meta `noindex`. El campo `indexacion:
     'noindex'` del JSON parece ser solo una marca de estado interno, no una
     directriz real. El texto del sidebar "no indexable" es engañoso/desactualizado
     y debería corregirse o aclararse, pero no se tocó la indexación real sin que el
     usuario lo confirme explícitamente (afecta a páginas ya publicadas).
  4. Se detectó un **overflow horizontal de 26px a ~900px de ancho** en las fichas de
     `/examenes/*`, ya presente antes de estos cambios (probablemente el `::after`
     decorativo del banner CTA inferior, similar al patrón de `.career-cta::after`
     con `right:-6%` en otras páginas). Pendiente de diagnosticar y arreglar en una
     sesión futura.
  5. Sin conectores de Search Console/Analytics en esta cuenta de Claude
     (`ListConnectors` solo mostró Google Drive e Indeed) — cualquier auditoría SEO
     en sesiones futuras se hace leyendo el código/HTML directamente, no con datos
     reales de posiciones/impresiones/CTR salvo que el usuario los pegue a mano.
  6. Confirmado que no hay Google Analytics/GA4 ni código de AdSense en el sitio
     todavía (`js/integrations.js` vacío). El meta `google-site-verification` en
     `index.html` sigue con el placeholder `REEMPLAZA_CON_EL_CODIGO_DE_SEARCH_CONSOLE`
     sin reemplazar (aunque Search Console ya está verificado por otra vía, según el
     usuario).
- 2026-09-10: Bloque **P0** de la lista de prioridades, dos de los tres puntos resueltos:
  1. **`js/seo.js`**: el `noindex` de `/notas-de-corte` y `/calendario-ebau`, y el
     schema `FAQPage` de `/preguntas-frecuentes`, nunca se aplicaban en la URL limpia
     (canónica) porque el lookup comparaba `location.pathname` (sin `.html`) contra
     claves del mapa `routes` que sí llevaban `.html`. Se normaliza la clave antes de
     comparar. Verificado sirviendo copias sin extensión con Playwright (truco: sin
     esto, Python http.server no sabe qué Content-Type servir a un archivo sin
     extensión — usar `guess_type` override o similar si se repite este tipo de test).
     (PR #7, mergeado)
  2. **Newsletter del footer**: ahora envía de verdad a Netlify Forms (antes
     `preventDefault()` + mensaje de éxito falso sin guardar nada). Se añadió un
     formulario estático oculto en `index.html` con `data-netlify="true"` — necesario
     porque Netlify solo detecta formularios en el HTML estático servido, no en los
     que inyecta JavaScript en tiempo de ejecución (el formulario real vive en
     `js/site.js`, generado dinámicamente para el footer de todas las páginas).
     Incluye honeypot y texto de consentimiento con enlace a la política de
     privacidad. **Pendiente**: la política de privacidad todavía no menciona el
     tratamiento de estos correos (MIE-013 en `AUDITORIA_MIEBAU.md`) — esto resuelve
     el engaño de "decir que funciona sin funcionar", no sustituye una revisión legal
     del consentimiento. (PR #7, mergeado)
  3. **P0.1 (GA4)**: el usuario dio el Measurement ID real (`G-PC072KNFRT`). Conectado
     en `js/integrations.js` (antes vacío a propósito), cargado vía el mismo loader
     dinámico que `js/site.js` ya usaba para `seo.js`. Inicializado con **Google
     Consent Mode denegado por defecto** (no hay banner de cookies real todavía,
     solo `/politica-cookies` informativa) — recoge datos ya, en modo
     cookieless/modelado, sin escribir cookies de analítica sin consentimiento
     explícito. Cuando exista un banner real, hay que llamar a `gtag('consent',
     'update', { analytics_storage: 'granted' })` tras la aceptación. **Bloque P0
     completo.** (PR #9, mergeado)
- 2026-09-10: Bloque **P1**, los 4 puntos resueltos en un solo PR:
  1. 44 fichas privadas de ponderaciones enlazaban a `/politica-privacidad.html`
     (no canónico) en un bloque de contenido editorial manual que el generador
     nunca regenera para universidades privadas — corregido a mano en las 44.
  2. Quitado el texto "Vista previa · no indexable" del sidebar de `/examenes/*`:
     era un string fijo sin conexión al dato real, y la página sí es indexable
     (confirmado en la sesión anterior: está en sitemap, sin `noindex`, sin bloqueo
     en `robots.txt`).
  3. Meta OG/Twitter añadidas en HTML estático en las 14 páginas de nivel superior
     indexables (antes solo por JS vía `js/seo.js`, invisibles para bots que no
     ejecutan JavaScript). No se tocó `404.html` ni `proximamente.html` (noindex).
  4. Enlazado interno real en las 82 fichas de ponderaciones (mismo problema
     MIE-005 ya resuelto para `/examenes` en la sesión anterior): sección "Más
     universidades de `<comunidad>`" en cada ficha, pública y privada, reutilizando
     `.region-quick-link`. Nuevo marcador `ponderaciones-related:generated:start/end`
     para las fichas privadas.
  (PR #10, mergeado)
- 2026-09-10: El usuario señaló que hay que anticipar el cambio de año EvAU 2026→2027
  para SEO (quien busque ahora piensa en el examen de junio de 2027, no en el de
  2026 que ya pasó). Se encontró que **ya estaba desalineado hoy, no solo de cara a
  futuro**: `/ponderaciones` decía correctamente "Curso 2026-2027", pero portada y
  `/examenes` decían "EvAU 2026" a secas en título, meta description, badge del hero
  y texto de compartir. Preguntado el criterio al usuario: eligió **año suelto (no
  rango "2026-2027")**. Aplicado en portada y `/examenes`. **Regla para el año que
  viene**: cuando toque, hay que volver a cambiar "2027" → "2028" a mano en esos
  mismos sitios (no es automático); no tocar `/ponderaciones` (usa rango, ya
  correcto todo el ciclo), ni el `<option>` de años del filtro de exámenes pasados
  en `/examenes` (ese solo debe ganar una opción nueva cuando exista un examen real
  de ese año), ni el copyright del footer (sigue el año natural, no el ciclo EvAU).
- 2026-09-10: El usuario compartió capturas reales de Google Search Console
  (18 ago - 8 sep 2026, ~60 impresiones totales, prácticamente 0 clics — el sitio
  está en la fase más temprana de indexación). Hallazgos accionables:
  - Ninguna consulta de calculadora/simulador lleva año explícito ("calculadora
    evau", "simulador ebau", "ebau calculadora"...) — refuerza que el cambio a
    "EvAU 2027" no arriesga tráfico por año, la gente no busca por año para estas
    herramientas.
  - **"calcular nota de corte" es la consulta con más impresiones de todas (7)**,
    y `/notas-de-corte` hoy no tiene ningún dato real (estado vacío). Justo en esta
    sesión se corrigió el bug que hacía indexable esa URL por accidente (ver bloque
    P0 arriba) — con el fix, la página dejará de aparecer para esa búsqueda en
    cuanto Google re-rastree, en el peor momento posible (cuando hay prueba de
    demanda real). **Candidato fuerte para la próxima sesión**: valorar con el
    usuario si merece la pena construir un dataset real (aunque sea parcial, unas
    pocas carreras/universidades) para poder quitar el noindex con contenido
    honesto, en vez de dejarlo noindex para siempre. Es una decisión de producto,
    no se tomó unilateralmente.
  - "examenes historia del arte"/"examen historia del arte" (4 impresiones) valida
    esa asignatura; "abat oliba precios" y "alfonso x el sabio malaga" confirman
    que las fichas de universidades privadas ya reciben búsquedas long-tail reales.
- 2026-09-10: Bloque **P2** completo, los 3 puntos de la auditoría/sesión anterior:
  1. **Overflow horizontal sitewide de hasta 146px entre 761-950px de ancho**
     (afecta a TODAS las páginas, no solo `/examenes` como se pensaba al
     detectarlo): la navbar colapsaba a hamburguesa en `@media (max-width:760px)`,
     pero los enlaces inline + el botón "Calcular mi nota" necesitan hasta ~950px
     para caber en una fila sin `flex-wrap`. Se sube el punto de corte a 960px
     (verificado con Playwright: overflow 0 en todo el rango 760-980px).
  2. **MIE-004**: nunca existió una regla global `[hidden] { display: none
     !important; }` — `.btn`, `.mode-note` e `.inverse-result` declaran su propio
     `display` y ganaban la cascada sobre el atributo `hidden`, así que varios
     controles de la calculadora (`#calculateButton`, `#inverseResult`,
     `#clearHistory`, `#previousStep`, `#comparisonPanel`, aviso de modo no-EvAU)
     aparecían visibles en la carga inicial pese a tener `hidden`. Regla global
     añadida; verificado que los 6 elementos ahora resuelven a `display:none` real,
     y que el overflow de 46px a 360px de la auditoría original desapareció.
  3. **MIE-009**: el service worker usaba cache-first puro con un nombre de cache
     que nunca cambiaba (`miebau-static-v1`) y sin limpieza de caches viejas —
     un usuario recurrente podía quedarse con CSS/JS desactualizado
     indefinidamente pese a nuevos deploys. Pasa a stale-while-revalidate (sirve
     la copia en caché al instante, pero siempre revalida en segundo plano con
     `cache:'no-store'` para no toparse con la caché HTTP heurística del
     navegador) más versionado de caché (v2) con limpieza de versiones antiguas en
     `activate()`, y `/404.html` añadido a `CORE` para que el fallback offline
     funcione de verdad. Verificado con Playwright simulando un cambio de archivo
     entre peticiones: primera petición tras el cambio sirve stale (rápido),
     segunda sirve la versión nueva ya revalidada.
  (PR #12, mergeado)
- 2026-09-11: **`/notas-de-corte` implementado con datos reales**, a petición del
  usuario (brief detallado con copy SEO ya redactado). Puntos importantes para
  sesiones futuras:
  - **Este entorno no tiene salida de red a dominios externos** (`WebFetch` a
    `um.es` devuelve `EGRESS_BLOCKED`) — confirmado también antes con miebau.es.
    Para cualquier fuente oficial futura que haya que descargar (PDFs, páginas),
    hay que pedirle al usuario que suba el archivo directamente al chat (Read
    funciona con PDFs sin red) o que pegue los datos/URL a mano. No asumir que se
    puede hacer scraping ni descarga directa desde esta sesión.
  - El usuario subió el PDF oficial "Notas de corte estudios de grado, curso
    2025-2026" de la Universidad de Murcia. Se extrajeron **38 grados** (de ~65
    filas totales) que no llevaban ninguna anotación ambigua en el documento
    ("(S)" segundo plazo, "(NP)" opción no prioritaria, "(OD)" otros distritos) —
    quedan ~27 grados pendientes de añadir en una futura ronda, con la etiqueta de
    cupo/plazo correcta si se decide incluirlos.
  - `data/notas-corte-2026.json` + `scripts/build-notas-corte-profiles.mjs` +
    `tests/notas-de-corte.test.mjs`, mismo patrón que ponderaciones/exámenes:
    fichas estáticas en `/notas-de-corte/<slug>-um`, marcador
    `notas-corte-latest:generated:start/end` para el bloque "Últimas notas de
    corte publicadas" en el hub, y `notas-corte-coverage:generated:start/end`
    para el badge de cobertura (¡cuidado! `replaceGeneratedBlock` consume los
    marcadores — cualquier función de reemplazo debe reincluirlos en su propio
    return, si no el siguiente `--check` falla).
  - El hub (`notas-de-corte.html`) ya no es un placeholder "Próximamente": tiene
    contenido real y sustancial (definición, cómo se calcula la nota de admisión,
    mini FAQ con `FAQPage` JSON-LD), así que se quitó `noindex: true` de
    `js/seo.js` para esa ruta. Los 38 grados y el hub ya están en `sitemap.xml`
    y `_redirects`.
  - **Pendiente del usuario**: el `sourceUrl` de la fuente cita `https://www.um.es`
    (el dominio, verificado en el propio PDF) en vez del enlace directo al
    documento — si el usuario pasa la URL exacta del PDF, actualizar
    `data/notas-corte-2026.json`.
  - Añadido un 7º enlace a la navbar principal ("Notas de corte") y una 4ª
    tarjeta en la portada — la navbar necesitó subir su punto de corte a
    hamburguesa de 960px a 1020px para no reintroducir overflow (verificado con
    Playwright en todo el rango 760-1200px).
  - No se usó chrome-devtools-mcp (el usuario decidió explícitamente no
    instalarlo en la conversación) — la verificación visual se hizo con
    Playwright + Chromium ya preinstalado, como en el resto de la sesión.
  (PR #13, mergeado)
- 2026-09-11: **`/notas-de-corte` completado y auditado antes de añadir otra
  universidad** (a petición explícita del usuario — buen hábito a repetir con
  cualquier fuente de datos nueva).
  - Se publican los **68 grados** del PDF de la Universidad de Murcia: los 38
    ya publicados (cupo general sin anotación) + 30 más que en el PDF llevan
    "(S)" segundo plazo y/o "(NP)" opción no prioritaria de FP en la columna de
    Cupo General. Estos 30 **no se etiquetan como cupo general normal** —
    `turno: "General (2º plazo)"` / `"General (2º plazo, opción no prioritaria
    de FP)"`, y cada ficha añade una nota "Importante" explicando qué significa
    (vía `cupoNote()` en `scripts/build-notas-corte-profiles.mjs`).
  - El usuario preguntó directamente si `/notas-de-corte` tenía el mismo nivel
    de SEO/enlazado interno que `/examenes` y `/ponderaciones`. Auditoría
    honesta, 2 gaps reales encontrados y arreglados en el mismo PR:
    1. **Cero enlazado interno entre las 68 fichas** (cada una solo enlazaba
       al hub y a `/calculadora`) — mismo problema MIE-005 ya resuelto para
       examenes/ponderaciones en sesiones anteriores, no aplicado aquí por
       descuido. Se añadió "Más notas de corte de `<universidad>`" con las
       67 fichas hermanas, mismo patrón `.region-quick-link`.
    2. **Faltaban meta OG/Twitter estáticas** en las 68 fichas (mismo gap del
       fix de P1, no extendido aquí). Añadidas.
  - Un tercer punto se revisó y **no era un problema nuevo**: el párrafo
    "la nota de corte es un dato retrospectivo..." se repite igual en las 68
    fichas, pero 64 de las 82 fichas de ponderaciones ya hacen lo mismo con su
    aviso de "sin datos verificados" — es el patrón establecido del proyecto
    para contenido de aviso/estado de una ficha de datos, no una violación de
    la regla de intros únicos (esa regla, según su propia redacción en este
    archivo, es específicamente para el contenido narrativo largo de
    `/examenes`, no para cada ficha de dato individual del proyecto).
  - **Lección para cuando se añada una segunda universidad**: repetir esta
    misma auditoría (enlazado interno + OG/Twitter + sitemap/redirects) antes
    de dar por "terminada" cualquier fuente de datos nueva — no asumir que el
    patrón de otra sección del proyecto se copió completo solo porque la
    estructura de generador es la misma.
  (PR #15, mergeado)
- 2026-09-11/12: **Descubierto que el sitio nunca llegó a producción pese a
  meses de PRs en verde**: Netlify tiene dos proyectos conectados al mismo
  repo — "miebau" (no es el que sirve `miebau.es`, un red herring que llevó a
  falsas confirmaciones de "ya está en producción" toda la sesión) y
  `astonishing-torrone-1d9db7` (el real, atado al dominio). Los *previews* de
  PR seguían saliendo en verde porque usan un cupo de crédito distinto al de
  los *despliegues de producción*; estos últimos llevaban semanas
  "skipped — Skipped due to account credit usage exceeded" en silencio, sin
  ningún check en rojo que lo delatara. **Lección de proceso**: un PR en
  verde certifica que el build/preview funcionó, nunca que el contenido llegó
  a servirse en el dominio real — si hay dudas, hay que pedir al usuario que
  lo compruebe en el propio dominio (incógnito + hard refresh), no fiarse de
  los checks. Decisión del usuario: migrar el hosting a **Cloudflare Pages**
  (tier gratuito sin límite de créditos) y las suscripciones/contacto de
  Netlify Forms a **Web3Forms**.
- 2026-09-12: **Bug de bucle de redirección en Cloudflare Pages, encontrado y
  arreglado con evidencia de repo, no suposición** (el usuario exigió
  explícitamente verificar antes de tocar nada más, ver contexto en el propio
  PR #17): tras apuntar el dominio a Cloudflare Pages, la home cargaba pero
  `/notas-de-corte`, `/ponderaciones`, `/calculadora` y `/examenes/*` daban
  "too many redirects".
  - Evidencia reunida antes de tocar nada: `git ls-files` confirma que las
    fichas de `notas-de-corte/`, `ponderaciones/` y `examenes/*/*.html` están
    commiteadas tal cual (no se generan en build/deploy — los scripts
    `scripts/build-*.mjs` son herramientas de desarrollo local, su salida se
    commitea como cualquier otro archivo). No existe `package.json` ni
    `netlify.toml` en el repo: la configuración de Netlify vivía enteramente
    en su panel (build command vacío, publish directory = raíz del repo).
  - **Causa real**: `_redirects` tenía 195 reglas `"/ruta /ruta.html 200"`
    (necesarias en Netlify, que NO sirve URLs limpias de forma automática).
    Cloudflare Pages sí lo hace de forma nativa: cualquier `archivo.html` se
    sirve automáticamente en `/archivo`, y una petición a `/archivo.html` se
    redirige (308) a `/archivo`. Al tener además una regla explícita que
    reescribe `/archivo` → `/archivo.html`, la resolución interna de ese
    destino `.html` vuelve a disparar la redirección automática de Cloudflare
    hacia la ruta limpia, que vuelve a matchear la misma regla: bucle
    infinito. La home no tiene ninguna regla propia en el archivo (se sirve
    directamente desde `index.html`), por eso era la única ruta que cargaba.
  - **Arreglo**: se vació `_redirects` (con comentario explicando el porqué,
    para que nadie vuelva a añadir reglas `"ruta ruta.html 200"` sin saber que
    rompen Cloudflare). Se actualizaron los tests de `ponderaciones`,
    `examenes-seo` y `notas-de-corte` que antes exigían esas reglas: ahora
    comprueban que **no** existen y que la ficha estática sigue existiendo.
    23/23 archivos de test en verde. (PR #17, mergeado)
  - **Nota para el futuro**: si algún día se vuelve a Netlify, hay que
    reintroducir manualmente las reglas de rewrite en `_redirects` (Netlify sí
    las necesita); en Cloudflare Pages, no añadirlas nunca para rutas que
    apuntan a un `.html` con el mismo nombre.
  - **Límite de esta sesión, aplicado también en el futuro**: este entorno
    sandbox no tiene salida de red a dominios externos reales (confirmado con
    403 en `cloudflare.com`/`pages.dev`, igual que antes con `miebau.es` y
    `um.es`), y no hay ninguna herramienta/API de Cloudflare conectada — no se
    puede configurar el panel de Cloudflare Pages ni verificar el deployment
    en vivo con Playwright desde esta sesión. Cualquier verificación de la URL
    real la tiene que hacer el usuario (o pegar el HTML/capturas para que
    Claude las revise).
  - **Pendiente**: el usuario va a crear la cuenta de Web3Forms y pasar el
    Access Key para migrar el formulario de contacto/newsletter (hoy en
    Netlify Forms) — sustituir el `data-netlify` por un `fetch()` POST a
    `https://api.web3forms.com/submit`, manteniendo el honeypot.
- 2026-09-12: **Migración de Netlify Forms a Web3Forms completada** (el
  usuario ya expandió los DNS a Cloudflare y confirmó que todo carga bien;
  pasó el Access Key `c4fda362-0900-4250-89ee-9dc680092943`).
  - El alcance real era mayor que "contacto + newsletter": había **82 fichas
    de `/ponderaciones/*.html`** con un tercer formulario Netlify ("avísame
    cuando se publiquen las ponderaciones"), 44 de ellas con contenido
    editorial congelado que `scripts/build-ponderaciones-profiles.mjs` nunca
    regenera para universidades privadas sin registros (ver nota de la
    sesión del PR #15). Antes de tocar nada hay que buscar **todas** las
    apariciones de `data-netlify`/`netlify-honeypot`/`form-name` en el repo,
    no asumir que solo hay uno o dos formularios.
  - Arreglo: `js/forms.js` (nuevo) — capa compartida que engancha cualquier
    `form[data-web3forms="<contexto>"]`, comprueba el honeypot `bot-field`
    en el cliente (ya no lo procesa Netlify) y hace `fetch` JSON a
    `https://api.web3forms.com/submit` con `access_key` + los campos del
    formulario + un `subject` calculado por contexto (incluye el nombre de
    la universidad si el formulario lleva un campo oculto `universidad`).
    Muestra la confirmación/error en un `<p class="form-note">` propio (o
    reutiliza `.newsletter-note` en el footer) sin recargar la página. Se
    carga sitewide vía el mismo loader dinámico de `js/site.js` que ya
    usaba `integrations.js`/`seo.js` — no hace falta tocar el `<head>` de
    cada página.
  - Para las 44 fichas con el aviso congelado: se comprobó primero (con
    `grep -c`) que el bloque de formulario era **byte-idéntico** en las 44
    salvo el nombre de la universidad, y se parcheó con un pequeño script
    Python de reemplazo literal en vez de tocarlas a mano una por una. Para
    el resto (universidades públicas, regeneradas por completo en cada
    build), bastó con arreglar la plantilla `renderNotice()` del generador
    y volver a ejecutar `node scripts/build-ponderaciones-profiles.mjs`
    (sin `--check`) para que se regeneraran solas.
  - **Límite de esta sesión, otra vez**: no se pudo consultar la
    documentación de Web3Forms ni verificar que el correo llega de verdad —
    `api.web3forms.com` también da `EGRESS_BLOCKED`/403 desde este sandbox,
    igual que `cloudflare.com`/`pages.dev`/`um.es`. La implementación sigue
    el formato de integración por fetch/JSON públicamente documentado de
    Web3Forms (`access_key` + campos + `subject`; respuesta JSON con
    `success`/`message`), con manejo defensivo de la respuesta (solo se
    trata como fallo un `response.ok` falso o `success === false` explícito)
    para no depender de que su forma exacta coincida al 100%. Verificado en
    su lugar con Playwright contra un servidor estático local, interceptando
    la petición a `api.web3forms.com/submit` (17/17 comprobaciones: payload
    correcto sin campos internos de Netlify, mensaje de éxito/error en
    pantalla sin recargar, botón reactivado tras un fallo para poder
    reintentar, honeypot relleno = cero peticiones de red). **Pendiente del
    usuario**: probar el envío real en `miebau.es` ya desplegado y confirmar
    que el correo le llega a la bandeja de Web3Forms/su email.
  (PR #19, mergeado)
- 2026-09-13: **Auditoría de enlazado interno pedida por el usuario tras un
  reporte de Ahrefs** (9 páginas huérfanas, 13 con solo 1 enlace entrante
  dofollow, 1 canónica sin entrantes, 2 redirigidas sin entrantes —
  coincide con la indexación pobre en Search Console: 24/194 páginas,
  posición media ~52). Sin CSV de Ahrefs disponible, se reconstruyó el
  grafo de enlaces internos leyendo `sitemap.xml` + los 197 HTML del repo.
  - **Causa raíz #1 (la grande), diagnosticada y arreglada**: `<nav
    class="navbar">` y `<footer>` llegaban **vacíos** en el HTML crudo de
    las 197 páginas; `js/site.js` los rellenaba enteros con `outerHTML` en
    runtime. Cualquier crawler que no ejecute JavaScript (Ahrefs por
    defecto, y el primer pase de Googlebot antes de su cola de renderizado)
    veía el sitio prácticamente sin navegación. Prueba de esto: simulando
    un rastreo sin JS contra el propio repo salieron **9 huérfanas y 14 con
    1 solo enlace** — casi idéntico a lo que reportó Ahrefs. Arreglado: nav
    y footer ahora se sirven como HTML estático real en las 197 páginas,
    generados en build time.
    - Nuevo `scripts/build-nav-footer.mjs`: fuente única de
      `renderNav(activeKey)`/`renderFooter()`, con el mismo patrón
      `--check`/escritura que ya usan los demás generadores. Aplica el
      nav/footer real a las 17 páginas de nivel superior (mapa de
      `activeKey` por página, confirmado con el usuario antes de generar
      nada). `applyNavFooter()` usa regex que reconocen tanto el
      placeholder vacío como el nav/footer ya renderizado — necesario para
      que `--check` y una re-ejecución sean idempotentes (el primer intento
      sin esto rompía `--check` en cuanto se escribía una vez).
    - Los 3 generadores existentes (examenes, ponderaciones,
      notas-de-corte) importan esas mismas funciones. **Otra vez** las 46
      fichas privadas de ponderaciones necesitaron trato aparte: su bloque
      de nav/footer vive fuera de los marcadores `GENERATED_START/END` que
      el generador sí regenera, así que hubo que añadir un paso de upsert
      dedicado en `expectedFiles()` para ellas (mismo punto ciego,
      tercera vez, que ya había pasado con los enlaces de privacidad y con
      los formularios de aviso — **lección repetida**: cualquier cambio
      estructural en ponderaciones tiene que revisar explícitamente si
      toca también las fichas privadas sin registros, no asumir que un
      generador "regenera todo").
    - `js/site.js`: `header()`/`footer()` (construían markup con
      `outerHTML`) → `wireNav()` (solo engancha el toggle móvil sobre el
      `#navToggle`/`#siteMenu` que ya existen). Mismas clases/IDs que
      antes en todos los sitios → cero cambios en `css/style.css`, cero
      riesgo de regresión visual.
    - Verificación en tres capas, pedidas explícitamente por el usuario
      antes de cada paso siguiente: (1) `node --test tests/*.test.mjs`
      35/35, incluido el nuevo `tests/nav-footer.test.mjs`; (2) Playwright
      antes/después (chrome-devtools-mcp sigue sin estar disponible en
      esta sesión) comparando home, una ficha de examen, una ficha privada
      de ponderaciones y una página top-level — texto y capturas
      pixel-idénticas, toggle móvil con el mismo comportamiento exacto
      (14/14); (3) `curl` puro (sin motor JS) sobre esas mismas 4 páginas,
      confirmando que los `<a href>` reales ya están en el HTML tal como
      lo entrega el servidor, antes de que se ejecute ningún script — el
      único punto que Playwright no garantiza del todo, porque compara el
      DOM después de renderizar.
    - **Nota técnica para el futuro**: Playwright con `waitUntil:
      'networkidle'` se queda colgado en este sandbox porque el sitio
      carga Google Fonts y `googletagmanager.com`, ambos bloqueados por el
      proxy de red (`EGRESS_BLOCKED`/conexión rechazada) — la conexión a
      `fonts.googleapis.com` no falla rápido, se queda a medias. Usar
      `waitUntil: 'domcontentloaded'` y bloquear esos dominios con
      `page.route()` antes de navegar.
  - **Causa raíz #2 (más pequeña, todavía sin arreglar)**: el patrón "Más
    universidades de tu comunidad" en `/ponderaciones` deja huérfanas o
    con solo 1 entrante a las universidades en regiones de 1-2
    universidades (`uniovi`, `uclm`, `uex` sin ningún entrante; 6 pares
    aislados con 1 cada uno). Diagnosticada pero no implementada todavía —
    pendiente de decidir con el usuario si se aborda haciendo estático el
    directorio de universidades por comunidad en `ponderaciones.html`
    (hoy `#regionQuickLinks` se rellena solo por JS, igual que el nav/footer
    antes de este arreglo).
  (PR #21, mergeado)
- 2026-09-14: **Causa raíz #2 arreglada**: el directorio de universidades por
  comunidad autónoma de `/ponderaciones` (`#pdfGrid`) también se generaba
  100% en el cliente (`js/ponderaciones.js`, función `render()`) — el HTML
  estático solo dejaba `<p class="catalog-empty-state">Elige una comunidad
  autónoma...</p>`, sin ningún `<a href>` real. El propio JS de cliente,
  encima, solo muestra esa lista tras seleccionar una comunidad — con la
  carga inicial y sin JS, un crawler no veía ni un enlace, ni siquiera a las
  18 universidades con datos verificados.
  - Nuevo `scripts/build-ponderaciones-directory.mjs` (mismo patrón
    `--check`/escritura que el resto de generadores): agrupa las 82
    universidades por comunidad (públicas y privadas por separado dentro
    de cada una, mismo markup `.university-group`/`.pdf-grid`/`.pdf-card`
    que ya usaba el JS, cero CSS nuevo) y escribe los enlaces reales dentro
    de un marcador `ponderaciones-directory:generated:start/end` en
    `ponderaciones.html`. `js/ponderaciones.js` no se tocó: el filtro y el
    buscador siguen sustituyendo ese contenido en cuanto alguien interactúa,
    exactamente igual que antes para una persona con JS.
  - **Resultado**: 82/82 universidades con enlace real (antes 18). Las 3
    huérfanas de la causa raíz #2 (`uniovi`, `uclm`, `uex`, sin ninguna
    hermana en su comunidad) pasan a tener enlace entrante real. Verificado
    con `curl` puro (sin JS) contra el HTML servido, no solo con Playwright.
  - **Nota**: los 6 pares aislados (`unizar`/`san-jorge`,
    `unican`/`universidad-europea-del-atlantico`, etc., comunidades con
    solo 2 universidades) ahora tienen 2 entrantes en vez de 1 (el nuevo
    directorio + el enlace mutuo de siempre) — mejor, aunque siguen sin ser
    un enlazado especialmente rico. No se ha tocado el patrón "Más
    universidades de tu comunidad" en sí; si hiciera falta reforzarlo más
    (p. ej. enlazar también a universidades de comunidades vecinas), es una
    decisión de producto para una sesión futura, no se ha hecho aquí.
  (PR #23, mergeado)
- 2026-09-30: **Auditoría y mejora del enlazado interno de `/examenes`** (petición
  del usuario; el repo es HTML estático, sin React ni prerender, y solo hay 2
  comunidades con fichas: Murcia y Madrid). Auditoría con script propio sobre los
  197 HTML: 0 enlaces rotos, 0 enlaces `.html`, canonical autorreferente en todas,
  sitemap coherente con los archivos, solo 3 `noindex` (404, proximamente,
  calendario-ebau; ninguna en sitemap). Las fichas de examen ya tenían 16
  enlaces de cuerpo cada una (no los 4-5 que muestra Search Console, que
  probablemente reflejan un rastreo anterior a PR #21), pero ninguno desde home,
  `/ponderaciones`, `/notas-de-corte` ni `/guias`.
  - Nuevos índices `/examenes/region-de-murcia` y `/examenes/comunidad-de-madrid`
    (archivos hermanos `examenes/<comunidad>.html`, NO `index.html` dentro de la
    carpeta, para que Cloudflare los sirva sin barra final), en sitemap.
  - Taxonomía editorial en `scripts/examenes-taxonomia.mjs`: grupos Comunes
    (Lengua, Inglés, Historia de España, Filosofía), Ciencias, Sociales, Artes y
    Humanidades; asignaturas relacionadas con una frase propia por materia. No es
    dato de examen, no afecta a datos verificados.
  - Fichas: bloque "Otras asignaturas de <comunidad>" por grupo, párrafo
    "Asignaturas relacionadas" con enlaces a calculadora, relacionadas y
    ponderaciones, breadcrumb con nivel de comunidad. Home: bloque de troncales
    generado entre marcadores `home-examenes:generated:start/end`.
  - `tests/examenes-enlazado.test.mjs` vigila enlaces, anchors genéricos, ≥5
    entrantes por ficha y párrafos sin repetir.
  - Nota: el test 20 de `ponderaciones.test.mjs` falla con el árbol sucio (ver
    sesión anterior); pasa con los cambios commiteados.
- 2026-10-09: **Madrid ampliada a 33 fichas** (PR #28-#30, hechos con Codex: 15 + 18
  nuevas, prioridades 31-48; 10 de las 18 usan el examen ordinario PAU 2026 como
  fuente porque UCM retiró el modelo orientativo) y **bloques de coherencia SEO**:
  1. `indexacion` pasa de `"noindex"` a `"index"` en las 48 entradas (era una marca
     interna sin efecto real: sin meta robots, en sitemap, sin bloqueo en robots.txt).
     El validador y un test nuevo exigen `"index"`.
  2. Enlazado Madrid <-> Murcia: el generador ya enlazaba la misma asignatura entre
     comunidades, pero con un anchor idéntico en todas; ahora hay 5 fórmulas
     estables (`crossCommunityAnchor`). `paginas_relacionadas` del JSON es un dato
     que el generador NO lee. Tests nuevos en `tests/examenes-enlazado.test.mjs`.
  3. **Murcia sin ampliar**: desde este sandbox no hay salida a `um.es`/`ucm.es`
     (403 en `curl`, `ENOTFOUND` en WebFetch). Hay que pasar la lista de asignaturas
     y enlaces a mano. Ojo: el portal oficial de exámenes anteriores es
     `examenesacceso.um.es` (subdominio), que el regex de dominios de
     `build-examenes-profiles.mjs` y de `tests/examenes-seo.test.mjs` hoy NO admite.
  4. `cta_pack_slug` apunta a `/packs/...`, que no existe ni lo lee el generador;
     `widget_embed_url` está `pendiente_de_verificar` en las 48 y el generador solo
     lo valida, no pinta iframe.
- 2026-10-09/10: **Murcia completada con 16 fichas nuevas (prioridades 49-64)** a partir de
  `data/murcia/pau2026_murcia.json` (33 materias de la UMU), en la rama `murcia-fichas`.
  - **Verificación de enlaces** (`scripts/verificar-enlaces-murcia.mjs`, se ejecuta en local
    porque este sandbox no llega a `um.es`): descarga cada PDF, comprueba 200 y `%PDF-`, y
    valida año, convocatoria (junio = ordinaria, julio = extraordinaria) y materia en la
    primera página. Guarda `data/murcia/textos/*.txt`, `verificacion.json` y `verificacion.md`.
    `--revalidar` reevalúa sin red. Resultado: 61 ✅, 1 ⚠️ (portada de los criterios de 301,
    no usada), 0 ❌. El año se valida sobre la cabecera con límites de dígito: la UMU escribe
    `PAU2026 – JUNIO`, que un `\b2026\b` no reconoce (así salieron 58 falsos ⚠️ y 4 falsos ❌).
  - **Composición** extraída solo de los textos: `data/murcia/composicion.json`, cada dato con
    fuente y cita literal; `tests/murcia-composicion.test.mjs` comprueba las citas contra el
    texto del PDF. La duración de 90 minutos cita `estructura-pruebas.txt` ("Cada examen
    tendrá una duración de 90 minutos").
  - Fichas: Alemán, Análisis Musical II, Artes Escénicas II, Coro y Técnica Vocal II, Dibujo
    Artístico II, Dibujo Técnico Aplicado, Diseño, Francés, Fundamentos Artísticos, Geología,
    Hª de la Música y la Danza, Italiano, Literatura Dramática (solo ordinaria), Movimientos
    Culturales (solo ordinaria), Técnicas de Expresión Gráfico-Plástica y Tecnología e
    Ingeniería II. Quedan fuera Portugués (334) y Ciencias Generales (332): el JSON no trae
    enlaces. Los 3 conflictos de enlaces (306, 313, 322) entre el JSON y las fichas existentes
    siguen sin resolver: no se tocaron las fichas existentes.
  - Slugs iguales a los de Madrid para que se enlacen entre comunidades. Las páginas
    existentes (Murcia y Madrid) solo cambian en enlaces generados entre materias/comunidades.
  - Sin FAQ: ninguna de las 64 fichas la lleva (patrón de Madrid).
- 2026-11-01: **LOTE 1 de la auditoría SEO (`AUDITORIA-SEO.md`)**, 7 commits en la rama
  `claude/miebau-seo-audit-lx1qvy`, sin tocar rastreo/indexación (ni sitemap, ni noindex,
  ni canonicals, ni enlazado interno, ni estructura de páginas):
  1. **Consentimiento**: `js/consent.js` (Consent Mode v2 todo denegado, banner con
     Aceptar/Rechazar/Configurar iguales, decisión en `localStorage` `miebau-consent`) +
     `js/integrations.js` (solo cargadores). GA4 y AdSense **no se cargan** hasta aceptar;
     el `<head>` solo lleva `<meta name="google-adsense-account">`. Botón «Configurar
     cookies» en el footer (`renderFooter`). `CONFIG.googleCmp` en `consent.js` es el
     enganche para un CMP certificado por Google (por defecto `false`; no activar sin
     publicar antes el mensaje en AdSense → Privacidad y mensajes). Política de cookies
     reescrita. La política de **privacidad** sigue pendiente (MIE-013).
  2. Quitado el meta `google-site-verification` con placeholder (verificar por DNS).
  3. OG/Twitter estáticos en las 146 fichas desde `scripts/seo-meta.mjs`; imagen
     `assets/og-miebau.jpg` 1200x630 (fuente en `docs/og-miebau-source.txt`, renderizada con
     Playwright) en todo el sitio. Las fichas privadas de ponderaciones se completan con
     `ensureSocialMeta` (su `<head>` no lo regenera el generador).
  4. Títulos ≤60 / descripciones 120-155 únicas (`scripts/seo-text.mjs`,
     `tests/seo-text.test.mjs`). Textos de exámenes: `data/examenes-seo.json`.
  5. `js/share.js` + `data-share` (Web Share → portapapeles → enlace visible, `aria-live`).
  6. Flechas/iconos decorativos con `aria-hidden`; footer newsletter y tarjetas h3→h2
     (0 saltos de encabezado; CSS equivalente, capturas idénticas).
  7. Google Fonts con `preconnect` + `<link>` (`FONT_LINKS`/`ensureFontLinks`).
  Test 20 de `ponderaciones.test.mjs` sigue fallando con el árbol sucio: se comprueba con
  los cambios commiteados.
- 2026-11-15: **Diagnóstico SEO con datos reales de Search Console y Lotes 0-1 de contenido** (rama
  `claude/miebau-seo-diagnostico-rjcyk2`, commits sin push; el push lo hace el usuario). Detalle en
  `docs/seo-informe-2026-11-15.md`, `docs/plan-contenido.md`, `docs/inventario-contenido.csv`,
  `docs/contenido-pendiente.md` y `docs/seo-seguimiento.md`.
  - **Dato clave**: 10 clics / 431 impresiones en 3 meses; 57 indexadas y 181 sin indexar (172
    "descubierta, nunca rastreada"). Escribir más no desbloquea sola la indexación; el contenido se
    mide donde ya hay rastreo (fichas de examen de Murcia, calculadora, hub de notas).
  - **Lote 0 (indexación)**: `scripts/indexacion.mjs` es la fuente única. 68 fichas de notas de corte
    en `noindex,follow`, fuera del sitemap y sin enlaces internos (consolidadas en la tabla de
    `/notas-de-corte`); 49 fichas de ponderaciones sin dato propio en `noindex` (se mantienen las 16
    indexadas el 2026-11-15, entre ellas `ucam`, y las que tienen filas oficiales: `uam`, `uc3m`, `uoc`).
    Sitemap: 230 -> 113 URLs. `tests/indexacion.test.mjs` exige sitemap == páginas sin noindex.
  - **Lote 1 (contenido)**: refuerzo de Geografía, Biología y Física (Murcia) e Historia del Arte
    (Madrid) vía `data/examenes-refuerzo.json` (lead, secciones, FAQ visible + FAQPage; solo hechos de
    los PDF oficiales de `data/murcia/textos` o de `examenes-seo.json`); `/calculadora` (ejemplo
    comprobado contra la propia calculadora; **no aplica mínimos de aprobado y la página lo dice**);
    `/notas-de-corte` con tabla estática de 68 filas (el JS solo filtra filas) y portada con enlaces.
  - **Lecciones**: (1) similitud: usar Jaccard de 5 palabras o TF-IDF; el coseno de bolsa de palabras
    sale ~0,95 siempre en español. (2) Un test heurístico rechaza "astro" (palabra "arrastro"): evitar.
    (3) Las fichas de notas de corte siguen con Jaccard medio 0,62 entre sí: no se reindexan hasta tener
    contenido propio (ver `docs/contenido-pendiente.md`). (4) No hay salida de red a webs oficiales:
    cualquier dato nuevo lo sube o pega el usuario.
- 2026-11-15 (cont.): **Lote 2**: refuerzo de Matemáticas II (Murcia) e Inglés (Madrid) con el mismo mecanismo
  (`data/examenes-refuerzo.json`; title/h1/meta en `examenes-seo.json`). Push de la rama autorizado por el
  usuario (rama `claude/miebau-seo-diagnostico-rjcyk2`, sin PR ni `main`). Pendiente de OK: `noindex` en
  `uam`, `uc3m`, `uoc` (0 impresiones, nunca rastreadas). El usuario subirá el PDF de ponderaciones de la UMU.
- 2026-12-15: **Motor de cálculo y tabla UMU PAU 2027** (rama `claude/miebau-motor-pau-2027`, subida tras cada
  commit; PR #35 ya mergeado por el usuario). **Lección de proceso**: un cambio de contenedor borró una rama
  que solo existía en local (5 commits) y hubo que rehacerla: de ahí la regla de push tras cada commit.
  Detalle en `docs/diagnostico-calculadora.md` (sección 6 prevalece) e `docs/inventario-2026-2027.csv`.
  - **Año**: lo nuevo se etiqueta «PAU 2027 · admisión 2027-28». Las etiquetas «2026-2027» existentes
    NO se han tocado (818 apariciones en 172 archivos; las tablas de Aragón/Cataluña/Valencia/Baleares son
    del periodo real 2026-27: no cambiar su rótulo a ciegas).
  - **Tabla UMU**: `data/ponderaciones-umu-2027-2028.json` (62 titulaciones x 26 materias; 199 x 0,1,
    617 x 0,2, 1 celda dudosa «20»), estado `verificada` por decisión del usuario, generada por
    `scripts/extraer-ponderaciones-umu-2027.py --check` (único script Python del repo; necesita
    pdfplumber) a partir de `data/fuentes/um-est-modif-tabla-ponderac-pau-2027.pdf`. Cabeceras corregidas
    con `nombre_original`; la celda «20» NO se corrige y deja su titulación no calculable.
  - **ISEN**: la nota (*) del anexo solo dice «Centro adscrito, en Cartagena, consultar tasas»; no confirma
    ponderaciones, así que las 3 titulaciones ISEN son no calculables (`data/mapeo-umu-manual.json`).
  - **Resultado**: `scripts/build-entras-carrera.mjs --check` -> `data/entras-carrera.json`: **64 de 68
    calculables** (4 sin cálculo: 3 ISEN + Gestión de Información). Un cruce aproximado nunca calcula.
    `node scripts/ejemplo-entras-carrera.mjs`: 3 ejemplos con titulaciones y notas de corte reales.
  - **Motor** `js/lib/nota-pau.mjs` (35 tests): acceso 0,6/0,4 con mínimos 4 y 5; admisión con las 2 mejores
    materias >= 5; Lengua/Historia/1.ª lengua no ponderan y solo cuentan las PAU del año de la solicitud y las
    2 anteriores (Reglamento UMU R-753/2025, arts. 7.3.1 y 8, citados en el código). Sin conectar a `/calculadora`.
  - **Errores propios corregidos**: el recuento de celdas del anexo era 817, no 679 (región de análisis
    incompleta); lo detectó la aserción del extractor y se contrastó con `pdftotext`.
  - `/local-data/` (ignorada) debe recibir los exports de Search Console; los de diciembre no llegaron.

- 2026-12-15 (cont.): **Motor conectado a la interfaz** (rama `claude/miebau-calculadora-entras`, push tras cada commit; sin tocar las etiquetas «2026-2027»).
  - Motor: `calcularNotaFaseAcceso` (4 ejercicios, 2 decimales cada uno, media a 3 decimales, ≥4; RD 534/2024 arts. 12 y 14) y `calcularSubidaNecesaria` (la subida mínima en una materia ya introducida, de 0,01 en 0,01; si ninguna suma, propone la de mayor coeficiente).
  - Lógica de interfaz sin DOM en `js/lib/entras-ui.mjs` (estado en URL con números a punto decimal, buscador, resultado, ranking de las 64 calculables por margen sobre la nota de corte; las de 2.º plazo/sin corte efectivo van aparte sin margen). DOM en `js/entras.js` (módulo ES) y `js/entras-ficha.js`.
  - `/calculadora`: `scripts/build-calculadora.mjs` (`--check`) genera tres bloques entre marcadores: formulario, guía SEO estática con ejemplo resuelto calculado por el propio motor, y FAQ visible + JSON-LD FAQPage (7 preguntas, mismas fuentes). La calculadora anterior (CFGS, Mayores de 25, historial) se conserva plegada en `<details id="calculadora-clasica">`. Canonical sigue en `/calculadora`; los parámetros no se indexan.
  - 68 fichas de notas de corte: bloque estático «Materias que ponderan…» (marcador `notas-corte-ponderan`) desde `data/entras-carrera.json` + mini calculadora; las 4 no calculables muestran «Ponderación pendiente de confirmar por la UMU» sin calcular. Las fichas siguen `noindex`.
  - Analítica: `js/lib/track.mjs` envía por `gtag`/`dataLayer` solo `entras_calcular`, `entras_ver_ranking` y `entras_clic_ficha`, con parámetros categóricos (nunca notas ni titulaciones). GA4 solo se carga si se aceptan cookies (Cloudflare Web Analytics no admite eventos personalizados).
  - **Test 20 de `ponderaciones.test.mjs`** ya no depende del estado de git (era una guardia de alcance de una tarea antigua): ahora comprueba que los archivos del módulo existen. La suite se ejecutó 3 veces seguidas con el árbol limpio: 162/162 siempre.
  - Límite conocido: los enlaces del ranking a `/notas-de-corte/<slug>` los pinta JS y esas fichas son `noindex`, así que no aportan enlazado interno al SEO.
- 2026-12-15 (cont. 2): **SEO de la rama de la calculadora, antes del merge** (mismos criterios del usuario).
  - **Notas de corte**: la marca `noindex` de las 68 fichas NO era del piloto, sino la decisión de consolidación del 2026-11-15 (Lote 0: páginas casi duplicadas, 0 rastreo). Ahora `notaCorteNoindex()` (`scripts/indexacion.mjs`) deja indexables las **38 fichas de cupo General de primer plazo** (fuente oficial `verified`, curso 2025-2026) y mantiene en `noindex` las **30 de 2.º plazo / opción no prioritaria de FP** (anotaciones del PDF que cambian el sentido de la cifra; 2 valen 5,000 = sin corte efectivo). Lista en `docs/contenido-pendiente.md`. Sitemap 110 → 148 URLs.
  - **Procedencia**: los 68 datos salen del PDF oficial de la UMU (curso 2025-2026) subido por el usuario el 2026-09-10; ese PDF NO está en el repo y `sourceUrl` es solo `https://www.um.es`. Pendiente: guardarlo en `data/fuentes/` con sha256.
  - **«Nota de corte 2026»**: no se usa. El curso 2025-2026 corresponde a la admisión de 2025; rotularlo «2026» sería falso. Las fichas indican «curso 2025-2026» en title, meta y cuerpo.
  - **Enlazado estático** (`scripts/notas-corte-ramas.mjs`, agrupación editorial por área de estudio, no dato oficial): las 68 fichas enlazadas en HTML crudo desde `/calculadora` y el hub (`curl`: 68 únicos en cada uno); cada ficha enlaza a 4 hermanas del área (2 anteriores y 2 siguientes por nota, circular: cada ficha recibe 4), a `/calculadora` y a `/ponderaciones`. Las de 2.º plazo se marcan «(2.º plazo)». `tests/notas-corte-enlazado.test.mjs`.
  - **Canonical**: `/calculadora?…` mantiene canonical y `og:url` en `https://miebau.es/calculadora` (comprobado en navegador); el sitemap no tiene URLs con parámetros ni `.html` (test).
- 2026-12-15 (cont. 3): **Notas de corte UMU 2026-2027** (rama `claude/miebau-notas-2026-27`, push tras cada commit).
  - **Fuentes**: `data/fuentes/um-notas-corte-definitivas-2026-2027.pdf` (sha256 en `data/fuentes/LEEME.md`; URL real `https://www.um.es/documents/d/estudios/notas-de-corte-definitivas-2026-2027-pdf`). El PDF de 2025-26 NO está: el histórico sigue en `data/notas-corte-2026.json` con la nota «fuente: PDF oficial UMU 2025-26, URL pendiente de localizar» (`sourceUrlEstado`).
  - **Cadena de datos**: `scripts/extraer-notas-corte-umu-2026-27.py --check` (PDF → `data/notas-corte-umu-2026-2027.json`) → `scripts/build-notas-corte-datos.mjs --check` (une con 2025-26 usando `data/mapeo-notas-corte-umu.json`, código→slug revisado fila a fila) → `data/notas-corte-umu.json`, que consumen fichas, hub, `build-entras-carrera.mjs` y la calculadora. Las anomalías se listan en `docs/notas-corte-anomalias-2026-27.md` y no se corrigen.
  - **Fichas**: nota 2026-27 principal, 2025-26 histórico, evolución («sube/baja X») con aviso si las anotaciones (S)/(NP) difieren entre cursos, y sección «Primer plazo y segundo plazo» (la UMU publica UNA cifra por titulación; la columna depende de la anotación (S)). Títulos «Nota de corte de X en la UMU 2026-2027» (abreviado solo si no cabe en 60). Calculadora y ranking comparan con 2026-27 (comparable = sin (S) ni (NP): 39 de 68).
  - **Premisa de la fusión de 2.º plazo**: no existían fichas separadas de 2.º plazo (cada titulación tenía UNA ficha) → **0 redirecciones**; `_redirects` sigue sin reglas. Las fichas con (S)/(NP) siguen `noindex` y fuera del sitemap (39 fichas indexables; sitemap 148 → 149). Hacer indexables las 68 es un cambio de una línea en `notaCorteNoindex` (`scripts/indexacion.mjs`) + sitemap: decisión pendiente del usuario.
  - **Hub**: tabla estática de 68 filas (nota 2026-27, 2025-26, evolución, enlace a ficha), ordenable con JS (`js/notas-de-corte.js`, opciones nuevas: nota 2025-26, mayor subida/bajada).
- 2026-12-15 (cont. 4): **Decisiones del usuario sobre las notas de corte 2026-27** (misma rama).
  1. **Las 68 fichas son indexables** (`notaCorteNoindex` solo exige fuente verificada) y están en el sitemap (178 URLs). Las anotaciones (S)/(NP) se explican en la ficha, no son motivo de noindex.
  2. **Sin tabla 1.º/2.º plazo ni «No publicada»**: la ficha muestra la nota 2026-27 tal cual la publica la UMU (`textoPdf`) y la leyenda literal del PDF («(S) Segundo Plazo», «(NP) Opción NO PRIORITARIA de Formación Profesional», «La nota de corte indicada corresponde a la última persona matriculada…»). No se interpreta más allá de la leyenda.
  3. **Evolución solo si** las anotaciones son iguales en ambos cursos **y** |diferencia| ≤ 2 (`evolucion.mostrar`, 52 de 68); si no: «Comparación no disponible: datos no homogéneos entre cursos». Revisión de las 7 titulaciones con salto > 2 en `docs/notas-corte-anomalias-2026-27.md`: no hay evidencia de filas desalineadas, pero no se puede confirmar sin el PDF 2025-26 (pendiente: contrastar esas 7 cifras a mano).

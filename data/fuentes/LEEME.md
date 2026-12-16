# data/fuentes · documentos oficiales originales

| Archivo | Qué es | Origen | SHA-256 |
|---|---|---|---|
| `um-est-modif-tabla-ponderac-pau-2027.pdf` | Certificado de la Secretaría General de la Universidad de Murcia: el Consejo de Gobierno de **25-09-2026** aprobó la «modificación de la tabla de ponderaciones de materias para PAU 2027» (anexo: 62 titulaciones × 26 materias). Firmado por el Secretario General el **29-09-2026** (VºBº del Rector, 30-09-2026). El acta de la sesión figuraba como pendiente de aprobación. | https://www.um.es/documents/d/estudios/est-modif-tabla-ponderac-pau-2027-pdf | `36bc2ac1863eae351f7771b2ff8a9999495b220336ebcf729d2f588facb4f045` |
| `um-notas-corte-definitivas-2026-2027.pdf` | «Notas de corte estudios de grado, curso **2026-2027**» (definitivas), Universidad de Murcia · Sección de Acceso, Admisión y Estudios de Grado. 1 página, 67 códigos / 68 entradas, 5 cupos. Fecha del PDF: 21-10-2026 (metadato `ModDate`; el texto no lleva fecha). Pie literal: «La nota de corte indicada corresponde a la última persona matriculada una vez finalizado el proceso de admisión.» | https://www.um.es/documents/d/estudios/notas-de-corte-definitivas-2026-2027-pdf | `9733d378be868b81ecc85c9e389c8bf20dd4f68310e41bf4e07016d436c6a19f` |

Notas al pie del anexo (texto literal del PDF, página 2):

- `(*) Centro adscrito, en Cartagena, consultar tasas`
- `(**) Centro adscrito, en Murcia, consultar tasas`

Los datos extraídos de estos documentos viven en `data/*.json` con su estado de verificación; los PDF no se modifican.

## Notas de corte 2025-2026 (sin PDF en el repo)

Los datos de `data/notas-corte-2026.json` (curso 2025-2026) salen del PDF oficial de la UMU «Notas de corte estudios de grado, curso 2025-2026», que el usuario subió el 2026-09-10. **No está en el repo y la URL exacta está pendiente de localizar** (`sourceUrlEstado: "pendiente_de_localizar"`; `sourceUrl` es solo el dominio). Cuando se consiga el PDF: guardarlo aquí, calcular su sha256 y rellenar `archivo`/`sha256` de la fuente `um-notas-corte-2025-2026`.

## Extracción de las notas de corte 2026-2027

`scripts/extraer-notas-corte-umu-2026-27.py` (`--check`) genera `data/notas-corte-umu-2026-2027.json` con todos los cupos tal cual figuran en el PDF (texto literal + valor + anotaciones) y una lista de `anomalias` del documento. Las erratas del PDF se listan, no se corrigen.

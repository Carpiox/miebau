# Notas de corte UMU 2026-2027: anomalías y observaciones

Fuente: PDF oficial de la UMU (`data/fuentes/um-notas-corte-definitivas-2026-2027.pdf`, sha256 `9733d378be868b81ecc85c9e389c8bf20dd4f68310e41bf4e07016d436c6a19f`). **Se listan; no se corrigen.** Las 7 anomalías del propio PDF las detecta `scripts/extraer-notas-corte-umu-2026-27.py` y están en `data/notas-corte-umu-2026-2027.json` (`anomalias`).

## Anomalías del PDF
1. Bellas Artes, cupo titulados: `7.3` con punto decimal (el resto usa coma). Se conserva literal; no se usa en el sitio (solo se publica el cupo general).
2. Estudios de Comunicación y Medios, cupo mayores de 25: `----` (4 guiones) en vez de `---`.
3. Filosofía, cupo general: `5(S)`, el valor mínimo posible; se trata como «sin corte efectivo» y no se compara en la calculadora.
4. Precisión decimal variable en el cupo general (1 decimal: 1 fila; 2 decimales: 15; 3 decimales: 50). El sitio muestra siempre 3 decimales (formato del resto de fichas); la columna «Tal como figura en el PDF» de cada ficha conserva el texto original.
5. Anotaciones con espacio (`7,47 (NP)`, 8 filas) y pegadas (`5,466(S)`, 21 filas).
6. Títulos en mayúsculas sin tilde: Bioquímica, Economía, Filosofía, Ingeniería en Informática (sic), Óptica y Optometría, Química.
7. Estudios de Comunicación y Medios lleva doble denominación castellano/inglés.
8. Código 262 (Traducción e Interpretación) tiene dos filas (Lengua B Inglés / Francés): 67 códigos, 68 titulaciones.
9. El PDF no lleva fecha en su texto; la fecha 2026-10-21 es el metadato ModDate.

## Variaciones interanuales superiores a 2 puntos (observaciones, no errores comprobados)
| Titulación | 2025-2026 | 2026-2027 | Diferencia | Mismas anotaciones |
|---|---|---|---|---|
| Grado en Relaciones Internacionales | 5,026 | 9,47 | 4,444 | no |
| Grado en Ingeniería Química | 6,77 | 9,684 | 2,914 | sí |
| Grado en Química | 7,068 | 9,38 | 2,312 | sí |
| Grado en Pedagogía | 5,618 | 7,915 | 2,297 | sí |
| Grado en Relaciones Laborales y Recursos Humanos | 5,456 | 7,59 | 2,134 | no |
| Grado en Traducción e Interpretación (Lengua B Inglés) | 9,742 | 6,614 | -3,128 | sí |
| Grado en Sociología | 9,2 | 5,762 | -3,438 | no |

No hay ninguna titulación con la misma nota en los dos cursos. Estas variaciones son grandes y conviene contrastarlas con la UMU antes de comunicarlas como tendencia, sobre todo las que cambian de plazo/anotaciones.

## Titulaciones cuyas anotaciones cambian entre cursos
| Titulación | 2025-2026 | 2026-2027 |
|---|---|---|
| Grado en Lengua y Literatura Españolas | — | NP |
| Grado en Administración y Dirección de Empresas | S | NP S |
| Grado en Bellas Artes | S | NP S |
| Grado en Ciencia y Tecnología de los Alimentos | S | — |
| Grado en Ciencia y Tecnología Geográficas | S NP | S |
| Grado en Ciencias Ambientales | S NP | S |
| Grado en Educación Infantil ISEN | S | NP S |
| Grado en Relaciones Internacionales | S | NP S |
| Grado en Relaciones Laborales y Recursos Humanos | S | NP S |
| Grado en Sociología | S NP | S |
| Grado en Terapia Ocupacional | S | NP |
| Grado en Turismo (Murcia) | S | — |

(S = segundo plazo; NP = opción no prioritaria de FP.) En estas la ficha avisa de que la diferencia no es una comparación limpia.

## Limitaciones de este conjunto
- El PDF 2025-2026 no está en el repositorio ni se ha localizado su URL: el histórico se mantiene desde `data/notas-corte-2026.json` con la nota «URL pendiente de localizar».
- La UMU publica **una** cifra por titulación y curso (la de la última persona matriculada); no hay una nota separada de primer y segundo plazo. La tabla de «Primer plazo y segundo plazo» de cada ficha coloca esa cifra en su columna según la anotación (S).

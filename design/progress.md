# Progreso del design loop — LEVEL

**v2 (2026-12-02):** Javier cambió la referencia a su imagen estilo «Sistema» (gold.png) y el personaje a silueta encapuchada. El ciclo v1 (Hades + pixel art) se descartó tras 6 rondas de la pieza 1.

| Pieza | Estado | Ronda | Brief | Sistema | Oficio | Brecha principal |
|---|---|---|---|---|---|---|
| 1 Base: marco, fondo, ventanas + medallón del cazador | **APROBADA** | 7 | PASS | PASS | PASS | — |
| 2 Progreso, multiplicadores, radar, estadísticas | **APROBADA** | 3 | PASS | PASS | PASS | — |
| 3 Hábitos, misiones, agregar | **APROBADA** | 9 | PASS | PASS | PASS | — |
| 4 Resto: heatmap, perfil, logros, contratos, login, avisos | **APROBADA** | 9 | PASS | PASS | PASS | — |

## Historial de brechas
- **v2 P1 R1** — SVG del cazador = clip-art → Javier eligió ilustraciones de ChatGPT. Colores de arquetipo repetidos → 15 tonos nuevos.
- **v2 P1 R3** — tarjeta de progreso contradictoria; Nv 35≈15 en gris; objetos como íconos de línea; esquinas baratas → arte nuevo t2–t4, objetos y medallones pintados.
- **v2 P1 R5** — Brief: PASS. Sistema: tracking del subtítulo, «Sin arquetipo» en Cinzel, borde del botón J. Oficio: el mapa de luminancia vuelve neón el interior en Nv 60/90; objetos ilegibles a 64 px; 4 tamaños en la ventana de estado.
- **v2 P1 R6/R7** — tinte por croma (capa oscura), Nv 90 repintado con llamas solo detrás → APROBADA. Pendientes menores para P2: punta brillante de la barra en violeta/dorado, franja de runas choca con los medallones.
- **v2 P2** — R1: radar diminuto (escala fija 38×), barras 1900/1800, mini tarjetas sin unidad. R2: brief+oficio PASS, sistema márgenes. R3: sistema PASS → APROBADA. «Año equiv.» era total÷6 → «PROMEDIO»; barras miden la siguiente meta (100/250/500/1000/2000…).
- **v2 P3** — emojis del usuario en monocromo del neón; borrar = bote de basura con aria-label; check 44 px; misiones con valores a la derecha y renovación diaria/semanal honesta. Sistema tardó por detalles (márgenes, cortes de esquina de distinto tamaño, fuente de la nota). Bug de 2 columnas en pantallas >520 px corregido. Logros en inglés → español. APROBADA.
- **v2 P4** — R1: sin banner de nivel, emojis como íconos, logro contradictorio. R2: captura de la revelación a media animación. R3: oficio PASS; leyenda del heatmap, contrato cumplido con penalización, dos tipos de títulos. R4: aviso de misión fallida plano, «Rango S» como título, LEVEL descentrado en login/carga, --danger 4.48:1 → token a #ff5f6d.
- **v2 P4** — R5–R9: momento de contrato fallido, logros bloqueados compactos con condición, «Registro de misiones» → «Contratos», tiempo como días transcurridos, rango con siguiente meta, correcciones de género. APROBADA (brief R9, sistema R8, oficio R8).

**Estado final (2026-12-02):** las 4 piezas aprobadas por los 3 críticos. Sin commit ni push; esperando a Javier.

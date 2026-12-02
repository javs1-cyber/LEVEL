# design-system.md — LEVEL (v2 «Sistema»)

Tema: **la ventana del Sistema**. Fondo carbón, cromo neón de un solo tono y brillos. Lo central es un
medallón con el cazador encapuchado. **El tono del neón es el color del arquetipo** y cambia toda la app.

## Color (tokens en `:root`; ningún hex suelto dentro de componentes)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#1d1d25` | fondo de escena (más retícula hex, círculos y viñeta) |
| `--bg-deep` | `#15151b` | viñeta, fondos de pistas |
| `--panel` | `rgb(32 30 42 / .86)` | ventanas |
| `--panel-2` | `#2a2737` | campos, pistas de barra, filas |
| `--neon` | color del arquetipo · por defecto `#9d6bff` | bordes, brillos, barras, radar, íconos |
| `--neon-hi` | `color-mix(in srgb, var(--neon) 45%, white)` | texto brillante, punta de barras, ojos |
| `--neon-lo` | `color-mix(in srgb, var(--neon) 35%, var(--bg))` | líneas tenues, retícula, anillos interiores |
| `--glow` | `0 0 12px color-mix(in srgb, var(--neon) 55%, transparent)` | resplandor estándar |
| `--text` | `#f1eefa` | texto principal |
| `--dust` | `#a7a2bb` | texto secundario (≥ 4.5:1 sobre `--panel`) |
| `--danger` | `#ff5f6d` | vida, error, borrar (única excepción cálida) |
| `--ok` | `#8fe3cf` | estado sincronizado |

- Los colores de los arquetipos son los de `ARCHETYPE_COLORS` en la app. Al fijarse el arquetipo,
  `--neon` toma ese color.
- Las categorías NO llevan color propio en la interfaz: se distinguen por ícono SVG y etiqueta. Barras y
  radar van en `--neon`.

## Tipografía (Google Fonts, `display=swap`)

- **Display: Cinzel 700.** Solo para el título de pantalla («LEVEL»), el número de nivel y el nombre del
  arquetipo. Va en mayúsculas, con degradado `--neon-hi` → `--neon` y `text-shadow` de brillo.
- **Interfaz: Rajdhani 600/700.** También para nombres de elementos (hábitos, misiones, contratos,
  títulos, logros) en mayúsculas y minúsculas; sus descripciones van en Inter. Etiquetas en mayúsculas con `letter-spacing: .08em`, valores y botones.
  Las cifras con `tabular-nums`.
- **Cuerpo: Inter 400/500.** Notas, descripciones y formularios.
- La escala tiene solo estos tamaños: 12 · 14 · 16 · 20 · 28 · 44 px.

## Forma

- **Ventana:**
  - Esquinas recortadas de 10 px (`clip-path`).
  - Borde de 1 px en `--neon` al 70 %, con `--glow` por fuera. Como `clip-path` recorta la sombra, el brillo
    va en un pseudo-elemento.
  - Fondo `--panel`.
  - Un remate: corchetes de esquina en `--neon-hi`, «•••» arriba a la derecha o una barra de encabezado.
- **Marco de pantalla:**
  - Doble línea fina en los bordes de la app.
  - Franja de glifos o runas arriba y en los laterales, en `--neon-lo`.
  - Medallones en las esquinas superiores.
- **Barra de progreso:** pista `--panel-2` con contorno de 1 px en `--neon-lo`. Relleno en degradado de
  `--neon-lo` a `--neon` a `--neon-hi`, con brillo en la punta.
- **Íconos:** SVG de trazo de 1.75 px en `--neon-hi`. Excepciones de estado: íconos de pestañas
  inactivas, el de borrar y los de elementos bloqueados (candado de logros/títulos) van en `--dust`
  (el de borrar pasa a `--danger` al presionar). Los emojis solo aparecen como íconos que el usuario
  elige para sus hábitos.

## Estados y llamadas a la acción

- **CTA principal** («Agregar hábito», «¡Reclamar!»): relleno en degradado `--neon-hi` → `--neon`, texto
  `--bg-deep`. Es el único relleno neón sólido permitido además de los estados de abajo.
- **Hecho/seleccionado** (casilla marcada, chip activo): relleno sólido `--neon-hi` con el glifo en
  `--bg-deep` (check), más brillo.
- **Glifos mínimos de control** (flecha de un select, rombo marcador de pestaña activa): pueden ser formas
  rellenas pequeñas en `--neon-hi`. La regla de trazo de 1.75 px aplica a los íconos SVG de contenido.

## Interacción

- Áreas táctiles de ≥ 44×44 px en todo lo que se toca. El rombo de sincronización es solo un indicador.
- Foco visible con contorno de 2 px en `--neon-hi`.
- Al presionar: `transform: scale(.98)`. Transiciones de 150–220 ms con `ease-out`.
- Brillo extra solo en lo hecho, lo activo o lo reclamable.
- `prefers-reduced-motion`: sin partículas ni pulsos.

## Firma

El **medallón del cazador** va arriba de todo:
- Un círculo con doble anillo neón y trazos de circuito.
- Adentro, la silueta encapuchada en SVG con ojos que brillan en el color del arquetipo. Evoluciona en 5
  escalones de nivel.
- Afuera del anillo flotan los 2 objetos de las categorías del arquetipo.
- Junto al medallón van «NIVEL N», el título del nivel y la placa del arquetipo.

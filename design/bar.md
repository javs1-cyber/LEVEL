# bar.md — la vara de LEVEL (v2, 2026-12-02)

**Referencia de oro:** la imagen de Javier del habit tracker estilo «Sistema» (morado neón). Está en
`scratchpad/harness/ref/gold.png`. Los recortes `gold-top.png`, `gold-portrait.png` y `gold-bottom.png`
muestran detalles.

**Variante:** «System Status Window» en azul, en `ref/gold-blue.png`. Prueba que el mismo lenguaje funciona
en otro color: el neón cambia según el arquetipo.

Cada línea se comprueba mirando la captura, sin leer código.

1. **Un solo tono de neón.** Todo el cromo de la interfaz usa una sola familia de tono, la del arquetipo
   (violeta por defecto): bordes, brillos, títulos, barras, radar e íconos. La única excepción cálida es el
   rojo de peligro o vida. El fondo es carbón casi neutro (`#1c1c24`–`#24242c`), ni ciruela ni negro puro. Si
   hay datos pintados con 6 colores de categoría distintos, falla.
2. **El brillo es el material.** Los bordes son líneas finas (1–2 px) y claras, con un resplandor exterior
   suave del mismo tono. Los títulos grandes brillan. Las barras de progreso tienen relleno en degradado
   dentro del tono, con la punta delantera más clara y brillante, sobre una pista oscura con contorno de
   1 px.
3. **Ventanas del sistema.** Cada panel es oscuro y algo translúcido, con esquinas recortadas o muescas,
   borde neón fino y al menos un remate: corchetes en las esquinas, «•••» o una barra de encabezado. Toda la
   pantalla va dentro de un marco con una franja de runas o glifos en los bordes y medallones en las
   esquinas.
4. **Jerarquía de texto.**
   - El título de pantalla va en mayúsculas grandes, con degradado vertical (claro arriba, saturado abajo) y
     brillo.
   - Las etiquetas van en mayúsculas pequeñas claras.
   - Los valores tipo «450/500» van alineados a la derecha, con cifras tabulares.
   - Cada panel usa como máximo 3 tamaños de texto.
5. **El retrato es un medallón.**
   - Va en un círculo con doble anillo neón (uno grueso y uno fino) y trazos de circuito adentro.
   - La figura es una silueta encapuchada casi monocroma y oscura. Los únicos puntos de alto contraste son
     los ojos, que brillan en el color del arquetipo.
   - Los objetos flotan fuera del anillo.
6. **La evolución se ve en la silueta.**
   - Cada uno de los 5 escalones de nivel agrega un elemento visible a la figura: hombreras, cuello alto o
     capa, cuernos o corona o adorno de capucha, aura de llamas o partículas.
   - Las 2 categorías del arquetipo aportan cada una un objeto flotante que se reconoce como silueta: daga o
     espada, libro, orbe, martillo, estandarte o pluma.
   - Cambiar de arquetipo cambia el color de los ojos, del anillo y de todo el neón de la app.
7. **Atmósfera.** El fondo nunca es plano. Lleva una retícula hexagonal tenue, círculos mágicos o partículas
   con poca opacidad, y viñeta.

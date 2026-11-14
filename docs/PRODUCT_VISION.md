# Visión de producto

## Misión

Diseñar e implementar, desde un repositorio vacío, el "engineering notebook"
definitivo: un entorno profesional, extensible y de alto rendimiento para
autoría de documentos científicos y cómputo de ingeniería. Es un producto real
de largo plazo, no una demo, landing page, prototipo ni MVP descartable.

## A quién sirve

Estudiantes, ingenieros, científicos, investigadores y profesores que
necesitan: escribir documentos técnicos profesionales, crear y manipular
ecuaciones matemáticas, hacer cálculo numérico y simbólico, diseñar diagramas
de ingeniería, crear gráficos científicos interactivos, organizar
conocimiento, importar datos experimentales, simular, construir calculadoras
de ingeniería reutilizables y publicar reportes científicos profesionales.

## Referencias combinadas (sin copiar su interfaz)

Microsoft Word, Microsoft Excel, PTC Mathcad, Wolfram Mathematica, MATLAB,
Overleaf, GeoGebra, Obsidian, Visual Studio Code, Autodesk Fusion, KiCad.

La innovación central: un documento de ingeniería vivo donde ecuaciones,
variables, datasets, gráficos, diagramas y modelos físicos comparten
información y se actualizan de forma consistente. Una resistencia es un
componente eléctrico semántico, no solo un dibujo. Una fuerza tiene magnitud,
dirección, punto de aplicación y unidades. Un gráfico está conectado a
expresiones matemáticas o datasets reales. Un diagrama mecánico puede
representar un sistema físico real.

## Principios no negociables

1. Local-first y capaz de funcionar offline.
2. Mismo formato de documento en todas las plataformas.
3. Funcionalidad independiente del hardware siempre que sea físicamente posible.
4. Sin GPU dedicada obligatoria.
5. Sin servicio en la nube ni cuenta obligatoria.
6. Sin reducciones silenciosas de precisión computacional.
7. Formato de archivo abierto, versionado y documentado.
8. Arquitectura modular y extensible.
9. UX de calidad profesional de escritorio.
10. Productividad orientada a teclado.
11. Accesible por diseño.
12. Cálculos verificables científicamente.
13. Resultados reproducibles.
14. Sin funcionalidad falsa o decorativa.
15. Sin dependencias innecesarias.
16. Sin pérdida de datos.
17. Sin integración de IA obligatoria.
18. Presupuestos de rendimiento desde el primer milestone.

El software debe seguir siendo útil en una laptop vieja de gama baja y a la
vez aprovechar estaciones de trabajo potentes o servidores headless. El
hardware debe afectar principalmente el tiempo de ejecución y el tamaño
máximo de problema abordable, no la compatibilidad de documentos ni las
capacidades científicas disponibles.

## Fuera de alcance (por ahora)

- Simulación FEA/CFD/TCAD propia y validada desde cero: se evaluará
  integración con solvers externos validados cuando sea viable: ver
  [docs/ROADMAP.md](ROADMAP.md) M16–M17.
- Colaboración en tiempo real multiusuario.
- Cualquier forma de IA generativa obligatoria dentro del producto.
- Branding y nombre final del producto (se usa "Engineering Notebook" como
  working title).

## Ejemplos de referencia (casos de integración, no el producto completo)

- **Ejemplo A**: circuito RC — explicación científica, esquemático editable,
  variables de R y C, ecuación de constante de tiempo, gráfico de respuesta
  de voltaje, resultados con unidades, actualización reactiva.
- **Ejemplo B**: viga simplemente apoyada — dibujo técnico, diagrama de cuerpo
  libre, longitud y carga editables, ecuaciones de equilibrio, reacciones,
  diagramas de corte y momento, validación contra solución analítica.
- **Ejemplo C**: reporte de laboratorio profesional — portada, resumen,
  teoría, derivaciones, tabla de datos experimentales, gráfico con barras de
  error, pies de figura, referencias cruzadas, bibliografía, exportación a PDF.

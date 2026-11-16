# Perfiles de publicación

**Estado: no implementado.** Este documento fija el contrato para que
nadie anuncie compatibilidad con una norma antes de validarla.

## Qué es un perfil

Un perfil de publicación es el conjunto verificable de reglas que un
documento debe cumplir para un destino concreto (revista, congreso,
universidad, norma). Es distinto de una **plantilla** (DOCUMENT_DESIGN.md):

| | Plantilla | Perfil de publicación |
|---|---|---|
| Qué da | Estructura inicial (secciones, tablas) | Reglas de formato y contenido |
| Cuándo actúa | Al crear el documento | Siempre: diseño, validación, exportación |
| Afirmación | Ninguna sobre normas | "Cumple X" solo tras validación |

## Contenido de un perfil (diseño)

- **Página**: tamaño, márgenes, columnas, encabezados y pies.
- **Tipografía**: familias, tamaños y espaciado por tipo de bloque.
- **Numeración**: secciones, ecuaciones, figuras, tablas; formato de
  referencias cruzadas.
- **Citas y bibliografía**: estilo (p. ej. IEEE, APA) con un motor de
  citas real.
- **Validador**: comprobaciones automáticas con mensajes accionables
  (p. ej. "la figura 3 no tiene leyenda").
- **Fuente oficial**: guía y versión contra las que se validó, y fecha.

## Regla de afirmación

Un perfil solo puede presentarse como "IEEE", "APA", el nombre de una
universidad u otra norma cuando:

1. Existen las capacidades que la norma exige (columnas, numeración,
   bibliografía, paginación real…).
2. Hay documentos de prueba exportados y comparados contra la plantilla o
   guía oficial, con la evidencia guardada en `docs/evidence/`.
3. La versión de la guía validada consta en el perfil.

Mientras tanto, la interfaz no muestra el perfil (igual que las
plantillas `planned`).

## Perfiles previstos

| Perfil | Requiere | Estado |
|---|---|---|
| Artículo IEEE (conferencia) | 2 columnas, ecuaciones numeradas, bibliografía IEEE, paginación | planeado |
| Tesis universitaria | paginación (M05), índices, portada, reglas de la institución | planeado |
| Reporte técnico (genérico) | numeración de secciones y figuras | planeado |

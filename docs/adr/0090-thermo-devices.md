# ADR-0090: Más equipos de termodinámica

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

La biblioteca Termodinámica (ADR-0016) tenía turbina, compresor, bomba,
intercambiador y válvula. A los diagramas de ciclos y de equipos de
flujo estable de un libro (Çengel–Boles, Moran–Shapiro) les faltaban
equipos comunes.

## Decisión

Seis figuras nuevas en `diagramLibraries/thermo.ts`, con trazo de libro y
la entrada a la izquierda: tobera (se angosta) y difusor (se abre), con
entrada y salida; cámara de mezcla, cámara de combustión (con llama),
cámara de evaporación instantánea (vertical, con el nivel de líquido) y
ventilador, con cuatro puntos de conexión. Van en la galería después de
la válvula. Solo dibujo, como el resto (ADR-0016).

## Consecuencias

- Prueba: `diagram-thermo.spec.ts` (galería con las nuevas, puntos de
  conexión).

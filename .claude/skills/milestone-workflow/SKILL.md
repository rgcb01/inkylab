---
name: milestone-workflow
description: Usar para planificar y ejecutar el desarrollo del proyecto en incrementos verificables, sin introducir regresiones. Define cómo dividir trabajo grande en hitos, cómo verificar cada hito antes de avanzar, y cómo tratar una regresión cuando aparece.
---

# Milestone Workflow

Esta skill define cómo avanza el desarrollo de un proyecto grande y de larga
duración sin acumular deuda ni regresiones silenciosas. Complementa a
[[writing-plans]] y [[executing-plans]] de Superpowers, pero añade el criterio
específico de "sin regresiones" para este software.

## Dividir en hitos

- Cada hito es un incremento que deja el software en un estado funcional y
  verificable de principio a fin, nunca "a medio construir" (p. ej. "guardar y
  recuperar documentos básicos" es un hito; "mitad del parser de fórmulas" no lo
  es).
- Un hito tiene criterios de aceptación explícitos y verificables, derivados de
  las skills de dominio relevantes (p. ej. un hito de diagramas cumple
  [[engineering-diagrams]] y [[engineering-qa]]).
- Preferir hitos pequeños y frecuentes sobre hitos grandes e infrecuentes: cuanto
  más pequeño el hito, más fácil detectar en cuál se introdujo una regresión.

## Verificar antes de avanzar

- Ningún hito se considera cerrado sin pasar su propia suite de pruebas (ver
  [[engineering-qa]]) y sin ejecutar también las pruebas de los hitos anteriores
  relevantes: avanzar nunca debe romper lo ya construido.
- Antes de empezar un hito nuevo, correr el benchmark de rendimiento relevante
  (ver [[performance-engineering]]) para tener una línea base con la que
  comparar al cerrarlo.
- Un hito que requiere cambiar el formato de archivo (ver
  [[local-first-architecture]]) debe incluir su migración y una prueba que abra
  un archivo generado por el hito anterior.

## Tratar una regresión

- Una regresión (algo que funcionaba y dejó de funcionar) se trata con prioridad
  sobre seguir avanzando en el hito actual: se reproduce primero con una prueba
  automatizada, y solo después se corrige (ver [[test-driven-development]] y
  [[systematic-debugging]]).
- Toda regresión corregida deja detrás una prueba permanente que la cubre, para
  que no pueda reaparecer en silencio.
- Si una regresión se originó por un hito ya "cerrado", eso es una señal de que
  los criterios de aceptación de ese hito eran insuficientes; se ajustan los
  criterios para hitos futuros similares.

## Checklist antes de cerrar un hito

1. ¿Los criterios de aceptación del hito están escritos y se verificaron todos?
2. ¿Las pruebas de hitos anteriores siguen pasando (no solo las del hito actual)?
3. ¿Se comparó el rendimiento contra la línea base previa al hito?
4. ¿Un archivo/documento generado antes de este hito sigue abriendo
   correctamente?
5. ¿Toda regresión detectada durante el hito tiene ya una prueba permanente que
   la cubre?

---
name: performance-engineering
description: Usar al tomar decisiones que afecten uso de RAM, CPU, tiempo de respuesta o escalabilidad con el tamaño del documento (número de páginas, objetos, fórmulas). Incluye cómo medir, qué presupuestos respetar y cómo evitar regresiones de rendimiento.
---

# Performance Engineering

Esta skill cubre el rendimiento del software como requisito de primera clase, no
como optimización posterior. Un editor de documentos de ingeniería debe seguir
siendo fluido con documentos grandes (cientos de páginas, miles de objetos,
fórmulas encadenadas).

## Presupuestos de rendimiento

- Definir y mantener presupuestos explícitos y medibles, por ejemplo:
  - Tiempo de respuesta a input de teclado/mouse: debe sentirse instantáneo
    (objetivo de referencia: <100ms de la acción al feedback visual).
  - Tiempo de apertura de un documento de referencia (definir tamaño "grande"
    concreto para este proyecto) y de guardado.
  - Uso de memoria proporcional al contenido visible más un margen acotado para
    contenido fuera de vista, no proporcional a todo el historial de undo.
- Cualquier feature nueva que pueda degradar estos presupuestos se mide antes de
  mergear, no se asume que "está bien".

## Escalabilidad con el tamaño del documento

- Nunca recorrer ni re-renderizar el documento completo por una edición local:
  usar invalidación incremental (solo se recalcula/re-renderiza lo que cambió y
  lo que depende de ello).
- Virtualizar el renderizado: solo se dibuja el contenido visible (o cercano al
  viewport), igual que un editor de código grande no renderiza miles de líneas
  fuera de pantalla.
- El historial de undo/redo no debe crecer sin límite en memoria: definir una
  política de poda o compactación explícita.

## Medición, no intuición

- Toda afirmación de rendimiento se respalda con un benchmark reproducible, no
  con "se siente rápido". Los benchmarks viven en el repositorio y se pueden
  re-ejecutar.
- Perfilar antes de optimizar: identificar el cuello de botella real (CPU,
  memoria, I/O, layout/render) en vez de optimizar la primera función sospechosa.
- Las regresiones de rendimiento se tratan como bugs: si un benchmark empeora de
  forma significativa respecto a una versión anterior, se investiga antes de
  continuar (ver [[milestone-workflow]]).

## Checklist antes de dar por terminada una feature con impacto en rendimiento

1. ¿Existe un benchmark reproducible para el escenario afectado?
2. ¿La operación es incremental (no reprocesa todo el documento) cuando el tamaño
   del documento crece?
3. ¿El uso de memoria se mantiene acotado para documentos grandes?
4. ¿Se perfiló el cambio antes de optimizar, en vez de adivinar el cuello de
   botella?
5. ¿Se comparó contra la versión anterior para descartar una regresión?

---
name: scientific-computing
description: Usar en cualquier tarea que involucre cálculos numéricos, unidades físicas, solvers, fórmulas o validación de resultados científicos/ingenieriles dentro del documento. Prioriza precisión y corrección demostrable sobre velocidad de implementación.
---

# Scientific Computing

Esta skill cubre todo el cálculo numérico embebido en el documento: evaluación de
fórmulas, manejo de unidades, solvers y la validación de que los resultados son
correctos. Un error aquí no es un bug visual, es un resultado de ingeniería
incorrecto que el usuario puede usar para tomar decisiones reales.

## Precisión numérica

- Usar siempre el tipo numérico más preciso disponible para el dominio (doble
  precisión como mínimo; considerar aritmética racional/simbólica cuando el
  dominio lo requiera, p. ej. para evitar errores acumulados en cálculos
  encadenados).
- Nunca comparar flotantes con `==`; usar tolerancias explícitas y documentadas.
- Toda operación que pueda perder precisión (redondeo, conversión de tipo,
  truncamiento) debe ser explícita en el código y, si afecta al resultado
  mostrado, visible para el usuario (p. ej. indicador de redondeo).

## Unidades físicas

- Todo valor numérico con significado físico lleva su unidad adjunta en el modelo
  de datos, nunca como convención implícita ("se asume que está en metros").
- Las conversiones de unidades son explícitas y pasan por una sola fuente de
  verdad (tabla/registro de unidades), nunca factores de conversión hardcodeados
  en múltiples lugares.
- Las operaciones entre magnitudes con unidades incompatibles deben fallar de
  forma clara y temprana (en tiempo de evaluación de la fórmula), no producir un
  número silenciosamente incorrecto.

## Solvers

- Todo solver numérico (iterativo, de raíces, de sistemas de ecuaciones, etc.)
  debe exponer: criterio de convergencia, número máximo de iteraciones, y el
  estado final (convergió / no convergió / inestable). Nunca devolver un
  resultado sin indicar si es confiable.
- Los solvers deben ser deterministas para la misma entrada (misma semilla si hay
  aleatoriedad) para que los documentos sean reproducibles.
- Casos límite (división por cero, matrices singulares, dominios fuera de rango)
  se detectan explícitamente y se comunican al usuario, nunca se dejan propagar
  como `NaN`/`Infinity` silenciosos en el documento.

## Validación de resultados

- Cada fórmula o solver nuevo debe acompañarse de casos de prueba con resultado
  conocido analíticamente o verificado contra una fuente externa confiable (ver
  [[engineering-qa]]).
- Cuando exista una forma de verificación cruzada (p. ej. análisis dimensional,
  invariantes físicos, simetrías esperadas), implementarla como chequeo
  automático, no solo como comentario.
- Nunca "ajustar" un resultado para que "se vea razonable": si un resultado
  parece incorrecto, se investiga la causa raíz antes de continuar.

## Checklist antes de dar por terminado un cálculo

1. ¿Todo valor con significado físico tiene unidad explícita en el modelo?
2. ¿Las comparaciones numéricas usan tolerancias explícitas?
3. ¿El solver comunica su estado de convergencia, no solo un número?
4. ¿Hay al menos un caso de prueba con resultado conocido de antemano?
5. ¿Los casos límite (NaN, infinito, unidades incompatibles) producen un error
   claro en vez de un resultado silenciosamente incorrecto?

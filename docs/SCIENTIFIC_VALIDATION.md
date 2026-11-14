# Validación científica

Detalle operativo en skills [[scientific-computing]] y [[engineering-qa]].
Este documento fija cómo el proyecto demuestra, con evidencia, que sus
cálculos son correctos.

## Principio

Un resultado numérico o un diagrama incorrecto es un defecto crítico aunque
la interfaz funcione perfectamente. La corrección científica se demuestra,
no se asume.

## Método de validación

- Toda fórmula, unidad o solver se acompaña de casos de prueba con resultado
  esperado conocido de antemano: solución analítica cerrada, caso de
  referencia publicado, o verificación contra software independiente
  validado.
- Casos límite obligatorios: unidades incompatibles, división por cero,
  entradas fuera de dominio, no convergencia del solver, valores extremos,
  inestabilidad numérica.
- Cuando exista una verificación cruzada disponible (análisis dimensional,
  invariantes físicos, simetrías esperadas), se implementa como chequeo
  automático, no como comentario.
- Nunca se ajusta un resultado para que "se vea razonable"; un resultado
  sospechoso se investiga hasta encontrar la causa raíz.

## Ejemplos de referencia usados como casos de validación continua

- Circuito RC: constante de tiempo y respuesta de voltaje verificadas contra
  la solución analítica conocida.
- Viga simplemente apoyada: reacciones, corte y momento verificados contra
  las ecuaciones de equilibrio estándar.

## Reporte de confiabilidad de un resultado

Todo resultado computado debe poder inspeccionarse: entradas usadas,
unidades, dependencias, solver empleado, tolerancias y advertencias. Un
solver nunca devuelve solo un número; siempre indica si convergió, con qué
tolerancia y en cuántas iteraciones.

## Reproducibilidad

Mismos inputs (y misma semilla si hay aleatoriedad) deben producir siempre el
mismo resultado. Esto es un requisito de pruebas automatizadas, no solo una
aspiración.

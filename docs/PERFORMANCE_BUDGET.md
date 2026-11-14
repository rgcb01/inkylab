# Presupuesto de rendimiento

Detalle operativo en skill [[performance-engineering]]. Estos son objetivos
de ingeniería medibles, no afirmaciones de rendimiento ya alcanzado — se
registran mediciones reales a medida que existen en
[PROJECT_STATUS.md](PROJECT_STATUS.md).

## Máquina base de referencia

Laptop de gama baja equivalente a: dual-core antiguo, 4 GB RAM, gráficos
integrados. Toda medición de "cumple/no cumple" el presupuesto se hace contra
esta máquina base (o una comparable, documentando la diferencia real de
hardware usada si la base exacta no está disponible todavía).

## Objetivos iniciales

- Arranque en frío: menor a 3 segundos.
- Memoria de la aplicación en reposo: menor a 200 MB donde sea factible.
- Edición normal de documento: menor a 500 MB.
- Operaciones comunes de escritura/selección dentro de un presupuesto de
  frame de 16.7 ms donde sea factible.
- Edición responsiva mientras se ejecutan cómputos en background.
- Soportar documentos de estrés con 10,000 bloques.
- Sin GPU discreta requerida.
- Sin conexión a internet requerida para la funcionalidad core de escritorio.

## Metodología de medición

- Registrar: hardware real usado, sistema operativo, dataset/documento de
  prueba, metodología exacta y resultado medido — nunca una afirmación sin
  evidencia.
- Medir tanto el proceso de la aplicación como los procesos de WebView
  relevantes (Tauri).
- Benchmarks de regresión de rendimiento automatizados por milestone relevante
  (ver skill `milestone-workflow`: comparar contra la línea base del hito
  anterior antes de cerrar uno nuevo).

## Técnicas previstas

Carga diferida (lazy loading), layout incremental del documento, renderizado
consciente del viewport, evaluación incremental de dependencias, cachés
acotadas, presupuestos de memoria explícitos, serialización eficiente,
streaming para datasets grandes, cómputo en Web Workers / hilos nativos,
procesamiento paralelo opcional (evaluado solo cuando una medición lo
justifique), fallback de renderizado compatible con software, cancelación y
límites de recursos.

## Regla de oro

El mismo archivo nativo debe abrir en todos los perfiles de hardware
soportados. Si un cómputo excede los recursos disponibles, se da un
diagnóstico explícito y alternativas razonables — nunca se cambia el
significado científico del resultado en silencio.

# ADR-0007: Modelo de cálculo vivo — identidades, alcances, unidades y grafo

## Estado

Aceptado (2026-11-17, por el usuario). Propuesto el 2026-11-16. Todavía no
hay código: la primera porción de M08 lo implementa. Queda abierto dentro
de la decisión: crate de unidades existente frente a implementación propia
(se evalúa como en ADR-0005 antes de escribir código de unidades).

## Contexto

Documento maestro §03: separar notación, definición de variables,
expresión evaluable, ecuación a resolver y salida; alcances global /
público / privado separados de la mutabilidad; grafo reactivo que recalcula
solo los descendientes afectados; unidades nativas y diagnósticos. Hoy
existe un evaluador aritmético en Rust (ADR-0005) y un bloque de cálculo
que evalúa expresiones aisladas, sin variables.

## Decisión

1. **Todo en el core de Rust** (ADR-0001): parser, unidades, resolución de
   nombres, grafo y evaluación. El frontend solo muestra y edita.
2. **Identidad estable**: cada definición tiene un ID persistente
   (independiente de su nombre y de su posición). Las referencias se
   guardan **por ID**; el nombre es presentación. Renombrar o mover no
   reasigna nada en silencio.
3. **Alcances**: un árbol de ámbitos (proyecto → cuaderno → capítulo →
   página → bloque). Visibilidad `global | pública | privada` y mutabilidad
   (`constante | variable`) son atributos independientes. Resolución de un
   nombre: el ámbito más interno visible gana (sombreado permitido) y el
   inspector muestra qué definición se usó y desde dónde. Referencia
   calificada explícita (p. ej. `capA.V`) para desambiguar. Una referencia
   nunca atraviesa un ámbito privado ajeno.
4. **Definición frente a ecuación**: `:=` define; `=` muestra o compara
   (evalúa y presenta el resultado). Una ecuación impresa (bloque de
   ecuación de M07) no se ejecuta sin intención explícita.
5. **Grafo**: dirigido y acíclico, nodos = definiciones y resultados. Un
   cambio invalida a sus descendientes (estado *obsoleto*) y recalcula solo
   esos, en orden topológico. Un ciclo es un diagnóstico, no un bucle; los
   sistemas simultáneos intencionales se declaran como sistema y van a un
   solver. Estados: pendiente, obsoleto, válido, inválido (tokens `--sci-*`
   ya existentes). Cálculos caros: manual o diferido, cancelables.
6. **Unidades**: magnitud con dimensión (7 base SI) almacenada en SI y
   presentada en la unidad elegida; prefijos; temperaturas absolutas frente
   a diferencias; incompatibilidad dimensional = diagnóstico. Evaluar crates
   existentes frente a una implementación propia, como en ADR-0005.
7. **Precisión**: el valor guardado no depende del formato mostrado; se
   distingue exacto de aproximado.

## Prueba de aceptación (del documento maestro)

Dos capítulos con V y R repetidos producen resultados independientes;
modificar una global actualiza solo sus dependientes; una unidad
incompatible genera diagnóstico; guardar, cerrar y reabrir conserva las
referencias.

## Dependencias

Los alcances por capítulo necesitan la jerarquía de ADR-0008. Una primera
porción puede trabajar con un solo ámbito (el documento) y bloques
privados, sin bloquearse en el formato de proyecto.

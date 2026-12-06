# Puntos de unión en el esquemático de circuitos — diseño corto

**Milestone**: M13 (ingeniería eléctrica), ADR-0014. Quinta porción.

## Intención y por qué

El usuario trajo una colección de circuitos de referencia (serie, paralelo,
mixtos, redes delta) para entender qué le falta al editor para dibujarlos
"fácil y con complejidad". Hallazgo clave: nada impide hoy cablear dos o más
cables a la misma terminal de un componente (una rama en paralelo ya es
mecánicamente posible), pero el render no distingue visualmente ese caso de
dos cables que solo se cruzan sin tocarse — exactamente la ambigüedad que la
convención real de esquemáticos (IEEE 315 / ANSI Y32.2) resuelve con un punto
relleno donde se juntan tres o más conductores. Es un hueco de corrección/
legibilidad del editor, no una pieza nueva de dominio — y, siguiendo la
prioridad permanente del usuario de lo visual por delante del cálculo, se
ataca antes de sumar componentes nuevos (capacitor, inductor, fuente CA,
tierra) o profundizar el solver hacia topologías no serie.

## Goals

- Cualquier terminal referenciada por 2 o más `WireShape` (`from`/`to`) dibuja
  un punto relleno en su posición real (`terminalsOf()`), siempre visible (no
  solo en modo "Cable").
- Una terminal con exactamente 1 cable (el único caso ya soportado hoy, malla
  serie) no dibuja nada — sin regresión visual para lo que ya existe.
- El punto sigue a la terminal a través de rotación/arrastre/snapping, porque
  se deriva en cada render de la misma `terminalsOf()` que ya usa todo lo
  demás — nunca una coordenada propia guardada.
- Aparece/desaparece en vivo al agregar/borrar cables.
- Decorativo (`aria-hidden="true"`): no es una forma nueva en `components`, no
  es enfocable ni seleccionable — el lector de pantalla ya tiene la
  conectividad real vía los `aria-label` de cable (cuarta porción).
- Prueba E2E nueva en `circuit.spec.ts`: 3 cables a la misma terminal dibuja
  un punto; 1 cable no dibuja nada; borrar hasta quedar en 1 cable lo quita.

## Non-goals (explícitamente fuera de esta porción)

- Rótulos de nodo ("A", "B" de las imágenes de referencia) — decisión y
  porción propias.
- Componentes nuevos (capacitor, inductor, fuente CA, tierra) — porción(es)
  siguientes, ver conversación en sesión.
- Cualquier cambio al solver o a `solve_series`: una terminal con 2+ cables ya
  es "grado de nodo > 2", que el solver YA diagnostica explícitamente como
  rama paralela no resuelta (`ADR-0014 §Segunda porción`). Esta porción solo
  hace que ese caso, ya diagnosticado, se pueda DIBUJAR sin ambigüedad.
- Detectar que dos cables SIN compartir terminal se crucen visualmente en
  pantalla (un cable con un waypoint que pasa por encima de otro cable no
  relacionado). La conectividad de este motor siempre se define por
  referencia a terminal, nunca por proximidad en pantalla (mismo principio
  que el resto del esquemático) — ese caso ya es ambiguo hoy mismo tipo de
  hueco que "cable difícil de clickear" (primera porción, diferido), no algo
  que este punto de unión deba resolver.

## Anti-goals

- Nunca dibujar un punto en una terminal con un solo cable o sin cables — el
  punto es exclusivamente la señal de "aquí se juntan 3+ conductores", igual
  que en un esquemático real; dibujarlo siempre sería ruido visual sin
  significado (CLAUDE.md: nada de funcionalidad decorativa sin sentido).

## Constraints

- Puro derivado de render, cero cambio de esquema/atributo, cero migración.
- Estándar IEEE 315 / ANSI Y32.2 (mismo ya usado para resistencia/fuente).
- Mismo color/tinta del documento que el resto del esquemático (sin color
  decorativo nuevo).

## Approach

Una sola forma considerada y elegida en conversación (confirmada con el
usuario frente a la alternativa de sumar el capacitor en la misma porción,
descartada por mezclar un arreglo de corrección con una pieza nueva): en
`renderShapes()`, antes de dibujar los cables, contar cuántas veces aparece
cada `{componentId, terminal}` entre todos los `from`/`to` de
`shapes.filter(kind === "wire")`. Por cada clave con cuenta ≥ 2, dibujar un
`<circle>` en el punto real de esa terminal (`terminalsOf(component)[terminal]`),
radio pequeño y fijo (propuesta: `r = 3`, claramente menor que las manijas de
terminal de modo "Cable", `r = 5`, para no confundir los dos elementos),
relleno sólido, `aria-hidden="true"`, clase propia (p. ej.
`circuit-junction-dot`) para estilarlo con la tinta del documento.

## Lo que queda al implementador (vía el plan)

- Nombre exacto de la función/helper y dónde exactamente se inserta en el
  orden de pintado de `renderShapes()` (antes o después de los cables —
  conviene antes, para que el trazo del cable quede encima del punto, igual
  que un esquemático real dibuja la unión bajo el trazo).
- Valor final de `r` si al implementarlo 3 se ve desproporcionado contra el
  stroke-width real de un cable (mismo tipo de ajuste empírico que
  `SNAP_RADIUS`/radio de manija en porciones anteriores).
- Casos de prueba E2E exactos (nombres, aserciones) — el plan los fija con el
  mismo rigor de TDD que las porciones anteriores.

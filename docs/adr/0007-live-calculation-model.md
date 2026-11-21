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

## Primera porción implementada (2026-11-18)

- **Un ámbito, el documento.** `crates/engineering-core/src/sheet.rs`:
  cada bloque es expresión o definición `nombre := expr`; grafo por
  nombres, orden topológico iterativo (Kahn), ciclos con el ciclo real de
  cada bloque, duplicados, no definidas, reservadas y dependencias con
  error como diagnósticos del bloque (es/en). Comando `evaluate_sheet`.
- **Identidad**: cada bloque tiene id estable (`data-calc-id`, esquema 4).
  Las referencias se resuelven por nombre en cada evaluación; con un solo
  ámbito, renombrar o borrar una definición nunca reasigna en silencio
  (no hay otra a la que caer: un duplicado es error). Guardar las
  referencias por id llega con los alcances.
- **Recalcular solo lo afectado**: la evaluación del documento completo es
  determinista, así que lo que no depende del cambio no cambia (probado);
  `dependents_of` da el conjunto afectado para cuando haga falta evaluar
  por partes (documentos grandes, cálculos caros).
- **Expresiones** (`expression.rs`): árbol en vez de evaluar al vuelo;
  `^`, notación científica, `pi`, `e` y funciones de un argumento.
- **Mostrar**: 6 cifras significativas; el valor completo en el título y
  en el inspector (§7).
- Pendiente: sistemas simultáneos (estados pendiente/obsoleto visibles:
  ver sección propia más abajo).

## Unidades (§6) implementadas (2026-11-20)

`crates/engineering-core/src/units.rs`, sin crate externo (evaluado contra
`uom`/`dimensioned` — comprueban dimensiones en tiempo de compilación, no
sirven para una unidad que escribe el usuario en tiempo de ejecución — y
`rink-core` — unidades en tiempo de ejecución, pero con un parser propio
que reemplazaría el nuestro).

- **Dimensión**: los 7 exponentes base SI (`Dim`); magnitud = valor en SI
  coherentes + dimensión (`Quantity`). Multiplicar, dividir y elevar a
  potencia componen la dimensión; una potencia que no da exponentes
  enteros (`sqrt(2 m)`) es diagnóstico, no un número inventado.
- **Escribir una unidad**: pegada a un número (`4.7 kΩ`, `9.81 m/s^2`,
  `3 m^2`, `50 s^-1`); el exponente tras una unidad es solo de esa unidad.
  28 unidades con nombre (base, derivadas del SI con nombre propio, y de
  uso común fuera del SI: min, h, L, bar, eV, rad, deg) con los 20
  prefijos del SI. Normaliza el signo de ohmio (U+2126) a Ω.
- **Nombres sueltos**: una variable del documento gana a una unidad con el
  mismo nombre (`s := 3` hace que `s` dentro de esa expresión sea la
  variable, no el segundo); si no hay variable, es la unidad (`9.81
  m/s^2` sin que exista una variable `s`).
- **Diagnósticos**: sumar o restar dimensiones distintas, una función que
  solo admite valores sin unidades recibiendo unidades, un exponente con
  unidades, una potencia que no da exponentes enteros.
- **Mostrar**: unidad con nombre si la dimensión la tiene (N, J, W, V,
  Ω…), con el prefijo de ingeniería (potencias de 1000) que deja la
  mantisa entre 1 y 1000; si no, la composición en unidades base
  (`kg·m²/(s³·A)`, con paréntesis cuando el denominador tiene más de un
  factor — una forma sin paréntesis se lee mal, encontrado verificando el
  inspector en la app nativa). El valor guardado no depende de cómo se
  muestra (§7).
- Pendiente: temperaturas con cero desplazado (°C, °F), unidad elegida
  por quien escribe para mostrar un resultado, unidades imperiales.

## Alcances por capítulo (§3) implementados (2026-11-20)

Ahora que ADR-0008 tiene capítulos reales (ver ese ADR), `sheet.rs` los usa
como ámbito:

- **Un bloque pertenece a un capítulo** (`SheetBlock::scope`, un índice; 0
  = antes del primer capítulo o sin capítulos — el ámbito único de la
  porción anterior, probado que no cambia). **Privado por defecto**:
  visible solo desde su propio capítulo — el ámbito más interno gana, sin
  marcar nada, así dos capítulos pueden repetir un nombre (`V`, `R`) y dar
  resultados independientes: **la prueba de aceptación exacta del
  documento maestro**, probada (`two_chapters_with_the_same_names_are_independent`).
  **Global** (`SheetBlock::global`) lo hace visible desde cualquier
  capítulo sin definición local propia; un capítulo con su propia
  definición la usa igual, aunque exista una global del mismo nombre
  (sombreado, sin pedirlo). Dos definiciones que compiten por el mismo
  nombre desde el mismo punto (mismo capítulo, o globales de capítulos
  distintos) son `Duplicate`, el mismo diagnóstico de siempre.
- **Evaluación por índice, no por nombre**: cada bloque consulta solo el
  índice de su propio definidor resuelto (`resolved: HashMap<nombre,
  índice>`, calculado una vez por `build_graph`), nunca un mapa
  nombre→valor compartido — así un nombre privado repetido en dos
  capítulos nunca se confunde entre sí, ni por accidente de orden de
  evaluación.
- **Grafo compartido**: `evaluate_sheet` y `dependents_of` usan la misma
  construcción del grafo (`build_graph`), así ven exactamente la misma
  resolución de nombres.
- Pendiente (documento maestro): visibilidad "pública" intermedia (hoy
  solo privado/global) y referencia calificada explícita (`capA.V`) para
  nombrar un alcance que no es ni el propio ni un global único.

## Visibilidad pública y página (§3, cuarta porción) implementada (2026-11-21)

El documento maestro distingue tres niveles (§03): global (todo el
proyecto), pública (su capítulo propietario y sus descendientes) y privada
(un ámbito local elegido: página, subcapítulo o bloque). La porción
anterior solo tenía dos (lo que llamaba "privado" era, en los términos del
documento maestro, en realidad **pública**: visible en todo su capítulo).
Esta porción añade el tercer nivel reusando la única jerarquía que ya
existe bajo un capítulo — sus páginas conceptuales (ADR-0008) — en vez de
inventar subcapítulos que el producto todavía no tiene:

- **Un bloque pertenece también a una página** (`SheetBlock::page`, un
  índice dentro de su capítulo; 0 = antes de la primera marca de página o
  sin páginas — igual que `scope` con los capítulos). Solo importa para la
  visibilidad `Private`.
- **Tres niveles** (`sheet::Visibility`), del más amplio al más estrecho:
  `Global` (cualquier capítulo), `Public` (todo su capítulo, páginas
  incluidas — **el valor por defecto, el comportamiento exacto de antes de
  esta porción**, probado que no cambia: `documents_without_chapters_behave_exactly_as_before`
  y las pruebas de la porción anterior siguen pasando sin tocarlas) y
  `Private` (solo su propia página). Sin páginas, privada y pública dan el
  mismo resultado (`without_page_marks_private_and_public_behave_the_same`)
  — la misma idea que "un documento sin capítulos es un único capítulo".
- **Sombreado, no conflicto, entre niveles distintos**: una privada oculta
  a una pública del mismo nombre en su misma página, y una pública oculta a
  una global, sin pedirlo (`a_private_definition_shadows_a_public_one_in_its_own_page_without_conflict`).
  Solo compiten (`Duplicate`) dos definiciones del **mismo** nivel y mismo
  punto: misma página si son privadas, mismo capítulo si son públicas, o
  dos globales. Dos privadas del mismo nombre en páginas distintas del
  mismo capítulo son independientes, igual que dos capítulos.
- **Referencias por id** (§2): una referencia guardada a una privada que
  ya no es visible desde la página actual (se trasladó el bloque, o la
  privada) es "no definida", nunca una reasignación silenciosa — misma
  regla que con capítulos, extendida a página.
- **Interfaz**: la casilla "Global" del inspector se vuelve un desplegable
  de tres opciones (Privada/Pública/Global, `PropertiesInspector.svelte`);
  la insignia del bloque (antes solo "Global") muestra también "Privada"
  cuando aplica, y no se muestra para pública (el caso común).
- **Esquema 6** (migración 5 → 6): el atributo del cálculo pasa de
  `data-global="true"` a `data-visibility="private"|"global"` (ausente =
  pública, el valor por defecto); un archivo del esquema 5 con
  `data-global="true"` se lee como global, cualquier otro como pública —
  no hay que reescribir nada. Ver docs/FILE_FORMAT.md.
- Verificado con el núcleo real en la app nativa
  (`scripts/native-calculation-visibility-check.mjs`): una pública
  definida antes de una página nueva se sigue viendo desde ella (misma
  capítulo); marcarla Privada en el inspector la deja "no definida" desde
  esa otra página; volver a Pública la recupera.
- Pendiente (documento maestro): referencia calificada explícita
  (`capA.V`) para nombrar un alcance que no es ni el propio ni un global
  único; subcapítulos reales (hoy "pública" solo llega hasta las páginas,
  no hay más niveles bajo un capítulo).

## Referencia calificada explícita (§3, quinta porción) implementada (2026-11-21)

Último punto pendiente del backlog de ADR-0007: nombrar la pública de un
capítulo que no es ni el propio ni una global única, en vez de tener que
marcarla Global para que se vea desde fuera.

- **Sintaxis `capítulo.nombre`** (`expression.rs`): un punto pegado, sin
  espacios, entre dos nombres — se tokeniza como un único nombre opaco
  ("capA.V"), sin que el parser de expresiones conozca su significado;
  `sheet.rs` es quien lo interpreta al resolver. Un decimal (`3.5`) no
  cambia: solo un punto que sigue inmediatamente a un nombre (no a una
  cifra) y precede a otro nombre forma una referencia calificada.
- **El calificador es el título del capítulo**, SOLO cuando ese título es
  él solo un nombre válido (`is_valid_name`) — nunca una conversión
  inventada a partir de un título con espacios u otra puntuación: ese
  capítulo simplemente no se puede calificar hasta que se le dé un título
  de una sola palabra válida. Dos capítulos con el mismo título calificable
  hacen ambiguo ese calificador (mismo diagnóstico `UnknownChapter` que un
  calificador inexistente: "no corresponde a un único capítulo").
- **Solo alcanza la pública de ese capítulo**, nunca una privada suya (la
  visibilidad privada no se puede violar con una referencia, documento
  maestro §03) ni necesita alcanzar una global (ya se ve por su nombre
  solo, sin calificar — para eso no existe esta sintaxis).
- **Se resuelve de nuevo cada vez**, por calificador + nombre: no participa
  todavía de las referencias por id (§2) ni de ningún sombreado por
  página — queda documentado como pendiente para cuando haya un caso real
  que lo pida (p. ej. sobrevivir a que el capítulo cambie de título).
- Verificado con el núcleo real en la app nativa
  (`scripts/native-calculation-qualified-ref-check.mjs`): dos capítulos
  "EnsayoA"/"EnsayoB", cada uno con su propio `R`; `EnsayoB` define
  `total := EnsayoA.R + R` y da `14.7` (4.7 calificada + 10 propia);
  cambiar la fórmula a un capítulo inexistente (`NoExiste.R`) da el
  diagnóstico, no un valor inventado.
- Pendiente (documento maestro): subcapítulos reales (hoy solo hay
  capítulos planos — hereda la misma limitación de la visibilidad
  "pública"); mutabilidad `constante | variable`.

## Estados pendiente/obsoleto (§5) implementados (2026-11-20)

El núcleo recalcula rápido, pero el plugin espera `DEBOUNCE_MS` (150 ms,
`CalculationExtension.ts`) tras la última tecla antes de mandarle el
documento entero — una ventana real, no fingida, en la que el valor en
pantalla podría ya no ser el correcto:

- **Pendiente**: el bloque que se está editando, desde la primera tecla
  (antes incluso de que venza el debounce) y hasta que llega el resultado
  de la evaluación que lo cubre.
- **Obsoleto**: sus dependientes, transitivamente, según el último grafo
  conocido (`calculationResults.svelte.ts`, `markEdited`) — una
  aproximación del lado del cliente solo para este aviso visual; quien
  recalcula de verdad sigue siendo el núcleo.
- Ninguno de los dos cambia el TEXTO mostrado, solo color/subrayado
  (tokens `--document-accent` para pendiente, el nuevo
  `--document-outdated-text` para obsoleto — fijos, no los de tema oscuro
  `--sci-*`, que tienen valores claros pensados para fondo oscuro): un
  lector de pantalla no recibe un anuncio por cada tecla, solo cuando
  llega el resultado de verdad (`role="status"` solo cambia de contenido
  una vez por evaluación).
- Se limpian enteros en cuanto llega cualquier evaluación nueva (cubre
  todo el documento, nunca parcial).
- Verificado con el núcleo real (no simulado) en la app nativa
  (`scripts/native-calculation-pending-check.mjs`): justo tras una tecla,
  antes de que venza el debounce, el bloque editado ya se ve "pending" y
  su dependiente "stale"; capturas en `docs/screenshots/`.
- Pendiente: sistemas simultáneos (no forman parte de esta porción).

## Referencias por id (§2) implementadas (2026-11-20)

Hasta ahora un uso se resolvía por nombre en cada evaluación; esta porción
le añade identidad estable (`sheet.rs`, módulo `contract.rs` para lo que ya
era común con `expression.rs`):

- **`SheetBlock::refs`**: a qué id resolvió cada bloque cada nombre que usa,
  la última vez que se evaluó. No se guarda en el archivo — lo aprende y lo
  manda de vuelta el frontend (`CalculationExtension.ts`, `refsCache`, por
  editor), dura solo la sesión de edición.
- **Sobrevive a un renombrado o a un traslado**: si un nombre deja de
  resolver por sí solo (su definidor cambió de nombre, o el bloque se
  trasladó a otro punto del documento) pero el id guardado sigue siendo un
  definidor visible desde el mismo alcance, la referencia se evalúa igual
  con su valor — nunca "no definida" por el simple hecho de haber cambiado
  de nombre. El resultado dice qué nombre nuevo debería escribirse
  (`BlockResult::renamed`) y el frontend reescribe el texto solo
  (`applyRenames`), que dispara su propia reevaluación y queda estable.
- **Nunca una reasignación silenciosa**: si el id guardado ya no existe o ya
  no es visible desde el alcance actual (se borró, o el bloque se trasladó a
  un capítulo con su propia definición privada del mismo nombre), el
  resultado es "no definida" — **nunca** se cae a resolver por nombre y
  usar en su lugar una definición distinta que por casualidad comparte el
  nombre. Esto es justo lo que el documento maestro pedía evitar.
- Sin referencia guardada (bloque recién escrito, o documento recién
  abierto) se resuelve por nombre exactamente como antes: comportamiento
  idéntico al de las porciones anteriores, probado.
- Verificado con el núcleo real en la app nativa
  (`scripts/native-calculation-refs-check.mjs`): renombrar `R` a `Rload`
  deja `V` en `9.4` (nunca se rompe) y reescribe sola `V := Rload * 2`;
  captura en `docs/screenshots/calculation-refs-native.png`.
- Pendiente: persistir las referencias en el archivo (hoy solo duran la
  sesión de edición — cerrar y reabrir las vuelve a aprender por nombre);
  referencia calificada explícita (`capA.V`).

## Contratos mínimos del Core (ADR-0006) implementados (2026-11-20)

ADR-0006 pedía definir esto "junto con ADR-0007 (el primer servicio
científico compartido)", no como una reestructuración aparte:

- **`crates/engineering-core/src/contract.rs`**: un trait `Diagnostic`
  (`message(&self, lang) -> String`) que nombra lo que ya era común entre
  `expression::EvalError` y `sheet::SheetError` — el único motor real hoy.
  Sin inventar contratos de entrada/salida genéricos sin un segundo motor
  que confirme su forma (eso sería adivinar una abstracción, no nombrar una
  que ya existe): queda documentado como el patrón a seguir cuando llegue
  un motor nuevo (M13 electrónica, M14 mecánica, M15 numérico…).

## Prueba de aceptación (del documento maestro)

Dos capítulos con V y R repetidos producen resultados independientes;
modificar una global actualiza solo sus dependientes; una unidad
incompatible genera diagnóstico; guardar, cerrar y reabrir conserva las
referencias.

## Dependencias

Los alcances por capítulo necesitan la jerarquía de ADR-0008. Una primera
porción puede trabajar con un solo ámbito (el documento) y bloques
privados, sin bloquearse en el formato de proyecto.

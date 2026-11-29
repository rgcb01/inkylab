# ADR-0012: AST matemático de M07 — traductor LaTeX → `Expr`

## Estado

Aceptado e implementado (M07, continuación, 2026-11-28, commits
`4a48aca`…`433df94`).

## Contexto

M07 (autoría matemática) tiene ecuaciones reales con entrada visual
(MathLive, ADR-0004), inline y en bloque — pero el LaTeX que produce cada
ecuación es, hoy, un string opaco (`data-latex`): la app no sabe qué
variables usa ni si tiene una forma reconocible. El roadmap lista "AST
matemático" como parte pendiente de M07; el usuario pidió construirlo
ahora, con alcance máximo en vez de diferirlo.

M08 (motor de expresiones científicas, cerrado) ya construyó un AST real
en Rust para OTRO lenguaje: la sintaxis de texto plano de los bloques de
cálculo (`crates/engineering-core/src/expression.rs`, tipo `Expr` —
números, variables, unidades, `+ - * / ^`, funciones de un argumento).
ADR-0005 ya decidió, para ese lenguaje, no usar un evaluador de strings
genérico porque "el resto de M08 necesita un AST propio que el evaluador
pueda extender". Construir un segundo AST matemático paralelo para LaTeX
repetiría esa misma lógica (números, operadores, funciones, variables) en
una segunda estructura — justo lo que ADR-0001 prohíbe ("único lugar con
lógica científica", "nunca duplicar esa lógica").

Antes de diseñar la gramática, se verificó empíricamente (navegador de
desarrollo, `math-field` real de MathLive, nunca inventado) qué LaTeX
produce realmente el campo cuando alguien escribe una ecuación:

| Se escribe (ascii-math / teclado) | LaTeX real que queda guardado |
|---|---|
| `mc^2` (letras sueltas, sin espacios) | `mc^2` — **cada letra es una variable separada**, sin operador entre ellas |
| `pi` (como texto) | `\pi` (vía atajo del teclado; como texto plano literal queda `pi`, dos variables) |
| `2x` | `2x` (número y variable sin operador) |
| `a*b`, `(a+b)*c` | `a\cdot b`, `\left(a+b\right)\cdot c` — multiplicación explícita es `\cdot`, nunca `*` |
| `sqrt(x)` | `\sqrt{x}` (grupo `{}`, no paréntesis) |
| `sin(x)`, `cos(x)+sin(y)` | `\sin\left(x\right)`, `\cos\left(x\right)+\sin\left(y\right)` — el argumento de una función va envuelto en `\left(`/`\right)` |
| `log_10(x)` | `\log_{10}\left(x\right)` |
| `x_1^2` | `x_1^2` (subíndice de un solo carácter, sin llaves) |
| `F_net*2` | `F_{n}et\cdot2` — **`_` sin llaves solo toma el siguiente carácter**; el resto (`et`) queda como letras sueltas multiplicadas |
| `\sqrt[3]{x}`, `\frac{a}{b}`, `\pm` | se guardan literales tal cual (ya son LaTeX válido) |

Dos hallazgos determinan la gramática: (1) un subíndice sin llaves
(`v_0`) es un solo carácter — un subíndice de varias letras **requiere**
llaves (`v_{max}`), exactamente como LaTeX real, nunca como el lenguaje de
`expression.rs` (ahí un nombre siempre es una sola palabra, sin esta
regla); (2) letras adyacentes sin ningún operador son multiplicación
implícita de variables de una sola letra, no un nombre de varias letras
— lo opuesto a `expression.rs`, donde `Rtotal` es una sola variable. Son
dos convenciones distintas a propósito: notación física/matemática
(LaTeX) vs. nombres de ingeniería en un bloque de cálculo. Ninguna
reemplaza a la otra.

**Revisión (builder check)**: una primera versión de este ADR dejaba
siete puntos sin resolver que un implementador habría tenido que
adivinar (gramática de la raíz exponente/subíndice, tratamiento de `e`
como constante en `F_net*2`, producción de `\log_{10}`, convención de
nombre para letras griegas, arquitectura del tipo de error, un comando de
Tauri de referencia que ya no existe, y el contrato de `variables()` para
una ecuación). Las siete decisiones ya están resueltas abajo — ver
"Decisiones de diseño resueltas" — ninguna necesitaba al usuario: todas
se derivan de la convención ya existente en `expression.rs` o de LaTeX
real.

## Decisión

Un traductor `parse_latex(input) -> Result<LatexAst, LatexError>` en
`crates/engineering-core/src/math_latex.rs`, que **reutiliza el `Expr`,
`BinOp`, `Func`, `CONSTANTS` e `is_valid_name` ya existentes** de
`expression.rs` en vez de definir una segunda jerarquía de nodos.
`LatexAst` es `Expr(Expr)` o `Equation { lhs: Expr, rhs: Expr }` (una
ecuación con un solo `=` de nivel superior).

### Gramática (subconjunto deliberado, extensible)

```
ecuación      := expresión ('=' expresión)?
expresión     := término (('+' | '-') término)*
término       := factor ( ('\cdot' | '\times') factor
                         | '\div' factor
                         | factor                       -- implícito
                         )*
                 -- "factor" implícito solo si el siguiente token EMPIEZA
                 -- un factor (NÚMERO, NOMBRE, '\sqrt', '\frac', FUNC,
                 -- '(' o '\left(') y no es '+'/'-'.
factor        := unario
unario        := ('-' | '+') unario | potencia
potencia      := primario ('^' exponente)?
exponente     := grupo | NÚMERO-de-un-dígito | NOMBRE-de-un-token
primario      := NÚMERO
               | NOMBRE
               | '\sqrt' grupo
               | '\sqrt' '[' expresión ']' grupo        -- raíz n-ésima: x^(1/n)
               | '\frac' grupo grupo
               | FUNC_TRIG grupo_o_parén                 -- \sin \cos \tan \ln \exp
               | '\log' subíndice_10? grupo_o_parén       -- \log y \log_{10}: Func::Log10
               | ('(' | '\left(') expresión (')' | '\right)')
grupo         := '{' expresión '}'
grupo_o_parén := grupo | ('(' | '\left(') expresión (')' | '\right)')
subíndice_10  := '_' '{' '1' '0' '}'                      -- literal "10"; cualquier
                                                            -- otro subíndice en \log
                                                            -- es LatexError::Unsupported
NOMBRE        := (letra_ASCII | comando_griego) sufijo_subíndice?
sufijo_subíndice := '_' UNCARÁCTER | '_' '{' identificador '}'
identificador := (letra | cifra | '_')+                   -- sin backslash ni operadores
NÚMERO        := cifra+ ('.' cifra+)?                      -- sin notación científica
comando_griego := '\' letra+                               -- α…ω, A…Ω por nombre latino
```

- Un **comando** (`\sqrt`, `\frac`, `\cdot`, `\left`, `\alpha`, ...) se
  lexa como `\` seguido de la corrida máxima de letras ASCII — la regla
  estándar de TeX, no una convención propia.
- `\left` y `\right` se lexan como comandos normales; el único uso
  soportado en esta porción es inmediatamente antes de `(` o `)`
  respectivamente (con espacio opcional entre medio, igual que cualquier
  otro espacio entre tokens). Cualquier otro delimitador (`\left.`,
  `\left[`, ...) es `LatexError::Unsupported`.
- El exponente sin llaves toma exactamente **un token** (un dígito, una
  letra, o un comando como `\pi`) — la misma regla que ya aplica al
  subíndice (`x^10` es `x` elevado a `1`, seguido del dígito `0` como
  factor implícito siguiente; para elevar a `10` hace falta `x^{10}`,
  igual que en LaTeX real). Es la MISMA regla aplicada a ambos lados,
  no dos reglas distintas.
- `*` y `/` sueltos (ASCII, sin backslash) **no se aceptan**: MathLive
  nunca los escribe (siempre normaliza a `\cdot`/`\div`/`\frac`); si
  aparecen, es texto que no vino de este editor y se rechaza con
  `LatexError::Unsupported` en vez de adivinar qué querían decir.
- Sin encadenar `^` sin llaves (`2^3^2`): a diferencia del lenguaje de
  `expression.rs` (que sí lo permite, asociativo a la derecha), MathLive
  siempre anida un exponente de un exponente con llaves explícitas
  (`2^{3^2}`) — un `^` bien formado nunca deja un `^` suelto después,
  así que no hace falta soportar el caso encadenado sin llaves.
- El argumento de una función (`\sin`, `\log`, ...) siempre debe venir
  agrupado (`{...}` o paréntesis/`\left`-`\right`) — `\sin x` sin
  agrupar no es una forma que MathLive produzca y es un error de
  sintaxis explícito, no un caso adivinado.
- `\sqrt` sin corchete es `Func::Sqrt`; con `[n]` es la raíz n-ésima,
  traducida a `Bin(Pow, x, Bin(Div, Num(1), n))` (no hace falta una
  variante nueva de `Func`).

### Nombres: letras, griegas y constantes

- Una letra ASCII suelta es `Expr::Var("<letra>")` — igual que hoy.
- Un comando griego se traduce a **el carácter Unicode**, no al nombre
  ASCII del comando: `\omega` → `Var("ω")`, `\tau` → `Var("τ")`. Esto
  importa porque `expression.rs` ya acepta Unicode griego tecleado a
  mano en un bloque de cálculo (prueba `greek_and_underscore_names`,
  `ω_0`, `τ`) — si una ecuación con `\omega` resolviera a `Var("omega")`
  en vez de `Var("ω")`, nunca podría enlazarse con una variable `ω`
  escrita en un bloque de cálculo, rompiendo justo el objetivo de
  "Por qué" (compartir el mismo motor). `\pi` es la única excepción
  deliberada: se traduce a `Var("pi")` (el nombre ASCII), porque
  `CONSTANTS` ya resuelve `"pi"` como constante — no `"π"`.
- Una letra ASCII suelta que coincide con una constante reservada (`e`)
  se resuelve como esa constante, exactamente igual que en
  `expression.rs` (`is_reserved`/`constant()`) — es el mismo
  comportamiento ya existente, no un caso especial nuevo. Por eso
  `F_{n}et\cdot2` (el LaTeX real que queda al escribir `F_net*2`, ver
  tabla arriba) traduce a `F_n * e * t * 2`, con `e` como el número de
  Euler — intencional y consistente con el resto del core, no un bug;
  si alguien quiere la letra `e` como variable dentro de una ecuación
  LaTeX, tiene el mismo problema (y la misma solución, otro nombre) que
  ya existe hoy en un bloque de cálculo.
- Sin notación científica en el tokenizador de números de esta
  gramática (`NÚMERO` no lee una `e`/`E` de exponente como hace
  `expression.rs`): en LaTeX la notación científica se escribe con
  `\times10^{...}`, nunca pegada a los dígitos, así que una `e` después
  de un número siempre es la constante, nunca parte del número — sin
  esto, `4e2` sería ambiguo entre "400" y `4 \cdot e \cdot 2`.

### Explícitamente fuera de esta porción (`LatexError::Unsupported`)

- `\pm`, `\mp` — no son un valor evaluable único, necesitan separar en
  dos casos; eso es una característica nueva, no una traducción directa.
- Más de un `=` de nivel superior (`a=b=c`), matrices, integrales, sumas,
  límites, y cualquier comando LaTeX no listado arriba.
- Bases de logaritmo distintas de 10 (`\log_2 x`, o cualquier subíndice
  de `\log` que no sea literalmente `10`) — `Func` solo tiene `Log10`.
- Unidades dentro de una ecuación LaTeX (a diferencia del lenguaje de
  cálculo, aquí no se intenta reconocer `m`, `s`, etc. como unidad; son
  variables de una letra, igual que cualquier otra).
- `*`/`/` sueltos sin backslash, `\left`/`\right` con cualquier
  delimitador que no sea `(`/`)`, y `^` encadenado sin llaves — ver
  arriba.

### Decisiones de diseño resueltas (builder check)

1. **Tipo de error propio, no extender `EvalError`.** `EvalError` ya se
   compara exhaustivamente en varios sitios ajenos a LaTeX (`sheet.rs`,
   `plot.rs`, el trait `Diagnostic` de `contract.rs`, y la prueba
   `every_error_has_a_distinct_english_message`). Agregarle variantes
   solo-LaTeX obligaría a esos `match` ajenos a manejar casos que nunca
   pueden producir — ruido, no claridad. En su lugar:
   ```rust
   pub enum LatexError {
       /// Reenvía un error que ya conoce expression.rs tal cual
       /// (número mal formado, paréntesis sin cerrar, etc.).
       Expr(EvalError),
       /// Construcción LaTeX reconocida pero no soportada aún
       /// (\pm, matrices, ecuaciones encadenadas, base de log ≠ 10...).
       Unsupported(String),
       /// Un comando \xyz que no está en la lista soportada.
       UnknownCommand(String),
   }
   impl From<EvalError> for LatexError { ... }
   impl LatexError {
       pub fn message(&self, lang: Lang) -> String { /* delega a EvalError
           para Expr(e); mensajes propios, bilingües, para los otros dos */ }
   }
   ```
   Mensajes nuevos (ninguno se deja "por inventar" en la implementación):
   `Unsupported(s)` → ES `"«{s}» no está soportado todavía en una
   ecuación"` / EN `"'{s}' is not supported in an equation yet"`.
   `UnknownCommand(s)` → ES `"Comando LaTeX desconocido: «\{s}»"` / EN
   `"Unknown LaTeX command: '\{s}'"`.
2. **`variables()` de una ecuación**: `LatexAst::variables(&self) -> Vec<String>`
   — para `Expr(e)`, delega a `e.variables()`; para
   `Equation { lhs, rhs }`, es `lhs.variables()` seguido de
   `rhs.variables()`, deduplicado entre los dos lados (no solo dentro de
   cada uno), en orden de primera aparición empezando por `lhs`.
3. **Comando de Tauri**: la referencia original a `evaluate_expression`
   en el contexto de este ADR estaba desactualizada — ese comando ya no
   existe (quedó reemplazado por `evaluate_sheet`/`evaluate_plots`, que
   sí son el patrón real vigente en `app/src-tauri/src/lib.rs`: DTOs en
   `camelCase`, un campo `error: Option<String>`, mensajes ya
   localizados con `.message(lang)`). El comando nuevo sigue ESE patrón:
   ```rust
   #[derive(serde::Serialize)]
   #[serde(rename_all = "camelCase")]
   struct MathLatexResultDto {
       /// "expression" | "equation".
       kind: String,
       variables: Vec<String>,
       error: Option<String>,
   }
   #[tauri::command]
   fn parse_math_latex(latex: String, locale: Option<String>) -> MathLatexResultDto
   ```
   No se expone el árbol `Expr` interno a TypeScript (solo los hechos
   derivados que la UI necesita hoy: tipo y variables) — el árbol en sí
   queda en Rust, listo para que una porción futura lo evalúe de verdad.

## Por qué

- **Un solo AST matemático, no dos**: las ecuaciones quedan construidas
  sobre el mismo `Expr` que ya evalúa `expression.rs` — abre la puerta
  (porción futura, no esta) a que una ecuación como `V=I\cdot R` sea
  evaluable con el mismo motor que un bloque de cálculo, en vez de ser un
  árbol inerte que solo sirve para inspección. La convención de nombres
  griegos (arriba) está elegida específicamente para que ese enlace
  futuro funcione sin fricción.
- **Gramática acotada por evidencia real, no por lo que LaTeX permite en
  general**: MathLive puede producir construcciones mucho más amplias
  (matrices, cálculo); esta porción cubre exactamente lo que aparece al
  escribir ecuaciones algebraicas de ingeniería (el caso ya verificado:
  `x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}` sería `Unsupported` por el `\pm` —
  documentado, no silenciado).
- **Sin UI nueva en esta porción**: validar "¿esta ecuación es inválida?"
  contra un parser que todavía no entiende `\pm` o una matriz marcaría
  como error una ecuación perfectamente válida que MathLive renderiza
  bien — mostraría una señal falsa. Mejor exponer el traductor (comando
  de Tauri, probado de punta a punta) y decidir la integración visual
  (resaltar variables, enlazar al grafo de M09) en una porción futura,
  cuando el subconjunto soportado sea mayor y el "no reconocido" realmente
  signifique "no reconocido", no "parser incompleto".

## Consecuencias

- `math_latex.rs` no define tipos de nodo nuevos; solo tokeniza LaTeX y
  construye `Expr`. Cualquier extensión futura (unidades, más funciones,
  `\pm`) se hace en el mismo lugar que ya extiende `expression.rs`, sin
  tocar los `match` exhaustivos de `EvalError` en `sheet.rs`/`plot.rs`.
- Expuesto a la UI vía `parse_math_latex` (ver arriba) — sin
  reimplementarlo en TypeScript, sin comando simulado fuera de la app de
  escritorio.
- Pendiente, fuera de esta porción: `\pm`, ecuaciones con más de un `=`,
  unidades dentro de una ecuación LaTeX, bases de logaritmo distintas de
  10, y toda integración visual (nada todavía resalta variables ni
  conecta una ecuación al grafo de M09).

## Enmienda propuesta: integración M07–M09 (2026-11-29)

Una ecuación en bloque puede activar **Cálculo vivo** explícitamente. Por
defecto toda ecuación sigue siendo notación, incluso con `=`. En modo vivo,
`LatexAst::Expr` se evalúa y `LatexAst::Equation` define el nombre simple a
la izquierda con el AST de la derecha; las demás igualdades reciben un
diagnóstico, no se resuelven simbólicamente. El mismo grafo de `sheet.rs`
procesa cálculos textuales y visuales, incluyendo unidades y ciclos. La
UI muestra resultado o diagnóstico del núcleo. Las ecuaciones visuales
se resuelven por nombre (sin reescritura automática LaTeX en renombrados)
y tienen alcance público del capítulo. Identidad y modo se serializan en
esquema 8; el valor calculado no. Pendiente de verificar en CI y nativo.

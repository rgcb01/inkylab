# ADR-0009: Idioma de la interfaz (español e inglés)

## Estado

Aceptado (2026-11-17). Resuelve el pendiente "Capa de traducción" de
ADR-0006.

## Contexto

El documento maestro pide inglés y español desde etapas tempranas. Toda la
interfaz tenía los textos escritos a mano en español en ~45 archivos
(componentes, comandos, cinta, avisos, plantillas y mensajes de error del
núcleo Rust). Cuantos más textos se agregaran, más cara sería la migración.

Requisitos: local-first (nada se descarga), sin cambiar el rendimiento de
la cinta, un solo registro de comandos para cinta, atajos y paleta, y
nombres accesibles que cambien con el idioma.

## Decisión

1. **Diccionario propio y tipado, sin librería.** `app/src/lib/i18n/es.ts`
   es la fuente; el tipo `Messages` se deriva de él (cada texto se ensancha
   a `string`, cada función conserva sus parámetros). `en.ts` se declara
   `Messages`: una clave que falte o sobre, o un parámetro distinto, no
   compila. Textos con plurales o datos son funciones
   (`openDocuments(n)`, `pageOf(x, n)`).
2. **Estado del idioma**: `$state` en `i18n/index.svelte.ts`; el proxy `m`
   lee siempre el diccionario vigente, así que cualquier lectura dentro de
   un componente, `$derived` o getter es reactiva. Se recuerda en
   `localStorage` (`scientific-ink.locale`); por defecto, español.
   `<html lang>` cambia con él (lectores de pantalla y separación silábica).
3. **Comandos**: `label` y `description` pueden registrarse como funciones;
   el registro las convierte en getters, de modo que cinta, paleta, atajos
   y teclas de acceso leen el nombre vigente sin reconstruir nada. La
   configuración de la cinta es una función (`ribbonTabs()`), recalculada
   solo al cambiar el idioma.
4. **Núcleo Rust**: el error conserva su tipo; `EvalError::message(Lang)`
   da el texto. El comando `evaluate_expression` recibe `locale` (etiqueta
   BCP 47; cualquier `en-*` es inglés, el resto español). `Display` sigue
   en español.
5. **Lo que NO se traduce**: el contenido y los títulos de los documentos
   (datos del usuario). Las plantillas crean su contenido en el idioma
   vigente al crearlas. Los campos de encabezado/pie se reconocen en ambos
   idiomas (`{página}` y `{page}`), así que un documento se dibuja igual
   con la interfaz en el otro idioma.
6. **Selector**: Configuración › Idioma de la interfaz, con cada opción en
   su propio idioma y su propio `lang`; se aplica al instante.

## Consecuencias

- Agregar un texto exige escribirlo en ambos diccionarios; el compilador
  lo impone.
- `tests/e2e/i18n.spec.ts` recorre las pantallas principales en inglés y
  falla si queda texto visible o nombre accesible con letras o palabras
  españolas (fuera del documento, de las ecuaciones y de lo marcado
  `lang="es"`). Esa prueba encontró dos fugas reales al escribirla.
- Un tercer idioma es un archivo más y una entrada en `LOCALES`.
- Pendiente: idioma del documento separado del de la interfaz (afecta a
  revisión ortográfica y separación silábica del documento, no a la UI).
- MathLive: sus menús siguen `MathfieldElement.locale`; sus reglas habladas
  están solo en inglés (limitación de la librería).

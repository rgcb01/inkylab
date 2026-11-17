# Scientific Ink — guía de marca

Lenguaje de diseño: **Scientific Editorial**. Lema de producto: *The
open scientific suite* (documento maestro v1.0, ADR-0006). Descriptor: *Write, calculate,
design and publish.* Personalidad: precisa, sobria, académica, atemporal.

El tablero de marca conceptual (imagen de referencia del usuario) es
dirección visual, no especificación técnica: si discrepa con este
documento, manda este documento.

## Símbolo: la pluma

Pluma de ave para escribir con tinta (no plumín de estilográfica, no
bolígrafo, sin circuitos, átomos ni símbolos matemáticos combinados, sin
agujero circular decorativo).

Geometría aprobada (viewBox `0 0 92 100`), única fuente — vive como
constante en `tools/brand/generate_brand_assets.py`:

```
cuerpo: M82 8 C56 10 33 23 23 43 C19 51 19 59 22 66 L10 86 Q8 89 11 91
        Q13 92 15 89 L29 70 C44 67 55 59 63 49 L51 52 L69 40 C76 28 80 16 82 8 Z
raquis: M30 65 Q49 40 73 18   (trazo 2.2, extremos redondeados)
```

- Variante a dos colores (`quill.svg`): cuerpo petróleo, raquis papel.
- Variantes monocromas, invertida y transparente: el raquis es **espacio
  negativo** (máscara), así funcionan sobre cualquier fondo.

## Assets

Generados, no dibujados a mano: `python tools/brand/generate_brand_assets.py`
(requiere `fonttools` + `brotli`, solo herramienta, no dependencia del
producto) → `app/static/brand/`:

| Archivo | Uso |
|---|---|
| `logo-horizontal.svg` | Imagotipo principal (pluma petróleo + logotipo tinta) |
| `logo-horizontal-mono.svg` | Una tinta |
| `logo-horizontal-reversed.svg` | Papel sobre petróleo/tinta |
| `logo-vertical.svg` | Imagotipo vertical |
| `wordmark.svg` | Logotipo tipográfico solo |
| `quill*.svg` | Símbolo (dos colores, mono, invertido, transparente) |
| `app-icon-{light,petroleum,dark}.svg` | Iconos de aplicación 1024² |
| `../favicon.svg` | Favicon (símbolo transparente) |

Iconos nativos (`app/src-tauri/icons/`: ICO, ICNS, PNG 32–512, logos de
Windows Store) derivados con `npx tauri icon static/brand/app-icon-petroleum.svg`.
El icono petróleo es el oficial de la aplicación.

El logotipo se convierte a contornos desde **STIX Two Text Semibold** con el
kerning de pares (GPOS) de la propia fuente más un tracking óptico de
+0.012 em, para que los SVG no dependan de fuentes instaladas.

### Tamaños mínimos y área de respeto

- Símbolo: inspeccionado a 16/24/32/48/64/128 px en navegador y en el
  `32x32.png` nativo; a 16 px el raquis se pierde pero la silueta sigue
  siendo reconocible. También revisado el `128x128@2x.png` (256 px) nativo;
  512 px pendiente de revisión visual explícita. Imagotipo horizontal: mínimo 20 px de alto.
- Área de respeto: la altura de mayúscula del logotipo por cada lado.
- Sin gradientes, metalizados, relieves ni sombras en los assets de marca.
- Nunca se inserta marca de Scientific Ink en documentos del usuario.

## Color

| Nombre | HEX | Uso |
|---|---|---|
| Tinta | `#263238` | Texto y símbolo |
| Petróleo | `#315D70` | Acento principal de marca |
| Papel | `#F8F7F3` | Fondo editorial |
| Marfil | `#EAE8E1` | Superficie neutra secundaria |
| Latón | `#A38D65` | Decorativo, con moderación; nunca color de acción ni texto pequeño |

Tokens: `--brand-*` en `app/src/lib/styles/tokens.css`. Los colores de
marca no se usan en el contenido científico (gráficas y figuras tienen sus
propias paletas, independientes del tema).

## Tipografía

| Sistema | Fuente | Dónde |
|---|---|---|
| Interfaz | IBM Plex Sans 400/500/600 | Menús, ribbon, paneles, diálogos, barra de estado |
| Documento | STIX Two Text 400/400i/600/700 | Cuerpo y títulos del documento (por defecto; el usuario podrá cambiarla) |
| Matemáticas | Fuentes KaTeX de MathLive | Ver limitación abajo |
| Código/datos | IBM Plex Mono 400 | Bloques de cálculo, identificadores, diagnósticos |

**Limitación (matemáticas)**: el objetivo visual es STIX Two Math, pero
MathLive renderiza con su propio conjunto de fuentes KaTeX y no admite
sustituirlo por una fuente OpenType MATH. No se fuerza: la corrección de la
notación tiene prioridad. Se reevalúa si el motor de ecuaciones cambia.

### Licencias

- IBM Plex Sans / Plex Mono: SIL Open Font License 1.1 (IBM).
- STIX Two Text: SIL Open Font License 1.1 (STI Pub Companies).
- Empaquetadas vía Fontsource 5.3.0 (`@fontsource/*`), solo subconjunto
  latin. Sin CDN ni peticiones de red.

## Nombre en el producto

El título de ventana, `<title>` y el filtro de diálogos de archivo dicen
"Scientific Ink". Se conservan a propósito: el identificador Tauri
`com.engineeringnotebook.dev` (cambiarlo movería el directorio de datos
—recientes, borradores de recuperación— y los usuarios perderían su
estado), la extensión `.engnb` y `productName` (nombre del ejecutable). Su
migración, si se hace, requiere un paso explícito de migración de datos.

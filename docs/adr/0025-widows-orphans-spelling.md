# ADR-0025: Viudas, huérfanas y revisión ortográfica

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Dos cosas que cualquier procesador de textos tiene y a este editor le
faltaban para un libro:

- un párrafo partido entre dos hojas podía dejar una sola línea al pie
  (huérfana) o al principio de la hoja siguiente (viuda), y un título
  podía quedar solo al pie de una hoja, separado de su texto;
- no había revisión ortográfica. La del navegador depende del sistema
  (WebView2 usa los diccionarios de Windows; en la web, los del
  navegador), no se ve igual en todos lados y no sabe vocabulario técnico.

## Decisión

### Viudas, huérfanas y títulos

1. **Regla «va con la siguiente»** (`keepWithNext`) en las unidades de
   corte de la paginación (`pagination.ts`):
   - en un párrafo partido por líneas, la primera línea va con la segunda
     y la penúltima con la última, así que un corte deja al menos dos
     líneas de cada lado o pasa el párrafo entero;
   - un título va con lo que le sigue.
2. **Cómo se aplica.** `computePageLayout` reparte como antes. Si una
   unidad empieza hoja porque no cabe y la anterior va con ella, el corte
   se adelanta al principio de esa cadena (título + dos primeras líneas,
   por ejemplo) y se vuelve a repartir. Nunca se adelanta hasta la
   primera unidad de una hoja: una cadena más alta que una hoja se parte
   donde caiga, como antes.
3. **Igual en pantalla y al imprimir.** Es la misma paginación de vista
   (ADR-0008): no cambia el documento ni el archivo, y los cortes se
   vuelven saltos de papel como siempre.

Al probarlo apareció un defecto que ya estaba. Después de un párrafo
partido, el relleno de cada tramo en línea no se descontaba al medir lo
que seguía, así que los cortes de las hojas siguientes no se
estabilizaban: la paginación cambiaba seis veces y se quedaba con la
última. Ahora cada línea declara su relleno como cualquier unidad, y se
corre por lo que ya hay encima en su párrafo. En un documento de 48
párrafos, los cortes quedan en una pasada en vez de seis.

### Revisión ortográfica

1. **Diccionario incluido en la app, sin red.**
   - Hunspell de español de México de LibreOffice (`dictionary-es-mx`
     2.0.0, triple licencia GPL-3.0 / LGPL-3.0 / MPL-1.1). Se copia a
     `app/static/dictionaries/es-MX` con su archivo de licencia.
   - Lo revisa `nspell` 2.1.5 (MIT), la única dependencia nueva.
   - Se suma el vocabulario técnico que el diccionario no trae
     (`technicalWords.ts`), comprobado palabra por palabra:
     - adiabático, isentrópico, exergía, fasor, trifásico, centroide;
     - apellidos de leyes y números (Reynolds, Kirchhoff);
     - unidades (kPa, kJ, rpm).
2. **En un trabajador aparte** (`spell.worker.ts`). Medido en Node con el
   diccionario real:
   - cargar toma unos 0,7 s y unos 70 MB, sin trabar la escritura;
   - revisar una palabra toma 0,4 µs;
   - sugerir toma unos 10 ms.

   La ventana guarda una caché palabra → correcta. Una palabra todavía
   sin respuesta no se marca; al llegar las respuestas se repinta.
3. **Qué se marca.** Una decoración en línea (`spell-error`, ondulada
   roja, `aria-invalid="spelling"`) es de vista: no se guarda y no se
   imprime. Se revisa el texto de los bloques del documento. Se salta:
   - lo de dentro de nodos átomo (ecuaciones, cálculos, diagramas) y el
     código;
   - las palabras de una letra (variables);
   - las siglas (mayúscula después de la primera letra);
   - lo pegado a un número («x2», «3er»);
   - la palabra que se está escribiendo, hasta salir de ella.

   Tras cada cambio solo se vuelven a revisar los bloques tocados. La
   revisión del navegador se apaga (`spellcheck="false"`) para que no
   haya dos.
4. **Sugerencias en un menú, no en la hoja.** Se abre con:
   - clic derecho sobre la palabra;
   - la tecla Menú con el cursor en ella;
   - «Siguiente error» (F7, que lo busca desde el cursor).

   El menú trae hasta seis sugerencias, «Omitir todo» (hasta cerrar la
   app) y «Agregar al diccionario». Se maneja con flechas, Enter y Escape.
5. **Pestaña Revisar** (tecla de acceso S) con el grupo Revisión:
   «Ortografía» (encender o apagar) y «Siguiente error», los dos con
   nombre visible.
6. **Preferencias del equipo, no del documento.** Encendido o apagado y
   el diccionario personal viven en localStorage, como las demás
   preferencias. El formato de archivo no cambia: el esquema sigue en 24.

### Por qué no en Rust

La regla del proyecto pone en Rust la lógica científica. La ortografía no
lo es: es del editor, como la búsqueda (ADR-0013). Hacerlo en JavaScript,
dentro de un trabajador, funciona igual en Tauri y en la web sin pasar
por el puente con el core. El crate `spellbook` queda como opción si el
diccionario llega a pesar demasiado.

## Consecuencias

- Pruebas E2E:
  - `widows.spec.ts` (4): mide las líneas reales contra las hojas
    dibujadas. Casos: un documento de 48 párrafos con títulos; un título
    que caería justo al pie; y los 40 párrafos iguales de 4 líneas que
    hicieron revertir el intento anterior (PROJECT_STATUS.md), sin
    ninguna línea fuera de la hoja;
  - `spelling.spec.ts` (9): marcar, corregir y deshacer; vocabulario
    técnico; F7 y teclado; diccionario personal que se recuerda; pestaña
    Revisar; ninguna petición fuera del equipo; no se imprime; axe.
- Se ajustaron `keytips.spec.ts` (una letra más) y
  `ribbon-responsive.spec.ts` (pestaña Revisar).
- Límites conocidos:
  - solo español de México;
  - no hay revisión gramatical;
  - la tecla Menú del teclado depende de que el sistema mande el evento
    sin coordenadas; F7 es el camino de teclado probado;
  - los 70 MB del trabajador se cargan con el primer documento abierto.

# ADR-0023: Índice alfabético, nomenclatura, glosario y bibliografía ordenada

## Estado

Aceptada (2026-12-24). Hecha.

## Contexto

Lo que va al final (y al principio) de un libro de texto de ingeniería y
faltaba: el índice alfabético con las páginas de cada término, la lista de
símbolos (nomenclatura), el glosario y una bibliografía en orden
alfabético.

## Decisión

### Índice alfabético

1. **Las entradas se marcan en el texto** (`indexTerm.ts`), como la entrada
   de índice de Word. Se selecciona la palabra o frase y se usa
   Referencias › Marcar entrada. Es una marca, `<span data-index-term>`,
   cuyo término es lo seleccionado.
2. **El término se cambia en el Inspector**, con el cursor en la entrada.
   Así «entalpías» entra como «Entalpía». Una subentrada va después de dos
   puntos («Entalpía: de formación»). La entrada también se quita desde
   ahí; el texto queda.
3. **El índice es un tipo más de índice automático** (Referencias ›
   Índices › Índice alfabético, `data-document-index="terms"`), así que
   hereda todo:
   - se rehace solo;
   - sigue en la hoja siguiente entre renglones;
   - usa los números que muestra cada hoja (romanos incluidos).

   Agrupa los términos sin distinguir mayúsculas, los ordena en español y
   los reparte por letra (sin acentos, salvo la Ñ). Cada hoja va una vez
   por término y cada número lleva a esa aparición.
4. En pantalla, el texto marcado se subraya con puntos. Al imprimir no se
   ve (`print.css`).

### Nomenclatura y glosario

1. **Dos listas que se escriben en la hoja,** como la bibliografía
   (`termList.ts`): Referencias › Nomenclatura y Glosario, una de cada una
   por documento. Cada renglón es una entrada. Enter agrega otra; Enter en
   una vacía al final sale de la lista.
2. **En la nomenclatura,** el renglón empieza con el símbolo (una ecuación
   en línea) y sigue su significado y unidades. El símbolo va en su propia
   columna. **En el glosario,** el renglón es «término: definición».
3. **Ordenar alfabéticamente** (Inspector, un solo paso de deshacer):
   - la nomenclatura, por símbolo: las letras latinas, después las
     griegas, como en los libros. Los acentos de LaTeX no cuentan:
     \dot{Q} se ordena con Q (`symbolSortKey`);
   - el glosario, por término.

   Las entradas vacías quedan al final.

### Bibliografía ordenada

Otro botón del Inspector (`sortBibliography`) ordena las referencias por
apellidos y año, leídos como en el estilo autor-año (ADR-0022). Cada
referencia conserva su id, así que las citas la siguen; en el estilo
numérico cambian de número.

### Dos arreglos encontrados en la revisión visual

- **Menús junto al borde derecho de la ventana.** Se ubicaban con un
  ancho supuesto de 220 px, y uno de rótulos largos (Número de página) se
  salía de la ventana. Ahora se vuelven a ubicar con su tamaño real, una
  vez dibujados (`DropdownMenu`, `ContextMenu`).
- **Ecuaciones en un párrafo con sangría.** Una ecuación en línea heredaba
  la sangría del párrafo (francesa, o de primera línea de un estilo) y su
  contenido se corría fuera de la vista: en la nomenclatura no se veía
  ningún símbolo. Ahora no la hereda.

## Consecuencias

- Esquema 22 → 23. Una app anterior perdería las entradas, el índice
  alfabético y las listas al guardar (avisa `newerSchema`).
- No hay atajo de teclado para la ecuación en línea. La ayuda de la
  nomenclatura indica Insertar › Ecuación.
- No hay referencias cruzadas entre entradas del índice («véase
  también»).

## Verificación

`back-matter.spec.ts`:

- índice alfabético con letras, subentradas y hojas, término corregido en
  el Inspector, ir a una aparición y quitar una entrada;
- nomenclatura ordenada latino y luego griego, con un paso de deshacer;
- glosario con Enter y orden con acentos;
- bibliografía ordenada con la cita que la sigue;
- menú dentro de la ventana;
- accesibilidad (axe).

`project.spec.ts`: el esquema 23 abre y guarda las listas, las entradas y
el índice.

Inspección visual en pantalla y en PDF.

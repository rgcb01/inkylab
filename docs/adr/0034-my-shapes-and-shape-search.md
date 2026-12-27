# ADR-0034: Mis figuras y Buscar figura

## Estado

Aceptada (2026-12-27). Hecha.

## Contexto

draw.io deja guardar dibujos propios en una biblioteca y buscar formas
por nombre entre miles. Aquí había bibliotecas fijas por dominio
(ADR-0016) y plantillas armadas (ADR-0016 §Plantillas), pero:

- no se podía guardar un dibujo propio (un motor con su flecha de
  trabajo, un nudo de armadura con sus cotas) para reusarlo en otro
  documento;
- para encontrar un símbolo había que saber en qué galería estaba.

## Decisión

### Mis figuras

1. **Guardar.** «Guardar en Mis figuras» toma lo seleccionado del
   diagrama: las formas, más los conectores entre ellas. Pide un nombre,
   y propone el primer texto del dibujo que tenga al menos tres letras,
   o «Figura».
   - Las formas se guardan con la esquina de su dibujo en (0, 0).
   - Se quita el tramo del medio fijado a mano (`mid`) de los conectores,
     porque su eje depende del trazado; se vuelven a trazar solos.
   - El pegado se conserva solo entre piezas de la figura.
2. **Miniatura.** La miniatura es la misma exportación SVG del diagrama
   (`diagramSvg`): se dibujan un instante solo las formas elegidas, sin
   selección ni manijas (`cleanRender`). Se muestra como `<img>` con
   dirección `data:`. Una imagen SVG no ejecuta scripts ni pide nada a
   la red.
3. **Dónde vive.** Las figuras son del equipo, no del documento: van en
   `localStorage` (`scientific-ink.diagramLibrary`, `version: 1`), como
   el autor de los comentarios y el idioma. Nada sale a la red.
   - Hasta 200 figuras de hasta 500 formas cada una.
   - Si no hay lugar, se avisa y no cambia nada.
   - Al leer, una figura dañada se descarta sola, sin perder las demás
     (`validFigure`).
4. **En la cinta, sin quitar ancho.** Botón **Mis figuras ▾**, en el
   lugar libre de la cuadrícula del grupo Lienzo (pestaña Diagrama).
   Es una galería en modo `panel`, un modo nuevo de `RibbonGallery`: un
   desplegable con nombre que abre un panel, como Elementos rápidos de
   Word.
   - El panel muestra las fichas de las figuras con su nombre. Un clic
     agrega la figura al primer hueco libre; arrastrarla la deja donde
     se suelta, con su vista previa en el lienzo. El panel se cierra al
     empezar el arrastre.
   - Al pie están Buscar figura, Guardar en Mis figuras y Administrar.
   - Sin figuras, el panel lo dice y conserva las acciones.
   - Con la cinta plegada en menús, es un submenú con las figuras y las
     acciones.
5. **Insertar.** Se insertan copias con ids nuevos: los grupos copiados
   forman grupos nuevos y el lienzo crece si no cabe. Queda todo
   seleccionado, en un paso de deshacer. Es la misma lógica de pegar
   (`copiesOf`, que ahora comparte con `pasteShapes`).
6. **Administrar.** El diálogo Mis figuras cambia el nombre (al salir
   del campo o con Enter) y elimina figuras.

### Buscar figura

7. Diálogo con un campo de texto y los resultados como fichas con
   nombre. Busca en formas, símbolos de todas las bibliotecas y Mis
   figuras (`figureSearch.ts`).
   - Encuentra por el nombre en el idioma de la interfaz, en el otro
     idioma y por el nombre de la biblioteca («termo» trae
     Termodinámica), sin acentos ni mayúsculas.
   - Todas las palabras deben estar, en cualquier orden. Primero van los
     resultados que empiezan con la primera palabra.
   - Enter en el campo agrega el primer resultado; las flechas recorren
     los resultados; un aviso (`role="status"`) dice cuántos hay.

### Detalle de foco

8. Un diálogo modal se lleva el foco del editor. `diagramContext` trata
   un `dialog[open]` como el Inspector: usarlo no deja de hacer «actual»
   al diagrama, así la pestaña Diagrama sigue al cerrar el diálogo.
   Además, los diálogos toman lo que necesitan al abrirse: la figura ya
   capturada para Guardar y el diagrama donde agregar para Buscar.

## Alternativas descartadas

- **Un grupo «Biblioteca» propio en la cinta.** Se probó (porque los
  botones con nombre son la regla), pero no hay ancho libre en la
  pestaña Diagrama:
  - a 1600 px, Edición perdía los nombres de sus botones;
  - a 1024 px, Estática y Dinámica pasaban a menús y perdían el
    arrastre (ADR-0016 §Galerías compactas);
  - a 1920 px, Termodinámica ya no se veía entera.

  Ni bajar la prioridad, ni proteger Edición, ni plegar el grupo de una
  vez lo arreglaron sin romper otra cosa.
- **Guardarlas en el documento.** Mis figuras se usan en varios
  documentos. Un documento que las use ya lleva sus formas copiadas.

## Consecuencias

- No cambia el formato de archivo.
- No hay Rust: es dibujo y preferencias, no lógica científica.
- Las figuras viven en el perfil del navegador o de la app de escritorio:
  borrar los datos de la app las borra.

## Límites

- No hay exportar ni importar la biblioteca, para pasarla a otro equipo o
  compartirla. Es lo siguiente natural.
- La miniatura queda con los colores del tema en que se guardó.
- La miniatura no lleva las tipografías incrustadas: usa la letra del
  sistema.
- Desde el diálogo de búsqueda se agrega con clic o Enter, no
  arrastrando.

## Pruebas

`tests/e2e/diagram-library.spec.ts` (4 pruebas):

- guardar y agregar con clic, sin encimar, en un paso de deshacer;
- arrastrar desde el panel al punto donde se suelta;
- la biblioteca sigue al volver a abrir; renombrar y eliminar; panel
  vacío con sus acciones; axe sin violaciones;
- buscar en inglés, sin acentos y por biblioteca; Mis figuras en los
  resultados; flechas y Enter; axe sin violaciones.

Revisión visual de la cinta a 1024, 1366, 1600 y 1920 px:

- a 1024 y 1600 px queda igual que antes, con Edición con nombres a
  1600;
- a 1920 px se ven todas las galerías enteras;
- el panel con su ficha y acciones, y los tres diálogos, se ven bien.

Pasan las suites de diagramas, cinta, atajos de teclado, paleta,
matemáticas y estilos (322).

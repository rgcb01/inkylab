# ADR-0113: Pestaña Química: dibujar moléculas rápido

## Estado

Aceptada (2027-01-02). Hecha.

## Contexto

El modo Molécula (ADR-0112) dibuja enlace por enlace, pero para una
molécula de libro seguía siendo lento:
- un anillo se cerraba enlace por enlace;
- un doble enlace pedía varios clics;
- un símbolo pedía doble clic y escribirlo;
- no había cuñas.

Lo pedido: «Tiene que ser dinámico y fácil y rápido hacer química
orgánica y no tardado y estorboso». ChemDraw lo resuelve con una paleta
de herramientas, atajos de teclado sobre lo que está bajo el puntero y
una vista previa de lo que hará el clic.

## Decisión

1. **Pestaña contextual «Química»** (tecla Q), al lado de Diagrama y
   bajo el mismo rótulo «Herramientas de diagrama». Se ve con un
   diagrama activo, porque las herramientas van en la cinta y no en la
   hoja. El rótulo se ve una vez, sobre la primera de las dos pestañas,
   como en Word; la segunda lo conserva para el lector de pantalla.
   Tiene cuatro grupos:
   - Enlaces: sencillo, doble, triple, cuña, cuña punteada;
   - Anillos: ciclopropano a cicloheptano y benceno;
   - Átomos: C, H, N, O, S, P, F, Cl, Br, I;
   - Modo: el botón Molécula.

   Elegir una herramienta la pone y prende el modo. La puesta se ve
   presionada (`aria-pressed`) mientras dura el modo. Es una sola para
   toda la app (`moleculeTool.svelte.ts`).
2. **Un clic hace lo de la herramienta**:
   - un enlace funciona como en ADR-0112, pero con el orden o la cuña
     de la herramienta. En un enlace existente, le pone ese tipo: con
     «sencillo» sigue rotando entre doble, triple y sencillo; con la
     misma cuña, la voltea;
   - un anillo:
     - en blanco, queda suelto, con un vértice arriba (el cuadrado, de
       lado);
     - en un átomo, ese átomo es su vértice y el anillo va hacia el lado
       libre;
     - en un enlace, queda fusionado del lado contrario a sus vecinos
       (el naftaleno sale de dos clics).

     Sus átomos se unen a los que ya están. En el benceno los dobles
     alternan (Kekulé) sin dar dos dobles a un átomo;
   - un átomo: el clic en un átomo le pone el símbolo; C se lo quita.
3. **Vista previa y resaltado**. Con el puntero sobre el lienzo se ve,
   tenue, lo que pondría el clic, y el átomo o el enlace de abajo se
   resalta con el acento. Nada de eso se guarda ni se exporta.
4. **Teclas sobre lo que está bajo el puntero**, como en ChemDraw:
   - sobre un átomo, su inicial le pone el símbolo (l = Cl, b = Br; C lo
     quita);
   - sobre un enlace, 1, 2 o 3 cambian el orden, w lo hace cuña y h,
     cuña punteada;
   - Suprimir borra el átomo (con sus enlaces y su símbolo) o el enlace.

   En el modo, una tecla suelta nunca escribe en la hoja. Antes, con el
   diagrama seleccionado, una letra lo reemplazaba por texto.
5. **Cuñas** (`"stereo": "wedge" | "hash"` en la línea):
   - un triángulo lleno o rayas que crecen;
   - angostas en el extremo 1 y de 0.22 del largo en el ancho.

   Se recortan en el símbolo de su átomo.
6. **Símbolo con la primera letra sobre el átomo**. Al escribirlo, la
   caja se mide con la letra del diagrama para que la primera letra
   quede centrada en el átomo. Los enlaces se recortan en el borde de la
   letra, no a una distancia fija, así que OH, NH₂ y Cl no se tachan.
7. **Cada clic o tecla es un paso de deshacer**: el anillo completo se
   deshace de un golpe.

Sigue sin química calculada (ADR-0016): ni valencias, ni hidrógenos
implícitos, ni nombres. Es dibujo.

## Esquema

Versión 51: `"stereo"` en una línea de `data-shapes`. Una versión
anterior conserva el campo (las formas son JSON opaco), pero dibuja la
cuña como un enlace sencillo. Probado en `project.spec.ts`
(«esquema 51»).

## Consecuencias

- La geometría nueva vive en `moleculeBonds.ts`, sin DOM, y se prueba
  sola: `ringAtoms`, `ringBonds`, `stereoShape`, `labelBoxFor`, `bondAt`
  y `withoutAtom`.
- Las galerías de tipo ficha pueden ser herramientas
  (`pressed: true`).
- Pendiente:
  - cadenas largas de un arrastre;
  - cargas (+, −) y pares solitarios;
  - flechas de mecanismo que se enganchan a enlaces;
  - plantillas de aminoácidos y azúcares.

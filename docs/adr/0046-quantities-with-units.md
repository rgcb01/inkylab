# ADR-0046: Cantidades con unidad bien escritas

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

En el texto de un libro técnico, «9.81 m/s²» debe llevar entre número y
unidad un espacio fino que no se parta. Además, el renglón no se puede
cortar entre el número y la unidad, el menos es el signo matemático, los
exponentes van volados y el producto de unidades es un punto centrado. Con
texto normal nada de eso pasa: el renglón se corta en «9.81 | m/s^2».

## Decisión

1. **Un átomo en línea `quantity`** (`quantity.ts`) con `value` y `unit`
   tal como se escribieron. **Es solo tipografía:** no convierte ni
   redondea, y no duplica las unidades de cálculo, que viven en el
   núcleo de Rust (`units.rs`). Los dos campos se recortan a 60
   caracteres.
2. **Cómo se dibuja**:
   - entre número y unidad, U+202F (espacio fino que no se parte);
   - toda la cantidad con `white-space: nowrap`;
   - «-» al principio es «−»;
   - «1.2e-3» se escribe 1.2 × 10⁻³;
   - en la unidad, `^2` o `**2` va volado, y `*`, o un punto entre
     letras, se vuelve «·»;
   - «°» y «′» van pegados al número (30°); «°C» lleva espacio (25 °C),
     como pide el SI.
3. **Cómo se crea**: Matemáticas › Ecuación › «Cantidad con unidad».
   - Con algo seleccionado como «9.81 m/s^2», lo convierte.
   - Sin selección, inserta una cantidad vacía y pone el foco en «Valor»
     del Inspector.
   - El Inspector tiene «Valor» y «Unidad», con ayuda sobre la notación.
4. **Archivo**:
   `<span data-quantity-value="9.81" data-quantity-unit="m/s^2">9.81 m/s²</span>`.
   El texto de dentro solo sirve para leer el archivo sin la app.
   **Esquema 36.**
5. **Exportar**:
   - **Word**: tramos con el espacio fino dentro del texto y los
     exponentes como superíndice.
   - **LaTeX**: `\ensuremath{9.81\,\mathrm{m/s}^{2}}`, sin paquetes. Se
     descartó siunitx porque no está en todas las instalaciones (en el
     equipo de prueba no está) y porque su notación de unidades es otra.

## Consecuencias

- Una unidad mal escrita se muestra tal cual: no se valida contra el
  registro de unidades del núcleo. Validarla, con un aviso discreto en el
  Inspector, se haría llamando al núcleo, no en TypeScript.
- Verificado:
  - `quantities.spec.ts`: convertir lo seleccionado, insertar vacía y
    escribir, notación científica y producto, grados, no se parte al
    final del renglón, axe;
  - Word (XML) y LaTeX compilado con °, Ω, µ, % y producto;
  - esquema 36 en `project.spec.ts`;
  - captura.
- Pendiente: validar la unidad con el núcleo; rangos («10–20 °C»);
  convertir en bloque todo el texto que parezca cantidad.

# ADR-0048: Separación de palabras con guion

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Sin separación con guion, el texto justificado, las columnas angostas,
las figuras con texto alrededor y las notas al margen dejan huecos
grandes. Las palabras técnicas largas lo empeoran
(«incompresibilidad», «electromagnética»). Word lo ofrece en
Disposición › Guiones.

## Decisión

1. **Campo del documento `hyphenation`** (esquema 35). Por omisión es
   falso, así que un documento existente no cambia su paginación.
2. **Cinta.** Disposición › Configurar página › «Guiones», con dos
   opciones: «Sin guiones» y «Guiones automáticos». La actual queda
   marcada.
3. **Cómo se parte.** Con `hyphens: auto` de CSS en el texto del editor.
   - El idioma es el de la aplicación, que ya está en `lang` del
     documento HTML. Es la misma convención que la exportación a LaTeX
     (babel).
   - Los títulos, los pies de figura y las cabeceras de tabla no se
     parten.
   - Se comprobó que Chromium parte en español y en inglés sin conexión.
4. **Paginación.** La copia oculta con que la paginación mide los
   renglones hereda `hyphens` y `lang` del contenedor, así que corta
   igual que el texto real. Cambiar la opción vuelve a paginar.
5. **Exportar.**
   - **Word:** `w:autoHyphenation` en la configuración. Word parte en el
     idioma del texto.
   - **LaTeX:** babel parte por omisión. Sin guiones, el preámbulo pone
     `\hyphenpenalty=10000` y `\exhyphenpenalty=10000`, igual que en
     pantalla.

## Consecuencias

- Las notas al margen (ADR-0044) siempre se parten; son angostas.
- Verificado:
  - `hyphenation.spec.ts`: palabras partidas entre renglones con la
    opción y ninguna sin ella; títulos sin partir; la paginación no deja
    renglones bajo el margen inferior;
  - Word (`autoHyphenation`) y LaTeX (la penalización, compilado);
  - esquema 35 en `project.spec.ts`.
- Pendiente:
  - Un idioma propio del documento, que hoy es el de la interfaz.
  - En la app de escritorio, la separación depende del motor web del
    sistema: WebView2 en Windows y WebKitGTK en Linux. Falta comprobarla
    ahí.

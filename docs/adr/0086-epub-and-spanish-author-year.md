# ADR-0086: Exportar a ePub y bibliografía autor-año en español

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Dos pendientes de la porción anterior: el libro web (ADR-0084) no servía
para lectores electrónicos, y la bibliografía autor-año de LaTeX salía
en inglés porque `babelbib` (ADR-0082) no tiene estilo para natbib.

## Decisión

### ePub

1. **Archivo › Exportar a ePub**: EPUB 3, con el mismo contenido que el
   HTML (`buildBook` en `htmlExport.ts`, compartido).
2. Un XHTML por capítulo (`capitulo-N.xhtml`; lo de antes del primero,
   `inicio.xhtml`), las notas al pie en `notas.xhtml`, el índice en
   `nav.xhtml` con capítulos y sus títulos.
3. Los vínculos `#id` que cruzan archivos se reescriben a
   `archivo.xhtml#id`. Las imágenes `data:` pasan a archivos en `img/`.
4. El manifiesto declara `mathml` y `svg` en los archivos que los tienen;
   `mimetype` va primero y sin comprimir.

### Autor-año en español

5. `plainnat-es.bst`: `plainnat.bst` con las palabras en español («y»,
   «En», «páginas», «8.ª edición», «Tesis doctoral», meses), generado
   por `scripts/make_plainnat_es.py`, que falla si `plainnat` cambia.
   Lleva otro nombre y lo dice en su cabecera, como pide la LaTeX Project
   Public License.
6. Con documento en español y estilo autor-año, el `.bst` va en el zip
   de LaTeX y `\bibliographystyle{plainnat-es}`.

## Consecuencias

- Verificado: `html-export.spec.ts` (zip, OPF, capítulos, vínculos entre
  archivos, imagen, índice, XHTML que el navegador abre) y el `.epub`
  validado con **EPUBCheck 5.1.0: 0 errores, 0 advertencias**;
  `bibtex.spec.ts` y el `.tex` compilado: «(Carnot et al., 1824)»,
  «Çengel y Boles (2015)», «8.ª edición».
- Portada (2026-12-31): `epubCover.ts` dibuja en un lienzo de
  1600×2400 la portada del documento (título, subtítulo, autor, líneas
  del pie y su primera imagen) con la tipografía del libro y el filete
  petróleo; va como `img/portada.png` (`properties="cover-image"`, y
  `<meta name="cover">` para lectores viejos), en `portada.xhtml`
  (`epub:type="cover"`) al inicio del orden de lectura, con puntos de
  referencia portada e inicio. Sin portada en el documento, el título.
  EPUBCheck 5.1.0: 0 errores, 0 advertencias. Prueba en
  `html-export.spec.ts` y revisión visual de la imagen.

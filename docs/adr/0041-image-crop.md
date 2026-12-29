# ADR-0041: Recorte de imagen

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Una foto de laboratorio, una captura de un plano o una figura escaneada
casi nunca llega como hace falta: sobra el borde, la mesa o el resto de
la página. Word y LibreOffice la recortan en el lugar, sin tocar el
archivo original. Aquí había que recortarla en otro programa y volver a
insertarla.

## Decisión

1. **Atributo `crop`** en la imagen: lo que se quita de cada lado, en %
   entero de la imagen original. Se guarda como
   `data-ink-crop="arriba derecha abajo izquierda"` en el `<img>`
   (esquema 31). Siempre queda visible al menos el 10 % de cada
   dimensión. Sin el atributo, la imagen se ve entera, como antes.
2. **Los datos no cambian.** El `src` sigue siendo la imagen entera, así
   que el recorte se puede deshacer o aflojar en cualquier momento.
3. **En la hoja:** una ventana (`.ink-image-clip`) con la proporción de
   lo visible y `overflow: hidden`. Adentro va la imagen entera, más
   grande y corrida. El límite de 100 mm de alto usa la proporción
   recortada. Lo mismo sale al imprimir.
4. **Misma escala.** Recortar a lo ancho achica el ancho de la figura en
   la misma proporción (`width × visible nuevo / visible anterior`): la
   imagen no se agranda al quitarle un lado.
5. **Recortar (Insertar › Imágenes).** Con la imagen seleccionada, el
   modo «Recortar» pone una barra negra en el medio de cada lado y
   esconde las esquinas de tamaño.
   - Arrastrar una barra mueve ese borde. Centrada, el marco se
     recentra, así que el recorte es el doble del movimiento para que el
     borde siga al puntero.
   - Con el teclado, cada barra es un botón: las flechas mueven su borde
     1 % (con Mayús, 5 %), y Enter o Esc terminan el modo.
   - Quitar la selección también termina el modo.
   - Cada gesto es un paso de deshacer.
6. **Quitar recorte** vuelve a la imagen entera, a la misma escala.
7. **Inspector:** «Recorte», con Arriba, Derecha, Abajo e Izquierda en %.
8. **Portapapeles:** copiar y pegar conserva el recorte, ya validado.
9. **Exportar:** a Word y a LaTeX va solo la parte visible, como PNG
   (lienzo del navegador). Así se ve igual en cualquier lector, sin
   depender de `a:srcRect` ni de `trim`/`clip`.

## Consecuencias

- Un archivo del esquema 30 abre igual, con todas sus imágenes enteras.
- Una versión anterior perdería el recorte al guardar y mostraría la
  imagen entera. No se pierde ningún dato.
- Una imagen JPEG recortada va a Word y a LaTeX como PNG: pesa más.
- Verificado:
  - `image-crop.spec.ts`: el arrastre (por color y por geometría), las
    flechas, el Inspector, Quitar recorte, deshacer, los comandos
    apagados, y el tamaño en píxeles del PNG en Word y en LaTeX;
  - esquema 31 en `project.spec.ts`.
- Pendiente: recortar a una proporción fija (1:1, 4:3) y recortar
  diagramas.

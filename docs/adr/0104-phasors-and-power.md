# ADR-0104: Fasores y potencia

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

La galería Eléctrica tenía lo de corriente directa, electrónica y
lógica (ADR-0014, ADR-0097). A los capítulos de corriente alterna de los
libros de circuitos (Hayt, Alexander–Sadiku, Boylestad) les faltaba:
- el diagrama fasorial;
- los triángulos de potencias y de impedancias;
- los fasores trifásicos;
- las conexiones en estrella y en delta.

## Decisión

1. **Biblioteca** `diagramLibraries/phasors.ts`, 6 figuras, solo dibujo:
   - diagrama fasorial: eje de referencia punteado, V y la corriente I
     atrasada φ = 30°, con el arco del ángulo;
   - triángulo de potencias: P, Q y S, ángulo recto marcado y φ;
   - triángulo de impedancias: el mismo triángulo, con R, X_L, Z y θ;
   - fasores trifásicos en secuencia abc, a 0°, −120° y +120°, del mismo
     largo, con la marca de 120°;
   - conexión en estrella: tres impedancias del neutro n a los bornes a,
     b y c, a 120°;
   - conexión en delta: tres impedancias entre a, b y c.
2. **Los ángulos son los de verdad** en el trazo, no a ojo. Nada se
   calcula para el lector.
3. **Letras griegas de LaTeX** en los rótulos: se agregan `\varphi`,
   `\varepsilon` y `\vartheta`. `\varphi` salía tal cual y es la que usan
   los libros para el factor de potencia.
4. **Al final de la galería Eléctrica** (ADR-0099). El buscador también
   encuentra por disciplina: «Fasores y potencia».

## Consecuencias

- La galería Eléctrica pasa a 42 figuras; se compacta en «Más».
- Pruebas en `diagram-phasors.spec.ts`:
  - la galería;
  - los puntos de conexión;
  - I a −30° de V y la φ griega en el rótulo;
  - el triángulo recto (P a 0°, Q a 90°, S a 35°);
  - los fasores trifásicos iguales a 0°, −120° y 120°;
  - las ramas de la estrella iguales a 90°, −30° y −150°;
  - axe.

  Revisión visual.

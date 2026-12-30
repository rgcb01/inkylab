# ADR-0063: Estilos de numeración de las listas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Las listas numeradas solo tenían «1.». En un libro de ingeniería los
incisos van con «a)», los pasos con «1)» y los apartados con «i)» o «I.».
Al anidar listas, Word sigue la serie 1. › a. › i.; la hoja repetía «1.»
en todos los niveles.

## Decisión

1. Inicio › Párrafo › menú «Numeración». Seis estilos: «1.», «1)»,
   «a)», «i)», «A.» e «I.». Cada uno se muestra con su muestra delante.
   - Se aplica a la lista de la selección.
   - Si la selección no está en una lista, la crea.
   - Es un solo paso de deshacer.
   - En una lista de Problemas (ADR-0045) está desactivado, porque su
     número es el del capítulo.
2. Se guarda como `data-list-style` en `<ol>`. «1.» es el valor por
   omisión y no se escribe.
3. Las listas anidadas sin estilo propio siguen la serie de Word:
   1. › a. › i.
4. Exportación:
   - **Word**: una definición de numeración por estilo
     (`ink-ordered-<estilo>`). Una lista anidada con otro estilo abre su
     propia instancia.
   - **LaTeX**: `enumitem`, con `[label=\alph*)]` en la lista que tiene
     estilo y `\setlist` para la serie de las anidadas.

## Consecuencias

- Esquema 40 (`data-list-style`).
- Verificado: `list-style.spec.ts`. La hoja, el PDF de LaTeX y el .docx
  en LibreOffice muestran 1. › a. › i. y «a) Inciso».

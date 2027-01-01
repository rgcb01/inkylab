# ADR-0109: Procesos químicos

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los libros de balances, operaciones unitarias y reactores (Felder,
Seader, Fogler, Perry) dibujan diagramas de flujo de proceso: columnas,
reactores, tambores, intercambiadores, ciclones e instrumentos. La
galería Térmica y fluidos ya tenía tanque, bomba, compresor, válvula, el
intercambiador sencillo y el flash; faltaban los equipos de proceso.

## Decisión

1. **Biblioteca** `diagramLibraries/process.ts`, 11 figuras:
   - **columna de destilación** completa:
     - la columna con sus platos;
     - el vapor de domo al condensador;
     - el tanque de reflujo, con el reflujo de regreso y el destilado D;
     - la alimentación F;
     - los fondos B, con el rehervidor y su vapor de regreso.

     Puntos de conexión en F, D y B.
   - **columna de platos**: platos parejos, cada uno con su bajante,
     alternado de lado;
   - **columna empacada**: dos lechos con relleno en rayado cruzado, el
     distribuidor de líquido y sus cuatro boquillas;
   - **reactor agitado** y **reactor con chaqueta**: motor M, flecha,
     turbina, nivel ▽, entrada y salida; la chaqueta trae su entrada y su
     salida;
   - **reactor tubular** con la flecha del flujo y el elemento ΔV (F_A0,
     F_A, ΔV), como en Fogler;
   - **tambor separador**: entrada, vapor arriba, líquido abajo y el nivel;
   - **intercambiador de tubos y coraza**: cabezales, tubos, mamparas
     alternadas y boquillas de los dos lados;
   - **ciclón**: entrada tangencial, buscador de vórtice y la salida de
     sólidos;
   - **instrumentos de ISA-5.1**: la burbuja en campo y en tablero (con
     la raya), con las letras arriba y el número abajo, editables («TC,
     101»).
2. Los recipientes llevan cabezas elípticas 2:1, como los de proceso.
3. **Al final de la galería Térmica y fluidos** (ADR-0099). El buscador
   también encuentra por disciplina: «Procesos químicos».

## Consecuencias

- La galería Térmica y fluidos pasa a 50 figuras; se compacta en «Más».
  El buscador de figuras es la forma rápida de llegar.
- Pruebas en `diagram-process.spec.ts`:
  - la galería;
  - los puntos de conexión de cada equipo;
  - los platos parejos y alternados;
  - el relleno a ±45° dentro de los lechos;
  - la destilación con F a la izquierda y D arriba de B;
  - la raya del instrumento de tablero y sus rótulos dentro de la
    burbuja;
  - axe.

  Revisión visual.
- Pendiente:
  - líneas de señal de ISA (neumática, eléctrica) como estilos de las
    líneas del usuario;
  - elegir el número de platos en el Inspector.

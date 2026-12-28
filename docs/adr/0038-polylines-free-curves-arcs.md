# ADR-0038: Polilíneas, curvas libres y arcos

## Estado

Aceptada (2026-12-28). Hecha.

## Contexto

Una línea del diagrama podía ser recta o tener una sola panza (una
Bézier cuadrática, ADR-0016 §Curvas y gráficas). Con eso no se dibujaba:
- un perfil con varios quiebres;
- una curva que suba y baje, como una onda o una trayectoria con
  inflexión;
- un arco de círculo de verdad, que es como se marca un ángulo en un
  libro y lo que hace falta para una cota angular.

draw.io tiene puntos de paso arrastrables y curvas.

## Decisión

1. **Una línea, cinco trazos.** `LineShape` gana tres campos
   opcionales; una línea sin ellos queda igual, y el formato de archivo
   no cambia de versión:
   - `points`: vértices de en medio, en orden;
   - `smooth`: con `points`, una curva suave por todos ellos
     (Catmull-Rom llevada a Béziers cúbicas);
   - `arc`: con `bend`, un arco de círculo por los dos extremos y el
     punto del medio, en vez de la Bézier.

   El Inspector los muestra como un solo campo «Trazo»: Recta, Curva,
   Arco de círculo, Polilínea o Curva libre (`withTrace`). Al cambiar se
   conserva lo que se pueda: la panza de una curva pasa a ser el vértice
   del medio de una polilínea, y al revés.
2. **Vértices con el ratón**, como en draw.io:
   - cada vértice tiene su manija y se arrastra; se ajusta como un
     extremo, a la grilla, a otra forma o a un ángulo notable, y se
     redondea a la unidad;
   - el punto chico del medio de cada tramo agrega un vértice ahí;
   - doble clic en un vértice lo quita; sin ninguno, la línea queda
     recta.

   Cada cambio es un paso de deshacer.
3. **Lo que ya funcionaba sigue funcionando con los trazos nuevos:**
   - mover, alinear, pegar a otra forma y copiar corren también los
     vértices;
   - la etiqueta va a la mitad del largo, del lado de afuera del tramo;
   - la zona sombreada y el área de ciclo siguen el trazo real
     (`lineSteps`);
   - las puntas de flecha;
   - la imagen exportada.
4. **En la cinta:**
   - Formas suma Curva libre, Polilínea y Arco;
   - Estática suma la Cota angular: un arco con sus dos puntas y θ.

   Una forma nueva se acomoda por la caja de su trazo entero (vértices
   y panza del arco), no por la de sus dos extremos.
5. **Al leer**, `points` que no sean una lista de puntos finitos (como
   mucho 200) se descartan y la línea queda recta (`validPoints`): en el
   documento y en Mis figuras.

En la misma tanda se corrigió el voseo de la interfaz en español. Eran
25 cadenas, como «Seleccioná», «Arrastrá» o «podés», que ahora dicen
«Selecciona», «Arrastra» y «puedes»: la interfaz se dirige al usuario
de tú.

## Costo en la cinta

Formas pasa de 5 a 7 columnas. A 1920 px cabe todo, igual que antes. A
2560 px Estática, que también creció, queda compacta como las demás
bibliotecas; su prueba acepta las dos formas.

## Alternativas descartadas

- **Un tipo de forma nuevo** (`path`). Habría que repetir en él mover,
  pegar, etiquetar, sombrear, exportar y el Inspector de las líneas.
  Agregar campos a la línea reutiliza todo eso.
- **Dibujar haciendo clic punto por punto** en un modo aparte. Es más
  lento que soltar una polilínea y arrastrar sus vértices, y suma un
  modo que hay que saber cerrar.

## Límites

- Los vértices se mueven solo con el ratón; con el teclado se cambian el
  trazo y los extremos, no los vértices de en medio.
- No hay arcos elípticos ni Béziers con manijas de control propias.

## Pruebas

`tests/e2e/diagram-polylines.spec.ts` (3 pruebas):
- la cinta ofrece las formas nuevas;
- la cota angular sale con sus puntas y θ;
- el arco es un círculo de verdad: cada punto del trazo está a la misma
  distancia del centro, y su punto del medio cae donde debe;
- pasar de arco a curva conserva la panza;
- en una polilínea: mover, agregar y quitar vértices, deshacer, pasar a
  curva libre y a recta, y moverla entera con sus vértices.

Pasan las suites de diagramas, cinta, atajos, paleta e Inspector.
Capturas a 1024, 1366, 1600 y 1920 px y del lienzo.

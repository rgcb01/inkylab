# ADR-0068: Ordenar tabla

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Una tabla de propiedades se ordena por una columna (de menor a mayor
conductividad, por nombre). Hacerlo a mano es copiar y pegar renglones.

## Decisión

1. **Dónde**: Herramientas de tabla › Datos › Ordenar › «Ascendente» /
   «Descendente». Ordena por la columna del cursor. Un paso de deshacer.
2. **Qué compara** (`tableSort.ts`):
   - si todas las celdas llenas de la columna son números, compara
     números. Acepta coma decimal, el signo menos (−) y exponente;
   - si no, compara texto en español (`Intl.Collator`, con números
     dentro del texto en su orden: «Muestra 2» antes de «Muestra 10»);
   - las celdas vacías van al final; los iguales conservan su orden.
3. El renglón de títulos se queda arriba. Con celdas combinadas, o con
   menos de dos renglones que ordenar, el menú se deshabilita con la
   razón.
4. No cambia el archivo: ordenar mueve renglones.

## Consecuencias

- Verificado: `table-sort.spec.ts` (números de menor a mayor y al revés
  con título y vacías; texto y deshacer; coma, menos y exponente sin
  título; celdas combinadas).

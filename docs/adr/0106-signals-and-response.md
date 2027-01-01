# ADR-0106: Señales y respuesta

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los libros de control, señales, circuitos y vibraciones (Ogata, Nise,
Oppenheim) dibujan a mano, en el texto:
- señales de prueba;
- formas de onda;
- la respuesta al escalón con sus especificaciones (sobrepaso, tiempo
  pico, asentamiento);
- el esqueleto de un diagrama de Bode.

No son gráficas de datos (para eso está el bloque de gráfica): son
figuras de explicación. El dibujo tenía ejes y curvas libres, pero había
que trazarlas a ojo.

## Decisión

1. **Biblioteca** `diagramLibraries/signals.ts`, 9 figuras, cada una
   con sus ejes:
   - escalón u(t), impulso δ(t − t₀) y rampa r(t);
   - senoide con su periodo T acotado;
   - ondas cuadrada (mitad y mitad) y triangular;
   - decaimiento exponencial con τ, su tangente en 0 y 0.368;
   - respuesta al escalón subamortiguada con M_p, t_p, t_s, el valor
     final y la banda del 2 %;
   - diagrama de Bode de magnitud de un polo, con las asíntotas (0 dB y
     −20 dB/década), la marca de ω_c y la curva real.
2. **Curvas con su fórmula**, no a ojo, porque en un libro se nota:
   - segundo orden con ζ = 0.3, sobrepaso e^(−ζπ/√(1−ζ²));
   - t_s = 4/(ζω_n);
   - x = e^(−t/τ);
   - |G| = −10·log₁₀(1 + (ω/ω_c)²).

   Es trazo: no se le muestra al lector ningún valor calculado, y la
   regla de no calcular en los dibujos (ADR-0016) sigue.
3. **Rótulos en su lugar** con `side` (ADR-0105), y el signo menos
   tipográfico (−), no el guion.
4. **Al final de la galería Control** (ADR-0099). El buscador también
   encuentra por disciplina: «Señales y respuesta».

## Consecuencias

- La galería Control pasa a 27 figuras; se compacta en «Más».
- Pruebas en `diagram-signals.spec.ts`:
  - la galería;
  - el punto de conexión en el origen;
  - el sobrepaso de la fórmula;
  - 1/e en τ, con la tangente de la misma pendiente que la curva;
  - −3 dB en ω_c y −20 dB por década;
  - la onda cuadrada mitad y mitad;
  - axe.

  Revisión visual.
- Pendiente: cambiar ζ, τ o el periodo desde el Inspector. Hoy se
  cambian redimensionando la figura.

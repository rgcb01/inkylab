# ADR-0107: Transferencia de calor

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Un libro de transferencia de calor (Çengel, Incropera) repite las mismas
figuras en cada capítulo:
- la pared compuesta con su perfil de temperatura;
- la red de resistencias térmicas;
- la aleta;
- el tubo aislado en corte;
- la capa límite;
- la superficie que radia.

La galería Térmica y fluidos tenía equipos, ciclos y fluidos, pero no
estas figuras.

## Decisión

1. **Biblioteca** `diagramLibraries/heat.ts`, 6 figuras:
   - **pared compuesta** de tres capas, con el aislante rayado, la película
     de convección a cada lado, el perfil de temperatura y el flujo Q̇;
   - **red de resistencias térmicas**: seis temperaturas, cinco
     resistencias (R_conv1, R₁, R₂, R₃, R_conv2) y Q̇;
   - **aleta** de punta aislada, con la convección arriba y abajo y, debajo
     y alineado con ella, su perfil θ/θ_b;
   - **tubo aislado** en corte: pared rayada, aislante y radios r₁, r₂, r₃;
   - **capa límite de convección**: perfil de velocidad con flechas, δ, y
     el calor que sale de la superficie;
   - **radiación de una superficie**: flechas onduladas, ε y T_s.
2. **El trazo sale de la física**, no a ojo:
   - en la pared, cada capa baja la temperatura en proporción a L/k, así
     que k·dT/dx es el mismo en todas;
   - la aleta sigue θ/θ_b = cosh m(L − x)/cosh mL con mL = 1.5;
   - la capa límite sigue u/u_∞ = 3/2·η − 1/2·η³.

   Es trazo: no se le muestra al lector ningún valor calculado (ADR-0016).
3. **T_∞**: los rótulos entienden `\infty`.
4. **Al final de la galería Térmica y fluidos** (ADR-0099). El buscador
   también encuentra por disciplina: «Transferencia de calor».

## Consecuencias

- Pruebas en `diagram-heat.spec.ts`:
  - la galería;
  - el mismo k·dT/dx en las tres capas;
  - seis nudos y doce rótulos en la red;
  - la aleta en 1 en la base y en 1/cosh mL en la punta, con la punta
    plana;
  - tres círculos concéntricos en el tubo;
  - el perfil cúbico de la capa límite;
  - axe.

  Revisión visual.
- Pendiente: elegir en el Inspector el número de capas de la pared o mL
  de la aleta.

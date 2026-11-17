# ADR-0006: Documento maestro v1.0 como línea base de diseño

## Estado

Aceptado (2026-11-16).

## Contexto

El usuario aportó el *Master Design Document v1.0* de Scientific Ink
([MASTER_DESIGN.md](../MASTER_DESIGN.md)): 17 direcciones generales, una
suite modular (InkX) cuya primera aplicación es InkNote, un modelo de
cálculo vivo con alcances, un formato de proyecto híbrido y un alcance
recomendado para la primera versión. El propio documento dice que no
certifica implementación, que sus detalles técnicos son puntos de partida
sujetos a auditoría, y pide registrar las decisiones como ADR sin
sobreescribir el trabajo existente.

## Decisión

1. El documento maestro es la **línea base de dirección de producto**.
   Precedencia en caso de conflicto: reglas de `CLAUDE.md` → ADR aceptados
   → documento maestro → resto de `docs/`. Un conflicto se resuelve con un
   ADR nuevo, nunca cambiando el código en silencio.
2. El **roadmap M00–M26 se conserva** sin renumerar; la agrupación del
   documento (§07) se añade a ROADMAP.md como orden de entregas.
3. **InkNote inicial** (§08) es la primera entrega pública útil, distinta
   de M26/1.0. Sus criterios de aceptación se adoptan como objetivo de la
   rama M04–M09 + PDF básico.
4. Orden de trabajo inmediato: cerrar las brechas de paginación, impresión
   y persistencia antes de motores especializados (§07), con accesibilidad
   y PDF básico tempranos.
5. Lema de producto «The open scientific suite»; «Write, calculate, design
   and publish» queda como descriptor.

## Pendientes (requieren decisión explícita del usuario)

- **Nombre de la aplicación**: la app se llama hoy "Scientific Ink" en la
  ventana; el documento la llama InkNote. Renombrar afecta el título,
  `productName` y posiblemente el identificador Tauri (que movería el
  directorio de datos: recientes y borradores). Requiere una migración de
  datos explícita (BRAND_GUIDELINES.md §Nombre en el producto).
- **Tres tokens de superficie** difieren del documento (paneles claro y
  oscuro, workspace claro; ver MASTER_DESIGN_AUDIT.md §01). Cambiarlos
  reduce la separación por tono entre panel y área de trabajo; decidir con
  capturas antes y después y axe.
- **Separación del Core y contratos mínimos de módulos**: el documento pide
  prepararlos desde ahora. Propuesta: definirlos junto con ADR-0007 (el
  primer servicio científico compartido: unidades y grafo), no como una
  reestructuración aparte.
- **Capa de traducción** (inglés + español): elegir el mecanismo antes de
  que crezca el número de textos. → Resuelto en ADR-0009.

## Consecuencias

- MASTER_DESIGN_AUDIT.md registra qué del documento existe y qué no; se
  actualiza al cerrar cada milestone.
- Ninguna dirección del documento aparece en la interfaz como botón o
  función hasta estar implementada y verificada.

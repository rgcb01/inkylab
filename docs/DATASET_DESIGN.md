# Datasets científicos — M10.3

Una tabla enriquecida puede contener párrafos, cálculos y figuras;
un dataset contiene datos con semántica por columna. No se infieren
unidades a partir de títulos.

- Identidad estable del dataset y columnas, independiente de etiqueta
  y posición. M10.3a valida ids de columna únicos.
- Tipo explícito: texto o número. Unidad declarada, separador decimal
  explícito y sin inferir separadores de miles.
- Texto original como autoridad. Valores SI y dimensiones derivados
  por engineering-core::dataset. Vacío distinto de cero.
- No se evalúan fórmulas externas al importar. Los cálculos de Inky
  se integrarán después con el grafo de dependencias.
- Diagnósticos 1-based; no alimentar gráficas con observaciones
  inválidas ni eliminarlas silenciosamente.
- Primera porción: unidades simples de units::unit, incluidos
  prefijos; no compuestas, temperaturas afines ni incertidumbre.

## Integración pendiente

Vínculo explícito a tabla, metadatos persistentes, edición en inspector
y round-trip antes de ampliar el esquema .engnb. Los metadatos no deben
depender de índices que cambian al insertar/eliminar columnas. Los
encabezados visuales no son ids. No guardar copias divergentes.
Gráficas y fórmulas deben referenciar ids estables, no posiciones ni
títulos, y mostrar diagnósticos al invalidar la fuente.

## Validación

Seis pruebas Rust iniciales: prefijos SI, texto, vacíos, decimal
explícito, notación científica, ids, forma rectangular y errores de
rango. CI pendiente. No hay UI ni API IPC en M10.3a.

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

## M10.3b — vista previa contextual (en revisión)

El inspector usa validate_dataset por IPC. Seleccionar una tabla permite
declarar encabezado opcional, tipos, nombres, unidad simple y separador
decimal, y pedir validación explícita. Se muestran las primeras cinco filas
en SI o el primer diagnóstico localizado (coordenadas de la tabla).
Solo se leen celdas simples: se rechazan combinaciones, bloques científicos,
tablas irregulares y más de 50 columnas, 1000 celdas o 100 000 caracteres.
No se cambia el documento. Editar la tabla o salir de ella descarta
la configuración temporal; aún no hay identificadores persistentes ni
gráficas vinculadas. Los ids de vista previa no son referencias durables.
Prueba E2E con IPC simulado; CI y validación nativa pendientes.

## M10.3c.1 — contrato de identidad persistente (en revisión)

Se propone metadata versionada e independiente de los datos: UUID del
dataset, indicador de primera fila como encabezado y descriptores de
columnas con UUID, etiqueta, tipo y unidad/separador cuando corresponde.
El parser acotado rechaza íntegramente metadata inválida. Las etiquetas
pueden repetirse y no sirven como identidad.

Cada celda deberá llevar el UUID de su columna. La resolución comprueba
todas las filas y reordena descriptores solo si se mueve una columna
completa. Una columna insertada, eliminada, duplicada, una fila nueva
sin marcas o cualquier inconsistencia impide evaluar hasta resolver
explícitamente el cambio. La copia de dataset requiere UUID nuevos y
remapear sus marcas de celda; no reescribe referencias de gráficas.

Esta porción implementa únicamente el contrato y cinco pruebas puras.
No registra atributos HTML, no modifica el esquema 14 ni conecta el
inspector al guardado. La siguiente porción debe añadir atributos,
transacciones de edición y copia, migración 14 → 15, recuperación y
pruebas de reapertura. No se debe activar persistencia parcial.

## M10.3c.2a — adaptador de almacenamiento en tabla (en revisión)

DatasetTableStorage declara atributos opcionales data-ink-dataset en
table y data-ink-column-id en tableCell/tableHeader. attachDataset
prepara una transacción atómica, sin cambiar el texto, y rechaza nodos
obsoletos, ids de dataset repetidos, estructura no rectangular y marcas
previas. readStoredDataset comprueba todos los ids y devuelve filas
literales; no evalúa ni recupera columnas por posición.

Dos pruebas de transacciones ProseMirror y round-trip JSON añadidas.
La extensión todavía no se registra en EditorInstance. Falta política
de copia/corte, conexión al inspector, migración de esquema y pruebas
de round-trip HTML y archivo real. No se activa persistencia parcial.

### Política de copiado inicial (en preparación)

prepareDatasetPaste duplica tablas completas en slices cerrados con
UUID nuevos de dataset y columnas; conserva sus valores y unidades.
Slices abiertos, rangos parciales y tablas inválidas pierden solamente
las marcas científicas, nunca los datos literales. No se reescriben
referencias externas al dataset. Se añaden dos pruebas de esta política.
El helper no está conectado todavía al portapapeles: falta distinguir
corte, movimiento y pegado real antes de activar el esquema 15.

## M10.3c.3 — activación (en revisión)

Se registra DatasetTableStorage, se conecta prepareDatasetPaste y se
incrementa el esquema a 15. Después de una validación explícita,
el usuario puede guardar la configuración en la tabla. El inspector
restaura las columnas guardadas y permite revalidar al modificar datos.
Configuración guardada de solo lectura por ahora. Identidades
inconsistentes o duplicadas impiden validar. Una tabla antigua no se
convierte automáticamente. Se añadió un flujo E2E de abrir esquema 14,
asociar dataset, guardar 15 y reabrir con disco e IPC simulados.

La copia de tabla completa recibe identidades nuevas; rangos abiertos
pierden marcas científicas. Cortar y pegar no preserva la identidad
original; no hay aún gráficas dependientes. El movimiento con identidad
conservada, edición/reparación de configuración, validación de copia
real, recuperación nativa y CI siguen pendientes. No se garantiza
todavía un round-trip de referencias entre documentos.

## M10.4a — fuente de gráficas vinculadas (en revisión)

Una referencia contiene tres UUID: dataset, columna X y columna Y.
Se resuelve contra el documento actual y exige un único dataset con
marcas consistentes y dos columnas numéricas distintas. El orden
físico de las columnas no es parte de la referencia. Toda la tabla
se valida por IPC con validate_dataset; se proyectan los resultados
SI a muestras XY, conservando dimensiones y orden de filas.

Un valor ausente en X o Y bloquea la gráfica con diagnóstico de fila
y columna; no se convierte a cero ni se omite silenciosamente.
También se rechazan errores de validación en otras columnas,
respuestas IPC inconsistentes y fuentes borradas o duplicadas.
Cinco pruebas de resolución y proyección con motor simulado.

Esta porción aún no registra referencias en los nodos de gráfica,
no cambia el esquema 15 y no activa evaluación reactiva. La siguiente
integración debe persistir referencias, invalidar el resultado al editar
la fuente y descartar respuestas IPC obsoletas, además de mostrar
unidades SI y diagnósticos localizados en el editor.

## M10.4b — evaluación reactiva (en revisión)

Se añade un tipo de gráfica linked y tres referencias UUID en el HTML.
El lote de gráficas tradicionales permanece separado del de fuentes
vinculadas. La firma de evaluación incluye columnas resueltas, filas
literales y diagnósticos de fuente. Cuando cambia, se invalida el
resultado vinculado inmediatamente y se descartan respuestas obsoletas
incluso durante el debounce de 200 ms. Las etiquetas muestran dimensiones
SI; una fuente inválida no conserva una curva anterior. No se guardan
muestras derivadas. El selector de fuentes queda para M10.4c: el tipo
vinculado se puede abrir desde un archivo, no crearlo desde la cinta.
Migración aditiva a esquema 16. CI y prueba nativa pendientes.

## M10.4c — selector visual (en revisión)

El tipo Dataset vinculado queda habilitado en la gráfica. El usuario
elige explícitamente una tabla del documento y dos columnas numéricas.
Las opciones muestran etiqueta, unidad declarada y una abreviatura
del UUID para distinguir fuentes con nombres iguales. No se selecciona
una tabla ni columna automáticamente. Cambiar el dataset limpia ambos
ejes; el selector impide escoger el mismo eje dos veces.

Solo se ofrecen tablas estructuralmente válidas, con UUID único y dos
columnas numéricas como mínimo. Una referencia desaparecida conserva
su identidad y muestra Fuente no disponible; no se reasigna por orden
ni título. La lista se actualiza al editar el documento y al cambiar
el idioma. La gráfica mantiene la validación estricta del motor y
muestra dimensiones SI, no la unidad original como si fuera SI.

Se amplía la prueba E2E de gráfica vinculada para seleccionar la fuente
y los ejes desde la UI. Sin cambio adicional del esquema 16. CI,
validación nativa y pruebas de copia/movimiento entre documentos
pendientes.

## M10.5a — edición de configuración persistida (en revisión)

El inspector permite editar explícitamente la configuración, cancelar
el borrador o aplicar tras una validación del motor. Se conservan los
UUID del dataset y de todas sus columnas, las marcas de las celdas y
el texto literal. Cambiar unidades o tipos reinterpreta los valores;
no modifica ni convierte el texto, y se informa al usuario antes de
aplicar. El cambio se realiza en una sola transacción de ProseMirror.
Se rechazan revisiones obsoletas, cambios de identidad, datasets
ambiguos e inconsistencias estructurales. Una gráfica enlazada seguirá
la misma columna; si deja de ser numérica mostrará un diagnóstico.

Se añaden dos pruebas de transacción y se amplía la prueba de reapertura
para editar unidad desde el inspector y verificar los UUID guardados.
No cambia el esquema 16. Reparación estructural, pruebas explícitas
de undo/redo, corte/movimiento y validación nativa aún pendientes.

## M10.5b — reparación estructural conservadora (en revisión)

Una tabla inconsistente ofrece preparar una reparación explícita.
La estructura debe ser rectangular, simple y conservar al menos una
identidad de columna conocida. Una marca superviviente inequívoca
permite rellenar marcas ausentes de esa columna. Una columna sin
marcas recibe UUID nuevo y tipo texto; se eliminan del contrato los
UUID de columnas desaparecidas. No se adivinan identidades por
etiquetas ni posiciones. Marcas contradictorias, duplicadas, ajenas
o ausencia total de evidencia impiden reparar.

El plan muestra las columnas nuevas, eliminadas y marcas a recuperar;
advierte qué UUID pierden las referencias. Se valida por IPC antes de
aplicar en una única transacción, rechazando cambios de revisión
o identidades duplicadas en el documento. El texto literal no cambia.
Las columnas eliminadas no se reasignan a gráficas antiguas. El
inspector permite configurar las nuevas después de reparar.

Tres pruebas de transacción cubren pérdida de marcas, sustitución
de columnas y conflicto. No cambia el esquema 16. Falta comprobar
la interacción de comandos reales de tabla, undo/redo, corte/movimiento
y recuperación en la aplicación nativa.

## M10.5c — historial científico (en revisión)

La asociación inicial, edición de configuración y reparación estructural
son transacciones atómicas con closeHistory para separarlas de la
operación anterior. Undo/redo restaura el documento y sus identidades
originales, no vuelve a generar UUID ni guarda resultados derivados.
Las gráficas vinculadas recalculan a partir de la revisión restaurada.

Dos pruebas de historial ProseMirror comparan documentos completos
antes y después de undo/redo; se amplía la prueba E2E de gráfica
vinculada para restaurar datos inválidos y volver al diagnóstico.
La política de corte/movimiento y las pruebas nativas siguen pendientes.

## M10.5d — cierre y eficiencia (en revisión)

El índice de tablas se comparte por documento ProseMirror inmutable;
un documento nuevo no reutiliza el índice anterior. Cada lote
comparte la promesa de validación Rust de columnas y filas iguales,
independientemente de los ejes de cada gráfica. No se persisten
valores derivados ni se cachea entre lotes. La política fail-closed
y la secuencia que descarta resultados obsoletos no cambian.

Dos pruebas verifican una sola validación para veinte gráficas
y resolución/proyección en el límite de 1000 celdas (IPC simulado).
No son mediciones de latencia o memoria del binario nativo.

Copia/corte: las tablas completas copiadas reciben nuevas identidades;
rangos parciales pierden marcas de origen. Una gráfica copiada conserva
sus referencias originales; no se vincula a un dataset copiado
automáticamente. El corte/pegado no es movimiento con identidad
conservada. Los datos literales se mantienen y una referencia sin
fuente muestra un diagnóstico. Este límite requiere seguimiento
explícito; no se da por probado el portapapeles nativo.

Criterios de cierre: CI de #25–#27 y de esta rama, integración en main,
y verificación manual nativa de edición, reapertura, portapapeles,
historial, exportación y rendimiento. El esquema permanece en 16.

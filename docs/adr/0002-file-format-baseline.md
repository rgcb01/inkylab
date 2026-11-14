# ADR-0002: Baseline del formato de archivo

## Estado

Aceptado como baseline (M00); el esquema completo se formaliza en M04/M06 y
puede dar lugar a un ADR posterior si cambia sustancialmente.

## Contexto

El documento debe ser portable, abierto, versionado, legible/depurable y
seguro de escribir (sin corrupción ante fallos a mitad de escritura). No debe
depender de un servidor ni de una base de datos propietaria para ser el
formato "fuente de verdad" de un documento del usuario.

## Decisión

- Contenedor propio, estructurado y versionado (campo de esquema explícito
  desde el primer archivo que se escriba), con extensión temporal `.engnb`.
- Contenido legible/inspeccionable (no un blob binario opaco) para poder
  diagnosticar corrupción y dar soporte.
- Todo guardado es atómico: escribir a archivo temporal + rename atómico,
  nunca sobrescritura in-situ del archivo original.
- SQLite (o equivalente) se reserva para metadatos de workspace/índices/
  recuperación local — nunca como el formato portable del documento en sí.
- Bloques de tipo desconocido (de una extensión no instalada) se preservan
  íntegros al reabrir el archivo, en vez de descartarse.

## Por qué

- Un formato propietario binario opaco dificulta el diagnóstico de bugs de
  persistencia y la recuperación de datos del usuario — ambos principios no
  negociables del producto (local-first, sin pérdida de datos).
- Versionar desde el primer archivo evita una migración dolorosa "big bang"
  más adelante: cada cambio de esquema futuro ya tiene un lugar donde
  declararse.

## Consecuencias

- Cada cambio al modelo de documento (M04 en adelante) debe acompañarse de:
  incremento de versión de esquema, ruta de migración, y una prueba que abra
  un archivo de la versión anterior.
- El nombre de extensión (`.engnb`) es temporal y cambiará junto con el
  naming final del producto; no se debe hardcodear en lógica de negocio sin
  pasar por una sola constante central.

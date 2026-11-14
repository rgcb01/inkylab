---
name: local-first-architecture
description: Usar al diseñar el formato de archivo, la persistencia en disco, la recuperación ante fallos o cualquier decisión que afecte dónde y cómo se guardan los datos del usuario. El software es local-first: los datos del usuario viven en su máquina y son privados por defecto.
---

# Local-First Architecture

Esta skill cubre cómo el software guarda, recupera y protege los datos del
usuario. El principio rector es local-first: el archivo en disco del usuario es
la fuente de verdad, no un servidor; la privacidad es el comportamiento por
defecto, no una opción que hay que activar.

## Formato de archivo

- El formato de archivo propio es versionado explícitamente desde el día uno
  (campo de versión de esquema en el archivo). Toda lectura verifica la versión
  y sabe migrar desde versiones anteriores soportadas.
- El formato debe ser legible/depurable (p. ej. un contenedor estructurado con
  partes inspeccionables), no un blob binario opaco, para poder diagnosticar
  archivos corruptos o dar soporte.
- Guardar es una operación atómica: escribir a un archivo temporal y reemplazar
  el original (rename atómico), nunca sobrescribir el archivo original en sitio,
  para que un corte de luz o un crash no deje un archivo a medio escribir.

## Persistencia y recuperación

- Autoguardado periódico de recuperación (independiente del guardado explícito
  del usuario), de forma que cerrar inesperadamente nunca pierda más de unos
  pocos minutos de trabajo.
- Al abrir el software tras un cierre anómalo, detectar que hay una recuperación
  pendiente y ofrecerla explícitamente al usuario, nunca descartarla en
  silencio ni aplicarla sin avisar.
- Mantener un historial local de versiones del documento (aunque sea simple,
  tipo "puntos de restauración") para poder volver atrás sin depender de undo
  en memoria, que se pierde al cerrar la app.

## Privacidad por defecto

- Ninguna función envía el contenido del documento a un servidor externo sin una
  acción explícita e informada del usuario (p. ej. exportar o compartir).
- Cualquier telemetría, si existe, es opt-in, mínima, y nunca incluye contenido
  del documento del usuario.
- Los archivos temporales y de recuperación se guardan en ubicaciones
  controladas por el usuario o estándar del sistema, nunca en ubicaciones
  ocultas sin documentar, y se limpian cuando ya no son necesarios.

## Checklist antes de dar por terminada una feature de persistencia

1. ¿El formato de archivo tiene versión de esquema y ruta de migración?
2. ¿El guardado es atómico (no puede corromper el archivo si falla a mitad)?
3. ¿Existe autoguardado de recuperación y se ofrece explícitamente al reabrir?
4. ¿Algún dato del documento sale de la máquina del usuario sin una acción
   explícita suya?
5. ¿Se probó abrir un archivo guardado con una versión anterior del esquema?

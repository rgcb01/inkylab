# Seguridad, confiabilidad y accesibilidad

## Seguridad y confiabilidad

- Guardado atómico, snapshots de recuperación, manejo explícito de errores,
  detección de archivos corruptos, validación de formato de archivo, parsing
  seguro.
- Límites en archivos importados y assets embebidos; protección contra
  documentos maliciosos.
- Auditoría de dependencias.
- Capacidades de Tauri restringidas al mínimo necesario; Content Security
  Policy configurada explícitamente.
- Sin solicitudes de red no solicitadas; sin secretos hardcodeados; sin
  telemetría por defecto.
- Ejecución remota de cómputo (futura, M22) siempre explícitamente
  autorizada por el usuario; nunca se sube un documento privado, dato
  experimental o información de la empresa por defecto.
- Sistema de extensiones (M21): límites de permisos y aislamiento definidos
  antes de soportar extensiones no confiables; nunca ejecución de código
  arbitrario sin consentimiento explícito.

## Accesibilidad

Ver skill [[accessibility]] para el detalle operativo. Resumen: controles
semánticos, gestión de foco accesible, navegación completa por teclado, alto
contraste, nombres accesibles y comportamiento apropiado de lector de
pantalla, probados en flujos reales de la aplicación (no solo revisión de
código).

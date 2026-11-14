# Estrategia de pruebas

Detalle operativo en skill [[engineering-qa]].

## Tipos de prueba requeridos por milestone (cuando aplique)

Pruebas unitarias e de integración en Rust, pruebas unitarias de frontend,
pruebas end-to-end con Playwright, pruebas de regresión visual, pruebas de
interacción por teclado, pruebas de accesibilidad, pruebas de persistencia y
recuperación, pruebas de migración de formato de archivo, pruebas de
validación numérica, benchmarks de rendimiento.

## Reglas

- Usar soluciones analíticas, casos de referencia publicados o software
  validado independiente para verificar cómputos científicos.
- Incluir casos límite, entradas inválidas y umbrales de tolerancia
  explícitos. Usar property-based testing donde sea apropiado.
- Nunca escribir una prueba que simplemente duplique una asunción incorrecta
  de la implementación.
- Nunca alterar un resultado esperado solo para que una prueba pase.
- Un bug reportado se convierte primero en una prueba que lo reproduce; luego
  se corrige el código (red/green — ver skill `test-driven-development`).

## QA visual (por cada milestone de UI significativo)

1. Levantar la aplicación.
2. Inspeccionarla con Playwright o automatización de escritorio apropiada.
3. Capturar screenshots de flujos reales.
4. Revisar jerarquía visual, espaciado, tipografía, consistencia y
   alineación.
5. Probar en 1280×720, 1366×768 y 1920×1080.
6. Probar tema claro y oscuro.
7. Probar navegación por teclado.
8. Corregir lo encontrado.
9. Re-ejecutar las pruebas visuales y funcionales.

Las pruebas de navegador no sustituyen pruebas específicas de escritorio
nativo. Nunca declarar una interfaz "pulida" basándose solo en el código
fuente. Usar documentos científicos realistas como ejemplos, no contenido de
dashboard placeholder genérico.

## Definición de hecho (ver también skill `milestone-workflow`)

Un milestone está completo solo cuando: sus features funcionan de verdad, la
implementación sigue la arquitectura, las pruebas relevantes pasan, la
corrección científica se validó donde aplica, las regresiones de rendimiento
se entendieron y abordaron, los flujos de UI relevantes se inspeccionaron
visualmente, no quedan bugs críticos conocidos, la documentación está
actualizada, las limitaciones están registradas honestamente, y la
aplicación compila exitosamente. Compilar no es lo mismo que terminar una
feature.

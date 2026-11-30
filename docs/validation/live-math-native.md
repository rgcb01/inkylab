# Verificación nativa de ecuaciones vivas y esquema 8 (Windows)

Estado: protocolo preparado, aún no ejecutado. No confundir el resultado
de Playwright con filesystem/IPC simulados con esta verificación.

## Preparación

Desde una copia de la rama, cerrar la aplicación tras guardar cualquier
trabajo y compilar desde app/:

```powershell
npm ci
npm run tauri build -- --no-bundle
```

Ejecutar el binario recién compilado en target/release/app.exe. Usar
una carpeta de prueba propia dentro de Documentos, nunca documentos de
producción. Guardar las capturas y registrar el commit exacto.

## Fixture de esquema 7

Crear un archivo de texto UTF-8 llamado LiveMath-v7.engnb con este JSON:

```json
{
  "schemaVersion": 7,
  "id": "a0a0a0a0-0000-4000-8000-000000000001",
  "title": "LiveMath-v7",
  "content": "<div data-calculation=\"\" data-expression=\"R := 2 kΩ\"></div><div data-calculation=\"\" data-expression=\"I := 3 mA\"></div><div data-math-block=\"\" data-latex=\"V=I\\\\cdot R\"></div><div data-calculation=\"\" data-expression=\"V*I\"></div><p></p>"
}
```

1. Abrirlo mediante Archivo > Abrir. La ecuación debe ser notación y el
   cálculo dependiente debe dar diagnóstico de variable no definida.
2. Activar Cálculo vivo. Deben aparecer 6 V y 18 mW en los dos resultados.
3. Cambiar I a 4 mA: deben aparecer 8 V y 32 mW, sin reescribir LaTeX.
4. Guardar como LiveMath-v8.engnb. Inspeccionar el JSON en disco: versión
   8, data-live="true", data-math-id UUID y LaTeX conservado; nunca debe
   persistir el resultado derivado ni el DOM de MathLive.
5. Cerrar y reabrir el archivo v8 desde Recientes. Comprobar modo activo,
   resultado 8 V y 32 mW, y que el id permanece igual tras guardar otra vez.
6. Desactivar la ecuación: el cálculo dependiente debe volver a diagnóstico;
   reactivarla debe restaurar los resultados.
7. Probar deshacer/rehacer, tema oscuro e impresión. El botón de activación
   no debe aparecer impreso. Registrar cualquier diferencia visual.
8. Abrir el original v7 para comprobar que sigue intacto y no se activa
   automáticamente. No sobrescribirlo.

## Criterio de aceptación

Todos los valores y diagnósticos deben coincidir con el núcleo real,
la reapertura no debe cambiar identidad ni modo, no debe haber pérdidas
de datos. Adjuntar capturas y fragmentos no sensibles de los archivos de
prueba. Pendiente también medir arranque/RAM con MathLive y búsqueda en
documentos grandes con el protocolo de PERFORMANCE_BUDGET.md.

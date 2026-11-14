---
name: engineering-qa
description: Usar al definir o ejecutar pruebas para el software — pruebas científicas (resultados numéricos correctos), visuales (renderizado y paginación) y funcionales (flujos de usuario). Es la skill de calidad específica para un editor de documentos de ingeniería, más estricta que un checklist de QA genérico.
---

# Engineering QA

Esta skill define cómo se verifica que el software es correcto, no solo que "no
crashea". En un editor de documentos de ingeniería, un resultado numérico o un
diagrama incorrecto es un defecto crítico aunque la UI funcione perfectamente.

## Pruebas científicas

- Toda fórmula, unidad o solver (ver [[scientific-computing]]) tiene casos de
  prueba con resultado esperado conocido de antemano (calculado a mano, con una
  fuente externa confiable, o con un caso analítico cerrado), no solo "no lanza
  excepción".
- Incluir explícitamente casos límite: unidades incompatibles, división por
  cero, entradas fuera de dominio, no convergencia del solver.
- Las pruebas científicas se tratan como pruebas de corrección, con el mismo
  rigor que pruebas unitarias de lógica de negocio: deben fallar si el resultado
  cambia, no solo si el programa truena.

## Pruebas visuales

- El renderizado del documento (incluida paginación, ver
  [[document-editor-engine]]) se verifica con comparación visual (screenshots de
  referencia) para detectar regresiones de layout que una prueba puramente
  lógica no vería.
- Verificar visualmente en al menos: zoom mínimo, zoom máximo, documento de una
  página y documento de muchas páginas, y con los temas claro/oscuro si existen.
- Un diff visual inesperado se trata como un posible bug hasta que se entienda
  la causa, nunca se "acepta" la nueva captura sin revisarla.

## Pruebas funcionales

- Cada flujo de usuario crítico (crear documento, editar, deshacer/rehacer,
  guardar, recuperar tras cierre anómalo, exportar) tiene una prueba de extremo
  a extremo, no solo pruebas unitarias de sus partes.
- Las pruebas funcionales de UI usan Playwright/Webapp Testing cuando aplique al
  tipo de interfaz (ver skills `playwright`/`webapp-testing` instaladas en el
  proyecto) para ejercer la app como lo haría un usuario real.
- Las regresiones encontradas en producción o por el usuario se convierten
  primero en una prueba que reproduce el fallo, y solo después se arregla el
  código (red/green, ver [[test-driven-development]]).

## Checklist antes de considerar una feature "verificada"

1. ¿Hay un caso de prueba con resultado numérico conocido de antemano, si aplica?
2. ¿Hay una comparación visual de referencia para cualquier cambio de
   renderizado/paginación?
3. ¿El flujo de usuario completo se probó de extremo a extremo, no solo en
   aislamiento?
4. ¿Los casos límite están cubiertos, no solo el camino feliz?
5. ¿Un bug reportado tiene ya una prueba que lo reproduce antes de arreglarlo?

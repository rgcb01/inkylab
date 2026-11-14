---
name: accessibility
description: Usar en cualquier trabajo de interfaz de usuario para garantizar navegación completa por teclado, soporte de lectores de pantalla y contraste adecuado. Es un requisito, no un extra, consistente con Microsoft Fluent 2 como referencia de accesibilidad.
---

# Accessibility

Esta skill cubre la accesibilidad de la interfaz de escritorio. Un editor
profesional de documentos debe ser utilizable completamente por teclado y
compatible con tecnologías asistivas; esto no es negociable ni se deja "para
después".

## Navegación por teclado

- Toda acción disponible con mouse debe tener una forma de ejecutarse solo con
  teclado (tab/shift+tab, flechas dentro de listas/ribbons, atajos para comandos
  frecuentes).
- El orden de foco (tab order) sigue el orden lógico/visual de la interfaz, nunca
  el orden accidental del DOM/árbol de widgets.
- El foco actual debe ser siempre visible (indicador de foco claro, consistente
  con Fluent 2), y nunca debe "perderse" (quedar en un elemento invisible o
  destruido) tras abrir/cerrar diálogos o paneles.
- Atajos de teclado documentados y sin colisiones entre comandos globales y
  locales del contexto activo (p. ej. dentro de una fórmula vs. en el documento).

## Lectores de pantalla

- Todo control interactivo tiene un nombre accesible (label) explícito, no solo
  un icono o un placeholder.
- Los cambios de estado relevantes (guardado completado, error de validación,
  recuperación disponible) se anuncian mediante regiones live/roles ARIA
  equivalentes a la plataforma de destino, no solo con un cambio visual.
- Las estructuras complejas (ribbon, árbol de documento, paneles de propiedades)
  usan los roles semánticos correctos (toolbar, tree, tabpanel, etc.), no `div`s
  genéricos sin semántica.

## Contraste y percepción visual

- Cumplir como mínimo WCAG AA de contraste para texto y para componentes de UI
  interactivos (bordes de foco, iconos funcionales), tanto en tema claro como
  oscuro si existen ambos.
- La información nunca se comunica solo por color (p. ej. error solo en rojo):
  siempre acompañada de texto, icono o patrón adicional.
- Respetar las preferencias del sistema del usuario cuando existan (reducir
  movimiento, alto contraste, tamaño de texto del sistema).

## Checklist antes de dar por terminado un componente

1. ¿Se puede completar la tarea entera sin usar el mouse?
2. ¿El foco es siempre visible y nunca se pierde tras una interacción?
3. ¿Todo control tiene nombre accesible y rol semántico correcto?
4. ¿El contraste cumple WCAG AA en ambos temas (si aplica)?
5. ¿Ninguna información depende exclusivamente del color para comunicarse?

Relacionada: [[professional-desktop-ui]] para las convenciones visuales de base.

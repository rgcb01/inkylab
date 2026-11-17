import { MathfieldElement, convertLatexToSpeakableText } from "mathlive";

/**
 * Configuración global de MathLive (M07, primera porción — ver
 * docs/adr/0004-math-input-library.md).
 *
 * Por defecto, MathLive carga sus fuentes matemáticas (KaTeX) desde una
 * carpeta relativa a su propio módulo JS — con el bundling de Vite eso no
 * resuelve a nada servible. Las fuentes reales se copiaron a
 * `app/static/mathlive-fonts/` (ver `app/static/mathlive-fonts/`) y se
 * sirven desde ahí, nunca desde una CDN — principio no negociable de
 * `CLAUDE.md`: local-first, sin llamadas de red no solicitadas. Se
 * verificó con la pestaña de red del navegador que insertar una ecuación
 * no dispara ninguna petición externa.
 *
 * Los sonidos de tecleo se desactivan (`soundsDirectory = null`) en vez de
 * vendorizar también los `.wav` — no son necesarios para que el campo de
 * matemáticas funcione de verdad.
 *
 * Este módulo se importa una sola vez, antes de crear el primer
 * `<math-field>` (ver `MathInlineExtension.ts`); el import en sí registra
 * el custom element `<math-field>` como efecto secundario.
 */
MathfieldElement.fontsDirectory = "/mathlive-fonts";
MathfieldElement.soundsDirectory = null;

export { MathfieldElement, convertLatexToSpeakableText };

/*
 * Fuentes empaquetadas localmente (Fontsource, licencia SIL OFL 1.1 — ver
 * docs/BRAND_GUIDELINES.md §Licencias). Sin CDN ni peticiones de red: Vite
 * copia los .woff2 al bundle. Solo el subconjunto "latin" (cubre español:
 * á é í ó ú ñ ü ¿ ¡) y solo los pesos que la UI usa realmente.
 *
 * - IBM Plex Sans 400/500/600: interfaz.
 * - IBM Plex Mono 400: datos técnicos, diagnósticos, bloques de cálculo.
 * - STIX Two Text 400/400-italic/600/700: cuerpo y títulos del documento.
 *   Las ecuaciones las tipografía MathLive con sus propias fuentes KaTeX
 *   (static/mathlive-fonts): ver docs/DOCUMENT_DESIGN.md §Matemáticas.
 */
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/stix-two-text/latin-400.css";
import "@fontsource/stix-two-text/latin-400-italic.css";
import "@fontsource/stix-two-text/latin-600.css";
// Fórmulas de las etiquetas de diagramas (ADR-0033); se baja solo al usarse.
import "@fontsource/stix-two-math/latin-400.css";
import "@fontsource/stix-two-text/latin-700.css";

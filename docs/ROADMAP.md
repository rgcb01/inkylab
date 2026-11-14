# Roadmap maestro

Cada milestone se expande en sub-milestones y criterios de aceptación
concretos cuando se empieza a trabajar en él (ver skill `milestone-workflow`).
Este roadmap se ajusta cuando la evidencia técnica lo requiere, registrando la
justificación aquí y/o en un ADR.

| Milestone | Nombre | Entregable central |
|---|---|---|
| M00 | Definición del proyecto | Arquitectura, requisitos, licencias, factibilidad, referencias de diseño, metodología de benchmarking, plan |
| M01 | Fundación del repositorio | Workspace Rust, frontend, shell Tauri, CI, formato/lint, comandos de build, pruebas iniciales |
| M02 | Sistema de diseño profesional | Tokens, iconos, botones, menús, ribbons, tooltips, diálogos, navegación por teclado, primitivas de UI |
| M03 | Workspace de la aplicación | Pestañas de documento, comandos de archivo, navegación, inspector de propiedades, barra de estado, paneles |
| M04 | Motor de documentos | Modelo estructurado, integración del editor, rich text, transacciones, historial, portapapeles, selección |
| M05 | Layout de página profesional | Formatos de página, reglas, márgenes, paginación, encabezados/pies, numeración, impresión |
| M06 | Persistencia local | Archivos portables, abrir/guardar, autoguardado, recuperación ante fallos, almacenamiento, migraciones |
| M07 | Autoría matemática | Editor visual de ecuaciones, entrada LaTeX, AST matemático, notación, ecuaciones inline/display |
| M08 | Motor de expresiones científicas | Variables, definiciones, evaluación, unidades, análisis dimensional, diagnósticos |
| M09 | Documentos reactivos | Grafo de dependencias, recómputo incremental, caché, detección de ciclos, cancelación |
| M10 | Tablas profesionales | Tablas enriquecidas, datasets científicos, fórmulas y referencias |
| M11 | Graficación científica | Gráficos 2D, funciones, datasets, gráficos estadísticos, personalización |
| M12 | Motor de diagramas vectoriales | Geometría, selección, transformaciones, snapping, conectores, propiedades, serialización |
| M13 | Ingeniería eléctrica | Componentes de circuito semánticos, conectividad, resolución básica validada, visualización |
| M14 | Mecánica de ingeniería | Diagramas de cuerpo libre, sistemas de fuerzas, reacciones, vigas, cálculos de estática validados |
| M15 | Cómputo numérico | Álgebra lineal, métodos numéricos, sistemas de ecuaciones, infraestructura de solvers |
| M16 | Expansión de módulos científicos | Termodinámica, fluidos, control, óptica, química, materiales |
| M17 | Ingeniería de semiconductores | Diagramas de dispositivo, capas, bandas, procesos, integraciones computacionales validadas donde existan |
| M18 | Publicación profesional | Pies de figura, referencias, bibliografía, estilos de documento, fidelidad de impresión, exportación |
| M19 | Laboratorio computacional | Controles interactivos, experimentos, comparación de escenarios, calculadoras reutilizables |
| M20 | Visualización avanzada | Visualización 3D, graficación avanzada, renderizado de datasets grandes |
| M21 | Arquitectura de extensiones | Interfaces de extensión, contratos de validación, SDK, aislamiento de módulos |
| M22 | Cómputo headless | Evaluación por CLI, ejecución nativa, flujos reproducibles, interfaces de ejecución remota opcional |
| M23 | Compatibilidad multiplataforma | Verificación en Windows, macOS, Linux y navegador |
| M24 | Rendimiento y escalabilidad | Profiling, optimización de memoria, stress tests, perfiles de hardware, líneas base de regresión |
| M25 | Hardening de release | Seguridad, accesibilidad, recuperación, empaquetado, instalación, migración, documentación, RCs |
| M26 | Versión 1.0 | Release solo tras implementar, verificar y documentar el alcance funcional acordado |

Más allá de M26: mantener un roadmap de capacidades avanzadas post-1.0 en vez
de pretender que toda simulación científica posible ya está implementada.

## Estado

Ver [PROJECT_STATUS.md](PROJECT_STATUS.md) para el milestone activo real y su
progreso verificado.

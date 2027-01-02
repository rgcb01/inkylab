import { expect, type Page } from "@playwright/test";

/**
 * Helpers compartidos resilientes al overflow real del ribbon (ver
 * CollapsibleRibbon.svelte): si un botón no está visible directamente (su
 * grupo colapsó por falta de ancho), abren el grupo colapsado y lo buscan
 * ahí. El ancho exacto al que un grupo colapsa cambia con cada comando
 * nuevo que se agrega al ribbon (M05, M07, M08...) — depender de que un
 * grupo quepa siempre entero a un ancho fijo no escala; el propio sistema
 * de overflow (M02B) ya garantiza que ningún comando se pierde, solo
 * cambia de ubicación.
 *
 * Extraído a un módulo compartido (antes duplicado con variaciones en
 * editor.spec.ts, math-equation.spec.ts, table.spec.ts y
 * calculation.spec.ts) tras comprobar que cada milestone nuevo que agrega
 * un grupo de ribbon vuelve a tensionar el ancho y rompe las pruebas que
 * no usaban esta resiliencia — ver docs/PROJECT_STATUS.md (M08,
 * continuación: combinar/dividir celdas).
 */

/** Nombre accesible de la pestaña contextual (rótulo + etiqueta). */
export const TABLE_TAB = "Herramientas de tabla Tabla";
export const CIRCUIT_TAB = "Herramientas de circuito Circuito";
export const DIAGRAM_TAB = "Herramientas de diagrama Diagrama";
export const FREEBODY_TAB = "Herramientas de cuerpo libre Cuerpo libre";

function menuItem(page: Page, name: string) {
  return page
    .getByRole("menuitem", { name, exact: true })
    .or(page.getByRole("menuitemcheckbox", { name, exact: true }));
}

/**
 * `locator.isVisible()` es una foto instantánea, NO reintenta (a
 * diferencia de `expect(...).toBeVisible()`) — ver la nota de Playwright
 * sobre métodos "not retriable". Justo después de `page.goto()` el ribbon
 * todavía no terminó su primera medición real de ancho (`containerWidth`
 * arranca en 0 hasta que el ResizeObserver reporta), así que durante esa
 * primera pasada TODOS los grupos pueden aparecer colapsados un instante
 * — una foto instantánea en ese momento da un falso "no visible" para un
 * comando que en realidad va a quedar en modo full/compact. `waitFor`
 * sí reintenta hasta su propio timeout, así que absorbe esa transición
 * inicial sin necesitar un `waitForTimeout` arbitrario en cada test.
 */
async function isVisibleRetrying(locator: ReturnType<Page["getByRole"]>, timeout: number) {
  return locator
    .first()
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

/**
 * Pestaña y grupo reales de cada comando que no está en Inicio. Desde la
 * reorganización de la cinta (pestaña Insertar propia y pestaña
 * contextual "Tabla"), las pruebas siguen pasando el grupo antiguo; aquí
 * se traduce en un solo lugar.
 */
const LOCATION: Record<string, { tab: string; group: string }> = {
  Ecuación: { tab: "Insertar", group: "Contenido científico" },
  "Ecuación en bloque": { tab: "Insertar", group: "Contenido científico" },
  Tabla: { tab: "Insertar", group: "Tablas" },
  "Insertar imagen local": { tab: "Insertar", group: "Imágenes" },
  Hipervínculo: { tab: "Insertar", group: "Texto" },
  "Referencia cruzada": { tab: "Referencias", group: "Referencias cruzadas" },
  Cálculo: { tab: "Insertar", group: "Contenido científico" },
  Gráfica: { tab: "Insertar", group: "Contenido científico" },
  Diagrama: { tab: "Insertar", group: "Contenido científico" },
  Molécula: { tab: "Insertar", group: "Contenido científico" },
  Circuito: { tab: "Insertar", group: "Contenido científico" },
  "Cuerpo libre": { tab: "Insertar", group: "Contenido científico" },
  "Salto de página": { tab: "Insertar", group: "Páginas" },
  "Combinar celdas": { tab: TABLE_TAB, group: "Combinar" },
  "Dividir celda": { tab: TABLE_TAB, group: "Combinar" },
  "Agregar resistencia": { tab: CIRCUIT_TAB, group: "Insertar" },
  "Agregar fuente": { tab: CIRCUIT_TAB, group: "Insertar" },
  "Agregar capacitor": { tab: CIRCUIT_TAB, group: "Insertar" },
  "Agregar inductor": { tab: CIRCUIT_TAB, group: "Insertar" },
  "Agregar fuente AC": { tab: CIRCUIT_TAB, group: "Insertar" },
  "Agregar tierra": { tab: CIRCUIT_TAB, group: "Insertar" },
  Cable: { tab: CIRCUIT_TAB, group: "Edición" },
  Rotar: { tab: CIRCUIT_TAB, group: "Edición" },
  "Eliminar componente": { tab: CIRCUIT_TAB, group: "Edición" },
  // Galería "Formas" de la pestaña Diagrama.
  Rectángulo: { tab: DIAGRAM_TAB, group: "Formas" },
  "Rectángulo redondeado": { tab: DIAGRAM_TAB, group: "Formas" },
  Elipse: { tab: DIAGRAM_TAB, group: "Formas" },
  "Rombo (decisión)": { tab: DIAGRAM_TAB, group: "Formas" },
  "Paralelogramo (entrada/salida)": { tab: DIAGRAM_TAB, group: "Formas" },
  Texto: { tab: DIAGRAM_TAB, group: "Formas" },
  Línea: { tab: DIAGRAM_TAB, group: "Formas" },
  Conectar: { tab: DIAGRAM_TAB, group: "Edición" },
  "Girar 90°": { tab: DIAGRAM_TAB, group: "Edición" },
  Voltear: { tab: DIAGRAM_TAB, group: "Edición" },
  // Galería "Estática" de la pestaña Diagrama (ADR-0016).
  Viga: { tab: DIAGRAM_TAB, group: "Estática" },
  "Apoyo articulado": { tab: DIAGRAM_TAB, group: "Estática" },
  // Máquinas y mecanismos, en la galería Dinámica (ADR-0102).
  "Biela-manivela": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Mecanismo de cuatro barras": { tab: DIAGRAM_TAB, group: "Dinámica" },
  Engranes: { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Disco que rueda": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Bloque con fricción": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Transmisión por banda": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Leva y seguidor": { tab: DIAGRAM_TAB, group: "Dinámica" },
  // Vectores en el espacio, en la galería Estática (ADR-0103).
  "Ejes x, y, z": { tab: DIAGRAM_TAB, group: "Estática" },
  "Vector en el espacio": { tab: DIAGRAM_TAB, group: "Estática" },
  "Ángulos directores": { tab: DIAGRAM_TAB, group: "Estática" },
  "Vectores unitarios i, j, k": { tab: DIAGRAM_TAB, group: "Estática" },
  "Fuerza en la diagonal de una caja": { tab: DIAGRAM_TAB, group: "Estática" },
  "Producto cruz": { tab: DIAGRAM_TAB, group: "Estática" },
  // Fasores y potencia, en la galería Eléctrica (ADR-0104).
  "Diagrama fasorial": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Triángulo de potencias": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Triángulo de impedancias": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Fasores trifásicos": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Conexión en estrella": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Conexión en delta": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  // Armaduras y marcos, en la galería Estática (ADR-0105).
  "Armadura Pratt": { tab: DIAGRAM_TAB, group: "Estática" },
  "Armadura Howe": { tab: DIAGRAM_TAB, group: "Estática" },
  "Armadura Warren": { tab: DIAGRAM_TAB, group: "Estática" },
  "Armadura de techo": { tab: DIAGRAM_TAB, group: "Estática" },
  "Marco en A": { tab: DIAGRAM_TAB, group: "Estática" },
  "Cable con cargas": { tab: DIAGRAM_TAB, group: "Estática" },
  // Señales y respuesta, en la galería Control (ADR-0106).
  Escalón: { tab: DIAGRAM_TAB, group: "Control" },
  Impulso: { tab: DIAGRAM_TAB, group: "Control" },
  Rampa: { tab: DIAGRAM_TAB, group: "Control" },
  Senoide: { tab: DIAGRAM_TAB, group: "Control" },
  "Onda cuadrada": { tab: DIAGRAM_TAB, group: "Control" },
  "Onda triangular": { tab: DIAGRAM_TAB, group: "Control" },
  "Decaimiento exponencial": { tab: DIAGRAM_TAB, group: "Control" },
  "Respuesta al escalón": { tab: DIAGRAM_TAB, group: "Control" },
  "Diagrama de Bode": { tab: DIAGRAM_TAB, group: "Control" },
  // Transferencia de calor, en Térmica y fluidos (ADR-0107).
  "Pared compuesta": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Red de resistencias térmicas": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Aleta: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Tubo aislado": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Capa límite de convección": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Radiación de una superficie": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  // Dibujo técnico, en la galería Dinámica (ADR-0108).
  "Vistas ortogonales": { tab: DIAGRAM_TAB, group: "Dinámica" },
  Corte: { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Plano de corte": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Cota con tolerancia": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Cota de diámetro": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Línea de centro": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Círculo con ejes": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Acabado superficial": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Soldadura de filete": { tab: DIAGRAM_TAB, group: "Dinámica" },
  // Procesos químicos, en Térmica y fluidos (ADR-0109).
  "Columna de destilación": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Columna de platos": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Columna empacada": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Reactor agitado": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Reactor con chaqueta": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Reactor tubular": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Tambor separador": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Intercambiador de tubos y coraza": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Ciclón: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Instrumento en campo": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Instrumento en tablero": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  // Química orgánica, en Térmica y fluidos (ADR-0110).
  "Benceno (Kekulé)": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Benceno aromático": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Ciclohexano: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Ciclopentano: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Naftaleno: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Silla de ciclohexano": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Cadena en zigzag": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Enlace doble": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Enlace triple": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Enlace en cuña": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Enlace en cuña punteada": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Grupo carbonilo": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Proyección de Fischer": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Proyección de Newman": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flecha de reacción": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flecha de equilibrio": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flecha retrosintética": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flecha curva de par de electrones": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flecha de anzuelo": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  // Resistencia de materiales, en la galería Estática (ADR-0100).
  "Sección rectangular": { tab: DIAGRAM_TAB, group: "Estática" },
  "Sección I": { tab: DIAGRAM_TAB, group: "Estática" },
  "Sección T": { tab: DIAGRAM_TAB, group: "Estática" },
  "Sección canal (C)": { tab: DIAGRAM_TAB, group: "Estática" },
  "Sección circular hueca": { tab: DIAGRAM_TAB, group: "Estática" },
  "Elemento de esfuerzos": { tab: DIAGRAM_TAB, group: "Estática" },
  "Círculo de Mohr": { tab: DIAGRAM_TAB, group: "Estática" },
  "Viga deformada": { tab: DIAGRAM_TAB, group: "Estática" },
  "Apoyo de rodillo": { tab: DIAGRAM_TAB, group: "Estática" },
  "Apoyo empotrado": { tab: DIAGRAM_TAB, group: "Estática" },
  Suelo: { tab: DIAGRAM_TAB, group: "Estática" },
  Nudo: { tab: DIAGRAM_TAB, group: "Estática" },
  "Flecha de fuerza": { tab: DIAGRAM_TAB, group: "Estática" },
  "Par (momento)": { tab: DIAGRAM_TAB, group: "Estática" },
  "Carga distribuida": { tab: DIAGRAM_TAB, group: "Estática" },
  "Carga triangular": { tab: DIAGRAM_TAB, group: "Estática" },
  Cota: { tab: DIAGRAM_TAB, group: "Estática" },
  "Cota angular": { tab: DIAGRAM_TAB, group: "Estática" },
  // Galería "Eléctrica" de la pestaña Diagrama (ADR-0016).
  Resistencia: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Capacitor: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Inductor: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Batería: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Fuente de voltaje": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Fuente de corriente": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Fuente de CA": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Tierra: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Interruptor: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Diodo: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Amperímetro: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Voltímetro: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Amplificador operacional": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Nodo (unión)": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Conductor: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  // Más de circuitos (ADR-0097).
  "Fuente de voltaje dependiente": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Fuente de corriente dependiente": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Potenciómetro: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Capacitor electrolítico": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Fusible: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Lámpara: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  LED: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Diodo Zener": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Transformador: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  Motor: { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Transistor NPN": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Transistor PNP": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "MOSFET de canal N": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "MOSFET de canal P": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta AND": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta OR": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta NOT": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta NAND": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta NOR": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Compuerta XOR": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  "Flip-flop D": { tab: DIAGRAM_TAB, group: "Eléctrica" },
  // Galerías "Dinámica" y "Control" de la pestaña Diagrama (ADR-0016).
  Masa: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Resorte: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Amortiguador: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Polea: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Cuerda: { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Plano inclinado": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Techo (soporte)": { tab: DIAGRAM_TAB, group: "Dinámica" },
  Péndulo: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Velocidad: { tab: DIAGRAM_TAB, group: "Dinámica" },
  Aceleración: { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Velocidad angular": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Ejes coordenados": { tab: DIAGRAM_TAB, group: "Dinámica" },
  "Bloque G(s)": { tab: DIAGRAM_TAB, group: "Control" },
  Integrador: { tab: DIAGRAM_TAB, group: "Control" },
  Ganancia: { tab: DIAGRAM_TAB, group: "Control" },
  Sumador: { tab: DIAGRAM_TAB, group: "Control" },
  "Punto de bifurcación": { tab: DIAGRAM_TAB, group: "Control" },
  Señal: { tab: DIAGRAM_TAB, group: "Control" },
  // Más de control (ADR-0098).
  "Sumador (+ +)": { tab: DIAGRAM_TAB, group: "Control" },
  "Función de transferencia": { tab: DIAGRAM_TAB, group: "Control" },
  Controlador: { tab: DIAGRAM_TAB, group: "Control" },
  Planta: { tab: DIAGRAM_TAB, group: "Control" },
  Sensor: { tab: DIAGRAM_TAB, group: "Control" },
  "Controlador PID": { tab: DIAGRAM_TAB, group: "Control" },
  "Derivador s": { tab: DIAGRAM_TAB, group: "Control" },
  Retardo: { tab: DIAGRAM_TAB, group: "Control" },
  Saturación: { tab: DIAGRAM_TAB, group: "Control" },
  "Zona muerta": { tab: DIAGRAM_TAB, group: "Control" },
  Muestreador: { tab: DIAGRAM_TAB, group: "Control" },
  "Retenedor de orden cero ZOH": { tab: DIAGRAM_TAB, group: "Control" },
  // Piezas de gráficas (ADR-0016 §Curvas y gráficas): en Formas y en
  // Termodinámica.
  Curva: { tab: DIAGRAM_TAB, group: "Formas" },
  Ejes: { tab: DIAGRAM_TAB, group: "Formas" },
  Punto: { tab: DIAGRAM_TAB, group: "Formas" },
  // Curva libre, polilínea y arco (ADR-0038).
  "Curva libre": { tab: DIAGRAM_TAB, group: "Formas" },
  Polilínea: { tab: DIAGRAM_TAB, group: "Formas" },
  Arco: { tab: DIAGRAM_TAB, group: "Formas" },
  "Curva de proceso": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Campana de saturación": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Área bajo la curva": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  // Galería "Térmica y fluidos" de la pestaña Diagrama (ADR-0016, ADR-0099).
  "Cilindro con pistón": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Frontera del sistema": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Recipiente: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Turbina: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Compresor: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Bomba: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Intercambiador de calor": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Válvula de estrangulamiento": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Tobera: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Difusor: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Cámara de mezcla": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Cámara de combustión": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Cámara de evaporación instantánea": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Ventilador: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  // Fluidos, en la misma galería (ADR-0099).
  "Depósito abierto": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Superficie libre": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Manómetro en U": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Piezómetro: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Tubo de Pitot": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Tubo de Venturi": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Compuerta sumergida": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Tubería: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Codo: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Te: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  Reducción: { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Depósito térmico": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Máquina térmica": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Calor Q̇": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Trabajo Ẇ": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Flujo másico ṁ": { tab: DIAGRAM_TAB, group: "Térmica y fluidos" },
  "Eliminar forma": { tab: DIAGRAM_TAB, group: "Edición" },
  Duplicar: { tab: DIAGRAM_TAB, group: "Edición" },
  // Menús "Alinear", "Orden" y "Grupos" del grupo Organizar.
  "Alinear a la izquierda": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Centrar en horizontal": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Alinear a la derecha": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Alinear arriba": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Centrar en vertical": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Alinear abajo": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Repartir en horizontal": { tab: DIAGRAM_TAB, group: "Alinear" },
  "Repartir en vertical": { tab: DIAGRAM_TAB, group: "Alinear" },
  // Menú "Capas" del grupo Organizar (ADR-0035).
  "Nueva capa": { tab: DIAGRAM_TAB, group: "Capas" },
  "Mostrar todas las capas": { tab: DIAGRAM_TAB, group: "Capas" },
  "Administrar capas": { tab: DIAGRAM_TAB, group: "Capas" },
  "Mover a «Capa 1»": { tab: DIAGRAM_TAB, group: "Capas" },
  "Traer al frente": { tab: DIAGRAM_TAB, group: "Orden" },
  "Traer adelante": { tab: DIAGRAM_TAB, group: "Orden" },
  "Enviar atrás": { tab: DIAGRAM_TAB, group: "Orden" },
  "Enviar al fondo": { tab: DIAGRAM_TAB, group: "Orden" },
  Agrupar: { tab: DIAGRAM_TAB, group: "Grupos" },
  Desagrupar: { tab: DIAGRAM_TAB, group: "Grupos" },
  Despegar: { tab: DIAGRAM_TAB, group: "Grupos" },
  "Sombrear ciclo": { tab: DIAGRAM_TAB, group: "Grupos" },
  // Plantillas de libro (ADR-0016 §Plantillas), en el menú Plantilla.
  "Diagrama P-v (trabajo de frontera)": { tab: DIAGRAM_TAB, group: "Plantilla" },
  "Diagrama T-s con campana": { tab: DIAGRAM_TAB, group: "Plantilla" },
  "Viga simplemente apoyada": { tab: DIAGRAM_TAB, group: "Plantilla" },
  "Bloque en plano inclinado": { tab: DIAGRAM_TAB, group: "Plantilla" },
  "Circuito RC en serie": { tab: DIAGRAM_TAB, group: "Plantilla" },
  "Ajustar al dibujo": { tab: DIAGRAM_TAB, group: "Lienzo" },
  "Exportar como SVG": { tab: DIAGRAM_TAB, group: "Exportar imagen" },
  "Exportar como PNG": { tab: DIAGRAM_TAB, group: "Exportar imagen" },
  Fuerza: { tab: FREEBODY_TAB, group: "Cargas" },
  Par: { tab: FREEBODY_TAB, group: "Cargas" },
  Distribuida: { tab: FREEBODY_TAB, group: "Cargas" },
  Articulación: { tab: FREEBODY_TAB, group: "Apoyos" },
  Rodillo: { tab: FREEBODY_TAB, group: "Apoyos" },
  Empotramiento: { tab: FREEBODY_TAB, group: "Apoyos" },
  "Eliminar elemento": { tab: FREEBODY_TAB, group: "Edición" },
  "Título 1": { tab: "Inicio", group: "Estilos" },
  "Título 2": { tab: "Inicio", group: "Estilos" },
  "Título 3": { tab: "Inicio", group: "Estilos" },
  Párrafo: { tab: "Inicio", group: "Estilos" },
  Cita: { tab: "Inicio", group: "Estilos" },
  Deshacer: { tab: "Inicio", group: "Deshacer" },
  Rehacer: { tab: "Inicio", group: "Deshacer" },
};

/**
 * Comandos de archivo: desde el refinamiento de la cinta (R03) ya no están
 * en Inicio, sino en la vista Archivo (además de atajos, paleta y barra de
 * acceso rápido). Nombre del comando → botón de la vista Archivo.
 */
const FILE_VIEW: Record<string, string> = {
  "Cerrar documento": "Cerrar",
  Guardar: "Guardar",
  "Guardar como": "Guardar como",
};

async function fileViewButton(page: Page, name: string) {
  const dialog = page.getByRole("dialog", { name: "Archivo" });
  if (!(await dialog.isVisible()))
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
  return dialog.getByRole("button", { name: FILE_VIEW[name], exact: true });
}

/** La interfaz ya montó (pestañas de la cinta y registro de comandos). */
export async function waitForShell(page: Page) {
  // En cualquiera de los dos idiomas de la interfaz (ADR-0009).
  await expect(page.getByRole("tab", { name: /^(Inicio|Home)$/ })).toBeVisible();
}

/**
 * Crea un documento como lo haría el usuario con el teclado (Ctrl+N, el
 * mismo comando del registro). Antes las pruebas pulsaban "Nuevo
 * documento" en Inicio; ese botón pasó a la vista Archivo (R03).
 */
export async function newDocument(page: Page, options: { demo?: boolean } = {}) {
  await waitForShell(page);
  // Nuevo documento abre por defecto la demostración (demoDocument.ts); las
  // pruebas parten de una página vacía salvo que pidan la demostración.
  await useNewDocumentMode(page, options.demo ? "demo" : "blank");
  const tabs = page.locator(".document-tab");
  const before = await tabs.count();
  await page.keyboard.press("Control+n");
  await expect(tabs).toHaveCount(before + 1);
}

async function selectTabFor(page: Page, name: string, groupLabel: string) {
  const loc = LOCATION[name] ?? { tab: "Inicio", group: groupLabel };
  const tab = page.getByRole("tab", { name: loc.tab, exact: true });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  return loc.group;
}

/**
 * Galería compacta (ADR-0016 §Galerías compactas): la ficha no está a la
 * vista sino en el panel del botón "Más: <galería>". Lo abre y devuelve
 * la ficha, o `null` si el grupo no es una galería compacta.
 */
async function fromCompactGallery(page: Page, name: string, group: string) {
  const more = page.getByRole("button", { name: `Más: ${group}`, exact: true });
  if (!(await more.isVisible())) return null;
  if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
  return page.locator(".gallery-panel").getByRole("button", { name, exact: true });
}

export async function clickRibbonCommand(page: Page, name: string, groupLabel: string) {
  if (FILE_VIEW[name]) return (await fileViewButton(page, name)).click();
  const group = await selectTabFor(page, name, groupLabel);
  const direct = page.getByRole("button", { name, exact: true });
  if (await isVisibleRetrying(direct, 1500)) {
    await direct.click();
    return;
  }
  const inPanel = await fromCompactGallery(page, name, group);
  if (inPanel) {
    await inPanel.click();
    return;
  }
  const alreadyOpenInMenu = menuItem(page, name);
  if (!(await isVisibleRetrying(alreadyOpenInMenu, 200))) {
    await page.getByRole("button", { name: group, exact: true }).click();
  }
  await alreadyOpenInMenu.click();
}

/**
 * Igual que `clickRibbonCommand`, pero devuelve el locator en vez de
 * hacer clic — para aserciones (p. ej. `toBeDisabled()`) sobre un comando
 * que puede estar colapsado.
 */
export async function ribbonCommandLocator(page: Page, name: string, groupLabel: string) {
  if (FILE_VIEW[name]) return fileViewButton(page, name);
  const group = await selectTabFor(page, name, groupLabel);
  const direct = page.getByRole("button", { name, exact: true });
  if (await isVisibleRetrying(direct, 1500)) return direct;
  const inPanel = await fromCompactGallery(page, name, group);
  if (inPanel) return inPanel;
  const inMenu = menuItem(page, name);
  if (await isVisibleRetrying(inMenu, 200)) return inMenu;
  await page.getByRole("button", { name: group, exact: true }).click();
  return inMenu;
}

/** Presentación de la cinta desde su menú de opciones (R05). */
export async function setRibbonDisplay(
  page: Page,
  mode: "Cinta clásica" | "Cinta simplificada" | "Cinta contraída",
) {
  await page.getByRole("button", { name: "Opciones de presentación de la cinta" }).click();
  await page.getByRole("menuitemcheckbox", { name: mode }).click();
}

/** Qué abre Nuevo documento (Configuración › Documentos nuevos). */
export async function useNewDocumentMode(page: Page, mode: "demo" | "blank") {
  await page.evaluate((v) => localStorage.setItem("scientific-ink.newDocument", v), mode);
}

/** Menú de formato en un grupo que puede estar colapsado. */
export async function chooseRibbonOption(
  page: Page,
  group: string,
  menu: string,
  option: string,
  role: "menuitemcheckbox" | "menuitem" = "menuitemcheckbox",
) {
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name: menu, exact: true });
  if (await isVisibleRetrying(direct, 1500)) {
    await direct.click();
  } else {
    await panel.getByRole("button", { name: group, exact: true }).click();
    await page.getByRole("menuitem", { name: menu, exact: true }).click();
  }
  await page.getByRole(role, { name: option, exact: true }).click();
}

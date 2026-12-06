// Circuito eléctrico (M13, primera porción, ADR-0014) en la app NATIVA:
// insertar un circuito crea una resistencia y una fuente con sus
// terminales; un cable los conecta; el valor de cada componente se
// evalúa con el motor REAL (no mockeado como en circuit.spec.ts) y se
// muestra junto al símbolo. Mata cualquier `app.exe` previo antes de
// arrancar uno nuevo y cierra el suyo al terminar (mismo patrón que el
// resto de los scripts nativos, ver native-find-replace-check.mjs).
// Uso (desde app/): node scripts/native-circuit-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn, execSync } from "node:child_process";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // No había ninguno corriendo.
}
const child = spawn(exe, [], {
  detached: true,
  stdio: "ignore",
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
});
child.unref();
let browser;
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
await page.getByRole("tab", { name: /^(Inicio|Home)$/ }).waitFor();
await page.waitForTimeout(800);

// Forzar español (perfiles de WebView2 reusados entre scripts nativos de
// esta sesión pueden haber quedado en inglés) — mismo motivo que
// native-find-replace-check.mjs.
await page.evaluate(() => localStorage.setItem("scientific-ink.locale", "es"));
await page.reload();
await page.getByRole("tab", { name: "Inicio" }).waitFor();
await page.waitForTimeout(500);

await page.evaluate(() => localStorage.setItem("scientific-ink.newDocument", "blank"));
await page.keyboard.press("Control+n");
const slot = page.locator(".editor-slot.active");
const editor = slot.locator(".tiptap");
await editor.waitFor();

await page.getByRole("tab", { name: "Insertar", exact: true }).click();
await page.getByRole("tabpanel").getByRole("button", { name: "Circuito", exact: true }).click();
const circuit = editor.locator(".circuit-block").last();
await circuit.locator(".circuit-resistor").waitFor();

// Comandos de edición de circuito (Cable, Rotar, Agregar...): viven en la
// pestaña contextual "Herramientas de circuito Circuito" de la cinta
// desde el refactor de M13 que los sacó de la barra inline del bloque —
// nunca se activa sola (aparece con la forma enfocada, pero el usuario
// elige cuándo mirarla), así que hay que seleccionarla antes del primer
// comando de cada bloque nuevo.
async function circuitCommand(name) {
  const tab = page.getByRole("tab", { name: "Herramientas de circuito Circuito" });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

// Esperar a que la primera evaluación real (núcleo nativo, no mock)
// llegue y se pinte junto a los símbolos.
await page.waitForTimeout(1000);
out.initialLabels = await circuit.locator(".circuit-value").allTextContents();

await slot.screenshot({ path: path.join(outDir, "circuit-native-inserted.png") });

// Conectar un cable entre la resistencia y la fuente (terminal "b" de la
// resistencia con terminal "a" de la fuente).
await circuitCommand("Cable");
const resistorId = await circuit.locator(".circuit-resistor").getAttribute("data-shape-id");
const sourceId = await circuit.locator(".circuit-source").getAttribute("data-shape-id");
async function clickTerminal(componentId, terminal) {
  const target = circuit.locator(`[data-component-id="${componentId}"][data-terminal="${terminal}"]`);
  const box = await target.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
await clickTerminal(resistorId, "b");
await clickTerminal(sourceId, "a");
out.wireCount = await circuit.locator(".circuit-wire").count();

await slot.screenshot({ path: path.join(outDir, "circuit-native-wired.png") });

// Rotar la resistencia 90° y confirmar que el cable la sigue (sin
// romper nada visualmente).
await circuit.locator(".circuit-resistor").click({ force: true });
await circuitCommand("Rotar");
await page.waitForTimeout(300);
const wire = circuit.locator(".circuit-wire");
out.afterRotate = { x1: await wire.getAttribute("x1"), y1: await wire.getAttribute("y1") };

await slot.screenshot({ path: path.join(outDir, "circuit-native-rotated.png") });

// Revisión final (fix pass): rotar la FUENTE 90°/180°/270° más — el
// cable (conectado a su terminal "a") debe moverse en cada paso, y
// 180° debe diferir de 0° — antes del fix, terminalsOf() daba el mismo
// punto en 0°/180°, así que la polaridad nunca se invertía.
await circuit.locator(".circuit-source").click({ force: true });
const wireX2Y2 = async () => ({ x2: await wire.getAttribute("x2"), y2: await wire.getAttribute("y2") });
const rot0 = await wireX2Y2();
await circuitCommand("Rotar");
const rot90 = await wireX2Y2();
await circuitCommand("Rotar");
const rot180 = await wireX2Y2();
await circuitCommand("Rotar");
const rot270 = await wireX2Y2();
out.sourceRotation = { rot0, rot90, rot180, rot270 };

await slot.screenshot({ path: path.join(outDir, "circuit-native-polarity.png") });

// Revisión final (fix pass): escribir tecla por tecla en Nombre sin
// perder el foco — antes del fix, cada tecla reconstruía el campo y
// solo la primera letra quedaba.
await circuit.locator(".circuit-resistor").click({ force: true });
const nameField = circuit.getByLabel("Nombre");
await nameField.click();
await page.keyboard.press("End");
await page.keyboard.type("xyz", { delay: 60 });
out.nameAfterTyping = await nameField.inputValue();

// Revisión final (M13, segunda porción, ADR-0014 §Pendiente): cerrar el
// lazo con el cable que falta (fuente.b -> resistencia.a) y confirmar,
// contra el núcleo REAL (no el mock de circuit.spec.ts), que la corriente
// y la caída de tensión mostradas junto al esquemático son las de la ley
// de Ohm de verdad (I = V / R), no un número de adorno. El modo "Cable"
// sigue activo desde el primer wire de este script (nunca se desactivó),
// así que los terminales siguen siendo clicables directamente.
await clickTerminal(sourceId, "b");
await clickTerminal(resistorId, "a");
await page.waitForTimeout(500);
out.seriesSolved = await circuit.locator(".circuit-result").allTextContents();
out.diagnosticAfterClosing = await circuit.locator(".circuit-diagnostic").count();

await slot.screenshot({ path: path.join(outDir, "circuit-native-solved.png") });

// Revisión (M13, tercera porción, ADR-0014 §Pendiente): snapping entre
// componentes — en un circuito NUEVO y aislado (para no alterar la
// geometría ya verificada arriba). Mueve la fuente a una posición FUERA
// de la grilla con sus campos X/Y (nunca pasan por snap()) y confirma
// que arrastrar la resistencia cerca de esa terminal la engancha EXACTO
// ahí contra el núcleo/DOM real — nunca el resultado de redondear a la
// grilla, que no podría dar un valor fuera de múltiplos de 20.
await page.keyboard.press("Enter");
await page.getByRole("tab", { name: "Insertar", exact: true }).click();
await page.getByRole("tabpanel").getByRole("button", { name: "Circuito", exact: true }).click();
const circuit2 = editor.locator(".circuit-block").last();
await circuit2.locator(".circuit-resistor").waitFor();

await circuit2.locator(".circuit-source").click({ force: true });
await circuit2.getByLabel("X", { exact: true }).fill("177");
await circuit2.getByLabel("Y", { exact: true }).fill("83");

await circuit2.locator(".circuit-resistor").click({ force: true });
const resistorXField = circuit2.getByLabel("X", { exact: true });
const resistorYField = circuit2.getByLabel("Y", { exact: true });
const canvasBox = await circuit2.locator(".circuit-canvas").boundingBox();
const scaleX = canvasBox.width / 400;
const scaleY = canvasBox.height / 240;
const rBox = await circuit2.locator(".circuit-resistor").boundingBox();
await page.mouse.move(rBox.x + rBox.width / 2, rBox.y + rBox.height / 2);
await page.mouse.down();
await page.mouse.move(
  rBox.x + rBox.width / 2 + 12 * scaleX,
  rBox.y + rBox.height / 2 - 1 * scaleY,
  { steps: 5 },
);
await page.mouse.up();
out.componentSnap = { x: await resistorXField.inputValue(), y: await resistorYField.inputValue() };

await slot.screenshot({ path: path.join(outDir, "circuit-native-snapped.png") });

// Revisión final (fix pass, tercera porción): las dos terminales que
// acaban de engancharse (R1.b y V1.a, ahora en el MISMO punto) deben
// seguir siendo clicables por separado para cablearlas — antes del fix,
// la manija dibujada después tapaba del todo a la primera.
async function clickTerminalIn(container, componentId, terminal) {
  const target = container.locator(`[data-component-id="${componentId}"][data-terminal="${terminal}"]`);
  const box = await target.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
await circuitCommand("Cable");
await page.waitForTimeout(300);
const snappedResistorId = await circuit2.locator(".circuit-resistor").getAttribute("data-shape-id");
const snappedSourceId = await circuit2.locator(".circuit-source").getAttribute("data-shape-id");
await clickTerminalIn(circuit2, snappedResistorId, "b");
await clickTerminalIn(circuit2, snappedSourceId, "a");
out.wireAfterSnap = await circuit2.locator(".circuit-wire").count();

await slot.screenshot({ path: path.join(outDir, "circuit-native-snapped-wired.png") });

// Revisión (M13, cuarta porción, ADR-0014 §Pendiente): accesibilidad por
// teclado, contra la app nativa real (WebView2), un circuito nuevo y
// aislado — sin un solo `page.mouse`. Enfocar la resistencia por su rol y
// nombre accesible debe seleccionarla (igual que un clic) y el campo
// Nombre debe reflejarlo; luego armar el modo "Cable" y conectar sus dos
// terminales con Tab + Enter debe crear el cable, igual que dos clics.
await page.getByRole("tab", { name: "Insertar", exact: true }).click();
await page.getByRole("tabpanel").getByRole("button", { name: "Circuito", exact: true }).click();
const circuit3 = editor.locator(".circuit-block").last();
await circuit3.locator(".circuit-resistor").waitFor();

await circuit3.getByRole("button", { name: "Resistencia R1" }).focus();
out.keyboardSelectedName = await circuit3.getByLabel("Nombre").inputValue();

await circuitCommand("Cable");
const kbResistorId = await circuit3.locator(".circuit-resistor").getAttribute("data-shape-id");
const kbSourceId = await circuit3.locator(".circuit-source").getAttribute("data-shape-id");
await circuit3.locator(`[data-component-id="${kbResistorId}"][data-terminal="b"]`).focus();
await page.keyboard.press("Enter");
await circuit3.locator(`[data-component-id="${kbSourceId}"][data-terminal="a"]`).focus();
await page.keyboard.press("Enter");
out.wireByKeyboard = await circuit3.locator(".circuit-wire").count();

await slot.screenshot({ path: path.join(outDir, "circuit-native-keyboard.png") });

// Revisión (M13, quinta a octava porción, ADR-0014 §Diseño): capacitor,
// inductor, fuente AC y punto de unión, contra la app nativa real y el
// solver REAL (no el mock de circuit.spec.ts, que deliberadamente nunca
// prueba el álgebra/los mensajes reales de Rust).
await page.getByRole("tab", { name: "Insertar", exact: true }).click();
await page.getByRole("tabpanel").getByRole("button", { name: "Circuito", exact: true }).click();
const circuit4 = editor.locator(".circuit-block").last();
await circuit4.locator(".circuit-resistor").waitFor();

await circuitCommand("Agregar capacitor");
await circuitCommand("Agregar inductor");
await circuitCommand("Agregar fuente AC");
out.newComponentSymbols = {
  resistor: await circuit4.locator(".circuit-resistor").count(),
  source: await circuit4.locator(".circuit-source").count(),
  capacitor: await circuit4.locator(".circuit-capacitor").count(),
  inductor: await circuit4.locator(".circuit-inductor").count(),
  acSource: await circuit4.locator(".circuit-ac-source").count(),
};

await slot.screenshot({ path: path.join(outDir, "circuit-native-new-components.png") });

// Punto de unión: dos cables a la MISMA terminal de V1 (una desde R1, otra
// desde el inductor) deben dibujar un solo punto de unión real.
await circuitCommand("Cable");
const c4ResistorId = await circuit4.locator(".circuit-resistor").getAttribute("data-shape-id");
const c4SourceId = await circuit4.locator(".circuit-source").getAttribute("data-shape-id");
const c4InductorId = await circuit4.locator(".circuit-inductor").getAttribute("data-shape-id");
await clickTerminalIn(circuit4, c4ResistorId, "b");
await clickTerminalIn(circuit4, c4SourceId, "a");
await clickTerminalIn(circuit4, c4InductorId, "b");
await clickTerminalIn(circuit4, c4SourceId, "a");
out.junctionDotCount = await circuit4.locator(".circuit-junction-dot").count();
out.wireCountAtJunction = await circuit4.locator(".circuit-wire").count();

await slot.screenshot({ path: path.join(outDir, "circuit-native-junction-dot.png") });

// Mensaje REAL (núcleo Rust, no mock) al cerrar un lazo que incluye un
// capacitor: diagnóstico explícito, nunca un número de Ohm calculado con
// su valor en faradios como si fuera una resistencia.
await circuit4.locator(".circuit-capacitor").click({ force: true });
await circuit4.getByLabel("Nombre").fill("C1");
await circuit4.getByLabel("Valor").fill("10 µF");
const c4CapacitorId = await circuit4.locator(".circuit-capacitor").getAttribute("data-shape-id");
await clickTerminalIn(circuit4, c4CapacitorId, "b");
await clickTerminalIn(circuit4, c4ResistorId, "a");
await page.waitForTimeout(500);
out.capacitorDiagnostic = await circuit4.locator(".circuit-diagnostic").allTextContents();

await slot.screenshot({ path: path.join(outDir, "circuit-native-capacitor-diagnostic.png") });

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();

console.log(JSON.stringify(out, null, 2));

await browser.close();
try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // Ya no había ninguno corriendo.
}

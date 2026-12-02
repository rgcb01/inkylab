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

// Esperar a que la primera evaluación real (núcleo nativo, no mock)
// llegue y se pinte junto a los símbolos.
await page.waitForTimeout(1000);
out.initialLabels = await circuit.locator(".circuit-value").allTextContents();

await slot.screenshot({ path: path.join(outDir, "circuit-native-inserted.png") });

// Conectar un cable entre la resistencia y la fuente (terminal "b" de la
// resistencia con terminal "a" de la fuente).
await circuit.getByRole("button", { name: "Cable" }).click();
const resistorId = await circuit.locator(".circuit-resistor").getAttribute("data-shape-id");
const sourceId = await circuit.locator(".circuit-source").getAttribute("data-shape-id");
async function clickTerminal(componentId, terminal) {
  const target = circuit.locator(
    `[data-component-id="${componentId}"][data-terminal="${terminal}"]`,
  );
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
await circuit.getByRole("button", { name: "Rotar" }).click();
await page.waitForTimeout(300);
const wire = circuit.locator(".circuit-wire");
out.afterRotate = { x1: await wire.getAttribute("x1"), y1: await wire.getAttribute("y1") };

await slot.screenshot({ path: path.join(outDir, "circuit-native-rotated.png") });

// Revisión final (fix pass): rotar la FUENTE 90°/180°/270° más — el
// cable (conectado a su terminal "a") debe moverse en cada paso, y
// 180° debe diferir de 0° — antes del fix, terminalsOf() daba el mismo
// punto en 0°/180°, así que la polaridad nunca se invertía.
await circuit.locator(".circuit-source").click({ force: true });
const wireX2Y2 = async () => ({
  x2: await wire.getAttribute("x2"),
  y2: await wire.getAttribute("y2"),
});
const rot0 = await wireX2Y2();
await circuit.getByRole("button", { name: "Rotar" }).click();
const rot90 = await wireX2Y2();
await circuit.getByRole("button", { name: "Rotar" }).click();
const rot180 = await wireX2Y2();
await circuit.getByRole("button", { name: "Rotar" }).click();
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

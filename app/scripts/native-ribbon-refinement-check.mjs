// Refinamiento de la cinta (R01–R06) en la app NATIVA (WebView2 real), con
// un documento científico realista. Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-ribbon-refinement-check.mjs <carpeta>
//
// Capturas: Inicio, Insertar, Matemáticas, Disposición, pestaña Tabla,
// pestaña Ecuación, simplificada, contraída (desplegada), ventana chica
// (1024 y 800 px de ancho, emulados) y el otro tema (claro u oscuro). Crea UN documento de
// prueba y lo cierra con "No guardar"; deja la cinta en clásica y el tema
// como estaba. No toca documentos ni borradores del usuario.
import { chromium } from "playwright-core";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const browser = await chromium.connectOverCDP("http://localhost:9333");
const context = browser.contexts()[0];
const page = context.pages()[0];
const editor = page.locator(".editor-slot.active .tiptap");
const panel = page.getByRole("tabpanel");
const tab = (name) => page.getByRole("tab", { name, exact: true });
const shot = (name) => page.screenshot({ path: path.join(outDir, `ribbon-r06-${name}.png`) });
const display = async (mode) => {
  await page.getByRole("button", { name: "Opciones de presentación de la cinta" }).click();
  await page.getByRole("menuitemcheckbox", { name: mode }).click();
};
const out = {};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
const originalTheme = await page.evaluate(() => document.documentElement.dataset.theme ?? "light");
const before = await page.locator(".document-tab").count();
await page.keyboard.press("Control+n");
await editor.waitFor();

// Documento: título, párrafo con ecuación en línea, ecuación en bloque y tabla.
await page.keyboard.type("Ensayo de tracción", { delay: 5 });
await tab("Inicio").click();
await panel.getByRole("button", { name: "Título 1", exact: true }).click();
out.h1 = await editor.locator("h1").count();
out.focusKeptAfterStyle = await editor.evaluate((el) => el === document.activeElement);
await page.keyboard.press("End");
await page.keyboard.press("Enter");
await page.keyboard.type("La tensión normal en la probeta es ", { delay: 5 });
await tab("Matemáticas").click();
await panel.getByRole("button", { name: "Fracción", exact: true }).click();
await page.waitForTimeout(600);
await page.keyboard.type("F", { delay: 30 });
await page.keyboard.press("Tab");
await page.keyboard.type("A", { delay: 30 });
await page.waitForTimeout(300);
out.fracLatex = await editor
  .locator("math-field")
  .first()
  .evaluate((e) => e.value);
out.equationTabVisible = await page
  .getByRole("tab", { name: "Herramientas de ecuación Ecuación" })
  .isVisible();
out.equationTabNotSelected = await page
  .getByRole("tab", { name: "Herramientas de ecuación Ecuación" })
  .getAttribute("aria-selected");
await shot("matematicas");
await page.getByRole("tab", { name: "Herramientas de ecuación Ecuación" }).click();
await shot("ecuacion");

// Salir de la ecuación al final del párrafo y seguir escribiendo.
await editor
  .locator("p")
  .first()
  .click({ position: { x: 3, y: 5 } });
await page.keyboard.press("End");
await page.keyboard.type(", con la sección inicial medida antes del ensayo.", { delay: 3 });
out.equationTabGone =
  (await page.getByRole("tab", { name: /Herramientas de ecuación/ }).count()) === 0;
await page.keyboard.press("Enter");
await tab("Insertar").click();
await shot("insertar");
await panel.getByRole("button", { name: "Tabla", exact: true }).click();
await editor.locator("td").first().click();
await page.getByRole("tab", { name: "Herramientas de tabla Tabla" }).click();
await shot("tabla");
await editor.locator("h1").click();
await tab("Inicio").click();
await shot("inicio");
await tab("Disposición").click();
await panel.getByRole("button", { name: "Márgenes", exact: true }).click();
await shot("disposicion-margenes");
await page.keyboard.press("Escape");

// Presentaciones.
await tab("Inicio").click();
await display("Cinta simplificada");
out.simplifiedHeight = (await panel.boundingBox()).height;
await shot("simplificada");
await display("Cinta contraída");
await tab("Matemáticas").click();
await panel.waitFor();
await shot("contraida-desplegada");
await page.keyboard.press("Escape");
await display("Cinta clásica");
out.classicHeight = (await panel.boundingBox()).height;

// Ventana chica (emulada en el propio WebView2).
const cdp = await context.newCDPSession(page);
for (const width of [1024, 800]) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 600,
    deviceScaleFactor: 0,
    mobile: false,
  });
  await page.waitForTimeout(300);
  await tab("Matemáticas").click();
  await page.waitForTimeout(200);
  await shot(`matematicas-${width}`);
  out[`clipped${width}`] = await page.locator(".ribbon-content").evaluate((el) => {
    const right = el.getBoundingClientRect().right;
    return Math.max(...[...el.children].map((c) => c.getBoundingClientRect().right)) > right + 0.5;
  });
}
await cdp.send("Emulation.clearDeviceMetricsOverride");

// Tema oscuro (y vuelta al tema original).
const toggleTheme = async () => {
  await tab("Vista").click();
  await panel.getByRole("button", { name: /tema claro/i }).click();
};
await toggleTheme();
const other = await page.evaluate(() => document.documentElement.dataset.theme ?? "light");
await tab("Inicio").click();
await shot(`inicio-${other}`);
await tab("Matemáticas").click();
await shot(`matematicas-${other}`);
await toggleTheme();
out.themeRestored =
  (await page.evaluate(() => document.documentElement.dataset.theme ?? "light")) === originalTheme;

// Cerrar SOLO el documento de prueba, descartándolo.
await editor.click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before;
out.documentsOpen = await page.locator(".document-tab").count();

console.log(JSON.stringify(out, null, 1));
await browser.close();

// Fórmulas en celdas de tabla (M10, primera porción) en la app NATIVA, con
// el motor de cálculo real (sheet.rs): una tabla ya admite un bloque de
// cálculo en una celda (el esquema de @tiptap/extension-table permite
// cualquier bloque dentro de una celda, y `CalculationExtension.ts`
// recorre todo el documento con `doc.descendants`, celdas incluidas, sin
// necesitar ningún cambio) — esta porción lo confirma con el núcleo real,
// en ambos sentidos: una celda que define una variable, usada fuera de la
// tabla; una celda que usa una variable definida fuera. Uso (desde app/):
//   node scripts/native-table-formulas-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

let browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
if (!browser) {
  spawn(exe, [], {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
  }).unref();
}
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
await page.getByRole("tab", { name: /^(Inicio|Home)$/ }).waitFor();
await page.waitForTimeout(800);

const mode = await page.evaluate(() => localStorage.getItem("scientific-ink.newDocument"));
await page.evaluate(() => localStorage.setItem("scientific-ink.newDocument", "blank"));
await page.keyboard.press("Control+n");
await page.evaluate(
  (m) =>
    m === null
      ? localStorage.removeItem("scientific-ink.newDocument")
      : localStorage.setItem("scientific-ink.newDocument", m),
  mode,
);
const slot = page.locator(".editor-slot.active");
const editor = slot.locator(".tiptap");
await editor.waitFor();

const insertTab = () => page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true });
const panel = () => page.getByRole("tabpanel");

// Tabla 2x2; R := 4.7 en una celda.
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Tabla|Table)$/, exact: true })
  .click();
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
  .click();
let input = editor.locator(".calculation-block").last().locator("input");
await input.click();
await input.pressSequentially("R := 4.7");

// Celda vecina: usa R, definida en la otra celda de la MISMA tabla. Clic
// directo en la celda (no Tab: con el foco en el <input> del cálculo, Tab
// es navegación nativa del navegador, no de celda a celda de ProseMirror).
await editor.locator("table tr").first().locator("th, td").nth(1).locator("p").click();
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
  .click();
input = editor.locator(".calculation-block").last().locator("input");
await input.click();
await input.pressSequentially("EnLaTabla := R * 2");

// Fuera de la tabla: un cálculo usa la R definida DENTRO de la tabla.
await editor.locator("> p").last().click();
await page.keyboard.press("Control+End");
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
  .click();
input = editor.locator(".calculation-block").last().locator("input");
await input.click();
await input.pressSequentially("FueraDeLaTabla := R * 3");

await page.waitForTimeout(700);

const readResults = async () =>
  editor
    .locator(".calculation-block")
    .evaluateAll((els) =>
      els.map(
        (e) =>
          `${e.querySelector("input").value} = ${e.querySelector(".calculation-result").textContent}`,
      ),
    );
out.results = await readResults();

await slot.screenshot({ path: path.join(outDir, "table-formulas-native.png") });

// Borrar la columna donde vive R (su definidor): quien la usaba (dentro y
// fuera de la tabla) debería pasar a "no definida", sin que nada truene.
// La pestaña contextual se llama, por accesibilidad, "Herramientas de
// tabla Tabla" (contextLabel + nombre de pestaña, ver TABLE_TAB en
// ribbonTestUtils.ts) — no solo "Tabla"; y "Eliminar columna" vive dentro
// de un botón-menú "Eliminar" (como en Word), no es un botón directo.
await editor.locator("table td").first().click();
await page
  .getByRole("tab", { name: /^(Herramientas de tabla Tabla|Table tools Table)$/ })
  .click();
await page
  .getByRole("tabpanel")
  .getByRole("button", { name: /^(Eliminar|Delete)$/, exact: true })
  .click();
await page.getByRole("menuitem", { name: /^(Eliminar columna|Delete column)$/ }).click();
await page.waitForTimeout(700);
out.afterDeletingColumn = await readResults();

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();

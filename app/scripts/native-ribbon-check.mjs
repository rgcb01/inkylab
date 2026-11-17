// Cinta: pestaña Insertar, pestaña contextual "Tabla" y cinta contraída
// temporal, en la app NATIVA (WebView2 real). Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-ribbon-check.mjs <carpeta-capturas>
//
// Crea UN documento de prueba propio y lo cierra con "No guardar"; la
// cinta queda expandida como estaba. No toca documentos ni borradores del
// usuario.
import { chromium } from "playwright-core";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const editor = page.locator(".editor-slot.active .tiptap");
const panel = page.getByRole("tabpanel");
const tab = (name) => page.getByRole("tab", { name, exact: true });
const tableTab = page.getByRole("tab", { name: "Herramientas de tabla Tabla" });
const out = {};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
await page.keyboard.press("Control+n");
await editor.waitFor();
const before = await page.locator(".document-tab").count();
await page.keyboard.type("Resultados de la medición", { delay: 5 });
await page.keyboard.press("Enter");

// 1) Insertar → Tabla; la pestaña contextual aparece sin activarse.
await tab("Insertar").click();
await panel.getByRole("button", { name: "Tabla", exact: true }).click();
await editor.locator("td").first().click();
out.tableTabVisible = await tableTab.isVisible();
out.tableTabSelected = await tableTab.getAttribute("aria-selected");
await page.screenshot({ path: path.join(outDir, "ribbon-native-insert.png") });

// 2) Herramientas de tabla: fila debajo y columna a la derecha.
await tableTab.click();
await panel.getByRole("button", { name: "Insertar fila debajo", exact: true }).click();
await panel.getByRole("button", { name: "Insertar columna a la derecha", exact: true }).click();
out.rows = await editor.locator("tr").count();
out.cols = await editor.locator("tr").first().locator("th, td").count();
await page.screenshot({ path: path.join(outDir, "ribbon-native-table-tab.png") });

// 3) Fuera de la tabla: desaparece y vuelve a Inicio.
await editor.locator("p", { hasText: "Resultados" }).click();
await page.waitForTimeout(100);
out.tableTabAfterLeaving = await tableTab.count();
out.activeAfterLeaving = await page.locator('[role="tab"][aria-selected="true"]').textContent();

// 4) Cinta contraída: Insertar se muestra superpuesta; un comando la cierra.
await page.getByRole("button", { name: "Opciones de presentación de la cinta" }).click();
await page.getByRole("menuitemcheckbox", { name: "Cinta contraída" }).click();
const y0 = (await editor.boundingBox()).y;
await tab("Insertar").click();
await panel.waitFor();
out.peekOverlays = (await editor.boundingBox()).y === y0;
await page.screenshot({ path: path.join(outDir, "ribbon-native-peek.png") });
await page.keyboard.press("Escape");
out.escapeClosed = (await panel.count()) === 0;
out.focusBackOnTab = await tab("Insertar").evaluate((el) => el === document.activeElement);
await page.getByRole("button", { name: "Opciones de presentación de la cinta" }).click();
await page.getByRole("menuitemcheckbox", { name: "Cinta clásica" }).click();

// Cerrar SOLO el documento de prueba, descartándolo.
await editor.click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before - 1;

console.log(JSON.stringify(out, null, 1));
await browser.close();

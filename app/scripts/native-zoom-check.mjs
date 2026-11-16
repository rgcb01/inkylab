// M05 — comprobación del zoom y de la escritura en ecuaciones en la app
// NATIVA (WebView2 real). Requiere app.exe corriendo con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-zoom-check.mjs <carpeta-capturas>
//
// Crea UN documento de prueba propio (Ctrl+N), y al final lo cierra con
// "No guardar": solo se descarta su propio borrador. Los documentos y
// borradores del usuario no se modifican (el zoom no marca cambios).
import { chromium } from "playwright-core";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const slot = page.locator(".editor-slot.active");
const zoom = async () => Number(await slot.getAttribute("data-zoom"));
const width = () => slot.evaluate((el) => Math.round(el.getBoundingClientRect().width));
const out = {};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
await page.keyboard.press("Control+n");
await slot.locator(".tiptap").waitFor();
const before = await page.locator(".document-tab").count();

out.start = [await zoom(), await width()];
await page.keyboard.press("Control+Equal");
await page.keyboard.press("Control+Equal");
out.ctrlPlus = [await zoom(), await width()];
const box = await slot.boundingBox();
await page.mouse.move(box.x + 200, box.y + 200);
await page.keyboard.down("Control");
await page.mouse.wheel(0, 300);
await page.keyboard.up("Control");
await page.waitForTimeout(200);
out.ctrlWheel = [await zoom(), await width()];
await page.getByRole("button", { name: "Ajustar al ancho" }).last().click();
await page.waitForTimeout(200);
out.fit = [
  await zoom(),
  await page.locator(".app-shell-workspace").evaluate((el) => el.scrollWidth - el.clientWidth),
];
await page.screenshot({ path: path.join(outDir, "m05-native-fit-width.png") });

// Ecuación: insertar y escribir con teclas reales.
await page.keyboard.press("Control+0");
await slot.locator(".tiptap").click();
await page.getByRole("tab", { name: "Insertar" }).click();
await page.getByRole("button", { name: "Ecuación", exact: true }).click();
await page.keyboard.type("v_C(t)=V_s", { delay: 30 });
await page.waitForTimeout(300);
out.equation = await slot.locator("math-field").evaluate((el) => el.value);
await page.screenshot({ path: path.join(outDir, "m05-native-equation.png") });

// Cerrar SOLO el documento de prueba, descartándolo.
await page.keyboard.press("Escape");
await slot.locator(".tiptap").click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before - 1;

console.log(JSON.stringify(out, null, 1));
await browser.close();

// Impresión y Exportar a PDF (M05) en la app NATIVA. Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-print-check.mjs <carpeta-salida>
//
// 1. Crea un documento de prueba de 3+ hojas con título, ecuación,
//    encabezado y «Página X de N».
// 2. Archivo › Exportar a PDF: escribe la ruta en el diálogo REAL de
//    Windows (SendKeys) y comprueba el PDF: existe, tantas páginas como
//    hojas, tamaño A4 (595 × 842 pt).
// 3. Ctrl+P real (SendInput): captura la ventana con la vista previa de
//    impresión de WebView2 (hoja 1 y, con la rueda real, el paso a la 2),
//    la cancela con Escape y comprueba que la vista vuelve a tener
//    separación entre hojas.
// 4. Cierra el documento de prueba con "No guardar".
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const pdfPath = path.join(outDir, "informe-prueba.pdf");
const ps = (script) =>
  execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" });
const keys = (...k) =>
  execFileSync("powershell", ["-NoProfile", "-File", "scripts/native-keys.ps1", ...k]);
// Solo la ventana de app.exe (scripts/native-window-capture.ps1).
const screenshot = (file) =>
  execFileSync("powershell", [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    "scripts/native-window-capture.ps1",
    file,
  ]);

const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const slot = page.locator(".editor-slot.active");
const panel = page.getByRole("tabpanel");
const out = {};
if (fs.existsSync(pdfPath)) fs.rmSync(pdfPath);

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
const before = await page.locator(".document-tab").count();
await page.keyboard.press("Control+n");
await slot.locator(".tiptap").waitFor();

// 1. Documento de prueba.
await page.keyboard.type("Informe de laboratorio: circuito RC", { delay: 3 });
await page.getByRole("tab", { name: "Inicio", exact: true }).click();
await panel.getByRole("button", { name: "Título 1", exact: true }).click();
await page.keyboard.press("End");
await page.keyboard.press("Enter");
await page.keyboard.type("La constante de tiempo es ", { delay: 3 });
await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
await panel.getByRole("button", { name: "Fracción", exact: true }).click();
await page.waitForTimeout(600);
await page.keyboard.type("L", { delay: 30 });
await page.keyboard.press("Tab");
await page.keyboard.type("R", { delay: 30 });
await slot.locator(".tiptap p").last().click();
await page.keyboard.press("End");
await page.keyboard.press("Enter");
const html = Array.from(
  { length: 70 },
  (_, i) => `<p>Medición ${i + 1}: tensión en el capacitor tras ${i + 1} ms de carga.</p>`,
).join("");
await slot.locator(".tiptap").evaluate((el, h) => {
  const dt = new DataTransfer();
  dt.setData("text/html", h);
  el.dispatchEvent(
    new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
  );
}, html);
await page.getByRole("tab", { name: "Insertar", exact: true }).click();
await panel.getByRole("button", { name: "Número de página", exact: true }).click();
await page.getByRole("menuitemcheckbox", { name: /Página X de N/ }).click();
await panel.getByRole("button", { name: "Encabezado", exact: true }).click();
await page.getByRole("textbox", { name: "Encabezado, izquierda" }).fill("Laboratorio de circuitos");
await page.waitForTimeout(500);
out.sheets = Number(await slot.getAttribute("data-pages"));

// 2. Exportar a PDF con el diálogo real.
await page.getByRole("button", { name: "Archivo", exact: true }).click();
await page
  .getByRole("dialog", { name: "Archivo" })
  .getByRole("button", { name: "Exportar a PDF" })
  .click();
await page.waitForTimeout(1500);
// La ruta se PEGA: escribirla carácter a carácter dispara el autocompletado
// del cuadro de nombre, que se come letras ("Local" quedaba "Lal"). Se
// guarda y se restaura el portapapeles del usuario.
ps(`Add-Type -AssemblyName System.Windows.Forms;
$prev = Get-Clipboard -Raw -ErrorAction SilentlyContinue;
Set-Clipboard -Value '${pdfPath}';
[System.Windows.Forms.SendKeys]::SendWait('^a'); Start-Sleep -Milliseconds 200;
[System.Windows.Forms.SendKeys]::SendWait('^v'); Start-Sleep -Milliseconds 300;
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep -Milliseconds 300;
if ($null -ne $prev) { Set-Clipboard -Value $prev }`);
await page.getByText(/PDF exportado/).waitFor({ timeout: 20000 });
const pdf = fs.readFileSync(pdfPath, "latin1");
out.pdfBytes = pdf.length;
out.pdfPages = (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
const box = pdf.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
out.pdfMediaBoxPt = box ? [Number(box[1]), Number(box[2])] : null;
out.gapAfterExport = await slot
  .locator(".page-sheet")
  .nth(1)
  .evaluate((e, h) => e.offsetTop - h, (297 * 96) / 25.4);
await page.screenshot({ path: path.join(outDir, "m05-native-pdf-exported.png") });

// 3. Ctrl+P real: vista previa de impresión de WebView2.
await slot.locator(".tiptap p").first().click();
keys("CTRL+P");
await page.waitForTimeout(4000);
screenshot(path.join(outDir, "m05-native-print-preview.png"));
// Bajar en la vista previa hasta el cambio de la hoja 1 a la 2: ahí se vio
// el defecto (texto de la hoja 2 ~22 mm más abajo) antes de print.css.
execFileSync("powershell", [
  "-NoProfile",
  "-ExecutionPolicy",
  "Bypass",
  "-File",
  "scripts/native-wheel.ps1",
  "0.6",
  "0.5",
  "-6",
]);
await page.waitForTimeout(1500);
screenshot(path.join(outDir, "m05-native-print-preview-p2.png"));
keys("ESC");
await page.waitForTimeout(1500);
out.gapAfterPrint = await slot
  .locator(".page-sheet")
  .nth(1)
  .evaluate((e, h) => e.offsetTop - h, (297 * 96) / 25.4);

// 4. Cerrar SOLO el documento de prueba, descartándolo.
await page
  .getByRole("button", { name: "Descartar aviso" })
  .first()
  .click()
  .catch(() => {});
await slot.locator(".tiptap").click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before;
console.log(JSON.stringify(out, null, 1));
await browser.close();

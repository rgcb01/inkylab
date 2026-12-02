// Redimensionar un rectángulo con manijas (M12, sexta porción,
// ADR-0011) en la app NATIVA: una esquina cambia ancho y alto; arrastrar
// una esquina más allá de la opuesta voltea el rectángulo sin tamaño
// negativo; un borde cambia solo una dimensión. Mata cualquier `app.exe`
// previo antes de arrancar uno nuevo y cierra el suyo al terminar (mismo
// patrón que el resto de los scripts nativos, ver
// native-find-replace-check.mjs). Uso (desde app/):
// node scripts/native-diagram-rect-resize-check.mjs <carpeta-salida>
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

await page.evaluate(() => localStorage.setItem("scientific-ink.newDocument", "blank"));
await page.keyboard.press("Control+n");
const slot = page.locator(".editor-slot.active");
const editor = slot.locator(".tiptap");
await editor.waitFor();

await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
await page
  .getByRole("tabpanel")
  .getByRole("button", { name: /^(Diagrama|Diagram)$/, exact: true })
  .click();
const diagram = editor.locator(".diagram-block").last();
const rect = diagram.locator("rect.diagram-shape").first();
await rect.click();

const widthField = diagram.getByLabel(/^(Ancho|Width)$/);
const heightField = diagram.getByLabel(/^(Alto|Height)$/);
out.initial = { width: await widthField.inputValue(), height: await heightField.inputValue() };
out.handleCount = await diagram.locator(".diagram-rect-handle").count();

await slot.screenshot({ path: path.join(outDir, "diagram-rect-resize-native-handles.png") });

// Arrastrar la esquina "se": ancho y alto deben crecer.
await page.waitForTimeout(600);
const seHandle = diagram.locator('.diagram-rect-handle[data-resize-handle="se"]');
const seBox = await seHandle.boundingBox();
await page.mouse.move(seBox.x + seBox.width / 2, seBox.y + seBox.height / 2);
await page.mouse.down();
await page.mouse.move(seBox.x + 50, seBox.y + 30, { steps: 8 });
await page.mouse.up();
out.afterCornerResize = {
  width: await widthField.inputValue(),
  height: await heightField.inputValue(),
};

await slot.screenshot({ path: path.join(outDir, "diagram-rect-resize-native-corner.png") });

// Arrastrar la esquina "nw" muy por delante de la opuesta: debe voltear
// sin ningún valor negativo ni colapsar a cero.
await page.waitForTimeout(600);
await rect.click();
const nwHandle = diagram.locator('.diagram-rect-handle[data-resize-handle="nw"]');
const nwBox = await nwHandle.boundingBox();
await page.mouse.move(nwBox.x + nwBox.width / 2, nwBox.y + nwBox.height / 2);
await page.mouse.down();
await page.mouse.move(nwBox.x + 300, nwBox.y + 200, { steps: 8 });
await page.mouse.up();
out.afterFlip = { width: await widthField.inputValue(), height: await heightField.inputValue() };

// Deshacer el volteo, luego arrastrar el borde "s": solo el alto debe
// cambiar.
await page.keyboard.press("Control+z");
await page.waitForTimeout(600);
await rect.click();
const xField = diagram.getByLabel(/^X$/);
const originalX = await xField.inputValue();
const originalWidth = await widthField.inputValue();
await page.waitForTimeout(600);
const sHandle = diagram.locator('.diagram-rect-handle[data-resize-handle="s"]');
const sBox = await sHandle.boundingBox();
await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2);
await page.mouse.down();
await page.mouse.move(sBox.x, sBox.y + 40, { steps: 8 });
await page.mouse.up();
out.afterEdgeResize = {
  x: await xField.inputValue(),
  width: await widthField.inputValue(),
  height: await heightField.inputValue(),
  xUnchanged: (await xField.inputValue()) === originalX,
  widthUnchanged: (await widthField.inputValue()) === originalWidth,
};

await slot.screenshot({ path: path.join(outDir, "diagram-rect-resize-native-edge.png") });

console.log(JSON.stringify(out, null, 2));

await browser.close();
try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // Ya no había ninguno corriendo.
}

// Encabezados, pies y numeración (M05) en la app NATIVA, con persistencia
// real. Uso (desde app/, con app.exe CERRADO):
//   node scripts/native-header-footer-check.mjs <carpeta-capturas>
//
// 1. Coloca DOS borradores de prueba propios en la carpeta de recuperación
//    (ids que empiezan por "hf-check-"): uno del esquema 1 (sin encabezado)
//    y uno de un esquema futuro (3) con encabezado. Lanza la app con
//    depuración remota: ambos se reabren como documentos recuperados.
// 2. Comprueba que el del esquema 1 abre sin encabezado y que el del 3
//    abre con su encabezado y con el aviso de "versión más nueva".
// 3. Crea un documento, pone número de página y encabezado, espera al
//    autoguardado y lee el borrador del disco: debe tener `headerFooter` y
//    `schemaVersion` 2.
// 4. Cierra los tres documentos de prueba con "No guardar" (eso borra sus
//    borradores) y comprueba que no queda ninguno. No toca los borradores
//    del usuario.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const recovery = path.join(
  os.homedir(),
  "AppData",
  "Local",
  "com.engineeringnotebook.dev",
  "recovery",
);
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};
const userDrafts = () => fs.readdirSync(recovery).filter((f) => !f.startsWith("hf-check-"));
out.userDraftsBefore = userDrafts().length;

const draft = (id, schemaVersion, extra) =>
  fs.writeFileSync(
    path.join(recovery, `${id}.engnb`),
    JSON.stringify({
      schemaVersion,
      id,
      title: id === "hf-check-v1" ? "Prueba esquema 1" : "Prueba esquema 3",
      content: "<p>Borrador de prueba</p>",
      pageSize: "a4",
      margins: "normal",
      ...extra,
    }),
  );
draft("hf-check-v1", 1, {});
draft("hf-check-v3", 3, {
  headerFooter: {
    header: { left: "", center: "Informe {título}", right: "" },
    footer: { left: "", center: "", right: "{página}" },
    differentFirstPage: false,
  },
  futureField: { something: "que esta versión no conoce" },
});

spawn(exe, [], {
  detached: true,
  stdio: "ignore",
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
}).unref();
let browser;
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
const slot = page.locator(".editor-slot.active");
const tab = (name) =>
  page.getByRole("button", { name, exact: true }).and(page.locator(".document-tab"));
await page.locator(".document-tab").first().waitFor();
await page.waitForTimeout(1500);

// 2. Borradores de esquemas 1 y 3.
await tab("Prueba esquema 1").click();
out.v1Opened = (await slot.locator(".tiptap").textContent()).includes("Borrador de prueba");
out.v1Headers = await slot.locator(".page-header, .page-footer").count();
await tab("Prueba esquema 3").click();
out.v3Header = await slot.locator(".page-header .center").first().textContent();
out.v3Footer = await slot.locator(".page-footer .right").first().textContent();
out.v3NewerNotice = await page.getByText(/se creó con una versión más nueva/).count();

// 3. Documento nuevo con número de página y encabezado; autoguardado.
await page.keyboard.press("Control+n");
await slot.locator(".tiptap").waitFor();
await page.keyboard.type("Ensayo de dureza Vickers", { delay: 5 });
const docId = await page.evaluate(() => {
  const code = [...document.querySelectorAll(".inspector-code")].map((c) => c.textContent);
  return code.find((t) => /^[0-9a-f]{8}$/.test(t ?? ""));
});
await page.getByRole("tab", { name: "Insertar", exact: true }).click();
const panel = page.getByRole("tabpanel");
await panel.getByRole("button", { name: "Número de página", exact: true }).click();
await page.getByRole("menuitemcheckbox", { name: /Página X de N/ }).click();
await panel.getByRole("button", { name: "Encabezado", exact: true }).click();
await page
  .getByRole("textbox", { name: "Encabezado, izquierda" })
  .fill("Laboratorio de materiales");
await page.screenshot({ path: path.join(outDir, "m05-native-header-footer.png") });
// El autoguardado escribe cada 15 s.
let saved;
for (let i = 0; i < 40 && !saved; i++) {
  await page.waitForTimeout(1000);
  const f = fs.readdirSync(recovery).find((n) => docId && n.startsWith(docId));
  if (f) {
    const json = JSON.parse(fs.readFileSync(path.join(recovery, f), "utf8"));
    if (json.headerFooter?.header?.left) saved = json;
  }
}
out.draftSchemaVersion = saved?.schemaVersion;
out.draftHeaderFooter = saved?.headerFooter;

// 4. Cerrar los tres documentos de prueba sin guardar.
const closeActive = async () => {
  await slot.locator(".tiptap").click();
  await page.keyboard.press("Control+w");
  await page.getByRole("button", { name: "No guardar" }).click();
  await page.waitForTimeout(400);
};
await closeActive(); // el nuevo
await tab("Prueba esquema 3").click();
await closeActive();
await tab("Prueba esquema 1").click();
await closeActive();
await page.waitForTimeout(500);
out.testDraftsLeft = fs
  .readdirSync(recovery)
  .filter((f) => f.startsWith("hf-check-") || (docId && f.startsWith(docId))).length;
out.userDraftsAfter = userDrafts().length;
out.documentsOpen = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 1));
await browser.close();

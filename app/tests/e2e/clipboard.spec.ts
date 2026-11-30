import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Portapapeles (M04, cierre formal — docs/RIBBON_SPEC.md §Deviaciones
 * documentadas): Copiar/Cortar usan `document.execCommand` sobre la
 * selección real del navegador (funciona en cualquier campo, no solo el
 * editor — por eso no tienen atajo propio registrado, igual que
 * Seleccionar todo: Ctrl+C/X ya los maneja el navegador). Pegar necesita
 * leer el portapapeles del SISTEMA, así que usa el plugin nativo de Tauri
 * (`@tauri-apps/plugin-clipboard-manager`, simulado aquí con el mismo
 * patrón de `invoke` que `evaluate_plots`/`evaluate_sheet`) — solo texto
 * plano, y solo dentro de la app de escritorio.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

function clipboardCommand(page: Page, name: string) {
  return clickRibbonCommand(page, name, "Portapapeles");
}

async function selectFirstParagraph(page: Page) {
  await editor(page).locator("p").first().click({ clickCount: 3 });
}

test.use({
  viewport: { width: 1600, height: 900 },
  permissions: ["clipboard-read", "clipboard-write"],
});

test("Copiar escribe la selección real en el portapapeles del sistema", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).locator("p").first().fill("texto de prueba para copiar");
  await selectFirstParagraph(page);

  await expect(await ribbonCommandLocator(page, "Copiar", "Portapapeles")).toBeEnabled();
  await clipboardCommand(page, "Copiar");

  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("texto de prueba para copiar");
  // Copiar no modifica el documento.
  await expect(editor(page).locator("p").first()).toHaveText("texto de prueba para copiar");
});

test("Cortar quita el texto del documento y lo deja en el portapapeles", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).locator("p").first().fill("texto de prueba para cortar");
  await selectFirstParagraph(page);

  await clipboardCommand(page, "Cortar");

  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("texto de prueba para cortar");
  await expect(editor(page).locator("p").first()).toHaveText("");
});

test("sin selección (cursor solo), Copiar y Cortar quedan deshabilitados", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).locator("p").first().click();

  const copyBtn = await ribbonCommandLocator(page, "Copiar", "Portapapeles");
  const cutBtn = await ribbonCommandLocator(page, "Cortar", "Portapapeles");
  await expect(copyBtn).toBeDisabled();
  await expect(cutBtn).toBeDisabled();
});

test("Pegar inserta texto real del portapapeles del sistema (plugin nativo simulado)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    Object.defineProperty(navigator.clipboard, "read", {
      configurable: true,
      value: async () => {
        throw new Error("HTML clipboard unavailable");
      },
    });
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string) {
        if (cmd === "file_schema_version") return 10;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "plugin:clipboard-manager|read_text") return "pegado desde el sistema";
        return null;
      },
    };
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).locator("p").first().click();

  await expect(await ribbonCommandLocator(page, "Pegar", "Portapapeles")).toBeEnabled();
  await clipboardCommand(page, "Pegar");

  await expect(editor(page).locator("p").first()).toContainText("pegado desde el sistema");
});

test("fuera de Tauri, Pegar queda deshabilitado con motivo (solo escritorio)", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();

  const pasteBtn = await ribbonCommandLocator(page, "Pegar", "Portapapeles");
  await expect(pasteBtn).toBeDisabled();
});

test("sin documento abierto, Copiar, Cortar y Pegar quedan deshabilitados", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Copiar", "Portapapeles")).toBeDisabled();
  await expect(await ribbonCommandLocator(page, "Cortar", "Portapapeles")).toBeDisabled();
  await expect(await ribbonCommandLocator(page, "Pegar", "Portapapeles")).toBeDisabled();
});

test("sin violaciones de axe con una selección activa (Copiar/Cortar habilitados)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).locator("p").first().fill("texto seleccionable");
  await selectFirstParagraph(page);

  const results = await new AxeBuilder({ page })
    .include(".ribbon-content")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("pegar HTML externo normaliza formato compatible y descarta recursos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<p style="text-align:center;line-height:200%"><span style="font-family:Calibri;font-size:18pt;color:red;background-color:yellow"><b>Medición</b></span><script>window.badPaste=true</script><img src="https://example.invalid/a" alt="diagrama"></p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor(page).locator('[data-ink-font="sans"]')).toHaveText("Medición");
  await expect(editor(page).locator('[data-ink-size="18"]')).toHaveText("Medición");
  await expect(editor(page).locator('[data-ink-color="red"]')).toHaveText("Medición");
  await expect(editor(page).locator('[data-ink-highlight="yellow"]')).toHaveText("Medición");
  await expect(editor(page).locator("strong")).toHaveText("Medición");
  await expect(editor(page).locator("script, img")).toHaveCount(0);
  await expect(editor(page)).toContainText("diagrama");
});

test("pegar con formato conserva párrafos completos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/html", '<p>Uno</p><p style="text-align:right;line-height:2">Dos</p>');
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor(page).locator("p")).toHaveText(["Uno", "Dos"]);
  await expect(editor(page).locator("p").nth(1)).toHaveAttribute("data-ink-align", "right");
  await expect(editor(page).locator("p").nth(1)).toHaveAttribute("data-ink-line-height", "2");
});

test("Pegar desde la cinta usa HTML cuando la API lo permite", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    Object.defineProperty(navigator.clipboard, "read", {
      configurable: true,
      value: async () => [
        {
          types: ["text/html"],
          getType: async () => new Blob(["<p><b>Texto enriquecido</b></p>"], { type: "text/html" }),
        },
      ],
    });
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string) {
        if (cmd === "file_schema_version") return 10;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "plugin:clipboard-manager|read_text") return "fallback";
        return null;
      },
    };
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clipboardCommand(page, "Pegar");
  await expect(editor(page).locator("strong")).toHaveText("Texto enriquecido");
  await expect(editor(page)).not.toContainText("fallback");
});

import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Idioma de la interfaz (ADR-0009): español por defecto, inglés elegible en
 * Configuración, se aplica al instante y se recuerda. Los diccionarios son
 * tipados (una clave que falte en en.ts no compila); estas pruebas cubren lo
 * que el compilador no ve: que ningún texto quedó escrito a mano en español.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const homeRegion = (page: Page, name: string) => page.getByRole("region", { name });

async function chooseEnglish(page: Page) {
  await page.goto("/");
  const home = homeRegion(page, "Inicio");
  await home.getByRole("button", { name: "Configuración", exact: true }).click();
  await home.getByLabel("English").check();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}

/**
 * Todo texto visible y todo nombre accesible de la interfaz (texto, aria-label,
 * title, placeholder), fuera del contenido del documento y de los campos de
 * ecuación, y fuera de lo marcado a propósito en español (lang="es", p. ej.
 * la opción «Español» del selector de idioma).
 */
async function uiStrings(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out = new Set<string>();
    const skip = (el: Element) =>
      !!el.closest(
        // Muestras de notación de la cinta (variables como «y»: matemática, no idioma).
        '.tiptap, math-field, .page-band, .math[aria-hidden="true"], [lang^="es"]:not(html)',
      );
    const visible = (el: Element) =>
      (el as HTMLElement).checkVisibility?.({ checkOpacity: false } as CheckVisibilityOptions) ??
      true;
    for (const el of document.body.querySelectorAll("*")) {
      if (skip(el)) continue;
      for (const attr of ["aria-label", "title", "placeholder", "aria-description"]) {
        const v = el.getAttribute(attr);
        if (v) out.add(v);
      }
      if (!visible(el)) continue;
      for (const n of el.childNodes) {
        if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) out.add(n.textContent.trim());
      }
    }
    return [...out];
  });
}

const SPANISH =
  /[áéíóúñ¿¡]|\b(Inicio|Insertar|Archivo|Guardar|Abrir|Cerrar|Nuevo|Vista|Tabla|Deshacer|Rehacer|documento|documentos|Sin|de|del|la|las|el|los|y|con|para|por)\b/;

async function expectNoSpanish(page: Page, where: string) {
  const leaks = (await uiStrings(page)).filter((s) => SPANISH.test(s));
  expect(leaks, `texto en español en ${where}`).toEqual([]);
}

test("por defecto la interfaz está en español", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("tab", { name: "Inicio", exact: true })).toBeVisible();
});

test("elegir inglés traduce la cinta, la barra de estado y el título nuevo, y se recuerda", async ({
  page,
}) => {
  await chooseEnglish(page);
  // La opción de idioma se ofrece en su propio idioma.
  await expect(page.getByLabel("Español")).toBeVisible();
  await expect(homeRegion(page, "Home").getByRole("heading", { name: "Settings" })).toBeVisible();

  await newDocument(page);
  for (const tab of ["Home", "Insert", "Layout", "Mathematics", "View"])
    await expect(page.getByRole("tab", { name: tab, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "File", exact: true })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Page 1 of 1");
  await expect(page.locator(".document-tab").first()).toContainText("Untitled 1");
  await expect(page.locator(".editor-slot.active .tiptap")).toHaveAttribute(
    "aria-label",
    "Document: Untitled 1",
  );

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(homeRegion(page, "Home")).toBeVisible();
});

test("volver a español deja todo como estaba", async ({ page }) => {
  await chooseEnglish(page);
  await homeRegion(page, "Home").getByLabel("Español").check();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    homeRegion(page, "Inicio").getByRole("heading", { name: "Configuración" }),
  ).toBeVisible();
  await newDocument(page);
  await expect(page.getByRole("contentinfo")).toContainText("Página 1 de 1");
});

test("en inglés no queda texto en español en ninguna pantalla principal", async ({ page }) => {
  await chooseEnglish(page);
  const home = homeRegion(page, "Home");
  for (const section of ["Home", "New", "Open", "Recent", "Recovery", "Settings", "About"]) {
    await home.getByRole("button", { name: section, exact: true }).click();
    await expectNoSpanish(page, `inicio › ${section}`);
  }

  await newDocument(page);
  for (const tab of ["Home", "Insert", "Layout", "Mathematics", "View"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expectNoSpanish(page, `cinta › ${tab}`);
  }

  // Pestañas contextuales: tabla y ecuación.
  await page.getByRole("tab", { name: "Insert", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Table", exact: true }).click();
  await expect(page.getByRole("tab", { name: /Table$/ })).toBeVisible();
  await page.getByRole("tab", { name: /Table$/ }).click();
  await expectNoSpanish(page, "cinta › tabla");

  await newDocument(page);
  await page.getByRole("tab", { name: "Insert", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Equation", exact: true }).click();
  await expect(page.getByRole("tab", { name: /Equation$/ }).last()).toBeVisible();
  await expectNoSpanish(page, "cinta › ecuación");

  // Paleta de comandos con todos los comandos listados.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
  await expectNoSpanish(page, "paleta de comandos");
  await page.keyboard.press("Escape");

  // Vista Archivo.
  await page.getByRole("button", { name: "File", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "File" })).toBeVisible();
  await expectNoSpanish(page, "vista Archivo");
});

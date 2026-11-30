import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, setRibbonDisplay } from "./ribbonTestUtils";

/**
 * Refinamiento de la cinta (docs/RIBBON_SPEC.md, R02–R05): Inicio de
 * escritura (Fuente con tachado y borrar formato, galería de Estilos con
 * muestras reales), Disposición, presentaciones de la cinta y la colisión
 * de atajos encontrada en la auditoría R01.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const panel = (page: Page) => page.getByRole("tabpanel");
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const styles = (page: Page) => panel(page).getByRole("group", { name: "Estilos" }).last();

async function newDoc(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("Ctrl+Mayús+S es Guardar como, no tacha el texto (antes hacía las dos cosas)", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Texto");
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+Shift+S");
  await expect(editor(page).locator("s")).toHaveCount(0);
});

test("Inicio es la pestaña de escritura: Deshacer, Fuente, Párrafo, Estilos, Edición", async ({
  page,
}) => {
  await newDoc(page);
  for (const group of ["Deshacer", "Fuente", "Párrafo", "Estilos", "Edición"])
    await expect(
      panel(page).locator(".ribbon-group-label").getByText(group, { exact: true }),
    ).toBeVisible();
  // Los comandos de archivo están en la vista Archivo, no en Inicio.
  for (const name of ["Nuevo documento", "Abrir", "Guardar"])
    await expect(panel(page).getByRole("button", { name, exact: true })).toHaveCount(0);
});

test("la galería de Estilos marca el estilo del párrafo actual y lo aplica sin perder el cursor", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Método");
  const normal = styles(page).getByRole("button", { name: "Párrafo", exact: true });
  const h2 = styles(page).getByRole("button", { name: "Título 2", exact: true });
  await expect(normal).toHaveAttribute("aria-pressed", "true");
  await expect(h2).toHaveAttribute("aria-pressed", "false");

  await h2.click();
  await expect(editor(page).locator("h2")).toHaveText("Método");
  await expect(h2).toHaveAttribute("aria-pressed", "true");
  await expect(normal).toHaveAttribute("aria-pressed", "false");
  // El clic no se llevó el foco: se sigue escribiendo en el mismo sitio.
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type(" experimental");
  await expect(editor(page).locator("h2")).toHaveText("Método experimental");
});

test("cada muestra de Estilos está escrita con la tipografía del documento", async ({ page }) => {
  await newDoc(page);
  const sample = styles(page)
    .getByRole("button", { name: "Título 1", exact: true })
    .locator(".sample");
  const font = await sample.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).toContain("STIX Two Text");
  const [h1, p] = await Promise.all(
    ["Título 1", "Párrafo"].map((n) =>
      styles(page)
        .getByRole("button", { name: n, exact: true })
        .locator(".sample")
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ),
  );
  expect(h1 / p).toBeCloseTo(1.6, 1); // misma proporción que en la página
});

test("Tachado y Borrar formato actúan sobre la selección", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("dato");
  await page.keyboard.press("Control+a");
  await panel(page).getByRole("button", { name: "Tachado", exact: true }).click();
  await expect(editor(page).locator("s")).toHaveText("dato");
  await expect(panel(page).getByRole("button", { name: "Tachado", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Control+b");
  await expect(editor(page).locator("strong")).toHaveCount(1);
  await panel(page).getByRole("button", { name: "Borrar formato", exact: true }).click();
  await expect(editor(page).locator("s, strong")).toHaveCount(0);
  await expect(editor(page)).toHaveText("dato");
});

test("Seleccionar todo selecciona el documento", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("uno");
  await page.keyboard.press("Enter");
  await page.keyboard.type("dos");
  await panel(page).getByRole("button", { name: "Seleccionar todo", exact: true }).click();
  await page.keyboard.type("x");
  await expect(editor(page)).toHaveText("x");
});

test("Disposición: Tamaño y Márgenes cambian el formato real (mismo dato que el inspector)", async ({
  page,
}) => {
  await newDoc(page);
  await tab(page, "Disposición").click();
  await panel(page).getByRole("button", { name: "Tamaño", exact: true }).click();
  const a4 = page.getByRole("menuitemcheckbox", { name: /^A4/ });
  await expect(a4).toHaveAttribute("aria-checked", "true");
  await page.getByRole("menuitemcheckbox", { name: /^Carta/ }).click();
  await expect(page.getByRole("combobox", { name: "Tamaño de página" })).toHaveValue("letter");

  await panel(page).getByRole("button", { name: "Márgenes", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: /Ancho/ }).click();
  await expect(page.getByRole("combobox", { name: "Márgenes" })).toHaveValue("wide");
  await expect(page.getByText("Cambios sin guardar").first()).toBeVisible();
});

test.describe("presentación de la cinta", () => {
  test("simplificada: una fila sin rótulos; todos los comandos siguen ahí", async ({ page }) => {
    await newDoc(page);
    await setRibbonDisplay(page, "Cinta simplificada");
    const body = panel(page);
    const height = (await body.boundingBox())!.height;
    expect(height).toBeLessThanOrEqual(48);
    await expect(body.locator(".ribbon-group-label")).toHaveCount(0);
    await expect(body.getByRole("button", { name: "Negrita", exact: true })).toBeVisible();
    // La galería pasa a un desplegable con las mismas opciones.
    await body.getByRole("button", { name: "Estilos", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name: "Título 1" }).click();
    await expect(editor(page).locator("h1")).toHaveCount(1);
  });

  test("la presentación elegida se recuerda al volver a abrir la aplicación", async ({ page }) => {
    await newDoc(page);
    await setRibbonDisplay(page, "Cinta simplificada");
    await page.reload();
    await newDocument(page);
    expect((await panel(page).boundingBox())!.height).toBeLessThanOrEqual(48);
  });

  test("Ctrl+F1 contrae la cinta y la devuelve a la presentación anterior", async ({ page }) => {
    await newDoc(page);
    await setRibbonDisplay(page, "Cinta simplificada");
    await page.keyboard.press("Control+F1");
    await expect(panel(page)).toHaveCount(0);
    await page.keyboard.press("Control+F1");
    await expect(panel(page)).toBeVisible();
    expect((await panel(page).boundingBox())!.height).toBeLessThanOrEqual(48);
  });

  test("clásica: cuerpo de 96–112 px con rótulos alineados abajo", async ({ page }) => {
    await newDoc(page);
    const box = (await panel(page).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(96);
    expect(box.height).toBeLessThanOrEqual(112);
    const labels = await panel(page)
      .locator(".ribbon-group-label")
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));
    expect(new Set(labels).size).toBe(1);
  });
});

test("sin violaciones de axe en Inicio, Disposición y simplificada, claro y oscuro", async ({
  page,
}) => {
  await newDoc(page);
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    for (const t of ["Inicio", "Disposición"]) {
      await tab(page, t).click();
      const r = await new AxeBuilder({ page })
        .include(".ribbon")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(r.violations, `${theme} ${t}: ${JSON.stringify(r.violations, null, 2)}`).toEqual([]);
    }
  }
  await setRibbonDisplay(page, "Cinta simplificada");
  const r = await new AxeBuilder({ page })
    .include(".ribbon")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(r.violations, JSON.stringify(r.violations, null, 2)).toEqual([]);
});


test("las muestras de estilos reflejan el perfil y los ajustes del documento activo", async ({
  page,
}) => {
  await newDoc(page);
  const sample = styles(page)
    .getByRole("button", { name: "Título 1", exact: true })
    .locator(".sample");
  const normal = styles(page)
    .getByRole("button", { name: "Párrafo", exact: true })
    .locator(".sample");
  const classicSize = await sample.evaluate((el) => getComputedStyle(el).fontSize);
  await page.locator("#inspector-style-profile").selectOption("technical");
  await expect(sample).toHaveCSS("font-family", '"IBM Plex Sans", Arial, sans-serif');
  await expect(sample).not.toHaveCSS("font-size", classicSize);
  const normalSize = await normal.evaluate((el) => getComputedStyle(el).fontSize);
  await page.getByRole("button", { name: "Personalizar estilos" }).click();
  await page.locator("#style-role").selectOption("h1");
  await page.locator("#style-field-size").selectOption("24");
  await page.locator("#style-field-align").selectOption("center");
  await expect(sample).toHaveCSS("font-size", "23px");
  await expect(sample).toHaveCSS("text-align", "center");
  await expect(normal).toHaveCSS("font-size", normalSize);
  await page.getByRole("button", { name: "Restablecer estilo" }).click();
  await page.locator("#inspector-style-profile").selectOption("classic");
  await expect(sample).toHaveCSS("font-size", classicSize);
});

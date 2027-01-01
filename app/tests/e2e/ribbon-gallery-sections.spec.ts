import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";
import { LIBRARIES } from "../../src/lib/shell/diagramSymbols";

/**
 * Encabezados por disciplina en el panel «Más» de una galería de
 * símbolos (ADR-0111): una galería que junta varias bibliotecas (Térmica y
 * fluidos junta seis) muestra cada una bajo su nombre, en su orden, para
 * hojearla sin buscar.
 */

test.use({ viewport: { width: 1366, height: 900 } });

async function openPanel(page: Page, group: string) {
  await page.goto("/");
  await newDocument(page);
  await page.locator(".ProseMirror").first().click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await page.locator("rect.diagram-shape").first().click();
  await page.getByRole("tab", { name: /Diagrama$/ }).click();
  await page.getByRole("button", { name: `Más: ${group}` }).click();
  return page.locator(".gallery-panel");
}

const sectionNames = (panel: ReturnType<Page["locator"]>) =>
  panel
    .locator(".gallery-section")
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));

test("Térmica y fluidos: una sección por disciplina, en orden, con todas sus fichas", async ({
  page,
}) => {
  const panel = await openPanel(page, "Térmica y fluidos");
  expect(await sectionNames(panel)).toEqual([
    "Termodinámica",
    "Fluidos",
    "Transferencia de calor",
    "Procesos químicos",
    "Química orgánica",
  ]);
  const thermo = LIBRARIES.find((l) => l.id === "thermo")!;
  const byPrefix = (p: string[]) => thermo.items.filter((i) => p.includes(i.split(".")[0])).length;
  const counts = [
    byPrefix(["thermo", "graphs"]),
    byPrefix(["fluids"]),
    byPrefix(["heat"]),
    byPrefix(["process"]),
    byPrefix(["organic"]),
  ];
  for (const [i, n] of counts.entries()) {
    await expect(panel.locator(".gallery-section").nth(i).locator(".gallery-item")).toHaveCount(n);
  }
  // Cada sección es un grupo con nombre; la ficha se encuentra por él.
  await expect(
    panel
      .getByRole("group", { name: "Química orgánica" })
      .getByRole("button", { name: "Benceno (Kekulé)", exact: true }),
  ).toBeVisible();
  // El panel cabe en la ventana.
  const box = await panel.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(900);
});

test("Estática: la estática, y luego materiales, vectores y armaduras", async ({ page }) => {
  const panel = await openPanel(page, "Estática");
  expect(await sectionNames(panel)).toEqual([
    "Estática",
    "Resistencia de materiales",
    "Vectores en el espacio",
    "Armaduras y marcos",
  ]);
});

test("el panel con secciones se usa con el teclado y con un clic", async ({ page }) => {
  const panel = await openPanel(page, "Térmica y fluidos");
  // El foco entra en la primera ficha; Escape cierra y vuelve a «Más».
  await expect(panel.locator(".gallery-item").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Más: Térmica y fluidos" })).toBeFocused();
  // Un clic en una ficha la agrega y cierra el panel.
  await page.getByRole("button", { name: "Más: Térmica y fluidos" }).click();
  await page
    .locator(".gallery-panel")
    .getByRole("button", { name: "Ciclohexano", exact: true })
    .click();
  await expect(page.locator(".gallery-panel")).toHaveCount(0);
  await expect(
    page.locator('.diagram-symbol-hit[data-figure="organic.cyclohexane"]'),
  ).toBeVisible();
});

test("el panel con secciones no tiene violaciones de accesibilidad", async ({ page }) => {
  await openPanel(page, "Térmica y fluidos");
  const results = await new AxeBuilder({ page }).include(".gallery-panel").analyze();
  expect(results.violations).toEqual([]);
});

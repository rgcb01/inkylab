import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, DIAGRAM_TAB } from "./ribbonTestUtils";

/**
 * Galerías de símbolos compactas (ADR-0016): con poco ancho, una galería
 * de fichas que se arrastran muestra las primeras y un botón "Más" que
 * abre un panel con todas, sin perder el dibujo ni el arrastre (un menú
 * de texto perdería ambos).
 */

test.use({ viewport: { width: 1024, height: 800 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const more = (page: Page) => page.getByRole("button", { name: "Más: Eléctrica", exact: true });
const panel = (page: Page) => page.locator(".gallery-panel");

async function diagramTab(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await page.getByRole("tab", { name: DIAGRAM_TAB }).click();
}

test("a 1024 px, Eléctrica muestra cuatro fichas y un botón Más", async ({ page }) => {
  await diagramTab(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Eléctrica" })
    .first();
  await expect(gallery.locator(".gallery-item")).toHaveCount(4);
  await expect(more(page)).toHaveAttribute("aria-expanded", "false");
  // A este ancho todas las galerías se compactan y todas siguen a la
  // vista, cada una con su botón "Más" (nada queda recortado).
  for (const name of [
    "Formas",
    "Estática",
    "Dinámica",
    "Eléctrica",
    "Control",
    "Térmica y fluidos",
  ]) {
    await expect(page.getByRole("button", { name: `Más: ${name}`, exact: true })).toBeInViewport({
      ratio: 1,
    });
  }
});

test("el panel muestra todas las fichas; un clic agrega el símbolo y lo cierra", async ({
  page,
}) => {
  await diagramTab(page);
  await more(page).click();
  await expect(more(page)).toHaveAttribute("aria-expanded", "true");
  // Eléctrica: 15 de ADR-0016, 21 de ADR-0097 y 6 de fasores (ADR-0104).
  await expect(panel(page).locator(".gallery-item")).toHaveCount(42);
  await expect(panel(page).locator(".symbol-preview svg")).toHaveCount(42);
  // El foco entra al panel.
  await expect(panel(page).locator(".gallery-item").first()).toBeFocused();

  await panel(page).getByRole("button", { name: "Diodo", exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(blocks(page).locator('[data-figure="electrical.diode"]')).toHaveCount(1);
});

test("arrastrar desde el panel cierra el panel y suelta el símbolo en el lienzo", async ({
  page,
}) => {
  await diagramTab(page);
  await more(page).click();
  const item = (await panel(page)
    .getByRole("button", { name: "Amplificador operacional", exact: true })
    .boundingBox())!;
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + svg.width / 2, svg.y + svg.height * 0.7, { steps: 10 });
  await expect(panel(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(blocks(page).locator('[data-figure="electrical.opamp"]')).toHaveCount(1);
});

test("Escape cierra el panel y devuelve el foco al botón Más", async ({ page }) => {
  await diagramTab(page);
  await more(page).click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(more(page)).toBeFocused();
});

test("un clic fuera cierra el panel sin agregar nada", async ({ page }) => {
  await diagramTab(page);
  const before = await blocks(page).locator("[data-shape-id]").count();
  await more(page).click();
  await expect(panel(page)).toBeVisible();
  await page.mouse.click(10, 780);
  await expect(panel(page)).toHaveCount(0);
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(before);
});

test("el panel abierto no tiene violaciones de accesibilidad", async ({ page }) => {
  await diagramTab(page);
  await more(page).click();
  const results = await new AxeBuilder({ page })
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .include(".gallery-panel")
    .analyze();
  expect(results.violations).toEqual([]);
});

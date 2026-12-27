import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, DIAGRAM_TAB } from "./ribbonTestUtils";

/**
 * Mis figuras y Buscar figura (ADR-0034): guardar lo seleccionado de un
 * diagrama para usarlo en cualquier documento (se agrega con clic o
 * arrastrándolo de la galería de la cinta), administrarlo, y buscar
 * entre todas las formas y símbolos por su nombre en los dos idiomas.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const panel = (page: Page) => page.locator(".gallery-panel");

/** Abre el desplegable Mis figuras (grupo Lienzo de la pestaña Diagrama). */
async function openLibrary(page: Page) {
  const tab = page.getByRole("tab", { name: DIAGRAM_TAB });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  const trigger = page.getByRole("button", { name: "Mis figuras", exact: true });
  if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
  await expect(panel(page)).toBeVisible();
}

/** Una acción o ficha del panel Mis figuras. */
async function library(page: Page, name: string) {
  await openLibrary(page);
  return panel(page).getByRole("button", { name, exact: true });
}
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });

test.use({ viewport: { width: 1920, height: 1000 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

/** Guarda el circuito RC de la plantilla como "RC propio". */
async function saveRc(page: Page) {
  await clickRibbonCommand(page, "Circuito RC en serie", "Plantilla");
  await (await library(page, "Guardar en Mis figuras")).click();
  const save = dialog(page, "Guardar en Mis figuras");
  await expect(save).toBeVisible();
  // Propone un nombre (el primer texto del dibujo o "Figura").
  await expect(save.getByLabel("Nombre")).not.toHaveValue("");
  await save.getByLabel("Nombre").fill("RC propio");
  await save.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(save).toBeHidden();
  await expect(page.getByText("«RC propio» quedó en Mis figuras.")).toBeVisible();
}

test("guardar una selección y agregarla con clic, en un paso de deshacer", async ({ page }) => {
  await emptyDiagram(page);
  await saveRc(page);
  const tile = await library(page, "RC propio");
  await expect(tile).toBeVisible();
  // La ficha muestra la miniatura del dibujo.
  await expect(tile.locator("img")).toHaveAttribute("src", /^data:image\/svg\+xml/);

  // El historial junta en un paso los cambios a menos de 500 ms (aquí, la
  // plantilla y la figura): una persona nunca es tan rápida.
  await page.waitForTimeout(600);
  await tile.click();
  await expect(symbol(page, "electrical.resistor")).toHaveCount(2);
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(6);
  // La copia queda seleccionada entera y no se encima con la original.
  const boxes = await symbol(page, "electrical.resistor").evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().y),
  );
  expect(Math.abs(boxes[0] - boxes[1])).toBeGreaterThan(20);
  await page.keyboard.press("Control+z");
  await expect(symbol(page, "electrical.resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(3);
});

test("se arrastra de la galería al lienzo y queda donde se suelta", async ({ page }) => {
  await emptyDiagram(page);
  await saveRc(page);
  // Lienzo vacío otra vez: la figura guardada sigue en Mis figuras.
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await expect(symbol(page, "electrical.resistor")).toHaveCount(0);
  const tile = await library(page, "RC propio");
  const from = (await tile.boundingBox())!;
  const canvas = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const to = { x: canvas.x + canvas.width * 0.7, y: canvas.y + canvas.height * 0.55 };
  await page.mouse.move(to.x, to.y, { steps: 10 });
  // El panel se cierra al empezar a arrastrar, para ver el lienzo.
  await expect(panel(page)).toBeHidden();
  await expect(page.locator(".diagram-palette-ghost img")).toHaveCount(1);
  await page.mouse.up();
  await expect(symbol(page, "electrical.resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(3);
  // El centro de lo agregado cae cerca de donde se soltó.
  const placed = await blocks(page)
    .locator(".diagram-symbol-hit")
    .evaluateAll((els) => {
      const rs = els.map((el) => el.getBoundingClientRect());
      const x0 = Math.min(...rs.map((r) => r.left));
      const x1 = Math.max(...rs.map((r) => r.right));
      const y0 = Math.min(...rs.map((r) => r.top));
      const y1 = Math.max(...rs.map((r) => r.bottom));
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    });
  expect(Math.abs(placed.x - to.x)).toBeLessThan(40);
  expect(Math.abs(placed.y - to.y)).toBeLessThan(40);
});

test("Mis figuras sigue al volver a abrir y se renombra y elimina", async ({ page }) => {
  await emptyDiagram(page);
  await saveRc(page);
  await emptyDiagram(page);
  await expect(await library(page, "RC propio")).toBeVisible();
  await page.keyboard.press("Escape");

  await (await library(page, "Administrar")).click();
  const manage = dialog(page, "Mis figuras");
  await expect(manage.getByText("1 figura")).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  const name = manage.getByLabel("Nombre de «RC propio»");
  await name.fill("Circuito RC propio");
  await name.press("Enter");
  await expect(manage.getByLabel("Nombre de «Circuito RC propio»")).toBeVisible();
  await manage.getByRole("button", { name: "Eliminar «Circuito RC propio»" }).click();
  await expect(manage.getByText(/Todavía no hay figuras/)).toBeVisible();
  await manage.getByRole("button", { name: "Cerrar", exact: true }).last().click();
  await expect(manage).toBeHidden();
  // Sin figuras, el panel lo dice y conserva sus acciones.
  await openLibrary(page);
  await expect(panel(page).locator(".gallery-item")).toHaveCount(0);
  await expect(panel(page).getByText(/Todavía no hay figuras/)).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Guardar en Mis figuras" })).toBeVisible();
});

test("Buscar figura encuentra por nombre en español o inglés y agrega la elegida", async ({
  page,
}) => {
  await emptyDiagram(page);
  await saveRc(page);
  await (await library(page, "Buscar figura")).click();
  const find = dialog(page, "Buscar figura");
  const input = find.getByLabel("Buscar", { exact: true });
  // En inglés y sin acentos.
  await input.fill("resistor");
  await expect(find.getByRole("button", { name: "Resistencia" })).toBeVisible();
  await input.fill("Termo");
  await expect(find.getByRole("status")).toHaveText(/\d+ resultados/);
  await expect(find.getByRole("button", { name: "Turbina" })).toBeVisible();
  // Mis figuras también.
  await input.fill("rc prop");
  await expect(find.getByRole("button", { name: "RC propio" })).toBeVisible();
  await input.fill("xyzzy");
  await expect(find.getByRole("status")).toHaveText("No hay figuras con ese nombre.");
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  // Las flechas recorren y Enter (en el campo) agrega la primera.
  await input.fill("resistencia");
  await input.press("ArrowDown");
  await expect(find.getByRole("button", { name: "Resistencia" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(input).toBeFocused();
  await input.press("Enter");
  await expect(find).toBeHidden();
  await expect(symbol(page, "electrical.resistor")).toHaveCount(2);
});

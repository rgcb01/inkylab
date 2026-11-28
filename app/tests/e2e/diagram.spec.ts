import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Diagrama vectorial (M12) — docs/adr/0011-vector-diagrams.md: formas
 * simples seleccionables (primera porción), snapping a grilla (segunda) y
 * a otras formas (tercera). Sin núcleo de Rust en ninguna — ni la
 * geometría ni el snapping son álgebra de negocio real (ver ADR-0011
 * §Decisión/§Enmienda): estas pruebas corren 100 % contra el DOM/SVG del
 * lado cliente, sin simular ningún `invoke` de Tauri (a diferencia de
 * calculation.spec.ts / plot.spec.ts).
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");

function insertDiagram(page: Page) {
  return clickRibbonCommand(page, "Diagrama", "Contenido científico");
}

/** Centro, en coordenadas de página, del primer rectángulo del diagrama. */
async function rectCenter(page: Page) {
  const box = (await blocks(page).locator("rect.diagram-shape").first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.use({ viewport: { width: 1600, height: 900 } });

test("insertar un diagrama crea un rectángulo visible, sin nada seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await expect(blocks(page)).toHaveCount(1);
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-no-selection")).toBeVisible();
  await expect(blocks(page).locator(".diagram-field-input")).toHaveCount(0);
  await expect(blocks(page).getByRole("button", { name: "Eliminar forma" })).toBeDisabled();
});

test("hacer clic en una forma la selecciona y muestra sus valores exactos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  const rect = blocks(page).locator("rect.diagram-shape").first();
  await rect.click();

  await expect(rect).toHaveClass(/diagram-shape-selected/);
  await expect(blocks(page).getByLabel("X", { exact: true })).toHaveValue("40");
  await expect(blocks(page).getByLabel("Y", { exact: true })).toHaveValue("40");
  await expect(blocks(page).getByLabel("Ancho")).toHaveValue("160");
  await expect(blocks(page).getByLabel("Alto")).toHaveValue("100");
  await expect(blocks(page).getByRole("button", { name: "Eliminar forma" })).toBeEnabled();
});

test("hacer clic en el lienzo vacío deselecciona la forma", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-field-input")).toHaveCount(4);

  // Un punto del lienzo lejos de cualquier forma.
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svgBox.x + svgBox.width - 10, svgBox.y + svgBox.height - 10);
  await expect(blocks(page).locator(".diagram-no-selection")).toBeVisible();
});

test("arrastrar una forma la mueve y queda como UN solo paso de deshacer", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  const rect = blocks(page).locator("rect.diagram-shape").first();
  await rect.click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await expect(xField).toHaveValue("40");

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: el arrastre
  // debe quedar como su PROPIO paso de deshacer, separado de la inserción
  // del diagrama, igual que para cualquier usuario real (nadie arrastra una
  // forma en el mismo instante en que la acaba de insertar).
  await page.waitForTimeout(600);

  const center = await rectCenter(page);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 60, center.y + 40, { steps: 5 });
  await page.mouse.up();

  await expect(xField).toHaveValue("100");
  await expect(yField).toHaveValue("80");

  await page.keyboard.press("Control+z");
  await expect(xField).toHaveValue("40");
  await expect(yField).toHaveValue("40");
});

test("el lienzo muestra una grilla de puntos visible", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await expect(blocks(page).locator(".diagram-canvas pattern .diagram-grid-dot")).toHaveCount(1);
});

test("arrastrar ajusta la posición al punto de grilla más cercano, no a donde soltó el mouse", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  const rect = blocks(page).locator("rect.diagram-shape").first();
  await rect.click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await page.waitForTimeout(600);

  // (53, 27) no es un múltiplo de la grilla (20): sin snapping terminaría
  // en (93, 67); con snapping, en el punto de grilla más cercano (100, 60).
  const center = await rectCenter(page);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 53, center.y + 27, { steps: 5 });
  await page.mouse.up();

  await expect(xField).toHaveValue("100");
  await expect(yField).toHaveValue("60");
});

test("arrastrar cerca de la esquina de otra forma engancha a esa esquina, no a la grilla", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  // Segunda forma con una esquina a propósito fuera de grilla (77, 143).
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("77");
  await blocks(page).getByLabel("Y", { exact: true }).fill("143");
  await blocks(page).getByLabel("Ancho").fill("50");
  await blocks(page).getByLabel("Alto").fill("50");

  // Volver a seleccionar el rectángulo por defecto (40, 40) y arrastrarlo
  // justo hasta esa esquina de la segunda forma.
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await expect(xField).toHaveValue("40");
  await page.waitForTimeout(600);

  const center = await rectCenter(page);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  // (37, 103): desde (40, 40) aterriza justo en (77, 143) — ni múltiplo de
  // grilla ni cerca de uno (la grilla más próxima sería 80, 140).
  await page.mouse.move(center.x + 37, center.y + 103, { steps: 5 });
  await page.mouse.up();

  await expect(xField).toHaveValue("77");
  await expect(yField).toHaveValue("143");
});

test("editar un campo numérico mueve la forma con precisión exacta", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  const rect = blocks(page).locator("rect.diagram-shape").first();
  await rect.click();
  await blocks(page).getByLabel("Ancho").fill("250");
  await blocks(page).getByLabel("Alto").fill("30");

  await expect(rect).toHaveAttribute("width", "250");
  await expect(rect).toHaveAttribute("height", "30");
});

test("Agregar línea crea una línea seleccionada con sus propios campos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await expect(blocks(page).locator("line.diagram-shape")).toHaveCount(1);
  await expect(blocks(page).locator("line.diagram-shape")).toHaveClass(/diagram-shape-selected/);
  await expect(blocks(page).getByLabel("X1")).toBeVisible();
  await expect(blocks(page).getByLabel("Y1")).toBeVisible();
  await expect(blocks(page).getByLabel("X2")).toBeVisible();
  await expect(blocks(page).getByLabel("Y2")).toBeVisible();
});

test("Agregar rectángulo agrega una segunda forma sin tocar la primera", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
  // La forma nueva es la seleccionada, la primera queda intacta en su lugar.
  await expect(blocks(page).locator("rect.diagram-shape").first()).not.toHaveClass(
    /diagram-shape-selected/,
  );
  await expect(blocks(page).locator("rect.diagram-shape").nth(1)).toHaveClass(
    /diagram-shape-selected/,
  );
});

test("Eliminar forma la borra del diagrama y vuelve a ocultar los campos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).getByRole("button", { name: "Eliminar forma" }).click();

  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(0);
  await expect(blocks(page).locator(".diagram-no-selection")).toBeVisible();
});

test("sin violaciones de axe, sin selección y con una forma seleccionada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  let results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await blocks(page).locator("rect.diagram-shape").first().click();
  results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando de diagrama está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(
    await ribbonCommandLocator(page, "Diagrama", "Contenido científico"),
  ).toBeDisabled();
});

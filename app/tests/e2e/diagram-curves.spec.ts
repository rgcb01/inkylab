import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Curvas y gráficas de libro (ADR-0016 §Curvas y gráficas): una línea se
 * dobla en curva arrastrando su punto del medio; Formas trae curva, ejes
 * con nombre y puntos numerados, y Termodinámica la curva de proceso y la
 * campana de saturación.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const curve = (page: Page) => blocks(page).locator("path.diagram-line");
const bendHandle = (page: Page) => blocks(page).locator(".diagram-bend-handle");
const labels = (page: Page) => blocks(page).locator(".diagram-label");

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await field(page, key).press("Enter");
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

async function toScreen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
}

test("Formas ofrece curva, ejes y punto; Termodinámica, curva de proceso y campana", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 900 });
  await emptyDiagram(page);
  const ribbon = page.getByRole("region", { name: "Cinta de opciones" });
  const shapes = ribbon.getByRole("group", { name: "Formas" }).first();
  for (const name of ["Curva", "Ejes", "Punto"]) {
    await expect(shapes.getByRole("button", { name, exact: true })).toBeVisible();
  }
  const thermo = ribbon.getByRole("group", { name: "Térmica y fluidos" }).first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037): con
  // las figuras de calor (ADR-0107) ya no cabe ni a 2560 px.
  const more = thermo.getByRole("button", { name: "Más: Térmica y fluidos" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : thermo;
  if (await more.isVisible()) await more.click();
  for (const name of ["Curva de proceso", "Campana de saturación"]) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("la curva de proceso se dobla arrastrando su punto del medio", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Curva de proceso", "Térmica y fluidos");
  // De (100, 200) a (300, 200): la normal apunta hacia arriba.
  await place(page, { x1: 100, y1: 200, x2: 300, y2: 200, bend: 20 });
  await expect(curve(page)).toHaveAttribute("d", "M 100 200 Q 200 160 300 200");
  await expect(curve(page)).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  // La manija está en el punto del medio de la curva, 20 arriba de la recta.
  await expect(bendHandle(page)).toHaveAttribute("cx", "200");
  await expect(bendHandle(page)).toHaveAttribute("cy", "180");

  const h = (await bendHandle(page).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 230, 250)), { steps: 8 });
  await page.mouse.up();
  // 50 abajo de la recta: curvatura −50 (del otro costado).
  await expect(field(page, "bend")).toHaveValue("-50");
  await expect(curve(page)).toHaveAttribute("d", "M 100 200 Q 200 300 300 200");
});

test("una línea con curvatura se vuelve curva; la etiqueta va afuera de la panza", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Línea", "Formas");
  await place(page, { x1: 100, y1: 100, x2: 300, y2: 100 });
  await expect(blocks(page).locator("line.diagram-line")).toHaveCount(1);
  await field(page, "text").fill("1-2");
  await place(page, { bend: 40 });
  await expect(blocks(page).locator("line.diagram-line")).toHaveCount(0);
  await expect(curve(page)).toHaveCount(1);
  // La panza sube hasta y = 60; la etiqueta queda arriba de ese punto.
  const label = (await labels(page).filter({ hasText: "1-2" }).boundingBox())!;
  const [, top] = await toScreen(page, 200, 60);
  expect(label.y + label.height).toBeLessThanOrEqual(top + 1);
});

test("los ejes nombran el eje vertical y el horizontal con «P, v»", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ejes", "Formas");
  await place(page, { x: 60, y: 60 });
  await field(page, "text").fill("P, v");
  await expect(labels(page)).toHaveCount(2);
  const p = (await labels(page).filter({ hasText: /^P$/ }).boundingBox())!;
  const v = (await labels(page).filter({ hasText: /^v$/ }).boundingBox())!;
  const [left, top] = await toScreen(page, 60, 60);
  const [right, bottom] = await toScreen(page, 300, 240);
  // P a la izquierda de la punta del eje vertical; v a la derecha de la del horizontal.
  expect(p.x + p.width).toBeLessThanOrEqual(left + 1);
  expect(Math.abs(p.y + p.height / 2 - top)).toBeLessThan(15);
  expect(v.x).toBeGreaterThanOrEqual(right - 1);
  expect(Math.abs(v.y + v.height / 2 - bottom)).toBeLessThan(15);
});

test("un punto se numera y se pega a los ejes por su centro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Punto", "Formas");
  await expect(labels(page).filter({ hasText: /^1$/ })).toHaveCount(1);
  await clickRibbonCommand(page, "Punto", "Formas");
  await field(page, "text").fill("2");
  await expect(labels(page).filter({ hasText: /^2$/ })).toHaveCount(1);
});

test("Sombrear debajo llena el área entre la curva y el eje de los Ejes", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ejes", "Formas");
  // El eje horizontal queda en y = 60 + 180 = 240.
  await place(page, { x: 60, y: 60 });
  await clickRibbonCommand(page, "Curva de proceso", "Térmica y fluidos");
  await place(page, { x1: 100, y1: 100, x2: 300, y2: 160, bend: 0 });
  const shade = blocks(page).locator("path.diagram-shade");
  await expect(shade).toHaveCount(0);
  await inspector(page).getByRole("checkbox", { name: "Sombrear debajo" }).check();
  await expect(shade).toHaveAttribute("d", "M 100 100 L 300 160 L 300 240 L 100 240 Z");
  await expect(field(page, "shadeTo")).toHaveValue("240");
  // Hasta otra altura.
  await place(page, { shadeTo: 200 });
  await expect(shade).toHaveAttribute("d", "M 100 100 L 300 160 L 300 200 L 100 200 Z");
  // Se apaga.
  await inspector(page).getByRole("checkbox", { name: "Sombrear debajo" }).uncheck();
  await expect(shade).toHaveCount(0);
  await expect(field(page, "shadeTo")).toHaveCount(0);
});

test("Área bajo la curva llega sombreada y su sombra se mueve con ella", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Área bajo la curva", "Térmica y fluidos");
  const shade = blocks(page).locator("path.diagram-shade");
  await expect(shade).toHaveCount(1);
  // Sin Ejes debajo: 40 más abajo que su punto más bajo.
  const y1 = Number(await field(page, "y1").inputValue());
  const y2 = Number(await field(page, "y2").inputValue());
  await expect(field(page, "shadeTo")).toHaveValue(String(Math.max(y1, y2) + 40));
  // Mover la curva entera mueve también su sombra.
  await place(page, { y1: y1 + 20, y2: y2 + 20 });
  await expect(field(page, "shadeTo")).toHaveValue(String(Math.max(y1, y2) + 40));
  await editor(page).press("ArrowDown");
  await expect(field(page, "y1")).not.toHaveValue(String(y1 + 20));
  const moved = Number(await field(page, "y1").inputValue()) - (y1 + 20);
  await expect(field(page, "shadeTo")).toHaveValue(String(Math.max(y1, y2) + 40 + moved));
});

/** Cuatro líneas que cierran un cuadrilátero (la de arriba, curva). */
async function quad(page: Page) {
  // Cuatro líneas por el Inspector: más lento que el resto.
  test.slow();
  const corners = [
    [100, 80],
    [300, 120],
    [320, 260],
    [120, 220],
  ];
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = corners[i];
    const [x2, y2] = corners[(i + 1) % 4];
    await clickRibbonCommand(page, "Línea", "Formas");
    await place(page, { x1, y1, x2, y2 });
  }
  await place(page, { bend: 0 });
}

test("Sombrear ciclo llena lo que encierran las líneas y curvas seleccionadas", async ({
  page,
}) => {
  await emptyDiagram(page);
  await quad(page);
  // La primera línea, de (100, 80) a (300, 120), curva.
  await blocks(page).locator("line.diagram-line").first().click({ force: true });
  await place(page, { bend: 20 });
  await page.keyboard.press("Escape");
  await editor(page).press("ControlOrMeta+a");
  await clickRibbonCommand(page, "Sombrear ciclo", "Grupos");
  const area = blocks(page).locator("path.diagram-shade");
  await expect(area).toHaveCount(1);
  const d = (await area.getAttribute("d"))!;
  expect(d.startsWith("M 100 80 Q ")).toBe(true);
  expect(d).toContain("L 320 260 L 120 220 L 100 80 Z");
  // Abrir el ciclo (mover un extremo) quita la sombra; cerrarlo la vuelve.
  await blocks(page).locator("line.diagram-line").last().click({ force: true });
  const x2 = Number(await field(page, "x2").inputValue());
  await place(page, { x2: x2 - 40 });
  await expect(area).toHaveCount(0);
  await place(page, { x2 });
  await expect(area).toHaveCount(1);
});

test("el área del ciclo se quita desde el Inspector", async ({ page }) => {
  await emptyDiagram(page);
  await quad(page);
  await page.keyboard.press("Escape");
  await editor(page).press("ControlOrMeta+a");
  await clickRibbonCommand(page, "Sombrear ciclo", "Grupos");
  const area = blocks(page).locator("path.diagram-shade");
  await expect(area).toHaveCount(1);
  await page.keyboard.press("Escape");
  await blocks(page).locator("line.diagram-line").first().click({ force: true });
  const check = inspector(page).getByRole("checkbox", { name: "Área del ciclo sombreada" });
  await expect(check).toBeChecked();
  // Al destildarla, la casilla se va con el área.
  await check.click();
  await expect(area).toHaveCount(0);
  // Con una sola línea no hay ciclo que sombrear: ningún comando del menú
  // Grupos aplica y el menú entero queda apagado.
  await expect(
    page
      .getByRole("region", { name: "Cinta de opciones" })
      .getByRole("button", { name: "Grupos", exact: true }),
  ).toBeDisabled();
});

test("una gráfica de libro no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ejes", "Formas");
  await clickRibbonCommand(page, "Campana de saturación", "Térmica y fluidos");
  await clickRibbonCommand(page, "Curva de proceso", "Térmica y fluidos");
  await inspector(page).getByRole("checkbox", { name: "Sombrear debajo" }).check();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});

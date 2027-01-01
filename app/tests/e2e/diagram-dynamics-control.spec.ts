import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), bibliotecas Dinámica y Control:
 * figuras de libro de dinámica y diagramas de bloques, solo dibujo.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

const DYNAMICS = [
  "Masa",
  "Resorte",
  "Amortiguador",
  "Polea",
  "Cuerda",
  "Plano inclinado",
  "Techo (soporte)",
  "Péndulo",
  "Velocidad",
  "Aceleración",
  "Velocidad angular",
  "Ejes coordenados",
];
const CONTROL = [
  "Bloque G(s)",
  "Integrador 1/s",
  "Ganancia",
  "Sumador",
  "Sumador (+ +)",
  "Función de transferencia",
  "Controlador",
  "Planta",
  "Sensor",
  "Controlador PID",
  "Derivador s",
  "Retardo",
  "Saturación",
  "Zona muerta",
  "Muestreador",
  "Retenedor de orden cero ZOH",
  "Punto de bifurcación",
  "Señal",
];

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(0);
}

/** ¿La etiqueta está dentro de la caja del símbolo? */
async function labelInside(page: Page, id: string) {
  const box = (await symbol(page, id).boundingBox())!;
  const text = (await blocks(page).locator(".diagram-label").first().boundingBox())!;
  // Caja de texto (120 de ancho) centrada en el símbolo; su texto visible
  // queda dentro. Se compara el centro.
  const cx = text.x + text.width / 2;
  const cy = text.y + text.height / 2;
  return cx > box.x && cx < box.x + box.width && cy > box.y && cy < box.y + box.height;
}

for (const [group, names] of [
  ["Dinámica", DYNAMICS],
  ["Control", CONTROL],
] as const) {
  test(`la galería ${group} de la cinta ofrece sus símbolos`, async ({ page }) => {
    // Desplegada entera hace falta el ancho de un monitor grande: con
    // menos, las bibliotecas se compactan (ribbon-compact-gallery.spec.ts).
    // Con los equipos de Termodinámica (ADR-0090) ya no cabe en 2560.
    await page.setViewportSize({ width: 3200, height: 900 });
    await emptyDiagram(page);
    const gallery = page
      .getByRole("region", { name: "Cinta de opciones" })
      .getByRole("group", { name: group })
      .first();
    // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
    const more = gallery.getByRole("button", { name: `Más: ${group}` });
    const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
    if (await more.isVisible()) await more.click();
    for (const name of names) {
      await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
    }
    // Dinámica lleva al final las 7 de máquinas y mecanismos (ADR-0102).
    // Control, las 9 de señales y respuesta (ADR-0106).
    // Dinámica, las 9 de dibujo técnico (ADR-0108).
    const extra = group === "Dinámica" ? 7 + 9 : 9;
    await expect(where.locator(".symbol-preview svg")).toHaveCount(names.length + extra);
  });
}

test("la masa lleva su m adentro, como en el libro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Masa", "Dinámica");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("m");
  expect(await labelInside(page, "dynamics.mass")).toBe(true);
});

test("un resorte entre dos puntos: sus extremos son puntos de conexión con etiqueta k", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Resorte", "Dinámica");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("k");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(2);
});

test("el plano inclinado marca su ángulo θ", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Plano inclinado", "Dinámica");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("θ");
});

test("velocidad y aceleración son flechas con su etiqueta", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Velocidad", "Dinámica");
  await expect(blocks(page).locator("line.diagram-line")).toHaveAttribute(
    "marker-end",
    /url\(#diagram-arrow-/,
  );
  await expect(field(page, "text")).toHaveValue("v");
  await clickRibbonCommand(page, "Aceleración", "Dinámica");
  await expect(field(page, "text")).toHaveValue("a");
});

test("un bloque de control: G(s) adentro, editable con doble clic", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Bloque G(s)", "Control");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("G(s)");
  expect(await labelInside(page, "control.block")).toBe(true);
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);

  await page.waitForTimeout(600);
  await symbol(page, "control.block").dblclick();
  const ta = blocks(page).locator("textarea.diagram-text-editor");
  await expect(ta).toBeVisible();
  await ta.fill("G_c(s)");
  await ta.press("Enter");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveText("Gc(s)");
  await expect(label.locator("sub")).toHaveText("c");
});

test("el sumador tiene cuatro puntos de conexión en su círculo", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Sumador", "Control");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);
});

test("una señal del bloque al sumador sale y llega a sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Sumador", "Control");
  await field(page, "x").fill("100");
  await field(page, "y").fill("100");
  await clickRibbonCommand(page, "Bloque G(s)", "Control");
  await field(page, "x").fill("200");
  await field(page, "y").fill("98");
  await expect(field(page, "y")).toHaveValue("98");

  // Del puerto 1 del sumador (salida, en (136, 122)) a la entrada del bloque.
  await symbol(page, "control.sum").click();
  const from = (await blocks(page)
    .locator('.diagram-connect-handle[data-connect-port="1"]')
    .boundingBox())!;
  const target = (await symbol(page, "control.block").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + 4, target.y + target.height / 2, { steps: 6 });
  await page.mouse.up();
  const connector = blocks(page).locator(".diagram-connector");
  await expect(connector).toHaveAttribute("x1", "136");
  await expect(connector).toHaveAttribute("y1", "122");
  await expect(connector).toHaveAttribute("x2", "200");
  await expect(connector).toHaveAttribute("y2", "122");
});

test("diagramas de dinámica y control sin violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Masa", "Dinámica");
  await clickRibbonCommand(page, "Bloque G(s)", "Control");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

// --- Más de control (ADR-0098) ---------------------------------------

test("la función de transferencia se escribe como fracción dentro del bloque", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Función de transferencia", "Control");
  await expect(field(page, "text")).toHaveValue("$\\dfrac{K}{s(s+a)}$");
  const label = blocks(page).locator(".diagram-label");
  await expect(label.locator("math mfrac")).toHaveCount(1);
  // \dfrac: la fracción a tamaño completo, no chica como en el texto.
  await expect(label.locator('math [displaystyle="true"]')).toHaveCount(1);
  expect(await labelInside(page, "control.transferFunction")).toBe(true);
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);

  // El PID en un diagrama aparte (labelInside mide la primera etiqueta).
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Controlador PID", "Control");
  await expect(blocks(page).locator(".diagram-label").locator("math mfrac")).toHaveCount(1);
  expect(await labelInside(page, "control.pid")).toBe(true);
});

test("controlador, planta y sensor llevan Gc(s), Gp(s) y H(s) adentro", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Controlador", "Planta", "Sensor", "Retardo"])
    await clickRibbonCommand(page, name, "Control");
  const labels = blocks(page).locator(".diagram-label");
  await expect(labels.nth(0)).toHaveText("Gc(s)");
  await expect(labels.nth(1)).toHaveText("Gp(s)");
  await expect(labels.nth(2)).toHaveText("H(s)");
  await expect(labels.nth(0).locator("sub")).toHaveText("c");
  // El retardo es fórmula: e con exponente −sT (signo menos de verdad).
  await expect(labels.nth(3).locator("math msup")).toHaveCount(1);
  await expect(labels.nth(3).locator("math mo").first()).toHaveText("−");
});

test("saturación, zona muerta, muestreador y sumador (+ +)", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Saturación", "Control");
  await expect(symbol(page, "control.saturation")).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);
  await clickRibbonCommand(page, "Zona muerta", "Control");
  await clickRibbonCommand(page, "Muestreador", "Control");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("T");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(2);
  // El sumador (+ +) tiene dos trazos verticales más que el de − (un +).
  await clickRibbonCommand(page, "Sumador", "Control");
  await clickRibbonCommand(page, "Sumador (+ +)", "Control");
  const count = (i: number) =>
    blocks(page).locator(".diagram-symbol").nth(i).locator("line").count();
  expect(await count(4)).toBe((await count(3)) + 1);
});

test("un lazo de control con PID y sensor no tiene violaciones de accesibilidad", async ({
  page,
}) => {
  await emptyDiagram(page);
  for (const name of ["Sumador", "Controlador PID", "Planta", "Sensor", "Saturación"])
    await clickRibbonCommand(page, name, "Control");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

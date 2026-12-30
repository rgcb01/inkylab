import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, DIAGRAM_TAB } from "./ribbonTestUtils";

/**
 * Estilos de figura (ADR-0037): de fábrica y propios, desde la galería
 * Estilos (Diagrama › Organizar); copiar y pegar estilo con
 * Ctrl+Mayús+C / Ctrl+Mayús+V; cada aplicación es un paso de deshacer.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const figure = (page: Page, name: string) => blocks(page).locator(`[data-figure="${name}"]`);
const panel = (page: Page) => page.locator(".gallery-panel");

test.use({ viewport: { width: 1600, height: 1000 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function place(page: Page, name: string, x: number, y: number) {
  await clickRibbonCommand(page, name, "Formas");
  await field(page, "x").fill(String(x));
  await field(page, "y").fill(String(y));
  await expect(field(page, "y")).toHaveValue(String(y));
}

async function screen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return { x: svg.x + (x * svg.width) / 560, y: svg.y + (y * svg.height) / 360 };
}

async function clickAt(page: Page, x: number, y: number) {
  const p = await screen(page, x, y);
  await page.mouse.click(p.x, p.y);
}

/** Un estilo o una acción del panel Estilos. */
async function styles(page: Page, name: string) {
  const tab = page.getByRole("tab", { name: DIAGRAM_TAB });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  const trigger = page.getByRole("button", { name: "Estilos", exact: true });
  if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
  await expect(panel(page)).toBeVisible();
  return panel(page).getByRole("button", { name, exact: true });
}

test("un estilo de fábrica se aplica a lo seleccionado en un paso de deshacer", async ({
  page,
}) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  const rect = figure(page, "rect");

  // Sin selección no se aplica nada.
  await clickAt(page, 540, 340);
  await expect(await styles(page, "Cuerpo")).toBeDisabled();
  await page.keyboard.press("Escape");

  await clickAt(page, 100, 80);
  await page.waitForTimeout(600);
  await (await styles(page, "Cuerpo")).click();
  await expect(rect).toHaveClass(/diagram-stroke-thick/);
  await expect(rect).toHaveClass(/diagram-fill-gray/);
  // El Inspector lo refleja.
  await expect(field(page, "stroke")).toHaveValue("thick");
  await expect(field(page, "fill")).toHaveValue("gray");

  await page.keyboard.press("Control+z");
  await expect(rect).not.toHaveClass(/diagram-stroke-thick|diagram-fill-gray/);
  await page.keyboard.press("Control+y");
  await expect(rect).toHaveClass(/diagram-fill-gray/);

  // Normal lo quita todo.
  await (await styles(page, "Normal")).click();
  await expect(rect).not.toHaveClass(/diagram-stroke-|diagram-fill-/);
});

test("copiar y pegar estilo con Ctrl+Mayús+C y Ctrl+Mayús+V; Auxiliar punteado en líneas", async ({
  page,
}) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await (await styles(page, "Resaltado")).click();
  await expect(figure(page, "rect")).toHaveClass(/diagram-fill-yellow/);
  await page.keyboard.press("Control+Shift+c");
  await expect(page.getByText(/Estilo copiado/)).toBeVisible();

  await place(page, "Elipse", 240, 40);
  // Como el usuario: clic en la elipse y pegar.
  await clickAt(page, 300, 80);
  await page.keyboard.press("Control+Shift+v");
  await expect(figure(page, "ellipse")).toHaveClass(/diagram-fill-yellow/);

  // Auxiliar: la línea queda fina y punteada.
  await clickRibbonCommand(page, "Línea", "Formas");
  await (await styles(page, "Auxiliar")).click();
  const line = blocks(page).locator(".diagram-line").first();
  await expect(line).toHaveClass(/diagram-dashed/);
  await expect(line).toHaveClass(/diagram-stroke-thin/);
});

test("guardar un estilo propio, usarlo tras recargar, renombrarlo y eliminarlo", async ({
  page,
}) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await field(page, "stroke").selectOption("thick");
  await field(page, "fill").selectOption("green");

  await (await styles(page, "Guardar estilo…")).click();
  const save = page.getByRole("dialog", { name: "Guardar estilo" });
  await expect(save.getByLabel("Nombre")).toHaveValue("Mi estilo");
  await save.getByLabel("Nombre").fill("Fluido");
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  await save.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("El estilo «Fluido» quedó guardado.")).toBeVisible();

  // Sigue en otro documento, después de recargar.
  await emptyDiagram(page);
  await place(page, "Elipse", 40, 40);
  await (await styles(page, "Fluido")).click();
  await expect(figure(page, "ellipse")).toHaveClass(/diagram-fill-green/);
  await expect(figure(page, "ellipse")).toHaveClass(/diagram-stroke-thick/);

  await (await styles(page, "Administrar estilos")).click();
  const manage = page.getByRole("dialog", { name: "Mis estilos" });
  await expect(manage.getByText("1 estilo")).toBeVisible();
  const name = manage.getByLabel("Nombre de «Fluido»");
  await name.fill("Agua");
  await name.press("Enter");
  await expect(manage.getByLabel("Nombre de «Agua»")).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  await manage.getByRole("button", { name: "Eliminar «Agua»" }).click();
  await expect(manage.getByText(/Todavía no hay estilos tuyos/)).toBeVisible();
  await manage.getByRole("button", { name: "Cerrar", exact: true }).last().click();
  await expect(await styles(page, "Agua")).toHaveCount(0);
});

test("estilos de libro (ADR-0072): Fuerza, Cota, Material y Tinta", async ({ page }) => {
  await emptyDiagram(page);
  // Material en un rectángulo: rayado; el Inspector lo dice.
  await place(page, "Rectángulo", 40, 40);
  await (await styles(page, "Material")).click();
  const rect = figure(page, "rect");
  await expect(rect).toHaveAttribute("style", /fill: url\("?#diagram-hatch-/);
  await expect(field(page, "fill")).toHaveValue("hatch");
  // Tinta lo deja sin relleno.
  await (await styles(page, "Tinta")).click();
  await expect(rect).toHaveClass(/diagram-fill-none/);
  await expect(rect).not.toHaveAttribute("style", /hatch/);
  // El Inspector también ofrece «Rayado (material)».
  await field(page, "fill").selectOption("hatch");
  await expect(rect).toHaveAttribute("style", /hatch/);

  // Fuerza en una línea: gruesa, con punta al final.
  await clickRibbonCommand(page, "Línea", "Formas");
  // Pasos de deshacer aparte (ProseMirror junta lo de menos de 500 ms).
  await page.waitForTimeout(600);
  await (await styles(page, "Fuerza")).click();
  const line = blocks(page).locator(".diagram-line").first();
  await expect(line).toHaveClass(/diagram-stroke-thick/);
  await expect(line).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  await expect(line).not.toHaveAttribute("marker-start", /.+/);
  // Cota: fina, con punta en los dos extremos; un paso de deshacer.
  await page.waitForTimeout(600);
  await (await styles(page, "Cota")).click();
  await expect(line).toHaveClass(/diagram-stroke-thin/);
  await expect(line).toHaveAttribute("marker-start", /url\(#diagram-arrow-/);
  await expect(line).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  await page.keyboard.press("Control+z");
  await expect(line).toHaveClass(/diagram-stroke-thick/);
  await expect(line).not.toHaveAttribute("marker-start", /.+/);

  // El rayado sale en el SVG exportado.
  await page.evaluate(() => {
    const w = window as unknown as { __lastBlob?: Blob };
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__lastBlob = obj;
      return original(obj);
    };
  });
  const pending = page.waitForEvent("download");
  await clickRibbonCommand(page, "Exportar como SVG", "Exportar imagen");
  await pending;
  const svg = await page.evaluate(() =>
    (window as unknown as { __lastBlob: Blob }).__lastBlob.text(),
  );
  expect(svg).toMatch(/<pattern [^>]*id="diagram-hatch-/);
  expect(svg).toMatch(
    /fill="url\(&quot;#diagram-hatch-|fill="url\(#diagram-hatch-|fill="url\(\\?"#diagram-hatch-/,
  );
  expect(svg).not.toContain("diagram-grid");
});

import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Capas del lienzo (ADR-0035): lo nuevo va a la capa marcada; una capa
 * oculta no se dibuja (ni se exporta); una bloqueada se ve pero no se
 * selecciona; las de arriba tapan a las de abajo; todo se deshace.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const layerList = (page: Page) => inspector(page).getByRole("list", { name: "Capas del lienzo" });
const figures = (page: Page) => blocks(page).locator("[data-figure]");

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

/** Clic en un punto vacío del lienzo: deja el diagrama sin selección. */
async function clickEmpty(page: Page) {
  const p = await screen(page, 540, 340);
  await page.mouse.click(p.x, p.y);
}

/** Formas por capa, como las cuenta el Inspector (la de arriba primero). */
async function counts(page: Page) {
  return layerList(page)
    .locator(".layer-row")
    .evaluateAll((rows) =>
      rows.map(
        (r) =>
          `${(r.querySelector(".layer-name") as HTMLInputElement).value}: ${r.querySelector(".layer-count")!.textContent}`,
      ),
    );
}

test("lo nuevo va a la capa marcada; ocultar una capa la saca del dibujo", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await clickEmpty(page);
  // Sin capas nuevas, una sola: «Capa 1».
  await expect(layerList(page).locator(".layer-row")).toHaveCount(1);
  await expect(layerList(page).getByRole("button", { name: "Eliminar «Capa 1»" })).toBeDisabled();

  await clickRibbonCommand(page, "Nueva capa", "Capas");
  await expect(layerList(page).getByRole("radio", { name: "Dibujar en «Capa 2»" })).toBeChecked();
  await place(page, "Elipse", 240, 40);
  await clickEmpty(page);
  expect(await counts(page)).toEqual(["Capa 2: 1 forma", "Capa 1: 1 forma"]);

  // Dibujar en Capa 1 otra vez.
  await layerList(page).getByRole("radio", { name: "Dibujar en «Capa 1»" }).check();
  await place(page, "Rombo (decisión)", 40, 200);
  await clickEmpty(page);
  expect(await counts(page)).toEqual(["Capa 2: 1 forma", "Capa 1: 2 formas"]);
  await expect(figures(page)).toHaveCount(3);

  // Ocultar Capa 1: solo queda la elipse; la capa marcada pasa a la 2.
  await page.waitForTimeout(600);
  const hide = layerList(page).getByRole("button", { name: "Ocultar «Capa 1»" });
  await hide.click();
  await expect(hide).toHaveAttribute("aria-pressed", "true");
  await expect(figures(page)).toHaveCount(1);
  await expect(figures(page)).toHaveAttribute("data-figure", "ellipse");
  await expect(layerList(page).getByRole("radio", { name: "Dibujar en «Capa 2»" })).toBeChecked();

  // La imagen exportada tampoco la lleva.
  const download = page.waitForEvent("download");
  await clickRibbonCommand(page, "Exportar como SVG", "Exportar imagen");
  const svg = await (await download).createReadStream().then(async (stream) => {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf8");
  });
  // Solo la elipse: ni el rectángulo ni el rombo de la capa oculta.
  expect(svg.match(/<ellipse/g) ?? []).toHaveLength(1);
  expect(svg).not.toMatch(/<polygon/);
  expect(svg.match(/<rect[^>]*width="120"/g) ?? []).toHaveLength(0);

  // Mostrar todas, desde la cinta; y deshacer vuelve a ocultarla.
  await clickRibbonCommand(page, "Mostrar todas las capas", "Capas");
  await expect(figures(page)).toHaveCount(3);
  await page.keyboard.press("Control+z");
  await expect(figures(page)).toHaveCount(1);
  await page.keyboard.press("Control+y");
  await expect(figures(page)).toHaveCount(3);

  expect((await new AxeBuilder({ page }).include(".inspector").analyze()).violations).toEqual([]);
});

test("una capa bloqueada se ve pero no se selecciona; no se dibuja en ella", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await clickEmpty(page);
  await clickRibbonCommand(page, "Nueva capa", "Capas");
  await place(page, "Elipse", 240, 40);
  await clickEmpty(page);

  await layerList(page).getByRole("button", { name: "Bloquear «Capa 1»" }).click();
  await expect(figures(page)).toHaveCount(2);
  // Un clic en el rectángulo bloqueado no lo selecciona.
  const rect = await screen(page, 100, 80);
  await page.mouse.click(rect.x, rect.y);
  await expect(inspector(page).getByText("Selección: Rectángulo")).toHaveCount(0);
  // Un recuadro alrededor de todo toma solo la elipse.
  const a = await screen(page, 20, 20);
  const b = await screen(page, 400, 160);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(inspector(page).getByText("Selección: Elipse")).toBeVisible();
  await clickEmpty(page);

  // Bloquear también la 2: no queda dónde dibujar y se avisa.
  await layerList(page).getByRole("button", { name: "Bloquear «Capa 2»" }).click();
  await clickRibbonCommand(page, "Rombo (decisión)", "Formas");
  await expect(page.getByText(/está oculta o bloqueada/)).toBeVisible();
  await expect(figures(page)).toHaveCount(2);
});

test("mover a otra capa, subir y bajar capas cambia lo que tapa", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await clickEmpty(page);
  await clickRibbonCommand(page, "Nueva capa", "Capas");
  await place(page, "Elipse", 80, 60);
  // La elipse (capa 2) se dibuja encima del rectángulo (capa 1).
  await expect(figures(page).last()).toHaveAttribute("data-figure", "ellipse");

  // Con la elipse seleccionada: Mover a «Capa 1» (menú Capas).
  await clickRibbonCommand(page, "Mover a «Capa 1»", "Capas");
  await clickEmpty(page);
  expect(await counts(page)).toEqual(["Capa 2: 0 formas", "Capa 1: 2 formas"]);
  await page.keyboard.press("Control+z");
  expect(await counts(page)).toEqual(["Capa 2: 1 forma", "Capa 1: 1 forma"]);

  // Subir la Capa 1: ahora el rectángulo tapa a la elipse.
  await layerList(page).getByRole("button", { name: "Subir «Capa 1»" }).click();
  expect(await counts(page)).toEqual(["Capa 1: 1 forma", "Capa 2: 1 forma"]);
  await expect(figures(page).last()).toHaveAttribute("data-figure", "rect");
  await layerList(page).getByRole("button", { name: "Bajar «Capa 1»" }).click();
  await expect(figures(page).last()).toHaveAttribute("data-figure", "ellipse");

  // Renombrar y eliminar (con lo que tiene, en un paso de deshacer).
  const name = layerList(page).getByRole("textbox", { name: "Nombre de «Capa 2»" });
  await name.fill("Fuerzas");
  await name.press("Enter");
  await expect(layerList(page).getByRole("textbox", { name: "Nombre de «Fuerzas»" })).toHaveValue(
    "Fuerzas",
  );
  await page.waitForTimeout(600);
  await layerList(page).getByRole("button", { name: "Eliminar «Fuerzas»" }).click();
  await expect(layerList(page).locator(".layer-row")).toHaveCount(1);
  await expect(figures(page)).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(figures(page)).toHaveCount(2);
  await expect(layerList(page).locator(".layer-row")).toHaveCount(2);
});

test("las capas se guardan con el documento (plantilla personal tras recargar)", async ({
  page,
}) => {
  await emptyDiagram(page);
  await place(page, "Rectángulo", 40, 40);
  await clickEmpty(page);
  await clickRibbonCommand(page, "Nueva capa", "Capas");
  await place(page, "Elipse", 240, 40);
  await clickEmpty(page);
  const name = layerList(page).getByRole("textbox", { name: "Nombre de «Capa 2»" });
  await name.fill("Cotas");
  await name.press("Enter");
  await layerList(page).getByRole("button", { name: "Ocultar «Capa 1»" }).click();
  await expect(figures(page)).toHaveCount(1);

  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const file = page.getByRole("dialog", { name: "Archivo" });
  await file.getByLabel("Nombre de la plantilla").fill("Con capas");
  await file.getByLabel("Incluir contenido y estructura").check();
  await file.getByRole("button", { name: "Guardar como plantilla" }).click();
  // Que quede guardada antes de recargar.
  await expect(file.getByRole("button", { name: "Con capas", exact: true })).toBeVisible();
  await page.reload();
  await page
    .getByRole("region", { name: "Inicio" })
    .getByRole("button", { name: "Con capas", exact: true })
    .click();

  // La capa oculta sigue oculta y los nombres siguen.
  await expect(figures(page)).toHaveCount(1);
  await expect(figures(page)).toHaveAttribute("data-figure", "ellipse");
  await blocks(page)
    .locator(".diagram-canvas")
    .click({ position: { x: 5, y: 5 } });
  expect(await counts(page)).toEqual(["Cotas: 1 forma", "Capa 1: 1 forma"]);
  await expect(layerList(page).getByRole("button", { name: "Ocultar «Capa 1»" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

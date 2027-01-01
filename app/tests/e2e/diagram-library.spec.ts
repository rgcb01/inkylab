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
  // Por disciplina, aunque compartan la galería «Térmica y fluidos»
  // (ADR-0099).
  await expect(find.getByRole("button", { name: "Manómetro en U" })).toHaveCount(0);
  await input.fill("fluidos");
  await expect(find.getByRole("button", { name: "Manómetro en U" })).toBeVisible();
  // Mis figuras también.
  await input.fill("rc prop");
  await expect(find.getByRole("button", { name: "RC propio" })).toBeVisible();
  await input.fill("xyzzy");
  await expect(find.getByRole("status")).toHaveText("No hay figuras con ese nombre.");
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  // Las flechas recorren y Enter (en el campo) agrega la primera.
  await input.fill("resistencia");
  await input.press("ArrowDown");
  // «Red de resistencias térmicas» (ADR-0107) también coincide.
  await expect(find.getByRole("button", { name: "Resistencia", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(input).toBeFocused();
  await input.press("Enter");
  await expect(find).toBeHidden();
  await expect(symbol(page, "electrical.resistor")).toHaveCount(2);
});

test("exportar e importar Mis figuras: sin repetir, con nombre libre y sin las dañadas", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await emptyDiagram(page);
  await saveRc(page);

  // Exportar desde Administrar: un archivo con el formato y sin ids.
  await (await library(page, "Administrar")).click();
  const manage = dialog(page, "Mis figuras");
  const download = page.waitForEvent("download");
  await manage.getByRole("button", { name: "Exportar…" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Mis figuras.json");
  const text = await (
    await file.createReadStream()
  )
    .toArray()
    .then((c) => Buffer.concat(c as Buffer[]).toString("utf8"));
  const parsed = JSON.parse(text) as {
    format: string;
    version: number;
    figures: { name: string; shapes: { x?: number }[]; id?: string }[];
  };
  expect(parsed.format).toBe("scientific-ink/figures");
  expect(parsed.version).toBe(1);
  expect(parsed.figures.map((f) => f.name)).toEqual(["RC propio"]);
  expect(parsed.figures[0].id).toBeUndefined();
  await expect(page.getByText("Se exportó 1 figura.")).toBeVisible();

  async function importText(content: string) {
    const chooser = page.waitForEvent("filechooser");
    await manage.getByRole("button", { name: "Importar…" }).click();
    await (
      await chooser
    ).setFiles({
      name: "figuras.json",
      mimeType: "application/json",
      buffer: Buffer.from(content),
    });
  }

  // La misma figura otra vez: no se repite.
  await importText(text);
  await expect(page.getByText("No se agregó ninguna figura. 1 ya estaba.")).toBeVisible();
  await expect(manage.getByText("1 figura")).toBeVisible();

  // Otra con el mismo nombre y otro dibujo, y una dañada.
  const other = structuredClone(parsed.figures[0]);
  for (const s of other.shapes) if (typeof s.x === "number") s.x += 20;
  const damaged = { ...structuredClone(parsed.figures[0]), name: "Mala" };
  (damaged.shapes[0] as Record<string, unknown>).x = "abc";
  (damaged.shapes[0] as Record<string, unknown>).kind = "rect";
  await importText(JSON.stringify({ ...parsed, figures: [other, damaged] }));
  await expect(page.getByText("Se agregó 1 figura. 1 estaba dañada.")).toBeVisible();
  await expect(manage.getByLabel("Nombre de «RC propio 2»")).toHaveValue("RC propio 2");

  // Un archivo que no es de figuras no cambia nada.
  await importText('{"hola": 1}');
  await expect(page.getByText("Ese archivo no es de Mis figuras.")).toBeVisible();
  await expect(manage.getByText("2 figuras")).toBeVisible();

  // En un equipo nuevo (sin figuras), importar trae la figura y se usa.
  for (const name of ["RC propio", "RC propio 2"]) {
    await manage.getByRole("button", { name: `Eliminar «${name}»` }).click();
  }
  await expect(manage.getByText(/Todavía no hay figuras/)).toBeVisible();
  await expect(manage.getByRole("button", { name: "Exportar…" })).toBeDisabled();
  await importText(text);
  // Exacto: el aviso anterior («… 1 estaba dañada.») puede seguir a la vista.
  await expect(page.getByText("Se agregó 1 figura.", { exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  await manage.getByRole("button", { name: "Cerrar", exact: true }).last().click();
  const before = await blocks(page).locator("[data-shape-id]").count();
  await (await library(page, "RC propio")).click();
  await expect
    .poll(async () => blocks(page).locator("[data-shape-id]").count())
    .toBeGreaterThan(before);
  expect(errors).toEqual([]);
});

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

/** Arrastra una manija de redimensionar por un delta EXACTO en unidades
    del diagrama (1:1 con píxeles de pantalla a este zoom/viewport):
    mueve el mouse al CENTRO de la manija antes de bajarlo, así el delta
    real nunca depende del tamaño exacto de la manija en píxeles (a
    diferencia de moverse a una posición absoluta derivada de `box.x`,
    que sí dependía de eso — encontrado en la revisión final de esta
    porción). */
async function dragRectHandle(page: Page, dir: string, dx: number, dy: number) {
  const handle = blocks(page).locator(`.diagram-rect-handle[data-resize-handle="${dir}"]`);
  const box = (await handle.boundingBox())!;
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + dx, startY + dy, { steps: 5 });
  await page.mouse.up();
}

test.use({ viewport: { width: 1600, height: 900 } });

test("insertar un diagrama crea un rectángulo visible, sin nada seleccionado", async ({ page }) => {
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

test("una línea seleccionada muestra una manija en cada extremo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(2);
});

test("un rectángulo seleccionado muestra una manija en cada esquina y en cada punto medio de borde", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(8);
  for (const dir of ["nw", "ne", "sw", "se", "n", "s", "e", "w"]) {
    await expect(
      blocks(page).locator(`.diagram-rect-handle[data-resize-handle="${dir}"]`),
    ).toHaveCount(1);
  }
});

test("arrastrar la manija de una esquina cambia ancho y alto, no la posición de la esquina opuesta", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // x=40,y=40,width=160,height=100 -> esquina opuesta (left,top)=(40,40)
  await blocks(page).locator("rect.diagram-shape").first().click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // (50, 30) sin ninguna otra forma cerca cae a la grilla: (200+50,140+30)
  // = (250,170) -> snap (260,180); ancho = |260-40| = 220, alto = |180-40| = 140.
  await dragRectHandle(page, "se", 50, 30);

  await expect(xField).toHaveValue("40");
  await expect(yField).toHaveValue("40");
  await expect(widthField).toHaveValue("220");
  await expect(heightField).toHaveValue("140");
});

test("arrastrar una esquina más allá de la opuesta voltea el rectángulo sin tamaño negativo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // rect por defecto: x=40,y=40,width=160,height=100
  await blocks(page).locator("rect.diagram-shape").first().click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // nw arrastrada a (40+300,40+200)=(340,240), exacto en la grilla; la
  // esquina opuesta (right,bottom)=(200,140) queda fija y se convierte en
  // la nueva (x,y) — el rectángulo se "voltea" en vez de ir a negativo.
  await dragRectHandle(page, "nw", 300, 200);

  await expect(xField).toHaveValue("200");
  await expect(yField).toHaveValue("140");
  await expect(widthField).toHaveValue("140");
  await expect(heightField).toHaveValue("100");
});

test("arrastrar la manija de un borde cambia solo esa dimensión, nunca la otra", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // "s" (borde inferior, y=140) + 40 = 180, exacto en la grilla: alto
  // pasa de 100 a 140; x, y (borde superior fijo) y ancho no se tocan.
  await dragRectHandle(page, "s", 0, 40);

  await expect(xField).toHaveValue("40");
  await expect(yField).toHaveValue("40");
  await expect(widthField).toHaveValue("160");
  await expect(heightField).toHaveValue("140");
});

test("cada manija de esquina deja fija la esquina diagonalmente opuesta", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // left=40,top=40,right=200,bottom=140
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });

  // Por diseño (ADR-0011 §Sexta porción): la esquina opuesta a la
  // arrastrada queda fija. Para el rectángulo por defecto, el valor del
  // campo X es literalmente el borde izquierdo y el de Y el superior —
  // así que "X fijo" ocurre solo cuando la esquina opuesta comparte el
  // borde izquierdo (ne/se), y "Y fijo" solo cuando comparte el superior
  // (se/sw). nw mueve las dos; se no mueve ninguna.
  const cases: [string, boolean, boolean][] = [
    ["se", true, true],
    ["nw", false, false],
    ["ne", true, false],
    ["sw", false, true],
  ];
  for (const [dir, xFixed, yFixed] of cases) {
    await blocks(page).locator("rect.diagram-shape").first().click();
    const beforeX = await xField.inputValue();
    const beforeY = await yField.inputValue();
    await page.waitForTimeout(600);
    await dragRectHandle(page, dir, 30, 25);
    expect((await xField.inputValue()) === beforeX, `dirección ${dir}, X`).toBe(xFixed);
    expect((await yField.inputValue()) === beforeY, `dirección ${dir}, Y`).toBe(yFixed);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(600);
  }
});

test("cada manija de borde lateral (e/w) deja intactos Y y Alto", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  const yField = blocks(page).getByLabel("Y", { exact: true });
  const heightField = blocks(page).getByLabel("Alto");

  for (const dir of ["e", "w"]) {
    await blocks(page).locator("rect.diagram-shape").first().click();
    const beforeY = await yField.inputValue();
    const beforeHeight = await heightField.inputValue();
    await page.waitForTimeout(600);
    await dragRectHandle(page, dir, dir === "e" ? 30 : -30, 0);
    await expect(yField).toHaveValue(beforeY);
    await expect(heightField).toHaveValue(beforeHeight);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(600);
  }
});

test("arrastrar un borde hasta tocar el opuesto colapsa esa dimensión exactamente a MIN_RECT_SIZE, nunca a cero", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // top=40, bottom=140 -> un múltiplo de grilla
  await blocks(page).locator("rect.diagram-shape").first().click();
  const yField = blocks(page).getByLabel("Y", { exact: true });
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // "n" (borde superior, y=40) + 100 = 140: cae EXACTO sobre el borde
  // inferior fijo (bottom=140) — sin el guard, alto sería 0.
  await dragRectHandle(page, "n", 0, 100);

  await expect(yField).toHaveValue("140");
  await expect(heightField).toHaveValue("1");
});

test("arrastrar una esquina hasta la otra colapsa esa dimensión exactamente a MIN_RECT_SIZE, nunca a cero", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // left=40, right=200
  await blocks(page).locator("rect.diagram-shape").first().click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // "se" (borde derecho, x=200) - 160 = 40: cae EXACTO sobre el borde
  // izquierdo fijo (left=40) — sin el guard, ancho sería 0. El alto, que
  // esta esquina también controla, no se toca (dy=0).
  await dragRectHandle(page, "se", -160, 0);

  await expect(xField).toHaveValue("40");
  await expect(widthField).toHaveValue("1");
  await expect(heightField).toHaveValue("100");
});

test("redimensionar una esquina engancha a la esquina de otra forma dentro del radio", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // rect 1: x=40,y=40,w=160,h=100 -> esquina se en (200,140)
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X").fill("205");
  await blocks(page).getByLabel("Y").fill("145");
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // Un empujón pequeño (5,5), bien dentro de SNAP_RADIUS=12 de la esquina
  // nw del segundo rectángulo (205,145): debe enganchar ahí EXACTO, no a
  // la grilla más cercana (que daría 160,100 — sin cambio).
  await dragRectHandle(page, "se", 5, 5);

  await expect(widthField).toHaveValue("165");
  await expect(heightField).toHaveValue("105");
});

test("redimensionar un rectángulo con un conector enganchado mueve el conector con él", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("line.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(1);
  const connector = blocks(page).locator(".diagram-connector").first();
  // x1/y1 es el extremo del lado del RECTÁNGULO (recortado a su borde);
  // x2/y2 es el lado de la línea, que no cambia al redimensionar el
  // rectángulo (es su propio punto medio, sin recorte — ADR-0011 §Cuarta
  // porción, punto 1).
  const beforeX1 = await connector.getAttribute("x1");
  const beforeY1 = await connector.getAttribute("y1");

  await blocks(page).locator("rect.diagram-shape").first().click();
  await page.waitForTimeout(600);
  await dragRectHandle(page, "se", 60, 60);

  const afterX1 = await connector.getAttribute("x1");
  const afterY1 = await connector.getAttribute("y1");
  expect(afterX1 === beforeX1 && afterY1 === beforeY1).toBe(false);
});

test("deshacer tras redimensionar un rectángulo es un solo paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const originalWidth = await widthField.inputValue();
  await page.waitForTimeout(600);

  await dragRectHandle(page, "e", 40, 0);
  await expect(widthField).not.toHaveValue(originalWidth);

  await page.keyboard.press("Control+z");
  await expect(widthField).toHaveValue(originalWidth);
});

test("seleccionar una línea no muestra manijas de rectángulo, y viceversa", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(2);
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(0);

  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(8);
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(0);
});

test("sin violaciones de axe con las manijas de un rectángulo visibles", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("arrastrar la manija de un extremo mueve solo ese extremo, no la línea entera", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2Field = blocks(page).getByLabel("X2");
  const y2Field = blocks(page).getByLabel("Y2");
  const originalX2 = await x2Field.inputValue();
  const originalY2 = await y2Field.inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();

  await expect(x2Field).toHaveValue(originalX2);
  await expect(y2Field).toHaveValue(originalY2);
  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  expect(newX1).not.toBe(60);
  expect(newY1).not.toBe(60);
});

test("deshacer tras arrastrar una manija es un solo paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const originalX1 = await x1Field.inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(x1Field).not.toHaveValue(originalX1);

  await page.keyboard.press("Control+z");
  await expect(x1Field).toHaveValue(originalX1);
});

test("arrastrar una manija cerca de 45° (sin otra forma alrededor) fija el ángulo exacto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2 = Number(await blocks(page).getByLabel("X2").inputValue());
  const y2 = Number(await blocks(page).getByLabel("Y2").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // x1 empieza en (60,60); mover a (231,189) queda a ~43° de
  // (x2,y2)=(200,160) (dentro de la tolerancia de 6°), lejos de
  // cualquier esquina del rectángulo por defecto. A propósito NO es un
  // punto donde el snapping a GRILLA solo ya diera un ángulo notable por
  // coincidencia (grilla sola redondea a (240,180), a 26.57° de (200,160)
  // — a 18.43° de 45°, bien fuera de tolerancia): así esta prueba
  // distingue de verdad el snapping a ángulo del snapping a grilla.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 171, box.y + box.height / 2 + 129, { steps: 5 });
  await page.mouse.up();

  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  const angleDeg = (Math.atan2(newY1 - y2, newX1 - x2) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  expect(Math.abs(angleDeg - nearestNotable)).toBeLessThan(0.01);
});

test("una esquina de otra forma gana sobre el ángulo notable si las dos compiten", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // x1 empieza en (60,60); el extremo fijo (x2,y2)=(200,160). Soltar en
  // (201,143) está a ~3px de la esquina (200,140) del rectángulo por
  // defecto (gana) Y a ~3° de -90° respecto al extremo fijo (también
  // ganaría solo por ángulo) — las dos condiciones compiten a propósito.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 141, box.y + box.height / 2 + 83, { steps: 5 });
  await page.mouse.up();

  await expect(x1Field).toHaveValue("200");
  await expect(y1Field).toHaveValue("140");
});

test("un ángulo lejos de cualquier notable (y sin otra forma cerca) cae a la grilla, sin ajuste de ángulo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2 = Number(await blocks(page).getByLabel("X2").inputValue());
  const y2 = Number(await blocks(page).getByLabel("Y2").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // x1 empieza en (60,60); mover a (340,210) queda a ~20° de (x2,y2) —
  // lejos de cualquier múltiplo de 45° y de cualquier esquina.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 280, box.y + box.height / 2 + 150, { steps: 5 });
  await page.mouse.up();

  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  const angleDeg = (Math.atan2(newY1 - y2, newX1 - x2) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  expect(Math.abs(angleDeg - nearestNotable)).toBeGreaterThan(6);
  expect(newX1 % 20).toBe(0);
  expect(newY1 % 20).toBe(0);
});

test("arrastrar la manija del extremo 2 mide el ángulo contra el extremo 1, no al revés", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x2Field = blocks(page).getByLabel("X2");
  const y2Field = blocks(page).getByLabel("Y2");
  const x1 = Number(await blocks(page).getByLabel("X1").inputValue());
  const y1 = Number(await blocks(page).getByLabel("Y1").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="2"]');
  const box = (await handle.boundingBox())!;
  // x2 empieza en (200,160); mover a (91,89) queda a ~43° de
  // (x1,y1)=(60,60) (dentro de tolerancia), lejos de cualquier esquina
  // — mismo delta relativo (31,29) que la prueba del extremo 1, para que
  // la grilla sola tampoco coincida aquí por casualidad (ver esa prueba).
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 109, box.y + box.height / 2 - 71, { steps: 5 });
  await page.mouse.up();

  const newX2 = Number(await x2Field.inputValue());
  const newY2 = Number(await y2Field.inputValue());
  const angleDeg = (Math.atan2(newY2 - y1, newX2 - x1) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  expect(Math.abs(angleDeg - nearestNotable)).toBeLessThan(0.01);
});

test("arrastrar una manija exactamente sobre el extremo fijo no rompe nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // x1 empieza en (60,60); el extremo fijo (x2,y2) está en (200,160) —
  // soltar justo ahí encima.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 140, box.y + box.height / 2 + 100, { steps: 5 });
  await page.mouse.up();

  await expect(blocks(page).locator("line.diagram-shape")).toHaveCount(1);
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

/** Coloca una segunda forma rectangular a la derecha de la primera, con el
    mismo centro vertical (y = 90), para que el conector resultante sea
    horizontal y sus puntos de recorte sean fáciles de verificar a mano:
    rect1 = (40, 40, 160×100) → centro (120, 90), borde derecho en x=200;
    rect2 = (300, 40, 160×100) → centro (380, 90), borde izquierdo en x=300. */
async function addSecondRectAlignedHorizontally(page: Page) {
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("300");
  await blocks(page).getByLabel("Y", { exact: true }).fill("40");
  await blocks(page).getByLabel("Ancho").fill("160");
  await blocks(page).getByLabel("Alto").fill("100");
}

test("Conectar crea un conector recortado en el borde de cada forma, no de centro a centro", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: crear el
  // conector debe quedar como su PROPIO paso de deshacer, separado de los
  // commits de `addSecondRectAlignedHorizontally` (y de la inserción del
  // diagrama) — si no, el Ctrl+Z de abajo deshace de más y la aserción de
  // "quedan 0 conectores" pasa igual aunque deshaga todo el diagrama
  // (confirmado: sin esta espera, un solo Ctrl+Z aquí borra las DOS
  // formas, no solo el conector).
  await page.waitForTimeout(600);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  const connector = blocks(page).locator("line.diagram-connector");
  await expect(connector).toHaveCount(1);
  await expect(connector).toHaveAttribute("x1", "200");
  await expect(connector).toHaveAttribute("y1", "90");
  await expect(connector).toHaveAttribute("x2", "300");
  await expect(connector).toHaveAttribute("y2", "90");

  // Crear el conector es un commit más: deshacerlo quita solo el
  // conector, no las formas que conecta (prueba de que el paso de
  // deshacer es exactamente ese, no uno que se comió commits anteriores).
  await page.keyboard.press("Control+z");
  await expect(connector).toHaveCount(0);
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
});

test("el primer clic del modo Conectar resalta la forma de origen como pendiente", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();

  await expect(rect1).toHaveClass(/diagram-shape-pending/);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("marcar como pendiente una forma que ya estaba seleccionada igual muestra el resaltado de pendiente", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  // rect2 queda SELECCIONADA (no solo agregada) por "Agregar rectángulo".
  const rect2 = blocks(page).locator("rect.diagram-shape").nth(1);
  await expect(rect2).toHaveClass(/diagram-shape-selected/);

  // Entrar al modo Conectar y marcarla como origen pendiente: la clase de
  // "pendiente" debe verse, no quedar tapada por la de "seleccionada" que
  // sobrevivió de antes de activar el modo.
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await rect2.click();

  await expect(rect2).toHaveClass(/diagram-shape-pending/);
});

test("conectar una forma consigo misma no crea ningún conector y el modo sigue activo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();
  await rect1.click();

  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // El modo sigue activo y el origen pendiente sigue siendo rect1: completar
  // con la segunda forma crea el conector con normalidad.
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});

test("clic en el lienzo vacío durante el modo Conectar cancela el origen pendiente sin salir del modo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();
  await expect(rect1).toHaveClass(/diagram-shape-pending/);

  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svgBox.x + svgBox.width - 5, svgBox.y + svgBox.height - 5);

  await expect(rect1).not.toHaveClass(/diagram-shape-pending/);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);

  // El modo sigue activo: un nuevo primer clic + segundo clic conecta igual.
  await rect1.click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});

test("borrar una forma con DOS conectores los borra a ambos, en un solo paso de deshacer", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page); // segunda forma
  // Tercera forma, también conectada a la primera.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("40");
  await blocks(page).getByLabel("Y", { exact: true }).fill("250");
  await blocks(page).getByLabel("Ancho").fill("80");
  await blocks(page).getByLabel("Alto").fill("60");

  // Conector 1: primera forma — segunda forma.
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  // Conector 2: primera forma — tercera forma.
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(2).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(2);

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: el borrado
  // debe quedar como su PROPIO paso de deshacer, separado de los commits
  // anteriores (igual criterio que el test de arrastre ya existente).
  await page.waitForTimeout(600);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).getByRole("button", { name: "Eliminar forma" }).click();

  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
  // Los DOS conectores desaparecieron, no solo el primero encontrado.
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(3);
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(2);
});

test("seleccionar un conector habilita Eliminar forma, y borrarlo deja las formas intactas", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  // Un `<line>` SVG sin relleno no tiene `getClientRects()`, así que
  // Playwright lo considera "no visible" y `locator.click()` nunca se
  // resuelve (mismo motivo por el que el resto del archivo ya usa
  // `page.mouse` en vez de `locator.click()` sobre formas en el lienzo):
  // un clic real del mouse en el centro de su `boundingBox` sí funciona.
  const hitBox = (await blocks(page).locator("line.diagram-shape-hitarea").boundingBox())!;
  await page.mouse.click(hitBox.x + hitBox.width / 2, hitBox.y + hitBox.height / 2);
  await expect(blocks(page).getByRole("button", { name: "Eliminar forma" })).toBeEnabled();
  await expect(blocks(page).getByText("Conector entre dos formas")).toBeVisible();

  await blocks(page).getByRole("button", { name: "Eliminar forma" }).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
});

test("deshacer la creación de la forma pendiente a mitad del modo Conectar no deja un conector huérfano", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: agregar
  // rect2 debe quedar como su PROPIO paso de deshacer, separado de la
  // inserción del diagrama (igual criterio que el test de arrastre ya
  // existente) — si no, el Ctrl+Z de abajo deshace de más.
  await page.waitForTimeout(600);

  // rect2: se agrega (su propio paso de deshacer) y de inmediato se marca
  // como pendiente del modo Conectar, SIN completar el conector todavía.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  // Deshace la inserción de rect2: desaparece del documento, pero
  // `pendingConnectFrom` seguía apuntando a su id si no se limpia en
  // `update()` cuando la forma pendiente deja de existir.
  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(1);

  // rect3: una forma real nueva para completar el conector, reposicionada
  // lejos de rect1 (el desplazamiento por defecto de "Agregar rectángulo"
  // la pondría ENCIMA de rect1 y Playwright no podría clickear rect1 — un
  // problema del test, no del código bajo prueba). Si el bug existiera,
  // este primer clic completaría (mal) un conector contra el id ya
  // borrado de rect2 en vez de iniciar un par nuevo — ese conector no
  // renderiza (su `connectorEndpoints` no encuentra `fromId`) y el modo se
  // apagaría solo, así que el clic siguiente ya no crearía nada.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("300");
  await blocks(page).getByLabel("Y", { exact: true }).fill("250");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});

test("sin violaciones de axe con el modo Conectar activo y con un conector seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page); // lejos de rect1, no se superponen

  let results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  // Ver el comentario del test "seleccionar un conector...": un `<line>`
  // SVG sin relleno no es "visible" para Playwright, así que se hace clic
  // en el centro de su `boundingBox` con el mouse real en vez de
  // `locator.click()`.
  const hitBox = (await blocks(page).locator("line.diagram-shape-hitarea").boundingBox())!;
  await page.mouse.click(hitBox.x + hitBox.width / 2, hitBox.y + hitBox.height / 2);
  results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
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

test("una manija sigue arrastrable aunque una forma agregada después se superponga con ella", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  // Línea (60,60)-(200,160); un rectángulo agregado DESPUÉS, (80,80)
  // 120×80, tiene su esquina exactamente en (200,160) — el mismo punto
  // que el extremo 2 de la línea.
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  const rectXField = blocks(page).getByLabel("X", { exact: true });
  const rectYField = blocks(page).getByLabel("Y", { exact: true });
  const originalRectX = await rectXField.inputValue();
  const originalRectY = await rectYField.inputValue();

  // Reseleccionar la línea por un punto de su trazo que el rectángulo NO
  // cubre (cerca de su extremo 1).
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svgBox.x + 65, svgBox.y + 65);
  await expect(blocks(page).locator("line.diagram-shape")).toHaveClass(/diagram-shape-selected/);
  await page.waitForTimeout(600);

  const handle2 = blocks(page).locator('.diagram-line-handle[data-endpoint="2"]');
  const box2 = (await handle2.boundingBox())!;
  await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
  await page.mouse.down();
  await page.mouse.move(box2.x + box2.width / 2 + 30, box2.y + box2.height / 2 - 30, { steps: 5 });
  await page.mouse.up();

  // La línea debe seguir seleccionada (sus campos visibles) y su extremo
  // 2 debe haber cambiado — no el rectángulo agregado después.
  const y2Field = blocks(page).getByLabel("Y2");
  await expect(y2Field).toBeVisible();
  await expect(y2Field).not.toHaveValue("160");

  await blocks(page)
    .locator("rect.diagram-shape")
    .nth(1)
    .click({ position: { x: 5, y: 5 } });
  await expect(rectXField).toHaveValue(originalRectX);
  await expect(rectYField).toHaveValue(originalRectY);
});

test("un ángulo de exactamente 90° queda sin residuo de punto flotante", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y2Field = blocks(page).getByLabel("Y2");
  // Extremo fijo (x2,y2) = (200,60): el extremo 1 arrancará en (60,60).
  await y2Field.fill("60");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // (203,400) queda a ~89.5° de (200,60) — dentro de tolerancia de 90°.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 143, box.y + box.height / 2 + 340, { steps: 5 });
  await page.mouse.up();

  // Exactamente 200, sin ningún residuo de coma flotante (CLAUDE.md:
  // nada de reducir precisión numérica en silencio).
  await expect(x1Field).toHaveValue("200");
});

test("volver a seleccionar una línea con un clic sin arrastre no mueve su posición ya ajustada a ángulo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  await page.waitForTimeout(600);

  // Ajustar el extremo 1 a 45° (mismo delta que la prueba de ángulo
  // exacto): queda en una posición real fuera de la grilla.
  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 171, box.y + box.height / 2 + 129, { steps: 5 });
  await page.mouse.up();
  const afterSnapX1 = await x1Field.inputValue();
  const afterSnapY1 = await y1Field.inputValue();

  // Deseleccionar y volver a seleccionar la línea con un clic simple
  // (sin mover el mouse entre mousedown y mouseup): un clic de verdad
  // nunca debería desplazar la forma solo por reseleccionarla.
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svgBox.x + 400, svgBox.y + 300);
  await page.waitForTimeout(600);
  const lineHit = blocks(page).locator("line.diagram-shape-hitarea");
  const hitBox = (await lineHit.boundingBox())!;
  await page.mouse.click(hitBox.x + hitBox.width / 2, hitBox.y + hitBox.height / 2);

  await expect(x1Field).toHaveValue(afterSnapX1);
  await expect(y1Field).toHaveValue(afterSnapY1);
});

test("arrastrar una manija cerca del extremo fijo nunca colapsa la línea a longitud cero", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2 = await blocks(page).getByLabel("X2").inputValue();
  const y2 = await blocks(page).getByLabel("Y2").inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // (204,166): a ~56° del extremo fijo (200,160) — lejos de cualquier
  // ángulo notable (cae a la grilla), pero la grilla sola redondea
  // (204,166) a (200,160) EXACTO, el mismo punto que el extremo fijo.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 144, box.y + box.height / 2 + 106, { steps: 5 });
  await page.mouse.up();

  const newX1 = await x1Field.inputValue();
  const newY1 = await y1Field.inputValue();
  expect(newX1 !== x2 || newY1 !== y2).toBe(true);
  // La línea sigue visible y seleccionable (no es un fantasma invisible).
  await expect(blocks(page).locator("line.diagram-shape")).toHaveClass(/diagram-shape-selected/);
});

test("sin violaciones de axe con las manijas de una línea visibles", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando de diagrama está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Diagrama", "Contenido científico")).toBeDisabled();
});

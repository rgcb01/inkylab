import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * M05 — zoom de vista (docs/DOCUMENT_DESIGN.md §Zoom).
 *
 * Contrato que se prueba: el zoom solo cambia la escala con que se pinta
 * la página — nunca `pageSize`/`margins` (el inspector sigue diciendo
 * 210 mm) —, es por pestaña, "Ajustar al ancho" elimina el desplazamiento
 * horizontal y se recalcula al cambiar el ancho, cualquier zoom manual lo
 * apaga, y editar con zoom (clic, escribir, seleccionar) sigue cayendo en
 * el lugar correcto.
 */

const A4_PX = Math.round((210 / 25.4) * 96); // 794: el borde de la hoja va por dentro

/** Rectángulo en pantalla de una palabra concreta dentro de `selector`
    (no del bloque entero, que ocupa todo el ancho de la línea). */
async function wordRect(page: Page, selector: string, index: number, word: string) {
  return page.evaluate(
    ([sel, i, w]) => {
      const el = document.querySelectorAll(sel)[i as number];
      el.scrollIntoView({ block: "center", inline: "center" });
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const at = n.textContent!.indexOf(w as string);
        if (at === -1) continue;
        const range = document.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + (w as string).length);
        const r = range.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      throw new Error(`no se encontró ${w}`);
    },
    [selector, index, word] as const,
  );
}

const slot = (page: Page) => page.locator(".editor-slot.active");
const zoomValue = (page: Page) => page.getByRole("textbox", { name: "Porcentaje de zoom" });
const pageWidth = (page: Page) =>
  slot(page).evaluate((el) => Math.round(el.getBoundingClientRect().width));

async function newDoc(page: Page, template?: string) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  if (template) await page.getByRole("button", { name: new RegExp(template) }).click();
  else await newDocument(page);
  await expect(slot(page)).toBeVisible();
}

test.use({ viewport: { width: 1600, height: 900 } });

test("Acercar/Alejar siguen los pasos y solo cambian la escala, no el formato", async ({
  page,
}) => {
  await newDoc(page);
  await expect(zoomValue(page)).toHaveValue("100 %");
  expect(Math.abs((await pageWidth(page)) - A4_PX)).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "Acercar (Ctrl+Más)" }).click();
  await expect(zoomValue(page)).toHaveValue("110 %");
  await page.getByRole("button", { name: "Acercar (Ctrl+Más)" }).click();
  await expect(zoomValue(page)).toHaveValue("125 %");
  expect(Math.abs((await pageWidth(page)) - A4_PX * 1.25)).toBeLessThanOrEqual(2);

  // El modelo no cambia: sigue siendo A4 de 210 mm.
  await expect(slot(page)).toHaveAttribute("style", /width: 210mm/);
  await expect(page.locator(".status-bar")).toContainText("A4 · márgenes 25.4 mm");

  await page.getByRole("button", { name: "Alejar (Ctrl+Menos)" }).click();
  await page.getByRole("button", { name: "Alejar (Ctrl+Menos)" }).click();
  await page.getByRole("button", { name: "Alejar (Ctrl+Menos)" }).click();
  await expect(zoomValue(page)).toHaveValue("90 %");
});

test("atajos: Ctrl+Más / Ctrl+= / Ctrl+Menos / Ctrl+0, también con el cursor en la página", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Texto");
  await page.keyboard.press("Control+Equal"); // "=" (distribución inglesa)
  await expect(zoomValue(page)).toHaveValue("110 %");
  await page.keyboard.press("Control+NumpadAdd"); // "+" del teclado numérico
  await expect(zoomValue(page)).toHaveValue("125 %");
  await page.keyboard.press("Control+Minus");
  await expect(zoomValue(page)).toHaveValue("110 %");
  await page.keyboard.press("Control+0");
  await expect(zoomValue(page)).toHaveValue("100 %");
  // El texto no recibió ningún carácter de los atajos.
  await expect(slot(page).locator(".tiptap")).toHaveText("Texto");
});

test("porcentaje editable: Enter aplica, Escape descarta, valores fuera de rango se limitan", async ({
  page,
}) => {
  await newDoc(page);
  const input = zoomValue(page);
  await input.click();
  await input.fill("150");
  await input.press("Enter");
  await expect(input).toHaveValue("150 %");
  await expect(slot(page)).toHaveAttribute("data-zoom", "150");

  await input.click();
  await input.fill("80");
  await input.press("Escape");
  await expect(input).toHaveValue("150 %");

  await input.click();
  await input.fill("1000");
  await input.press("Enter");
  await expect(input).toHaveValue("400 %");
  await expect(page.getByRole("button", { name: "Acercar (Ctrl+Más)" })).toBeDisabled();

  await input.click();
  await input.fill("hola");
  await input.press("Enter");
  await expect(input).toHaveValue("400 %"); // texto inválido: sin cambio
});

test("Ctrl+rueda acerca y aleja; la rueda sola desplaza", async ({ page }) => {
  await newDoc(page);
  const box = (await slot(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect(zoomValue(page)).toHaveValue("110 %");
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 200);
  await page.keyboard.up("Control");
  await expect(zoomValue(page)).toHaveValue("90 %");
  await page.mouse.wheel(0, 100);
  await expect(zoomValue(page)).toHaveValue("90 %");
});

test("Ajustar al ancho: sin desplazamiento horizontal, se recalcula al cambiar el ancho y un zoom manual lo apaga", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 }); // con navegación, A4 no cabe al 100 %
  await newDoc(page);
  const workspace = page.locator(".app-shell-workspace");
  const overflowX = () => workspace.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await overflowX()).toBeGreaterThan(0);

  const fit = page.getByRole("button", { name: "Ajustar al ancho" });
  await fit.click();
  await expect(fit).toHaveAttribute("aria-pressed", "true");
  expect(await overflowX()).toBeLessThanOrEqual(0);
  const narrowZoom = Number(await slot(page).getAttribute("data-zoom"));
  expect(narrowZoom).toBeLessThan(100);

  await page.setViewportSize({ width: 1500, height: 800 });
  await expect
    .poll(async () => Number(await slot(page).getAttribute("data-zoom")))
    .toBeGreaterThan(narrowZoom);
  expect(await overflowX()).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Alejar (Ctrl+Menos)" }).click();
  await expect(fit).toHaveAttribute("aria-pressed", "false");
});

test("el zoom es por pestaña", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.press("Control+Equal");
  await page.keyboard.press("Control+Equal");
  await expect(zoomValue(page)).toHaveValue("125 %");
  await newDocument(page);
  await expect(zoomValue(page)).toHaveValue("100 %");
  await page.locator(".document-tab").first().click();
  await expect(zoomValue(page)).toHaveValue("125 %");
});

for (const zoom of [50, 150, 200]) {
  test(`editar con zoom ${zoom} %: el clic, la escritura y la selección caen donde se ve`, async ({
    page,
  }) => {
    await newDoc(page, "Reporte de laboratorio");
    await zoomValue(page).fill(String(zoom));
    await zoomValue(page).press("Enter");
    await expect(slot(page)).toHaveAttribute("data-zoom", String(zoom));
    // Esperar a que la paginación (reglas incluidas, M05 continuación)
    // estabilice del todo tras el cambio de zoom: los clics que siguen
    // usan coordenadas exactas calculadas una sola vez (wordRect), con 1
    // px de tolerancia — si una pasada de paginación pendiente movía el
    // texto un pelo justo después, el clic caía mal (intermitente,
    // comprobado repitiendo la prueba muchas veces seguidas sin esta
    // espera).
    await page.waitForTimeout(500);

    // Clic justo después de la última letra de "Objetivo" y escribir.
    const sel = ".editor-slot.active h2";
    const r1 = await wordRect(page, sel, 0, "Objetivo");
    await page.mouse.click(r1.x + r1.width - 1, r1.y + r1.height / 2);
    await page.keyboard.type(" general");
    await expect(slot(page).locator("h2").first()).toHaveText("1. Objetivo general");
    // Misma espera que arriba: escribir también dispara una pasada de
    // paginación (el texto cambió), que debe asentar antes del siguiente
    // clic de coordenadas exactas.
    await page.waitForTimeout(500);

    // Doble clic en medio de "teórico" la selecciona entera.
    const r2 = await wordRect(page, sel, 1, "teórico");
    await page.mouse.dblclick(r2.x + r2.width / 2, r2.y + r2.height / 2);
    const selected = await page.evaluate(() => window.getSelection()?.toString());
    expect(selected?.trim()).toBe("teórico");
  });
}

test("el zoom está en Vista de la cinta y en la paleta", async ({ page }) => {
  await newDoc(page);
  await page.getByRole("tab", { name: "Vista" }).click();
  await page.getByRole("button", { name: "Acercar", exact: true }).click();
  await expect(zoomValue(page)).toHaveValue("110 %");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Ajustar al ancho");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Ajustar al ancho" }).last()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("sin documento, el zoom no aparece y sus comandos están deshabilitados con motivo", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await expect(page.getByRole("group", { name: "Zoom" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Vista" }).click();
  const zoomIn = page.getByRole("button", { name: "Acercar", exact: true });
  await expect(zoomIn).toBeDisabled();
  await expect(zoomIn).toHaveAttribute("title", /No hay documento abierto/);
});

test("ecuaciones con zoom 150 %: se insertan, se escriben y un clic vuelve a entrar en ellas", async ({
  page,
}) => {
  await newDoc(page);
  await zoomValue(page).fill("150");
  await zoomValue(page).press("Enter");
  await slot(page).locator(".tiptap").click();
  await page.getByRole("tab", { name: "Insertar" }).click();
  await page.getByRole("button", { name: "Ecuación", exact: true }).click();
  const field = slot(page).locator("math-field");
  await expect(field).toBeFocused();
  await page.keyboard.type("a+b");
  await expect
    .poll(() => field.evaluate((el) => (el as unknown as { value: string }).value))
    .toBe("a+b");
  await page.locator(".file-tab").focus();
  const box = (await field.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(field).toBeFocused();
});

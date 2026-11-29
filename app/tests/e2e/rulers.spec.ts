import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * M05 — reglas horizontal/vertical (docs/DOCUMENT_DESIGN.md §Workspace de
 * documento, PageRulers.svelte).
 *
 * Contrato que se prueba: las reglas reflejan la hoja del cursor (ancho,
 * alto y margen reales, no valores fijos), se actualizan si el formato de
 * la página cambia, y escalan con el zoom como el resto de la página (no
 * tienen escala propia). Son decorativas (`aria-hidden`): nunca la única
 * forma de leer el formato.
 */

const PX_PER_MM = 96 / 25.4;
const slot = (page: Page) => page.locator(".editor-slot.active");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(slot(page).locator(".tiptap")).toBeFocused();
}

test.use({ viewport: { width: 1600, height: 900 } });

test("las reglas aparecen con el ancho/alto y margen reales de un A4 normal, y son decorativas", async ({
  page,
}) => {
  await newDoc(page);
  const rulers = slot(page).locator(".page-rulers");
  await expect(rulers).toHaveAttribute("aria-hidden", "true");

  const info = await slot(page).evaluate((s) => {
    const h = s.querySelector(".page-ruler-h") as HTMLElement;
    const v = s.querySelector(".page-ruler-v") as HTMLElement;
    return {
      hTicks: h.querySelectorAll(".ruler-tick").length,
      vTicks: v.querySelectorAll(".ruler-tick").length,
      marginPxH: getComputedStyle(h).getPropertyValue("--margin-px").trim(),
      marginPxV: getComputedStyle(v).getPropertyValue("--margin-px").trim(),
      widthPx: parseFloat(h.style.width),
      heightPx: parseFloat(v.style.height),
    };
  });
  // A4: 210 mm de ancho (21 cm → ticks 0..21, 22 marcas), 297 mm de alto
  // (29 cm completos → ticks 0..29, 30 marcas).
  expect(info.hTicks).toBe(22);
  expect(info.vTicks).toBe(30);
  // Margen "normal" = 25.4 mm.
  expect(Math.round(parseFloat(info.marginPxH))).toBe(Math.round(25.4 * PX_PER_MM));
  expect(info.marginPxH).toBe(info.marginPxV);
  expect(Math.round(info.widthPx)).toBe(Math.round(210 * PX_PER_MM));
  expect(Math.round(info.heightPx)).toBe(Math.round(297 * PX_PER_MM));
});

test("cambiar los márgenes o el tamaño de página actualiza las reglas", async ({ page }) => {
  await newDoc(page);
  await page.getByRole("combobox", { name: "Márgenes" }).selectOption("wide");
  await expect
    .poll(async () =>
      slot(page).evaluate((s) =>
        parseFloat(
          getComputedStyle(s.querySelector(".page-ruler-h")!).getPropertyValue("--margin-px"),
        ),
      ),
    )
    .toBeCloseTo(38.1 * PX_PER_MM, 0);

  await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
  await expect
    .poll(async () =>
      slot(page).evaluate((s) =>
        parseFloat((s.querySelector(".page-ruler-h") as HTMLElement).style.width),
      ),
    )
    .toBeCloseTo(215.9 * PX_PER_MM, 0);
});

test("las reglas escalan con el zoom, como el resto de la página", async ({ page }) => {
  await newDoc(page);
  const widthAt100 = await slot(page).evaluate(
    (s) => s.querySelector(".page-ruler-h")!.getBoundingClientRect().width,
  );

  const input = page.getByRole("textbox", { name: "Porcentaje de zoom" });
  await input.fill("50");
  await input.press("Enter");
  await expect(slot(page)).toHaveAttribute("data-zoom", "50");
  const widthAt50 = await slot(page).evaluate(
    (s) => s.querySelector(".page-ruler-h")!.getBoundingClientRect().width,
  );
  expect(widthAt50).toBeCloseTo(widthAt100 * 0.5, 0);
});

import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Vista de dos páginas (ADR-0077): el libro abierto, de lectura. La
 * página 1 va sola a la derecha; después, la par a la izquierda y la
 * impar a la derecha. Un clic en una página (o Esc) vuelve a la hoja ahí.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const view = (page: Page) => page.getByRole("region", { name: "Vista de dos páginas" });

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  const body = Array.from(
    { length: 10 },
    (_, k) =>
      `<h1>Capítulo de prueba ${k + 1}</h1>` +
      Array.from(
        { length: 6 },
        (_, i) =>
          `<p>Sección ${k + 1}.${i + 1}: el calor y el trabajo son formas de energía en tránsito; ninguno es una propiedad del sistema. La primera ley dice que la energía se conserva en todo proceso.</p>`,
      ).join("") +
      `<div data-math-block data-latex="\\Delta U = Q - W"></div>`,
  ).join("");
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, body);
  await expect(page.locator(".editor-slot.active .page-sheet").nth(4)).toBeAttached();
}

test("muestra las páginas de a dos y vuelve a la hoja en la página elegida", async ({ page }) => {
  await start(page);
  const pages = await page.locator(".editor-slot.active .page-sheet").count();
  await editor(page).locator("h1").first().click();
  await page.getByRole("tab", { name: "Vista", exact: true }).click();
  const toggle = page.getByRole("button", { name: "Dos páginas", exact: true });
  await toggle.click();
  await expect(view(page)).toBeFocused();
  await expect(view(page).getByText(`Página 1 de ${pages}`)).toBeVisible();
  // Solo la página 1, a la derecha.
  const shown = view(page).locator(".spread-page");
  await expect(shown).toHaveCount(1);
  await expect(shown.first()).toHaveAccessibleName("Ir a la página 1");
  await expect(shown.first()).toContainText("Capítulo de prueba 1");

  // → pasa al pliego 2–3.
  await page.keyboard.press("ArrowRight");
  await expect(view(page).getByText(`Páginas 2 y 3 de ${pages}`)).toBeVisible();
  await expect(shown).toHaveCount(2);
  await expect(shown.nth(0)).toHaveClass(/left/);
  // Cada copia muestra solo su página: el texto de la hoja 2 queda arriba
  // dentro del marco y la copia no es editable.
  const box = await shown.nth(1).boundingBox();
  const frame = shown.nth(1).locator(".spread-frame");
  await expect(frame.locator(".tiptap")).toHaveAttribute("contenteditable", "false");
  expect(box!.width / box!.height).toBeCloseTo(210 / 297, 1);
  // Las ecuaciones se ven (su dibujo, copiado).
  expect(await view(page).locator(".spread-still").count()).toBeGreaterThan(0);
  const drawn = await view(page)
    .locator(".spread-still")
    .first()
    .evaluate((el) => el.shadowRoot?.textContent ?? "");
  expect(drawn).toContain("Δ");

  // End: el último pliego; Home: el primero.
  await page.keyboard.press("End");
  await expect(view(page).getByText(new RegExp(`${pages} de ${pages}`))).toBeVisible();
  await page.keyboard.press("Home");
  await expect(view(page).getByText(`Página 1 de ${pages}`)).toBeVisible();
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await expect(view(page).getByText(`Páginas 2 y 3 de ${pages}`)).toBeVisible();

  // Clic en la página 3: vuelve a la hoja con el cursor ahí.
  await shown.nth(1).click();
  await expect(view(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
  await expect(page.getByText(`Página 3 de ${pages}`)).toBeVisible();
  // El documento no cambió y se escribe ahí.
  await expect(page.locator(".editor-slot.active .page-sheet")).toHaveCount(pages);
});

test("Esc vuelve a la hoja y la vista no se imprime", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: "Vista", exact: true }).click();
  await page.getByRole("button", { name: "Dos páginas", exact: true }).click();
  await expect(view(page)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(view(page)).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await expect(view(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(view(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
});

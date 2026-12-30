import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Reordenar secciones (ADR-0075): arrastrar un título en el Esquema mueve
 * su sección entera; Alt+Mayús+↑/↓ sobre el título (en el esquema o en la
 * hoja) la sube o baja entre sus hermanas. Un paso de deshacer.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const outline = (page: Page) => page.locator(".outline-list .outline-item");

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      "<h1>Energía</h1><p>Texto de energía.</p><h2>Calor</h2><p>Texto de calor.</p>" +
        "<h2>Trabajo</h2><p>Texto de trabajo.</p><h1>Entropía</h1><p>Texto de entropía.</p>",
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(outline(page)).toHaveText(["Energía", "Calor", "Trabajo", "Entropía"]);
}

/** Texto de cada bloque, en orden. */
const blocks = (page: Page) => editor(page).locator(":scope > *").allInnerTexts();

test("arrastrar un título en el Esquema mueve su sección entera", async ({ page }) => {
  await start(page);
  // «Entropía» (con su párrafo) antes de «Energía».
  await outline(page)
    .filter({ hasText: "Entropía" })
    .dragTo(outline(page).filter({ hasText: "Energía" }), { targetPosition: { x: 20, y: 3 } });
  await expect(outline(page)).toHaveText(["Entropía", "Energía", "Calor", "Trabajo"]);
  expect((await blocks(page)).slice(0, 3)).toEqual(["Entropía", "Texto de entropía.", "Energía"]);
  // «Calor» en la mitad de abajo de «Trabajo»: después de su sección.
  await outline(page)
    .filter({ hasText: "Calor" })
    .dragTo(outline(page).filter({ hasText: "Trabajo" }), { targetPosition: { x: 20, y: 20 } });
  await expect(outline(page)).toHaveText(["Entropía", "Energía", "Trabajo", "Calor"]);
  expect((await blocks(page)).slice(-2)).toEqual(["Calor", "Texto de calor."]);
  // Dentro de su propia sección: no cambia nada.
  await outline(page)
    .filter({ hasText: "Energía" })
    .dragTo(outline(page).filter({ hasText: "Calor" }), { targetPosition: { x: 20, y: 3 } });
  await expect(outline(page)).toHaveText(["Entropía", "Energía", "Trabajo", "Calor"]);
  // Un paso de deshacer por movimiento.
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(outline(page)).toHaveText(["Entropía", "Energía", "Calor", "Trabajo"]);
  await page.keyboard.press("Control+z");
  await expect(outline(page)).toHaveText(["Energía", "Calor", "Trabajo", "Entropía"]);
});

test("Alt+Mayús+↑/↓ mueve una sección entre sus hermanas", async ({ page }) => {
  await start(page);
  // En el esquema: «Trabajo» sube antes de «Calor» y el foco lo sigue.
  await outline(page).filter({ hasText: "Trabajo" }).focus();
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(outline(page)).toHaveText(["Energía", "Trabajo", "Calor", "Entropía"]);
  await expect(outline(page).filter({ hasText: "Trabajo" })).toBeFocused();
  // No sale de la sección de su título padre.
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(outline(page)).toHaveText(["Energía", "Trabajo", "Calor", "Entropía"]);
  expect((await blocks(page)).slice(2, 6)).toEqual([
    "Trabajo",
    "Texto de trabajo.",
    "Calor",
    "Texto de calor.",
  ]);
  // En la hoja, con el cursor en «Energía»: baja después de «Entropía».
  await editor(page).locator("h1", { hasText: "Energía" }).click();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(outline(page)).toHaveText(["Entropía", "Energía", "Trabajo", "Calor"]);
  // El cursor sigue en su título.
  await page.keyboard.type("!");
  await expect(editor(page).locator("h1").nth(1)).toHaveText(/Energía/);
  await expect(editor(page).locator("h1").nth(1)).toContainText("!");
  // En un párrafo, las teclas no mueven nada.
  await editor(page).locator("p", { hasText: "Texto de calor." }).click();
  await page.keyboard.press("End");
  await page.keyboard.type("?");
  await expect(editor(page).locator("p", { hasText: "Texto de calor.?" })).toBeVisible();
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(outline(page)).toHaveText(["Entropía", "!Energía", "Trabajo", "Calor"]);
});

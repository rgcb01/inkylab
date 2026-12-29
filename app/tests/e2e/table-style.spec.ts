import { test, expect, type Page } from "@playwright/test";
import { TABLE_TAB, newDocument } from "./ribbonTestUtils";

/**
 * Tablas de libro (ADR-0055): Tabla › Estilo (con renglones, cuadrícula,
 * de libro) y Sombreado de celda; se guardan en el HTML de la tabla.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const panel = (page: Page) => page.getByRole("tabpanel");

async function addTable(page: Page) {
  await editor(page).click();
  await page.keyboard.type("Intro.");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Tabla", exact: true }).click();
  await expect(editor(page).locator("table")).toHaveCount(1);
}

async function pick(page: Page, menu: string, item: string) {
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await panel(page).getByRole("button", { name: menu, exact: true }).click();
  // Los estilos tienen marca (menuitemcheckbox); el sombreado no.
  await page
    .getByRole("menuitemcheckbox", { name: item, exact: true })
    .or(page.getByRole("menuitem", { name: item, exact: true }))
    .click();
}

const borders = (page: Page, sel: string) =>
  editor(page)
    .locator(sel)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        top: s.borderTopWidth,
        bottom: s.borderBottomWidth,
        left: s.borderLeftStyle === "solid" && s.borderLeftColor !== "rgba(0, 0, 0, 0)",
      };
    });

test("estilo de libro, cuadrícula y vuelta; Deshacer lo regresa", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addTable(page);
  await editor(page).locator("td").first().click();
  await pick(page, "Estilo de tabla", "De libro (sin líneas verticales)");
  const table = editor(page).locator("table");
  await expect(table).toHaveAttribute("data-table-style", "book");
  // Entre renglones del cuerpo, nada; bajo los títulos, una línea fina.
  expect((await borders(page, "td")).bottom).toBe("0px");
  expect((await borders(page, "th")).bottom).not.toBe("0px");
  await panel(page).getByRole("button", { name: "Estilo de tabla", exact: true }).click();
  await expect(
    page.getByRole("menuitemcheckbox", { name: "De libro (sin líneas verticales)" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");

  await editor(page).locator("td").first().click();
  await pick(page, "Estilo de tabla", "Cuadrícula");
  await expect(table).toHaveAttribute("data-table-style", "grid");
  expect((await borders(page, "td")).left).toBe(true);

  await pick(page, "Estilo de tabla", "Con renglones");
  await expect(table).not.toHaveAttribute("data-table-style", /./);
  await page.keyboard.press("Control+z");
  await expect(table).toHaveAttribute("data-table-style", "grid");
});

test("sombreado de celda, y sin tabla los comandos están apagados", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addTable(page);
  const cell = editor(page).locator("td").first();
  await cell.click();
  await pick(page, "Sombreado", "Azul");
  await expect(cell).toHaveAttribute("data-cell-bg", "blue");
  expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(227, 237, 242)",
  );
  await cell.click();
  await pick(page, "Sombreado", "Sin sombreado");
  await expect(cell).not.toHaveAttribute("data-cell-bg", /./);

  // Fuera de la tabla, la pestaña Tabla desaparece (contextual).
  await editor(page).getByText("Intro.").click();
  await expect(page.getByRole("tab", { name: TABLE_TAB, exact: true })).toHaveCount(0);
});

test("arrastrar el borde de una columna cambia su ancho y lo guarda", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addTable(page);
  const first = editor(page).locator("th").first();
  const box = (await first.boundingBox())!;
  const x = box.x + box.width - 1;
  const y = box.y + box.height / 2;
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y, { steps: 5 });
  await page.mouse.move(x - 80, y, { steps: 5 });
  await page.mouse.up();
  const html = await editor(page).evaluate((el) =>
    (el as unknown as { editor: { getHTML: () => string } }).editor.getHTML(),
  );
  const width = Number(/colwidth="(\d+)"/.exec(html)?.[1]);
  expect(width).toBeGreaterThan(box.width - 100);
  expect(width).toBeLessThan(box.width - 60);
  const after = (await first.boundingBox())!;
  expect(Math.abs(after.width - width)).toBeLessThan(4);
});

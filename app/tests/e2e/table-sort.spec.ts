import { test, expect, type Page } from "@playwright/test";
import { TABLE_TAB, newDocument } from "./ribbonTestUtils";

/**
 * Ordenar una tabla (ADR-0068): Herramientas de tabla › Datos › Ordenar,
 * por la columna de la selección; los títulos se quedan arriba; numérico
 * si la columna es de números, alfabético si no; un paso de deshacer.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function start(page: Page, rows: string[][], header = true) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  const html =
    "<p>Intro.</p><table><tbody>" +
    (header ? "<tr><th><p>Material</p></th><th><p>k (W/m·K)</p></th></tr>" : "") +
    rows.map((r) => `<tr>${r.map((c) => `<td><p>${c}</p></td>`).join("")}</tr>`).join("") +
    "</tbody></table><p>Fin.</p>";
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const column = (page: Page, k: number) =>
  editor(page).locator(`tr > :nth-child(${k})`).allTextContents();

async function sort(page: Page, option: string) {
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Ordenar", exact: true }).click();
  await page.getByRole("menuitem", { name: option, exact: true }).click();
}

const ROWS = [
  ["Cobre", "401"],
  ["Acero", "50.2"],
  ["Aluminio", "237"],
  ["Vidrio", "0.8"],
  ["Ladrillo", ""],
];

test("por números de menor a mayor y al revés; los títulos arriba y vacías al final", async ({
  page,
}) => {
  await start(page, ROWS);
  await editor(page).getByText("401").click();
  await sort(page, "De menor a mayor");
  // Numérico: 0.8 < 50.2 < 237 < 401 (no alfabético: «237» < «401» < «50.2»).
  expect(await column(page, 2)).toEqual(["k (W/m·K)", "0.8", "50.2", "237", "401", ""]);
  // El renglón entero se mueve.
  expect(await column(page, 1)).toEqual([
    "Material",
    "Vidrio",
    "Acero",
    "Aluminio",
    "Cobre",
    "Ladrillo",
  ]);
  await editor(page).getByText("237").click();
  await sort(page, "De mayor a menor");
  expect(await column(page, 2)).toEqual(["k (W/m·K)", "401", "237", "50.2", "0.8", ""]);
});

test("por texto en orden alfabético; Deshacer regresa el orden de antes", async ({ page }) => {
  await start(page, ROWS);
  await editor(page).getByText("Cobre").click();
  await sort(page, "De menor a mayor");
  expect(await column(page, 1)).toEqual([
    "Material",
    "Acero",
    "Aluminio",
    "Cobre",
    "Ladrillo",
    "Vidrio",
  ]);
  await page.keyboard.press("Control+z");
  expect(await column(page, 1)).toEqual([
    "Material",
    "Cobre",
    "Acero",
    "Aluminio",
    "Vidrio",
    "Ladrillo",
  ]);
});

test("números con coma decimal, signo menos y exponente; sin títulos ordena todo", async ({
  page,
}) => {
  await start(
    page,
    [
      ["a", "1,5"],
      ["b", "−3"],
      ["c", "2e-3"],
      ["d", "10"],
    ],
    false,
  );
  await editor(page).getByText("10", { exact: true }).click();
  await sort(page, "De menor a mayor");
  expect(await column(page, 2)).toEqual(["−3", "2e-3", "1,5", "10"]);
});

test("con celdas combinadas no se ordena", async ({ page }) => {
  await start(page, [
    ["Uno", "1"],
    ["Dos", "2"],
  ]);
  await editor(page).evaluate((el) => {
    const html =
      '<table><tbody><tr><th colspan="2"><p>Título</p></th></tr><tr><td><p>B</p></td><td><p>2</p></td></tr><tr><td><p>A</p></td><td><p>1</p></td></tr></tbody></table>';
    (
      el as unknown as { editor: { commands: { setContent(h: string): void } } }
    ).editor.commands.setContent(html);
  });
  await editor(page).getByText("B", { exact: true }).click();
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  // Sin nada que se pueda ordenar, el menú entero queda desactivado.
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Ordenar", exact: true }),
  ).toBeDisabled();
});

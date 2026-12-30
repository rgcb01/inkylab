import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Tabla que sigue en la hoja siguiente (ADR-0064): arriba del renglón de
 * títulos repetido, «Tabla 1 (continuación)»; a LaTeX, longtable.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-tcont-"));

const longTable = (caption: string) =>
  `<table data-table-id="t1"${caption ? ` data-caption="${caption}"` : ""}><tbody>` +
  "<tr><th><p>T (°C)</p></th><th><p>P (kPa)</p></th></tr>" +
  Array.from(
    { length: 70 },
    (_, i) => `<tr><td><p>${i}</p></td><td><p>${i * 3}</p></td></tr>`,
  ).join("") +
  "</tbody></table>";

async function start(page: Page, html: string) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

test("la parte que sigue dice «Tabla 1 (continuación)» arriba de los títulos", async ({ page }) => {
  await start(page, "<p>Intro.</p>" + longTable("Vapor saturado"));
  const repeat = editor(page).locator("tr.page-table-header-repeat").first();
  await expect(repeat).toBeVisible();
  const first = repeat.locator("> :first-child");
  await expect(first).toHaveAttribute("data-continued", "Tabla 1 (continuación)");
  // El rótulo queda arriba del texto de los títulos, sin encimarse, y
  // dentro de la hoja nueva (debajo de su borde de arriba).
  const geo = await first.evaluate((cell) => {
    const before = getComputedStyle(cell, "::before");
    const pad = parseFloat(getComputedStyle(cell).paddingTop);
    const top = parseFloat(before.top);
    const height = parseFloat(before.height);
    const sheets = [...document.querySelectorAll(".editor-slot.active .page-sheet")].map(
      (s) => s.getBoundingClientRect().top,
    );
    const cellTop = cell.getBoundingClientRect().top;
    const labelTop = cellTop + top;
    const sheetTop = Math.max(...sheets.filter((t) => t <= labelTop + 1));
    return { pad, top, height, content: before.content, labelTop, sheetTop };
  });
  expect(geo.content).toBe('"Tabla 1 (continuación)"');
  expect(geo.top + geo.height).toBeLessThanOrEqual(geo.pad + 0.5);
  expect(geo.labelTop - geo.sheetTop).toBeGreaterThan(40);
  // Ninguna fila real se mete debajo del encabezado repetido.
  const overlap = await editor(page).evaluate((root) => {
    const rep = root.querySelector("tr.page-table-header-repeat")!;
    const next = rep.nextElementSibling!;
    return next.getBoundingClientRect().top - rep.getBoundingClientRect().bottom;
  });
  expect(overlap).toBeGreaterThanOrEqual(-1);
});

test("sin pie (sin número) no hay rótulo, solo los títulos repetidos", async ({ page }) => {
  await start(page, "<p>Intro.</p>" + longTable(""));
  const repeat = editor(page).locator("tr.page-table-header-repeat").first();
  await expect(repeat).toBeVisible();
  await expect(repeat.locator("[data-continued]")).toHaveCount(0);
});

test("a LaTeX: longtable con «(continuación)» en cada parte que sigue", async ({ page }) => {
  await start(page, "<p>Intro.</p>" + longTable("Vapor saturado"));
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog", { name: "Archivo" })
    .getByRole("button", { name: "Exportar a LaTeX", exact: true })
    .click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  const tex = await (await JSZip.loadAsync(readFileSync(path))).file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{longtable}");
  expect(tex).toContain("\\begin{longtable}{ll}");
  expect(tex).toContain("\\caption{Vapor saturado}\\label{tab:t1}\\\\");
  expect(tex).toContain("\\endfirsthead");
  expect(tex).toContain("\\multicolumn{2}{c}{\\tablename~\\thetable{} (continuación)}\\\\");
  expect(tex).toContain("\\endhead");
  expect(tex).not.toContain("\\begin{table}");
});

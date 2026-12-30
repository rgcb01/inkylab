import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { TABLE_TAB, newDocument } from "./ribbonTestUtils";

/**
 * Alinear al punto decimal (ADR-0065): Herramientas de tabla › Alinear al
 * punto decimal alinea la columna de la selección; Word con un tabulador
 * decimal, LaTeX con \phantom.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-dec-"));
const VALUES = ["12.5", "0.034", "1250", "3.75"];

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  const html =
    "<p>Intro.</p><table><tbody><tr><th><p>Caso</p></th><th><p>q (kW)</p></th></tr>" +
    VALUES.map((v, i) => `<tr><td><p>${i + 1}</p></td><td><p>${v}</p></td></tr>`).join("") +
    "</tbody></table><p>Fin.</p>";
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const button = (page: Page) =>
  page.getByRole("tabpanel").getByRole("button", { name: "Alinear al punto decimal" });

/** Posición x, en pantalla, del separador (o del final si es entero). */
const pointX = (page: Page) =>
  editor(page).evaluate((root) =>
    [...root.querySelectorAll("tr")].slice(1).map((tr) => {
      const p = tr.children[1].querySelector("p")!;
      const t = p.firstChild as Text;
      const at = t.data.search(/[.,]/);
      const r = document.createRange();
      if (at < 0) {
        r.setStart(t, t.data.length - 1);
        r.setEnd(t, t.data.length);
        return r.getBoundingClientRect().right;
      }
      r.setStart(t, at);
      r.setEnd(t, at + 1);
      return r.getBoundingClientRect().left;
    }),
  );

test("la columna se alinea en el punto; el renglón de títulos no; Deshacer lo quita", async ({
  page,
}) => {
  await start(page);
  await editor(page).locator("td").nth(1).click();
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  const cells = editor(page).locator("tr td:nth-child(2)");
  await expect(cells).toHaveCount(4);
  for (const c of await cells.all()) await expect(c).toHaveAttribute("data-decimal-align", "");
  // La primera columna y los títulos no cambian.
  await expect(editor(page).locator("tr td:nth-child(1)[data-decimal-align]")).toHaveCount(0);
  await expect(editor(page).locator("th[data-decimal-align]")).toHaveCount(0);
  await expect
    .poll(async () => {
      const xs = await pointX(page);
      return Math.max(...xs) - Math.min(...xs);
    })
    .toBeLessThan(1.5);
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("[data-decimal-align]")).toHaveCount(0);
});

test("se guarda en el HTML y vuelve a leerse", async ({ page }) => {
  await start(page);
  await editor(page).locator("td").nth(1).click();
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await button(page).click();
  const html = await editor(page).evaluate((el) =>
    (el as unknown as { editor: { getHTML(): string } }).editor.getHTML(),
  );
  expect(html.match(/data-decimal-align/g)).toHaveLength(4);
  await editor(page).evaluate((el, h) => {
    (
      el as unknown as { editor: { commands: { setContent(h: string): void } } }
    ).editor.commands.setContent(h);
  }, html);
  await expect(editor(page).locator("td[data-decimal-align]")).toHaveCount(4);
});

async function exportFile(page: Page, label: string) {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog", { name: "Archivo" })
    .getByRole("button", { name: label, exact: true })
    .click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

test("Word: tabulador decimal; LaTeX: a la derecha con \\phantom", async ({ page }) => {
  await start(page);
  await editor(page).locator("td").nth(1).click();
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await button(page).click();
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  expect(xml.match(/<w:tab w:val="decimal" w:pos="\d+"\/>/g)).toHaveLength(4);
  // En la celda, el número va sin tabulador delante (Word lo alinea solo).
  expect(xml).toMatch(
    /<w:tab w:val="decimal" w:pos="\d+"\/><\/w:tabs><\/w:pPr><w:r><w:t xml:space="preserve">12\.5/,
  );
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  // ".034" es la parte decimal más larga (4): a "12.5" le faltan dos
  // cifras; al entero, el punto y tres.
  expect(tex).toContain("\\hfill 12.5\\phantom{00}");
  expect(tex).toContain("\\hfill 0.034 \\\\");
  expect(tex).toContain("\\hfill 1250\\phantom{.000}");
  expect(tex).toContain("\\hfill 3.75\\phantom{0}");
});

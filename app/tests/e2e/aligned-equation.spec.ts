import { test, expect, type Page } from "@playwright/test";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Ecuaciones alineadas (ADR-0056): bloque de varios renglones alineados
 * en el «=» (`aligned`), con una sola numeración.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const field = (page: Page) => editor(page).locator("math-field.math-block-field").first();
const latexOf = (page: Page) =>
  editor(page)
    .locator("[data-math-block], .math-node-block")
    .first()
    .evaluate(() => {
      const ed = (
        document.querySelector(".editor-slot.active .tiptap") as unknown as {
          editor: { getJSON: () => { content: { type: string; attrs?: { latex?: string } }[] } };
        }
      ).editor;
      return ed.getJSON().content.find((n) => n.type === "mathBlock")?.attrs?.latex ?? "";
    });

test("Renglón nuevo vuelve alineada una ecuación y Un solo renglón la regresa", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");
  await expect(field(page)).toBeFocused();
  await page.keyboard.type("Q=mc");
  await expect.poll(() => latexOf(page)).toBe("Q=mc");

  await page.getByRole("tab", { name: /Ecuación$/ }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Renglón nuevo", exact: true })
    .click();
  await expect
    .poll(() => latexOf(page))
    .toBe("\\begin{aligned}Q &=mc \\\\ &= \\placeholder{}\\end{aligned}");
  // El cursor queda en el hueco del renglón nuevo.
  await page.keyboard.type("2");
  await expect.poll(() => latexOf(page)).toMatch(/\\\\\s*&\s*=\s*2\s*\\end\{aligned\}$/);
  // La ecuación se dibuja en dos renglones.
  const rows = await field(page).evaluate(
    (el) =>
      el.shadowRoot?.querySelectorAll(".ML__mtable .ML__arraycolsep, .ML__mtable").length ?? 0,
  );
  expect(rows).toBeGreaterThan(0);

  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Un solo renglón", exact: true })
    .click();
  await expect.poll(() => latexOf(page)).toMatch(/^Q\s*=\s*mc \\quad\s*=\s*2$/);
});

test("Ecuación alineada se inserta con su plantilla y se numera una vez", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Ecuación alineada", exact: true })
    .click();
  await expect(field(page)).toBeFocused();
  await expect
    .poll(() => latexOf(page))
    .toBe(
      "\\begin{aligned}\\placeholder{} &= \\placeholder{} \\\\ &= \\placeholder{}\\end{aligned}",
    );
  await page.keyboard.type("x");
  await expect.poll(() => latexOf(page)).toMatch(/^\\begin\{aligned\}x\s*&\s*=/);
  // Ctrl+; (de MathLive) agrega un renglón, una sola vez.
  await field(page).focus();
  await page.keyboard.press("Control+;");
  await expect.poll(async () => (await latexOf(page)).split("\\\\").length).toBe(3);
  await page
    .getByRole("complementary", { name: "Propiedades del documento" })
    .getByLabel("Numerar ecuación")
    .check();
  // Un solo número para todo el bloque.
  await expect
    .poll(() =>
      editor(page)
        .locator(".math-node-block")
        .first()
        .evaluate((el) => getComputedStyle(el, "::after").content),
    )
    .toBe('"(1)"');
});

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

test("un número por renglón: cada uno a la altura de su renglón y citable", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      "<p>Intro.</p>" +
        '<div data-math-block data-numbered="true" data-math-id="e1" data-latex="\\begin{aligned}Q &= \\frac{a}{b} \\\\ &= 2 \\\\ &= 3\\end{aligned}"></div>' +
        "<p>Ver </p>",
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  // Numerada como bloque: un número.
  const block = editor(page).locator(".math-node-block").first();
  await expect
    .poll(() => block.evaluate((el) => getComputedStyle(el, "::after").content))
    .toBe('"(1)"');
  // Herramientas de ecuación › Renglones › «Un número por renglón».
  await field(page).click();
  await page.getByRole("tab", { name: /Ecuación$/ }).click();
  const toggle = page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Un número por renglón", exact: true });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const numbers = block.locator(".math-row-numbers span");
  await expect(numbers).toHaveText(["(1)", "(2)", "(3)"]);
  expect(await block.evaluate((el) => getComputedStyle(el, "::after").content)).toBe("none");
  // Cada número, centrado en su renglón (el de la fracción es más alto).
  const centers = await numbers.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return r.top + r.height / 2;
    }),
  );
  const rows = await field(page).evaluate((el) => {
    const cols = el.shadowRoot!.querySelectorAll(".ML__mtable > [class^='col-align']");
    const cells = cols[cols.length - 1].querySelector(".ML__vlist-r > .ML__vlist")!.children;
    return [...cells].map((c) => {
      const r = c.lastElementChild!.getBoundingClientRect();
      return r.top + r.height / 2;
    });
  });
  for (let k = 0; k < 3; k++) expect(Math.abs(centers[k] - rows[k])).toBeLessThan(2);
  expect(centers[1] - centers[0]).toBeGreaterThan(centers[2] - centers[1]);

  // Referencia cruzada al segundo renglón.
  await editor(page).locator("p").last().click();
  await page.keyboard.press("End");
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Referencia cruzada", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  const options = await dialog.getByLabel("Referirse a").locator("option").allTextContents();
  expect(options.filter((o) => o.startsWith("Ecuación"))).toHaveLength(3);
  await dialog
    .getByLabel("Referirse a")
    .selectOption({ label: options.find((o) => o.includes("(2)"))! });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  await expect
    .poll(() =>
      editor(page)
        .locator("span.xref")
        .evaluate((el) => getComputedStyle(el, "::before").content),
    )
    .toBe('"(2)"');
  await expect(editor(page).locator("span.xref")).toHaveAttribute("data-xref", "e1#2");
});

test("el Inspector ofrece «Un número por renglón» solo en una ecuación alineada", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      "<p>Intro.</p>" +
        '<div data-math-block data-numbered="true" data-latex="\\begin{aligned}Q &= 1 \\\\ &= 2\\end{aligned}"></div>' +
        '<div data-math-block data-numbered="true" data-latex="E=mc^2"></div><p>Fin.</p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  const select = (n: number) =>
    editor(page).evaluate((el, i) => {
      const ed = (
        el as unknown as {
          editor: {
            state: {
              doc: { descendants: (f: (n: { type: { name: string } }, p: number) => void) => void };
            };
            commands: { setNodeSelection: (p: number) => boolean };
          };
        }
      ).editor;
      const found: number[] = [];
      ed.state.doc.descendants((node, pos) => {
        if (node.type.name === "mathBlock") found.push(pos);
      });
      ed.commands.setNodeSelection(found[i]);
    }, n);
  const inspector = page.getByRole("complementary", { name: "Propiedades del documento" });
  await select(0);
  const box = inspector.getByLabel("Un número por renglón");
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(editor(page).locator(".math-row-numbers span")).toHaveText(["(1)", "(2)"]);
  // La de un renglón sigue con su (3), y no ofrece la opción.
  await select(1);
  await expect(inspector.getByLabel("Numerar ecuación")).toBeChecked();
  await expect(inspector.getByLabel("Un número por renglón")).toHaveCount(0);
  await expect
    .poll(() =>
      editor(page)
        .locator(".math-node-block")
        .nth(1)
        .evaluate((el) => getComputedStyle(el, "::after").content),
    )
    .toBe('"(3)"');
});

import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Código con colores (ADR-0047): Insertar › Código; el lenguaje se elige
 * en el Inspector; los colores son decoraciones de lowlight.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

test("Insertar › Código: Python con colores; cambiar lenguaje y quitar colores", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Código", exact: true }).click();
  await page.keyboard.type("def f(x):");
  await page.keyboard.press("Enter");
  await page.keyboard.type("    return 2 * x  # doble");
  const pre = editor(page).locator("pre");
  await expect(pre.locator("code")).toHaveClass(/language-python/);
  await expect(pre.locator(".hljs-keyword").first()).toHaveText("def");
  await expect(pre.locator(".hljs-keyword").first()).toHaveCSS("color", "rgb(31, 78, 140)");
  await expect(pre.locator(".hljs-number")).toHaveText("2");
  await expect(pre.locator(".hljs-comment")).toHaveText("# doble");
  // El Inspector muestra el lenguaje.
  const language = inspector(page).locator("#inspector-code-language");
  await expect(language).toHaveValue("python");
  await language.selectOption("matlab");
  await expect(pre.locator("code")).toHaveClass(/language-matlab/);
  await language.selectOption("");
  await expect(pre.locator("[class^='hljs-']")).toHaveCount(0);
  await expect(pre).toContainText("return 2 * x  # doble");
  // Deshacer vuelve a MATLAB.
  await editor(page).locator("pre").click();
  await page.keyboard.press("Control+z");
  await expect(pre.locator("code")).toHaveClass(/language-matlab/);
});

test("un bloque pegado conserva su lenguaje y Tab escribe la sangría", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, `<pre><code class="language-c">int main(void) { return 0; }</code></pre>`);
  const pre = editor(page).locator("pre");
  await expect(pre.locator("code")).toHaveClass(/language-c/);
  await expect(pre.locator(".hljs-type, .hljs-keyword").first()).toBeVisible();
  // Tab escribe cuatro espacios en el cursor (no sale del bloque).
  await pre.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await expect(pre).toHaveText("int main(void) { return 0; }    ");
});

test("sin violaciones de axe con un bloque de código", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, `<pre><code class="language-python">x = 1  # uno</code></pre>`);
  await editor(page).locator("pre").click();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("aside")
    .analyze();
  expect(results.violations).toEqual([]);
});

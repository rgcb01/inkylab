import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Fórmulas LaTeX en las etiquetas de los diagramas (ADR-0033): lo que va
 * entre `$…$` se dibuja como fórmula (MathML de MathLive, en STIX Two
 * Math), en la hoja y en la imagen que se exporta (y por lo tanto en Word
 * y en LaTeX), y lo demás sigue con la notación simple.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);

test.use({ viewport: { width: 1600, height: 900 } });

async function force(page: Page, x: number, y: number, text: string) {
  await clickRibbonCommand(page, "Flecha de fuerza", "Estática");
  await field(page, "x1").fill(String(x));
  await field(page, "y1").fill(String(y));
  await field(page, "x2").fill(String(x + 90));
  await field(page, "y2").fill(String(y));
  await field(page, "text").fill(text);
}

/** Caja "Turbina $\dot{W}_t$" y dos fuerzas: una con fracción y raíz, otra
    con notación simple y fórmula juntas. */
async function sample(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await field(page, "text").fill("Turbina $\\dot{W}_{t}$");
  await force(page, 300, 60, "$\\frac{\\mathrm{d}E}{\\mathrm{d}t}=\\sqrt{2gh}$");
  await force(page, 300, 220, "F_1 y $\\sum F_x=0$");
}

async function download(page: Page, command: string): Promise<string> {
  await page.evaluate(() => {
    const w = window as unknown as { __lastBlob?: Blob; __wrapped?: boolean };
    if (w.__wrapped) return;
    w.__wrapped = true;
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__lastBlob = obj;
      return original(obj);
    };
  });
  const pending = page.waitForEvent("download");
  await clickRibbonCommand(page, command, "Exportar imagen");
  await pending;
  return page.evaluate(() => (window as unknown as { __lastBlob: Blob }).__lastBlob.text());
}

test("lo que va entre $…$ se dibuja como fórmula, lo demás con la notación simple", async ({
  page,
}) => {
  await sample(page);
  const maths = blocks(page).locator("math");
  await expect(maths).toHaveCount(3);
  const label = blocks(page)
    .locator(".diagram-label")
    .filter({ has: page.locator("mfrac") });
  await expect(label.locator("mfrac")).toHaveCount(1);
  await expect(label.locator("msqrt")).toHaveCount(1);
  // Variables en cursiva matemática de Unicode; la "d" de \mathrm, derecha.
  await expect(label.locator("mfrac")).toContainText("d\u{1D438}");
  // Sin el LaTeX original como texto ni operadores invisibles vacíos.
  await expect(label.locator("annotation")).toHaveCount(0);
  const emptyOps = await label
    .locator("mo")
    .evaluateAll((ops) => ops.filter((o) => !o.textContent).length);
  expect(emptyOps).toBe(0);
  // Notación simple al lado: F con subíndice, que baja, y el espacio
  // antes de la fórmula se conserva.
  const mixed = blocks(page).locator(".diagram-label").filter({ hasText: "y" }).last();
  await expect(mixed.locator("sub")).toHaveText("1");
  const [f, sub] = await Promise.all([
    mixed.locator("sub").evaluate((el) => el.getBoundingClientRect().bottom),
    mixed.locator("math").evaluate((el) => el.getBoundingClientRect().bottom),
  ]);
  expect(f).toBeGreaterThan(sub - 1);
  // El espacio entre "y" y la fórmula se ve (en una caja flexible se perdía).
  const gap = await mixed.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.textContent!.includes("y")) node = walker.nextNode();
    const range = document.createRange();
    const at = node!.textContent!.indexOf("y");
    range.setStart(node!, at);
    range.setEnd(node!, at + 1);
    return (
      el.querySelector("math")!.getBoundingClientRect().left - range.getBoundingClientRect().right
    );
  });
  expect(gap).toBeGreaterThan(2);
  // En la tipografía de fórmulas del documento.
  expect(await maths.first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain(
    "STIX Two Math",
  );
  // La caja de texto también acepta fórmulas.
  await expect(blocks(page).locator(".diagram-text math")).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).include(".diagram-block").analyze();
  expect(axe.violations).toEqual([]);
});

test("el SVG exportado trae la fórmula como texto y trazos, sin MathML", async ({ page }) => {
  await sample(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const svg = await download(page, "Exportar como SVG");
  expect(svg).not.toContain("<math");
  expect(svg).not.toContain("foreignObject");
  expect(svg).toContain(">\u{1D438}</text>");
  expect(svg).toContain(">Turbina</text>");
  expect(svg).toContain("STIX Two Math");
  // La raya de la fracción (horizontal) y el signo de la raíz.
  const paths = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    return Array.from(doc.querySelectorAll("path")).map((p) => p.getAttribute("d") ?? "");
  }, svg);
  expect(paths.some((d) => /^M[\d.]+ [\d.]+H[\d.]+$/.test(d))).toBe(true);
  expect(paths.some((d) => /^M[\d.]+ [\d.]+L.*L.*L.*H[\d.]+$/.test(d))).toBe(true);
});

test("el PNG lleva incrustadas las tipografías del documento y de fórmulas", async ({ page }) => {
  await sample(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  // La imagen que se dibuja en el lienzo: su `src` es el SVG con las fuentes.
  await page.evaluate(() => {
    const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
    const w = window as unknown as { __svgSrc?: string };
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...desc,
      set(value: string) {
        if (value.startsWith("data:image/svg+xml")) w.__svgSrc = value;
        desc.set!.call(this, value);
      },
    });
  });
  const pending = page.waitForEvent("download");
  await clickRibbonCommand(page, "Exportar como PNG", "Exportar imagen");
  await pending;
  const svg = await page.evaluate(() =>
    decodeURIComponent((window as unknown as { __svgSrc: string }).__svgSrc.split(",")[1]),
  );
  const faces = [...svg.matchAll(/@font-face\{font-family:"([^"]+)"/g)].map((m) => m[1]);
  expect(faces).toContain("STIX Two Math");
  expect(faces).toContain("IBM Plex Sans");
  expect(svg).toContain("data:font/woff2;base64,");
});

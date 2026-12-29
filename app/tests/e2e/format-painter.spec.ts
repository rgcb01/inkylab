import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Copiar formato (ADR-0049): la brocha de Word. Toma marcas y formato de
 * párrafo y los pone en lo siguiente que se selecciona con el ratón.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const painter = (page: Page) =>
  page.getByRole("tabpanel").getByRole("button", { name: "Copiar formato", exact: true });

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Arrastra el ratón sobre `text` dentro del párrafo `n`. */
async function dragOver(page: Page, n: number, text: string) {
  const box = await editor(page)
    .locator("p")
    .nth(n)
    .evaluate((p, t) => {
      // Posición de `t` en el texto del párrafo, aunque cruce marcas.
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
      const full = nodes.map((n) => n.data).join("");
      const at = (offset: number): [Text, number] => {
        for (const n of nodes) {
          if (offset <= n.data.length) return [n, offset];
          offset -= n.data.length;
        }
        throw new Error("fuera del párrafo");
      };
      const i = full.indexOf(t);
      const range = document.createRange();
      range.setStart(...at(i));
      range.setEnd(...at(i + t.length));
      const rects = [...range.getClientRects()];
      const first = rects[0];
      const last = rects[rects.length - 1];
      return { x1: first.left + 1, x2: last.right - 1, y: first.top + first.height / 2 };
    }, text);
  await page.mouse.move(box.x1, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x2, box.y, { steps: 4 });
  await page.mouse.up();
}

const SOURCE =
  // El primer párrafo pegado se une al vacío del documento: va uno antes.
  "<p>Intro</p>" +
  '<p data-ink-align="center"><strong><em><span data-ink-color="red">Fuente</span></em></strong> normal</p>' +
  "<p>Uno <u>dos</u> tres cuatro</p>" +
  "<p>Cinco seis siete</p>";

test("un clic: toma negrita, cursiva, color y alineación, y los pone una vez", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, SOURCE);
  await editor(page).getByText("Fuente").click();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await painter(page).click();
  await expect(painter(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".editor-slot.active")).toHaveClass(/format-painter/);
  // «dos» estaba subrayado: el formato nuevo lo reemplaza.
  await dragOver(page, 2, "dos tres");
  const p1 = editor(page).locator("p").nth(2);
  await expect(p1.locator("strong em [data-ink-color='red']")).toHaveText("dos tres");
  await expect(p1.locator("u")).toHaveCount(0);
  await expect(p1).toHaveAttribute("data-ink-align", "center");
  // Se usó una vez.
  await expect(painter(page)).toHaveAttribute("aria-pressed", "false");
  await dragOver(page, 3, "seis");
  await expect(editor(page).locator("p").nth(3).locator("strong")).toHaveCount(0);
  // Un paso de deshacer.
  await page.keyboard.press("Control+z");
  await expect(p1.locator("strong")).toHaveCount(0);
  await expect(p1.locator("u")).toHaveText("dos");
  await expect(p1).not.toHaveAttribute("data-ink-align");
});

test("doble clic: se queda puesta; un clic sin seleccionar pinta la palabra; Esc la quita", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, SOURCE);
  await editor(page).getByText("Fuente").click();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await painter(page).dblclick();
  await expect(painter(page)).toHaveAttribute("aria-pressed", "true");
  await editor(page).locator("p").nth(2).getByText("cuatro").click();
  await expect(editor(page).locator("p").nth(2).locator("strong")).toHaveText("cuatro");
  await dragOver(page, 3, "Cinco");
  await expect(editor(page).locator("p").nth(3).locator("strong")).toHaveText("Cinco");
  await expect(painter(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(painter(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".editor-slot.active")).not.toHaveClass(/format-painter/);
});

test("Ctrl+Mayús+C toma el formato del cursor; los vínculos no se copian ni se quitan", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    '<p><a href="https://example.org"><strong>Liga</strong></a> y texto</p><p>Otro <a href="https://example.org">vínculo</a></p>',
  );
  await editor(page).getByText("Liga").click();
  // El cursor ya está en la negrita (la cinta la marca) antes de tomarla.
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Negrita", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Control+Shift+C");
  await expect(painter(page)).toHaveAttribute("aria-pressed", "true");
  await dragOver(page, 1, "Otro vínculo");
  const p1 = editor(page).locator("p").nth(1);
  await expect(p1.locator("strong")).toHaveText(["Otro ", "vínculo"]);
  await expect(p1.locator("a")).toHaveText("vínculo");
});

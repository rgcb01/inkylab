import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Separación con guion (ADR-0048): Disposición › Guiones. Parte las
 * palabras largas al final del renglón, en el idioma de la página.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function hyphenation(page: Page, option: string) {
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Guiones", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: option, exact: true }).click();
}

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Palabras largas: con guiones, alguna queda partida entre dos renglones. */
const LONG =
  "La termodinámica caracteriza transformaciones irreversibles; la incompresibilidad, la conductividad y la electromagnética interaccionan constantemente con la instrumentación. ".repeat(
    6,
  );

test("Guiones automáticos parte palabras; Sin guiones vuelve atrás", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, `<p>${LONG}</p>`);
  const para = editor(page).locator("p").first();
  /** Palabras cuyas letras caen en dos renglones (partidas con guion). */
  const split = () =>
    para.evaluate((p) => {
      const text = p.firstChild as Text;
      const range = document.createRange();
      const topAt = (i: number) => {
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        return Math.round(range.getBoundingClientRect().top);
      };
      let count = 0;
      for (let i = 1; i < text.data.length; i++)
        if (
          /\p{L}/u.test(text.data[i - 1]) &&
          /\p{L}/u.test(text.data[i]) &&
          topAt(i) > topAt(i - 1)
        )
          count++;
      return count;
    });
  // Sin guiones por omisión.
  await expect(para).toHaveCSS("hyphens", "manual");
  expect(await split()).toBe(0);
  await hyphenation(page, "Guiones automáticos");
  await expect(slot(page)).toHaveClass(/hyphenate/);
  await expect(para).toHaveCSS("hyphens", "auto");
  await expect.poll(split).toBeGreaterThan(0);
  await expect(page.getByText("Cambios sin guardar").first()).toBeVisible();
  // Marcado en el menú.
  await page.getByRole("tabpanel").getByRole("button", { name: "Guiones", exact: true }).click();
  await expect(
    page.getByRole("menuitemcheckbox", { name: "Guiones automáticos", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await hyphenation(page, "Sin guiones");
  await expect(para).toHaveCSS("hyphens", "manual");
  await expect.poll(split).toBe(0);
});

test("los títulos no se parten", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, `<h1>Termodinámica</h1><p>Texto.</p>`);
  await hyphenation(page, "Guiones automáticos");
  await expect(editor(page).locator("h1")).toHaveCSS("hyphens", "manual");
});

test("la paginación cuenta los renglones con guiones", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, Array.from({ length: 12 }, () => `<p>${LONG}</p>`).join(""));
  await hyphenation(page, "Guiones automáticos");
  // Cada hoja: el texto no se sale del área de texto de su hoja.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheets = [...document.querySelectorAll(".editor-slot.active .page-sheet")].map((s) =>
          s.getBoundingClientRect(),
        );
        const range = document.createRange();
        let worst = 0;
        for (const p of document.querySelectorAll(".editor-slot.active .tiptap p")) {
          range.selectNodeContents(p);
          for (const r of range.getClientRects()) {
            // Solo renglones (no los rellenos de corte de la paginación).
            if (r.height > 40) continue;
            const sheet = sheets.find((s) => r.top >= s.top - 1 && r.top < s.bottom);
            if (!sheet) continue;
            // 25,4 mm de margen inferior a 96 ppp: 96 px.
            worst = Math.max(worst, r.bottom - (sheet.bottom - 96));
          }
        }
        return worst;
      }),
    )
    .toBeLessThanOrEqual(1);
});

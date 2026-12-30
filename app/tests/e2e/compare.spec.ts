import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Comparar dos versiones (ADR-0085): Revisar › Comparar con otro `.engnb`
 * deja las diferencias como cambios marcados; aceptarlos da la otra
 * versión y rechazarlos, la de antes, sin renglones vacíos.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const ins = (page: Page) => editor(page).locator(".change-ins");
const del = (page: Page) => editor(page).locator(".change-del");

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function review(page: Page, name: string) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

async function compareWith(page: Page, title: string, content: string) {
  const chooser = page.waitForEvent("filechooser");
  await review(page, "Comparar");
  const file = await chooser;
  await file.setFiles({
    name: `${title}.engnb`,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 44, id: "x", title, content })),
  });
}

/** El texto de cada bloque, sin los renglones vacíos del final. */
const blocks = (page: Page) =>
  editor(page).evaluate((el) =>
    Array.from(el.querySelectorAll(":scope > h1, :scope > p"))
      .map((b) => (b.textContent ?? "").trim())
      .filter((t, i, all) => t || i < all.length - 1),
  );

const ORIGINAL =
  "<h1>Primera ley</h1><p>La energía no se crea ni se destruye.</p>" +
  "<p>Párrafo que se va.</p><p>Final.</p>";
const REVISED =
  "<h1>Primera ley</h1><p>La energía nunca se crea ni se destruye, solo se transforma.</p>" +
  "<p>Final.</p><p>Párrafo nuevo.</p>";

test("comparar marca lo que cambió palabra por palabra; aceptar da la otra versión", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, ORIGINAL);
  const before = await blocks(page);

  await compareWith(page, "Revisión de Ana", REVISED);
  await expect(page.getByText(/Comparado con «Revisión de Ana»/)).toBeVisible();
  // Palabra por palabra: «no» → «nunca»; «.» → «, solo se transforma».
  await expect(del(page).filter({ hasText: /^no$/ })).toHaveCount(1);
  await expect(ins(page).filter({ hasText: /^nunca$/ })).toHaveCount(1);
  // La palabra que solo cambió de puntuación no se marca.
  await expect(ins(page).filter({ hasText: /^, solo se transforma$/ })).toHaveCount(1);
  await expect(del(page).filter({ hasText: "Párrafo que se va." })).toHaveCount(1);
  await expect(ins(page).filter({ hasText: "Párrafo nuevo." })).toHaveCount(1);
  await expect(editor(page).getByText("Primera ley")).not.toHaveClass(/change/);
  await expect(ins(page).first()).toHaveAttribute("data-change-author", "Revisión de Ana");
  if (process.env.OUT) await editor(page).screenshot({ path: `${process.env.OUT}/compare.png` });

  await review(page, "Aceptar todos");
  await expect(ins(page)).toHaveCount(0);
  expect(await blocks(page)).toEqual([
    "Primera ley",
    "La energía nunca se crea ni se destruye, solo se transforma.",
    "Final.",
    "Párrafo nuevo.",
  ]);

  // Deshacer vuelve a las marcas; rechazar todos, al original sin huecos.
  await editor(page).press("Control+z");
  await expect(del(page).filter({ hasText: /^no$/ })).toHaveCount(1);
  await review(page, "Rechazar todos");
  expect(await blocks(page)).toEqual(before);
});

test("comparar con la misma versión lo dice; con cambios pendientes, pide resolverlos", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, ORIGINAL);
  await compareWith(page, "Copia", ORIGINAL);
  await expect(page.getByText("«Copia» es igual a este documento.")).toBeVisible();

  await compareWith(page, "Otra", REVISED);
  await expect(ins(page).first()).toBeVisible();
  await review(page, "Comparar");
  await expect(page.getByText(/Antes de comparar, acepta o rechaza/)).toBeVisible();
});

test("una ecuación en bloque que cambió se toma de la otra versión y se avisa", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  const eq = (latex: string) =>
    `<p>Antes.</p><div data-math-block data-math-id="e1" data-latex="${latex}"></div><p>Después.</p>`;
  await paste(page, eq("E=mc^2"));
  await compareWith(page, "Otra", eq("E=mc^3"));
  await expect(
    page.getByText(/1 ecuación, figura o tabla cambió y se tomó de la otra versión sin marca/),
  ).toBeVisible();
  await expect
    .poll(() =>
      editor(page).evaluate(
        (el) => (el.querySelector(".math-block-field") as HTMLElement & { value: string })?.value,
      ),
    )
    .toBe("E=mc^3");
});

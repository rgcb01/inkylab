import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Una transacción de fondo (paginación, ortografía) que llega entre el
 * cambio de selección del teclado (Mayús+Fin) y su `selectionchange` no
 * debe devolver la selección vieja.
 */

test.use({ viewport: { width: 1400, height: 900 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

test("Mayús+Fin no se pierde si la paginación mide en ese mismo cuadro", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const para = "Párrafo de relleno con suficiente texto para ocupar un renglón entero. ";
  const html =
    "<p>Intro.</p>" + Array.from({ length: 40 }, (_, i) => `<p>${i + 1}. ${para}</p>`).join("");
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  await expect(page.locator(".page-sheet").nth(1)).toBeAttached();
  await editor(page).locator("p").nth(1).click();
  const selected = await editor(page).evaluate(async (el) => {
    type View = {
      state: {
        doc: { child(i: number): { nodeSize: number } };
        selection: { empty: boolean; from: number; to: number };
        tr: { insertText(t: string, pos: number): unknown };
      };
      dispatch(tr: unknown): void;
    };
    const view = (el as unknown as { editor: { view: View } }).editor.view;
    // El cursor al principio del renglón (un párrafo de un solo renglón).
    const TextSel = (
      view.state.selection as unknown as { constructor: { create(d: unknown, p: number): unknown } }
    ).constructor;
    view.dispatch(
      (view.state.tr as unknown as { setSelection(s: unknown): unknown }).setSelection(
        TextSel.create(
          view.state.doc,
          view.state.doc.child(0).nodeSize + view.state.doc.child(1).nodeSize + 1,
        ),
      ),
    );
    await new Promise((r) => setTimeout(r, 300));
    // 1) En el cuadro siguiente, primero «Mayús+Fin» nativo...
    requestAnimationFrame(() => {
      getSelection()!.modify("extend", "forward", "lineboundary");
    });
    // 2) ...y luego la medición de la paginación, que cambia los cortes
    //    (texto nuevo al principio empuja un párrafo a la hoja siguiente).
    const first = view.state.doc.child(0).nodeSize;
    view.dispatch(view.state.tr.insertText(" Texto que empuja. ".repeat(60), first - 1));
    for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 100));
    const { from, to } = view.state.selection;
    return { dom: getSelection()!.toString().length, state: to - from };
  });
  expect(selected.dom).toBeGreaterThan(20);
  expect(selected.state).toBe(selected.dom);
});

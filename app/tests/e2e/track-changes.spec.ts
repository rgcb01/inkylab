import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Control de cambios (ADR-0031): Revisar › Control de cambios. Con el
 * seguimiento activo, lo escrito queda como insertado y lo borrado
 * tachado; después se acepta o se rechaza.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const ins = (page: Page) => editor(page).locator(".change-ins");
const del = (page: Page) => editor(page).locator(".change-del");
const para = (page: Page) => editor(page).locator("p").first();

async function newDoc(page: Page, html: string) {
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

async function review(page: Page, name: string) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

/** Cursor justo después de `word` (o selección de la palabra). */
async function caretAfter(page: Page, word: string, select = false) {
  await editor(page).focus();
  await editor(page).evaluate(
    (root, [w, sel]) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = (n as Text).data.indexOf(w as string);
        if (i < 0) continue;
        const range = document.createRange();
        range.setStart(n, sel ? i : i + (w as string).length);
        range.setEnd(n, i + (w as string).length);
        const s = window.getSelection()!;
        s.removeAllRanges();
        s.addRange(range);
        return;
      }
      throw new Error(`no está: ${w}`);
    },
    [word, select] as const,
  );
  await page.waitForTimeout(150);
}

async function trackOn(page: Page) {
  await review(page, "Control de cambios");
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Control de cambios", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await editor(page).focus();
}

test("con el control activo, lo escrito queda insertado y lo borrado tachado", async ({ page }) => {
  await newDoc(page, "<p>La presión es alta.</p>");
  await trackOn(page);
  await caretAfter(page, "presión");
  await page.keyboard.type(" absoluta");
  await expect(ins(page)).toHaveText(" absoluta");
  // Retroceso sobre texto original: queda tachado y el cursor pasa antes.
  await caretAfter(page, "alta");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(del(page)).toHaveText("ta");
  await expect(para(page)).toHaveText("La presión absoluta es alta.");
  // Lo que sigue se escribe antes de lo tachado.
  await page.keyboard.type("go");
  await expect(para(page)).toHaveText("La presión absoluta es algota.");
  await expect(ins(page)).toHaveText([" absoluta", "go"]);
  // Borrar lo que uno mismo insertó lo quita de verdad.
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(ins(page)).toHaveText([" absoluta"]);
  await expect(para(page)).toHaveText("La presión absoluta es alta.");
  // Quién y cuándo, al pasar el ratón.
  await expect(ins(page).first()).toHaveAttribute("title", /^Insertado por Autor/);
  await expect(del(page)).toHaveAttribute("title", /^Eliminado por Autor/);
});

test("reemplazar una palabra seleccionada: la vieja tachada y la nueva insertada", async ({
  page,
}) => {
  await newDoc(page, "<p>El calor específico es constante.</p>");
  await trackOn(page);
  await caretAfter(page, "constante", true);
  await page.keyboard.type("variable");
  await expect(del(page)).toHaveText("constante");
  await expect(ins(page)).toHaveText("variable");
  await expect(para(page)).toHaveText("El calor específico es constantevariable.");
  // Supr: lo tachado queda y el cursor pasa después.
  await caretAfter(page, "El", false);
  await page.keyboard.press("Delete");
  await expect(del(page).first()).toHaveText(" ");
});

test("aceptar y rechazar uno por uno, y todos; con el control apagado nada se marca", async ({
  page,
}) => {
  await newDoc(page, "<p>Uno dos tres.</p>");
  await trackOn(page);
  await caretAfter(page, "Uno");
  await page.keyboard.type(" y medio");
  await caretAfter(page, "dos", true);
  await page.keyboard.press("Backspace");
  await caretAfter(page, "tres");
  await page.keyboard.type(" cuatro");
  await expect(ins(page)).toHaveCount(2);
  await expect(del(page)).toHaveCount(1);

  // Aceptar la primera inserción: queda como texto normal.
  await caretAfter(page, "medio");
  await review(page, "Aceptar");
  await expect(ins(page)).toHaveText([" cuatro"]);
  await expect(para(page)).toContainText("Uno y medio");
  // …y la selección pasa al cambio siguiente (la eliminación).
  await review(page, "Rechazar");
  await expect(del(page)).toHaveCount(0);
  await expect(para(page)).toHaveText("Uno y medio dos tres cuatro.");
  // Rechazar todos: la inserción que queda se va.
  await review(page, "Rechazar todos");
  await expect(page.getByText("Se rechazó un cambio.")).toBeVisible();
  await expect(para(page)).toHaveText("Uno y medio dos tres.");
  // Un solo Deshacer devuelve lo rechazado.
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(ins(page)).toHaveText([" cuatro"]);

  // Apagar el control (Ctrl+Mayús+E): escribir ya no marca.
  await page.keyboard.press("Control+Shift+E");
  await expect(page.getByText("Control de cambios desactivado.")).toBeVisible();
  await caretAfter(page, "Uno");
  await page.keyboard.type("!");
  await expect(ins(page)).toHaveCount(1);
  await review(page, "Aceptar todos");
  await expect(ins(page)).toHaveCount(0);
  await expect(para(page)).toHaveText("Uno! y medio dos tres cuatro.");
});

test("deshacer quita el cambio y su marca de una vez", async ({ page }) => {
  await newDoc(page, "<p>Masa constante.</p>");
  await trackOn(page);
  await caretAfter(page, "Masa");
  // Separado de lo pegado en el historial.
  await page.waitForTimeout(700);
  await page.keyboard.press("Backspace");
  await expect(del(page)).toHaveText("a");
  await page.keyboard.press("Control+z");
  await expect(del(page)).toHaveCount(0);
  await expect(para(page)).toHaveText("Masa constante.");
});

test("Anterior y Siguiente recorren los cambios; Revisar no tiene violaciones de accesibilidad", async ({
  page,
}) => {
  await newDoc(page, "<p>Alfa beta gama.</p>");
  await trackOn(page);
  await caretAfter(page, "Alfa");
  await page.keyboard.type("1");
  await caretAfter(page, "gama");
  await page.keyboard.type("3");
  await caretAfter(page, "Alfa");
  await review(page, "Cambio siguiente");
  const selected = () => page.evaluate(() => window.getSelection()?.toString());
  await expect.poll(selected).toBe("3");
  await review(page, "Cambio siguiente");
  await expect.poll(selected).toBe("1");
  await review(page, "Cambio anterior");
  await expect.poll(selected).toBe("3");
  const results = await new AxeBuilder({ page }).include('[role="tabpanel"]').analyze();
  expect(results.violations).toEqual([]);
});

test("borrar entre dos párrafos los deja como estaban, tachados; pegar se marca como insertado", async ({
  page,
}) => {
  await newDoc(
    page,
    `<p>Primer párrafo con <span data-math-inline data-latex="x^2"></span> final.</p><p>Segundo párrafo aquí.</p>`,
  );
  await trackOn(page);
  // De «con» hasta «Segundo».
  await editor(page).evaluate((root) => {
    const texts: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
    const a = texts.find((t) => t.data.includes("con"))!;
    const b = texts.find((t) => t.data.includes("Segundo"))!;
    const range = document.createRange();
    range.setStart(a, a.data.indexOf("con"));
    range.setEnd(b, b.data.indexOf("Segundo") + "Segundo".length);
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.addRange(range);
  });
  await page.waitForTimeout(150);
  await page.keyboard.press("Delete");
  await expect(editor(page).locator("p")).toHaveCount(2);
  await expect(editor(page).locator("p").nth(0)).toHaveText("Primer párrafo con x2 final.");
  await expect(editor(page).locator("p").nth(1)).toHaveText("Segundo párrafo aquí.");
  await expect(
    editor(page).locator(".change-del math-field, .change-del [data-math-inline]"),
  ).not.toHaveCount(0);
  // Aceptar todos: queda el texto unido, sin la ecuación.
  await review(page, "Aceptar todos");
  await expect(editor(page).locator("p")).toHaveCount(1);
  await expect(editor(page).locator("p")).toHaveText("Primer párrafo  párrafo aquí.");
  await expect(editor(page).locator("math-field")).toHaveCount(0);

  // Pegar con el control activo: lo pegado queda insertado.
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/html", "<span>PEGADO</span>");
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(ins(page)).toHaveText("PEGADO");
});

test("cambios de formato: se marcan, se rechazan al formato de antes y se aceptan", async ({
  page,
}) => {
  await newDoc(page, "<p>Uno <em>dos</em> tres.</p>");
  await trackOn(page);
  const fmt = editor(page).locator(".change-fmt");
  // Negrita a «tres»: cambio de formato, con quién y cuándo.
  await caretAfter(page, "tres", true);
  await page.keyboard.press("Control+b");
  await expect(fmt).toHaveText("tres");
  await expect(fmt).toHaveAttribute("title", /^Formato cambiado por Autor/);
  await expect(editor(page).locator("strong")).toHaveText("tres");
  // Quitarla otra vez: vuelve a ser el formato de antes, ya no es cambio.
  await page.keyboard.press("Control+b");
  await expect(fmt).toHaveCount(0);
  // Quitar la cursiva a «dos» y rechazar: vuelve la cursiva.
  await caretAfter(page, "dos", true);
  await page.keyboard.press("Control+i");
  await expect(editor(page).locator("em")).toHaveCount(0);
  await expect(fmt).toHaveText("dos");
  await review(page, "Rechazar");
  await expect(fmt).toHaveCount(0);
  await expect(editor(page).locator("em")).toHaveText("dos");
  // Negrita a «Uno» y aceptar: queda la negrita, sin marca.
  await caretAfter(page, "Uno", true);
  await page.keyboard.press("Control+b");
  await review(page, "Aceptar");
  await expect(fmt).toHaveCount(0);
  await expect(editor(page).locator("strong")).toHaveText("Uno");
  // Lo escrito con el control activo ya es inserción: su formato no se marca aparte.
  await caretAfter(page, "tres.");
  await page.keyboard.type(" cuatro");
  await caretAfter(page, "cuatro", true);
  await page.keyboard.press("Control+b");
  await expect(fmt).toHaveCount(0);
  // Un solo cambio, en dos tramos (la negrita parte el texto).
  await expect(ins(page)).toHaveText([" ", "cuatro"]);
  const ids = await ins(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-change-id")),
  );
  expect(new Set(ids).size).toBe(1);
});

test("Mostrar: con marcas, final y original (solo la vista)", async ({ page }) => {
  await newDoc(
    page,
    `<p>La presión <span class="change-ins" data-change-id="i1" data-change-author="Ana">absoluta </span>es <span class="change-del" data-change-id="d1" data-change-author="Luis">muy </span>alta.</p>`,
  );
  const show = async (name: string) => {
    await page.getByRole("tab", { name: "Revisar", exact: true }).click();
    await page.getByRole("tabpanel").getByRole("button", { name: "Mostrar", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name, exact: true }).click();
  };
  await show("Final");
  await expect(del(page)).toBeHidden();
  await expect(ins(page)).toBeVisible();
  await expect(ins(page)).toHaveCSS("text-decoration-line", "none");
  await show("Original");
  await expect(ins(page)).toBeHidden();
  await expect(del(page)).toBeVisible();
  await expect(del(page)).toHaveCSS("text-decoration-line", "none");
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Mostrar", exact: true }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Original", exact: true })).toBeChecked();
  await page.keyboard.press("Escape");
  await show("Con marcas");
  await expect(ins(page)).toBeVisible();
  await expect(del(page)).toHaveCSS("text-decoration-line", "line-through");
  // El documento no cambió.
  await expect(ins(page)).toHaveCount(1);
  await expect(del(page)).toHaveCount(1);
});

// ─── Bloques: ecuaciones, figuras, código (ADR-0094) ─────────────────────

const mathValue = (page: Page) =>
  editor(page).evaluate(
    (el) => (el.querySelector(".math-block-field") as HTMLElement & { value: string })?.value,
  );
const blockMark = (page: Page, kind: string) => editor(page).locator(`.block-change-${kind}`);
/** Escribe en el campo de la ecuación como lo hace MathLive al teclear. */
const setLatex = (page: Page, latex: string) =>
  editor(page)
    .locator("math-field.math-block-field")
    .first()
    .evaluate((el, value) => {
      (el as unknown as { value: string }).value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, latex);

test("editar una ecuación o un bloque de código con el control activo los marca «Cambió»", async ({
  page,
}) => {
  await newDoc(
    page,
    `<p>Antes.</p><div data-math-block data-math-id="e1" data-latex="E=mc^2"></div>` +
      `<p>Medio.</p><pre><code>T = 25</code></pre><p>Después.</p>`,
  );
  await trackOn(page);
  // La ecuación: escribir en su campo.
  await setLatex(page, "E=mc^2+1");
  await expect.poll(() => mathValue(page)).toBe("E=mc^2+1");
  await expect(blockMark(page, "replace")).toHaveCount(1);
  await expect(blockMark(page, "replace")).toHaveAttribute("data-block-change-label", "Cambió");
  // Seguir escribiendo no hace otro cambio.
  await setLatex(page, "E=mc^2+10");
  await expect.poll(() => mathValue(page)).toBe("E=mc^2+10");
  await expect(blockMark(page, "replace")).toHaveCount(1);

  // El código: el texto no admite marcas; el bloque entero queda cambiado.
  await caretAfter(page, "T = 25");
  await page.keyboard.type("0");
  await expect(blockMark(page, "replace")).toHaveCount(2);
  await expect(editor(page).locator("pre")).toHaveText("T = 250");
  // Volver a como estaba ya no es un cambio.
  await page.keyboard.press("Backspace");
  await expect(editor(page).locator("pre")).toHaveText("T = 25");
  await expect(blockMark(page, "replace")).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await expect(editor(page).locator("pre")).toHaveText("T = 2");
  await expect(blockMark(page, "replace")).toHaveCount(2);

  // Rechazar todos: la ecuación y el código de antes.
  await review(page, "Rechazar todos");
  await expect(editor(page).locator(".block-change")).toHaveCount(0);
  await expect.poll(() => mathValue(page)).toBe("E=mc^2");
  await expect(editor(page).locator("pre")).toHaveText("T = 25");
  // Deshacer y aceptar: se quedan los nuevos.
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator(".block-change")).toHaveCount(2);
  await review(page, "Aceptar todos");
  await expect(editor(page).locator(".block-change")).toHaveCount(0);
  await expect.poll(() => mathValue(page)).toBe("E=mc^2+10");
  await expect(editor(page).locator("pre")).toHaveText("T = 2");
});

test("borrar una ecuación la deja tachada; una pegada queda agregada", async ({ page }) => {
  const eq = (id: string, latex: string) =>
    `<div data-math-block data-math-id="${id}" data-latex="${latex}"></div>`;
  await newDoc(page, `<p>Antes.</p>${eq("e1", "E=mc^2")}<p>Después.</p>`);
  await trackOn(page);
  // Retroceso al principio de «Después.»: la ecuación queda tachada y el
  // cursor pasa antes de ella, como con el texto.
  await caretAfter(page, "Después", false);
  await page.keyboard.press("Home");
  await page.keyboard.press("Backspace");
  await expect(blockMark(page, "deletion")).toHaveCount(1);
  await page.keyboard.type("!");
  await expect(editor(page).locator("p").first()).toHaveText("Antes.!");
  await page.keyboard.press("Backspace");
  await expect(blockMark(page, "deletion")).toHaveAttribute("data-block-change-label", /Quitad/);
  await expect.poll(() => mathValue(page)).toBe("E=mc^2");
  await expect(editor(page).locator("p")).toHaveText(["Antes.", "Después."]);

  // Pegar otra ecuación: agregada.
  await caretAfter(page, "Después.");
  await editor(page).evaluate(
    (el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    },
    eq("e2", "F=ma"),
  );
  await expect(blockMark(page, "insertion")).toHaveCount(1);

  // En Revisar salen los dos; aceptar todos: se va la borrada, se queda la nueva.
  await review(page, "Aceptar todos");
  await expect(editor(page).locator(".block-change")).toHaveCount(0);
  await expect(editor(page).locator(".math-block-field")).toHaveCount(1);
  await expect.poll(() => mathValue(page)).toBe("F=ma");
});

test("mover una forma de un diagrama con el control activo marca el diagrama; rechazar lo devuelve", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  const shape = editor(page).locator(".diagram-block rect.diagram-shape").first();
  await shape.click();
  const x = page
    .getByRole("complementary", { name: "Propiedades del documento" })
    .locator("#inspector-diagram-x");
  const x0 = await x.inputValue();
  await trackOn(page);
  await shape.click();

  // Dos cambios seguidos en el Inspector: un solo cambio de bloque.
  await x.fill(String(Number(x0) + 40));
  await x.press("Tab");
  await expect(blockMark(page, "replace")).toHaveCount(1);
  await x.fill(String(Number(x0) + 80));
  await x.press("Tab");
  await expect(blockMark(page, "replace")).toHaveCount(1);
  // Devolverla a su lugar: ya no hay cambio.
  await x.fill(x0);
  await x.press("Tab");
  await expect(editor(page).locator(".block-change")).toHaveCount(0);

  // Arrastrarla (muchos pasos): cambiado; rechazar la devuelve.
  const box = (await shape.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 8 });
  await page.mouse.up();
  await expect(blockMark(page, "replace")).toHaveCount(1);
  await expect(blockMark(page, "replace")).toHaveAttribute("title", /^Cambiado por Autor, /);
  await review(page, "Rechazar todos");
  await expect(editor(page).locator(".block-change")).toHaveCount(0);
  await shape.click();
  await expect(x).toHaveValue(x0);
});

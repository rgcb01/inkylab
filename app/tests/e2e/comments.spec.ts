import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Comentarios (ADR-0027): Revisar › Comentarios. El texto comentado se
 * resalta, el comentario se escribe en el Inspector y la lista está en el
 * panel de navegación. No se imprimen.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const marks = (page: Page) => editor(page).locator(".comment-mark");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const commentBox = (page: Page) => inspector(page).locator("#inspector-comment-text");
const navList = (page: Page) => page.locator(".comment-list");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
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

async function review(page: Page, name: string) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

/** Pone el cursor dentro de una palabra del documento (en su segunda
    letra): un clic en el texto cae en el centro del párrafo, no en ella. */
async function caretIn(page: Page, word: string) {
  await editor(page).focus();
  await editor(page).evaluate((root, w) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = (n as Text).data.indexOf(w);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i + 1);
      range.collapse(true);
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    throw new Error(`no está: ${w}`);
  }, word);
  await page.waitForTimeout(150);
}

test("comentar una palabra: resalta, se escribe en el Inspector y sale en la lista", async ({
  page,
}) => {
  await newDoc(page);
  await paste(page, "<p>La entalpía de un gas ideal depende solo de la temperatura.</p>");
  await caretIn(page, "entalpía");
  await review(page, "Nuevo comentario");
  await expect(marks(page)).toHaveCount(1);
  await expect(marks(page)).toHaveText(/entalp/);
  // El cursor pasa al Inspector para escribir.
  await expect(commentBox(page)).toBeFocused();
  await page.keyboard.type("¿Definir antes?");
  await expect(navList(page).locator(".comment-text")).toHaveText("¿Definir antes?");
  await expect(navList(page).locator(".comment-quote")).toContainText("entalp");
  await expect(navList(page).locator(".comment-author")).toHaveText("Autor");
  // Se deshace como cualquier edición, antes de deshacer el texto pegado.
  await editor(page).focus();
  for (let i = 0; i < 3 && (await marks(page).count()) > 0; i++) {
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(100);
  }
  await expect(marks(page)).toHaveCount(0);
  await expect(editor(page).locator("p")).toHaveText(
    "La entalpía de un gas ideal depende solo de la temperatura.",
  );
});

test("con selección comenta lo seleccionado; Ctrl+Alt+M hace lo mismo", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Primera ley de la termodinámica.</p>");
  await caretIn(page, "Primera");
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.press("Control+Alt+m");
  await expect(marks(page)).toHaveText("Primera ley de la termodinámica.");
  await expect(commentBox(page)).toBeFocused();
});

test("anterior, siguiente, resolver y eliminar", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Uno dos tres cuatro.</p>");
  for (const w of ["Uno", "tres"]) {
    await caretIn(page, w);
    await review(page, "Nuevo comentario");
    await page.keyboard.type(`nota ${w}`);
  }
  await expect(navList(page).locator("li")).toHaveCount(2);
  await caretIn(page, "cuatro");
  await review(page, "Anterior");
  await expect(commentBox(page)).toHaveValue("nota tres");
  await review(page, "Anterior");
  await expect(commentBox(page)).toHaveValue("nota Uno");
  await review(page, "Siguiente");
  await expect(commentBox(page)).toHaveValue("nota tres");

  // Resolver: se ve tenue y sigue en la lista.
  await inspector(page).getByRole("checkbox", { name: "Resuelto" }).check();
  await expect(editor(page).locator(".comment-resolved")).toHaveCount(1);
  await expect(navList(page).locator(".comment-item.resolved")).toHaveCount(1);

  // Eliminar deja el texto.
  await review(page, "Eliminar comentario");
  await expect(marks(page)).toHaveCount(1);
  await expect(editor(page).locator("p")).toHaveText("Uno dos tres cuatro.");
  await expect(navList(page).locator("li")).toHaveCount(1);
});

test("un clic en la lista lleva al comentario", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Arriba.</p>${"<p>Relleno.</p>".repeat(40)}<p>Abajo <span data-comment-id="c1" data-comment-text="revisar unidades" data-comment-author="Ana">aquí</span>.</p>`,
  );
  await caretIn(page, "Arriba.");
  await navList(page)
    .getByRole("button", { name: /revisar unidades/ })
    .click();
  await expect(commentBox(page)).toHaveValue("revisar unidades");
  await expect(inspector(page)).toContainText("Ana");
  await expect(editor(page).locator(".comment-active")).toBeInViewport();
});

test("copiar texto comentado no duplica el comentario", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Texto <span data-comment-id="c1" data-comment-text="uno">comentado</span>.</p>`,
  );
  await expect(navList(page).locator("li")).toHaveCount(1);
  // Pegar otra vez el mismo HTML (como copiar y pegar en el documento).
  await page.keyboard.press("Control+End");
  await paste(page, `<p>Otra <span data-comment-id="c1" data-comment-text="uno">copia</span>.</p>`);
  await expect(editor(page)).toContainText("copia");
  await expect(marks(page)).toHaveCount(1);
  await expect(navList(page).locator("li")).toHaveCount(1);
});

test("el nombre de Configuración firma los comentarios nuevos", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("scientific-ink.commentAuthor", "R. García"));
  await newDoc(page);
  await paste(page, "<p>Calor específico.</p>");
  await caretIn(page, "Calor");
  await review(page, "Nuevo comentario");
  await expect(inspector(page)).toContainText("R. García");
  await expect(navList(page).locator(".comment-author")).toHaveText("R. García");
});

test("los comentarios no se imprimen", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Texto <span data-comment-id="c1" data-comment-text="uno">marcado</span>.</p>`,
  );
  await expect(marks(page)).toHaveCount(1);
  await page.emulateMedia({ media: "print" });
  await expect(marks(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(marks(page)).toHaveCSS("border-bottom-style", "none");
});

test("accesibilidad: resaltado, Inspector y lista sin violaciones", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Texto <span data-comment-id="c1" data-comment-text="uno">marcado</span>.</p>`,
  );
  await caretIn(page, "marcado");
  await expect(commentBox(page)).toBeVisible();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".comment-list")
    .include("[aria-label='Propiedades del documento']")
    .analyze();
  expect(results.violations).toEqual([]);
});

test("responder un comentario: hilo en el Inspector, conteo en la lista, deshacer (ADR-0092)", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    '<p>La <span data-comment-id="c1" data-comment-text="¿Definir antes?" data-comment-author="Ana" data-comment-date="2026-12-20T10:00:00.000Z">entalpía</span> importa.</p>',
  );
  await caretIn(page, "entalpía");
  await review(page, "Responder");
  const replyBox = inspector(page).locator("#inspector-comment-reply");
  await expect(replyBox).toBeFocused();
  await page.keyboard.type("Sí, en el capítulo 1");
  await page.keyboard.press("Control+Enter");
  await expect(replyBox).toHaveValue("");
  // Ctrl+Enter en el cuadro no es salto de página en el documento.
  await expect(editor(page).locator(".page-break")).toHaveCount(0);
  const reply = inspector(page).getByRole("textbox", { name: /^Respuesta 1, de / });
  await expect(reply).toHaveValue("Sí, en el capítulo 1");
  await expect(navList(page).locator(".comment-author")).toHaveText("Ana · 1 respuesta");

  // Otra respuesta con el botón; editar la primera al salir del campo.
  await replyBox.fill("Gracias");
  await inspector(page).getByRole("button", { name: "Responder", exact: true }).click();
  await expect(navList(page).locator(".comment-author")).toHaveText("Ana · 2 respuestas");
  await reply.fill("Sí, en la sección 1.2");
  await replyBox.focus();
  const saved = () =>
    marks(page)
      .first()
      .evaluate((el) =>
        (JSON.parse(el.getAttribute("data-comment-replies") ?? "[]") as { text: string }[]).map(
          (r) => r.text,
        ),
      );
  await expect.poll(saved).toEqual(["Sí, en la sección 1.2", "Gracias"]);

  expect(
    (await new AxeBuilder({ page }).include('[aria-label="Propiedades del documento"]').analyze())
      .violations,
  ).toEqual([]);

  // Borrar una respuesta; deshacer la devuelve.
  await inspector(page).getByRole("button", { name: "Borrar respuesta" }).nth(1).click();
  await expect.poll(saved).toEqual(["Sí, en la sección 1.2"]);
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect.poll(saved).toEqual(["Sí, en la sección 1.2", "Gracias"]);
  // Resolver el comentario resuelve el hilo.
  await caretIn(page, "entalpía");
  await inspector(page).getByRole("checkbox", { name: "Resuelto" }).check();
  await expect(navList(page).locator(".comment-author")).toHaveText(
    "Ana · 2 respuestas · Resuelto",
  );
});

import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Revisión ortográfica (ADR-0025): diccionario es-MX incluido en la app,
 * sin red; subrayado en el texto, sugerencias en un menú (clic derecho,
 * tecla Menú o F7) y la pestaña Revisar de la cinta.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const errors = (page: Page) => editor(page).locator(".spell-error");
const menu = (page: Page) => page.getByTestId("spell-menu");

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

test("marca la palabra mal escrita y la corrige desde el menú del clic derecho", async ({
  page,
}) => {
  await newDoc(page);
  await paste(page, "<p>La ecuasión de estado relaciona presión y temperatura.</p>");
  await expect(errors(page)).toHaveCount(1);
  await expect(errors(page)).toHaveText("ecuasión");
  await expect(errors(page)).toHaveAttribute("aria-invalid", "spelling");
  await errors(page).click({ button: "right" });
  await expect(menu(page)).toBeVisible();
  const suggestion = menu(page).getByRole("menuitem", { name: "ecuación", exact: true });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(menu(page)).toBeHidden();
  await expect(editor(page).locator("p").first()).toHaveText(
    "La ecuación de estado relaciona presión y temperatura.",
  );
  await expect(errors(page)).toHaveCount(0);
  // La corrección se deshace como cualquier edición.
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("p").first()).toContainText("ecuasión");
});

test("el vocabulario técnico, las variables, las siglas y las ecuaciones no se marcan", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    "<p>El proceso adiabático e isentrópico de un fasor trifásico; la exergía en kPa y kJ; " +
      "la variable x vale 3er orden en x2; el SI y la NASA; Reynolds y Nusselt; " +
      "<code>ecuasion</code>.</p><p>Una palabra mal: termodinamica.</p>",
  );
  await expect(errors(page)).toHaveCount(1);
  await expect(errors(page)).toHaveText("termodinamica");
});

test("la palabra que se está escribiendo no se marca hasta salir de ella", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("La ecuasión");
  // Primero se carga el diccionario; con el cursor al final no se marca.
  await page.waitForTimeout(1500);
  await expect(errors(page)).toHaveCount(0);
  await page.keyboard.type(" de estado");
  await expect(errors(page)).toHaveCount(1);
  await expect(errors(page)).toHaveText("ecuasión");
});

test("F7 va al siguiente error y el menú se maneja con teclado", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Primer herror y segundo hejemplo del texto.</p>");
  await expect(errors(page)).toHaveCount(2);
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("F7");
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole("menu")).toBeFocused();
  await expect(menu(page).getByRole("menuitem", { name: "error", exact: true })).toBeVisible();
  // Escape cierra y devuelve el foco al documento, con la palabra
  // seleccionada.
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(editor(page)).toBeFocused();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("herror");
  // F7 otra vez: el siguiente error; Enter elige la primera sugerencia.
  await page.keyboard.press("F7");
  const first = menu(page).getByRole("menuitem").first();
  await expect(first).toHaveText("ejemplo");
  await expect(menu(page).getByRole("menu")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeHidden();
  await expect(editor(page).locator("p").first()).toHaveText(
    "Primer herror y segundo ejemplo del texto.",
  );
  await expect(errors(page)).toHaveCount(1);
});

test("«Agregar al diccionario» y «Omitir todo»; lo agregado se recuerda", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>El termoflujo y el pseudovalor del termoflujo.</p>");
  await expect(errors(page)).toHaveCount(3);
  await errors(page).first().click({ button: "right" });
  await menu(page).getByRole("menuitem", { name: "Agregar al diccionario" }).click();
  await expect(errors(page)).toHaveCount(1);
  await expect(errors(page)).toHaveText("pseudovalor");
  await errors(page).click({ button: "right" });
  await menu(page).getByRole("menuitem", { name: "Omitir todo" }).click();
  await expect(errors(page)).toHaveCount(0);
  // Al volver a abrir la app, lo agregado sigue; lo omitido, no.
  await page.reload();
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, "<p>El termoflujo y el pseudovalor.</p>");
  await expect(errors(page)).toHaveCount(1);
  await expect(errors(page)).toHaveText("pseudovalor");
});

test("la pestaña Revisar apaga y prende la revisión, y se recuerda", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Un herror.</p>");
  await expect(errors(page)).toHaveCount(1);
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  const toggle = page.getByRole("tabpanel").getByRole("button", { name: "Ortografía" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(errors(page)).toHaveCount(0);
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Siguiente error" }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, "<p>Un herror.</p>");
  await page.waitForTimeout(1500);
  await expect(errors(page)).toHaveCount(0);
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Ortografía" }).click();
  await expect(errors(page)).toHaveCount(1);
});

test("el diccionario viene con la app: ninguna petición sale del equipo", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") outside.push(r.url());
  });
  await newDoc(page);
  await paste(page, "<p>Un herror.</p>");
  await expect(errors(page)).toHaveCount(1);
  expect(outside).toEqual([]);
});

test("el subrayado no sale al imprimir", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Un herror.</p>");
  await expect(errors(page)).toHaveCount(1);
  await page.emulateMedia({ media: "print" });
  await expect(errors(page)).toHaveCSS("text-decoration-line", "none");
});

test("accesibilidad: subrayado y menú sin violaciones", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Un herror en el texto.</p>");
  await expect(errors(page)).toHaveCount(1);
  await errors(page).click({ button: "right" });
  await expect(menu(page).getByRole("menuitem", { name: "error", exact: true })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("[data-testid=spell-menu]")
    .analyze();
  expect(results.violations).toEqual([]);
  await slot(page).click({ position: { x: 5, y: 5 } });
});

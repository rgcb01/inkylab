import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { TABLE_TAB, newDocument, setRibbonDisplay } from "./ribbonTestUtils";

/**
 * Teclas de acceso de la cinta (docs/RIBBON_SPEC.md §Teclas de acceso):
 * Alt muestra las letras de las pestañas; la letra de una pestaña muestra
 * las de sus comandos; la de un comando lo ejecuta. El foco no se mueve.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const panel = (page: Page) => page.getByRole("tabpanel");
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const layer = (page: Page) => page.getByTestId("keytips");
const badges = (page: Page) => page.locator("[data-testid=keytips] .keytip");
const badge = (page: Page, key: string) =>
  page.locator(`[data-testid=keytips] [data-key="${key}"]`);

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("Alt muestra las letras de pestañas, Archivo y acceso rápido; Alt otra vez las oculta", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Hola");
  await page.keyboard.press("Alt");
  for (const key of ["A", "I", "N", "D", "R", "M", "S", "V", "1", "2", "3"])
    await expect(badge(page, key)).toBeVisible();
  await expect(badges(page)).toHaveCount(11);
  // El foco no se movió y los nombres accesibles no cambian.
  await expect(editor(page)).toBeFocused();
  await expect(tab(page, "Inicio")).toBeVisible();

  await page.keyboard.press("Alt");
  await expect(badges(page)).toHaveCount(0);
  await page.keyboard.type(" mundo");
  await expect(editor(page)).toHaveText("Hola mundo");
});

test("Alt, N, S inserta un salto de página sin escribir letras en la página", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("Uno");
  await page.keyboard.press("Alt");
  await page.keyboard.press("n");
  await expect(tab(page, "Insertar")).toHaveAttribute("aria-selected", "true");
  // Letras de Insertar (asignadas por datos, estables).
  const expected: Record<string, string> = {
    Ecuación: "E",
    "Ecuación en bloque": "B",
    Tabla: "T",
    // "Capítulo nuevo" (ADR-0008) se procesa antes en la misma pestaña y
    // se queda con "C"; "Cálculo" cae a su siguiente letra disponible.
    "Capítulo nuevo": "C",
    Cálculo: "A",
    "Salto de página": "S",
  };
  for (const [name, key] of Object.entries(expected))
    await expect(panel(page).getByRole("button", { name, exact: true })).toHaveAttribute(
      "data-keytip",
      key,
    );
  await expect(badge(page, "S")).toBeVisible();

  await page.keyboard.press("s");
  await expect(badges(page)).toHaveCount(0);
  await expect(editor(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(1);
  await expect(editor(page)).toBeFocused();
  await expect(editor(page).locator("p").first()).toHaveText("Uno");
});

test("Alt+I va directo a Inicio; el 2 aplica Título 2", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("Sección");
  await tab(page, "Vista").click();
  await editor(page).click();
  await page.keyboard.press("Alt+i");
  await expect(tab(page, "Inicio")).toHaveAttribute("aria-selected", "true");
  await expect(badge(page, "2")).toBeVisible();
  await page.keyboard.press("2");
  await expect(editor(page).locator("h2")).toHaveText("Sección");
  await expect(badges(page)).toHaveCount(0);
});

test("la letra de un comando es la de su atajo cuando lo tiene (Negrita, Ctrl+B → B)", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.press("Alt");
  await page.keyboard.press("i");
  const expected: Record<string, string> = {
    Deshacer: "Z",
    Negrita: "B",
    Cursiva: "I",
    Subrayado: "U",
  };
  for (const [name, key] of Object.entries(expected))
    await expect(panel(page).getByRole("button", { name, exact: true })).toHaveAttribute(
      "data-keytip",
      key,
    );
  await page.keyboard.press("b");
  await page.keyboard.type("negrita");
  await expect(editor(page).locator("strong")).toHaveText("negrita");
});

test("Escape retrocede un nivel; una letra sin destino no se escribe", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.press("Alt");
  await page.keyboard.press("q"); // no hay pestaña Q
  await expect(badge(page, "I")).toBeVisible();
  await page.keyboard.press("v");
  await expect(tab(page, "Vista")).toHaveAttribute("aria-selected", "true");
  await expect(layer(page)).toHaveAttribute("data-level", "commands"); // las de Vista

  await page.keyboard.press("Escape");
  await expect(layer(page)).toHaveAttribute("data-level", "tabs");
  await page.keyboard.press("Escape");
  await expect(badges(page)).toHaveCount(0);
  await page.keyboard.type("x");
  await expect(editor(page)).toHaveText("x");
});

test("otra tecla (flecha) sale del modo y actúa normalmente; un clic también", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("ab");
  await page.keyboard.press("Alt");
  await expect(badges(page)).not.toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(badges(page)).toHaveCount(0);
  await page.keyboard.type("X");
  await expect(editor(page)).toHaveText("aXb");

  await page.keyboard.press("Alt");
  await expect(badges(page)).not.toHaveCount(0);
  await editor(page).click();
  await expect(badges(page)).toHaveCount(0);
});

test("Ctrl+Alt (AltGr) no muestra las letras", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.down("Control");
  await page.keyboard.down("Alt");
  await page.keyboard.up("Alt");
  await page.keyboard.up("Control");
  await expect(badges(page)).toHaveCount(0);
});

test("los comandos deshabilitados se marcan y su letra no hace nada", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.keyboard.press("Alt");
  await page.keyboard.press("i");
  const bold = panel(page).getByRole("button", { name: "Negrita", exact: true });
  await expect(bold).toBeDisabled();
  const key = (await bold.getAttribute("data-keytip"))!;
  await expect(badge(page, key)).toHaveClass(/disabled/);
  await page.keyboard.press(key.toLowerCase());
  await expect(badge(page, key)).toBeVisible(); // sigue en el mismo nivel
});

test("con la vista Archivo o la paleta abiertas, Alt no hace nada en la cinta", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Alt");
  await expect(badges(page)).toHaveCount(0);
});

test("Alt, A abre la vista Archivo", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.press("Alt");
  await page.keyboard.press("a");
  await expect(page.locator(".backstage.overlay")).toBeVisible();
});

test("la pestaña Tabla tiene letra T con el cursor en una tabla", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.press("Alt");
  await page.keyboard.press("n");
  await page.keyboard.press("t");
  await expect(editor(page).locator("table")).toHaveCount(1);
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toBeVisible();

  await page.keyboard.press("Alt");
  await expect(badge(page, "T")).toBeVisible();
  await page.keyboard.press("t");
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveAttribute("aria-selected", "true");
  const below = panel(page).getByRole("button", { name: "Insertar fila debajo", exact: true });
  const key = (await below.getAttribute("data-keytip"))!;
  await page.keyboard.press(key.toLowerCase());
  await expect(editor(page).locator("tr")).toHaveCount(4);
});

test("cinta contraída: la letra de una pestaña la despliega; Escape la recoge", async ({
  page,
}) => {
  await newDoc(page);
  await setRibbonDisplay(page, "Cinta contraída");
  await expect(panel(page)).toHaveCount(0);
  const before = await editor(page).boundingBox();

  await page.keyboard.press("Alt");
  await page.keyboard.press("n");
  await expect(panel(page)).toBeVisible();
  expect((await editor(page).boundingBox())!.y).toBe(before!.y); // superpuesta
  await expect(badge(page, "S")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(layer(page)).toHaveAttribute("data-level", "tabs");

  await page.keyboard.press("n");
  await page.keyboard.press("s");
  await expect(panel(page)).toHaveCount(0);
  await expect(editor(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(1);
  await expect(editor(page)).toBeFocused();
});

test("sin violaciones de axe con las letras visibles, en claro y oscuro", async ({ page }) => {
  await newDoc(page);
  for (const theme of ["claro", "oscuro"]) {
    if (theme === "oscuro") {
      await tab(page, "Vista").click();
      await panel(page)
        .getByRole("button", { name: /tema claro/i })
        .click();
      await editor(page).click();
    }
    await page.keyboard.press("Alt");
    await page.keyboard.press("i");
    await expect(page.getByTestId("keytips")).toHaveAttribute("data-level", "commands");
    const results = await new AxeBuilder({ page })
      .include(".ribbon")
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
});

import { test, expect, type Page } from "@playwright/test";

/**
 * D05 — recorrido completo solo con teclado (ver docs/INTERACTION_SPEC.md
 * §Teclado). Sin un solo clic: de la pantalla de inicio a escribir en un
 * documento nuevo, recorrer las zonas con F6 / Mayús+F6, usar la paleta
 * y la vista Archivo, y volver a la página.
 */

const focusedIn = (page: Page, selector: string) =>
  page.evaluate((sel) => !!document.activeElement?.closest(sel), selector);

test("inicio → documento nuevo → escribir, sin ratón", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();

  await page.keyboard.press("F6"); // cinta
  await expect(page.getByRole("tab", { name: "Inicio" })).toBeFocused();
  await page.keyboard.press("F6"); // secciones de Inicio
  const sections = page.getByRole("navigation", { name: "Secciones" });
  await expect(sections.getByRole("button", { name: "Inicio", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(sections.getByRole("button", { name: "Nuevo", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Nuevo", level: 1 })).toBeVisible();

  await page.keyboard.press("F6"); // contenido: primera plantilla
  await expect(page.getByRole("button", { name: /Documento en blanco/ })).toBeFocused();
  await page.keyboard.press("Tab"); // siguiente plantilla
  await expect(page.getByRole("button", { name: /Cuaderno de ingeniería/ })).toBeFocused();
  await page.keyboard.press("Enter");

  // El cursor queda en la página: se escribe directamente.
  await page.keyboard.type("Medición de la constante de tiempo");
  await expect(page.locator(".editor-slot.active .tiptap")).toContainText(
    "Medición de la constante de tiempo",
  );
});

test("F6 y Mayús+F6 recorren cinta, pestañas, navegación, página e inspector", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.keyboard.press("Control+n");
  await page.keyboard.type("Texto");
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor).toBeFocused();

  const order = [".inspector", ".ribbon", ".document-tabs-bar", ".nav-pane", ".editor-slot"];
  for (const region of order) {
    await page.keyboard.press("F6");
    expect(await focusedIn(page, region), `F6 → ${region}`).toBe(true);
  }
  // De vuelta en la página, el texto sigue ahí y se puede seguir escribiendo.
  await page.keyboard.type(" más");
  await expect(editor).toContainText("Texto más");

  for (const region of [...order].reverse().slice(1)) {
    await page.keyboard.press("Shift+F6");
    expect(await focusedIn(page, region), `Mayús+F6 → ${region}`).toBe(true);
  }
});

test("cinta: flechas cambian de pestaña; paleta y vista Archivo se abren y cierran con teclado", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.keyboard.press("Control+n");

  // Página → (Mayús+F6) navegación → pestañas de documentos → cinta.
  await page.keyboard.press("Shift+F6");
  await page.keyboard.press("Shift+F6");
  await page.keyboard.press("Shift+F6");
  await expect(page.getByRole("tab", { name: "Inicio" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Insertar" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Insertar" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Vista" })).toBeFocused();

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toHaveCount(0);

  // Pestaña Archivo: Mayús+Tab desde la primera pestaña de la cinta.
  await page.getByRole("tab", { name: "Inicio" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(".file-tab")).toBeFocused();
  await page.keyboard.press("Enter");
  const fileView = page.getByRole("dialog", { name: "Archivo" });
  await expect(fileView).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fileView).toHaveCount(0);
  await expect(page.locator(".file-tab")).toBeFocused();

  // Y de ahí a la página con F6.
  for (let i = 0; i < 4; i++) {
    if (await focusedIn(page, ".editor-slot")) break;
    await page.keyboard.press("F6");
  }
  expect(await focusedIn(page, ".editor-slot")).toBe(true);
});

test("Ctrl+Z, Ctrl+Y y Ctrl+Mayús+Z funcionan también con el foco en la cinta", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.getByRole("button", { name: /Documento en blanco/ }).click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await page.keyboard.type("hola");
  await expect(editor).toContainText("hola");

  // Como al cerrar un menú de la cinta: el foco queda en un botón de ella.
  await page.getByRole("tab", { name: "Inicio" }).focus();
  await page.keyboard.press("Control+z");
  await expect(editor).not.toContainText("hola");
  await page.getByRole("tab", { name: "Inicio" }).focus();
  await page.keyboard.press("Control+y");
  await expect(editor).toContainText("hola");
  await page.getByRole("tab", { name: "Inicio" }).focus();
  await page.keyboard.press("Control+z");
  await expect(editor).not.toContainText("hola");
  await page.getByRole("tab", { name: "Inicio" }).focus();
  await page.keyboard.press("Control+Shift+z");
  await expect(editor).toContainText("hola");

  // Y con el foco en la página, un solo paso por pulsación (no dos).
  await editor.click();
  await page.keyboard.type(" mundo");
  await page.waitForTimeout(600);
  await page.keyboard.type("!");
  await page.keyboard.press("Control+z");
  await expect(editor).toContainText("hola mundo");
  await expect(editor).not.toContainText("!");
  await page.keyboard.press("Control+y");
  await expect(editor).toContainText("hola mundo!");
});

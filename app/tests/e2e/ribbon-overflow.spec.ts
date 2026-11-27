import { test, expect } from "@playwright/test";

/**
 * M02B — overflow responsivo del ribbon, infraestructura de menú unificada
 * (submenús anidados, restauración de foco) y re-montaje de componentes.
 * Ver docs/DESIGN_SYSTEM.md.
 *
 * La galería expone un control de ancho (ResizeHandle) para el demo del
 * ribbon; estas pruebas lo arrastran con el mouse real de Playwright
 * (distinto del drag sintético del navegador de inspección usado durante
 * el desarrollo, que no disparaba Pointer Events correctamente).
 */

async function dragRibbonHandleTo(page: import("@playwright/test").Page, targetWidth: number) {
  const handle = page.locator(".resize-handle").first();
  const box = await handle.boundingBox();
  if (!box) throw new Error("resize handle not found");
  const wrapper = page.locator(".ribbon-demo-wrapper");
  const wrapperBox = await wrapper.boundingBox();
  if (!wrapperBox) throw new Error("ribbon wrapper not found");
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const delta = targetWidth - wrapperBox.width;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + delta, startY, { steps: 5 });
  await page.mouse.up();
}

test.describe("Ribbon: overflow responsivo", () => {
  // Desde R02 los comandos chicos se apilan en dos filas y los grupos
  // compactos ocupan menos: los anchos de prueba bajaron de 280 a 250/240.
  // Subió de 250 a 260 (M12): `CollapsibleRibbon` comparaba el ancho
  // disponible con el `clientWidth` de `.ribbon-content` tal cual, sin
  // descontar su propio `padding` horizontal (8px, real pero no disponible
  // para los grupos) — un defecto real que agregar un quinto comando a
  // "Contenido científico" (Diagrama) expuso como un recorte visible a
  // 1024×600 (ribbon-responsive.spec.ts). Corregido restando ese padding
  // antes de decidir si un grupo entra completo; el límite exacto de este
  // ejemplo (Portapapeles/Fuente/Documento) se corrió esos mismos 8-10 px.
  test("a 260px se pliega primero el de menor prioridad (Documento); los demás siguen como botones", async ({
    page,
  }) => {
    await page.goto("/gallery");
    await dragRibbonHandleTo(page, 260);

    await expect(page.getByRole("button", { name: "Pegar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copiar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Negrita" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Documento", exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar como" })).toHaveCount(0);
  });

  test("a 240px también se pliega Fuente (a ese ancho ya no cabe nada completo)", async ({
    page,
  }) => {
    await page.goto("/gallery");
    await dragRibbonHandleTo(page, 240);
    await expect(page.getByRole("button", { name: "Fuente", exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Negrita" })).toHaveCount(0);
  });

  test("ningún comando se pierde al colapsar: todos siguen accesibles vía menú", async ({
    page,
  }) => {
    await page.goto("/gallery");
    await dragRibbonHandleTo(page, 240);

    await page.getByRole("button", { name: "Fuente", exact: false }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: "Negrita" })).toBeVisible();
    await expect(page.getByRole("menuitemcheckbox", { name: "Cursiva" })).toBeVisible();
    await expect(page.getByRole("menuitemcheckbox", { name: "Subrayado" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Documento", exact: false }).click();
    await expect(page.getByRole("menuitem", { name: "Guardar como" })).toBeVisible();
  });

  test("submenú anidado: comando dropdown dentro de un grupo colapsado", async ({ page }) => {
    await page.goto("/gallery");
    await dragRibbonHandleTo(page, 240);

    await page.getByRole("button", { name: "Documento", exact: false }).click();
    const saveAs = page.getByRole("menuitem", { name: "Guardar como" });
    await expect(saveAs).toHaveAttribute("aria-haspopup", "menu");
    await saveAs.click();
    await expect(page.getByRole("menuitem", { name: /Scientific Ink/ })).toBeVisible();

    // ArrowLeft cierra solo el submenú, no todo el menú.
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("menuitem", { name: /Scientific Ink/ })).toBeHidden();
    await expect(saveAs).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(saveAs).toBeHidden();
  });

  test("el estado de un toggle colapsado se refleja al volver a ancho completo", async ({
    page,
  }) => {
    await page.goto("/gallery");
    await dragRibbonHandleTo(page, 240);

    await page.getByRole("button", { name: "Fuente", exact: false }).click();
    await page.getByRole("menuitemcheckbox", { name: "Negrita" }).click();

    await dragRibbonHandleTo(page, 640);
    await expect(page.getByRole("button", { name: "Negrita" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("restauración de foco: cerrar el menú Archivo devuelve el foco a su botón", async ({
    page,
  }) => {
    await page.goto("/gallery");
    const trigger = page.getByRole("button", { name: /^Archivo/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test("ContextMenu: clic derecho, selección por teclado y cierre", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByText("Clic derecho aquí").click({ button: "right" });
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("re-montaje: alternar entre tabs del ribbon repetidamente no rompe el estado", async ({
    page,
  }) => {
    await page.goto("/gallery");
    for (let i = 0; i < 5; i++) {
      await page.getByRole("tab", { name: "Insertar" }).click();
      await page.getByRole("tab", { name: "Inicio" }).click();
    }
    await expect(page.getByRole("button", { name: "Pegar" })).toBeVisible();
  });
});

const viewportsForRibbon = [
  { name: "1024x600", width: 1024, height: 600 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1920x1080", width: 1920, height: 1080 },
];

for (const vp of viewportsForRibbon) {
  test(`ribbon a ancho completo de ventana ${vp.name} no genera overflow horizontal de página`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/gallery");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
}

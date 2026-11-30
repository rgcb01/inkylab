import { test, expect } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

test("plantilla personal persiste y crea un documento independiente con sus estilos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const slot = page.locator(".editor-slot.active");
  await slot.locator(".tiptap").click();
  await page.keyboard.type("Contenido reutilizable");
  await page.locator("#inspector-style-profile").selectOption("technical");
  await page.getByRole("button", { name: "Personalizar estilos" }).click();
  await page.locator("#style-field-size").selectOption("18");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const file = page.getByRole("dialog", { name: "Archivo" });
  await file.getByLabel("Nombre de la plantilla").fill("Mi informe");
  await file.getByLabel("Incluir contenido y estructura").check();
  await file.getByRole("button", { name: "Guardar como plantilla" }).click();
  await expect(file.getByRole("button", { name: "Mi informe", exact: true })).toBeVisible();
  await file.getByRole("button", { name: "Mi informe", exact: true }).click();
  await expect(page.locator(".document-tab")).toHaveCount(2);
  await expect(slot.locator(".tiptap")).toContainText("Contenido reutilizable");
  await expect(slot).toHaveAttribute("data-style-profile", "technical");
  await expect(slot.locator(".tiptap p")).toHaveCSS("font-size", "24px");
  await slot.locator(".tiptap").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" cambiado");
  await page.reload();
  const home = page.getByRole("region", { name: "Inicio" });
  await home.getByRole("button", { name: "Mi informe", exact: true }).click();
  await expect(slot.locator(".tiptap")).toHaveText("Contenido reutilizable");
  await expect(slot).toHaveAttribute("data-style-profile", "technical");
  await expect(slot.locator(".tiptap p")).toHaveCSS("font-size", "24px");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await file.getByRole("button", { name: "Nuevo", exact: true }).click();
  await file.getByRole("button", { name: "Eliminar plantilla Mi informe" }).click();
  await file.getByRole("button", { name: "Confirmar eliminación" }).click();
  await expect(file.getByRole("button", { name: "Mi informe", exact: true })).toHaveCount(0);
});

test("guardar solo formato excluye el contenido original", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const slot = page.locator(".editor-slot.active");
  await slot.locator(".tiptap").click();
  await page.keyboard.type("Datos de ejemplo");
  await page.locator("#inspector-style-profile").selectOption("editorial");
  await page.locator("#inspector-margins").selectOption("wide");
  await page.locator("#inspector-orientation").selectOption("landscape");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const file = page.getByRole("dialog", { name: "Archivo" });
  await file.getByLabel("Nombre de la plantilla").fill("Mi formato");
  await expect(file.getByLabel("Incluir contenido y estructura")).not.toBeChecked();
  await file.getByRole("button", { name: "Guardar como plantilla" }).click();
  await file.getByRole("button", { name: "Mi formato", exact: true }).click();
  await expect(slot.locator(".tiptap")).toHaveText("");
  await expect(slot).toHaveAttribute("data-style-profile", "editorial");
  await expect(page.locator("#inspector-margins")).toHaveValue("wide");
  await expect(page.locator("#inspector-orientation")).toHaveValue("landscape");
  await expect(page.locator(".editor-slot:not(.active) .tiptap")).toHaveText("Datos de ejemplo");
});

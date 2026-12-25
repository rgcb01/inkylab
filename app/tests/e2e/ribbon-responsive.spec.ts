import { test, expect, type Page } from "@playwright/test";
import { newDocument, setRibbonDisplay } from "./ribbonTestUtils";

/**
 * La cinta en las resoluciones de la especificación (docs/RIBBON_SPEC.md
 * §Adaptación): en todas, cada grupo de cada pestaña está entero dentro
 * del cuerpo (sin recortes ni desplazamiento horizontal) y sigue presente,
 * completo, compacto o plegado en su menú. Nunca desaparece un comando.
 */

const SIZES = [
  [800, 480], // ventana mínima
  [1024, 600],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
] as const;

const GROUPS: Record<string, string[]> = {
  Inicio: ["Portapapeles", "Deshacer", "Fuente", "Párrafo", "Estilos", "Edición"],
  Insertar: ["Páginas", "Tablas", "Texto", "Contenido científico", "Encabezado y pie"],
  Disposición: ["Configurar página", "Saltos"],
  Matemáticas: [
    "Ecuación",
    "Estructuras",
    "Cálculo infinitesimal",
    "Álgebra lineal",
    "Símbolos",
    "Cómputo",
  ],
  Revisar: ["Revisión", "Comentarios", "Control de cambios"],
  Vista: ["Paneles", "Zoom", "Apariencia"],
};

async function checkTab(page: Page, tabName: string) {
  await page.getByRole("tab", { name: tabName, exact: true }).click();
  const content = page.locator(".ribbon-content");
  await page.waitForTimeout(150); // una medición de ancho
  const fits = await content.evaluate((el) => {
    const right = el.getBoundingClientRect().right;
    const kids = [...el.children].map((c) => c.getBoundingClientRect().right);
    return Math.max(...kids) <= right + 0.5 && el.scrollWidth <= el.clientWidth + 1;
  });
  expect(fits, `${tabName}: algo queda recortado`).toBe(true);
  for (const g of GROUPS[tabName]) {
    // Completo/compacto: un role=group con su nombre; plegado: el botón
    // del grupo que abre su menú.
    const asGroup = content.getByRole("group", { name: g, exact: true });
    const asMenu = content.getByRole("button", { name: g, exact: true });
    expect((await asGroup.count()) + (await asMenu.count()), `${tabName} › ${g}`).toBeGreaterThan(
      0,
    );
  }
}

for (const [w, h] of SIZES) {
  test(`${w}×${h}: todas las pestañas caben y conservan todos sus grupos`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await newDocument(page);
    for (const t of Object.keys(GROUPS)) await checkTab(page, t);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test("1024×600 en cinta simplificada: todo cabe en una fila", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/");
  await newDocument(page);
  await setRibbonDisplay(page, "Cinta simplificada");
  for (const t of Object.keys(GROUPS)) await checkTab(page, t);
});

test("a 800 px las galerías de notación pasan a desplegables y siguen insertando", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 480 });
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
  const content = page.locator(".ribbon-content");
  await content.getByRole("button", { name: "Estructuras", exact: true }).click();
  await page.getByRole("menuitem", { name: "Fracción" }).click();
  await expect(page.locator(".editor-slot.active .tiptap math-field")).toHaveCount(1);
});

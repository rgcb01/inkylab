import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Giro libre de los símbolos (ADR-0016 §Giro libre): un ángulo cualquiera
 * desde el Inspector o arrastrando la manija redonda de arriba (de a 15°),
 * sin perder Girar 90°, Voltear ni el cambio de tamaño.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page) => blocks(page).locator("g.diagram-symbol");
const knob = (page: Page) => blocks(page).locator(".diagram-rotate-handle");

test.use({ viewport: { width: 1600, height: 900 } });

async function massAt(page: Page, name = "Masa") {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await clickRibbonCommand(page, name, "Dinámica");
  // Masa de 60 × 40 con su centro en (230, 170).
  await set(page, { x: 200, y: 150 });
}

async function set(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await field(page, key).press("Enter");
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

async function toScreen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
}

async function box(page: Page) {
  const out: number[] = [];
  for (const key of ["x", "y", "width", "height"])
    out.push(Number(await field(page, key).inputValue()));
  return out;
}

test("el ángulo del Inspector gira el símbolo sobre su centro", async ({ page }) => {
  await massAt(page);
  await expect(field(page, "angle")).toHaveValue("0");
  await set(page, { angle: 30 });
  await expect(symbol(page)).toHaveAttribute("transform", /rotate\(30\)/);
  // La caja queda igual: gira sobre su centro.
  expect(await box(page)).toEqual([200, 150, 60, 40]);
  // Más de 45°: el cuarto de vuelta va a la caja (ancho y alto cambian).
  await set(page, { angle: 120 });
  await expect(symbol(page)).toHaveAttribute("transform", /rotate\(120\)/);
  expect(await box(page)).toEqual([210, 140, 40, 60]);
  await set(page, { angle: 0 });
  expect(await box(page)).toEqual([200, 150, 60, 40]);
});

test("la manija redonda gira de a 15°; Girar 90° y Voltear respetan la inclinación", async ({
  page,
}) => {
  await massAt(page);
  await expect(knob(page)).toHaveCount(1);
  const k = (await knob(page).boundingBox())!;
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await page.mouse.down();
  // Hacia 32° del centro (230, 170), medido desde arriba, horario: queda en 30°.
  const r = 60;
  const a = (32 * Math.PI) / 180;
  await page.mouse.move(...(await toScreen(page, 230 + r * Math.sin(a), 170 - r * Math.cos(a))), {
    steps: 8,
  });
  await page.mouse.up();
  await expect(field(page, "angle")).toHaveValue("30");
  // La manija sigue arriba del símbolo, ya inclinada.
  const k2 = (await knob(page).boundingBox())!;
  const [cx] = await toScreen(page, 230, 170);
  expect(k2.x + k2.width / 2).toBeGreaterThan(cx + 5);

  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await expect(field(page, "angle")).toHaveValue("120");
  await clickRibbonCommand(page, "Voltear", "Edición");
  await expect(field(page, "angle")).toHaveValue("240");
});

test("un símbolo inclinado cambia de tamaño sin mover su esquina opuesta", async ({ page }) => {
  // El plano inclinado no tiene punto de conexión en el medio de abajo.
  await massAt(page, "Plano inclinado");
  await set(page, { angle: 30 });
  const corner = async () => {
    const [x, y, w, h] = await box(page);
    const c = { x: x + w / 2, y: y + h / 2 };
    const t = (30 * Math.PI) / 180;
    const dx = x - c.x;
    const dy = y - c.y;
    return [c.x + dx * Math.cos(t) - dy * Math.sin(t), c.y + dx * Math.sin(t) + dy * Math.cos(t)];
  };
  const before = await corner();
  const s = (await blocks(page).locator('[data-resize-handle="s"]').boundingBox())!;
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x - 20, s.y + 50, { steps: 8 });
  await page.mouse.up();
  const [, , w, h] = await box(page);
  expect(w).toBe(160);
  expect(h).toBeGreaterThan(80);
  const after = await corner();
  expect(Math.abs(after[0] - before[0])).toBeLessThan(0.6);
  expect(Math.abs(after[1] - before[1])).toBeLessThan(0.6);
});

test("los puntos de conexión giran con el símbolo y un deshacer vuelve el giro", async ({
  page,
}) => {
  await massAt(page);
  const ports = blocks(page).locator(".diagram-connect-handle[data-connect-port]");
  // El punto del medio del lado derecho, a 30 del centro: (260, 170).
  const right = ports.nth(1);
  await expect(right).toHaveAttribute("cx", "260");
  await page.waitForTimeout(600);
  await set(page, { angle: 90 });
  // A 90° horario, el lado derecho queda abajo: (230, 200).
  await expect(right).toHaveAttribute("cx", "230");
  await expect(right).toHaveAttribute("cy", "200");
  await page.waitForTimeout(600);
  await editor(page).press("ControlOrMeta+z");
  await expect(symbol(page)).toHaveAttribute("transform", /rotate\(0\)/);
});

test("una figura básica gira con su texto y sus conectores", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  // El rectángulo de entrada: (40, 40) de 160 × 100, centro (120, 90).
  const rect = blocks(page).locator("rect.diagram-shape").first();
  await rect.click();
  await field(page, "text").fill("Bloque");
  await set(page, { angle: 30 });
  await expect(rect).toHaveAttribute("transform", "rotate(30 120 90)");
  await expect(blocks(page).locator(".diagram-text-box")).toHaveAttribute(
    "transform",
    "rotate(30 120 90)",
  );
  // La caja no cambia; Girar 90° suma 90.
  expect(await box(page)).toEqual([40, 40, 160, 100]);
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await expect(field(page, "angle")).toHaveValue("120");
  await expect(rect).toHaveAttribute("transform", "rotate(120 120 90)");
  // Arriba del centro a 90° de giro horario: el punto de conexión de "arriba"
  // queda a la derecha.
  await set(page, { angle: 90 });
  const top = blocks(page).locator(".diagram-connect-handle").first();
  await expect(top).toHaveAttribute("cx", "188");
  await expect(top).toHaveAttribute("cy", "90");
});

test("un símbolo inclinado no tiene violaciones de accesibilidad", async ({ page }) => {
  await massAt(page);
  await set(page, { angle: 30 });
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});

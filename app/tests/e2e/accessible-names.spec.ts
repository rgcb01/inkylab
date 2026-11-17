import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Nombres accesibles que faltaban o estaban mal, encontrados recorriendo el
 * árbol de UI Automation de la app nativa (lo que reciben NVDA y
 * Narrador; app/scripts/native-uia-dump.ps1). docs/ACCESSIBILITY.md
 * §Árbol de accesibilidad.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const sinkLabel = (page: Page, i = 0) =>
  editor(page)
    .locator("math-field")
    .nth(i)
    .evaluate(
      (mf) =>
        mf.shadowRoot?.querySelector('[part="keyboard-sink"]')?.getAttribute("aria-label") ?? "",
    );

async function newDoc(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("una ecuación se nombra con lo que dice, sin marcas SSML, y se actualiza al escribir", async ({
  page,
}) => {
  await newDoc(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Ecuación", exact: true }).click();
  await expect.poll(() => sinkLabel(page)).toBe("Ecuación vacía");
  await page.keyboard.type("x^2");
  await expect.poll(() => sinkLabel(page)).toMatch(/^Ecuación: .*x.*squared/i);
  const label = await sinkLabel(page);
  expect(label).not.toContain("<");
  expect(label).not.toContain("mark");
  // Tras salir y volver a entrar (MathLive reescribe el nombre al enfocar).
  await editor(page)
    .locator("p")
    .first()
    .click({ position: { x: 2, y: 5 } });
  await editor(page).locator("math-field").first().click();
  await expect.poll(() => sinkLabel(page)).toBe(label);
});

test("el panel de comandos de la cinta se llama como su pestaña", async ({ page }) => {
  await newDoc(page);
  await expect(page.getByRole("tabpanel", { name: "Inicio" })).toBeVisible();
  await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "Matemáticas" })).toBeVisible();
});

test("la barra de estado es una región con nombre", async ({ page }) => {
  await newDoc(page);
  const bar = page.getByRole("contentinfo", { name: "Barra de estado" });
  await expect(bar).toBeVisible();
  await expect(bar.getByTestId("page-indicator")).toHaveText("Página 1 de 1");
});

test("las asas de los paneles tienen nombre y valor; la del inspector va en el sentido correcto", async ({
  page,
}) => {
  await newDoc(page);
  const nav = page.getByRole("separator", { name: "Ancho del panel de navegación" });
  const insp = page.getByRole("separator", { name: "Ancho del inspector" });
  await expect(nav).toHaveAttribute("aria-valuetext", /^\d+ px$/);
  await expect(insp).toHaveAttribute("aria-valuetext", "260 px");
  const panel = page.locator(".inspector");
  const w0 = (await panel.boundingBox())!.width;

  // Arrastrar el asa hacia la izquierda ensancha el inspector (antes lo
  // estrechaba).
  const b = (await insp.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + 200);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 60, b.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeCloseTo(w0 + 60, 0);

  // Con teclado: flecha izquierda mueve el asa a la izquierda (más ancho).
  await insp.focus();
  const before = Number(await insp.getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowLeft");
  expect(Number(await insp.getAttribute("aria-valuenow"))).toBe(before + 4);
  await page.keyboard.press("ArrowRight");
  expect(Number(await insp.getAttribute("aria-valuenow"))).toBe(before);

  // El de navegación no cambió de sentido: flecha derecha lo ensancha.
  await nav.focus();
  const navBefore = Number(await nav.getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowRight");
  expect(Number(await nav.getAttribute("aria-valuenow"))).toBe(navBefore + 4);
});

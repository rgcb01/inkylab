import { test, expect, type Browser, type Page } from "@playwright/test";

/**
 * D05 — tamaños de ventana y escalado de Windows (DPI).
 *
 * Con escalado, la ventana mide en px CSS = px físicos / escala: una
 * pantalla de 1920×1080 al 200 % deja 960×540 px CSS. Cada caso abre un
 * contexto con ese viewport y su `deviceScaleFactor` real (lo que hace
 * WebView2), y comprueba:
 *
 * - inicio y editor sin desbordamiento horizontal de la ventana;
 * - barra de estado y cinta completas dentro de la ventana;
 * - la página conserva su tamaño físico (A4 = 210 mm), nunca se encoge;
 * - plegado automático de paneles según el ancho (shellLayoutState.svelte.ts).
 */

type Case = {
  name: string;
  width: number;
  height: number;
  scale: number;
  nav: boolean;
  inspector: boolean;
};

// Pantalla física → px CSS. Paneles esperados: inspector ≥1200, navegación ≥960.
const cases: Case[] = [
  // Tamaño mínimo de la ventana (tauri.conf.json: minWidth/minHeight).
  { name: "ventana mínima", width: 800, height: 480, scale: 1, nav: false, inspector: false },
  { name: "1024×600 al 100 %", width: 1024, height: 600, scale: 1, nav: true, inspector: false },
  { name: "1366×768 al 100 %", width: 1366, height: 768, scale: 1, nav: true, inspector: true },
  { name: "1366×768 al 125 %", width: 1093, height: 614, scale: 1.25, nav: true, inspector: false },
  { name: "1366×768 al 150 %", width: 911, height: 512, scale: 1.5, nav: false, inspector: false },
  { name: "1920×1080 al 125 %", width: 1536, height: 864, scale: 1.25, nav: true, inspector: true },
  { name: "1920×1080 al 150 %", width: 1280, height: 720, scale: 1.5, nav: true, inspector: true },
  { name: "1920×1080 al 200 %", width: 960, height: 540, scale: 2, nav: true, inspector: false },
  { name: "2560×1440 al 100 %", width: 2560, height: 1440, scale: 1, nav: true, inspector: true },
  { name: "2560×1440 al 200 %", width: 1280, height: 720, scale: 2, nav: true, inspector: true },
];

async function openAt(browser: Browser, c: Case): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: c.width, height: c.height },
    deviceScaleFactor: c.scale,
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  return page;
}

/** Cambia el tamaño y espera a que la app reciba el `resize` (Chromium
    agrupa los eventos por fotograma; dos cambios seguidos sin esperar se
    verían como uno solo). */
async function resizeTo(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction((w) => window.innerWidth === w, width);
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}

async function expectNoWindowOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(overflow.x, "desbordamiento horizontal de la ventana").toBeLessThanOrEqual(1);
  expect(overflow.y, "desbordamiento vertical de la ventana").toBeLessThanOrEqual(1);
}

async function expectInsideViewport(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  const vp = page.viewportSize()!;
  expect(box, selector).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
}

for (const c of cases) {
  test.describe(`${c.name} (${c.width}×${c.height} px CSS)`, () => {
    test("inicio: sin desbordar, barra lateral completa y alcanzable", async ({ browser }) => {
      const page = await openAt(browser, c);
      await expectNoWindowOverflow(page);
      await expectInsideViewport(page, ".status-bar");
      const home = page.getByRole("region", { name: "Inicio" });
      // El último elemento de la barra lateral se ve (o se alcanza con scroll
      // de la propia barra) y funciona.
      const about = home.getByRole("button", { name: "Acerca de", exact: true });
      await about.scrollIntoViewIfNeeded();
      await expect(about).toBeInViewport();
      await about.click();
      await expect(home.getByRole("heading", { name: "Acerca de" })).toBeVisible();
      await page.context().close();
    });

    test("editor: página a tamaño real, paneles según el ancho, cinta y estado visibles", async ({
      browser,
    }) => {
      const page = await openAt(browser, c);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      const pageEl = page.locator(".editor-slot.active");
      await expect(pageEl).toBeVisible();
      await expectNoWindowOverflow(page);
      await expectInsideViewport(page, ".status-bar");
      await expectInsideViewport(page, ".file-tab");
      await expectInsideViewport(page, '[role="toolbar"][aria-label="Barra de acceso rápido"]');

      // A4 = 210 mm a 96 px/pulgada (en px CSS, sin importar la escala).
      const width = await pageEl.evaluate((el) => el.getBoundingClientRect().width);
      expect(Math.round(width)).toBe(Math.round((210 / 25.4) * 96)); // borde por dentro de la hoja

      await expect(page.getByRole("navigation", { name: "Navegación de documentos" })).toHaveCount(
        c.nav ? 1 : 0,
      );
      await expect(
        page.getByRole("complementary", { name: "Propiedades del documento" }),
      ).toHaveCount(c.inspector ? 1 : 0);

      // El cursor queda en la página: se puede escribir sin hacer clic.
      await page.keyboard.type("Escalado");
      await expect(page.locator(".editor-slot.active .tiptap")).toContainText("Escalado");
      await page.context().close();
    });
  });
}

test("un panel abierto a mano se respeta en el mismo tramo y vuelve a automático al cruzar un umbral", async ({
  browser,
}) => {
  const page = await openAt(browser, cases[3]); // 1093 px: inspector automático oculto
  await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
  const inspector = page.getByRole("complementary", { name: "Propiedades del documento" });
  await expect(inspector).toHaveCount(0);

  await page.getByRole("tab", { name: "Vista" }).click();
  await page.getByRole("button", { name: "Inspector de propiedades" }).click();
  await expect(inspector).toBeVisible();

  await resizeTo(page, 1150, 650); // mismo tramo
  await expect(inspector).toBeVisible();

  await resizeTo(page, 1400, 800); // cruza 1200: automático
  await expect(inspector).toBeVisible();
  await resizeTo(page, 1000, 600); // vuelve a cruzar
  await expect(inspector).toHaveCount(0);
  await page.context().close();
});

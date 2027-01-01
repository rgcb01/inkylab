import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Exportar un diagrama como imagen (ADR-0016 §Exportar como imagen): SVG
 * y PNG con solo el dibujo (sin cuadrícula, borde, manijas ni
 * selección), recortados a lo dibujado y con el texto como `<text>` en el
 * mismo lugar en que se ve en la hoja. En el navegador sale como descarga.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

test.use({ viewport: { width: 1600, height: 900 } });

async function add(page: Page, name: string, group: string, x: number, y: number) {
  await clickRibbonCommand(page, name, group);
  await field(page, "x").fill(String(x));
  await field(page, "y").fill(String(y));
  await expect(field(page, "y")).toHaveValue(String(y));
}

async function dragFromPort(page: Page, port: number, x: number, y: number) {
  const h = (await blocks(page)
    .locator(`.diagram-connect-handle[data-connect-port="${port}"]`)
    .boundingBox())!;
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360, {
    steps: 8,
  });
  await page.mouse.up();
}

/** Un rectángulo "Caldera" en (40, 40), dos bloques G(s) conectados con la
    etiqueta "u" y el segundo bloque seleccionado. */
async function sample(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await field(page, "text").fill("Caldera");
  await add(page, "Bloque G(s)", "Control", 260, 60);
  await add(page, "Bloque G(s)", "Control", 400, 160);
  await symbol(page, "control.block").first().click();
  await dragFromPort(page, 1, 402, 184);
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(1);
  await field(page, "text").fill("u");
  await symbol(page, "control.block").nth(1).click();
}

/** Baja la imagen con el comando de la cinta: su nombre y sus bytes (el
    Blob que se descargó, leído en la página). */
async function download(
  page: Page,
  command: string,
): Promise<{ name: string; text: string; bytes: number[] }> {
  await page.evaluate(() => {
    const w = window as unknown as { __lastBlob?: Blob; __wrapped?: boolean };
    if (w.__wrapped) return;
    w.__wrapped = true;
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__lastBlob = obj;
      return original(obj);
    };
  });
  const pending = page.waitForEvent("download");
  await clickRibbonCommand(page, command, "Exportar imagen");
  const dl = await pending;
  const { text, bytes } = await page.evaluate(async () => {
    const blob = (window as unknown as { __lastBlob: Blob }).__lastBlob;
    const buffer = new Uint8Array(await blob.arrayBuffer());
    return { text: await blob.text(), bytes: Array.from(buffer.subarray(0, 32)) };
  });
  return { name: dl.suggestedFilename(), text, bytes };
}

/** Abre el SVG exportado en la página, solo, y devuelve lo que hace falta
    para comprobarlo. */
async function inspectSvg(page: Page, svgText: string) {
  return page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const parseError = doc.querySelector("parsererror")?.textContent ?? null;
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.left = "0";
    host.style.top = "0";
    host.innerHTML = text.replace(/^<\?xml[^>]*>/, "");
    document.body.appendChild(host);
    const svg = host.querySelector("svg")!;
    const ctm = svg.getScreenCTM()!.inverse();
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      const a = new DOMPoint(r.left, r.top).matrixTransform(ctm);
      const b = new DOMPoint(r.right, r.bottom).matrixTransform(ctm);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    };
    const word = (w: string) => {
      const t = Array.from(svg.querySelectorAll("text")).find((e) => e.textContent === w);
      return t ? box(t) : null;
    };
    const result = {
      parseError,
      viewBox: svg.getAttribute("viewBox"),
      width: Number(svg.getAttribute("width")),
      height: Number(svg.getAttribute("height")),
      classes: Array.from(svg.querySelectorAll("[class]")).length,
      patterns: svg.querySelectorAll("pattern").length,
      foreign: svg.querySelectorAll("foreignObject").length,
      rects: svg.querySelectorAll("rect").length,
      markerUses: svg.querySelectorAll("[marker-end]").length,
      dashed: Array.from(svg.querySelectorAll("*")).filter(
        (e) => (e.getAttribute("stroke-dasharray") ?? "none") !== "none",
      ).length,
      caldera: word("Caldera"),
      u: word("u"),
    };
    host.remove();
    return result;
  }, svgText);
}

/** Dónde se ve una palabra en el lienzo, en unidades del diagrama. */
async function liveWord(block: Locator, w: string) {
  return block.evaluate((el, w) => {
    const svg = el.querySelector("svg.diagram-canvas") as SVGSVGElement;
    const ctm = svg.getScreenCTM()!.inverse();
    const walker = document.createTreeWalker(svg, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = (n.textContent ?? "").indexOf(w);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + w.length);
      const r = range.getBoundingClientRect();
      const a = new DOMPoint(r.left, r.top).matrixTransform(ctm);
      const b = new DOMPoint(r.right, r.bottom).matrixTransform(ctm);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    }
    return null;
  }, w);
}

test("Exportar como SVG baja solo el dibujo, recortado y con el texto en su lugar", async ({
  page,
}) => {
  await sample(page);
  const file = await download(page, "Exportar como SVG");
  expect(file.name).toBe("Sin titulo 1 - diagrama.svg");
  const info = await inspectSvg(page, file.text);
  expect(info.parseError).toBeNull();
  // Nada de la interfaz: ni cuadrícula, ni borde, ni manijas, ni la
  // selección punteada; tampoco HTML ni clases de la app.
  expect(info.patterns).toBe(0);
  expect(info.foreign).toBe(0);
  expect(info.classes).toBe(0);
  expect(info.dashed).toBe(0);
  // Rectángulo "Caldera" y los dos bloques (sin el borde del lienzo).
  expect(info.rects).toBe(3);
  expect(info.markerUses).toBe(1);
  // Recortado a lo dibujado: de (40, 40) a (480, 208) más un margen.
  const [x, y, w, h] = info.viewBox!.split(" ").map(Number);
  expect(x).toBeGreaterThanOrEqual(20);
  expect(x).toBeLessThanOrEqual(30);
  expect(x + w).toBeGreaterThanOrEqual(480);
  expect(x + w).toBeLessThanOrEqual(500);
  expect(y + h).toBeLessThanOrEqual(230);
  expect([info.width, info.height]).toEqual([w, h]);
  // Cada palabra donde se ve en la hoja (±1.5 unidades).
  for (const [word, got] of [
    ["Caldera", info.caldera],
    ["u", info.u],
  ] as const) {
    const live = (await liveWord(blocks(page), word))!;
    expect(got, word).not.toBeNull();
    expect(Math.abs(got!.x0 - live.x0), `${word} x`).toBeLessThan(1.5);
    expect(Math.abs(got!.y1 - live.y1), `${word} y`).toBeLessThan(1.5);
  }
});

test("Exportar como PNG baja una imagen al triple del tamaño del SVG", async ({ page }) => {
  await sample(page);
  const svgFile = await download(page, "Exportar como SVG");
  const svg = await inspectSvg(page, svgFile.text);
  const file = await download(page, "Exportar como PNG");
  expect(file.name).toBe("Sin titulo 1 - diagrama.png");
  const b = file.bytes;
  expect(String.fromCharCode(b[1], b[2], b[3])).toBe("PNG");
  // IHDR: ancho y alto, enteros de 4 bytes en los bytes 16–23.
  const u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  expect(u32(16)).toBe(svg.width * 3);
  expect(u32(20)).toBe(svg.height * 3);
});

test("exportar no cambia el diagrama ni la selección", async ({ page }) => {
  await sample(page);
  const canvas = blocks(page).locator(".diagram-canvas");
  const before = await canvas.innerHTML();
  await download(page, "Exportar como SVG");
  // El lienzo vuelve a estar igual, con el bloque seleccionado y sus manijas.
  await expect(canvas.locator(".diagram-rect-handle").first()).toBeVisible();
  await expect(field(page, "x")).toHaveValue("400");
  expect(await canvas.innerHTML()).toBe(before);
  await expect(
    page.getByRole("status").filter({ hasText: "Diagrama exportado como SVG." }),
  ).toHaveCount(1);
});

test("el relleno, el grosor y la sombra bajo una curva salen en el SVG", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await inspector(page).locator("#inspector-diagram-fill").selectOption("blue");
  await inspector(page).locator("#inspector-diagram-stroke").selectOption("thick");
  await clickRibbonCommand(page, "Área bajo la curva", "Térmica y fluidos");
  const { text } = await download(page, "Exportar como SVG");
  const found = await page.evaluate((svgText) => {
    const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
    // El archivo no lleva clases: el rectángulo es el único <rect> con
    // trazo; la sombra, el único trayecto con relleno translúcido.
    const rect = Array.from(doc.querySelectorAll("rect")).find(
      (r) => (r.getAttribute("stroke") ?? "none") !== "none",
    )!;
    const shade = Array.from(doc.querySelectorAll("path")).find(
      (p) => (p.getAttribute("fill-opacity") ?? "1") !== "1",
    );
    return {
      fill: rect.getAttribute("fill"),
      width: rect.getAttribute("stroke-width"),
      shade: shade?.getAttribute("fill-opacity") ?? null,
    };
  }, text);
  // Un azul claro (no el blanco de la hoja) y el trazo grueso.
  expect(found.fill).not.toMatch(/rgb\(255, 255, 255\)|#fff/);
  expect(found.fill).toBeTruthy();
  expect(found.width).toBe("2.75px");
  expect(found.shade).toBe("0.14");
});

test("el menú Exportar imagen no tiene violaciones de accesibilidad", async ({ page }) => {
  await sample(page);
  await page.getByRole("button", { name: "Exportar imagen", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Exportar como PNG" })).toBeVisible();
  const results = await new AxeBuilder({ page }).include("[role=menu]").analyze();
  expect(results.violations).toEqual([]);
});

import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Cálculo vivo del documento (ADR-0007), lado de la interfaz: qué se manda
 * al núcleo y cómo se muestra lo que devuelve. El navegador no tiene el
 * núcleo de Rust, así que `evaluate_sheet` responde con resultados fijos
 * (por texto del bloque) y se registra cada petición. La lógica real
 * (nombres, grafo, ciclos, diagnósticos) la prueban las pruebas de
 * `crates/engineering-core/src/sheet.rs` y, en la app nativa,
 * `app/scripts/native-calculation-sheet-check.mjs`.
 */

type Req = { blocks: { id: string; source: string }[]; locale: string };

const RESULTS: Record<
  string,
  {
    value?: number;
    displayValue?: number;
    unit?: string;
    dimension?: string;
    error?: string;
    defines?: string;
    uses?: string[];
  }
> = {
  "R := 4.7": { value: 4.7, defines: "R" },
  "I := 2.5": { value: 2.5, defines: "I" },
  "V := I * R": { value: 11.75, defines: "V", uses: ["I", "R"] },
  "P := 11.75 V * 2.5 mA": {
    value: 0.029375,
    displayValue: 29.375,
    unit: "mW",
    dimension: "kg·m²/s³",
    defines: "P",
  },
  "V / 3": { value: 3.9166666666666665, uses: ["V"] },
  "x * 2": { error: "«x» no está definida", uses: ["x"] },
};

async function installSheetMock(page: Page) {
  await page.addInitScript((results: typeof RESULTS) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__sheetRequests = [] as Req[];
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 4;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_sheet") {
          const req = args as unknown as Req;
          (w.__sheetRequests as Req[]).push(req);
          return req.blocks.map((b) => {
            const r = results[b.source] ?? { error: `sin respuesta para ${b.source}` };
            return {
              id: b.id,
              defines: r.defines ?? null,
              uses: r.uses ?? [],
              value: r.value ?? null,
              displayValue: r.displayValue ?? r.value ?? null,
              unit: r.unit ?? "",
              dimension: r.dimension ?? "1",
              error: r.error ?? null,
            };
          });
        }
        return null;
      },
    };
  }, RESULTS);
}

const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __sheetRequests: Req[] }).__sheetRequests;
    return all[all.length - 1];
  });
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".calculation-block");

async function addCalc(page: Page, source: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const input = blocks(page).last().locator("input");
  await input.click();
  await input.fill(source);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("los cálculos del documento se evalúan juntos, en orden y con id estable", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  for (const s of ["V := I * R", "R := 4.7", "I := 2.5", "V / 3", "x * 2"]) await addCalc(page, s);

  await expect
    .poll(async () => (await lastRequest(page))?.blocks.map((b) => b.source))
    .toEqual(["V := I * R", "R := 4.7", "I := 2.5", "V / 3", "x * 2"]);
  const req = await lastRequest(page);
  expect(req.locale).toBe("es");
  expect(new Set(req.blocks.map((b) => b.id)).size).toBe(5);
  for (const b of req.blocks) expect(b.id).toMatch(/^[0-9a-f-]{36}$/);

  // Resultado de cada bloque: 6 cifras significativas, valor completo en el título.
  await expect(blocks(page).nth(0).locator(".calculation-result")).toHaveText("11.75");
  const third = blocks(page).nth(3).locator(".calculation-result");
  await expect(third).toHaveText("3.91667");
  await expect(third).toHaveAttribute("title", "3.9166666666666665");
  await expect(blocks(page).nth(4).locator(".calculation-result")).toHaveText(
    "«x» no está definida",
  );
  await expect(blocks(page).nth(4).locator(".calculation-result")).toHaveClass(
    /calculation-result-error/,
  );

  // Identidad estable: editar un bloque no cambia ningún id.
  const before = req.blocks.map((b) => b.id);
  await blocks(page).nth(1).locator("input").fill("R := 10");
  await expect.poll(async () => (await lastRequest(page))?.blocks[1].source).toBe("R := 10");
  expect((await lastRequest(page)).blocks.map((b) => b.id)).toEqual(before);
});

test("el inspector dice qué define, qué usa y quién lo usa", async ({ page }) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  for (const s of ["R := 4.7", "I := 2.5", "V := I * R", "V / 3"]) await addCalc(page, s);
  await expect(blocks(page).nth(2).locator(".calculation-result")).toHaveText("11.75");
  // Seleccionar el bloque de V (clic en su borde, fuera del campo).
  await blocks(page).nth(2).locator(".calculation-equals").click();
  const inspector = page.getByRole("complementary", { name: "Propiedades del documento" });
  await expect(inspector.getByText("Selección: Cálculo")).toBeVisible();
  await expect(inspector.getByText("11.75", { exact: true })).toBeVisible();
  await expect(inspector.locator("code", { hasText: /^V$/ })).toBeVisible();
  await expect(inspector.getByText("I, R", { exact: true })).toBeVisible();
  // Lo usa el bloque «V / 3», que no define nada.
  await expect(inspector.getByText("Usada por")).toBeVisible();
});

test("cambiar el idioma vuelve a pedir los diagnósticos en ese idioma", async ({ page }) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "R := 4.7");
  await expect.poll(async () => (await lastRequest(page))?.locale).toBe("es");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const file = page.getByRole("dialog", { name: "Archivo" });
  await file.getByRole("button", { name: "Configuración", exact: true }).click();
  await file.getByLabel("English").check();
  await expect.poll(async () => (await lastRequest(page))?.locale).toBe("en");
});

test("pegar un cálculo duplicado le da otra identidad", async ({ page }) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  const id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const html =
    `<div data-calculation data-calc-id="${id}" data-expression="R := 4.7"></div>` +
    `<div data-calculation data-calc-id="${id}" data-expression="I := 2.5"></div>`;
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  await expect(blocks(page)).toHaveCount(2);
  await expect
    .poll(async () => new Set((await lastRequest(page))?.blocks.map((b) => b.id)).size)
    .toBe(2);
  const ids = (await lastRequest(page)).blocks.map((b) => b.id);
  expect(ids).toContain(id);
});

test("el resultado lleva la unidad que elige el núcleo; el inspector, unidad y dimensión", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "P := 11.75 V * 2.5 mA");
  const result = blocks(page).first().locator(".calculation-result");
  await expect(result).toHaveText("29.375 mW");
  await expect(result).toHaveAttribute("title", "29.375 mW");
  await blocks(page).first().locator(".calculation-equals").click();
  const inspector = page.getByRole("complementary", { name: "Propiedades del documento" });
  await expect(inspector.locator("code", { hasText: /^mW$/ })).toBeVisible();
  await expect(inspector.getByText("kg·m²/s³")).toBeVisible();
});

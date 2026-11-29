import { test, expect } from "@playwright/test";
import { clickRibbonCommand, ribbonCommandLocator, newDocument } from "./ribbonTestUtils";

/**
 * M07 — autoría matemática, primera porción (ver MathInlineExtension.ts y
 * docs/adr/0004-math-input-library.md). Usa el web component real
 * `<math-field>` de MathLive dentro de un NodeView de Tiptap — no un
 * `<input>` de texto simulando LaTeX.
 *
 * El NodeView reemplaza por completo el DOM del nodo mientras está
 * montado (es un `<math-field>` real, nunca el `<span data-latex>`
 * serializado) — por eso estas pruebas no pueden leer el LaTeX
 * serializado inspeccionando el DOM en vivo, solo interactuando con la
 * API real de `MathfieldElement` (`.value`). El round-trip completo de
 * guardar un archivo real con una ecuación y reabrirlo se verifica aparte
 * contra el binario nativo (ver docs/PROJECT_STATUS.md).
 */

test.describe("Ecuaciones en línea (M07)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("insertar una ecuación crea un <math-field> real en el documento", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Ecuación", "Insertar");
    const mathField = editor.locator("math-field");
    await expect(mathField).toHaveCount(1);
    await expect(mathField).toHaveAttribute("aria-label", "Ecuación");
  });

  test("escribir en el campo de matemáticas marca el documento como sucio", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Ecuación", "Insertar");

    await page.evaluate(() => {
      const mf = document.querySelector("math-field") as unknown as { value: string };
      mf.value = "\\frac{1}{2}";
      document.querySelector("math-field")!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("sin documento abierto, el comando de ecuación está deshabilitado", async ({ page }) => {
    await page.goto("/");
    await expect(await ribbonCommandLocator(page, "Ecuación", "Insertar")).toBeDisabled();
  });

  test("cada documento conserva su propia ecuación independientemente", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    const editor1 = page.locator(".editor-slot.active .tiptap");
    await editor1.click();
    await clickRibbonCommand(page, "Ecuación", "Insertar");
    await expect(editor1.locator("math-field")).toHaveCount(1);

    await newDocument(page);
    const editor2 = page.locator(".editor-slot.active .tiptap");
    await expect(editor2.locator("math-field")).toHaveCount(0);
  });
});

test.describe("Ecuaciones en bloque (M07, continuación)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("insertar una ecuación en bloque crea un <math-field> real, distinto del inline", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");
    // El NodeView reemplaza por completo lo que renderHTML generaría para
    // guardar/cargar (`<div data-math-block>`) — mientras se edita, el DOM
    // real es directamente el `<math-field>` (igual que la ecuación en
    // línea), sin ningún div envolvente.
    const mathField = editor.locator("math-field.math-block-field");
    await expect(mathField).toHaveCount(1);
    await expect(mathField).toHaveAttribute("aria-label", "Ecuación en bloque");
  });

  test("escribir en la ecuación de bloque marca el documento como sucio", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");

    const mathField = editor.locator("math-field.math-block-field");
    await mathField.evaluate((el, latex) => {
      (el as unknown as { value: string }).value = latex;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, "E=mc^2");

    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("sin documento abierto, el comando de ecuación en bloque está deshabilitado", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(await ribbonCommandLocator(page, "Ecuación en bloque", "Insertar")).toBeDisabled();
  });

  // Bug real encontrado en M08 (ver insertBlockAtom.ts, aplicado también
  // aquí): insertar una ecuación en bloque dejaba la selección como un
  // NodeSelection sobre el nodo; una segunda ecuación insertada justo
  // después (sin interactuar con la primera) reemplazaba a la primera en
  // vez de agregarse. Pasaba desapercibido porque la verificación nativa
  // de M07 insertaba primero la inline (que no sufre el bug) y luego la de
  // bloque, nunca dos de bloque seguidas.
  test("insertar dos ecuaciones en bloque seguidas agrega la segunda, no reemplaza la primera", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();

    await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");
    await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");

    await expect(editor.locator("math-field.math-block-field")).toHaveCount(2);
  });
});

test("D05: una ecuación vacía sigue visible como hueco punteado al salir de ella", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await clickRibbonCommand(page, "Ecuación", "Insertar");
  const mathField = editor.locator("math-field");
  await page.locator(".file-tab").focus(); // salir de la ecuación
  await expect(mathField).toHaveClass(/\bempty\b/);
  const box = await mathField.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(20);
  await expect(mathField).toHaveCSS("border-top-style", "dashed");

  await mathField.evaluate((el) => {
    (el as unknown as { value: string }).value = "x^2";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(mathField).not.toHaveClass(/\bempty\b/);
});

test("se puede escribir con el teclado en una ecuación recién insertada (en línea y en bloque)", async ({
  page,
}) => {
  // Regresión: ProseMirror marcaba el <math-field> con contenteditable="false"
  // y MathLive 0.111 lo trataba como de solo lectura — ninguna tecla entraba.
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  for (const [button, name] of [
    ["Ecuación", "Ecuación"],
    ["Ecuación en bloque", "Ecuación en bloque"],
  ] as const) {
    await clickRibbonCommand(page, button, "Insertar");
    const field = page.locator(`.editor-slot.active math-field[aria-label="${name}"]`);
    // Sin esperar a nada: las teclas que llegan antes de que MathLive esté
    // montado se retienen y se reproducen (antes se perdían las primeras).
    await page.keyboard.type("x^2");
    await expect(field).toBeFocused();
    await expect
      .poll(() => field.evaluate((el) => (el as unknown as { value: string }).value))
      .toBe("x^2");
    // El documento guarda el LaTeX escrito.
    await page.keyboard.press("Escape");
    await page.locator(".editor-slot.active .tiptap").press("End");
  }
});

test("una ecuación se incorpora al grafo solo al activar cálculo vivo", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.isTauri = true;
    w.__liveRequests = [];
    let next = 1;
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 8;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_sheet") {
          const blocks = args.blocks as { id: string; source: string; latex?: boolean }[];
          (w.__liveRequests as unknown[]).push(blocks);
          return blocks.map((b) => ({
            id: b.id,
            defines: "V",
            uses: [],
            value: b.source === "V=2" ? 2 : 3,
            error: null,
          }));
        }
        return null;
      },
    };
  });
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");
  const field = editor.locator("math-field.math-block-field");
  const toggle = editor.getByRole("button", { name: "Cálculo vivo" });
  const result = editor.locator(".math-live-result");
  const setLatex = (latex: string) =>
    field.evaluate((el, value) => {
      (el as unknown as { value: string }).value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, latex);
  const lastBlocks = () =>
    page.evaluate(() => {
      const requests = (window as unknown as { __liveRequests: unknown[][] }).__liveRequests;
      return requests[requests.length - 1];
    });
  await setLatex("V=2");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(result).toBeHidden();
  await expect.poll(lastBlocks).toEqual([]);
  await toggle.click();
  await expect
    .poll(lastBlocks)
    .toEqual([
      expect.objectContaining({ id: expect.stringMatching(/^math:/), source: "V=2", latex: true }),
    ]);
  await expect(result).toHaveText("2");
  await setLatex("V=3");
  await expect(result).toHaveText("3");
  await toggle.click();
  await expect.poll(lastBlocks).toEqual([]);
  await expect(result).toBeHidden();
});

import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Pendiente/obsoleto (ADR-0007 §5): mientras se escribe en un bloque,
 * hasta que llega el resultado nuevo del núcleo, el bloque editado se
 * marca "pending" y sus dependientes (según el último grafo conocido)
 * "stale" — el valor en pantalla podría ya no ser el correcto. Ninguno de
 * los dos cambia el TEXTO mostrado (solo color/subrayado): un lector de
 * pantalla no recibe un anuncio por cada tecla, solo cuando llega el
 * resultado de verdad. El núcleo se simula con una demora controlable
 * para poder observar el estado transitorio antes de que se resuelva.
 */

type Req = { blocks: { id: string; source: string }[]; locale: string };

async function installDelayableSheetMock(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__sheetRequests = [] as Req[];
    w.__sheetDelayMs = 0;
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 5;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_sheet") {
          const req = args as unknown as Req;
          (w.__sheetRequests as Req[]).push(req);
          const delay = w.__sheetDelayMs as number;
          if (delay > 0) await new Promise((r) => setTimeout(r, delay));
          return req.blocks.map((b) => {
            const m = b.source.match(/^(\w+)\s*:=\s*(.+)$/);
            const defines = m ? m[1] : null;
            // Expresiones reales sencillas, suficientes para esta prueba:
            // números, +, *, y un nombre ya definido antes en la petición.
            const values = new Map<string, number>();
            for (const blk of req.blocks) {
              const mm = blk.source.match(/^(\w+)\s*:=\s*(.+)$/);
              if (!mm) continue;
              const expr = mm[2].trim();
              const n = Number(expr);
              if (!Number.isNaN(n)) {
                values.set(mm[1], n);
                continue;
              }
              const bin = expr.match(/^(\w+)\s*([*+])\s*(\w+|[\d.]+)$/);
              if (bin) {
                const left = values.get(bin[1]);
                const rightNum = Number(bin[3]);
                const right = Number.isNaN(rightNum) ? values.get(bin[3]) : rightNum;
                if (left !== undefined && right !== undefined)
                  values.set(mm[1], bin[2] === "*" ? left * right : left + right);
              }
            }
            const value = defines ? (values.get(defines) ?? null) : null;
            // `uses`: nombres referenciados en la expresión (el lado
            // derecho de `:=` si define algo, si no, toda la fuente),
            // salvo el propio nombre que define — igual que el núcleo
            // real: un bloque que define también puede usar otros.
            const rhs = m ? m[2] : b.source;
            const uses = [...rhs.matchAll(/\b([A-Za-z]\w*)\b/g)]
              .map((x) => x[1])
              .filter((n) => n !== defines);
            return {
              id: b.id,
              defines,
              uses,
              value,
              displayValue: value,
              unit: "",
              dimension: "1",
              error: value === null ? "sin resolver" : null,
            };
          });
        }
        return null;
      },
    };
  });
}

const setDelay = (page: Page, ms: number) =>
  page.evaluate((d) => ((window as unknown as { __sheetDelayMs: number }).__sheetDelayMs = d), ms);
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
  await input.pressSequentially(source);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("al editar, el bloque se marca pendiente y sus dependientes obsoletos hasta el resultado nuevo", async ({
  page,
}) => {
  await installDelayableSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "R := 4.7");
  await addCalc(page, "V := R * 2");
  await expect(blocks(page).nth(1).locator(".calculation-result")).toHaveText("9.4");

  await setDelay(page, 1500);
  const rResult = blocks(page).nth(0).locator(".calculation-result");
  const vResult = blocks(page).nth(1).locator(".calculation-result");
  const rText = await rResult.textContent();
  const vText = await vResult.textContent();

  const rInput = blocks(page).nth(0).locator("input");
  await rInput.click();
  await rInput.press("End");
  await rInput.pressSequentially("0");
  // Mientras se espera el resultado nuevo: R pendiente, V obsoleto — y
  // NINGUNO cambió todavía su texto (nada que un lector de pantalla
  // anuncie de más).
  await expect(blocks(page).nth(0)).toHaveClass(/calculation-pending/);
  await expect(blocks(page).nth(1)).toHaveClass(/calculation-stale/);
  await expect(rResult).toHaveText(rText!);
  await expect(vResult).toHaveText(vText!);
  await expect(vResult).toHaveCSS("text-decoration-line", "underline");
  const rColor = await rResult.evaluate((el) => getComputedStyle(el).color);
  const vColor = await vResult.evaluate((el) => getComputedStyle(el).color);
  expect(rColor).not.toBe(vColor); // "pending" y "stale" se ven distintos

  // Llega el resultado nuevo (R := 4.70, el mismo valor con un dígito
  // más): se limpian los dos estados transitorios.
  await expect.poll(async () => (await lastRequest(page))?.blocks[0]?.source).toBe("R := 4.70");
  await expect(blocks(page).nth(0)).not.toHaveClass(/calculation-pending/);
  await expect(blocks(page).nth(1)).not.toHaveClass(/calculation-stale/);
  await expect(rResult).toHaveText("4.7");
  await expect(vResult).toHaveText("9.4");
});

test("un bloque que no depende del editado no se marca obsoleto", async ({ page }) => {
  await installDelayableSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "R := 4.7");
  await addCalc(page, "V := R * 2");
  await addCalc(page, "Q := 10");
  await expect(blocks(page).nth(2).locator(".calculation-result")).toHaveText("10");

  await setDelay(page, 1500);
  const rInput = blocks(page).nth(0).locator("input");
  await rInput.click();
  await rInput.press("End");
  await rInput.pressSequentially("0");
  await expect(blocks(page).nth(1)).toHaveClass(/calculation-stale/);
  await expect(blocks(page).nth(2)).not.toHaveClass(/calculation-stale/);
  await expect(blocks(page).nth(2)).not.toHaveClass(/calculation-pending/);
});

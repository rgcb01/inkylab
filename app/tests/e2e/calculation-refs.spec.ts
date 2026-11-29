import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Referencias por id (ADR-0007 §2): una fórmula que usa un nombre recuerda,
 * de la evaluación anterior, a qué bloque concreto resolvió (su id) — no
 * solo el nombre. Si ese nombre deja de resolver por sí solo porque su
 * definidor cambió de nombre, la referencia SOBREVIVE (sigue usando su
 * valor) y el texto se reescribe solo para decir el nombre nuevo, en vez de
 * quedar "no definida" como con una resolución solo por nombre. El núcleo
 * real vive en sheet.rs (probado ahí con sus propios casos); aquí se mock-ea
 * con la misma regla mínima para probar el cableado del lado del cliente
 * (la caché de referencias y la reescritura del texto), no el algoritmo.
 */

type Req = { blocks: { id: string; source: string; refs: Record<string, string> }[] };

async function installRefsAwareSheetMock(page: Page) {
  await page.addInitScript(() => {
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
        if (cmd === "file_schema_version") return 6;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_sheet") {
          const req = args as unknown as Req;
          (w.__sheetRequests as Req[]).push(req);
          const defines = new Map<string, { id: string; value: number }>();
          for (const b of req.blocks) {
            const m = b.source.match(/^(\w+)\s*:=\s*([\d.]+)$/);
            if (m) defines.set(m[1], { id: b.id, value: Number(m[2]) });
          }
          const byId = new Map(req.blocks.map((b) => [b.id, b]));
          return req.blocks.map((b) => {
            const m = b.source.match(/^(\w+)\s*:=\s*(.+)$/);
            const rhs = m ? m[2] : b.source;
            const uses = [...rhs.matchAll(/\b([A-Za-z]\w*)\b/g)]
              .map((x) => x[1])
              .filter((n) => n !== (m ? m[1] : null));
            const resolvedRefs: Record<string, string> = {};
            const renamed: [string, string][] = [];
            let ok = true;
            let value = 0;
            const mul = rhs.match(/^(\w+)\s*\*\s*([\d.]+)$/);
            for (const name of uses) {
              let def = defines.get(name);
              let effectiveName = name;
              if (!def) {
                // No resuelve por nombre: probar la referencia guardada.
                const storedId = b.refs[name];
                const storedBlock = storedId ? byId.get(storedId) : undefined;
                const storedDef = storedBlock?.source.match(/^(\w+)\s*:=\s*([\d.]+)$/);
                if (storedBlock && storedDef) {
                  effectiveName = storedDef[1];
                  def = { id: storedBlock.id, value: Number(storedDef[2]) };
                  if (effectiveName !== name) renamed.push([name, effectiveName]);
                }
              }
              if (!def) {
                ok = false;
                continue;
              }
              resolvedRefs[effectiveName] = def.id;
              if (mul && mul[1] === name) value = def.value * Number(mul[2]);
            }
            if (m && !mul && uses.length === 0) value = Number(rhs);
            return {
              id: b.id,
              defines: m ? m[1] : null,
              uses,
              value: ok ? value : null,
              displayValue: ok ? value : null,
              unit: "",
              dimension: "1",
              error: ok ? null : "no definida",
              resolvedRefs,
              renamed,
            };
          });
        }
        return null;
      },
    };
  });
}

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".calculation-block");
const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __sheetRequests: Req[] }).__sheetRequests;
    return all[all.length - 1];
  });

async function addCalc(page: Page, source: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const input = blocks(page).last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("renombrar el definidor no rompe a quien lo usaba: la referencia sobrevive y el texto se reescribe", async ({
  page,
}) => {
  await installRefsAwareSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "R := 4.7");
  await addCalc(page, "V := R * 2");
  await expect(blocks(page).nth(1).locator(".calculation-result")).toHaveText("9.4");

  // Renombrar R a Rload (editar el definidor, no quien lo usa).
  const rInput = blocks(page).nth(0).locator("input");
  await rInput.click();
  await rInput.press("Home");
  for (let i = 0; i < "R".length; i++) await rInput.press("Delete");
  await rInput.pressSequentially("Rload");

  // El valor sigue siendo el correcto (nunca pasa por "no definida"): la
  // referencia sobrevivió, no se reasignó en silencio ni se rompió.
  await expect(blocks(page).nth(1).locator(".calculation-result")).toHaveText("9.4");
  // El texto de quien lo usaba se reescribió solo para decir el nombre nuevo.
  await expect(blocks(page).nth(1).locator("input")).toHaveValue("V := Rload * 2");

  // Una vez reescrito, la petición siguiente ya manda el nombre nuevo
  // directamente (sin necesitar más la referencia para este nombre).
  await expect
    .poll(async () => (await lastRequest(page))?.blocks[1]?.source)
    .toBe("V := Rload * 2");
});

test("sin referencia guardada (recién escrito), un nombre que no resuelve es simplemente 'no definida'", async ({
  page,
}) => {
  await installRefsAwareSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "V := Q * 2");
  await expect(blocks(page).nth(0).locator(".calculation-result")).toHaveText("no definida");
});

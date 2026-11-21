import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Capítulos (ADR-0008, resto del punto 1) y alcances de cálculo por
 * capítulo (ADR-0007 §3), lado de la interfaz: qué marca queda en el
 * documento, qué capítulo (scope) y visibilidad (privada/pública/global) se
 * mandan al núcleo para cada bloque de cálculo, y cómo lo refleja el
 * inspector y la navegación. El navegador no tiene el núcleo real (como en
 * calculation-sheet.spec.ts): la resolución real de nombres por alcance —
 * dos capítulos con el mismo nombre, una global que los cruza — la
 * prueban `crates/engineering-core/src/sheet.rs` y, en la app nativa,
 * `app/scripts/native-chapters-check.mjs`.
 */

type ReqBlock = {
  id: string;
  source: string;
  scope: number;
  page: number;
  visibility: string;
  chapterTitle?: string;
};
type Req = { blocks: ReqBlock[]; locale: string };

async function installSheetMock(page: Page) {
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
          return req.blocks.map((b) => {
            // No hace falta resolver de verdad (eso lo prueba sheet.rs):
            // solo que `defines` llegue al inspector para lo que esta
            // prueba verifica (la casilla Global solo se ofrece para un
            // bloque que define algo).
            const name = b.source.split(":=")[0]?.trim();
            const defines = b.source.includes(":=") && name ? name : null;
            return {
              id: b.id,
              defines,
              uses: [],
              value: null,
              displayValue: null,
              unit: "",
              dimension: "1",
              error: null,
            };
          });
        }
        return null;
      },
    };
  });
}

const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __sheetRequests: Req[] }).__sheetRequests;
    return all[all.length - 1];
  });
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const slot = (page: Page) => page.locator(".editor-slot.active");
const calcBlocks = (page: Page) => editor(page).locator(".calculation-block");
const chapterMarkers = (page: Page) => editor(page).locator(".chapter-start-marker");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });

/** Un cálculo o un capítulo se escriben en su propio campo (como la
    expresión de un cálculo, fuera del modelo de ProseMirror): la
    selección del documento en sí no se mueve al escribir ahí. Un comando
    posterior que inserta por posición (Capítulo nuevo, igual que Página
    nueva) usa esa selección, así que primero se lleva explícitamente al
    final real del documento (Ctrl+Fin) — lo mismo que haría alguien que
    quiere seguir agregando al final. */
async function toEnd(page: Page) {
  await editor(page).locator("> p").first().click();
  await page.keyboard.press("Control+End");
}

async function addCalc(page: Page, source: string) {
  await toEnd(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const input = calcBlocks(page).last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

async function addChapter(page: Page, title?: string) {
  await toEnd(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Capítulo nuevo", exact: true })
    .click();
  if (title !== undefined) {
    const input = chapterMarkers(page).last().locator(".chapter-title-input");
    await input.click();
    await input.pressSequentially(title);
  }
}

test.use({ viewport: { width: 1600, height: 900 } });

test("Capítulo nuevo empieza hoja nueva, se puede titular y aparece en Navegación", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await page.keyboard.type("Portada");
  await addChapter(page);
  await expect(chapterMarkers(page)).toHaveCount(1);
  await expect(slot(page).locator(".page-sheet")).toHaveCount(2);

  const nav = page.getByRole("navigation", { name: "Navegación de documentos" });
  await expect(nav.getByRole("button", { name: "(capítulo sin título)" })).toBeVisible();

  await chapterMarkers(page).first().locator(".chapter-title-input").fill("Resultados");
  await expect(nav.getByRole("button", { name: "Resultados" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "(capítulo sin título)" })).toHaveCount(0);

  // Clic en Navegación mueve el cursor al capítulo (sin escribir letras).
  await editor(page).locator("p").first().click();
  await nav.getByRole("button", { name: "Resultados" }).click();
  await page.keyboard.type("X");
  await expect(chapterMarkers(page).first().locator(".chapter-title-input")).toHaveValue(
    "ResultadosX",
  );
});

test("cada cálculo manda su capítulo (scope) al núcleo; aumenta en cada capítulo nuevo", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "a := 1"); // antes de cualquier capítulo: scope 0
  await addChapter(page, "Uno");
  await addCalc(page, "b := 2"); // dentro del primer capítulo: scope 1
  await addCalc(page, "c := 3"); // mismo capítulo: también scope 1
  await addChapter(page, "Dos");
  await addCalc(page, "d := 4"); // segundo capítulo: scope 2

  await expect.poll(async () => (await lastRequest(page))?.blocks.length).toBe(4);
  const req = await lastRequest(page);
  const scopes = req.blocks.map((b: ReqBlock) => [b.source, b.scope]);
  expect(scopes).toEqual([
    ["a := 1", 0],
    ["b := 2", 1],
    ["c := 3", 1],
    ["d := 4", 2],
  ]);
  expect(req.blocks.every((b: ReqBlock) => b.visibility === "public")).toBe(true);
});

test("cada cálculo manda el título de su capítulo (referencia calificada, ADR-0007 §3)", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "a := 1"); // sin capítulo todavía: sin título
  await addChapter(page, "Ensayo A");
  await addCalc(page, "b := 2");
  await addChapter(page); // sin título
  await addCalc(page, "c := 3");

  await expect.poll(async () => (await lastRequest(page))?.blocks.length).toBe(3);
  const req = await lastRequest(page);
  const titles = req.blocks.map((b: ReqBlock) => [b.source, b.chapterTitle]);
  expect(titles).toEqual([
    ["a := 1", undefined],
    ["b := 2", "Ensayo A"],
    ["c := 3", undefined],
  ]);
});

test("elegir visibilidad en el inspector la manda al núcleo y muestra la insignia (salvo pública)", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  await addCalc(page, "Vref := 12");
  await calcBlocks(page).first().locator(".calculation-equals").click();
  const select = inspector(page).getByLabel("Visibilidad", { exact: true });
  await expect(select).toHaveValue("public");
  await expect(editor(page).locator(".calculation-global-badge:not([hidden])")).toHaveCount(0);

  await select.selectOption("global");
  await expect.poll(async () => (await lastRequest(page))?.blocks[0]?.visibility).toBe("global");
  await expect(editor(page).locator(".calculation-global-badge:not([hidden])")).toHaveCount(1);
  // El atributo se guarda en el archivo (esquema 6): verificado en nativo
  // con un borrador real (native-chapters-check.mjs), igual que los demás
  // atributos de un nodo con vista propia (`data-expression`, `data-calc-id`).

  await select.selectOption("private");
  await expect.poll(async () => (await lastRequest(page))?.blocks[0]?.visibility).toBe("private");
  await expect(editor(page).locator(".calculation-global-badge:not([hidden])")).toHaveCount(1);

  await select.selectOption("public");
  await expect.poll(async () => (await lastRequest(page))?.blocks[0]?.visibility).toBe("public");
  await expect(editor(page).locator(".calculation-global-badge:not([hidden])")).toHaveCount(0);
});

test("Capítulo actual en el inspector sigue al cursor", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await page.keyboard.type("Intro");
  await addChapter(page, "Primero");
  // El foco quedó en el título del capítulo (campo propio, fuera de
  // ProseMirror); volver al documento antes de escribir cuerpo de texto.
  await toEnd(page);
  await page.keyboard.type("Texto del primero");
  await addChapter(page, "Segundo");
  await toEnd(page);
  await page.keyboard.type("Texto del segundo");

  await expect(inspector(page).getByText("Capítulo actual")).toBeVisible();
  await expect(inspector(page).getByText("Segundo", { exact: true })).toBeVisible();

  await editor(page).getByText("Texto del primero").click();
  await expect(inspector(page).getByText("Primero", { exact: true })).toBeVisible();

  // Antes de cualquier capítulo: sin sección "Capítulo actual".
  await editor(page).getByText("Intro").click();
  await expect(inspector(page).getByText("Capítulo actual")).toHaveCount(0);
});

test("pegar un capítulo duplicado le da otra identidad (dos alcances distintos)", async ({
  page,
}) => {
  // El marcador de capítulo tiene su propia vista (como el de cálculo):
  // su id no aparece en el HTML en vivo (`innerHTML`, solo en el
  // serializado) — se comprueba el efecto real: que los dos capítulos
  // pegados siguen siendo alcances distintos, no uno fusionado con el
  // id repetido. `uniqueIds.ts` es el mismo código ya probado para
  // páginas y cálculos; aquí se prueba su efecto en capítulos.
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  const id = "11111111-2222-3333-4444-555555555555";
  const html =
    `<div data-chapter-start data-chapter-id="${id}" data-chapter-title="A"></div>` +
    `<div data-calculation data-expression="x := 1"></div>` +
    `<div data-chapter-start data-chapter-id="${id}" data-chapter-title="B"></div>` +
    `<div data-calculation data-expression="y := 2"></div>`;
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  await expect(chapterMarkers(page)).toHaveCount(2);
  const titles = await chapterMarkers(page)
    .locator(".chapter-title-input")
    .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  expect(titles).toEqual(["A", "B"]);
  await expect.poll(async () => (await lastRequest(page))?.blocks.length).toBe(2);
  const scopes = (await lastRequest(page)).blocks.map((b: ReqBlock) => b.scope);
  expect(new Set(scopes).size).toBe(2);
});

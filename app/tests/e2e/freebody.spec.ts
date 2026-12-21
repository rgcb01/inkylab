import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  newDocument,
  clickRibbonCommand,
  ribbonCommandLocator,
  FREEBODY_TAB,
} from "./ribbonTestUtils";

/**
 * Cuerpo libre (M14, primera porción — docs/adr/0015-free-body-statics.md).
 * Prueba el CABLEADO del lado cliente: qué expresiones se mandan a la hoja,
 * qué pide `solve_free_bodies` y que el dibujo, el texto y el Inspector
 * muestren lo que el núcleo devuelve. El álgebra real (ΣF = 0, ΣM = 0) ya
 * está probada en `engineering_core::statics` y en el despachador de
 * src-tauri; este mock solo devuelve respuestas fijas.
 */

type SheetReq = { blocks: { id: string; source: string }[] };
type LoadReq = {
  id: string;
  kind: string;
  name: string;
  valueId: string;
  positionId: string;
  angle: number;
  endValueId?: string;
  endPositionId?: string;
};
type SupportReq = { id: string; kind: string; name: string; positionId: string; angle: number };
type BodyReq = { id: string; lengthId: string; loads: LoadReq[]; supports: SupportReq[] };
type SolveReq = { blocks: { id: string; source: string }[]; bodies: BodyReq[] };

/** Valor SI de cada fuente exacta que puede aparecer en estas pruebas. */
const SI: Record<string, [number, number, string]> = {
  "4 m": [4, 4, "m"],
  "0 m": [0, 0, "m"],
  "2 m": [2, 2, "m"],
  "3 m": [3, 3, "m"],
  "F1 := 10 kN": [10000, 10, "kN"],
  "F1 := 20 kN": [20000, 20, "kN"],
  "F2 := 1 kN": [1000, 1, "kN"],
  "M1 := 1 kN·m": [1000, 1, "kN·m"],
  "q1 := 1 kN/m": [1000, 1, "kN/m"],
  "q1 := 2 kN/m": [2000, 2, "kN/m"],
  "3 kN/m": [3000, 3, "kN/m"],
};

async function installMock(page: Page) {
  await page.addInitScript((SI: Record<string, [number, number, string]>) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__solveRequests = [] as unknown[];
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
          const req = args as unknown as SheetReq;
          return req.blocks.map((b) => {
            const r = SI[b.source];
            return {
              id: b.id,
              defines: b.source.includes(":=") ? b.source.split(":=")[0].trim() : null,
              uses: [],
              value: r ? r[0] : null,
              displayValue: r ? r[1] : null,
              unit: r ? r[2] : "",
              dimension: "1",
              error: r ? null : `sin respuesta para ${b.source}`,
            };
          });
        }
        if (cmd === "solve_free_bodies") {
          const req = args as unknown as SolveReq;
          (w.__solveRequests as SolveReq[]).push(req);
          const q = (value: number, displayValue: number, unit: string) => ({
            value,
            displayValue,
            unit,
          });
          return req.bodies.map((b) => {
            const shownOf = (id: string) => {
              const r = SI[req.blocks.find((x) => x.id === id)?.source ?? ""];
              return r ? q(r[0], r[1], r[2]) : null;
            };
            const loads = b.loads.map((l) => ({
              id: l.id,
              value: shownOf(l.valueId),
              endValue: l.kind === "distributed" ? shownOf(l.endValueId ?? l.valueId) : null,
            }));
            if (b.supports.length < 2) {
              return {
                id: b.id,
                loads,
                reactions: [],
                residualForce: null,
                residualMoment: null,
                diagram: null,
                error: "mecanismo (mock)",
              };
            }
            // Respuesta fija "de juguete": 5 kN hacia arriba en cada apoyo.
            return {
              id: b.id,
              loads,
              reactions: b.supports.map((s) => ({
                id: s.id,
                fx: q(0, 0, "N"),
                fy: q(5000, 5, "kN"),
                moment: null,
                normal: s.kind === "roller" ? q(5000, 5, "kN") : null,
              })),
              residualForce: q(0, 0, "N"),
              residualMoment: q(0, 0, "N·m"),
              // Forma fija "de juguete" (viga de 4 m con 10 kN al centro).
              diagram: {
                points: [
                  { x: 0, shear: 0, moment: 0 },
                  { x: 0, shear: 5000, moment: 0 },
                  { x: 2, shear: 5000, moment: 10000 },
                  { x: 2, shear: -5000, moment: 10000 },
                  { x: 4, shear: -5000, moment: 0 },
                  { x: 4, shear: 0, moment: 0 },
                ],
                maxShear: { x: q(0, 0, "m"), value: q(5000, 5, "kN") },
                maxMoment: { x: q(2, 2, "m"), value: q(10000, 10, "kN·m") },
                minMoment: { x: q(0, 0, "m"), value: q(0, 0, "N·m") },
              },
              error: null,
            };
          });
        }
        return null;
      },
    };
  }, SI);
}

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const block = (page: Page) => editor(page).locator(".freebody-block").first();
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const lastSolve = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests;
    if (!all.length) throw new Error("solve_free_bodies nunca se llamó");
    return all[all.length - 1];
  });

async function insertFreeBody(page: Page) {
  await clickRibbonCommand(page, "Cuerpo libre", "Contenido científico");
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
}

test.beforeEach(async ({ page }) => {
  await installMock(page);
  await page.goto("/");
  await newDocument(page);
});

test("insertar un cuerpo libre lo resuelve y muestra las reacciones en el dibujo y en texto", async ({
  page,
}) => {
  await insertFreeBody(page);
  await expect(block(page)).toBeVisible();
  // Viga simplemente apoyada por defecto: A (articulación), B (rodillo) y F1.
  await expect(block(page).getByRole("button", { name: "Articulación A" })).toBeVisible();
  await expect(block(page).getByRole("button", { name: "Rodillo B" })).toBeVisible();
  await expect(block(page).getByRole("button", { name: "Fuerza F1" })).toBeVisible();

  const req = await lastSolve(page);
  expect(req.bodies).toHaveLength(1);
  const body = req.bodies[0];
  expect(body.loads.map((l) => [l.kind, l.name, l.angle])).toEqual([["force", "F1", 270]]);
  expect(body.supports.map((s) => [s.kind, s.name, s.angle])).toEqual([
    ["pin", "A", 0],
    ["roller", "B", 90],
  ]);
  const sourceOf = (id: string) => req.blocks.find((b) => b.id === id)?.source;
  expect(sourceOf(body.lengthId)).toBe("4 m");
  expect(sourceOf(body.loads[0].valueId)).toBe("F1 := 10 kN");
  expect(sourceOf(body.loads[0].positionId)).toBe("2 m");

  await expect(block(page).locator(".freebody-value", { hasText: "F1 = 10 kN" })).toBeVisible();
  await expect(block(page).locator(".freebody-result").first()).toHaveText(
    "A: Ax = 0 N · Ay = 5 kN",
  );
  await expect(block(page).locator(".freebody-reaction")).toHaveCount(2);
  await expect(block(page).getByRole("status")).toContainText("Bn = 5 kN");
  await expect(page.getByRole("tab", { name: FREEBODY_TAB })).toBeVisible();
});

test("el Inspector edita el largo sin selección y la magnitud de una fuerza seleccionada", async ({
  page,
}) => {
  await insertFreeBody(page);
  await block(page)
    .locator(".freebody-canvas")
    .click({ position: { x: 5, y: 5 } });
  const length = inspector(page).getByRole("textbox", { name: "Largo" });
  await expect(length).toHaveValue("4 m");

  await block(page).getByRole("button", { name: "Fuerza F1" }).click();
  const magnitude = inspector(page).getByRole("textbox", { name: "Magnitud" });
  await expect(magnitude).toHaveValue("10 kN");
  await magnitude.fill("20 kN");
  await expect(block(page).locator(".freebody-value", { hasText: "F1 = 20 kN" })).toBeVisible();
  const req = await lastSolve(page);
  expect(req.blocks.some((b) => b.source === "F1 := 20 kN")).toBe(true);
});

test("agregar y eliminar elementos desde la pestaña contextual; sin apoyos suficientes hay diagnóstico", async ({
  page,
}) => {
  await insertFreeBody(page);
  await block(page)
    .locator(".freebody-canvas")
    .click({ position: { x: 5, y: 5 } });
  const del = await ribbonCommandLocator(page, "Eliminar elemento", "Edición");
  await expect(del).toBeDisabled();

  await clickRibbonCommand(page, "Fuerza", "Cargas");
  await expect(block(page).getByRole("button", { name: "Fuerza F2" })).toBeVisible();
  await expect(inspector(page).getByRole("textbox", { name: "Magnitud" })).toHaveValue("1 kN");

  await block(page).getByRole("button", { name: "Rodillo B" }).click();
  await clickRibbonCommand(page, "Eliminar elemento", "Edición");
  await expect(block(page).getByRole("button", { name: "Rodillo B" })).toHaveCount(0);
  await expect(block(page).locator(".freebody-diagnostic")).toHaveText("mecanismo (mock)");
  await expect(block(page).getByRole("status")).toHaveText("mecanismo (mock)");
});

test("los elementos del cuerpo libre se alcanzan con Tab", async ({ page }) => {
  await insertFreeBody(page);
  await block(page).getByRole("button", { name: "Articulación A" }).focus();
  await page.keyboard.press("Tab");
  await expect(block(page).getByRole("button", { name: "Rodillo B" })).toBeFocused();
  await expect(inspector(page).getByRole("textbox", { name: "Posición" })).toHaveValue("4 m");
});

test("sin violaciones de axe con un cuerpo libre resuelto", async ({ page }) => {
  await insertFreeBody(page);
  await expect(block(page).locator(".freebody-result").first()).toBeVisible();
  const results = await new AxeBuilder({ page }).include(".freebody-block").analyze();
  expect(results.violations).toEqual([]);
});

test("una carga distribuida se agrega sobre toda la barra y se manda con su tramo", async ({
  page,
}) => {
  await insertFreeBody(page);
  await clickRibbonCommand(page, "Distribuida", "Cargas");
  await expect(block(page).getByRole("button", { name: "Carga distribuida q1" })).toBeVisible();
  await expect(inspector(page).getByRole("textbox", { name: "Intensidad inicial" })).toHaveValue(
    "1 kN/m",
  );
  await expect(inspector(page).getByRole("textbox", { name: "Inicio", exact: true })).toHaveValue(
    "0 m",
  );
  await expect(inspector(page).getByRole("textbox", { name: "Fin", exact: true })).toHaveValue(
    "4 m",
  );
  await expect(block(page).locator(".freebody-value", { hasText: "q1 = 1 kN/m" })).toBeVisible();

  let req = await lastSolve(page);
  let load = req.bodies[0].loads.find((l) => l.kind === "distributed")!;
  const sourceOf = (id: string | undefined) => req.blocks.find((b) => b.id === id)?.source;
  expect(sourceOf(load.valueId)).toBe("q1 := 1 kN/m");
  expect(sourceOf(load.positionId)).toBe("0 m");
  expect(sourceOf(load.endPositionId)).toBe("4 m");
  // Intensidad final vacía: uniforme, no se manda.
  expect(load.endValueId).toBeUndefined();
  expect(load.angle).toBe(270);

  // Trapezoidal: la intensidad final viaja como su propia expresión.
  await inspector(page).getByRole("textbox", { name: "Intensidad final" }).fill("3 kN/m");
  await expect(
    block(page).locator(".freebody-value", { hasText: "q1 = 1 → 3 kN/m" }),
  ).toBeVisible();
  req = await lastSolve(page);
  load = req.bodies[0].loads.find((l) => l.kind === "distributed")!;
  expect(sourceOf(load.endValueId)).toBe("3 kN/m");
});

test("los diagramas de cortante y momento se dibujan con sus extremos en texto", async ({
  page,
}) => {
  await insertFreeBody(page);
  await expect(block(page).locator(".freebody-diagram")).toHaveCount(2);
  await expect(
    block(page).locator(".freebody-result", { hasText: "Vmáx = 5 kN (x = 0 m)" }),
  ).toBeVisible();
  await expect(
    block(page).locator(".freebody-result", { hasText: "Mmáx = 10 kN·m (x = 2 m)" }),
  ).toBeVisible();
  await expect(block(page).getByRole("status")).toContainText("Mmáx = 10 kN·m");
  await expect(
    block(page).locator(".freebody-diagram-value", { hasText: "10 kN·m" }),
  ).toBeVisible();
  // Sin solución, no hay diagramas.
  await block(page).getByRole("button", { name: "Rodillo B" }).click();
  await clickRibbonCommand(page, "Eliminar elemento", "Edición");
  await expect(block(page).locator(".freebody-diagram")).toHaveCount(0);
});

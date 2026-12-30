import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Edición del alumno y del profesor (ADR-0088): la solución de un problema
 * se escribe en la hoja, sale solo en la edición del profesor (hoja,
 * impresión y exportación) y «Crear solucionario» la junta con su problema
 * y su respuesta en un documento aparte.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const solutions = (page: Page) => editor(page).locator(".problem-solution");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-edition-"));

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function review(page: Page, name: string) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  return page.getByRole("tabpanel").getByRole("button", { name, exact: true });
}

async function references(page: Page, name: string) {
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  return page.getByRole("tabpanel").getByRole("button", { name, exact: true });
}

const BOOK =
  `<div data-chapter-start data-chapter-id="c1" data-chapter-title="Primera ley"></div>` +
  `<p>Texto del capítulo.</p>` +
  `<div data-textbook-box="problems"><ol>` +
  `<li><p>Un gas se expande.<span data-answer-id="a1"><span class="answer-body">W = 3 kJ</span></span></p>` +
  `<div data-problem-solution><p>Por la primera ley, W = P ΔV = 3 kJ.</p></div></li>` +
  `<li><p>Una turbina adiabática.</p></li>` +
  `</ol></div>`;

test("la solución sale solo en la edición del profesor", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, BOOK);
  // Alumno, por omisión: la solución no ocupa lugar.
  await expect(solutions(page)).toHaveCount(1);
  await expect(solutions(page)).toBeHidden();
  const teacher = await review(page, "Edición del profesor");
  await expect(teacher).toHaveAttribute("aria-pressed", "false");
  await teacher.click();
  await expect(teacher).toHaveAttribute("aria-pressed", "true");
  await expect(solutions(page)).toBeVisible();
  const label = await solutions(page).evaluate((el) => getComputedStyle(el, "::before").content);
  expect(label).toBe('"Solución"');
  // Al imprimir, igual que en la hoja.
  await page.emulateMedia({ media: "print" });
  await expect(solutions(page)).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  const axe = await new AxeBuilder({ page }).include(".editor-slot.active").analyze();
  expect(axe.violations).toEqual([]);
  if (process.env.OUT)
    await editor(page)
      .locator(".textbook-box-problems")
      .screenshot({ path: `${process.env.OUT}/teacher.png` });
  await teacher.click();
  await expect(solutions(page)).toBeHidden();
});

test("Solución en el problema del cursor; una por problema", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, BOOK);
  // En el segundo problema, sin solución.
  await editor(page).getByText("Una turbina adiabática.").click();
  await (await references(page, "Solución")).click();
  // Pasa a la edición del profesor para verla.
  await expect(page.getByText("Se pasó a la edición del profesor")).toBeVisible();
  await expect(solutions(page)).toHaveCount(2);
  await expect(solutions(page).nth(1)).toBeVisible();
  await page.keyboard.type("Expansión isentrópica.");
  await expect(solutions(page).nth(1)).toHaveText("Expansión isentrópica.");
  // Ya tiene: el botón se apaga.
  await expect(await references(page, "Solución")).toBeDisabled();
  // Fuera de un problema, también.
  await editor(page).getByText("Texto del capítulo.").click();
  await expect(await references(page, "Solución")).toBeDisabled();
  // Vuelve a la del alumno para no afectar a otras pruebas.
  await (await review(page, "Edición del profesor")).click();
});

test("Word y LaTeX siguen la edición", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, BOOK);
  const latex = async () => {
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    const download = page.waitForEvent("download");
    await fileView(page).getByRole("button", { name: "Exportar a LaTeX", exact: true }).click();
    const d = await download;
    const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
    await d.saveAs(path);
    return (await JSZip.loadAsync(readFileSync(path))).file("main.tex")!.async("string");
  };
  const student = await latex();
  expect(student).toContain("Un gas se expande.");
  expect(student).not.toContain("primera ley, W");
  await (await review(page, "Edición del profesor")).click();
  const teacher = await latex();
  expect(teacher).toContain("\\textbf{Solución}");
  expect(teacher).toContain("Por la primera ley");
  await (await review(page, "Edición del profesor")).click();
});

test("Crear solucionario abre un documento con problemas, respuestas y soluciones", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, BOOK);
  const tabs = page.locator(".document-tab");
  const before = await tabs.count();
  await (await review(page, "Crear solucionario")).click();
  await expect(tabs).toHaveCount(before + 1);
  await expect(page.getByText("Solucionario creado: 2 problemas, 1 con solución.")).toBeVisible();
  const ed = editor(page);
  await expect(ed.locator("h1")).toHaveText(/^Solucionario — /);
  await expect(ed.locator("h2")).toHaveText("Capítulo 1. Primera ley");
  await expect(ed.locator("h3")).toHaveText(["Problema 1.1", "Problema 1.2"]);
  await expect(ed).toContainText("Respuesta: W = 3 kJ");
  await expect(ed).toContainText("Por la primera ley, W = P ΔV = 3 kJ.");
  await expect(ed).toContainText("Sin solución escrita.");
  // En el solucionario la solución es texto común: se ve en cualquier
  // edición.
  await expect(ed.locator(".problem-solution")).toHaveCount(0);
  if (process.env.OUT)
    await page.locator(".editor-slot.active").screenshot({ path: `${process.env.OUT}/manual.png` });
});

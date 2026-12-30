import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Importar BibTeX (ADR-0076): las entradas de un .bib se agregan a la
 * bibliografía como referencias escritas; las citas numéricas y de
 * autor-año las leen igual que a una escrita a mano.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

const BIB = String.raw`
% Exportado de un gestor de referencias
@string{mgh = "McGraw-Hill"}
@comment{Esto no es una referencia}
@book{cengel2015,
  author    = {\c{C}engel, Yunus A. and Michael A. Boles},
  title     = {Termodin{\'a}mica},
  edition   = {8},
  publisher = mgh,
  address   = {M{\'e}xico},
  year      = 2015
}
@article{carnot,
  author  = "Carnot, Sadi and Clapeyron, {\'E}mile and others",
  title   = {Sur la puissance motrice du feu},
  journal = {Annales de Chimie},
  volume  = {12},
  number  = 3,
  pages   = {1--40},
  year    = {1824},
  doi     = {10.1000/xyz123}
}
@inproceedings{lopez,
  author    = {L{\'o}pez de la Torre, Mar{\'\i}a},
  title     = {Ciclos combinados},
  booktitle = {Congreso de Energ{\'\i}a},
  pages     = {10--20},
  year      = {2020}
}
`;

async function importBib(page: Page, text: string) {
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importar BibTeX…", exact: true }).click();
  await (
    await chooser
  ).setFiles({ name: "refs.bib", mimeType: "text/plain", buffer: Buffer.from(text) });
}

test("importa un .bib a la bibliografía, sin repetir, y las citas lo leen", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Ver ");
  await importBib(page, BIB);
  await expect(page.getByText("Se agregaron 3 referencias a la bibliografía.")).toBeVisible();
  const entries = editor(page).locator(".bib-entry");
  await expect(entries).toHaveText([
    "Çengel, Y. A. y Boles, M. A. (2015). Termodinámica (8.ª ed.). McGraw-Hill, México.",
    "Carnot, S., Clapeyron, É. et al. (1824). Sur la puissance motrice du feu. Annales de Chimie, 12(3), 1–40. https://doi.org/10.1000/xyz123",
    "López de la Torre, M. (2020). Ciclos combinados. En Congreso de Energía (pp. 10–20).",
  ]);
  // El título del libro y la revista, en cursiva.
  await expect(entries.nth(0).locator("em")).toHaveText("Termodinámica");
  await expect(entries.nth(1).locator("em")).toHaveText("Annales de Chimie");

  // Otra vez el mismo archivo: nada nuevo.
  await importBib(page, BIB);
  await expect(page.getByText("El archivo no tiene referencias nuevas.")).toBeVisible();
  await expect(entries).toHaveCount(3);

  // Citar la segunda: [2]; en autor-año, «(Carnot et al., 1824)».
  await editor(page).locator("p", { hasText: "Ver" }).click();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "Cita", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Referencia").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  const cite = editor(page).locator("span.citation");
  await expect(cite).toHaveCSS("--cite-label", '"[2]"');
  await entries.first().click();
  await page.getByLabel("Estilo de citas").selectOption({ label: "Autor-año" });
  await expect(cite).toHaveCSS("--cite-label", '"(Carnot et al., 1824)"');
});

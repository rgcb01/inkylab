import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Símbolos en el texto y autocorrección (ADR-0070).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("Insertar › Símbolo pone el carácter en el texto, con el formato del cursor", async ({
  page,
}) => {
  await start(page);
  await page.keyboard.type("T = 25");
  await page.keyboard.press("Control+b");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Símbolo", exact: true }).click();
  await page.getByRole("button", { name: /^°\s+grado$/ }).click();
  await page.keyboard.type("C");
  await expect(editor(page).locator("p").first()).toHaveText("T = 25°C");
  // El símbolo y lo que sigue van en negrita: el formato del cursor.
  await expect(editor(page).locator("p strong")).toHaveText("°C");
  // Una letra griega, sin ecuación.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Símbolo", exact: true }).click();
  await page.getByRole("button", { name: /^Ω\s+ohm$/ }).click();
  await expect(editor(page).locator("p").first()).toHaveText("T = 25°CΩ");
  await expect(editor(page).locator("math-field, .math-inline")).toHaveCount(0);
});

test("autocorrección: -> → →, <=> → ⇔, +- → ±; Ctrl+Z regresa lo escrito", async ({ page }) => {
  await start(page);
  await page.keyboard.type("a -> b, p <=> q, 5 +- 0.1, x >= 2, (c) y...");
  await expect(editor(page).locator("p").first()).toHaveText("a → b, p ⇔ q, 5 ± 0.1, x ≥ 2, © y…");
  // Justo después de una corrección, Ctrl+Z regresa lo escrito.
  await page.keyboard.type(" z ->");
  await expect(editor(page).locator("p").first()).toHaveText(
    "a → b, p ⇔ q, 5 ± 0.1, x ≥ 2, © y… z →",
  );
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("p").first()).toHaveText(
    "a → b, p ⇔ q, 5 ± 0.1, x ≥ 2, © y… z ->",
  );
});

test("autocorrección: no actúa en código y se apaga en Revisar", async ({ page }) => {
  await start(page);
  await page.keyboard.type("``` ");
  await page.keyboard.type("if a != b -> c");
  await expect(editor(page).locator("pre")).toContainText("if a != b -> c");
  await page.keyboard.press("Control+End");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  const toggle = page.getByRole("tabpanel").getByRole("button", { name: "Autocorrección" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await editor(page).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("x -> y");
  await expect(editor(page)).toContainText("x -> y");
  // Se recuerda al volver a abrir.
  await page.reload();
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Autocorrección" }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("LaTeX: todos los símbolos salen como comandos, sin caracteres sueltos", async ({ page }) => {
  await start(page);
  const glyphs = "°±×÷·µΩ≈≠≤≥∞√∂∇∫∑∝→←↔⇒⇔‰αβγδεηθλμνπρστφωΓΔΘΣΦΨ′Å©®…";
  await editor(page).evaluate((el, text) => {
    (
      el as unknown as { editor: { commands: { setContent(h: string): void } } }
    ).editor.commands.setContent(`<p>${text}</p>`);
  }, glyphs);
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog", { name: "Archivo" })
    .getByRole("button", { name: "Exportar a LaTeX", exact: true })
    .click();
  const JSZip = (await import("jszip")).default;
  const { readFileSync } = await import("node:fs");
  const zip = await JSZip.loadAsync(readFileSync((await (await download).path())!));
  const tex = await zip.file("main.tex")!.async("string");
  const line = tex.split("\n").find((l) => l.includes("\\textdegree"))!;
  expect(line).toBeTruthy();
  // Ni un carácter fuera de ASCII en el renglón: todos son comandos.
  expect(line).toMatch(/^[\x20-\x7e]*$/);
  expect(line).toContain("\\ensuremath{\\Leftrightarrow}");
});

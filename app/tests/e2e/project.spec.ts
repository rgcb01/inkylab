import { test, expect, type Page } from "@playwright/test";
import { clickRibbonCommand, chooseRibbonOption } from "./ribbonTestUtils";

/**
 * Proyecto (ADR-0008 §4), primera porción: una carpeta con manifiesto
 * (`manifest.json`) y una subcarpeta `notebooks/` con los `.engnb` que
 * contiene. El selector de carpeta es un diálogo nativo del sistema
 * operativo (fuera de la página, y en esta versión de Tauri no se puede
 * interceptar reasignando `invoke` desde fuera — ver
 * `scripts/native-project-check.mjs`), así que aquí se simula TODO el
 * entorno de Tauri (diálogo y filesystem) para probar el flujo de interfaz
 * completo de principio a fin: crear proyecto → aparece en pantalla → crear
 * cuaderno → se guarda de verdad (en el sistema de archivos simulado) →
 * aparece en la lista → cerrarlo y reabrirlo desde ahí.
 */

type FsEntry = { isFile: boolean; isDirectory: boolean; name: string };

type Fixture = {
  schemaVersion: number;
  id: string;
  title: string;
  content: string;
  styleProfile?: string;
  styleOverrides?: unknown;
  headerFooter?: unknown;
};

async function installProjectMock(page: Page, folder: string, fixture?: Fixture) {
  await page.addInitScript(
    ({ folder, fixture }) => {
      const w = window as unknown as Record<string, unknown>;
      let next = 1;
      w.isTauri = true;
      const files = new Map<string, Uint8Array>();
      const dirs = new Set<string>();
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();
      // Rutas de Windows y relativas a la carpeta de la app (`history/…`).
      const parentOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/")));
      if (fixture) {
        const file = folder + "\\" + fixture.title + ".engnb";
        files.set(file, encoder.encode(JSON.stringify(fixture)));
        dirs.add(folder);
        localStorage.setItem(
          "engnb-recent-files",
          JSON.stringify([{ path: file, title: fixture.title, lastOpened: Date.now() }]),
        );
      }

      w.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
        transformCallback(cb: unknown) {
          const id = next++;
          w[`_${id}`] = cb;
          return id;
        },
        unregisterCallback() {},
        async invoke(cmd: string, args: unknown, options?: { headers?: Record<string, string> }) {
          if (cmd === "file_schema_version") return 52;
          if (cmd === "validate_dataset") {
            if (fixture?.title !== "Linked-v16") return { status: "valid", cells: [] };
            const { rows } = args as { rows: string[][] };
            return {
              status: "valid",
              cells: rows.map((row) =>
                row.map((value, index) =>
                  value.trim() === ""
                    ? { kind: "missing" }
                    : {
                        kind: "number",
                        valueSi: Number(value),
                        dimension: index === 0 ? "A" : "V",
                      },
                ),
              ),
            };
          }
          if (cmd === "evaluate_plots") return [];
          if (cmd === "evaluate_sheet") {
            const blocks = (args as { blocks: { id: string; source: string }[] }).blocks;
            return blocks.map((b) => ({
              id: b.id,
              defines: "V",
              uses: [],
              value: b.source === "V=2" ? 2 : 3,
              error: null,
            }));
          }
          if (cmd === "plugin:event|listen") return next++;
          if (cmd === "plugin:path|join") return (args as { paths: string[] }).paths.join("\\");
          if (cmd === "plugin:dialog|open") return folder;
          if (cmd === "plugin:fs|mkdir") {
            const p = (args as { path: string }).path;
            dirs.add(p);
            for (let d = parentOf(p); d; d = parentOf(d)) dirs.add(d);
            return null;
          }
          if (cmd === "plugin:fs|exists") {
            const p = (args as { path: string }).path;
            return files.has(p) || dirs.has(p);
          }
          if (cmd === "plugin:fs|read_dir") {
            const p = (args as { path: string }).path;
            if (!dirs.has(p)) throw new Error(`no existe: ${p}`);
            const out: FsEntry[] = [];
            for (const fp of files.keys()) {
              if (parentOf(fp) === p)
                out.push({ isFile: true, isDirectory: false, name: fp.slice(p.length + 1) });
            }
            return out;
          }
          if (cmd === "plugin:fs|write_text_file") {
            const path = decodeURIComponent(options?.headers?.path ?? "");
            files.set(path, args as Uint8Array);
            dirs.add(parentOf(path));
            return null;
          }
          if (cmd === "plugin:fs|read_text_file") {
            const p = (args as { path: string }).path;
            const data = files.get(p);
            if (!data) throw new Error(`no existe: ${p}`);
            return Array.from(data);
          }
          if (cmd === "plugin:fs|remove") {
            files.delete((args as { path: string }).path);
            return null;
          }
          if (cmd === "plugin:fs|rename") {
            const { oldPath, newPath } = args as { oldPath: string; newPath: string };
            const data = files.get(oldPath);
            if (!data) throw new Error(`no existe: ${oldPath}`);
            files.delete(oldPath);
            files.set(newPath, data);
            return null;
          }
          return null;
        },
      };

      // Para inspeccionar el "disco" simulado desde el test (un valor de
      // retorno serializable: una función no sobrevive page.evaluate()).
      (w as Record<string, unknown>).__fsDump = () => ({
        files: [...files.keys()],
        dirs: [...dirs],
        contents: Object.fromEntries([...files].map(([p, data]) => [p, decoder.decode(data)])),
      });
      void encoder;
    },
    { folder, fixture },
  );
}

const PROJECT_FOLDER = "C:\\Users\\test\\MiProyecto";

test.use({ viewport: { width: 1400, height: 900 } });

test("crear un proyecto escribe manifest.json y notebooks/ reales; un cuaderno nuevo se guarda y se puede reabrir", async ({
  page,
}) => {
  await installProjectMock(page, PROJECT_FOLDER);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();

  await page.getByRole("button", { name: /^(Proyecto|Project)$/ }).click();
  await page.getByRole("button", { name: /^(Nuevo proyecto…|New project…)$/ }).click();

  // El proyecto quedó abierto: se ve su nombre (el de la carpeta) y la ruta.
  await expect(page.getByText("MiProyecto", { exact: true })).toBeVisible();
  await expect(page.getByText(PROJECT_FOLDER)).toBeVisible();

  // El manifiesto y la subcarpeta de cuadernos existen de verdad (en el
  // sistema de archivos simulado, con las mismas llamadas que el real).
  type FsDump = { files: string[]; dirs: string[]; contents: Record<string, string> };
  const fsDump = () =>
    page.evaluate(() => (window as unknown as { __fsDump: () => FsDump }).__fsDump());
  const dump1 = await fsDump();
  expect(dump1.dirs).toContain(`${PROJECT_FOLDER}\\notebooks`);
  const manifest = JSON.parse(dump1.contents[`${PROJECT_FOLDER}\\manifest.json`]);
  expect(manifest).toEqual({ schemaVersion: 1, name: "MiProyecto" });

  // Un proyecto recién creado no tiene cuadernos todavía.
  await expect(page.getByText(/todavía no tiene cuadernos|has no notebooks yet/)).toBeVisible();

  // Nuevo cuaderno: se guarda de verdad, se abre como documento activo (la
  // vista Archivo se cierra sola) y aparece en la pestaña.
  await page.getByRole("button", { name: /^(Nuevo cuaderno|New notebook)$/ }).click();
  await expect(page.locator(".document-tab")).toHaveCount(1);
  await expect(page.locator(".document-tab")).toContainText(/^(Cuaderno|Notebook) 1\s*$/);

  const dump2 = await fsDump();
  const notebookPath = dump2.files.find((f) => f.endsWith(".engnb"));
  expect(notebookPath).toBeTruthy();
  const saved = JSON.parse(dump2.contents[notebookPath!]);
  expect(saved.schemaVersion).toBe(52);

  // Cerrar el cuaderno y reabrirlo desde la lista del proyecto: el mismo
  // archivo real, no uno distinto.
  await page.keyboard.press("Control+w");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await page.getByRole("button", { name: /^(Proyecto|Project)$/ }).click();
  await page
    .locator("li")
    .filter({ hasText: /^(Cuaderno|Notebook) 1/ })
    .getByRole("button", { name: /^(Abrir|Open)$/ })
    .click();
  await expect(page.locator(".document-tab")).toHaveCount(1);
  await expect(page.locator(".document-tab")).toContainText(/^(Cuaderno|Notebook) 1\s*$/);
});

test("sin soporte de Tauri (navegador), la sección de proyecto dice que es solo de escritorio", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.getByRole("button", { name: /^(Proyecto|Project)$/ }).click();
  await expect(page.getByRole("button", { name: /^(Nuevo proyecto…|New project…)$/ })).toHaveCount(
    0,
  );
});

// El disco y el IPC se simulan; el editor, sus nodos, la serialización,
// las migraciones y el flujo de guardar/cerrar/abrir son los reales.
for (const version of [7, 8]) {
  test(`esquema ${version}: ecuación viva conserva identidad, modo y LaTeX al reabrir`, async ({
    page,
  }) => {
    const title = `Ecuacion-v${version}`;
    const originalId = "12345678-1234-4123-8123-123456789abc";
    const attrs = version === 8 ? ` data-math-id="${originalId}" data-live="true"` : "";
    await installProjectMock(page, PROJECT_FOLDER, {
      schemaVersion: version,
      id: "fixture-id",
      title,
      content: `<div data-math-block="" data-latex="V=2"${attrs}></div><p></p>`,
    });
    await page.goto("/");
    await expect(page.locator("[data-home-ready]")).toBeVisible();
    const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
    await recent.click();
    const editor = page.locator(".editor-slot.active .tiptap");
    const toggle = editor.locator(".math-live-toggle");
    const field = editor.locator("math-field.math-block-field");
    const result = editor.locator(".math-live-result");
    await expect(toggle).toHaveAttribute("aria-pressed", String(version === 8));
    if (version === 7) {
      await expect(result).toBeHidden();
      await toggle.click();
    }
    await expect(result).toHaveText("2");
    await field.evaluate((el) => {
      (el as unknown as { value: string }).value = "V=3";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await expect(result).toHaveText("3");
    await clickRibbonCommand(page, "Guardar", "Guardado");
    const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
    const readSaved = () =>
      page.evaluate((path) => {
        const dump = (
          window as unknown as { __fsDump: () => { contents: Record<string, string> } }
        ).__fsDump();
        return JSON.parse(dump.contents[path]) as Fixture;
      }, savedPath);
    await expect.poll(async () => (await readSaved()).content).toContain('data-latex="V=3"');
    const saved = await readSaved();
    expect(saved.schemaVersion).toBe(52);
    const id = saved.content.match(/data-math-id="([^"]+)"/)?.[1];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    if (version === 8) expect(id).toBe(originalId);
    expect(saved.content).toContain('data-live="true"');
    expect(saved.content).not.toContain("math-live-result");

    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    await expect(page.locator(".document-tab")).toHaveCount(0);
    await recent.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(result).toHaveText("3");
    await expect
      .poll(() => field.evaluate((el) => (el as unknown as { value: string }).value))
      .toBe("V=3");
    await clickRibbonCommand(page, "Guardar", "Guardado");
    await expect.poll(async () => (await readSaved()).content).toContain(`data-math-id="${id}"`);
  });
}

test("esquema 8 abre sin marcas y guarda/reabre tipografía en el esquema actual", async ({
  page,
}) => {
  const title = "Tipografia-v8";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 8,
    id: "fixture-typography",
    title,
    content: "<p>Texto anterior</p>",
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
  await recent.click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor).toHaveText("Texto anterior");
  await expect(editor.locator("[data-ink-font]")).toHaveCount(0);
  await editor.click();
  await page.keyboard.press("Control+End");
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<p><span data-ink-font="mono"><span data-ink-size="18"><span data-ink-color="red"><span data-ink-highlight="yellow"><sup>2</sup></span></span></span></span></p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor.locator('[data-ink-font="mono"]')).toHaveText("2");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  expect((await readSaved()).content).toContain('data-ink-font="mono"');
  await clickRibbonCommand(page, "Cerrar documento", "Documento");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await recent.click();
  await expect(editor.locator('[data-ink-size="18"]')).toHaveText("2");
  await expect(editor.locator('[data-ink-color="red"]')).toHaveText("2");
  await expect(editor.locator('[data-ink-highlight="yellow"]')).toHaveText("2");
  await expect(editor.locator("sup")).toHaveText("2");
});

test("esquema 9 guarda y reabre formato de párrafo del esquema actual", async ({ page }) => {
  const title = "Parrafo-v9";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 9,
    id: "fixture-paragraph",
    title,
    content: "<p>Informe técnico</p>",
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
  await recent.click();
  const editor = page.locator(".editor-slot.active .tiptap");
  const paragraph = editor.locator("p").first();
  await expect(paragraph).toHaveText("Informe técnico");
  await paragraph.click();
  await chooseRibbonOption(page, "Formato de párrafo", "Alineación", "Alineación: Centro");
  await chooseRibbonOption(page, "Formato de párrafo", "Interlineado", "Interlineado: 2");
  await expect(paragraph).toHaveCSS("text-align", "center");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  expect((await readSaved()).content).toContain('data-ink-align="center"');
  await clickRibbonCommand(page, "Cerrar documento", "Documento");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await recent.click();
  await expect(paragraph).toHaveAttribute("data-ink-align", "center");
  await expect(paragraph).toHaveAttribute("data-ink-line-height", "2");
  await expect(paragraph).toHaveText("Informe técnico");
});

test("esquema 10 guarda y reabre una figura con ancho libre en esquema 12", async ({ page }) => {
  const title = "Imagen-v10";
  const src =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 10,
    id: "fixture-image",
    title,
    content: "<p>Figura de prueba</p>",
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
  await recent.click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.press("Control+End");
  await editor.evaluate((el, src) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      `<figure data-ink-figure><img data-ink-image src="${src}" alt="Muestra" data-ink-width="63"><figcaption>Figura experimental</figcaption></figure>`,
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, src);
  const image = editor.locator("img[data-ink-image]");
  await expect(image).toHaveAttribute("src", src);
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  expect((await readSaved()).content).toContain(src);
  await clickRibbonCommand(page, "Cerrar documento", "Documento");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await recent.click();
  await expect(image).toHaveAttribute("src", src);
  await expect(image).toHaveAttribute("alt", "Muestra");
  await expect(image).toHaveAttribute("data-ink-width", "63");
  await expect(editor.locator("figcaption")).toHaveText("Figura experimental");
});

test("perfil de documento se guarda y reabre sin modificar el HTML", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const title = "Estilos-v12";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 12,
    id: "fixture-styles",
    title,
    content: "<h1>Informe</h1><p>Resultados</p>",
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
  await recent.click();
  const slot = page.locator(".editor-slot.active");
  const profile = page.locator("#inspector-style-profile");
  await expect(profile).toHaveValue("classic");
  await profile.selectOption("technical");
  await expect(slot).toHaveAttribute("data-style-profile", "technical");
  await expect(slot.locator("h1")).toHaveCSS("font-family", '"IBM Plex Sans", Arial, sans-serif');
  await page.getByRole("button", { name: "Personalizar estilos" }).click();
  await page.locator("#style-role").selectOption("h1");
  await page.locator("#style-field-size").selectOption("24");
  await expect(slot.locator("h1")).toHaveCSS("font-size", "32px");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  expect((await readSaved()).styleProfile).toBe("technical");
  expect((await readSaved()).styleOverrides).toEqual({ h1: { size: "24" } });
  expect((await readSaved()).content).toContain("<h1>Informe</h1>");
  await clickRibbonCommand(page, "Cerrar documento", "Documento");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await recent.click();
  await expect(profile).toHaveValue("technical");
  await expect(slot).toHaveAttribute("data-style-profile", "technical");
  await expect(slot.locator("h1")).toHaveCSS("font-size", "32px");
});

test("esquema 14 guarda un dataset en el esquema actual y restaura su configuración al reabrir", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const title = "Dataset-v14";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 14,
    id: "fixture-dataset",
    title,
    content:
      "<table><tbody><tr><th><p>Corriente</p></th></tr><tr><td><p>2,5</p></td></tr></tbody></table><p></p>",
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  const recent = page.locator(".recent-item:visible").filter({ hasText: title }).first();
  await recent.click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.locator("td").click();
  const section = page.getByRole("button", { name: "Dataset científico", exact: true });
  await section.click();
  await page.getByLabel("Primera fila como encabezado").check();
  await page.locator("#dataset-kind-0").selectOption("number");
  await page.locator("#dataset-unit-0").fill("mA");
  await page.locator("#dataset-decimal-0").selectOption("comma");
  await page.getByRole("button", { name: "Validar datos" }).click();
  await page.getByRole("button", { name: "Guardar configuración del dataset" }).click();
  await expect(
    page.getByText("Configuración guardada en el documento.", { exact: false }),
  ).toBeVisible();
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  const saved = await readSaved();
  const parsed = await page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return {
      metadata: JSON.parse(doc.querySelector("table")!.getAttribute("data-ink-dataset")!),
      marks: Array.from(doc.querySelectorAll("th,td"), (cell) =>
        cell.getAttribute("data-ink-column-id"),
      ),
    };
  }, saved.content);
  expect(parsed.metadata.columns[0].kind).toEqual({
    type: "number",
    unit: "mA",
    decimal: "comma",
  });
  expect(parsed.marks).toEqual([parsed.metadata.columns[0].id, parsed.metadata.columns[0].id]);
  await clickRibbonCommand(page, "Cerrar documento", "Documento");
  await expect(page.locator(".document-tab")).toHaveCount(0);
  await recent.click();
  await editor.locator("td").click();
  if ((await section.getAttribute("aria-expanded")) === "false") await section.click();
  await expect(page.locator("#dataset-kind-0")).toHaveValue("number");
  await expect(page.locator("#dataset-unit-0")).toHaveValue("mA");
  await expect(page.locator("#dataset-decimal-0")).toHaveValue("comma");
  await expect(editor.locator("td")).toHaveText("2,5");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  await expect.poll(async () => (await readSaved()).content).toBe(saved.content);
  await page.getByRole("button", { name: "Editar configuración" }).click();
  await page.locator("#dataset-unit-0").fill("A");
  await page.getByRole("button", { name: "Validar datos" }).click();
  await page.getByRole("button", { name: "Aplicar configuración" }).click();
  await expect(page.locator("#dataset-unit-0")).toHaveValue("A");
  await expect(editor.locator("td")).toHaveText("2,5");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  await expect.poll(async () => (await readSaved()).content).not.toBe(saved.content);
  const updated = await page.evaluate(
    (html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return JSON.parse(doc.querySelector("table")!.getAttribute("data-ink-dataset")!);
    },
    (await readSaved()).content,
  );
  expect(updated.id).toBe(parsed.metadata.id);
  expect(updated.columns[0].id).toBe(parsed.metadata.columns[0].id);
  expect(updated.columns[0].kind.unit).toBe("A");
});

test("una gráfica vinculada se actualiza al editar su tabla y no conserva muestras inválidas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const title = "Linked-v16";
  const dataset = "00000000-0000-4000-8000-000000000001";
  const x = "00000000-0000-4000-8000-000000000002";
  const y = "00000000-0000-4000-8000-000000000003";
  const meta = JSON.stringify({
    version: 1,
    id: dataset,
    firstRowHeader: true,
    columns: [
      { id: x, label: "I", kind: { type: "number", unit: "A", decimal: "dot" } },
      { id: y, label: "V", kind: { type: "number", unit: "V", decimal: "dot" } },
    ],
  }).replaceAll('"', "&quot;");
  const row = (a: string, b: string, tag = "td") =>
    `<tr><${tag} data-ink-column-id="${x}"><p>${a}</p></${tag}><${tag} data-ink-column-id="${y}"><p>${b}</p></${tag}></tr>`;
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 16,
    id: "fixture-linked",
    title,
    content:
      `<table data-ink-dataset="${meta}"><tbody>${row("I", "V", "th")}${row("1", "2")}${row("2", "4")}${row("3", "6")}</tbody></table>` +
      `<div data-plot="" data-kind="linked" data-dataset-id="${dataset}" data-x-column-id="${x}" data-y-column-id="${y}"></div><p></p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  const points = editor.locator(".plot-point");
  await expect(points).toHaveCount(3);
  await expect(editor.locator(".plot-axis-label")).toHaveText(["X [A]", "Y [V]"]);
  await expect(editor.locator(".plot-source-select")).toHaveValue(dataset);
  await expect(editor.locator(".plot-x-column")).toHaveValue(x);
  await expect(editor.locator(".plot-y-column")).toHaveValue(y);
  await editor.locator(".plot-kind").selectOption("dataset");
  await editor.locator(".plot-kind").selectOption("linked");
  await editor.locator(".plot-source-select").selectOption("");
  await expect(editor.locator(".plot-x-column")).toBeDisabled();
  await editor.locator(".plot-source-select").selectOption(dataset);
  await editor.locator(".plot-x-column").selectOption(x);
  await expect(editor.locator(`.plot-y-column option[value="${x}"]`)).toBeDisabled();
  await editor.locator(".plot-y-column").selectOption(y);
  await expect(points).toHaveCount(3);
  await expect(editor.locator(".plot-axis-label")).toHaveText(["X [A]", "Y [V]"]);
  const original = await points.nth(1).getAttribute("cy");
  const target = editor.locator("td").nth(3);
  await target.click();
  await page.keyboard.press("End");
  await page.keyboard.type("0");
  await expect(points).toHaveCount(3);
  await expect(points.nth(1)).not.toHaveAttribute("cy", original!);
  await target.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(points).toHaveCount(0);
  await expect(editor.locator(".plot-error")).toContainText("Coordenada ausente.");
  await expect(editor.locator(".plot-error")).toContainText("Fila 3");
  await page.keyboard.press("Control+z");
  await expect(points).toHaveCount(3);
  await expect(editor.locator(".plot-error")).toBeHidden();
  await expect(editor.locator(".plot-source-select")).toHaveValue(dataset);
  await expect(editor.locator(".plot-x-column")).toHaveValue(x);
  await expect(editor.locator(".plot-y-column")).toHaveValue(y);
  await page.keyboard.press("Control+Shift+z");
  await expect(points).toHaveCount(0);
  await expect(editor.locator(".plot-error")).toContainText("Coordenada ausente.");
});

test("esquema 15 conserva los puntos manuales al guardar en 33", async ({ page }) => {
  const title = "Plot-v15";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 15,
    id: "fixture-plot-v15",
    title,
    content: '<div data-plot="" data-kind="dataset" data-points="1, 2"></div><p></p>',
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".plot-kind")).toHaveValue("dataset");
  await expect(editor.locator(".plot-points")).toHaveValue("1, 2");
  await editor.locator(".plot-points").fill("1, 3");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).schemaVersion).toBe(52);
  expect((await readSaved()).content).toContain('data-points="1, 3"');
  expect((await readSaved()).content).not.toContain("data-dataset-id");
});

// ADR-0017: pie de tabla, ecuación numerada y referencia cruzada sobreviven a
// abrir y guardar con el mismo id; una referencia a algo que no existe se
// guarda tal cual y se muestra como rota.
test("esquema 17: numeración y referencias cruzadas se conservan al reabrir", async ({ page }) => {
  const title = "Numeracion-v17";
  const tableId = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 17,
    id: "fixture-id",
    title,
    content:
      `<div data-chapter-start="" data-chapter-id="c1" data-chapter-title="Agua"></div>` +
      `<table data-table-id="${tableId}" data-caption="Propiedades"><tbody><tr><td><p>1</p></td></tr></tbody></table>` +
      `<div data-math-block="" data-latex="E=mc^2" data-math-id="bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb" data-numbered="true"></div>` +
      `<p>Ver <span data-xref="${tableId}"></span> y <span data-xref="no-existe"></span>.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  const label = (selector: string, pseudo: string, n = 0) =>
    editor
      .locator(selector)
      .nth(n)
      .evaluate((el, p) => getComputedStyle(el, p).content, pseudo);
  await expect(editor.locator("span.xref")).toHaveCount(2);
  await expect.poll(() => label(".tableWrapper", "::before")).toBe('"Tabla 1.1. Propiedades"');
  expect(await label(".math-node-block", "::after")).toBe('"(1.1)"');
  expect(await label("span.xref", "::before", 0)).toBe('"Tabla 1.1"');
  expect(await label("span.xref", "::before", 1)).toBe('"¿referencia?"');

  await editor.locator("p").last().click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Fin");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Fin");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain(`data-table-id="${tableId}"`);
  expect(saved.content).toContain('data-caption="Propiedades"');
  expect(saved.content).toContain('data-numbered="true"');
  expect(saved.content).toContain(`data-xref="${tableId}"`);
  expect(saved.content).toContain('data-xref="no-existe"');
});

// ADR-0018: una caja de Ejemplo con título y una de Problemas se abren,
// se numeran y se guardan con su tipo, su título y su id.
test("esquema 18: cajas de Ejemplo y Problemas se conservan al reabrir", async ({ page }) => {
  const title = "Cajas-v18";
  const boxId = "cccccccc-3333-4333-8333-cccccccccccc";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 18,
    id: "fixture-id",
    title,
    content:
      `<div data-textbook-box="example" data-box-id="${boxId}" data-box-title="Gas ideal"><p>Enunciado</p></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Uno</p></li></ol></div>` +
      `<p>Ver <span data-xref="${boxId}"></span></p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  const content = (selector: string) =>
    editor
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el, "::before").content);
  await expect(editor.locator(".textbook-box")).toHaveCount(2);
  await expect.poll(() => content(".textbook-box-example")).toBe('"Ejemplo 1  Gas ideal"');
  expect(await content(".textbook-box-problems")).toBe('"Problemas"');
  expect(await content("span.xref")).toBe('"Ejemplo 1"');

  await editor.locator(":scope > p").last().click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Fin");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Fin");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain(`data-box-id="${boxId}"`);
  expect(saved.content).toContain('data-textbook-box="example"');
  expect(saved.content).toContain('data-box-title="Gas ideal"');
  expect(saved.content).toContain('data-textbook-box="problems"');
});

// ADR-0019: un índice se guarda solo como "qué índice es" y al abrir se
// rehace con lo que hay en el documento.
test("esquema 19: un índice de contenido se rehace al reabrir", async ({ page }) => {
  const title = "Indice-v19";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 19,
    id: "fixture-id",
    title,
    content:
      `<div data-document-index="contents" data-index-id="dddddddd-4444-4444-8444-dddddddddddd"></div>` +
      `<div data-chapter-start="" data-chapter-id="c1" data-chapter-title="Agua"></div>` +
      `<h1>Propiedades</h1><p>Texto</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".document-index-text")).toHaveText(["Agua", "Propiedades"]);
  // Hojas ya calculadas: el índice dejó de cambiar de alto, y un clic no
  // cae sobre él por un reacomodo (lo seleccionaría y lo escrito lo
  // reemplazaría, como a cualquier bloque seleccionado).
  await expect(editor.locator(".document-index-page")).toHaveText(["2", "2"]);

  await editor.locator(":scope > p").last().click();
  await expect(editor.locator(".document-index.ProseMirror-selectednode")).toHaveCount(0);
  await page.keyboard.press("End");
  await page.keyboard.type(" Fin");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Fin");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-document-index="contents"');
  expect(saved.content).toContain('data-index-id="dddddddd-4444-4444-8444-dddddddddddd"');
  // Lo que muestra no se guarda: se rehace al abrir.
  expect(saved.content).not.toContain("document-index-entry");
});

// ADR-0020: notas al pie, bibliografía con citas y dos columnas.
test("esquema 20: notas al pie, citas y dos columnas se conservan", async ({ page }) => {
  const title = "Referencias-v20";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 20,
    id: "fixture-id",
    title,
    content:
      `<p>Calor<sup data-footnote-id="ffffffff-5555-4555-8555-ffffffffffff" data-footnote-text="Energía en tránsito."></sup> según <span data-cite="eeeeeeee-6666-4666-8666-eeeeeeeeeeee"></span> y <span data-cite="borrada"></span>.</p>` +
      `<div data-columns="2"><p>Izquierda</p><p>Derecha</p></div>` +
      `<div data-bibliography=""><p data-ref-id="eeeeeeee-6666-4666-8666-eeeeeeeeeeee">Çengel, Termodinámica, 2019.</p></div>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("sup.footnote-ref")).toHaveAttribute("data-footnote-number", "1");
  await expect(page.locator(".editor-slot.active .page-footnote")).toHaveText(
    "1 Energía en tránsito.",
  );
  await expect(editor.locator("span.citation.citation-ok")).toHaveCSS("--cite-label", '"[1]"');
  // Una cita a una referencia que ya no existe lo avisa.
  await expect(editor.locator("span.citation.citation-broken")).toHaveCSS("--cite-label", '"[?]"');
  // Dos columnas: el segundo bloque va a la derecha (ADR-0021).
  await expect(editor.locator(".two-columns > p").nth(1)).toHaveClass(/col-right/);

  await editor.locator(".bib-entry").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Fin");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Fin");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-footnote-id="ffffffff-5555-4555-8555-ffffffffffff"');
  // El texto plano del esquema 20 pasa a ser el contenido de la nota (21).
  expect(saved.content).toContain('<span class="footnote-body">Energía en tránsito.</span>');
  expect(saved.content).not.toContain("data-footnote-text");
  expect(saved.content).toContain('data-cite="eeeeeeee-6666-4666-8666-eeeeeeeeeeee"');
  expect(saved.content).toContain('data-ref-id="eeeeeeee-6666-4666-8666-eeeeeeeeeeee"');
  expect(saved.content).toContain('data-columns="2"');
  // Los números son de pantalla: no se guardan.
  expect(saved.content).not.toContain("data-footnote-number");
});

// ADR-0021: el texto de una nota al pie con formato y una ecuación.
test("esquema 21: una nota al pie con formato se conserva", async ({ page }) => {
  const title = "Nota-v21";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 21,
    id: "fixture-id",
    title,
    content: `<p>Calor<sup data-footnote-id="ffffffff-7777-4777-8777-ffffffffffff"><span class="footnote-body">Ver <strong>Çengel</strong>, con <em>Q</em><sub>H</sub> y <span data-math-inline="" data-latex="\\dot{Q}"></span>.</span></sup> fin.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const note = page.locator(".editor-slot.active .page-footnote");
  await expect(note.locator("strong")).toHaveText("Çengel");
  await expect(note.locator("em")).toHaveText("Q");
  await expect(note.locator("sub")).toHaveText("H");
  await expect(note.locator("math-span")).toHaveCount(1);
  // En el renglón, solo el número: el texto no se dibuja ahí.
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("p").first()).toHaveText("Calor fin.");

  await editor.locator("p").first().click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("fin.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("<strong>Çengel</strong>");
  expect(saved.content).toContain("<sub>H</sub>");
  expect(saved.content).toContain('data-latex="\\dot{Q}"');
});

// ADR-0022: notas al final del capítulo, citas autor-año y principio del
// libro en romanos.
test("esquema 22: notas al final, autor-año y romanos se conservan", async ({ page }) => {
  const title = "Libro-v22";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 22,
    id: "fixture-id",
    title,
    content:
      `<p>Prólogo</p>` +
      `<div data-chapter-start="" data-chapter-id="c1" data-chapter-title="Agua"></div>` +
      `<p>Calor<sup data-footnote-id="ffffffff-8888-4888-8888-ffffffffffff"><span class="footnote-body">Nota uno.</span></sup> según <span data-cite="eeeeeeee-1111-4111-8111-eeeeeeeeeeee" data-cite-narrative=""></span> y <span data-cite="eeeeeeee-2222-4222-8222-eeeeeeeeeeee"></span>.</p>` +
      `<div data-chapter-notes="" data-notes-id="nnnnnnnn-3333-4333-8333-nnnnnnnnnnnn"></div>` +
      `<div data-bibliography="" data-citation-style="author-year">` +
      `<p data-ref-id="eeeeeeee-1111-4111-8111-eeeeeeeeeeee">Çengel, Y. A. y Boles, M. A. (2015). Termodinámica.</p>` +
      `<p data-ref-id="eeeeeeee-2222-4222-8222-eeeeeeeeeeee">Moran, M. J., Shapiro, H. N. y Boettner, D. D. (2014). Fundamentals.</p></div>`,
    headerFooter: {
      header: { left: "", center: "", right: "" },
      footer: { left: "", center: "{página}", right: "" },
      differentFirstPage: false,
      frontMatterRoman: true,
    },
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  const cites = editor.locator("span.citation");
  await expect(cites.nth(0)).toHaveCSS("--cite-label", '"Çengel y Boles (2015)"');
  await expect(cites.nth(1)).toHaveCSS("--cite-label", '"(Moran et al., 2014)"');
  await expect(editor.locator(".chapter-note-text")).toHaveText(["Nota uno."]);
  await expect(page.locator(".editor-slot.active .page-footnote")).toHaveCount(0);
  await expect(page.locator(".editor-slot.active .page-footer .center")).toHaveText(["i", "1"]);

  await editor.locator("p").first().click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture & {
        headerFooter: { frontMatterRoman: boolean };
      };
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Prólogo!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-notes-id="nnnnnnnn-3333-4333-8333-nnnnnnnnnnnn"');
  expect(saved.content).toContain('data-citation-style="author-year"');
  expect(saved.content).toContain("data-cite-narrative");
  expect(saved.headerFooter.frontMatterRoman).toBe(true);
  // Lo que muestra el bloque de notas no se guarda.
  expect(saved.content).not.toContain("chapter-note-text");
});

// ADR-0023: entradas del índice alfabético, índice alfabético,
// nomenclatura y glosario.
test("esquema 23: índice alfabético, nomenclatura y glosario se conservan", async ({ page }) => {
  const title = "Indice-v23";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 23,
    id: "fixture-id",
    title,
    content:
      `<p>La <span data-index-term="Entalpía">entalpía</span> depende de la temperatura.</p>` +
      `<div data-term-list="symbols"><p data-term-entry=""><span data-math-inline="" data-latex="T"></span> temperatura, K</p></div>` +
      `<div data-term-list="glossary"><p data-term-entry="">Entalpía: h = u + Pv.</p></div>` +
      `<div data-document-index="terms" data-index-id="dddddddd-5555-4555-8555-dddddddddddd"></div>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".document-index-term")).toHaveText(["Entalpía, 1"]);
  await expect(editor.locator('.term-list[data-term-list="symbols"] .term-entry')).toHaveCount(1);
  await expect(editor.locator('.term-list[data-term-list="glossary"] .term-entry')).toHaveText([
    "Entalpía: h = u + Pv.",
  ]);

  await editor.locator("p").first().click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("temperatura.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-index-term="Entalpía"');
  expect(saved.content).toContain('data-term-list="symbols"');
  expect(saved.content).toContain('data-term-list="glossary"');
  expect(saved.content).toContain('data-latex="T"');
  expect(saved.content).toContain('data-document-index="terms"');
  // Lo que muestra el índice no se guarda.
  expect(saved.content).not.toContain("document-index-term");
});

// ADR-0024: portada, apéndices y respuestas a problemas seleccionados.
test("esquema 24: portada, apéndice y respuestas se conservan", async ({ page }) => {
  const title = "Libro-v24";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 24,
    id: "fixture-id",
    title,
    content:
      `<div data-title-page=""><p>Termodinámica</p><p>Con problemas</p><p>R. García</p></div>` +
      `<div data-chapter-start="" data-chapter-id="cccccccc-1111-4111-8111-cccccccccccc" data-chapter-title="Primera ley"></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Un gas se expande.<span data-answer-id="eeeeeeee-2222-4222-8222-eeeeeeeeeeee"><span class="answer-body">W = 35 kJ</span></span></p></li></ol></div>` +
      `<div data-chapter-start="" data-chapter-id="cccccccc-3333-4333-8333-cccccccccccc" data-chapter-appendix="true" data-chapter-title="Tablas"></div>` +
      `<p>Tabla A-1.</p>` +
      `<div data-answer-list="" data-answer-list-id="ffffffff-4444-4444-8444-ffffffffffff"></div>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".title-page-title")).toHaveText("Termodinámica");
  await expect(editor.locator(".chapter-appendix")).toHaveCount(1);
  await expect(editor.locator(".answer-list-item")).toHaveText(["1.1W = 35 kJ"]);

  await editor.getByText("Tabla A-1.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Tabla A-1.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("data-title-page");
  expect(saved.content).toContain('data-chapter-appendix="true"');
  expect(saved.content).toContain('data-answer-id="eeeeeeee-2222-4222-8222-eeeeeeeeeeee"');
  expect(saved.content).toContain("W = 35 kJ");
  expect(saved.content).toContain("data-answer-list");
  // Lo que muestra la lista no se guarda.
  expect(saved.content).not.toContain("answer-list-item");
});

test("esquema 25: Definición y Teorema se conservan", async ({ page }) => {
  const title = "Libro-v25";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 25,
    id: "fixture-id",
    title,
    content:
      `<div data-textbook-box="definition" data-box-id="dddddddd-1111-4111-8111-dddddddddddd" data-box-title="entalpía"><p>h = u + Pv.</p></div>` +
      `<div data-textbook-box="theorem" data-box-id="dddddddd-2222-4222-8222-dddddddddddd"><p>La energía se conserva.</p></div>` +
      `<p>Fin.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".textbook-box-definition")).toHaveCount(1);
  await expect(editor.locator(".textbook-box-theorem")).toHaveCount(1);

  await editor.getByText("Fin.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Fin.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-textbook-box="definition"');
  expect(saved.content).toContain('data-box-title="entalpía"');
  expect(saved.content).toContain('data-textbook-box="theorem"');
});

test("esquema 26: los comentarios se conservan", async ({ page }) => {
  const title = "Libro-v26";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 26,
    id: "fixture-id",
    title,
    content:
      `<p>La <span data-comment-id="c0mment-1" data-comment-text="¿Definir antes?" data-comment-author="Ana" data-comment-date="2026-12-25T10:00:00.000Z">entalpía</span> importa.</p>` +
      `<p>Otro <span data-comment-id="c0mment-2" data-comment-text="listo" data-comment-resolved="true">tema</span>.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".comment-mark")).toHaveCount(2);
  await expect(editor.locator(".comment-resolved")).toHaveCount(1);

  await editor.getByText("importa.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("importa.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-comment-id="c0mment-1"');
  expect(saved.content).toContain('data-comment-text="¿Definir antes?"');
  expect(saved.content).toContain('data-comment-author="Ana"');
  expect(saved.content).toContain('data-comment-resolved="true"');
  // El resaltado del comentario activo es de vista.
  expect(saved.content).not.toContain("comment-active");
});

test("esquema 27: el control de cambios se conserva", async ({ page }) => {
  const title = "Libro-v27";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 27,
    id: "fixture-id",
    title,
    content: `<p>La presión <span class="change-ins" data-change-id="ch-1" data-change-author="Ana" data-change-date="2026-12-25T10:00:00.000Z">absoluta </span>es <span class="change-del" data-change-id="ch-2" data-change-author="Luis" data-change-date="2026-12-25T11:00:00.000Z">muy </span>alta.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".change-ins")).toHaveText("absoluta ");
  await expect(editor.locator(".change-del")).toHaveText("muy ");
  await expect(editor.locator(".change-del")).toHaveAttribute("title", /^Eliminado por Luis/);

  await editor.getByText("alta.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("alta.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-change-id="ch-1"');
  expect(saved.content).toContain('data-change-author="Ana"');
  expect(saved.content).toContain('class="change-del"');
  expect(saved.content).toContain('data-change-author="Luis"');
  // El seguimiento no se activa solo al abrir: el «!» no quedó marcado.
  expect(saved.content).not.toMatch(/data-change-[^>]*>!/);
});

test("esquema 28: un cambio de formato se conserva con su formato de antes", async ({ page }) => {
  const title = "Libro-v28";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 28,
    id: "fixture-id",
    title,
    content: `<p>Uno <strong><span class="change-fmt" data-change-id="f-1" data-change-author="Ana" data-change-date="2026-12-25T10:00:00.000Z" data-change-before='[{"type":"italic"}]'>dos</span></strong> tres.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".change-fmt")).toHaveText("dos");
  await editor.getByText("tres.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("tres.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('class="change-fmt"');
  expect(saved.content).toContain('data-change-before="[{&quot;type&quot;:&quot;italic&quot;}]"');
});

test("esquema 29: el libro a doble cara se conserva; un archivo 28 abre a una cara", async ({
  page,
}) => {
  const title = "Libro-v29";
  const headerFooter = {
    header: { left: "", center: "", right: "{capítulo}" },
    footer: { left: "", center: "", right: "{página}" },
    differentFirstPage: false,
    frontMatterRoman: false,
    twoSided: true,
    gutter: "large",
    chaptersOnRight: true,
    differentOddEven: true,
    even: {
      header: { left: "{título}", center: "", right: "" },
      footer: { left: "{página}", center: "", right: "" },
    },
  };
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 29,
    id: "fixture-id",
    title,
    content: `<p>Uno.</p>`,
    headerFooter,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("Uno.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  // El esquema 33 (ADR-0043) agrega el primer número: 1 por omisión.
  expect(saved.headerFooter).toEqual({ ...headerFooter, pageStart: 1 });
});

test("esquema 28 sin doble cara abre a una sola cara", async ({ page }) => {
  const title = "Libro-v28-una-cara";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 28,
    id: "fixture-id",
    title,
    content: `<p>Uno.</p>`,
    headerFooter: {
      header: { left: "", center: "", right: "" },
      footer: { left: "", center: "{página}", right: "" },
      differentFirstPage: false,
      frontMatterRoman: false,
    },
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  await expect(page.locator(".page-sheet .page-footer").first()).toHaveText("1");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
  await expect(
    page.getByRole("menuitemcheckbox", { name: "Páginas pares e impares", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
});

test("esquema 30: la figura con el texto alrededor se conserva; un archivo 29 abre en línea", async ({
  page,
}) => {
  const title = "Figura-v30";
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 30,
    id: "fixture-id",
    title,
    content:
      `<figure data-ink-figure data-ink-wrap="right"><img data-ink-image data-ink-width="50" src="${png}" alt="Viga"><figcaption>Viga</figcaption></figure>` +
      `<p>Uno.</p>` +
      `<figure data-ink-figure><img data-ink-image data-ink-width="25" src="${png}" alt="Nudo"></figure>` +
      `<div data-diagram data-ink-wrap="left" data-width="200" data-height="120"></div><p>Dos.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("figure[data-ink-wrap=right]")).toHaveCount(1);
  await expect(editor.locator("figure[data-ink-wrap=right]")).toHaveCSS("float", "right");
  await expect(editor.locator("figure:not([data-ink-wrap])")).toHaveCSS("float", "none");
  await expect(editor.locator(".diagram-block")).toHaveCSS("float", "left");
  // El párrafo corre al lado de la figura: su caja (no su texto) queda debajo.
  await editor.getByText("Uno.").click({ position: { x: 4, y: 6 } });
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-ink-wrap="right"');
  expect(saved.content).toMatch(/data-diagram[^>]*data-ink-wrap="left"/);
  expect(saved.content.match(/data-ink-wrap/g)).toHaveLength(2);
});

test("esquema 31: el recorte de la imagen se conserva; un archivo 30 abre la imagen entera", async ({
  page,
}) => {
  const title = "Recorte-v31";
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 31,
    id: "fixture-id",
    title,
    content:
      `<figure data-ink-figure><img data-ink-image data-ink-width="50" data-ink-crop="10 20 0 5" src="${png}" alt="Viga"></figure>` +
      `<p>Uno.</p>` +
      `<figure data-ink-figure><img data-ink-image data-ink-width="25" src="${png}" alt="Nudo"></figure>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".ink-image-clip.ink-image-cropped")).toHaveCount(1);
  // La imagen cambia de alto al cargar y recortarse: si el clic cae en
  // ella (la selecciona), se repite hasta que el cursor quede en el texto.
  await expect(async () => {
    await editor.getByText("Uno.").click();
    await expect(editor.locator(".ProseMirror-selectednode")).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-ink-crop="10 20 0 5"');
  expect(saved.content.match(/data-ink-crop/g)).toHaveLength(1);
});

test("esquema 33: el primer número de página se conserva; un archivo 32 empieza en 1", async ({
  page,
}) => {
  const title = "Tomo-v33";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 33,
    id: "fixture-id",
    title,
    content: `<p>Uno.</p>`,
    headerFooter: {
      header: { left: "", center: "", right: "" },
      footer: { left: "", center: "{página}", right: "" },
      differentFirstPage: false,
      frontMatterRoman: false,
      pageStart: 201,
    },
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  await expect(page.locator(".page-sheet .page-footer").first()).toHaveText("201");
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("Uno.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect((saved.headerFooter as { pageStart: number }).pageStart).toBe(201);
});

test("esquema 34: la nota al margen se conserva al abrir y guardar", async ({ page }) => {
  const title = "Margen-v34";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 34,
    id: "fixture-id",
    title,
    content: `<p>Uno<span data-margin-note-id="mn-1"><span class="margin-note-body">Al margen <em>sí</em></span></span>.</p>`,
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  await expect(page.locator(".editor-slot.active .page-margin-note")).toHaveText("Al margen sí");
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("Uno").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain(".!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain(
    '<span class="margin-note-ref" data-margin-note-id="mn-1"><span class="margin-note-body">Al margen <em>sí</em></span></span>',
  );
});

test("esquema 35: los guiones automáticos se conservan; un archivo 34 no los tiene", async ({
  page,
}) => {
  const title = "Guiones-v35";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 35,
    id: "fixture-id",
    title,
    content: `<p>Uno.</p>`,
    hyphenation: true,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  await expect(page.locator(".editor-slot.active")).toHaveClass(/hyphenate/);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("Uno.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture & { hyphenation?: boolean };
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.hyphenation).toBe(true);
});

test("esquema 36: la dificultad de los problemas y las cantidades con unidad se conservan", async ({
  page,
}) => {
  const title = "Problemas-v36";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 36,
    id: "fixture-id",
    title,
    content:
      `<p>g = <span data-quantity-value="9.81" data-quantity-unit="m/s^2">9.81 m/s²</span>.</p>` +
      `<div data-textbook-box="problems" data-box-id="bbbbbbbb-3636-4363-8363-bbbbbbbbbbbb">` +
      `<ol><li data-difficulty="2"><p>Uno.</p></li></ol></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".quantity sup")).toHaveText("2");
  await editor.getByText("Uno.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-difficulty="2"');
  expect(saved.content).toContain('data-quantity-value="9.81" data-quantity-unit="m/s^2"');
  expect(saved.content).toContain("9.81\u202fm/s²");
});

test("esquema 37: la marca de agua y los números de renglón se conservan", async ({ page }) => {
  const title = "Marca-v37";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 37,
    id: "fixture-id",
    title,
    content: `<p>Uno.</p>`,
    watermark: "BORRADOR",
    lineNumbers: "page",
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  await expect(page.locator(".editor-slot.active .page-watermark").first()).toHaveText("BORRADOR");
  await expect(page.locator(".editor-slot.active .page-line-numbers span").first()).toHaveText("1");
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("Uno.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture & {
        watermark?: string;
        lineNumbers?: string;
      };
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Uno.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.watermark).toBe("BORRADOR");
  expect(saved.lineNumbers).toBe("page");
});

test("esquema 38: los títulos numerados se conservan", async ({ page }) => {
  const title = "Titulos-v38";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 38,
    id: "fixture-id",
    title,
    content: `<p>Intro.</p><h1>Uno</h1><h2>Dos</h2>`,
    sectionNumbers: true,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("h2")).toHaveAttribute("data-section-number", "1.1");
  await editor.getByText("Intro.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture & { sectionNumbers?: boolean };
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Intro.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.sectionNumbers).toBe(true);
});

test("esquema 39: subfiguras y número por renglón se conservan", async ({ page }) => {
  const title = "Subfiguras-v39";
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  const fig = (c: string) =>
    `<figure data-ink-figure><img data-ink-image data-ink-width="90" src="${png}" alt="${c}"><figcaption>${c}</figcaption></figure>`;
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 39,
    id: "fixture-id",
    title,
    content:
      "<p>Intro.</p>" +
      `<div data-figure-group="" data-figure-group-id="g1" data-caption="Pieza">${fig("Arriba")}${fig("Lado")}</div>` +
      '<div data-math-block data-numbered="true" data-number-rows="true" data-math-id="e1" data-latex="\\begin{aligned}a &= 1 \\\\ &= 2\\end{aligned}"></div>',
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".figure-group figure[data-ink-figure]")).toHaveCount(2);
  await expect(editor.locator(".math-row-numbers span")).toHaveCount(2);
  await editor.getByText("Intro.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Intro.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-figure-group-id="g1"');
  expect(saved.content).toContain('data-caption="Pieza"');
  expect(saved.content).toContain("data-number-rows");
});

test("esquema 40: estilo de lista y alineación decimal se conservan", async ({ page }) => {
  const title = "Listas-v40";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 40,
    id: "fixture-id",
    title,
    content:
      "<p>Intro.</p>" +
      '<ol data-list-style="lowerRoman"><li><p>Uno</p></li></ol>' +
      "<table><tbody><tr><th><p>q</p></th></tr>" +
      "<tr><td data-decimal-align><p>12.5</p></td></tr><tr><td data-decimal-align><p>0.034</p></td></tr>" +
      "</tbody></table>",
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator('ol[data-list-style="lowerRoman"]')).toHaveCount(1);
  await expect(editor.locator("td[data-decimal-align]")).toHaveCount(2);
  await editor.getByText("Intro.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("Intro.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-list-style="lowerRoman"');
  expect(saved.content.match(/data-decimal-align/g)).toHaveLength(2);
});

test("esquema 41: referencia a página, salto de columna y cuadro de texto se conservan", async ({
  page,
}) => {
  const title = "Cuadro-v41";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 41,
    id: "fixture-id",
    title,
    content:
      '<p>Intro. Ver la página <span data-xref="h-e" data-xref-page=""></span>.</p>' +
      '<aside data-text-box="" data-ink-wrap="left" data-width="30"><p>Dato.</p></aside>' +
      "<div data-columns><p>Uno</p><div data-column-break></div><p>Dos</p></div>" +
      '<h1 data-heading-id="h-e">Energía</h1>',
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("span.xref[data-xref-page]")).toHaveCount(1);
  await expect(editor.locator('aside.text-box[data-ink-wrap="left"][data-width="30"]')).toHaveCount(
    1,
  );
  await expect(editor.locator("[data-column-break]")).toHaveCount(1);
  await editor.getByText("Intro.").click();
  await page.keyboard.press("Home");
  await page.keyboard.type("¡");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("¡Intro.");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toMatch(/data-xref="h-e"[^>]*data-xref-page/);
  expect(saved.content).toMatch(
    /<aside[^>]*data-text-box[^>]*data-ink-wrap="left"[^>]*data-width="30"/,
  );
  expect(saved.content).toContain("data-column-break");
});

test("esquema 42: vínculo a un lugar del documento y relleno rayado se conservan", async ({
  page,
}) => {
  const title = "Vinculo-v42";
  const shapes = [{ id: "r1", kind: "rect", x: 40, y: 40, width: 120, height: 60, fill: "hatch" }];
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 42,
    id: "fixture-id",
    title,
    content:
      '<p>Ver el <a href="#h-e">balance</a>.</p>' +
      `<div data-diagram data-id="d1" data-shapes='${JSON.stringify(shapes)}'></div>` +
      '<h1 data-heading-id="h-e">Energía</h1>',
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator('a[href="#h-e"]')).toHaveText("balance");
  await expect(editor.locator(".diagram-block rect.diagram-shape")).toHaveAttribute(
    "style",
    /diagram-hatch-/,
  );
  await editor.getByText("Ver el").click();
  await page.keyboard.press("Home");
  await page.keyboard.type("¡");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("¡Ver el");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('href="#h-e"');
  expect(saved.content).toContain("&quot;fill&quot;:&quot;hatch&quot;");
});

test("esquema 43: figura arriba y abajo de la página se conservan", async ({ page }) => {
  const title = "Arriba-v43";
  const shapes = [{ id: "r1", kind: "rect", x: 40, y: 40, width: 120, height: 60 }];
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 43,
    id: "fixture-id",
    title,
    content:
      '<figure data-ink-figure data-ink-wrap="top"><img data-ink-image data-ink-width="50" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=" alt="Viga"></figure>' +
      "<p>Texto de la hoja.</p>" +
      `<div data-diagram data-id="d1" data-ink-wrap="bottom" data-shapes='${JSON.stringify(shapes)}'></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator("figure")).toHaveAttribute("data-ink-wrap", "top");
  await expect(editor.locator(".diagram-block")).toHaveAttribute("data-ink-wrap", "bottom");
  await expect(editor.locator("figure")).toHaveCSS("position", "absolute");
  // El renglón, no el relleno de arriba del párrafo, que queda bajo la figura.
  const text = editor.getByText("Texto de la hoja.");
  const box = (await text.boundingBox())!;
  await text.click({ position: { x: 10, y: box.height - 6 } });
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("hoja.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-ink-wrap="top"');
  expect(saved.content).toContain('data-ink-wrap="bottom"');
});

test("esquema 44: la entrada BibTeX de una referencia se conserva", async ({ page }) => {
  const title = "Bibtex-v44";
  const entry = "@book{cengel2015,\n  title = {Termodin{\\'a}mica},\n  year = {2015},\n}";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 44,
    id: "fixture-id",
    title,
    content:
      "<p>Texto de la hoja.</p>" +
      `<div data-bibliography><p data-ref-id="r1" data-bibtex="${entry.replace(/"/g, "&quot;")}">Çengel (2015). Termodinámica.</p></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".bib-entry")).toHaveAttribute("data-bibtex", entry);
  await editor.getByText("Texto de la hoja.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("hoja.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-bibtex="@book{cengel2015,');
});

test("esquema 45: la solución de un problema se conserva", async ({ page }) => {
  const title = "Solucion-v45";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 45,
    id: "fixture-id",
    title,
    content:
      "<p>Texto de la hoja.</p>" +
      '<div data-textbook-box="problems"><ol><li><p>Un gas.</p>' +
      '<div data-problem-solution data-solution-id="s1"><p>W = 3 kJ.</p></div></li></ol></div>',
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".problem-solution")).toHaveText("W = 3 kJ.");
  await editor.getByText("Texto de la hoja.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("hoja.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain('data-solution-id="s1"');
  expect(saved.content).toContain("W = 3 kJ.");
});

test("esquema 46: el cambio de bloque de una ecuación se conserva", async ({ page }) => {
  const title = "Cambio-bloque-v46";
  const change = JSON.stringify({
    kind: "replace",
    id: "c1",
    author: "Ana",
    date: "2026-12-01T10:00:00.000Z",
    before: { type: "mathBlock", attrs: { id: "e1", latex: "E=mc^2" } },
  }).replace(/"/g, "&quot;");
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 46,
    id: "fixture-id",
    title,
    content:
      "<p>Texto de la hoja.</p>" +
      `<div data-math-block data-math-id="e1" data-latex="E=mc^3" data-block-change="${change}"></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator(".block-change-replace")).toHaveAttribute(
    "title",
    /Cambiado por Ana/,
  );
  await editor.getByText("Texto de la hoja.").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("hoja.!");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("data-block-change=");
  expect(saved.content).toContain("&quot;before&quot;");
});

test("esquema 50: el doble y el triple enlace de una molécula se conservan", async ({ page }) => {
  const title = "Molecula-v50";
  const shapes = [
    { id: "b1", kind: "line", x1: 40, y1: 60, x2: 66, y2: 45, bond: 1 },
    { id: "b2", kind: "line", x1: 66, y1: 45, x2: 92, y2: 60, bond: 2 },
    { id: "b3", kind: "line", x1: 92, y1: 60, x2: 122, y2: 60, bond: 3 },
  ];
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 50,
    id: "fixture-id",
    title,
    content:
      "<p>Propino.</p>" +
      `<div data-diagram data-id="d1" data-shapes='${JSON.stringify(shapes)}'></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  // Una raya, dos y tres.
  await expect(editor.locator('line.diagram-line[data-shape-id="b1"]')).toHaveCount(1);
  await expect(editor.locator('line.diagram-line[data-shape-id="b2"]')).toHaveCount(2);
  await expect(editor.locator('line.diagram-line[data-shape-id="b3"]')).toHaveCount(3);
  await editor.getByText("Propino").click();
  await page.keyboard.press("Home");
  await page.keyboard.type("¡");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("¡Propino");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("&quot;bond&quot;:2");
  expect(saved.content).toContain("&quot;bond&quot;:3");
});

test("abre un documento con un diagrama cuyas formas tienen texto", async ({ page }) => {
  // Regresión: el diagrama se dibujaba antes de declarar la forma en
  // edición y truena («Cannot access … before initialization»).
  const title = "Diagrama-texto";
  const shapes = [
    { id: "b", kind: "rect", x: 40, y: 40, width: 120, height: 60, text: "Caldera" },
    { id: "f", kind: "line", x1: 200, y1: 100, x2: 200, y2: 30, arrowEnd: true, text: "F" },
  ];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 42,
    id: "fixture-id",
    title,
    content: `<p>Antes.</p><div data-diagram data-id="d1" data-shapes='${JSON.stringify(shapes)}'></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.getByText("Antes.")).toBeVisible();
  await expect(editor.locator(".diagram-block")).toContainText("Caldera");
  expect(errors).toEqual([]);
});

test("historial de versiones: cada guardado deja una copia; abrir y comparar (ADR-0093)", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-01T10:00:00Z") });
  const title = "Historial";
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 47,
    id: "fixture-id",
    title,
    content: "<p>La energía se conserva.</p>",
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.getByText("La energía se conserva.").click();
  await page.keyboard.press("End");

  type FsDump = { files: string[]; contents: Record<string, string> };
  const versions = async () =>
    (await page.evaluate(() => (window as unknown as { __fsDump: () => FsDump }).__fsDump())).files
      .filter((f) => f.startsWith("history/"))
      .sort();

  // Primer guardado: primera copia.
  await page.keyboard.type(" Siempre.");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  await expect.poll(versions).toHaveLength(1);
  expect((await versions())[0]).toMatch(
    /^history\/[0-9a-f]{32}\/2027-01-01T10-00-\d\d-\d{3}Z\.engnb$/,
  );
  // Otro Ctrl+S antes de un minuto: sin copia nueva.
  await editor.focus();
  await page.keyboard.type(" Nunca se crea.");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  await page.clock.runFor(500);
  expect(await versions()).toHaveLength(1);
  // Pasado el minuto, sí.
  await page.clock.fastForward(61_000);
  await editor.focus();
  await page.keyboard.type(" Ni se destruye.");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  await expect.poll(versions).toHaveLength(2);

  // Archivo › Información: las dos, la más nueva primero.
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByRole("button", { name: "Información", exact: true }).click();
  const history = page.getByRole("region", { name: "Historial de versiones" });
  await expect(history.getByRole("listitem")).toHaveCount(2);
  const compare = history.getByRole("button", { name: /^Comparar con la versión del / });
  await expect(compare).toHaveCount(2);

  // Comparar con la primera: lo escrito después queda marcado como
  // insertado; rechazar todo vuelve a ella, deshacer lo recupera.
  await compare.nth(1).click();
  await expect(
    page.getByText(/Comparado con «cambios desde la versión del .*»: 1 cambio marcado/),
  ).toBeVisible();
  await expect(editor.locator(".change-ins")).toHaveText(" Nunca se crea. Ni se destruye.");
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Rechazar todos", exact: true })
    .click();
  await expect(editor).toHaveText("La energía se conserva. Siempre.");
  await page.keyboard.press("Control+z");
  await expect(editor.locator(".change-ins")).toHaveText(" Nunca se crea. Ni se destruye.");
  await page.keyboard.press("Control+z");
  await expect(editor.locator(".change-ins")).toHaveCount(0);
  await expect(editor).toHaveText(
    "La energía se conserva. Siempre. Nunca se crea. Ni se destruye.",
  );

  // Abrir copia: documento nuevo, sin guardar, con el texto de entonces.
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByRole("button", { name: "Información", exact: true }).click();
  await history
    .getByRole("button", { name: /^Abrir como copia la versión del / })
    .nth(1)
    .click();
  await expect(page.locator(".document-tab")).toHaveCount(2);
  await expect(page.locator(".document-tab").nth(1)).toContainText(`${title} (versión del`);
  // La primera copia es la del primer guardado (el segundo no dejó).
  await expect(page.locator(".editor-slot.active .tiptap")).toHaveText(
    "La energía se conserva. Siempre.",
  );
});

test("esquema 51: la cuña y la cuña punteada de una molécula se conservan", async ({ page }) => {
  const title = "Molecula-v51";
  const shapes = [
    { id: "w1", kind: "line", x1: 40, y1: 60, x2: 66, y2: 45, bond: 1, stereo: "wedge" },
    { id: "h1", kind: "line", x1: 66, y1: 45, x2: 92, y2: 60, bond: 1, stereo: "hash" },
  ];
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 51,
    id: "fixture-id",
    title,
    content:
      "<p>Propino.</p>" +
      `<div data-diagram data-id="d1" data-shapes='${JSON.stringify(shapes)}'></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator('polygon.diagram-bond-wedge[data-shape-id="w1"]')).toHaveCount(1);
  await expect(editor.locator('path.diagram-line[data-shape-id="h1"]')).toHaveCount(1);
  await editor.getByText("Propino").click();
  await page.keyboard.press("Home");
  await page.keyboard.type("¡");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("¡Propino");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("&quot;stereo&quot;:&quot;wedge&quot;");
  expect(saved.content).toContain("&quot;stereo&quot;:&quot;hash&quot;");
});

test("esquema 52: cargas, pares y flechas de mecanismo se conservan y siguen", async ({ page }) => {
  const title = "Molecula-v52";
  const shapes = [
    { id: "b1", kind: "line", x1: 40, y1: 60, x2: 66, y2: 45, bond: 1 },
    { id: "b2", kind: "line", x1: 66, y1: 45, x2: 92, y2: 60, bond: 1 },
    {
      id: "c1",
      kind: "rect",
      figure: "text",
      x: 70,
      y: 30,
      width: 12,
      height: 16,
      text: "+",
      mark: "charge",
    },
    {
      id: "p1",
      kind: "rect",
      figure: "text",
      x: 86,
      y: 52,
      width: 12,
      height: 8,
      text: "··",
      mark: "pair",
    },
    // Guardada con puntos viejos: al abrir se rehacen desde b1 y b2.
    {
      id: "m1",
      kind: "line",
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 1,
      bend: 12,
      arrowEnd: true,
      mech: { from: { bond: "b1" }, to: { bond: "b2", end: 2 } },
    },
  ];
  await installProjectMock(page, PROJECT_FOLDER, {
    schemaVersion: 52,
    id: "fixture-id",
    title,
    content:
      "<p>Propino.</p>" +
      `<div data-diagram data-id="d1" data-shapes='${JSON.stringify(shapes)}'></div>`,
  } as Fixture);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.locator(".recent-item:visible").filter({ hasText: title }).first().click();
  const editor = page.locator(".editor-slot.active .tiptap");
  await expect(editor.locator('g.diagram-pair[data-shape-id="p1"] circle')).toHaveCount(2);
  await expect(editor.getByText("+", { exact: true })).toBeVisible();
  const d = await editor.locator('path.diagram-line[data-shape-id="m1"]').getAttribute("d");
  expect(d).toMatch(/^M\s*53/);
  await editor.getByText("Propino").click();
  await page.keyboard.press("Home");
  await page.keyboard.type("¡");
  await clickRibbonCommand(page, "Guardar", "Guardado");
  const savedPath = PROJECT_FOLDER + "\\" + title + ".engnb";
  const readSaved = () =>
    page.evaluate((path) => {
      const dump = (
        window as unknown as { __fsDump: () => { contents: Record<string, string> } }
      ).__fsDump();
      return JSON.parse(dump.contents[path]) as Fixture;
    }, savedPath);
  await expect.poll(async () => (await readSaved()).content).toContain("¡Propino");
  const saved = await readSaved();
  expect(saved.schemaVersion).toBe(52);
  expect(saved.content).toContain("&quot;mark&quot;:&quot;pair&quot;");
  expect(saved.content).toContain("&quot;mech&quot;");
});

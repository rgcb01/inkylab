import { test, expect, type Page } from "@playwright/test";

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

async function installProjectMock(page: Page, folder: string) {
  await page.addInitScript((folder) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    const files = new Map<string, Uint8Array>();
    const dirs = new Set<string>();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const parentOf = (p: string) => p.slice(0, p.lastIndexOf("\\"));

    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: unknown, options?: { headers?: Record<string, string> }) {
        if (cmd === "file_schema_version") return 6;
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
  }, folder);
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
  expect(saved.schemaVersion).toBe(6);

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
